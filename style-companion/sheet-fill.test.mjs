import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreDrafts } from './drafts.mjs';
import { selectedLook, setValue, sheetFiller, wholeLook, writeLook } from './sheet-fill.mjs';
import { conclusionsFor, matchingPhoto, outfitCopy, outfitPhotos, photoLook, sheetFields } from './brief.mjs';
import { IMAGE_FIELDS, PLANS, SECOND_SUMMARY } from './service-content.mjs';
import { COLORS, SLOTS } from './outfit-library.mjs';

const brief = {
  occasion: 'commute', services: PLANS[2].services, gender: '', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '',
};
const [firstColor, nextColor] = Object.keys(COLORS);

// 存下的草稿 → 表单里的值，和页面渲染时一样。
function values({ sheet = {}, imagePlan = {} }) {
  const { look = {}, ...lines } = sheet;
  const { secondLook = {}, ...more } = imagePlan;
  const pieces = (prefix, picked) => Object.entries(picked).flatMap(([slot, [item, color]]) => [[prefix + slot, item], [prefix + slot + 'Color', color]]);
  return { ...lines, ...more, ...Object.fromEntries([...pieces('', look), ...pieces('second-', secondLook)]) };
}

// 只放填卡片时用到的那些格子；真表单在浏览器里另走一遍。
function mount({ image = true, order = {}, saved = values(order) } = {}) {
  const listeners = [];
  const form = { dataset: {}, elements: {}, addEventListener: (type, listener) => type === 'input' && listeners.push(listener) };
  const add = (name, value = '') => {
    const input = { name, value: saved[name] ?? value, dispatchEvent: () => listeners.forEach(listener => listener({ target: input })) };
    form.elements[name] = input;
  };
  for (const { id: name } of [...sheetFields, ...IMAGE_FIELDS, SECOND_SUMMARY]) add(name);
  for (const prefix of ['', 'second-']) for (const slot of SLOTS) {
    add(prefix + slot);
    add(prefix + slot + 'Color', firstColor);
  }
  let stale;
  const filler = sheetFiller(form, { order: { ...order, brief }, image, show: names => { stale = names; } });
  const get = name => form.elements[name].value;
  return {
    form, ...filler, stale: () => stale,
    // 暂存：和订单页一样，把草稿和记录一起存下，再经过一次 JSON。
    save: () => {
      const lines = fields => Object.fromEntries(fields.map(({ id }) => [id, get(id)]).filter(entry => entry[1]));
      const card = {
        sheet: { ...lines(sheetFields), look: selectedLook(form, 'look') },
        imagePlan: { ...lines([...IMAGE_FIELDS, SECOND_SUMMARY]), secondLook: selectedLook(form, 'secondLook') },
      };
      return JSON.parse(JSON.stringify({ ...card, filled: filler.record(card) }));
    },
    get,
    all: () => Object.fromEntries(Object.values(form.elements).map(input => [input.name, input.value])),
    type: (name, text) => {
      form.elements[name].value = text;
      form.elements[name].dispatchEvent();
    },
    // 换单品：只改这一件，和下拉框一样。
    piece: (key, slot, item) => {
      setValue(form.elements[(key === 'look' ? '' : 'second-') + slot], item);
      filler.follow(key);
    },
    pick: (key, photo) => {
      writeLook(form, key, photoLook(outfitPhotos(brief).find(entry => entry.id === photo)));
      filler.follow(key, true);
    },
  };
}

// 卡片上程序写的每一行，都要和眼下这两套对得上。
function assertMatches(page) {
  const first = wholeLook(page.form, 'look');
  const second = wholeLook(page.form, 'secondLook');
  const { colors, cut } = conclusionsFor(brief, first, second);
  const copy = outfitCopy(brief, first);
  assert.deepEqual(['colors', 'cut', 'summary', 'extras', 'detail', 'secondSummary'].map(page.get),
    [colors, cut, copy.summary, copy.extras, copy.detail || '', outfitCopy(brief, second, true).summary]);
}

for (const [key, other, own, theirs] of [
  ['look', 'secondLook', ['summary', 'extras', 'detail'], ['secondSummary']],
  ['secondLook', 'look', ['secondSummary'], ['summary', 'extras', 'detail']],
]) {
  test('a half-picked ' + key + ' gets no text until it is whole, then every line follows the real two looks', () => {
    for (const photo of ['travel-m', 'date-f']) {
      const page = mount();
      page.piece(key, 'top', 'tee');
      assert.deepEqual(page.example(), [key]);
      for (const name of [...own, 'colors', 'cut']) assert.equal(page.get(name), '', name);
      for (const name of theirs) assert.ok(page.get(name), name);
      assert.ok(wholeLook(page.form, other));
      page.pick(key, photo);
      assert.equal(matchingPhoto(brief, selectedLook(page.form, key)).id, photo);
      assertMatches(page);
    }
    // 不点照片，用单品补齐也一样。
    const page = mount();
    page.piece(key, 'top', 'tee');
    page.example();
    page.piece(key, 'bottom', 'jeans');
    page.piece(key, 'shoes', 'sneaker');
    assert.ok(wholeLook(page.form, key));
    assertMatches(page);
  });
}

test('both looks half picked are named, and nothing is made up for either', () => {
  const page = mount();
  page.piece('look', 'top', 'tee');
  page.piece('secondLook', 'top', 'tee');
  assert.deepEqual(page.example(), ['look', 'secondLook']);
  assert.deepEqual(['colors', 'cut', 'summary', 'extras', 'detail', 'secondSummary'].map(page.get), Array(6).fill(''));
  page.pick('look', 'commute-m');
  assert.equal(page.get('colors'), '');
  page.pick('secondLook', 'travel-m');
  assertMatches(page);
});

test('text the stylist typed stays even when it reads the same as an example', () => {
  const page = mount();
  page.example();
  // 和旧版照片文案同文；又和换图中途的自动配色同文。
  page.type('summary', '衬衫下摆收进裙腰');
  page.type('colors', '深蓝、浅蓝、奶白、深咖');
  page.pick('secondLook', 'travel-f');
  assert.equal(page.get('colors'), conclusionsFor(brief, ...['look', 'secondLook'].map(key => wholeLook(page.form, key))).colors, '这一步正好同文');
  page.pick('look', 'newyear-m');
  assert.deepEqual([page.get('summary'), page.get('colors')], ['衬衫下摆收进裙腰', '深蓝、浅蓝、奶白、深咖']);
  // 没动过的几格照样跟着换。
  const [first, second] = ['look', 'secondLook'].map(key => wholeLook(page.form, key));
  assert.equal(page.get('cut'), conclusionsFor(brief, first, second).cut);
  assert.equal(page.get('secondSummary'), outfitCopy(brief, second, true).summary);
  assert.equal(page.get('extras'), outfitCopy(brief, first).extras);
});

test('typing the example text back in by hand still counts as the stylist writing it', () => {
  const page = mount();
  page.example();
  for (const name of ['summary', 'colors', 'cut', 'secondSummary', 'extras']) {
    const text = page.get(name);
    page.type(name, text + '。');
    page.type(name, text);
  }
  const before = page.all();
  page.pick('look', 'newyear-m');
  page.pick('secondLook', 'date-m');
  for (const name of ['summary', 'colors', 'cut', 'secondSummary', 'extras']) assert.equal(page.get(name), before[name], name);
});

test('hair on an example follows a photo of another gender unless the stylist wrote it', () => {
  const page = mount();
  page.example();
  // 客户没填性别：先写中性的说法，搭配师点了哪张照片再跟着哪张。
  assert.match(page.get('hairNow'), /见面看过脸型/);
  page.pick('look', 'newyear-m');
  assert.match(page.get('hairNow'), /后颈/);
  page.type('hairNow', '剪短一点');
  page.pick('look', 'date-f');
  assert.equal(page.get('hairNow'), '剪短一点');
});

test('a saved draft carries its own record, so a new page or tab still follows the program lines only', () => {
  const page = mount();
  page.example();
  page.type('extras', '鞋包都选容易打理的款');
  page.type('hairNow', '保持发长');
  const again = mount({ order: page.save() });
  assert.deepEqual(again.stale(), []);
  again.pick('look', 'travel-m');
  again.pick('secondLook', 'date-m');
  const [first, second] = ['look', 'secondLook'].map(key => wholeLook(again.form, key));
  assert.deepEqual(['colors', 'cut'].map(again.get), Object.values(conclusionsFor(brief, first, second)));
  assert.equal(again.get('summary'), outfitCopy(brief, first).summary);
  assert.deepEqual(['extras', 'hairNow'].map(again.get), ['鞋包都选容易打理的款', '保持发长']);
  // 发型那句写下时还没分男女款，换照片不用提示核对。
  assert.deepEqual(again.stale(), ['extras']);
});

test('edits that were given up change nothing about the saved draft', () => {
  // 手写的字，放弃的那次编辑里恰好被程序填出过。
  const page = mount();
  page.example();
  page.type('colors', '松绿、黑色、白色、牛仔蓝');
  page.type('hairNow', '两侧和后颈修干净');
  const order = page.save();
  const dropped = mount({ order });
  dropped.type('colors', '');
  dropped.type('hairNow', '');
  dropped.pick('look', 'travel-m');
  dropped.example();
  assert.deepEqual(['colors', 'hairNow'].map(dropped.get), ['松绿、黑色、白色、牛仔蓝', '两侧和后颈修干净'], '这一步正好同文');
  const back = mount({ order });
  back.pick('look', 'newyear-f');
  back.pick('secondLook', 'date-f');
  assert.deepEqual(['colors', 'hairNow'].map(back.get), ['松绿、黑色、白色、牛仔蓝', '两侧和后颈修干净']);
  // 反过来：放弃的编辑动过程序写的字，回来后照样跟着换。
  const example = mount();
  example.example();
  const saved = example.save();
  const typed = mount({ order: saved });
  typed.type('summary', '改了又不要');
  const restored = mount({ order: saved });
  restored.pick('look', 'travel-m');
  restored.pick('secondLook', 'date-m');
  assertMatches(restored);
});

test('no record, a broken one, or one from another draft all count as written by hand', () => {
  const page = mount();
  page.example();
  const order = page.save();
  const changed = structuredClone(order);
  changed.sheet.extras = '旧版页面改的鞋包';
  for (const entry of [{ ...order, filled: undefined }, changed, ...[null, 'x', {}, { auto: 1 }, { ...order.filled, base: null }].map(filled => ({ ...order, filled }))]) {
    const again = mount({ order: entry });
    const before = again.all();
    assert.deepEqual(again.stale(), []);
    again.pick('look', 'newyear-m');
    for (const name of ['summary', 'extras', 'detail', 'colors', 'cut', 'hairNow']) assert.equal(again.get(name), before[name], name);
    assert.deepEqual(again.stale(), ['summary', 'extras', 'detail', 'colors', 'cut']);
  }
});

test('a kept line asks to be checked after a swap, until it is edited or the look is picked again', () => {
  const page = mount();
  page.type('summary', '先写的理由');
  page.pick('look', 'commute-f');
  page.pick('secondLook', 'daily-f');
  page.type('secondSummary', '第二套的理由');
  page.type('colors', '我写的颜色');
  assert.deepEqual(page.stale(), [], '第一次选好不算换');
  page.pick('secondLook', 'date-f');
  assert.deepEqual(page.stale(), ['secondSummary', 'colors']);
  page.pick('secondLook', 'daily-f');
  assert.deepEqual(page.stale(), []);
  page.pick('look', 'travel-f');
  assert.deepEqual(page.stale(), ['summary', 'colors']);
  page.type('summary', '改过的理由');
  page.type('colors', '');
  assert.deepEqual(page.stale(), []);
  // 没核对就暂存，重开后还在；选回去才消失。
  page.pick('look', 'commute-f');
  const again = mount({ order: page.save() });
  assert.deepEqual(again.stale(), ['summary']);
  again.pick('look', 'travel-f');
  assert.deepEqual(again.stale(), []);
  // 换单品也算换。
  again.piece('look', 'bag', 'tote');
  assert.deepEqual(again.stale(), ['summary']);
});

test('each reason is checked against its own look, even while the other look is not whole', () => {
  for (const [key, other, name, shared] of [['look', 'secondLook', 'summary', 'cut'], ['secondLook', 'look', 'secondSummary', 'colors']]) {
    const page = mount();
    page.pick(key, 'commute-f');
    page.piece(other, 'top', 'tee');
    page.example();
    page.type(name, '说的是原来那套');
    page.type(shared, '也提到原来那套');
    page.pick(key, 'travel-m');
    assert.deepEqual(page.stale(), [name, shared]);
    page.pick(other, 'date-m');
    assert.deepEqual(page.stale(), [name, shared], '补齐另一套后还在');
    assert.equal(page.get(name), '说的是原来那套');
    page.pick(key, 'commute-f');
    assert.deepEqual(page.stale(), []);
  }
});

test('text saved while its look is empty is still compared with the look it was written for', () => {
  const page = mount();
  page.example();
  page.type('cut', '衬衫搭半裙，开衫配牛仔裤');
  page.type('secondSummary', '开衫搭配牛仔裤');
  const kept = selectedLook(page.form, 'secondLook');
  writeLook(page.form, 'secondLook', {});
  page.follow('secondLook');
  assert.deepEqual(page.stale(), []);
  const order = page.save();
  assert.equal(order.imagePlan.secondLook, undefined);
  const again = mount({ order });
  again.pick('secondLook', 'travel-m');
  assert.deepEqual(again.stale(), ['secondSummary', 'cut']);
  writeLook(again.form, 'secondLook', kept);
  again.follow('secondLook');
  assert.deepEqual(again.stale(), []);
});

test('a redraw keeps this page\'s record only for the lines it touched', () => {
  const [oldDocument, oldWindow] = [globalThis.document, globalThis.window];
  const page = mount();
  page.example();
  const local = page.form.dataset.filled;
  // 另一页把颜色原样手写了一遍并暂存。
  page.type('colors', page.get('colors'));
  const latest = JSON.stringify(mount({ order: page.save() }).record({}));
  const restore = touched => {
    const elements = Object.assign([], { namedItem: () => null });
    const form = { id: 'sheet-0', dataset: { filled: latest }, elements, closest: () => null };
    globalThis.document = { getElementById: () => form };
    globalThis.window = { scrollTo() {} };
    restoreDrafts({ contains: () => true }, { forms: [{ id: form.id, filled: local, initial: {}, controls: touched.map(name => ({ name })) }] });
    return JSON.parse(form.dataset.filled);
  };
  try {
    for (const touched of [[], ['next'], ['summary']]) {
      assert.equal(restore(touched).auto.includes('colors'), false);
      assert.ok(restore(touched).base.colors);
      assert.ok(restore(touched).auto.includes('summary'));
    }
    assert.ok(restore(['colors']).auto.includes('colors'));
    assert.equal(restore(['colors']).base.colors, undefined);
  } finally {
    Object.assign(globalThis, { document: oldDocument, window: oldWindow });
  }
});

test('an order without two looks only fills the first one, and its colour lines are left alone', () => {
  const page = mount({ image: false, saved: { colors: '旧颜色' } });
  assert.deepEqual(page.example(), []);
  assert.ok(page.get('summary'));
  assert.deepEqual([page.get('colors'), page.get('cut'), page.get('secondSummary'), selectedLook(page.form, 'secondLook')], ['旧颜色', '', '', undefined]);
  page.pick('look', 'date-m');
  assert.equal(page.get('colors'), '旧颜色');
});

test('recolouring one piece updates what the program wrote', () => {
  const page = mount();
  page.example();
  setValue(page.form.elements.topColor, nextColor === page.get('topColor') ? firstColor : nextColor);
  page.follow('look');
  assertMatches(page);
});
