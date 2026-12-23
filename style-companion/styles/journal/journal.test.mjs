import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OCCASIONS, GENDERS, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { CONFIG, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import { buildImageCard, PRESETS } from './cards-data.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('journal style.json matches overview contract', () => {
  const raw = fs.readFileSync(path.join(HERE, 'style.json'), 'utf8');
  const meta = JSON.parse(raw);
  assert.equal(meta.slug, 'journal');
  assert.ok(meta.name && meta.name.length > 0);
  assert.ok(meta.tagline && [...meta.tagline].length <= 20, `tagline too long: ${meta.tagline}`);
  assert.equal(Array.isArray(meta.mood), true);
  assert.equal(meta.mood.length, 3);
  assert.match(meta.color, /^#[0-9a-fA-F]{6}$/);
  assert.match(meta.ink, /^#[0-9a-fA-F]{6}$/);
});

test('buildImageCard enforces <= 5 lines, <= 24 chars/line, 3 colors, SVG flatlay across all occasions & genders', () => {
  for (const occ of OCCASIONS) {
    for (const gender of GENDERS) {
      for (const style of STYLES) {
        const card = buildImageCard({
          occasion: occ.id,
          gender,
          style,
          goals: [GOALS[0], GOALS[6]],
          budget: GOODS_BUDGETS[1],
          age: '25–34 岁',
          height: 170,
          weight: 62,
        });
        assert.ok(card.lines.length >= 1 && card.lines.length <= 5, `${occ.id}/${gender}/${style}: line count ${card.lines.length}`);
        for (const line of card.lines) {
          assert.ok([...line.text].length <= 24, `${occ.id}/${gender}/${style}: line > 24 chars: "${line.text}" (${[...line.text].length})`);
        }
        assert.equal(card.colors.length, 3, `${occ.id}/${gender}/${style}: must have 3 colors`);
        for (const c of card.colors) {
          assert.match(c.hex, /^#[0-9a-fA-F]{6}$/);
          assert.ok(c.name.length > 0);
        }
        assert.ok(card.svg.startsWith('<svg') && card.svg.includes('</svg>'));
        assert.ok(!card.svg.includes('<image'), 'flatlay must be pure vector code, no embedded raster image');
        assert.ok(card.stylists.length >= 1);
        if (card.spec.bottom === 'midiSkirt' || card.spec.bottom === 'knitDress') {
          const allText = card.lines.map(l => l.text).join(' ');
          assert.doesNotMatch(allText, /裤长|裤腰/, `${occ.id}/${gender}/${style}: skirt/dress card must not say 裤长 or 裤腰: ${allText}`);
        }
      }
    }
  }
});

test('presets and price computation match CONFIG', () => {
  assert.equal(PRESETS.length, 3);
  for (const preset of PRESETS) {
    const card = buildImageCard(preset.profile);
    assert.equal(card.lines.length, 5);
    assert.equal(card.colors.length, 3);
  }
  assert.equal(price(1, CONFIG).paid, 20000);
  assert.equal(price(2, CONFIG).paid, 40000);
  assert.equal(price(3, CONFIG).paid, 60000);
  assert.equal(seedStylists.length, 8);
});

test('journal static files have zero external URLs, no split leaks, and required links/disclaimers', () => {
  const files = ['index.html', 'styles.css', 'app.mjs', 'cards-data.mjs', 'flatlay.mjs'];
  for (const file of files) {
    const content = fs.readFileSync(path.join(HERE, file), 'utf8');
    // 排除 SVG 的标准 xmlns="http://www.w3.org/2000/svg"
    const cleaned = content.replaceAll('http://www.w3.org/2000/svg', '');
    assert.doesNotMatch(cleaned, /https?:\/\//i, `${file} must not reference external URLs`);
    assert.doesNotMatch(content, /stylistCents/, `${file} must not reference stylistCents`);
    assert.doesNotMatch(content, /分成/, `${file} must not mention platform split`);
    assert.doesNotMatch(content, /¥\s?50(?:\.00)?\b|¥\s?150(?:\.00)?\b/, `${file} must not leak split amounts`);
    assert.doesNotMatch(content, /小姐姐/, `${file} must stay respectful and neutral`);
  }

  const html = fs.readFileSync(path.join(HERE, 'index.html'), 'utf8');
  assert.ok(html.includes('href="../../index.html#home"'), 'must link to ../../index.html#home');
  assert.ok(html.includes('href="../index.html"'), 'must link back to ../index.html');
  assert.ok(html.includes('演示版，不产生真实交易'), 'must include honest demo disclaimer');
  assert.ok(html.includes('只在公共商场'), 'must include public mall guarantee');
  assert.ok(html.includes('签到前全额退') || html.includes('全额退款'), 'must include refund guarantee');
  assert.ok(html.includes('不代付不推销'), 'must include no-upsell guarantee');
  assert.ok(html.includes('双方须满 18 岁'), 'must include 18+ guarantee');
  assert.ok(html.includes('留到眉毛'), 'must include real-case voice');
});

test('all referenced local swatch images exist on disk and total under 1.2 MB', () => {
  const appSrc = fs.readFileSync(path.join(HERE, 'app.mjs'), 'utf8');
  const matches = [...appSrc.matchAll(/\.\.\/\.\.\/assets\/[a-z0-9-]+\.webp/g)].map(m => m[0]);
  const unique = [...new Set(matches)];
  assert.equal(unique.length, 8);
  let totalBytes = 0;
  for (const rel of unique) {
    const full = path.resolve(HERE, rel);
    assert.ok(fs.existsSync(full), `missing asset ${full}`);
    totalBytes += fs.statSync(full).size;
  }
  assert.ok(totalBytes < 1.2 * 1024 * 1024, `assets exceed 1.2 MB: ${totalBytes}`);
});
