import { patch } from './patches.mjs';
import { CONFIG, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  OCCASIONS,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOODS_BUDGETS,
  GOALS,
} from '../../service-content.mjs';
import { renderLook } from './outfits.mjs';

const $ = (selector) => document.querySelector(selector);
const money = (hours) => '¥' + price(hours, CONFIG).paid / 100;
const scenes = OCCASIONS.filter((o) =>
  ['daily', 'commute', 'travel', 'newyear', 'date'].includes(o.id),
);
$('.hourly').textContent = money(1);
const toggle = $('.ticker button');
toggle.addEventListener('click', () => {
  const stopped = $('.ticker').classList.toggle('paused');
  toggle.textContent = stopped ? '▶' : 'Ⅱ';
  toggle.setAttribute('aria-label', stopped ? '播放商圈字带' : '暂停商圈字带');
});
const band = '<span>' + CONFIG.areas.map((area) => area + ' <i>✳</i> ').join('') + '</span>';
$('.ticker div').innerHTML = band.repeat(4);
$('#services').innerHTML = SERVICES.map(
  ({ id, label, desc }) =>
    `<article class="service-item">${patch(id)}<h3>${label}</h3><p>${desc}</p></article>`,
).join('');
$('#plans').innerHTML = PLANS.map(
  ({ hours, title, text }) =>
    `<article class="plan"><small>${hours} 小时</small><div class="plan-price">${money(hours)}</div><h3>${title}</h3><p>${text}</p></article>`,
).join('');
$('#plan-note').textContent = PLAN_NOTE;
$('#steps').innerHTML = SERVICE_STEPS.map(
  ({ title, text }, i) =>
    `<article class="step"><b>0${i + 1}</b><h3>${title}</h3><p>${text}</p></article>`,
).join('');

const palettes = [
  '#c3ff29',
  '#80caff',
  '#ff9976',
  '#d9c6ff',
  '#ffd541',
  '#ffaddd',
  '#89ead2',
  '#b4c8fc',
];
const marks = ['✳', '❋', '✹', '✿', '✦', '✸', '✤', '★'];
const filters = [{ scene: '', label: '全部' }, ...scenes];
$('#filters').innerHTML = filters
  .map(
    ({ scene, label }) =>
      `<button type="button" data-scene="${scene}">${scene === 'commute' ? '通勤' : label}</button>`,
  )
  .join('');
function filter(scene) {
  for (const button of $('#filters').children)
    button.setAttribute('aria-pressed', button.dataset.scene === scene);
  const crew = seedStylists.filter((s) => !scene || s.sceneIds.includes(scene));
  $('#crew-count').textContent = '符合场合的搭配师 · ' + crew.length + ' 位';
  $('#stylists').innerHTML = crew
    .map((person) => {
      const i = seedStylists.indexOf(person);
      const occasion = scenes.find((o) => o.scene === (scene || person.sceneIds[0]));
      return `<article class="stylist" style="--accent:${palettes[i]}">
      <div class="stylist-heading"><strong>${person.name}</strong><span aria-hidden="true">${marks[i]}</span></div>
      <div class="stylist-body"><small>${person.styles} / 适合谁</small><h3>${person.bio}</h3>
      <p>${person.area}<br>${person.languages}<br>商品预算 ${person.budget}</p>
      <a href="#lab" data-id="${occasion.id}">试搭 · ${occasion.label} ↘</a></div>
    </article>`;
    })
    .join('');
}
filter('');
$('#filters').addEventListener('click', (event) => {
  if (event.target.matches('button')) filter(event.target.dataset.scene);
});

const form = $('#profile');
const choice = (title, name, options, multiple = false) =>
  `<fieldset><legend>${title}</legend><div class="chips">${options
    .map(
      (o) =>
        `<label><input type="${multiple ? 'checkbox' : 'radio'}" name="${name}" value="${o.id || o}" ${name === 'occasion' ? 'required' : ''}><span>${o.label || o}</span></label>`,
    )
    .join('')}</div></fieldset>`;
function dropdown(title, name, options) {
  return `<label><span class="field-label">${title}</span><select name="${name}"><option value="">先不选</option>${options.map((s) => `<option>${s}</option>`).join('')}</select></label>`;
}
$('#fields').innerHTML =
  choice('去哪儿？ *', 'occasion', scenes) +
  choice('想做什么？（可多选）', 'services', SERVICES, true) +
  '<div class="inputs">' +
  dropdown('性别', 'gender', GENDERS) +
  dropdown('喜欢的风格', 'style', STYLES) +
  '</div>' +
  dropdown('买衣服的预算（不含服务费）', 'budget', GOODS_BUDGETS) +
  '<details><summary>年龄段、身高、体重和穿搭目标</summary>' +
  dropdown('年龄段', 'age', AGE_RANGES) +
  '<div class="inputs">' +
  '<label><span class="field-label">身高 / cm</span><input type="number" inputmode="decimal" name="height" min="1" step="any" placeholder="选填"></label>' +
  '<label><span class="field-label">体重 / kg</span><input type="number" inputmode="decimal" name="weight" min="1" step="any" placeholder="选填"></label></div>' +
  choice('想穿出什么感觉？', 'goal', GOALS) +
  '</details>';
form.addEventListener(
  'invalid',
  (event) => {
    const extra = event.target.closest('details');
    if (extra) extra.open = true;
  },
  true,
);
const card = $('#look-card');
let currentLook;
function refresh() {
  const data = new FormData(form);
  const scene = scenes.find((o) => o.id === data.get('occasion'));
  $('#feedback').textContent = scene
    ? scene.label +
      '配色' +
      (data.has('services') ? ' · 已选 ' + data.getAll('services').length + ' 项服务' : '')
    : '先选今天的场合';
  const markup = renderLook(scene || scenes[0], data, !scene);
  if (currentLook !== markup) {
    card.innerHTML = markup;
    currentLook = markup;
    $('#mini').replaceChildren(card.querySelector('.swatches').cloneNode(true));
  }
}
refresh();
form.addEventListener('input', refresh);
$('#stylists').addEventListener('click', (e) => {
  const link = e.target.closest('[data-id]');
  if (!link) return;
  form.elements.occasion.value = link.dataset.id;
  refresh();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  refresh();
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'center' });
});
