import { CONFIG } from './config.mjs';
import { BLOCKED_WORDS } from './blocked-words.mjs';

export const HOUR = 3600000;
export const REFUND_COPY = '搭配师签到前取消，全额退款（演示）';
export const RESOLVED = ['投诉已裁决·全额退款', '投诉已裁决·部分退款', '投诉已裁决·不退款'];
export const REPORT_REASONS = ['未按约提供服务', '不当言行', '要求私下交易', '其他服务问题'];

function ensure(ok, message) {
  if (!ok) throw new Error(message);
}

export function moderate(value = '') {
  const text = String(value).normalize('NFKC').toLowerCase();
  const compact = text.replace(/[\s\p{P}\p{S}]/gu, '');
  ensure(!BLOCKED_WORDS.some(word => compact.includes(word)), '内容含违禁服务词，请仅填写正规的陪逛与穿搭需求。');
  ensure(!/(?:\+?86)?1[3-9]\d{9}/.test(compact) && !/(微信|微.?信|vx|\bwx|v信|wechat|weixin|手机号|电话|联系我|加我|qq|邮箱|https?:|www\.|@)/i.test(text), '请勿填写手机号、微信号或其他联系方式。');
  ensure(text.length <= 500, '文字最多 500 字。');
  return String(value).trim();
}

export function parseYuan(value) {
  const text = String(value).trim();
  ensure(/^\d{1,7}(?:\.\d{1,2})?$/.test(text), '金额请按元填写，最多两位小数，不支持负数或科学计数法。');
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  ensure(Number.isSafeInteger(cents), '金额超出有效范围。');
  return cents;
}

export function price(hours, config) {
  ensure(Number.isInteger(hours) && hours >= 1 && hours <= 8, '时长须为 1 至 8 个整小时。');
  ensure(Number.isSafeInteger(config.hourlyCents) && Number.isSafeInteger(config.stylistCents)
    && config.hourlyCents > 0 && config.stylistCents >= 0
    && config.stylistCents <= config.hourlyCents && config.hourlyCents <= 1000000,
  '价格及分成必须有效，搭配师所得不得超过客户价。');
  const paid = hours * config.hourlyCents;
  const stylist = hours * config.stylistCents;
  return { paid, stylist, platform: paid - stylist };
}

export function allocation(money, refund) {
  ensure(Number.isSafeInteger(refund) && refund >= 0 && refund <= money.paid, '退款金额无效。');
  const remaining = money.paid - refund;
  // 整数除法向下取整，差额归平台；分成比例始终取下单快照。
  const stylist = Number(BigInt(remaining) * BigInt(money.stylist) / BigInt(money.paid));
  return { refund, stylist, platform: remaining - stylist };
}

export function conflicts(orders, candidate) {
  return orders.some(order => order.stylistId === candidate.stylistId
    && order.date === candidate.date && !['已拒单', '已取消'].includes(order.status)
    && candidate.start < order.start + order.hours
    && order.start < candidate.start + candidate.hours);
}

export function slotAvailable(stylist, orders, date, start, hours) {
  return Number.isInteger(start) && Number.isInteger(hours) && hours >= 1 && hours <= 8
    && start >= 10 && start + hours <= 21
    && start >= stylist.available[0] && start + hours <= stylist.available[1]
    && !conflicts(orders, { stylistId: stylist.id, date, start, hours });
}

export function book(data, stylist, orders, config, today, now = 0) {
  ensure(Number.isSafeInteger(now) && now >= 0, '演示时间无效。');
  ensure(CONFIG.openCities.includes(data.city) && data.city === stylist.city, '该城市尚未开放预约。');
  ensure(stylist.status === 'approved', '搭配师未通过审核或账号已暂停。');
  ensure(data.stylistId === stylist.id, '预约搭配师信息不一致。');
  ensure(data.adult === true && stylist.adult === true, '双方均须年满 18 岁。');
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(data.date) && !Number.isNaN(Date.parse(data.date))
    && new Date(data.date).toISOString().slice(0, 10) === data.date && data.date >= today,
  '请选择有效的今天或未来日期。');
  const money = price(data.hours, config);
  ensure(!conflicts(orders, data), '该搭配师时段已被预约，请换一个时间。');
  ensure(slotAvailable(stylist, orders, data.date, data.start, data.hours), '预约须在 10:00 至 21:00 及搭配师可约时间内。');
  ensure(CONFIG.malls.some(mall => mall.name === data.mall && mall.area === stylist.area), '请选择服务商圈内的公共商场，不能填写私人住址。');
  const note = moderate(data.note);
  ensure(note, '请填写需求说明。');
  return {
    ...data, note, money, status: '待接单', refund: 0,
    settlement: allocation(money, 0), reviews: {}, complaints: [],
    createdAt: now, checkedInAt: null, endedAt: null, completedAt: null,
    adjudication: null, timeout: null,
  };
}

const transitions = {
  '待接单': { accept: ['stylist', '已接单'], reject: ['stylist', '已拒单'], cancel: ['customer', '已取消'] },
  '已接单': { checkin: ['stylist', '服务中'], cancel: ['customer', '已取消'] },
  '服务中': { end: ['stylist', '待确认'] },
  '待确认': { confirm: ['customer', '已完成'] },
};

export function transition(order, action, role, now = 0) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。');
  const next = transitions[order.status]?.[action];
  ensure(next && next[0] === role, '非法状态跳转或角色无权操作。');
  ensure(!(order.status === '待接单' && ['accept', 'reject'].includes(action)
    && now - order.createdAt >= 2 * HOUR), '订单已超时，请刷新查看自动取消结果。');
  ensure(action !== 'cancel' || order.checkedInAt === null, '搭配师已签到，请通过投诉处理。');
  const updated = { ...order, status: next[1] };
  if (['已拒单', '已取消'].includes(updated.status)) {
    updated.refund = order.money.paid;
    updated.settlement = allocation(order.money, updated.refund);
  }
  if (action === 'checkin') updated.checkedInAt = now;
  if (action === 'end') updated.endedAt = now;
  if (action === 'confirm') updated.completedAt = now;
  return updated;
}

export function complain(order, role, category, reason, now) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。');
  ensure(['customer', 'stylist'].includes(role)
    && ['已接单', '服务中', '待确认', '已完成'].includes(order.status), '当前订单或角色不能发起投诉。');
  ensure(REPORT_REASONS.includes(category), '请选择举报或投诉原因。');
  const text = moderate(reason);
  ensure(text, '请填写问题说明。');
  return {
    ...order, status: '投诉处理中',
    complaints: [...order.complaints, { category, reason: text, by: role, at: now }],
  };
}

export function adjudicate(order, kind, refund, reason, role, now) {
  ensure(role === 'admin', '只有管理员可以裁决。');
  ensure(order.status === '投诉处理中' && !order.adjudication, '只能裁决投诉中的订单，不能重复裁决。');
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。');
  const text = moderate(reason);
  ensure(text, '裁决必须填写理由。');
  ensure(['full', 'partial', 'none'].includes(kind), '请选择有效裁决。');
  const amount = kind === 'full' ? order.money.paid : kind === 'none' ? 0 : refund;
  ensure(kind !== 'partial' || (Number.isSafeInteger(amount) && amount > 0 && amount < order.money.paid), '部分退款须大于 0 且小于实付。');
  return {
    ...order, status: RESOLVED[{ full: 0, partial: 1, none: 2 }[kind]],
    refund: amount, settlement: allocation(order.money, amount),
    adjudication: { kind, reason: text, at: now },
  };
}

export function expireOrders(orders, now) {
  ensure(Number.isSafeInteger(now) && now >= 0, '演示时间无效。');
  return orders.map(order => {
    if (order.status === '待接单' && now - order.createdAt >= 2 * HOUR) {
      return { ...transition(order, 'cancel', 'customer', now), timeout: '待接单满 2 小时自动取消' };
    }
    if (order.status === '待确认' && Number.isSafeInteger(order.endedAt) && now - order.endedAt >= 24 * HOUR) {
      return { ...transition(order, 'confirm', 'customer', now), timeout: '待确认满 24 小时自动完成' };
    }
    return order;
  });
}

export function recognized(order) {
  return order.status === '已完成' || RESOLVED.includes(order.status);
}

export function review(order, role, text, stars) {
  ensure(order.status === '已完成', '只有已完成订单可以评价。');
  ensure(['customer', 'stylist'].includes(role) && !order.reviews[role], '双方各只能评价一次。');
  ensure(Number.isInteger(stars) && stars >= 1 && stars <= 5, '评分须为 1 至 5。');
  const content = moderate(text);
  ensure(content, '请填写评价。');
  return { ...order, reviews: { ...order.reviews, [role]: { text: content, stars } } };
}

export function apply(data) {
  ensure(data.adult && data.code, '请确认年满 18 岁并同意服务守则。');
  ensure(CONFIG.openCities.includes(data.city) && CONFIG.areas.includes(data.area), '请选择已开放城市与服务区域。');
  const name = moderate(data.name);
  const bio = moderate(data.bio);
  const styles = moderate(data.styles);
  ensure(name && bio && styles, '请完整填写申请。');
  ensure(data.available.every(Number.isInteger) && data.available[0] >= 10 && data.available[1] <= 21 && data.available[0] < data.available[1], '可约时间须在 10:00 至 21:00 内。');
  return {
    ...data, name, bio, styles, status: 'pending', rating: null, sampleReview: '',
    scene: '日常穿搭', sceneIds: ['commute', 'weekend'], budget: '按需求沟通', suspensionReason: '',
  };
}
