import test from 'node:test';
import assert from 'node:assert/strict';
import { renderCard, renderOutfit, renderPiece } from './outfit-art.mjs';
import { GARMENTS, COLORS, lookItems, lookColors } from './outfit-library.mjs';
import { CARD_FIELDS, SAMPLE_CARDS } from './service-content.mjs';

const base = { top: ['tee','white'], bottom: ['jeans','denim'], shoes: ['sneaker','white'] };
const minimal = { dress: ['slip','wine'], shoes: ['flats','wine'] };

test('every cut and colour renders in an outfit, with local and unique paint servers', () => {
  const ids = new Set();
  const cuts = new Set();
  for (const [slot, { items }] of Object.entries(GARMENTS)) {
    for (const item of Object.keys(items)) {
      const piece = renderPiece(slot,item,'cream');
      const drawing = piece.slice(piece.indexOf('<g filter')).replaceAll(/garment-\d+-\w+/g,'paint');
      assert.match(drawing, /<(?:path|ellipse) /,item);
      assert.ok(!cuts.has(drawing),item);
      cuts.add(drawing);
      for (const color of Object.keys(COLORS)) {
        const look = { ...(slot === 'dress' ? minimal : base), [slot]: [item,color] };
        const svg = renderOutfit(look);
        assert.match(svg, /^<svg [^>]*role="img"/);
        assert.doesNotMatch(svg, /undefined|NaN|Infinity|<image|<script|href=/);
        for (const p of lookItems(look)) assert.ok(svg.includes(p.text),p.text);
        const rgb = COLORS[color][1].slice(1).match(/../g).map(s=>parseInt(s,16)).join(',');
        assert.ok(svg.includes(`rgb(${rgb})`), color);
        const local = new Set();
        for (const [,id] of svg.matchAll(/ id="([^"]+)"/g)) {
          assert.ok(!ids.has(id), id);
          ids.add(id);
          local.add(id);
        }
        assert.ok(local.size);
        for (const [,ref] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(local.has(ref), ref);
      }
    }
  }
});

test('all optional slot combinations work for separates and dresses', () => {
  for (const required of [base, minimal]) {
    for (let mask = 0; mask < 16; mask++) {
      const look = { ...required };
      ['outer','bag','hat','accessory'].forEach((slot,i) => {
        if (mask & (1 << i)) look[slot] = SAMPLE_CARDS[0].look[slot];
      });
      const svg = renderOutfit(Object.freeze(look));
      assert.equal(svg.match(/<g stroke=/g)?.length, Object.keys(look).length);
      assert.ok(svg.includes(lookItems(look).map(p=>p.text).join('、')));
    }
  }
});

test('malformed or incomplete looks never produce a partial outfit', () => {
  const broken = [null, undefined, 1, false, [], {}, 'look', new Map(), Object.create(base),
    { ...base, dress: minimal.dress }, { ...base, shoes: null }, { ...base, top: ['tee'] },
    { ...base, bottom: ['tee','cream'] }, { ...base, shoes: ['runner','constructor'] },
    { ...base, bag: ['toString','white'] }, { ...base, hat: ['cap','<script>'] },
    { ...base, accessory: ['watch','gold',0] }, { ...base, constructor: ['tee','white'] },
    { ...base, get bag() { throw Error('unreadable'); } },
    { dress: ['slip','wine'] }, { top: base.top, shoes: base.shoes }];
  for (const look of broken) {
    assert.equal(renderOutfit(look),'');
    assert.doesNotMatch(renderCard({ look }), /<svg|oc-colors/);
  }
});

test('titles, badge, facts, short lines and additional notes are escaped', () => {
  const text = `<img src=x onerror="'&">`;
  const safe = '&lt;img src=x onerror=&quot;&#39;&amp;&quot;&gt;';
  const card = Object.fromEntries([...CARD_FIELDS.map(f=>f.id),'detail'].map(k=>[k,text]));
  const html = renderCard({ look: base, title: text, facts: [text], badge: text, card });
  assert.doesNotMatch(html, /<img/);
  assert.equal(html.split(safe).length - 1, 10);
  assert.ok(renderOutfit(base,{ title: text }).includes(`aria-label="${safe} · 白色T 恤`));
});

test('the short card follows the service fields and actual palette, with opt-in detail', () => {
  for (const sample of SAMPLE_CARDS) {
    const html = renderCard(sample);
    assert.equal(html.match(/<dd>/g)?.length,5);
    for (const { id,label } of CARD_FIELDS) assert.ok(html.includes(`<dt>${label}</dt><dd>${sample.card[id]}</dd>`));
    for (const { hex,label } of lookColors(sample.look)) assert.ok(html.includes(`background:${hex}"></i>${label}`));
    assert.match(html, /<details><summary>/);
    assert.ok(html.includes(sample.card.detail));
  }
  const sparse = renderCard({ look: minimal, card: { summary:'轻一点', hairNow:' ', other:'隐藏' } });
  assert.doesNotMatch(sparse, /隐藏|<details|头发现在|oc-badge|oc-facts/);
  assert.equal(sparse.match(/<i style=/g)?.length,1);
  assert.equal(sparse.match(/<dd>/g)?.length,1);
});
