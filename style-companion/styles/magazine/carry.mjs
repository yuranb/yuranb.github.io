// 本页的答案和预约页之间怎么对换。字段校验在共用的 handoff.mjs 里，这里只管改名。
import { OCCASIONS } from '../../service-content.mjs';
import { clearHandoff, readHandoff, rememberEdit, saveHandoff } from '../../handoff.mjs?v=5';

// 预约表单没有“冷还是热”这一格，写进补充说明，搭配师也看得到。
// “热天旅行。”这句 brief.mjs 认得，订单里的示例会换成夏装，别改字。
const CLIMATE_NOTE = { 冷: '去的地方冷。', 热: '热天旅行。' };
// 只认开头那句，后面有没有句号都认；“冷不冷、冷热不定”说不准，当没答。再往后是客户自己补充的话。
const LEAD = /^(去的地方冷(?![不热吗])|热天旅行)。?/;
const climateOf = note => { const said = note?.match(LEAD); return said ? Object.keys(CLIMATE_NOTE).find(key => CLIMATE_NOTE[key] === said[1] + '。') : undefined; };
// 只换开头那句，客户的话一个字不动；他接着写的是逗号，就不另加句号。
function swapLead(note, lead = '') {
  const own = note.replace(LEAD, '');
  if (!own.trim()) return null;
  if (!lead) return own === note ? own : own.replace(/^[，、；,;\s]+/, '');
  return (/^[，、；！,;!]/.test(own) ? lead.slice(0, -1) : lead) + own;
}
// 本页的哪个空，对应预约表单的哪一格。
const NAMES = { style: 'styles', goal: 'goals', climate: 'note' };

export function toHandoff(answers) {
  const { occasion, gender, age, height, weight, style, goal, budget, climate } = answers;
  return {
    occasion: occasion?.id, gender, age, height, weight, budget,
    styles: style ? [style] : undefined, goals: goal ? [goal] : undefined,
    note: occasion?.id === 'travel' ? CLIMATE_NOTE[climate] : undefined,
  };
}

export function restore({ occasion, styles, goals, note, ...rest }) {
  const answers = { occasion: OCCASIONS.find(item => item.id === occasion), style: styles?.[0], goal: goals?.[0] };
  for (const key of ['gender', 'age', 'height', 'weight', 'budget']) answers[key] = rest[key];
  if (occasion === 'travel') answers.climate = climateOf(note);
  for (const key of Object.keys(answers)) if (answers[key] === undefined) delete answers[key];
  return answers;
}

// touched 是客户这次在本页亲手动过的空，只交这些，并告诉 handoff.mjs 一律用新值，哪怕和上次传的一样。
export function carry(answers, plan, touched) {
  const all = toHandoff(answers), mine = {};
  for (const field of touched) {
    const name = NAMES[field] || field;
    if (name in all) mine[name] = all[name];
  }
  // 有客户补充的话，整段算客户自己写的，“清除带入内容”不会清掉。
  if ('note' in mine) {
    const note = swapLead(readHandoff().data.note || '', mine.note);
    if (note) { delete mine.note; if (note.length <= 500) rememberEdit('note', note); }
  }
  const names = Object.keys(mine);
  if (plan && touched.has('plan')) { mine.hours = plan.hours; names.push('plan'); }
  return saveHandoff(mine, { touched: names });
}

// 只清本页填的，选好的时长留着。
export const forget = () => clearHandoff(false);

// 预约页收的范围。滑杆平时短一截好拖，数字在外面或加减到头了再放宽，不把客户填的数改成别的。
export const LIMITS = { height: [120, 220], weight: [30, 200] };
export function tape({ id, min, max }, value) {
  const [low, high] = LIMITS[id];
  return { min: value < min ? low : min, max: value > max ? high : max, step: Number.isInteger(value) ? 1 : .1 };
}
export function nudged(id, value, by) {
  const [low, high] = LIMITS[id], to = Math.round((value + by) * 10) / 10;
  return to < low || to > high ? value : to;
}
