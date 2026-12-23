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
  } else if (/^[4-8]$/.test(data.hours)) {
    // 预约页选了更长时间，回首页只换服务时也保留原来的时长。
    answers.hours = Number(data.hours);
    answers.services = service ? [service.id] : PLANS.at(-1).services;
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

// 预约页可多选，也能约 4–8 小时。回填时保留完整选项，未动过的项不再提交。
export function storefrontValues(data, plan) {
  const selected = SERVICES.filter(s => plan?.services.includes(s.id));
  return {
    gender: data.gender, age: data.age, height: data.height, weight: data.weight, budget: data.budget,
    occasion: OCCASIONS.find(o => o.id === data.occasion)?.label,
    goal: data.goals?.join('、'), style: data.styles?.join('、'),
    hours: plan?.hours, service: selected.map(s => s.label).join('、'),
  };
}

export function changedAnswers(data, touched) {
  const answers = bookingAnswers(data, touched.has('occasion'));
  const changes = {};
  for (const key of touched) {
    if (key === 'plan') {
      if (answers.hours) {
        changes.hours = answers.hours;
        changes.services = answers.services;
      }
    } else changes[key] = answers[key] ?? '';
  }
  return changes;
}
