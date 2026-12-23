import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OCCASIONS, GENDERS, STYLES } from '../../service-content.mjs';
import { card, flatlay, COLORS, climateName } from './looks.mjs';

test('岭南满洲窗：每种场合和性别都有完整的形象卡片', () => {
  for (const { id: occasion } of OCCASIONS) for (const gender of [undefined, ...GENDERS]) for (const style of [undefined, ...STYLES]) for (const climate of occasion === 'travel' ? ['cold', 'hot'] : ['']) {
    const c = card({ occasion, gender, style, climate }), text = [c.title, ...c.lines.map(l => l[1])], where = `${occasion} ${climate} ${gender} ${style}`;
    assert.ok(text.length <= 5, where);
    for (const t of text) assert.ok(t && [...t].length <= 24 && !t.includes('undefined'), `${where}：${t}`);
    assert.equal(c.colors.length, 3, where);
    const worn = c.items.filter(i => i.id !== 'necklace').map(i => i.color[0]);
    assert.equal(new Set(c.colors.map(x => x[0])).size, 3, where);
    for (const [name] of c.colors) assert.ok(worn.includes(name), `${where}：色条里的${name}没有穿在身上`);
    for (const [name, hex] of c.colors) assert.ok(name && /^#[0-9a-f]{6}$/i.test(hex), where);
    for (const i of flatlay(c)) assert.ok(existsSync(new URL(`./img/pieces/${i.id}.webp`, import.meta.url)), `${where} 缺图 ${i.id}`);
  }
});

test('岭南满洲窗：主要场合男女搭配不同', () => {
  const key = (occasion, gender) => flatlay(card({ occasion, gender })).map(i => i.id + i.c).join();
  const all = ['daily', 'commute', 'travel', 'newyear', 'date'].flatMap(o => ['女', '男'].map(g => key(o, g)));
  assert.equal(new Set(all).size, all.length);
});

test('岭南满洲窗：换风格后色条跟着换上的单品走', () => {
  const names = p => card(p).colors.map(c => c[0]), base = { occasion: 'daily', gender: '男' };
  assert.deepEqual(names({ ...base, style: '街头' }), [COLORS.black[0], COLORS.navy[0], COLORS.red[0]]);
  assert.notDeepEqual(names(base), names({ ...base, style: '街头' }));
});

test('岭南满洲窗：热的地方不穿羽绒服，男款过年和约会背邮差包', () => {
  const ids = p => card(p).items.map(i => i.id);
  for (const gender of GENDERS) for (const style of [undefined, ...STYLES]) for (const id of ids({ occasion: 'travel', climate: 'hot', gender, style })) assert.ok(!['puffer', 'coat', 'jacket', 'knit', 'beanie', 'scarf'].includes(id), `${gender} ${style} ${id}`);
  for (const occasion of ['newyear', 'date']) assert.ok(ids({ occasion, gender: '男' }).includes('messenger'));
});

test('岭南满洲窗：旅行没选冷热时写明气温未定', () => {
  assert.equal(climateName('hot'), '热的地方');
  assert.equal(climateName('cold'), '冷的地方');
  for (const id of [undefined, '']) assert.match(climateName(id), /气温未定/);
});
