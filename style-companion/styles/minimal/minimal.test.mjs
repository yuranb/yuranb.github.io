import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { OCCASIONS, GENDERS, GOODS_BUDGETS, SERVICES, STYLES } from '../../service-content.mjs';
import { seedStylists } from '../config.mjs';
import { ITEMS, LOOKS, PLACES, SLOTS, WOMENS_BAGS, MAX_CHARS, MAX_LINES, cardFor, changeAt, lookFor, orderOf, placeFor, planFor } from './looks.mjs';
import { FACES } from './stylists.mjs';
import { answersFrom, handoffFrom, hoursOf, summary, touchedFields } from './carry.mjs';
import { hourlyCents, money } from './price.mjs';
import { samplePhotos } from '../../brief.mjs';
import { freshState, STORAGE_KEY } from '../../store.mjs';

const image = id => new URL('./img/' + id + '.webp', import.meta.url);
const everyLook = function* () {
  for (const { id: occasion } of PLACES) for (const gender of [...GENDERS, undefined]) for (const style of [undefined, ...STYLES]) yield { occasion, gender, style };
};

test('极简版：每张形象卡片不超过 5 行、每行不超过 24 字', () => {
  for (const base of everyLook()) for (const height of [undefined, 150, 164, 172, 188]) for (const budget of [undefined, ...GOODS_BUDGETS]) {
    const card = cardFor({ ...base, height, budget });
    assert.ok(card.lines.length >= 4 && card.lines.length <= MAX_LINES);
    for (const line of card.lines) assert.ok([...line].length <= MAX_CHARS, line);
  }
});

test('极简版：每套 5 到 7 件，图片都在，三个颜色都来自摆出来的衣物', () => {
  assert.deepEqual(PLACES.map(({ id }) => id), Object.keys(LOOKS));
  assert.ok(OCCASIONS.every(({ id }) => PLACES.some(place => place.id === id)));
  for (const base of everyLook()) {
    const { items, colors } = lookFor(base.occasion, base.gender, base.style);
    const names = Object.values(items), tag = JSON.stringify(base);
    assert.ok(names.length >= 5 && names.length <= 7, tag);
    assert.equal(orderOf(items).length, names.length, tag);
    assert.ok(Object.keys(items).every(slot => SLOTS.includes(slot)));
    for (const name of names) assert.ok(ITEMS[name] && existsSync(image(name)), name);
    assert.equal(new Set(colors.map(([name]) => name)).size, 3, tag);
  }
});

test('极简版：男客人不配女式手提包，也不配裙子', () => {
  for (const base of everyLook()) if (base.gender !== '女') {
    const { items } = lookFor(base.occasion, base.gender, base.style);
    assert.ok(!WOMENS_BAGS.includes(items.bag), JSON.stringify(base));
    assert.ok(!['satin', 'pleated', 'mary', 'mary-black'].some(id => Object.values(items).includes(id)), JSON.stringify(base));
  }
});

test('极简版：卡片上提到的衣物都在桌上', () => {
  const words = { 牛仔外套: ['denim'], 条纹: ['tee-stripe'], 卫衣: ['hoodie'], 米白裤: ['pants-cream'], 驼色西装: ['blazer-camel'], 浅蓝衬衫: ['shirt'], 白衬衫: ['shirt-white'], 乐福鞋: ['loafer', 'loafer-brown'],
    皮带: ['belt'], 靴子: ['boots', 'boots-black'], 围巾: ['scarf', 'scarf-plaid'], 大衣: ['coat', 'coat-cream'], 裙腰: ['satin', 'pleated'], 裙子: ['satin', 'pleated'], 裤脚: ['pants-cream', 'pants-char', 'pants-grey', 'chino', 'jeans', 'jeans-dark'],
    麂皮衬衫: ['overshirt'], 开衫: ['cardigan'], 白球鞋: ['sneaker'], 凉鞋: ['sandals'], 草帽: ['sunhat'], 贝雷帽: ['beret'], 棒球帽: ['cap'], 双肩包: ['backpack'], 缎面裙: ['satin'], 耳环: ['earrings'], 玛丽珍: ['mary'], 白鞋: ['sneaker'] };
  for (const base of everyLook()) for (const height of [undefined, 150, 188]) for (const budget of GOODS_BUDGETS) {
    const { lines, look } = cardFor({ ...base, height, budget });
    const there = Object.values(look.items);
    for (const line of lines) for (const [word, ids] of Object.entries(words)) {
      // “避开白裙”“短裤换长裤”这类说的是不穿的，不在上表里。
      if (line.includes(word) && !line.includes('可以省')) assert.ok(ids.some(id => there.includes(id)), JSON.stringify(base) + line);
    }
  }
});

test('极简版：风格会改卡片；年龄和体重不影响卡片内容，页面也这样写明', () => {
  for (const { id: occasion } of PLACES) for (const gender of ['女', '男']) for (const style of STYLES.filter(item => !item.startsWith('说不清'))) {
    assert.notDeepEqual(cardFor({ occasion, gender, style }).lines, cardFor({ occasion, gender }).lines, occasion + gender + style);
  }
  const base = { occasion: 'daily', gender: '女', height: 165 };
  assert.deepEqual(cardFor({ ...base, weight: 40 }), cardFor({ ...base, weight: 110 }));
  assert.deepEqual(cardFor({ ...base, age: '18–24 岁' }).look, cardFor({ ...base, age: '55 岁以上' }).look);
  const page = readFileSync(new URL('./app.mjs', import.meta.url), 'utf8');
  assert.match(page, /年龄、体重不影响。/);
  assert.doesNotMatch(page, /估尺码|尺码有数/);
});

test('极简版：旅行分冷热两套，裙装的预算建议说裙子', () => {
  assert.equal(lookFor('travel-warm', '女').items.outer, 'shirt-white');
  assert.equal(placeFor('travel-warm').scene, 'travel');
  assert.match(cardFor({ occasion: 'date', gender: '女', budget: '300–800 元' }).lines.at(-1), /裙子和鞋/);
  assert.match(cardFor({ occasion: 'date', gender: '男', budget: '300–800 元' }).lines.at(-1), /裤子和鞋/);
});

test('极简版：选了风格，桌上换的那件说得出名字', () => {
  const answers = { occasion: 'daily', gender: '女', style: '复古' };
  assert.deepEqual(changeAt(answers, 'style', 6).swapped, ['麂皮衬衫']);
  assert.deepEqual(changeAt({ occasion: 'daily' }, 'occasion', 1), { swapped: [], added: ['白 T 恤'] });
});

test('极简版：每个有场景的场合都能推荐到人，换场合推荐不同', () => {
  const names = id => seedStylists.filter(person => person.sceneIds.includes(placeFor(id).scene)).map(person => person.name);
  for (const { id, scene } of PLACES) assert.equal(names(id).length > 0, Boolean(scene), id);
  assert.notDeepEqual(names('commute'), names('date'));
});

test('极简版：图片总量不超过 1.2 MB，没有用不到的图', () => {
  const dir = new URL('./img/', import.meta.url), files = readdirSync(dir);
  const plans = new URL('./plans/', import.meta.url);
  assert.deepEqual(readdirSync(plans).sort(), ['commute-f.webp', 'commute-m.webp', 'daily-f.webp', 'date-f.webp']);
  const total = [dir, plans].flatMap(base => readdirSync(base).map(file => new URL(file, base))).reduce((sum, url) => sum + statSync(url).size, 0);
  assert.ok(total <= 1.2 * 1024 * 1024, String(total));
  const code = ['./looks.mjs', './app.mjs', './stylists.mjs', './index.html'].map(file => readFileSync(new URL(file, import.meta.url), 'utf8')).join('');
  for (const file of files) assert.ok(code.includes(file.replace('.webp', '')), file);
});

test('极简版：八位搭配师各有不同的颜色、东西和适合谁', () => {
  for (const key of ['who', 'item', 'ground']) assert.equal(new Set(seedStylists.map(person => FACES[person.id][key])).size, 8);
});

test('极简版：建议时长随想帮的项目增加', () => {
  assert.equal(planFor(['outfit']).hours, 1);
  assert.equal(planFor(['outfit', 'shoes']).hours, 2);
  assert.equal(planFor(SERVICES.map(item => item.id)).hours, 3);
});

test('极简版：问答带去预约页的资料，答过的才带，跳过的清掉', () => {
  assert.deepEqual(handoffFrom({}), {});
  assert.deepEqual(handoffFrom({ gender: '女', height: 165, age: undefined, style: undefined }), { gender: '女', age: undefined, height: 165, styles: [] });
  assert.deepEqual(handoffFrom({ occasion: 'travel-warm' }), { occasion: 'travel', note: '热天旅行。' });
  assert.deepEqual(handoffFrom({ occasion: 'travel' }), { occasion: 'travel', note: '冷天旅行。' });
  assert.deepEqual(handoffFrom({ occasion: 'date', style: '复古' }), { occasion: 'date', note: undefined, styles: ['复古'] });
  for (const { id } of PLACES) assert.ok(OCCASIONS.some(place => place.id === handoffFrom({ occasion: id }).occasion), id);
});

test('极简版：选过的服务和时长一起带走，跟首页说的是同一档', () => {
  const ids = SERVICES.map(service => service.id);
  for (const services of [undefined, [], ['hair'], ['outfit', 'shoes'], ['analysis'], ['analysis', 'hair'], ids]) {
    const data = handoffFrom({ services });
    assert.equal(data.hours, planFor(services).hours);
    assert.ok(data.services.length && data.services.every(id => ids.includes(id)));
    assert.equal(new Set(data.services).size, data.services.length);
    if (services?.includes('analysis')) assert.ok(planFor(services).core.every(id => data.services.includes(id)), '形象分析这一档必做的要带齐');
  }
});

test('极简版：从预约页回来，首页填回最后的选择；没动过的不再传', () => {
  const data = { occasion: 'travel', note: '热天旅行。左肩容易滑', gender: '女', height: 170, styles: ['简约', '复古'] };
  const answers = answersFrom(data, { hours: 2, services: ['outfit'] });
  assert.equal(answers.occasion, 'travel-warm');
  assert.equal(hoursOf(answers), 2);
  assert.deepEqual(summary(answers).map(([, text]) => text), ['热天旅行', '女', '170 cm', '简约、复古', '约 2 小时']);
  assert.deepEqual(answersFrom({}, null), {});
  assert.deepEqual(summary({}), []);
  assert.equal(hoursOf({}), 1);
  assert.deepEqual(touchedFields(new Set(['height', 'services', 'style', 'occasion'])), ['height', 'plan', 'styles', 'occasion', 'note']);
});

test('极简版：换场合只换冷热那一句，客户自己写的备注留着', () => {
  assert.equal(handoffFrom({ occasion: 'travel-warm' }, '左肩容易滑').note, '热天旅行。左肩容易滑');
  assert.equal(handoffFrom({ occasion: 'travel' }, '热天旅行。左肩容易滑').note, '冷天旅行。左肩容易滑');
  assert.equal(handoffFrom({ occasion: 'date' }, '热天旅行。左肩容易滑').note, '左肩容易滑');
  assert.equal(handoffFrom({ occasion: 'date' }, '热天旅行。').note, undefined);
  assert.equal(handoffFrom({ occasion: 'travel' }, '长'.repeat(498)).note, '长'.repeat(498));
  // 句号删掉了也认，不会写成两句
  assert.equal(handoffFrom({ occasion: 'travel-warm' }, '热天旅行').note, '热天旅行');
  assert.equal(handoffFrom({ occasion: 'travel' }, '热天旅行').note, '冷天旅行。');
  assert.equal(handoffFrom({ occasion: 'date' }, '热天旅行\n左肩容易滑').note, '左肩容易滑');
  // 不在开头，或者和后面连成一句，都是客户自己的话
  for (const own of ['上次是热天旅行。这次买通勤装。', '热天旅行的时候容易出汗。']) {
    assert.equal(handoffFrom({ occasion: 'commute' }, own).note, own);
    assert.equal(handoffFrom({ occasion: 'travel' }, own).note, '冷天旅行。' + own);
  }
});

test('极简版：备注开头看不出冷热，首页就当没答，让客户再选', () => {
  for (const [note, occasion] of [['热天旅行。', 'travel-warm'], ['热天旅行', 'travel-warm'], ['冷天旅行', 'travel'], ['冷天旅行。上次是热天旅行。', 'travel']]) {
    assert.equal(answersFrom({ occasion: 'travel', note }).occasion, occasion, note);
  }
  for (const note of [undefined, '左肩容易滑', '这次是热天旅行。希望凉快一点。']) {
    const answers = answersFrom({ occasion: 'travel', note });
    assert.ok(!Object.hasOwn(answers, 'occasion'), note);
    assert.deepEqual(summary(answers), [['occasion', '旅行，冷天还是热天？']]);
  }
  // 首页认得出的冷热，搭配师填示例时也要一样
  for (const note of ['热天旅行。', '热天旅行', '热天旅行的时候容易出汗。', '冷天旅行', '冷天旅行。上次是热天旅行。']) {
    const warm = answersFrom({ occasion: 'travel', note }).occasion === 'travel-warm';
    assert.equal(samplePhotos({ occasion: 'travel', gender: '女', note })[0].id === 'travel-f-warm', warm, note);
  }
});

test('极简版：软尺和预约页同一个范围', () => {
  const app = read('./app.mjs');
  for (const [key, low, high] of [['height', 120, 220], ['weight', 30, 200]]) {
    assert.match(app, new RegExp("key: '" + key + "'.*min: " + low + ', max: ' + high + ','));
    assert.ok(read('../../brief.mjs').includes(`b.${key} >= ${low} && b.${key} <= ${high}`), '预约页的范围变了：' + key);
  }
});

test('极简版：首页金额用平台现在的价，默认 200，读不到就用默认', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = value => Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => key === STORAGE_KEY ? value : null } });
  try {
    store(null);
    assert.equal(money(3), '¥600');
    const state = freshState();
    state.config.hourlyCents = 24050;
    store(JSON.stringify(state));
    assert.equal(hourlyCents(), 24050);
    assert.equal(money(1), '¥240.50');
    assert.equal(money(2), '¥481');
    store('坏的');
    assert.equal(money(1), '¥200');
  } finally {
    if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage;
  }
  assert.doesNotMatch(readFileSync(new URL('./app.mjs', import.meta.url), 'utf8'), /CONFIG/);
});

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');

test('极简版：约人直达预约页，选人留在本页，没有路回丝绸版首页或风格总览', () => {
  const html = read('./index.html'), app = read('./app.mjs');
  assert.match(html, /class="go" href="#who"/);
  assert.match(html, /href="\.\.\/\.\.\/index\.html\?style=minimal#orders"[^>]*>我的订单</);
  assert.deepEqual([...html.matchAll(/href="([^"]*index\.html[^"]*)"/g)].map(match => match[1]), ['./index.html', '../../index.html?style=minimal#orders']);
  assert.doesNotMatch(html + app, /返回风格总览|#home/);
  assert.match(app, /bookingUrl\('minimal', person\.id\)[^\n]*onclick: leave/);
  // 存没存上都要能走：点“约某某”的处理不能返回结果
  assert.match(app, /function leave\(\) \{\n  save\(\);\n  if \(kept\) touched\.clear\(\);\n\}/);
  assert.match(app, /没能保存答案，预约时请再选一次。/);
  // 同一个模块只能有一种地址，版本号跟共用页走
  const shared = read('../../detail.mjs').match(/handoff\.mjs(\?v=\d+)?/)[0];
  assert.ok(app.includes("from '../../" + shared + "'"), shared);
});

test('极简版：皮肤只管自己这一版，不往外请求，引用的文件都在', () => {
  const css = read('./skin.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css.replaceAll("xmlns='http://www.w3.org/2000/svg'", ''), /https?:|@import/);
  for (const [, file] of css.matchAll(/url\("(\.[^"]+)"\)/g)) assert.ok(existsSync(new URL(file, import.meta.url)), file);
  for (const [, selector] of css.matchAll(/([^{}]+)\{/g)) {
    if (/^\s*@/.test(selector)) continue;
    // 逗号可能在括号里，只拆最外层
    let depth = 0, parts = [''];
    for (const c of selector) { depth += c === '(' ? 1 : c === ')' ? -1 : 0; if (c === ',' && !depth) parts.push(''); else parts[parts.length - 1] += c; }
    for (const part of parts) assert.ok(part.trim().startsWith('html[data-skin="minimal"]'), part.trim());
  }
});
