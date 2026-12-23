import { CONFIG, SCENES } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, boundary, mallDisclaimer } from './ui.mjs';
import { renderHeroMarkup, mountHero, updateHeroPrice } from './hero.mjs';
import { renderLookbookMarkup, mountLookbook, getStylistVisual, LOOK_GENDERS } from './looks.mjs';
import { renderServiceOverviewMarkup, mountServiceOverview, updateServicePlanPrices, renderSampleCardsMarkup } from './service-showcase.mjs';

export const SCENE_STORAGE_KEY = 'style-companion-scene';
export const FILTERS_STORAGE_KEY = 'style-companion-filters';
export const LOOK_STORAGE_KEY = 'style-companion-look';

const FILTER_KEYS = ['query', 'area', 'scene', 'style', 'language', 'budget', 'time'];

function safeSessionStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch {
    return null;
  }
}

export function syncSceneStorage(storage, sceneId) {
  if (!storage) return;
  try {
    const value = String(sceneId || '').trim();
    if (value) storage.setItem(SCENE_STORAGE_KEY, value);
    else storage.removeItem(SCENE_STORAGE_KEY);
  } catch {
    // 忽略不可用存储
  }
}

export function readSavedFilters(storage) {
  const empty = { query: '', area: '', scene: '', style: '', language: '', budget: '', time: '' };
  if (!storage) return empty;
  try {
    const raw = storage.getItem(FILTERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const key of FILTER_KEYS) {
          if (typeof parsed[key] === 'string') empty[key] = parsed[key];
        }
      }
    }
    const sceneOnly = storage.getItem(SCENE_STORAGE_KEY);
    if (!empty.scene && sceneOnly) empty.scene = sceneOnly;
  } catch {
    // 忽略异常数据
  }
  return empty;
}

export function writeSavedFilters(storage, filters) {
  if (!storage) return;
  try {
    const clean = {};
    let hasValue = false;
    for (const key of FILTER_KEYS) {
      const val = String(filters?.[key] || '');
      clean[key] = val;
      if (val) hasValue = true;
    }
    if (hasValue) storage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(clean));
    else storage.removeItem(FILTERS_STORAGE_KEY);
    syncSceneStorage(storage, clean.scene);
  } catch {
    // 忽略不可用存储
  }
}

// 只记正在看女款还是男款照片，不代表客户性别，也不参与筛选和下单。
export function readSavedLook(storage) {
  try {
    const saved = storage?.getItem(LOOK_STORAGE_KEY);
    return LOOK_GENDERS.some(item => item.id === saved) ? saved : 'f';
  } catch {
    return 'f';
  }
}

export function writeSavedLook(storage, look) {
  try {
    storage?.setItem(LOOK_STORAGE_KEY, look);
  } catch {
    // 忽略不可用存储
  }
}

export function clearHomeSessionState(storage = safeSessionStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(SCENE_STORAGE_KEY);
    storage.removeItem(FILTERS_STORAGE_KEY);
    storage.removeItem(LOOK_STORAGE_KEY);
  } catch {
    // 忽略不可用存储
  }
}

// 只有从详情页直接回到首页，才停在那位搭配师的卡片；其他进入方式一律从顶部开始。
export function createDetailReturn() {
  let cardId = '';
  let resetting = false;
  return {
    navigate(oldHash, newHash) {
      const toHome = ['', '#', '#home'].includes(newHash);
      cardId = toHome && !resetting && oldHash.startsWith('#detail/') ? oldHash.slice('#detail/'.length) : '';
      resetting = false;
    },
    // 重置时 app.mjs 会渲染两次首页，标记要留到地址变化那一次才用掉。
    reset() {
      resetting = true;
      cardId = '';
    },
    take() {
      const id = cardId;
      cardId = '';
      return id;
    },
  };
}

const detailReturn = createDetailReturn();

// 整个页面只绑一次，不随首页卸载：在其他页面点“重置演示数据”也要清掉筛选。
export function bindHomeSession(doc, win, storage = safeSessionStorage()) {
  // 捕获阶段先清掉，再轮到按钮自己的重置处理去渲染首页。
  doc.addEventListener('click', event => {
    if (!event.target?.closest?.('#reset')) return;
    clearHomeSessionState(storage);
    detailReturn.reset();
  }, true);
  // app.mjs 引入本模块后才注册自己的 hashchange，所以这里先记下来源，再轮到它渲染首页。
  win.addEventListener('hashchange', event => {
    detailReturn.navigate(new URL(event.oldURL).hash, new URL(event.newURL).hash);
  });
}

if (typeof document !== 'undefined') bindHomeSession(document, window);

export function filterToggleText(expanded, count) {
  if (expanded) return '收起';
  return count ? '筛选（' + count + '）' : '筛选';
}

function summarizeFilters(filters) {
  const parts = [];
  if (filters.query) parts.push('关键词「' + filters.query + '」');
  if (filters.area) parts.push(filters.area);
  if (filters.scene) {
    const scene = SCENES.find(entry => entry.id === filters.scene);
    if (scene) parts.push(scene.label);
  }
  if (filters.style) parts.push(filters.style);
  if (filters.language) parts.push(filters.language);
  if (filters.budget) parts.push((Number(filters.budget) / 100) + '元以内');
  if (filters.time) parts.push(filters.time + ':00起');
  return parts;
}

function card(person, index, config) {
  const visual = getStylistVisual(person, index);
  const ratingMarkup = person.rating === null
    ? '<span class="stylist-rating is-new">新入驻</span>'
    : '<span class="stylist-rating">★ ' + esc(person.rating) + ' · 示例评分</span>';
  return [
    '<article class="stylist-card" data-stylist-id="' + esc(person.id) + '" style="--stylist-accent:' + esc(visual.accentColor) + '">',
    '<figure class="look-plate">',
    '<img src="' + esc(visual.src) + '" width="' + visual.width + '" height="' + visual.height + '" alt="' + esc(visual.alt) + '" loading="lazy" decoding="async">',
    '<span class="look-plate-monogram" aria-hidden="true">' + esc(visual.initial) + '</span>',
    '<figcaption class="look-plate-caption">' + esc(visual.caption) + '</figcaption>',
    '</figure>',
    '<div class="stylist-card-body">',
    '<div class="stylist-card-top"><h3>' + esc(person.name) + '</h3>' + ratingMarkup + '</div>',
    '<p class="stylist-area">广州 · ' + esc(person.area) + '</p>',
    '<p class="stylist-signature"><span class="stylist-swatch-dot" aria-hidden="true"></span><span class="stylist-motif" aria-hidden="true">' + visual.motifSvg + '</span><span>' + esc(visual.materialLabel) + '</span></p>',
    '<p class="stylist-bio">' + esc(person.bio) + '</p>',
    '<div class="pills"><span class="tag">' + esc(person.styles) + '</span><span class="tag">' + esc(person.languages) + '</span></div>',
    '<p class="stylist-meta">擅长：' + esc(person.scene) + '<br>商品预算参考：' + esc(person.budget) + '</p>',
    '</div>',
    '<div class="stylist-foot">',
    '<div class="price">' + yuan(config.hourlyCents) + '<small> / 小时</small></div>',
    '<a class="button stylist-link" data-stylist-link="' + esc(person.id) + '" href="#detail/' + esc(person.id) + '">了解并预约 →</a>',
    '</div>',
    '</article>',
  ].join('');
}

export function home(ctx) {
  const storage = safeSessionStorage();
  const savedFilters = readSavedFilters(storage);
  const initialLookScene = SCENES.some(s => s.id === savedFilters.scene) ? savedFilters.scene : 'commute';
  const initialLook = readSavedLook(storage);

  $('#main').innerHTML = [
    renderHeroMarkup(ctx.state.config),
    '<div class="home-interior">',
    renderServiceOverviewMarkup(ctx.state.config),
    renderSampleCardsMarkup(),
    renderLookbookMarkup(ctx.state.stylists, initialLookScene, initialLook),
    '<section id="discover" class="discover-section" aria-label="寻找搭配师">',
    '<p class="section-eyebrow">搭配师名录 · 广州开放商圈</p>',
    '<div class="filters-bar" id="filters-bar">',
    '<span class="filters-summary" id="filters-summary">全部搭配师</span>',
    '<div class="filters-bar-actions">',
    '<button type="button" class="filters-clear-inline" id="filters-clear-inline" hidden>清空</button>',
    '<button type="button" class="filter-toggle" id="filter-toggle" aria-expanded="false" aria-controls="filters">筛选</button>',
    '</div>',
    '</div>',
    '<form id="filters" class="filters is-mobile-collapsed">',
    '<label>搜索<input name="query" placeholder="试试：通勤、旅行、小禾"></label>',
    '<label>广州商圈<select name="area">' + option('', '全部商圈') + options(CONFIG.areas) + '</select></label>',
    '<label>穿搭场景<select name="scene">' + option('', '全部场景') + SCENES.map(scene => option(scene.id, scene.label)).join('') + '</select></label>',
    '<label>风格<select name="style">' + option('', '全部风格') + options(['简约通勤', '休闲运动', '复古层次']) + '</select></label>',
    '<label>语言<select name="language">' + option('', '不限语言') + options(['粤语', '普通话']) + '</select></label>',
    '<label>服务费 / 小时<select name="budget">' + option('', '不限') + option('20000', '200 元以内') + option('30000', '300 元以内') + '</select></label>',
    '<label>可约时间<select name="time">' + option('', '不限时段') + option('10', '10:00 开始') + option('14', '14:00 开始') + option('19', '19:00 开始') + '</select></label>',
    '</form>',
    '<div class="section-head"><h2 id="results-heading" tabindex="-1">了解不同风格的搭配师</h2><small id="count"></small></div>',
    '<p class="directory-verify-note">所有人物、评价与示意配图均为虚构示例；实名状态与学生认证均为「演示，未核验」，不收集真实身份信息。</p>',
    '<div id="active-scene-bar" class="active-scene-bar" aria-live="polite"></div>',
    '<div id="results" class="grid"></div>',
    '<p class="subtle directory-foot-note">目前仅开放广州公共商场；卡片配图仅作风格示意，非搭配师本人照片。</p>',
    '</section>',
    '<section class="trust">',
    '<div class="trust-item"><b>01 / 了解服务内容</b><p>' + boundary + '。</p></div>',
    '<div class="trust-item"><b>02 / 公共区域见面</b><p>双方须年满 18 岁。' + mallDisclaimer + '</p></div>',
    '<div class="trust-item"><b>03 / 取消与投诉</b><p>' + REFUND_COPY + '。签到后只能通过投诉处理。</p></div>',
    '</section>',
    '<section class="recruit"><div><h2>会搭衣服，也愿意陪人逛？</h2>',
    '<p data-recruit-copy>欢迎在广州公共商场分享你的搭配经验，不保证单量。具体入驻条件与收入规则请在入驻页查看。</p></div>',
    '<button id="join" class="quiet">了解演示入驻申请</button></section>',
    '</div>',
  ].join('');

  const form = $('#filters');
  for (const key of FILTER_KEYS) {
    if (form?.elements?.[key] && savedFilters[key]) {
      form.elements[key].value = savedFilters[key];
    }
  }

  let currentCtx = ctx;
  const matchStylists = filters => currentCtx.state.stylists.filter(person => person.status === 'approved'
    && (!filters.query || (person.name + person.styles + person.bio + person.scene).includes(filters.query))
    && (!filters.area || person.area === filters.area)
    && (!filters.scene || person.sceneIds.includes(filters.scene))
    && (!filters.style || person.styles === filters.style)
    && (!filters.language || person.languages.includes(filters.language))
    && (!filters.budget || currentCtx.state.config.hourlyCents <= Number(filters.budget))
    && (!filters.time || (person.available[0] <= Number(filters.time) && person.available[1] > Number(filters.time))));

  const toggleBtn = $('#filter-toggle');
  let activeFilterCount = 0;
  const syncToggleText = () => {
    if (toggleBtn) toggleBtn.textContent = filterToggleText(toggleBtn.getAttribute('aria-expanded') === 'true', activeFilterCount);
  };

  const updateFiltersBar = filters => {
    const summaryEl = $('#filters-summary');
    const clearBtn = $('#filters-clear-inline');
    const parts = summarizeFilters(filters);
    if (summaryEl) summaryEl.textContent = parts.length ? '已筛选：' + parts.join(' · ') : '全部搭配师';
    if (clearBtn) clearBtn.hidden = parts.length === 0;
    activeFilterCount = parts.length;
    syncToggleText();
  };

  const renderSceneBar = sceneId => {
    const bar = $('#active-scene-bar');
    if (!bar) return;
    const scene = SCENES.find(entry => entry.id === sceneId);
    if (!scene) {
      bar.innerHTML = '';
      return;
    }
    bar.innerHTML = '<span>当前按「<strong>' + esc(scene.label) + '</strong>」场景筛选搭配师</span>'
      + '<button type="button" class="active-scene-clear" id="clear-scene-filter">查看全部搭配师</button>';
    $('#clear-scene-filter').onclick = () => {
      const sceneSelect = $('#filters')?.elements?.scene;
      if (sceneSelect) sceneSelect.value = '';
      syncSceneStorage(storage, '');
      filter();
      (sceneSelect?.getClientRects().length ? sceneSelect : $('#results-heading'))?.focus({ preventScroll: true });
    };
  };

  const filter = () => {
    const activeForm = $('#filters');
    if (!activeForm) return;
    const filters = Object.fromEntries(new FormData(activeForm));
    writeSavedFilters(storage, filters);
    updateFiltersBar(filters);
    renderSceneBar(filters.scene);
    const found = matchStylists(filters);
    $('#count').textContent = found.length + ' 位可了解';
    $('#results').innerHTML = found.length
      ? found.map((person, index) => card(person, index, currentCtx.state.config)).join('')
      : '<p class="empty">暂无符合条件的搭配师，试试调整筛选。</p>';
  };

  const setFiltersExpanded = expanded => {
    form?.classList.toggle('is-mobile-collapsed', !expanded);
    toggleBtn?.setAttribute('aria-expanded', String(expanded));
    syncToggleText();
  };
  toggleBtn?.addEventListener('click', () => {
    const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
    setFiltersExpanded(!expanded);
  });
  $('#filters-clear-inline')?.addEventListener('click', () => {
    form?.reset();
    filter();
    toggleBtn?.focus({ preventScroll: true });
  });

  const destroyHero = mountHero($('#hero-stage'));
  const destroyServiceOverview = mountServiceOverview($('#service-overview'));
  const lookbook = mountLookbook($('#lookbook'), {
    stylists: currentCtx.state.stylists,
    initialScene: initialLookScene,
    initialGender: initialLook,
    onSelectGender: look => writeSavedLook(storage, look),
    getStylists: () => currentCtx.state.stylists,
    onSelectScene(scene) {
      const activeForm = $('#filters');
      activeForm.elements.scene.value = scene.id;
      const filters = Object.fromEntries(new FormData(activeForm));
      if (matchStylists(filters).length === 0) {
        activeForm.reset();
        activeForm.elements.scene.value = scene.id;
      }
      syncSceneStorage(storage, scene.id);
      filter();
      const target = $('#results-heading');
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      target?.focus?.({ preventScroll: true });
    },
  });

  ctx.onCleanup?.(() => {
    destroyHero();
    destroyServiceOverview();
    lookbook.destroy();
  });

  // 原地刷新首屏价格、方案三档价格、场景人数与列表，不销毁丝绸上下文，也不出现搭配师到手金额。
  ctx.onRefresh?.(nextCtx => {
    currentCtx = nextCtx;
    updateHeroPrice($('#hero-stage'), currentCtx.state.config);
    updateServicePlanPrices($('#service-overview'), currentCtx.state.config);
    lookbook.refresh();
    filter();
  });

  form.oninput = filter;
  form.onchange = filter;
  form.onsubmit = event => event.preventDefault();
  $('#join').onclick = () => currentCtx.setRole('stylist', 'apply');
  filter();

  // 从详情页返回时恢复停在原来的卡片（晚于 app.mjs 的 scrollToTopAndFocus）。
  const lastCardId = detailReturn.take();
  if (lastCardId && typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const targetCard = [...document.querySelectorAll('.stylist-card')]
        .find(el => el.dataset.stylistId === lastCardId);
      if (targetCard) {
        targetCard.scrollIntoView({ behavior: 'instant', block: 'center' });
        targetCard.querySelector('[data-stylist-link]')?.focus({ preventScroll: true });
      }
    }));
  }
}
