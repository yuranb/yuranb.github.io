import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { OCCASIONS } from '../../service-content.mjs';
import { planChoice } from '../../plan-choice.mjs';
import { bookingUrl, readHandoff, rememberEdit, saveHandoff } from '../../handoff.mjs?v=5';
import { samplePhotos } from '../../brief.mjs';
import { carry, forget, restore, toHandoff } from './carry.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const occasion = id => OCCASIONS.find(item => item.id === id);
const travel = { occasion: occasion('travel'), climate: '冷', gender: '女', age: '25–34 岁', height: 168, weight: 60, style: '简约', goal: '好打理', budget: '300–800 元' };
const all = new Set(Object.keys(travel));
function fresh() {
  const items = new Map();
  globalThis.sessionStorage = { getItem: key => items.get(key) ?? null, setItem: (key, value) => items.set(key, String(value)), removeItem: key => items.delete(key) };
  planChoice.load();
}

test('首页填的带去预约页，回来还是原样', () => {
  fresh(); carry(travel, null, all);
  const { data } = readHandoff();
  assert.deepEqual(data, { occasion: 'travel', gender: '女', age: '25–34 岁', budget: '300–800 元', height: 168, weight: 60, styles: ['简约'], goals: ['好打理'], note: '去的地方冷。' });
  assert.deepEqual(restore(data), travel);
});

test('没填的不带，清空的会删掉', () => {
  fresh(); carry({ gender: '男' }, null, new Set(['gender']));
  assert.deepEqual(readHandoff().data, { gender: '男' });
  carry({}, null, new Set(['gender']));
  assert.deepEqual(readHandoff().data, {});
  assert.deepEqual(restore({}), {});
});

test('说了那边热，订单里的示例就是夏装', () => {
  for (const [climate, warm] of [['热', true], ['冷', false]]) {
    const { occasion, gender, note } = toHandoff({ ...travel, climate });
    assert.equal(samplePhotos({ occasion, gender, note })[0].id.endsWith('-warm'), warm, climate);
    assert.equal(restore({ occasion, note }).climate, climate);
  }
});

test('不是旅行就不提冷热', () => {
  assert.equal(toHandoff({ ...travel, occasion: occasion('work') }).note, undefined);
  assert.equal('climate' in restore({ occasion: 'work', note: '去的地方冷。' }), false);
});

test('预约页改过的，首页没再动就留着', () => {
  fresh(); carry(travel, null, all); rememberEdit('height', 172);
  carry(travel, null, new Set(['style']));
  assert.equal(readHandoff().data.height, 172);
});

test('回首页改成新值，就用新的', () => {
  fresh(); carry(travel, { id: 'focus', hours: 1 }, new Set([...all, 'plan'])); rememberEdit('height', 172); rememberEdit('plan');
  carry({ ...travel, height: 175 }, { id: 'image', hours: 3 }, new Set(['height', 'plan']));
  assert.equal(readHandoff().data.height, 175);
  assert.equal(planChoice.get().plan, 'image');
});

test('首页显示预约页最后的选择，再改回和当初一样的值也算数', () => {
  fresh(); const start = { gender: '女', height: 165 }, touched = new Set(['gender', 'height', 'plan']);
  carry(start, { id: 'focus', hours: 1 }, touched);
  rememberEdit('height', 170); planChoice.pick('full'); rememberEdit('plan');
  const back = restore(readHandoff().data);
  assert.equal(back.height, 170);
  assert.equal(planChoice.get().hours, 2);
  carry({ ...back, height: 165 }, { id: 'focus', hours: 1 }, new Set(['height', 'plan']));
  planChoice.load();
  assert.equal(readHandoff().data.height, 165);
  assert.equal(planChoice.get().hours, 1);
});

test('客户自己写的补充说明不会被冷热那句盖掉', () => {
  fresh(); carry(travel, null, all); rememberEdit('note', '膝盖不好，少走路');
  carry({ ...travel, climate: '热' }, null, new Set(['climate']));
  assert.equal(readHandoff().data.note, '膝盖不好，少走路');
});

test('选好的时长和服务一起带，清空资料时留着', () => {
  fresh(); carry(travel, { id: 'image', hours: 3 }, new Set([...all, 'plan']));
  assert.equal(planChoice.get().plan, 'image');
  forget();
  assert.deepEqual(readHandoff().data, {});
  assert.equal(planChoice.get().plan, 'image');
  fresh(); saveHandoff({ gender: '女' });
  assert.equal(planChoice.get(), null);
});

test('约谁就直达谁，没有回丝绸版首页的路', () => {
  const html = read('index.html'), js = read('magazine.mjs');
  assert.equal(bookingUrl('magazine', 's1'), '../../index.html?style=magazine#detail/s1');
  assert.match(js, /bookingUrl\('magazine', person\.id\)/);
  assert.deepEqual(html.match(/href="\.\.\/\.\.\/[^"]*"/g).filter(link => /index\.html/.test(link)), ['href="../../index.html?style=magazine#orders"']);
  assert.doesNotMatch(html + js, /#home|styles\/index|返回风格总览/);
  assert.match(html, /<section[^>]*id="who"/);
});

test('共用模块只用一种地址，版本号跟共用入口一致', () => {
  const version = read('../../index.html').match(/app\.mjs\?v=(\d+)/)[1];
  for (const file of ['magazine.mjs', 'carry.mjs']) {
    assert.deepEqual(read(file).match(/handoff\.mjs[^']*/g).filter(path => path !== 'handoff.mjs?v=' + version && !path.startsWith('handoff.mjs ')), [], file);
  }
});

// 字体只裁了用到的字，漏一个就会露出系统宋体。
const inRanges = text => {
  const runs = text.split(',').map(run => run.trim().slice(2).split('-').map(code => parseInt(code, 16)));
  return char => runs.some(([from, to = from]) => char.codePointAt() >= from && char.codePointAt() <= to);
};
// 注释不上屏，不算。
const han = text => [...new Set(text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|\s)\/\/.*$/gm, ''))].filter(char => /\p{Script=Han}|[，。？！：；、（）]/u.test(char));
const faces = Object.fromEntries([...read('skin.css').matchAll(/fonts\/(song-(?:black|light)(?:-more)?)\.woff2[^}]*unicode-range: ([^;]+);/g)].map(([, name, range]) => [name, inRanges(range.replace(/\/\*.*?\*\//g, ''))]));

test('裁过的字体不缺字', () => {
  const home = han(['index.html', 'magazine.mjs', 'looks.mjs', '../../config.mjs', '../../service-content.mjs'].map(read).join(''));
  assert.deepEqual(home.filter(char => !faces['song-black'](char)), []);
  const root = new URL('../../', import.meta.url);
  const shared = han(readdirSync(root).filter(name => /\.mjs$/.test(name) && !name.includes('.test.')).concat('index.html').map(name => read('../../' + name)).join(''));
  for (const weight of ['black', 'light']) {
    const cover = [faces[`song-${weight}`], faces[`song-${weight}-more`]].filter(Boolean);
    if (weight === 'light') cover.push(faces['song-black']);
    assert.deepEqual(shared.filter(char => !cover.some(has => has(char))), [], `skin.css 的 ${weight} 缺字，按 CREDITS.md 重新裁`);
  }
});
