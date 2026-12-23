import test from 'node:test';
import assert from 'node:assert/strict';
import { moderate } from './moderation.mjs';
import { defaultStylist } from './stylist.mjs';
import { freshState } from './store.mjs';
import { orderCard } from './orders.mjs';
import { book } from './rules.mjs';
import { CONFIG, seedStylists } from './config.mjs';

for (const text of [
  '预算1500，1800，300都可以',
  '三件分别1500，800，1200',
  '想买A-line skirt',
  '平时在online shop买衣服',
  '我住在天河，想逛正佳3楼',
  '我住天河路附近，想去正佳广场2楼女装',
]) {
  test('legitimate shopping request: ' + text, () => assert.doesNotThrow(() => moderate(text)));
}
for (const text of ['138，0013，8000', '138,0013,8000', '13800138000', 'line id abc123', '我住天河路1号3楼']) {
  test('explicit contact or address: ' + text, () => assert.throws(() => moderate(text)));
}
test('desk defaults to pending owner and preserves default when no pending orders', () => {
  const state = freshState();
  state.activeStylist = 's3';
  assert.equal(defaultStylist(state), 's3');
  state.orders = [{ status: '已完成', stylistId: 's1' }, { status: '待接单', stylistId: 's2' }];
  assert.equal(defaultStylist(state), 's2');
});
test('pending and refunded orders omit reviews, explain next step and secondary cancellation', () => {
  const state = freshState();
  const base = {
    ...book({
      city: '广州', stylistId: 's1', date: '2099-01-01', start: 10,
      hours: 1, mall: '正佳广场', note: '通勤', adult: true,
    }, seedStylists[0], [], CONFIG, '2026-01-01', 0),
    id: 'copy-order',
  };
  for (const status of ['待接单', '已取消', '已拒单']) {
    const html = orderCard({ state, role: 'customer' }, { ...base, status });
    assert.doesNotMatch(html, /review-details/);
    assert.match(html, /投诉入口在已接单/);
  }
  const pending = orderCard({ state, role: 'customer' }, base);
  assert.match(pending, /等待搭配师接单/);
  assert.match(pending, /class="quiet" data-action="cancel"/);
  assert.match(orderCard({ state, role: 'customer' }, { ...base, status: '已完成' }), /review-details/);
});
