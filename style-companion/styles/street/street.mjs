import { patch, thing } from './patches.mjs';
import {
  HEIGHT,
  WEIGHT,
  rangeHint,
  cardStep,
  personalLine,
  suggestPlan,
  suggestStylist,
} from './card.mjs';
import { CONFIG, seedStylists } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  OCCASIONS,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOODS_BUDGETS,
} from '../../service-content.mjs';

const $ = (selector) => document.querySelector(selector);
const money = (hours) => '¥' + price(hours, CONFIG).paid / 100;
const scenes = OCCASIONS.filter((o) =>
  ['daily', 'commute', 'travel', 'newyear', 'date'].includes(o.id),
).map((o) => (o.id === 'commute' ? { ...o, label: '通勤' } : o));

$('.hourly').textContent = money(1);
const toggle = $('.ticker button');
toggle.addEventListener('click', () => {
  const stopped = $('.ticker').classList.toggle('paused');
  toggle.textContent = stopped ? '▶' : 'Ⅱ';
  toggle.setAttribute('aria-label', stopped ? '播放商圈字带' : '暂停商圈字带');
});
const band = '<span>' + CONFIG.areas.map((area) => area + ' <i>✳</i> ').join('') + '</span>';
$('.ticker div').innerHTML = band.repeat(4);

// 从头到脚：按身体的顺序往下排
const body = [
  ['analysis', '全身'],
  ['hair', '头'],
  ['accessories', '颈'],
  ['outfit', '身'],
  ['bags', '手'],
  ['shoes', '脚'],
];
$('#services').innerHTML = body
  .map(([id, part]) => {
    const { label, desc } = SERVICES.find((s) => s.id === id);
    return `<li><b class="part${part.length > 1 ? ' two' : ''}" aria-hidden="true">${part}</b><div><h3>${label}</h3><p>${desc}</p></div>${patch(id)}</li>`;
  })
  .join('');

$('#plans').innerHTML = PLANS.map(
  ({ hours, title, text }) =>
    `<li class="ticket"><div class="stub"><b>${hours}</b><span>小时</span></div><div class="ticket-main"><h3>${title}</h3><p>${text}</p></div><strong class="ticket-price">${money(hours)}</strong></li>`,
).join('');
$('#plan-note').textContent = PLAN_NOTE;
$('#steps').innerHTML = SERVICE_STEPS.map(
  ({ title, text }, i) =>
    `<li><b aria-hidden="true">${i + 1}</b><h3>${title}</h3><p>${text}</p></li>`,
).join('');

// 每位一句“适合谁”，从各自的自我介绍里提出来；look 是三种贴纸版式。
const crewTags = {
  s1: { who: '刚上班', tone: '#c3ff29', look: 'flat' },
  s2: { who: '出门玩几天', tone: '#80caff', look: 'tag' },
  s3: { who: '想试复古', tone: '#ff9976', look: 'dark' },
  s4: { who: '换季没头绪', tone: '#d9c6ff', look: 'flat' },
  s5: { who: '要行足一日', tone: '#ffd541', look: 'dark' },
  s6: { who: '衣服有闲置', tone: '#ffaddd', look: 'flat' },
  s7: { who: '预算不多', tone: '#89ead2', look: 'tag' },
  s8: { who: '不爱逛街', tone: '#b4c8fc', look: 'dark' },
};
$('#filters').innerHTML = [{ scene: '', label: '全部' }, ...scenes]
  .map(({ scene, label }) => `<button type="button" data-scene="${scene}">${label}</button>`)
  .join('');
function filter(scene) {
  for (const button of $('#filters').children)
    button.setAttribute('aria-pressed', button.dataset.scene === scene);
  const crew = seedStylists.filter((s) => !scene || s.sceneIds.includes(scene));
  $('#crew-count').textContent = scene
    ? `${scenes.find((o) => o.scene === scene).label}可以找这 ${crew.length} 位`
    : `一共 ${crew.length} 位，看哪句说的是你`;
  $('#stylists').innerHTML =
    crew
      .map((person) => {
        const { who, tone, look } = crewTags[person.id];
        const occasion = scenes.find((o) => o.scene === (scene || person.sceneIds[0]));
        return `<li class="stylist ${look}" style="--tone:${tone}">
      <h3><small>适合</small>${who}</h3>${thing(person.id)}
      <p class="bio">${person.bio}</p>
      <p class="who"><b>${person.name}</b><span>${person.styles}</span></p>
      <p class="facts"><span>${person.area}</span> · <span>${person.languages}</span><br>商品预算 ${person.budget}</p>
      <a href="#lab" data-id="${occasion.id}" data-person="${person.id}">找${person.name}试搭${occasion.label} <span aria-hidden="true">↘</span></a>
    </li>`;
      })
      .join('') +
    (scene
      ? '<li class="unsure"><p>唔知<br>拣边个？</p><a href="#lab">先试搭一套 <span aria-hidden="true">↘</span></a></li>'
      : '');
}
filter('');
$('#filters').addEventListener('click', (event) => {
  if (event.target.matches('button')) filter(event.target.dataset.scene);
});

const form = $('#profile');
const choice = (title, name, options, { multiple = false, big = '' } = {}) =>
  `<fieldset class="${big}" data-field="${name}"><legend>${title}</legend><div class="chips">${options
    .map(
      (o) =>
        `<label><input type="${multiple ? 'checkbox' : 'radio'}" name="${name}" value="${o.id || o}"><span>${o.label || o}</span></label>`,
    )
    .join('')}</div></fieldset>`;
const measure = (name, { min, max, unit, name: label }, note) =>
  `<div class="measure"><label for="${name}">${label}</label><div><input id="${name}" name="${name}" type="number" inputmode="decimal" min="${min}" max="${max}" step="any" placeholder="${min}–${max}" aria-describedby="${name}-hint"><span aria-hidden="true">${unit}</span></div><p id="${name}-hint" data-note="${note}">${note}</p></div>`;
$('#fields').innerHTML =
  choice('去哪儿？', 'occasion', scenes, { big: 'big' }) +
  choice('谁穿？', 'gender', GENDERS, { big: 'big who' }) +
  '<fieldset class="big" data-field="pick" hidden><legend>想看哪一套？</legend><div class="chips"></div></fieldset>' +
  '<p class="more"><b>再讲多啲</b>下面都可以空着</p>' +
  '<div class="measures">' +
  measure('height', HEIGHT, '会改卡片上的长短建议') +
  measure('weight', WEIGHT, '只给搭配师选尺码用') +
  '</div>' +
  choice('年龄段', 'age', AGE_RANGES) +
  choice('想做什么？可以多选', 'services', SERVICES, { multiple: true }) +
  choice('喜欢的风格', 'style', STYLES) +
  choice('买衣服的预算，不含服务费', 'budget', GOODS_BUDGETS);

// 照片是全站共用的，可能还没放进来；没有就用占位，不影响其他部分。
const shared = await import('../../outfit-photos.mjs').catch(() => null);
const root = new URL('../../', import.meta.url);
const photoOf = (id) => shared?.OUTFIT_PHOTOS.find((p) => p.id === id);
const missing = (text) =>
  `<span class="no-photo"><img src="kick.svg" alt="" width="680" height="560"><b>${text}</b></span>`;
function picture(id, { thumb = false } = {}) {
  const photo = photoOf(id);
  const text = thumb ? '' : '搭配图准备中';
  return `<span class="photo">${
    photo
      ? `<img data-photo src="${new URL(photo.src, root)}" width="900" height="1200" alt="${thumb ? '' : photo.alt}">`
      : missing(text)
  }</span>`;
}
document.addEventListener(
  'error',
  (event) => {
    if (event.target.matches?.('img[data-photo]'))
      event.target.outerHTML = missing(event.target.alt ? '图没加载出来' : '');
  },
  true,
);

const card = $('#look-card');
const values = () => {
  const data = new FormData(form);
  return { ...Object.fromEntries(data), services: data.getAll('services') };
};
const labelOf = (id) => scenes.find((o) => o.id === id)?.label;
const buttons = (name, options) =>
  `<div class="card-picks">${options
    .map((o) => `<button type="button" data-set="${name}" data-value="${o.id || o}">${o.label || o}</button>`)
    .join('')}</div>`;
// “其他”不替客人决定：两套都摆出来，按衣服的名字挑。
const outfitsFor = (occasion) =>
  ['f', 'm'].map((cut, i) => ({
    cut,
    id: `${occasion}-${cut}`,
    title: photoOf(`${occasion}-${cut}`)?.title || ['第一套', '第二套'][i],
  }));

const bottomOf = (photo) => photo && (/裙/.test(photo.items.join('')) ? 'skirt' : 'trousers');

function lookCard(state, data) {
  const photo = photoOf(state.id);
  const own = personalLine({ ...data, cut: state.cut, bottom: bottomOf(photo) });
  const lines = (photo?.lines || []).slice(0, own ? 2 : 3);
  const basis = [data.height && !rangeHint(data.height, HEIGHT) && `${Number(data.height)} cm`, data.age]
    .filter(Boolean)
    .join(' · ');
  return `<div class="card-top"><h3>${photo?.title || labelOf(data.occasion) + '这套'}</h3><small>${labelOf(data.occasion)}</small></div>
    <div class="card-main">${picture(state.id)}${
      photo
        ? `<ul class="colors" aria-label="这套的三个颜色">${photo.colors
            .slice(0, 3)
            .map(({ label, hex }) => `<li><i style="background:${hex}"></i>${label}</li>`)
            .join('')}</ul>`
        : ''
    }</div>
    <div class="lines">${lines.map((line) => `<p>${line}</p>`).join('')}${
      own ? `<p class="own"><small>按你填的 ${basis}</small><mark>${own}</mark></p>` : ''
    }${photo || own ? '' : '<p>颜色和单品，见面陪你一件件挑</p>'}</div>`;
}
const cards = {
  start: () =>
    `<div class="card-ask"><h3>点两下，<br>出你的卡。</h3><div class="fan" aria-hidden="true">${['commute-m', 'date-f', 'travel-m']
      .map((id) => picture(id, { thumb: true }))
      .join('')}</div><p>先选去哪儿，再选谁穿。</p></div>`,
  who: (state, data) =>
    `<div class="card-ask"><h3>${labelOf(data.occasion)}，<br>谁穿？</h3><p>选了才知道给你看哪一套</p>${buttons('gender', GENDERS)}</div>`,
  pick: (state, data) =>
    `<div class="card-ask"><h3>两套都行，<br>你挑。</h3><div class="duo">${outfitsFor(data.occasion)
      .map(
        ({ cut, id, title }) =>
          `<button type="button" data-set="pick" data-value="${cut}">${picture(id, { thumb: true })}<b>${title}</b></button>`,
      )
      .join('')}</div></div>`,
  look: lookCard,
};
const prompts = {
  start: '先选去哪儿',
  who: '再选谁穿',
  pick: '挑一套来看',
};
let wanted = '';
let shown;
function refresh() {
  const data = values();
  const other = data.gender === '其他' && data.occasion;
  const pickField = form.querySelector('[data-field="pick"]');
  pickField.hidden = !other;
  if (other && pickField.dataset.for !== data.occasion) {
    pickField.dataset.for = data.occasion;
    pickField.querySelector('.chips').innerHTML = outfitsFor(data.occasion)
      .map(
        ({ cut, title }) =>
          `<label><input type="radio" name="pick" value="${cut}" ${cut === data.pick ? 'checked' : ''}><span>${title}</span></label>`,
      )
      .join('');
  }
  const state = cardStep(data);
  const markup = cards[state.step](state, data);
  if (shown !== markup) {
    card.innerHTML = markup;
    card.dataset.step = state.step;
    shown = markup;
  }
  const mini = state.step === 'look' ? state.id : '';
  if ($('#mini').dataset.id !== mini) {
    $('#mini').dataset.id = mini;
    $('#mini').innerHTML = mini ? picture(mini, { thumb: true }) : patch('outfit');
  }
  const own = state.step === 'look' && personalLine({ ...data, cut: state.cut, bottom: bottomOf(photoOf(state.id)) });
  const message = prompts[state.step] || `${labelOf(data.occasion)}这套出好了${own ? '：' + own : ''}`;
  if ($('#feedback').textContent !== message) $('#feedback').textContent = message;

  const plan = suggestPlan(data.services, PLANS);
  const scene = scenes.find((o) => o.id === data.occasion)?.scene;
  const person = scene && suggestStylist(seedStylists, { ...data, scene, wanted });
  $('#suggest').innerHTML =
    `<li><b>${plan.hours} 小时 ${money(plan.hours)}</b><span>${plan.title}</span></li>` +
    (person ? `<li><b>可以找${person.name}</b><span>适合${crewTags[person.id].who}</span></li>` : '');
}
function checkRange(input) {
  const rule = input.name === 'height' ? HEIGHT : WEIGHT;
  const hint = input.validity.badInput ? `${rule.name}只填数字` : rangeHint(input.value, rule);
  const note = $(`#${input.name}-hint`);
  note.textContent = hint || note.dataset.note;
  input.setAttribute('aria-invalid', Boolean(hint));
  return !hint;
}
const numbers = [...form.querySelectorAll('input[type="number"]')];
refresh();
form.addEventListener('input', refresh);
// 打字途中不报错，离开输入框再提示；已经报错的，改对了马上消。
form.addEventListener('change', (e) => e.target.type === 'number' && checkRange(e.target));
form.addEventListener(
  'input',
  (e) => e.target.getAttribute('aria-invalid') === 'true' && checkRange(e.target),
);
function set(name, value) {
  form.elements[name].value = value;
  refresh();
}
card.addEventListener('click', (e) => {
  const button = e.target.closest('[data-set]');
  if (!button) return;
  set(button.dataset.set, button.dataset.value);
  card.focus({ preventScroll: true });
});
$('#stylists').addEventListener('click', (e) => {
  const link = e.target.closest('[data-id]');
  if (!link) return;
  wanted = link.dataset.person;
  set('occasion', link.dataset.id);
});
const showCard = () => {
  card.focus({ preventScroll: true });
  card.scrollIntoView({ block: 'center' });
};
$('#see-card').addEventListener('click', showCard);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const wrong = numbers.filter((input) => !checkRange(input))[0];
  if (wrong) wrong.focus();
  else showCard();
});
