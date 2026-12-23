import test from 'node:test';
import assert from 'node:assert/strict';
import { CARD_FIELDS, CARD_LINE_MAX, CARD_DETAIL_MAX, SAMPLE_CARDS } from './service-content.mjs';
import { lookColors, lookItems, lookProblem } from './outfit-library.mjs';

test('sample cards fit one short flyer and use valid looks', () => {
  for (const { id, card, look } of SAMPLE_CARDS) {
    assert.equal(lookProblem(look), '', id);
    assert.equal(lookColors(look).length, 3, id);
    for (const { id: field } of CARD_FIELDS) assert.ok(card[field].length <= CARD_LINE_MAX, `${id} ${field}`);
    assert.ok(card.detail.length <= CARD_DETAIL_MAX, id);
  }
});

test('looks reject unknown or conflicting pieces', () => {
  const base = { top: ['tee', 'white'], bottom: ['jeans', 'denim'], shoes: ['sneaker', 'white'] };
  assert.equal(lookProblem(base), '');
  assert.equal(lookProblem({ dress: ['slip', 'wine'], shoes: ['flats', 'black'] }), '');
  assert.match(lookProblem({ ...base, dress: ['slip', 'wine'] }), /只能选一种/);
  assert.match(lookProblem({ top: base.top, shoes: base.shoes }), /上衣和下装/);
  assert.match(lookProblem({ top: base.top, bottom: base.bottom }), /鞋/);
  assert.notEqual(lookProblem({ ...base, constructor: ['tee', 'white'] }), '');
  assert.notEqual(lookProblem({ ...base, hat: ['toString', 'white'] }), '');
  assert.notEqual(lookProblem({ ...base, hat: ['cap', '<img>'] }), '');
  assert.notEqual(lookProblem(null), '');
  assert.equal(lookItems(base)[0].text, '白色T 恤');
});
