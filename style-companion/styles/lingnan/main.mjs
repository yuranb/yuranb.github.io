import { OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS } from '../../service-content.mjs';
import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { GLASS, drawWindow, lightMap, cellRect, mix } from './glass.mjs';
import { paint } from './shade.mjs';
import { startHero } from './hero.mjs';
import { card, outfit, flatlay, tones, planFor, CLIMATES, climateName } from './looks.mjs';

const $ = s => document.querySelector(s), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const yuan = h => (h * CONFIG.hourlyCents / 100).toLocaleString('zh-CN');
const BOOK = '../../index.html#home', dpr = Math.min(2, devicePixelRatio || 1);
const safe = p => p.catch(e => console.warn(e.message));
const short = { commute: '通勤', wedding: '婚礼' }, occName = id => short[id] || OCCASIONS.find(o => o.id === id).label;
document.querySelectorAll('[data-price]').forEach(e => { e.textContent = yuan(Number(e.dataset.price)); });

// 进入视口才画，离得远不占内存
const lazy = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { lazy.unobserve(e.target); safe(e.target.draw()); } }), { rootMargin: '500px' });
const later = (canvas, draw) => { canvas.draw = draw; lazy.observe(canvas); };

// —— 首屏 ——
const hero = startHero($('#light'), { still, onFail: () => document.body.classList.add('nogl') });
const lights = $('#lights'), shine = id => { hero?.setOccasion(id); [...lights.children].forEach(x => x.setAttribute('aria-pressed', x.dataset.occ === id)); };
for (const s of ['daily', 'commute', 'travel', 'newyear', 'date']) {
  const b = el('button', '', `<i style="--a:${GLASS[s][0]};--b:${GLASS[s][1]};--c:${GLASS[s][4]}"></i>${occName(s)}`); b.type = 'button'; b.dataset.occ = s; b.setAttribute('aria-pressed', s === 'daily');
  b.onclick = () => { shine(s); if (!state.touched) { state.a.occasion = s; refresh(); if (step === 0) ask(0); } }; lights.append(b);
}

// —— 六件事 ——
const SERV = {
  analysis: ['整体', '看肤色、脸型和身形，定颜色和版型。', [['mirror', 'camel', .5, .5, .72, 12]]],
  hair: ['头发', '长度、刘海、发色怎么选。只给建议，不剪不染。', [['comb', 'amber', .5, .52, .82, -14]]],
  outfit: ['身上', '陪你进店试，说清楚为什么合适。', [['shirt', 'white', .62, .47, .72, 5], ['blazer', 'navy', .38, .53, .78, -5]]],
  shoes: ['脚下', '看场合，也看你要走多少路。', [['loafer', 'wine', .5, .5, .74, 14]]],
  bags: ['手里', '跟衣服配得上，也装得下。', [['bucket', 'olive', .67, .27, .52, 10], ['saddle', 'camel', .4, .62, .66, -8]]],
  accessories: ['点睛', '挑一两件就够，不堆。', [['scarf', 'teal', .36, .5, .64, -10], ['watch', 'brown', .74, .52, .50, 9]]],
};
// 一整扇窗的光斜照在这面墙上，墙和衣物用同一束光，位置对得上
const sunny = b => b.width >= 1100 ? { map: lightMap(GLASS.other), k: .42, x: .30, y: .12, s: .86 } : { map: lightMap(GLASS.other), k: .5, x: -.42, y: .95, s: 1.75 };
const wallLight = () => { const b = $('#services').getBoundingClientRect(), w = b.width >= 1100 ? 720 : 420, L = sunny(b); return paint($('.sunpatch'), { w, h: Math.round(w * b.height / b.width), bg: '#eef1e6', items: [], light: L, wallAmb: .72, wallSun: .52 }); };
SERVICES.forEach(s => {
  const [where, text, items] = SERV[s.id], li = el('li', 's-' + s.id, `<div class="obj"><canvas aria-hidden="true"></canvas></div><div class="txt"><span>${where}</span><h3>${s.label.replace('全面', '')}</h3><p>${text}</p></div>`), c = li.querySelector('canvas');
  c.scene = () => { const a = c.getBoundingClientRect(), b = $('#services').getBoundingClientRect(), L = sunny(b); return { w: 520, h: 520, items: items.map(([id, k, x, y, sc, r]) => ({ id, x, y, s: sc, r, c: tones(id, k), gloss: /loafer|saddle|comb|mirror/.test(id) ? .25 : 0 })), light: { map: L.map, k: L.k, x: (L.x * b.width - (a.left - b.left)) / a.width, y: (L.y * b.width - (a.top - b.top)) / a.width, s: L.s * b.width / a.width }, ambient: .60, sun: .95, shadow: .34 }; };
  later(c, () => paint(c, c.scene()));
  $('#serv').append(li);
});

later($('.sunpatch'), wallLight);
let lastW = innerWidth, rz = 0; addEventListener('resize', () => { if (innerWidth === lastW) return; clearTimeout(rz); rz = setTimeout(() => { lastW = innerWidth; safe(wallLight()); document.querySelectorAll('#serv canvas').forEach(c => safe(paint(c, c.scene()))); }, 250); });

// —— 八格窗 ——
const CHIPS = { analysis: '形象分析', hair: '发型', outfit: '衣服', shoes: '鞋', bags: '包和帽子', accessories: '配饰' };
const FIELDS = [
  { id: 'occasion', pane: '场合', q: '穿去哪里？', type: 'one', opts: OCCASIONS.map(o => [o.id, occName(o.id)]) },
  { id: 'services', pane: '想做什么', q: '想让人帮你看什么？', type: 'many', opts: SERVICES.map(s => [s.id, CHIPS[s.id]]) },
  { id: 'gender', pane: '性别', q: '给谁搭？', type: 'one', opts: GENDERS.map(g => [g, g]) },
  { id: 'age', pane: '年龄段', q: '哪个年龄段？', type: 'one', opts: AGE_RANGES.map(a => [a, a]) },
  { id: 'height', pane: '身高', q: '多高？', type: 'range', min: 145, max: 200, start: 168, unit: 'cm', half: ['矮一点', '高一点'] },
  { id: 'weight', pane: '体重', q: '多重？大概就行。', type: 'range', min: 38, max: 120, start: 60, unit: 'kg', half: ['轻一点', '重一点'] },
  { id: 'style', pane: '风格', q: '喜欢哪种样子？', type: 'one', opts: STYLES.map(s => [s, s]) },
  { id: 'budget', pane: '买衣服的预算', q: '衣服打算花多少？', type: 'one', opts: GOODS_BUDGETS.map(b => [b, b]) },
];
const state = { a: {}, climate: '', skip: new Set(), touched: false }, SKIP = '跳过';
let step = 0, lit = Array(9).fill(0), anim = 0;
const isDone = f => state.skip.has(f.id) || (f.type === 'many' ? !!state.a[f.id]?.length : state.a[f.id] !== undefined);
const answered = () => FIELDS.filter(isDone).length, palette = () => GLASS[state.a.occasion || 'other'];
const glassColors = () => palette().map((c, i) => state.skip.has(FIELDS[i].id) ? mix(c, '#aeb9ae', .82) : c);
const show = f => { if (state.skip.has(f.id)) return SKIP; const v = state.a[f.id]; if (v === undefined || v.length === 0) return ''; if (f.id === 'occasion') return occName(v) + (v === 'travel' && state.climate ? (state.climate === 'hot' ? ' · 热' : ' · 冷') : ''); if (f.type === 'many') return v.length === 1 ? CHIPS[v[0]] : v.length === 6 ? '全都要' : v.length + ' 样'; if (f.type === 'range') return v + ' ' + f.unit; return String(v).replace(' 岁以上', '+').replace(' 岁', '').replace('，帮我找', '').replace(/ 元(以内|以上)?/, (_, x) => x || ''); };

const panes = $('#panes');
FIELDS.forEach((f, i) => { const [x, y, w, h] = cellRect(i), b = el('button'); b.type = 'button'; b.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`; b.onclick = () => ask(i, true); panes.append(b); });

let glassKey = '';
function drawGlass() { const c = $('#glass'), s = Math.round(c.clientWidth * dpr) || 700, key = [s, lit.map(v => v.toFixed(3)), glassColors(), finished, step].join(); if (key === glassKey) return; glassKey = key; if (c.width !== s) c.width = c.height = s; drawWindow(c.getContext('2d'), s, glassColors(), { lit, mode: 'glass', active: finished ? -1 : step }); }
function animate() {
  const target = [...FIELDS.map(f => isDone(f) ? 1 : 0), state.a.occasion ? 1 : 0]; cancelAnimationFrame(anim);
  if (still) { lit = target; drawGlass(); return; }
  const go = () => { let busy = false; lit = lit.map((v, i) => { const n = v + (target[i] - v) * .16; if (Math.abs(target[i] - n) < .01) return target[i]; busy = true; return n; }); drawGlass(); if (busy) anim = requestAnimationFrame(go); }; go();
}
// 静物图按“场合+性别+风格”存着（旅行另分冷热）。改身高、体重、年龄、预算只换文字，不重画
const arts = new Map(), artKey = () => [state.a.occasion || 'daily', state.a.gender, state.a.style, state.a.occasion === 'travel' ? state.climate : ''].join('|');
function art(kind, scene) {
  const key = kind + '|' + artKey(); let p = arts.get(key); arts.delete(key);
  if (!p) { p = paint(document.createElement('canvas'), scene(), true); p.catch(() => arts.delete(key)); }
  arts.set(key, p); if (arts.size > 12) arts.delete(arts.keys().next().value); return p;
}
const wear = () => ({ ...state.a, occasion: state.a.occasion || 'daily', climate: state.climate });
async function show2(c, kind, scene) { // 画好再换上，旧图一直留着
  const key = artKey(); if (c.key === key) return; c.key = key; const src = await art(kind, scene); if (c.key !== key) return;
  c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); return true;
}
async function drawMid() {
  if (!state.a.occasion) return; if (await show2($('#mid'), 'mid', () => ({ w: 420, h: 500, items: flatlay(outfit(wear())), light: null, ambient: .55, sun: .75, shadow: .3 }))) $('.mid').classList.add('has');
}
let finished = false;
let due = 0; const soon = () => { due ||= requestAnimationFrame(() => { due = 0; refresh(); }); }; // 滑杆拖得再快，一帧也只更新一次
function refresh() {
  [...panes.children].forEach((b, i) => { const f = FIELDS[i], v = show(f), sig = [v, !finished && i === step, glassColors()[i]].join(); if (b.sig === sig) return; b.sig = sig; b.className = (v ? 'on ' : '') + (!finished && i === step ? 'cur ' : '') + (v === SKIP ? 'skipped' : ''); b.innerHTML = v ? `<small>${f.pane.replace('买衣服的', '')}</small><b>${v}</b>` : `<b>${f.pane.replace('买衣服的', '')}</b>`; b.setAttribute('aria-label', `${f.pane}：${v || '还没说'}`); b.style.color = !v ? '#cfd8cf' : lum(glassColors()[i]) > .185 ? '#14110d' : '#fff'; });
  animate(); safe(drawMid()); if (finished) renderCard(false);
}
const lum = h => [1, 3, 5].map((i, k) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * [.2126, .7152, .0722][k]).reduce((a, b) => a + b);

function next() { const i = FIELDS.findIndex((f, k) => k > step && !isDone(f)), j = i >= 0 ? i : FIELDS.findIndex(f => !isDone(f)); if (j < 0) finish(); else ask(j, true); }
function ask(i, focus = false) {
  step = i; const f = FIELDS[i], form = $('#ask'), n = answered(); form.classList.remove('done'); $('.play').classList.toggle('done', false); form.innerHTML = '';
  form.append(el('p', 'num', `${f.pane}<span>亮了 ${n} 格，共 8 格</span>`), el('h3', '', f.q));
  const box = el('div', 'opts ' + f.type);
  const set = v => { state.touched = true; state.skip.delete(f.id); state.a[f.id] = v; };
  if (f.type === 'range') {
    let v = state.a[f.id] ?? f.start; const out = el('output', '', `<b>${v}</b> ${f.unit}`), r = el('input'); Object.assign(r, { type: 'range', min: f.min, max: f.max, value: v }); r.setAttribute('aria-label', `${f.pane}（${f.unit}）`);
    const paintBar = () => r.style.setProperty('--p', (v - f.min) / (f.max - f.min) * 100 + '%'), put = x => { v = Math.max(f.min, Math.min(f.max, x)); r.value = v; out.firstChild.textContent = v; paintBar(); set(v); soon(); };
    r.oninput = () => put(Number(r.value)); const nudge = (t, d) => { const b = el('button', 'nudge', d < 0 ? '−' : '+'); b.type = 'button'; b.setAttribute('aria-label', t); b.onclick = () => put(v + d); return b; };
    paintBar(); box.append(out, nudge(f.half[0], -1), r, nudge(f.half[1], 1));
  } else f.opts.forEach(([v, label]) => {
    const b = el('button', 'opt', label), on = f.type === 'many' ? state.a[f.id]?.includes(v) : state.a[f.id] === v; b.type = 'button'; b.setAttribute('aria-pressed', !!on);
    b.onclick = () => { if (f.type === 'many') { const cur = new Set(state.a[f.id] || []); cur.has(v) ? cur.delete(v) : cur.add(v); set([...cur]); b.setAttribute('aria-pressed', cur.has(v)); hint(); refresh(); } else { set(v); [...box.children].forEach(x => x.setAttribute('aria-pressed', x === b)); if (f.id === 'occasion') shine(v); if (v === 'travel' && f.id === 'occasion') { clearTimeout(ask.t); ask(0); $('#ask .where button').focus({ preventScroll: true }); return; } $('#ask .where')?.remove(); refresh(); clearTimeout(ask.t); ask.t = setTimeout(next, still ? 0 : 420); } }; box.append(b);
  });
  form.append(box);
  if (f.id === 'occasion' && state.a.occasion === 'travel') {
    const w = el('div', 'where', '<p id="where">那边冷还是热？</p>'); w.setAttribute('role', 'group'); w.setAttribute('aria-labelledby', 'where');
    CLIMATES.forEach(([id, label]) => { const b = el('button', 'opt', label); b.type = 'button'; b.setAttribute('aria-pressed', state.climate === id); b.onclick = () => { state.touched = true; state.climate = id; w.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); refresh(); clearTimeout(ask.t); ask.t = setTimeout(next, still ? 0 : 420); }; w.append(b); });
    form.append(w);
  }
  const tip = el('p', 'tip'); form.append(tip);
  const hint = () => { if (f.type !== 'many') return; const p = planFor(state.a.services || [], PLANS); tip.textContent = state.a.services?.length ? `建议 ${p.hours} 小时，${yuan(p.hours)} 元。` : '可以多选。'; }; hint();
  const row = el('div', 'row'); if (f.type !== 'one') { const ok = el('button', 'btn ok', '就这样'); ok.type = 'button'; ok.onclick = () => { if (f.type === 'range') set(state.a[f.id] ?? f.start); else if (!state.a.services?.length) state.skip.add(f.id); refresh(); next(); }; row.append(ok); }
  if (f.id !== 'occasion') { const s = el('button', 'plain', '不想说，跳过'); s.type = 'button'; s.onclick = () => { delete state.a[f.id]; state.skip.add(f.id); refresh(); next(); }; row.append(s); }
  if (state.a.occasion && n < 8) { const s = el('button', 'plain', '直接看卡片'); s.type = 'button'; s.onclick = () => { FIELDS.forEach(x => { if (!isDone(x)) state.skip.add(x.id); }); finish(); }; row.append(s); }
  if (n === 8) { const s = el('button', 'plain', '回到卡片'); s.type = 'button'; s.onclick = finish; row.append(s); }
  form.append(row); refresh(); if (focus) { form.classList.remove('in'); void form.offsetWidth; form.classList.add('in'); form.querySelector('.opts button,.opts input')?.focus({ preventScroll: true }); }
}

function finish() { finished = true; clearTimeout(ask.t); $('#ask').classList.add('done'); $('.play').classList.add('done'); $('#ask').innerHTML = ''; const f = $('#ask'); f.append(el('p', 'num', '八格都亮了'), el('h3', '', '这扇窗是你的。'), el('p', 'tip', '点任何一格都能改，卡片会跟着变。')); refresh(); renderCard(true); }
async function renderCard(scroll) {
  const p = state.a, c = card(wear()), plan = planFor(p.services || [], PLANS), box = $('#result');
  const facts = [occName(p.occasion || 'daily'), p.occasion === 'travel' && climateName(state.climate), p.gender, p.height && p.height + ' cm', p.style?.replace('说不清，帮我找', '')].filter(Boolean).join(' · ');
  if (!box.firstChild) box.innerHTML = '<article class="card" aria-label="形象卡片"><div class="lay"><canvas></canvas><p class="made">代码绘制的搭配示意图，非商品实拍</p></div><div class="say"><p class="facts"></p><h3></h3><dl></dl><ul class="tones"></ul></div></article><div class="after"><p></p><a class="btn" href="' + BOOK + '">去预约</a><a class="plain" href="#stylists">先看看搭配师</a></div>';
  box.hidden = false; box.querySelector('.facts').textContent = facts; box.querySelector('h3').innerHTML = c.title.split('，').map((t, i, a) => `<span>${t}${i < a.length - 1 ? '，' : ''}</span>`).join(''); box.querySelector('dl').innerHTML = c.lines.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  box.querySelector('.tones').innerHTML = c.colors.map(([n, h]) => `<li style="--c:${h};color:${lum(h) > .22 ? '#14110d' : '#fff'}">${n}</li>`).join('');
  box.querySelector('.after p').innerHTML = `这一套，建议约 <b>${plan.hours} 小时 · ${yuan(plan.hours)} 元</b>。衣服另外花钱，买不买随你。`; box.querySelector('canvas').setAttribute('role', 'img'); box.querySelector('canvas').setAttribute('aria-label', '搭配示意图：' + c.items.map(i => (i.id === 'necklace' ? '金色' : i.color[0]) + i.name).join('、'));
  if (scroll) (innerWidth >= 1000 ? $('.play') : box).scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  // 衣服用中性白光，看得出本色；窗的彩光只淡淡落在墙上
  const pic = box.querySelector('canvas'), light = { map: lightMap(palette()), x: -.20, y: -.02, s: 1.62, k: .30 };
  if (await safe(show2(pic, 'card', () => ({ w: 640, h: 762, bg: '#e4e6dc', items: flatlay(c), shadow: .42, plain: true, light, ambient: .54, sun: .68, wallAmb: .70, wallSun: .26 })))) pic.classList.add('on');
  if (scroll) box.focus({ preventScroll: true });
}

// —— 骑楼 ——
const SHOPS = {
  s1: ['刚上班，不知先买哪几件', 'blazer', 'char', 'commute', '#3d5a80'], s2: ['出门几天，想少带又不重样', 'backpack', 'amber', 'travel', '#2f6b5a'], s3: ['想穿复古，又怕像戏服', 'coat', 'camel', 'date', '#6b2f3a'], s4: ['换季了，不知道添什么', 'cardigan', 'green', 'newyear', '#c9a24a'],
  s5: ['要走一天路，鞋裤得舒服', 'sneaker', 'sky', 'interview', '#a34a2a'], s6: ['有件衣服，买了一直没穿', 'jacket', 'wine', 'wedding', '#4a5d3a'], s7: ['预算不多，先买对基本款', 'shirt', 'white', 'daily', '#24525c'], s8: ['不爱逛街，最怕麻烦', 'loafer', 'brown', 'other', '#8a7a52'],
};
const street = $('#street');
seedStylists.forEach(s => {
  const [fit2, piece, color, occ, wall] = SHOPS[s.id], g = GLASS[occ], li = el('li'); li.dataset.scenes = s.sceneIds.join(' ');
  const fan = [0, 1, 2, 3, 4].map(k => { const a = Math.PI + k * Math.PI / 5, b = a + Math.PI / 5, p = (r, t) => `${(100 + r * Math.cos(t)).toFixed(1)} ${(100 + r * Math.sin(t)).toFixed(1)}`; return `<path d="M${p(38, a)}L${p(95, a)}A95 95 0 0 1 ${p(95, b)}L${p(38, b)}A38 38 0 0 0 ${p(38, a)}Z" fill="${g[k]}"/>`; }).join('');
  li.innerHTML = `<div class="shop"><svg viewBox="0 0 200 100" aria-hidden="true"><path d="M0 100A100 100 0 0 1 200 100Z" fill="#15201c"/>${fan}<path d="M62 100A38 38 0 0 1 138 100Z" fill="${g[6]}"/></svg><div class="pane"><canvas aria-hidden="true"></canvas></div></div><div class="sign"><p class="for">适合</p><h3>${fit2}</h3><p class="who"><b>${s.name}</b>${s.styles}</p><p class="more">${s.area} · ${s.languages}<br>衣服预算 ${s.budget}</p><a href="${BOOK}" aria-label="去预约${s.name}">去预约</a></div>`;
  const c = li.querySelector('canvas'); later(c, () => paint(c, { w: 440, h: 460, bg: wall, items: [{ id: piece, x: .5, y: .52, s: /sneaker|loafer|backpack/.test(piece) ? .60 : .78, r: /sneaker|loafer/.test(piece) ? 10 : 0, c: tones(piece, color), lift: 1.4 }], light: { map: lightMap(g), x: -.10, y: -.22, s: 1.45, k: .24 }, ambient: .46, sun: 1.2 })); street.append(li);
});
const filter = $('#filter');
function pick(id) { let n = 0; [...street.children].forEach(li => { const on = id === 'all' || li.dataset.scenes.split(' ').includes(id); li.hidden = !on; n += on; }); [...filter.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id)); $('#count').textContent = `${n} 位，都是 ${yuan(1)} 元/小时`; street.scrollLeft = 0; }
[{ id: 'all', label: '全部' }, ...SCENES].forEach(s => { const b = el('button', '', s.label); b.type = 'button'; b.dataset.id = s.id; b.onclick = () => pick(s.id); filter.append(b); }); pick('all');

// —— 花阶砖价目 ——
const TILES = [['#8f3528', '#d8a03c', '#ece6d3'], ['#2e5a55', '#d8a03c', '#ece6d3'], ['#2b2f3a', '#b5482f', '#ece6d3']];
const tile = ([a, b, c]) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="${c}" d="M0 0h100v100H0z"/><path fill="${a}" d="M0 0h30A30 30 0 0 1 0 30zM100 0v30A30 30 0 0 1 70 0zM100 100H70a30 30 0 0 1 30-30zM0 100V70a30 30 0 0 1 30 30z"/><path fill="${b}" d="M0 0h16A16 16 0 0 1 0 16zM100 0v16A16 16 0 0 1 84 0zM100 100H84a16 16 0 0 1 16-16zM0 100V84a16 16 0 0 1 16 16z"/><path fill="${a}" d="M50 6l12 26 32 18-32 18-12 26-12-26L6 50l32-18z"/><path fill="${c}" d="M50 24l8 18 18 8-18 8-8 18-8-18-18-8 18-8z"/><path fill="${b}" d="M50 38l12 12-12 12-12-12z"/></svg>`;
PLANS.forEach((p, i) => { $('#plan').append(el('li', '', `<div class="tiles">${tile(TILES[i]).repeat(p.hours)}</div><div class="pt"><p class="hrs">${p.hours} 小时</p><p class="sum"><b>${yuan(p.hours)}</b> 元</p><h3>${p.title}</h3><p>${p.text}</p><p class="inc">${p.services.map(s => CHIPS[s]).join(' · ')}</p></div>`)); });
$('#plannote').textContent = PLAN_NOTE;
$('.floor').style.setProperty('--tile', `url("data:image/svg+xml,${encodeURIComponent(tile(['#36524b', '#a9803a', '#c9c8b4']).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))}")`);

const STOP = ['在家', '商场门口', '店里', '回家'];
const STEP = ['选场合，填身高体重和预算。不想说的空着。', '在约好的商场见。聊聊平时怎么穿、最想改什么。', '发型给建议，衣服鞋子进店试。买不买你定。', '颜色、版型、发型都写下来，以后自己买也用得上。'];
// 一条逛街路线，四站大小不同，店里待得最久。光从早到晚换角度
const SUNS = [{ x: -.10, y: .02, s: 1.1, k: .55 }, { x: .02, y: -.08, s: 1.1, k: .2 }, { x: .0, y: -.20, s: 1.15, k: -.12 }, { x: .02, y: -.36, s: 1.2, k: -.5 }];
const STAGE = [[], [['mirror', 'camel', .5, .50, .56, 14]], [['coat', 'camel', .33, .50, .60, -5], ['loafer', 'brown', .77, .74, .34, 12], ['bucket', 'green', .77, .27, .36, 8]], []];
SERVICE_STEPS.forEach((s, i) => {
  const li = el('li', '', `<b class="stop">${STOP[i]}</b><canvas aria-hidden="true"></canvas><h3>${s.title}</h3><p>${STEP[i]}</p>`), c = li.querySelector('canvas'); $('#steps').append(li);
  later(c, async () => {
    await paint(c, { w: 640, h: 560, bg: '#dfe3d6', items: STAGE[i].map(([id, k, x, y, sc, r]) => ({ id, x, y, s: sc, r, c: tones(id, k) })), light: { map: lightMap(GLASS[['daily', 'commute', 'travel', 'newyear'][i]]), ...SUNS[i] }, ambient: .5, sun: 1.1, wallAmb: .26, wallSun: .72 });
    const g = c.getContext('2d'); g.shadowColor = 'rgba(10,20,16,.42)'; g.shadowBlur = 22; g.shadowOffsetX = 9; g.shadowOffsetY = 13;
    if (i === 0) { const w = document.createElement('canvas'); w.width = w.height = 640; drawWindow(w.getContext('2d'), 640, GLASS.daily, { mode: 'glass', lit: [1, 1, 1, 1, 1, 0, 0, 0, 0] }); g.translate(320, 280); g.rotate(-.05); g.drawImage(w, -185, -185, 370, 370); }
    if (i === 3) { const p = document.createElement('canvas'), o = card({ occasion: 'newyear', gender: '女' }); await paint(p, { w: 300, h: 357, bg: '#e6e9dd', items: flatlay(o), light: null, ambient: .5, sun: .7, shadow: .4 }); g.translate(320, 280); g.rotate(.06); g.fillStyle = '#f7f6ea'; g.fillRect(-150, -225, 300, 450); g.shadowColor = 'transparent'; g.drawImage(p, -136, -211, 272, 324); o.colors.forEach((q, k) => { g.fillStyle = q[1]; g.fillRect(-136 + k * 92, 186, 88, 24); }); g.fillStyle = '#14201c'; g.fillRect(-136, 130, 190, 9); g.fillRect(-136, 150, 240, 5); g.fillRect(-136, 163, 210, 5); }
  });
});

ask(0); addEventListener('resize', drawGlass);
