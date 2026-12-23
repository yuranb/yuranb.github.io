// 填形象卡片时由程序写的字：一键示例、点照片、换单品后跟着改的理由、颜色和版型。
// 每一格单独记着是不是程序写的。搭配师一动过就算手写，换图时不改它，只提示核对。
import { conclusionsFor, exampleImagePlan, exampleSheet, matchingPhoto, outfitCopy } from './brief.mjs';
import { isRestoring } from './drafts.mjs';
import { COLORS, SLOTS, lookProblem } from './outfit-library.mjs';
import { IMAGE_FIELDS, SECOND_SUMMARY } from './service-content.mjs';

// 两套共用一份选图和改单品，字段名靠前缀区分。copy 是选图时顺手填好的文字。
export const OUTFITS = {
  look: { prefix: '', copy: { summary: 'summary', extras: 'extras', detail: 'detail' } },
  secondLook: { prefix: 'second-', copy: { summary: SECOND_SUMMARY.id } },
};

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

// 记录跟着草稿存在订单最外层的 filled，暂存时才写。旧页面不认识它但会原样留着，
// 所以连同当时的草稿一起记：草稿被别处改过就对不上，全部当手写。
const stamp = ({ sheet, imagePlan }) => JSON.stringify([sheet ?? null, imagePlan ?? null]);

export function savedMarks(order) {
  const { filled } = order;
  const fits = filled && Array.isArray(filled.auto) && filled.base && typeof filled.base === 'object' && filled.draft === stamp(order);
  return fits ? { auto: filled.auto, base: filled.base } : { auto: [], base: {} };
}

// show 收到要核对的格子名：文字是手写或来源不明的，而它说的那套已经换了。
export function sheetFiller(form, { order, image, show = () => {} }) {
  const { brief } = order;
  let writing = false;
  const value = name => form.elements[name].value;
  // auto 是程序写的格子，base 是其余格子写下时对着哪一套。放在表单上，异步重画时跟草稿一起恢复。
  const marks = () => JSON.parse(form.dataset.filled);
  const keep = next => { form.dataset.filled = JSON.stringify(next); };
  const owns = name => marks().auto.includes(name);

  // 这一格说的是哪套搭配。还没选好时不知道，返回 undefined。
  function about(name) {
    const looks = ['look', 'secondLook'].map(key => form.elements[OUTFITS[key].prefix + 'top'] && selectedLook(form, key));
    if (looks.some(look => look && lookProblem(look))) return undefined;
    if (IMAGE_FIELDS.some(field => field.id === name)) return image && !(looks[0] && looks[1]) ? undefined : JSON.stringify(looks.map(look => look ?? null));
    // 发型只看男装还是女装。
    if (name === 'hairNow') return matchingPhoto(brief, looks[0])?.gender;
    const look = looks[name === SECOND_SUMMARY.id ? 1 : 0];
    return look && JSON.stringify(look);
  }

  const checked = [...Object.values(OUTFITS.look.copy), 'hairNow', SECOND_SUMMARY.id, ...IMAGE_FIELDS.map(field => field.id)]
    .filter(name => form.elements[name]);

  // 找出要核对的格子。第一次选好搭配不算换。
  function check() {
    const next = marks();
    const stale = checked.filter(name => {
      if (next.auto.includes(name) || !value(name)) {
        delete next.base[name];
        return false;
      }
      const now = about(name);
      if (now === undefined) return false;
      next.base[name] ??= now;
      return next.base[name] !== now;
    });
    keep(next);
    show(stale);
    return stale;
  }

  const write = (name, text = '') => {
    writing = true;
    try {
      setValue(form.elements[name], text);
    } finally {
      writing = false;
    }
    const next = marks();
    keep({ ...next, auto: [...new Set([...next.auto, name])] });
  };

  form.addEventListener('input', event => {
    if (writing) return;
    const { name } = event.target;
    if (!isRestoring() && checked.includes(name)) {
      const next = marks();
      delete next.base[name];
      keep({ ...next, auto: next.auto.filter(entry => entry !== name) });
    }
    if (checked.includes(name)) check();
  });

  // 换了哪一套，程序写的字跟着换。点照片时顺手填上空着的。
  function follow(key, picked = false) {
    const look = wholeLook(form, key);
    if (look) {
      const second = key === 'secondLook';
      const text = outfitCopy(brief, look, second);
      for (const [from, to] of Object.entries(OUTFITS[key].copy)) {
        if (owns(to) || (picked && !value(to))) write(to, text[from]);
      }
      if (!second && text.hairNow && owns('hairNow')) write('hairNow', text.hairNow);
      const looks = image ? ['look', 'secondLook'].map(name => wholeLook(form, name)) : [undefined];
      if (!looks.includes(undefined)) {
        for (const [name, line] of Object.entries(conclusionsFor(brief, ...looks))) if (owns(name)) write(name, line);
      }
    }
    check();
  }

  const keys = image ? ['look', 'secondLook'] : ['look'];
  // 还没选好的那几套。
  const partial = () => keys.filter(key => !wholeLook(form, key));

  // 一键示例：空着的才填。某一套只选了几件时，靠它才能写的先空着，选好后由 follow 补上。
  function example() {
    if (!selectedLook(form, 'look')) writeLook(form, 'look', exampleSheet(brief).look);
    if (image && !selectedLook(form, 'secondLook')) {
      writeLook(form, 'secondLook', exampleImagePlan(brief, wholeLook(form, 'look')).secondLook);
    }
    const hair = exampleSheet(brief, matchingPhoto(brief, selectedLook(form, 'look'))?.id).hairNow;
    if (hair && !value('hairNow')) write('hairNow', hair);
    const names = [...keys.flatMap(key => Object.values(OUTFITS[key].copy)), ...(image ? IMAGE_FIELDS.map(field => field.id) : [])];
    for (const name of names) if (!value(name)) write(name);
    for (const key of keys) follow(key);
    return partial();
  }

  // 和这次要存的草稿配成一份。没核对的也记下，重开后还会提示。
  function record(card) {
    const stale = check();
    const { auto, base } = marks();
    if (!auto.length && !stale.length) return undefined;
    return { auto, base: Object.fromEntries(stale.map(name => [name, base[name]])), draft: stamp(card) };
  }

  keep(savedMarks(order));
  check();
  return { follow, example, partial, record };
}
