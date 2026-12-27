import test from 'node:test';
import assert from 'node:assert/strict';
import { yuan } from './ui.mjs';
import { MEETING_POINTS, meetingPlan } from './meeting.mjs';
import { CONFIG } from './config.mjs';
import { freshState, loadStateInfo, serializeState } from './store.mjs';
import { mergeStates } from './sync.mjs';
import { arrive, adjudicate, book, complain, expireOrders, orderRule, transition, REFUND_COPY, REPORT_REASONS } from './rules.mjs';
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
        assert.match(html, /互相报单号前 4 位：AB12，对上再开始逛/);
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
    const line = meetingPlan(entry, role)[2][1];
    const card = orderCard({ role, state }, entry);
    const has = { 投诉: card.includes('class="complaint'), 取消: card.includes('data-action="cancel"'), 拒单: card.includes('data-action="reject"') };
    assert.equal(has.投诉, entry === accepted);
    for (const [word, there] of Object.entries(has)) if (!there) assert.ok(!line.includes(word), role + entry.status + word);
    assert.equal(line.includes('投诉'), entry === accepted, role + entry.status);
  }
  for (const entry of [order, accepted]) assert.match(meetingPlan(entry, 'customer')[2][1], /取消.*全额退款/);
  assert.match(meetingPlan(order, 'stylist')[2].join(), /先接单.*拒单并退款/);
  assert.match(renderInvitationCard(accepted, person, CONFIG.malls), /投诉（演示）/);
  assert.doesNotMatch(renderInvitationCard(order, person, CONFIG.malls), /投诉/);
  const serving = transition(arrive(transition(order, 'accept', 'stylist', 1), 'stylist', 1), 'checkin', 'stylist', 2);
  assert.deepEqual(meetingPlan(serving, 'customer'), []);
  assert.doesNotMatch(orderCard({ role: 'admin', state }, order), /怎么碰头/);
});

// 到点真的会发生什么，页面就写什么。
test('the invitation and both order pages spell out the timeout that will really happen', () => {
  const hour = 3600000;
  const placed = booking();
  const ended = { ...placed, status: '待确认', checkedInAt: 1, endedAt: 2 };
  for (const [order, since, hours, onInvitation, onOrder, after] of [
    [placed, 0, 2, '2 小时内没人接单会自动取消；', '2 小时内没人接单会自动取消；', '已取消'],
    [ended, 2, 24, '结束满 24 小时没确认，自动完成（演示）。', '满 24 小时未确认自动完成（演示）', '已完成'],
  ]) {
    assert.equal(expireOrders([order], since + hours * hour - 1)[0].status, order.status);
    const [expired] = expireOrders([order], since + hours * hour);
    assert.equal(expired.status, after);
    views(order).forEach((html, index) => assert.ok(html.includes(index ? onOrder : onInvitation), order.status + index));
    for (const html of views(expired)) for (const copy of [onInvitation, onOrder]) assert.ok(!html.includes(copy), after);
  }
  assert.equal(expireOrders([placed], 2 * hour)[0].refund, placed.money.paid);
});

test('a finished order points to complaints instead of cancelling, and the complaint form is there', () => {
  const done = { ...booking(), status: '已完成', checkedInAt: 1, endedAt: 2, completedAt: 3 };
  views(done).forEach((html, index) => {
    assert.match(html, index ? /有疑问点下方投诉（演示）。/ : /有疑问可在订单里投诉（演示）。/);
    assert.doesNotMatch(html, /签到前可取消|签到后只能/);
  });
  for (const html of views(done).slice(1)) assert.match(html, /class="complaint/);
  for (const html of views({ ...done, status: '服务中', endedAt: null, completedAt: null })) {
    assert.match(html, /已经签到，不能取消了/);
    assert.doesNotMatch(html, /签到前可取消/);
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

test('the rule line says “你” only to the customer and mentions a card only when there is one', () => {
  for (const role of ['stylist', 'admin']) for (const status of ['待接单', '待确认', '已完成']) {
    assert.doesNotMatch(orderRule(status, role, true), /你/, role + status);
  }
  for (const role of [undefined, 'customer']) assert.match(orderRule('待接单', role), /接单前，你也可以取消。都全额退款（演示）。/);
  for (const role of ['customer', 'stylist']) {
    assert.match(orderRule('待确认', role, true), /卡片/);
    assert.doesNotMatch(orderRule('待确认', role), /卡片/);
  }
  // 管理员的订单页没有投诉入口。
  for (const status of ['待确认', '已完成']) assert.doesNotMatch(orderRule(status, 'admin', true), /下方/);
});

test('cancelling is only mentioned while the customer can still cancel, and closed orders show the refund above the rule', () => {
  const order = { ...booking({ meet: MEETING_POINTS[0] }), status: '已接单' };
  const paid = order.money.paid;
  const pages = entry => [...views(entry), orderCard({ role: 'admin', state }, entry)];
  for (const html of [pages(order)[0], pages(order)[1], pages(order)[3]]) assert.ok(html.includes(REFUND_COPY));
  const complained = complain(order, 'customer', REPORT_REASONS[0], '没有按时到', 1);
  for (const html of pages(complained)) {
    assert.match(html, /投诉处理中，等管理员处理，暂时不能取消或确认（演示）。/);
    assert.ok(!html.includes(REFUND_COPY));
  }
  for (const [entry, refund] of [
    [transition(order, 'cancel', 'customer', 1), paid],
    [transition({ ...order, status: '待接单' }, 'reject', 'stylist', 1), paid],
    [adjudicate(complained, 'full', 0, '核实', 'admin', 2), paid],
    [adjudicate(complained, 'partial', 5000, '核实', 'admin', 2), 5000],
    [adjudicate(complained, 'none', 0, '核实', 'admin', 2), 0],
  ]) {
    const rule = '这单已结束，退款结果看上方记录（演示）。';
    pages(entry).forEach((html, index) => {
      assert.ok(!html.includes(REFUND_COPY), entry.status + index);
      const above = html.slice(0, html.indexOf(rule));
      assert.ok(html.includes(rule) && above.includes('退款') && above.includes(yuan(refund)), entry.status + index);
    });
  }
});
