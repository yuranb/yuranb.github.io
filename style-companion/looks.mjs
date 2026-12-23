// 按场合看搭配模块、搭配师风格示意映射与预约邀约函组件。
import { SCENES } from './config.mjs';
import { REFUND_COPY, RESOLVED } from './rules.mjs';
import { meetingPlace, meetingPlan, orderCode } from './meeting.mjs';
import { esc, yuan, mallDisclaimer, meetingRows } from './ui.mjs';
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

const MOTIFS = {
  s1: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M3 15 L15 3 M3 9 L9 3 M9 15 L15 9" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  s2: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><circle cx="6" cy="6" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="6" r="1.4" fill="currentColor" opacity="0.55"/><circle cx="6" cy="12" r="1.4" fill="currentColor" opacity="0.55"/></svg>',
  s3: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M4 2 V16 M9 2 V16 M14 2 V16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-dasharray="3 2"/></svg>',
  s4: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><rect x="3" y="3" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3 9 H15 M9 3 V15" fill="none" stroke="currentColor" stroke-width="1" opacity="0.6"/></svg>',
  s5: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M2 6 Q5.5 2 9 6 T16 6 M2 12 Q5.5 8 9 12 T16 12" fill="none" stroke="currentColor" stroke-width="1.35"/></svg>',
  s6: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><polygon points="9,2.5 15.5,9 9,15.5 2.5,9" fill="none" stroke="currentColor" stroke-width="1.35"/><circle cx="9" cy="9" r="2" fill="currentColor"/></svg>',
  s7: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M3 5 H15 M3 9 H15 M3 13 H11" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="square"/></svg>',
  s8: '<svg viewBox="0 0 18 18" width="16" height="16" aria-hidden="true"><path d="M2 12 L12 2 M6 16 L16 6 M2 6 L6 2 M12 16 L16 12" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
};

// 8 位示例搭配师各有一张平铺封面 assets/covers/<id>.webp，详情页两张副图是同一张封面的局部，不借别人的，也不借首页的。
const STYLIST_VISUAL_PROFILES = {
  s1: {
    styleFamily: 'commute', accentColor: '#3A3B3F', materialLabel: '炭灰 · 双排扣西装',
    alt: '平铺搭配：炭灰双排扣西装、白衬衫、炭灰西裤、黑色乐福鞋和皮带', details: ['西装领口', '黑色乐福鞋'],
  },
  s2: {
    styleFamily: 'casual', accentColor: '#A08C70', materialLabel: '燕麦色 · 连帽卫衣',
    alt: '平铺搭配：燕麦色连帽卫衣、灰色运动裤、灰蓝棒球帽、帆布包和白色板鞋', details: ['卫衣帽子', '棒球帽和帆布包'],
  },
  s3: {
    styleFamily: 'retro', accentColor: '#4A2E1E', materialLabel: '深棕 · 灯芯绒',
    alt: '平铺搭配：深棕灯芯绒西装、酒红毛衣、格纹百褶裙、棕色雕花皮鞋和邮差包', details: ['灯芯绒领口', '棕色邮差包'],
  },
  s4: {
    styleFamily: 'commute', accentColor: '#16181A', materialLabel: '米白配黑 · 长衬衫',
    alt: '平铺搭配：米白长衬衫、黑色西裤、黑色手提包和银色手镯', details: ['衬衫领口', '黑色手提包'],
  },
  s5: {
    styleFamily: 'casual', accentColor: '#6F7D66', materialLabel: '灰绿 · 运动面料',
    alt: '平铺搭配：灰绿半拉链运动上衣、黑色短裤、橙色跑鞋、腰包和水壶', details: ['半拉链领口', '橙色跑鞋'],
  },
  s6: {
    styleFamily: 'retro', accentColor: '#B4822F', materialLabel: '驼色配姜黄 · 羊毛',
    alt: '平铺搭配：驼色系带大衣、姜黄毛衣、琥珀色项链、墨绿围巾和棕色短靴', details: ['姜黄毛衣和项链', '棕色短靴'],
  },
  s7: {
    styleFamily: 'commute', accentColor: '#8FA9C4', materialLabel: '浅蓝配米白 · 半裙',
    alt: '平铺搭配：浅蓝衬衫、米白长裙、裸粉平底鞋、灰褐手提包和珍珠耳钉', details: ['衬衫领口', '平底鞋和手提包'],
  },
  s8: {
    styleFamily: 'casual', accentColor: '#3F5D75', materialLabel: '丹宁蓝 · 牛仔',
    alt: '平铺搭配：水洗牛仔外套、白色 T 恤、黑色工装裤、黑色高帮帆布鞋和红色毛线帽', details: ['牛仔外套领口', '红色毛线帽'],
  },
};

const FAMILY_ACCENT = {
  commute: { motif: 's1', accentColor: '#1B352D', materialLabel: '中性色 · 剪裁通勤' },
  casual: { motif: 's2', accentColor: '#4A6B82', materialLabel: '柔和色 · 舒适休闲' },
  retro: { motif: 's3', accentColor: '#6B4226', materialLabel: '大地色 · 复古层次' },
};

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
  if (known) return { ...known, cover: person.id };
  // 新入驻的搭配师还没有自己的图，用姓名、风格和配色占位，不借别人的。
  const family = inferFamily(person);
  return { styleFamily: family, ...FAMILY_ACCENT[family], cover: '' };
}

export function getStylistVisual(person, _index = 0) {
  const { cover, motif, alt, accentColor, materialLabel, styleFamily } = resolveProfile(person);
  return {
    src: cover && './assets/covers/' + cover + '.webp',
    width: 720,
    height: 960,
    alt,
    name: String(person?.name || ''),
    styles: String(person?.styles || ''),
    caption: cover ? 'AI 示意图 · 非本人照片' : '还没有搭配图',
    accentColor,
    materialLabel,
    styleFamily,
    motifSvg: MOTIFS[cover || motif],
  };
}

// 有封面放封面，没有就放占位：姓名、风格和配色，都是本人资料里的。
export function coverMarkup(visual, attrs = '') {
  if (visual.src) {
    return '<img src="' + esc(visual.src) + '" width="' + visual.width + '" height="' + visual.height + '" alt="' + esc(visual.alt) + '"' + attrs + ' decoding="async">';
  }
  return '<div class="cover-blank" style="--stylist-accent:' + esc(visual.accentColor) + '"><strong>' + esc(visual.name) + '</strong><span>' + esc(visual.styles) + '</span></div>';
}

export function getStylistGallery(person, index = 0) {
  const { cover, details = [] } = resolveProfile(person);
  return [getStylistVisual(person, index), ...details.map((text, i) => ({
    src: './assets/covers/' + cover + '-' + (i + 1) + '.webp',
    width: 400,
    height: 500,
    alt: text + '，封面图局部',
    caption: text + ' · AI 示意图',
  }))];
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
    '<figcaption class="look-visual-meta"><span>AI 示意图，只作参考</span><span>衣服另付，买不买由你</span></figcaption>',
    '</figure>',
    '<div class="look-editorial">',
    '<p class="look-index">' + esc(scene.code) + ' · ' + esc(scene.label) + ' · ' + genderLabel + '</p>',
    '<h3 class="look-title">' + esc(photo.title) + '</h3>',
    '<ul class="look-lines">' + photo.lines.map(line => '<li>' + esc(line) + '</li>').join('') + '</ul>',
    '<ul class="look-palette" aria-label="主要配色">' + swatches + '</ul>',
    '<ol class="look-ledger" aria-label="图中单品">' + items + '</ol>',
    '<div class="look-cta-row">',
    '<button type="button" class="look-filter-btn" data-filter-scene="' + esc(scene.id) + '">',
    '看 ' + matchCount + ' 位擅长「' + esc(scene.label) + '」的搭配师 <span aria-hidden="true">→</span>',
    '</button>',
    '<span class="look-disclaimer">不是搭配师的真实作品</span>',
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
    '<p class="section-eyebrow">按场合看搭配</p>',
    '<h2 id="lookbook-heading" class="section-title">今天要去哪？先看看怎么穿。</h2>',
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
    button.innerHTML = '看 ' + count + ' 位擅长「' + esc(scene.label) + '」的搭配师 <span aria-hidden="true">→</span>';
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
    title = name + '已接单，' + order.start + ':00 在' + (order.meet || order.mall) + '见';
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
  const code = orderCode(order);
  const meeting = meetingPlan(order, person?.name || '搭配师', 'customer');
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
    '<div><dt>公共商场</dt><dd>' + esc(meetingPlace(order)) + '<span>' + esc(address) + '</span></dd></div>',
    '<div><dt>本单服务费</dt><dd class="invitation-money">' + yuan(info.paidCents) + '<span>不含商品和交通费用</span></dd></div>',
    '</dl>',
    meeting.length ? '<section class="meeting-plan"><h2>怎么碰头</h2>' + meetingRows(meeting) + '</section>' : '',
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
