import { validateBrief, validateImagePlan, validateSheet } from './brief.mjs';
import { CONFIG, SCENES, seedStylists } from './config.mjs';
import { MEETING_MAX } from './meeting.mjs';
import { price, allocation, NO_CHECKIN, RESOLVED } from './rules.mjs';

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
const statuses = ['待接单', '已接单', '服务中', '待确认', '已完成', '已拒单', '已取消', '投诉处理中', NO_CHECKIN, ...RESOLVED];

export function validState(state, now = Number.MAX_SAFE_INTEGER) {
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
      if (order.brief !== undefined) {
        validateBrief(order.brief);
        if (Object.keys(order.brief).some(key => key !== 'note' && Object.hasOwn(order, key))) return false;
      }
      if (order.sheet !== undefined) {
        if (!order.brief || order.checkedInAt === null) return false;
        // 旧版也能结束服务，可能只留下草稿。完整性只在新版结束服务时强制检查。
        validateSheet(order.sheet, order.brief);
      }
      if (order.imagePlan !== undefined) {
        if (!order.brief || order.checkedInAt === null) return false;
        validateImagePlan(order.imagePlan, order);
      }
      if (!statuses.includes(order.status) || !['date', 'mall', 'note', 'city'].every(key => isText(order[key]))) return false;
      // 只查类型和长度，不查名单：以后换了汇合点，旧订单照样能读。
      if (order.meet !== undefined && (!isText(order.meet) || order.meet.length > MEETING_MAX)) return false;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(order.date) || !Number.isInteger(order.start) || !Number.isInteger(order.hours)) return false;
      if (order.hours < 1 || order.hours > 8 || order.start < 10 || order.start + order.hours > 21) return false;
      if (!isTime(order.createdAt) || ![order.checkedInAt, order.endedAt, order.completedAt].every(nullableTime)) return false;
      if (!validTimeline(order, now + state.clockOffset)) return false;
      if (!order.money || !['paid', 'stylist', 'platform'].every(key => Number.isSafeInteger(order.money[key]) && order.money[key] >= 0)) return false;
      if (!order.money.paid || order.money.paid !== order.money.stylist + order.money.platform) return false;
      const expected = allocation(order.money, order.refund);
      if (!order.settlement || !Object.keys(expected).every(key => expected[key] === order.settlement[key])) return false;
      if (!order.reviews || Array.isArray(order.reviews) || !Array.isArray(order.complaints)) return false;
      for (const [role, entry] of Object.entries(order.reviews)) {
        if (!['customer', 'stylist'].includes(role) || !entry || !isText(entry.text) || !Number.isInteger(entry.stars) || entry.stars < 1 || entry.stars > 5) return false;
      }
      if (!order.complaints.every(entry => entry && isText(entry.category) && isText(entry.reason) && isText(entry.by) && isTime(entry.at))) return false;
      if (order.statements !== undefined && !(Array.isArray(order.statements)
        && order.statements.every(entry => entry && ['customer', 'stylist'].includes(entry.by) && isText(entry.text) && isTime(entry.at)))) return false;
      if (![order.demoStart, order.missedAt].every(value => value === undefined || isTime(value))) return false;
      if (order.adjudication !== null && (!order.adjudication || !isText(order.adjudication.reason) || !isTime(order.adjudication.at))) return false;
      if (order.timeout !== null && !isText(order.timeout)) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function validTimeline(order, now) {
  const { createdAt, checkedInAt, endedAt, completedAt, status } = order;
  const stamps = [createdAt, checkedInAt, endedAt, completedAt].filter(value => value !== null);
  if (stamps.some(value => value < createdAt)) return false;
  if (endedAt !== null && (checkedInAt === null || endedAt < checkedInAt)) return false;
  if (completedAt !== null && (endedAt === null || completedAt < endedAt)) return false;
  if (['待接单', '已接单', '已拒单', '已取消', NO_CHECKIN].includes(status)
    && [checkedInAt, endedAt, completedAt].some(value => value !== null)) return false;
  if (status === '服务中' && (checkedInAt === null || endedAt !== null || completedAt !== null)) return false;
  if (status === '待确认' && (checkedInAt === null || endedAt === null || completedAt !== null)) return false;
  if (status === '已完成' && [checkedInAt, endedAt, completedAt].some(value => value === null)) return false;
  if (!Array.isArray(order.complaints) || order.complaints.some(entry => !entry || !isTime(entry.at)
    || entry.at < Math.max(...stamps))) return false;
  if ((status === '投诉处理中' || (RESOLVED.includes(status) && order.missedAt === undefined)) && !order.complaints.length) return false;
  if (status === '投诉处理中' && order.adjudication !== null) return false;
  if (RESOLVED.includes(status)) {
    const decision = order.adjudication;
    if (!decision || !['full', 'partial', 'none'].includes(decision.kind)
      || decision.at < Math.max(...stamps, ...order.complaints.map(entry => entry.at))) return false;
    if (status !== RESOLVED[{ full: 0, partial: 1, none: 2 }[decision.kind]]) return false;
    if (decision.kind === 'full' && order.refund !== order.money?.paid) return false;
    if (decision.kind === 'none' && order.refund !== 0) return false;
    if (decision.kind === 'partial' && !(order.refund > 0 && order.refund < order.money?.paid)) return false;
  } else if (order.adjudication !== null) return false;
  return true;
}

export function loadStateInfo(raw, now = Number.MAX_SAFE_INTEGER) {
  if (raw === null) return { state: freshState(), recovered: false };
  try {
    const state = JSON.parse(raw);
    refreshSeedDisplay(state);
    return validState(state, now) ? { state, recovered: false } : { state: freshState(), recovered: true };
  } catch {
    return { state: freshState(), recovered: true };
  }
}

export function loadState(raw, now = Number.MAX_SAFE_INTEGER) {
  return loadStateInfo(raw, now).state;
}

export function refreshSeedDisplay(state) {
  for (const person of state.stylists) {
    const seed = seedStylists.find(entry => entry.id === person.id);
    if (!seed) {
      // 以前的入驻申请只写了“日常穿搭”，按通勤却也筛得到。
      if (person.scene === '日常穿搭') person.scene = '通勤 · 日常';
      continue;
    }
    for (const key of ['styles', 'scene', 'sceneIds', 'budget', 'bio', 'sampleReview']) {
      person[key] = structuredClone(seed[key]);
    }
  }
  return state;
}

// 旧 v3 页会把不认识的 sceneIds 判成损坏并重置整个存储。只裁剪写出的
// 示例资料，用户订单里的 brief.occasion 原样保留，读取时按 seed 补回展示值。
export function serializeState(state) {
  const stylists = state.stylists.map(person => {
    if (!seedStylists.some(seed => seed.id === person.id)) return person;
    const sceneIds = person.sceneIds.filter(id => ['commute', 'weekend', 'date', 'travel'].includes(id));
    return { ...person, sceneIds: sceneIds.length ? sceneIds : ['weekend'] };
  });
  return JSON.stringify({ ...state, stylists });
}
