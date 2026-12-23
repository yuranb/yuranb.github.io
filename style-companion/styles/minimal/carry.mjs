// 首页的答案和预约页的资料互相换。首页只传客户这次亲手改过的项，没动的不传，预约页里改好的就不会丢。
import { planFor, placeFor } from './looks.mjs';

const TRIPS = { travel: '冷天旅行。', 'travel-warm': '热天旅行。' };
const FIELDS = { occasion: ['occasion', 'note'], style: ['styles'], services: ['plan'] };

// 预约页的旅行不分冷热，冷热写在补充说明开头，有没有句号都认，规则和 brief.mjs 一致。
// 开头没写就是没说，不替客户猜。
function tripOf(note = '') {
  const opening = note.match(/^\s*([热冷])天旅行/);
  return opening ? (opening[1] === '热' ? 'travel-warm' : 'travel') : undefined;
}

// 换场合只换开头那一句。后面连着别的字，就是客户自己的话，一个字不动。
function tripNote(occasion, note = '') {
  if (TRIPS[occasion] && tripOf(note) === occasion) return note;
  const own = note.replace(/^\s*[热冷]天旅行(?:。|\s|$)\s*/, '');
  const text = (TRIPS[occasion] || '') + own;
  return (text.length > 500 ? own : text) || undefined; // 预约页最多收 500 字
}

// 跳过的传空，旧的就清掉。note 是预约页现在的补充说明。
export function handoffFrom(answers, note) {
  const data = {};
  const pass = (key, name, value) => { if (Object.hasOwn(answers, key)) data[name] = value; };
  for (const key of ['gender', 'age', 'height', 'weight', 'budget']) pass(key, key, answers[key]);
  pass('occasion', 'occasion', TRIPS[answers.occasion] ? 'travel' : answers.occasion);
  pass('occasion', 'note', tripNote(answers.occasion, note));
  pass('style', 'styles', answers.style ? [answers.style] : []);
  if (Object.hasOwn(answers, 'services')) {
    const plan = planFor(answers.services);
    data.hours = plan.hours;
    data.services = withCore(answers.services);
  }
  return data;
}

// 要形象分析，就把这一档必做的一起带上，不然预约页会算成“自选服务”，拿不到两套搭配。
export function withCore(services) {
  const plan = planFor(services), chosen = services || [];
  return !chosen.length ? plan.services : chosen.includes('analysis') ? [...new Set([...chosen, ...plan.core])] : chosen;
}

export const touchedFields = keys => [...keys].flatMap(key => FIELDS[key] || [key]);

// 反过来：打开首页时，用预约页最后的资料和方案把答案填回来。
export function answersFrom(data = {}, choice = null) {
  const answers = {};
  for (const key of ['gender', 'age', 'height', 'weight', 'budget']) if (Object.hasOwn(data, key)) answers[key] = data[key];
  if (data.occasion === 'travel' && !tripOf(data.note)) answers.unsure = true; // 是旅行，冷热要再问一次
  else if (data.occasion) answers.occasion = data.occasion === 'travel' ? tripOf(data.note) : data.occasion;
  if (data.styles?.length) { answers.style = data.styles[0]; answers.styles = data.styles; }
  if (choice) { answers.services = choice.services; answers.hours = choice.hours; }
  return answers;
}

// 约几个小时。在预约页改过时长的按改过的算；还没说要做什么，和预约页一样先按 1 小时。
export const hoursOf = answers => answers.hours || (Object.hasOwn(answers, 'services') ? planFor(answers.services).hours : planFor(['outfit']).hours);

// 选好的一条条列出来，点哪条改哪条。
export function summary(answers) {
  const rows = [
    ['occasion', answers.occasion ? placeFor(answers.occasion).label : answers.unsure && '旅行，冷天还是热天？'], ['gender', answers.gender], ['age', answers.age],
    ['height', answers.height && answers.height + ' cm'], ['weight', answers.weight && answers.weight + ' kg'],
    ['style', (answers.styles || [answers.style]).filter(Boolean).join('、')],
    ['services', Object.hasOwn(answers, 'services') && '约 ' + hoursOf(answers) + ' 小时'],
    ['budget', answers.budget && (answers.budget === '先逛再说' ? '预算先逛再说' : '预算 ' + answers.budget)],
  ];
  return rows.filter(([, text]) => text);
}
