// 温柔生活手账：资料只留在页面内存，不写存储、不联网。

import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  AGE_RANGES, GENDERS, GOALS, GOODS_BUDGETS, OCCASIONS, PLANS, PLAN_NOTE, SERVICES, SERVICE_STEPS, STYLES,
} from '../../service-content.mjs';
import { renderServiceIconSvg } from './icons.mjs';
import {
  LOOK_GENDERS, LOOK_OCCASIONS, PRESETS, buildCard, matchStylists, occasionLabel, readNumber,
} from './card.mjs';

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const yuan = cents => `¥${Number.isInteger(cents / 100) ? cents / 100 : (cents / 100).toFixed(2)}`;

// 共用照片：文件缺了，页面照常用，只显示占位。
let pickPhoto = () => null;
const brokenPhotos = new Set();
function photoFor(occasion, gender) {
  const photo = pickPhoto(occasion, gender);
  return photo && !Array.isArray(photo) ? photo : null;
}

// ---------- 一排可以圈选的字：只建一次，之后只改选中状态，焦点不会丢 ----------
function pickRow(container, items, onPick) {
  container.innerHTML = items.map(item => {
    const { id, label } = typeof item === 'string' ? { id: item, label: item } : item;
    return `<button type="button" class="pick" data-val="${esc(id)}" aria-pressed="false">${esc(label)}</button>`;
  }).join('');
  container.addEventListener('click', event => {
    const button = event.target.closest('.pick');
    if (button) onPick(button.dataset.val);
  });
  return value => container.querySelectorAll('.pick').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.val === value));
  });
}

// ---------- 首屏 ----------
function initHero() {
  const hourly = yuan(CONFIG.hourlyCents);
  $('brand-name').textContent = CONFIG.brand;
  $('brand-sub').textContent = `${CONFIG.city}穿搭手账 · ${hourly}/小时`;
  $('hero-eyebrow').textContent = `${CONFIG.city}公共商场陪逛 · ${hourly}/小时`;
  $('hero-cta').textContent = `去预约 · ${CONFIG.city} ${hourly}/小时`;
  $('hero-rate').innerHTML = `${esc(hourly)}<small>/小时</small>`;
}

function fillHeroPhotos() {
  for (const [id, gender] of [['hero-photo-f', '女'], ['hero-photo-m', '男']]) {
    const photo = photoFor('daily', gender);
    if (!photo) continue;
    const img = $(id);
    const fallback = { src: img.src, alt: img.alt };
    img.addEventListener('error', () => Object.assign(img, fallback), { once: true });
    Object.assign(img, { src: photo.src, alt: photo.alt });
  }
}

// ---------- 服务、价格、路线 ----------
function initServices() {
  $('service-list').innerHTML = SERVICES.map(service => `
    <li>
      ${renderServiceIconSvg(service.id)}
      <div><h3>${esc(service.label)}</h3><p>${esc(service.desc)}</p></div>
    </li>`).join('');

  $('plan-list').innerHTML = PLANS.map(plan => `
    <li${plan.id === 'full' ? ' class="is-suggested"' : ''}>
      <span class="plan-hours">${plan.hours} 小时</span>
      <div>
        <h4>${esc(plan.title)}${plan.id === 'full' ? '<em class="hand-label">第一次来，建议先试这个</em>' : ''}</h4>
        <p>${esc(plan.text)}</p>
      </div>
      <strong class="plan-price">${esc(yuan(price(plan.hours, CONFIG).paid))}</strong>
    </li>`).join('');
  $('plan-note').textContent = PLAN_NOTE;

  $('steps-list').innerHTML = SERVICE_STEPS.map(step => `
    <li><h4>${esc(step.title)}</h4><p>${esc(step.text)}</p></li>`).join('');
}

// ---------- 搭配师 ----------
const STYLIST_IMAGES = {
  s1: ['tailor', '深灰西装外套'],
  s2: ['casual', '浅黄和浅绿的连帽卫衣'],
  s3: ['retro', '一排复古外套'],
  s4: ['atelier', '中性色衣架'],
  s5: ['knit', '麻花针织开衫'],
  s6: ['earth', '姜黄、象牙白和驼色毛衣'],
  s7: ['shirt', '米白亚麻衬衫'],
  s8: ['denim', '浅蓝牛仔外套'],
};

function initStylists() {
  const list = $('stylist-list');
  const people = seedStylists.filter(person => person.status === 'approved');
  list.innerHTML = people.map(person => {
    const [file, alt] = STYLIST_IMAGES[person.id] ?? STYLIST_IMAGES.s1;
    return `
    <li class="stylist" id="stylist-${esc(person.id)}" data-scenes="${esc(person.sceneIds.join(' '))}" tabindex="-1">
      <img src="../../assets/swatch-${file}.webp" alt="${esc(alt)}，风格小样" width="800" height="1000" loading="lazy" decoding="async">
      <div class="stylist-body">
        <p class="stylist-for">${esc(person.bio)}</p>
        <p class="stylist-who"><strong>${esc(person.name)}</strong><span>${esc(person.styles)}</span><span>${esc(person.area)}</span></p>
        <div class="stylist-actions">
          <a href="../../index.html#home" class="stylist-cta" aria-label="约${esc(person.name)}">约${esc(person.name)}</a>
          <details>
            <summary aria-label="${esc(person.name)}的更多介绍">再多看两眼</summary>
            <p>${esc(person.languages)}，${person.available[0]}:00–${person.available[1]}:00 可约。</p>
            <p>擅长${esc(person.scene.replace(' · ', '、'))}，常逛的价位 ${esc(person.budget)}。</p>
            ${person.sampleReview ? `<p>“${esc(person.sampleReview)}”（示例评语）</p>` : '<p>新来的，还没有评语。</p>'}
          </details>
        </div>
      </div>
    </li>`;
  }).join('');

  const scenes = ['weekend', 'commute', 'travel', 'newyear', 'date'].map(id => SCENES.find(s => s.id === id)).filter(Boolean);
  const mark = pickRow($('scene-filters'), [{ id: 'all', label: '全部' }, ...scenes], show);
  function show(scene) {
    let count = 0;
    list.querySelectorAll('.stylist').forEach(item => {
      item.hidden = scene !== 'all' && !item.dataset.scenes.split(' ').includes(scene);
      if (!item.hidden) count += 1;
    });
    mark(scene);
    $('stylist-count').textContent = scene === 'all' ? `共 ${count} 位` : `合适的有 ${count} 位`;
  }
  show('all');
  return show;
}

// ---------- 填资料 ----------
const EMPTY = {
  occasion: '', lookOccasion: '', gender: '', lookGender: '',
  goal: '', budget: '', age: '', style: '', height: null, weight: null,
};
const profile = { ...EMPTY };
const marks = {};
const lookOccasions = LOOK_OCCASIONS.map(id => ({ id, label: occasionLabel(id) }));
const lookGenders = LOOK_GENDERS.map(id => ({ id, label: `${id}款` }));

function setField(key, value, { optional = false } = {}) {
  profile[key] = optional && profile[key] === value ? '' : value;
  syncForm();
  renderCard();
}

function initForm(showStylists) {
  const rows = [
    ['occasion', 'field-occasion', OCCASIONS],
    ['lookOccasion', 'field-look-occasion', lookOccasions],
    ['gender', 'field-gender', GENDERS],
    ['lookGender', 'field-look-gender', lookGenders],
    ['goal', 'field-goal', GOALS, true],
    ['budget', 'field-budget', GOODS_BUDGETS, true],
    ['age', 'field-age', AGE_RANGES, true],
    ['style', 'field-style', STYLES, true],
  ];
  for (const [key, id, items, optional] of rows) {
    marks[key] = pickRow($(id), items, value => setField(key, value, { optional }));
  }

  for (const kind of ['height', 'weight']) {
    const input = $(`field-${kind}`);
    const hint = $(`hint-${kind}`);
    const range = hint.textContent;
    const check = final => {
      const { value, error } = readNumber(kind, input.value);
      const tooEarly = !final && input.value.trim().length < (kind === 'height' ? 3 : 2);
      const showError = Boolean(error) && !tooEarly;
      hint.textContent = showError ? error : range;
      hint.classList.toggle('is-error', showError);
      input.setAttribute('aria-invalid', String(showError));
      profile[kind] = value;
      renderCard();
    };
    input.addEventListener('input', () => check(false));
    input.addEventListener('change', () => check(true));
    marks[kind] = value => { input.value = value ?? ''; check(true); };
  }

  const fill = values => {
    Object.assign(profile, EMPTY, values);
    marks.height(profile.height);
    marks.weight(profile.weight);
    syncForm();
    renderCard();
  };
  $('preset-chips').innerHTML = PRESETS.map(p => `<button type="button" class="text-btn" data-preset="${esc(p.id)}">${esc(p.label)}</button>`).join('');
  $('preset-chips').addEventListener('click', event => {
    const preset = PRESETS.find(p => p.id === event.target.closest('[data-preset]')?.dataset.preset);
    if (preset) fill(preset.profile);
  });
  $('reset-form').addEventListener('click', () => fill({}));
  $('profile-form').addEventListener('submit', event => event.preventDefault());

  // 卡片空白处也能直接选，选完把焦点留在卡片上。
  $('blank-picks').addEventListener('click', event => {
    const button = event.target.closest('.pick');
    if (!button) return;
    setField(button.dataset.key, button.dataset.val);
    ($('blank-picks').querySelector('.pick') ?? $('image-card')).focus({ preventScroll: true });
  });

  $('album-note').addEventListener('click', event => {
    if (event.target.closest('a')) showStylists('all');
  });
  $('card-img').addEventListener('error', () => {
    const src = $('card-img').getAttribute('src');
    if (!src) return;
    brokenPhotos.add(src);
    renderCard();
  });
  syncForm();
}

function syncForm() {
  for (const key of ['occasion', 'lookOccasion', 'gender', 'lookGender', 'goal', 'budget', 'age', 'style']) {
    marks[key](profile[key]);
  }
  $('occasion-hint').textContent = OCCASIONS.find(o => o.id === profile.occasion)?.hint ?? '';
  $('ask-look-occasion').hidden = profile.occasion !== 'other';
  $('ask-look-gender').hidden = !profile.gender || LOOK_GENDERS.includes(profile.gender);
}

// ---------- 形象卡 ----------
const ASK = {
  occasion: { title: '你的形象卡', text: '先说说，这次要去哪？', key: 'occasion', items: OCCASIONS },
  lookOccasion: { title: '你的形象卡', text: '想先看哪一套？', key: 'lookOccasion', items: lookOccasions },
  gender: { title: '还差一笔', text: '你是？选了才好挑衣服。', key: 'gender', items: GENDERS.map(g => ({ id: g, label: g })) },
  lookGender: { title: '还差一笔', text: '两套都可以看，先看哪一套？', key: 'lookGender', items: lookGenders },
};
let previousLines = {};
let previousLook = '';
let announceTimer;

function announce(text) {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => { $('card-live').textContent = text; }, 500);
}

function renderCard() {
  const found = buildCard(profile);
  const photo = found.need ? null : photoFor(found.look.occasion, found.look.gender);
  const card = found.need ? found : buildCard(profile, photo);
  const ask = ASK[card.need];
  const showPhoto = Boolean(photo) && !brokenPhotos.has(photo.src);
  const img = $('card-img');
  const el = $('image-card');

  el.classList.toggle('is-asking', Boolean(ask));
  $('card-title').textContent = ask ? ask.title : card.title;
  $('card-subtitle').textContent = ask ? '选完两样，马上贴好' : card.subtitle;
  $('card-cta').hidden = Boolean(ask);

  if (showPhoto) {
    if (img.getAttribute('src') !== photo.src) { img.src = photo.src; img.alt = photo.alt; }
  } else {
    img.removeAttribute('src');
    img.alt = '';
  }
  img.hidden = !showPhoto;
  $('photo-blank').hidden = showPhoto;
  $('blank-text').textContent = ask ? ask.text : '这张照片还没贴上来，先看下面的字。';
  $('blank-picks').innerHTML = ask
    ? ask.items.map(item => `<button type="button" class="pick" data-key="${ask.key}" data-val="${esc(item.id)}">${esc(item.label)}</button>`).join('')
    : '';

  const colors = card.colors ?? [];
  $('card-body').classList.toggle('no-colors', colors.length === 0);
  $('card-colors').innerHTML = colors.map(color => `<li><i style="background:${esc(color.hex)}" aria-hidden="true"></i>${esc(color.label)}</li>`).join('');
  $('card-note').textContent = ask ? '' : [card.note, showPhoto ? '搭配示意图' : ''].filter(Boolean).join('，');

  // 改了哪句，就给哪句画上荧光笔。换一整套时不画。
  const look = ask ? '' : `${card.look.occasion}-${card.look.gender}`;
  const lines = card.lines ?? [];
  const changed = lines.filter(line => look === previousLook && previousLines[line.key] && previousLines[line.key] !== line.text);
  $('card-lines').innerHTML = lines.map(line => `<li><span${changed.includes(line) ? ' class="is-changed"' : ''}>${esc(line.text)}</span></li>`).join('');
  previousLines = Object.fromEntries(lines.map(line => [line.key, line.text]));
  previousLook = look;

  // 手机上跟着手指走的小条
  $('peek').hidden = Boolean(ask);
  if (!ask) {
    const latest = changed[0] ?? lines[0];
    $('peek-title').textContent = card.title;
    $('peek-line').textContent = latest.text;
    $('peek-img').hidden = !showPhoto;
    if (showPhoto) $('peek-img').src = photo.src; else $('peek-img').removeAttribute('src');
    announce(changed.length ? `卡片更新：${changed.map(line => line.text).join('；')}` : `形象卡：${card.title}`);
  }

  $('album-note').innerHTML = ask ? '' : `喜欢就截个图，见面给搭配师看。这个场合可以找${matchStylists(profile)
    .map(person => `<a href="#stylist-${esc(person.id)}">${esc(person.name)}</a>`).join('或')}。`;
}

initHero();
initServices();
initForm(initStylists());
renderCard();

const photos = await import('../../outfit-photos.mjs').catch(() => null);
if (photos) {
  pickPhoto = photos.pickPhoto;
  fillHeroPhotos();
  renderCard();
}
