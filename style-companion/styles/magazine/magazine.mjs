import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import { OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { garment, paint, swatch } from './wardrobe.mjs';
import { buildLook, colorName, fitNote } from './looks.mjs';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  for (const [key, value] of Object.entries(props)) if (key.includes('-')) node.setAttribute(key, value);
  node.append(...kids.filter(kid => kid != null)); return node;
};
const yuan = hours => '¥' + price(hours, CONFIG).paid / 100;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const near = (node, run, margin = '500px') => {
  const watch = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { watch.disconnect(); run(); } }, { rootMargin: margin });
  watch.observe(node);
};

for (const node of document.querySelectorAll('[data-yuan]')) node.textContent = yuan(Number(node.dataset.yuan));

/* 从头到脚：六项服务，衣物连成一条竖线 */
const ART = {
  analysis: ['swatches'],
  hair: [['comb', '#2a2624']],
  outfit: [['wide', '#8f9496'], ['blazer', '#741420'], ['turtle', '#e9e7e1']],
  shoes: [['loafers', '#26262a']],
  bags: [['beanie', '#46484d'], ['tote', '#26262a']],
  accessories: [['scarf', '#bfc3c3'], ['belt', '#2a2624'], ['jewelry', '#cfae72']],
};
const SHORT = {
  analysis: '看肤色、脸型和身形，定下适合你的颜色和版型。', hair: '推荐长度、刘海和发色。只给建议，不剪不染。',
  outfit: '陪你进店试上衣、下装、外套或裙子，说清楚为什么合适。', shoes: '看场合，也看要走多少路。裤长裙长顺便配好。',
  bags: '颜色配得上整套衣服，也装得下你要带的东西。', accessories: '项链、腰带、围巾，挑一两件就够。',
};
for (const service of SERVICES) {
  const art = el('div', { className: 'art', 'aria-hidden': 'true' });
  $('services').append(el('li', { className: 'part part-' + service.id }, art,
    el('div', { className: 'part-text' }, el('h3', { textContent: service.label }), el('p', { textContent: SHORT[service.id] || service.desc }))));
  near(art, () => {
    if (ART[service.id][0] === 'swatches') for (const [color, x] of [['#741420', .56], ['#8b9b90', .3], ['#c9b999', .6], ['#2b3650', .24]]) {
      const c = document.createElement('canvas'); swatch(c, 'coat', color, x, .74).catch(() => {}); art.append(c);
    } else for (const item of ART[service.id]) { const c = garment(...item); c.className = 'g-' + item[0]; art.append(c); }
  });
}

/* 头发：从页顶垂下来，随滚动长到眉毛 */
{
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const svg = $('strands'); let d = '';
  svg.setAttribute('viewBox', '0 0 1000 1000');
  // 每一绺是一片收尖的形状，叠成一排刘海；再压几根细的亮丝。
  let shine = '';
  for (let i = 0; i < 74; i++) {
    const x = i / 73 * 1040 - 26 + rnd() * 6, w = 15 + rnd() * 15, end = 1000 - rnd() * 74 - Math.abs(i / 73 - .4) * 46, lean = (x - 400) * .035 + (rnd() - .5) * 22, f = n => n.toFixed(1);
    d += `M${f(x - w)} -900L${f(x + w)} -900C${f(x + w)} 300 ${f(x + w * .9 + lean * .4)} 760 ${f(x + lean)} ${f(end)}C${f(x - w * .5 + lean * .3)} 780 ${f(x - w)} 420 ${f(x - w)} -900Z`;
    if (i % 2) shine += `M${f(x + w * .2)} -900C${f(x + w * .2)} 260 ${f(x + w * .4 + lean * .3)} 640 ${f(x + lean * .9)} ${f(end - 60)}`;
  }
  svg.innerHTML = `<path class="lock" d="${d}"/><path class="shine" d="${shine}" vector-effect="non-scaling-stroke"/>`;
}

/* 填空 */
const answers = {};
const FIELDS = [
  { id: 'occasion', ask: '去哪里穿？', blank: '什么场合', options: OCCASIONS, must: 1 },
  { id: 'gender', ask: '你是？', blank: '性别', options: GENDERS, must: 1 },
  { id: 'age', ask: '哪个年龄段？', blank: '年龄段', options: AGE_RANGES },
  { id: 'height', ask: '身高多少？', blank: '多少', min: 140, max: 200, start: 168, unit: '厘米' },
  { id: 'weight', ask: '体重多少？', blank: '多少', min: 35, max: 130, start: 60, unit: '公斤' },
  { id: 'style', ask: '偏什么风格？', blank: '偏哪种', options: STYLES },
  { id: 'goal', ask: '最想要什么效果？', blank: '什么效果', options: GOALS },
  { id: 'budget', ask: '买衣服打算花多少？', blank: '多少', options: GOODS_BUDGETS },
];
const SENTENCE = [['', 'occasion', '穿什么，我没主意。'], ['我是', 'gender', '，'], ['', 'age', '，'], ['高', 'height', '，'], ['重', 'weight', '。'], ['风格上，', 'style', '；'], ['想要', 'goal', '。'], ['买衣服的预算，', 'budget', '。']];
const NOTE = {
  occasion: () => answers.occasion.hint.replace('例如：', '见面时可以聊：'),
  gender: () => answers.gender === '其他' ? '那就按你舒服的来，不分男装女装。' : '记下了，搭配图已经换好。',
  age: () => '只用来挑店，不会替你决定该穿什么。',
  height: () => fitNote(answers.height) + '。', weight: () => '只给搭配师挑尺码，不会印在封面上。',
  style: () => answers.style.startsWith('说不清') ? '说不清很正常，见面试两件就知道了。' : '好，图里已经跟着换了一两处。',
  goal: () => '版型那一行，已经按这个改了。', budget: () => '这是买衣服的钱，和服务费分开算。',
};
let active = 'occasion', printed = false, lastNote = '';
const show = field => {
  const value = answers[field.id];
  if (value == null) return field.blank;
  return field.id === 'occasion' ? value.label : field.unit ? value + ' ' + field.unit : value;
};
const blanks = {};
SENTENCE.forEach(([before, id, after], index) => {
  const field = FIELDS.find(f => f.id === id);
  blanks[id] = el('button', { type: 'button', className: 'blank', onclick: () => open(id, true) });
  blanks[id].dataset.id = id;
  $('sentence').append(before.length > 2 ? before : '', el('span', { className: 'keep' }, before.length > 2 ? '' : before, blanks[id], after.slice(0, 1)), after.slice(1));
  if ([0, 4, 6].includes(index)) $('sentence').append(document.createElement('br'));
});
function sync() {
  for (const field of FIELDS) {
    const node = blanks[field.id], done = answers[field.id] != null;
    node.textContent = show(field); node.classList.toggle('done', done); node.classList.toggle('now', active === field.id);
    node.setAttribute('aria-label', field.ask + (done ? '已填：' + show(field) : '还没填'));
    node.setAttribute('aria-expanded', String(active === field.id)); node.setAttribute('aria-controls', 'tray');
  }
  const ready = answers.occasion && answers.gender, button = $('print');
  button.disabled = !ready; button.textContent = !ready ? '先选场合和性别' : printed ? '再印一版' : active ? '够了，就这样付印' : '付印';
  $('reset').hidden = !Object.keys(answers).length;
}
function open(id, focus) {
  active = id; const field = FIELDS.find(f => f.id === id), tray = $('tray');
  tray.replaceChildren(); tray.classList.toggle('idle', !field);
  if (!field) { tray.append(el('p', { className: 'note', textContent: lastNote || '都填好了。点上面任何一处都能改。' })); sync(); return; }
  if (lastNote) tray.append(el('p', { className: 'note', textContent: lastNote }));
  tray.append(el('h3', { id: 'ask', textContent: field.ask }));
  if (field.options) {
    tray.append(el('div', { className: 'picks', role: 'group', 'aria-labelledby': 'ask' }, ...field.options.map(option => {
      const label = option.label || option, on = answers[id] === option;
      return el('button', { type: 'button', className: 'pick', textContent: label, 'aria-pressed': String(on), onclick: () => set(id, option) });
    })));
  } else {
    const value = answers[id] ?? field.start;
    const out = el('output', { className: 'num', textContent: value });
    const input = el('input', { type: 'range', min: field.min, max: field.max, value, 'aria-label': field.ask, 'aria-valuetext': value + field.unit });
    input.oninput = () => { out.textContent = input.value; input.setAttribute('aria-valuetext', input.value + field.unit); answers[id] = Number(input.value); update(); };
    const nudge = by => { input.value = Number(input.value) + by; input.oninput(); };
    tray.append(el('div', { className: 'tape' },
      el('p', { className: 'tape-num' }, out, field.unit), el('div', { className: 'tape-row' },
        el('button', { type: 'button', className: 'step', textContent: '−', 'aria-label': '减一', onclick: () => nudge(-1) }), input,
        el('button', { type: 'button', className: 'step', textContent: '+', 'aria-label': '加一', onclick: () => nudge(1) }))),
      el('button', { type: 'button', className: 'pick ok', textContent: '就这个数', onclick: () => set(id, Number(input.value)) }));
  }
  if (!field.must) tray.append(el('button', { type: 'button', className: 'plain', textContent: '不想说，跳过', onclick: () => { delete answers[id]; lastNote = ''; next(id); } }));
  sync(); if (focus) tray.querySelector('.pick[aria-pressed=true], .pick, input')?.focus({ preventScroll: true });
}
function next(from) {
  const at = FIELDS.findIndex(f => f.id === from), rest = [...FIELDS.slice(at + 1), ...FIELDS.slice(0, at)].find(f => answers[f.id] == null && !f.passed);
  FIELDS[at].passed = answers[from] == null;
  open(rest?.id || null, true); if (!rest) $('print').focus({ preventScroll: true });
  update();
}
function set(id, value) {
  answers[id] = value; lastNote = NOTE[id](); $('live').textContent = lastNote;
  next(id);
}

/* 封面排版：衣物按真实比例，1 单位约 0.6 毫米 */
const UNITS = { coat: 885, blazer: 885, shirt: 957, knit: 941, turtle: 938, tee: 892, down: 939, trucker: 948, trousers: 561, wide: 643, jeans: 561, dress: 885, sneakers: 520, loafers: 480, flats: 430, boots: 500, tote: 560, crossbody: 470, backpack: 560, beanie: 400, scarf: 480, belt: 330, jewelry: 330, watch: 170 };
const SLOTS = {
  long: { bottom: [69, 61, 0], inner: [70, 28, -3], outer: [27, 41, -2], shoes: [19, 85, -4], bag: [84, 82, 5], extra: [46, 84, 4] },
  short: { bottom: [68, 63, 2], inner: [69, 27, 3], outer: [29, 34, -3], shoes: [21, 81, -5], bag: [48, 80, 4], extra: [90, 74, 6] },
  dress: { outer: [37, 48, -3], shoes: [79, 84, 6], bag: [78, 56, 5], extra: [80, 29, -4] },
};
const ORDER = { bottom: 1, inner: 2, outer: 3, extra: 4, shoes: 5, bag: 6 };
const pieces = {};
const MAST = { daily: '日常', commute: '通勤', travel: '旅行', newyear: '过年', date: '约会', wedding: '婚礼', interview: '面试', other: '随你' };
function layOut(look) {
  const lay = $('lay'), kind = look.parts.outer[0] === 'coat' ? 'long' : look.parts.outer[0] === 'dress' ? 'dress' : 'short';
  let turn = 0;
  for (const key of Object.keys(ORDER)) {
    const part = look.parts[key], code = part ? part.join() + kind : '';
    if (pieces[key]?.code === code) continue;
    pieces[key]?.node.remove(); pieces[key]?.hung.remove(); delete pieces[key]; if (!part) continue;
    let [x, y, r] = SLOTS[kind][key];
    if (part[0] === 'belt') { x = 50; y = 82; }
    const node = garment(...part); node.className = 'piece';
    node.style.cssText = `width:${UNITS[part[0]] / 19}%;left:${x}%;top:${y}%;--r:${r}deg;z-index:${ORDER[key]};animation-delay:${turn++ * 80}ms`;
    const hung = garment(...part); hung.style.order = ['outer', 'inner', 'bottom', 'shoes', 'bag', 'extra'].indexOf(key); hung.style.setProperty('--w', UNITS[part[0]] / 957);
    lay.append(node); $('rail').append(hung); pieces[key] = { node, hung, code };
  }
}
function update() {
  const ready = answers.occasion && answers.gender, card = $('card');
  card.classList.toggle('empty', !ready); card.dataset.on = answers.occasion?.id || '';
  $('card-mast').replaceChildren(...[...(MAST[answers.occasion?.id] || '封面')].map(c => el('span', { textContent: c })));
  $('issue').textContent = ['形象卡片', answers.occasion?.label, answers.gender, answers.age, answers.height && answers.height + ' cm', answers.style?.replace('说不清，帮我找', '')].filter(Boolean).join('  ');
  if (!ready) {
    for (const key of Object.keys(pieces)) { pieces[key].node.remove(); pieces[key].hung.remove(); delete pieces[key]; }
    $('lay').setAttribute('aria-label', '搭配图还空着'); $('chips').replaceChildren();
    $('card-h').textContent = answers.occasion ? answers.occasion.label + '号，还差性别' : '封面还空着';
    $('lines').replaceChildren(...['穿', '配', '头发', '版型', '先买'].map(t => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: '' }))));
    $('after').hidden = true; sync(); return;
  }
  const look = buildLook({ ...answers });
  layOut(look);
  $('lay').setAttribute('aria-label', '平铺搭配示意图，主要颜色：' + look.colors.map(colorName).join('、'));
  $('card-h').textContent = look.title;
  $('chips').replaceChildren(...look.colors.map(c => { const li = el('li', { textContent: colorName(c) }), n = parseInt(c.slice(1), 16); li.style.background = c; li.style.color = (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 128 ? '#151617' : '#fff'; return li; }));
  $('lines').replaceChildren(...look.lines.map(([t, d]) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: d }))));
  if (printed) after();
  sync();
}
function after() {
  const scene = answers.occasion.scene, fit = seedStylists.filter(p => !scene || p.sceneIds.includes(scene));
  $('after-text').textContent = `印好了。拿着它，可以找${fit.slice(0, 3).map(p => p.name).join('、')}陪你逛，${yuan(1)} 一小时。`;
  $('after').hidden = false;
}
$('print').onclick = () => {
  printed = true; active = null; lastNote = '印好了。点上面任何一处，卡片会跟着改。'; open(null); update(); after(); choose(answers.occasion.scene || 'all');
  $('card').classList.remove('proofing', 'inked'); void $('card').offsetWidth; $('card').classList.add('inked');
  $('live').textContent = '形象卡片印好了。' + $('card-h').textContent;
  $('proof').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: innerWidth < 900 ? 'start' : 'nearest' });
};
$('reset').onclick = () => {
  for (const key of Object.keys(answers)) delete answers[key];
  for (const field of FIELDS) field.passed = false;
  printed = false; lastNote = ''; $('card').classList.remove('inked'); $('card').classList.add('proofing'); open('occasion', true); update();
};
$('card').classList.add('proofing'); open('occasion'); update();

/* 搭配师 */
const WHO = {
  s1: ['刚上班', ['blazer', '#46484d']], s2: ['要出远门', ['backpack', '#5a5f45']], s3: ['爱复古，怕像戏服', ['dress', '#93492a']], s4: ['换季不知道添什么', ['knit', '#c9b999']],
  s5: ['一走就是一天', ['sneakers', '#efeee9']], s6: ['衣服买了没穿过', ['trucker', '#5f7ea6']], s7: ['预算不多', ['tee', '#efeee9']], s8: ['不爱逛街', ['down', '#2f463c']],
};
let picked = seedStylists[0].id, scene = 'all';
const rows = seedStylists.map(person => {
  const [phrase, item] = WHO[person.id] || [person.scene, ['shirt', '#efeee9']];
  const art = el('span', { className: 'row-art', 'aria-hidden': 'true' });
  const button = el('button', { type: 'button', className: 'row', 'aria-expanded': 'false', 'aria-controls': 'p-' + person.id },
    el('span', { className: 'row-for', textContent: phrase }), el('span', { className: 'row-name', textContent: `${person.name}，${person.area}` }), art);
  const panel = el('div', { className: 'row-more', id: 'p-' + person.id }, el('div', {},
    el('p', { className: 'row-bio', textContent: person.bio }),
    el('p', { className: 'row-facts', textContent: `${person.styles}。会说${person.languages.replace(' / ', '和')}，${person.available[0]} 点到 ${person.available[1]} 点可约。常配 ${person.budget}的衣服。` }),
    el('a', { className: 'link', href: '../../index.html#home', textContent: `约${person.name}` })));
  const li = el('li', {}, button, panel);
  button.onclick = () => pick(picked === person.id && matchMedia('(max-width: 899px)').matches ? null : person.id);
  button.onpointerenter = event => { if (event.pointerType === 'mouse' && innerWidth >= 900) stage(person.id); };
  near(li, () => art.append(garment(...item)), '300px');
  $('people').append(li);
  return { person, li, button, panel, item };
});
$('people').onpointerleave = () => stage(picked);
let staged = '';
function stage(id) {
  const row = rows.find(r => r.person.id === id); if (!row || staged === id) return; staged = id;
  const canvas = $('who-art'); canvas.classList.remove('in');
  paint(canvas, ...row.item).then(() => { void canvas.offsetWidth; canvas.classList.add('in'); }).catch(() => {});
}
function pick(id) {
  picked = id;
  for (const row of rows) { const on = row.person.id === id; row.li.classList.toggle('on', on); row.button.setAttribute('aria-expanded', String(on)); row.panel.inert = !on; }
  if (id) stage(id);
}
const tabs = [{ id: 'all', label: '全部' }, ...SCENES].map(s => el('button', { type: 'button', textContent: s.label, onclick: () => choose(s.id) }));
$('filter').append(...tabs);
function choose(id) {
  scene = id;
  tabs.forEach((tab, i) => tab.setAttribute('aria-pressed', String((i ? SCENES[i - 1].id : 'all') === id)));
  let first = null;
  for (const row of rows) { const on = id === 'all' || row.person.sceneIds.includes(id); row.li.hidden = !on; if (on) first ||= row.person.id; }
  pick(first);
}
choose('all'); staged = ''; near($('who'), () => { staged = ''; stage(picked); });

/* 时长、流程 */
for (const plan of PLANS) $('plans').append(el('li', { className: 'plan plan-' + plan.hours },
  el('p', { className: 'plan-hour' }, el('span', { className: 'num', textContent: plan.hours }), '小时'),
  el('div', { className: 'plan-text' }, el('h3', { textContent: plan.title }), el('p', { textContent: plan.text }), el('p', { className: 'plan-price num', textContent: yuan(plan.hours) }))));
$('plan-note').textContent = PLAN_NOTE;
const BRIEF = ['场合、身高体重、喜欢的风格、预算。不想说的空着。', '在约好的商场见。再问问你平时怎么穿、最想改什么。', '发型给建议，衣服鞋子进店试，再配包和首饰。', '适合的颜色、版型和这次的搭配都写下来，以后自己买也用得上。'];
SERVICE_STEPS.forEach((step, i) => $('steps').append(el('li', {}, el('h4', { textContent: step.title }), el('p', { textContent: BRIEF[i] || step.text }))));

/* 翻封面、长头发、大衣在衣架上晃 */
const front = document.querySelector('.front'), sheet = document.querySelector('.front-sheet'), letter = document.querySelector('.letter'), coat = document.querySelector('.front-coat'), hair = $('hair');
let queued = false;
function onScroll() {
  queued = false;
  const h = innerHeight, y = scrollY, p = Math.min(1, Math.max(0, y / h));
  $('bar').classList.toggle('solid', y > h * .92);
  if (!calm.matches && y <= h * 1.2) {
    const angle = p <= 0 ? 0 : -(p * p * (3 - 2 * p)) * 96;
    sheet.style.transform = angle ? `rotateY(${angle}deg)` : ''; sheet.style.setProperty('--shade', p.toFixed(3));
    letter.style.transform = y > 0 && p < 1 ? `translate3d(0,${y - h}px,0)` : '';
    front.style.visibility = p >= 1 ? 'hidden' : '';
  }
  const box = hair.getBoundingClientRect();
  if (box.top < h && box.bottom > 0) hair.style.setProperty('--grow', calm.matches ? 1 : Math.min(1, Math.max(0, (h * .75 - box.top) / (h * .85))).toFixed(3));
}
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll); onScroll();
calm.addEventListener('change', () => { sheet.style.transform = letter.style.transform = front.style.visibility = ''; coat.style.rotate = ''; onScroll(); });

let angle = 0, speed = 0, ticking = 0, lastX = null;
function sway() {
  speed += -angle * .012 - speed * .022; angle += speed;
  coat.style.rotate = angle.toFixed(3) + 'deg';
  ticking = Math.abs(angle) + Math.abs(speed) > .004 && scrollY < innerHeight && !document.hidden ? requestAnimationFrame(sway) : 0;
  if (!ticking) { angle = speed = 0; coat.style.rotate = ''; }
}
const push = amount => { if (calm.matches) return; speed = Math.max(-.22, Math.min(.22, speed + amount)); if (!ticking) ticking = requestAnimationFrame(sway); };
front.addEventListener('pointermove', event => { if (event.pointerType !== 'mouse') return; if (lastX != null) push((event.clientX - lastX) * .0009); lastX = event.clientX; });
front.addEventListener('pointerdown', event => push(event.clientX < innerWidth / 2 ? .12 : -.12));
if (coat.complete) push(.16); else coat.addEventListener('load', () => push(.16), { once: true });
