import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMeasurement, validateBrief, validateSheet, visibleBrief, exampleSheet, renderSheet } from './brief.mjs';
import { CARD_LINE_MAX, CARD_DETAIL_MAX, SAMPLE_CARDS, SERVICES, PLANS } from './service-content.mjs';
import { freshState, loadStateInfo, STORAGE_KEY, validState } from './store.mjs';
import { mergeStates, writeSingleTab } from './sync.mjs';
import { book, transition, complain, adjudicate, REPORT_REASONS, RESOLVED } from './rules.mjs';
import { orderCard } from './orders.mjs';

const brief = (patch = {}) => ({
  occasion: 'travel', services: ['outfit'], gender: '女', age: '18–24 岁', height: 162, weight: 50.5,
  size: '上衣 M', styles: ['简约'], goals: ['显高'], avoid: '不穿高跟鞋', budget: '先逛再说', note: '', ...patch,
});

function booking(patch = {}) {
  const state = freshState();
  return book({
    id: 'test', city: '广州', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, adult: true,
    mall: '正佳广场', brief: brief(), ...patch,
  }, state.stylists[0], [], state.config);
}

const start = order => transition(transition(order, 'accept', 'stylist', 1), 'checkin', 'stylist', 2);
const load = order => loadStateInfo(JSON.stringify({ ...freshState(), orders: [order] }));
const finish = order => transition({ ...order, sheet: exampleSheet(order.brief) }, 'end', 'stylist', 3);

test('structured brief allows only known, unique options and enforces bounds in rules and persisted state', () => {
  for (const patch of [
    { services: [] }, { services: ['outfit', 'outfit'] }, { services: ['fake'] }, { styles: ['简约', '休闲', '优雅', '甜美'] },
    { styles: ['简约', '简约'] }, { goals: ['fake'] }, { gender: 'bad' }, { occasion: 'other' }, { occasion: 'bad' },
    { height: 119 }, { height: 221 }, { height: 162.1 }, { height: '180' }, { weight: 50.55 }, { weight: 29.9 },
    { weight: 200.1 }, { weight: '30' }, { age: '15' }, { budget: 'other' }, { extra: 'x' }, { note: null },
    { size: 'https://example.com' }, { avoid: '微信号 abc12345' }, { note: 'https://example.com' }, { size: '长'.repeat(501) },
  ]) {
    const bad = brief(patch);
    assert.throws(() => booking({ brief: bad }));
    assert.equal(load({ ...booking(), brief: bad }).recovered, true);
  }
  for (const height of [120, 220]) for (const weight of [30, 60.1, 200]) validateBrief(brief({ height, weight }));
  assert.equal(booking({ brief: brief({ occasion: 'other', note: '毕业典礼' }) }).note, '毕业典礼');
  assert.equal(booking({ brief: brief({ height: null, weight: null, gender: '', age: '', size: '',
    budget: '', styles: [], goals: [], avoid: '' }) }).note, '旅行 · 服装搭配');
  assert.throws(() => booking({ sheet: {} }));
});

test('optional measurements are decimal input and cannot silently round or use exponents', () => {
  assert.equal(parseMeasurement('height', ''), null);
  assert.equal(parseMeasurement('weight', '63.1'), 63.1);
  for (const value of ['65.00', '6e1', '1e-6']) assert.throws(() => parseMeasurement('weight', value));
  for (const value of ['160.5', '1.6e2']) assert.throws(() => parseMeasurement('height', value));
});

test('private profile and settlement visibility in the actual order markup', () => {
  const state = freshState();
  const fields = ['height', 'weight', 'age', 'gender', 'size'];
  for (const status of ['待接单', '已接单', '服务中', '待确认', '已完成', '已取消', '已拒单', '投诉处理中', ...RESOLVED]) {
    const order = { ...booking(), status };
    for (const role of ['customer', 'admin', 'stylist']) {
      const visible = role === 'customer' || (role === 'stylist' && !['待接单', '已取消', '已拒单'].includes(status));
      const b = visibleBrief(order, role);
      for (const key of fields) assert.equal(Object.hasOwn(b, key), visible);
      const html = orderCard({ state, role }, order);
      assert.equal(html.includes('brief-private'), visible);
      assert.equal(html.includes('上衣 M'), visible);
      assert.equal(html.includes('身材资料不向管理员显示'), role === 'admin');
      assert.match(html, /旅行.*服装搭配.*简约.*显高.*不穿高跟鞋.*先逛再说/);
      if (role === 'customer') assert.doesNotMatch(html, /平台收入|到手金额|搭配师结算|¥50\.00|¥150\.00/);
    }
  }
});

test('text is escaped once and arbitrary note text is not relabelled as an option', () => {
  const order = booking({ brief: brief({ note: 'hair', avoid: '<script>' }) });
  const html = orderCard({ state: freshState(), role: 'customer' }, order);
  assert.equal(html.split('>hair<').length, 2);
  assert.match(html, /&lt;script&gt;/);
});

test('every selected service imposes exactly the corresponding short card requirements', () => {
  const base = { summary: '一套日常搭配' };
  for (const { id } of SERVICES) {
    const b = brief({ services: [id] });
    const sheet = { ...base };
    if (id === 'hair') sheet.hairNow = '短发';
    if (['shoes', 'bags', 'accessories'].includes(id)) sheet.extras = '板鞋';
    if (id === 'outfit') sheet.look = SAMPLE_CARDS[0].look;
    validateSheet(sheet, b, true);
    for (const key of Object.keys(sheet)) {
      const copy = { ...sheet };
      delete copy[key];
      assert.throws(() => validateSheet(copy, b, true), /请补全/);
    }
  }
  const order = start(booking({ brief: brief({ services: PLANS[2].services }) }));
  assert.throws(() => transition(order, 'end', 'stylist', 3), /一句话.*头发现在.*鞋包配饰.*搭配图/);
  assert.throws(() => validateSheet({ look: { top: ['tee', 'white'] } }, order.brief, true), /一句话.*搭配图.*下装/);
  assert.equal(load({ ...order, sheet: base }).recovered, false);
  assert.equal(load({ ...finish(order), sheet: base }).recovered, true);
  assert.equal(load({ ...booking(), sheet: base }).recovered, true);
  assert.equal(load({ ...finish(order), sheet: undefined }).recovered, true);
});

test('card rejects oversized, unmoderated and malformed values including optional rows and look', () => {
  const b = brief();
  validateSheet({ summary: '字'.repeat(CARD_LINE_MAX), detail: '字'.repeat(CARD_DETAIL_MAX) }, b);
  for (const sheet of [
    { summary: '字'.repeat(CARD_LINE_MAX + 1) }, { next: '字'.repeat(CARD_LINE_MAX + 1) },
    { detail: '字'.repeat(CARD_DETAIL_MAX + 1) }, { next: null }, { hairNext: 'https://example.com' },
    { detail: 'https://example.com' }, { summary: '多\n行' }, { hairNow: 5 }, { analysis: '旧字段' },
    { look: null }, { look: {} }, { look: { ...SAMPLE_CARDS[0].look, shoes: ['tee', 'white'] } },
  ]) {
    assert.throws(() => validateSheet(sheet, b));
    assert.equal(load({ ...start(booking()), sheet }).recovered, true);
  }
});

test('sample card is a copy of the shared male or travel example', () => {
  for (const gender of ['', '女', '男', '其他']) {
    const b = brief({ gender, services: PLANS[2].services });
    const sheet = exampleSheet(b);
    const sample = SAMPLE_CARDS.find(x => x.id === (gender === '男' ? 'daily-m' : 'travel-f'));
    assert.deepEqual(sheet, { ...sample.card, look: sample.look });
    assert.notEqual(sheet.look, sample.look);
    validateSheet(sheet, b, true);
  }
});

test('customer sees only released cards including complaints after delivery and completion', () => {
  const active = start(booking());
  active.sheet = exampleSheet(active.brief);
  assert.equal(renderSheet(active, 'customer'), '');
  assert.equal(renderSheet(complain(active, 'customer', REPORT_REASONS[0], '需要核实', 3), 'customer'), '');
  const ended = finish(active);
  const completed = transition(ended, 'confirm', 'customer', 4);
  for (const source of [ended, completed]) {
    const complaint = complain(source, 'customer', REPORT_REASONS[0], '需要核实', 5);
    const resolved = adjudicate(complaint, 'none', 0, '已核实', 'admin', 6);
    for (const order of [source, complaint, resolved]) {
      assert.equal(load(order).recovered, false);
      const html = renderSheet(order, 'customer');
      assert.ok(html.includes(order.sheet.summary));
      assert.doesNotMatch(html, /<details[^>]* open/);
      assert.equal(renderSheet(order, 'admin'), '');
    }
  }
});

test('legacy orders keep v3 storage, normal booking rules and a card-free lifecycle', () => {
  assert.equal(STORAGE_KEY, 'style-companion-v3');
  assert.equal(freshState().version, 3);
  const old = booking({ brief: undefined, note: '通勤装' });
  delete old.brief;
  const active = start(old);
  const done = transition(transition(active, 'end', 'stylist', 3), 'confirm', 'customer', 4);
  for (const order of [old, active, done]) {
    assert.equal(load(order).recovered, false);
    const html = orderCard({ role: 'stylist', state: freshState() }, order);
    assert.match(html, /通勤装/);
    assert.doesNotMatch(html, /sheet-form|brief-summary/);
  }
});

test('old demo profiles refresh before validation and merge without masking real account conflicts', () => {
  const base = freshState();
  base.orders.push(booking());
  for (const person of base.stylists) {
    Object.assign(person, { bio: '原简介', styles: '旧风格', scene: '旧场景', sceneIds: ['old'], budget: '', sampleReview: '' });
  }
  const local = structuredClone(base);
  Object.assign(local.stylists[0], { status: 'suspended', suspensionReason: '暂停测试' });
  const latest = loadStateInfo(JSON.stringify(base));
  assert.equal(latest.recovered, false);
  assert.deepEqual(latest.state.stylists, freshState().stylists);
  const merged = mergeStates(base, local, latest.state);
  assert.equal(merged.stylists[0].status, 'suspended');
  assert.equal(merged.stylists[0].suspensionReason, '暂停测试');
  assert.equal(merged.orders.length, 1);
  assert.ok(validState(merged));
  assert.equal(base.stylists[0].bio, '原简介');
  latest.state.stylists[0].status = 'pending';
  assert.throws(() => mergeStates(base, local, latest.state), /另一个标签页/);
});

test('single-tab fallback checks raw data immediately before every write', () => {
  const storage = { value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; } };
  writeSingleTab(storage, STORAGE_KEY, null, 'first');
  writeSingleTab(storage, STORAGE_KEY, 'first', 'second');
  storage.value = 'remote';
  assert.throws(() => writeSingleTab(storage, STORAGE_KEY, 'second', 'overwrite'), /刷新/);
  assert.equal(storage.value, 'remote');
});
