import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingAnswers } from './answers.mjs';
import { PLANS, AGE_RANGES, GENDERS, GOALS, GOODS_BUDGETS, OCCASIONS, SERVICES, STYLES } from '../../service-content.mjs';
import { cardLines, fitLine, measureIn, tipLine } from './advice.mjs';
import { WINDOWS, piece } from './pieces.mjs';

const FITS = [['f', true], ['f', false], ['m', false]];

test('window: five occasions each hang a women and a men set', () => {
  for (const { scene } of OCCASIONS.slice(0, 5)) for (const side of ['f', 'm']) {
    const set = WINDOWS[scene][side];
    assert.equal(set.colors.length, 3);
    assert.ok(set.colors.every(({ label, hex }) => label && /^#[0-9a-f]{6}$/.test(hex)));
    assert.ok(set.lines.every(line => [...line].length <= 24));
    for (const key of ['top', 'bottom', 'bag', 'shoe']) assert.match(piece(set[key]), /background-image/);
    assert.equal(/裙/.test(set.title), set.bottom.startsWith('skirt'));
  }
  for (const { m } of Object.values(WINDOWS)) {
    assert.match(m.bottom, /^straight/);
    assert.doesNotMatch(m.bag, /crescent/);
  }
});

test('card: at most three lines of 24 characters for every answer', () => {
  const answers = { goal: GOALS, service: SERVICES.map(s => s.label), style: STYLES, budget: GOODS_BUDGETS };
  for (const [fit, skirt] of FITS) for (const [key, values] of Object.entries(answers)) for (const value of values)
    for (const age of ['', ...AGE_RANGES]) for (const height of ['', '120', '165', '220']) {
      const lines = cardLines(['一', '二', '三'], { [key]: value, age, height }, key, { fit, skirt });
      assert.ok(lines.length <= 3);
      assert.ok(tipLine({ [key]: value }, key, fit), value);
      for (const line of lines) assert.ok([...line].length <= 24, line);
    }
});

test('card: height changes the advice, age and weight never do', () => {
  const outfit = { fit: 'f', skirt: false };
  assert.equal(new Set(['150', '163', '180'].map(height => fitLine({ height }, outfit))).size, 3);
  for (const age of AGE_RANGES) assert.equal(fitLine({ age }, outfit), '');
  assert.notEqual(fitLine({ height: '172' }, { fit: 'f' }), fitLine({ height: '172' }, { fit: 'm' }));
  assert.deepEqual(cardLines(['一'], { weight: '45' }, 'weight', outfit), ['一']);
});

test('measures: out of range or blank values are ignored', () => {
  for (const value of ['', '5', '119', '221', 'abc', undefined]) assert.equal(measureIn('height', value), null);
  for (const value of ['', '7', '29', '201']) assert.equal(measureIn('weight', value), null);
  assert.equal(measureIn('height', '165.5'), null);
  assert.equal(measureIn('weight', '51.25'), null);
  assert.equal(measureIn('weight', '5e1'), null);
  assert.equal(measureIn('weight', '51.2'), 51.2);
  assert.equal(GENDERS.length, 3);
});

test('booking receives only customer answers, never the idle window or a guessed gender', () => {
  assert.deepEqual(bookingAnswers({ occasion: '日常' }, false), {});
  assert.deepEqual(bookingAnswers({ occasion: '上班通勤', gender: '其他', height: '162', weight: '47.5',
    style: '休闲', goal: '好打理', age: AGE_RANGES[1], budget: GOODS_BUDGETS[1], service: '鞋子' }, true), {
    occasion: 'commute', gender: '其他', height: '162', weight: '47.5', age: AGE_RANGES[1],
    budget: GOODS_BUDGETS[1], styles: ['休闲'], goals: ['好打理'], hours: 1, services: ['shoes'],
  });
});

test('durations carry the whole plan, including additional service requests', () => {
  for (const { hours, services } of PLANS) {
    assert.deepEqual(bookingAnswers({ hours: String(hours) }, false), { hours, services });
    for (const service of SERVICES) {
      const result = bookingAnswers({ hours, service: service.label }, false);
      assert.equal(result.hours, hours);
      assert.deepEqual(result.services, hours === 1 ? [service.id] : [...new Set([...services, service.id])]);
    }
  }
  assert.deepEqual(bookingAnswers({ service: '全面形象分析' }, false), { hours: 3, services: PLANS[2].services });
});
