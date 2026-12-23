// 温柔生活手账（journal）主交互脚本：纯前端内存状态，不读写 storage、不发起外部请求。

import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  OCCASIONS,
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOALS,
  GOODS_BUDGETS,
} from '../../service-content.mjs';
import { renderServiceIconSvg } from './flatlay.mjs';
import { buildImageCard, renderHeroCollageSvg, PRESETS } from './cards-data.mjs';

const STYLIST_VISUALS = {
  s1: { src: '../../assets/swatch-tailor.webp', alt: '精纺西装外套风格示意', tape: 'tape-denim', rot: '-2deg' },
  s2: { src: '../../assets/swatch-casual.webp', alt: '柔和卫衣衣架风格示意', tape: 'tape-sage', rot: '2.5deg' },
  s3: { src: '../../assets/swatch-retro.webp', alt: '复古外套层次风格示意', tape: 'tape-terra', rot: '-1.5deg' },
  s4: { src: '../../assets/swatch-atelier.webp', alt: '中性极简陈列风格示意', tape: 'tape-cream', rot: '1.8deg' },
  s5: { src: '../../assets/swatch-knit.webp', alt: '麻花针织开衫风格示意', tape: 'tape-sage', rot: '-3deg' },
  s6: { src: '../../assets/swatch-earth.webp', alt: '大地色毛衣叠放风格示意', tape: 'tape-terra', rot: '2deg' },
  s7: { src: '../../assets/swatch-shirt.webp', alt: '米白亚麻衬衫风格示意', tape: 'tape-cream', rot: '-2.2deg' },
  s8: { src: '../../assets/swatch-denim.webp', alt: '水洗牛仔外套风格示意', tape: 'tape-denim', rot: '1.4deg' },
};

const FILTER_ORDER = ['weekend', 'commute', 'travel', 'newyear', 'date'];

const state = {
  activeServiceId: SERVICES[0].id,
  activeSceneFilter: 'all',
  profile: {
    occasion: 'commute',
    goals: ['显精神'],
    gender: '男',
    age: '25–34 岁',
    height: 172,
    heightSkipped: false,
    weight: 65,
    weightSkipped: false,
    style: '简约',
    budget: '300–800 元',
  },
};

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatYuan(cents) {
  const yuan = cents / 100;
  return Number.isInteger(yuan) ? `¥${yuan}` : `¥${yuan.toFixed(2)}`;
}

// 1. 初始化价格与首屏
function initHeroAndBrand() {
  const hourly = formatYuan(CONFIG.hourlyCents);
  document.getElementById('brand-name').textContent = CONFIG.brand;
  document.getElementById('brand-sub').textContent = `${CONFIG.city}穿搭手账 · ${hourly}/小时`;
  document.getElementById('hero-eyebrow').textContent = `${CONFIG.city}公共商场陪逛 · ${hourly}/小时`;
  document.getElementById('hero-cta').textContent = `去预约 · ${CONFIG.city} ${hourly}/小时`;
  document.getElementById('hero-rate').innerHTML = `${esc(hourly)}<small>/小时</small>`;
  document.getElementById('hero-flatlay').innerHTML = renderHeroCollageSvg();
}

// 2. 六项服务、三档票根、四步流程
function renderServices() {
  const partsEl = document.getElementById('service-parts');
  const listEl = document.getElementById('service-list');

  partsEl.innerHTML = SERVICES.map((svc, idx) => {
    const active = svc.id === state.activeServiceId;
    return `
      <button type="button" class="part-btn${active ? ' is-active' : ''}" data-svc="${esc(svc.id)}" aria-pressed="${active}">
        ${renderServiceIconSvg(svc.id)}
        <span>0${idx + 1} ${esc(svc.label.replace('全面', '').replace('建议', '').replace('服装', ''))}</span>
      </button>
    `;
  }).join('');

  listEl.innerHTML = SERVICES.map((svc, idx) => {
    const active = svc.id === state.activeServiceId;
    return `
      <li class="notebook-item${active ? ' is-active' : ''}" data-svc-row="${esc(svc.id)}">
        <span class="item-idx">0${idx + 1}</span>
        <div>
          <strong>${esc(svc.label)}</strong>
          <p>${esc(svc.desc)}</p>
        </div>
      </li>
    `;
  }).join('');

  partsEl.querySelectorAll('.part-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeServiceId = btn.dataset.svc;
      renderServices();
    });
  });
}

function renderPlansAndSteps() {
  const ticketsEl = document.getElementById('plan-tickets');
  ticketsEl.innerHTML = PLANS.map(plan => {
    const total = price(plan.hours, CONFIG).paid;
    const featured = plan.id === 'full';
    return `
      <article class="ticket${featured ? ' is-featured' : ''}">
        ${featured ? '<span class="ticket-badge">最常选</span>' : ''}
        <div class="ticket-top">
          <span class="ticket-hours">建议 ${plan.hours} 小时</span>
          <span class="ticket-price">${esc(formatYuan(total))}<small> / 总价</small></span>
        </div>
        <h4>${esc(plan.title)}</h4>
        <p>${esc(plan.text)}</p>
      </article>
    `;
  }).join('');

  document.getElementById('plan-note').textContent = PLAN_NOTE;

  document.getElementById('steps-list').innerHTML = SERVICE_STEPS.map((step, idx) => `
    <li class="step-card">
      <span class="step-stamp" aria-hidden="true">0${idx + 1}</span>
      <h4>${esc(step.title)}</h4>
      <p>${esc(step.text)}</p>
    </li>
  `).join('');
}

// 3. 搭配师筛选与档案卡片
function renderStylistFilters() {
  const orderedScenes = FILTER_ORDER
    .map(id => SCENES.find(s => s.id === id))
    .filter(Boolean);

  const items = [{ id: 'all', label: '全部' }, ...orderedScenes];
  const container = document.getElementById('scene-filters');
  container.innerHTML = items.map(item => {
    const active = item.id === state.activeSceneFilter;
    return `<button type="button" class="filter-tab${active ? ' is-active' : ''}" data-scene="${esc(item.id)}" aria-pressed="${active}">${esc(item.label)}</button>`;
  }).join('');

  container.querySelectorAll('.filter-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeSceneFilter = btn.dataset.scene;
      renderStylistFilters();
      renderStylists();
    });
  });
}

function renderStylists() {
  const list = seedStylists.filter(p =>
    p.status === 'approved'
    && (state.activeSceneFilter === 'all' || p.sceneIds.includes(state.activeSceneFilter)),
  );
  const hourly = formatYuan(CONFIG.hourlyCents);
  document.getElementById('stylist-count').textContent = `当前显示 ${list.length} / ${seedStylists.length} 位`;

  document.getElementById('stylist-grid').innerHTML = list.map(person => {
    const vis = STYLIST_VISUALS[person.id] || STYLIST_VISUALS.s1;
    const ratingBadge = person.rating === null
      ? '<span class="stylist-badge is-new">新入驻</span>'
      : `<span class="stylist-badge">★ ${esc(person.rating)}</span>`;
    const reviewHtml = person.sampleReview
      ? `<p class="stylist-review">“${esc(person.sampleReview)}”<small>示例评语</small></p>`
      : '<p class="stylist-review is-empty">新搭档暂无评语，预约时可直接聊需求。</p>';
    return `
      <article class="stylist-card">
        <span class="tape ${esc(vis.tape)} stylist-tape" style="--tape-rot:${esc(vis.rot)}" aria-hidden="true"></span>
        <div class="stylist-top">
          <div class="stylist-id">
            <div class="stylist-head-line">
              <h3 class="stylist-name">${esc(person.name)}</h3>
              ${ratingBadge}
            </div>
            <p class="stylist-area">${esc(person.area)}</p>
          </div>
          <figure class="stylist-thumb-wrap">
            <img src="${esc(vis.src)}" alt="${esc(vis.alt)}" width="800" height="1000" loading="lazy" decoding="async">
            <figcaption>风格示意<br>非本人照片</figcaption>
          </figure>
        </div>
        <div class="stylist-tags">
          <span class="stylist-tag">${esc(person.styles)}</span>
          <span class="stylist-tag">${esc(person.languages)}</span>
        </div>

        <div class="stylist-for-who">
          <span class="for-who-label">适合谁</span>
          <p class="for-who-text">${esc(person.bio)}</p>
        </div>

        <p class="stylist-meta">
          擅长：${esc(person.scene)}<br>
          置装参考：${esc(person.budget)} · ${person.available[0]}:00–${person.available[1]}:00
        </p>

        ${reviewHtml}

        <div class="stylist-foot">
          <span class="stylist-price">${esc(hourly)}<small> / 小时</small></span>
          <a href="../../index.html#home" class="stylist-cta">去预约</a>
        </div>
      </article>
    `;
  }).join('');
}

// 4. 填资料交互手账与实时形象卡片
function renderPresets() {
  const wrap = document.getElementById('preset-chips');
  wrap.innerHTML = PRESETS.map(p =>
    `<button type="button" class="preset-btn" data-preset="${esc(p.id)}">${esc(p.label)}</button>`,
  ).join('');

  wrap.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = PRESETS.find(p => p.id === btn.dataset.preset);
      if (!preset) return;
      state.profile = {
        ...state.profile,
        ...preset.profile,
        goals: [...preset.profile.goals],
        heightSkipped: false,
        weightSkipped: false,
      };
      syncFormControls();
      renderImageCard(true);
    });
  });
}

function renderChipField(containerId, items, isSelectedFn, onSelect, extraClass = '') {
  const el = document.getElementById(containerId);
  el.innerHTML = items.map(item => {
    const val = typeof item === 'string' ? item : item.id;
    const label = typeof item === 'string' ? item : item.label;
    const selected = isSelectedFn(val);
    return `<button type="button" class="sticker-chip ${extraClass}${selected ? ' is-selected' : ''}" data-val="${esc(val)}" aria-pressed="${selected}">${esc(label)}</button>`;
  }).join('');

  el.querySelectorAll('.sticker-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      onSelect(btn.dataset.val);
      syncFormControls();
      renderImageCard(true);
    });
  });
}

function syncFormControls() {
  renderChipField('field-occasion', OCCASIONS, id => state.profile.occasion === id, id => {
    state.profile.occasion = id;
  });

  const occObj = OCCASIONS.find(o => o.id === state.profile.occasion);
  document.getElementById('occasion-hint').textContent = occObj ? `小提示：${occObj.hint}` : '';

  renderChipField('field-goals', GOALS, g => state.profile.goals.includes(g), g => {
    const exists = state.profile.goals.includes(g);
    state.profile.goals = exists
      ? state.profile.goals.filter(item => item !== g)
      : [...state.profile.goals, g];
  }, 'is-goal');

  renderChipField('field-gender', GENDERS, g => state.profile.gender === g, g => {
    state.profile.gender = g;
  });

  renderChipField('field-style', STYLES, s => state.profile.style === s, s => {
    state.profile.style = s;
  });

  renderChipField('field-budget', GOODS_BUDGETS, b => state.profile.budget === b, b => {
    state.profile.budget = b;
  });

  const ageSelect = document.getElementById('field-age');
  if (!ageSelect.options.length) {
    ageSelect.innerHTML = AGE_RANGES.map(a => `<option value="${esc(a)}">${esc(a)}</option>`).join('');
    ageSelect.addEventListener('change', () => {
      state.profile.age = ageSelect.value;
      renderImageCard(true);
    });
  }
  ageSelect.value = state.profile.age;

  // 身高与体重
  const hRange = document.getElementById('range-height');
  const hOut = document.getElementById('out-height');
  const hWrap = document.getElementById('wrap-height');
  const hToggle = document.getElementById('toggle-height');
  hRange.value = String(state.profile.height);
  hRange.disabled = state.profile.heightSkipped;
  hWrap.classList.toggle('is-disabled', state.profile.heightSkipped);
  hToggle.classList.toggle('is-skipped', state.profile.heightSkipped);
  hToggle.textContent = state.profile.heightSkipped ? '恢复' : '跳过';
  hOut.textContent = state.profile.heightSkipped ? '先不填' : `${state.profile.height} cm`;

  const wRange = document.getElementById('range-weight');
  const wOut = document.getElementById('out-weight');
  const wWrap = document.getElementById('wrap-weight');
  const wToggle = document.getElementById('toggle-weight');
  wRange.value = String(state.profile.weight);
  wRange.disabled = state.profile.weightSkipped;
  wWrap.classList.toggle('is-disabled', state.profile.weightSkipped);
  wToggle.classList.toggle('is-skipped', state.profile.weightSkipped);
  wToggle.textContent = state.profile.weightSkipped ? '恢复' : '跳过';
  wOut.textContent = state.profile.weightSkipped ? '先不填' : `${state.profile.weight} kg`;
}

function bindRulers() {
  const hRange = document.getElementById('range-height');
  const wRange = document.getElementById('range-weight');

  hRange.addEventListener('input', () => {
    state.profile.height = Number(hRange.value);
    state.profile.heightSkipped = false;
    syncFormControls();
    renderImageCard(false);
  });

  wRange.addEventListener('input', () => {
    state.profile.weight = Number(wRange.value);
    state.profile.weightSkipped = false;
    syncFormControls();
    renderImageCard(false);
  });

  document.getElementById('toggle-height').addEventListener('click', () => {
    state.profile.heightSkipped = !state.profile.heightSkipped;
    syncFormControls();
    renderImageCard(true);
  });

  document.getElementById('toggle-weight').addEventListener('click', () => {
    state.profile.weightSkipped = !state.profile.weightSkipped;
    syncFormControls();
    renderImageCard(true);
  });

  document.querySelectorAll('.step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.step;
      const delta = Number(btn.dataset.delta);
      if (key === 'height') {
        state.profile.heightSkipped = false;
        state.profile.height = Math.max(145, Math.min(195, state.profile.height + delta));
      } else {
        state.profile.weightSkipped = false;
        state.profile.weight = Math.max(38, Math.min(110, state.profile.weight + delta));
      }
      syncFormControls();
      renderImageCard(false);
    });
  });

  document.getElementById('profile-form').addEventListener('submit', e => e.preventDefault());
}

function renderImageCard(animate = false) {
  const card = buildImageCard({
    occasion: state.profile.occasion,
    goals: state.profile.goals,
    gender: state.profile.gender,
    age: state.profile.age,
    height: state.profile.heightSkipped ? '' : state.profile.height,
    weight: state.profile.weightSkipped ? '' : state.profile.weight,
    style: state.profile.style,
    budget: state.profile.budget,
  });

  const el = document.getElementById('image-card');
  const stylistNames = card.stylists.map(s => s.name).join('、');

  el.innerHTML = `
    <span class="tape tape-sage card-tape-l" aria-hidden="true"></span>
    <span class="tape tape-terra card-tape-r" aria-hidden="true"></span>

    <div class="card-header">
      <div>
        <p class="card-kicker">搭伴 · 形象小卡片 · ${esc(card.code)}</p>
        <h3 class="card-title">${esc(card.title)}</h3>
        <p class="card-subtitle">${esc(card.subtitle)}</p>
      </div>
      <div class="card-stamp" aria-label="广州公共商场">
        广州<br>${esc(card.occasionLabel)}
      </div>
    </div>

    <div class="card-flatlay-wrap">
      ${card.svg}
    </div>

    <ul class="card-swatches" aria-label="推荐三色">
      ${card.colors.map(c => `
        <li class="card-swatch">
          <span class="card-swatch-dot" style="background:${esc(c.hex)}" aria-hidden="true"></span>
          <span class="card-swatch-text">
            <strong>${esc(c.name)}</strong>
            <small>${esc(c.hex)}</small>
          </span>
        </li>
      `).join('')}
    </ul>

    <ul class="card-lines" aria-label="5 行搭配要点">
      ${card.lines.map((line, i) => `
        <li>
          <span class="card-line-num">0${i + 1}</span>
          <span>${esc(line.text)}</span>
        </li>
      `).join('')}
    </ul>

    <div class="card-foot">
      <p class="card-match">可先了解：<strong>${esc(stylistNames)}</strong>（虚构示例）</p>
      <a href="../../index.html#home" class="btn-primary card-book-btn">带着这张卡片去预约 →</a>
    </div>
  `;

  if (animate) {
    el.classList.remove('card-flash');
    void el.offsetWidth;
    el.classList.add('card-flash');
  }
}

initHeroAndBrand();
renderServices();
renderPlansAndSteps();
renderStylistFilters();
renderStylists();
renderPresets();
bindRulers();
syncFormControls();
renderImageCard(false);
