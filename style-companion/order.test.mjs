import test from 'node:test';
import assert from 'node:assert/strict';
import { hasImagePlan, exampleSheet, exampleImagePlan, renderSheet, validateDelivery, validateImagePlan, sheetFields, outfitPhotos } from './brief.mjs';
import { PLANS, SERVICES, planFor, planTitle } from './service-content.mjs';
import { CONFIG } from './config.mjs';
import { freshState, loadStateInfo, serializeState } from './store.mjs';
import { book, transition } from './rules.mjs';
import { orderCard } from './orders.mjs';
import { renderInvitationCard } from './looks.mjs';
import { applyPlan, clearBookingDraft, detail, followHours, stickyStep } from './detail.mjs';

const IMAGE = PLANS.find(plan => plan.hours === 3);
const brief = (patch = {}) => ({
  occasion: 'commute', services: IMAGE.services, gender: '女', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '', ...patch,
});
function booking({ hours = 3, start = 10, ...patch } = {}) {
  const state = freshState();
  return { id: 'test', ...book({
    city: '广州', stylistId: 's1', date: '2099-01-01', start, hours, adult: true,
    mall: CONFIG.malls.find(mall => mall.area === state.stylists[0].area).name, brief: brief(patch),
  }, state.stylists[0], [], state.config, '2020-01-01', 0) };
}
const serve = order => transition(transition(order, 'accept', 'stylist', 1), 'checkin', 'stylist', 2);
function filled(patch) {
  const order = serve(booking(patch));
  const sheet = exampleSheet(order.brief);
  return { ...order, sheet, imagePlan: exampleImagePlan(order.brief, sheet.look) };
}
const load = order => loadStateInfo(JSON.stringify({ ...freshState(), orders: [order] }));

test('a 3 hour analysis order cannot end until colors, cut and a different second look are filled', () => {
  const order = filled();
  assert.equal(hasImagePlan(order), true);
  assert.equal(transition(order, 'end', 'stylist', 3).status, '待确认');
  for (const [key, label] of [['colors', '适合的颜色'], ['cut', '适合的版型'], ['secondLook', '第二套搭配']]) {
    const imagePlan = { ...order.imagePlan };
    delete imagePlan[key];
    assert.throws(() => transition({ ...order, imagePlan }, 'end', 'stylist', 3), error => {
      assert.match(error.message, new RegExp(label));
      assert.deepEqual(error.missing.map(gap => gap.id), [key]);
      assert.equal(error.field, key);
      return true;
    });
  }
  assert.throws(() => validateDelivery({ ...order, imagePlan: { ...order.imagePlan, secondLook: order.sheet.look } }), /和第一套一样/);
  const empty = { ...order, sheet: undefined, imagePlan: undefined };
  assert.throws(() => validateDelivery(empty), error => error.field === 'colors'
    && /颜色.*版型.*搭配图.*一句话.*第二套/.test(error.message));
});

test('1 and 2 hour orders, and 3 hour orders without analysis, keep the existing card', () => {
  for (const patch of [{ hours: 1 }, { hours: 2 }, { hours: 3, services: ['outfit'] }]) {
    const order = serve(booking(patch));
    assert.equal(hasImagePlan(order), false);
    const ended = transition({ ...order, sheet: exampleSheet(order.brief) }, 'end', 'stylist', 3);
    const html = renderSheet(ended, 'customer');
    assert.doesNotMatch(html, /适合的颜色|适合的版型|outfit-tabs|这单还缺/);
  }
});

test('the sample works for every occasion and gender with two different looks', () => {
  for (const occasion of ['daily', 'commute', 'travel', 'date', 'wedding', 'interview', 'other']) {
    for (const gender of ['女', '男', '']) {
      const order = filled({ occasion, gender, note: '同学聚会' });
      validateDelivery(order);
      assert.notDeepEqual(order.imagePlan.secondLook, order.sheet.look);
    }
  }
});

test('the 3 hour card gives both conclusions first and two switchable, labelled looks', () => {
  const order = { ...transition(filled(), 'end', 'stylist', 3) };
  const html = renderSheet(order, 'customer');
  assert.ok(html.indexOf('适合的版型') < html.indexOf('outfit-tabs'));
  assert.ok(html.includes(order.imagePlan.colors) && html.includes(order.imagePlan.cut));
  assert.equal(html.match(/class="outfit-look"/g).length, 2);
  assert.equal(html.match(/AI 示意图/g).length, 2);
  const drawn = structuredClone(order);
  drawn.imagePlan.secondLook.shoes[1] = 'red';
  drawn.imagePlan.cut = '<b>直筒</b>';
  const changed = renderSheet(drawn, 'customer');
  assert.equal(changed.match(/AI 示意图/g).length, 1);
  assert.equal(changed.match(/近似款式/g).length, 1);
  assert.doesNotMatch(changed, /<b>直筒/);
});

test('new 3 hour data sits outside sheet, survives storage, and an old-tab ending is reported honestly', () => {
  const order = filled();
  const known = [...sheetFields.map(field => field.id), 'look'];
  assert.ok(Object.keys(order.sheet).every(key => known.includes(key)));
  const saved = load(order);
  assert.equal(saved.recovered, false);
  assert.deepEqual(JSON.parse(serializeState(saved.state)).orders[0].imagePlan, order.imagePlan);
  const ended = { ...order, imagePlan: undefined, status: '待确认', endedAt: 3 };
  assert.equal(load(ended).recovered, false);
  assert.match(renderSheet(ended, 'customer'), /这单还缺：适合的颜色、适合的版型、第二套搭配/);
  assert.throws(() => validateImagePlan({ colors: '微信 abc12345' }, order));
  assert.equal(load({ ...order, imagePlan: { extra: 1, colors: 5 } }).recovered, true);
});

test('the card form starts from photos and keeps every piece select folded', () => {
  const state = freshState();
  const html = orderCard({ role: 'stylist', state }, serve(booking()));
  assert.equal(html.match(/<details><summary>改单品（不改也行）/g).length, 2);
  const form = html.match(/<form id="sheet-test".*?<\/form>/s)[0];
  assert.doesNotMatch(form.replace(/<details>.*?<\/details>/gs, ''), /<select/);
  assert.equal(html.match(/data-pick=/g).length, outfitPhotos(brief()).length * 2);
  assert.match(html, /一键填示例/);
  assert.match(html, /全面形象分析 · 3 小时 · ¥600\.00/);
});

test('invitation always lists occasion and services, with the note on its own line', () => {
  const person = freshState().stylists[0];
  const plain = renderInvitationCard(booking(), person, CONFIG.malls);
  assert.match(plain, /<p>场合：上班通勤<\/p><p>服务：全面形象分析、[^<]+<\/p><\/div>/);
  assert.doesNotMatch(plain, /备注/);
  const noted = renderInvitationCard(booking({ note: '下周<入职>' }), person, CONFIG.malls);
  assert.match(noted, /<p>场合：上班通勤<\/p><p>服务：[^<]+<\/p><p>备注：下周&lt;入职&gt;<\/p>/);
});

test('plan name always agrees with hours and services', () => {
  for (const plan of PLANS) assert.equal(planFor(plan.hours, plan.services), plan);
  assert.equal(planTitle(3, ['outfit']), '自定义');
  assert.equal(planTitle(1, ['outfit', 'hair']), PLANS[0].title);
  const services = SERVICES.map(({ id }) => Object.assign(new EventTarget(), { value: id, checked: false }));
  const elements = { hours: Object.assign(new EventTarget(), { value: '3' }), plan: { value: IMAGE.id } };
  const form = { dataset: {}, elements, querySelectorAll: () => services };
  applyPlan(form, IMAGE);
  const chosen = () => services.filter(item => item.checked).map(item => item.value);
  elements.hours.value = '1';
  followHours(form);
  assert.equal(elements.plan.value, PLANS[0].id);
  assert.deepEqual(chosen(), PLANS[0].services);
  elements.hours.value = '5';
  followHours(form);
  assert.deepEqual(chosen(), PLANS[0].services);
  assert.equal(planTitle(5, chosen()), '自定义');
});

// 只放详情页脚本真正用到的几个控件。
function mountDetail(id, { state, session = {}, viewport = 844 }) {
  const nodes = {};
  const slots = Array.from({ length: 11 }, (_, i) => ({ name: 'start', type: 'radio', value: String(i + 10), checked: false, focus() {} }));
  const services = SERVICES.map(({ id: value }) => Object.assign(new EventTarget(), {
    name: 'services', type: 'checkbox', value, checked: PLANS[0].services.includes(value), setCustomValidity() {},
  }));
  const plans = [...PLANS.map(plan => plan.id), 'custom'].map((value, i) => ({ name: 'plan', type: 'radio', value, checked: !i }));
  const elements = [...slots, ...services, ...plans];
  const values = { hours: '1', date: '2099-01-01', occasion: '', gender: '', note: '', height: '', weight: '', mall: '' };
  for (const [name, value] of Object.entries(values)) {
    elements[name] = Object.assign(new EventTarget(), { name, value, type: 'text' });
    elements.push(elements[name]);
  }
  Object.defineProperty(elements, 'plan', { value: {
    get value() { return plans.find(input => input.checked)?.value || ''; },
    set value(next) { for (const input of plans) input.checked = input.value === next; },
  } });
  elements.namedItem = key => elements[key];
  const groups = { '[name=start]': slots, '[name=services]': services, '[name=plan]': plans };
  const form = Object.assign(new EventTarget(), {
    id: 'booking', elements, dataset: {}, closest: () => null, querySelector: () => null,
    querySelectorAll: selector => groups[selector] || [], getBoundingClientRect: () => ({ bottom: 1500 }),
  });
  const at = { plans: { top: 2000, bottom: 2400 }, slots: { top: 2600 } };
  const section = key => ({
    scrolled: 0, focused: 0, addEventListener() {}, getBoundingClientRect: () => at[key],
    scrollIntoView() { this.scrolled++; }, querySelector() { return { focus: () => { this.focused++; } }; },
  });
  Object.assign(nodes, {
    '#booking': form, '#plans': section('plans'), '#slots': section('slots'),
    '#pay': { textContent: '模拟支付并预约', getBoundingClientRect: () => ({ top: 3000, bottom: 3050 }) },
    '#total': { classList: { add() {}, remove() {} } },
    '#sticky-pay': { type: 'button' },
    '#sticky-booking-bar': { offsetHeight: 70, contains: () => false, classList: { toggle() {} }, setAttribute() {} },
  });
  const listeners = {};
  globalThis.document = { querySelector: key => nodes[key] ??= {}, getElementById: () => null };
  globalThis.window = { innerWidth: 390, innerHeight: viewport, addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener() {} };
  globalThis.sessionStorage = { getItem: key => session[key] ?? null };
  let leave = () => {};
  detail({ state, now: () => 0, onCleanup: fn => { leave = fn; } }, id);
  const fill = (name, value) => {
    elements[name].value = value;
    const event = new Event('change');
    Object.defineProperty(event, 'target', { value: elements[name] });
    form.dispatchEvent(event);
  };
  return { nodes, form, elements, slots, at, fill, leave: () => leave(), scroll: () => listeners.scroll(), chosen: () => slots.find(slot => slot.checked)?.value };
}

async function withPage(run) {
  const names = ['document', 'window', 'sessionStorage'];
  const saved = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const name of names) Object.defineProperty(globalThis, name, { value: undefined, writable: true, configurable: true });
  clearBookingDraft();
  try {
    await run();
  } finally {
    clearBookingDraft();
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
}

test('the time filtered on the home page is preselected, and a conflict blocks payment instead of moving it', () => withPage(() => {
  const session = { 'style-companion-filters': JSON.stringify({ time: '19' }) };
  const free = mountDetail('s1', { state: freshState(), session });
  assert.equal(free.chosen(), '19');
  assert.equal(free.nodes['#pay'].disabled, false);
  const state = freshState();
  state.orders = [booking({ hours: 1, start: 19, services: ['outfit'] })];
  const taken = mountDetail('s1', { state, session });
  assert.equal(taken.chosen(), undefined);
  assert.equal(taken.nodes['#pay'].disabled, true);
  assert.match(taken.nodes['#slot-problem'].textContent, /19:00 约不了，请重选/);
  const longer = mountDetail('s1', { state: freshState(), session: { ...session, 'style-companion-plan': JSON.stringify({ plan: IMAGE.id, hours: 3 }) } });
  assert.equal(longer.elements.hours.value, 3);
  assert.equal(longer.chosen(), undefined);
  assert.equal(longer.nodes['#pay'].disabled, true);
}));

test('a plan edited in detail keeps its services on the next stylist, a new pick at home replaces it', () => withPage(() => {
  const state = freshState();
  const saved = (plan, hours) => JSON.stringify({ plan, hours });
  const session = { 'style-companion-plan': saved(IMAGE.id, 3) };
  const first = mountDetail('s1', { state, session });
  const service = first.elements.find(input => input.name === 'services' && input.checked);
  service.checked = false;
  first.fill('hours', '4');
  const change = new Event('change');
  Object.defineProperty(change, 'target', { value: service });
  first.form.dispatchEvent(change);
  session['style-companion-plan'] = saved(IMAGE.id, 4);
  first.leave();
  const second = mountDetail('s2', { state, session });
  const same = second.elements.find(input => input.name === 'services' && input.value === service.value);
  assert.equal(second.elements.hours.value, '4');
  assert.equal(same.checked, false);
  second.leave();
  session['style-companion-plan'] = saved(IMAGE.id, 3);
  const third = mountDetail('s1', { state, session });
  assert.equal(third.elements.hours.value, 3);
  assert.equal(third.elements.find(input => input.name === 'services' && input.value === service.value).checked, true);
}));

test('profile answers follow to the next stylist in memory only and clear after reset', () => withPage(() => {
  const state = freshState();
  const first = mountDetail('s1', { state });
  first.fill('height', '166');
  first.fill('note', '周末拍照');
  const second = mountDetail('s2', { state });
  assert.equal(second.elements.height.value, '166');
  assert.equal(second.elements.note.value, '周末拍照');
  assert.doesNotMatch(JSON.stringify(state), /周末拍照/);
  clearBookingDraft();
  assert.equal(mountDetail('s1', { state }).elements.height.value, '');
}));

test('the bottom button leads to plan, then time, and only then submits', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const button = page.nodes['#sticky-pay'];
  let prevented = 0;
  const press = () => { prevented = 0; button.onclick({ preventDefault: () => prevented++ }); };
  assert.deepEqual([button.type, button.textContent, button.disabled], ['button', '选方案和时间', false]);
  press();
  assert.deepEqual([prevented, page.nodes['#plans'].scrolled, page.nodes['#slots'].scrolled], [1, 1, 0]);
  Object.assign(page.at, { plans: { top: 24, bottom: 424 }, slots: { top: 790 } });
  page.scroll();
  assert.deepEqual([button.type, button.textContent], ['button', '选时间']);
  press();
  assert.deepEqual([prevented, page.nodes['#slots'].scrolled, page.nodes['#slots'].focused], [1, 1, 1]);
  Object.assign(page.at, { plans: { top: -300, bottom: 100 }, slots: { top: 300 } });
  page.scroll();
  assert.deepEqual([button.type, button.textContent, button.disabled], ['submit', '模拟支付并预约', false]);
  press();
  assert.equal(prevented, 0);
  // 滚动事件还没到时，按当前位置判断，不会直接付款。
  page.at.slots = { top: 2600 };
  press();
  assert.equal(prevented, 1);
}));

test('sticky step never skips plans on short screens', () => {
  assert.equal(stickyStep({ top: 2000, bottom: 2600 }, 2800, 5000, 568, 70), 'plan');
  assert.equal(stickyStep({ top: 24, bottom: 700 }, 766, 5000, 568, 70), 'time');
  assert.equal(stickyStep({ top: -500, bottom: 100 }, 170, 5000, 568, 70), 'pay');
});
