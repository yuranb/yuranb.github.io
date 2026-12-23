import { CONFIG, SCENES, seedStylists } from './config.mjs';
import { price, allocation, RESOLVED } from './rules.mjs';

export const STORAGE_KEY = 'style-companion-v3';
export const VERSION = 3;

export function freshState() {
  return {
    version: VERSION,
    config: { hourlyCents: CONFIG.hourlyCents, stylistCents: CONFIG.stylistCents },
    stylists: structuredClone(seedStylists),
    orders: [],
    activeStylist: 's1',
    clockOffset: 0,
  };
}

const isText = value => typeof value === 'string';
const isTime = value => Number.isSafeInteger(value) && value >= 0;
const nullableTime = value => value === null || isTime(value);
const statuses = ['待接单', '已接单', '服务中', '待确认', '已完成', '已拒单', '已取消', '投诉处理中', ...RESOLVED];

export function validState(state) {
  try {
    if (!state || state.version !== VERSION || !isTime(state.clockOffset) || state.clockOffset > 365 * 24 * 3600000) return false;
    price(1, state.config);
    if (!Array.isArray(state.stylists) || !state.stylists.length || !Array.isArray(state.orders)) return false;
    const ids = new Set();
    for (const person of state.stylists) {
      if (!person || !['id', 'name', 'city', 'area', 'styles', 'languages', 'scene', 'budget', 'bio', 'sampleReview', 'suspensionReason'].every(key => isText(person[key]))) return false;
      if (ids.has(person.id) || !CONFIG.openCities.includes(person.city) || !CONFIG.areas.includes(person.area)) return false;
      ids.add(person.id);
      if (!Array.isArray(person.sceneIds) || !person.sceneIds.length || !person.sceneIds.every(id => SCENES.some(scene => scene.id === id))) return false;
      if (!['approved', 'pending', 'suspended'].includes(person.status) || typeof person.adult !== 'boolean') return false;
      if (person.rating !== null && !/^\d(?:\.\d)?$/.test(person.rating)) return false;
      if (!Array.isArray(person.available) || person.available.length !== 2 || !person.available.every(Number.isInteger)) return false;
      if (person.available[0] < 10 || person.available[1] > 21 || person.available[0] >= person.available[1]) return false;
    }
    if (!ids.has(state.activeStylist)) return false;
    const orderIds = new Set();
    for (const order of state.orders) {
      if (!order || !isText(order.id) || orderIds.has(order.id) || !ids.has(order.stylistId)) return false;
      orderIds.add(order.id);
      if (!statuses.includes(order.status) || !['date', 'mall', 'note', 'city'].every(key => isText(order[key]))) return false;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(order.date) || !Number.isInteger(order.start) || !Number.isInteger(order.hours)) return false;
      if (order.hours < 1 || order.hours > 8 || order.start < 10 || order.start + order.hours > 21) return false;
      if (!isTime(order.createdAt) || ![order.checkedInAt, order.endedAt, order.completedAt].every(nullableTime)) return false;
      if (!order.money || !['paid', 'stylist', 'platform'].every(key => Number.isSafeInteger(order.money[key]) && order.money[key] >= 0)) return false;
      if (!order.money.paid || order.money.paid !== order.money.stylist + order.money.platform) return false;
      const expected = allocation(order.money, order.refund);
      if (!order.settlement || !Object.keys(expected).every(key => expected[key] === order.settlement[key])) return false;
      if (!order.reviews || Array.isArray(order.reviews) || !Array.isArray(order.complaints)) return false;
      for (const [role, entry] of Object.entries(order.reviews)) {
        if (!['customer', 'stylist'].includes(role) || !entry || !isText(entry.text) || !Number.isInteger(entry.stars) || entry.stars < 1 || entry.stars > 5) return false;
      }
      if (!order.complaints.every(entry => entry && isText(entry.category) && isText(entry.reason) && isText(entry.by) && isTime(entry.at))) return false;
      if (order.adjudication !== null && (!order.adjudication || !isText(order.adjudication.reason) || !isTime(order.adjudication.at))) return false;
      if (order.timeout !== null && !isText(order.timeout)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function loadState(raw) {
  try {
    const state = JSON.parse(raw);
    return validState(state) ? state : freshState();
  } catch {
    return freshState();
  }
}
