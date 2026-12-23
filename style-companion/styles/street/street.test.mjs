import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HEIGHT,
  WEIGHT,
  rangeHint,
  cardStep,
  personalLine,
  suggestPlan,
  suggestStylist,
} from './card.mjs';
import { seedStylists } from '../../config.mjs';
import { AGE_RANGES, GOODS_BUDGETS, OCCASIONS, PLANS, STYLES } from '../../service-content.mjs';

test('身高体重：空着可以，超出范围要提示', () => {
  for (const ok of ['', '130', '172.5', '220']) assert.equal(rangeHint(ok, HEIGHT), '');
  for (const bad of ['9999', '0', '-170', 'abc']) assert.equal(rangeHint(bad, HEIGHT), '身高请填 130–220 cm');
  assert.equal(rangeHint('120', WEIGHT), '');
  assert.equal(rangeHint('500', WEIGHT), '体重请填 30–200 kg');
});

test('没选性别先问，“其他”由客人自己挑，不默认给男款', () => {
  assert.equal(cardStep({}).step, 'start');
  assert.equal(cardStep({ gender: '女' }).step, 'start');
  assert.equal(cardStep({ occasion: 'daily' }).step, 'who');
  assert.equal(cardStep({ occasion: 'daily', gender: '其他' }).step, 'pick');
  assert.equal(cardStep({ occasion: 'date', gender: '其他', pick: 'f' }).id, 'date-f');
  assert.equal(cardStep({ occasion: 'date', gender: '男', pick: 'f' }).id, 'date-m');
  assert.equal(cardStep({ occasion: 'travel', gender: '女' }).id, 'travel-f');
});

test('身高和年龄都会改变建议，体重不会', () => {
  const line = (extra) => personalLine({ cut: 'm', ...extra });
  const heights = ['160', '175', '190'].map((height) => line({ height }));
  assert.equal(new Set(heights).size, 3);
  assert.equal(new Set(AGE_RANGES.map((age) => line({ height: '175', age }))).size, AGE_RANGES.length);
  assert.equal(line({ height: '175', weight: '120' }), line({ height: '175', weight: '50' }));
  assert.equal(line({}), '');
  assert.equal(line({ height: '9999' }), '');
  assert.doesNotMatch(line({ height: '175' }), /[裤裙]/);
  assert.match(line({ height: '175', bottom: 'trousers' }), /裤/);
  assert.match(line({ height: '175', bottom: 'skirt' }), /裙/);
});

test('建议句不超过 24 字', () => {
  for (const cut of ['f', 'm'])
    for (const bottom of ['any', 'trousers', 'skirt'])
      for (const height of ['', '150', '169', '195'])
        for (const age of ['', ...AGE_RANGES])
          assert.ok(personalLine({ height, age, cut, bottom }).length <= 24);
});

test('建议时长跟着想做的事走', () => {
  const hours = (...services) => suggestPlan(services, PLANS).hours;
  assert.equal(hours(), 2);
  assert.equal(hours('shoes'), 1);
  assert.equal(hours('outfit', 'shoes'), 2);
  assert.equal(hours('hair', 'analysis'), 3);
});

test('推荐的搭配师一定接这个场合，风格和预算会影响人选', () => {
  const scenes = OCCASIONS.filter((o) => o.scene).map((o) => o.scene);
  for (const scene of scenes)
    for (const style of ['', ...STYLES])
      for (const budget of ['', ...GOODS_BUDGETS])
        assert.ok(suggestStylist(seedStylists, { scene, style, budget }).sceneIds.includes(scene));
  const pick = (extra) => suggestStylist(seedStylists, { scene: 'newyear', ...extra }).id;
  assert.equal(pick({ style: '简约' }), 's4');
  assert.equal(pick({ style: '复古' }), 's3');
  assert.equal(pick({ style: '复古', budget: '300–800 元', wanted: 's6' }), 's6');
  assert.notEqual(
    suggestStylist(seedStylists, { scene: 'commute', budget: '300 元以内' }).id,
    suggestStylist(seedStylists, { scene: 'commute', budget: '800–1500 元' }).id,
  );
});
