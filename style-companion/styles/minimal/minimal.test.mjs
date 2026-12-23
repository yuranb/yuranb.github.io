import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { OCCASIONS, GENDERS, GOODS_BUDGETS, SERVICES } from '../../service-content.mjs';
import { seedStylists } from '../../config.mjs';
import { ITEMS, LOOKS, SLOTS, MAX_CHARS, MAX_LINES, cardFor, planFor } from './looks.mjs';
import { FACES } from './stylists.mjs';

const image = id => new URL('./img/' + id + '.webp', import.meta.url);

test('极简版：每张形象卡片不超过 5 行、每行不超过 24 字', () => {
  for (const { id } of OCCASIONS) for (const gender of [...GENDERS, undefined]) for (const height of [undefined, 150, 164, 172, 188]) {
    for (const budget of [undefined, ...GOODS_BUDGETS]) {
      const card = cardFor({ occasion: id, gender, height, budget });
      assert.ok(card.lines.length <= MAX_LINES);
      for (const line of card.lines) assert.ok([...line].length <= MAX_CHARS, line);
      assert.equal(card.look.colors.length, 3);
    }
  }
});

test('极简版：每个场合男女各一套，衣物图片都在', () => {
  for (const { id } of OCCASIONS) for (const gender of ['女', '男']) {
    const { items } = LOOKS[id][gender];
    assert.deepEqual(Object.keys(items), SLOTS);
    for (const name of Object.values(items)) {
      assert.ok(ITEMS[name], name);
      assert.ok(existsSync(image(name)), name);
    }
  }
});

test('极简版：图片总量不超过 1.2 MB', () => {
  const dir = new URL('./img/', import.meta.url);
  const total = readdirSync(dir).reduce((sum, file) => sum + statSync(new URL(file, dir)).size, 0);
  assert.ok(total <= 1.2 * 1024 * 1024, String(total));
});

test('极简版：八位搭配师各有不同的颜色、东西和适合谁', () => {
  for (const key of ['who', 'item', 'ground']) assert.equal(new Set(seedStylists.map(person => FACES[person.id][key])).size, 8);
});

test('极简版：建议时长随想帮的项目增加', () => {
  assert.equal(planFor(['outfit']).hours, 1);
  assert.equal(planFor(['outfit', 'shoes']).hours, 2);
  assert.equal(planFor(SERVICES.map(item => item.id)).hours, 3);
});
