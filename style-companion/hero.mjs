// 首页“夜晚的精品店橱窗”首屏模块：实时丝绸背景与杂志感标题排版。
import { createSilkStage } from './silk.mjs';

export function renderHeroMarkup() {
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
    '<ul class="hero-notes" aria-label="演示说明">',
    '<li>实名状态：演示，未核验</li>',
    '<li>价格提前确认</li>',
    '<li>本地订单记录</li>',
    '</ul>',
    '</div>',
    '<aside class="hero-caption" aria-hidden="true">',
    '<span class="hero-caption-code">夜色橱窗 · 广州</span>',
    '<span class="hero-caption-line"></span>',
    '<span class="hero-caption-text">垂感丝绸光影 · 实时渲染</span>',
    '</aside>',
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
