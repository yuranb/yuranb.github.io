// 首页“夜晚的精品店橱窗”首屏模块：实时丝绸背景与杂志感标题排版。
import { CONFIG } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { loadState, STORAGE_KEY } from './store.mjs';
import { esc, yuan } from './ui.mjs';
import { createSilkStage } from './silk.mjs';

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
  priceItem.textContent = priceText + '/小时，价格提前确认';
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
    '<p class="hero-eyebrow"><span class="hero-rule" aria-hidden="true"></span>广州 · 公共商场陪逛与穿搭建议</p>',
    '<h1 class="hero-title">一起逛，<br>找到你的<br>穿衣节奏。</h1>',
    '<p class="hero-lead">按场景、预算与时间了解不同风格的搭配师，在公共商场把挑衣服的犹豫变成清晰选择。</p>',
    '<div class="hero-actions">',
    '<a class="hero-cta-primary" href="#lookbook">先看场景造型 <span aria-hidden="true">↓</span></a>',
    '<a class="hero-cta-secondary" href="#discover">直接筛选搭配师</a>',
    '</div>',
    '<ul class="hero-notes" aria-label="服务要点">',
    '<li data-hero-price>' + esc(priceText) + '/小时，价格提前确认</li>',
    '<li>' + esc(REFUND_COPY) + '</li>',
    '<li>只在公共商场见面</li>',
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

  const lookLink = stageElement.querySelector('.hero-cta-primary');
  const discoverLink = stageElement.querySelector('.hero-cta-secondary');
  const jump = event => {
    const href = event.currentTarget.getAttribute('href');
    if (!href || !href.startsWith('#')) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };
  lookLink?.addEventListener('click', jump);
  discoverLink?.addEventListener('click', jump);

  return () => {
    lookLink?.removeEventListener('click', jump);
    discoverLink?.removeEventListener('click', jump);
    silk.destroy();
  };
}
