// 首页选的方案只记在本次会话里：首页写入，详情页读作初始值，重置时清掉。
import { PLANS } from './service-content.mjs';

export const PLAN_STORAGE_KEY = 'style-companion-plan';

export function sessionStore() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

// 返回 { plan, hours }；没选过或数据不对都返回 null。
export function readSavedPlan(storage = sessionStore()) {
  try {
    const saved = JSON.parse(storage.getItem(PLAN_STORAGE_KEY));
    const plan = PLANS.find(entry => entry.id === saved.plan);
    if (!plan) return null;
    const valid = Number.isInteger(saved.hours) && saved.hours >= 1 && saved.hours <= 8;
    return { plan, hours: valid ? saved.hours : plan.hours };
  } catch {
    return null;
  }
}

export function writeSavedPlan(storage, planId, hours) {
  try {
    const plan = PLANS.find(entry => entry.id === planId);
    if (plan) storage.setItem(PLAN_STORAGE_KEY, JSON.stringify({ plan: plan.id, hours: hours || plan.hours }));
    else storage.removeItem(PLAN_STORAGE_KEY);
  } catch {
    // 忽略不可用存储
  }
}

// 在首页选过方案后，又在详情里改了方案或时长：记住改后的，换一位搭配师也不变回去。
export function rememberPlanEdit(event, storage = sessionStore()) {
  // 详情页套用方案时会自己发 change，那不是客户改的。
  if (event.isTrusted === false) return;
  const { name, form } = event.target || {};
  if (form?.id !== 'booking' || !['plan', 'hours'].includes(name)) return;
  const saved = readSavedPlan(storage);
  if (!saved) return;
  // 时长不在三档里时，详情页的方案值是 custom：沿用原方案，只记新时长。
  const picked = PLANS.find(entry => entry.id === form.elements.plan.value) || saved.plan;
  writeSavedPlan(storage, picked.id, Number(form.elements.hours.value));
}
