import { OCCASIONS, PLANS, SERVICES } from '../../service-content.mjs';

// 默认挂着日常款，只看橱窗就点“约”时不替客户回答场合。
export function bookingAnswers(data, tried) {
  const answers = {};
  if (tried) answers.occasion = OCCASIONS.find(o => o.label === data.occasion)?.id;
  for (const key of ['gender', 'age', 'height', 'weight', 'budget']) {
    if (data[key]) answers[key] = data[key];
  }
  if (data.style) answers.styles = [data.style];
  if (data.goal) answers.goals = [data.goal];

  const service = SERVICES.find(s => s.label === data.service);
  const plan = PLANS.find(p => p.hours === Number(data.hours));
  if (plan) {
    answers.hours = plan.hours;
    // 只挑鞋的一小时不必再勾服装。整套方案保留原有项目和额外点选的服务。
    if (service && plan.id === 'focus') answers.services = [service.id];
    else answers.services = service ? [...new Set([...plan.services, service.id])] : plan.services;
  } else if (service?.id === 'analysis') {
    // “全面形象分析”须满足 3 小时档的核心服务，单选分析拿不到第二套。
    const image = PLANS.find(p => p.id === 'image');
    answers.hours = image.hours;
    answers.services = image.services;
  } else if (service) {
    answers.hours = PLANS[0].hours;
    answers.services = [service.id];
  }
  return answers;
}
