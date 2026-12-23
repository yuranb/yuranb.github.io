import { CONFIG, SCENES, seedStylists } from '../config.mjs';
import { price } from '../../rules.mjs';
import { OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { HEAD_TO_TOE_SRC, OUTFIT_PHOTOS } from '../../outfit-photos.mjs';
import { planChoice } from '../../plan-choice.mjs';
import { bookingUrl, readHandoff } from '../../handoff.mjs?v=5';
import { CLIMATES, buildLook, inkOn } from './looks.mjs';
import { LIMITS, carry, forget, nudged, restore, tape } from './carry.mjs';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  for (const [key, value] of Object.entries(props)) if (key.includes('-')) node.setAttribute(key, value);
  node.append(...kids.filter(kid => kid != null)); return node;
};
const yuan = hours => '¥' + price(hours, CONFIG).paid / 100;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
for (const node of document.querySelectorAll('[data-yuan]')) node.textContent = yuan(Number(node.dataset.yuan));

/* 从头到脚：同一张搭配照，滚到哪一项，镜头就推到哪一处。坐标是照片里的比例 */
const STOPS = {
  analysis: { at: [.5, .5, 1], tags: [['驼色', .33, .52], ['酒红', .73, .19], ['深棕', .73, .56]] },
  hair: { at: [.26, .2, 2.5], tags: [['长度、刘海、发色', .26, .25]] },
  outfit: { at: [.47, .5, 1.3], tags: [['短外套', .22, .5], ['白内搭', .37, .45], ['长裤', .73, .6]] },
  shoes: { at: [.21, .79, 2.3], tags: [['皮鞋', .21, .9]] },
  bags: { at: [.5, .5, 1], tags: [['针织帽', .48, .2], ['手提包', .45, .81]] },
  accessories: { at: [.73, .8, 2.1], tags: [['项链', .69, .8], ['手链', .83, .84]] },
};
{
  const cam = $('cam'), img = $('cam-img'), items = [];
  let now = null;
  img.src = HEAD_TO_TOE_SRC;
  img.alt = '一整套平铺搭配：木梳、灰蓝针织帽、酒红围巾、驼色短外套、白色内搭、深棕长裤、棕色皮鞋、棕色手提包、金色项链和手链';
  const aim = () => {
    if (!now) return;
    const w = cam.clientWidth, h = cam.clientHeight, base = Math.max(w, h * .75), [x, y, zoom] = now.at, W = base * zoom, H = W / .75;
    const left = Math.min(0, Math.max(w - W, w / 2 - x * W)), top = Math.min(0, Math.max(h - H, h / 2 - y * H));
    img.style.width = base + 'px'; img.style.transform = `translate(${left}px,${top}px) scale(${zoom})`;
    // 标签整个留在画框里，右边让开竖排的“AI 示意图”。
    const within = (at, size, full, end) => Math.min(full - end - size / 2, Math.max(size / 2 + 10, at));
    [...$('cam-tags').children].forEach((tag, i) => {
      tag.style.left = within(left + now.tags[i][1] * W, tag.offsetWidth, w, 40) + 'px'; tag.style.top = within(top + now.tags[i][2] * H, tag.offsetHeight, h, 10) + 'px';
    });
  };
  const go = id => {
    if (now === STOPS[id]) return; now = STOPS[id];
    for (const item of items) item.classList.toggle('on', item.dataset.id === id);
    $('cam-tags').replaceChildren(...now.tags.map(([text]) => el('span', { textContent: text }))); aim();
  };
  const watch = new IntersectionObserver(entries => { for (const e of entries) if (e.isIntersecting) go(e.target.dataset.id); }, { rootMargin: matchMedia('(max-width: 599px)').matches ? '-72% 0px -26%' : '-50% 0px -49%' });
  // 首页还没选时长，直接说选哪档就有。
  const DESC = { analysis: '选 3 小时那档，搭配师会给你颜色和版型建议，再搭两套。' };
  for (const service of SERVICES) {
    const item = el('li', { className: 'stop' }, el('h3', { textContent: service.label }), el('p', { textContent: DESC[service.id] || service.desc }));
    item.dataset.id = service.id; items.push(item); $('services').append(item); watch.observe(item);
  }
  go('analysis'); new ResizeObserver(aim).observe(cam);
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

/* 填空。填过的随手记下，约谁都一起带到预约页；从预约页回来，显示的是客户最后的选择。
   touched 只记这次在本页亲手动过的，点“约某某”之后清空 */
const answers = {}, touched = new Set();
let plan = null;
function keep() { if (touched.size) carry(answers, plan, touched); }
const FIELDS = [
  { id: 'occasion', ask: '去哪里穿？', blank: '什么场合', options: OCCASIONS, must: 1, use: '决定整套搭配。' },
  { id: 'climate', ask: '那边冷还是热？', blank: '冷还是热', options: CLIMATES, use: '冷天和热天，配两套不同的衣服。', when: () => answers.occasion?.id === 'travel' },
  { id: 'gender', ask: '你是？', blank: '性别', options: GENDERS, must: 1, use: '决定配男装还是女装。' },
  { id: 'age', ask: '哪个年龄段？', blank: '年龄段', options: AGE_RANGES, use: '可以跳过，不影响卡片；接单后搭配师才看得到。' },
  { id: 'height', ask: '身高多少？', blank: '多少', min: 140, max: 200, start: 168, unit: '厘米', use: '会改卡片“版型”那行。' },
  { id: 'weight', ask: '体重多少？', blank: '多少', min: 35, max: 130, start: 60, unit: '公斤', use: '可以跳过，不影响卡片；接单后搭配师才看得到。' },
  { id: 'style', ask: '偏什么风格？', blank: '偏哪种', options: STYLES, use: '会改卡片第二行。' },
  { id: 'goal', ask: '最想要什么效果？', blank: '什么效果', options: GOALS, use: '会改卡片“版型”那行。' },
  { id: 'budget', ask: '买衣服打算花多少？', blank: '多少', options: GOODS_BUDGETS, use: '会改卡片“先买”那行。' },
];
const SENTENCE = [['', 'occasion', '穿什么，我没主意。'], ['那边', 'climate', '。'], ['我是', 'gender', '，'], ['', 'age', '，'], ['高', 'height', '，'], ['重', 'weight', '。'], ['风格上，', 'style', '；'], ['想要', 'goal', '。'], ['买衣服的预算，', 'budget', '。']];
const row = i => () => { if (!answers.occasion || !answers.gender) return '记下了。'; const [label, line] = buildLook(answers).lines[i]; return `${label}：${line}。`; };
const NOTE = {
  occasion: () => answers.occasion.hint.replace('例如：', '见面时可以聊：'), climate: () => answers.climate === '冷' ? '按冷的地方配。' : '按热的地方配，行李也轻。',
  gender: () => answers.gender === '其他' ? '不替你决定，两套都给你看。' : '搭配图已经换好。',
  age: () => '记下了。卡片不会因为年龄变。', height: row(3), weight: () => '记下了。卡片不会因为体重变，也不会写上去。',
  style: row(1), goal: row(3), budget: row(4),
};
let active = 'occasion', printed = false, lastNote = '', last = '';
const show = field => {
  const value = answers[field.id];
  if (value == null) return field.blank;
  return field.id === 'occasion' ? value.label : field.unit ? value + ' ' + field.unit : value;
};
const blanks = {};
const parts = {};
SENTENCE.forEach(([before, id, after]) => {
  const field = FIELDS.find(f => f.id === id), long = before.length > 2;
  blanks[id] = el('button', { type: 'button', className: 'blank', onclick: () => open(id, true) });
  blanks[id].dataset.id = id;
  parts[id] = el('span', {}, long ? before : '', el('span', { className: 'keep' }, long ? '' : before, blanks[id], after.slice(0, 1)), after.slice(1));
  $('sentence').append(parts[id]);
  if (['climate', 'weight', 'goal'].includes(id)) $('sentence').append(document.createElement('br'));
});
function sync() {
  parts.climate.hidden = answers.occasion?.id !== 'travel';
  for (const field of FIELDS) {
    const node = blanks[field.id], done = answers[field.id] != null;
    node.textContent = show(field); node.classList.toggle('done', done); node.classList.toggle('now', active === field.id);
    node.setAttribute('aria-label', field.ask + (done ? '已填：' + show(field) : '还没填'));
    node.setAttribute('aria-expanded', String(active === field.id)); node.setAttribute('aria-controls', 'tray');
  }
  const ready = answers.occasion && answers.gender, button = $('print');
  button.disabled = !ready; button.textContent = !ready ? '先选场合和性别' : printed ? '再看卡片' : active ? '就填这些，看卡片' : '看我的卡片';
  $('reset').hidden = !Object.keys(answers).length;
}
function open(id, focus) {
  active = id; const field = FIELDS.find(f => f.id === id), tray = $('tray');
  tray.replaceChildren(); tray.classList.toggle('idle', !field);
  if (!field) { tray.append(el('p', { className: 'note', textContent: lastNote || '填好了，点上面还能改。' })); sync(); return; }
  if (lastNote) tray.append(el('p', { className: 'note', textContent: lastNote }));
  tray.append(el('h3', { id: 'ask' }, field.ask, el('small', { textContent: field.use })));
  if (field.options) {
    tray.append(el('div', { className: 'picks', role: 'group', 'aria-labelledby': 'ask' }, ...field.options.map(option => {
      const label = option.label || option, on = answers[id] === option;
      return el('button', { type: 'button', className: 'pick', textContent: label, 'aria-pressed': String(on), onclick: () => set(id, option) });
    })));
  } else {
    const value = answers[id] ?? field.start;
    const out = el('output', { className: 'num', textContent: value });
    const input = el('input', { type: 'range', ...tape(field, value), value, 'aria-label': field.ask, 'aria-valuetext': value + field.unit });
    input.oninput = () => { out.textContent = input.value; input.setAttribute('aria-valuetext', input.value + field.unit); answers[id] = Number(input.value); touched.add(id); last = id; keep(); update(); };
    const nudge = by => { const to = nudged(id, Number(input.value), by); if (to < input.min || to > input.max) Object.assign(input, { min: LIMITS[id][0], max: LIMITS[id][1] }); input.value = to; input.oninput(); };
    tray.append(el('div', { className: 'tape' },
      el('p', { className: 'tape-num' }, out, field.unit), el('div', { className: 'tape-row' },
        el('button', { type: 'button', className: 'step', textContent: '−', 'aria-label': '减一', onclick: () => nudge(-1) }), input,
        el('button', { type: 'button', className: 'step', textContent: '+', 'aria-label': '加一', onclick: () => nudge(1) }))),
      el('button', { type: 'button', className: 'pick ok', textContent: '就这个数', onclick: () => set(id, Number(input.value)) }));
  }
  if (!field.must) tray.append(el('button', { type: 'button', className: 'plain', textContent: '不想说，跳过', onclick: () => { delete answers[id]; touched.add(id); lastNote = ''; keep(); next(id); } }));
  sync(); if (focus) reveal(tray.querySelector('.pick[aria-pressed=true], .pick, input'), tray);
}
// 焦点换到哪，就把那一题整个露出来；本来就看得见的不动。
function reveal(node, box = node) {
  node.focus({ preventScroll: true });
  const top = $('bar').offsetHeight + 12, frame = box.getBoundingClientRect(), spot = node.getBoundingClientRect();
  let by = frame.top < top ? frame.top - top : Math.max(0, Math.min(frame.bottom + 16 - innerHeight, frame.top - top));
  by = Math.max(by, spot.bottom + 16 - innerHeight);
  if (Math.abs(by) > 1) scrollBy({ top: by, behavior: calm.matches ? 'auto' : 'smooth' });
}
function next(from) {
  const at = FIELDS.findIndex(f => f.id === from), rest = [...FIELDS.slice(at + 1), ...FIELDS.slice(0, at)].find(f => answers[f.id] == null && !f.passed && (!f.when || f.when()));
  FIELDS[at].passed = answers[from] == null;
  open(rest?.id || null); update();
  if (rest) reveal($('tray').querySelector('.pick[aria-pressed=true], .pick, input'), $('tray')); else reveal($('print'));
}
function set(id, value) {
  answers[id] = value; last = id; if (id === 'occasion' && value.id !== 'travel') delete answers.climate; if (id === 'gender' || id === 'occasion') answers.second = false;
  touched.add(id); if (id === 'occasion') { touched.add('climate'); choose(value.scene || 'all'); } keep();
  lastNote = NOTE[id](); $('live').textContent = lastNote;
  next(id);
}

/* 封面排版：照片垫底，大字压在照片上，抠出来的衣服再压住大字 */
const MAST = { daily: '日常', commute: '通勤', travel: '旅行', newyear: '过年', date: '约会', wedding: '婚礼', interview: '面试', other: '随你' };
const DARK = ['commute-m', 'daily-m', 'travel-m'];
const LINE = { height: 3, goal: 3, style: 1, budget: 4 };
const photo = { base: $('shot-base'), top: $('shot-top') };
function layOut(look) {
  if (photo.id === look.id) return; photo.id = look.id;
  const cut = `url("${new URL(`art/cut-${look.id}.webp`, import.meta.url).href}")`;
  for (const node of [photo.base, photo.top]) node.src = look.src;
  photo.base.alt = 'AI 示意图：' + look.alt; photo.top.style.maskImage = photo.top.style.webkitMaskImage = cut;
  $('card').classList.toggle('dark', DARK.includes(look.id));
  $('shot').classList.remove('new'); void $('shot').offsetWidth; $('shot').classList.add('new');
}
function update() {
  const ready = answers.occasion && answers.gender, card = $('card');
  card.classList.toggle('empty', !ready);
  $('card-mast').replaceChildren(...[...(MAST[answers.occasion?.id] || '搭配')].map(c => el('span', { textContent: c })));
  for (const id of ['shot-base', 'shot-top', 'shot-note']) $(id).hidden = !ready;
  $('shot-coat').hidden = ready; $('swap').hidden = answers.gender !== '其他' || !ready;
  if (!ready) {
    photo.id = ''; $('chips').replaceChildren(); $('rail').replaceChildren(); card.classList.remove('dark');
    $('card-h').textContent = answers.occasion ? answers.occasion.label + '，还差性别' : '卡片还空着';
    $('lines').replaceChildren(...['穿', '配', '头发', '版型', '先买'].map(t => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: '' }))));
    $('after').hidden = true; sync(); return;
  }
  const look = buildLook(answers);
  layOut(look);
  $('card-h').textContent = look.title;
  $('chips').replaceChildren(...look.colors.map(({ label, hex }) => { const li = el('li', { textContent: label }); li.style.background = hex; li.style.color = inkOn(hex); return li; }));
  $('lines').replaceChildren(...look.lines.map(([t, d]) => el('div', {}, el('dt', { textContent: t }), el('dd', {}, ...d.split(/(?<=，)/).map(part => el('span', { textContent: part }))))));
  const [label, line] = look.lines[LINE[last] ?? 0];
  $('rail').replaceChildren(el('img', { src: look.src, alt: '', width: 900, height: 1200 }), el('p', {}, el('b', { textContent: look.title }), `${label}：${line}`, el('small', { textContent: 'AI 示意图' })));
  [...$('swap').children].forEach((node, i) => node.setAttribute('aria-pressed', String(Boolean(answers.second) === Boolean(i))));
  if (printed) after();
  sync();
}
[...$('swap').children].forEach((node, i) => { node.onclick = () => { answers.second = Boolean(i); update(); }; });
function after() {
  const scene = answers.occasion.scene, fit = seedStylists.filter(p => !scene || p.sceneIds.includes(scene));
  $('after-text').textContent = `${scene ? '这个场合可以找' : '可以找'}${fit.slice(0, 3).map(p => p.name).join('、')}，${yuan(1)} 一小时。刚才填的会带过去。`;
  $('after').hidden = false;
}
$('print').onclick = () => {
  printed = true; active = null; lastNote = '卡片好了，点上面还能改。'; open(null); update();
  $('card').classList.remove('proofing', 'inked'); void $('card').offsetWidth; $('card').classList.add('inked');
  $('live').textContent = '形象卡片好了。' + $('card-h').textContent;
  $('card-h').focus({ preventScroll: true });
  $('proof').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: innerWidth < 900 ? 'start' : 'nearest' });
};
// 点卡片下面的按钮去名单，看到的就是上面推荐的那几位。
$('after').querySelector('a').addEventListener('click', () => choose(answers.occasion.scene || 'all'));
$('reset').onclick = () => {
  for (const key of Object.keys(answers)) delete answers[key];
  for (const field of FIELDS) field.passed = false;
  const pickedPlan = touched.has('plan'); touched.clear(); forget(); if (pickedPlan) touched.add('plan'); keep(); choose('all');
  printed = false; lastNote = ''; $('card').classList.remove('inked'); $('card').classList.add('proofing'); open('occasion', true); update();
};
$('card').classList.add('proofing');
function resume() {
  const { data } = readHandoff(); Object.assign(answers, restore(data));
  // 旅行的备注改得看不出冷热了，就再问一次。
  const unsure = data.occasion === 'travel' && data.note && !answers.climate && 'climate';
  open(FIELDS.find(f => f.must && !answers[f.id])?.id || unsure || (Object.keys(answers).length ? null : 'occasion')); update();
}
resume();

/* 搭配师 */
// 每位一张示意图；手机上只取其中一件，坐标是照片里的比例，末位是放大倍数。
const WHO = {
  s1: ['刚上班', 'commute-m', .32, .37, 1.6], s2: ['要出远门', 'travel-m', .26, .73, 2.4], s3: ['爱复古，怕像戏服', 'newyear-m', .3, .59, 2.4], s4: ['换季不知道添什么', 'daily-f', .35, .38, 1.6],
  s5: ['一走就是一天', 'daily-m', .7, .77, 2.7], s6: ['衣服买了没穿过', 'date-m', .32, .39, 1.6], s7: ['预算不多', 'commute-f', .3, .37, 1.75], s8: ['不爱逛街', 'travel-f', .39, .4, 1.3],
};
const srcOf = id => OUTFIT_PHOTOS.find(item => item.id === id).src;
let picked = seedStylists[0].id, scene = 'all';
const rows = seedStylists.map(person => {
  const [phrase, shot, x, y, zoom] = WHO[person.id] || [person.scene, 'daily-f', .5, .5, 1];
  const art = el('span', { className: 'row-art', 'aria-hidden': 'true' });
  const button = el('button', { type: 'button', className: 'row', 'aria-expanded': 'false', 'aria-controls': 'p-' + person.id },
    el('span', { className: 'row-name', textContent: person.name }), el('span', { className: 'row-for', textContent: phrase }),
    el('span', { className: 'row-key' }, el('span', { textContent: person.area }), el('span', { textContent: `常配 ${person.budget}` })), art);
  const panel = el('div', { className: 'row-more', id: 'p-' + person.id }, el('div', {},
    el('p', { className: 'row-bio', textContent: person.bio }),
    el('p', { className: 'row-facts', textContent: `${person.styles}。会说${person.languages.replace(' / ', '和')}，${person.available[0]} 点到 ${person.available[1]} 点可约。` }),
    el('a', { className: 'link', href: bookingUrl('magazine', person.id), onclick: () => { keep(); touched.clear(); }, textContent: `约${person.name}` })));
  const li = el('li', {}, button, panel);
  button.onclick = () => pick(picked === person.id && matchMedia('(max-width: 899px)').matches ? null : person.id);
  button.onpointerenter = event => { if (event.pointerType === 'mouse' && innerWidth >= 900) stage(person.id); };
  const thumb = el('img', { alt: '', width: 900, height: 1200, loading: 'lazy', src: srcOf(shot) });
  thumb.style.cssText = `width:${zoom * 100}%;transform:translate(${-x * 100}%,${-y * 100}%)`; art.append(thumb);
  $('people').append(li);
  return { person, li, button, panel, shot };
});
$('people').onpointerleave = () => stage(picked);
let staged = '';
function stage(id) {
  const row = rows.find(r => r.person.id === id); if (!row || staged === id) return; staged = id;
  if (innerWidth < 900) return;
  const img = $('who-art'); img.src = srcOf(row.shot); img.classList.remove('in'); void img.offsetWidth; img.classList.add('in');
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
choose(answers.occasion?.scene || 'all'); addEventListener('resize', () => { if (!$('who-art').src) { staged = ''; stage(picked); } });

/* 时长、流程：先看你要解决什么，再看几小时、多少钱 */
const NEED = { focus: ['只挑', '一两件'], full: ['想', '整套配齐'], image: ['想弄清自己', '适合什么'] };
for (const item of PLANS) $('plans').append(el('li', { className: 'plan' },
  el('h3', {}, ...(NEED[item.id] || [item.title]).map((text, i) => i === 1 ? el('b', { textContent: text }) : text)),
  el('p', { className: 'plan-text' }, item.title === (NEED[item.id] || [item.title]).join('') ? null : el('b', { textContent: item.title }), item.text),
  el('div', { className: 'plan-price' }, el('span', { className: 'num', textContent: yuan(item.hours) }),
    el('button', { type: 'button', className: 'plan-pick', 'data-plan': item.id, onclick: () => pickPlan(item) }))));
/* 3 小时那档给两套。两张示意图摆在一起说清各自什么时候穿，点哪套看哪套 */
const PAIR = [['第一套', '去冷的地方穿，帽沿盖住耳朵。', 'travel-f'], ['第二套', '回广州后穿，开衫热了可以脱。', 'daily-f']];
{
  const shots = PAIR.map(([, , id]) => { const { src, alt } = OUTFIT_PHOTOS.find(item => item.id === id); return el('img', { src, alt: 'AI 示意图：' + alt, width: 900, height: 1200, loading: 'lazy' }); });
  const looks = PAIR.map(([name, use], i) => el('button', { type: 'button', className: 'pair-look', onclick: () => turn(i) }, el('small', { textContent: name }), el('span', {}, ...use.split(/(?<=，)/).map(part => el('span', { textContent: part })))));
  const turn = at => { looks.forEach((look, i) => look.setAttribute('aria-pressed', String(i === at))); shots.forEach((shot, i) => { shot.hidden = i !== at; }); };
  $('plans').lastElementChild.append(el('div', { className: 'pair' },
    el('div', { className: 'pair-text' }, el('p', { textContent: '举个例子，去冷的地方旅行：' }), el('div', { role: 'group', 'aria-label': '两套搭配示例' }, ...looks), el('p', { className: 'small', textContent: '你的两套，由搭配师见面后按你的情况来配。' })),
    el('figure', { className: 'pair-shot' }, ...shots, el('figcaption', { textContent: 'AI 示意图' }))));
  turn(0);
}
function pickPlan(item) { plan = item; touched.add('plan'); keep(); showPlan(); }
function showPlan() {
  for (const button of $('plans').querySelectorAll('.plan-pick')) {
    const { id, hours } = PLANS.find(p => p.id === button.dataset.plan), on = plan?.id === id;
    button.setAttribute('aria-pressed', String(on)); button.textContent = (on ? '已选 ' : '选 ') + hours + ' 小时'; button.closest('.plan').classList.toggle('on', on);
  }
  // 选了哪档，“去选搭配师”就跟在哪档下面，不用翻过示例图去找。
  // 三档以外的时长不属于哪一档，单独放在列表上面。
  const row = $('plans').querySelector('.plan.on .plan-price');
  if (row) row.after($('plan-go')); else $('plans').before($('plan-go'));
  $('plan-go').hidden = !plan; if (plan) $('plan-picked').textContent = plan.id ? `${plan.hours} 小时，${yuan(plan.hours)}。预约页会替你选好。` : `${plan.title} · ${plan.hours} 小时 · ${yuan(plan.hours)}`;
}
// 预约页可以选到三档以外，那时没有 id，只有时长和预约页的叫法。
const chosenPlan = () => { const now = planChoice.get(); return now && (PLANS.find(p => p.id === now.plan) || { hours: now.hours, title: now.title }); };
plan = chosenPlan(); showPlan();
// 从预约页按“返回”，浏览器可能直接拿出旧页面。以存着的为准：那边改过的接回来，付过款就清空。
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  planChoice.load(); touched.clear(); plan = chosenPlan(); showPlan();
  for (const key of Object.keys(answers)) delete answers[key];
  printed = false; lastNote = ''; $('card').classList.replace('inked', 'proofing');
  resume(); choose(answers.occasion?.scene || 'all');
});
$('plan-note').textContent = PLAN_NOTE;
SERVICE_STEPS.forEach(step => $('steps').append(el('li', {}, el('h4', { textContent: step.title }), el('p', { textContent: step.text }))));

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
