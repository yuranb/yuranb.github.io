import { OCCASIONS, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS, SERVICES, PLANS } from './service-content.mjs';
import { moderate, isBlank } from './moderation.mjs';
import { sessionStore, planChoice } from './plan-choice.mjs';
import { getSkin } from './skins.mjs';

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

export function readHandoff() {
  try {
    const saved = JSON.parse(sessionStore()?.getItem(KEY));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      return { data: profile(saved), edited: many(saved.edited, [...fields, 'plan']), plan: saved.plan === true };
    }
  } catch { /* 读不到就手填。 */ }
  return { data: {}, edited: [], plan: false };
}

function write({ data, edited, plan }) {
  try {
    sessionStore().setItem(KEY, JSON.stringify({ ...data, edited, plan }));
    return true;
  } catch {
    try { sessionStore()?.removeItem(KEY); } catch { /* 存储已禁用。 */ }
    return false;
  }
}

// 风格页交给预约页。预约表单里动过的字段（包括主动清空的）优先于再次传来的答案。
export function saveHandoff(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  const saved = readHandoff();
  const incoming = profile(data);
  for (const name of fields) {
    if (!Object.hasOwn(data, name) || saved.edited.includes(name)) continue;
    if (Object.hasOwn(incoming, name)) saved.data[name] = incoming[name];
    else delete saved.data[name];
  }
  const hours = number(data.hours, 1, 8);
  const services = many(data.services, SERVICES.map(x => x.id));
  if ((hours || services.length) && !saved.edited.includes('plan')) {
    const duration = hours || planChoice.get()?.hours || PLANS[0].hours;
    const plan = PLANS.find(p => p.hours === duration) || PLANS[0];
    if (!services.length && duration === plan.hours) planChoice.pick(plan.id);
    else planChoice.edit({ hours: duration, services: services.length ? services : plan.services });
    saved.plan = true;
  }
  return write(saved) && planChoice.isSaved();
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
