import test from 'node:test';
import assert from 'node:assert/strict';
import {
  arrive, explain, canExplain, appointmentPhase, book, price, conflicts, transition, review, moderate, apply, slotAvailable,
  parseYuan, allocation, complain, adjudicate, expireOrders, recognized, HOUR,
  suspendStylist, retentionEndsAt, REPORT_REASONS,
} from './rules.mjs';
import { CONFIG, SCENES, seedStylists } from './config.mjs';
import { freshState, loadState, validState } from './store.mjs';
import { orderCard } from './orders.mjs';
import { payTerms } from './stylist.mjs';

const data = {
  city: '广州', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1,
  mall: '正佳广场', brief: { occasion: 'commute', services: ['analysis'], gender: '', age: '', height: null, weight: null,
      size: '', styles: [], goals: [], avoid: '', budget: '', note: '想挑通勤衣服' }, adult: true,
};
const make = (extra = {}, orders = [], config = CONFIG, now = 0) =>
  book({ ...data, ...extra }, seedStylists[0], orders, config, '2026-01-01', now);
const accepted = () => transition(make(), 'accept', 'stylist', 1);
const serving = () => transition(arrive(accepted(), 'stylist', 1), 'checkin', 'stylist', 2);
const waiting = () => transition({ ...serving(), sheet: { summary: '通勤' } }, 'end', 'stylist', 3);
const completed = () => transition(waiting(), 'confirm', 'customer', 4);
const disputed = (order = serving()) => complain(order, 'customer', '未按约提供服务', '服务未按约完成', 5);
const conserved = order => assert.equal(order.money.paid,
  order.settlement.refund + order.settlement.stylist + order.settlement.platform);

test('integer cents conserve money for every supported duration', () => {
  for (let hours = 1; hours <= 8; hours++) {
    assert.deepEqual(price(hours, CONFIG), { paid: 20000 * hours, stylist: 5000 * hours, platform: 15000 * hours });
  }
});

test('invalid prices and durations rejected', () => {
  for (const hours of [0, -1, 1.5, 9, NaN]) assert.throws(() => price(hours, CONFIG));
  for (const config of [
    { hourlyCents: 2.5, stylistCents: 1 },
    { hourlyCents: 100, stylistCents: 101 },
    { hourlyCents: 100, stylistCents: -1 },
    { hourlyCents: 1000001, stylistCents: 0 },
  ]) assert.throws(() => price(1, config));
});

test('yuan parsed from strings exactly, including fractional cents boundaries', () => {
  for (const [text, result] of [['0', 0], ['0.01', 1], ['200', 20000], ['200.10', 20010], ['66.67', 6667], ['001.2', 120]]) {
    assert.equal(parseYuan(text), result);
  }
  for (const text of ['', '-1', '1.001', '1e2', 'NaN', '1.', '.1', '1,000', 'Infinity']) {
    assert.throws(() => parseYuan(text));
  }
});

test('price changes preserve old snapshots', () => {
  const old = make();
  const newer = make({}, [], { hourlyCents: 30000, stylistCents: 9000 });
  assert.deepEqual(old.money, { paid: 20000, stylist: 5000, platform: 15000 });
  assert.equal(newer.money.platform, 21000);
});

test('complete lifecycle and role permissions', () => {
  assert.equal(completed().status, '已完成');
  assert.equal(serving().checkedInAt, 2);
  assert.equal(waiting().endedAt, 3);
  assert.throws(() => transition(make(), 'accept', 'customer'));
  assert.throws(() => transition(make(), 'confirm', 'customer'));
  assert.throws(() => transition(completed(), 'checkin', 'stylist', 6));
});

test('all illegal state/action pairs rejected', () => {
  const allowed = {
    待接单: ['accept', 'reject', 'cancel'], 已接单: ['checkin', 'cancel'],
    服务中: ['end'], 待确认: ['confirm'],
  };
  const statuses = ['待接单', '已接单', '服务中', '待确认', '已完成', '已拒单', '已取消', '投诉处理中', '投诉已裁决·全额退款'];
  for (const status of statuses) {
    for (const action of ['accept', 'reject', 'cancel', 'checkin', 'end', 'confirm']) {
      if (!(allowed[status] || []).includes(action)) {
        assert.throws(() => transition({ ...make(), status }, action, 'customer'));
      }
    }
  }
});

test('reject and cancellation before check-in refund all and release slot', () => {
  for (const order of [
    transition(make(), 'reject', 'stylist'),
    transition(make(), 'cancel', 'customer'),
    transition(accepted(), 'cancel', 'customer', 2),
  ]) {
    assert.equal(order.refund, 20000);
    assert.deepEqual(order.settlement, { refund: 20000, stylist: 0, platform: 0 });
    conserved(order);
    assert.doesNotThrow(() => make({}, [order]));
  }
});

test('suspension cancels pending orders through the normal closed revision path', () => {
  const pending = make();
  const result = suspendStylist({ ...seedStylists[0] }, [pending, accepted()], '暂时不能接单', 10);
  const cancelled = result.orders.find(order => order.id === pending.id);
  assert.equal(result.person.status, 'suspended');
  assert.equal(result.person.suspensionReason, '暂时不能接单');
  assert.equal(cancelled.status, '已取消');
  assert.equal(cancelled.closedAt, 10);
  assert.equal(cancelled.rev, 1);
  assert.equal(result.orders.find(order => order.status === '已接单').status, '已接单');
  assert.equal(retentionEndsAt(cancelled), 10 + 30 * 24 * HOUR);
});

test('cleaned orders reject complaints and reviews', () => {
  const cleaned = { ...completed(), cleaned: true };
  assert.throws(() => complain(cleaned, 'customer', REPORT_REASONS[0], '晚到了', 5), /清理/);
  assert.throws(() => review(cleaned, 'customer', '很好', 5), /清理/);
});

test('complaint retention starts after adjudication, while pending complaints have no due date', () => {
  const pending = disputed();
  assert.equal(retentionEndsAt(pending), null);
  const resolved = adjudicate(pending, 'none', 0, '已核实', 'admin', 40);
  assert.equal(retentionEndsAt(resolved), 40 + 30 * 24 * HOUR);
});

test('customer cannot cancel at or after stylist check-in, even if state forged back', () => {
  for (const order of [serving(), waiting(), completed(), { ...serving(), status: '已接单' }]) {
    assert.throws(() => transition(order, 'cancel', 'customer', 6));
  }
  assert.equal(disputed().status, '投诉处理中');
});

test('overlaps rejected; adjacent intervals, other dates and other stylists allowed', () => {
  const order = make({ hours: 2 });
  assert.throws(() => make({ start: 11 }, [order]), /已被预约/);
  assert.equal(conflicts([order], { ...data, start: 12 }), false);
  assert.doesNotThrow(() => make({ date: '2099-01-02' }, [order]));
  assert.equal(conflicts([{ ...order, stylistId: 's2' }], data), false);
});

test('unavailable and conflicting slots disabled by same booking rule', () => {
  const person = seedStylists[1];
  assert.equal(slotAvailable(person, [], data.date, 11, 1), false);
  assert.equal(slotAvailable(person, [], data.date, 19, 2), false);
  assert.equal(slotAvailable(person, [], data.date, 12, 1), true);
  assert.equal(slotAvailable(seedStylists[0], [make()], data.date, 10, 1), false);
});

test('safety boundaries reject city, age, private place, dates and time', () => {
  for (const extra of [
    { city: '上海' }, { adult: false }, { mall: '私人住址' }, { start: 9 },
    { start: 20, hours: 2 }, { date: '1969-01-01' }, { date: '2099-02-30' }, { start: 10.5 }, { stylistId: 'other' },
  ]) assert.throws(() => make(extra));
  assert.throws(() => book(data, { ...seedStylists[0], adult: false }, [], CONFIG));
  assert.throws(() => book(data, { ...seedStylists[0], status: 'suspended' }, [], CONFIG));
  assert.doesNotThrow(() => make({ start: 20 }));
});

test('each open Guangzhou area has two stylists and a public mall', () => {
  assert.equal(seedStylists.length, 8);
  assert.equal(new Set(seedStylists.map(person => person.bio)).size, 8);
  assert.ok(seedStylists.filter(person => person.rating === null).length >= 2);
  for (const scene of SCENES) assert.ok(seedStylists.some(person => person.sceneIds.includes(scene.id)));
  for (const area of CONFIG.areas) {
    const people = seedStylists.filter(person => person.area === area);
    assert.ok(people.length >= 2);
    const mall = CONFIG.malls.find(place => place.area === area);
    assert.ok(mall);
    const person = people[0];
    assert.doesNotThrow(() => book({
      ...data, stylistId: person.id, start: person.available[0], mall: mall.name,
    }, person, [], CONFIG, '2026-01-01', 0));
  }
});

test('content moderation blocks phone, contacts and prohibited words', () => {
  for (const text of ['13800138000', '138 0013 8000', '微信 abc123', 'VX:hello', 'wx:demo123', 'wechat demo', '提供特殊服务', '色 情', 'https://example.com', 'a@b.cn']) {
    assert.throws(() => moderate(text));
  }
  assert.equal(moderate('偏好蓝色通勤装'), '偏好蓝色通勤装');
  assert.equal(moderate('挑两套通勤装，商品预算八百元'), '挑两套通勤装，商品预算八百元');
});

test('reviews require completed order, once per party and valid content', () => {
  assert.throws(() => review(make(), 'customer', '很好', 5), /已完成/);
  let order = review(completed(), 'customer', '沟通清楚', 5);
  order = review(order, 'stylist', '准时见面', 5);
  assert.equal(Object.keys(order.reviews).length, 2);
  assert.throws(() => review(order, 'customer', '再次评价', 5));
  assert.throws(() => review(completed(), 'stylist', '13800138000', 5));
  assert.throws(() => review(completed(), 'stylist', '好', 6));
  assert.throws(() => review(completed(), 'admin', '好', 5));
});

test('applications require adult, code, open city and valid time; remain pending', () => {
  const person = {
    name: '示例昵称', city: '广州', area: '天河路商圈', styles: '简约',
    bio: '日常搭配建议', available: [10, 21], adult: true, code: true,
  };
  assert.equal(apply(person).status, 'pending');
  assert.equal(apply(person).rating, null);
  for (const extra of [{ adult: false }, { code: false }, { city: '北京' }, { area: '未知' }, { available: [9, 21] }, { name: '微信 abc' }]) {
    assert.throws(() => apply({ ...person, ...extra }));
  }
});

test('reports require selected reason and text, block illegal roles and duplicate complaint', () => {
  assert.equal(disputed().status, '投诉处理中');
  assert.equal(complain(serving(), 'stylist', '不当言行', '测试说明', 5).complaints[0].by, 'stylist');
  assert.throws(() => complain(serving(), 'customer', '', '说明', 5));
  assert.throws(() => complain(serving(), 'customer', '不当言行', '', 5));
  assert.throws(() => complain(serving(), 'admin', '不当言行', '说明', 5));
  assert.throws(() => complain(make(), 'customer', '不当言行', '说明', 5));
  assert.throws(() => complain(disputed(), 'customer', '不当言行', '说明', 6));
});

test('full refund adjudication terminal and zero revenue', () => {
  const result = adjudicate(disputed(), 'full', 0, '服务未完成，退回全款', 'admin', 6);
  assert.equal(result.status, '投诉已裁决·全额退款');
  assert.deepEqual(result.settlement, { refund: 20000, stylist: 0, platform: 0 });
  conserved(result);
  assert.equal(recognized(result), true);
});

test('partial refund uses snapshot ratio and floor remainder to platform', () => {
  const result = adjudicate(disputed(), 'partial', 6667, '部分服务未完成', 'admin', 6);
  assert.equal(result.status, '投诉已裁决·部分退款');
  assert.deepEqual(result.settlement, { refund: 6667, stylist: 3333, platform: 10000 });
  conserved(result);
  const oddMoney = { paid: 7, stylist: 3, platform: 4 };
  assert.deepEqual(allocation(oddMoney, 2), { refund: 2, stylist: 2, platform: 3 });
});

test('no refund adjudication restores snapshot split and income', () => {
  const result = adjudicate(disputed(), 'none', 0, '服务已按约完成', 'admin', 6);
  assert.equal(result.status, '投诉已裁决·不退款');
  assert.deepEqual(result.settlement, { refund: 0, stylist: 5000, platform: 15000 });
  conserved(result);
  assert.equal(recognized(disputed(completed())), false);
});

test('adjudication rejects non-admin, non-disputed, repeat, missing reasons and kinds', () => {
  for (const role of ['customer', 'stylist', '']) {
    assert.throws(() => adjudicate(disputed(), 'full', 0, '说明', role, 6));
  }
  assert.throws(() => adjudicate(make(), 'full', 0, '说明', 'admin', 6));
  assert.throws(() => adjudicate(disputed(), 'full', 0, ' ', 'admin', 6));
  assert.throws(() => adjudicate(disputed(), 'unknown', 0, '说明', 'admin', 6));
  const result = adjudicate(disputed(), 'none', 0, '说明', 'admin', 6);
  assert.throws(() => adjudicate(result, 'full', 0, '说明', 'admin', 7));
  assert.throws(() => transition(result, 'cancel', 'customer', 7));
});

test('partial refund boundaries and invalid cents rejected', () => {
  for (const cents of [0, 20000, 20001, -1, 0.1, NaN]) {
    assert.throws(() => adjudicate(disputed(), 'partial', cents, '说明', 'admin', 6));
  }
  for (const cents of [1, 19999]) {
    conserved(adjudicate(disputed(), 'partial', cents, '说明', 'admin', 6));
  }
});

test('pending timeout at exactly 2 hours, not one millisecond before', () => {
  const order = make({}, [], CONFIG, 100);
  assert.equal(expireOrders([order], 100 + 2 * HOUR - 1)[0], order);
  const result = expireOrders([order], 100 + 2 * HOUR)[0];
  assert.equal(result.status, '已取消');
  assert.equal(result.refund, 20000);
  conserved(result);
  assert.equal(expireOrders([result], 100 + 48 * HOUR)[0], result);
});

test('stale pending orders cannot be accepted or rejected at the timeout boundary', () => {
  assert.equal(transition(make(), 'accept', 'stylist', 2 * HOUR - 1).status, '已接单');
  assert.throws(() => transition(make(), 'accept', 'stylist', 2 * HOUR), /超时/);
  assert.throws(() => transition(make(), 'reject', 'stylist', 2 * HOUR), /超时/);
});

test('confirmation timeout at exactly 24 hours, not one millisecond before', () => {
  const order = waiting();
  assert.equal(expireOrders([order], 3 + 24 * HOUR - 1)[0], order);
  const result = expireOrders([order], 3 + 24 * HOUR)[0];
  assert.equal(result.status, '已完成');
  assert.equal(result.completedAt, 3 + 24 * HOUR);
  conserved(result);
  assert.equal(result.refund, 0);
});

test('complaints, accepted, serving and terminal orders ignore timeout', () => {
  for (const order of [disputed(), accepted(), serving(), completed(),
    adjudicate(disputed(), 'partial', 100, '说明', 'admin', 6)]) {
    assert.equal(expireOrders([order], 100 * HOUR)[0], order);
  }
  assert.throws(() => expireOrders([make()], -1));
  assert.throws(() => expireOrders([make()], 1.5));
});

test('new valid state loads; old version and deeply corrupt data reset safely', () => {
  const state = freshState();
  state.orders.push({ ...make(), id: 'example-order' });
  assert.equal(validState(state), true);
  assert.deepEqual(loadState(JSON.stringify(state)), state);
  for (const raw of ['bad json', 'null', '{}', JSON.stringify({ ...state, version: 1 }),
    JSON.stringify({ ...state, stylists: [null] }), JSON.stringify({ ...state, orders: [{}] }),
    JSON.stringify({ ...state, clockOffset: -1 }), JSON.stringify({ ...state, clockOffset: Number.MAX_SAFE_INTEGER })]) {
    const recovered = loadState(raw);
    assert.equal(validState(recovered), true);
    assert.equal(recovered.orders.length, 0);
    assert.equal(recovered.clockOffset, 0);
  }
});

test('financial display follows customer, stylist and administrator visibility', () => {
  const state = freshState();
  const order = { ...completed(), id: 'visibility-example' };
  const customer = orderCard({ state, role: 'customer' }, order);
  assert.match(customer, /已付（模拟）/);
  assert.doesNotMatch(customer, /平台|搭配师结算|50\.00|150\.00/);
  const stylist = orderCard({ state, role: 'stylist' }, order);
  assert.match(stylist, /我的到手金额/);
  assert.match(stylist, /50\.00/);
  assert.doesNotMatch(stylist, /平台|150\.00/);
  const admin = orderCard({ state, role: 'admin' }, order);
  assert.match(admin, /平台收入/);
  assert.match(admin, /150\.00/);
});

test('the sign-up page states what the rules actually pay', () => {
  const text = payTerms(CONFIG).replace(/<\/(?:dt|dd|p|h2)>/g, ' ').replace(/<[^>]+>/g, '');
  assert.match(text, /1 小时 50 元 2 小时 100 元 3 小时 150 元 这是演示默认值/);
  // 每句话都对着规则跑一遍。
  assert.equal(expireOrders([make()], 2 * HOUR)[0].settlement.stylist, 0);
  assert.equal(transition(make(), 'reject', 'stylist', 1).settlement.stylist, 0);
  for (const order of [make(), accepted()]) assert.equal(transition(order, 'cancel', 'customer', 1).settlement.stylist, 0);
  assert.throws(() => transition(serving(), 'cancel', 'customer', 3));
  assert.throws(() => transition(accepted(), 'cancel', 'stylist', 2));
  assert.equal(complain(accepted(), 'stylist', '其他服务问题', '临时有事', 2).status, '投诉处理中');
  const ruled = (kind, refund) => adjudicate(disputed(), kind, refund, '已核实', 'admin', 6).settlement.stylist;
  assert.deepEqual([ruled('none'), ruled('full'), ruled('partial', 10000)], [5000, 0, 2500]);
  assert.match(text, /1 小时的单退一半，你到手 25 元/);
  // 进入投诉后客户不能再取消，没签到的也一样。
  assert.throws(() => transition(complain(accepted(), 'stylist', '其他服务问题', '临时有事', 2), 'cancel', 'customer', 3));
  assert.match(text, /进入投诉后，客户也不能再自行取消。.*进入投诉后由平台裁决。/);
  const changed = payTerms({ hourlyCents: 21000, stylistCents: 5550 });
  assert.match(changed, /55\.5 元.*111 元.*166\.5 元.*这是当前的演示价/);
  assert.doesNotMatch(changed, /默认/);
});

test('check-in opens 30 minutes before the start and closes at the end, and customers cancel only before the start', () => {
  const order = transition(make({ hours: 2 }), 'accept', 'stylist', 1);
  const begin = Date.parse('2099-01-01T10:00:00+08:00'), over = begin + 2 * HOUR;
  for (const [now, phase, checkin, cancel] of [
    [begin - HOUR / 2 - 1, 'early', false, true], [begin - HOUR / 2, 'open', true, true], [begin - 1, 'open', true, true],
    [begin, 'begun', true, false], [over - 1, 'begun', true, false], [over, 'missed', false, false],
  ]) {
    assert.equal(appointmentPhase(order, now), phase);
    const can = (action, role) => { try { return Boolean(transition(order, action, role, now)); } catch { return false; } };
    assert.deepEqual([can('checkin', 'stylist'), can('cancel', 'customer')], [checkin, cancel], phase);
    const page = role => orderCard({ state: freshState(), role, now: () => now }, { ...order, id: 'x' });
    assert.equal(page('stylist').includes('data-action="checkin"'), checkin, phase);
    assert.equal(page('stylist').includes('data-arrive'), phase === 'early', phase);
    assert.equal(page('stylist').includes('1月1日 09:30 起可以签到'), phase === 'early', phase);
    assert.equal(page('customer').includes('data-action="cancel"'), cancel, phase);
    assert.equal(page('customer').includes('class="explain'), phase === 'missed', phase);
    assert.equal(page('customer').includes('class="complaint'), phase !== 'missed', phase);
  }
});

test('an unaccepted order ends at two hours or at the start time, whichever comes first', () => {
  const begin = Date.parse('2099-01-01T10:00:00+08:00');
  for (const [created, due, reason] of [[0, 2 * HOUR, /满 2 小时/], [begin - HOUR, begin, /到约定时间/], [begin - 2 * HOUR, begin, /到约定时间/]]) {
    const order = make({}, [], CONFIG, created);
    assert.equal(expireOrders([order], due - 1)[0].status, '待接单');
    assert.throws(() => transition(order, 'accept', 'stylist', due), /已超时/);
    const [gone] = expireOrders([order], due);
    assert.deepEqual([gone.status, gone.refund], ['已取消', order.money.paid]);
    assert.match(gone.timeout, reason);
  }
});

test('no check-in: both sides explain once, then the admin rules, and nothing is decided automatically', () => {
  const order = { ...accepted(), id: 'x' }, over = Date.parse('2099-01-01T11:00:00+08:00');
  assert.equal(canExplain(order, 'customer', over - 1), false);
  let told = explain(order, 'customer', '等了一小时', over);
  assert.throws(() => explain(told, 'customer', '再说一次', over + 1));
  assert.throws(() => explain(order, 'admin', '管理员', over));
  told = expireOrders([explain(told, 'stylist', '我在另一个门', over + 1)], over + 24 * HOUR)[0];
  assert.deepEqual([told.status, told.refund, told.missedAt], ['待管理员裁决', 0, over + 24 * HOUR]);
  assert.equal(retentionEndsAt(told), over + 30 * 24 * HOUR);
  assert.equal(validState({ ...freshState(), orders: [told] }), true);
  const page = orderCard({ state: freshState(), role: 'admin', now: () => told.missedAt }, told);
  assert.match(page, /客人说明：等了一小时[\s\S]*搭配师说明：我在另一个门[\s\S]*class="decision/);
  const ruled = adjudicate(told, 'none', 0, '客人迟到', 'admin', told.missedAt + 1);
  assert.equal(validState({ ...freshState(), orders: [ruled] }), true);
  assert.equal(conflicts([ruled], data), false);
  conserved(ruled);
});

test('complaints name their side and the other side may answer once before the ruling', () => {
  const order = { ...disputed(), id: 'x' };
  assert.equal(canExplain(order, 'customer', 6), false);
  const answered = explain(order, 'stylist', '商场提前关门', 6);
  assert.equal(canExplain(answered, 'stylist', 7), false);
  const page = orderCard({ state: freshState(), role: 'admin' }, answered);
  assert.match(page, /客人投诉：未按约提供服务/);
  assert.match(page, /搭配师说明：商场提前关门/);
  assert.equal(adjudicate(order, 'full', 0, '退款', 'admin', 6).status, '投诉已裁决·全额退款');
});
