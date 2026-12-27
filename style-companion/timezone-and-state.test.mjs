import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, seedStylists } from './config.mjs';
import { arrive, book, slotAvailable, moderate, adjudicate, complain, transition, conflicts } from './rules.mjs';
import { dateString } from './ui.mjs';
import { freshState, validState } from './store.mjs';

const data = { city: '广州', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, mall: '正佳广场', brief: { occasion: 'commute', services: ['analysis'], gender: '', age: '', height: null, weight: null,
      size: '', styles: [], goals: [], avoid: '', budget: '', note: '挑通勤装' }, adult: true };
const make = () => ({ ...book(data, seedStylists[0], [], CONFIG, '2026-01-01', 0), id: 'review-order' });

test('R1 Guangzhou today ignores American browser timezone', () => {
  const previous = process.env.TZ;
  process.env.TZ = 'America/Denver';
  try {
    assert.equal(dateString(Date.parse('2026-12-23T17:00:00Z')), '2026-12-24');
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('R1 elapsed and exactly-current starts are disabled and rejected', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  assert.equal(slotAvailable(seedStylists[0], [], '2026-12-23', 18, 1, now), false);
  assert.throws(() => book({ ...data, date: '2026-12-23', start: 10 }, seedStylists[0], [], CONFIG, '2026-12-23', now));
});

const allowed = [
  '想买红色情侣装', '找黑色情侣款卫衣', '同色情侣穿搭', '参加我表姐的婚礼穿什么',
  '想增加我的通勤单品', '希望稍微自信一点', '背包养护和搭配', '包包养护建议',
  '预算1500、1800、2000三档都可以', '面试前要打电话会议', '电话', '微信',
];
for (const text of allowed) {
  test('R2 allow: ' + text, () => assert.doesNotThrow(() => moderate(text)));
}

const blocked = [
  '陪睡', '开房', '包夜', '一夜情', '做爱', '裸体拍照', '性服务', '援助交际', '卖淫', '涩情',
  '色\u200b情', '加V abc123', 'V X abc123', '薇信 abc123', '威信 abc123', '微__信 abc123',
  '扣扣 12345678', 'Q: 123456789', '一三八零零一三八零零零', '138oo138ooo',
  '138\u200b0013\u200b8000', '020-38881234', 'telegram abc123', 'whatsapp 13800138000',
  '我家在天河北路1号3栋，直接来我家', '住在天河北路1号3栋',
];
for (const text of blocked) {
  test('R4 block: ' + text, () => assert.throws(() => moderate(text)));
}

test('R3 reject inconsistent pending/check-in timestamps', () => {
  const state = freshState();
  state.orders = [{ ...make(), checkedInAt: 5 }];
  assert.equal(validState(state), false);
});

test('R3 reject end time preceding creation', () => {
  const state = freshState();
  state.orders = [{ ...make(), status: '待确认', createdAt: 100, checkedInAt: 0, endedAt: 1 }];
  assert.equal(validState(state), false);
});

test('R5 required note for other occasions and partial refund errors identify their input', () => {
  assert.throws(() => book({ ...data, brief: { ...data.brief, occasion: 'other', note: '' } }, seedStylists[0], [], CONFIG, '2026-01-01', 0), error => error.field === 'note');
  const accepted = transition(make(), 'accept', 'stylist', 1);
  const complaint = complain(accepted, 'customer', '未按约提供服务', '请核对服务', 2);
  assert.throws(() => adjudicate(complaint, 'partial', 20000, '理由', 'admin', 3), error => error.field === 'amount');
});

test('R6 pre-check-in full-refund adjudication releases slot', () => {
  const accepted = transition(make(), 'accept', 'stylist', 1);
  const complaint = complain(accepted, 'customer', '未按约提供服务', '请核对服务', 2);
  const resolved = adjudicate(complaint, 'full', 0, '未开始服务', 'admin', 3);
  assert.equal(conflicts([resolved], data), false);
});

test('R1 no remaining Guangzhou slots advances default date', async () => {
  const { firstBookableDate } = await import('./rules.mjs');
  assert.equal(firstBookableDate(seedStylists[0], [], Date.parse('2026-12-23T13:00:00Z')), '2026-12-24');
  assert.equal(firstBookableDate(seedStylists[0], [], Date.parse('2026-12-23T10:00:00Z')), '2026-12-23');
});

test('R6 after-check-in full refund retains occupied slot', () => {
  let order = transition(make(), 'accept', 'stylist', 1);
  order = transition(arrive(order, 'stylist', 1), 'checkin', 'stylist', 2);
  order = complain(order, 'customer', '未按约提供服务', '请核对服务', 3);
  order = adjudicate(order, 'full', 0, '退款理由', 'admin', 4);
  assert.equal(conflicts([order], data), true);
});

test('R3 temporal corruption matrix is rejected before rendering', () => {
  for (const patch of [
    { status: '服务中', checkedInAt: null },
    { status: '待确认', checkedInAt: 5, endedAt: 4 },
    { status: '已完成', checkedInAt: 1, endedAt: 2, completedAt: 1 },
    { status: '已接单', endedAt: 3 },
    { status: '已取消', checkedInAt: 1 },
  ]) {
    const state = freshState();
    state.orders = [{ ...make(), ...patch }];
    assert.equal(validState(state), false);
  }
});

test('R7 stale navigation merges latest orders without deleting them', async () => {
  const { mergeStates } = await import('./sync.mjs');
  const base = freshState();
  const latest = freshState();
  latest.orders = [make()];
  const local = structuredClone(base);
  local.activeStylist = 's2';
  assert.equal(mergeStates(base, local, latest).orders.length, 1);
});

test('R7 independent additions and current prices merge, overlapping reservations reject', async () => {
  const { mergeStates } = await import('./sync.mjs');
  const base = freshState();
  const latest = freshState();
  latest.orders = [make()];
  const local = freshState();
  local.orders = [{ ...make(), id: 'second', start: 11 }];
  assert.equal(mergeStates(base, local, latest).orders.length, 2);
  local.orders[0].start = 10;
  assert.throws(() => mergeStates(base, local, latest), error => error.field === 'start');
  latest.config.hourlyCents = 24000;
  local.orders[0].start = 11;
  assert.throws(() => mergeStates(base, local, latest), error => error.field === 'hours');
});

test('R7 stale order updates never overwrite another state or reset', async () => {
  const { mergeStates } = await import('./sync.mjs');
  const base = freshState();
  base.orders = [make()];
  const local = structuredClone(base);
  local.orders[0] = transition(local.orders[0], 'accept', 'stylist', 1);
  const latest = structuredClone(base);
  latest.orders[0] = transition(latest.orders[0], 'cancel', 'customer', 1);
  assert.throws(() => mergeStates(base, local, latest));
  assert.throws(() => mergeStates(base, local, freshState()));
});
