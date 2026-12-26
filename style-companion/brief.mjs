import {
  OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS,
  CARD_FIELDS, CARD_DETAIL, CARD_LINE_MAX, CARD_DETAIL_MAX, IMAGE_FIELDS, SECOND_SUMMARY, givesTwoLooks,
} from './service-content.mjs';
import { pickPhoto, OUTFIT_PHOTOS, WARM_TRAVEL } from './outfit-photos.mjs';
import { renderCard, renderOutfit } from './outfit-art.mjs';
import { exampleConclusions, photoPurpose, whyForYou } from './card-example.mjs';
import { lookColors, lookItems, lookProblem, SLOTS } from './outfit-library.mjs';
import { moderate, checkContact, isBlank } from './moderation.mjs';
import { checkedText, esc } from './ui.mjs';
import { bindSaveCard, saveCardMarkup } from './card-image.mjs';
import { textOnColor } from './color-contrast.mjs';

const labels = {
  occasion: '场合', services: '服务', gender: '性别', age: '年龄段', height: '身高 cm',
  weight: '体重 kg', size: '平时尺码', styles: '喜欢的风格', goals: '最想达到的效果',
  avoid: '不想要的', budget: '买衣服的预算', note: '补充说明',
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

// 这一单的卡片要不要多给颜色、版型和第二套。
export function hasImagePlan(order) {
  return givesTwoLooks(order.hours, order.brief?.services);
}

// 不是这一档的旧单，早先也可能写过颜色、版型或第二套。写过就要看得到、改得了、清得掉。
export function hasKeptPlan(order) {
  const plan = order.imagePlan;
  return Boolean(plan) && !hasImagePlan(order)
    && (Boolean(plan.secondLook) || [...IMAGE_FIELDS, SECOND_SUMMARY].some(({ id }) => !isBlank(plan[id])));
}

function lookGap(id, label, look, needed) {
  const problem = look === undefined ? needed && '请选一套' : lookProblem(look);
  return problem ? [{ id, label: label + (look === undefined ? '' : '（' + problem + '）'), tip: problem + '。' }] : [];
}

function requireAll(missing) {
  if (!missing.length) return;
  throw Object.assign(new Error('请补全形象卡片：' + missing.map(gap => gap.label).join('、')),
    { field: missing[0].id, missing });
}

function sheetGaps(sheet, brief, complete) {
  requireValue(brief && record(sheet) && Object.keys(sheet).every(key => sheetIds.includes(key)), '形象卡片格式错误。');
  const missing = [];
  for (const field of sheetFields) {
    const value = Object.hasOwn(sheet, field.id) ? sheet[field.id] : '';
    checkText(value, field.id, field === CARD_DETAIL ? CARD_DETAIL_MAX : CARD_LINE_MAX);
    if (field !== CARD_DETAIL) requireValue(!/[\r\n]/.test(value), '请写在一行内。', field.id);
    if (complete && sheetRequired(field, brief) && isBlank(value)) missing.push({ id: field.id, label: field.label, tip: '这里还没填。' });
  }
  const needed = complete && brief.services.includes('outfit');
  return [...missing, ...lookGap('look', '搭配图', Object.hasOwn(sheet, 'look') ? sheet.look ?? null : undefined, needed)];
}

export function validateSheet(sheet, brief, complete = false) {
  requireAll(sheetGaps(sheet, brief, complete));
  return sheet;
}

function imageGaps(plan, order, complete) {
  requireValue(record(plan), '形象卡片格式错误。');
  const missing = [];
  for (const field of [...IMAGE_FIELDS, SECOND_SUMMARY]) {
    const value = Object.hasOwn(plan, field.id) ? plan[field.id] : '';
    checkText(value, field.id, CARD_LINE_MAX);
    requireValue(!/[\r\n]/.test(value), '请写在一行内。', field.id);
    if (complete && field !== SECOND_SUMMARY && isBlank(value)) missing.push({ id: field.id, label: field.label, tip: '这里还没填。' });
  }
  const second = Object.hasOwn(plan, 'secondLook') ? plan.secondLook ?? null : undefined;
  const gaps = lookGap('secondLook', '第二套搭配', second, complete);
  if (complete && second && !gaps.length && sameLook(second, order.sheet?.look)) {
    gaps.push({ id: 'secondLook', label: '第二套搭配（和第一套一样）', tip: '和第一套一样，请换一套。' });
  }
  return [...missing, ...gaps];
}

export function validateImagePlan(plan, order) {
  requireAll(imageGaps(plan, order, false));
  return plan;
}

// 结束服务前检查整张卡片，缺的一次说全，顺序和填卡表单一致。
export function validateDelivery(order) {
  const card = sheetGaps(order.sheet === undefined ? {} : order.sheet, order.brief, true);
  const image = hasImagePlan(order) ? imageGaps(order.imagePlan === undefined ? {} : order.imagePlan, order, true) : [];
  const leads = gap => ['colors', 'cut', 'look'].includes(gap.id);
  requireAll([...image.filter(leads), ...card.filter(leads), ...card.filter(gap => !leads(gap)), ...image.filter(gap => !leads(gap))]);
}

// 照片用于原样展示。下拉菜单用单品库里最接近的款式和颜色作为修改起点。
const photoLooks = {
  'travel-f-warm': { top: ['shirt', 'sky'], bottom: ['wide', 'cream'], shoes: ['sneaker', 'cream'], bag: ['crossbody', 'brown'] },
  'travel-m-warm': { top: ['tee', 'olive'], bottom: ['shorts', 'navy'], shoes: ['sneaker', 'white'], bag: ['crossbody', 'black'] },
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

const cardPhotos = [...OUTFIT_PHOTOS, ...WARM_TRAVEL];

// 首页把冷热写在补充说明开头，有没有句号都认。开头没写的，备注里说到热天、又没提冷，也按热天。
function isWarmTrip(note = '') {
  const opening = note.match(/^\s*([热冷])天旅行/);
  return opening ? opening[1] === '热' : /热天|天热/.test(note) && !note.includes('冷');
}

export function samplePhotos({ occasion, gender, note }) {
  const source = ['wedding', 'interview'].includes(occasion) ? 'commute' : occasion;
  const photos = pickPhoto(source, gender, isWarmTrip(note));
  return Array.isArray(photos) ? photos : [photos];
}

// 搭配师能选的整套照片：这次的场合排最前，后面是同性别的其他场合。
export function outfitPhotos(brief) {
  const gender = { 女: 'f', 男: 'm' }[brief.gender];
  return [...new Set([...samplePhotos(brief), ...OUTFIT_PHOTOS.filter(photo => !gender || photo.gender === gender)])];
}

function sameLook(left, right) {
  return Boolean(left && right) && SLOTS.every(slot => left[slot]?.[0] === right[slot]?.[0] && left[slot]?.[1] === right[slot]?.[1]);
}

export const photoLook = photo => structuredClone(photoLooks[photo.id]);

export function matchingPhoto(brief, look) {
  return outfitPhotos(brief).find(photo => sameLook(photoLooks[photo.id], look));
}

function accessories(photo, look, limit = Infinity) {
  const extras = photo
    ? photo.items.filter(item => /鞋|靴|包|帽|围巾|腰带|项链|手链|耳饰|耳环|首饰|手表/.test(item))
    : lookItems(look).filter(item => ['shoes', 'bag', 'hat', 'accessory'].includes(item.slot)).map(item => item.text);
  while (extras.join('、').length > limit) extras.pop();
  return extras.join('、');
}

// 性别没填或选“其他”时不替客户猜男款女款：示例用单品库里的长裤搭配，不配照片。
const NEUTRAL_LOOKS = {
  daily: { top: ['tee', 'white'], bottom: ['straight', 'denim'], shoes: ['sneaker', 'white'], bag: ['crossbody', 'black'] },
  commute: { outer: ['blazer', 'navy'], top: ['shirt', 'sky'], bottom: ['trousers', 'charcoal'], shoes: ['loafer', 'black'] },
  travel: { outer: ['puffer', 'navy'], top: ['knit', 'oat'], bottom: ['straight', 'black'], shoes: ['runner', 'grey'], bag: ['backpack', 'black'] },
  warm: { top: ['tee', 'olive'], bottom: ['wide', 'navy'], shoes: ['runner', 'white'], bag: ['backpack', 'black'] },
  newyear: { outer: ['cardigan', 'wine'], top: ['knit', 'cream'], bottom: ['straight', 'black'], shoes: ['loafer', 'brown'] },
  date: { outer: ['cardigan', 'oat'], top: ['tee', 'white'], bottom: ['straight', 'charcoal'], shoes: ['sneaker', 'white'] },
};
export const genderUnknown = brief => !['女', '男'].includes(brief.gender);
function neutralLook({ occasion, note }) {
  const key = ['wedding', 'interview'].includes(occasion) ? 'commute'
    : occasion === 'travel' && isWarmTrip(note) ? 'warm' : occasion;
  return structuredClone(NEUTRAL_LOOKS[key] || NEUTRAL_LOOKS.daily);
}
// 这套是不是上面某个场合的示例。第二套的理由按它自己的场合写。
function neutralOccasion(look) {
  const key = Object.keys(NEUTRAL_LOOKS).find(entry => sameLook(NEUTRAL_LOOKS[entry], look));
  return key === 'warm' ? 'travel' : key;
}

const NEUTRAL_DETAIL = '版型和尺码见面试过再定。';
// 不写“现在偏短”这类没见过面就不知道的话。
const HAIR_LINES = { m: '两侧和后颈修干净', f: '先留到好打理的长度，再定发型', unknown: '见面看过脸型，再定发型' };

export function exampleSheet(brief, photoId) {
  const photos = outfitPhotos(brief);
  const picked = photos.find(entry => entry.id === photoId);
  if (!picked && genderUnknown(brief)) {
    const look = neutralLook(brief);
    const sheet = { summary: whyForYou(brief, look), extras: accessories(undefined, look, CARD_LINE_MAX), detail: NEUTRAL_DETAIL, look };
    if (brief.services.includes('hair')) sheet.hairNow = HAIR_LINES.unknown;
    return sheet;
  }
  const photo = picked || photos[0];
  const look = photoLook(photo);
  // 鞋包栏只放单品，裤脚、袖口等穿法留在展开的说明里。
  const sheet = { summary: whyForYou(brief, look, photo), extras: accessories(photo, look, CARD_LINE_MAX), detail: photo.lines.join('。') + '。', look };
  if (brief.services.includes('hair')) sheet.hairNow = HAIR_LINES[photo.gender];
  return sheet;
}

// 颜色和版型跟着这两套走，已经选好的第二套不换。
export function exampleImagePlan(brief, firstLook, chosenSecond) {
  const photos = outfitPhotos(brief);
  // 性别不明时跟着搭配师点的照片走；没点照片就继续给长裤搭配。
  const first = matchingPhoto(brief, firstLook) || (genderUnknown(brief) ? null : photos[0]);
  const secondLook = chosenSecond || (first
    ? photoLook(photos.find(photo => photo.occasion !== first.occasion && photo.gender === first.gender))
    : structuredClone(NEUTRAL_LOOKS[sameLook(firstLook, NEUTRAL_LOOKS.daily) ? 'commute' : 'daily']));
  return { ...conclusionsFor(brief, firstLook, secondLook), secondSummary: outfitCopy(brief, secondLook, true).summary, secondLook };
}

export function conclusionsFor(brief, ...looks) {
  return exampleConclusions(looks.filter(look => look && !lookProblem(look)).map(look => ({ look, photo: matchingPhoto(brief, look) })));
}

// 只更新示例自带的文字。搭配师自己写过的内容保留。
// 第二套只说这套自己的理由，不把客户的备注再说一遍。
export function outfitCopy(brief, look, second = false) {
  const photo = matchingPhoto(brief, look);
  const summary = whyForYou(second ? { occasion: photo?.occasion || neutralOccasion(look) || brief.occasion } : brief, look, photo);
  if (photo) return second ? { summary: brief.occasion === 'travel' && photo.occasion === 'daily'
    ? photoPurpose(photo).replace('平时出门穿', '回来后平时穿') : photoPurpose(photo) } : exampleSheet(brief, photo.id);
  const neutral = genderUnknown(brief) && neutralOccasion(look) ? { detail: NEUTRAL_DETAIL } : {};
  return { summary, extras: accessories(photo, look, CARD_LINE_MAX), ...neutral };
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
  if (key === 'services') return value.map(id => SERVICES.find(x => x.id === id)).map(x => x.short || x.label).join('、');
  return Array.isArray(value) ? value.join('、') : value;
}

export function briefNeeds(brief) {
  return [displayValue('occasion', brief.occasion), displayValue('services', brief.services)];
}

export function invitationNote(brief) {
  return brief.note || briefNeeds(brief).join(' · ');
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

function colorMarkup(colors) {
  return '<ul class="outfit-card-colors" aria-label="这套的颜色">' + colors.map(({ label, hex }) => {
    return '<li style="background:' + hex + ';color:' + textOnColor(hex) + '">' + esc(label) + '</li>';
  }).join('') + '</ul>';
}

function photoMarkup(photo) {
  return '<div class="outfit-card-art"><img src="' + esc(photo.src) + '" width="900" height="1200" alt="' + esc(photo.alt)
    + '" loading="lazy" decoding="async"></div>' + colorMarkup(photo.colors);
}

function photoFallback(target, photo) {
  const image = target.querySelector('img');
  const fallback = () => image.replaceWith(photo.items.join('、'));
  image.addEventListener('error', fallback, { once: true });
  if (image.complete && !image.naturalWidth) fallback();
}

export function bindPhoto(target) {
  const photo = cardPhotos.find(entry => entry.id === target.dataset.photo);
  target.querySelector('.outfit-card-head').insertAdjacentHTML('afterend', photoMarkup(photo));
  photoFallback(target, photo);
}

// 改过单品后没有对应照片，用单品库里最接近的款式画出来。
const DRAWN_NOTE = '绘图示意 · 近似款式';

export function showOutfit(target, look) {
  target.innerHTML = '<div class="outfit-card"><div class="outfit-card-head"><p>' + DRAWN_NOTE + '</p></div>'
    + '<div class="outfit-card-art">' + renderOutfit(look) + '</div></div>';
}

let cardCount = 0;
const rowsMarkup = rows => {
  const filled = rows.filter(([, value]) => !isBlank(value));
  return filled.length ? '<dl>' + filled.map(([label, value]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>' : '';
};

// 3 小时单的卡片：先给结论，再给两套。窄屏切换，宽屏并排。
// looks 每项为 { tab, note, photo 或 look, label, lead, rows }；label 为真时在同一行前面标“为什么适合你”。
export function renderImageCard({ title, facts = [], conclusions, looks, rows = [], more = [] }) {
  const name = 'outfit-look-' + ++cardCount;
  const tabs = looks.length > 1 ? '<div class="outfit-tabs" role="radiogroup" aria-label="切换搭配">' + looks.map((entry, index) =>
    '<label><input type="radio" name="' + name + '"' + (index ? '' : ' checked') + '>' + esc(entry.tab) + '</label>').join('') + '</div>' : '';
  const panels = looks.map(({ tab, note, photo, look, label, lead, rows: lines = [] }) => {
    // 第一套优先展示搭配师写的鞋包。没有手填栏的第二套，按自己的照片或单品列出。
    const extras = tabs && !lines.some(([, value]) => !isBlank(value))
      ? rowsMarkup([[fieldLabel('extras'), accessories(photo, look)]]) : '';
    return '<section class="outfit-look" aria-label="' + esc(tab) + '"' + (photo ? ' data-look-photo="' + esc(photo.id) + '"' : '') + '>'
      + (tabs ? '<strong class="outfit-look-title" aria-hidden="true">' + esc(tab) + '</strong>' : '')
      + (photo ? photoMarkup(photo) : '<div class="outfit-card-art">' + renderOutfit(look, { title: tab }) + '</div>' + colorMarkup(lookColors(look)))
      + '<div class="outfit-card-text"><small class="outfit-look-note">' + esc(note) + '</small>'
      + '<p class="outfit-card-lead">' + (label ? '<small>' + esc(CARD_FIELDS[0].label) + '</small> ' : '') + esc(lead) + '</p>' + rowsMarkup(lines)
      + (extras ? '<div class="outfit-look-extras">' + extras + '</div>' : '') + '</div></section>';
  }).join('');
  const text = more.filter(Boolean).map(line => '<p>' + esc(line) + '</p>').join('');
  return '<article class="outfit-card outfit-card-image"><div class="outfit-card-head"><h3>' + esc(title) + '</h3><p>'
    + esc(facts.join(' · ')) + '</p></div>' + (rowsMarkup(conclusions) && '<div class="outfit-card-verdict">' + rowsMarkup(conclusions) + '</div>')
    + tabs + panels + (rows.some(([, value]) => !isBlank(value)) ? '<div class="outfit-card-text outfit-card-shared">' + rowsMarkup(rows) + '</div>' : '')
    + (text ? '<details class="outfit-card-more"><summary>' + esc(CARD_DETAIL.label) + '</summary>' + text + '</details>' : '')
    + '</article>';
}

export function bindImageCard(target) {
  bindSaveCard(target);
  for (const panel of target.querySelectorAll('[data-look-photo]')) {
    photoFallback(panel, cardPhotos.find(photo => photo.id === panel.dataset.lookPhoto));
  }
}

const fieldLabel = id => CARD_FIELDS.find(field => field.id === id).label;
const pieces = (photo, look) => (photo ? photo.items : lookItems(look).map(item => item.text)).join('、');

// 每套图配什么话、哪些话要另列。网页和存下来的图片都用这一份。
function cardParts({ brief, sheet, imagePlan = {} }) {
  const occasion = displayValue('occasion', brief.occasion);
  const looks = [];
  for (const [look, first] of [[sheet.look, true], [imagePlan.secondLook, false]]) {
    if (!look) continue;
    const photo = matchingPhoto(brief, look);
    const place = first ? occasion : photo && displayValue('occasion', photo.occasion);
    looks.push({
      tab: [first ? '第一套' : '第二套', place].filter(Boolean).join(' · '), photo, look, pieces: pieces(photo, look),
      note: photo ? [first && borrowingNote(brief, photo), 'AI 示意图'].filter(Boolean).join(' · ') : DRAWN_NOTE,
      label: first || (Boolean(sheet.look) && !isBlank(imagePlan.secondSummary)),
      lead: first ? sheet.summary : isBlank(imagePlan.secondSummary) ? photo?.title || pieces(photo, look) : imagePlan.secondSummary,
      rows: first ? [[fieldLabel('extras'), sheet.extras]] : [],
    });
  }
  return {
    title: '你的形象卡片', facts: [occasion, ...brief.styles, ...brief.goals].slice(0, 3),
    // 两套版型各排一行。网页和保存的图片共用，保留订单里的原文。
    conclusions: IMAGE_FIELDS.map(({ label, id }) => {
      const value = imagePlan[id];
      return [label, id === 'cut' && looks.length === 2 ? value?.replace(/\s*[；;]\s*/, '\n') : value];
    }), looks,
    // 哪一套没有图，写给它的话就没处放，要单独列出来。
    rows: [...(sheet.look ? [] : [[fieldLabel('summary'), sheet.summary], [fieldLabel('extras'), sheet.extras]]),
      ...(imagePlan.secondLook ? [] : [[SECOND_SUMMARY.label, imagePlan.secondSummary]]), [fieldLabel('hairNow'), sheet.hairNow]],
    more: [
      sheet.hairNext && fieldLabel('hairNext') + '：' + sheet.hairNext, sheet.next && fieldLabel('next') + '：' + sheet.next, sheet.detail,
      ...looks.map(entry => entry.tab + '：' + entry.pieces + '。'),
    ],
  };
}

export function renderSheet(order, role) {
  if (!Number.isSafeInteger(order.endedAt) || !['customer', 'stylist'].includes(role)) return '';
  const { brief, sheet } = order;
  if (!sheet || sheetFields.some(field => sheetRequired(field, brief) && !sheet[field.id])
    || (brief.services.includes('outfit') && !sheet.look)) return '<p>未填写形象卡片</p>';
  const save = parts => role === 'customer' ? saveCardMarkup(order, parts) : '';
  const gaps = hasImagePlan(order) ? imageGaps(order.imagePlan || {}, order, true) : [];
  // 不是这一档的单，若已经写过这几项，也照样给客户看。
  if (hasImagePlan(order) ? !gaps.length : hasKeptPlan(order)) {
    const parts = cardParts(order);
    return '<section class="image-sheet">' + renderImageCard(parts) + '</section>' + save(parts);
  }
  const { look, ...card } = sheet;
  const photo = matchingPhoto(brief, look);
  const occasion = displayValue('occasion', brief.occasion);
  const note = borrowingNote(brief, photo);
  if (photo) card.detail = [card.detail, '这一套：' + photo.items.join('、') + '。'].filter(Boolean).join(' ');
  const title = photo?.title || occasion + '穿搭';
  const html = renderCard({
    title,
    facts: [occasion, note, ...brief.styles, ...brief.goals].filter(Boolean).slice(0, 3),
    badge: photo ? 'AI 示意图' : DRAWN_NOTE,
    card, look: photo ? undefined : look,
  });
  return '<section class="image-sheet"' + (photo ? ' data-photo="' + esc(photo.id) + '"' : '') + '>' + html + '</section>' + save({ ...cardParts({ brief, sheet }), title })
    // 旧版页面结束的 3 小时单没有这几项，照实说明。
    + (gaps.length ? '<p class="warning">这单还缺：' + esc(gaps.map(gap => gap.label).join('、')) + '。'
      + (role === 'customer' ? '有疑问可以在下面提交投诉（演示）。' : '') + '</p>' : '');
}
