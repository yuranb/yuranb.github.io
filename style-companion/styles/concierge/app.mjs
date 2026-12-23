// 礼宾酒店风格 · 交互控制器（纯内存状态，不保存、不上传、零第三方请求）
import {
  CONFIG,
  SCENES,
  seedStylists,
  OCCASIONS,
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOODS_BUDGETS,
  PROFILE_COPY,
  GENDER_BODY_DEFAULTS,
  DEFAULT_PROFILE,
  REAL_ADVICE_NOTE,
  GUARANTEES,
  STYLIST_PLAQUES,
  hourlyYuan,
  planPriceYuan,
  formatYuan,
  buildImageCard,
} from './card-engine.mjs';
import { renderFlatlaySvg, renderStylistPlaqueSvg } from './flatlay.mjs';

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

const state = {
  activeScene: '',
  profile: { ...DEFAULT_PROFILE, services: [...DEFAULT_PROFILE.services] },
  bodyTouched: false,
  stamped: false,
};

const serviceLabelMap = new Map(SERVICES.map(s => [s.id, s.label]));
const sceneLabelMap = new Map(SCENES.map(s => [s.id, s.label]));

function hydrateStaticChrome() {
  const rate = formatYuan(hourlyYuan(CONFIG));
  const brandName = document.getElementById('brand-name');
  const brandCity = document.getElementById('brand-city');
  if (brandName) brandName.textContent = CONFIG.brand;
  if (brandCity) brandCity.textContent = `${CONFIG.city} · 礼宾陪逛`;

  const inlineRate = document.getElementById('hero-rate-inline');
  const heroRate = document.getElementById('hero-rate');
  const unitPrice = document.getElementById('plan-unit-price');
  const fobRate = document.getElementById('fob-rate');
  if (inlineRate) inlineRate.textContent = rate;
  if (heroRate) heroRate.textContent = `${rate} / 小时`;
  if (unitPrice) unitPrice.textContent = rate;
  if (fobRate) fobRate.textContent = `${rate} / HR`;

  const areasWrap = document.getElementById('hero-areas');
  if (areasWrap) {
    areasWrap.innerHTML = CONFIG.areas
      .map(area => `<span class="area-tag">${esc(area)}</span>`)
      .join('');
  }
}

function renderServicesAndPlans() {
  const listEl = document.getElementById('service-list');
  if (listEl) {
    listEl.innerHTML = SERVICES.map((svc, idx) => `
      <li class="ledger-item">
        <span class="ledger-num num">0${idx + 1}</span>
        <div>
          <h3>${esc(svc.label)}</h3>
          <p>${esc(svc.desc)}</p>
        </div>
      </li>`).join('');
  }

  const adviceEl = document.getElementById('real-advice');
  if (adviceEl) {
    adviceEl.innerHTML = `
      <p class="memo-vellum-tag">${esc(REAL_ADVICE_NOTE.tag)}</p>
      <blockquote>${esc(REAL_ADVICE_NOTE.quote)}</blockquote>
      <p class="memo-vellum-sub">${esc(REAL_ADVICE_NOTE.sub)}</p>`;
  }

  const planGrid = document.getElementById('plan-grid');
  if (planGrid) {
    planGrid.innerHTML = PLANS.map(plan => {
      const total = formatYuan(planPriceYuan(plan.hours, CONFIG));
      const featured = plan.id === 'full';
      const included = plan.services.map(id => serviceLabelMap.get(id) || id).join(' · ');
      return `
        <article class="plan-card ${featured ? 'is-featured' : ''}">
          <div class="plan-top">
            <span class="plan-hours num">${plan.hours} 小时档</span>
            ${featured ? '<span class="plan-badge">多数人选</span>' : ''}
          </div>
          <div class="plan-price num">${esc(total)}</div>
          <h4>${esc(plan.title)}</h4>
          <p>${esc(plan.text)}</p>
          <p class="plan-services-list">涵盖：${esc(included)}</p>
        </article>`;
    }).join('');
  }

  const planNote = document.getElementById('plan-note');
  if (planNote) planNote.textContent = PLAN_NOTE;

  const stepTrack = document.getElementById('step-track');
  if (stepTrack) {
    stepTrack.innerHTML = SERVICE_STEPS.map((step, idx) => `
      <li class="step-card">
        <span class="step-dot" aria-hidden="true"></span>
        <span class="step-index num">STEP 0${idx + 1}</span>
        <h4>${esc(step.title)}</h4>
        <p>${esc(step.text)}</p>
      </li>`).join('');
  }
}

function renderSceneFilters() {
  const wrap = document.getElementById('scene-filters');
  if (!wrap) return;
  const chips = [{ id: '', label: '全部场合' }, ...SCENES];
  wrap.innerHTML = chips.map(chip => `
    <button type="button" class="filter-chip" data-scene="${esc(chip.id)}" aria-pressed="${state.activeScene === chip.id}">
      ${esc(chip.label)}
    </button>`).join('');

  wrap.querySelectorAll('.filter-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeScene = btn.dataset.scene || '';
      renderSceneFilters();
      renderStylists();
    });
  });
}

function renderStylists() {
  const grid = document.getElementById('stylist-grid');
  const countEl = document.getElementById('stylist-count');
  if (!grid) return;

  const approved = seedStylists.filter(s => s.status === 'approved');
  const filtered = state.activeScene
    ? approved.filter(s => s.sceneIds.includes(state.activeScene))
    : approved;

  if (countEl) {
    const scope = state.activeScene ? sceneLabelMap.get(state.activeScene) || '' : '全部';
    countEl.textContent = `${scope} · 共 ${filtered.length} 位搭配师`;
  }

  grid.innerHTML = filtered.map(person => {
    const plaque = STYLIST_PLAQUES[person.id] || STYLIST_PLAQUES.s1;
    const scenesText = person.sceneIds.map(id => sceneLabelMap.get(id) || id).join(' / ');
    return `
      <article class="stylist-card">
        <div class="stylist-card-top">
          ${renderStylistPlaqueSvg(person, plaque)}
          <div class="stylist-id-block">
            <div class="stylist-name-row">
              <h3>${esc(person.name)}</h3>
              <span class="stylist-fabric">${esc(plaque.fabric)}</span>
            </div>
            <p class="stylist-area">${esc(person.city)} · ${esc(person.area)}</p>
            <div class="stylist-tags">
              <span class="stylist-tag">${esc(person.styles)}</span>
              <span class="stylist-tag">${esc(person.languages)}</span>
            </div>
          </div>
        </div>

        <div class="stylist-for-who">
          <span class="for-who-label">适合谁</span>
          <p>${esc(person.bio)}</p>
        </div>

        <div class="stylist-meta">
          <span>擅长：${esc(person.scene)}</span>
          <span>商品预算参考：${esc(person.budget)}</span>
          <span>可约：${person.available[0]}:00–${person.available[1]}:00</span>
        </div>

        <div class="stylist-card-foot">
          <span class="stylist-scenes-text">场合：${esc(scenesText)}</span>
          <button type="button" class="btn-ghost" data-preset-stylist="${esc(person.id)}">以此方向试做形象卡</button>
        </div>
      </article>`;
  }).join('');

  grid.querySelectorAll('[data-preset-stylist]').forEach(btn => {
    btn.addEventListener('click', () => {
      const plaque = STYLIST_PLAQUES[btn.dataset.presetStylist];
      if (!plaque) return;
      state.profile.occasion = plaque.presetOccasion;
      state.profile.style = plaque.presetStyle;
      state.stamped = true;
      renderBriefingControls();
      renderImageCard(true);
      const section = document.getElementById('briefing');
      section?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  });
}

function renderChipSet(containerId, items, isSelected, onPick, getLabel = v => v, getKey = v => v) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.innerHTML = items.map(item => {
    const key = getKey(item);
    const label = getLabel(item);
    return `<button type="button" class="opt-chip" data-val="${esc(key)}" aria-pressed="${Boolean(isSelected(key))}">${esc(label)}</button>`;
  }).join('');

  wrap.querySelectorAll('.opt-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      onPick(btn.dataset.val);
    });
  });
}

function renderBriefingControls() {
  const titleEl = document.getElementById('profile-title');
  const leadEl = document.getElementById('profile-lead');
  const privacyEl = document.getElementById('profile-privacy');
  if (titleEl) titleEl.textContent = PROFILE_COPY.title;
  if (leadEl) leadEl.textContent = PROFILE_COPY.lead;
  if (privacyEl) privacyEl.textContent = PROFILE_COPY.privacy;

  // 1. 场合
  renderChipSet(
    'field-occasion',
    OCCASIONS,
    val => state.profile.occasion === val,
    val => {
      state.profile.occasion = val;
      renderBriefingControls();
      renderImageCard(false);
    },
    item => item.label,
    item => item.id,
  );
  const currentOccasion = OCCASIONS.find(o => o.id === state.profile.occasion);
  const hintEl = document.getElementById('occasion-hint');
  if (hintEl && currentOccasion) hintEl.textContent = currentOccasion.hint;

  // 2. 想做什么（多选）
  renderChipSet(
    'field-services',
    SERVICES,
    val => state.profile.services.includes(val),
    val => {
      const idx = state.profile.services.indexOf(val);
      if (idx >= 0) {
        if (state.profile.services.length > 1) {
          state.profile.services.splice(idx, 1);
        }
      } else {
        state.profile.services.push(val);
      }
      renderBriefingControls();
      renderImageCard(false);
    },
    item => item.label,
    item => item.id,
  );

  // 3. 性别（未手动改动身高体重时联动默认体型参数）
  renderChipSet(
    'field-gender',
    GENDERS,
    val => state.profile.gender === val,
    val => {
      state.profile.gender = val;
      if (!state.bodyTouched && !state.profile.skipBody) {
        const preset = GENDER_BODY_DEFAULTS[val] || GENDER_BODY_DEFAULTS.其他;
        state.profile.heightCm = preset.heightCm;
        state.profile.weightKg = preset.weightKg;
      }
      renderBriefingControls();
      renderImageCard(false);
    },
  );

  // 4. 年龄段
  renderChipSet(
    'field-age',
    AGE_RANGES,
    val => state.profile.ageRange === val,
    val => {
      state.profile.ageRange = val;
      renderBriefingControls();
      renderImageCard(false);
    },
  );

  // 5–6. 身高体重滑块同步
  const hInput = document.getElementById('input-height');
  const wInput = document.getElementById('input-weight');
  const hOut = document.getElementById('out-height');
  const wOut = document.getElementById('out-weight');
  const skipInput = document.getElementById('input-skip-body');

  if (hInput && hOut) {
    hInput.value = String(state.profile.heightCm);
    hInput.disabled = state.profile.skipBody;
    hOut.textContent = `${state.profile.heightCm} cm`;
    hInput.closest('.slider-row')?.classList.toggle('is-disabled', state.profile.skipBody);
  }
  if (wInput && wOut) {
    wInput.value = String(state.profile.weightKg);
    wInput.disabled = state.profile.skipBody;
    wOut.textContent = `${state.profile.weightKg} kg`;
    wInput.closest('.slider-row')?.classList.toggle('is-disabled', state.profile.skipBody);
  }
  if (skipInput) skipInput.checked = state.profile.skipBody;

  // 7. 风格
  renderChipSet(
    'field-style',
    STYLES,
    val => state.profile.style === val,
    val => {
      state.profile.style = val;
      renderBriefingControls();
      renderImageCard(false);
    },
  );

  // 8. 预算
  renderChipSet(
    'field-budget',
    GOODS_BUDGETS,
    val => state.profile.budget === val,
    val => {
      state.profile.budget = val;
      renderBriefingControls();
      renderImageCard(false);
    },
  );
}

function bindSliderAndFormEvents() {
  const hInput = document.getElementById('input-height');
  const wInput = document.getElementById('input-weight');
  const hOut = document.getElementById('out-height');
  const wOut = document.getElementById('out-weight');
  const skipInput = document.getElementById('input-skip-body');
  const form = document.getElementById('briefing-form');

  hInput?.addEventListener('input', () => {
    state.bodyTouched = true;
    state.profile.heightCm = Number(hInput.value);
    if (hOut) hOut.textContent = `${state.profile.heightCm} cm`;
    renderImageCard(false);
  });

  wInput?.addEventListener('input', () => {
    state.bodyTouched = true;
    state.profile.weightKg = Number(wInput.value);
    if (wOut) wOut.textContent = `${state.profile.weightKg} kg`;
    renderImageCard(false);
  });

  skipInput?.addEventListener('change', () => {
    state.profile.skipBody = skipInput.checked;
    renderBriefingControls();
    renderImageCard(false);
  });

  form?.addEventListener('submit', event => {
    event.preventDefault();
    state.stamped = true;
    renderImageCard(true);
    const frame = document.getElementById('image-card-frame');
    if (frame) {
      frame.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
      const title = document.getElementById('card-title');
      if (title) {
        title.setAttribute('tabindex', '-1');
        title.focus({ preventScroll: true });
      }
    }
  });
}

function renderImageCard(triggerStamp) {
  const frame = document.getElementById('image-card-frame');
  const statusEl = document.getElementById('live-status');
  const liveBarEl = document.getElementById('briefing-live-bar');
  const recInlineEl = document.getElementById('rec-plan-inline');
  if (!frame) return;

  const card = buildImageCard(state.profile, CONFIG);
  const svg = renderFlatlaySvg(card.flatlayKey, card.colors, {
    uid: 'live',
    ariaLabel: `${card.occasionLabel} ${card.genderLabel}装平铺搭配图：含外套、内搭、下装、包袋与鞋履`,
  });

  if (liveBarEl) {
    liveBarEl.innerHTML = `
      <span>当前客卡：${esc(card.occasionLabel)} · ${esc(card.genderLabel)} · ${esc(state.profile.ageRange)}</span>
      <strong>推荐 ${esc(card.recommended.label)}</strong>`;
  }
  if (recInlineEl) {
    recInlineEl.textContent = `建议 ${card.recommended.label}`;
  }

  frame.innerHTML = `
    <div class="card-header">
      <div>
        <p class="card-kicker">搭伴形象卡 · ${esc(card.occasionLabel)} · ${esc(card.genderLabel)}</p>
        <h3 id="card-title">${esc(card.title)}</h3>
      </div>
      <div class="card-seal" aria-hidden="true">${state.stamped ? '礼宾<br>已签' : '礼宾<br>简报'}</div>
    </div>

    <p class="card-summary">${esc(card.summaryMeta)} · ${esc(card.budgetMeta)}</p>

    <div class="flatlay-frame">${svg}</div>

    <div class="card-swatches" aria-label="推荐三色配色">
      ${card.colors.map(c => `
        <div class="swatch-chip">
          <span class="swatch-bar" style="background:${esc(c.hex)}" aria-hidden="true"></span>
          <div class="swatch-info">
            <span class="swatch-role">${esc(c.role)}</span>
            <span class="swatch-name">${esc(c.name)}</span>
          </div>
        </div>`).join('')}
    </div>

    <ul class="card-lines" aria-label="核心搭配建议">
      ${card.lines.map(line => `
        <li>
          <span class="line-tag">${esc(line.tag)}</span>
          <span>${esc(line.text)}</span>
        </li>`).join('')}
    </ul>

    <div class="card-foot">
      <div class="card-rec">
        <span>建议时长：${esc(card.recommended.plan.title)}</span>
        <strong class="num">${esc(card.recommended.label)}</strong>
      </div>
      <a class="card-book-btn" href="../../index.html#home">去预约</a>
      <p class="card-honest-note">${esc(card.note)}</p>
    </div>`;

  if (statusEl) {
    statusEl.textContent = `${card.occasionLabel} · ${card.genderLabel} · 已更新`;
  }

  if (triggerStamp && !prefersReducedMotion()) {
    frame.classList.remove('is-stamped');
    void frame.offsetWidth;
    frame.classList.add('is-stamped');
  }
}

function renderGuarantees() {
  const wrap = document.getElementById('guarantee-grid');
  if (!wrap) return;
  wrap.innerHTML = GUARANTEES.map(item => `
    <article class="guarantee-card">
      <span class="guarantee-roman">${esc(item.code)}</span>
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.text)}</p>
    </article>`).join('');
}

function prefersReducedMotion() {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// 桌面端柔和顶灯光锥轻微跟随（非触控且未开启减少动态）
function mountDeskLamp() {
  if (prefersReducedMotion()) return;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) return;

  let rafId = 0;
  let targetX = 78;
  let targetY = 12;

  const apply = () => {
    rafId = 0;
    document.documentElement.style.setProperty('--lamp-x', `${targetX.toFixed(1)}%`);
    document.documentElement.style.setProperty('--lamp-y', `${targetY.toFixed(1)}%`);
  };

  window.addEventListener('pointermove', event => {
    const w = window.innerWidth || 1440;
    const h = window.innerHeight || 900;
    targetX = 56 + (event.clientX / w) * 32;
    targetY = 6 + (event.clientY / h) * 20;
    if (!rafId) rafId = requestAnimationFrame(apply);
  }, { passive: true });
}

hydrateStaticChrome();
renderServicesAndPlans();
renderSceneFilters();
renderStylists();
renderBriefingControls();
bindSliderAndFormEvents();
renderImageCard(false);
renderGuarantees();
mountDeskLamp();
