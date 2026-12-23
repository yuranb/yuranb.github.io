import test from 'node:test';
import assert from 'node:assert/strict';
import { textOnColor } from './color-contrast.mjs';
import { bindPhoto, renderImageCard } from './brief.mjs';
import { renderCard } from './outfit-art.mjs';
import { COLORS } from './outfit-library.mjs';
import { OUTFIT_PHOTOS, WARM_TRAVEL } from './outfit-photos.mjs';

// 按 WCAG 的相对亮度独立检查实际 HTML 中指定的前景色和背景色。
function luminance(hex) {
  const rgb = hex.match(/[0-9a-f]{2}/gi).map(byte => Number.parseInt(byte, 16) / 255);
  const channel = value => value > 0.04045 ? Math.pow((value + 0.055) / 1.055, 2.4) : value / 12.92;
  return rgb.map(channel).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
}
function swatches(html) {
  return [...html.matchAll(/<li style="background:(#[a-f\d]{6});color:(#[a-f\d]{6})">([^<]+)<\/li>/gi)];
}
function check(markup, label, expected) {
  const blocks = swatches(markup);
  assert.equal(blocks.length, expected.length, label + ': all colour labels remain');
  for (const [index, [, background, foreground, text]] of blocks.entries()) {
    assert.equal(background.toLowerCase(), expected[index].hex.toLowerCase());
    assert.equal(text, expected[index].label);
    const pair = [luminance(background), luminance(foreground)].sort((a, b) => b - a);
    const ratio = (pair[0] + 0.05) / (pair[1] + 0.05);
    assert.ok(ratio >= 4.5, label + ' ' + text + ': ' + ratio.toFixed(3) + ':1');
  }
}

test('all photos have readable colour labels in both one-look and two-look webpage cards', () => {
  assert.equal(OUTFIT_PHOTOS.length + WARM_TRAVEL.length, 12);
  for (const photo of [...OUTFIT_PHOTOS, ...WARM_TRAVEL]) {
    let single = '';
    bindPhoto({
      dataset: { photo: photo.id },
      querySelector: selector => selector === 'img' ? { addEventListener() {} }
        : { insertAdjacentHTML: (_, html) => { single = html; } },
    });
    check(single, photo.id + ' single', photo.colors);
    const double = renderImageCard({ title: photo.title, conclusions: [], looks: [{ tab: '第一套', photo, lead: '搭配示例' }] });
    check(double, photo.id + ' image plan', photo.colors);
  }
});

test('drawn webpage cards keep all library colours readable', () => {
  for (const [id, [label, hex]] of Object.entries(COLORS)) {
    const look = { top: ['tee', id], bottom: ['straight', id], shoes: ['sneaker', id] };
    check(renderCard({ title: '改过单品的搭配', look, card: {} }), id, [{ label, hex }]);
  }
});

test('black, white and the reported warm-grey swatch choose readable text', () => {
  assert.equal(textOnColor('#000000'), '#ffffff');
  assert.equal(textOnColor('#ffffff'), '#000000');
  assert.equal(textOnColor('#868180'), '#000000');
});
