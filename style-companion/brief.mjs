import {
  OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS,
  CARD_FIELDS, CARD_DETAIL, CARD_LINE_MAX, CARD_DETAIL_MAX, SAMPLE_CARDS,
} from './service-content.mjs';
import { pickPhoto, OUTFIT_PHOTOS } from './outfit-photos.mjs';
import { renderCard, renderOutfit } from './outfit-art.mjs';
import { lookItems, lookProblem, SLOTS } from './outfit-library.mjs';
import { moderate, checkContact } from './moderation.mjs';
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
  // 跨字段只查联系方式和地址，避免把两段正常文字拼成违禁词。
  try {
    checkContact(freeText.map(key => b[key]).join(' '));
  } catch (error) {
    error.field = freeText.filter(key => b[key]).at(-1);
    throw error;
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

// 照片用于原样展示。下拉菜单用单品库里最接近的款式和颜色作为修改起点。
const photoLooks = {
  'daily-f': { outer: ['cardigan', 'olive'], top: ['tee', 'cream'], bottom: ['jeans', 'sky'], shoes: ['sneaker', 'cream'], bag: ['tote', 'oat'] },
  'daily-m': { top: ['polo', 'navy'], bottom: ['straight', 'camel'], shoes: ['sneaker', 'white'], bag: ['crossbody', 'olive'] },
  'commute-f': { top: ['shirt', 'sky'], bottom: ['aline', 'charcoal'], shoes: ['loafer', 'black'], bag: ['tote', 'black'] },
  'commute-m': { outer: ['blazer', 'navy'], top: ['shirt', 'white'], bottom: ['trousers', 'grey'], shoes: ['derby', 'black'], bag: ['tote', 'black'] },
  'travel-f': { outer: ['puffer', 'cream'], top: ['knit', 'oat'], bottom: ['straight', 'brown'], shoes: ['ankleboot', 'brown'], bag: ['crossbody', 'brown'], hat: ['beanie', 'sky'] },
  'travel-m': { outer: ['puffer', 'forest'], top: ['knit', 'black'], bottom: ['straight', 'black'], shoes: ['ankleboot', 'brown'], bag: ['backpack', 'charcoal'], hat: ['beanie', 'grey'] },
  'newyear-f': { outer: ['jacket', 'cream'], top: ['knit', 'wine'], bottom: ['aline', 'brown'], shoes: ['ankleboot', 'brown'], bag: ['tote', 'wine'] },
  'newyear-m': { outer: ['cardigan', 'wine'], top: ['shirt', 'white'], bottom: ['straight', 'charcoal'], shoes: ['ankleboot', 'brown'], bag: ['crossbody', 'brown'] },
  'date-f': { outer: ['cardigan', 'pink'], dress: ['slip', 'cream'], shoes: ['flats', 'brown'], bag: ['shoulder', 'brown'] },
  'date-m': { outer: ['jacket', 'oat'], top: ['tee', 'white'], bottom: ['straight', 'navy'], shoes: ['sneaker', 'navy'], bag: ['crossbody', 'black'] },
};

export function samplePhotos({ occasion, gender }) {
  const source = ['wedding', 'interview'].includes(occasion) ? 'commute' : occasion;
  const photos = pickPhoto(source, gender);
  return Array.isArray(photos) ? photos : [photos];
}

export function matchingPhoto(brief, look) {
  if (!look) return;
  return samplePhotos(brief).find(({ id }) => SLOTS.every(slot => {
    const piece = photoLooks[id][slot];
    return piece?.[0] === look[slot]?.[0] && piece?.[1] === look[slot]?.[1];
  }));
}

export function exampleSheet(brief, photoId) {
  const photos = samplePhotos(brief);
  const photo = photos.find(entry => entry.id === photoId) || photos[0];
  const [summary, extras, detail] = photo.lines;
  const sheet = { summary, extras, look: structuredClone(photoLooks[photo.id]) };
  if (detail) sheet.detail = detail;
  if (brief.services.includes('hair')) {
    const sample = SAMPLE_CARDS.find(x => x.id === (photo.gender === 'm' ? 'daily-m' : 'travel-f'));
    sheet.hairNow = photo.gender === 'm' ? sample.card.hairNow : sample.card.hairNow.split('，')[0];
  }
  return sheet;
}

// 只更新示例自带的文字。搭配师自己写过的内容保留。
export function outfitCopy(brief, look) {
  const photo = matchingPhoto(brief, look);
  if (photo) return exampleSheet(brief, photo.id);
  const items = lookItems(look);
  const line = slots => {
    const names = items.filter(item => slots.includes(item.slot)).map(item => item.text);
    while (names.join('、').length > CARD_LINE_MAX) names.pop();
    return names.join('、');
  };
  return { summary: line(['outer', 'top', 'bottom', 'dress']), extras: line(['shoes', 'bag', 'hat', 'accessory']) };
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

function borrowingNote(brief, photo) {
  return photo && photo.occasion !== brief.occasion ? '借用' + displayValue('occasion', photo.occasion) + '搭配' : '';
}

function photoMarkup(photo) {
  return '<div class="outfit-card-art"><img width="100%" src="' + esc(photo.src) + '" alt="' + esc(photo.alt) + '"></div>'
    + '<ul class="outfit-card-colors" aria-label="这套的颜色">' + photo.colors.map(({ label, hex }) => {
      const [r, g, b] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
      const ink = .299 * r + .587 * g + .114 * b > 135 ? '#111' : '#fff';
      return '<li style="background:' + hex + ';color:' + ink + '">' + esc(label) + '</li>';
    }).join('') + '</ul>';
}

function photoFallback(target, photo) {
  const image = target.querySelector('img');
  const fallback = () => image.replaceWith(photo.items.join('、'));
  image.addEventListener('error', fallback, { once: true });
  if (image.complete && !image.naturalWidth) fallback();
}

export function bindPhoto(target) {
  const photo = OUTFIT_PHOTOS.find(entry => entry.id === target.dataset.photo);
  target.querySelector('.outfit-card-head').insertAdjacentHTML('afterend', photoMarkup(photo));
  photoFallback(target, photo);
}

export function showOutfit(target, brief, look) {
  const photo = matchingPhoto(brief, look);
  if (!photo) {
    target.innerHTML = '<div class="outfit-card"><div class="outfit-card-art">' + renderOutfit(look) + '</div></div>';
    return;
  }
  target.innerHTML = '<div class="outfit-card"><div class="outfit-card-head"><p>'
    + esc([photo.title, borrowingNote(brief, photo), 'AI 示意图'].filter(Boolean).join(' · ')) + '</p></div>'
    + photoMarkup(photo) + '</div>';
  photoFallback(target, photo);
}

export function renderSheet(order, role) {
  if (!Number.isSafeInteger(order.endedAt) || !['customer', 'stylist'].includes(role)) return '';
  const { brief, sheet } = order;
  if (!sheet || sheetFields.some(field => sheetRequired(field, brief) && !sheet[field.id])
    || (brief.services.includes('outfit') && !sheet.look)) return '<p>未填写形象卡片</p>';
  const { look, ...card } = sheet;
  const photo = matchingPhoto(brief, look);
  const occasion = displayValue('occasion', brief.occasion);
  const note = borrowingNote(brief, photo);
  if (photo) card.detail = [card.detail, '这一套：' + photo.items.join('、') + '。'].filter(Boolean).join(' ');
  const html = renderCard({
    title: photo?.title || occasion + '穿搭',
    facts: [occasion, note, ...brief.styles, ...brief.goals].filter(Boolean).slice(0, 3),
    badge: photo ? 'AI 示意图' : '形象卡片 · 演示',
    card, look: photo ? undefined : look,
  });
  return '<section class="image-sheet"' + (photo ? ' data-photo="' + esc(photo.id) + '"' : '') + '>' + html + '</section>';
}
