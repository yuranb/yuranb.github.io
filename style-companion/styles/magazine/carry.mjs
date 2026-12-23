// 本页的答案和预约页之间怎么对换。字段校验在共用的 handoff.mjs 里，这里只管改名。
import { OCCASIONS } from '../../service-content.mjs';
import { clearHandoff, readHandoff, saveHandoff } from '../../handoff.mjs?v=5';

// 预约表单没有“冷还是热”这一格，写进补充说明，搭配师也看得到。
// “热天旅行。”这句 brief.mjs 认得，订单里的示例会换成夏装，别改字。
const CLIMATE_NOTE = { 冷: '去的地方冷。', 热: '热天旅行。' };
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
  if (occasion === 'travel') answers.climate = Object.keys(CLIMATE_NOTE).find(key => CLIMATE_NOTE[key] === note);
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
  const { edited, data } = readHandoff();
  // 客户在预约页自己写的说明不覆盖。
  if (edited.includes('note') && !Object.values(CLIMATE_NOTE).includes(data.note)) delete mine.note;
  const names = Object.keys(mine);
  if (plan && touched.has('plan')) { mine.hours = plan.hours; names.push('plan'); }
  return saveHandoff(mine, { touched: names });
}

// 只清本页填的，选好的时长留着。
export const forget = () => clearHandoff(false);
