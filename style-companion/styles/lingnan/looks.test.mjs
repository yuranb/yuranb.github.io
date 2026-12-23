import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OCCASIONS, GENDERS, STYLES } from '../../service-content.mjs';
import { card, flatlay } from './looks.mjs';

test('岭南满洲窗：每种场合和性别都有完整的形象卡片', () => {
  for (const { id: occasion } of OCCASIONS) for (const gender of [undefined, ...GENDERS]) for (const style of [undefined, ...STYLES]) {
    const c = card({ occasion, gender, style }), text = [c.title, ...c.lines.map(l => l[1])], where = `${occasion} ${gender} ${style}`;
    assert.ok(text.length <= 5, where);
    for (const t of text) assert.ok(t && [...t].length <= 24 && !t.includes('undefined'), `${where}：${t}`);
    assert.equal(c.colors.length, 3, where);
    for (const [name, hex] of c.colors) assert.ok(name && /^#[0-9a-f]{6}$/i.test(hex), where);
    for (const i of flatlay(c)) assert.ok(existsSync(new URL(`./img/pieces/${i.id}.webp`, import.meta.url)), `${where} 缺图 ${i.id}`);
  }
});

test('岭南满洲窗：主要场合男女搭配不同', () => {
  const key = (occasion, gender) => flatlay(card({ occasion, gender })).map(i => i.id + i.c).join();
  const all = ['daily', 'commute', 'travel', 'newyear', 'date'].flatMap(o => ['女', '男'].map(g => key(o, g)));
  assert.equal(new Set(all).size, all.length);
});
