import { conflicts } from './rules.mjs';
import { refreshSeedDisplay, validState } from './store.mjs';

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

function conflict(message, field) {
  const error = new Error(message);
  error.field = field;
  throw error;
}

function mergeRecords(base, local, latest, label) {
  const result = new Map(latest.map(entry => [entry.id, structuredClone(entry)]));
  const original = new Map(base.map(entry => [entry.id, entry]));
  for (const entry of local) {
    const before = original.get(entry.id);
    if (same(entry, before)) continue;
    const current = result.get(entry.id);
    if (before && !current) conflict('演示数据已重置，请查看最新状态后重试。');
    if (current && !same(current, before) && !same(current, entry)) {
      conflict(label + '已由另一个标签页更新，请查看最新状态后重试。');
    }
    result.set(entry.id, structuredClone(entry));
  }
  return [...result.values()];
}

export function mergeStates(base, local, latest) {
  [base, local, latest] = [base, local, latest].map(state => refreshSeedDisplay(structuredClone(state)));
  if (base.orders.some(order => !latest.orders.some(entry => entry.id === order.id))) {
    conflict('演示数据已重置，请查看最新状态后重试。');
  }
  const result = structuredClone(latest);
  const additions = local.orders.filter(order => !base.orders.some(entry => entry.id === order.id));
  for (const order of additions) {
    if (!same(base.config, latest.config)) conflict('价格已在另一个标签页更新，请重新确认价格。', 'hours');
    if (conflicts(latest.orders.filter(entry => entry.id !== order.id), order)) {
      conflict('该时段已在另一个标签页被预约，请重新选择。', 'start');
    }
    if (latest.stylists.find(person => person.id === order.stylistId)?.status !== 'approved') {
      conflict('搭配师状态已更新，当前不能预约。');
    }
  }
  result.orders = mergeRecords(base.orders, local.orders, latest.orders, '订单');
  result.orders.sort((left, right) => right.createdAt - left.createdAt);
  result.stylists = mergeRecords(base.stylists, local.stylists, latest.stylists, '账号');
  if (!same(base.config, local.config)) {
    if (!same(base.config, latest.config) && !same(local.config, latest.config)) conflict('价格配置已更新，请重新填写。');
    result.config = structuredClone(local.config);
  }
  result.clockOffset += local.clockOffset - base.clockOffset;
  result.activeStylist = local.activeStylist;
  if (!validState(result)) conflict('合并后的演示状态无效，请查看最新数据后重试。');
  return result;
}

export function writeSingleTab(storage, key, expected, next) {
  if (storage.getItem(key) !== expected) throw new Error('数据已变，请刷新后重试，未覆盖其他页面的数据。');
  storage.setItem(key, next);
}
