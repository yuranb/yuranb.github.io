import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { OCCASIONS } from '../../service-content.mjs';
import { planChoice } from '../../plan-choice.mjs';
import { bookingUrl, readHandoff, rememberEdit, saveHandoff } from '../../handoff.mjs?v=5';
import { samplePhotos } from '../../brief.mjs';
import { carry, forget, restore, toHandoff, nudged, tape } from './carry.mjs';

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

test('备注后面补了话，冷热照样认得，换冷热只换开头那句', () => {
  const lead = { 冷: '去的地方冷。', 热: '热天旅行。' };
  for (const [from, to] of [['冷', '热'], ['热', '冷']]) {
    fresh(); carry({ ...travel, climate: from }, null, all); rememberEdit('note', lead[from] + '要走一整天。');
    const back = restore(readHandoff().data);
    assert.equal(back.climate, from);
    carry(back, null, new Set(['height']));
    assert.equal(readHandoff().data.note, lead[from] + '要走一整天。');
    carry({ ...back, climate: to }, null, new Set(['climate']));
    const { data, edited } = readHandoff();
    assert.equal(data.note, lead[to] + '要走一整天。');
    assert.ok(edited.includes('note'), '客户补充的话不能算带入内容，否则会被一键清掉');
    assert.equal(restore(data).climate, to);
    assert.equal(samplePhotos({ occasion: 'travel', gender: '女', note: data.note })[0].id.endsWith('-warm'), to === '热');
    carry({ ...back, occasion: occasion('date'), climate: undefined }, null, new Set(['occasion', 'climate']));
    assert.equal(readHandoff().data.note, '要走一整天。');
  }
});

test('整段改成客户自己的话，选冷热时一个字不少，太长就不加', () => {
  fresh(); carry(travel, null, all); rememberEdit('note', '膝盖不好，说过热天旅行。');
  assert.equal(restore(readHandoff().data).climate, undefined);
  carry({ ...travel, climate: '热' }, null, new Set(['climate']));
  assert.equal(readHandoff().data.note, '热天旅行。膝盖不好，说过热天旅行。');
  const long = '走'.repeat(498); rememberEdit('note', long);
  carry({ ...travel, climate: '热' }, null, new Set(['climate']));
  assert.equal(readHandoff().data.note, long);
});

test('冷热那句后面没句号、接逗号都认得；改得看不出来就当没答', () => {
  const at = note => restore({ occasion: 'travel', note }).climate;
  for (const [note, climate] of [['热天旅行', '热'], ['热天旅行要走一整天', '热'], ['去的地方冷，风大', '冷'], ['冷天旅行。风大', '冷'], ['去的地方冷不冷还不知道', undefined], ['那边挺热的。', undefined], ['说过热天旅行。', undefined]]) assert.equal(at(note), climate, note);
  for (const [note, next] of [['热天旅行要走一整天', '去的地方冷。要走一整天'], ['热天旅行，要走一整天', '去的地方冷，要走一整天'], ['冷天旅行。风大', '去的地方冷。风大'], ['那边挺热的。', '去的地方冷。那边挺热的。']]) {
    fresh(); carry(travel, null, all); rememberEdit('note', note);
    carry({ ...travel, climate: '冷' }, null, new Set(['climate']));
    assert.equal(readHandoff().data.note, next);
  }
});

test('预约页填的身高体重，回首页微调不会跳成别的数', () => {
  const height = { id: 'height', min: 140, max: 200 }, weight = { id: 'weight', min: 35, max: 130 };
  for (const [field, value] of [[height, 120], [height, 139], [height, 168], [height, 220], [weight, 30], [weight, 30.5], [weight, 57.3], [weight, 130.1], [weight, 200]]) {
    const { min, max, step } = tape(field, value), steps = (value - min) / step;
    assert.ok(value >= min && value <= max && Math.abs(steps - Math.round(steps)) < 1e-6, `${field.id} ${value} 落在滑杆的格子上`);
  }
  for (const [id, value, by, want] of [['weight', 32.3, -1, 31.3], ['weight', 130, 1, 131], ['weight', 30.5, -1, 30.5], ['weight', 199.5, 1, 199.5], ['height', 140, -1, 139], ['height', 220, 1, 220]]) {
    assert.equal(nudged(id, value, by), want);
    fresh(); carry({ [id]: want }, null, new Set([id])); assert.equal(readHandoff().data[id], want);
  }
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
