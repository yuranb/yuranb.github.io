// 把问答的答案换成预约页的格式。只传答过或跳过的，跳过的传空，旧的就清掉。
import { planFor } from './looks.mjs';

const TRIPS = { travel: '冷天旅行。', 'travel-warm': '热天旅行。' };

export function handoffFrom(answers) {
  const data = {};
  const pass = (key, name, value) => { if (Object.hasOwn(answers, key)) data[name] = value; };
  for (const key of ['gender', 'age', 'height', 'weight', 'budget']) pass(key, key, answers[key]);
  // 预约页的旅行不分冷热，冷热写进补充说明。
  pass('occasion', 'occasion', TRIPS[answers.occasion] ? 'travel' : answers.occasion);
  pass('occasion', 'note', TRIPS[answers.occasion]);
  pass('style', 'styles', answers.style ? [answers.style] : []);
  if (Object.hasOwn(answers, 'services')) {
    const plan = planFor(answers.services);
    data.hours = plan.hours;
    // 要形象分析，就把这一档必做的一起带上，不然预约页会算成“自定义”，拿不到两套搭配。
    const chosen = answers.services || [];
    data.services = !chosen.length ? plan.services : chosen.includes('analysis') ? [...new Set([...chosen, ...plan.core])] : chosen;
  }
  return data;
}
