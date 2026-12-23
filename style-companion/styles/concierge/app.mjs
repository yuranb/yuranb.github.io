// 页面交互。资料只在内存里，刷新即清空。
import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import {
  OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE,
  GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS,
} from '../../service-content.mjs';
import { HEAD_TO_TOE_SRC } from '../../outfit-photos.mjs';
import {
  EMPTY_PROFILE, GUARANTEES, KEY_TAGS,
  buildCard, formatYuan, hourlyYuan, planPriceYuan, readMeasure, recommendPlan,
} from './card-engine.mjs';
import { renderKeyFabric } from './key-tags.mjs';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const profile = { ...EMPTY_PROFILE, services: [] };
const rate = formatYuan(hourlyYuan(CONFIG));

// ---------- 照片缺失时换成文字占位 ----------
function markMissing(img) {
  const frame = img.closest('.photo');
  if (!frame || frame.classList.contains('is-missing')) return;
  const note = document.createElement('span');
  note.className = 'photo-note';
  note.setAttribute('aria-hidden', 'true');
  note.textContent = img.alt.replace(/^平铺(搭配|总览)图，/, '照片没加载出来。这里是：');
  frame.append(note);
  frame.classList.add('is-missing');
}
document.addEventListener('error', event => {
  if (event.target instanceof HTMLImageElement) markMissing(event.target);
}, true);
document.querySelectorAll('.photo img').forEach(img => {
  if (img.getAttribute('src') && img.complete && !img.naturalWidth) markMissing(img);
});

// ---------- 静态内容 ----------
$('fob-rate').textContent = `${rate}/小时`;
$('fob-title').textContent = `青铜行李牌，每小时 ${hourlyYuan(CONFIG)} 元，广州公共商场`;
$('hero-areas').textContent = CONFIG.areas.join('　');
$('unit-price').textContent = rate;
$('overview-photo').src = HEAD_TO_TOE_SRC;
$('service-list').innerHTML = SERVICES.map(s => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.desc)}</dd></div>`).join('');
$('plan-list').innerHTML = PLANS.map(plan => `
  <li>
    <span class="plan-hours">${plan.hours} 小时</span>
    <span class="plan-title">${esc(plan.title)}</span>
    <span class="plan-dots" aria-hidden="true"></span>
    <strong class="plan-price">${formatYuan(planPriceYuan(plan.hours, CONFIG))}</strong>
    <span class="plan-text">${esc(plan.text)}</span>
  </li>`).join('');
$('plan-note').textContent = PLAN_NOTE;
$('steps').innerHTML = SERVICE_STEPS.map((step, i) => `
  <li><span class="step-no" aria-hidden="true">${i + 1}</span><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p></li>`).join('');
$('promise-list').innerHTML = GUARANTEES.map(g => `<li><h3>${esc(g.title)}</h3><p>${esc(g.text)}</p></li>`).join('');

// ---------- 登记单 ----------
const FIELDS = {
  occasion: OCCASIONS.map(o => [o.id, o.label]),
  gender: GENDERS.map(v => [v, v]),
  ageRange: AGE_RANGES.map(v => [v, v]),
  services: SERVICES.map(s => [s.id, s.label]),
  style: STYLES.map(v => [v, v]),
  budget: GOODS_BUDGETS.map(v => [v, v]),
};
const isPicked = (field, value) => (field === 'services' ? profile.services.includes(value) : profile[field] === value);

// 按钮只建一次，之后只改 aria-pressed，键盘焦点不会丢。
function syncChips() {
  document.querySelectorAll('[data-field]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(isPicked(btn.dataset.field, btn.dataset.value)));
  });
}

for (const [field, options] of Object.entries(FIELDS)) {
  $(`field-${field}`).innerHTML = options.map(([value, label]) =>
    `<button type="button" class="chip" data-field="${field}" data-value="${esc(value)}" aria-pressed="false">${esc(label)}</button>`).join('');
}

function pick(field, value) {
  if (field === 'services') {
    profile.services = profile.services.includes(value)
      ? profile.services.filter(id => id !== value)
      : [...profile.services, value];
  } else {
    profile[field] = profile[field] === value ? '' : value;
    if (field === 'gender') profile.view = '';
  }
  update();
}

const photoFrame = (photo, cls = '') =>
  `<div class="photo ${cls}"><img src="${esc(photo.src)}" width="900" height="1200" alt="${esc(photo.alt)}"></div>`;

let shownKey = '';
const AI_NOTE = '<p class="look-ai">AI 生成的穿搭示意图，非在售商品</p>';

function renderCard(card) {
  const box = $('look-card');
  const key = card.status === 'ready' ? `${profile.occasion}-${card.view}-${card.canSwitch}` : `${card.status}-${profile.occasion}`;
  const changed = key !== shownKey;
  shownKey = key;

  if (card.status === 'ready') {
    // 同一套图只换字，不重载照片，也不重播动画。
    if (changed) {
      box.innerHTML = `
        ${photoFrame(card.photo, 'look-photo')}
        ${AI_NOTE}
        <h3 class="look-title">${esc(card.photo.title)}</h3>
        ${card.borrowed ? `<p class="look-borrowed">${esc(card.borrowed)}</p>` : ''}
        <ul class="look-colors" aria-label="三个主色">${card.colors.map(c =>
          `<li><span style="background:${esc(c.hex)}" aria-hidden="true"></span>${esc(c.label)}</li>`).join('')}</ul>
        <ul class="look-lines"></ul>
        ${card.canSwitch ? '<button type="button" class="btn btn-ink" data-view="">换另一套看看</button>' : ''}`;
      const other = box.querySelector('[data-view]');
      if (other) other.dataset.view = card.view === 'f' ? 'm' : 'f';
    }
    box.querySelector('.look-lines').innerHTML = card.lines.map(line => `<li>${esc(line)}</li>`).join('');
  } else if (card.status === 'choose' && changed) {
    box.innerHTML = `
      <h3 class="look-title">两套都行，你想看哪一套？</h3>
      <div class="look-choose">${card.options.map(o => `
        <button type="button" data-view="${o.view}">${photoFrame(o.photo)}<span>${esc(o.photo.title)}</span></button>`).join('')}</div>
      ${AI_NOTE}`;
  } else if (changed) {
    const ask = card.status === 'occasion' ? '先选一个场合' : '还差性别，选好就出卡';
    box.innerHTML = `
      <div class="photo look-photo look-waiting"><img src="${esc(HEAD_TO_TOE_SRC)}" width="900" height="1200" alt="平铺总览图，从帽子、外套到鞋和包"></div>
      ${AI_NOTE}
      <h3 class="look-title">${ask}</h3>
      <p class="look-borrowed">这张是从头到脚的总览，选好后会换成你的一套。</p>`;
  }

  if (changed) {
    box.classList.remove('is-new');
    void box.offsetWidth;
    box.classList.add('is-new');
  }
}

function renderLiveBar(card) {
  const bar = $('live-bar');
  if (card.status !== 'ready') {
    bar.innerHTML = `<span class="live-text">${{ occasion: '先选场合和性别', gender: '还差性别没选', choose: '挑一套看看' }[card.status]}</span><span class="live-go">回到卡片</span>`;
    return;
  }
  bar.innerHTML = `
    <img src="${esc(card.photo.src)}" width="900" height="1200" alt="">
    <span class="live-text">${esc(card.lines.at(-1))}</span>
    <span class="live-colors" aria-hidden="true">${card.colors.map(c => `<i style="background:${esc(c.hex)}"></i>`).join('')}</span>
    <span class="live-go">看卡片</span>`;
}

function update() {
  syncChips();
  const card = buildCard(profile);
  renderCard(card);
  renderLiveBar(card);

  const plan = recommendPlan(profile.services, CONFIG);
  $('tray-plan').innerHTML = plan
    ? `${esc(plan.plan.title)}<strong>${esc(plan.label)}</strong>`
    : `陪逛搭配<strong>${rate}/小时</strong>`;

  const noted = [
    profile.heightCm && `${profile.heightCm}cm`, profile.weightKg && `${profile.weightKg}kg`,
    profile.ageRange, profile.style, profile.budget && `预算 ${profile.budget}`,
  ].filter(Boolean);
  $('noted').textContent = noted.length ? `记下了：${noted.join('，')}` : '';

  $('card-status').textContent = card.status === 'ready'
    ? `形象卡：${card.occasionLabel}，${card.photo.title}。${card.lines.join('。')}`
    : { occasion: '请先选场合', gender: '请再选性别', choose: '请挑一套看看' }[card.status];
}

const form = $('register');
form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('click', event => {
  const chip = event.target.closest('[data-field]');
  if (chip) return pick(chip.dataset.field, chip.dataset.value);
  const view = event.target.closest('[data-view]');
  if (view) {
    profile.view = view.dataset.view;
    update();
    $('look-card').querySelector('[data-view]')?.focus({ preventScroll: true });
  }
});
form.addEventListener('input', event => {
  const input = event.target.closest('[data-measure]');
  if (!input) return;
  const field = input.dataset.measure;
  const { value, error } = readMeasure(field, input.validity.badInput ? 'x' : input.value);
  profile[field] = value;
  input.classList.toggle('is-bad', Boolean(error));
  // 正在输入时先不报错，离开输入框再提示。
  if (!error) showMeasureError(input, '');
  update();
});
form.addEventListener('change', event => {
  const input = event.target.closest('[data-measure]');
  if (input) showMeasureError(input, readMeasure(input.dataset.measure, input.validity.badInput ? 'x' : input.value).error);
});
function showMeasureError(input, message) {
  input.setAttribute('aria-invalid', String(Boolean(message)));
  $(input.id.replace('input', 'error')).textContent = message;
}
$('more').open = window.matchMedia('(min-width: 960px)').matches;

// ---------- 钥匙柜 ----------
const sceneLabel = new Map(SCENES.map(s => [s.id, s.label]));
let scene = '';
let openKey = '';

$('scene-filters').innerHTML = [{ id: '', label: '全部' }, ...SCENES].map(s =>
  `<button type="button" class="filter" data-scene="${s.id}" aria-pressed="${s.id === ''}">${esc(s.label)}</button>`).join('');

function keyDetail(p) {
  return `
    <li class="key-detail" id="detail-${p.id}">
      <div>
        <h3>${esc(p.name)}<small>${esc(p.styles)}</small></h3>
        <blockquote>${esc(p.bio)}</blockquote>
      </div>
      <dl>
        <div><dt>擅长</dt><dd>${esc(p.scene)}</dd></div>
        <div><dt>常逛</dt><dd>${esc(p.area)}</dd></div>
        <div><dt>可约</dt><dd>${p.available[0]}:00–${p.available[1]}:00</dd></div>
        <div><dt>语言</dt><dd>${esc(p.languages)}</dd></div>
        <div><dt>商品预算</dt><dd>${esc(p.budget)}</dd></div>
      </dl>
      <div class="btn-row">
        <a class="btn btn-dark" href="../../index.html#home">去预约</a>
        <button type="button" class="btn btn-ink" data-try="${p.id}">看${esc(OCCASIONS.find(o => o.id === KEY_TAGS[p.id].occasion).label)}形象卡</button>
      </div>
    </li>`;
}

function renderCabinet() {
  const people = seedStylists.filter(p => p.status === 'approved' && (!scene || p.sceneIds.includes(scene)));
  if (!people.some(p => p.id === openKey)) openKey = '';
  const spare = (4 - (people.length % 4)) % 4;
  $('cabinet').innerHTML = people.map(p => `
    <li class="slot">
      <button type="button" class="key" data-key="${p.id}" aria-expanded="${openKey === p.id}">
        ${renderKeyFabric(p.id, KEY_TAGS[p.id])}
        <span class="key-who"><span class="sr-only">适合：</span>${esc(KEY_TAGS[p.id].who)}</span>
        <span class="key-name">${esc(p.name)}</span>
      </button>
    </li>${openKey === p.id ? keyDetail(p) : ''}`).join('')
    + '<li class="slot slot-empty" aria-hidden="true"></li>'.repeat(spare);
  $('stylist-count').textContent = `${scene ? sceneLabel.get(scene) : '全部'}，${people.length} 位`;
}

$('scene-filters').addEventListener('click', event => {
  const btn = event.target.closest('[data-scene]');
  if (!btn) return;
  scene = btn.dataset.scene;
  $('scene-filters').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  renderCabinet();
});
$('cabinet').addEventListener('click', event => {
  const key = event.target.closest('[data-key]');
  if (key) {
    openKey = openKey === key.dataset.key ? '' : key.dataset.key;
    renderCabinet();
    $('cabinet').querySelector(`[data-key="${key.dataset.key}"]`).focus({ preventScroll: true });
    return;
  }
  const attempt = event.target.closest('[data-try]');
  if (attempt) {
    profile.occasion = KEY_TAGS[attempt.dataset.try].occasion;
    update();
    $('card').scrollIntoView();
    $('field-occasion').querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }
});

update();
renderCabinet();
