import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import { SERVICES, SERVICE_STEPS, PLANS, PLAN_NOTE, GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS } from '../../service-content.mjs';
import { pickPhoto } from '../../outfit-photos.mjs';
import { ITEMS, SLOTS, LOOKS, PLACES, cardFor, changeAt, lookFor, orderOf, placeFor, planFor, tableAt } from './looks.mjs';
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
let step = -1;
const QUESTIONS = [
  { key: 'occasion', ask: '这身穿去哪？', type: 'one', options: PLACES.map(item => [item.id, item.label]) },
  { key: 'gender', ask: '男装还是女装？', hint: '说性别就行，只用来挑版型。', type: 'one', options: GENDERS.map(value => [value, value]) },
  { key: 'age', ask: '你多大？', hint: '我们不按年龄定衣服。这句可以跳过。', type: 'one', options: AGE_RANGES.map(value => [value, value]) },
  { key: 'height', ask: '你多高？', hint: '拖动软尺。裤长、裙长按它来说。', type: 'ruler', min: 140, max: 200, start: 165, unit: 'cm' },
  { key: 'weight', ask: '体重呢？', hint: '不影响卡片，也不会写上去。尺码以试穿为准。', type: 'ruler', min: 35, max: 120, start: 58, unit: 'kg' },
  { key: 'style', ask: '喜欢哪一种？', hint: '合适的话，会换掉桌上一件。', type: 'one', options: STYLES.map(value => [value, value]) },
  { key: 'services', ask: '想让我们帮什么？', hint: '可以多选。', type: 'many', options: SERVICES.map(item => [item.id, item.label]) },
  { key: 'budget', ask: '买衣服花多少？', hint: '不含我们的服务费。', type: 'one', options: GOODS_BUDGETS.map(value => [value, value]) },
];

// 第一问每条颜色上放的那件。
const BAND = { daily: 'denim', commute: 'blazer-camel', travel: 'puffer', 'travel-warm': 'sunhat', newyear: 'coat-cream', date: 'minibag', wedding: 'mary', interview: 'blazer-navy', other: 'crossbody' };

const heard = {
  occasion: value => value ? placeFor(value).label + '，好。' : '还没想好也行。',
  gender: value => value === '女' || value === '男' ? value + '装，好。' : '那就不分男女。',
  age: value => value ? '记下了。' : '不说也行。',
  height: value => value ? value + ' cm，长短有数了。' : '不说也行，见面再量。',
  weight: value => value ? '记下了，尺码见面试穿再定。' : '不说也行，见面再试。',
  style: value => !value || value.startsWith('说不清') ? '说不清很正常，我们帮你找。' : value + '，好。',
  services: value => value?.length ? '这' + '一两三四五六'[value.length - 1] + '样，记下了。' : '那就都看看。',
};

function reply(index) {
  if (index < 1) return '';
  const { key } = QUESTIONS[index - 1];
  const { swapped, added } = changeAt(answers, key, index);
  const moves = [swapped.length ? '换上' + swapped.join('和') : '', added.length ? (index > 1 ? '再放上' : '先放上') + added.join('和') : ''].filter(Boolean);
  return heard[key](answers[key]) + (moves.length ? moves.join('，') + '。' : '');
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
    lay(table, tableAt(answers, index), { whole: lookFor(answers.occasion, answers.gender, answers.style).items });
  }
  const heading = el('h1', { className: 'ask', id: 'ask', tabIndex: -1, textContent: question.ask });
  const body = el('div', { className: 'options ' + question.type + ' ' + question.key });
  const next = (value, event) => { answers[question.key] = value; show(index + 1, event && middle(event.currentTarget)); };
  const foot = el('div', { className: 'foot' });
  const back = el('button', { type: 'button', className: 'text-button', textContent: index ? '上一句' : '回到开头', onclick: () => index ? show(index - 1) : restart() });
  const skip = el('button', { type: 'button', className: 'text-button', textContent: '跳过', onclick: event => next(undefined, event) });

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
      if (answers[question.key] === value) button.setAttribute('aria-current', 'true');
      if (value === 'travel') body.append(pair);
      (!index && value.startsWith('travel') ? pair : body).append(button);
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
    el('p', { className: 'said', textContent: said || '一共 8 句，边答边往桌上放衣服。' }),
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

function finish() {
  stage.dataset.mode = 'card';
  paint('#FFFFFF', '#17150F');
  table.replaceChildren();
  const view = { ...answers, occasion: answers.occasion || 'other' };
  const holder = el('div', { className: 'holder' });
  const plan = planFor(answers.services);
  const guide = el('div', { className: 'guide' });
  // 换了场合，卡片和推荐的人一起换；没有对应的人就不推荐。
  const draw = () => {
    holder.replaceChildren(flyer(cardFor(view)));
    for (const button of others.children) button.setAttribute('aria-pressed', String(button.dataset.id === view.occasion));
    const { scene } = placeFor(view.occasion);
    const people = scene ? seedStylists.filter(person => person.sceneIds.includes(scene)) : [];
    guide.replaceChildren(...(people.length ? [
      el('p', {}, '这个场合可以找' + people.map(person => person.name).join('、') + '。'),
      el('button', { type: 'button', className: 'text-button', textContent: '看看这 ' + people.length + ' 位', onclick: () => {
        showPeople(scene);
        $('who').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
        $('q-who').focus({ preventScroll: true });
      } })] : []));
  };
  const others = el('div', { className: 'pick' });
  others.setAttribute('role', 'group');
  others.setAttribute('aria-label', '换个场合看看');
  for (const item of PLACES.filter(entry => entry.id !== 'other')) {
    const button = el('button', { type: 'button', textContent: item.short, onclick: () => { view.occasion = item.id; draw(); live.textContent = '换成' + item.label + '的搭配。'; } });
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
    guide,
    el('p', { className: 'small switch-title', textContent: '换个场合看看' }), others,
    el('p', { className: 'small basis', textContent: '衣服按场合、男女装和风格搭，建议再看身高和预算。年龄、体重不影响卡片。' }),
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

  // 价目用共用照片的小图（plans/，宽 600）：一件外套、一整套、同一位客人的两套。
  const shots = { focus: [['commute', '男']], full: [['date', '女']], image: [['daily', '女'], ['commute', '女']] };
  $('plans').append(...PLANS.map(plan => el('div', { className: 'plan ' + plan.id },
    el('p', { className: 'sum' }, el('b', { textContent: yuan(plan.hours) }), el('span', { textContent: ' 元 / ' + plan.hours + ' 小时' })),
    el('div', { className: 'shots' }, ...shots[plan.id].map(([occasion, gender]) => {
      const photo = pickPhoto(occasion, gender);
      const alt = plan.id === 'focus' ? '平铺的' + photo.items[0] : photo.alt;
      return el('span', {}, el('img', { src: new URL('./plans/' + photo.id + '.webp', import.meta.url).href, alt, loading: 'lazy', decoding: 'async', width: 600, height: 800 }));
    })),
    el('div', { className: 'plan-text' }, el('h3', { textContent: plan.title }), el('p', { textContent: plan.text })))));
  $('plan-note').textContent = PLAN_NOTE + '照片由 AI 生成，只作示意。';

  const steps = ['选场合，填几句。不想说的空着。', '在约好的商场见，再问问平时怎么穿。', '发型给建议，衣服鞋子进店试。买不买你定。', '颜色、版型、搭配都写下来，以后也用得上。'];
  $('steps').append(...SERVICE_STEPS.map((item, index) => el('li', {}, el('h3', { textContent: item.title }), el('p', { textContent: steps[index] }))));

  for (const scene of [{ id: '', label: '全部' }, ...SCENES]) {
    const button = el('button', { type: 'button', textContent: scene.label, onclick: () => showPeople(scene.id) });
    button.dataset.id = scene.id;
    $('filters').append(button);
  }
  showPeople('');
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
        el('dl', {}, ...[['拿手', person.styles], ['常去', person.area], ['语言', person.languages], ['商品预算', person.budget]].flatMap(([key, value]) => [el('dt', { textContent: key }), el('dd', { textContent: value })]))));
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
  $('count').textContent = scene ? '这个场合有 ' + shown.length + ' 位。' : '一共 ' + shown.length + ' 位，像哪句点哪句。';
  for (const button of $('filters').children) button.setAttribute('aria-pressed', String(button.dataset.id === scene));
}

fillAnswers();
showHello(0);
playHello(2);
addEventListener('pointerdown', stopHello, { once: true });
addEventListener('keydown', stopHello, { once: true });
$('start').onclick = () => show(0);
$('again').onclick = () => show(0);
$('other-gender').onclick = () => { stopHello(); showHello(hello, null, helloGender === '女' ? '男' : '女'); };
$('swap').onclick = () => { stopHello(); showHello(hello + 1, middle($('swap'))); };
