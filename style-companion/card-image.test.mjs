import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bindSaveCard, cardTheme, deliver, layoutCard, loadPicture, wrapText } from './card-image.mjs';
import { exampleImagePlan, exampleSheet, renderSheet, validateDelivery } from './brief.mjs';
import { CARD_LINE_MAX, OCCASIONS } from './service-content.mjs';

const brief = patch => ({ occasion: 'commute', services: ['analysis', 'hair', 'outfit', 'shoes', 'bags', 'accessories'], gender: '女', age: '25–34 岁', height: 163, weight: 52.5,
  size: 'M', styles: ['简约'], goals: ['显高'], avoid: '', budget: '300–800 元', note: '下周入职', ...patch });
const order = (hours, patch) => {
  const b = brief(patch);
  const sheet = exampleSheet(b);
  return { id: 'order-77', hours, brief: b, sheet, imagePlan: hours === 3 ? exampleImagePlan(b, sheet.look) : undefined, endedAt: 1 };
};
// 页面上只放按钮和状态两个元素，够走完“渲染卡片，点保存”。
function mount(entry, draw, send) {
  const html = renderSheet(entry, 'customer');
  const button = {};
  const status = {};
  const box = { dataset: { saveCard: entry.id }, querySelector: selector => (selector === 'button' ? button : status) };
  globalThis.document = { querySelectorAll: () => (page.left ? [] : [box]) };
  const page = { html, button, status, left: false };
  bindSaveCard({ querySelector: () => box }, draw, send);
  return page;
}
async function content(entry) {
  let card;
  await mount(entry, async wanted => { card = wanted; }, async () => '').button.onclick();
  return card;
}
const plain = html => html.replace(/<[^>]+>/g, '');
// 汉字一格，其他半格，够用来检查换行。
const measure = (text, font) => [...text].reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 1 : .55), 0) * Number(font.match(/(\d+)px/)[1]);
const texts = card => layoutCard(card, measure).ops.filter(op => op.text).map(op => op.text);

test('two cuts start on separate left-aligned lines in the card and saved image', async () => {
  const entry = order(3, { occasion: 'travel', note: '热天旅行。' });
  const cuts = ['短袖衬衫配阔腿裤', '短开衫配直筒牛仔裤'];
  entry.imagePlan.cut = cuts.join('；');
  assert.ok(renderSheet(entry, 'customer').includes(cuts.join('\n')));
  const card = await content(entry);
  const lines = layoutCard(card, measure).ops.filter(op => cuts.includes(op.text));
  assert.deepEqual(lines.map(op => op.text), cuts);
  assert.equal(lines[0].x, lines[1].x);
  assert.ok(lines[0].y < lines[1].y);
  assert.equal(entry.imagePlan.cut, cuts.join('；'));
});

test('long custom cuts avoid stranding one or two characters', () => {
  const size = text => [...text].length;
  const cut = '短开衫配直筒牛仔裤';
  for (const width of [7, 8]) {
    const lines = wrapText(cut, width, size);
    assert.equal(lines.join(''), cut);
    assert.ok(lines.every(line => size(line) >= 3 && size(line) <= width));
  }
});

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
  // 组合表情当成一个字，正好在行尾也不拆。
  const emoji = ['👨‍👩‍👧', '1️⃣', '👍🏽', '👩‍💻'];
  for (const face of emoji) for (let width = 10; width < 120; width += 5) {
    const lines = wrapText('全家出游都穿' + face + '外套' + face.repeat(3), width, size);
    assert.equal(lines.join('').split(face).length, 5);
    assert.equal(lines.reduce((sum, line) => sum + line.split(face).length - 1, 0), 4, face + width);
  }
  const { Segmenter } = Intl;
  try {
    Intl.Segmenter = undefined;
    assert.deepEqual(wrapText('奶油色T 恤，好', 38, size), ['奶油色', 'T 恤，', '好']);
    assert.equal(wrapText('都穿👨‍👩‍👧外套', 20, size).join(''), '都穿👨‍👩‍👧外套');
  } finally {
    Intl.Segmenter = Segmenter;
  }
});

test('saved cards use the page heading, palette and first photo while silk keeps its original layout', async () => {
  for (const hours of [1, 3]) {
    const card = await content(order(hours, { occasion: 'travel', note: '热天旅行。' }));
    assert.deepEqual(layoutCard(card, measure, cardTheme(undefined, card)), layoutCard(card, measure));
    for (const [slug, paper, font, lead] of [
      ['magazine', '#f4f6f6', 'Dazi Song', '#fff'],
      ['window3d', '#fbfbf9', 'Helvetica Neue', '#17191c'],
      ['minimal', '#8FD1B4', 'MinimalSans', '#17150F'],
    ]) {
      const theme = cardTheme(slug, card);
      assert.equal(theme.paper, paper);
      const { ops } = layoutCard(card, measure, theme);
      const title = ops.filter(op => op.font?.includes(theme.size + 'px'));
      assert.equal(title.map(op => op.text).join(''), card.title);
      assert.ok(title.every(op => op.font.includes(font) && op.text.length > 1));
      assert.equal(ops.find(op => op.text?.startsWith('旅行穿')).color, lead);
      if (slug === 'magazine') assert.equal(ops[0].fill, '#741420');
      if (slug === 'window3d') assert.equal(theme.clips, true);
    }
  }
  for (const [occasion, paper] of [['daily', '#F6CE46'], ['commute', '#A9CFE8'], ['date', '#F3A9B6'], ['newyear', '#CB2F25']]) {
    const theme = cardTheme('minimal', await content(order(1, { occasion })));
    assert.equal(theme.paper, paper);
    assert.equal(theme.ink, occasion === 'newyear' ? '#FFF6E4' : '#17150F');
  }
});

test('the picture says what the card says and leaves out private details and the order number', async () => {
  for (const { id } of OCCASIONS) for (const hours of [1, 2, 3]) {
    const entry = order(hours, { occasion: id });
    const card = await content(entry);
    assert.equal(card.looks.length, hours === 3 ? 2 : 1);
    for (const look of card.looks) {
      assert.match(look.badge, /AI 示意图$/);
      assert.equal(look.colors.length, 3);
    }
    const all = texts(card).join('');
    assert.doesNotMatch(all, /163|52\.5|25–34|岁|order-77|下周入职|undefined|null/);
    for (const text of [entry.sheet.summary, entry.sheet.extras, entry.sheet.hairNow, '为什么适合你', '这次头发怎么弄', '鞋包配饰', ...hours === 3 ? [entry.imagePlan.colors, ...entry.imagePlan.cut.split('；'), entry.imagePlan.secondSummary] : []]) {
      assert.ok(all.includes(text.replace(/\s/g, '')) || all.includes(text), text);
    }
  }
});

test('the longest lines and drawn outfits still fit, with nothing on top of anything else', async () => {
  const long = '深蓝外套搭白色内搭和直筒裤，上班开会都够正式了吧'.slice(0, CARD_LINE_MAX);
  for (const kind of [1, 3, 'second', 'words']) {
    const old = typeof kind === 'string';
    const entry = order(old ? 3 : kind);
    if (!old) entry.sheet.look = { outer: ['jacket', 'navy'], top: ['tee', 'white'], bottom: ['straight', 'charcoal'], shoes: ['sneaker', 'red'] };
    for (const key of ['summary', 'extras', 'hairNow', 'hairNext']) entry.sheet[key] = long;
    if (entry.imagePlan) for (const key of ['colors', 'cut', 'secondSummary']) entry.imagePlan[key] = long;
    if (old) {
      Object.assign(entry, { hours: 1, brief: { ...entry.brief, services: ['hair'] } });
      delete entry.sheet.look;
      if (kind === 'words') delete entry.imagePlan.secondLook;
    }
    const card = await content(entry);
    assert.equal(card.looks.length, { 1: 1, 3: 2, second: 1, words: 0 }[kind]);
    if (!old) assert.equal(card.looks[0].badge, '绘图示意 · 近似款式');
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

test('an old order with only a second look keeps each line with its own picture', async () => {
  const entry = order(3);
  Object.assign(entry, { hours: 1, brief: brief({ services: ['hair'] }), sheet: { summary: '上班先以衬衫和乐福鞋为主', hairNow: '扎低马尾' },
    imagePlan: { secondLook: entry.imagePlan.secondLook, secondSummary: '周末穿开衫配牛仔裤' } });
  validateDelivery(entry);
  const card = await content(entry);
  assert.deepEqual(card.looks.map(look => [look.label, look.lead]), [['', '周末穿开衫配牛仔裤']]);
  assert.deepEqual(card.rows, [['为什么适合你', '上班先以衬衫和乐福鞋为主'], ['这次头发怎么弄', '扎低马尾']]);
  // 图下面紧跟着的是这张图自己的话。
  const { ops } = layoutCard(card, measure);
  const under = ops.filter(op => op.text && op.y > ops.find(op => op.look).y + ops.find(op => op.look).height + 76);
  assert.equal(under[0].text, '周末穿开衫配牛仔裤');
});

test('titles, borrowed photos and empty reasons read the same in the picture and on the page', async () => {
  for (const occasion of ['wedding', 'commute', 'other']) for (const hours of [1, 3]) {
    const entry = order(hours, { occasion });
    if (entry.imagePlan) delete entry.imagePlan.secondSummary;
    const card = await content(entry);
    const page = plain(renderSheet(entry, 'customer'));
    assert.ok(page.includes(card.title), card.title);
    for (const look of card.looks) assert.ok(page.includes(look.lead), look.lead);
    assert.equal(card.looks[0].badge.startsWith('借用上班通勤搭配'), occasion === 'wedding');
    assert.equal(page.includes('借用上班通勤搭配'), occasion === 'wedding');
    if (hours === 3) assert.deepEqual([card.looks[1].label, card.looks[1].lead], ['', card.looks[1].photo.title]);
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
  for (const args of [[null, false], [null, true, () => false], [null, true, null], [null, true, fail('TypeError')]]) {
    const [log, message] = await run(...args);
    assert.equal(log, 'download 形象卡片.png');
    assert.match(message, /开始下载/);
  }
});

test('saving runs once at a time and a failure is explained in plain words', async () => {
  let drawn = 0;
  const page = mount(order(1), async card => { drawn++; assert.equal(card.looks.length, 1); return 'blob'; }, async () => '好了');
  const first = page.button.onclick();
  assert.equal(page.button.textContent, '正在画图…');
  await Promise.all([first, page.button.onclick()]);
  assert.deepEqual([drawn, page.button.textContent, page.status.textContent], [1, '保存成图片', '好了']);
  const broken = mount(order(1), async () => { throw new TypeError('Failed to execute toBlob'); });
  await broken.button.onclick();
  assert.match(broken.status.textContent, /没存成.*截图/);
  assert.doesNotMatch(broken.status.textContent, /[A-Za-z]/);
  bindSaveCard({ querySelector: () => null });
});

test('leaving the page before the picture is ready means nothing pops up later', async () => {
  let sent = 0;
  const page = mount(order(1), async () => { page.left = true; return 'blob'; }, async () => { sent++; });
  await page.button.onclick();
  assert.equal(sent, 0);
});

test('both photos are fetched when the card comes into view, then reused; a failed one is fetched again', async () => {
  const asked = [];
  let online = true;
  let see;
  globalThis.Image = class {
    set src(value) {
      asked.push(value);
      queueMicrotask(() => (online ? this.onload() : this.onerror()));
    }
  };
  globalThis.IntersectionObserver = class {
    constructor(callback) { see = callback; }
    observe() {}
    disconnect() {}
  };
  try {
    let card;
    const page = mount(order(3), async wanted => { card = wanted; await Promise.all(card.looks.map(loadPicture)); }, async () => '好了');
    see([{ isIntersecting: false }]);
    assert.equal(asked.length, 0);
    online = false;
    see([{ isIntersecting: true }]);
    assert.equal(asked.length, 2);
    await new Promise(setImmediate);
    await page.button.onclick();
    assert.match(page.status.textContent, /照片没加载出来/);
    online = true;
    see([{ isIntersecting: true }]);
    await new Promise(setImmediate);
    asked.length = 0;
    online = false;
    await page.button.onclick();
    assert.deepEqual([asked, page.status.textContent], [[], '好了']);
  } finally {
    delete globalThis.Image;
    delete globalThis.IntersectionObserver;
  }
});

test('the image is made on the device', () => {
  assert.doesNotMatch(fs.readFileSync(new URL('card-image.mjs', import.meta.url), 'utf8'), /https?:|fetch\(|XMLHttpRequest|sendBeacon/);
});
