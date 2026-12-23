import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGE_RANGES, OCCASIONS, GENDERS, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { CONFIG, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import { LOOK_GENDERS, LOOK_OCCASIONS, MAX_LINE, PRESETS, buildCard, matchStylists, readNumber, resolveLook } from './card.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('journal style.json matches overview contract', () => {
  const raw = fs.readFileSync(path.join(HERE, 'style.json'), 'utf8');
  const meta = JSON.parse(raw);
  assert.equal(meta.slug, 'journal');
  assert.ok(meta.name && meta.name.length > 0);
  assert.ok(meta.tagline && [...meta.tagline].length <= 20, `tagline too long: ${meta.tagline}`);
  assert.equal(Array.isArray(meta.mood), true);
  assert.equal(meta.mood.length, 3);
  assert.match(meta.color, /^#[0-9a-fA-F]{6}$/);
  assert.match(meta.ink, /^#[0-9a-fA-F]{6}$/);
});

// 只模拟接口形状，不依赖共用照片文件。
const PHOTOS = {
  女: { src: 'f.webp', alt: '示意', title: '开衫配牛仔裤', items: ['鼠尾草绿针织开衫', '米白打底背心', '浅蓝直筒牛仔裤', '米白帆布托特包', '米白帆布鞋'], colors: [1, 2, 3].map(n => ({ label: `色${n}`, hex: '#7E987F' })), lines: ['绿开衫配浅蓝牛仔裤', '第二句', '第三句', '第四句'] },
  男: { src: 'm.webp', alt: '示意', title: 'Polo 配工装裤', items: ['藏蓝短袖 Polo 衫', '卡其工装裤', '军绿斜挎包', '白色板鞋'], colors: [1, 2, 3].map(n => ({ label: `色${n}`, hex: '#22304A' })), lines: ['藏蓝 Polo 配卡其裤'] },
};
const SKIRT = { ...PHOTOS.女, items: ['浅蓝衬衫', '深灰半身长裙', '黑色乐福鞋', '黑色托特包'], lines: ['浅蓝衬衫配深灰长裙'] };
const line = (card, key) => card.lines.find(item => item.key === key)?.text;

test('card stays within 3 lines of 24 characters for every answer combination', () => {
  for (const occasion of LOOK_OCCASIONS) for (const gender of LOOK_GENDERS) for (const photo of [PHOTOS[gender], SKIRT, null]) {
    for (const goal of ['', ...GOALS]) for (const budget of ['', ...GOODS_BUDGETS]) for (const age of ['', ...AGE_RANGES]) for (const height of [null, 150, 165, 185]) {
      const card = buildCard({ occasion, gender, goal, budget, age, height }, photo);
      assert.ok(card.lines.length <= 3);
      for (const { text } of card.lines) assert.ok([...text].length <= MAX_LINE, `too long: ${text}`);
      assert.equal(card.colors.length, photo ? 3 : 0);
    }
  }
});

test('missing answers are asked for, and 其他 lets the customer choose the look', () => {
  assert.equal(resolveLook({}).need, 'occasion');
  assert.equal(resolveLook({ occasion: 'daily' }).need, 'gender');
  assert.equal(resolveLook({ occasion: 'daily', gender: '其他' }).need, 'lookGender');
  assert.equal(resolveLook({ occasion: 'daily', gender: '其他', lookGender: '男' }).gender, '男');
  assert.equal(resolveLook({ occasion: 'other', gender: '女' }).need, 'lookOccasion');
  assert.equal(resolveLook({ occasion: 'other', lookOccasion: 'travel', gender: '女' }).occasion, 'travel');
  for (const { id } of OCCASIONS) for (const gender of GENDERS) {
    const look = resolveLook({ occasion: id, lookOccasion: 'date', gender, lookGender: '女' });
    assert.equal(look.need, null);
    assert.ok(LOOK_OCCASIONS.includes(look.occasion));
  }
  assert.match(buildCard({ occasion: 'interview', gender: '男' }, PHOTOS.男).note, /面试先参考上班通勤/);
});

test('height, age, budget and goal each change the card; weight never does', () => {
  const base = { occasion: 'daily', gender: '男', height: 175, age: AGE_RANGES[1], budget: GOODS_BUDGETS[0], goal: GOALS[0], weight: 65 };
  const card = extra => buildCard({ ...base, ...extra }, PHOTOS.男);
  assert.notEqual(line(card({ height: 165 }), 'fit'), line(card(), 'fit'));
  assert.notEqual(line(card({ age: AGE_RANGES[4] }), 'fit'), line(card(), 'fit'));
  assert.equal(new Set(GOODS_BUDGETS.map(budget => line(card({ budget }), 'buy'))).size, GOODS_BUDGETS.length);
  assert.equal(new Set(GOALS.map(goal => line(card({ goal }), 'buy'))).size, GOALS.length);
  assert.deepEqual(card({ weight: 110 }), card());
});

test('advice only names garments that are in the photo, and skirts never get trouser advice', () => {
  for (const photo of [...Object.values(PHOTOS), SKIRT]) for (const budget of GOODS_BUDGETS.slice(0, 3)) {
    const named = line(buildCard({ occasion: 'daily', gender: '女', budget }, photo), 'buy').replace('先买：', '').split('和');
    for (const item of named) assert.ok(photo.items.some(full => full.includes(item)), `${item} is not in the photo`);
  }
  for (const height of [150, 165, 180]) for (const goal of GOALS) {
    const text = buildCard({ occasion: 'commute', gender: '女', height, goal }, SKIRT).lines.map(item => item.text).join('');
    assert.doesNotMatch(text, /裤/);
  }
  const bare = buildCard({ occasion: 'daily', gender: '女', budget: GOODS_BUDGETS[1] }, null);
  assert.match(line(bare, 'buy'), /最常穿的那件/);
});

test('number fields accept blanks, reject out-of-range input with a hint', () => {
  assert.deepEqual(readNumber('height', ' '), { value: null, error: '' });
  assert.equal(readNumber('height', '165').value, 165);
  assert.match(readNumber('height', '1.72').error, /140–210 厘米/);
  assert.match(readNumber('weight', '500').error, /35–150 公斤/);
  assert.match(readNumber('weight', 'abc').error, /35–150/);
});

test('presets, stylist matching and prices match the shared config', () => {
  assert.equal(PRESETS.length, 3);
  for (const preset of PRESETS) assert.equal(buildCard(preset.profile, PHOTOS[preset.profile.gender]).lines.length, 3);
  assert.equal(matchStylists({ occasion: 'commute', gender: '男' }).length, 2);
  assert.ok(matchStylists({ occasion: 'newyear', gender: '男', style: '复古' })[0].styles.includes('复古'));
  assert.deepEqual([1, 2, 3].map(hours => price(hours, CONFIG).paid), [20000, 40000, 60000]);
  assert.equal(seedStylists.length, 8);
});

test('journal static files have zero external URLs, no split leaks, and required links/disclaimers', () => {
  const files = ['index.html', 'styles.css', 'app.mjs', 'card.mjs', 'icons.mjs'];
  for (const file of files) {
    const content = fs.readFileSync(path.join(HERE, file), 'utf8');
    // 排除 SVG 的标准 xmlns="http://www.w3.org/2000/svg"
    const cleaned = content.replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(cleaned, /https?:\/\//i, `${file} must not reference external URLs`);
    assert.doesNotMatch(content, /stylistCents/, `${file} must not reference stylistCents`);
    assert.doesNotMatch(content, /分成/, `${file} must not mention platform split`);
    assert.doesNotMatch(content, /¥\s?50(?:\.00)?\b|¥\s?150(?:\.00)?\b/, `${file} must not leak split amounts`);
    assert.doesNotMatch(content, /最常选|最受欢迎/, `${file} must not claim popularity`);
    assert.doesNotMatch(content, /小姐姐/, `${file} must stay respectful and neutral`);
  }

  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  assert.ok(html.includes('href="../../index.html#home"'), 'must link to ../../index.html#home');
  assert.ok(html.includes('href="../index.html"'), 'must link back to ../index.html');
  assert.ok(html.includes('演示版，不产生真实交易'), 'must include honest demo disclaimer');
  assert.ok(html.includes('只在公共商场'), 'must include public mall guarantee');
  assert.ok(html.includes('签到前全额退') || html.includes('全额退款'), 'must include refund guarantee');
  assert.ok(html.includes('不代付不推销'), 'must include no-upsell guarantee');
  assert.ok(html.includes('双方须满 18 岁'), 'must include 18+ guarantee');
  assert.ok(html.includes('留到眉毛'), 'must include real-case voice');
});

test('all referenced shared images exist on disk and total under 1.2 MB', () => {
  const app = fs.readFileSync(path.join(HERE, 'app.mjs'), 'utf8');
  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  const swatches = [...app.matchAll(/s\d: \['([a-z]+)'/g)].map(m => `../../assets/swatch-${m[1]}.webp`);
  assert.equal(new Set(swatches).size, 8);
  const files = new Set([...swatches, ...[...html.matchAll(/\.\.\/\.\.\/assets\/[a-z0-9-]+\.webp/g)].map(m => m[0])]);
  const bytes = [...files].reduce((sum, file) => sum + fs.statSync(path.resolve(HERE, file)).size, 0);
  assert.ok(bytes < 1.2 * 1024 * 1024, `images exceed 1.2 MB: ${bytes}`);
});
