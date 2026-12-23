import { OCCASIONS, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS, SERVICES, PLANS } from './service-content.mjs';
import { moderate, isBlank } from './moderation.mjs';
import { sessionStore, planChoice } from './plan-choice.mjs';
import { getSkin } from './skins.mjs?v=5';

const KEY = 'style-companion-handoff';
const singles = { occasion: OCCASIONS.map(x => x.id), gender: GENDERS, age: AGE_RANGES, budget: GOODS_BUDGETS };
const fields = [...Object.keys(singles), 'height', 'weight', 'styles', 'goals', 'note'];

export function bookingUrl(slug, stylistId) {
  const skin = getSkin(slug);
  if (!skin) return '../../index.html#home';
  if (!stylistId) return skin.anchor;
  return '../../index.html?style=' + skin.slug + '#detail/' + encodeURIComponent(stylistId);
}

function number(value, min, max, decimal = false) {
  if (typeof value !== 'number' && typeof value !== 'string') return;
  if (!(decimal ? /^\d+(?:\.\d)?$/ : /^\d+$/).test(value)) return;
  const n = Number(value);
  if (n >= min && n <= max) return n;
}

function many(value, options, limit = options.length) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(x => options.includes(x)))].slice(0, limit);
}

// 逐项校验，包括从存储读出的旧数据。只处理与预约表单共用的字段。
function profile(data) {
  const result = {};
  for (const [key, options] of Object.entries(singles)) {
    if (options.includes(data[key])) result[key] = data[key];
  }
  const height = number(data.height, 120, 220);
  const weight = number(data.weight, 30, 200, true);
  if (height) result.height = height;
  if (weight) result.weight = weight;
  const styles = many(data.styles, STYLES, 3);
  const goals = many(data.goals, GOALS);
  if (styles.length) result.styles = styles;
  if (goals.length) result.goals = goals;
  if (typeof data.note === 'string' && data.note.length <= 500 && !isBlank(data.note)) {
    try { result.note = moderate(data.note); } catch { /* 不带入违规文字。 */ }
  }
  return result;
}

// 只用来比较风格页的前后两次选择。当前预约的时长和服务仍以 planChoice 为准。
function sourcePlan(data) {
  const hours = number(data?.hours, 1, 8);
  const services = SERVICES.map(x => x.id).filter(id => Array.isArray(data?.services) && data.services.includes(id));
  if (!hours && !services.length) return;
  const plan = PLANS.find(p => p.hours === hours) || PLANS[0];
  return { hours, services: services.length ? services : plan.services };
}

export function readHandoff() {
  try {
    const saved = JSON.parse(sessionStore()?.getItem(KEY));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const from = profile(saved.from || {});
      const plan = sourcePlan(saved.from?.plan);
      if (plan) from.plan = plan;
      return { data: profile(saved), edited: many(saved.edited, [...fields, 'plan']), plan: saved.plan === true, from };
    }
  } catch { /* 读不到就手填。 */ }
  return { data: {}, edited: [], plan: false, from: {} };
}

function write({ data, edited, plan, from }) {
  try {
    sessionStore().setItem(KEY, JSON.stringify({ ...data, edited, plan, from }));
    return true;
  } catch {
    try { sessionStore()?.removeItem(KEY); } catch { /* 存储已禁用。 */ }
    return false;
  }
}

// 只有首页亲手改过的项可以用相同的原答案覆盖预约页的修改。
export function saveHandoff(data, { touched = [] } = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const saved = readHandoff();
  const incoming = profile(data);
  function accept(name, value) {
    const last = saved.from[name];
    const same = Array.isArray(last) && Array.isArray(value)
      ? last.length === value.length && last.every(item => value.includes(item))
      : JSON.stringify(last) === JSON.stringify(value);
    if (saved.edited.includes(name) && same && !(Array.isArray(touched) && touched.includes(name))) return false;
    saved.edited = saved.edited.filter(key => key !== name);
    saved.from[name] = value;
    return true;
  }
  for (const name of fields) {
    if (!Object.hasOwn(data, name) || !accept(name, incoming[name])) continue;
    if (Object.hasOwn(incoming, name)) saved.data[name] = incoming[name];
    else delete saved.data[name];
  }
  const plan = sourcePlan(data);
  if (plan && accept('plan', plan)) {
    const hours = plan.hours || planChoice.get()?.hours || PLANS[0].hours;
    const preset = PLANS.find(p => p.hours === hours && p.services.join() === plan.services.join());
    if (preset) planChoice.pick(preset.id);
    else planChoice.edit({ hours, services: plan.services });
    saved.plan = true;
  }
  return write(saved) && planChoice.isSaved();
}

export function importedFields({ data, edited, plan }) {
  const names = Object.keys(data);
  if (plan) names.push('plan');
  return names.filter(name => !edited.includes(name));
}

export function clearImported() {
  const saved = readHandoff();
  const names = importedFields(saved);
  for (const name of names) {
    delete saved.data[name];
    delete saved.from[name];
  }
  if (names.includes('plan')) {
    planChoice.clear();
    saved.plan = false;
  }
  if (saved.edited.length) write(saved);
  else clearHandoff(false);
  return names;
}

export function rememberEdit(name, value) {
  if (!fields.includes(name) && name !== 'plan') return;
  const saved = readHandoff();
  if (!saved.edited.includes(name)) saved.edited.push(name);
  delete saved.data[name];
  Object.assign(saved.data, profile({ [name]: value }));
  write(saved);
}

export function clearHandoff(clearPlan = true) {
  try { sessionStore()?.removeItem(KEY); } catch { /* 隐私模式仍可正常预约。 */ }
  if (clearPlan) planChoice.clear();
}
