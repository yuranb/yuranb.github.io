import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG, seedStylists } from '../../config.mjs';
import { OCCASIONS } from '../../service-content.mjs';
import { buildImageCard, STYLIST_PLAQUES, GENDER_BODY_DEFAULTS, hourlyYuan, planPriceYuan } from './card-engine.mjs';
import { renderFlatlaySvg, renderStylistPlaqueSvg } from './flatlay.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_FILES = ['index.html', 'styles.css', 'app.mjs', 'card-engine.mjs', 'flatlay.mjs'];

test('concierge style.json matches overview schema', () => {
  const meta = JSON.parse(fs.readFileSync(path.join(HERE, 'style.json'), 'utf8'));
  assert.equal(meta.slug, 'concierge');
  assert.ok(meta.name && meta.name.length >= 2);
  assert.ok(meta.tagline && meta.tagline.length <= 20, `tagline too long: ${meta.tagline}`);
  assert.ok(Array.isArray(meta.mood) && meta.mood.length === 3);
  assert.match(meta.color, /^#[0-9a-fA-F]{6}$/);
  assert.match(meta.ink, /^#[0-9a-fA-F]{6}$/);
});

test('concierge makes zero external requests and obeys honesty/safety rules', () => {
  const combined = SOURCE_FILES.map(f => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n');
  const withoutSvgNs = combined.replaceAll('http://www.w3.org/2000/svg', '');
  assert.doesNotMatch(withoutSvgNs, /https?:\/\//i, 'must not contain external URLs');
  assert.doesNotMatch(combined, /fonts\.googleapis|unpkg|jsdelivr|cdnjs|analytics|gtag/i);
  assert.doesNotMatch(combined, /localStorage|sessionStorage|document\.cookie|\bfetch\(/);
  assert.doesNotMatch(combined, /stylistCents|分成|到手|小姐姐|销量|倒计时|合作品牌/);

  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  assert.ok(html.includes('演示版'));
  assert.ok(html.includes('虚构'));
  assert.ok(html.includes('../../index.html#home'));
  assert.ok(html.includes('../index.html'));
});

test('concierge pricing uses CONFIG.hourlyCents dynamically', () => {
  assert.equal(hourlyYuan(CONFIG), CONFIG.hourlyCents / 100);
  assert.equal(planPriceYuan(1, CONFIG), 200);
  assert.equal(planPriceYuan(2, CONFIG), 400);
  assert.equal(planPriceYuan(3, CONFIG), 600);
});

test('all 24 occasion x gender image cards satisfy strict length, color, and flatlay SVG rules', () => {
  const coreKeys = new Set();
  for (const occ of OCCASIONS) {
    for (const gender of ['女', '男', '其他']) {
      const card = buildImageCard({
        occasion: occ.id,
        gender,
        ageRange: '25–34 岁',
        heightCm: gender === '男' ? 178 : 160,
        weightKg: gender === '男' ? 70 : 50,
        style: '简约',
        budget: '300–800 元',
      }, CONFIG);

      assert.ok(card.lines.length >= 3 && card.lines.length <= 5, `${occ.id}/${gender} line count`);
      for (const line of card.lines) {
        assert.ok(line.full.length <= 24, `${occ.id}/${gender} exceeds 24 chars: ${line.full} (${line.full.length})`);
        assert.ok(line.text.length <= 24, `${occ.id}/${gender} text exceeds 24 chars: ${line.text}`);
      }
      assert.equal(card.colors.length, 3);
      for (const swatch of card.colors) {
        assert.match(swatch.hex, /^#[0-9a-fA-F]{6}$/);
      }

      const svg = renderFlatlaySvg(card.flatlayKey, card.colors);
      assert.ok(svg.startsWith('<svg'));
      assert.ok(svg.includes('data-piece="outerwear"'));
      assert.ok(svg.includes('data-piece="bottom"'));
      assert.ok(svg.includes('data-piece="bag"'));
      assert.ok(svg.includes('data-piece="shoes"'));
      assert.ok(svg.includes('data-view="profile"'), 'shoes should use 3/4 profile view');
      assert.doesNotMatch(svg, /<img/i);

      if (['daily', 'commute', 'travel', 'newyear', 'date'].includes(occ.id) && (gender === '女' || gender === '男')) {
        coreKeys.add(card.flatlayKey);
      }
    }
  }
  // 5 核心场合 × 男女 10 组平铺图各不相同
  assert.equal(coreKeys.size, 10);
});

test('gender body defaults cover 女, 男, 其他 with realistic values', () => {
  for (const key of ['女', '男', '其他']) {
    const d = GENDER_BODY_DEFAULTS[key];
    assert.ok(d && d.heightCm >= 150 && d.heightCm <= 190);
    assert.ok(d.weightKg >= 40 && d.weightKg <= 90);
  }
  assert.ok(GENDER_BODY_DEFAULTS.男.heightCm > GENDER_BODY_DEFAULTS.女.heightCm);
});

test('all 8 seedStylists have distinct concierge plaques', () => {
  const nos = new Set();
  const patterns = new Set();
  for (const stylist of seedStylists) {
    const plaque = STYLIST_PLAQUES[stylist.id];
    assert.ok(plaque, `missing plaque for ${stylist.id}`);
    nos.add(plaque.no);
    patterns.add(plaque.pattern);
    const svg = renderStylistPlaqueSvg(stylist, plaque);
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes(plaque.no));
  }
  assert.equal(nos.size, 8);
  assert.equal(patterns.size, 8);
});
