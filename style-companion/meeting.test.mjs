import test from 'node:test';
import assert from 'node:assert/strict';
import { MEETING_POINTS, meetingPlan } from './meeting.mjs';
import { CONFIG } from './config.mjs';
import { freshState, loadStateInfo, serializeState } from './store.mjs';
import { mergeStates } from './sync.mjs';
import { book, expireOrders, transition } from './rules.mjs';
import { renderInvitationCard } from './looks.mjs';
import { orderCard } from './orders.mjs';

const state = freshState();
const person = state.stylists[0];
const brief = {
  occasion: 'commute', services: ['outfit'], gender: '', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '',
};
const booking = (patch = {}) => ({
  id: 'ab12cd34-0000', ...book({
    city: '广州', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, adult: true, mall: '正佳广场', brief, ...patch,
  }, person, [], state.config),
});
const views = order => [
  renderInvitationCard(order, person, CONFIG.malls),
  orderCard({ role: 'customer', state }, order),
  orderCard({ role: 'stylist', state }, order),
];

test('the chosen meeting point reads the same on the invitation and both order pages, before and after accepting', () => {
  for (const meet of MEETING_POINTS) {
    const order = booking({ meet });
    const accepted = transition(order, 'accept', 'stylist', 1);
    for (const entry of [order, accepted]) {
      for (const html of views(entry)) {
        assert.ok(html.includes('正佳广场 · ' + meet + '（示例，以商场实际为准）'));
        for (const label of ['在哪等', '怎么认人']) assert.ok(html.includes('<dt>' + label + '</dt>'));
        assert.match(html, /订单号前 4 位：AB12，对上再走/);
        assert.match(html, /AB12CD34/);
        assert.doesNotMatch(html, /到时候见/);
      }
    }
    assert.ok(views(accepted)[0].includes('小禾已接单，10:00 在' + meet + '见'));
  }
});

test('each side is only told to use buttons it has', () => {
  const order = booking({ meet: MEETING_POINTS[0] });
  const accepted = transition(order, 'accept', 'stylist', 1);
  // 提示里提到的入口，同一张订单上要真的点得到；没有的就不提。
  for (const role of ['customer', 'stylist']) for (const entry of [order, accepted]) {
    const line = meetingPlan(entry, '小禾', role)[2][1];
    const card = orderCard({ role, state }, entry);
    const has = { 投诉: card.includes('class="complaint'), 取消: card.includes('data-action="cancel"'), 拒单: card.includes('data-action="reject"') };
    assert.equal(has.投诉, entry === accepted);
    for (const [word, there] of Object.entries(has)) if (!there) assert.ok(!line.includes(word), role + entry.status + word);
    assert.equal(line.includes('投诉'), entry === accepted, role + entry.status);
  }
  for (const entry of [order, accepted]) assert.match(meetingPlan(entry, '小禾', 'customer')[2][1], /取消，全额退款/);
  assert.match(meetingPlan(order, '小禾', 'stylist')[2].join(), /先接单.*拒单并退款/);
  assert.match(renderInvitationCard(accepted, person, CONFIG.malls), /投诉（演示）/);
  assert.doesNotMatch(renderInvitationCard(order, person, CONFIG.malls), /投诉/);
  const serving = transition(transition(order, 'accept', 'stylist', 1), 'checkin', 'stylist', 2);
  assert.deepEqual(meetingPlan(serving, '小禾', 'customer'), []);
  assert.doesNotMatch(orderCard({ role: 'admin', state }, order), /怎么碰头/);
});

// 到点真的会发生什么，页面就写什么。
test('the invitation and both order pages spell out the timeout that will really happen', () => {
  const hour = 3600000;
  const placed = booking();
  const ended = { ...placed, status: '待确认', checkedInAt: 1, endedAt: 2 };
  for (const [order, since, hours, copy, after] of [
    [placed, 0, 2, '下单满 2 小时没人接单，自动取消，全额退款（演示）。', '已取消'],
    [ended, 2, 24, '结束满 24 小时没确认，自动完成（演示）。', '已完成'],
  ]) {
    assert.equal(expireOrders([order], since + hours * hour - 1)[0].status, order.status);
    const [expired] = expireOrders([order], since + hours * hour);
    assert.equal(expired.status, after);
    for (const html of views(order)) assert.ok(html.includes(copy), order.status);
    for (const html of views(expired)) assert.ok(!html.includes(copy), after);
  }
  assert.equal(expireOrders([placed], 2 * hour)[0].refund, placed.money.paid);
});

test('a finished order points to complaints instead of cancelling, and the complaint form is there', () => {
  const done = { ...booking(), status: '已完成', checkedInAt: 1, endedAt: 2, completedAt: 3 };
  for (const html of views(done)) {
    assert.match(html, /有问题可以在订单里投诉（演示）。/);
    assert.doesNotMatch(html, /签到前取消|签到后只能/);
  }
  for (const html of views(done).slice(1)) assert.match(html, /class="complaint/);
  for (const html of views({ ...done, status: '服务中', endedAt: null, completedAt: null })) {
    assert.match(html, /已经签到，不能取消了/);
    assert.doesNotMatch(html, /签到前取消/);
  }
});

test('an order without a meeting point still works and both sides see the same place', () => {
  const order = booking();
  assert.equal(Object.hasOwn(order, 'meet'), false);
  for (const html of views(order)) {
    assert.match(html, /正佳广场。这单没写汇合点，先到一楼服务台/);
    assert.doesNotMatch(html, /undefined/);
  }
  const accepted = transition(order, 'accept', 'stylist', 1);
  assert.match(views(accepted)[0], /小禾已接单，10:00 在正佳广场见/);
});

test('only listed points can be booked; stored ones are kept through save, merge and later status changes', () => {
  for (const meet of ['', '我家楼下', 5, null]) assert.throws(() => booking({ meet }), /汇合点/);
  const order = booking({ meet: MEETING_POINTS[1] });
  const base = freshState();
  const local = { ...base, orders: [order] };
  const merged = mergeStates(base, local, base);
  const loaded = loadStateInfo(serializeState(merged));
  assert.equal(loaded.recovered, false);
  assert.equal(transition(loaded.state.orders[0], 'accept', 'stylist', 1).meet, MEETING_POINTS[1]);
  const load = meet => loadStateInfo(JSON.stringify({ ...base, orders: [{ ...order, meet }] })).recovered;
  assert.equal(load('以后换的新位置'), false);
  assert.equal(load({}), true);
  assert.equal(load('长'.repeat(41)), true);
});
