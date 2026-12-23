import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { CONFIG, seedStylists } from './config.mjs';
import { PLANS, SAMPLE_CARDS, SERVICES } from './service-content.mjs';
import { pickPhoto } from './outfit-photos.mjs';
import { PLAN_STORAGE_KEY, readSavedPlan, writeSavedPlan, rememberPlanEdit } from './plan-choice.mjs';
import { FILTERS_STORAGE_KEY, bindHomeSession, countText, emptyText, fitsHours, planBarMarkup, readSavedFilters, stylistCard, writeSavedFilters } from './home.mjs';
import { FULL_SAMPLE, renderSampleCardsMarkup, renderServiceOverviewMarkup } from './service-showcase.mjs';
import { renderHeroMarkup } from './hero.mjs';
import { getStylistGallery, getStylistVisual, renderLookbookMarkup } from './looks.mjs';

const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const plain = html => html.replace(/<[^>]+>/g, '');
const imagesIn = html => [...html.matchAll(/<img[^>]*?\s(?:data-)?src="([^"]+)"/g)].map(m => m[1]);

function memoryStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key),
  };
}

const bookingEdit = (name, plan, hours, id = 'booking') => ({
  target: { name, form: { id, elements: { plan: { value: plan }, hours: { value: String(hours) } } } },
});

test('picked plan is remembered with its hours and survives bad data', () => {
  const storage = memoryStorage();
  assert.equal(readSavedPlan(storage), null);
  PLANS.forEach(plan => {
    writeSavedPlan(storage, plan.id);
    assert.equal(readSavedPlan(storage).plan, plan);
    assert.equal(readSavedPlan(storage).hours, plan.hours);
  });
  for (const bad of ['{', 'null', '"full"', '{"plan":"gone","hours":2}']) {
    storage.setItem(PLAN_STORAGE_KEY, bad);
    assert.equal(readSavedPlan(storage), null, bad);
  }
  for (const hours of [0, 9, 1.5, '3', null]) {
    storage.setItem(PLAN_STORAGE_KEY, JSON.stringify({ plan: 'full', hours }));
    assert.equal(readSavedPlan(storage).hours, 2);
  }
  writeSavedPlan(storage, '');
  assert.equal(storage.getItem(PLAN_STORAGE_KEY), null);
  assert.equal(readSavedPlan(null), null);
});

test('changing plan or hours in detail wins over the plan picked at home', () => {
  const storage = memoryStorage();
  rememberPlanEdit(bookingEdit('plan', 'full', 2), storage);
  assert.equal(readSavedPlan(storage), null, '没在首页选过就不记');

  writeSavedPlan(storage, 'image');
  rememberPlanEdit(bookingEdit('hours', 'image', 4), storage);
  assert.deepEqual([readSavedPlan(storage).plan.id, readSavedPlan(storage).hours], ['image', 4]);
  rememberPlanEdit(bookingEdit('plan', 'full', 2), storage);
  assert.deepEqual([readSavedPlan(storage).plan.id, readSavedPlan(storage).hours], ['full', 2]);
  rememberPlanEdit(bookingEdit('mall', 'focus', 1), storage);
  rememberPlanEdit(bookingEdit('plan', 'focus', 1, 'filters'), storage);
  rememberPlanEdit({ target: {} }, storage);
  rememberPlanEdit({ isTrusted: false, ...bookingEdit('hours', 'full', 5) }, storage);
  assert.deepEqual([readSavedPlan(storage).plan.id, readSavedPlan(storage).hours], ['full', 2], '套用方案时自动发的 change 不算客户改的');
  rememberPlanEdit(bookingEdit('hours', 'custom', 5), storage);
  assert.deepEqual([readSavedPlan(storage).plan.id, readSavedPlan(storage).hours], ['full', 5], '自定义时长沿用原方案');
});

test('reset forgets the picked plan', () => {
  const storage = memoryStorage();
  writeSavedPlan(storage, 'image');
  let onClick;
  bindHomeSession({ addEventListener: (type, fn) => { if (type === 'click') onClick = fn; } }, { addEventListener() {} }, storage);
  onClick({ target: { closest: () => null } });
  assert.ok(readSavedPlan(storage));
  onClick({ target: { closest: sel => (sel === '#reset' ? {} : null) } });
  assert.equal(readSavedPlan(storage), null);
});

test('directory shows the picked plan and its price, and each booking link names the stylist', () => {
  const image = { plan: PLANS.find(plan => plan.id === 'image'), hours: 3 };
  assert.equal(planBarMarkup(null, CONFIG), '');
  assert.match(plain(planBarMarkup(image, CONFIG)), /全面形象分析.*3 小时 ¥600\.00/);
  assert.match(planBarMarkup(image, CONFIG), /<button type="button"[^>]*id="clear-plan"/);

  assert.match(plain(stylistCard(seedStylists[0], 0, CONFIG)), /¥200\.00 \/ 小时/);
  assert.match(plain(stylistCard(seedStylists[0], 0, CONFIG, image)), /¥600\.00 \/ 3 小时/);
  const names = seedStylists.map((person, i) => {
    const label = stylistCard(person, i, CONFIG).match(/<a class="button stylist-link"[^>]*aria-label="([^"]+)"/)[1];
    assert.equal(label, '查看并预约' + person.name);
    return label;
  });
  assert.equal(new Set(names).size, seedStylists.length);
});

test('time filter stays readable for the detail page', () => {
  const storage = memoryStorage();
  writeSavedFilters(storage, { time: '14' });
  assert.equal(FILTERS_STORAGE_KEY, 'style-companion-filters');
  assert.equal(JSON.parse(storage.getItem(FILTERS_STORAGE_KEY)).time, '14');
});

test('price filter is gone and a saved one is ignored', () => {
  const storage = memoryStorage();
  storage.setItem(FILTERS_STORAGE_KEY, JSON.stringify({ area: '天河', budget: '20000', time: '19' }));
  const filters = readSavedFilters(storage);
  assert.deepEqual([filters.area, filters.time, 'budget' in filters], ['天河', '19', false]);
  assert.doesNotMatch(read('home.mjs'), /name="budget"/);
});

test('headings share one system serif and labels sit outside the photos', () => {
  const css = read('theme.css');
  assert.doesNotMatch(css, /@font-face|EditorialSerif/);
  assert.match(stylistCard(seedStylists[0], 0, CONFIG), /<figure class="look-plate"><img[^>]*><figcaption/);
  assert.doesNotMatch(css.match(/\.look-plate-caption \{[^}]*\}/)[0], /absolute/);
});

test('navigation sits inside the header next to the brand', () => {
  assert.match(read('index.html').match(/<header>[\s\S]*<\/header>/)[0], /id="brand"[\s\S]*id="nav"[\s\S]*id="role"/);
});

test('each plan card has a pick button and says what it adds', () => {
  const cards = renderServiceOverviewMarkup(CONFIG).split('<article').slice(1);
  assert.equal(cards.length, 3);
  cards.forEach((card, i) => {
    assert.ok(card.includes('data-plan-pick="' + PLANS[i].id + '"') && card.includes('按这个方案选人'));
    assert.ok(card.includes('id="plan-title-' + PLANS[i].id + '"') && card.includes('aria-describedby="plan-title-' + PLANS[i].id + '"'));
  });
  assert.match(cards[1], /比 1 小时多带走.*发型建议.*鞋、包和配饰/);
  assert.match(cards[2], /比 2 小时多带走.*颜色.*版型.*第二套搭配/);
});

test('3 hour sample shows colors, fit and two outfits, marked as fictional', () => {
  const card = renderSampleCardsMarkup().split('<article')[1];
  assert.deepEqual(imagesIn(card), FULL_SAMPLE.photos.map(photo => photo.src));
  assert.equal(card.match(/AI 示意图/g).length, 2);
  assert.match(card, /3 小时示例 · 人物虚构/);
  assert.match(card, /适合的颜色/);
  assert.match(card, /适合的版型/);
  assert.equal(card.match(/class="sample-card-swatch"/g).length, 3);
  const lines = [...card.matchAll(/<li class="sample-card-line">([^<]+)</g)].map(m => m[1]);
  assert.deepEqual(lines, FULL_SAMPLE.photos.map((photo, i) => '第' + '一二'[i] + '套：' + photo.title));
  const others = SAMPLE_CARDS.map(sample => pickPhoto(...sample.id.split('-')).src);
  FULL_SAMPLE.photos.forEach(photo => assert.ok(!others.includes(photo.src)));
});

test('stylist galleries never borrow from each other or from the home page', () => {
  const home = new Set(imagesIn(renderHeroMarkup(CONFIG) + renderServiceOverviewMarkup(CONFIG) + renderSampleCardsMarkup()
    + ['f', 'm'].map(look => ['commute', 'daily', 'date', 'travel', 'newyear'].map(scene => renderLookbookMarkup(seedStylists, scene, look)).join('')).join('')));
  assert.ok(home.size >= 11);
  const owner = new Map();
  seedStylists.forEach((person, i) => {
    const gallery = getStylistGallery(person, i);
    assert.equal(gallery.length, 3);
    assert.equal(gallery[0].src, getStylistVisual(person, i).src);
    gallery.forEach(photo => {
      assert.ok(!owner.has(photo.src), photo.src + ' 同时属于 ' + owner.get(photo.src) + ' 和 ' + person.name);
      assert.ok(!home.has(photo.src), photo.src);
      assert.ok(fs.existsSync(new URL(photo.src, import.meta.url)), photo.src);
      owner.set(photo.src, person.name);
    });
  });
  assert.equal(owner.size, seedStylists.length * 3);
});

test('hero shows labelled outfit photos and leads straight to the directory', () => {
  const html = renderHeroMarkup(CONFIG);
  assert.equal(imagesIn(html.split('hero-looks')[1]).length, 2);
  assert.match(html, /<figcaption>AI 示意图<\/figcaption>/);
  assert.match(html, /class="hero-cta-primary" href="#discover">直接去选人/);
  assert.match(html, /id="silk-canvas"/);
});

test('home copy drops the lines people would not say', () => {
  const copy = ['home.mjs', 'hero.mjs', 'service-showcase.mjs', 'index.html'].map(read).join('')
    + renderLookbookMarkup(seedStylists, 'commute', 'f');
  assert.doesNotMatch(copy, /可了解|穿衣节奏|您/);
});

test('static summary matches the live hero, price and services', () => {
  assert.ok(read('index.html').includes('id="brand">' + CONFIG.brand + '</a>'));
  const main = read('index.html').match(/<main[\s\S]*<\/main>/)[0];
  const hero = renderHeroMarkup(CONFIG);
  for (const pattern of [/<h1[\s\S]*?<\/h1>/, /<p class="hero-lead">.*?<\/p>/, /<strong class="hero-price-value">.*?<\/strong>/]) {
    assert.equal(main.match(pattern)[0], hero.match(pattern)[0]);
  }
  const services = main.match(/<ul class="boot-services"[\s\S]*?<\/ul>/)[0];
  assert.deepEqual([...services.matchAll(/<li>(.*?)<\/li>/g)].map(m => m[1]), SERVICES.map(item => item.label));
  assert.match(main, /只在公共商场/);
  assert.match(main, /<noscript>/);
});

// 把 index.html 里的启动脚本单独跑一遍，记下它加载了什么、动了哪些存储。
function boot({ missing, storage = memoryStorage() } = {}) {
  const status = { textContent: '', parentNode: { appendChild: node => buttons.push(node) } };
  const buttons = [];
  const scripts = [];
  let reloads = 0;
  let touched = 0;
  const watched = { get: () => { touched++; return storage; } };
  const page = {
    document: {
      getElementById: () => status,
      createElement: tag => (tag === 'script' && missing !== 'noModule' ? { noModule: false } : {}),
      body: { appendChild: node => scripts.push(node) },
    },
    location: { reload: () => { reloads++; } },
    structuredClone() {},
  };
  Object.defineProperty(page, 'sessionStorage', watched);
  Object.defineProperty(page, 'localStorage', watched);
  const context = vm.createContext(page);
  if (missing === 'structuredClone') delete page.structuredClone;
  if (missing === 'hasOwn') vm.runInContext('delete Object.hasOwn', context);
  vm.runInContext(read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1], context);
  return { status, buttons, scripts, reloads: () => reloads, touched: () => touched };
}

test('the app only loads after the browser check, so an old browser never touches saved orders', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /<script[^>]+(?:src|type)=/, '模块只能由检查通过后的脚本加载');
  assert.match(html, /id="boot-status" role="status"><\/p>/, '停用脚本时不能一直说正在打开');
  assert.doesNotMatch(html.match(/<script>([\s\S]*?)<\/script>/)[1], /=>|\blet\b|\bconst\b|`|\?\./, '老浏览器读不了新写法');
  const fine = boot();
  assert.deepEqual(fine.scripts.map(node => [node.type, node.src]), [['module', './app.mjs']]);
  assert.match(fine.status.textContent, /正在打开/);
  for (const missing of ['noModule', 'structuredClone', 'hasOwn']) {
    const old = boot({ missing });
    assert.match(old.status.textContent, /更新浏览器/, missing);
    assert.deepEqual([old.scripts.length, old.touched()], [0, 0], missing);
  }
});

test('a module that fails to download reloads the page once, then offers a button', () => {
  const storage = memoryStorage();
  const first = boot({ storage });
  first.scripts[0].onerror();
  assert.deepEqual([first.reloads(), first.buttons.length], [1, 0]);
  const second = boot({ storage });
  second.scripts[0].onerror();
  assert.equal(second.reloads(), 0);
  assert.match(second.status.textContent, /没有加载完整/);
  assert.equal(second.buttons[0].textContent, '重新加载');
  second.buttons[0].onclick();
  assert.equal(second.reloads(), 1);
  // 打开成功后清掉标记，下次再断网还能自动重来。
  const third = boot({ storage });
  third.scripts[0].onload();
  const fourth = boot({ storage });
  fourth.scripts[0].onerror();
  assert.equal(fourth.reloads(), 1);
});

test('without session storage a failed download never reloads by itself', () => {
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() {}, removeItem() {} };
  const full = { getItem: () => null, setItem() { throw new Error('full'); }, removeItem() {} };
  const silent = { getItem: () => null, setItem() {}, removeItem() {} };
  for (const storage of [blocked, full, silent]) {
    const page = boot({ storage });
    page.scripts[0].onerror();
    assert.deepEqual([page.reloads(), page.buttons.length], [0, 1]);
  }
});

test('a newly approved stylist shows a placeholder instead of someone else\'s photos', () => {
  const person = { ...structuredClone(seedStylists[0]), id: 'new-1', name: '小夏', styles: '简约通勤', status: 'approved', rating: null };
  const card = stylistCard(person, 8, CONFIG);
  assert.deepEqual(imagesIn(card), []);
  const blank = card.match(/<div class="cover-blank"[\s\S]*?<\/div>/)[0];
  assert.match(blank, /小夏/);
  assert.match(blank, /简约通勤/);
  assert.doesNotMatch(card, /AI 示意图/);
  assert.deepEqual(getStylistGallery(person).map(item => item.src), ['']);
});

test('time filter counts the picked hours and never promises a free slot', () => {
  const person = { available: [10, 21] };
  assert.equal(fitsHours(person, 19, 1), true);
  assert.equal(fitsHours(person, 19, 2), true);
  assert.equal(fitsHours(person, 19, 3), false);
  assert.equal(fitsHours({ available: [14, 16] }, 0, 3), false);
  assert.equal(fitsHours({ available: [14, 20] }, 10, 1), false);
  const image = { plan: PLANS[2], hours: 3 };
  assert.match(emptyText({ time: '19' }, image), /19:00 开始逛 3 小时，就超过 21:00/);
  assert.match(emptyText({ time: '14' }, image), /放宽/);
  assert.equal(countText(8, {}, null), '8 位搭配师');
  assert.match(countText(7, { time: '19' }, null), /符合.*看详情/);
});

test('the skip link sits above the sticky demo line', () => {
  const css = read('theme.css');
  const layer = name => Number(css.match(new RegExp('\\n' + name + ' \\{[^}]*z-index: (\\d+)'))[1]);
  assert.ok(layer('\\.skip') > layer('\\.demo'));
});

test('home copy says what is required and does not push buying', () => {
  const html = renderServiceOverviewMarkup(CONFIG) + renderSampleCardsMarkup() + renderLookbookMarkup(seedStylists, 'commute', 'f');
  assert.match(html, /选场合和服务，身高体重可不填/);
  assert.match(html, /衣服另付，买不买由你/);
  assert.doesNotMatch(html, /10 秒|另外花钱|其余可不填/);
});
