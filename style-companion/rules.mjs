import { invitationNote, validateBrief, validateDelivery } from './brief.mjs';
import { CONFIG } from './config.mjs';
import { MEETING_POINTS } from './meeting.mjs';
import { isBlank, moderate } from './moderation.mjs';
import { shanghaiDate, startInstant, nextDate, clockText } from './time.mjs';
export { moderate };

export const HOUR = 3600000;
export const REFUND_COPY = '约定开始前、搭配师签到前可取消，全额退款（演示）';
const ACCEPT_HOURS = 2;
const CONFIRM_HOURS = 24;
const EXPLAIN_HOURS = 24;
const CHECKIN_EARLY = HOUR / 2;
export const NO_CHECKIN = '待管理员裁决';

const TIMEOUT_COPY = {
  '待接单': ACCEPT_HOURS + ' 小时内没人接单会自动取消；',
  '待确认': '结束满 ' + CONFIRM_HOURS + ' 小时没确认，自动完成（演示）。',
};
// 约定的开始和结束时刻。演示里跳过时间的单，从跳的那一刻算起。
export const appointmentStart = order => order.demoStart ?? startInstant(order.date, order.start);
export const appointmentEnd = order => appointmentStart(order) + order.hours * HOUR;
export const checkinOpens = order => appointmentStart(order) - CHECKIN_EARLY;
export const explainEnds = order => appointmentEnd(order) + EXPLAIN_HOURS * HOUR;
// 没人接单时，满 2 小时或到约定开始时间就取消，哪个先到按哪个。
export const acceptDeadline = order => Math.min(order.createdAt + ACCEPT_HOURS * HOUR, appointmentStart(order));

// 已接单、还没签到的单走到哪一步：early 不能签到，open 可以签到也可以取消，begun 到点了，missed 过了约定时间仍没签到。
export function appointmentPhase(order, now) {
  if (order.status !== '已接单') return '';
  return now < checkinOpens(order) ? 'early' : now < appointmentStart(order) ? 'open' : now < appointmentEnd(order) ? 'begun' : 'missed';
}

// 预约单（不传 role）和订单页写同样的规则，跟着订单状态走。只有客户自己看的句子才用“你”指客户。
// 早期订单没有形象卡片，hasCard 为假时不提卡片。
export function orderRule(status, role, hasCard = false, cleaned = false, phase = '') {
  if (cleaned) return [NO_CHECKIN, '投诉处理中'].includes(status) ? '还在等管理员裁决（演示）。' : '';
  const complaint = role === 'admin' ? '' : role ? '有问题在这里投诉。' : '有问题可以在订单里投诉（演示）。';
  const onOrder = role === 'customer' || role === 'stylist';
  if (status === '待接单') {
    return TIMEOUT_COPY[status] + '到约定时间还没人接，也会取消。接单前，' + (role && role !== 'customer' ? '客户' : '你') + '也可以取消。都全额退款（演示）。';
  }
  if (status === '已完成') return onOrder ? '有疑问点下方投诉（演示）。' : '有疑问可在订单里投诉（演示）。';
  if (status === '待确认') {
    if (!onOrder) return TIMEOUT_COPY[status] + (role ? '' : '有疑问可在订单里投诉（演示）。');
    const next = role === 'customer' ? (hasCard ? '形象卡片已发给你，看完没问题点“确认逛完了”；' : '没问题就点“确认逛完了”；')
      : hasCard ? '卡片已发出，等客户确认；' : '等客户确认；';
    return next + '满 ' + CONFIRM_HOURS + ' 小时未确认自动完成（演示），有疑问点下方投诉。';
  }
  if (status === '服务中') {
    return '已经签到，不能取消了。' + complaint;
  }
  if (phase === 'missed') {
    return '这单没有签到记录，' + (role === 'admin' ? '双方可以在 ' : '请在 ') + EXPLAIN_HOURS + ' 小时内说明情况。满 ' + EXPLAIN_HOURS + ' 小时转给管理员裁决，不会自动判给任何一方（演示）。';
  }
  if (status === NO_CHECKIN) return '这单没有签到记录，' + (role === 'admin' ? '请看双方的说明再裁决（演示）。' : '正在等管理员裁决（演示）。');
  if (phase === 'begun' && role !== 'stylist') return '已到约定时间，不能直接取消了。' + complaint;
  if (status === '已接单') return role === 'stylist' ? '你已接单，不能取消了。' + complaint : REFUND_COPY + '。';
  if (status === '投诉处理中') return '投诉处理中，等管理员处理，暂时不能取消或确认（演示）。';
  // 剩下的都结束了：已取消、已拒单、已裁决。预约单和订单页上方都有退款金额。
  return '这单已结束，退款结果看上方记录（演示）。';
}
export const RESOLVED = ['投诉已裁决·全额退款', '投诉已裁决·部分退款', '投诉已裁决·不退款'];
export const REPORT_REASONS = ['未按约提供服务', '不当言行', '要求私下交易', '其他服务问题'];
export const RETENTION_DAYS = 30;
export const SUSPENSION_REFUND = '搭配师暂时不能接单，已全额退款，可以换一位。';

// 订单到期时间只有这一处计算，服务器清理和静态版提示共用它。
export function retentionEndsAt(order) {
  const keep = RETENTION_DAYS * 24 * HOUR;
  // 接了单却没签到的，从约定结束时间算，没裁决也到点删。提前裁决完的，从裁决那天算。
  if (order.checkedInAt === null && ['已接单', NO_CHECKIN, '投诉处理中', ...RESOLVED].includes(order.status)) {
    return Math.min(appointmentEnd(order), order.adjudication?.at ?? Infinity) + keep;
  }
  if (order.status === '投诉处理中') return null;
  const end = RESOLVED.includes(order.status)
    ? order.adjudication?.at
    : order.endedAt ?? (recognized(order) || slotReleased(order) ? order.closedAt : null);
  return end == null ? null : end + keep;
}

function ensure(ok, message, field) {
  if (!ok) {
    const error = new Error(message);
    error.field = field;
    throw error;
  }
}

function plainText(value, field, requiredMessage) {
  let text;
  try {
    text = moderate(value);
  } catch (error) {
    error.field = field;
    throw error;
  }
  ensure(!isBlank(text), requiredMessage, field);
  return text;
}

export function parseYuan(value) {
  const text = String(value).trim();
  ensure(/^\d{1,7}(?:\.\d{1,2})?$/.test(text), '金额请按元填写，最多两位小数，不支持负数或科学计数法。', 'amount');
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  ensure(Number.isSafeInteger(cents), '金额超出有效范围。', 'amount');
  return cents;
}

export function price(hours, config) {
  ensure(Number.isInteger(hours) && hours >= 1 && hours <= 8, '时长须为 1 至 8 个整小时。', 'hours');
  ensure(Number.isSafeInteger(config.hourlyCents) && Number.isSafeInteger(config.stylistCents)
    && config.hourlyCents > 0 && config.stylistCents >= 0
    && config.stylistCents <= config.hourlyCents && config.hourlyCents <= 1000000,
  '价格及分成必须有效，搭配师所得不得超过客户价。', 'stylist');
  const paid = hours * config.hourlyCents;
  const stylist = hours * config.stylistCents;
  return { paid, stylist, platform: paid - stylist };
}

export function allocation(money, refund) {
  ensure(Number.isSafeInteger(refund) && refund >= 0 && refund <= money.paid, '退款金额无效。', 'amount');
  const remaining = money.paid - refund;
  // 整数除法向下取整，差额归平台；分成比例始终取下单快照。
  const stylist = Number(BigInt(remaining) * BigInt(money.stylist) / BigInt(money.paid));
  return { refund, stylist, platform: remaining - stylist };
}

export function conflicts(orders, candidate) {
  return orders.some(order => order.stylistId === candidate.stylistId
    && order.date === candidate.date && !slotReleased(order)
    && candidate.start < order.start + order.hours
    && order.start < candidate.start + candidate.hours);
}

export function slotReleased(order) {
  return ['已拒单', '已取消'].includes(order.status)
    || (RESOLVED.includes(order.status) && order.checkedInAt === null);
}

// 只开放最近 60 天。下单入口和日期框都用这一条；已经约好的单不受影响。
export const OPEN_DAYS = 60;
export const TOO_FAR = '只能约最近 ' + OPEN_DAYS + ' 天，请选近一点的日期。';
export function lastBookableDate(now) {
  return shanghaiDate(now + OPEN_DAYS * 24 * HOUR);
}

// 这位搭配师一天里最多能连着约几个小时。
export function longestHours({ available: [from, to] }) {
  return Math.min(21, to) - Math.max(10, from);
}

export function firstBookableDate(stylist, orders, now, hours = 1) {
  let date = shanghaiDate(now);
  while (!Array.from({ length: 11 }, (_, index) => index + 10)
    .some(start => slotAvailable(stylist, orders, date, start, hours, now))) date = nextDate(date);
  return date;
}

export function slotAvailable(stylist, orders, date, start, hours, now = 0) {
  return Number.isInteger(start) && Number.isInteger(hours) && hours >= 1 && hours <= 8
    && startInstant(date, start) > now
    && start >= 10 && start + hours <= 21
    && start >= stylist.available[0] && start + hours <= stylist.available[1]
    && !conflicts(orders, { stylistId: stylist.id, date, start, hours });
}

export function newId(source = crypto) {
  if (source.randomUUID) return source.randomUUID();
  const bytes = source.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function book(data, stylist, orders, config, _legacyToday, now = 0) {
  ensure(Number.isSafeInteger(now) && now >= 0, '演示时间无效。', 'now');
  ensure(CONFIG.openCities.includes(data.city) && data.city === stylist.city, '该城市尚未开放预约。', 'city');
  ensure(stylist.status === 'approved', '搭配师未通过审核或账号已暂停。', 'stylistId');
  ensure(data.stylistId === stylist.id, '预约搭配师信息不一致。', 'stylistId');
  ensure(data.adult === true && stylist.adult === true, '双方均须年满 18 岁。', 'adult');
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(data.date) && !Number.isNaN(Date.parse(data.date))
    && new Date(data.date).toISOString().slice(0, 10) === data.date && data.date >= shanghaiDate(now),
  '请选择有效的广州今天或未来日期。', 'date');
  const money = price(data.hours, config);
  ensure(!conflicts(orders, data), '该搭配师时段已被预约，请换一个时间。', 'start');
  ensure(slotAvailable(stylist, orders, data.date, data.start, data.hours, now), '请选择尚未开始且在搭配师可约范围内的时段。', 'start');
  ensure(CONFIG.malls.some(mall => mall.name === data.mall && mall.area === stylist.area), '请选择服务商圈内的公共商场，不能填写私人住址。', 'mall');
  ensure(data.meet === undefined || MEETING_POINTS.includes(data.meet), '请选择汇合点。', 'meet');
  const brief = structuredClone(validateBrief(data.brief));
  ensure(brief.occasion !== 'other' || !isBlank(brief.note), '其他场合请填写补充说明。', 'note');
  ensure(!Object.hasOwn(data, 'sheet'), '预约时不能填写形象卡片。');
  const { city, stylistId, date, start, hours, mall, adult } = data;
  return {
    city, stylistId, date, start, hours, mall, ...(data.meet && { meet: data.meet }), adult, brief, note: invitationNote(brief), money, status: '待接单', refund: 0,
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

const refundAll = (order, status) => ({ ...order, status, refund: order.money.paid, settlement: allocation(order.money, order.money.paid) });

export function transition(order, action, role, now = 0) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。', 'now');
  const next = transitions[order.status]?.[action];
  ensure(next && next[0] === role, '这一步现在做不了，请看看订单最新的状态。', 'status');
  ensure(!(order.status === '待接单' && ['accept', 'reject'].includes(action)
    && now >= acceptDeadline(order)), '订单已超时，请刷新查看自动取消结果。', 'status');
  ensure(action !== 'cancel' || order.checkedInAt === null, '搭配师已签到，请通过投诉处理。', 'status');
  ensure(action !== 'cancel' || now < appointmentStart(order), '已到约定时间，不能直接取消了，请在订单里投诉。', 'status');
  if (action === 'checkin') {
    ensure(now >= checkinOpens(order), '还没到签到时间，' + clockText(checkinOpens(order)) + ' 起可以签到。', 'status');
    ensure(now < appointmentEnd(order), '约定时间已过，不能签到了，请在订单里说明情况。', 'status');
  }
  if (action === 'end' && order.brief) validateDelivery(order);
  if (['已拒单', '已取消'].includes(next[1])) return refundAll(order, next[1]);
  const updated = { ...order, status: next[1] };
  if (action === 'checkin') updated.checkedInAt = now;
  if (action === 'end') updated.endedAt = now;
  if (action === 'confirm') updated.completedAt = now;
  return updated;
}

// 演示专用：只把这一单当作到了约定时间，后面的签到、结束照常走。
export function arrive(order, role, now) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。', 'now');
  ensure(role === 'stylist' && appointmentPhase(order, now) === 'early', '这一单现在不用跳时间，请看看最新的状态。', 'status');
  return { ...order, demoStart: now };
}

// 被投诉的一方可以补一次说明；没有签到记录的单，双方各能说明一次，裁决前都收。
export function canExplain(order, role, now) {
  if (order.cleaned || !['customer', 'stylist'].includes(role)) return false;
  const mine = (order.statements ?? []).filter(entry => entry.by === role);
  if (order.status === '投诉处理中') {
    const last = order.complaints.at(-1);
    return Boolean(last) && last.by !== role && !mine.some(entry => entry.at >= last.at);
  }
  return (order.status === NO_CHECKIN || appointmentPhase(order, now) === 'missed') && !mine.length;
}

export function explain(order, role, value, now) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。', 'now');
  ensure(canExplain(order, role, now), '这一单现在不能补充说明，请看看最新的状态。', 'status');
  const text = plainText(value, 'text', '请写明情况。');
  return { ...order, statements: [...(order.statements ?? []), { by: role, text, at: now }] };
}

export function complain(order, role, category, reason, now) {
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。', 'now');
  ensure(!order.cleaned, '订单资料已按约定清理，不能再投诉。', 'status');
  ensure(['customer', 'stylist'].includes(role)
    && ['已接单', '服务中', '待确认', '已完成'].includes(order.status), '当前订单或角色不能发起投诉。', 'category');
  ensure(REPORT_REASONS.includes(category), '请选择举报或投诉原因。', 'category');
  const text = plainText(reason, 'reason', '请填写问题说明。');
  return {
    ...order, status: '投诉处理中',
    complaints: [...order.complaints, { category, reason: text, by: role, at: now }],
  };
}

export function adjudicate(order, kind, refund, reason, role, now) {
  ensure(role === 'admin', '只有管理员可以裁决。', 'kind');
  ensure(['投诉处理中', NO_CHECKIN].includes(order.status) && !order.adjudication, '只能裁决投诉中或没有签到记录的订单，不能重复裁决。', 'kind');
  ensure(Number.isSafeInteger(now) && now >= order.createdAt, '演示时间无效。', 'now');
  const text = plainText(reason, 'reason', '裁决必须填写理由。');
  ensure(['full', 'partial', 'none'].includes(kind), '请选择有效裁决。', 'kind');
  const amount = kind === 'full' ? order.money.paid : kind === 'none' ? 0 : refund;
  if (kind === 'partial') validatePartialRefund(order.money.paid, amount);
  return {
    ...order, status: RESOLVED[{ full: 0, partial: 1, none: 2 }[kind]],
    refund: amount, settlement: allocation(order.money, amount),
    adjudication: { kind, reason: text, at: now },
  };
}

export function suspendStylist(person, orders, reason, now) {
  const suspensionReason = plainText(reason, 'reason', '请填写暂停理由。');
  const nextPerson = { ...person, status: 'suspended', suspensionReason };
  const nextOrders = orders.map(order => {
    if (order.stylistId !== person.id || order.status !== '待接单') return order;
    return { ...refundAll(order, '已取消'), closedAt: now, rev: (order.rev ?? 0) + 1, cancelReason: SUSPENSION_REFUND };
  });
  return { person: nextPerson, orders: nextOrders };
}

export function validatePartialRefund(paid, amount) {
  ensure(Number.isSafeInteger(amount) && amount > 0 && amount < paid, '部分退款须大于 0 且小于实付。', 'amount');
}

export function expireOrders(orders, now) {
  ensure(Number.isSafeInteger(now) && now >= 0, '演示时间无效。', 'now');
  return orders.map(order => {
    if (order.status === '待接单' && now >= acceptDeadline(order)) {
      return { ...refundAll(order, '已取消'), timeout: acceptDeadline(order) < appointmentStart(order)
        ? '待接单满 ' + ACCEPT_HOURS + ' 小时自动取消' : '到约定时间还没人接单，自动取消' };
    }
    if (order.status === '已接单' && now >= explainEnds(order)) return { ...order, status: NO_CHECKIN, missedAt: explainEnds(order) };
    if (order.status === '待确认' && Number.isSafeInteger(order.endedAt) && now - order.endedAt >= CONFIRM_HOURS * HOUR) {
      return { ...transition(order, 'confirm', 'customer', now), timeout: '待确认满 ' + CONFIRM_HOURS + ' 小时自动完成' };
    }
    return order;
  });
}

export function recognized(order) {
  return order.status === '已完成' || RESOLVED.includes(order.status);
}

export function review(order, role, text, stars) {
  ensure(!order.cleaned, '订单资料已按约定清理，不能再评价。', 'status');
  ensure(order.status === '已完成', '只有已完成订单可以评价。', 'text');
  ensure(['customer', 'stylist'].includes(role) && !order.reviews[role], '双方各只能评价一次。', 'text');
  ensure(Number.isInteger(stars) && stars >= 1 && stars <= 5, '评分须为 1 至 5。', 'stars');
  const content = plainText(text, 'text', '请填写评价。');
  return { ...order, reviews: { ...order.reviews, [role]: { text: content, stars } } };
}

export function apply(data) {
  ensure(data.adult && data.code, '请确认年满 18 岁并同意服务守则。', data.adult ? 'code' : 'adult');
  ensure(CONFIG.openCities.includes(data.city) && CONFIG.areas.includes(data.area), '请选择已开放城市与服务区域。', CONFIG.openCities.includes(data.city) ? 'area' : 'city');
  const name = plainText(data.name, 'name', '请填写昵称。');
  const bio = plainText(data.bio, 'bio', '请填写简介。');
  const styles = plainText(data.styles, 'styles', '请填写风格。');
  ensure(name && bio && styles, '请完整填写申请。', !name ? 'name' : !bio ? 'bio' : 'styles');
  ensure(data.available.every(Number.isInteger) && data.available[0] >= 10 && data.available[1] <= 21 && data.available[0] < data.available[1], '可约时间须在 10:00 至 21:00 内。', 'from');
  return {
    ...data, name, bio, styles, status: 'pending', rating: null, sampleReview: '',
    scene: '通勤 · 日常', sceneIds: ['commute', 'weekend'], budget: '按需求沟通', suspensionReason: '',
  };
}
