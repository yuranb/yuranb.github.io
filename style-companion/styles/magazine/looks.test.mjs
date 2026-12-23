import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { OCCASIONS, GENDERS, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { OUTFIT_PHOTOS } from '../../outfit-photos.mjs';
import { CLIMATES, buildLook, contrast, inkOn } from './looks.mjs';

const every = function* () {
  for (const occasion of OCCASIONS) for (const gender of GENDERS) for (const climate of occasion.id === 'travel' ? CLIMATES : [undefined])
    for (const second of gender === '其他' ? [false, true] : [false]) yield { occasion, gender, climate, second };
};

test('形象卡片：所有选项叠在一起，都是 5 行、每行不超过 24 字', () => {
  for (const base of every()) for (const style of [undefined, ...STYLES]) for (const goal of [undefined, ...GOALS]) for (const height of [undefined, 150, 168, 190]) {
    const look = buildLook({ ...base, style, goal, height });
    assert.equal(look.lines.length, 5);
    for (const [, line] of look.lines) assert.ok(line && line.length <= 24 && !line.includes('undefined'), `${look.id} ${style} ${goal} ${height}：${line}`);
  }
  for (const base of every()) for (const budget of GOODS_BUDGETS) assert.ok(buildLook({ ...base, budget }).lines[4][1].length <= 24);
});

test('形象卡片：颜色和照片取自共用数据，每张照片都有抠图', () => {
  for (const base of every()) {
    const look = buildLook(base), photo = OUTFIT_PHOTOS.find(item => item.id === look.id);
    assert.equal(look.src, photo.src); assert.deepEqual(look.colors, photo.colors); assert.equal(look.colors.length, 3);
  }
  for (const { id } of OUTFIT_PHOTOS) assert.ok(existsSync(new URL(`art/cut-${id}.webp`, import.meta.url)), id);
});

// 句子里提到的衣物，要么照片里真有，要么是“换成 / 换件 / 加”的建议。
test('形象卡片：短句提到的衣物和照片对得上', () => {
  const words = ['开衫', '内搭', '牛仔裤', '帆布鞋', '帆布包', '短袖', '工装裤', '胸包', '衬衫', '半裙', '乐福鞋', '托特包', '西装', '西裤', '皮鞋', '公文包', '羽绒服', '毛衣', '雪地靴', '斜挎包', '帽子', '户外靴', '双肩包', '外套', '百褶裙', '短靴', '夹克', '长裙', '围巾', '领带', '大衣', '球鞋', '跑鞋'];
  const alias = { 帆布包: '帆布托特包', 公文包: '公文托特包', 外套: /外套|羽绒服|西装|夹克/, 短靴: /短靴/, 帽子: /帽/, 西装: '西装外套', 短袖: '翻领短袖', 毛衣: /毛衣/, 球鞋: /帆布鞋|低帮鞋/ };
  const inPhoto = (word, items) => items.some(item => alias[word] instanceof RegExp ? alias[word].test(item) : item.includes(alias[word] || word));
  for (const base of every()) for (const style of [undefined, ...STYLES]) for (const goal of [undefined, ...GOALS]) {
    const look = buildLook({ ...base, style, goal, budget: '800–1500 元' }), { items } = OUTFIT_PHOTOS.find(photo => photo.id === look.id);
    for (const [label, line] of look.lines) for (const part of line.split('，')) for (const word of words) {
      if (!part.includes(word) || (label === '头发' && word !== '帽子') || inPhoto(word, items)) continue;
      const before = part.slice(0, part.indexOf(word));
      assert.match(before, /换|加|不/, `${look.id} 的照片里没有${word}：${line}`);
    }
  }
});

test('形象卡片：身高和目标一起决定版型那一行，互不覆盖', () => {
  for (const base of every()) for (const goal of [undefined, ...GOALS]) {
    const line = height => buildLook({ ...base, goal, height }).lines[3][1];
    assert.equal(new Set([line(150), line(168), line(190)]).size, 3);
  }
  for (const base of every()) assert.equal(new Set(GOALS.map(goal => buildLook({ ...base, goal, height: 150 }).lines[3][1])).size, GOALS.length);
});

test('形象卡片：旅行分冷和不冷，主要场合男女用不同照片', () => {
  const travel = OCCASIONS.find(item => item.id === 'travel');
  for (const gender of ['女', '男']) assert.notEqual(buildLook({ occasion: travel, gender, climate: '冷' }).id, buildLook({ occasion: travel, gender, climate: '不冷' }).id);
  for (const occasion of OCCASIONS) assert.notEqual(buildLook({ occasion, gender: '女' }).id, buildLook({ occasion, gender: '男' }).id);
});

test('色块文字对比度都不低于 4.5', () => {
  for (const { colors } of OUTFIT_PHOTOS) for (const { label, hex } of colors) assert.ok(contrast(hex, inkOn(hex)) >= 4.5, `${label} ${contrast(hex, inkOn(hex)).toFixed(2)}`);
});
