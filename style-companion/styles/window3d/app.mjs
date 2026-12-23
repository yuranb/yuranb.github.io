import { CONFIG, seedStylists, SCENES } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES,
  STYLES, GOALS, GOODS_BUDGETS,
} from '../../service-content.mjs';
import { WINDOWS, piece, pieceStyle } from './pieces.mjs';
import { LIMITS, cardLines, fitLine, measureIn, tipLine } from './advice.mjs';

const find = selector => document.querySelector(selector);
const money = hours => '¥' + price(hours, CONFIG).paid / 100;
const occasions = OCCASIONS.slice(0, 5);
const scenes = occasions.map(o => SCENES.find(scene => scene.id === o.scene));
const SIDES = [{ id: 'f', label: '女款', gender: '女' }, { id: 'm', label: '男款', gender: '男' }];

function tabs(element, options, callback) {
  element.innerHTML = options.map(({ label, id }) =>
    `<button type="button" data-id="${id}" aria-pressed="false">${label}</button>`).join('');
  element.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (button) callback(button.dataset.id);
  });
  return id => {
    for (const button of element.children) button.setAttribute('aria-pressed', id === button.dataset.id);
  };
}
function put(element, spec) {
  const [kind, dye] = spec.split('/');
  element.style.cssText = pieceStyle(kind, dye);
  element.dataset.kind = kind;
}

// 服务：一条灯带、一条长台面，从头排到脚。
const SERVICE_PIECES = {
  analysis: 'swatches', hair: 'comb', outfit: 'blazer', shoes: 'loafer', bags: 'crescent', accessories: 'necklace',
};
find('#hourly').textContent = money(1);
find('#service-list').innerHTML = SERVICES.map(({ id, label, desc }) => `
  <article><div class="niche" aria-hidden="true">${piece(SERVICE_PIECES[id])}</div>
  <h3>${label}</h3><p>${desc}</p></article>`).join('');

// 时长：同一根挂杆，一小时挂一件，两小时一套，三小时两套。
const look = (top, bottom, bag, shoe) => piece(bottom, 'p-bottom') + piece(top, 'p-top') +
  piece(bag, 'p-bag') + piece(shoe, 'p-shoe');
const PLAN_PIECES = {
  focus: `<div class="set">${piece('bomber', 'p-solo')}</div>`,
  full: `<div class="set">${look('blazer', 'straight/navy', 'briefcase', 'loafer')}</div>`,
  image: `<div class="set">${look('cardigan', 'skirt/brown', 'crescent', 'loafer')}</div>
    <div class="set">${look('windbreaker', 'wide', 'backpack', 'runner')}</div>`,
};
find('#options').innerHTML = PLANS.map(({ id, hours, title, text }) => `
  <article class="plan-${id}"><div class="hang" aria-hidden="true">${PLAN_PIECES[id]}</div>
  <div class="ticket"><span>${hours} 小时</span><strong>${money(hours)}</strong></div>
  <h3>${title}</h3><p>${text}</p></article>`).join('');
find('#plan-note').textContent = PLAN_NOTE;
find('#steps').innerHTML = SERVICE_STEPS.map(({ title, text }) => `<li><h3>${title}</h3><p>${text}</p></li>`).join('');

// 搭配师：八扇不同陈列的小橱窗。
const DISPLAYS = [
  ['#7f93ab', piece('straight/navy', 'p-bottom') + piece('blazer', 'p-top') + piece('briefcase', 'p-bag')],
  ['#c56a3a', piece('parka', 'p-top wide-l') + piece('backpack', 'p-bag big') + piece('runner', 'p-shoe')],
  ['#7a5a41', piece('skirt/cream', 'p-bottom') + piece('bomber', 'p-top') + piece('crescent/brown', 'p-bag')],
  ['#8f3a3a', piece('cardigan', 'p-top') + piece('cardigan/sand', 'p-second')],
  ['#6d8076', piece('straight/khaki', 'p-bottom near') + piece('runner', 'p-shoe big')],
  ['#546a6c', piece('windbreaker/teal', 'p-solo') + piece('necklace', 'p-chain')],
  ['#96907f', piece('straight', 'p-bottom') + piece('cardigan/sand', 'p-top') + piece('loafer', 'p-shoe')],
  ['#5f6b45', piece('wide/olive', 'p-bottom') + piece('windbreaker/moss', 'p-top') + piece('runner', 'p-shoe')],
];
const setFilter = tabs(find('#filters'), [{ id: 'all', label: '全部' }, ...scenes], filterStylists);
function filterStylists(id) {
  setFilter(id);
  find('#list').innerHTML = seedStylists.map(({ name, area, languages, bio, sceneIds }, i) =>
    id !== 'all' && !sceneIds.includes(id) ? '' : `
    <article class="stylist">
      <div class="shopfront" style="--fabric:${DISPLAYS[i][0]}" aria-hidden="true">${DISPLAYS[i][1]}</div>
      <h3>${bio}</h3>
      <p><b>${name}</b>${scenes.filter(s => sceneIds.includes(s.id)).map(s => s.label).join('、')}<br>${area} · ${languages}</p>
    </article>`).join('');
}
filterStylists('all');

// 表单：值只留在控件里，不联网、不存储。
const form = find('#profile');
const extra = find('#extra');
function select(label, key, options, placeholder = '暂不选') {
  return `<label>${label}<select name="${key}"><option value="">${placeholder}</option>
    ${options.map(value => `<option>${value}</option>`).join('')}</select></label>`;
}
function measure(label, key, unit, note = '') {
  const [min, max] = LIMITS[key];
  return `<label>${label}（${unit}）<input type="number" name="${key}" min="${min}" max="${max}" step="any"
    inputmode="decimal" placeholder="${min}–${max}" aria-describedby="${key}-hint">
    <span class="hint" id="${key}-hint" data-note="${note}">${note}</span></label>`;
}
const GENDER_PIECES = {
  '女': piece('skirt') + piece('crescent'),
  '男': piece('straight') + piece('briefcase'),
  '其他': piece('cardigan') + piece('runner'),
};
find('#pick').innerHTML = `
  <fieldset class="fabric-tabs"><legend>在哪穿？</legend>
    ${occasions.map(({ label, scene }, i) => `<label>
      <input type="radio" name="occasion" value="${label}" ${i ? '' : 'checked'}>
      <span><em data-scene="${scene}" aria-hidden="true">${piece(WINDOWS[scene].show.top)}</em>${label}</span>
    </label>`).join('')}
  </fieldset>
  <fieldset class="gender"><legend>性别</legend>${GENDERS.map(g => `
    <label><input type="radio" name="gender" value="${g}">
      <span><em aria-hidden="true">${GENDER_PIECES[g]}</em>${g}</span></label>`).join('')}</fieldset>`;
find('#fields').innerHTML = `
  ${measure('身高', 'height', 'cm', '用来定裤长、裙长')}
  ${measure('体重', 'weight', 'kg', '只供搭配师选尺码，不作评价')}
  ${select('年龄段', 'age', AGE_RANGES)}
  ${select('最想达到的效果', 'goal', GOALS, '先看看搭配')}
  ${select('想做什么', 'service', SERVICES.map(s => s.label), '从头到脚搭一套')}
  ${select('喜欢的风格', 'style', STYLES)}
  ${select('商品预算', 'budget', GOODS_BUDGETS)}`;
extra.open = matchMedia('(min-width:951px)').matches;

// 全站共用的实物照片。文件还没到位时，卡片改用橱窗里的陈列。
let photos = null;
const photoBase = new URL('../../outfit-photos.mjs', import.meta.url);
function photoFor(occasion, side) {
  return photos?.pickPhoto(occasion.id, side) || null;
}

let current;      // 橱窗里挂着的“场合+款”
let side = null;  // 客人选定看哪一款：'f' / 'm' / null
let last = '';    // 最后改动的选填项
const scene = find('.scene');
const setScene = tabs(find('#scenes'), scenes, id => {
  form.elements.occasion.value = occasions.find(o => o.scene === id).label;
  update();
});
const setSide = tabs(find('#sides'), SIDES, id => choose(id));

// 选了“其他”的客人只换看的那套，不改性别。
function choose(id) {
  side = id;
  if (form.elements.gender.value !== '其他') form.elements.gender.value = SIDES.find(s => s.id === id).gender;
  update();
}
function display(id) {
  const shown = WINDOWS[id][side || 'show'];
  setSide(side);
  if (current === id + side) return;
  current = id + side;
  setScene(id);
  const { tint } = WINDOWS[id];
  document.documentElement.style.setProperty('--acid', tint);
  find('#sign').textContent = scenes.find(s => s.id === id).label;
  find('#look').textContent = shown.title;
  put(find('.scene .jacket'), shown.top);
  put(find('.scene .bottoms'), shown.bottom);
  put(find('.scene .bag'), shown.bag);
  for (const foot of scene.querySelectorAll('.shoe')) put(foot, shown.shoe);
  rotate(0);
}

const ensemble = shown => `<div class="ensemble" aria-hidden="true">
  ${piece(shown.bottom, 'p-bottom') + piece(shown.top, 'p-top') + piece(shown.bag, 'p-bag') + piece(shown.shoe, 'p-shoe')}</div>`;
function picture(occasion, id, alt) {
  const photo = photoFor(occasion, id);
  if (!photo) return ensemble(WINDOWS[occasion.scene][id]);
  return `<img src="${photo.src}" alt="${alt ? photo.alt : ''}" width="900" height="1200">`;
}
function chooser(occasion, other) {
  return `<div class="card-head">${occasion.label} · 形象卡</div>
    <div class="choices">${SIDES.map(({ id, label }) => `
      <button type="button" data-side="${id}"><span class="frame">${picture(occasion, id)}</span>${label}</button>`).join('')}</div>
    <h3>${other ? '两套都能穿，先看哪套？' : '先选性别，挂上你这套'}</h3>
    <p>${other ? '按喜欢的挑，看完还能换。' : '点一张图，或在表单里选。'}</p>`;
}
function outfitFor(occasion) {
  const photo = photoFor(occasion, side);
  const shown = WINDOWS[occasion.scene][side];
  return { ...(photo || shown), fit: side, skirt: photo ? /裙/.test(photo.items.join()) : /^skirt/.test(shown.bottom) };
}
function drawCard(occasion, data) {
  const outfit = outfitFor(occasion);
  const swap = SIDES.find(s => s.id !== side);
  return `<div class="card-head">${occasion.label} · 形象卡 <small>示意图</small></div>
    <div class="frame">${picture(occasion, side, true)}</div>
    <ul class="chips" aria-label="建议配色">${outfit.colors.map(({ label, hex }) =>
      `<li><i style="background:${hex}"></i>${label}</li>`).join('')}</ul>
    <h3>${outfit.title}</h3>
    ${cardLines(outfit.lines, data, last, outfit).map(line => `<p>${line}</p>`).join('')}
    ${data.gender === '其他' ? `<button type="button" class="swap" data-side="${swap.id}">换看${swap.label}</button>` : ''}`;
}

const card = find('#card');
let drawn = '';
let thumbs;
function hints() {
  for (const key of ['height', 'weight']) {
    const input = form.elements[key];
    const bad = input.validity.badInput || (input.value !== '' && measureIn(key, input.value) === null);
    const hint = find(`#${key}-hint`);
    const [min, max] = LIMITS[key];
    const text = bad ? `请填 ${min}–${max} 之间的数，或留空` : hint.dataset.note;
    if (hint.textContent !== text) hint.textContent = text;
    hint.classList.toggle('bad', bad);
    if (bad) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}
function update() {
  const data = Object.fromEntries(new FormData(form));
  const occasion = occasions.find(o => o.label === data.occasion);
  if (data.gender === '女') side = 'f';
  else if (data.gender === '男') side = 'm';
  display(occasion.scene);
  hints();
  if (thumbs !== side + !!photos) {
    // 选了性别，五个场合的小图也一起换成那一款。
    thumbs = side + !!photos;
    for (const em of form.querySelectorAll('[data-scene]')) {
      const place = occasions.find(o => o.scene === em.dataset.scene);
      const photo = side && photoFor(place, side);
      em.innerHTML = photo ? `<img src="${photo.src}" alt="">` : piece(WINDOWS[place.scene][side || 'show'].top);
    }
  }
  const html = side ? drawCard(occasion, data) : chooser(occasion, data.gender === '其他');
  if (html !== drawn) {
    // 重画会移除原来的按钮，把键盘焦点留在卡片上。
    const focused = card.contains(document.activeElement);
    card.innerHTML = drawn = html;
    if (focused) card.focus({ preventScroll: true });
  }
  const outfit = side && outfitFor(occasion);
  const added = outfit ? [fitLine(data, outfit), tipLine(data, last, outfit.fit)].filter(Boolean) : [];
  const weight = measureIn('weight', data.weight) !== null;
  const text = !side ? (data.gender ? '挑一套，卡片就挂上。' : '还差性别，选好就能看到卡片。')
    : added.length ? `卡片已写上：${added.at(last === 'height' || last === 'age' ? 0 : -1)}`
      : `已换成${occasion.label}${SIDES.find(s => s.id === side).label}。`;
  const message = text + (weight && last === 'weight' ? ' 体重已记下，卡片不会显示。' : '');
  if (find('#feedback').textContent !== message) find('#feedback').textContent = message;
}
form.addEventListener('change', ({ target }) => {
  if (target.name === 'gender' && target.value === '其他') side = null;
  if (target.closest('#fields')) last = target.name;
  update();
});
// 边输入边更新，停下来再写进卡片，免得读屏逐个数字播报。
let typing;
form.addEventListener('input', ({ target }) => {
  if (target.type !== 'number') return;
  last = target.name;
  clearTimeout(typing);
  typing = setTimeout(update, 450);
});
card.addEventListener('click', ({ target }) => {
  const button = target.closest('[data-side]');
  if (button) choose(button.dataset.side);
});
// 照片加载失败时不留破图，换成空衣架，文字照常。
card.addEventListener('error', ({ target }) => {
  if (target.tagName !== 'IMG') return;
  const blank = document.createElement('div');
  blank.className = 'blank';
  blank.textContent = '图片没加载出来，先看文字';
  target.replaceWith(blank);
}, true);
find('#pick').addEventListener('error', ({ target }) => {
  const em = target.closest('[data-scene]');
  if (em) em.innerHTML = piece(WINDOWS[em.dataset.scene][side || 'show'].top);
}, true);
form.addEventListener('submit', event => {
  event.preventDefault();
  update();
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'center' });
});
find('#match').addEventListener('click', () =>
  filterStylists(occasions.find(o => o.label === form.elements.occasion.value).scene));

// 转动：拖动时停下，松手慢慢回正，再接着转。
const pause = find('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let automatic = !reduced.matches && !(navigator.hardwareConcurrency <= 4);
let visible = false;
let angle = 0;
let drag = null;
function motion() {
  scene.classList.toggle('running', automatic && visible && !drag?.active && !document.hidden);
  pause.setAttribute('aria-label', automatic ? '暂停转动' : '自动转动');
  pause.classList.toggle('paused', !automatic);
}
pause.addEventListener('click', () => { automatic = !automatic; motion(); });
reduced.addEventListener('change', () => { automatic = !reduced.matches; motion(); });
document.addEventListener('visibilitychange', motion);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; motion(); }).observe(scene);
function rotate(value) {
  angle = Math.max(-13, Math.min(13, value));
  scene.style.setProperty('--angle', angle + 'deg');
  scene.style.setProperty('--glow', (50 + angle * .7) + '%');
}
scene.addEventListener('pointerdown', event => {
  if (event.target.closest('button') || event.button !== 0 || !event.isPrimary) return;
  drag = { x: event.clientX, y: event.clientY, id: event.pointerId, active: false };
});
scene.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const dx = event.clientX - drag.x;
  if (!drag.active) {
    // 横移超过 10px 并且大于纵移才算拖动，斜着滑页面不受影响。
    if (Math.abs(dx) <= 10 || Math.abs(dx) <= Math.abs(event.clientY - drag.y)) return;
    Object.assign(drag, { active: true, x: event.clientX, start: angle });
    scene.setPointerCapture(event.pointerId);
    scene.classList.add('dragging');
    motion();
  }
  rotate(drag.start + (event.clientX - drag.x) * 60 / scene.clientWidth);
});
function release(event) {
  if (drag?.id !== event.pointerId) return;
  const { active } = drag;
  drag = null;
  scene.classList.remove('dragging');
  if (active) rotate(0);
  motion();
}
for (const type of ['pointerup', 'pointercancel']) addEventListener(type, release);
// 触屏会先把指针交给被按住的子元素，转交时子元素也会冒泡这个事件，不能当成松手。
scene.addEventListener('lostpointercapture', event => { if (event.target === scene) release(event); });
scene.addEventListener('keydown', event => {
  if (event.target !== scene || !['ArrowRight', 'ArrowLeft', 'Home'].includes(event.key)) return;
  event.preventDefault();
  automatic = false;
  motion();
  rotate(event.key === 'Home' ? 0 : angle + (event.key === 'ArrowRight' ? 5 : -5));
});
motion();
update();

import(photoBase.href).then(module => { photos = module; update(); }, () => {});
