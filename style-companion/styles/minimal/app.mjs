import { SCENES, seedStylists } from '../config.mjs';
import { SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS } from '../../service-content.mjs';
import { pickPhoto } from '../../outfit-photos.mjs';
import { ITEMS, SLOTS, LOOKS, PLACES, cardFor, changeAt, lookFor, orderOf, placeFor, planFor, tableAt } from './looks.mjs';
import { FACES } from './stylists.mjs';
import { ruler } from './ruler.mjs';
import { answersFrom, handoffFrom, hoursOf, summary, touchedFields, withCore } from './carry.mjs';
import { money } from './price.mjs';
import { bookingUrl, clearHandoff, readHandoff, saveHandoff } from '../../handoff.mjs?v=5';
import { planChoice } from '../../plan-choice.mjs';

const $ = id => document.getElementById(id);
const stage = $('stage'), pane = $('pane'), table = $('table'), live = $('live');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
};
const picture = (id, props = {}) => el('img', { src: './img/' + id + '.webp', alt: '', draggable: false, decoding: 'async', ...props });

// ---------------------------------------------------------------- 桌面：衣服一件件落下来
function paint(ground, ink) {
  for (const wave of stage.querySelectorAll('.wave')) wave.remove();
  stage.style.setProperty('--ground', ground);
  stage.style.setProperty('--ink', ink);
  document.querySelector('meta[name=theme-color]').content = ground;
}

// 换颜色时，从手指点的地方漫开。
function flood(ground, ink, from) {
  if (calm.matches || !from) return paint(ground, ink);
  const box = stage.getBoundingClientRect();
  const x = from.x - box.left, y = from.y - box.top;
  const reach = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y));
  const wave = el('div', { className: 'wave' });
  wave.style.background = ground;
  stage.prepend(wave);
  stage.style.setProperty('--ink', ink);
  wave.animate([{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(${reach}px at ${x}px ${y}px)` }], { duration: 620, easing: 'cubic-bezier(.45, 0, .15, 1)' })
    .finished.catch(() => {}).then(() => { if (wave === stage.querySelector('.wave:first-child')) paint(ground, ink); else wave.remove(); });
}
const middle = node => { const box = node.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };

// whole 是答完以后的整套：桌上还没放齐时，位置也按整套来，后面不用再挪。
function lay(target, items, { stagger = 0, whole = items } = {}) {
  target.dataset.bag = whole.bag ? 'yes' : 'no';
  const order = orderOf(items);
  for (const slot of SLOTS) {
    const old = target.querySelector('[data-slot="' + slot + '"]');
    const id = items[slot];
    if (old && old.dataset.id === id) continue;
    old?.remove();
    if (!id) continue;
    const piece = el('span', { className: 'piece ' + id });
    piece.dataset.slot = slot;
    piece.dataset.id = id;
    piece.style.setProperty('--wait', order.indexOf(slot) * stagger + 'ms');
    piece.append(picture(id));
    target.append(piece);
  }
  const names = order.map(slot => ITEMS[items[slot]]);
  target.setAttribute('aria-label', names.length ? '平铺的搭配：' + names.join('、') : '还没有放衣服');
}

// ---------------------------------------------------------------- 开场：同一句话，换一个场合，男装女装都给看
const HELLO = [['date', '女'], ['commute', '男'], ['travel-warm', '女'], ['newyear', '男'], ['daily', '女'], ['interview', '男']];
let hello = 0, helloTimer = 0, helloGender = '女';
function showHello(index, from, gender) {
  hello = index % HELLO.length;
  const occasion = HELLO[hello][0];
  helloGender = gender || HELLO[hello][1];
  const look = lookFor(occasion, helloGender);
  flood(look.ground, look.ink, from);
  if (!gender) table.replaceChildren();
  lay(table, look.items, { stagger: 45 });
  $('swap-word').textContent = placeFor(occasion).short.replace(/^.天/, '');
  $('other-gender').textContent = helloGender === '女' ? '看男装' : '看女装';
}
function stopHello() { clearTimeout(helloTimer); helloTimer = 0; }
// 开场自己换两次就停，全程不到 5 秒；点一下“约会”可以接着换。
function playHello(left) {
  if (calm.matches || !left) return;
  const [occasion, gender] = HELLO[(hello + 1) % HELLO.length];
  const ready = Promise.all(Object.values(lookFor(occasion, gender).items).map(id => picture(id).decode().catch(() => {})));
  helloTimer = setTimeout(async () => {
    const mine = helloTimer;
    await ready;
    if (mine !== helloTimer || document.hidden || scrollY > innerHeight / 2) return;
    showHello(hello + 1, middle($('swap')));
    playHello(left - 1);
  }, 2300);
}

// ---------------------------------------------------------------- 我们问你
const answers = {};
const touched = new Set(); // 这次在首页亲手改过的
let step = -1, kept = true, stored = false; // kept：最近一次存上了；stored：这一轮存过资料
let detour = false; // 从“你选好的”点进来，只改一条

// 用预约页最后的资料和方案，把首页填回来。
function refill() {
  planChoice.load();
  const { data, edited, plan } = readHandoff();
  for (const key of Object.keys(answers)) delete answers[key];
  Object.assign(answers, answersFrom(data, planChoice.get()));
  stored = plan || edited.length > 0 || Object.keys(data).length > 0;
}

// 答一句存一句，从哪儿离开都带得走。没存上也不拦人，只把话说在前面。
function save() {
  if (!touched.size) return;
  const changed = Object.fromEntries([...touched].map(key => [key, answers[key]]));
  kept = saveHandoff(handoffFrom(changed, readHandoff().data.note), { touched: touchedFields(touched) });
  stored = stored || kept;
  $('unsaved').hidden = kept;
}

// 和原来一样就不算改过。
function answer(key, value) {
  const same = Object.hasOwn(answers, key) ? JSON.stringify(answers[key]) === JSON.stringify(value) : value === undefined;
  if (same) return;
  answers[key] = value;
  if (key === 'occasion') delete answers.unsure;
  if (key === 'style') delete answers.styles;
  if (key === 'services') delete answers.hours;
  touched.add(key);
  save();
  showMine();
}

const QUESTIONS = [
  { key: 'occasion', ask: '这身穿去哪？', type: 'one', options: PLACES.map(item => [item.id, item.label]) },
  { key: 'gender', ask: '你的性别是？', hint: '可以跳过。用来选示意图，搭配师接单后也能看到。', type: 'one', options: GENDERS.map(value => [value, value]) },
  { key: 'age', ask: '哪个年龄段？', hint: '可以跳过。会写在卡片顶部，不影响搭配。', type: 'one', options: AGE_RANGES.map(value => [value, value]) },
  { key: 'height', ask: '你多高？', hint: '拖动软尺。裤长、裙长按它来说。', type: 'ruler', min: 120, max: 220, start: 165, unit: 'cm' },
  { key: 'weight', ask: '体重呢？', hint: '可以跳过，不写进卡片，\n接单后搭配师选尺码才看得到。', type: 'ruler', min: 30, max: 200, start: 58, unit: 'kg' },
  { key: 'style', ask: '喜欢哪一种？', hint: '合适的话，会换掉桌上一件。', type: 'one', options: STYLES.map(value => [value, value]) },
  { key: 'services', ask: '想让我们帮什么？', hint: '可以多选。', type: 'many', options: SERVICES.map(item => [item.id, item.label]) },
  { key: 'budget', ask: '买衣服花多少？', hint: '不含我们的服务费。', type: 'one', options: GOODS_BUDGETS.map(value => [value, value]) },
];

// 第一问每条颜色上放的那件。
const BAND = { daily: 'denim', commute: 'blazer-camel', travel: 'puffer', 'travel-warm': 'sunhat', newyear: 'coat-cream', date: 'minibag', wedding: 'mary', interview: 'blazer-navy', other: 'crossbody' };

const heard = {
  occasion: value => value ? placeFor(value).label + '，好。' : '还没想好也行。',
  gender: value => value === '女' || value === '男' ? '好，先看' + value + '装。' : '好，先看不分男女的。',
  age: value => value ? '记下了。' : '不说也行。',
  height: value => value ? value + ' cm，长短有数了。' : '不说也行，长短试穿再看。',
  weight: value => value ? '好，尺码见面再试。' : '不说也行，见面再试。',
  style: value => !value || value.startsWith('说不清') ? '说不清很正常，我们帮你找。' : value + '，好。',
  services: value => value?.length ? '好，记下了。' : '先看发型、衣服和鞋包配饰，形象分析另选。',
};

function reply(index) {
  if (index < 1) return '';
  const { key } = QUESTIONS[index - 1];
  const { swapped, added } = changeAt(answers, key, index);
  const moves = [swapped.length ? '换上' + swapped.join('和') : '', added.length ? (index > 1 ? '再放上' : '先放上') + added.join('和') : ''].filter(Boolean);
  return heard[key](answers[key]) + (moves.length ? moves.join('，') + '。' : '');
}

// still：从别的页面退回来时重画，不滚动，也不抢焦点。
function show(index, from, still = false) {
  if (detour && index !== step) index = QUESTIONS.length;
  step = index;
  stopHello();
  if (index >= QUESTIONS.length) return finish(still);
  clearCard();
  const question = QUESTIONS[index];
  stage.dataset.mode = index ? 'ask' : 'first';
  if (index === 0) { paint('#FFFFFF', '#17150F'); table.replaceChildren(); }
  else {
    const look = lookFor(answers.occasion, answers.gender);
    if (index === 1) flood(look.ground, look.ink, from); else paint(look.ground, look.ink);
    lay(table, tableAt(answers, index), { whole: lookFor(answers.occasion, answers.gender, answers.style).items });
  }
  const heading = el('h1', { className: 'ask', id: 'ask', tabIndex: -1, textContent: question.ask });
  const body = el('div', { className: 'options ' + question.type + ' ' + question.key });
  const next = (value, event) => { answer(question.key, value); show(index + 1, event && middle(event.currentTarget)); };
  const answered = Object.hasOwn(answers, question.key) && answers[question.key] !== undefined;
  const foot = el('div', { className: 'foot' });
  const back = el('button', { type: 'button', className: 'text-button', textContent: detour ? '看这一套' : index ? '上一句' : '回到开头', onclick: () => index || detour ? show(index - 1) : opening() });
  // 答过的再走到这里，“下一句”留着原来的，“清掉这题”才清掉。
  const skip = el('button', { type: 'button', className: 'text-button', textContent: answered ? '清掉这题' : '跳过', onclick: event => next(question.type === 'many' ? [] : undefined, event) });
  const keep = answered && !detour && question.type === 'one' ? el('button', { type: 'button', className: 'text-button', textContent: '下一句', onclick: event => show(index + 1, middle(event.currentTarget)) }) : null;

  if (question.type === 'one') {
    const pair = el('div', { className: 'pair' });
    for (const [value, label] of question.options) {
      const button = el('button', { type: 'button', className: 'word', textContent: label, onclick: event => next(value, event) });
      if (!index) {
        const { ground, ink } = LOOKS[value];
        button.style.setProperty('--ground', ground);
        button.style.setProperty('--ink', ink);
        button.append(picture(BAND[value]));
      }
      if (answers[question.key] === value || (question.key === 'style' && answers.styles?.includes(value))) button.setAttribute('aria-current', 'true');
      if (value === 'travel') body.append(pair);
      (!index && value.startsWith('travel') ? pair : body).append(button);
    }
  } else if (question.type === 'many') {
    const chosen = new Set(answers.services || []);
    const picked = () => SERVICES.map(item => item.id).filter(id => chosen.has(id));
    const done = el('button', { type: 'button', className: 'main-button', onclick: () => next(picked()) });
    const label = () => {
      const usual = planFor(picked()).hours, time = '约 ' + (answers.hours || usual) + ' 小时';
      done.textContent = !chosen.size ? '先搭一整套，' + time : (withCore(picked()).length > chosen.size ? '含服装搭配' : '就这' + '一两三四五六'[chosen.size - 1] + '样') + '，' + time;
      // 时长在预约页另外改过，这里给一条改回来的路。
      shorter.hidden = !answers.hours || answers.hours === usual;
      shorter.textContent = '改成约 ' + usual + ' 小时';
    };
    const shorter = el('button', { type: 'button', className: 'text-button', onclick: () => { retime(); label(); } });
    for (const [value, text] of question.options) {
      const button = el('button', { type: 'button', className: 'word', textContent: text });
      button.setAttribute('aria-pressed', String(chosen.has(value)));
      button.onclick = () => {
        chosen.has(value) ? chosen.delete(value) : chosen.add(value);
        button.setAttribute('aria-pressed', String(chosen.has(value)));
        answer('services', picked());
        label();
      };
      body.append(button);
    }
    label();
    foot.append(done, shorter);
  } else {
    const tape = ruler({ ...question, value: answers[question.key] ?? question.start, calm: calm.matches, change: value => answer(question.key, value) });
    body.append(tape.node);
    foot.append(el('button', { type: 'button', className: 'main-button', textContent: '就是这个', onclick: () => next(tape.value()) }));
  }
  foot.append(...[back, keep, question.type === 'many' ? null : skip].filter(Boolean));
  const said = reply(index);
  pane.replaceChildren(
    el('p', { className: 'said', textContent: said || '边答边搭，不想说就跳过。' }),
    heading,
    question.hint ? el('p', { className: 'small', textContent: question.hint }) : '',
    body, foot,
    el('p', { className: 'progress', textContent: (index + 1) + ' / ' + QUESTIONS.length }),
  );
  pane.classList.remove('enter');
  void pane.offsetWidth;
  pane.classList.add('enter');
  if (still) return;
  heading.focus({ preventScroll: true });
  toTop();
  live.textContent = said;
}

// 只改时长：服务照旧，回到这几样平常要的时间。
function retime() {
  delete answers.hours;
  touched.add('services');
  save();
  showMine();
}

// 从卡片回到问题，先把卡片收掉，桌面还是一张图。
function clearCard() {
  if (!table.querySelector('.holder')) return;
  table.replaceChildren();
  table.setAttribute('role', 'img');
}

function toTop() {
  if (scrollY > 4) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
}

// 回到第一屏。答过的还在。
const first = [...pane.childNodes];
function opening(still = false) {
  step = -1;
  detour = false;
  clearCard();
  stage.dataset.mode = 'hello';
  pane.classList.remove('enter');
  pane.replaceChildren(...first);
  fillPrices();
  showHello(0);
  if (still) return;
  pane.querySelector('h1').focus({ preventScroll: true });
  toTop();
}

// 重新来：这一轮的答案、方案和预约页里带的资料都不要了。
function forget() {
  clearHandoff();
  for (const key of Object.keys(answers)) delete answers[key];
  touched.clear();
  kept = true;
  stored = false;
  $('unsaved').hidden = true;
  showMine();
}
function restart() {
  forget();
  history.replaceState(null, '', location.pathname);
  opening();
  live.textContent = '都清掉了，重新来。';
}

// ---------------------------------------------------------------- 卡片
export function flyer(data) {
  const { look } = data;
  const lay_ = el('div', { className: 'flat' });
  lay_.setAttribute('role', 'img');
  lay(lay_, look.items, { stagger: 60 });
  const card = el('article', { className: 'flyer', id: 'flyer' },
    el('header', {}, el('h2', { textContent: data.title }), el('p', {}, ...(data.facts.length ? data.facts : ['先看这一身']).map(fact => el('span', { textContent: fact })))),
    lay_,
    el('ul', { className: 'colors' }, ...look.colors.map(([name, value]) => {
      const chip = el('li', { textContent: name });
      chip.style.setProperty('--c', value);
      const [r, g, b] = [1, 3, 5].map(at => (parseInt(value.slice(at, at + 2), 16) / 255) ** 2.2);
      chip.style.color = r * .2126 + g * .7152 + b * .0722 > .18 ? '#000' : '#fff';
      return chip;
    })),
    el('ol', { className: 'lines' }, ...data.lines.map(line => el('li', { textContent: line }))),
    el('footer', { textContent: '搭伴 · 广州陪逛搭配师　示意图' }),
  );
  card.style.setProperty('--ground', look.ground);
  card.style.setProperty('--ink', look.ink);
  return card;
}

function finish(still = false) {
  detour = false;
  step = QUESTIONS.length;
  stage.dataset.mode = 'card';
  paint('#FFFFFF', '#17150F');
  table.replaceChildren();
  const view = { ...answers, occasion: answers.occasion || 'other' };
  const holder = el('div', { className: 'holder' });
  const hours = hoursOf(answers);
  const guide = el('p', { className: 'guide' });
  const go = el('a', { className: 'main-button', href: '#who', textContent: '去选搭配师' });
  // 换了场合，卡片、推荐的人和带走的资料一起换；没有对应的人就不推荐。
  const draw = () => {
    holder.replaceChildren(flyer(cardFor(view)));
    for (const button of others.children) button.setAttribute('aria-pressed', String(button.dataset.id === view.occasion));
    const { scene } = placeFor(view.occasion);
    const people = scene ? seedStylists.filter(person => person.sceneIds.includes(scene)) : [];
    go.onclick = () => showPeople(people.length ? scene : '');
    guide.textContent = (people.length ? '这个场合可以找' + people.map(person => person.name).join('、') + '。' : '') + (kept ? '刚才答的会带进预约页，不用重填。' : '这次没能保存答案，预约时请再选一次。');
  };
  const others = el('div', { className: 'pick' });
  others.setAttribute('role', 'group');
  others.setAttribute('aria-label', '换个场合看看');
  for (const item of PLACES.filter(entry => entry.id !== 'other')) {
    const button = el('button', { type: 'button', textContent: item.short, onclick: () => { view.occasion = item.id; answer('occasion', item.id); draw(); live.textContent = '换成' + item.label + '的搭配。'; } });
    button.dataset.id = item.id;
    others.append(button);
  }
  const heading = el('h1', { className: 'ask', id: 'ask', tabIndex: -1, textContent: '搭好了。' });
  pane.replaceChildren(
    heading,
    el('p', { className: 'lead' }, '先看个大概，截图就能带走。', el('br'), '逛完那张，由搭配师按你来写。', el('br'), '想试上身，约 ' + hours + ' 小时，', priced(hours), '。'),
    el('div', { className: 'foot' },
      go,
      el('button', { type: 'button', className: 'text-button', textContent: '改答案', onclick: () => show(QUESTIONS.length - 1) }),
      el('button', { type: 'button', className: 'text-button', textContent: '重新来', onclick: restart })),
    guide,
    el('p', { className: 'small switch-title', textContent: '换个场合看看' }), others,
    el('p', { className: 'small basis', textContent: '搭配按场合、性别和风格来，年龄、体重不影响。' }),
  );
  table.append(holder);
  table.removeAttribute('role');
  table.removeAttribute('aria-label');
  draw();
  if (still) return;
  heading.focus({ preventScroll: true });
  toTop();
  live.textContent = '形象卡片做好了。';
}

// ---------------------------------------------------------------- 你问我们
// 金额都带着小时数，改了价一起换。
function priced(hours) {
  const node = el('b', { textContent: money(hours) });
  node.dataset.hours = hours;
  return node;
}
function fillPrices() {
  for (const node of document.querySelectorAll('[data-hours]')) {
    node.textContent = money(Number(node.dataset.hours));
    node.style.setProperty('--n', node.textContent.length);
  }
}

function fillAnswers() {
  const short = {
    analysis: '选 3 小时那档，给你颜色和版型建议，再搭两套。', hair: '给长度、刘海和发色的建议，不剪不染。', outfit: '陪你进店试，说清楚为什么合适。',
    shoes: '看场合和路程，顺便配好裤长。', bags: '颜色配得上，东西装得下。', accessories: '挑一两件就够。',
  };
  const things = { analysis: 'swatches', hair: 'comb', outfit: 'shirt', shoes: 'loafer', bags: 'minibag', accessories: 'necklace' };
  $('services').append(...SERVICES.map((item, index) => el('li', { className: item.id, style: '--n:' + index },
    el('span', { className: 'thing' }, picture(things[item.id], { loading: 'lazy' })), el('h3', { textContent: item.label }), el('p', { textContent: short[item.id] }))));

  // 价目用共用照片的小图（plans/，宽 600）：一件外套、一整套、同一位客人的两套。
  const shots = { focus: [['commute', '男']], full: [['date', '女']], image: [['daily', '女'], ['commute', '女']] };
  $('plans').append(...PLANS.map(plan => el('div', { className: 'plan ' + plan.id },
    el('p', { className: 'sum' }, priced(plan.hours), el('span', { textContent: ' / ' + plan.hours + ' 小时' })),
    el('div', { className: 'shots' }, ...shots[plan.id].map(([occasion, gender]) => {
      const photo = pickPhoto(occasion, gender);
      const alt = plan.id === 'focus' ? '平铺的' + photo.items[0] : photo.alt;
      return el('span', {}, el('img', { src: new URL('./plans/' + photo.id + '.webp', import.meta.url).href, alt, loading: 'lazy', decoding: 'async', width: 600, height: 800 }));
    }), el('small', { textContent: 'AI 示意图' })),
    el('div', { className: 'plan-text' }, el('h3', { textContent: plan.title }), el('p', { textContent: plan.text })))));
  $('plan-note').textContent = PLAN_NOTE;

  const steps = ['选场合，填几句。不想说的空着。', '在约好的商场见，再问问平时怎么穿。', '按你选的项目，聊发型、试衣服或挑鞋包。买不买你定。', '你选的几项，逛完都写在形象卡片上。'];
  $('steps').append(...SERVICE_STEPS.map((item, index) => el('li', {}, el('h3', { textContent: item.title }), el('p', { textContent: steps[index] }))));

  for (const scene of [{ id: '', label: '全部' }, ...SCENES]) {
    const button = el('button', { type: 'button', textContent: scene.label, onclick: () => showPeople(scene.id) });
    button.dataset.id = scene.id;
    $('filters').append(button);
  }
  showPeople('');
  fillPrices();
}

// 选人前先看一眼自己选了什么，点哪条改哪条。
function showMine() {
  const rows = summary(answers);
  $('mine').hidden = !rows.length;
  $('mine-list').replaceChildren(...rows.map(([key, text]) => {
    const button = el('button', { type: 'button', textContent: text, onclick: () => { step = QUESTIONS.findIndex(item => item.key === key); detour = true; show(step); } });
    button.setAttribute('aria-label', '改这条：' + text);
    return button;
  }));
  $('mine-sum').textContent = Object.hasOwn(answers, 'services') ? '合计 ' + money(hoursOf(answers)) : '';
}

// 只管存，不返回结果：存没存上，链接都要能走。
function leave() {
  save();
  if (kept) touched.clear();
}

// 八句话排成八条，像哪句点哪句；点开的那位占大位置。
function showPeople(scene) {
  const shown = seedStylists.filter(person => !scene || person.sceneIds.includes(scene));
  const rows = shown.map(person => {
    const face = FACES[person.id];
    const button = el('button', { type: 'button', id: 'ask-' + person.id }, el('span', { className: 'whom', textContent: face.who }), el('span', { className: 'by', textContent: person.name + '　' + person.area }));
    button.setAttribute('aria-controls', 'about-' + person.id);
    const about = el('div', { className: 'about', id: 'about-' + person.id }, picture(face.item, { loading: 'lazy' }),
      el('div', {}, el('p', { className: 'nm', textContent: person.name }), el('p', { className: 'bio', textContent: person.bio }),
        el('dl', {}, ...[['拿手', person.styles], ['常去', person.area], ['语言', person.languages], ['买衣服的预算', person.budget]].flatMap(([key, value]) => [el('dt', { textContent: key }), el('dd', { textContent: value })]))),
      el('div', { className: 'book' },
        el('a', { className: 'main-button', href: bookingUrl('minimal', person.id), textContent: '约' + person.name, onclick: leave }),
        el('p', { className: 'small' }, priced(1), '/小时。示例人物，演示预约，不扣款。')));
    const row = el('li', {}, el('h3', { className: 'strip' }, button), about);
    row.style.setProperty('--ground', face.ground);
    row.style.setProperty('--ink', face.ink);
    button.onclick = () => open(row);
    return row;
  });
  const open = chosen => rows.forEach(row => {
    const on = row === chosen;
    row.classList.toggle('open', on);
    row.querySelector('.about').hidden = !on;
    row.querySelector('button').setAttribute('aria-expanded', String(on));
  });
  open(rows[0]);
  $('people').replaceChildren(...rows);
  $('count').textContent = scene ? '这个场合有 ' + shown.length + ' 位，没按预算筛。' : '一共 ' + shown.length + ' 位，点开看看。';
  for (const button of $('filters').children) button.setAttribute('aria-pressed', String(button.dataset.id === scene));
}

fillAnswers();
refill();
showMine();
// 从预约页回来时，上面的内容刚补齐，再对一次位置。
if (location.hash === '#who') $('who').scrollIntoView({ behavior: 'instant' });
showHello(0);
playHello(2);
// 浏览器后退会原样恢复这一页，里面的答案和价格可能已经旧了。
addEventListener('pageshow', event => {
  if (!event.persisted) return;
  fillPrices();
  if (!kept) return showMine(); // 没存上过，只有这一页还记得
  const before = stored;
  touched.clear();
  refill();
  // 存过、现在没了：已经约好，或者客户在预约页清掉了。资料和方案一起清。
  if (before && !stored) { forget(); opening(true); }
  else if (step >= 0) show(step, null, true);
  showMine();
  if (location.hash === '#who') $('who').scrollIntoView({ behavior: 'instant' });
});
addEventListener('storage', () => { fillPrices(); showMine(); });
addEventListener('pointerdown', stopHello, { once: true });
addEventListener('keydown', stopHello, { once: true });
$('start').onclick = () => { detour = false; show(0); };
$('again').onclick = $('start').onclick;
$('mine-clear').onclick = restart;
$('other-gender').onclick = () => { stopHello(); showHello(hello, null, helloGender === '女' ? '男' : '女'); };
$('swap').onclick = () => { stopHello(); showHello(hello + 1, middle($('swap'))); };
