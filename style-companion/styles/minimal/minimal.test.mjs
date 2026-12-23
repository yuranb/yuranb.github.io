import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { OCCASIONS, GENDERS, GOODS_BUDGETS, SERVICES, STYLES } from '../../service-content.mjs';
import { seedStylists } from '../../config.mjs';
import { ITEMS, LOOKS, PLACES, SLOTS, WOMENS_BAGS, MAX_CHARS, MAX_LINES, cardFor, changeAt, lookFor, orderOf, placeFor, planFor } from './looks.mjs';
import { FACES } from './stylists.mjs';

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
  assert.match(page, /年龄、体重不影响卡片/);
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
