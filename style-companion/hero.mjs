// 首页“夜晚的精品店橱窗”首屏模块：实时丝绸背景与杂志感标题排版。
import { CONFIG } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { loadState, STORAGE_KEY } from './store.mjs';
import { PLANS } from './service-content.mjs';
import { esc, yuan } from './ui.mjs';
import { createSilkStage } from './silk.mjs';

const ANALYSIS_HOURS = PLANS.find(plan => plan.services.includes('analysis')).hours;

function resolveHourlyCents(config) {
  if (Number.isSafeInteger(config?.hourlyCents) && config.hourlyCents > 0) {
    return config.hourlyCents;
  }
  try {
    const saved = loadState(localStorage.getItem(STORAGE_KEY), Date.now());
    if (Number.isSafeInteger(saved?.config?.hourlyCents) && saved.config.hourlyCents > 0) {
      return saved.config.hourlyCents;
    }
  } catch {
    // 忽略不可用存储，回退默认配置
  }
  return CONFIG.hourlyCents;
}

function formatHourlyLabel(cents) {
  return cents % 100 === 0 ? '¥' + (cents / 100) : yuan(cents);
}

export function updateHeroPrice(stageElement, config) {
  if (!stageElement) return;
  const priceItem = stageElement.querySelector('[data-hero-price]');
  if (!priceItem) return;
  const priceText = formatHourlyLabel(resolveHourlyCents(config));
  const valueEl = priceItem.querySelector('.hero-price-value');
  if (valueEl) {
    valueEl.textContent = priceText;
  } else {
    priceItem.textContent = priceText + '/小时，价格提前确认';
  }
}

export function renderHeroMarkup(config) {
  const hourly = resolveHourlyCents(config);
  const priceText = formatHourlyLabel(hourly);
  return [
    '<section id="hero-stage" class="hero-window" aria-label="搭伴首屏橱窗">',
    '<div class="hero-silk-media" aria-hidden="true">',
    '<img class="hero-silk-fallback-img" data-fallback-src="./assets/hero-silk-fallback.webp" width="1280" height="800" alt="" decoding="async">',
    '<canvas id="silk-canvas" class="silk-canvas"></canvas>',
    '<div class="hero-scrim"></div>',
    '</div>',
    '<div class="hero-window-inner">',
    '<div class="hero-copy">',
    '<p class="hero-eyebrow"><span class="hero-rule" aria-hidden="true"></span>广州 · 商场陪逛搭配师 · 从头到脚帮你搭好</p>',
    '<h1 class="hero-title">一起逛，<br>找到你的<br>穿衣节奏。</h1>',
    '<p class="hero-lead">有人陪你逛广州公共商场：从全面形象分析、发型建议，到衣服、鞋子、包帽与配饰，当场试穿并带走形象卡片。</p>',
    '<div class="hero-price-pill" data-hero-price><strong class="hero-price-value">' + esc(priceText) + '</strong><span>/ 小时 · 价格提前确认</span></div>',
    '<p class="hero-price-note">1 小时先解决一件事，全面形象分析建议 ' + ANALYSIS_HOURS + ' 小时。</p>',
    '<div class="hero-actions">',
    '<a class="hero-cta-primary" href="#service-overview">看服务与价格 <span aria-hidden="true">↓</span></a>',
    '<a class="hero-cta-secondary" href="#discover">直接挑选搭配师</a>',
    '</div>',
    '<ul class="hero-notes" aria-label="服务要点">',
    '<li>' + esc(REFUND_COPY) + '</li>',
    '<li>只在公共商场见面</li>',
    '<li>买不买由你决定，不推销不代付</li>',
    '</ul>',
    '</div>',
    '</div>',
    '</section>',
  ].join('');
}

export function mountHero(stageElement) {
  if (!stageElement) return () => {};
  const canvas = stageElement.querySelector('#silk-canvas');
  const silk = createSilkStage(canvas, { host: stageElement });

  const jump = event => {
    const href = event.currentTarget.getAttribute('href');
    if (!href || !href.startsWith('#')) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };
  const lookLink = stageElement.querySelector('.hero-cta-primary');
  const discoverLink = stageElement.querySelector('.hero-cta-secondary');
  lookLink?.addEventListener('click', jump);
  discoverLink?.addEventListener('click', jump);

  return () => {
    lookLink?.removeEventListener('click', jump);
    discoverLink?.removeEventListener('click', jump);
    silk.destroy();
  };
}
