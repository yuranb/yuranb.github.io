// 首页“从头到脚，帮你搭好”服务总览（衣物平铺照片，不出现人物）与示例形象卡片。
import { SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, SAMPLE_CARDS } from './service-content.mjs';
import { HEAD_TO_TOE_SRC, pickPhoto } from './outfit-photos.mjs';
import { price } from './rules.mjs';
import { esc, yuan } from './ui.mjs';

const SERVICE_LABEL_BY_ID = Object.fromEntries(SERVICES.map(item => [item.id, item.label]));

const SERVICE_ZONE_LABEL = {
  analysis: '整体',
  hair: '发型',
  outfit: '服装',
  shoes: '鞋履',
  bags: '包帽',
  accessories: '配饰',
};

const HEAD_TO_TOE_ALT = '从头到脚平铺搭配图：木梳、灰蓝针织帽、酒红围巾、驼色短外套配米白内搭、深棕长裤、棕色系带皮鞋、棕色手提包、金色项链和手链';

// 编号点压在单品边上，位置按 900×1200 原图的百分比。整体分析没有对应单品，不标。
const PHOTO_PINS = [
  { service: 'hair', x: 26, y: 13 },
  { service: 'bags', x: 48, y: 11 },
  { service: 'accessories', x: 73, y: 11 },
  { service: 'outfit', x: 35, y: 47 },
  { service: 'shoes', x: 21, y: 68 },
  { service: 'bags', x: 45, y: 71 },
  { service: 'accessories', x: 76, y: 81 },
];

function renderHeadToToePhoto() {
  const pins = PHOTO_PINS.map(pin => {
    const number = SERVICES.findIndex(item => item.id === pin.service) + 1;
    return '<span class="service-pin" aria-hidden="true" style="left:' + pin.x + '%;top:' + pin.y + '%" data-service-pin="' + pin.service + '">0' + number + '</span>';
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
  const rows = SERVICES.map((item, idx) => {
    const isLead = item.id === 'analysis';
    const zone = SERVICE_ZONE_LABEL[item.id] || '服务';
    return [
      '<li class="service-row' + (isLead ? ' is-featured' : '') + '" data-service-row="' + esc(item.id) + '">',
      '<span class="service-row-idx">0' + (idx + 1) + '</span>',
      '<span class="service-row-zone">' + esc(zone) + '</span>',
      '<div class="service-row-body">',
      '<strong>' + esc(item.label) + '</strong>',
      '<p>' + esc(item.desc) + '</p>',
      '</div>',
      '</li>',
    ].join('');
  }).join('');

  const plans = PLANS.map(plan => {
    const included = plan.services
      .map(id => SERVICE_LABEL_BY_ID[id])
      .filter(Boolean)
      .map(label => '<li>' + esc(label) + '</li>')
      .join('');
    return [
      '<article class="plan-card' + (plan.id === 'full' ? ' is-recommended' : '') + '">',
      '<div class="plan-card-head">',
      '<span class="plan-card-hours">' + esc(plan.hours) + ' 小时建议</span>',
      '<strong class="plan-card-price" data-plan-price="' + esc(plan.hours) + '">' + esc(renderPlanPriceText(plan.hours, config)) + '</strong>',
      '</div>',
      '<h3 class="plan-title">' + esc(plan.title) + '</h3>',
      '<p class="plan-text">' + esc(plan.text) + '</p>',
      '<ul class="plan-tags" aria-label="包含服务">' + included + '</ul>',
      '</article>',
    ].join('');
  }).join('');

  const steps = SERVICE_STEPS.map((step, idx) => [
    '<li class="service-step">',
    '<span class="service-step-num">0' + (idx + 1) + '</span>',
    '<h3>' + esc(step.title) + '</h3>',
    '<p>' + esc(step.text) + '</p>',
    '</li>',
  ].join('')).join('');

  return [
    '<section id="service-overview" class="service-showcase" aria-labelledby="service-overview-heading">',
    '<div class="service-spread">',
    '<figure class="service-figure-plate">',
    renderHeadToToePhoto(),
    '<figcaption class="service-figure-caption">AI 示意图，编号对应<span class="service-figure-side">右侧</span><span class="service-figure-below">上方</span>清单，01 看的是整体。不含剪发染色，买不买完全由你决定。</figcaption>',
    '</figure>',
    '<div class="service-ledger-wrap">',
    '<p class="section-eyebrow">服务内容 · 从头到脚</p>',
    '<h2 id="service-overview-heading" class="service-title">从头到脚，帮你搭好。</h2>',
    '<p class="service-lead">不止陪你在店里走一圈。先看懂你适合什么，再把发型建议、衣服、鞋、包帽与配饰一起搭好。</p>',
    '<ol class="service-ledger" aria-label="六项服务内容">' + rows + '</ol>',
    '</div>',
    '</div>',
    '<div class="service-plans-band">',
    '<div class="service-subhead">',
    '<p class="section-eyebrow">参考时长与费用</p>',
    '<h3 class="service-subtitle">按想解决的事，选合适的时长</h3>',
    '</div>',
    '<div class="plan-options">' + plans + '</div>',
    '<p class="service-plan-note">' + esc(PLAN_NOTE) + '</p>',
    '</div>',
    '<div class="service-steps-band">',
    '<div class="service-subhead">',
    '<p class="section-eyebrow">服务流程</p>',
    '<h3 class="service-subtitle">四步完成一次陪逛</h3>',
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

// 一张图、三个颜色、最多三行。穿法取自照片，第三行留给照片里看不出来的发型建议。
function renderSampleCard(sample) {
  const [occasion, gender] = sample.id.split('-');
  const photo = pickPhoto(occasion, gender);
  const lines = [...photo.lines, '头发：' + sample.card.hairNow].map(shortLine).slice(0, 3);
  return [
    '<article class="sample-card" aria-label="' + esc(sample.title) + '">',
    '<img class="sample-card-photo" src="' + esc(photo.src) + '" width="900" height="1200" alt="' + esc(photo.alt) + '" loading="lazy" decoding="async">',
    '<div class="sample-card-body">',
    '<p class="sample-card-badge">' + esc(sample.badge) + '</p>',
    '<h3 class="sample-card-title">' + esc(sample.title) + '</h3>',
    '<p class="sample-card-facts">' + sample.facts.map(esc).join(' · ') + '</p>',
    '<ul class="sample-card-swatches" aria-label="主要配色">',
    photo.colors.map(color => '<li class="sample-card-swatch"><span style="background:' + esc(color.hex) + '" aria-hidden="true"></span>' + esc(color.label) + '</li>').join(''),
    '</ul>',
    '<ul class="sample-card-lines">' + lines.map(line => '<li class="sample-card-line">' + esc(line) + '</li>').join('') + '</ul>',
    '</div>',
    '</article>',
  ].join('');
}

// 2b：首页两张示例形象卡片（小传单形式）。
export function renderSampleCardsMarkup(cards = SAMPLE_CARDS) {
  return [
    '<section id="sample-cards" class="sample-cards-section" aria-labelledby="sample-cards-heading">',
    '<div class="sample-cards-head">',
    '<div>',
    '<p class="section-eyebrow">陪逛后会带走什么 · 示例形象卡片</p>',
    '<h2 id="sample-cards-heading" class="service-title">一张小传单，10 秒看完怎么穿。</h2>',
    '</div>',
    '<p class="sample-cards-lead">搭配完给你一张简短的形象卡片：一张搭配图、3 个颜色和几句短话，以后自己买也不迷路。图为 AI 示意图。</p>',
    '</div>',
    '<div class="sample-cards-grid">' + cards.map(renderSampleCard).join('') + '</div>',
    '</section>',
  ].join('');
}
