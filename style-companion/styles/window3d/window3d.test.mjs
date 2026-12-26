import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { bookingAnswers, changedAnswers, storefrontValues } from './answers.mjs';
import { CONFIG, seedStylists } from '../config.mjs';
import { getSkin } from '../../skins.mjs?v=5';
import { readHandoff, rememberEdit, saveHandoff } from '../../handoff.mjs?v=5';
import { planChoice } from '../../plan-choice.mjs';
import { book, complain, price, REPORT_REASONS, review } from '../../rules.mjs';
import { orderCard } from '../../orders.mjs';
import { freshState } from '../../store.mjs';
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

test('reselecting 165 cm and one hour after an edit brings the price back to ¥200', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: key => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key),
  } });
  planChoice.load();
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
    planChoice.load();
  });
  const touched = new Set(['height', 'plan']);
  const book = data => saveHandoff(changedAnswers(data, touched), { touched: [...touched] });
  assert.ok(book({ height: '165', hours: '1' }));
  rememberEdit('height', 170);
  rememberEdit('styles', STYLES.slice(0, 2));
  planChoice.pick('full');
  rememberEdit('plan');

  planChoice.load();
  const restored = storefrontValues(readHandoff().data, planChoice.get());
  assert.equal(restored.height, 170);
  assert.equal(restored.hours, 2);
  assert.equal(restored.style, STYLES.slice(0, 2).join('、'));
  assert.deepEqual(changedAnswers(restored, new Set()), {});
  assert.ok(book({ ...restored, height: '165', hours: '1', service: '' }));

  planChoice.load();
  const { data, edited } = readHandoff();
  assert.equal(data.height, 165);
  assert.deepEqual(data.styles, STYLES.slice(0, 2));
  assert.deepEqual(edited, ['styles']);
  assert.equal(planChoice.get().hours, 1);
  assert.deepEqual(planChoice.get().services, ['outfit']);
  assert.equal(price(planChoice.get().hours, CONFIG).paid, 20000);
});

test('custom hours survive a service change and untouched fields stay off the wire', () => {
  const form = storefrontValues({ occasion: 'wedding', weight: 55 }, { hours: 6, services: ['hair', 'shoes'] });
  assert.equal(form.occasion, '参加婚礼');
  assert.equal(form.service, '发型建议、鞋子');
  assert.deepEqual(changedAnswers({ ...form, weight: '' }, new Set(['weight'])), { weight: '' });
  assert.deepEqual(changedAnswers({ ...form, service: '鞋子' }, new Set(['plan'])), { hours: 6, services: ['shoes'] });
});

test('every seeded stylist has a matching window display, caption and description', () => {
  for (const { id } of seedStylists) {
    const [photo] = getSkin('window3d').photos[id];
    assert.equal(photo.src, 'styles/window3d/displays/' + id + '.webp');
    assert.ok(existsSync(new URL('../../' + photo.src, import.meta.url)));
    assert.match(photo.caption, /AI 示意图/);
    assert.ok(photo.alt);
  }
});

test('window: only completed orders accept reviews, and a complaint preserves existing reviews', () => {
  const state = freshState();
  const order = {
    id: 'test-order',
    ...book({
      city: CONFIG.city, stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, adult: true,
      mall: CONFIG.malls[0].name,
      brief: { occasion: 'commute', services: ['outfit'], gender: '', age: '', height: null, weight: null,
        size: '', styles: [], goals: [], avoid: '', budget: '', note: '' },
    }, state.stylists[0], [], CONFIG),
  };
  const render = (entry, role = 'customer') => orderCard({ role, state, skin: getSkin('window3d') }, entry);
  for (const status of ['待接单', '已接单', '服务中', '待确认', '已取消', '已拒单', '投诉处理中', '投诉已裁决·部分退款']) {
    assert.doesNotMatch(render({ ...order, status }), /review-details/, status);
  }
  const completed = { ...order, status: '已完成', completedAt: 1 };
  assert.match(render(completed), /name="stars"/);
  const rated = review(completed, 'customer', '评价流程测试', 3);
  assert.doesNotMatch(render(rated), /name="stars"/);
  assert.match(render(rated, 'stylist'), /name="stars"/);
  const disputed = complain(rated, 'customer', REPORT_REASONS[0], '投诉流程测试', 2);
  for (const role of ['customer', 'stylist']) {
    assert.match(render(disputed, role), /评价流程测试/);
    assert.doesNotMatch(render(disputed, role), /name="stars"/);
  }
});

test('window: only this skin supplies the short plan descriptions and demo handoff', () => {
  const skin = getSkin('window3d');
  assert.deepEqual(Object.keys(skin.planText).sort(), PLANS.map(p => p.id).sort());
  assert.match(skin.bookingNote, /演示不扣款/);
  for (const slug of ['magazine', 'minimal']) {
    assert.equal(getSkin(slug).planText, undefined);
    assert.equal(getSkin(slug).bookingNote, undefined);
  }
});
