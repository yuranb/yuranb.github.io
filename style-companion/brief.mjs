import {
  OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS,
  CARD_FIELDS, CARD_DETAIL, CARD_LINE_MAX, CARD_DETAIL_MAX, SAMPLE_CARDS,
} from './service-content.mjs';
import { lookItems, lookProblem } from './outfit-library.mjs';
import { moderate } from './moderation.mjs';
import { checkedText, esc } from './ui.mjs';

const labels = {
  occasion: '场合', services: '服务', gender: '性别', age: '年龄段', height: '身高 cm',
  weight: '体重 kg', size: '平时尺码', styles: '喜欢的风格', goals: '想要的效果',
  avoid: '不想要的', budget: '商品预算', note: '补充说明',
};
const privateFields = ['height', 'weight', 'age', 'gender', 'size'];
const freeText = ['size', 'avoid', 'note'];
export const sheetFields = [...CARD_FIELDS, CARD_DETAIL];
const sheetIds = [...sheetFields.map(field => field.id), 'look'];

function requireValue(valid, message, field) {
  if (!valid) throw Object.assign(new Error(message), { field });
}

function checkText(value, field, max) {
  requireValue(typeof value === 'string' && value.length <= max, '请填写不超过 ' + max + ' 字的文字。', field);
  try {
    requireValue(moderate(value) === value, '请去除首尾空白。', field);
  } catch (error) {
    error.field = field;
    throw error;
  }
}

function record(value) {
  return value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
}

export function validateBrief(b) {
  requireValue(record(b) && Object.keys(b).length === Object.keys(labels).length
    && Object.keys(labels).every(key => Object.hasOwn(b, key)), '资料字段错误。');
  requireValue(OCCASIONS.some(x => x.id === b.occasion), '请选择场合。', 'occasion');
  for (const [key, options, limit] of [
    ['services', SERVICES.map(x => x.id), SERVICES.length], ['styles', STYLES, 3], ['goals', GOALS, GOALS.length],
  ]) {
    const values = b[key];
    requireValue(Array.isArray(values) && values.length <= limit && new Set(values).size === values.length
      && [...values].every(v => options.includes(v)), key === 'styles' ? '喜欢的风格最多选三个。' : '请检查' + labels[key] + '选项。', key);
  }
  requireValue(b.services.length, '请至少选择一项服务。', 'services');
  for (const [key, options] of [['gender', GENDERS], ['age', AGE_RANGES], ['budget', GOODS_BUDGETS]]) {
    requireValue(b[key] === '' || options.includes(b[key]), '请检查' + labels[key] + '选项。', key);
  }
  requireValue(b.height === null || (Number.isInteger(b.height) && b.height >= 120 && b.height <= 220),
    '身高请填 120–220 之间的整数。', 'height');
  requireValue(b.weight === null || (Number.isFinite(b.weight) && b.weight >= 30 && b.weight <= 200
    && Number.isInteger(b.weight * 10)), '体重请填 30–200 之间的数字，最多一位小数。', 'weight');
  for (const key of freeText) checkText(b[key], key, 500);
  // 单字段已各自限长。合并检查跨字段的联系方式时，只忽略总长错误。
  try {
    moderate(freeText.map(key => b[key]).join(' '));
  } catch (error) {
    if (error.message !== '文字最多 500 字。') {
      error.field = freeText.filter(key => b[key]).at(-1);
      throw error;
    }
  }
  requireValue(b.occasion !== 'other' || b.note, '其他场合请填写补充说明。', 'note');
  return b;
}

export function parseMeasurement(key, value) {
  if (!value) return null;
  if (key === 'height') requireValue(/^\d+$/.test(value), '请用整数填写身高。', key);
  else requireValue(/^\d+(?:\.\d)?$/.test(value), '体重最多保留一位小数。', key);
  return Number(value);
}

export function readBrief(form) {
  const data = new FormData(form);
  const b = {};
  for (const key of ['occasion', 'gender', 'age', 'budget']) b[key] = data.get(key) || '';
  for (const key of ['services', 'styles', 'goals']) b[key] = data.getAll(key);
  for (const key of ['height', 'weight']) b[key] = parseMeasurement(key, data.get(key));
  for (const key of freeText) b[key] = checkedText(form, key);
  return validateBrief(b);
}

export function sheetRequired(field, brief) {
  return field !== CARD_DETAIL && !field.optional
    && (!field.services || field.services.some(id => brief.services.includes(id)));
}

export function validateSheet(sheet, brief, complete = false) {
  requireValue(brief && record(sheet) && Object.keys(sheet).every(key => sheetIds.includes(key)), '形象卡片格式错误。');
  const missing = [];
  for (const field of sheetFields) {
    const value = Object.hasOwn(sheet, field.id) ? sheet[field.id] : '';
    checkText(value, field.id, field === CARD_DETAIL ? CARD_DETAIL_MAX : CARD_LINE_MAX);
    if (field !== CARD_DETAIL) requireValue(!/[\r\n]/.test(value), '请写在一行内。', field.id);
    if (complete && sheetRequired(field, brief) && !value) missing.push(field);
  }
  if (Object.hasOwn(sheet, 'look')) {
    const problem = lookProblem(sheet.look);
    if (problem) missing.push({ id: 'look', label: '搭配图（' + problem + '）' });
  } else if (complete && brief.services.includes('outfit')) {
    missing.push({ id: 'look', label: '搭配图' });
  }
  requireValue(!missing.length, '请补全形象卡片：' + missing.map(f => f.label).join('、'), missing[0]?.id);
  return sheet;
}

export function exampleSheet(brief) {
  const sample = SAMPLE_CARDS.find(x => x.id === (brief.gender === '男' ? 'daily-m' : 'travel-f'));
  return structuredClone({ ...sample.card, look: sample.look });
}

export function visibleBrief(order, role) {
  if (!order.brief) return null;
  const b = structuredClone(order.brief);
  const accepted = ['已接单', '服务中', '待确认', '已完成', '投诉处理中'].includes(order.status)
    || order.status?.startsWith('投诉已裁决·');
  if (role !== 'customer' && !(role === 'stylist' && accepted)) {
    for (const key of privateFields) delete b[key];
  }
  return b;
}

function displayValue(key, value) {
  if (key === 'occasion') return OCCASIONS.find(x => x.id === value).label;
  if (key === 'services') return value.map(id => SERVICES.find(x => x.id === id).label).join('、');
  return Array.isArray(value) ? value.join('、') : value;
}

export function invitationNote(brief) {
  return brief.note || [displayValue('occasion', brief.occasion), displayValue('services', brief.services)].join(' · ');
}

export function renderBrief(order, role) {
  const b = visibleBrief(order, role);
  if (!b) return '';
  const rows = Object.entries(labels).map(([key, label]) => {
    const value = b[key];
    if (!value || (Array.isArray(value) && !value.length)) return '';
    return '<div' + (privateFields.includes(key) ? ' class="brief-private"' : '') + '><dt>' + label
      + '</dt><dd><p>' + esc(displayValue(key, value)) + '</p></dd></div>';
  });
  return '<dl class="brief-summary">' + rows.join('') + '</dl>'
    + (role === 'admin' ? '<p>身材资料不向管理员显示</p>' : '');
}

// 临时渲染入口，绘图模块就绪后替换为同名导入。
export function renderOutfit(look) {
  return '<p>' + esc(lookItems(look).map(x => x.text).join('、')) + '</p>';
}

function renderCard({ title, facts, card, look, badge }) {
  return '<h3>' + esc(title) + '</h3><p>' + esc(badge) + ' · ' + esc(facts.join(' · ')) + '</p>'
    + (look ? renderOutfit(look) : '')
    + CARD_FIELDS.filter(f => card[f.id]).map(f => '<p class="image-sheet-row">' + esc(f.label) + ' · ' + esc(card[f.id]) + '</p>').join('')
    + (card.detail ? '<details><summary>' + esc(CARD_DETAIL.label) + '</summary>' + esc(card.detail) + '</details>' : '');
}

export function renderSheet(order, role) {
  if (!order.sheet || !Number.isSafeInteger(order.endedAt) || !['customer', 'stylist'].includes(role)) return '';
  const { look, ...card } = order.sheet;
  const { occasion, styles, goals } = order.brief;
  return '<section class="image-sheet">' + renderCard({
    title: displayValue('occasion', occasion) + '穿搭', facts: [...styles, ...goals].slice(0, 3),
    card, look, badge: '形象卡片 · 演示',
  }) + '</section>';
}
