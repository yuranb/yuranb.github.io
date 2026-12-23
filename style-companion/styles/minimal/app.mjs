import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { OCCASIONS, SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS } from '../../service-content.mjs';
import { ITEMS, SLOTS, LOOKS, cardFor, lookFor, planFor } from './looks.mjs';
import { FACES } from './stylists.mjs';
import { ruler } from './ruler.mjs';

const $ = id => document.getElementById(id);
const stage = $('stage'), pane = $('pane'), table = $('table'), live = $('live');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const yuan = hours => CONFIG.hourlyCents * hours / 100;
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

function lay(target, items, count, { stagger = 0 } = {}) {
  SLOTS.forEach((slot, index) => {
    const old = target.querySelector('[data-slot="' + slot + '"]');
    const id = index < count ? items[slot] : null;
    if (old?.dataset.id === id) return;
    old?.remove();
    if (!id) return;
    const piece = el('span', { className: 'piece ' + id });
    piece.dataset.slot = slot;
    piece.dataset.id = id;
    piece.style.setProperty('--wait', index * stagger + 'ms');
    piece.append(picture(id));
    target.append(piece);
  });
  const names = SLOTS.slice(0, count).map(slot => ITEMS[items[slot]]);
  target.setAttribute('aria-label', names.length ? '平铺的搭配：' + names.join('、') : '还没有放衣服');
}

// ---------------------------------------------------------------- 开场：同一句话，换一个场合
const HELLO = [['date', '女'], ['commute', '男'], ['travel', '女'], ['newyear', '男'], ['daily', '女']];
let hello = 0, helloTimer = 0;
function showHello(index, from) {
  hello = index % HELLO.length;
  const [occasion, gender] = HELLO[hello];
  const look = lookFor(occasion, gender);
  flood(look.ground, look.ink, from);
  table.replaceChildren();
  lay(table, look.items, SLOTS.length, { stagger: 45 });
  $('swap-word').textContent = OCCASIONS.find(item => item.id === occasion).label.replace('上班', '');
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
let step = -1;
const QUESTIONS = [
  { key: 'occasion', ask: '这身穿去哪？', type: 'one', options: OCCASIONS.map(item => [item.id, item.label]) },
  { key: 'gender', ask: '男装还是女装？', hint: '说性别就行，只用来挑版型。', type: 'one', options: GENDERS.map(value => [value, value]) },
  { key: 'age', ask: '你多大？', type: 'one', options: AGE_RANGES.map(value => [value, value]) },
  { key: 'height', ask: '你多高？', hint: '拖动软尺。', type: 'ruler', min: 140, max: 200, start: 165, unit: 'cm' },
  { key: 'weight', ask: '体重呢？', hint: '只用来估尺码，不会写在卡片上。', type: 'ruler', min: 35, max: 120, start: 58, unit: 'kg' },
  { key: 'style', ask: '喜欢哪一种？', type: 'one', options: STYLES.map(value => [value, value]) },
  { key: 'services', ask: '想让我们帮什么？', hint: '可以多选。', type: 'many', options: SERVICES.map(item => [item.id, item.label]) },
  { key: 'budget', ask: '买衣服花多少？', hint: '不含我们的服务费。', type: 'one', options: GOODS_BUDGETS.map(value => [value, value]) },
];

const heard = {
  occasion: value => value ? OCCASIONS.find(item => item.id === value).label + '，好。' : '还没想好也行。',
  gender: value => value === '女' || value === '男' ? value + '装，好。' : '那就不分男女。',
  age: value => value ? '记下了。' : '不说也行。',
  height: value => value ? value + ' cm，裤长有数了。' : '不说也行，见面再量。',
  weight: value => value ? '尺码有数了。' : '不说也行，见面再试。',
  style: value => !value || value.startsWith('说不清') ? '说不清很正常，我们帮你找。' : value + '，好。',
  services: value => value?.length ? '这' + '一两三四五六'[value.length - 1] + '样，记下了。' : '那就都看看。',
};

function reply(index) {
  if (index < 1) return '';
  const { key } = QUESTIONS[index - 1];
  const look = lookFor(answers.occasion, answers.gender);
  return heard[key](answers[key]) + (index > 1 ? '再放上' : '先放上') + ITEMS[look.items[SLOTS[index - 1]]] + '。';
}

function show(index, from) {
  step = index;
  stopHello();
  if (index >= QUESTIONS.length) return finish();
  const question = QUESTIONS[index];
  stage.dataset.mode = index ? 'ask' : 'first';
  if (index === 0) { paint('#FFFFFF', '#17150F'); table.replaceChildren(); }
  else {
    const look = lookFor(answers.occasion, answers.gender);
    if (index === 1) flood(look.ground, look.ink, from); else paint(look.ground, look.ink);
    lay(table, look.items, index);
  }
  const heading = el('h1', { className: 'ask', id: 'ask', tabIndex: -1, textContent: question.ask });
  const body = el('div', { className: 'options ' + question.type + ' ' + question.key });
  const next = (value, event) => { answers[question.key] = value; show(index + 1, event && middle(event.currentTarget)); };
  const foot = el('div', { className: 'foot' });
  const back = el('button', { type: 'button', className: 'text-button', textContent: index ? '上一句' : '回到开头', onclick: () => index ? show(index - 1) : restart() });
  const skip = el('button', { type: 'button', className: 'text-button', textContent: '跳过', onclick: event => next(undefined, event) });

  if (question.type === 'one') {
    for (const [value, label] of question.options) {
      const button = el('button', { type: 'button', className: 'word', textContent: label, onclick: event => next(value, event) });
      if (!index) {
        const { ground, ink, 女: { items } } = LOOKS[value];
        button.style.setProperty('--ground', ground);
        button.style.setProperty('--ink', ink);
        button.append(picture(value === 'daily' ? 'denim' : value === 'date' ? 'minibag' : value === 'wedding' ? 'mary' : value === 'interview' ? 'blazer-navy' : value === 'other' ? 'socks' : items.outer));
      }
      if (answers[question.key] === value) button.setAttribute('aria-current', 'true');
      body.append(button);
    }
  } else if (question.type === 'many') {
    const chosen = new Set(answers.services || []);
    const done = el('button', { type: 'button', className: 'main-button', textContent: '', onclick: () => next([...chosen]) });
    const label = () => {
      const plan = planFor([...chosen]);
      done.textContent = chosen.size ? '就这' + '一两三四五六'[chosen.size - 1] + '样，约 ' + plan.hours + ' 小时' : '都看看';
    };
    for (const [value, text] of question.options) {
      const button = el('button', { type: 'button', className: 'word', textContent: text });
      button.setAttribute('aria-pressed', String(chosen.has(value)));
      button.onclick = () => {
        chosen.has(value) ? chosen.delete(value) : chosen.add(value);
        button.setAttribute('aria-pressed', String(chosen.has(value)));
        label();
      };
      body.append(button);
    }
    label();
    foot.append(done);
  } else {
    const tape = ruler({ ...question, value: answers[question.key] ?? question.start, calm: calm.matches });
    body.append(tape.node);
    foot.append(el('button', { type: 'button', className: 'main-button', textContent: '就是这个', onclick: () => next(tape.value()) }));
  }
  foot.append(back, skip);
  const said = reply(index);
  pane.replaceChildren(
    el('p', { className: 'said', textContent: said || '一共 8 句。答一句，桌上多一件。' }),
    heading,
    question.hint ? el('p', { className: 'small', textContent: question.hint }) : '',
    body, foot,
    el('p', { className: 'progress', textContent: (index + 1) + ' / ' + QUESTIONS.length }),
  );
  pane.classList.remove('enter');
  void pane.offsetWidth;
  pane.classList.add('enter');
  heading.focus({ preventScroll: true });
  toTop();
  live.textContent = said;
}

function toTop() {
  if (scrollY > 4) scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
}

function restart() {
  scrollTo(0, 0);
  location.reload();
}

// ---------------------------------------------------------------- 卡片
export function flyer(data) {
  const { look } = data;
  const lay_ = el('div', { className: 'flat' });
  lay_.setAttribute('role', 'img');
  lay(lay_, look.items, SLOTS.length, { stagger: 60 });
  const card = el('article', { className: 'flyer', id: 'flyer' },
    el('header', {}, el('h2', { textContent: data.title }), el('p', {}, data.facts.slice(0, 2).join('　') || '先看这一身', el('br'), data.facts.slice(2).join('　'))),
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

function finish() {
  stage.dataset.mode = 'card';
  paint('#FFFFFF', '#17150F');
  table.replaceChildren();
  const view = { ...answers, occasion: answers.occasion || 'other' };
  const holder = el('div', { className: 'holder' });
  const draw = () => {
    holder.replaceChildren(flyer(cardFor(view)));
    for (const button of others.children) button.setAttribute('aria-pressed', String(button.dataset.id === view.occasion));
  };
  const plan = planFor(answers.services);
  const scene = OCCASIONS.find(item => item.id === view.occasion).scene;
  const people = seedStylists.filter(person => person.sceneIds.includes(scene)).slice(0, 2);
  const others = el('div', { className: 'pick' });
  others.setAttribute('role', 'group');
  others.setAttribute('aria-label', '换个场合看看');
  for (const item of OCCASIONS.filter(entry => entry.id !== 'other')) {
    const button = el('button', { type: 'button', textContent: item.label.replace('上班', ''), onclick: () => { view.occasion = item.id; draw(); live.textContent = '换成' + item.label + '的搭配。'; } });
    button.dataset.id = item.id;
    others.append(button);
  }
  const heading = el('h1', { className: 'ask', id: 'ask', tabIndex: -1, textContent: '搭好了。' });
  pane.replaceChildren(
    heading,
    el('p', { className: 'lead' }, '截张图就能带走。', el('br'), '想试上身，约 ' + plan.hours + ' 小时，', el('b', { textContent: yuan(plan.hours) + ' 元。' })),
    el('div', { className: 'foot' },
      el('a', { className: 'main-button', href: '../../index.html#home', textContent: '去预约' }),
      el('button', { type: 'button', className: 'text-button', textContent: '改答案', onclick: () => show(QUESTIONS.length - 1) }),
      el('button', { type: 'button', className: 'text-button', textContent: '重新来', onclick: restart })),
    people.length ? el('p', { className: 'small', textContent: '这个场合可以找' + people.map(person => person.name).join('或') + '。' }) : '',
    el('p', { className: 'small switch-title', textContent: '换个场合看看' }), others,
  );
  table.append(holder);
  table.removeAttribute('role');
  table.removeAttribute('aria-label');
  draw();
  heading.focus({ preventScroll: true });
  toTop();
  live.textContent = '形象卡片做好了。';
}

// ---------------------------------------------------------------- 你问我们
function fillAnswers() {
  for (const node of document.querySelectorAll('[data-hourly]')) node.textContent = yuan(1);

  const short = {
    analysis: '看肤色、脸型和比例，定颜色和版型。', hair: '给长度、刘海和发色的建议，不剪不染。', outfit: '陪你进店试，说清楚为什么合适。',
    shoes: '看场合和路程，顺便配好裤长。', bags: '颜色配得上，东西装得下。', accessories: '挑一两件点睛，不堆。',
  };
  const things = { analysis: 'swatches', hair: 'comb', outfit: 'shirt', shoes: 'loafer', bags: 'minibag', accessories: 'necklace' };
  $('services').append(...SERVICES.map((item, index) => el('li', { className: item.id, style: '--n:' + index },
    el('span', { className: 'thing' }, picture(things[item.id], { loading: 'lazy' })), el('h3', { textContent: item.label }), el('p', { textContent: short[item.id] }))));

  // 一小时一件，两小时一套，三小时先看色卡再搭两套。
  const flats = { focus: [], full: [['date', '女']], image: [['commute', '男'], ['travel', '女']] };
  $('plans').append(...PLANS.map(plan => {
    const pile = el('div', { className: 'pile' });
    if (plan.id !== 'full') pile.append(picture(plan.id === 'focus' ? 'blazer-camel' : 'swatches', { loading: 'lazy', className: 'solo' }));
    for (const [occasion, gender] of flats[plan.id]) {
      const flat = el('div', { className: 'flat' });
      lay(flat, lookFor(occasion, gender).items, SLOTS.length);
      flat.removeAttribute('aria-label');
      for (const image of flat.querySelectorAll('img')) image.loading = 'lazy';
      pile.append(flat);
    }
    return el('div', { className: 'plan ' + plan.id },
      el('p', { className: 'sum' }, el('b', { textContent: yuan(plan.hours) }), el('span', { textContent: ' 元 / ' + plan.hours + ' 小时' })),
      pile, el('div', { className: 'plan-text' }, el('h3', { textContent: plan.title }), el('p', { textContent: plan.text })));
  }));
  $('plan-note').textContent = PLAN_NOTE;

  const steps = ['选场合，填几句。不想说的空着。', '在约好的商场见，再问问平时怎么穿。', '发型给建议，衣服鞋子进店试。买不买你定。', '颜色、版型、搭配都写下来，以后也用得上。'];
  $('steps').append(...SERVICE_STEPS.map((item, index) => el('li', {}, el('h3', { textContent: item.title }), el('p', { textContent: steps[index] }))));

  const list = $('people'), filters = $('filters');
  const draw = scene => {
    const shown = seedStylists.filter(person => !scene || person.sceneIds.includes(scene));
    list.replaceChildren(...shown.map(person => {
      const face = FACES[person.id];
      const card = el('li', {},
        el('p', { className: 'whom' }, ...face.who.split('，').flatMap((part, at) => at ? ['，', el('br'), part] : [part])),
        picture(face.item, { loading: 'lazy' }),
        el('div', { className: 'info' }, el('h3', { textContent: person.name }),
          el('p', { textContent: person.area + '　' + person.languages }),
          el('p', { textContent: person.styles }),
          el('p', { textContent: '商品 ' + person.budget })));
      card.style.setProperty('--ground', face.ground);
      card.style.setProperty('--ink', face.ink);
      return card;
    }));
    $('count').textContent = scene ? '这个场合有 ' + shown.length + ' 位。' : '一共 ' + shown.length + ' 位，先看适合谁。';
    for (const button of filters.children) button.setAttribute('aria-pressed', String((button.dataset.id || '') === scene));
  };
  for (const scene of [{ id: '', label: '全部' }, ...SCENES]) {
    const button = el('button', { type: 'button', textContent: scene.label, onclick: () => draw(scene.id) });
    button.dataset.id = scene.id;
    filters.append(button);
  }
  draw('');
}

fillAnswers();
showHello(0);
playHello(2);
addEventListener('pointerdown', stopHello, { once: true });
addEventListener('keydown', stopHello, { once: true });
$('start').onclick = () => show(0);
$('again').onclick = () => show(0);
$('swap').onclick = () => { stopHello(); showHello(hello + 1, middle($('swap'))); };
