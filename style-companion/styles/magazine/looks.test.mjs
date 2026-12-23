import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OCCASIONS, GENDERS, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { buildLook, colorName } from './looks.mjs';

test('形象卡片：任意场合、性别、风格都是 5 行以内短句、3 个颜色，且颜色都在搭配图里', () => {
  for (const occasion of OCCASIONS) for (const gender of GENDERS) for (const style of [undefined, ...STYLES]) {
    const at = [occasion.id, gender, style].join('/');
    const look = buildLook({ occasion, gender, style });
    assert.equal(look.lines.length, 5, at);
    for (const [, line] of look.lines) assert.ok(line && line.length <= 24, at + '：' + line);
    assert.equal(new Set(look.colors).size, 3, at);
    const worn = Object.values(look.parts).filter(Boolean);
    for (const color of look.colors) {
      assert.ok(colorName(color), at + ' 颜色没有名字 ' + color);
      assert.ok(worn.some(part => part[1] === color), at + ' 图里没有 ' + colorName(color));
    }
    for (const [name] of worn) assert.ok(existsSync(new URL('wardrobe/' + name + '.webp', import.meta.url)), name);
    assert.ok(look.parts.shoes, at);
  }
});

test('形象卡片：每个目标和预算都有对应短句', () => {
  const base = { occasion: OCCASIONS[0], gender: '男' };
  for (const goal of GOALS) assert.ok(buildLook({ ...base, goal }).lines[3][1].length <= 24, goal);
  for (const budget of GOODS_BUDGETS) assert.ok(buildLook({ ...base, budget }).lines[4][1].length <= 24, budget);
});

test('形象卡片：五个主要场合男女内容不同', () => {
  for (const id of ['daily', 'commute', 'travel', 'newyear', 'date']) {
    const occasion = OCCASIONS.find(item => item.id === id);
    assert.notDeepEqual(buildLook({ occasion, gender: '女' }).parts, buildLook({ occasion, gender: '男' }).parts);
  }
});
