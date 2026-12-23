import { CONFIG, SCENES } from './config.mjs';
import { REFUND_COPY, price } from './rules.mjs';
import { planChoice, sessionStore as safeSessionStorage } from './plan-choice.mjs';
import { sceneReason } from './stylist-copy.mjs';
import { $, esc, yuan, option, options, boundary } from './ui.mjs';
import { renderHeroMarkup, mountHero, updateHeroPrice } from './hero.mjs';
import { renderLookbookMarkup, mountLookbook, getStylistVisual, coverMarkup, LOOK_GENDERS } from './looks.mjs';
import { renderServiceOverviewMarkup, mountServiceOverview, updateServicePlanPrices, renderSampleCardsMarkup, mountSampleCards, markPickedPlan } from './service-showcase.mjs';

export const SCENE_STORAGE_KEY = 'style-companion-scene';
export const FILTERS_STORAGE_KEY = 'style-companion-filters';
export const LOOK_STORAGE_KEY = 'style-companion-look';

const FILTER_KEYS = ['query', 'area', 'scene', 'style', 'language', 'time'];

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
  const empty = { query: '', area: '', scene: '', style: '', language: '', time: '' };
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
  planChoice.clear();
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
  if (filters.time) parts.push(filters.time + ':00起');
  return parts;
}

// 已选方案的提示：选了什么、多少钱，进详情后还能改。
export function planBarMarkup(saved, config, stored = true) {
  if (!saved) return '';
  return '<span>已选「<strong>' + esc(saved.title) + '</strong>」，' + saved.hours + ' 小时 ' + yuan(price(saved.hours, config).paid)
    + '。选好人就按这个约，也可以再改。' + (stored ? '' : '浏览器没存下来，刷新后要重选。') + '</span>'
    + '<button type="button" class="active-scene-clear" id="clear-plan">不选了</button>';
}

// 从几点开始、逛几小时，都要落在这位搭配师的可约范围里。具体哪天有空，进详情才知道。
export function fitsHours(person, start, hours) {
  const from = start || person.available[0];
  return from >= person.available[0] && from + hours <= person.available[1];
}

export function findStylists(stylists, filters, hours = 1) {
  return stylists.filter(person => person.status === 'approved'
    && (!filters.query || (person.name + person.styles + person.bio + person.scene).includes(filters.query))
    && (!filters.area || person.area === filters.area)
    && (!filters.scene || person.sceneIds.includes(filters.scene))
    && (!filters.style || person.styles === filters.style)
    && (!filters.language || person.languages.includes(filters.language))
    && fitsHours(person, Number(filters.time) || 0, hours));
}

export function countText(count, filters, saved) {
  if (!count) return '0 位符合';
  return count + (saved || summarizeFilters(filters).length ? ' 位符合，空档看详情' : ' 位搭配师');
}

export function emptyText(filters, saved) {
  const start = Number(filters.time);
  if (start && saved && start + saved.hours > 21) {
    return start + ':00 开始逛 ' + saved.hours + ' 小时，就超过 21:00 了。换个早点的时间，或选短一点的方案。';
  }
  return '没有合适的人，放宽一点筛选试试。';
}

// 筛完没有人时说清楚是哪几个条件凑不到一起。选了商圈才给“放宽商圈”，点了才跨区。
// elsewhere 是其他条件不变、不限商圈时有几位。
export function emptyMarkup(filters, saved, elsewhere = 0) {
  const start = Number(filters.time);
  if (!filters.area || (start && saved && start + saved.hours > 21)) {
    return '<div class="empty"><p>' + emptyText(filters, saved) + '</p></div>';
  }
  const others = summarizeFilters({ ...filters, area: '' });
  if (saved) others.push(saved.hours + ' 小时');
  return '<div class="empty"><p><strong>' + esc(filters.area) + '没有符合的搭配师（0 位）</strong></p>'
    + (others.length ? '<p>其他条件：' + esc(others.join(' · ')) + '</p>' : '')
    + (elsewhere
      ? '<p>不限商圈的话有 ' + elsewhere + ' 位。</p><button type="button" class="quiet" id="widen-area">放宽商圈</button>'
      : '<p>换到其他商圈也没有，去掉一两个条件再试。</p>')
    + '</div>';
}

export function directoryPrice(config) {
  return '都是 ' + yuan(config.hourlyCents) + ' / 小时';
}

export function stylistCard(person, index, sceneId = '') {
  const visual = getStylistVisual(person, index);
  const scene = SCENES.find(entry => entry.id === sceneId);
  const ratingMarkup = person.rating === null
    ? '<span class="stylist-rating is-new">新入驻</span>'
    : '<span class="stylist-rating">★ ' + esc(person.rating) + ' · 示例评分</span>';
  return [
    '<article class="stylist-card" data-stylist-id="' + esc(person.id) + '" style="--stylist-accent:' + esc(visual.fabric) + '">',
    '<figure class="look-plate">',
    '<div class="look-fabric" data-weave="' + esc(visual.weave) + '">',
    '<span class="look-mark" aria-hidden="true">' + esc(visual.mark) + '</span>',
    coverMarkup(visual, ' loading="lazy"'),
    '</div>',
    visual.band?.length ? '<div class="look-band" aria-hidden="true">' + visual.band.map(color => '<i style="background:' + esc(color) + '"></i>').join('') + '</div>' : '',
    '<figcaption class="look-plate-caption">' + esc(visual.caption) + '</figcaption>',
    '</figure>',
    '<div class="stylist-card-body">',
    '<div class="stylist-card-top"><h3>' + esc(person.name) + '</h3>' + ratingMarkup + '</div>',
    '<p class="stylist-bio">' + esc(person.bio) + '</p>',
    scene ? '<p class="stylist-reason"><b>' + esc(scene.label) + '：</b>' + esc(sceneReason(person, scene.id)) + '</p>' : '',
    '<dl class="stylist-facts">',
    '<div><dt>商圈</dt><dd>' + esc(person.area) + '</dd></div>',
    '<div><dt>买衣预算</dt><dd>' + esc(person.budget) + '</dd></div>',
    '</dl>',
    '<p class="stylist-meta">' + esc(person.styles) + ' · ' + esc(person.languages) + '</p>',
    '</div>',
    '<a class="button stylist-link" data-stylist-link="' + esc(person.id) + '" href="#detail/' + esc(person.id) + '" aria-label="查看并预约' + esc(person.name) + '">查看并预约 <span aria-hidden="true">→</span></a>',
    '</article>',
  ].join('');
}

// 首屏图一到，就先取前两张封面。等滑到了才取，弱网下会和途中的示例图抢，要三秒多才看得到人。
export function loadFirstCovers(heroPhoto, getCovers) {
  const load = () => {
    for (const cover of [...getCovers()].slice(0, 2)) {
      cover.fetchPriority = 'high';
      cover.loading = 'eager';
    }
  };
  if (heroPhoto.complete) load();
  else heroPhoto.addEventListener('load', load, { once: true });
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
    '<p class="section-eyebrow">搭配师 · 广州</p>',
    '<div class="section-head"><h2 id="results-heading" tabindex="-1">挑一个合适的人</h2><p class="directory-count"><span id="count" role="status"></span><span id="directory-price">' + directoryPrice(ctx.state.config) + '</span></p></div>',
    '<div id="active-plan-bar" class="active-scene-bar" aria-live="polite"></div>',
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
    '<label>可约时间<select name="time">' + option('', '不限时段') + option('10', '10:00 开始') + option('14', '14:00 开始') + option('19', '19:00 开始') + '</select></label>',
    '</form>',
    '<div id="active-scene-bar" class="active-scene-bar" aria-live="polite"></div>',
    '<p class="directory-verify-note">人物和评价都是虚构示例，配图不是本人照片。实名和学生认证只是「演示，未核验」。</p>',
    '<div id="results" class="grid"></div>',
    '</section>',
    '<section class="trust">',
    '<div class="trust-item"><b>01 / 只陪逛，给建议</b><p>' + boundary + '。</p></div>',
    '<div class="trust-item"><b>02 / 在公共区域见面</b><p>双方须年满 18 岁。见面地点只能从列出的公共商场里选。</p></div>',
    '<div class="trust-item"><b>03 / 取消与投诉</b><p>' + REFUND_COPY + '。签到后想退款，要走投诉。</p></div>',
    '</section>',
    '<section class="recruit"><div><h2>会搭衣服，也愿意陪人逛？</h2>',
    '<p data-recruit-copy>在广州的公共商场陪客户逛，给搭配建议。不保证有单，条件和收入规则都写在入驻页。</p></div>',
    '<button id="join" class="quiet">看看怎么入驻（演示）</button></section>',
    '</div>',
  ].join('');

  const form = $('#filters');
  for (const key of FILTER_KEYS) {
    if (form?.elements?.[key] && savedFilters[key]) {
      form.elements[key].value = savedFilters[key];
    }
  }

  let currentCtx = ctx;
  const matchStylists = filters => findStylists(currentCtx.state.stylists, filters, planChoice.get()?.hours);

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
    bar.innerHTML = '<span>正在看擅长「<strong>' + esc(scene.label) + '</strong>」的搭配师</span>'
      + '<button type="button" class="active-scene-clear" id="clear-scene-filter">看全部</button>';
    $('#clear-scene-filter').onclick = () => {
      const sceneSelect = $('#filters')?.elements?.scene;
      if (sceneSelect) sceneSelect.value = '';
      syncSceneStorage(storage, '');
      filter();
      focusInView(sceneSelect?.getClientRects().length ? sceneSelect : $('#results-heading'));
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
    const saved = planChoice.get();
    $('#count').textContent = countText(found.length, filters, saved);
    $('#results').innerHTML = found.length
      ? found.map((person, index) => stylistCard(person, index, filters.scene)).join('')
      : emptyMarkup(filters, saved, matchStylists({ ...filters, area: '' }).length);
    const widen = $('#widen-area');
    if (widen) widen.onclick = () => {
      activeForm.elements.area.value = '';
      filter();
      focusInView($('#results-heading'));
    };
  };

  // 焦点移到哪，那里就要在屏幕上。已经看得见时 nearest 不会滚动。
  const focusInView = (target, block = 'nearest') => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block });
    target?.focus({ preventScroll: true });
  };
  const goToDirectory = () => focusInView($('#results-heading'), 'start');

  // 方案提示和三张价格卡的选中状态一起更新。
  const renderPlan = () => {
    const saved = planChoice.get();
    const bar = $('#active-plan-bar');
    const markup = planBarMarkup(saved, currentCtx.state.config, planChoice.isSaved());
    markPickedPlan($('#service-overview'), saved?.plan);
    // 后台同步也会走到这里，内容没变就不重画，免得抢走按钮上的焦点。
    if (bar.dataset.markup === markup) return;
    bar.dataset.markup = markup;
    bar.innerHTML = markup;
    const clear = $('#clear-plan');
    if (clear) clear.onclick = () => {
      planChoice.clear();
      renderPlan();
      filter();
      focusInView($('#results-heading'));
    };
  };
  $('#service-overview').addEventListener('click', event => {
    const button = event.target.closest('[data-plan-pick]');
    if (!button) return;
    planChoice.pick(button.dataset.planPick);
    renderPlan();
    filter();
    goToDirectory();
  });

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
  const destroySampleCards = mountSampleCards($('#sample-cards-grid'));
  const lookbook = mountLookbook($('#lookbook'), {
    // 新 looks.mjs 不用这项；缓存里的旧版切场合时靠它数人数，缺了会显示 0 位。
    getStylists: () => currentCtx.state.stylists,
    initialScene: initialLookScene,
    initialGender: initialLook,
    onSelectGender: look => writeSavedLook(storage, look),
    onSelectScene(scene) {
      const activeForm = $('#filters');
      activeForm.elements.scene.value = scene.id;
      // 只换场合，你已经选好的商圈和其他条件都留着；没人就在结果里说明。
      filter();
      goToDirectory();
    },
  });

  ctx.onCleanup?.(() => {
    destroyHero();
    destroyServiceOverview();
    destroySampleCards();
    lookbook.destroy();
  });

  // 原地刷新首屏价格、方案三档价格与列表，不销毁丝绸上下文，也不出现搭配师到手金额。
  ctx.onRefresh?.(nextCtx => {
    currentCtx = nextCtx;
    updateHeroPrice($('#hero-stage'), currentCtx.state.config);
    updateServicePlanPrices($('#service-overview'), currentCtx.state.config);
    $('#directory-price').textContent = directoryPrice(currentCtx.state.config);
    renderPlan();
    filter();
  });

  form.oninput = filter;
  form.onchange = filter;
  form.onsubmit = event => event.preventDefault();
  $('#join').onclick = () => currentCtx.setRole('stylist', 'apply');
  renderPlan();
  filter();
  loadFirstCovers($('.hero-look-front'), () => document.querySelectorAll('.stylist-card img'));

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
