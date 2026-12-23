import { CONFIG, seedStylists, SCENES } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  SERVICES, PLANS, PLAN_NOTE, SERVICE_STEPS, OCCASIONS,
  GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS,
} from '../../service-content.mjs';
import { RANGES, readMeasure, photoOccasion, cardLines, memoRows } from './card.mjs';

const find = selector => document.querySelector(selector);
const total = hours => '¥' + price(hours, CONFIG).paid / 100;

/* 第一场：霓虹招牌 */
const signs = { analysis:'形象', hair:'发型', outfit:'衣衫', shoes:'鞋履', bags:'包帽', accessories:'配饰' };
find('.hourly').textContent = total(1);
find('#menu').innerHTML = SERVICES.map(({label, desc, id}) => `
  <article><div class="sign" aria-hidden="true"><b>${signs[id]}</b></div>
    <div><h3>${label}</h3><p>${desc}</p></div></article>`).join('');

/* 第二场：戏票与菲林 */
find('#tickets').innerHTML = PLANS.map(({hours, title, text}) => `
  <article><div class="stub"><b>${hours}</b>小时</div>
    <div class="deal"><strong>${total(hours)}</strong><h3>${title}</h3><p>${text}</p></div></article>`).join('');
find('#note').textContent = PLAN_NOTE;
find('#steps').innerHTML = SERVICE_STEPS.map(({title,text}, i) => `
  <li><b aria-hidden="true">${'一二三四'[i]}</b><h3>${title}</h3><p>${text}</p></li>`).join('');

/* 第三场：八张小海报。片名就是“适合谁”。 */
const posters = {
  s1:['新人上班', '刚上班，想配齐第一套通勤装', 'swatch-tailor'],
  s2:['轻装远行', '出门几天，想少带衣服多换花样', 'swatch-casual'],
  s3:['复古有度', '喜欢复古，怕穿得像戏服', 'swatch-retro'],
  s4:['换季不慌', '换季添衣，想先搭好衣柜里的旧款', 'swatch-atelier'],
  s5:['行足一日', '走一整天，想把鞋和裤子搭舒服', 'look-travel'],
  s6:['压箱翻身', '买了没穿过的单品，想把它穿出门', 'swatch-earth'],
  s7:['精打细算', '预算有限，想先买对基本款', 'swatch-shirt'],
  s8:['省心省力', '嫌逛街麻烦，想省心穿得舒服', 'swatch-denim'],
};
const form = find('#answers');
const shortcut = find('#try-scene');
function showPeople(scene) {
  shortcut.hidden = !scene;
  if (scene) {
    const occasion = OCCASIONS.find(item => item.scene === scene);
    shortcut.textContent = '试试' + occasion.label + '搭配 ↓';
    shortcut.onclick = () => {
      form.elements.occasion.value = occasion.id;
      render();
    };
  }
  for (const button of find('#filters').children) {
    button.setAttribute('aria-pressed', String(button.value === scene));
  }
  const people = seedStylists.filter(person => !scene || person.sceneIds.includes(scene));
  find('#stylists').innerHTML = people.map(person => {
    const [title, who, image] = posters[person.id] ?? ['', person.bio, 'swatch-shirt'];
    return `<article class="poster ${person.id}">
      <img src="../../assets/${image}.webp" alt="" width="800" height="1000" loading="lazy">
      <h3><span>${title}</span></h3>
      <div class="billing">
        <p class="who"><small>适合</small>${who}</p>
        <p class="meta"><b>搭配师 ${person.name}</b>${person.area} · ${person.styles}<br>${person.languages}</p>
      </div>
    </article>`;
  }).join('');
  find('#count').textContent = `共 ${people.length} 位搭配师`;
}
for (const {id,label} of [{id:'', label:'全部'}, ...SCENES]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.value = id;
  button.addEventListener('click', () => showPeople(id));
  find('#filters').append(button);
}

/* 第四场：选两样就出图 */
const short = { commute:'通勤', wedding:'婚礼' };
const brush = ({id,label}) => short[id] ?? label;
function options(name, title, list, type = 'radio') {
  return `<fieldset class="${name === 'services' ? 'focus' : name}"><legend>${title}</legend><div>${list.map(({id,label}) => `
    <label><input type="${type}" name="${name}" value="${id}"><span>${label}</span></label>`).join('')}</div></fieldset>`;
}
find('#ask').innerHTML =
  options('occasion','穿去哪里？', OCCASIONS.map(o => ({id:o.id, label:brush(o)}))) +
  options('gender','性别', GENDERS.map(label => ({label, id:label}))) +
  '<div id="versions" hidden></div>';
function select(name, label, list) {
  return `<label>${label}<select name="${name}"><option value="">暂不选</option>
    ${list.map(value => `<option>${value}</option>`).join('')}</select></label>`;
}
function measure(name) {
  const { label, unit, min, max } = RANGES[name];
  return `<label>${label}（${unit}）<input name="${name}" type="number" inputmode="decimal" min="${min}" max="${max}"
    step="any" placeholder="${min}–${max}" aria-describedby="${name}-tip"><small id="${name}-tip" aria-live="polite"></small></label>`;
}
find('#fields').innerHTML =
  measure('height') + measure('weight') +
  select('age','年龄段',AGE_RANGES) + select('style','喜欢的风格',STYLES) +
  select('budget','商品预算（不含服务费）', GOODS_BUDGETS) +
  options('services','想重点看什么？（可多选）', SERVICES, 'checkbox');

// 照片由全站共用模块提供。还没到位时，卡片照样能用，只留一张待补的画面。
let shoot = null;
const shootUrl = new URL('../../outfit-photos.mjs', import.meta.url);
const photoFor = (occasion, gender) => shoot?.pickPhoto(photoOccasion(occasion), gender) ?? null;

const card = find('#image-card');
let picture = null;
const tips = { height:'用来定裤长、裙长', weight:'只供搭配师选尺码，不作评价' };
function readForm() {
  const data = new FormData(form);
  const measures = {};
  for (const name of ['height','weight']) {
    const input = form.elements[name];
    const result = readMeasure(name, input.value, input.validity.badInput);
    const tip = find(`#${name}-tip`);
    const text = result?.error ?? tips[name];
    if (tip.textContent !== text) tip.textContent = text;
    tip.classList.toggle('wrong', Boolean(result?.error));
    input.setAttribute('aria-invalid', String(Boolean(result?.error)));
    measures[name] = result?.value ?? null;
  }
  return {
    ...measures,
    occasion: OCCASIONS.find(o => o.id === data.get('occasion')),
    identity: data.get('gender'),
    version: data.get('version'),
    age: data.get('age'), style: data.get('style'), budget: data.get('budget'),
    services: data.getAll('services').map(id => SERVICES.find(s => s.id === id).label),
  };
}

// 选“其他”时不替客人决定，两套都摆出来让客人自己挑。
let versionsFor = '';
function showVersions({ occasion, identity }) {
  const box = find('#versions');
  const key = identity === '其他' && occasion ? occasion.id + Boolean(shoot) : '';
  if (key === versionsFor) return;
  versionsFor = key;
  const chosen = form.elements.version?.value;
  box.hidden = !key;
  box.innerHTML = key && `<fieldset class="version"><legend>想看哪一套？</legend><div>${['f','m'].map((v,i) => {
    const photo = photoFor(occasion.id, v);
    return `<label><input type="radio" name="version" value="${v}" ${v === chosen ? 'checked' : ''}><span>${photo
      ? `<img src="${new URL(photo.src, shootUrl)}" alt="" width="900" height="1200">` : ''}<b>${photo?.title ?? '第' + '一二'[i] + '套'}</b></span></label>`;
  }).join('')}</div></fieldset>`;
  for (const image of box.querySelectorAll('img')) image.onerror = () => image.remove();
}

function emptyCard(message) {
  card.className = 'blank';
  card.innerHTML = `<div class="marquee"><strong aria-hidden="true">你做主角</strong><p>${message}</p></div>`;
}
function render() {
  const answers = readForm();
  showVersions(answers);
  const { occasion, identity } = answers;
  const version = form.elements.version?.value;
  const gender = { 女:'f', 男:'m' }[identity] ?? version;
  const memo = find('#memo');
  const missing = !occasion ? '先选场合' : !identity ? '再选性别' : !gender ? '两套里挑一套' : '';
  if (missing) {
    emptyCard(missing + '，这里就出图。');
    memo.hidden = true;
    find('#echo').hidden = true;
    return missing;
  }
  const photo = photoFor(occasion.id, gender);
  const lines = cardLines({ ...answers, occasion: occasion.id, gender, photo });
  const borrowed = photoOccasion(occasion.id) !== occasion.id;
  const source = OCCASIONS.find(o => o.id === photoOccasion(occasion.id));
  card.className = '';
  card.innerHTML = `
    <div class="headline"><strong>搭伴</strong><span>形象卡 · ${occasion.label} · ${identity}</span></div>
    <div class="spread">
      <figure><div class="waiting"><b aria-hidden="true">你做主角</b><span>照片冲印中，先看文字</span></div></figure>
      <div class="side"><b aria-hidden="true">${brush(occasion)}</b>
        <ul aria-label="三个颜色">${(photo?.colors ?? []).slice(0,3).map(({hex,label}) => `<li><i style="background:${hex}"></i>${label}</li>`).join('')}</ul></div>
    </div>
    <div class="lines">${lines.map(line => `<p>${line}</p>`).join('')}</div>
    <div class="imprint">${borrowed ? `借“${source.label}”这套作参考 · ` : ''}AI 示意图，见面后按试穿调整</div>`;
  if (photo) {
    const src = new URL(photo.src, shootUrl).href;
    if (picture?.src !== src) {
      picture = new Image(900, 1200);
      picture.alt = photo.alt;
      picture.onerror = event => event.target.remove();
      picture.src = src;
    }
    // 改身高、年龄时沿用同一张图，不闪；加载失败的图不再放回去。
    if (!picture.complete || picture.naturalWidth) find('#image-card figure').append(picture);
  }
  const rows = memoRows(answers);
  memo.hidden = !rows.length;
  memo.innerHTML = `<b>给搭配师的便条</b><dl>${rows.map(([k,v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const echo = find('#echo');
  const personal = answers.height || answers.age || answers.style;
  echo.hidden = !personal;
  echo.textContent = '卡片已改：' + lines.slice(answers.style ? 1 : 2).join('');
  return '';
}

const status = find('#status');
form.addEventListener('input', event => {
  const missing = render();
  if (['occasion','gender','version'].includes(event.target.name)) {
    status.textContent = missing ? missing + '。' : '形象卡已更新。' + find('.lines').textContent;
  }
});
form.addEventListener('reset', () => queueMicrotask(() => { render(); status.textContent = '已清空。'; }));
form.addEventListener('submit', event => {
  event.preventDefault();
  const missing = render();
  const wrong = form.querySelector('[aria-invalid=true]');
  if (missing) {
    status.textContent = missing + '。';
    const group = form.querySelector(`.${missing.includes('场合') ? 'occasion' : missing.includes('性别') ? 'gender' : 'version'}`);
    group.querySelector('input').focus({ preventScroll:true });
    group.scrollIntoView({ block:'center' });
  } else if (wrong) {
    wrong.focus();
  } else {
    card.focus({ preventScroll:true });
    card.scrollIntoView({ block:'nearest' });
  }
});
showPeople('');
render();
import(shootUrl).then(module => { shoot = module; render(); }).catch(() => {});
