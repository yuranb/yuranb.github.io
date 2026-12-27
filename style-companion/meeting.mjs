// 怎么碰头：在哪等、怎么认人、没等到怎么办。预约单和双方的订单页都从这里取，不会各说各的。
// 汇合点存在 order.meet。旧页面不认识它，但会原样留着；旧订单没有这一项，照样能用。
export const MEETING_POINTS = ['一楼服务台', '一楼正门内侧', '一楼主扶梯旁'];
export const MEETING_NOTE = '示例，以商场实际为准';
export const MEETING_MAX = 40;

const waiting = ['待接单', '已接单'];

export const orderCode = order => String(order.id || '').slice(0, 8).toUpperCase();
export const meetingPlace = order => [order.mall, order.meet].filter(Boolean).join(' · ');

// 最后一行按订单状态写，只提这时候真有的按钮：接单前没有投诉入口，到了约定时间客户就不能直接取消。
const lastRow = {
  stylist: {
    待接单: ['先接单', '接单后再去碰头。不方便接，就点“拒单并退款”，客户会收到全额退款。'],
    已接单: ['没等到', '先别签到，在下方提交投诉（演示），别私下联系。'],
  },
  customer: {
    待接单: ['先别出门', '等搭配师接单再去。接单前都能在订单里取消，全额退款；别私下联系。'],
    已接单: ['没等到', '到点没等到人，在订单里投诉（演示），别私下联系。约定开始前、对方签到前，可以取消并全额退款。'],
  },
};

// 到了约定时间就不能取消了，这一行只留投诉。
const BEGUN = ['没等到', '在订单里投诉（演示），别私下联系。'];

// 只在见面之前给。返回 [标签, 内容] 三行；role 只影响最后一行，因为两边能点的按钮不同。
export function meetingPlan(order, role, phase = '') {
  if (!waiting.includes(order.status) || phase === 'missed') return [];
  const where = order.meet
    ? order.mall + ' · ' + order.meet + '（' + MEETING_NOTE + '）'
    : order.mall + '。这单没写汇合点，先到' + MEETING_POINTS[0] + '（' + MEETING_NOTE + '）';
  return [
    ['在哪等', where],
    ['怎么认人', '碰头时互相报单号前 4 位：' + orderCode(order).slice(0, 4) + '，对上再开始逛。'],
    phase === 'begun' && role === 'customer' ? BEGUN : lastRow[role][order.status],
  ];
}
