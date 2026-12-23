// 首页“从头到脚，帮你搭好”服务总览（衣物平铺照片，不出现人物）与示例形象卡片。
import { SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, SAMPLE_CARDS } from './service-content.mjs';
import { HEAD_TO_TOE_SRC, pickPhoto } from './outfit-photos.mjs';
import { price } from './rules.mjs';
import { esc, yuan } from './ui.mjs';
import { photoPurpose } from './card-example.mjs';

// 每一档比前一档多带走什么，一眼能比。完整服务范围在上面的六项清单里。
const PLAN_TAKE = {
  focus: ['逛完带走', ['1 套搭配', '1 张形象卡片']],
  full: ['比 1 小时多带走', ['发型建议', '鞋、包和配饰怎么配']],
  image: ['比 2 小时多带走', ['适合你的颜色', '适合你的版型', '第二套搭配']],
};

const FIRST_TIME_PLAN = 'full';

// 首页只留一句，完整说明在搭配师详情页。
const STEP_LINES = ['选场合和服务，身高体重可不填', '先聊平时怎么穿', '进店试，买不买由你', '你选的几项都写在上面'];

// 首页每项一行，完整说明仍在 service-content.mjs。整体分析看的是全身，图上没有对应单品，所以不编号。
const SERVICE_LINES = {
  analysis: '适合你的颜色、版型和风格',
  hair: '长度、刘海、发色，不剪不染',
  outfit: '上衣、裤裙、外套，进店试',
  shoes: '看场合，也看要走多少路',
  bags: '大小和颜色，跟整套配得上',
  accessories: '挑一两件就够',
};
const NUMBERED = SERVICES.filter(item => item.id !== 'analysis');
const numberOf = id => String(NUMBERED.findIndex(item => item.id === id) + 1).padStart(2, '0');

const HEAD_TO_TOE_ALT = '从头到脚平铺搭配图：木梳、灰蓝针织帽、酒红围巾、驼色短外套配米白内搭、深棕长裤、棕色系带皮鞋、棕色手提包、金色项链和手链';

// 编号点压在单品边上，位置按 900×1200 原图的百分比。每项只标一处，编号和清单一一对应。
const PHOTO_PINS = [
  { service: 'hair', x: 26, y: 13 },
  { service: 'outfit', x: 35, y: 47 },
  { service: 'shoes', x: 21, y: 68 },
  { service: 'bags', x: 45, y: 71 },
  { service: 'accessories', x: 73, y: 11 },
];

function renderHeadToToePhoto() {
  const pins = PHOTO_PINS.map(pin => {
    return '<span class="service-pin" aria-hidden="true" style="left:' + pin.x + '%;top:' + pin.y + '%" data-service-pin="' + pin.service + '">' + numberOf(pin.service) + '</span>';
  }).join('');
  return '<div class="service-photo"><img data-src="' + esc(HEAD_TO_TOE_SRC) + '" width="900" height="1200" alt="' + HEAD_TO_TOE_ALT + '" decoding="async">' + pins + '</div>';
}

function renderPlanPriceText(hours, config) {
  return yuan(price(hours, config).paid);
}

export function updateServicePlanPrices(container, config) {
  if (!container) return;
  container.querySelectorAll('[data-plan-price]').forEach(el => {
    const hours = Number(el.dataset.planPrice);
    if (Number.isInteger(hours) && hours >= 1 && hours <= 8) {
      el.textContent = renderPlanPriceText(hours, config);
    }
  });
}

export function renderServiceOverviewMarkup(config) {
  const rows = SERVICES.map(item => {
    const isLead = item.id === 'analysis';
    return [
      '<li class="service-row' + (isLead ? ' is-featured' : '') + '" data-service-row="' + esc(item.id) + '">',
      '<span class="service-row-idx">' + (isLead ? '整体' : numberOf(item.id)) + '</span>',
      '<strong>' + esc(item.label) + '</strong>',
      '<span class="service-row-line">' + SERVICE_LINES[item.id] + '</span>',
      '</li>',
    ].join('');
  }).join('');

  const plans = PLANS.map(plan => {
    const [takeLabel, takeItems] = PLAN_TAKE[plan.id];
    const featured = plan.id === FIRST_TIME_PLAN;
    return [
      '<article class="plan-card' + (featured ? ' is-featured' : '') + '" data-plan-card="' + esc(plan.id) + '">',
      '<div class="plan-card-head">',
      '<span class="plan-card-hours">' + esc(plan.hours) + ' 小时</span>',
      '<strong class="plan-card-price" data-plan-price="' + esc(plan.hours) + '">' + esc(renderPlanPriceText(plan.hours, config)) + '</strong>',
      '</div>',
      featured ? '<p class="plan-advice">第一次来建议这个</p>' : '',
      '<h3 class="plan-title" id="plan-title-' + esc(plan.id) + '">' + esc(plan.title) + '</h3>',
      '<p class="plan-text">' + esc(plan.text) + '</p>',
      '<div class="plan-take"><p>' + takeLabel + '</p><ul>' + takeItems.map(item => '<li>' + item + '</li>').join('') + '</ul></div>',
      '<button type="button" class="' + (featured ? '' : 'quiet ') + 'plan-pick" data-plan-pick="' + esc(plan.id) + '" aria-describedby="plan-title-' + esc(plan.id) + '">按这个方案选人</button>',
      '</article>',
    ].join('');
  }).join('');

  const steps = SERVICE_STEPS.map((step, idx) => [
    '<li class="service-step">',
    '<span class="service-step-num">0' + (idx + 1) + '</span>',
    '<h4>' + esc(step.title) + '</h4>',
    '<p>' + STEP_LINES[idx] + '</p>',
    '</li>',
  ].join('')).join('');

  return [
    '<section id="service-overview" class="service-showcase" aria-labelledby="service-overview-heading">',
    '<div class="service-spread">',
    '<figure class="service-figure-plate">',
    renderHeadToToePhoto(),
    '<figcaption class="service-figure-caption">AI 示意图，编号对应清单</figcaption>',
    '</figure>',
    '<div class="service-ledger-wrap">',
    '<p class="section-eyebrow">服务内容 · 从头到脚</p>',
    '<h2 id="service-overview-heading" class="service-title" tabindex="-1">从头到脚，帮你搭好。</h2>',
    '<p class="service-lead">先看你适合什么，再一样样搭成一套。</p>',
    '<ul class="service-ledger" aria-label="六项服务内容">' + rows + '</ul>',
    '</div>',
    '</div>',
    '<div class="service-plans-band">',
    '<div class="service-subhead">',
    '<p class="section-eyebrow">时长和价格</p>',
    '<h3 class="service-subtitle">看你想解决什么，再定约多久</h3>',
    '</div>',
    '<div class="plan-options">' + plans + '</div>',
    '<p class="service-plan-note">' + esc(PLAN_NOTE) + '</p>',
    '</div>',
    '<div class="service-steps-band">',
    '<div class="service-subhead">',
    '<p class="section-eyebrow">服务流程</p>',
    '<h3 class="service-subtitle">一次陪逛，就这四步</h3>',
    '</div>',
    '<ol class="service-steps" aria-label="服务流程">' + steps + '</ol>',
    '</div>',
    '</section>',
  ].join('');
}

// 这张图紧挨首屏，loading="lazy" 会提前一千多像素下载，所以滚到附近才给地址。
function loadPhotoWhenNear(photo) {
  const show = () => { photo.src = photo.dataset.src; };
  if (typeof IntersectionObserver !== 'function') {
    show();
    return () => {};
  }
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    show();
  });
  observer.observe(photo);
  return () => observer.disconnect();
}

export function mountServiceOverview(container) {
  if (!container) return () => {};
  const rows = [...container.querySelectorAll('[data-service-row]')];
  const pins = [...container.querySelectorAll('[data-service-pin]')];

  const setActive = id => {
    rows.forEach(row => row.classList.toggle('is-active', Boolean(id) && row.dataset.serviceRow === id));
    pins.forEach(pin => pin.classList.toggle('is-active', Boolean(id) && pin.dataset.servicePin === id));
  };

  const handlers = [];
  rows.forEach(row => {
    const id = row.dataset.serviceRow;
    const onEnter = () => setActive(id);
    const onLeave = () => setActive('');
    row.addEventListener('pointerenter', onEnter);
    row.addEventListener('pointerleave', onLeave);
    handlers.push([row, onEnter, onLeave]);
  });

  pins.forEach(pin => {
    const id = pin.dataset.servicePin;
    const onEnter = () => setActive(id);
    const onLeave = () => setActive('');
    pin.addEventListener('pointerenter', onEnter);
    pin.addEventListener('pointerleave', onLeave);
    handlers.push([pin, onEnter, onLeave]);
  });

  const stopPhoto = loadPhotoWhenNear(container.querySelector('img[data-src]'));

  return () => {
    stopPhoto();
    handlers.forEach(([el, onEnter, onLeave]) => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
    });
  };
}

const shortLine = text => String(text).replace(/。$/, '');

// 3 小时方案的示例：两套搭配加两条结论。颜色和单品都取自这两张照片。
export const FULL_SAMPLE = {
  photos: [pickPhoto('commute', 'm'), pickPhoto('date', 'm')],
  badge: '3 小时示例 · 人物虚构',
  title: '上班一套，约会一套',
  facts: ['通勤和约会', '男', '178 cm'],
  colors: [['藏蓝', '#23232c'], ['沙色', '#c9b096'], ['白色', '#ece9ea']],
  fit: '上衣合肩，裤子选直筒',
  why: '你说不想多买，灰西裤配夹克也能穿',
};

function renderPhoto(photo) {
  return '<div class="sample-card-photo"><img src="' + esc(photo.src) + '" width="900" height="1200" alt="' + esc(photo.alt) + '" loading="lazy" decoding="async"><span>AI 示意图</span></div>';
}

function renderSwatches(colors, label) {
  return '<ul class="sample-card-swatches" aria-label="' + label + '">'
    + colors.map(color => '<li class="sample-card-swatch"><span style="background:' + esc(color.hex) + '" aria-hidden="true"></span>' + esc(color.label) + '</li>').join('')
    + '</ul>';
}

function renderCardHead(sample, badge) {
  return '<p class="sample-card-badge">' + esc(badge) + '</p>'
    + '<h3 class="sample-card-title">' + esc(sample.title) + '</h3>'
    + '<p class="sample-card-facts">' + sample.facts.map(esc).join(' · ') + '</p>';
}

// 跟订单里的形象卡片用同一个说法。
function renderWhy(text) {
  return '<li class="sample-card-line"><b>为什么适合你</b>' + esc(shortLine(text)) + '</li>';
}

function renderFullSample(sample) {
  const colors = sample.colors.map(([label, hex]) => ({ label, hex }));
  return [
    '<article class="sample-card is-full" aria-label="' + esc(sample.title) + '">',
    '<div class="sample-card-photos">' + sample.photos.map(renderPhoto).join('') + '</div>',
    '<div class="sample-card-body">',
    renderCardHead(sample, sample.badge),
    '<dl class="sample-card-verdicts">',
    '<div><dt>适合的颜色</dt><dd>' + renderSwatches(colors, '适合的颜色') + '</dd></div>',
    '<div><dt>适合的版型</dt><dd>' + esc(sample.fit) + '</dd></div>',
    '</dl>',
    '<ul class="sample-card-lines">' + renderWhy(sample.why) + sample.photos.map((photo, i) => '<li class="sample-card-line">第' + '一二'[i] + '套：' + esc(photoPurpose(photo)) + '</li>').join('') + '</ul>',
    '</div>',
    '</article>',
  ].join('');
}

// 一张图、三个颜色、三行：为什么适合、照片里的穿法、照片里看不出来的发型建议。
function renderSampleCard(sample) {
  const [occasion, gender] = sample.id.split('-');
  const photo = pickPhoto(occasion, gender);
  const lines = [photo.lines[0], '头发：' + sample.card.hairNow].map(shortLine);
  return [
    '<article class="sample-card" aria-label="' + esc(sample.title) + '">',
    renderPhoto(photo),
    '<div class="sample-card-body">',
    renderCardHead(sample, '2 小时' + sample.badge),
    renderSwatches(photo.colors, '主要配色'),
    '<ul class="sample-card-lines">' + renderWhy(sample.card.summary) + lines.map(line => '<li class="sample-card-line">' + esc(line) + '</li>').join('') + '</ul>',
    '</div>',
    '</article>',
  ].join('');
}

// 首页示例卡片：3 小时的一张放最前，后面是 2 小时的。
export function renderSampleCardsMarkup(cards = SAMPLE_CARDS) {
  return [
    '<section id="sample-cards" class="sample-cards-section" aria-labelledby="sample-cards-heading">',
    '<div class="sample-cards-head">',
    '<div>',
    '<p class="section-eyebrow">形象卡片 · 示例</p>',
    '<h2 id="sample-cards-heading" class="service-title">逛完带走一张卡，回家照着搭。</h2>',
    '</div>',
    '<p class="sample-cards-lead">3 小时的卡片多两条结论和第二套搭配。</p>',
    '</div>',
    '<div class="sample-cards-grid" id="sample-cards-grid" role="group" aria-label="示例卡片，可左右滑动">' + renderFullSample(FULL_SAMPLE) + cards.map(renderSampleCard).join('') + '</div>',
    '</section>',
  ].join('');
}

// 卡片横排放不下时，键盘也要能停在上面用方向键滑；放得下就不多占一次 Tab。
export function mountSampleCards(grid) {
  if (!grid || typeof ResizeObserver !== 'function') return () => {};
  const observer = new ResizeObserver(() => {
    if (grid.scrollWidth > grid.clientWidth + 1) grid.tabIndex = 0;
    else grid.removeAttribute('tabindex');
  });
  observer.observe(grid);
  return () => observer.disconnect();
}

export function markPickedPlan(container, planId) {
  container?.querySelectorAll('[data-plan-card]').forEach(card => {
    const picked = card.dataset.planCard === planId;
    card.classList.toggle('is-selected', picked);
    card.querySelector('[data-plan-pick]').textContent = picked ? '已选，去选人' : '按这个方案选人';
  });
}
