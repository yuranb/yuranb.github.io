import { CONFIG, seedStylists, SCENES } from '../../config.mjs';
import { price } from '../../rules.mjs';
import {
  SERVICES, PLANS, PLAN_NOTE, SERVICE_STEPS, OCCASIONS,
  GENDERS, AGE_RANGES, STYLES, GOODS_BUDGETS,
} from '../../service-content.mjs';
import { illustration, serviceIcon } from './wardrobe.mjs';

const find = selector => document.querySelector(selector);
const total = hours => '¥' + price(hours, CONFIG).paid / 100;
find('.hourly').textContent = total(1);
find('#menu').innerHTML = SERVICES.map(({label, desc, id}) => `
  <article>${serviceIcon(id)}<h3>${label}</h3><p>${desc}</p></article>`).join('');
find('#tickets').innerHTML = PLANS.map(({hours, title, text}) => `
  <article><div><b>${hours} 小时</b><strong>${total(hours)}</strong></div>
    <h3>${title}</h3><p>${text}</p></article>`).join('');
find('#note').textContent = PLAN_NOTE;
find('#steps').innerHTML = SERVICE_STEPS.map(({title,text}, i) => `
  <li><b>0${i+1}</b><h3>${title}</h3><p>${text}</p></li>`).join('');

const photos = ['tailor', 'casual', 'retro', 'atelier', 'knit', 'earth', 'shirt', 'denim'];
const fit = {
  s1:'刚上班，想配齐第一套通勤装', s2:'出门几天，想少带衣服多换花样',
  s3:'喜欢复古，怕穿得像戏服', s4:'换季添衣，想先搭好衣柜里的旧款',
  s5:'走一整天，想把鞋和裤子搭舒服', s6:'买了没穿过的单品，想把它穿出门',
  s7:'预算有限，想先买对基本款', s8:'嫌逛街麻烦，想省心穿得舒服',
};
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
  find('#stylists').innerHTML = seedStylists.map((person,i) => {
    if (scene && !person.sceneIds.includes(scene)) return '';
    return `<article>
      <div class="still"><img src="../../assets/swatch-${photos[i]}.webp" alt="" width="800" height="1000">
        <b>${person.name}</b></div>
      <h3>${fit[person.id] ?? person.bio}</h3>
      <div class="meta">${person.area}　·　${person.styles}<br>${person.languages}</div>
    </article>`;
  }).join('');
}
for (const {id,label} of [{id:'', label:'全部'}, ...SCENES]) {
  const button = document.createElement('button');
  button.textContent = label;
  button.value = id;
  button.addEventListener('click', () => showPeople(id));
  find('#filters').append(button);
}
showPeople('');

const form = find('form');
function options(name, title, list, multiple = false) {
  return `<fieldset><legend>${title}</legend><div>${list.map(({id,label}, i) => `
    <label><input type="${multiple ? 'checkbox' : 'radio'}" name="${name}" value="${id}"
      ${!multiple && i === 0 ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div></fieldset>`;
}
find('#choices').innerHTML =
  options('occasion','穿去哪里？', OCCASIONS) +
  options('services','想做什么？（可多选）', SERVICES, true) +
  options('gender','性别', GENDERS.map(label => ({label, id:label})));
function select(name, label, list) {
  return `<label>${label}<select name="${name}"><option value="">暂不选</option>
    ${list.map(value => `<option>${value}</option>`).join('')}</select></label>`;
}
function measure(name, label) {
  return `<label>${label}<input name="${name}" type="number" inputmode="decimal"
    min="1" step="any" placeholder="选填"></label>`;
}
find('#fields').innerHTML =
  select('age','年龄段',AGE_RANGES) + select('style','喜欢的风格',STYLES) +
  measure('height','身高（cm）') + measure('weight','体重（kg）') +
  select('budget','商品预算（不含服务费）', GOODS_BUDGETS);

// Only fixed menu choices go into the artwork. Body measurements stay in their fields.
const advice = {
  analysis:'试衣时，先把主色放到脸旁看。',
  hair:'先看自然发流，再定刘海长度。',
  outfit:'试上衣时，换两种下摆长度看看。',
  shoes:'穿着新鞋走两圈，再定裤脚长度。',
  bags:'带上常用物件，试试包的容量。',
  accessories:'先试一件小配饰，远看整体。',
};
const preview = document.createElement('output');
preview.className = 'preview';
find('#choices').after(preview);
const card = find('#image-card');
function render() {
  const data = new FormData(form);
  const occasion = OCCASIONS.find(o => o.id === data.get('occasion'));
  const gender = data.get('gender');
  const { colors, outfit, shoes, drawing } = illustration(occasion.id, gender, data.get('style'));
  const selected = data.getAll('services');
  preview.textContent = occasion.label + ' · ' + gender + '　' + outfit;
  const tip = data.get('budget') === GOODS_BUDGETS[0] ? '先用衣柜里的单品，只添一件。'
    : advice[selected.at(-1)] || '先试整套，喜欢哪件再买哪件。';
  card.innerHTML = `
    <div class="headline"><strong>搭伴</strong> 形象卡 · ${occasion.label} / ${gender}</div>
    ${drawing}
    <div class="palette" aria-label="推荐配色">${colors.map(color => `<i style="background:${color}"></i>`).join('')}</div>
    <div class="lines"><p>${outfit}</p><p>${shoes}</p><p>${tip}</p></div>
    <div class="imprint">搭配示意图 · 见面后再按试穿效果调整</div>`;
}
form.addEventListener('input', event => {
  if (event.target.type !== 'number') render();
});
form.addEventListener('reset', () => queueMicrotask(render));
form.addEventListener('submit', event => {
  event.preventDefault();
  render();
  card.focus({preventScroll:true});
  card.scrollIntoView({block:'center'});
});
render();
