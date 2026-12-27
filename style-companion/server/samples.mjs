// 第一次启动时放进去的虚构搭配师和示例单。每一单都走真实规则生成，不手写状态。
import { randomUUID } from 'node:crypto';
import { CONFIG, seedStylists } from '../config.mjs';
import { appointmentEnd, book, checkinOpens, transition, review, complain, adjudicate, conflicts, HOUR } from '../rules.mjs';
import { exampleSheet, exampleImagePlan } from '../brief.mjs';
import { nextDate, shanghaiDate } from '../time.mjs';

const MINUTE = HOUR / 60, DAY = 24 * HOUR;
export const SAMPLE_IDS = ['s1', 's2', 's3'];
export const samplePeople = hashes => seedStylists.filter(p => SAMPLE_IDS.includes(p.id))
  .map(p => ({ ...p, sample: true, hash: hashes[p.id] }));

const brief = extra => ({ occasion: 'daily', services: ['outfit'], gender: '', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '', ...extra });
const IMAGE = ['analysis', 'hair', 'outfit', 'shoes', 'bags'];

export function sampleOrders(people, config, now) {
  const day = n => shanghaiDate(now + n * DAY);
  const hourNow = new Date(now + 8 * HOUR).getUTCHours();
  const orders = [];
  const make = (id, date, start, hours, data, ago) => {
    const p = people.find(person => person.id === id);
    return book({ city: p.city, stylistId: id, adult: true, date, start, hours,
      mall: CONFIG.malls.find(m => m.area === p.area).name, meet: '一楼服务台', brief: brief(data) }, p, [], config, null, now - ago);
  };
  const add = order => orders.push({ ...order, id: randomUUID(), sample: true, rev: 0, phone: '13000000000' });
  const drop = (order, action, role, ago) => add({ ...transition(order, action, role, now - ago), closedAt: now - ago });
  // 都在下单半小时后接单，超过 2 小时就算没人接。
  const accept = order => transition(order, 'accept', 'stylist', order.createdAt + 30 * MINUTE);
  // 签到时间是从现在倒推的，和约定时间对不上时，当作点过“跳到约定时间”。
  const checkin = (order, ago) => {
    const at = now - ago;
    const fits = at >= checkinOpens(order) && at < appointmentEnd(order);
    return transition(fits ? order : { ...order, demoStart: at }, 'checkin', 'stylist', at);
  };
  const end = (order, ago) => {
    const sheet = exampleSheet(order.brief);
    const card = { ...order, sheet };
    if (order.hours >= 3 && order.brief.services.includes('analysis')) card.imagePlan = exampleImagePlan(order.brief, sheet.look);
    return transition(card, 'end', 'stylist', now - ago);
  };
  const confirm = (order, ago) => transition(order, 'confirm', 'customer', now - ago);
  // 从下单走到结束，中间隔的时间固定。
  const served = (order, endAgo) => end(checkin(accept(order), endAgo + order.hours * HOUR), endAgo);

  // 小禾
  add(make('s1', day(2), 14, 2, { occasion: 'commute', services: ['outfit', 'shoes', 'bags'], gender: '女', height: 163, weight: 52,
    size: '上衣 S，鞋 37', budget: '300–800 元', note: '下个月入职，想要两套能换着穿的。' }, 12 * MINUTE));
  add(accept(make('s1', day(1), 11, 1, { occasion: 'interview', gender: '男', height: 176, weight: 70, note: '周一面试，想看看西装外套。' },
    5 * HOUR)));
  const [from, to] = people[0].available;
  add(checkin(accept(make('s1', day(0), Math.min(Math.max(hourNow, from), to - 3), 3, { occasion: 'daily', services: IMAGE, gender: '女',
    age: '25–34 岁', height: 168, weight: 58, size: '上衣 M，鞋 38', goals: ['显高'], avoid: '不穿高跟鞋', note: '平时走路多，想要好走又精神的。' },
  26 * HOUR)), 25 * MINUTE));
  const done = confirm(served(make('s1', day(-6), 14, 3, { occasion: 'commute', services: IMAGE, gender: '女', height: 160, weight: 50,
    note: '想知道自己适合什么颜色。' }, 8 * DAY), 6 * DAY), 6 * DAY - HOUR);
  add(review(review(done, 'customer', '先问我衣柜里有什么，再带我去试，没有催我买。', 5), 'stylist', '需求说得很清楚，逛得很顺。', 5));
  // 阿蓝
  add(make('s2', day(3), 13, 1, { occasion: 'travel', services: ['outfit', 'shoes'], gender: '男', note: '去云南玩五天，想带少一点。' }, 6 * MINUTE));
  add(served(make('s2', day(0), Math.min(Math.max(hourNow - 2, 12), 18), 2, { occasion: 'travel', services: ['outfit', 'shoes', 'bags'], gender: '女',
    height: 165, weight: 55, note: '海边玩三天。' }, 3 * DAY), 50 * MINUTE));
  add(review(confirm(served(make('s2', day(-3), 15, 1, { gender: '男', note: '周末穿的，不要太正式。' }, 6 * DAY), 3 * DAY), 3 * DAY - 2 * HOUR),
    'customer', '挑的鞋很好走，一小时刚好。', 4));
  // 木木
  add(make('s3', day(2), 12, 2, { occasion: 'date', services: ['outfit', 'accessories'], gender: '女', styles: ['复古'], note: '想试复古，但别太夸张。' }, 20 * MINUTE));
  add(complain(served(make('s3', day(-1), 13, 3, { occasion: 'date', services: IMAGE, gender: '女', note: '第一次约，想认真看看。' }, 4 * DAY), 20 * HOUR),
    'customer', '未按约提供服务', '约了三小时，两个小时多一点就结束了。', now - 19 * HOUR));
  add(adjudicate(complain(served(make('s3', day(-9), 14, 2, { occasion: 'newyear', services: ['outfit', 'shoes'], gender: '男', note: '' }, 12 * DAY), 9 * DAY),
    'customer', '其他服务问题', '到场晚了半小时。', now - 9 * DAY + HOUR), 'partial', 10000, '迟到半小时，双方都确认，退四分之一。', 'admin', now - 8 * DAY));
  drop(accept(make('s3', day(4), 15, 1, { gender: '女', note: '临时有事，先取消。' }, 7 * HOUR)), 'cancel', 'customer', 6 * HOUR);
  drop(make('s3', day(-2), 16, 1, { gender: '男', note: '' }, 3 * DAY), 'reject', 'stylist', 3 * DAY - HOUR);
  return orders.sort((a, b) => b.createdAt - a.createdAt);
}

// 示例的待接单每次都会在 2 小时后过期。没人动过就把它往后挪，总有一单可以拿来试接单。
export function keepFresh(order, orders, now) {
  if (!order.sample || order.status !== '待接单' || now - order.createdAt < 100 * MINUTE) return order;
  const date = nextDate(nextDate(shanghaiDate(now)));
  const next = { ...order, createdAt: now, date, rev: (order.rev ?? 0) + 1 };
  return conflicts(orders.filter(o => o !== order), next) ? order : next;
}
