// 选场景看造型模块、搭配师风格示意映射与预约邀约函组件。
import { SCENES } from './config.mjs';
import { REFUND_COPY, RESOLVED } from './rules.mjs';
import { esc, yuan, mallDisclaimer } from './ui.mjs';

export const LOOK_SCENES = [
  {
    id: 'commute',
    code: '造型 01',
    label: '通勤',
    subtitleTag: '职场日常',
    title: '利落剪裁，从早会穿到傍晚。',
    subtitle: '以挺括衬衫与中性色外套建立骨架，减少清晨搭配决策，适配广州室内冷气与户外温差。',
    image: './assets/look-commute.webp',
    width: 960,
    height: 1200,
    alt: '白色挺括衬衫悬挂于深色木质衣架的简约通勤造型示意图',
    palette: [
      { name: '象牙白', hex: '#EDEBE4' },
      { name: '深墨绿', hex: '#132C24' },
      { name: '胡桃木', hex: '#6A4E3B' },
    ],
    fabricNote: '高支棉府绸 + 精纺薄羊毛，垂顺不易皱。',
    budgetHint: '参考置装 400–1,000 元 · 服装费用另计',
    items: [
      { part: '内搭', piece: '高支纯棉廓形衬衫', detail: '微落肩不紧绷，单穿或叠搭皆利落' },
      { part: '外层', piece: '无衬里中性色西装或薄风衣', detail: '应对商场与写字楼冷气，脱下易收纳' },
      { part: '下装', piece: '垂感直筒西裤', detail: '腰线自然抬高，久坐后折痕较浅' },
    ],
  },
  {
    id: 'weekend',
    code: '造型 02',
    label: '周末',
    subtitleTag: '城市漫步',
    title: '松弛有度，留足走街与试穿的空间。',
    subtitle: '用低饱和棉麻与柔软针织营造呼吸感，适合咖啡馆、美术馆与半日漫步。',
    image: './assets/look-weekend.webp',
    width: 960,
    height: 1200,
    alt: '米白与燕麦色针织棉质衣物整齐叠放的周末松弛造型示意图',
    palette: [
      { name: '燕麦米', hex: '#DDD5C7' },
      { name: '雾灰白', hex: '#EAECE8' },
      { name: '暖石色', hex: '#9E9689' },
    ],
    fabricNote: '水洗亚麻混纺 + 轻量针织，透气亲肤。',
    budgetHint: '参考置装 200–700 元 · 服装费用另计',
    items: [
      { part: '上装', piece: '宽松针织开衫或卫衣', detail: '柔化肩线，活动自在不显拖沓' },
      { part: '内衬', piece: '重磅圆领白 T 或棉质长袖', detail: '领口挺括耐洗，可与多色下装互搭' },
      { part: '鞋履', piece: '低跟乐福或浅色软底休闲鞋', detail: '兼顾全天步行舒适度与比例收束' },
    ],
  },
  {
    id: 'date',
    code: '造型 03',
    label: '约会',
    subtitleTag: '晚间赴约',
    title: '克制柔和，在安静灯光里自有质感。',
    subtitle: '以浅米色坑条针织套装搭配极简配饰，柔和轮廓衬托自然神态，适合晚餐与看展。',
    image: './assets/look-date.webp',
    width: 960,
    height: 1200,
    alt: '浅米色坑条针织上衣与长裤静置搭配干花花瓶的约会造型示意图',
    palette: [
      { name: '暖象牙', hex: '#EDE7DC' },
      { name: '浅驼灰', hex: '#B9AEA0' },
      { name: '炭石黑', hex: '#26292B' },
    ],
    fabricNote: '细坑条精梳棉或羊毛混纺针织，垂感舒展不紧绷。',
    budgetHint: '参考置装 400–1,000 元 · 服装费用另计',
    items: [
      { part: '上装', piece: '半高领坑条针织衫', detail: '柔化肩颈线条，单穿利落、叠穿不显厚' },
      { part: '下装', piece: '同色系阔腿针织长裤', detail: '纵顺纹理拉长比例，坐卧自如' },
      { part: '外搭', piece: '浅灰或深墨绿短外套', detail: '微凉晚风下增加层次与色彩对比' },
    ],
  },
  {
    id: 'travel',
    code: '造型 04',
    label: '旅行',
    subtitleTag: '轻装出行',
    title: '三件外套轮换，轻松搭出五日衣橱。',
    subtitle: '围绕橄榄绿工装、驼色风衣与牛仔夹克的叠穿比例，让短途出行兼顾防风耐脏与上镜耐看。',
    image: './assets/look-travel.webp',
    width: 960,
    height: 1200,
    alt: '橄榄绿夹克、驼色风衣、黑色外套、米白开衫与牛仔衣悬挂陈列的旅行胶囊衣橱示意图',
    palette: [
      { name: '驼色卡其', hex: '#AD8864' },
      { name: '苔藓橄榄', hex: '#4F5948' },
      { name: '水洗丹宁', hex: '#6A839B' },
    ],
    fabricNote: '防风斜纹棉 + 轻薄针织开衫，耐穿易卷叠。',
    budgetHint: '参考置装 500–1,200 元 · 服装费用另计',
    items: [
      { part: '外层', piece: '中长款驼色风衣或橄榄外套', detail: '抵御温差与阵风，搭裙裤均协调' },
      { part: '叠穿', piece: '米白针织开衫与牛仔夹克', detail: '室内外自由增减，不易显沉闷' },
      { part: '鞋帽', piece: '浅色软帽与低跟单鞋', detail: '统一中性色系，减轻行李件数' },
    ],
  },
];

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
  { key: 'tailor', src: './assets/swatch-tailor.webp', alt: '精纺西装外套与木桌剪裁细节风格示意', tone: 'dark' },
  { key: 'casual', src: './assets/swatch-casual.webp', alt: '柔和中性色卫衣悬挂于植绒衣架风格示意', tone: 'light' },
  { key: 'retro', src: './assets/swatch-retro.webp', alt: '灰黑与大地色外套层次悬挂陈列风格示意', tone: 'mid' },
  { key: 'atelier', src: './assets/swatch-atelier.webp', alt: '中性色极简服装陈列架风格示意', tone: 'light' },
  { key: 'knit', src: './assets/swatch-knit.webp', alt: '米白麻花针织开衫与灰绿色毛衣叠放风格示意', tone: 'mid' },
  { key: 'earth', src: './assets/swatch-earth.webp', alt: '姜黄、象牙白与驼色三件坑条毛衣袖口风格示意', tone: 'mid' },
  { key: 'shirt', src: './assets/swatch-shirt.webp', alt: '米白色亚麻衬衫整齐挂于木质衣架风格示意', tone: 'light' },
  { key: 'denim', src: './assets/swatch-denim.webp', alt: '浅蓝水洗羊羔绒领牛仔外套悬挂静物风格示意', tone: 'light' },
];

const STYLIST_SWATCH_MAP = {
  s1: 'tailor',
  s2: 'casual',
  s3: 'retro',
  s4: 'atelier',
  s5: 'knit',
  s6: 'earth',
  s7: 'shirt',
  s8: 'denim',
};

function stableHash(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getStylistVisual(person, _index = 0) {
  let key = STYLIST_SWATCH_MAP[person?.id];
  if (!key) {
    const hash = stableHash(String(person?.id || person?.name || 'stylist'));
    const styleText = String(person?.styles || '');
    if (styleText.includes('休闲') || styleText.includes('运动')) {
      const pool = ['casual', 'denim', 'knit'];
      key = pool[hash % pool.length];
    } else if (styleText.includes('通勤')) {
      const pool = ['tailor', 'atelier', 'shirt'];
      key = pool[hash % pool.length];
    } else if (styleText.includes('复古')) {
      const pool = ['retro', 'earth'];
      key = pool[hash % pool.length];
    } else {
      key = SWATCH_POOL[hash % SWATCH_POOL.length].key;
    }
  }
  const chosen = SWATCH_POOL.find(item => item.key === key) || SWATCH_POOL[0];
  const name = String(person?.name || '搭');
  return {
    src: chosen.src,
    width: 800,
    height: 1000,
    alt: chosen.alt,
    tone: chosen.tone,
    initial: name.slice(-1),
    caption: '风格示意 · 非本人照片',
  };
}

export function getStylistGallery(person, index = 0) {
  const main = getStylistVisual(person, index);
  const sceneId = person?.sceneIds?.[0] || 'commute';
  const sceneLook = getLookScene(sceneId);
  const altSwatch = SWATCH_POOL.find(item => item.src !== main.src) || SWATCH_POOL[0];
  return [
    main,
    { src: sceneLook.image, width: sceneLook.width, height: sceneLook.height, alt: sceneLook.alt, caption: sceneLook.label + '造型参考' },
    { src: altSwatch.src, width: 800, height: 1000, alt: altSwatch.alt, caption: '面料与陈列参考' },
  ];
}

function renderPanelInner(scene, matchCount) {
  const swatches = scene.palette.map(swatch =>
    '<li class="look-swatch"><span class="look-swatch-chip" style="background:' + esc(swatch.hex) + '" aria-hidden="true"></span><span>' + esc(swatch.name) + '</span></li>',
  ).join('');
  const items = scene.items.map((item, idx) =>
    '<li class="look-item">'
    + '<span class="look-item-idx">0' + (idx + 1) + '</span>'
    + '<span class="look-item-part">' + esc(item.part) + '</span>'
    + '<div class="look-item-body"><strong>' + esc(item.piece) + '</strong><small>' + esc(item.detail) + '</small></div>'
    + '</li>',
  ).join('');
  return [
    '<div class="look-spread">',
    '<figure class="look-visual">',
    '<div class="look-frame">',
    '<img src="' + esc(scene.image) + '" width="' + scene.width + '" height="' + scene.height + '" alt="' + esc(scene.alt) + '" decoding="async">',
    '<span class="look-badge">造型示意图 · 仅作风格方向参考</span>',
    '</div>',
    '<figcaption class="look-visual-meta"><span>' + esc(scene.code) + ' · ' + esc(scene.subtitleTag) + '</span><span>' + esc(scene.budgetHint) + '</span></figcaption>',
    '</figure>',
    '<div class="look-editorial">',
    '<p class="look-index">' + esc(scene.code) + ' · ' + esc(scene.label) + '</p>',
    '<h3 class="look-title">' + esc(scene.title) + '</h3>',
    '<p class="look-subtitle">' + esc(scene.subtitle) + '</p>',
    '<ul class="look-palette" aria-label="建议配色">' + swatches + '</ul>',
    '<p class="look-fabric"><strong>面料建议：</strong>' + esc(scene.fabricNote) + '</p>',
    '<ol class="look-ledger" aria-label="参考单品构成">' + items + '</ol>',
    '<div class="look-cta-row">',
    '<button type="button" class="look-filter-btn" data-filter-scene="' + esc(scene.id) + '">',
    '筛选擅长「' + esc(scene.label) + '」的 ' + matchCount + ' 位搭配师 <span aria-hidden="true">→</span>',
    '</button>',
    '<span class="look-disclaimer">非搭配师真实作品，仅作风格沟通参考</span>',
    '</div>',
    '</div>',
    '</div>',
  ].join('');
}

export function renderLookbookMarkup(stylists = [], activeId = 'commute') {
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

  return [
    '<section id="lookbook" class="lookbook" aria-labelledby="lookbook-heading">',
    '<div class="lookbook-head">',
    '<div>',
    '<p class="section-eyebrow">选场景看造型 · 风格参考志</p>',
    '<h2 id="lookbook-heading" class="section-title">先定今天去哪，再找合拍的人。</h2>',
    '</div>',
    '<div class="look-tabs" role="tablist" aria-label="穿搭场景切换">' + tabs + '</div>',
    '</div>',
    '<div id="look-panel" class="look-panel" role="tabpanel" aria-labelledby="look-tab-' + esc(active.id) + '">',
    renderPanelInner(active, countStylistsForScene(stylists, active.id)),
    '</div>',
    '</section>',
  ].join('');
}

export function mountLookbook(container, { stylists = [], getStylists, onSelectScene, initialScene = 'commute' } = {}) {
  if (!container) return { setScene() {}, refresh() {}, destroy() {} };
  const tabs = [...container.querySelectorAll('[data-scene-tab]')];
  const panel = container.querySelector('#look-panel');
  const readStylists = () => resolveStylistsList(getStylists || stylists);
  let activeSceneId = getLookScene(initialScene).id;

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
      panel.innerHTML = renderPanelInner(scene, countStylistsForScene(readStylists(), scene.id));
      // 触发一次轻量淡入重绘（遵循 prefers-reduced-motion）
      void panel.offsetWidth;
      panel.classList.add('is-switching');
      bindFilterButton(scene);
    }
  };

  const onTabClick = event => {
    const id = event.currentTarget.dataset.sceneTab;
    applyScene(id);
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

  bindFilterButton(getLookScene(activeSceneId));

  return {
    setScene: sceneId => applyScene(sceneId),
    refresh: () => updateFilterButtonCount(),
    destroy() {
      tabs.forEach(tab => {
        tab.removeEventListener('click', onTabClick);
        tab.removeEventListener('keydown', onTabKeyDown);
      });
    },
  };
}

export function describeInvitationOrder(order) {
  const status = String(order?.status || '待接单');
  const paidCents = Number.isInteger(order?.money?.paid) ? order.money.paid : 0;
  const refundCents = Number.isInteger(order?.settlement?.refund)
    ? order.settlement.refund
    : (Number.isInteger(order?.refund) ? order.refund : 0);
  const timeout = order?.timeout ? String(order.timeout) : '';
  const adjudicationReason = order?.adjudication?.reason ? String(order.adjudication.reason) : '';

  let title = '当前订单状态：' + status + '。';
  let subtitle = '本页为本地模拟订单状态凭证，不会产生真实扣款或通知对方。';
  let isCancelledOrClosed = false;

  if (status === '待接单') {
    title = '已为您生成本次陪逛邀约。';
    subtitle = '本页为本地模拟支付成功后的演示凭证，不会产生真实扣款或通知对方。';
  } else if (status === '已接单') {
    title = '搭配师已接单，请按约定时间赴约。';
    subtitle = '本页展示最新订单状态，见面地点仅限所选公共商场区域（演示）。';
  } else if (status === '服务中') {
    title = '本次陪逛服务进行中。';
    subtitle = '搭配师已签到，如需协助请回到订单页使用投诉流程（演示）。';
  } else if (status === '待确认') {
    title = '服务已结束，请确认订单完成。';
    subtitle = '确认完成后可在我的订单页提交评价（演示）。';
  } else if (status === '已完成') {
    title = '本次陪逛订单已完成。';
    subtitle = timeout
      ? timeout + '，本页展示最新订单记录（演示）。'
      : '本页展示最新已完成订单记录，可在我的订单页查看评价（演示）。';
  } else if (status === '投诉处理中') {
    title = '本单正在投诉处理中。';
    subtitle = '管理员完成裁决后，本页状态与退款金额将自动更新（演示）。';
  } else if (status === '已取消') {
    isCancelledOrClosed = true;
    title = timeout ? '本单已超时取消。' : '本单已取消。';
    subtitle = timeout
      ? timeout + '，实际退款金额见下方说明（演示，不产生真实交易）。'
      : '本单已结束，实际退款金额见下方说明（演示，不产生真实交易）。';
  } else if (status === '已拒单') {
    isCancelledOrClosed = true;
    title = '搭配师已拒单，本单已退款。';
    subtitle = '该时段已释放，实际退款金额见下方说明（演示，不产生真实交易）。';
  } else if (status === '投诉已裁决·全额退款') {
    isCancelledOrClosed = true;
    title = '投诉已裁决，本单全额退款。';
    subtitle = '裁决结果已更新，实际退款金额见下方说明（演示，不产生真实交易）。';
  } else if (status === '投诉已裁决·部分退款') {
    isCancelledOrClosed = true;
    title = '投诉已裁决，本单部分退款。';
    subtitle = '裁决结果已更新，实际退款金额见下方说明（演示，不产生真实交易）。';
  } else if (status === '投诉已裁决·不退款') {
    isCancelledOrClosed = true;
    title = '投诉已裁决，本单不退款。';
    subtitle = '裁决结果已更新，本单无模拟退款（演示，不产生真实交易）。';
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
  const info = describeInvitationOrder(order);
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
    info.showRefund ? '<div class="invitation-refund"><strong>实际退款说明</strong><p>' + esc(info.refundLabel) + '</p>' + refundExtras + '</div>' : '',
    '<div class="invitation-note"><strong>需求记录</strong><p>' + esc(order.note) + '</p></div>',
    '<p class="invitation-foot">' + REFUND_COPY + '。' + mallDisclaimer + '</p>',
    '<div class="invitation-actions">',
    '<a class="button" href="#orders">前往我的订单</a>',
    '<a class="button quiet" href="#home">返回首页继续浏览</a>',
    '</div>',
    '</div>',
    '</article>',
  ].join('');
}
