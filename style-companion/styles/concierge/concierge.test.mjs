import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONFIG, seedStylists } from '../../config.mjs';
import { AGE_RANGES, OCCASIONS, SERVICES } from '../../service-content.mjs';
import { OUTFIT_PHOTOS } from '../../outfit-photos.mjs';
import {
  EMPTY_PROFILE, KEY_TAGS, LIMITS, buildCard, hourlyYuan, planPriceYuan, readMeasure, recommendPlan,
} from './card-engine.mjs';
import { renderKeyFabric } from './key-tags.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('index.html');
const sources = [html, ...['styles.css', 'app.mjs', 'card-engine.mjs', 'key-tags.mjs'].map(read)].join('\n');
const make = extra => buildCard({ ...EMPTY_PROFILE, ...extra });

test('style.json matches the overview schema', () => {
  const meta = JSON.parse(read('style.json'));
  assert.equal(meta.slug, 'concierge');
  assert.ok(meta.name && [...meta.tagline].length <= 20);
  assert.equal(meta.mood.length, 3);
  assert.match(meta.color, /^#[0-9a-f]{6}$/i);
  assert.match(meta.ink, /^#[0-9a-f]{6}$/i);
});

test('page stays local, honest and linked', () => {
  assert.doesNotMatch(sources.replaceAll('http://www.w3.org/2000/svg', ''), /https?:\/\//i);
  assert.doesNotMatch(sources, /localStorage|sessionStorage|document\.cookie|\bfetch\(/);
  assert.doesNotMatch(sources, /stylistCents|分成|到手|小姐姐|销量|倒计时|多数人选|卖保险/);
  for (const text of ['演示版，不产生真实交易，人物均为虚构', '../../index.html#home', '"../index.html"', 'AI 生成的示意图']) {
    assert.ok(html.includes(text), text);
  }
});

test('hero photos keep the shared alt text', () => {
  for (const id of ['daily-f', 'commute-m']) {
    assert.ok(html.includes(`outfits/${id}.webp`));
    assert.ok(html.includes(OUTFIT_PHOTOS.find(p => p.id === id).alt), id);
  }
});

test('prices and suggested hours come from CONFIG and the chosen services', () => {
  assert.equal(hourlyYuan(CONFIG), CONFIG.hourlyCents / 100);
  assert.equal(planPriceYuan(3, CONFIG), 3 * CONFIG.hourlyCents / 100);
  assert.equal(recommendPlan([]), null);
  assert.equal(recommendPlan(['shoes']).plan.hours, 1);
  assert.equal(recommendPlan(SERVICES.map(s => s.id).filter(id => id !== 'analysis')).plan.hours, 2);
  assert.equal(recommendPlan(['analysis']).plan.hours, 3);
});

test('card asks for occasion and gender first, and lets 其他 choose', () => {
  assert.equal(make({}).status, 'occasion');
  assert.equal(make({ occasion: 'daily' }).status, 'gender');
  const choice = make({ occasion: 'travel', gender: '其他' });
  assert.equal(choice.status, 'choose');
  assert.deepEqual(choice.options.map(o => o.photo.id), ['travel-f', 'travel-m']);
  assert.equal(make({ occasion: 'travel', gender: '其他', view: 'm' }).photo.id, 'travel-m');
});

test('five photographed occasions use their own photo, the rest say they borrow one', () => {
  for (const { id } of OCCASIONS) {
    for (const [gender, g] of [['女', 'f'], ['男', 'm']]) {
      const card = make({ occasion: id, gender });
      const own = OUTFIT_PHOTOS.find(p => p.id === `${id}-${g}`);
      assert.equal(card.photo.gender, g);
      if (own) assert.equal(card.photo, own);
      assert.equal(Boolean(card.borrowed), !own, `${id}-${g}`);
    }
  }
  assert.notEqual(make({ occasion: 'wedding', gender: '女' }).photo.id, 'date-f');
});

test('every card has three named colours and at most three short lines', () => {
  for (const { id } of OCCASIONS) for (const gender of ['女', '男']) {
    for (const heightCm of [null, 130, 165, 175, 210]) for (const ageRange of ['', ...AGE_RANGES]) {
      const card = make({ occasion: id, gender, heightCm, ageRange });
      assert.equal(card.colors.length, 3);
      assert.ok(card.lines.length >= 2 && card.lines.length <= 3);
      for (const line of card.lines) assert.ok([...line].length <= 24, line);
    }
  }
});

test('garments named in the advice are all in the photo', () => {
  const words = ['牛仔裤', '工装裤', '半裙', '西裤', '西装', '羽绒服', '百褶裙', '长裙', '直筒裤', '长裤', '短外套', '衬衫', '毛衣', '开衫', '皮鞋', '短靴', '托特包', '公文包'];
  const same = { 公文包: '公文托特包' };
  for (const { id } of OCCASIONS) for (const gender of ['女', '男']) for (const heightCm of [140, 165, 175, 200]) {
    const { photo, lines } = make({ occasion: id, gender, heightCm });
    const seen = photo.items.join(' ');
    for (const word of words) {
      if (lines.join(' ').includes(word)) assert.ok(seen.includes(same[word] || word), `${id}/${gender}: ${word} vs ${seen}`);
    }
  }
});

test('height and age change one line; weight never reaches the card', () => {
  const base = { occasion: 'daily', gender: '男' };
  const last = extra => make({ ...base, ...extra }).lines.at(-1);
  assert.equal(new Set([160, 175, 190].map(heightCm => last({ heightCm }))).size, 3);
  assert.equal(new Set(AGE_RANGES.map(ageRange => last({ heightCm: 175, ageRange }))).size, AGE_RANGES.length);
  assert.deepEqual(make({ ...base, weightKg: 45 }).lines, make({ ...base, weightKg: 150 }).lines);
});

test('measurements accept blanks and refuse values out of range', () => {
  assert.deepEqual(readMeasure('heightCm', ''), { value: null, error: '' });
  assert.equal(readMeasure('heightCm', '165').value, 165);
  for (const [field, raw] of [['heightCm', '16'], ['heightCm', '300'], ['weightKg', '5'], ['weightKg', '58.5'], ['weightKg', 'x']]) {
    const { value, error } = readMeasure(field, raw);
    assert.equal(value, null);
    assert.ok(error.includes(`${LIMITS[field].min}–${LIMITS[field].max}`));
  }
});

test('eight stylists have distinct key tags that match their own occasions', () => {
  const scene = { daily: 'weekend' };
  assert.equal(new Set(seedStylists.map(p => KEY_TAGS[p.id].who)).size, 8);
  assert.equal(new Set(seedStylists.map(p => KEY_TAGS[p.id].pattern)).size, 8);
  for (const p of seedStylists) {
    const tag = KEY_TAGS[p.id];
    assert.ok(p.sceneIds.includes(scene[tag.occasion] || tag.occasion), p.name);
    assert.ok(renderKeyFabric(p.id, tag).includes(`fab-${p.id}`));
  }
});
