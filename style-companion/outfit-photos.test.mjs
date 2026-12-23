import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEAD_TO_TOE_SRC, OUTFIT_PHOTOS, WARM_TRAVEL, pickPhoto } from './outfit-photos.mjs';

test('each occasion offers female and male looks, with daily fallback', () => {
  assert.equal(OUTFIT_PHOTOS.length, 10);
  for (const occasion of ['daily', 'commute', 'travel', 'newyear', 'date']) {
    const pair = pickPhoto(occasion);
    assert.deepEqual(pair.map(p => p.id), [occasion + '-f', occasion + '-m']);
    assert.deepEqual(pickPhoto(occasion, ''), pair);
    assert.deepEqual(pickPhoto(occasion, null), pair);
    for (const p of pair) {
      assert.equal(p.occasion, occasion);
      assert.equal(pickPhoto(occasion, p.gender), p);
    }
  }
  assert.deepEqual(pickPhoto('other'), pickPhoto('daily'));
  assert.equal(pickPhoto(undefined, 'm').id, 'daily-m');
  assert.equal(pickPhoto('other', '女').id, 'daily-f');
});

test('photo captions describe the visible items and stay compact', () => {
  for (const { colors, items, lines, title, alt } of [...OUTFIT_PHOTOS, ...WARM_TRAVEL]) {
    assert.ok(title.trim());
    assert.equal(colors.length, 3);
    for (const { label, hex } of colors) {
      assert.ok(label.trim());
      assert.match(hex, /^#[0-9a-f]{6}$/i);
    }
    assert.ok(items.length >= 4 && items.length <= 6);
    assert.ok(items.every(item => item.trim() && alt.includes(item)));
    assert.ok(lines.length && lines.length <= 4);
    assert.ok(lines.every(line => line.trim() && !/[\r\n]/.test(line) && [...line].length <= 24));
  }
});

test('module-relative WebP files are 900 by 1200 within the byte budget', () => {
  for (const { id, src } of [...OUTFIT_PHOTOS, ...WARM_TRAVEL, { id: 'head-to-toe', src: HEAD_TO_TOE_SRC }]) {
    const url = new URL(`./assets/outfits/${id}.webp`, import.meta.url);
    assert.equal(src, url.href);
    const data = readFileSync(url);
    assert.ok(data.length <= 110000, id);
    assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8 ');
    assert.equal(data.readUInt16LE(26) & 0x3fff, 900);
    assert.equal(data.readUInt16LE(28) & 0x3fff, 1200);
  }
});
