// 填形象卡片时由程序写的字：一键示例、点照片、换单品后跟着改的理由、颜色和版型。
// 每一格单独记着“这是程序写的”。搭配师一动过就划掉，以后换图也不再改它。不靠比较文字来猜。
import { conclusionsFor, exampleImagePlan, exampleSheet, matchingPhoto, outfitCopy } from './brief.mjs';
import { isRestoring } from './drafts.mjs';
import { COLORS, SLOTS, lookProblem } from './outfit-library.mjs';
import { sessionStore } from './plan-choice.mjs';
import { IMAGE_FIELDS, SECOND_SUMMARY } from './service-content.mjs';

// 两套共用一份选图和改单品，字段名靠前缀区分。copy 是选图时顺手填好的文字。
export const OUTFITS = {
  look: { prefix: '', copy: { summary: 'summary', extras: 'extras', detail: 'detail' } },
  secondLook: { prefix: 'second-', copy: { summary: SECOND_SUMMARY.id } },
};
const FILL_STORAGE_KEY = 'style-companion-filled';

export function selectedLook(form, key) {
  const { prefix } = OUTFITS[key];
  const look = {};
  for (const slot of SLOTS) {
    const item = form.elements[prefix + slot].value;
    if (item) look[slot] = [item, form.elements[prefix + slot + 'Color'].value];
  }
  return Object.keys(look).length ? look : undefined;
}

// 选齐了才算一套，只选了几件的不拿来写结论。
export function wholeLook(form, key) {
  const look = selectedLook(form, key);
  return look && !lookProblem(look) ? look : undefined;
}

export function setValue(input, value) {
  if (input.value === value) return;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function writeLook(form, key, look) {
  const { prefix } = OUTFITS[key];
  for (const slot of SLOTS) {
    const [item, color] = look[slot] || ['', Object.keys(COLORS)[0]];
    setValue(form.elements[prefix + slot], item);
    setValue(form.elements[prefix + slot + 'Color'], color);
  }
}

// 记录只在这个标签页里，暂存或刷新后还认得；订单里不存，旧页面不认识多出来的字段。
let records;
function loadRecords() {
  if (records) return records;
  try {
    records = JSON.parse(sessionStore().getItem(FILL_STORAGE_KEY));
  } catch { /* 读不出来就当都是搭配师写的，不去改。 */ }
  if (!records || typeof records !== 'object' || Array.isArray(records)) records = {};
  return records;
}
function saveRecords() {
  try {
    sessionStore().setItem(FILL_STORAGE_KEY, JSON.stringify(records));
  } catch { /* 存不下时，刷新后这些字就当成搭配师写的。 */ }
}

export function sheetFiller(form, { id, brief, image }) {
  const all = loadRecords();
  if (!Object.hasOwn(all, id) || !all[id] || typeof all[id] !== 'object') all[id] = {};
  const written = all[id];
  let writing = false;
  const value = name => form.elements[name].value;
  // 另一个标签页改过、存下的内容对不上记录，也不算程序写的。
  const owns = name => Object.hasOwn(written, name) && written[name] === value(name);
  const write = (name, text = '') => {
    writing = true;
    try {
      setValue(form.elements[name], text);
    } finally {
      writing = false;
    }
    written[name] = text;
    saveRecords();
  };
  form.addEventListener('input', event => {
    if (writing || isRestoring() || !Object.hasOwn(written, event.target.name)) return;
    delete written[event.target.name];
    saveRecords();
  });

  // 换了哪一套，程序写的字跟着换。点照片时顺手填上空着的。
  function follow(key, picked = false) {
    const look = wholeLook(form, key);
    if (!look) return;
    const second = key === 'secondLook';
    const text = outfitCopy(brief, look, second);
    for (const [from, to] of Object.entries(OUTFITS[key].copy)) {
      if (owns(to) || (picked && !value(to))) write(to, text[from]);
    }
    if (!second && text.hairNow && owns('hairNow')) write('hairNow', text.hairNow);
    const looks = image ? ['look', 'secondLook'].map(name => wholeLook(form, name)) : [];
    if (!looks.length || looks.includes(undefined)) return;
    for (const [name, line] of Object.entries(conclusionsFor(brief, ...looks))) {
      if (owns(name)) write(name, line);
    }
  }

  // 一键示例：空着的才填。某一套只选了几件时，靠它才能写的先空着，选齐后由 follow 补上。
  // 返回还没选齐的那几套。
  function example() {
    if (!selectedLook(form, 'look')) writeLook(form, 'look', exampleSheet(brief).look);
    if (image && !selectedLook(form, 'secondLook')) {
      writeLook(form, 'secondLook', exampleImagePlan(brief, wholeLook(form, 'look')).secondLook);
    }
    const hair = exampleSheet(brief, matchingPhoto(brief, selectedLook(form, 'look'))?.id).hairNow;
    if (hair && !value('hairNow')) write('hairNow', hair);
    const keys = image ? ['look', 'secondLook'] : ['look'];
    const names = [...keys.flatMap(key => Object.values(OUTFITS[key].copy)), ...(image ? IMAGE_FIELDS.map(field => field.id) : [])];
    for (const name of names) if (!value(name)) write(name);
    for (const key of keys) follow(key);
    return keys.filter(key => !wholeLook(form, key));
  }

  return { follow, example };
}
