// 首页“从头到脚，帮你搭好”服务总览（纯衣物/配件线稿，不画人）与示例形象卡片预留位。
import { SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, CARD_FIELDS, CARD_DETAIL, SAMPLE_CARDS } from './service-content.mjs';
import { lookColors, lookItems } from './outfit-library.mjs';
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

// 纯建筑感衣物与配件平铺线稿：无人物、无人脸、无性暗示。
function renderFlatlayDiagramSvg() {
  return [
    '<svg class="service-flatlay-svg" viewBox="0 0 380 500" width="380" height="500" role="img" aria-label="从头到脚衣物与配件平铺示意图，不含人物">',
    '<rect x="12" y="12" width="356" height="476" fill="#F4F2ED" stroke="#C9A96E" stroke-opacity="0.45" stroke-width="1"/>',
    '<rect x="20" y="20" width="340" height="460" fill="none" stroke="#132C24" stroke-opacity="0.12" stroke-width="0.8"/>',
    // 01 比例标尺与色卡块（全面形象分析）
    '<g class="service-pin" data-service-pin="analysis">',
    '<line x1="44" y1="68" x2="44" y2="438" stroke="#8B6934" stroke-opacity="0.48" stroke-width="1" stroke-dasharray="3 3"/>',
    '<line x1="38" y1="68" x2="50" y2="68" stroke="#8B6934" stroke-width="1.1"/>',
    '<line x1="38" y1="196" x2="50" y2="196" stroke="#8B6934" stroke-width="1"/>',
    '<line x1="38" y1="318" x2="50" y2="318" stroke="#8B6934" stroke-width="1"/>',
    '<line x1="38" y1="438" x2="50" y2="438" stroke="#8B6934" stroke-width="1.1"/>',
    '<rect x="64" y="64" width="18" height="14" fill="#EDE7DC" stroke="#132C24" stroke-opacity="0.22" stroke-width="0.8"/>',
    '<rect x="86" y="64" width="18" height="14" fill="#B9AEA0"/>',
    '<rect x="108" y="64" width="18" height="14" fill="#1B352D"/>',
    '<circle cx="44" cy="128" r="11" fill="#132C24"/>',
    '<text x="44" y="132" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">01</text>',
    '</g>',
    // 02 玳瑁梳与发卡弧线（发型建议，无脸无头）
    '<g class="service-pin" data-service-pin="hair">',
    '<rect x="150" y="60" width="68" height="11" rx="4" fill="#6E5020" fill-opacity="0.85"/>',
    '<path d="M156 71 V86 M163 71 V86 M170 71 V86 M177 71 V86 M184 71 V86 M191 71 V86 M198 71 V86 M205 71 V86 M212 71 V86" stroke="#6E5020" stroke-width="1.6" stroke-linecap="round"/>',
    '<path d="M152 100 Q184 114 216 100" fill="none" stroke="#132C24" stroke-width="1.4" stroke-linecap="round"/>',
    '<circle cx="184" cy="100" r="1.8" fill="#C9A96E"/>',
    '<line x1="216" y1="68" x2="236" y2="68" stroke="#8B6934" stroke-opacity="0.5" stroke-dasharray="2 2"/>',
    '<circle cx="242" cy="68" r="11" fill="#132C24"/>',
    '<text x="242" y="72" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">02</text>',
    '</g>',
    // 05 软帽与斜挎托特包（包和帽子）
    '<g class="service-pin" data-service-pin="bags">',
    '<ellipse cx="304" cy="138" rx="34" ry="8" fill="#DDD5C7" stroke="#6E5020" stroke-width="1"/>',
    '<path d="M282 135 C284 112 324 112 326 135 Z" fill="#EAE4DA" stroke="#6E5020" stroke-width="1"/>',
    '<path d="M282 131 Q304 137 326 131" fill="none" stroke="#1B352D" stroke-width="3.2"/>',
    '<path d="M284 252 C284 226 322 226 322 252" fill="none" stroke="#4A413B" stroke-width="2.4"/>',
    '<rect x="272" y="252" width="62" height="72" rx="3" fill="#4A413B" stroke="#26211E" stroke-width="1"/>',
    '<path d="M272 260 H334 L326 286 Q303 294 280 286 Z" fill="#5E524A"/>',
    '<circle cx="303" cy="285" r="2.6" fill="#C9A96E"/>',
    '<circle cx="342" cy="200" r="11" fill="#132C24"/>',
    '<text x="342" y="204" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">05</text>',
    '</g>',
    // 03 廓形外套与直筒长裤（服装搭配）
    '<g class="service-pin" data-service-pin="outfit">',
    '<path d="M126 150 L156 136 L194 136 L224 150 L240 278 L212 282 L204 202 L206 306 L144 306 L146 202 L138 282 L110 278 Z" fill="#1B352D" fill-opacity="0.92"/>',
    '<path d="M156 136 L175 198 L148 186 Z" fill="#13251F"/>',
    '<path d="M194 136 L175 198 L202 186 Z" fill="#234339"/>',
    '<line x1="175" y1="198" x2="175" y2="306" stroke="#C9A96E" stroke-opacity="0.35" stroke-width="1"/>',
    '<circle cx="170" cy="236" r="2.4" fill="#C9A96E"/>',
    '<circle cx="170" cy="256" r="2.4" fill="#C9A96E"/>',
    '<path d="M148 318 H202 L206 408 H180 L175 348 L170 408 H144 Z" fill="#CFC7B9" stroke="#7A7266" stroke-width="0.9"/>',
    '<line x1="148" y1="326" x2="202" y2="326" stroke="#8C8375" stroke-width="0.9"/>',
    '<circle cx="96" cy="240" r="11" fill="#132C24"/>',
    '<text x="96" y="244" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">03</text>',
    '</g>',
    // 06 细项链、丝巾与手链（配饰）
    '<g class="service-pin" data-service-pin="accessories">',
    '<path d="M74 334 Q96 364 118 334" fill="none" stroke="#B08A48" stroke-width="1.3"/>',
    '<circle cx="96" cy="351" r="3" fill="#C9A96E"/>',
    '<ellipse cx="96" cy="382" rx="18" ry="8" fill="none" stroke="#B08A48" stroke-width="1.8"/>',
    '<path d="M266 364 C290 356 312 372 292 396 L278 392 C288 378 278 370 262 372 Z" fill="#8E2725" fill-opacity="0.72"/>',
    '<circle cx="322" cy="364" r="11" fill="#132C24"/>',
    '<text x="322" y="368" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">06</text>',
    '</g>',
    // 04 低跟乐福鞋 / 步行短靴（鞋子）
    '<g class="service-pin" data-service-pin="shoes">',
    '<path d="M126 426 C132 416 144 414 152 420 C164 426 180 428 184 434 V440 H126 Z" fill="#2A2420"/>',
    '<rect x="126" y="438" width="58" height="4.5" fill="#14110F"/>',
    '<path d="M196 426 C202 416 214 414 222 420 C234 426 250 428 254 434 V440 H196 Z" fill="#3A312B"/>',
    '<rect x="196" y="438" width="58" height="4.5" fill="#14110F"/>',
    '<circle cx="96" cy="430" r="11" fill="#132C24"/>',
    '<text x="96" y="434" text-anchor="middle" fill="#F3F5F4" font-size="9" font-weight="600">04</text>',
    '</g>',
    '<text x="344" y="470" text-anchor="end" fill="#6E5020" font-size="9.5" letter-spacing="1.6">平铺示意 · 不含人物</text>',
    '</svg>',
  ].join('');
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
      '<li class="service-row' + (isLead ? ' is-featured' : '') + '" data-service-row="' + esc(item.id) + '" tabindex="0">',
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
    renderFlatlayDiagramSvg(),
    '<figcaption class="service-figure-caption">悬停或选中右侧条目，对应查看服务位置。不含剪发染色，买不买完全由你决定。</figcaption>',
    '</figure>',
    '<div class="service-ledger-wrap">',
    '<p class="section-eyebrow">服务内容 · 从头到脚</p>',
    '<h2 id="service-overview-heading" class="service-title">从头到脚，帮你搭好。</h2>',
    '<p class="service-lead">不止陪你在店里走一圈。先看懂你适合什么，再把发型建议、衣服、鞋、包帽与配饰一次配齐。</p>',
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
    row.addEventListener('focus', onEnter);
    row.addEventListener('pointerleave', onLeave);
    row.addEventListener('blur', onLeave);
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

  return () => {
    handlers.forEach(([el, onEnter, onLeave]) => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('focus', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('blur', onLeave);
    });
  };
}

function renderSampleCardPlaceholder(sample) {
  const colors = lookColors(sample.look, 3);
  const pieces = lookItems(sample.look);
  const lines = CARD_FIELDS
    .map(field => {
      const value = sample.card?.[field.id];
      if (!value) return '';
      return '<div class="sample-card-line"><dt>' + esc(field.label) + '</dt><dd>' + esc(value) + '</dd></div>';
    })
    .filter(Boolean)
    .join('');
  const swatchHtml = colors
    .map(c => '<li class="sample-card-swatch"><span style="background:' + esc(c.hex) + '" aria-hidden="true"></span>' + esc(c.label) + '</li>')
    .join('');
  const pieceTags = pieces
    .map(p => '<li>' + esc(p.text) + '</li>')
    .join('');

  return [
    '<article class="sample-card-slot" data-sample-card="' + esc(sample.id) + '" aria-label="' + esc(sample.title) + '">',
    '<div class="sample-card-head">',
    '<span class="sample-card-badge">' + esc(sample.badge) + '</span>',
    '<ul class="sample-card-facts">' + sample.facts.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>',
    '</div>',
    '<h3 class="sample-card-title">' + esc(sample.title) + '</h3>',
    '<div class="sample-card-art-slot" role="img" aria-label="平铺搭配图预留位，待接入 outfit-art.mjs">',
    '<span>平铺搭配图 · 待接入 outfit-art.mjs</span>',
    '<ul class="sample-card-pieces">' + pieceTags + '</ul>',
    '</div>',
    '<ul class="sample-card-swatches" aria-label="主要配色">' + swatchHtml + '</ul>',
    '<dl class="sample-card-lines">' + lines + '</dl>',
    sample.card?.detail
      ? '<details class="sample-card-detail"><summary>' + esc(CARD_DETAIL.label) + '</summary><p>' + esc(sample.card.detail) + '</p></details>'
      : '',
    '</article>',
  ].join('');
}

// 2b：首页两张示例形象卡片（小传单形式）。预留 renderCard 注入点，等待 outfit-art.mjs 与 card.css 合入后直接接入。
export function renderSampleCardsMarkup(cards = SAMPLE_CARDS, { renderCard } = {}) {
  const rendered = cards.map(sample => {
    if (typeof renderCard === 'function') {
      return renderCard({
        title: sample.title,
        facts: sample.facts,
        card: sample.card,
        look: sample.look,
        badge: sample.badge,
      });
    }
    return renderSampleCardPlaceholder(sample);
  }).join('');

  return [
    '<section id="sample-cards" class="sample-cards-section" aria-labelledby="sample-cards-heading">',
    '<div class="sample-cards-head">',
    '<div>',
    '<p class="section-eyebrow">陪逛后会带走什么 · 示例形象卡片</p>',
    '<h2 id="sample-cards-heading" class="service-title">一张小传单，10 秒看完怎么穿。</h2>',
    '</div>',
    '<p class="sample-cards-lead">搭配完给你一张简短的形象卡片：5 行短句、3 个颜色和一套平铺搭配图，以后自己买也不迷路。</p>',
    '</div>',
    '<div class="sample-cards-grid" data-sample-cards-slot>' + rendered + '</div>',
    '</section>',
  ].join('');
}
