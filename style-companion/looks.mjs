// 选场景看造型模块、搭配师风格示意映射与预约邀约函组件。
import { SCENES } from './config.mjs';
import { REFUND_COPY, RESOLVED } from './rules.mjs';
import { esc, yuan, mallDisclaimer } from './ui.mjs';
import { briefNeeds } from './brief.mjs';
import { pickPhoto } from './outfit-photos.mjs';

// 标题、颜色、单品和短句都取自 outfit-photos.mjs 的同一条照片，图文不各写一套。
export const LOOK_SCENES = [
  { id: 'commute', occasion: 'commute', code: '造型 01', label: '通勤' },
  { id: 'weekend', occasion: 'daily', code: '造型 02', label: '日常' },
  { id: 'date', occasion: 'date', code: '造型 03', label: '约会' },
  { id: 'travel', occasion: 'travel', code: '造型 04', label: '旅行' },
  { id: 'newyear', occasion: 'newyear', code: '造型 05', label: '过年' },
];

export const LOOK_GENDERS = [{ id: 'f', label: '女' }, { id: 'm', label: '男' }];

// 确保与 config.mjs 中的 SCENES 保持一致顺序
const ORDERED_SCENES = SCENES
  .map(entry => LOOK_SCENES.find(scene => scene.id === entry.id))
  .filter(Boolean);

export function getLookScene(id) {
  return ORDERED_SCENES.find(scene => scene.id === id) || ORDERED_SCENES[0];
}

export function resolveStylistsList(source) {
  const list = typeof source === 'function' ? source() : source;
  return Array.isArray(list) ? list : [];
}

export function countStylistsForScene(stylists, sceneId) {
  return resolveStylistsList(stylists)
    .filter(person => person.status === 'approved' && person.sceneIds?.includes(sceneId)).length;
}

export function getSceneStylistCount(source, sceneId) {
  return countStylistsForScene(source, sceneId);
}

const SWATCH_POOL = [
  { key: 'tailor', family: 'commute', src: './assets/swatch-tailor.webp', alt: '精纺西装外套与木桌剪裁细节风格示意', tone: 'dark' },
  { key: 'casual', family: 'casual', src: './assets/swatch-casual.webp', alt: '柔和中性色卫衣悬挂于植绒衣架风格示意', tone: 'light' },
  { key: 'retro', family: 'retro', src: './assets/swatch-retro.webp', alt: '灰黑与大地色外套层次悬挂陈列风格示意', tone: 'mid' },
  { key: 'atelier', family: 'commute', src: './assets/swatch-atelier.webp', alt: '中性色极简服装陈列架风格示意', tone: 'light' },
  { key: 'knit', family: 'casual', src: './assets/swatch-knit.webp', alt: '米白麻花针织开衫与灰绿色毛衣叠放风格示意', tone: 'mid' },
  { key: 'earth', family: 'retro', src: './assets/swatch-earth.webp', alt: '姜黄、象牙白与驼色三件坑条毛衣袖口风格示意', tone: 'mid' },
  { key: 'shirt', family: 'commute', src: './assets/swatch-shirt.webp', alt: '米白色亚麻衬衫整齐挂于木质衣架风格示意', tone: 'light' },
  { key: 'denim', family: 'casual', src: './assets/swatch-denim.webp', alt: '浅蓝水洗羊羔绒领牛仔外套悬挂静物风格示意', tone: 'light' },
];

const FAMILY_POOLS = {
  commute: ['tailor', 'atelier', 'shirt'],
  casual: ['casual', 'knit', 'denim'],
  retro: ['retro', 'earth'],
};

const FAMILY_SCENE_DEFAULT = {
  commute: 'commute',
  casual: 'weekend',
  retro: 'date',
};

const MOTIFS = {
  tailor: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M3 15 L15 3 M3 9 L9 3 M9 15 L15 9" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  casual: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><circle cx="6" cy="6" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="6" r="1.4" fill="currentColor" opacity="0.55"/><circle cx="6" cy="12" r="1.4" fill="currentColor" opacity="0.55"/></svg>',
  retro: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M4 2 V16 M9 2 V16 M14 2 V16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/></svg>',
  atelier: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 9 H15 M9 3 V15" fill="none" stroke="currentColor" stroke-width="1" opacity="0.6"/></svg>',
  knit: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M2 6 Q5.5 2 9 6 T16 6 M2 12 Q5.5 8 9 12 T16 12" fill="none" stroke="currentColor" stroke-width="1.35"/></svg>',
  earth: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><polygon points="9,2.5 15.5,9 9,15.5 2.5,9" fill="none" stroke="currentColor" stroke-width="1.35"/><circle cx="9" cy="9" r="2" fill="currentColor"/></svg>',
  shirt: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M3 5 H15 M3 9 H15 M3 13 H11" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/></svg>',
  denim: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M2 12 L12 2 M6 16 L16 6 M2 6 L6 2 M12 16 L16 12" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
};

// 8 位示例搭配师专属视觉档案：主色、材质、抽象织纹标识与同风格画廊配图一一绑定，杜绝串台。
const STYLIST_VISUAL_PROFILES = {
  s1: { swatchKey: 'tailor', styleFamily: 'commute', accentColor: '#1B352D', materialLabel: '墨绿 · 精纺毛料', gallerySceneId: 'commute', galleryAltSwatch: 'atelier' },
  s2: { swatchKey: 'casual', styleFamily: 'casual', accentColor: '#4A6B82', materialLabel: '雾蓝 · 轻磅棉', gallerySceneId: 'travel', galleryGender: 'm', galleryAltSwatch: 'denim' },
  s3: { swatchKey: 'retro', styleFamily: 'retro', accentColor: '#6B4226', materialLabel: '焦糖棕 · 灯芯绒', gallerySceneId: 'date', galleryAltSwatch: 'earth' },
  s4: { swatchKey: 'atelier', styleFamily: 'commute', accentColor: '#8F6A4A', materialLabel: '暖驼 · 垂感衣橱', gallerySceneId: 'newyear', galleryAltSwatch: 'shirt' },
  s5: { swatchKey: 'knit', styleFamily: 'casual', accentColor: '#5C7263', materialLabel: '灰松绿 · 麻花针织', gallerySceneId: 'weekend', galleryAltSwatch: 'casual' },
  s6: { swatchKey: 'earth', styleFamily: 'retro', accentColor: '#B07D2B', materialLabel: '姜黄 · 坑条羊毛', gallerySceneId: 'newyear', galleryGender: 'm', galleryAltSwatch: 'retro' },
  s7: { swatchKey: 'shirt', styleFamily: 'commute', accentColor: '#7A7366', materialLabel: '亚麻米 · 府绸衬衫', gallerySceneId: 'commute', galleryGender: 'm', galleryAltSwatch: 'atelier' },
  s8: { swatchKey: 'denim', styleFamily: 'casual', accentColor: '#3F5D75', materialLabel: '丹宁蓝 · 水洗斜纹', gallerySceneId: 'weekend', galleryGender: 'm', galleryAltSwatch: 'knit' },
};

const FAMILY_ACCENT = {
  commute: { accentColor: '#1B352D', materialLabel: '中性色 · 剪裁通勤' },
  casual: { accentColor: '#4A6B82', materialLabel: '柔和色 · 舒适休闲' },
  retro: { accentColor: '#6B4226', materialLabel: '大地色 · 复古层次' },
};

function stableHash(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function inferFamily(person) {
  const styleText = String(person?.styles || '');
  if (styleText.includes('休闲') || styleText.includes('运动') || styleText.includes('户外')) return 'casual';
  if (styleText.includes('复古') || styleText.includes('新中式') || styleText.includes('色彩')) return 'retro';
  if (styleText.includes('通勤') || styleText.includes('简约') || styleText.includes('极简')) return 'commute';
  const sceneIds = Array.isArray(person?.sceneIds) ? person.sceneIds : [];
  if (sceneIds.includes('weekend') || sceneIds.includes('travel')) return 'casual';
  if (sceneIds.includes('date') || sceneIds.includes('newyear')) return 'retro';
  return 'commute';
}

function resolveProfile(person) {
  const known = STYLIST_VISUAL_PROFILES[person?.id];
  if (known) return known;
  const family = inferFamily(person);
  const pool = FAMILY_POOLS[family];
  const hash = stableHash(String(person?.id || person?.name || 'stylist'));
  const swatchKey = pool[hash % pool.length];
  const galleryAltSwatch = pool.find(key => key !== swatchKey) || swatchKey;
  const sceneId = person?.sceneIds?.[0] || FAMILY_SCENE_DEFAULT[family];
  return {
    swatchKey,
    styleFamily: family,
    accentColor: FAMILY_ACCENT[family].accentColor,
    materialLabel: FAMILY_ACCENT[family].materialLabel,
    gallerySceneId: sceneId,
    galleryAltSwatch,
  };
}

export function getStylistVisual(person, _index = 0) {
  const profile = resolveProfile(person);
  const chosen = SWATCH_POOL.find(item => item.key === profile.swatchKey) || SWATCH_POOL[0];
  const name = String(person?.name || '搭');
  return {
    src: chosen.src,
    width: 800,
    height: 1000,
    alt: chosen.alt,
    tone: chosen.tone,
    initial: name.slice(-1),
    caption: '风格示意 · 非本人照片',
    accentColor: profile.accentColor,
    materialLabel: profile.materialLabel,
    styleFamily: profile.styleFamily,
    motifSvg: MOTIFS[chosen.key] || MOTIFS.atelier,
  };
}

export function getStylistGallery(person, index = 0) {
  const profile = resolveProfile(person);
  const main = getStylistVisual(person, index);
  const sceneLook = getLookScene(profile.gallerySceneId);
  const photo = pickPhoto(sceneLook.occasion, profile.galleryGender || 'f');
  const pool = FAMILY_POOLS[profile.styleFamily] || FAMILY_POOLS.commute;
  const altKey = pool.includes(profile.galleryAltSwatch) && profile.galleryAltSwatch !== profile.swatchKey
    ? profile.galleryAltSwatch
    : (pool.find(key => key !== profile.swatchKey) || profile.swatchKey);
  const altSwatch = SWATCH_POOL.find(item => item.key === altKey) || SWATCH_POOL.find(item => item.src !== main.src) || SWATCH_POOL[0];
  return [
    main,
    { src: photo.src, width: 900, height: 1200, alt: photo.alt, caption: sceneLook.label + '造型参考 · AI 示意图' },
    { src: altSwatch.src, width: 800, height: 1000, alt: altSwatch.alt, caption: '同风格面料参考' },
  ];
}

function renderPanelInner(scene, gender, matchCount) {
  const photo = pickPhoto(scene.occasion, gender);
  const genderLabel = LOOK_GENDERS.find(item => item.id === photo.gender).label;
  const swatches = photo.colors.map(color =>
    '<li class="look-swatch"><span class="look-swatch-chip" style="background:' + esc(color.hex) + '" aria-hidden="true"></span><span>' + esc(color.label) + '</span></li>',
  ).join('');
  const items = photo.items.map((item, idx) =>
    '<li class="look-item"><span class="look-item-idx">0' + (idx + 1) + '</span><span>' + esc(item) + '</span></li>',
  ).join('');
  return [
    '<div class="look-spread">',
    '<figure class="look-visual">',
    '<div class="look-frame">',
    '<img src="' + esc(photo.src) + '" width="900" height="1200" alt="' + esc(photo.alt) + '" loading="lazy" decoding="async">',
    '</div>',
    '<figcaption class="look-visual-meta"><span>AI 示意图 · 仅作风格参考</span><span>服装费用另计</span></figcaption>',
    '</figure>',
    '<div class="look-editorial">',
    '<p class="look-index">' + esc(scene.code) + ' · ' + esc(scene.label) + ' · ' + genderLabel + '</p>',
    '<h3 class="look-title">' + esc(photo.title) + '</h3>',
    '<ul class="look-lines">' + photo.lines.map(line => '<li>' + esc(line) + '</li>').join('') + '</ul>',
    '<ul class="look-palette" aria-label="主要配色">' + swatches + '</ul>',
    '<ol class="look-ledger" aria-label="图中单品">' + items + '</ol>',
    '<div class="look-cta-row">',
    '<button type="button" class="look-filter-btn" data-filter-scene="' + esc(scene.id) + '">',
    '筛选擅长「' + esc(scene.label) + '」的 ' + matchCount + ' 位搭配师 <span aria-hidden="true">→</span>',
    '</button>',
    '<span class="look-disclaimer">非搭配师真实作品</span>',
    '</div>',
    '</div>',
    '</div>',
  ].join('');
}

export function renderLookbookMarkup(stylists = [], activeId = 'commute', activeGender = 'f') {
  const active = getLookScene(activeId);
  const tabs = ORDERED_SCENES.map(scene => {
    const selected = scene.id === active.id;
    return [
      '<button type="button" role="tab"',
      ' id="look-tab-' + esc(scene.id) + '"',
      ' class="look-tab"',
      ' data-scene-tab="' + esc(scene.id) + '"',
      ' aria-selected="' + selected + '"',
      ' aria-controls="look-panel"',
      ' tabindex="' + (selected ? '0' : '-1') + '">',
      '<span class="look-tab-num">' + esc(scene.code.slice(-2)) + '</span>',
      '<span class="look-tab-label">' + esc(scene.label) + '</span>',
      '</button>',
    ].join('');
  }).join('');

  const genders = LOOK_GENDERS.map(({ id, label }) =>
    '<button type="button" class="look-gender" aria-pressed="' + (id === activeGender) + '" data-look-gender="' + id + '">' + label + '</button>',
  ).join('');

  return [
    '<section id="lookbook" class="lookbook" aria-labelledby="lookbook-heading">',
    '<div class="lookbook-head">',
    '<div>',
    '<p class="section-eyebrow">选场景看造型 · 风格参考志</p>',
    '<h2 id="lookbook-heading" class="section-title">先定今天去哪，再找合拍的人。</h2>',
    '</div>',
    '<div class="look-controls">',
    '<div class="look-tabs" role="tablist" aria-label="穿搭场景切换">' + tabs + '</div>',
    '<div class="look-genders" role="group" aria-label="看女款或男款">' + genders + '</div>',
    '</div>',
    '</div>',
    '<div id="look-panel" class="look-panel" role="tabpanel" aria-labelledby="look-tab-' + esc(active.id) + '">',
    renderPanelInner(active, activeGender, countStylistsForScene(stylists, active.id)),
    '</div>',
    '</section>',
  ].join('');
}

export function mountLookbook(container, { stylists = [], getStylists, onSelectScene, onSelectGender, initialScene = 'commute', initialGender = 'f' } = {}) {
  if (!container) return { setScene() {}, refresh() {}, destroy() {} };
  const tabs = [...container.querySelectorAll('[data-scene-tab]')];
  const genderButtons = [...container.querySelectorAll('[data-look-gender]')];
  const panel = container.querySelector('#look-panel');
  const readStylists = () => resolveStylistsList(getStylists || stylists);
  let activeSceneId = getLookScene(initialScene).id;
  let activeGender = initialGender;

  const bindFilterButton = scene => {
    const button = panel?.querySelector('[data-filter-scene]');
    button?.addEventListener('click', () => {
      onSelectScene?.(scene);
    });
  };

  const updateFilterButtonCount = () => {
    const scene = getLookScene(activeSceneId);
    const button = panel?.querySelector('[data-filter-scene]');
    if (!button) return;
    const count = countStylistsForScene(readStylists(), scene.id);
    button.dataset.filterScene = scene.id;
    button.innerHTML = '筛选擅长「' + esc(scene.label) + '」的 ' + count + ' 位搭配师 <span aria-hidden="true">→</span>';
  };

  const applyScene = (sceneId, { focusTab = false } = {}) => {
    const scene = getLookScene(sceneId);
    activeSceneId = scene.id;
    tabs.forEach(tab => {
      const selected = tab.dataset.sceneTab === scene.id;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focusTab) tab.focus();
    });
    if (panel) {
      panel.setAttribute('aria-labelledby', 'look-tab-' + scene.id);
      panel.classList.remove('is-switching');
      panel.innerHTML = renderPanelInner(scene, activeGender, countStylistsForScene(readStylists(), scene.id));
      void panel.offsetWidth;
      panel.classList.add('is-switching');
      bindFilterButton(scene);
    }
  };

  const onTabClick = event => {
    const id = event.currentTarget.dataset.sceneTab;
    applyScene(id);
  };

  const onGenderClick = event => {
    const gender = event.currentTarget.dataset.lookGender;
    if (gender === activeGender) return;
    activeGender = gender;
    genderButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lookGender === gender)));
    applyScene(activeSceneId);
    onSelectGender?.(gender);
  };

  const onTabKeyDown = event => {
    const index = tabs.indexOf(event.currentTarget);
    if (index < 0) return;
    let nextIndex = -1;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabs.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      applyScene(tabs[nextIndex].dataset.sceneTab, { focusTab: true });
    }
  };

  tabs.forEach(tab => {
    tab.addEventListener('click', onTabClick);
    tab.addEventListener('keydown', onTabKeyDown);
  });

  genderButtons.forEach(button => button.addEventListener('click', onGenderClick));

  bindFilterButton(getLookScene(activeSceneId));

  return {
    setScene: sceneId => applyScene(sceneId),
    refresh: () => updateFilterButtonCount(),
    destroy() {
      tabs.forEach(tab => {
        tab.removeEventListener('click', onTabClick);
        tab.removeEventListener('keydown', onTabKeyDown);
      });
      genderButtons.forEach(button => button.removeEventListener('click', onGenderClick));
    },
  };
}

export function describeInvitationOrder(order, name = '搭配师') {
  const status = String(order?.status || '待接单');
  const paidCents = Number.isInteger(order?.money?.paid) ? order.money.paid : 0;
  const refundCents = Number.isInteger(order?.settlement?.refund)
    ? order.settlement.refund
    : (Number.isInteger(order?.refund) ? order.refund : 0);
  const timeout = order?.timeout ? String(order.timeout) : '';
  const adjudicationReason = order?.adjudication?.reason ? String(order.adjudication.reason) : '';

  let title = '当前订单状态：' + status + '。';
  let subtitle = '这是演示，没有真的扣款，也不会通知对方。';
  let isCancelledOrClosed = false;

  if (status === '待接单') {
    title = '预约已提交，等' + name + '接单';
    subtitle = '这是演示，没有真的扣款，也不会通知对方。';
  } else if (status === '已接单') {
    title = name + '已接单，到时候见';
    subtitle = '只在约好的商场公共区域见面（演示）。';
  } else if (status === '服务中') {
    title = '正在和' + name + '逛街';
    subtitle = '有问题可以去订单里投诉（演示）。';
  } else if (status === '待确认') {
    title = '逛完了，等你确认';
    subtitle = '形象卡片在订单里。确认完成后可以写评价（演示）。';
  } else if (status === '已完成') {
    title = '这次陪逛已完成';
    subtitle = timeout
      ? timeout + '（演示）。'
      : '形象卡片和评价都在订单里（演示）。';
  } else if (status === '投诉处理中') {
    title = '投诉正在处理';
    subtitle = '有结果后，这里会更新状态和退款金额（演示）。';
  } else if (status === '已取消') {
    isCancelledOrClosed = true;
    title = timeout ? name + '没及时接单，已自动取消' : '这单已取消';
    subtitle = timeout
      ? timeout + '，退款金额在下面（演示）。'
      : '退款金额在下面（演示）。';
  } else if (status === '已拒单') {
    isCancelledOrClosed = true;
    title = name + '接不了这单，已退款';
    subtitle = '可以换个时间，或换一位搭配师（演示）。';
  } else if (status === '投诉已裁决·全额退款') {
    isCancelledOrClosed = true;
    title = '投诉有结果了，全额退款';
    subtitle = '退款金额和理由在下面（演示）。';
  } else if (status === '投诉已裁决·部分退款') {
    isCancelledOrClosed = true;
    title = '投诉有结果了，部分退款';
    subtitle = '退款金额和理由在下面（演示）。';
  } else if (status === '投诉已裁决·不退款') {
    isCancelledOrClosed = true;
    title = '投诉有结果了，不退款';
    subtitle = '理由在下面（演示）。';
  }

  const showRefund = refundCents > 0 || ['已取消', '已拒单', ...RESOLVED].includes(status);
  const refundLabel = refundCents > 0 && paidCents > 0 && refundCents === paidCents
    ? '已模拟退款 ' + yuan(refundCents) + '（全额）'
    : refundCents > 0
      ? '已模拟退款 ' + yuan(refundCents) + '（部分）'
      : '退款 ' + yuan(0);

  return {
    status,
    title,
    subtitle,
    paidCents,
    refundCents,
    showRefund,
    refundLabel,
    timeout,
    adjudicationReason,
    isCancelledOrClosed,
  };
}

// 棉纸双细线预约邀约函（实时读取 order.status 与实际退款，不显示平台分成）
export function renderInvitationCard(order, person, malls = []) {
  const info = describeInvitationOrder(order, person?.name);
  const needs = order.brief ? briefNeeds(order.brief) : null;
  const mall = malls.find(entry => entry.name === order.mall);
  const address = mall?.address || ('广州 · ' + (person?.area || ''));
  const code = String(order.id || '').slice(0, 8).toUpperCase();
  const slotRange = order.start + ':00–' + (order.start + order.hours) + ':00';
  const refundExtras = [
    info.timeout ? '<p class="invitation-detail-line">' + esc(info.timeout) + '</p>' : '',
    info.adjudicationReason ? '<p class="invitation-detail-line">裁决理由：' + esc(info.adjudicationReason) + '</p>' : '',
  ].join('');
  return [
    '<article class="invitation-card" aria-label="预约邀约函">',
    '<div class="invitation-inner">',
    '<div class="invitation-top">',
    '<span class="invitation-kicker">搭伴 · 预约邀约函（演示）</span>',
    '<div class="invitation-top-meta"><span class="status">' + esc(info.status) + '</span><span class="invitation-no">NO. ' + esc(code) + '</span></div>',
    '</div>',
    '<h1 class="invitation-title">' + esc(info.title) + '</h1>',
    '<p class="invitation-sub">' + esc(info.subtitle) + '</p>',
    '<dl class="invitation-grid">',
    '<div><dt>搭配师</dt><dd>' + esc(person?.name || '示例搭配师') + '<span>' + esc(person?.styles || '') + ' · 实名状态：演示，未核验</span></dd></div>',
    '<div><dt>见面时间</dt><dd>' + esc(order.date) + ' ' + esc(slotRange) + '<span>共 ' + esc(order.hours) + ' 小时 · ' + esc(info.status) + '</span></dd></div>',
    '<div><dt>公共商场</dt><dd>' + esc(order.mall) + '<span>' + esc(address) + '</span></dd></div>',
    '<div><dt>本单服务费</dt><dd class="invitation-money">' + yuan(info.paidCents) + '<span>不含商品和交通费用</span></dd></div>',
    '</dl>',
    info.showRefund ? '<div class="invitation-refund"><strong>退款</strong><p>' + esc(info.refundLabel) + '</p>' + refundExtras + '</div>' : '',
    '<div class="invitation-note"><strong>需求记录</strong>',
    needs ? '<p>场合：' + esc(needs[0]) + '</p><p>服务：' + esc(needs[1]) + '</p>' + (order.brief.note ? '<p>备注：' + esc(order.brief.note) + '</p>' : '')
      : '<p>' + esc(order.note) + '</p>',
    '</div>',
    '<p class="invitation-foot">' + REFUND_COPY + '。' + mallDisclaimer + '</p>',
    '<div class="invitation-actions">',
    '<a class="button" href="#orders">前往我的订单</a>',
    '<a class="button quiet" href="#home">返回首页继续浏览</a>',
    '</div>',
    '</div>',
    '</article>',
  ].join('');
}
