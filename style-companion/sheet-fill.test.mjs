import test from 'node:test';
import assert from 'node:assert/strict';
import { selectedLook, setValue, sheetFiller, wholeLook, writeLook } from './sheet-fill.mjs';
import { conclusionsFor, matchingPhoto, outfitCopy, outfitPhotos, photoLook, sheetFields } from './brief.mjs';
import { IMAGE_FIELDS, PLANS, SECOND_SUMMARY } from './service-content.mjs';
import { COLORS, SLOTS } from './outfit-library.mjs';

const brief = {
  occasion: 'commute', services: PLANS[2].services, gender: '', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '',
};
const [firstColor, nextColor] = Object.keys(COLORS);
let count = 0;

// 只放填卡片时用到的那些格子；真表单在浏览器里另走一遍。
function mount({ image = true, id = 'order-' + ++count, saved = {} } = {}) {
  const listeners = [];
  const form = { elements: {}, addEventListener: (type, listener) => type === 'input' && listeners.push(listener) };
  const add = (name, value = '') => {
    const input = { name, value: saved[name] ?? value, dispatchEvent: () => listeners.forEach(listener => listener({ target: input })) };
    form.elements[name] = input;
  };
  for (const { id: name } of [...sheetFields, ...IMAGE_FIELDS, SECOND_SUMMARY]) add(name);
  for (const prefix of ['', 'second-']) for (const slot of SLOTS) {
    add(prefix + slot);
    add(prefix + slot + 'Color', firstColor);
  }
  const filler = sheetFiller(form, { id, brief, image });
  return {
    id, form, ...filler,
    get: name => form.elements[name].value,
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
  page.type('colors', '浅蓝、炭灰、奶白、深咖');
  page.pick('secondLook', 'travel-f');
  assert.equal(page.get('colors'), conclusionsFor(brief, ...['look', 'secondLook'].map(key => wholeLook(page.form, key))).colors, '这一步正好同文');
  page.pick('look', 'newyear-m');
  assert.deepEqual([page.get('summary'), page.get('colors')], ['衬衫下摆收进裙腰', '浅蓝、炭灰、奶白、深咖']);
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
  assert.match(page.get('hairNow'), /马尾/);
  page.pick('look', 'newyear-m');
  assert.match(page.get('hairNow'), /后颈/);
  page.type('hairNow', '剪短一点');
  page.pick('look', 'date-f');
  assert.equal(page.get('hairNow'), '剪短一点');
});

test('after saving, the program still knows its own lines, but not lines changed elsewhere or of unknown origin', () => {
  const page = mount();
  page.example();
  page.type('cut', '我写的版型');
  const again = mount({ id: page.id, saved: { ...page.all(), extras: '另一页改的鞋包' } });
  again.pick('look', 'newyear-m');
  assert.equal(again.get('summary'), outfitCopy(brief, wholeLook(again.form, 'look')).summary);
  assert.deepEqual([again.get('cut'), again.get('extras')], ['我写的版型', '另一页改的鞋包']);
  const unknown = mount({ saved: page.all() });
  unknown.pick('look', 'newyear-m');
  assert.equal(unknown.get('summary'), page.get('summary'));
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
