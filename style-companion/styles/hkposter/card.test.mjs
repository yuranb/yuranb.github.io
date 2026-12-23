import test from 'node:test';
import assert from 'node:assert/strict';
import { AGE_RANGES, STYLES, GOODS_BUDGETS, OCCASIONS } from '../../service-content.mjs';
import { readMeasure, personalLine, styleLine, cardLines, memoRows, photoOccasion } from './card.mjs';

const photo = { items: ['衬衫', '长裤', '皮鞋'], lines: ['第一句', '第二句', '第三句'] };

test('hkposter: measurements reject impossible numbers and allow blanks', () => {
  assert.equal(readMeasure('height', ''), null);
  assert.equal(readMeasure('height', '165').value, 165);
  for (const raw of ['-5', '9999', '139', 'abc']) assert.match(readMeasure('height', raw).error, /140–210 cm/);
  for (const raw of ['0', '300']) assert.match(readMeasure('weight', raw).error, /35–160 kg/);
  assert.match(readMeasure('weight', '', true).error, /请填数字/);
});

test('hkposter: height and age each change one short line', () => {
  for (const items of [['长裤'], ['半裙']]) {
    for (const gender of ['f', 'm']) {
      const seen = new Set();
      for (const age of ['', ...AGE_RANGES]) for (const height of [null, 150, 165, 175, 199.5]) {
        const line = personalLine({ height, age, gender, items });
        assert.ok(line.length <= 26, line);
        if (height) assert.match(line, /cm/);
        seen.add(line);
      }
      assert.ok(seen.size > 15);
      assert.match(personalLine({ height: 165, gender, items }), items[0] === '半裙' ? /裙/ : /裤/);
    }
  }
});

test('hkposter: the card never exceeds three lines and weight stays off it', () => {
  for (const style of STYLES) {
    assert.ok(styleLine(style).length <= 24);
    const lines = cardLines({ photo, style, height: 170, age: AGE_RANGES[0], gender: 'm', weight: 70 });
    assert.equal(lines.length, 3);
    assert.doesNotMatch(lines.join(''), /kg|体重/);
  }
  assert.deepEqual(cardLines({ photo }), ['第一句。', '第二句。', '第三句。']);
  assert.ok(cardLines({ photo: null }).length > 0);
});

test('hkposter: borrowed photos open with a reason for the real occasion', () => {
  for (const occasion of ['wedding', 'interview', 'other']) {
    const lines = cardLines({ photo, occasion });
    assert.equal(lines.length, 3);
    assert.notEqual(lines[0], '第一句。');
  }
  assert.match(personalLine({ height: 165, gender: 'm', items: ['长裤', '短靴'] }), /靴口/);
  assert.match(personalLine({ height: 165, gender: 'f', items: ['吊带长裙'] }), /脚踝/);
});

test('hkposter: every budget and occasion resolves', () => {
  for (const budget of GOODS_BUDGETS) assert.doesNotMatch(memoRows({ budget })[0][1], /undefined/);
  assert.match(memoRows({ weight: 60 })[0][1], /只供搭配师选尺码/);
  for (const { id } of OCCASIONS) {
    assert.ok(['daily', 'commute', 'travel', 'newyear', 'date'].includes(photoOccasion(id)));
  }
});
