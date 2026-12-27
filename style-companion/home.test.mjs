import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { CONFIG, SCENES, seedStylists } from './config.mjs';
import { PLANS, SAMPLE_CARDS, SERVICES } from './service-content.mjs';
import { pickPhoto } from './outfit-photos.mjs';
import { PLAN_STORAGE_KEY, createPlanChoice, parseChoice, planChoice } from './plan-choice.mjs';
import { FILTERS_STORAGE_KEY, bindHomeSession, countText, directoryPrice, emptyMarkup, emptyText, findStylists, fitsHours, loadFirstCovers, planBarMarkup, readSavedFilters, stylistCard, writeSavedFilters } from './home.mjs';
import { FULL_SAMPLE, renderSampleCardsMarkup, renderServiceOverviewMarkup } from './service-showcase.mjs';
import { renderHeroMarkup } from './hero.mjs';
import { STYLIST_COPY, sceneReason } from './stylist-copy.mjs';
import { apply } from './rules.mjs';
import { refreshSeedDisplay } from './store.mjs';
import { getStylistGallery, getStylistVisual, renderLookbookMarkup } from './looks.mjs';

const read = file => {
  const text = fs.readFileSync(new URL(file, import.meta.url), 'utf8');
  if (file !== 'theme.css') return text;
  return text + fs.readdirSync(new URL('theme-parts/', import.meta.url)).sort()
    .map(name => fs.readFileSync(new URL('theme-parts/' + name, import.meta.url), 'utf8')).join('\n');
};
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

test('a picked plan is restored after a refresh, and broken fields fall back instead of breaking the page', () => {
  const storage = memoryStorage();
  const reopened = () => createPlanChoice(() => storage).get();
  assert.equal(reopened(), null);
  const choice = createPlanChoice(() => storage);
  PLANS.forEach(plan => {
    choice.pick(plan.id);
    const { plan: id, title, hours, services } = reopened();
    assert.deepEqual([id, title, hours, services], [plan.id, plan.title, plan.hours, plan.services]);
  });
  choice.clear();
  assert.equal(storage.getItem(PLAN_STORAGE_KEY), null);
  for (const bad of [null, '{', 'null', '"full"', '{"plan":"gone","hours":2}', '{"plan":"custom","hours":1.5,"services":["outfit"]}']) {
    assert.equal(parseChoice(bad), null, String(bad));
  }
  for (const hours of [0, 9, 1.5, '3', null, undefined]) {
    assert.deepEqual([parseChoice(JSON.stringify({ plan: 'full', hours })).hours, parseChoice(JSON.stringify({ plan: 'full', hours })).plan], [2, 'full']);
  }
  for (const services of ['hair', ['hair', 'gone'], ['hair', 'hair'], { length: 1 }]) {
    assert.deepEqual(parseChoice(JSON.stringify({ plan: 'full', hours: 2, services })).services, PLANS[1].services);
  }
  // 旧版只存方案和时长。
  assert.deepEqual([parseChoice('{"plan":"image","hours":4}').hours, parseChoice('{"plan":"image","hours":4}').title], [4, '自选服务']);
});

test('services, hours and 自选服务 changed in detail are the same choice the directory reads', () => {
  const storage = memoryStorage();
  const choice = createPlanChoice(() => storage);
  const focus = PLANS[0];
  assert.equal(choice.edit({ hours: 1, services: focus.services }), false, '打开默认档不算选过');
  assert.equal(choice.get(), null);
  choice.pick('image');
  const services = PLANS[2].services.filter(id => id !== 'analysis');
  assert.equal(choice.edit({ hours: 3, services, trimmed: true }), true);
  for (const seen of [choice.get(), createPlanChoice(() => storage).get()]) {
    assert.deepEqual([seen.hours, seen.services, seen.plan, seen.title, seen.trimmed], [3, services, 'custom', '自选服务', true]);
    assert.match(plain(planBarMarkup(seen, CONFIG)), /已选「自选服务」，3 小时 ¥600\.00/);
  }
  // 重新选一档，之前加的、去掉的都不留。
  choice.edit({ hours: 5, services: ['hair'], extras: ['hair'], trimmed: true });
  choice.pick('focus');
  assert.deepEqual(choice.get(), parseChoice('{"plan":"focus"}'));
  assert.deepEqual([choice.get().extras, choice.get().trimmed], [[], false]);
});

test('when the browser cannot store the choice, the new pick still wins and the page says so', () => {
  const old = JSON.stringify({ plan: 'image', hours: 3 });
  const full = memoryStorage();
  full.setItem(PLAN_STORAGE_KEY, old);
  full.setItem = () => { throw new Error('QuotaExceededError'); };
  for (const store of [() => full, () => null, () => { throw new Error('SecurityError'); }]) {
    const choice = createPlanChoice(store);
    choice.get();
    choice.pick('focus');
    assert.deepEqual([choice.get().hours, choice.isSaved()], [1, false]);
    assert.match(planBarMarkup(choice.get(), CONFIG, choice.isSaved()), /刷新后要重选/);
    choice.clear();
    assert.equal(choice.get(), null);
  }
  assert.equal(full.getItem(PLAN_STORAGE_KEY), null, '刷新后不能又变回旧的一档');
  const fine = createPlanChoice(() => memoryStorage());
  fine.pick('focus');
  assert.doesNotMatch(planBarMarkup(fine.get(), CONFIG, fine.isSaved()), /刷新/);
});

test('reset forgets the picked plan', () => {
  planChoice.pick('image');
  let onClick;
  bindHomeSession({ addEventListener: (type, fn) => { if (type === 'click') onClick = fn; } }, { addEventListener() {} }, memoryStorage());
  onClick({ target: { closest: () => null } });
  assert.ok(planChoice.get());
  onClick({ target: { closest: sel => (sel === '#reset' ? {} : null) } });
  assert.equal(planChoice.get(), null);
});

test('directory shows the picked plan and its price, and each booking link names the stylist', () => {
  const image = parseChoice('{"plan":"image"}');
  assert.equal(planBarMarkup(null, CONFIG), '');
  assert.match(plain(planBarMarkup(image, CONFIG)), /全面形象分析.*3 小时 ¥600\.00/);
  assert.match(planBarMarkup(image, CONFIG), /<button type="button"[^>]*id="clear-plan"/);

  // 所有人同价，只在区头写一次，卡片上不再重复。
  assert.equal(directoryPrice(CONFIG), '都是 ¥200.00 / 小时');
  assert.equal(directoryPrice({ ...CONFIG, hourlyCents: 25000 }), '都是 ¥250.00 / 小时');
  seedStylists.forEach((person, i) => assert.doesNotMatch(stylistCard(person, i), /¥/));
  const names = seedStylists.map((person, i) => {
    const label = stylistCard(person, i).match(/<a class="button stylist-link"[^>]*aria-label="([^"]+)"/)[1];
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
  assert.match(stylistCard(seedStylists[0], 0), /<div class="look-fabric"[^>]*>.*<img[^>]*><\/div>.*<figcaption/);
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
  assert.ok(card.includes('<b>为什么适合你</b>' + FULL_SAMPLE.why));
  assert.deepEqual(lines, ['第一套：上班穿，藏蓝西装配灰裤，见人稳重不呆板。', '第二套：约会出门穿，夹克可以敞开。']);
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
  // 手机只下载前面那张：后面那张在窄屏换成内嵌空图，不发请求。
  const back = html.match(/<picture class="hero-look-back">[\s\S]*?<\/picture>/)[0];
  assert.match(back, /<source media="\(max-width: 600px\)" srcset="data:image\/gif;base64,/);
  assert.equal(imagesIn(back).length, 1);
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
  for (const pattern of [/<h1[\s\S]*?<\/h1>/, /<p class="hero-lead">.*?<\/p>/, /<strong class="hero-price-value">.*?<\/strong>/, /<p class="hero-price-note">.*?<\/p>/]) {
    assert.equal(main.match(pattern)[0], hero.match(pattern)[0]);
  }
  const services = main.match(/<ul class="boot-services"[\s\S]*?<\/ul>/)[0];
  assert.deepEqual([...services.matchAll(/<li>(.*?)<\/li>/g)].map(m => m[1]), SERVICES.map(item => item.label));
  assert.match(main, /只在公共商场/);
  assert.match(main, /<noscript>/);
  // 图和按钮先占好位置，首页至少一屏高，页脚不会先露出来再被顶走。
  assert.match(main, /class="hero-looks boot-looks"[\s\S]*class="hero-actions boot-actions"/);
  assert.deepEqual(imagesIn(main), [], '占位里不提前下载图片');
  assert.match(read('theme.css'), /body\[data-view="home"\] main \{\s*min-height: 100vh/);
});

// 把 index.html 里的启动脚本单独跑一遍，记下它加载了什么、动了哪些存储。
function boot({ missing, storage = memoryStorage(), page: extra } = {}) {
  const looks = {};
  const status = { textContent: '', parentNode: { appendChild: node => buttons.push(node) } };
  const buttons = [];
  const scripts = [];
  let reloads = 0;
  let touched = 0;
  const watched = { get: () => { touched++; return storage; } };
  const page = {
    document: {
      getElementById: id => (id === 'boot-looks' ? looks : status),
      createElement: tag => (tag === 'script' && missing !== 'noModule' ? { noModule: false } : {}),
      body: { appendChild: node => scripts.push(node) },
    },
    location: { reload: () => { reloads++; } },
    structuredClone() {},
    ...extra,
  };
  Object.defineProperty(page, 'sessionStorage', watched);
  Object.defineProperty(page, 'localStorage', watched);
  const context = vm.createContext(page);
  if (missing === 'structuredClone') delete page.structuredClone;
  if (missing === 'hasOwn') vm.runInContext('delete Object.hasOwn', context);
  vm.runInContext(read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1], context);
  return { status, looks, buttons, scripts, reloads: () => reloads, touched: () => touched };
}

test('the app only loads after the browser check, so an old browser never touches saved orders', () => {
  const html = read('index.html');
  assert.doesNotMatch(html, /<script[^>]+(?:src|type)=/, '模块只能由检查通过后的脚本加载');
  assert.match(html, /id="boot-status" role="status"><\/p>/, '停用脚本时不能一直说正在打开');
  assert.doesNotMatch(html.match(/<script>([\s\S]*?)<\/script>/)[1], /=>|\blet\b|\bconst\b|`|\?\./, '老浏览器读不了新写法');
  const fine = boot();
  assert.deepEqual(fine.scripts.map(node => [node.type, node.src]), [['module', './silk-entry.mjs?v=6']]);
  assert.match(fine.status.textContent, /正在打开/);
  for (const missing of ['noModule', 'structuredClone', 'hasOwn']) {
    const old = boot({ missing });
    assert.match(old.status.textContent, /更新浏览器/, missing);
    assert.deepEqual([old.scripts.length, old.touched()], [0, 0], missing);
  }
});

test('the role switch stays disabled until the app can act on it', () => {
  assert.match(read('index.html'), /<select id="role"[^>]* disabled>/);
  const app = read('app.mjs');
  const bound = app.indexOf("$('#role').onchange =");
  const enabled = app.indexOf("$('#role').disabled = Boolean(saving);", bound);
  assert.ok(bound > 0 && enabled > bound, '先接上切换，再放开');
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

test('phones show the same labelled hero photo while booting, other screens and pages do not fetch it early', () => {
  const at = (hash, narrow) => boot({ page: { location: { hash, reload() {} }, matchMedia: query => ({ matches: narrow && query === '(max-width: 600px)' }) } }).looks.innerHTML;
  const front = renderHeroMarkup(CONFIG).match(/<img class="hero-look hero-look-front" src="([^"]+)"/)[1];
  for (const hash of ['', '#home']) {
    assert.deepEqual(imagesIn(at(hash, true)).map(src => new URL(src, import.meta.url).href), [front]);
    assert.match(at(hash, true), /<figcaption>AI 示意图<\/figcaption>/);
    assert.equal(at(hash, false), undefined);
  }
  for (const hash of ['#orders', '#detail/s1', '#discover']) assert.equal(at(hash, true), undefined, hash);
});

test('modules that load but do not fit together count as a failure, and are fetched past the cache before the reload', async () => {
  const fetched = [];
  const page = {
    performance: { getEntriesByType: () => ['https://x/ui.mjs', 'https://x/app.mjs?v=3', 'https://x/theme.css'].map(name => ({ name })) },
    fetch: (url, options) => { fetched.push([url, options.cache]); return url.includes('ui') ? Promise.reject(new Error('offline')) : Promise.resolve(); },
    setTimeout() {},
  };
  const storage = memoryStorage();
  const first = boot({ storage, page });
  first.status.isConnected = true;
  first.scripts[0].onload();
  assert.equal(first.reloads(), 0, '重取完再刷新');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(first.reloads(), 1);
  assert.deepEqual(fetched, [['https://x/ui.mjs', 'reload'], ['https://x/app.mjs?v=3', 'reload']]);
  const second = boot({ storage, page });
  second.status.isConnected = true;
  second.scripts[0].onload();
  assert.deepEqual([second.reloads(), second.buttons.length], [0, 1], '还是不行就给按钮，不反复刷新');
});

test('pressing reload again and again fetches each module once and reloads once', async () => {
  const fetched = [];
  let release;
  const slow = new Promise(resolve => { release = resolve; });
  const storage = memoryStorage();
  storage.setItem('style-companion-boot-retry', '1');
  const page = boot({ storage, page: {
    performance: { getEntriesByType: () => ['https://x/ui.mjs', 'https://x/looks.mjs', 'https://x/ui.mjs'].map(name => ({ name })) },
    fetch: url => { fetched.push(url); return slow; },
    setTimeout() {},
  } });
  page.scripts[0].onerror();
  const button = page.buttons[0];
  for (let i = 0; i < 4; i++) button.onclick();
  assert.deepEqual([button.disabled, button.textContent], [true, '正在重新加载…']);
  assert.deepEqual(fetched, ['https://x/ui.mjs', 'https://x/looks.mjs']);
  assert.equal(page.reloads(), 0);
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(page.reloads(), 1);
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
  const card = stylistCard(person, 8);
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
  const image = parseChoice('{"plan":"image"}');
  assert.match(emptyText({ time: '19' }, image), /19:00 开始逛 3 小时，就超过 21:00/);
  assert.match(emptyText({ time: '14' }, image), /放宽/);
  assert.equal(countText(8, {}, null), '8 位搭配师');
  assert.match(countText(7, { time: '19' }, null), /符合.*看详情/);
});

test('picking an occasion keeps the chosen area, says nobody fits, and only widens on request', () => {
  const picked = { query: '', area: '北京路', scene: 'commute', style: '', language: '', time: '' };
  assert.ok(findStylists(seedStylists, { ...picked, scene: '' }).length > 0, '北京路本来有人');
  assert.equal(findStylists(seedStylists, picked).length, 0);
  const elsewhere = findStylists(seedStylists, { ...picked, area: '' }).length;
  assert.ok(elsewhere > 0);
  const html = emptyMarkup(picked, null, elsewhere);
  assert.match(html, /北京路没有符合的搭配师（0 位）/);
  assert.match(html, /其他条件：通勤/);
  assert.match(html, new RegExp('不限商圈的话有 ' + elsewhere + ' 位'));
  assert.match(html, /<button type="button"[^>]*id="widen-area">放宽商圈<\/button>/);
  // 换商圈也没人，或者没选商圈，就不给一个点了没用的按钮。
  assert.doesNotMatch(emptyMarkup(picked, null, 0), /widen-area/);
  assert.doesNotMatch(emptyMarkup({ ...picked, area: '' }, null, 0), /widen-area/);
  assert.equal(countText(0, picked, null), '0 位符合');
  const onScene = read('home.mjs').split('onSelectScene(scene) {')[1].split('\n    },')[0];
  assert.doesNotMatch(onScene, /reset\(|area/, '点示例场合不能动其他筛选');
});

test('a long pasted keyword can wrap in the empty result instead of widening the page', () => {
  const query = 'abcdefghij'.repeat(12);
  assert.ok(emptyMarkup({ query, area: '北京路', scene: '', style: '', language: '', time: '' }, null, 0).includes(query), '关键词要完整显示');
  assert.match(read('theme.css'), /\n\.empty p \{[^}]*overflow-wrap: anywhere/);
});

test('after filters are cleared or widened, focus moves only through the helper that keeps it on screen', () => {
  const code = read('home.mjs');
  const helper = code.match(/const focusInView = [\s\S]*?\n  \};/)[0];
  assert.match(helper, /prefers-reduced-motion: reduce/);
  assert.ok(helper.indexOf('scrollIntoView') < helper.indexOf('focus('));
  assert.doesNotMatch(code, /results-heading'\)\?\.focus/, '不能只移焦点不滚动');
  for (const id of ['widen-area', 'clear-plan', 'clear-scene-filter']) {
    assert.match(code.split("$('#" + id + "')")[1].split('};')[0], /filter\(\);\s*focusInView\(/, id);
  }
});

test('modules cached from the last release still work with the new page', () => {
  // 两个入口互斥，只有丝绸版入口会导入共用 app.mjs。
  assert.match(read('index.html'), /bootApp\.src = '\.\/app\.mjs\?v=\d+'/);
  const modules = fs.readdirSync(new URL('.', import.meta.url)).filter(name => name.endsWith('.mjs') && !name.endsWith('.test.mjs'));
  for (const name of modules) {
    if (name !== 'silk-entry.mjs') assert.doesNotMatch(read(name), /(?:from|import)\s*\(?\s*['"]\.\/app\.mjs/, name);
  }
  // 旧 looks.mjs 的返回值没有 band。
  assert.match(read('home.mjs'), /visual\.band\?\.length/);
  // 旧 looks.mjs 切场合时要靠它数人数。
  assert.match(read('home.mjs'), /mountLookbook\([^{]*\{[\s\S]*?getStylists: \(\) => currentCtx\.state\.stylists/);
  // 旧 home.mjs 会把这两项直接写进页面。
  const visual = getStylistVisual(seedStylists[0]);
  assert.deepEqual([typeof visual.motifSvg, typeof visual.materialLabel], ['string', 'string']);
});

test('the occasion button does not promise a number the kept filters would change', () => {
  const html = renderLookbookMarkup(seedStylists, 'commute', 'f');
  const label = plain(html.match(/<button[^>]*data-filter-scene[\s\S]*?<\/button>/)[0]);
  assert.match(label, /按「通勤」挑人/);
  assert.doesNotMatch(label, /\d|位/);
});

test('a chosen time slot keeps its own colors under the mouse', () => {
  const hover = read('theme.css').match(/\n(\.slot-option:hover[^{]*)\{/)[1];
  assert.match(hover, /:not\(:has\(> input:checked\)\)/);
  assert.match(hover, /:not\(\.is-selected\)/);
});

test('a fresh link to the directory is scrolled to, while refresh and back are left to the browser', () => {
  assert.match(read('silk-entry.mjs'), /from '\.\/home\.mjs';[\s\S]*start\(home\)/);
  const app = read('app.mjs');
  const fresh = app.indexOf('const freshEntry = history.state?.scNavId == null;');
  assert.ok(fresh > 0 && fresh < app.indexOf('history.replaceState({ ...(history.state || {}), scNavId: currentNavId }'), '要在写入标记之前判断');
  assert.match(app, /\n\s*render\(\);\n\s*if \(freshEntry && isAnchorPath\(location\.hash\.slice\(1\)\)\) \{/);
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

test('each stylist card has its own fabric, weave, mark and three colors, with area, budget and bio up front', () => {
  const css = read('theme.css');
  const visuals = seedStylists.map(person => getStylistVisual(person));
  for (const key of ['fabric', 'weave', 'mark']) assert.equal(new Set(visuals.map(v => v[key])).size, 8, key);
  assert.deepEqual([visuals[0].mark, visuals[7].mark], ['01 · 禾', '08 · 朴']);
  seedStylists.forEach((person, i) => {
    const card = stylistCard(person, i);
    assert.equal(visuals[i].band.length, 3);
    assert.ok(css.includes('.look-fabric[data-weave="' + visuals[i].weave + '"]'), visuals[i].weave);
    for (const text of [person.bio, person.area, person.budget, 'AI 示意图 · 非本人照片']) assert.ok(card.includes(text), text);
    assert.doesNotMatch(card, /stylist-reason/, '没按场合筛选时不写理由');
  });
  // 筛选后排第一位，小印记也还是自己的编号。
  assert.match(stylistCard(seedStylists[4], 0, 'travel'), /05 · 岚/);
});

test('the first two covers download right after the hero photo, the rest wait until you scroll', () => {
  const covers = [0, 1, 2].map(() => ({ loading: 'lazy' }));
  const loading = () => covers.map(cover => cover.loading);
  let arrive;
  loadFirstCovers({ complete: false, addEventListener: (type, run) => { assert.equal(type, 'load'); arrive = run; } }, () => covers);
  assert.deepEqual(loading(), ['lazy', 'lazy', 'lazy'], '不和首屏图抢');
  arrive();
  assert.deepEqual(loading(), ['eager', 'eager', 'lazy']);
  const again = [{ loading: 'lazy' }];
  loadFirstCovers({ complete: true }, () => again);
  assert.equal(again[0].loading, 'eager');
});

test('filtering by any occasion gives every match a reason of its own', () => {
  assert.equal(SCENES.length, 5);
  for (const scene of SCENES) {
    const found = seedStylists.filter(person => person.sceneIds.includes(scene.id));
    assert.ok(found.length, scene.id);
    const reasons = found.map(person => {
      const reason = STYLIST_COPY[person.id].reasons[scene.id];
      assert.ok(reason, person.name + ' 缺 ' + scene.label);
      assert.ok(plain(stylistCard(person, 0, scene.id)).includes(scene.label + '：' + reason));
      return reason;
    });
    assert.equal(new Set(reasons).size, found.length, scene.label);
  }
  // 理由只写给真的会被筛出来的人。
  seedStylists.forEach(person => assert.deepEqual(Object.keys(STYLIST_COPY[person.id].reasons).sort(), [...person.sceneIds].sort()));
  assert.match(sceneReason({ id: 'new-1', styles: '简约通勤' }, 'date'), /简约通勤/);
});

test('anyone an occasion filter finds also lists that occasion under what they are good at', () => {
  const applicant = { ...apply({ name: '小满', bio: '爱逛街', styles: '简约', city: '广州', area: '北京路', available: [10, 21], adult: true, code: true }), id: 'new-1', status: 'approved' };
  // 旧版页面存下来的申请写的是“日常穿搭”。
  const saved = refreshSeedDisplay({ stylists: structuredClone([...seedStylists, applicant, { ...applicant, id: 'old-1', scene: '日常穿搭' }]) }).stylists;
  for (const scene of SCENES) {
    const found = findStylists(saved, { scene: scene.id });
    assert.ok(found.length, scene.label);
    for (const person of saved) {
      assert.equal(person.scene.includes(scene.label), found.includes(person), person.name + ' · ' + scene.label + '：' + person.scene);
    }
  }
});

test('each detail page has its own fictional example within 60 characters and no repeated four steps', () => {
  const examples = seedStylists.map(person => STYLIST_COPY[person.id].example);
  examples.forEach((example, i) => {
    assert.equal(example.length, 3);
    assert.ok([...example.join('')].length <= 60, seedStylists[i].name + ' ' + example.join('').length);
    assert.match(example[1], /？$/);
  });
  for (const part of [0, 1, 2]) assert.equal(new Set(examples.map(example => example[part])).size, 8);
  const source = read('detail.mjs');
  assert.match(source, /比如你这样来找我<small>虚构示例<\/small>/);
  assert.doesNotMatch(source, /SERVICE_STEPS|service-steps|这次会怎么进行/);
});

test('the 2 hour plan is the only featured one and does not claim to be popular', () => {
  const html = renderServiceOverviewMarkup(CONFIG);
  const cards = html.split('<article').slice(1);
  assert.deepEqual(cards.map(card => card.includes('is-featured')), [false, true, false]);
  assert.match(cards[1], /第一次来建议这个/);
  assert.deepEqual(cards.map(card => /class="quiet plan-pick"/.test(card)), [true, false, true]);
  assert.doesNotMatch(html, /最多人|最受欢迎|热门|热销/);
});

test('the unused font is gone and nothing points at it', () => {
  assert.equal(fs.existsSync(new URL('fonts/editorial-serif.woff', import.meta.url)), false);
  for (const file of ['theme.css', 'app.css', 'card.css', 'index.html']) assert.doesNotMatch(read(file), /editorial-serif/, file);
});

test('the homes and the booking page use the same words for custom plans, the full plan and usual prices', () => {
  const read = name => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
  assert.equal(PLANS.find(plan => plan.id === 'full').text, '发型、衣服、鞋包、配饰都看一遍，搭好一整身。不要的可以去掉。');
  const magazine = read('./styles/magazine/magazine.mjs');
  assert.match(magazine, /\$\{plan\.title\} · \$\{plan\.hours\} 小时 · /);
  assert.doesNotMatch(magazine, /已选自定义|item\.text\.replace/);
  assert.match(read('./detail.mjs'), /<dt>常配的价位<\/dt>/);
  assert.match(read('./styles/minimal/app.mjs'), /\['常配的价位', person\.budget\]/);
});
