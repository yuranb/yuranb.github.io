// 首页首屏：实时丝绸背景，上面放两张平铺穿搭照片。index.html 里有同文案的静态版，改字时两处一起改。
import { CONFIG } from './config.mjs';
import { REFUND_COPY } from './rules.mjs';
import { loadState, STORAGE_KEY } from './store.mjs';
import { PLANS } from './service-content.mjs';
import { esc, yuan } from './ui.mjs';
import { createSilkStage } from './silk.mjs';
import { pickPhoto } from './outfit-photos.mjs';

// 首页其他位置默认不出现这两套，避免一屏接一屏看到同一张。
const BACK_PHOTO = pickPhoto('newyear', 'm');
const FRONT_PHOTO = pickPhoto('daily', 'f');
// 手机只放前面那张。光用 CSS 藏起来还是会下载，所以窄屏给后面那张换成 1×1 的空图。
const EMPTY_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

function heroPhoto(photo, className) {
  return '<img class="' + className + '" src="' + esc(photo.src) + '" width="900" height="1200" alt="' + esc(photo.alt) + '" decoding="async">';
}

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
    '<p class="hero-eyebrow"><span class="hero-rule" aria-hidden="true"></span>广州 · 商场陪逛 · 从头到脚帮你搭好</p>',
    '<h1 class="hero-title">不知道<br>穿什么？<br>找人陪你挑。</h1>',
    '<figure class="hero-looks">',
    '<picture class="hero-look-back"><source media="(max-width: 600px)" srcset="' + EMPTY_IMAGE + '">' + heroPhoto(BACK_PHOTO, 'hero-look') + '</picture>',
    heroPhoto(FRONT_PHOTO, 'hero-look hero-look-front'),
    '<figcaption>AI 示意图</figcaption>',
    '</figure>',
    '<div class="hero-copy">',
    '<p class="hero-lead">搭配师在广州的商场和你见面，陪你挑衣服、鞋和包，发型也给建议。当场试穿，最后给你一张形象卡片。</p>',
    '<div class="hero-price" data-hero-price><strong class="hero-price-value">' + esc(priceText) + '</strong><span>/ 小时 · 价格提前确认</span></div>',
    '<p class="hero-price-note">只挑一两件，约 1 小时。全面形象分析约 ' + ANALYSIS_HOURS + ' 小时。</p>',
    '<div class="hero-actions">',
    '<a class="hero-cta-primary" href="#discover">直接去选人 <span aria-hidden="true">↓</span></a>',
    '<a class="hero-cta-secondary" href="#service-overview">先看服务和价格</a>',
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
    // 焦点跟着过去，下一次 Tab 就从那一块开始。
    target.querySelector('h2[tabindex]')?.focus({ preventScroll: true });
  };
  const links = [...stageElement.querySelectorAll('.hero-actions a')];
  links.forEach(link => link.addEventListener('click', jump));

  return () => {
    links.forEach(link => link.removeEventListener('click', jump));
    silk.destroy();
  };
}
