// 怎么碰头：在哪等、怎么认人、没等到怎么办。邀约函和双方的订单页都从这里取，不会各说各的。
// 汇合点存在 order.meet。旧页面不认识它，但会原样留着；旧订单没有这一项，照样能用。
export const MEETING_POINTS = ['一楼服务台', '一楼正门内侧', '一楼主扶梯旁'];
export const MEETING_NOTE = '示例，以商场实际为准';
export const MEETING_MAX = 40;

const waiting = ['待接单', '已接单'];

export const orderCode = order => String(order.id || '').slice(0, 8).toUpperCase();
export const meetingPlace = order => [order.mall, order.meet].filter(Boolean).join(' · ');

// 只在见面之前给。返回 [标签, 内容] 三行；role 只影响“没等到”这一行，因为两边能点的按钮不同。
export function meetingPlan(order, name, role) {
  if (!waiting.includes(order.status)) return [];
  const where = order.meet
    ? order.mall + ' · ' + order.meet + '（' + MEETING_NOTE + '）'
    : order.mall + '。这单没写汇合点，先到' + MEETING_POINTS[0] + '（' + MEETING_NOTE + '）';
  return [
    ['在哪等', where],
    ['怎么认人', '你和' + (role === 'stylist' ? '客户' : name) + '都报订单号前 4 位：' + orderCode(order).slice(0, 4) + '，对上再走。'],
    ['没等到', role === 'stylist'
      ? '先别点“到场签到”。在订单里提交“举报 / 投诉（演示）”，由演示客服处理。别私下联系。'
      : '搭配师签到前，可以在订单里取消，全额退款。接单后也能提交“举报 / 投诉（演示）”，由演示客服处理。别私下联系。'],
  ];
}
