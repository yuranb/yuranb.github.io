// 客户这次选的方案，只有这一份：时长和服务。首页、详情和付款都从它推导，方案名不单独存。
// 以内存为准；会话存储只用来在刷新后恢复，写不进去也不影响这次预约。个人资料不进这里。
import { PLANS, SERVICES, planFor, planTitle } from './service-content.mjs';

export const PLAN_STORAGE_KEY = 'style-companion-plan';

export function sessionStore() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

// 按固定顺序去重，只留认识的服务。
const known = ids => SERVICES.map(item => item.id).filter(id => Array.isArray(ids) && ids.includes(id));

// extras 是客户自己加的服务，dropped 是客户自己去掉的，trimmed 是核心服务被客户去掉过：详情里再换时长时要用。
function normalize({ hours, services, extras, dropped, trimmed }) {
  const kept = known(services);
  const plan = planFor(hours, kept);
  return {
    hours, services: kept, extras: known(extras), dropped: known(dropped), trimmed: !plan && trimmed === true,
    plan: plan?.id || 'custom', title: planTitle(hours, kept),
  };
}

const fromPlan = plan => normalize({ hours: plan.hours, services: plan.services });

// 坏掉的字段各自回退；认不出方案也没有服务，就当没选过。旧版只存了方案和时长，照样能读。
export function parseChoice(raw) {
  try {
    const saved = JSON.parse(raw);
    const plan = PLANS.find(entry => entry.id === saved.plan);
    const validHours = Number.isInteger(saved.hours) && saved.hours >= 1 && saved.hours <= 8;
    const validServices = Array.isArray(saved.services) && known(saved.services).length === saved.services.length;
    if (!plan && !(validHours && validServices)) return null;
    return normalize({
      ...saved, hours: validHours ? saved.hours : plan.hours, services: validServices ? saved.services : plan.services,
    });
  } catch {
    return null;
  }
}

export function createPlanChoice(store = sessionStore) {
  let current;
  let saved = true;
  const set = next => {
    current = next;
    saved = true;
    try {
      if (next) store().setItem(PLAN_STORAGE_KEY, JSON.stringify(next));
      else store().removeItem(PLAN_STORAGE_KEY);
    } catch {
      saved = !next;
      // 旧的那份也清掉，免得刷新后又变回上一次选的。
      try {
        store().removeItem(PLAN_STORAGE_KEY);
      } catch { /* 存储整个不可用，里面也读不出旧值。 */ }
    }
  };
  const load = () => {
    current = null;
    saved = true;
    try {
      current = parseChoice(store().getItem(PLAN_STORAGE_KEY));
    } catch { /* 存储不可用就从没选过开始。 */ }
  };
  const get = () => {
    if (current === undefined) load();
    return current;
  };
  return {
    load,
    get,
    // 刷新后还在不在。写失败时页面要告诉客户。
    isSaved: () => saved,
    // 首页明确选了一档：整份换掉，之前改过的时长和服务都不留。
    pick(planId) {
      const plan = PLANS.find(entry => entry.id === planId);
      if (plan) set(fromPlan(plan));
    },
    clear: () => set(null),
    // 详情页显示的是什么就记什么；和现在一样（没选过时和默认档一样）就不动。返回有没有变。
    edit(shown) {
      const next = normalize(shown);
      if (JSON.stringify(next) === JSON.stringify(get() || fromPlan(PLANS[0]))) return false;
      set(next);
      return true;
    },
  };
}

export const planChoice = createPlanChoice();
