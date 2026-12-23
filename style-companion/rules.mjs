import { CONFIG } from './config.mjs';
import { BLOCKED_WORDS } from './blocked-words.mjs';
const ensure = (ok, message) => { if (!ok) throw new Error(message); };
export function moderate(value = '') {
  const text = String(value).normalize('NFKC').toLowerCase();
  const compact = text.replace(/[\s\p{P}\p{S}]/gu, '');
  ensure(!BLOCKED_WORDS.some(w => compact.includes(w)), '内容含违禁服务词，请仅填写正规的陪逛与穿搭需求。');
  ensure(!/(?:\+?86)?1[3-9]\d{9}/.test(compact) && !/(微信|微.?信|vx|\bwx|v信|wechat|weixin|手机号|电话|联系我|加我|qq|邮箱|https?:|www\.|@)/i.test(text), '请勿填写手机号、微信号或其他联系方式。');
  ensure(text.length <= 500, '文字最多 500 字。');
  return String(value).trim();
}
export function price(hours, config) {
  ensure(Number.isInteger(hours) && hours >= 1 && hours <= 8, '时长须为 1 至 8 个整小时。');
  ensure(Number.isSafeInteger(config.hourlyCents) && Number.isSafeInteger(config.stylistCents) && config.hourlyCents > 0 && config.stylistCents >= 0 && config.stylistCents <= config.hourlyCents && config.hourlyCents <= 1000000, '价格及分成必须为有效整数分，搭配师所得不得超过客户价。');
  const paid = hours * config.hourlyCents, stylist = hours * config.stylistCents;
  return { paid, stylist, platform: paid - stylist };
}
export function conflicts(orders, candidate) {
  return orders.some(o => o.stylistId === candidate.stylistId && o.date === candidate.date && !['已拒单', '已取消'].includes(o.status) && candidate.start < o.start + o.hours && o.start < candidate.start + candidate.hours);
}
export function book(data, stylist, orders, config, today = new Date().toLocaleDateString('en-CA')) {
  ensure(CONFIG.openCities.includes(data.city) && data.city === stylist.city, '该城市尚未开放预约。');
  ensure(stylist.status === 'approved', '搭配师未通过审核或账号已暂停。');
  ensure(data.stylistId === stylist.id, '预约搭配师信息不一致。');
  ensure(data.adult === true && stylist.adult === true, '双方均须年满 18 岁。');
  ensure(/^\d{4}-\d{2}-\d{2}$/.test(data.date) && !Number.isNaN(Date.parse(data.date)) && new Date(data.date).toISOString().slice(0,10) === data.date && data.date >= today, '请选择有效的今天或未来日期。');
  ensure(Number.isInteger(data.start) && data.start >= 10 && data.start + data.hours <= 21 && data.start >= stylist.available[0] && data.start + data.hours <= stylist.available[1], '预约须在 10:00 至 21:00 及搭配师可约时间内。');
  ensure(CONFIG.malls.some(m => m.name === data.mall && m.area === stylist.area), '请选择服务商圈内的公共商场，不能填写私人住址。');
  const money = price(data.hours, config);
  ensure(!conflicts(orders, data), '该搭配师时段已被预约，请换一个时间。');
  return { ...data, note: moderate(data.note), money, status: '待接单', refund: 0, reviews: {}, complaints: [] };
}
const transitions = {
  '待接单': { accept: ['stylist', '已接单'], reject: ['stylist', '已拒单'], cancel: ['customer', '已取消'] },
  '已接单': { checkin: ['stylist', '服务中'], cancel: ['customer', '已取消'], complain: ['customer', '投诉处理中'], report: ['stylist', '投诉处理中'] },
  '服务中': { end: ['stylist', '待确认'], complain: ['customer', '投诉处理中'], report: ['stylist', '投诉处理中'] },
  '待确认': { confirm: ['customer', '已完成'], complain: ['customer', '投诉处理中'], report: ['stylist', '投诉处理中'] },
  '已完成': { complain: ['customer', '投诉处理中'], report: ['stylist', '投诉处理中'] },
};
export function transition(order, action, role) {
  const next = transitions[order.status]?.[action];
  ensure(next && next[0] === role, '非法状态跳转或角色无权操作。');
  return { ...order, status: next[1], refund: ['已拒单', '已取消'].includes(next[1]) ? order.money.paid : order.refund };
}
export function review(order, role, text, stars) {
  ensure(order.status === '已完成', '只有已完成订单可以评价。');
  ensure(['customer', 'stylist'].includes(role) && !order.reviews[role], '双方各只能评价一次。');
  ensure(Number.isInteger(stars) && stars >= 1 && stars <= 5, '评分须为 1 至 5。');
  ensure(String(text).trim(), '请填写评价。');
  return { ...order, reviews: { ...order.reviews, [role]: { text: moderate(text), stars } } };
}
export function apply(data) {
  ensure(data.adult && data.code, '请确认年满 18 岁并同意服务守则。');
  ensure(CONFIG.openCities.includes(data.city) && CONFIG.areas.includes(data.area), '请选择已开放城市与服务区域。');
  ensure(data.name.trim() && data.bio.trim() && data.styles.trim(), '请完整填写申请。');
  ensure(data.available.every(Number.isInteger) && data.available[0] >= 10 && data.available[1] <= 21 && data.available[0] < data.available[1], '可约时间须在 10:00 至 21:00 内。');
  return { ...data, name: moderate(data.name), bio: moderate(data.bio), styles: moderate(data.styles), status: 'pending', verification: '实名待核验（模拟）', student: '学生认证未申请（模拟）', rating: '新入驻', review: '暂无评价', scene: '日常穿搭' };
}
