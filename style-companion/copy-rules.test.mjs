import test from 'node:test';
import assert from 'node:assert/strict';
import { moderate } from './moderation.mjs';
import { defaultStylist } from './stylist.mjs';
import { freshState } from './store.mjs';
import { orderCard } from './orders.mjs';
import { book } from './rules.mjs';
import { CONFIG, seedStylists } from './config.mjs';
import { rating } from './ui.mjs';
import { stylistCard } from './home.mjs';

test('all eight fictional stylists use the same label without displaying their stored scores', () => {
  for (const [index, person] of seedStylists.entries()) {
    assert.equal(rating(person), '示例人物');
    const html = stylistCard(person, index);
    assert.match(html, /示例人物/);
    assert.doesNotMatch(html, /示例评分|新入驻|★/);
  }
});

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
      hours: 1, mall: '正佳广场', brief: { occasion: 'commute', services: ['analysis'], gender: '', age: '', height: null, weight: null,
      size: '', styles: [], goals: [], avoid: '', budget: '', note: '通勤' }, adult: true,
    }, seedStylists[0], [], CONFIG, '2026-01-01', 0),
    id: 'copy-order',
  };
  for (const status of ['待接单', '已取消', '已拒单']) {
    const html = orderCard({ state, role: 'customer' }, { ...base, status });
    assert.doesNotMatch(html, /review-details/);
    assert.doesNotMatch(html, /投诉入口在已接单|complaint-details|有问题在这里投诉/);
  }
  const pending = orderCard({ state, role: 'customer' }, base);
  assert.match(pending, /等搭配师接单/);
  assert.match(pending, /class="quiet" data-action="cancel"/);
  assert.match(orderCard({ state, role: 'customer' }, { ...base, status: '已完成' }), /review-details/);
});

for (const text of ['我家在珠江新城，3栋502室', '我住天河区，体育西路12号', '138,00138000', '138,001,380,00', '13800，138000', '13,80,01,38,00,0', '1,3,8,0,0,1,3,8,0,0,0', '1，3，8，0，0，1，3，8，0，0，0', '159,8888,6666', '159，8888，6666', '139,2345,6789', '139，2345，6789']) {
  test('comma-separated private information: ' + text, () => assert.throws(() => moderate(text)));
}
for (const text of ['预算1500，1800，300都可以', '预算1500,1800,300都可以', '衣服1300，1500，1700左右', '想买1380，1350，1390这三件', '预算1300,1400,1500,1600', '我住在天河，想逛正佳3楼', '我住番禺，太古汇2楼集合', 'A-line skirt', 'online shop', '想看online store款式', 'deadline friday', 'offline store']) {
  test('comma and English shopping regression: ' + text, () => assert.doesNotThrow(() => moderate(text)));
}
