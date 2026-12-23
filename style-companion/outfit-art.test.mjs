import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLORS, GARMENTS, SLOTS, lookItems, lookProblem } from './outfit-library.mjs';
import { CARD_DETAIL, CARD_FIELDS, SAMPLE_CARDS } from './service-content.mjs';
import { ART, renderCard, renderOutfit, renderPiece } from './outfit-art.mjs';

const BASE = { top: ['tee', 'white'], bottom: ['jeans', 'denim'], shoes: ['sneaker', 'white'] };
const items = (slot) => Object.keys(GARMENTS[slot].items);
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
const refs = (html) => [...html.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
const lookWith = (slot, item, color) => (slot === 'dress'
  ? { dress: [item, color], shoes: BASE.shoes }
  : { ...BASE, [slot]: [item, color] });

test('every library item has its own drawing and nothing extra', () => {
  assert.deepEqual(Object.keys(ART).sort(), [...SLOTS].sort());
  const draws = SLOTS.flatMap((slot) => {
    assert.deepEqual(Object.keys(ART[slot]).sort(), items(slot).sort(), slot);
    return items(slot).map((item) => ART[slot][item].draw);
  });
  assert.equal(new Set(draws).size, draws.length);
});

test('every item renders cleanly in every colour, in a look and alone', () => {
  for (const slot of SLOTS) for (const item of items(slot)) for (const color of Object.keys(COLORS)) {
    const label = COLORS[color][0] + GARMENTS[slot].items[item];
    for (const svg of [renderOutfit(lookWith(slot, item, color)), renderPiece(slot, item, color)]) {
      assert.match(svg, /^<svg [^>]*role="img"/, label);
      assert.doesNotMatch(svg, /NaN|undefined|Infinity|\[object/, label);
      assert.ok(svg.includes(label), label);
      const own = new Set(ids(svg));
      for (const ref of refs(svg)) assert.ok(own.has(ref), `${label} ${ref}`);
    }
  }
});

test('ids stay unique across figures on one page', () => {
  const page = [BASE, BASE, ...SAMPLE_CARDS.map((sample) => sample.look)].map((look) => renderOutfit(look)).join('')
    + SAMPLE_CARDS.map(renderCard).join('') + renderPiece('top', 'tee', 'white');
  const all = ids(page);
  assert.ok(all.length > 100);
  assert.equal(new Set(all).size, all.length);
});

test('figure label names every piece and escapes the title', () => {
  const { look } = SAMPLE_CARDS[0];
  const label = renderOutfit(look, { title: '"><script>x</script>' }).match(/aria-label="([^"]*)"/)[1];
  for (const piece of lookItems(look)) assert.ok(label.includes(piece.text));
  assert.doesNotMatch(label, /[<>]/);
});

test('invalid looks return an empty string without throwing', () => {
  const hostile = { get top() { throw new Error('boom'); }, bottom: BASE.bottom, shoes: BASE.shoes };
  for (const look of [undefined, null, '', 'tee', 3, [], {}, { top: BASE.top }, { ...BASE, dress: ['slip', 'wine'] }, { ...BASE, hat: ['toString', 'white'] },
    { ...BASE, hat: ['cap', '<img>'] }, { ...BASE, hat: null }, { ...BASE, socks: ['x', 'white'] }, hostile]) assert.equal(renderOutfit(look), '');
  assert.equal(renderOutfit(), '');
  assert.equal(renderPiece('constructor', 'tee', 'white'), '');
  assert.equal(renderPiece('top', 'toString', 'white'), '');
  assert.equal(renderPiece('top', 'tee', 'valueOf'), '');
  assert.match(renderOutfit(BASE, null), /^<svg/);
});

function boxes(svg, look) {
  return [...svg.matchAll(/<g data-slot="(\w+)" transform="translate\((-?[\d.]+),(-?[\d.]+)\) scale\(([\d.]+)\)">/g)].map(([, slot, x, y, k]) => {
    const [x0, y0, x1, y1] = ART[slot][look[slot][0]].box;
    return { slot, k: +k, l: +x + x0 * k, t: +y + y0 * k, r: +x + x1 * k, b: +y + y1 * k };
  });
}

test('pieces stay inside the sheet and never cover each other', () => {
  let seed = 7;
  const pick = (list) => { seed = (seed * 48271) % 2147483647; return list[seed % list.length]; };
  for (let i = 0; i < 500; i += 1) {
    const look = {};
    for (const slot of i % 3 ? ['top', 'bottom', 'shoes'] : ['dress', 'shoes']) look[slot] = [pick(items(slot)), 'navy'];
    for (const slot of ['outer', 'bag', 'hat', 'accessory']) if (i % 5 === 0 || pick([0, 1])) look[slot] = [pick(items(slot)), 'camel'];
    assert.equal(lookProblem(look), '');
    const svg = renderOutfit(look);
    const [, w, h] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    const placed = boxes(svg, look);
    const name = JSON.stringify(look);
    assert.equal(placed.length, Object.keys(look).length, name);
    placed.forEach((a, index) => {
      assert.ok(a.l >= 8 && a.t >= 8 && a.r <= w - 8 && a.b <= h - 8, `${a.slot} outside ${name}`);
      for (const b of placed.slice(index + 1)) assert.ok(a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, `${a.slot} over ${b.slot} ${name}`);
    });
  }
});

test('real-world proportions: coats are longer than tops, trousers longer than shorts', () => {
  const height = (slot, item) => { const { box, u = 4 } = ART[slot][item]; return (box[3] - box[1]) / u; };
  for (const item of ['puffer', 'coat', 'trench']) for (const top of items('top')) assert.ok(height('outer', item) > height('top', top));
  for (const item of ['straight', 'wide', 'trousers', 'jeans']) assert.ok(height('bottom', item) > height('bottom', 'shorts') * 1.8);
});

test('sample cards show title, facts, figure, three colours, lines and a closed detail', () => {
  for (const sample of SAMPLE_CARDS) {
    const html = renderCard(sample);
    assert.ok(html.includes(sample.title) && html.includes(sample.badge) && html.includes(sample.facts.join(' · ')));
    assert.equal(html.match(/<svg/g).length, 1);
    assert.equal(html.match(/<li /g).length, 3);
    for (const { id } of CARD_FIELDS) assert.ok(html.includes(sample.card[id]), id);
    assert.match(html, /<details class="outfit-card-more"><summary>/);
    assert.ok(html.includes(sample.card[CARD_DETAIL.id]));
  }
});

test('empty lines are left out', () => {
  const html = renderCard({ title: '一件外套', card: { summary: '先买外套。', hairNow: '  ', next: '' }, look: BASE });
  assert.ok(html.includes('先买外套。'));
  for (const { id, label } of CARD_FIELDS.slice(1)) assert.ok(!html.includes(label), id);
  assert.doesNotMatch(html, /<dl>/);
  assert.equal(html.match(/<small>/g).length, 1, '只剩“为什么适合你”这一个小标题');
});

test('card escapes every text field and survives bad input', () => {
  const evil = '<img src=x onerror="alert(1)">\'&';
  const card = Object.fromEntries([...CARD_FIELDS.map(({ id }) => id), CARD_DETAIL.id].map((id) => [id, evil]));
  const html = renderCard({ title: evil, facts: [evil], badge: evil, card, look: BASE });
  assert.doesNotMatch(html, /<img|onerror="/);
  for (const input of [undefined, null, 'x', [], {}, { facts: null, card: 'x', look: 'x' }, { title: {}, facts: [{}, null], card: { summary: {} } }]) {
    const out = renderCard(input);
    assert.match(out, /^<article class="outfit-card">/);
    assert.doesNotMatch(out, /undefined|null|\[object|<svg/);
  }
});

test('art, card styles and preview load nothing from other sites', () => {
  for (const file of ['outfit-art.mjs', 'card.css', 'card-preview.html']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(source, /https?:|@import|@font-face|src="\/\//, file);
  }
});
