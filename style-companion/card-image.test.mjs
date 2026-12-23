import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bindSaveCard, cardContent, deliver, layoutCard, wrapText } from './card-image.mjs';
import { exampleImagePlan, exampleSheet, matchingPhoto, renderSheet } from './brief.mjs';
import { CARD_LINE_MAX, OCCASIONS } from './service-content.mjs';

const brief = patch => ({ occasion: 'commute', services: ['analysis', 'hair', 'outfit', 'shoes', 'bags', 'accessories'], gender: '女', age: '25–34 岁', height: 163, weight: 52.5,
  size: 'M', styles: ['简约'], goals: ['显高'], avoid: '', budget: '300–800 元', note: '下周入职', ...patch });
const order = (hours, patch) => {
  const b = brief(patch);
  const sheet = exampleSheet(b);
  return { id: 'order-77', hours, brief: b, sheet, imagePlan: hours === 3 ? exampleImagePlan(b, sheet.look) : undefined, endedAt: 1 };
};
const content = entry => cardContent(entry, look => matchingPhoto(entry.brief, look), entry.imagePlan);
// 汉字一格，其他半格，够用来检查换行。
const measure = (text, font) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 1 : .55), 0) * Number(font.match(/(\d+)px/)[1]);
const texts = card => layoutCard(card, measure).ops.filter(op => op.text).map(op => op.text);

test('wrapping keeps every character, never overflows and never starts a line with punctuation', () => {
  const size = text => measure(text, '10px');
  for (const text of ['深蓝外套搭白色内搭，和直筒裤，上班开会都够正式。', '选（合身的）、别太紧！好吗？', '奶油色T 恤、A 字裙和 Uniqlo U 2024-05 款', 'supercalifragilisticexpialidocious', '第一行\n第二行']) {
    for (const width of [40, 60, 95, 400]) {
      const lines = wrapText(text, width, size);
      assert.equal(lines.join('').replace(/\s/g, ''), text.replace(/\s/g, ''));
      for (const line of lines) {
        assert.ok(size(line) <= width, line);
        assert.doesNotMatch(line, /^[，。、；：！？）]/);
      }
    }
  }
  assert.ok(wrapText('奶油色T 恤', 38, size).includes('T 恤'));
});

test('the picture says what the card says and leaves out private details and the order number', () => {
  for (const { id } of OCCASIONS) for (const hours of [1, 2, 3]) {
    const entry = order(hours, { occasion: id });
    const card = content(entry);
    assert.equal(card.looks.length, hours === 3 ? 2 : 1);
    for (const look of card.looks) {
      assert.equal(look.badge, 'AI 示意图');
      assert.equal(look.colors.length, 3);
    }
    const all = texts(card).join('');
    assert.doesNotMatch(all, /163|52\.5|25–34|岁|order-77|下周入职|undefined|null/);
    for (const text of [entry.sheet.summary, entry.sheet.extras, entry.sheet.hairNow, '为什么适合你', '头发现在', '鞋包配饰', ...hours === 3 ? [entry.imagePlan.colors, entry.imagePlan.cut, entry.imagePlan.secondSummary] : []]) {
      assert.ok(all.includes(text.replace(/\s/g, '')) || all.includes(text), text);
    }
  }
});

test('the longest lines and drawn outfits still fit, with nothing on top of anything else', () => {
  const long = '深蓝外套搭白色内搭和直筒裤，上班开会都够正式了吧'.slice(0, CARD_LINE_MAX);
  for (const hours of [1, 3]) {
    const entry = order(hours);
    entry.sheet.look = { outer: ['jacket', 'navy'], top: ['tee', 'white'], bottom: ['straight', 'charcoal'], shoes: ['sneaker', 'red'] };
    for (const key of ['summary', 'extras', 'hairNow', 'hairNext']) entry.sheet[key] = long;
    if (entry.imagePlan) for (const key of ['colors', 'cut', 'secondSummary']) entry.imagePlan[key] = long;
    const card = content(entry);
    assert.equal(card.looks[0].badge, '绘图示意 · 近似款式');
    const { width, height, ops } = layoutCard(card, measure);
    assert.equal(width, 1080);
    const words = ops.filter(op => op.text).map(op => ({ ...op, size: Number(op.font.match(/(\d+)px/)[1]), right: op.x + measure(op.text, op.font) }));
    words.forEach((a, index) => {
      assert.ok(a.x >= 0 && a.right <= width && a.y < height, a.text);
      for (const b of words.slice(index + 1)) {
        assert.ok(a.right <= b.x || b.right <= a.x || Math.abs(a.y - b.y) >= Math.min(a.size, b.size), a.text + ' / ' + b.text);
      }
    });
  }
});

test('only the customer gets the save button, on both kinds of card', () => {
  for (const hours of [1, 3]) {
    assert.match(renderSheet(order(hours), 'customer'), /<\/section><div class="save-card" data-save-card="order-77"><button type="button" class="quiet">保存成图片/);
    assert.doesNotMatch(renderSheet(order(hours), 'stylist'), /save-card/);
  }
  assert.doesNotMatch(renderSheet({ ...order(1), sheet: undefined }, 'customer'), /save-card/);
});

test('a phone shares the file, closing the share sheet is fine, and anything else downloads', async () => {
  const blob = new Blob(['x'], { type: 'image/png' });
  const run = async (share, touch = true, canShare = () => true) => {
    const log = [];
    const message = await deliver(blob, '形象卡片.png', { touch, nav: { canShare, share: async data => { log.push('share ' + data.files[0].name); share?.(); } }, download: (_, name) => log.push('download ' + name) });
    return [log.join(), message];
  };
  const fail = name => () => { throw Object.assign(new Error(name), { name }); };
  assert.deepEqual(await run(), ['share 形象卡片.png', '']);
  assert.deepEqual(await run(fail('AbortError')), ['share 形象卡片.png', '']);
  assert.equal((await run(fail('NotAllowedError')))[0], 'share 形象卡片.png,download 形象卡片.png');
  for (const args of [[null, false], [null, true, () => false], [null, true, null]]) {
    const [log, message] = await run(...args);
    assert.equal(log, 'download 形象卡片.png');
    assert.match(message, /开始下载/);
  }
});

test('saving runs once at a time and a failure is explained in plain words', async () => {
  renderSheet(order(1), 'customer');
  const button = {};
  const status = {};
  const box = { dataset: { saveCard: 'order-77' }, querySelector: selector => (selector === 'button' ? button : status) };
  const element = { querySelector: () => box };
  let drawn = 0;
  bindSaveCard(element, async card => { drawn++; assert.equal(card.looks.length, 1); return 'blob'; }, async () => '好了');
  const first = button.onclick();
  assert.equal(button.textContent, '正在画图…');
  await Promise.all([first, button.onclick()]);
  assert.deepEqual([drawn, button.textContent, status.textContent], [1, '保存成图片', '好了']);
  bindSaveCard(element, async () => { throw new TypeError('Failed to execute toBlob'); });
  await button.onclick();
  assert.match(status.textContent, /没存成.*截图/);
  assert.doesNotMatch(status.textContent, /[A-Za-z]/);
  bindSaveCard({ querySelector: () => null });
});

test('the image is made on the device', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('card-image.mjs', import.meta.url), 'utf8'), /https?:|fetch\(|XMLHttpRequest|sendBeacon/);
});
