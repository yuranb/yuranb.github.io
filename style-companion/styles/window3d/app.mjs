import { CONFIG, seedStylists, SCENES } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES,
  STYLES, GOALS, GOODS_BUDGETS,
} from '../../service-content.mjs';
import { drawCard } from './flatlay.mjs';

const find = selector => document.querySelector(selector);
const num = n => String(n).padStart(2, '0');
const money = hours => '¥' + price(hours, CONFIG).paid / 100;
const scenes = OCCASIONS.slice(0, 5).map(occasion =>
  SCENES.find(scene => scene.id === occasion.scene));
const collections = [
  ['轻盈防风衣', '#d5ff55', 6],
  ['直身西装', '#b1cefa', 8],
  ['机能外套', '#ff9042', 6],
  ['针织开衫', '#ff7878', 8],
  ['翻领皮衣', '#ffcc8b', 8],
];

function sprite(index) {
  return `background-position:${index % 3 * 50}% ${Math.floor(index / 3) * 50}%`;
}

function tabs(element, options, callback) {
  element.innerHTML = options.map(({label, id}) =>
    `<button type="button" data-id="${id}" aria-pressed="false">${label}</button>`).join('');
  const set = id => {
    for (const button of element.children) button.setAttribute('aria-pressed', id === button.dataset.id);
  };
  element.addEventListener('click', event => {
    if (event.target.matches('button')) callback(event.target.dataset.id);
  });
  return set;
}

find('#hourly').textContent = money(1);
find('#service-list').innerHTML = SERVICES.map(({label, desc}, i) => `
  <article><span>${num(i+1)}</span><div><h3>${label}</h3><p>${desc}</p></div></article>`).join('');
find('#options').innerHTML = PLANS.map(({hours, title, text}) => `
  <article><span>${hours} 小时</span><strong>${money(hours)}</strong>
  <h3>${title}</h3><p>${text}</p></article>`).join('');
find('#plan-note').textContent = PLAN_NOTE;
find('#steps').innerHTML = SERVICE_STEPS.map(({title, text}, i) => `
  <li><span>${num(i+1)}</span><h3>${title}</h3><p>${text}</p></li>`).join('');

const swatches = ['#bcc9d4','#d1dd98','#bc9483','#d9bbbb','#baccc4','#e8ae96','#cccac1','#e1c6a2'];
const setFilter = tabs(find('#filters'), [{id:'all', label:'全部'}, ...scenes], filterStylists);
function filterStylists(id) {
  setFilter(id);
  find('#list').innerHTML = seedStylists.map(({name, area, languages, bio, sceneIds}, i) =>
    id !== 'all' && !sceneIds.includes(id) ? '' : `
    <article class="stylist">
      <div class="sample" style="--fabric:${swatches[i]}">
        <i class="piece" style="${sprite([1,2,4,3,6,7,5,0][i])}"></i>
      </div>
      <div><h3>${bio}</h3><p><b>${name}</b>${area} · ${languages}</p></div>
    </article>`).join('');
}
filterStylists('all');

// Form values remain in the controls. No network or persistent storage.
const form = find('#profile');
function select(label, key, options, placeholder = '暂不选') {
  return `<label>${label}<select name="${key}">${placeholder ? `<option value="">${placeholder}</option>` : ''}
    ${options.map(value => `<option>${value}</option>`).join('')}</select></label>`;
}
function measure(label, key, unit, max) {
  return `<label>${label}（${unit}）<input type="number" name="${key}" min="1" max="${max}" step="0.1"
    inputmode="decimal" placeholder="可不填"></label>`;
}
find('#fields').innerHTML = `
  <fieldset class="fabric-tabs"><legend>在哪穿？</legend>
    ${scenes.map(({label}, i) => `<label>
      <input type="radio" name="occasion" value="${OCCASIONS[i].label}" ${i ? '' : 'checked'}>
      <span><i class="piece" style="${sprite(i)}"></i>${label}</span>
    </label>`).join('')}
  </fieldset>
  <fieldset class="gender"><legend>性别</legend>${GENDERS.map(g => `
    <label><input type="radio" name="gender" value="${g}"><span>${g}</span></label>`).join('')}</fieldset>
  ${select('年龄段','age', AGE_RANGES)}
  ${select('想做什么','service', SERVICES.map(s => s.label), '从头到脚搭一套')}
  ${select('最想达到的效果','goal', GOALS,'先看看搭配')}
  ${measure('身高','height','cm',300)}
  ${measure('体重','weight','kg',700)}
  ${select('喜欢的风格','style', STYLES)}
  ${select('商品预算','budget', GOODS_BUDGETS)}`;

const scene = find('.scene');
const setScene = tabs(find('#scenes'), scenes, id => {
  form.elements.occasion.value = OCCASIONS.find(o => o.scene === id).label;
  update();
});
let current;
function display(id) {
  const i = scenes.findIndex(s => s.id === id);
  const [garment, tint, shoe] = collections[i];
  current = id;
  setScene(id);
  find('#serial').textContent = num(i+1);
  find('#look').textContent = `LOOK ${num(i+1)}　/　${garment}`;
  scene.style.setProperty('--tint',tint);
  find('.jacket').style.cssText = sprite(i);
  for (const foot of scene.querySelectorAll('.shoe')) foot.style.cssText = sprite(shoe);
  resetAngle();
}
function update() {
  const data = Object.fromEntries(new FormData(form));
  const occasion = OCCASIONS.find(o => o.label === data.occasion);
  const id = occasion.scene || 'weekend';
  if (id !== current) display(id);
  const details = [data.occasion, data.service || '从头到脚搭一套', data.gender, data.age,
    data.height && data.height + ' cm', data.weight && data.weight + ' kg', data.style, data.budget, data.goal];
  find('#feedback').textContent = details.filter(Boolean).join(' · ');
  find('#card').innerHTML = drawCard(occasion, data, scenes.findIndex(s => s.id === id));
}
form.addEventListener('input', update);
form.addEventListener('submit', e => {
  e.preventDefault();
  update();
  find('#card').focus({preventScroll:true});
  find('#card').scrollIntoView({block:'center'});
});
find('#match').addEventListener('click', () => filterStylists(current));

// Pause at the current animation time when dragging or leaving the viewport.
const pause = find('#motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let automatic = !reduced.matches && !(navigator.hardwareConcurrency <= 4);
let visible = false;
let angle = 0;
let drag = null;
function motion() {
  scene.classList.toggle('running', automatic && visible && !document.hidden);
  pause.setAttribute('aria-label', automatic ? '暂停转动' : '自动转动');
  pause.classList.toggle('paused', !automatic);
}
pause.addEventListener('click', () => { automatic = !automatic; motion(); });
reduced.addEventListener('change', () => { automatic = !reduced.matches; motion(); });
document.addEventListener('visibilitychange', motion);
new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; motion(); }).observe(scene);
function rotate(value) {
  angle = Math.max(-32, Math.min(32, value));
  scene.style.setProperty('--angle', angle + 'deg');
  scene.style.setProperty('--glow', (50 + angle * .38) + '%');
}
function resetAngle() {
  rotate(0);
  const orbit = find('.stage').getAnimations()[0];
  if (orbit) orbit.currentTime = 5500;
}
scene.addEventListener('pointerdown', e => {
  if (e.target.closest('button') || e.button !== 0 || !e.isPrimary) return;
  drag = { x:e.clientX, start:angle, id:e.pointerId };
  scene.setPointerCapture(e.pointerId);
});
scene.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  if (Math.abs(e.clientX - drag.x) > 3) {
    automatic = false;
    motion();
  }
  rotate(drag.start + (e.clientX - drag.x) * 100 / scene.clientWidth);
});
scene.addEventListener('lostpointercapture', () => { drag = null; });
scene.addEventListener('keydown', e => {
  if (e.target !== scene || !['ArrowRight','ArrowLeft','Home'].includes(e.key)) return;
  e.preventDefault();
  automatic = false;
  motion();
  if (e.key === 'Home') resetAngle();
  else rotate(angle + (e.key === 'ArrowRight' ? 6 : -6));
});
motion();
update();
