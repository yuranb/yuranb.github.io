import test from 'node:test';
import assert from 'node:assert/strict';
import { hasImagePlan, hasKeptPlan, exampleSheet, exampleImagePlan, renderSheet, validateDelivery, validateImagePlan, sheetFields, outfitPhotos } from './brief.mjs';
import { planChoice } from './plan-choice.mjs';
import { saveHandoff, readHandoff } from './handoff.mjs?v=5';
import { PLANS, SERVICES, SERVICE_STEPS, givesTwoLooks, planFor, planTitle } from './service-content.mjs';
import { CONFIG } from './config.mjs';
import { freshState, loadStateInfo, serializeState } from './store.mjs';
import { arrive, book, orderRule, transition } from './rules.mjs';
import { bindCardDetails, coveredBy, hiddenBy, notifyDone, orderCard } from './orders.mjs';
import { notify } from './ui.mjs';
import { isBlank } from './moderation.mjs';
import { renderInvitationCard } from './looks.mjs';
import { applyPlan, clearBookingDraft, detail, followHours, stickyStep } from './detail.mjs?v=5';
import { MEETING_POINTS } from './meeting.mjs';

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
const serve = order => transition(arrive(transition(order, 'accept', 'stylist', 1), 'stylist', 1), 'checkin', 'stylist', 2);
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
    && /颜色.*版型.*搭配图.*为什么适合你.*第二套/.test(error.message));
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
  assert.ok(html.includes(order.imagePlan.colors) && html.includes(order.imagePlan.cut.replace('；', '\n')));
  assert.equal(html.match(/class="outfit-look"/g).length, 2);
  assert.equal(html.match(/type="radio"/g).length, 2);
  assert.equal(html.match(/class="outfit-look-title"/g).length, 2);
  assert.match(html, /outfit-look-extras.*鞋包配饰.*鞋/);
  assert.equal(html.match(/AI 示意图/g).length, 2);
  const drawn = structuredClone(order);
  drawn.imagePlan.secondLook.shoes[1] = 'red';
  drawn.sheet.extras = '自带的手提包';
  drawn.imagePlan.cut = '<b>直筒</b>';
  const changed = renderSheet(drawn, 'customer');
  assert.equal(changed.match(/AI 示意图/g).length, 1);
  assert.equal(changed.match(/近似款式/g).length, 1);
  const [first, second] = changed.match(/<section class="outfit-look"[^>]*>[\s\S]*?<\/section>/g);
  for (const look of [first, second]) assert.match(look, /这套的颜色.*鞋包配饰/);
  assert.match(first, /自带的手提包/);
  assert.doesNotMatch(second, /自带的手提包/);
  assert.match(second, /正红板鞋/);
  assert.doesNotMatch(changed, /<b>直筒/);
});

test('wide cards open the single-look notes without losing mobile choices', () => {
  const wide = Object.assign(new EventTarget(), { matches: false });
  const resize = matches => {
    wide.matches = matches;
    wide.dispatchEvent(new Event('change'));
  };
  const a = { open: false }, b = { open: false };
  const cleanup = bindCardDetails([a, b], wide);
  a.open = true;
  resize(true);
  assert.deepEqual([a.open, b.open], [true, true]);
  a.open = false;
  resize(false);
  assert.deepEqual([a.open, b.open], [true, false]);
  cleanup();
  resize(true);
  assert.equal(b.open, false);
  bindCardDetails([b], wide)();
  assert.equal(b.open, true);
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
  for (const gender of ['', '女']) {
    const picks = [...orderCard({ role: 'stylist', state }, serve(booking({ gender }))).matchAll(/data-pick="([^"]+)"[^>]*aria-label="([^"]+)".*?<span>([^<]+)<\/span>/g)];
    assert.ok(picks.length);
    for (const [, id, name, seen] of picks) assert.equal(name, seen + '，' + outfitPhotos(brief({ gender })).find(photo => photo.id === id).title);
  }
  assert.match(html, /全面形象分析 · 3 小时 · ¥600\.00/);
});

test('invitation always lists occasion and services, with the note on its own line', () => {
  const person = freshState().stylists[0];
  const plain = renderInvitationCard(booking(), person, CONFIG.malls);
  assert.match(plain, /<p>场合：上班通勤<\/p><p>服务：形象分析、[^<]+<\/p><\/div>/);
  assert.doesNotMatch(plain, /备注/);
  const noted = renderInvitationCard(booking({ note: '下周<入职>' }), person, CONFIG.malls);
  assert.match(noted, /<p>场合：上班通勤<\/p><p>服务：[^<]+<\/p><p>备注：下周&lt;入职&gt;<\/p>/);
  assert.doesNotMatch(noted, /不想要/);
  const avoided = renderInvitationCard(booking({ avoid: '<高跟鞋>', note: '入职' }), person, CONFIG.malls);
  assert.match(avoided, /<p>不想要：&lt;高跟鞋&gt;<\/p><p>备注：入职<\/p>/);
});

test('plan name always agrees with hours and services', () => {
  for (const plan of PLANS) assert.equal(planFor(plan.hours, plan.services), plan);
  assert.equal(planTitle(3, ['outfit']), '自选服务');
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
  assert.equal(planTitle(5, chosen()), '自选服务');
});

// 只差填写时点按钮，只定位，不弹浏览器气泡。
const noBubble = () => assert.fail('不该弹气泡');

// 只放详情页脚本真正用到的几个控件。
function mountDetail(id, { state, session = {}, viewport = 844, skin, open = detail }) {
  const nodes = {};
  const slots = Array.from({ length: 11 }, (_, i) => ({ name: 'start', type: 'radio', value: String(i + 10), checked: false, focus() {} }));
  const located = [];
  const services = SERVICES.map(({ id: value }) => Object.assign(new EventTarget(), {
    name: 'services', type: 'checkbox', value, checked: PLANS[0].services.includes(value), setCustomValidity() {},
    closest: () => null, scrollIntoView() {}, focus: () => located.push('services'), reportValidity: noBubble,
  }));
  const plans = [...PLANS.map(plan => plan.id), 'custom'].map((value, i) => ({ name: 'plan', type: 'radio', value, checked: !i }));
  const elements = [...slots, ...services, ...plans];
  const values = { hours: '1', date: '2099-01-01', occasion: '', gender: '', note: '', height: '', weight: '', mall: '' };
  for (const [name, value] of Object.entries({ ...values, adult: 'on' })) {
    elements[name] = Object.assign(new EventTarget(), {
      name, value, type: name === 'adult' ? 'checkbox' : 'text', checked: false,
      closest: () => null, scrollIntoView() {}, focus: () => located.push(name), reportValidity: noBubble,
    });
    elements.push(elements[name]);
  }
  // 商场的选项照页面写出来的来；和真的下拉框一样，没有的选不上。
  elements.meet = Object.assign(new EventTarget(), { name: 'meet', type: 'select-one', value: MEETING_POINTS[0] });
  elements.push(elements.meet);
  const mallOptions = () => [...nodes['#main'].innerHTML.match(/<select name="mall".*?<\/select>/s)[0].matchAll(/<option value="([^"]*)"/g)].map(match => match[1]);
  let mall;
  Object.defineProperty(elements.mall, 'value', { get: () => mall ?? mallOptions()[0], set: next => { mall = mallOptions().includes(next) ? next : ''; } });
  elements.hours.dispatchEvent = event => elements.hours.onchange?.(event);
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
  let onSlot;
  const section = key => ({
    scrolled: 0, focused: 0, addEventListener(type, fn) { if (key === 'slots') onSlot = fn; }, getBoundingClientRect: () => at[key],
    scrollIntoView() { this.scrolled++; }, querySelector() { return { focus: () => { this.focused++; } }; },
  });
  Object.assign(nodes, {
    '#analysis-note': { style: {} },
    '#booking': form, '#plans': section('plans'), '#slots': section('slots'),
    '#pay': { textContent: '模拟支付并预约', getBoundingClientRect: () => ({ top: 3000, bottom: 3050 }) },
    '#total': { classList: { add() {}, remove() {} } },
    '#sticky-pay': { type: 'button', attrs: {}, setAttribute(name, value) { this.attrs[name] = value; } },
    '#sticky-booking-bar': { offsetHeight: 70, contains: () => false, classList: { toggle() {} }, setAttribute() {} },
  });
  const listeners = {};
  globalThis.document = { querySelector: key => nodes[key] ??= {}, getElementById: () => null };
  globalThis.window = { innerWidth: 390, innerHeight: viewport, addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener() {} };
  globalThis.sessionStorage = {
    getItem: key => session[key] ?? null, setItem: (key, value) => { session[key] = value; }, removeItem: key => { delete session[key]; },
  };
  let leave = () => {};
  open({ state, skin, now: () => 0, onCleanup: fn => { leave = fn; } }, id);
  const fill = (name, value) => {
    elements[name].value = value;
    const event = new Event('change');
    Object.defineProperty(event, 'target', { value: elements[name] });
    form.dispatchEvent(event);
  };
  const send = (target, type = 'change') => {
    const event = new Event(type);
    Object.defineProperty(event, 'target', { value: target });
    form.dispatchEvent(event);
  };
  const toggle = value => {
    const input = services.find(item => item.value === value);
    input.checked = !input.checked;
    send(input);
  };
  const agree = () => {
    elements.adult.checked = true;
    send(elements.adult);
  };
  const pick = value => {
    const slot = slots.find(item => item.value === value);
    slot.checked = true;
    onSlot({ target: slot });
    send(slot);
  };
  const plan = value => {
    const input = plans.find(item => item.value === value);
    for (const item of plans) item.checked = item === input;
    input.onclick();
    send(input, 'click');
  };
  const picked = () => services.filter(item => item.checked).map(item => item.value);
  const click = name => send(elements[name], 'click');
  return { nodes, form, elements, slots, at, located, fill, click, toggle, agree, pick, plan, picked, leave: () => leave(), scroll: () => listeners.scroll(), chosen: () => slots.find(slot => slot.checked)?.value };
}

async function withPage(run) {
  const names = ['document', 'window', 'sessionStorage'];
  const saved = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const name of names) Object.defineProperty(globalThis, name, { value: undefined, writable: true, configurable: true });
  clearBookingDraft();
  planChoice.load();
  try {
    await run();
  } finally {
    clearBookingDraft();
    planChoice.clear();
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
}

test('a skin imports only empty fields, ignores silk filters and clears only untouched answers', () => withPage(() => {
  const session = { 'style-companion-filters': JSON.stringify({ time: '19' }), 'style-companion-scene': 'commute' };
  const page = { state: freshState(), session, skin: { slug: 'magazine' } };
  mountDetail('s1', page);
  saveHandoff({ gender: '女', height: 167 });
  const first = mountDetail('s1', page);
  let removed = false;
  first.nodes['#clear-handoff'].parentNode = { remove() { removed = true; } };
  first.fill('gender', '男');
  assert.equal(removed, false);
  first.fill('height', '');
  assert.equal(removed, true);
  first.leave();
  saveHandoff({ hours: 3, occasion: 'travel', gender: '女', height: 167, note: '看雪' });
  const next = mountDetail('s2', page);
  assert.match(next.nodes['#main'].innerHTML, /已带入你刚才填的，可以改/);
  // 日期先选好最早能约的一天，开始时间仍由客人自己选。
  const [, min, value] = next.nodes['#main'].innerHTML.match(/name="date" min="([^"]+)" max="1970-03-02" value="([^"]*)"/);
  assert.equal(value, min);
  assert.deepEqual([next.chosen(), next.elements.mall.value], [undefined, '']);
  const values = () => ['occasion', 'gender', 'height', 'note'].map(key => next.elements[key].value);
  assert.deepEqual(values(), ['travel', '男', '', '看雪']);
  assert.deepEqual(next.picked(), IMAGE.services);
  next.fill('note', '改成看海');
  clearBookingDraft();
  const reload = mountDetail('s2', page);
  reload.nodes['#clear-handoff'].parentNode = { remove() {} };
  reload.nodes['#clear-handoff'].onclick();
  assert.deepEqual(['occasion', 'gender', 'height', 'note'].map(key => reload.elements[key].value), ['', '男', '', '改成看海']);
  assert.deepEqual(reload.picked(), PLANS[0].services);
  assert.deepEqual(readHandoff().data, { gender: '男', note: '改成看海' });
  assert.equal(planChoice.get(), null);
  const manual = mountDetail('s2', page);
  assert.doesNotMatch(manual.nodes['#main'].innerHTML, /已带入/);
  assert.equal(manual.elements.note.value, '改成看海');
}));

test('a refresh keeps the date, start, mall and consent in this tab until the booking is cleared', () => withPage(async () => {
  const session = {}, page = { state: freshState(), session, skin: { slug: 'window3d' } };
  const first = mountDetail('s1', page);
  first.fill('date', '1970-01-05');
  first.fill('mall', '太古汇');
  first.agree();
  first.pick('14');
  const saved = JSON.parse(session['style-companion-draft-booking']);
  assert.deepEqual([saved.date, saved.start, saved.mall], ['1970-01-05', '14', '太古汇']);
  assert.equal(saved.adult.length, 1);
  // 重新载入模块，等于刷新网页。
  const fresh = await import('./detail.mjs?refresh');
  const form = mountDetail('s1', { ...page, open: fresh.detail });
  assert.deepEqual([form.elements.date.value, form.chosen(), form.elements.mall.value], ['1970-01-05', '14', '太古汇']);
  fresh.clearBookingDraft();
  assert.equal(session['style-companion-draft-booking'], undefined);
}));

test('a price change while filling the form is said next to the total, and a too long booking names the limit', () => withPage(() => {
  const state = freshState(), page = { state, session: {}, skin: { slug: 'window3d' } };
  assert.doesNotMatch(mountDetail('s1', page).nodes['#total'].innerHTML, /刚调整过/);
  state.config = { ...state.config, hourlyCents: 22000 };
  assert.match(mountDetail('s1', page).nodes['#total'].innerHTML, /价格刚调整过，原来 ¥200\.00 \/ 小时/);
  clearBookingDraft();
  assert.doesNotMatch(mountDetail('s1', page).nodes['#total'].innerHTML, /刚调整过/);
  const [person] = state.stylists;
  person.available = [10, 11];
  planChoice.pick('image');
  const short = mountDetail('s1', page);
  assert.match(short.nodes['#total'].innerHTML, /这位搭配师每天最多约 1 小时/);
  assert.doesNotMatch(short.nodes['#total'].innerHTML, /换一天看看/);
  assert.match(short.nodes['#slot-problem'].textContent, /每天最多约 1 小时/);
}));

test('the time filtered on the home page is preselected, and a conflict blocks payment instead of moving it', () => withPage(() => {
  const session = { 'style-companion-filters': JSON.stringify({ time: '19' }) };
  const free = mountDetail('s1', { state: freshState(), session });
  assert.equal(free.chosen(), '19');
  assert.equal(free.nodes['#pay'].textContent, '还差：选商场');
  const state = freshState();
  state.orders = [booking({ hours: 1, start: 19, services: ['outfit'] })];
  const taken = mountDetail('s1', { state, session });
  assert.equal(taken.chosen(), undefined);
  assert.equal(taken.nodes['#pay'].textContent, '还差：选开始时间');
  assert.match(taken.nodes['#slot-problem'].textContent, /19:00 约不了，请重选/);
  planChoice.pick(IMAGE.id);
  const longer = mountDetail('s1', { state: freshState(), session });
  assert.equal(longer.elements.hours.value, '3');
  assert.equal(longer.chosen(), undefined);
  assert.equal(longer.nodes['#pay'].textContent, '还差：选开始时间');
}));

const shown = page => [page.elements.hours.value, page.picked(), page.elements.plan.value, page.nodes['#total'].innerHTML.match(/¥[\d.]+/)[0]];
const asPlan = plan => [String(plan.hours), plan.services, plan.id, '¥' + plan.hours * 200 + '.00'];

test('a new pick or clear on the home page stays through two stylist changes, whatever was edited before', () => withPage(() => {
  const state = freshState();
  const session = {};
  const visit = (id, check) => {
    const page = mountDetail(id, { state, session });
    assert.deepEqual(shown(page), check, id);
    page.fill('height', '170');
    page.leave();
  };
  planChoice.pick('focus');
  const first = mountDetail('s1', { state, session });
  first.toggle('hair');
  first.plan('image');
  first.toggle('analysis');
  first.leave();
  planChoice.pick('focus');
  for (const id of ['s2', 's1', 's4']) visit(id, asPlan(PLANS[0]));
  const second = mountDetail('s1', { state, session });
  second.plan('full');
  second.leave();
  planChoice.clear();
  for (const id of ['s2', 's1']) visit(id, asPlan(PLANS[0]));
  assert.equal(planChoice.get(), null, '只填身高不算选过方案');
}));

test('dropping only a service survives changing stylist and refreshing, and the directory agrees', () => withPage(() => {
  const state = freshState();
  const session = {};
  planChoice.pick('image');
  const first = mountDetail('s1', { state, session });
  first.toggle('analysis');
  const rest = IMAGE.services.filter(id => id !== 'analysis');
  const expected = ['3', rest, 'custom', '¥600.00'];
  assert.deepEqual(shown(first), expected);
  first.leave();
  assert.deepEqual([planChoice.get().title, planChoice.get().services], ['自选服务', rest]);
  assert.deepEqual(shown(mountDetail('s2', { state, session })), expected);
  // 刷新：内存清空，只剩会话里的那份。
  clearBookingDraft();
  planChoice.load();
  const reopened = mountDetail('s1', { state, session });
  assert.deepEqual(shown(reopened), expected);
  // 去掉过核心服务这件事也记得，改时长不会自己补回来。
  reopened.elements.hours.value = '2';
  reopened.elements.hours.onchange();
  reopened.toggle('outfit');
  reopened.elements.hours.value = '3';
  reopened.elements.hours.onchange();
  assert.equal(reopened.picked().includes('outfit'), false);
}));

test('a broken saved duration opens the booking page with the plan default', () => withPage(() => {
  const session = { 'style-companion-plan': JSON.stringify({ plan: 'full', hours: 1.5 }) };
  globalThis.sessionStorage = { getItem: key => session[key] ?? null };
  planChoice.load();
  assert.deepEqual(shown(mountDetail('s1', { state: freshState(), session })), asPlan(PLANS[1]));
}));

test('without storage the picked plan still reaches the booking page, and an unsaved edit is reported', () => withPage(() => {
  const state = freshState();
  const blocked = () => { throw new Error('blocked'); };
  Object.defineProperty(globalThis, 'sessionStorage', { get: blocked, set() {}, configurable: true });
  planChoice.load();
  planChoice.pick('image');
  assert.equal(planChoice.isSaved(), false);
  assert.deepEqual(shown(mountDetail('s1', { state })), asPlan(IMAGE));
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

test('the chosen mall follows to the next stylist, and is asked for again when they do not go there', () => withPage(() => {
  const state = freshState();
  const session = {};
  const visit = id => {
    const page = mountDetail(id, { state, session });
    page.places = () => [page.elements.mall.value, page.nodes['#total'].innerHTML.match(/<span>([^<]*(?:广场|汇|中心|商场)[^<]*)<\/span>/)[1], page.nodes['#sticky-summary'].textContent.split('\n')[1]];
    return page;
  };
  const kept = ['太古汇', '太古汇 · 一楼主扶梯旁', '太古汇'];
  const blank = ['', '还没选商场', '还没选商场'];
  const first = visit('s1');
  assert.deepEqual(first.places(), blank);
  first.fill('mall', '太古汇');
  first.elements.mall.onchange();
  first.fill('meet', '一楼主扶梯旁');
  first.elements.meet.onchange();
  assert.deepEqual(first.places(), kept);
  // 同一人重进、同商圈换人、首页改了条件再进。
  for (const id of ['s1', 's2']) assert.deepEqual(visit(id).places(), kept);
  session['style-companion-scene'] = 'date';
  session['style-companion-filters'] = JSON.stringify({ time: '15' });
  assert.deepEqual(visit('s2').places(), kept);
  // 跨商圈：空着，付不了款，不替客户换。
  const other = visit('s3');
  assert.deepEqual(other.places(), blank);
  assert.equal(other.nodes['#mall-lost'].textContent, '木木不去太古汇，请重选商场。');
  other.fill('occasion', 'daily');
  other.agree();
  assert.notEqual(other.nodes['#pay'].textContent, '模拟支付并预约');
  other.nodes['#pay'].onclick({ preventDefault() {} });
  // 点开下拉框没选，不算改，回来还是原来那个；重选了就用新的。
  other.click('mall');
  assert.deepEqual(visit('s2').places(), kept);
  const again = visit('s3');
  again.fill('mall', '广州K11购物艺术中心');
  again.elements.mall.onchange();
  again.fill('occasion', 'daily');
  again.agree();
  assert.equal(again.nodes['#pay'].textContent, '模拟支付并预约');
  assert.equal(again.nodes['#mall-lost'].textContent, '');
  assert.deepEqual(visit('s4').places(), ['广州K11购物艺术中心', '广州K11购物艺术中心 · 一楼主扶梯旁', '广州K11购物艺术中心']);
  // 自己清空了，再进来就是空的，同一人、换人都一样。
  const cleared = visit('s4');
  cleared.fill('mall', '');
  for (const id of ['s4', 's3', 's1']) assert.deepEqual(visit(id).places(), blank, id);
}));

test('no mall is ever chosen for the customer, even when there is only one', () => withPage(() => {
  for (const { id, area } of freshState().stylists.filter(person => person.status === 'approved')) {
    // 刷新后内存里的都没了，和直接打开一样。
    clearBookingDraft();
    const page = mountDetail(id, { state: freshState() });
    page.fill('occasion', 'daily');
    page.agree();
    assert.equal(page.elements.mall.value, '', id);
    assert.equal(page.nodes['#pay'].textContent, '还差：选商场', id);
    let stopped = false;
    page.nodes['#pay'].onclick({ preventDefault: () => { stopped = true; } });
    assert.deepEqual([stopped, page.located.at(-1)], [true, 'mall'], id);
    page.fill('mall', CONFIG.malls.find(mall => mall.area === area).name);
    assert.equal(page.nodes['#pay'].textContent, '模拟支付并预约', id);
  }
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
  assert.deepEqual([button.type, button.textContent, button.disabled], ['button', '还差：选商场', false]);
  press();
  assert.deepEqual([prevented, page.located], [1, ['mall']]);
  page.fill('mall', '太古汇');
  page.fill('occasion', 'daily');
  page.agree();
  assert.deepEqual([button.type, button.textContent, button.disabled], ['submit', '模拟支付并预约', false]);
  press();
  assert.equal(prevented, 0);
  // 滚动事件还没到时，按当前位置判断，不会直接付款。
  page.at.slots = { top: 2600 };
  press();
  assert.equal(prevented, 1);
}));

test('payment shows only when time, occasion, services and consent are all there; until then the button finds the first gap', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const main = page.nodes['#pay'];
  const press = () => {
    let prevented = false;
    main.onclick({ preventDefault: () => { prevented = true; } });
    return [main.textContent, prevented, page.located.at(-1)];
  };
  assert.deepEqual(press(), ['还差：选商场', true, 'mall']);
  page.fill('mall', '太古汇');
  assert.deepEqual(press(), ['还差：选场合', true, 'occasion']);
  page.fill('occasion', 'other');
  page.elements.occasion.onchange();
  for (const id of PLANS[0].services) page.toggle(id);
  assert.deepEqual(press(), ['还差：选服务', true, 'services']);
  page.toggle('outfit');
  assert.deepEqual(press(), ['还差：写补充说明', true, 'note']);
  page.fill('note', '\u200d');
  assert.deepEqual(press(), ['还差：写补充说明', true, 'note'], '看不见的字符不算');
  page.fill('note', '去听音乐会');
  assert.deepEqual(press(), ['还差：确认年满 18 岁', true, 'adult']);
  page.agree();
  assert.deepEqual(press().slice(0, 2), ['模拟支付并预约', false]);
  page.elements.adult.checked = false;
  page.fill('note', '去听音乐会');
  assert.equal(main.textContent, '还差：确认年满 18 岁', '取消同意后支付也收回');
  page.agree();
  // 只差一项时，每一项都写得出名字，底栏也一样。
  Object.assign(page.at, { plans: { top: -300, bottom: 100 }, slots: { top: 300 } });
  const only = (name, label, clear, restore) => {
    clear();
    assert.deepEqual([main.textContent, page.nodes['#sticky-pay'].textContent], ['还差：' + label, '还差：' + label], name);
    assert.deepEqual([main.type, page.nodes['#sticky-pay'].type], ['button', 'button'], name);
    assert.equal(page.nodes['#sticky-pay'].attrs['data-step'], 'pay');
    restore();
    assert.equal(main.textContent, '模拟支付并预约', name);
    assert.deepEqual([main.type, page.nodes['#sticky-pay'].type], ['submit', 'submit'], name);
  };
  only('note', '写补充说明', () => page.fill('note', ''), () => page.fill('note', '去听音乐会'));
  only('blank note', '写补充说明', () => page.fill('note', '   '), () => page.fill('note', '去听音乐会'));
  only('services', '选服务', () => page.toggle('outfit'), () => page.toggle('outfit'));
  only('mall', '选商场', () => page.fill('mall', ''), () => page.fill('mall', '太古汇'));
  only('occasion', '选场合', () => page.fill('occasion', ''), () => page.fill('occasion', 'daily'));
  // 缺日期和缺时段分开说。
  const day = value => { page.fill('date', value); page.elements.date.onchange(); };
  only('date', '选日期', () => day(''), () => day('2099-01-01'));
  day('');
  page.fill('occasion', '');
  assert.deepEqual(press(), ['还差：选日期', true, 'date']);
  page.fill('occasion', 'daily');
  day('2099-01-01');
  page.form.dataset.requested = '30';
  page.elements.date.onchange();
  assert.equal(main.textContent, '还差：选开始时间');
}));

test('assistive tech and Tab reach one payment button, never two with the same name', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const button = page.nodes['#sticky-pay'];
  assert.deepEqual([button.textContent, button.attrs['aria-hidden'], button.tabIndex], ['选方案和时间', 'false', 0]);
  Object.assign(page.at, { plans: { top: -300, bottom: 100 }, slots: { top: 300 } });
  page.fill('occasion', 'daily');
  page.agree();
  assert.equal(button.textContent, page.nodes['#pay'].textContent);
  assert.deepEqual([button.attrs['aria-hidden'], button.tabIndex], ['true', -1]);
}));

test('a service the customer removed stays removed when the hours come back, until the plan is picked again', () => withPage(() => {
  const session = {};
  planChoice.pick(IMAGE.id);
  const page = mountDetail('s1', { state: freshState(), session });
  const hours = value => { page.elements.hours.value = value; page.elements.hours.onchange(); };
  page.toggle('hair');
  for (const value of ['4', '3']) hours(value);
  assert.deepEqual(page.picked(), IMAGE.services.filter(id => id !== 'hair'));
  assert.equal(page.elements.plan.value, IMAGE.id);
  // 换人、刷新后也一样。
  page.leave();
  planChoice.load();
  const next = mountDetail('s2', { state: freshState(), session });
  next.elements.hours.value = '4';
  next.elements.hours.onchange();
  next.elements.hours.value = '3';
  next.elements.hours.onchange();
  assert.ok(!next.picked().includes('hair'));
  next.plan(IMAGE.id);
  assert.deepEqual(next.picked(), IMAGE.services);
}));

test('sticky step never skips plans on short screens', () => {
  assert.equal(stickyStep({ top: 2000, bottom: 2600 }, 2800, 5000, 568, 70), 'plan');
  assert.equal(stickyStep({ top: 24, bottom: 700 }, 766, 5000, 568, 70), 'time');
  assert.equal(stickyStep({ top: -500, bottom: 100 }, 170, 5000, 568, 70), 'pay');
});

test('switching stylist twice after a new home filter never brings back the old time or occasion', () => withPage(() => {
  const state = freshState();
  const session = {};
  const read = page => [page.chosen(), page.elements.occasion.value];
  const first = mountDetail('s1', { state, session });
  first.pick('14');
  first.fill('occasion', 'travel');
  assert.deepEqual(read(first), ['14', 'travel']);
  first.leave();
  session['style-companion-filters'] = JSON.stringify({ time: '19' });
  session['style-companion-scene'] = 'commute';
  for (const [id, name, value] of [['s4', 'height', '173'], ['s1', 'note', '周末拍照'], ['s4', 'weight', '60']]) {
    const page = mountDetail(id, { state, session });
    assert.deepEqual(read(page), ['19', 'commute'], id);
    page.fill(name, value);
    page.leave();
  }
  // 只换一项，另一项不动。
  const edited = mountDetail('s1', { state, session });
  edited.fill('occasion', 'date');
  edited.leave();
  session['style-companion-filters'] = JSON.stringify({ time: '16' });
  for (const id of ['s4', 's1']) {
    const page = mountDetail(id, { state, session });
    assert.deepEqual(read(page), ['16', 'date'], id);
    page.fill('height', '174');
    page.leave();
  }
}));

test('services edited by hand follow to the next stylist until a new plan is picked at home', () => withPage(() => {
  const state = freshState();
  const session = {};
  planChoice.pick('image');
  const first = mountDetail('s1', { state, session });
  first.toggle('outfit');
  assert.equal(first.elements.plan.value, 'custom');
  first.leave();
  const second = mountDetail('s4', { state, session });
  assert.equal(second.picked().includes('outfit'), false);
  second.fill('height', '173');
  second.leave();
  planChoice.pick('full');
  for (const id of ['s1', 's4']) {
    const page = mountDetail(id, { state, session });
    assert.deepEqual([page.elements.plan.value, page.picked()], ['full', PLANS[1].services]);
    page.fill('height', '174');
    page.leave();
  }
}));

test('dropping a core service turns the plan into 自选服务, and clicking the plan restores it', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const summary = () => page.nodes['#total'].innerHTML;
  for (const plan of PLANS) {
    for (const id of plan.core) {
      page.plan(plan.id);
      assert.deepEqual([page.elements.plan.value, page.picked()], [plan.id, plan.services]);
      assert.ok(summary().includes(plan.title));
      page.toggle(id);
      assert.equal(page.elements.plan.value, 'custom', plan.id + ' ' + id);
      assert.match(summary(), /自选服务 · /);
      assert.ok(!summary().includes(plan.title));
      assert.equal(page.nodes['#plan-custom'].hidden, false);
    }
  }
  page.plan('image');
  page.toggle('hair');
  assert.equal(page.elements.plan.value, 'image');
  page.plan('image');
  assert.deepEqual(page.picked(), IMAGE.services);
  // 客户自己去掉的服务，改时长也不补回来。
  page.toggle('outfit');
  page.elements.hours.value = '2';
  page.elements.hours.onchange();
  assert.equal(page.picked().includes('outfit'), false);
  // 没动过服务，只是路过没有方案的时长，回来仍换到那一档。
  page.plan('focus');
  for (const hours of ['5', '2']) {
    page.elements.hours.value = hours;
    page.elements.hours.onchange();
  }
  assert.deepEqual([page.elements.plan.value, page.picked()], ['full', PLANS[1].services]);
}));

test('changing only the hours never brings back what the customer dropped; clicking the plan does', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const all = plan => PLANS.find(entry => entry.id === plan).services;
  const hours = value => {
    page.elements.hours.value = value;
    page.elements.hours.onchange();
    const total = page.nodes['#total'].innerHTML;
    assert.ok(total.includes('¥' + value * 200 + '.00') && total.includes(' · ' + value + ' 小时'), total);
    assert.ok(total.includes(planTitle(Number(value), page.picked())), total);
  };
  page.plan('image');
  page.toggle('hair');
  const kept = all('image').filter(id => id !== 'hair');
  for (const [value, plan, services] of [
    ['4', 'custom', kept], ['3', 'image', kept], ['2', 'custom', all('full').filter(id => id !== 'hair')], ['3', 'image', kept],
    ['1', 'focus', all('focus')], ['2', 'custom', all('full').filter(id => id !== 'hair')],
  ]) {
    hours(value);
    assert.deepEqual([page.elements.plan.value, page.picked()], [plan, services], value);
  }
  page.plan('full');
  assert.deepEqual([page.elements.plan.value, page.picked()], ['full', all('full')]);
  hours('3');
  assert.deepEqual([page.elements.plan.value, page.picked()], ['image', all('image')]);
}));

test('a second reason without a second look is listed on its own, so the customer reads what the desk promised', () => {
  const services = IMAGE.services.filter(id => id !== 'outfit');
  const order = { ...filled({ services }), imagePlan: { secondSummary: '第二套选<b>风衣</b>' } };
  assert.equal(hasKeptPlan(order), true);
  assert.match(orderCard({ state: freshState(), role: 'stylist' }, order), /留着，结束后客户会看到/);
  const row = /outfit-card-shared">.*第二套为什么适合<\/dt><dd>第二套选&lt;b&gt;风衣&lt;\/b&gt;<\/dd>/;
  for (const look of [order.sheet.look, undefined]) {
    const ended = { ...order, sheet: { ...order.sheet, look }, status: '待确认', endedAt: 3 };
    for (const role of ['customer', 'stylist']) assert.match(renderSheet(ended, role), row);
  }
  // 有第二套图时，这句就在图旁边，不重复列。
  const whole = { ...filled(), status: '待确认', endedAt: 3 };
  assert.doesNotMatch(renderSheet(whole, 'customer'), /第二套为什么适合/);
  const blank = { ...order, imagePlan: { colors: '藏蓝', secondSummary: ' ' }, status: '待确认', endedAt: 3 };
  assert.doesNotMatch(renderSheet(blank, 'customer'), /第二套为什么适合/);
});

test('the record of program-written lines stays on the order, never on a page, and is not needed to read it', () => {
  const order = filled();
  const marked = { ...order, filled: { auto: ['summary-mark'], base: {}, draft: 'draft-mark' } };
  const saved = load(marked);
  assert.equal(saved.recovered, false);
  assert.deepEqual(JSON.parse(serializeState(saved.state)).orders[0].filled, marked.filled);
  for (const broken of [null, 5, 'x', { auto: 5 }]) assert.equal(load({ ...order, filled: broken }).recovered, false);
  const ended = { ...marked, status: '待确认', endedAt: 3 };
  for (const role of ['customer', 'stylist', 'admin']) for (const entry of [marked, ended]) {
    assert.doesNotMatch(orderCard({ state: freshState(), role }, entry), /summary-mark|draft-mark/);
  }
  assert.doesNotMatch(orderCard({ state: freshState(), role: 'customer' }, ended), /请核对这一格/);
});

test('a button only counts as covered when the notice really overlaps it', () => {
  const dock = { top: 766, bottom: 828, left: 16, right: 374, height: 62 };
  const button = { top: 729, bottom: 775, left: 16, right: 134 };
  assert.equal(hiddenBy(dock, button), 21);
  assert.equal(hiddenBy({ ...dock, height: 0, top: 0, bottom: 0 }, button), 0);
  assert.equal(hiddenBy({ ...dock, left: 1167, right: 1420 }, button), 0);
  assert.equal(hiddenBy(dock, { ...button, top: 700, bottom: 746 }), 0);
});

test('a success notice closes by itself, but not a newer one or one in use', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const before = globalThis.document;
  const notice = { textContent: '', style: { removeProperty() {} } };
  let busy = false;
  globalThis.document = { querySelector: selector => ({ '#notice': notice, '#notice-dock': { matches: () => busy } })[selector] ?? null };
  try {
    notifyDone({ notify }, '订单已更新为已完成。');
    t.mock.timers.tick(3900);
    assert.equal(notice.textContent, '订单已更新为已完成。');
    t.mock.timers.tick(200);
    assert.equal(notice.textContent, '');
    notifyDone({ notify }, '评价已保存。');
    notify('本地保存失败');
    t.mock.timers.tick(9000);
    assert.equal(notice.textContent, '本地保存失败');
    busy = true;
    notifyDone({ notify }, '评价已保存。');
    t.mock.timers.tick(4100);
    assert.equal(notice.textContent, '评价已保存。');
    busy = false;
    t.mock.timers.tick(4100);
    assert.equal(notice.textContent, '');
  } finally {
    globalThis.document = before;
  }
});

test('a time that is free again asks for one more pick instead of saying it is taken', () => withPage(() => {
  const session = { 'style-companion-filters': JSON.stringify({ time: '19' }) };
  const page = mountDetail('s1', { state: freshState(), session });
  const hours = value => {
    page.elements.hours.value = value;
    page.elements.hours.onchange();
  };
  hours('3');
  assert.match(page.nodes['#slot-problem'].textContent, /19:00 约不了/);
  hours('1');
  assert.equal(page.nodes['#slot-problem'].textContent, '时长改了，请再选一次开始时间。');
  assert.equal(page.nodes['#pay'].textContent, '还差：选开始时间');
  page.pick('19');
  assert.deepEqual([page.chosen(), page.nodes['#slot-problem'].textContent, page.nodes['#pay'].textContent], ['19', '', '还差：选商场']);
}));

test('an order called 全面形象分析 always needs two looks, everywhere, and anything else is never called that', () => {
  const state = freshState();
  const ids = SERVICES.map(item => item.id);
  for (let hours = 1; hours <= 8; hours++) {
    for (let bits = 1; bits < 2 ** ids.length; bits++) {
      const services = ids.filter((_, i) => bits & (1 << i));
      const named = planTitle(hours, services) === IMAGE.title;
      const two = givesTwoLooks(hours, services);
      assert.equal(two, hours >= 3 && services.includes('analysis') && services.includes('outfit'));
      if (hours === 3) assert.equal(named, two);
      else assert.equal(named, false);
    }
  }
  for (const services of [IMAGE.services, ...IMAGE.core.map(id => IMAGE.services.filter(entry => entry !== id))]) {
    const two = services === IMAGE.services;
    const order = serve(booking({ services }));
    const desk = orderCard({ role: 'stylist', state }, order);
    const invitation = renderInvitationCard(order, state.stylists[0], CONFIG.malls);
    assert.equal(desk.includes('全面形象分析'), two);
    assert.equal(invitation.includes('全面形象分析'), false);
    assert.equal((desk.match(/第.套搭配 \*/g) || []).length, two ? 2 : 0);
    const { look, ...words } = exampleSheet(order.brief);
    const { colors, cut } = exampleImagePlan(order.brief, look);
    const end = () => transition({ ...order, sheet: words, imagePlan: { colors, cut } }, 'end', 'stylist', 3);
    if (two) assert.throws(end, error => error.missing.map(gap => gap.id).join() === 'look,secondLook');
    else if (services.includes('outfit')) assert.throws(end, error => error.missing.map(gap => gap.id).join() === 'look');
    else assert.equal(end().status, '待确认');
  }
});

test('an order saved before the plan rule changed still loads and shows what was written', () => {
  const services = IMAGE.services.filter(id => id !== 'outfit');
  const order = serve(booking({ services }));
  const { look, ...sheet } = exampleSheet(order.brief);
  const { colors, cut } = exampleImagePlan(order.brief, look);
  const ended = { ...order, sheet, imagePlan: { colors, cut }, status: '待确认', endedAt: 3 };
  assert.equal(load(ended).recovered, false);
  const html = renderSheet(ended, 'customer');
  assert.ok(html.includes(colors) && html.includes(cut) && html.includes(sheet.summary));
  assert.doesNotMatch(html, /这单还缺|未填写/);
});

test('leftover drafts on a running order can be seen, edited and cleared, and never hide the required lines', () => {
  const services = IMAGE.services.filter(id => id !== 'outfit');
  const order = serve(booking({ services }));
  const { look, ...sheet } = exampleSheet(order.brief);
  const plan = exampleImagePlan(order.brief, look);
  const desk = patch => orderCard({ state: freshState(), role: 'stylist' }, { ...order, sheet, ...patch });
  for (const imagePlan of [{ colors: plan.colors }, { secondLook: plan.secondLook }, { secondSummary: '以前写的' }]) {
    assert.equal(hasKeptPlan({ ...order, imagePlan }), true);
    const html = desk({ imagePlan });
    assert.match(html, /以前写过的草稿.*data-clear-kept/);
    assert.match(html, /第二套搭配（选填）/);
    assert.ok(html.includes('value="' + (imagePlan.colors || imagePlan.secondSummary || '') + '"'));
  }
  for (const imagePlan of [undefined, {}, { colors: '\u200b' }]) assert.doesNotMatch(desk({ imagePlan }), /以前写过的草稿/);
  // 正常的 3 小时单照旧，不出现这一块。
  assert.doesNotMatch(orderCard({ state: freshState(), role: 'stylist' }, filled()), /以前写过的草稿/);
  // 只有第二套、没有第一套时，两句必填的话也在。
  const ended = { ...order, sheet, imagePlan: { secondLook: plan.secondLook }, status: '待确认', endedAt: 3 };
  assert.equal(load(ended).recovered, false);
  const html = renderSheet(ended, 'customer');
  for (const text of [sheet.summary, sheet.extras, '第二套']) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /outfit-card-verdict/);
});

test('invisible characters do not count as an answer, but stored text is kept as written', () => {
  for (const blank of ['', ' ', '\u200b', '\u200d', '\u2060', '\ufeff', '\u00ad', '\u3164', '\u2800', '\u200b \u2060']) {
    assert.equal(isBlank(blank), true, JSON.stringify(blank));
  }
  for (const text of ['0', '蓝', '👩‍👩‍👧', '雾\u200b蓝']) assert.equal(isBlank(text), false);
  const order = filled();
  const imagePlan = { ...order.imagePlan, colors: '\u2060', cut: '\u200b' };
  assert.throws(() => transition({ ...order, imagePlan }, 'end', 'stylist', 3),
    error => error.missing.map(gap => gap.id).join() === 'colors,cut');
  assert.throws(() => validateDelivery({ ...order, sheet: { ...order.sheet, summary: '\u200d' } }), /为什么适合你/);
  const kept = { ...order, imagePlan: { ...order.imagePlan, colors: '雾\u200b蓝' } };
  assert.equal(transition(kept, 'end', 'stylist', 3).imagePlan.colors, '雾\u200b蓝');
  assert.throws(() => booking({ occasion: 'other', note: '\u200b' }), /补充说明/);
  // 旧单里已经存了这种字的，照常读入。
  const old = { ...order, imagePlan, brief: { ...order.brief, occasion: 'other', note: '\u200b' }, note: '\u200b' };
  assert.equal(load(old).recovered, false);
  assert.match(renderSheet({ ...old, status: '待确认', endedAt: 3 }, 'customer'), /这单还缺：适合的颜色、适合的版型/);
});

test('a control under the sticky preview is scrolled clear, one outside it is left alone', () => {
  const preview = { top: 0, bottom: 218 };
  assert.equal(coveredBy(preview, { top: 116, bottom: 160 }), 110);
  assert.equal(coveredBy(preview, { top: 200, bottom: 244 }), 26);
  assert.equal(coveredBy(preview, { top: 226, bottom: 270 }), 0);
  assert.equal(coveredBy({ top: 300, bottom: 518 }, { top: 100, bottom: 144 }), 0);
});

test('plan wording promises only what the card checks', () => {
  assert.equal(SERVICE_STEPS[3].text, '逛完在订单里看，还能存成图片。适合你的搭法和理由都在上面，下次照着挑。');
  assert.doesNotMatch(JSON.stringify([PLANS, SERVICE_STEPS]), /不同场合/);
});

test('detail hides invented reviews and ratings while keeping saved local customer reviews', () => withPage(() => {
  const state = freshState();
  const original = structuredClone(state.stylists[0]);
  const empty = mountDetail('s1', { state }).nodes['#main'].innerHTML;
  assert.doesNotMatch(empty, /detail-reviews|示例评分|新入驻|★ 4\.9|虚构示例评价/);
  assert.ok(!empty.includes(original.sampleReview));
  assert.match(empty, /颜色和版型建议、第二套搭配，要约满 3 小时并选上服装搭配/);
  assert.match(empty, /别填姓名、联系方式或住址/);
  state.orders = [{ ...booking(), status: '已完成', reviews: { customer: { stars: 5, text: '这是我自己写的本地评价' } } }];
  const html = mountDetail('s1', { state }).nodes['#main'].innerHTML;
  assert.match(html, /客户评价（本地演示）/);
  assert.match(html, /★ 5 · 这是我自己写的本地评价/);
  assert.deepEqual(state.stylists[0], original, 'display changes leave every stored profile field intact');
}));

test('analysis guidance appears only for a selected analysis with unmet delivery conditions', () => withPage(() => {
  const page = mountDetail('s1', { state: freshState() });
  const hidden = () => page.nodes['#analysis-note'].hidden;
  assert.equal(hidden(), true);
  assert.equal(page.nodes['#analysis-note'].style.display, 'none');
  page.toggle('analysis');
  assert.equal(hidden(), false);
  assert.equal(page.nodes['#analysis-note'].style.display, '');
  page.elements.hours.value = '3';
  page.elements.hours.onchange();
  assert.equal(hidden(), true);
  page.toggle('outfit');
  assert.equal(hidden(), false);
  page.toggle('analysis');
  assert.equal(hidden(), true);
}));

test('order guidance and paid labels follow the stage and the viewing role', () => {
  const state = freshState();
  for (const role of ['customer', 'stylist', 'admin']) {
    const accepted = orderCard({ state, role }, { ...booking(), status: '已接单' });
    if (role === 'stylist') {
      assert.match(accepted, /你已接单，不能取消了。有问题在这里投诉。/);
      assert.doesNotMatch(accepted, /签到前可取消/);
    } else assert.match(accepted, /签到前可取消，全额退款/);
    for (const status of ['服务中', '待确认']) {
      const order = { ...filled(), status, checkedInAt: 1, endedAt: status === '待确认' ? 2 : null };
      const html = orderCard({ state, role }, order);
      assert.doesNotMatch(html, /签到前可取消/);
      if (status === '待确认') {
        assert.match(html, {
          customer: /形象卡片已发给你，看完没问题点“确认逛完了”；满 24 小时未确认自动完成（演示），有疑问点下方投诉。/,
          stylist: /卡片已发出，等客户确认；满 24 小时未确认自动完成（演示），有疑问点下方投诉。/,
          admin: /结束满 24 小时没确认，自动完成（演示）。/,
        }[role]);
      } else {
        assert.match(html, /已经签到，不能取消了。/);
        if (role !== 'admin') assert.match(html, /已经签到，不能取消了。有问题在这里投诉。/);
      }
      assert.ok(html.includes(role === 'customer' ? '<span>已付（模拟）' : '<span>客户已付（模拟）'));
    }
  }
});

test('cleaned order hides customer-only details, complaint and review entry, and formats a missing place cleanly', () => {
  const state = freshState();
  const order = { ...filled({ hours: 1 }), status: '已完成', endedAt: 3, completedAt: 4, cleaned: true, mall: undefined,
    meet: undefined, note: undefined, sheet: undefined, imagePlan: undefined, reviews: {} };
  const html = orderCard({ state, role: 'customer' }, order);
  assert.equal((html.match(/资料和卡片已按约定删除，只留付款记录。/g) || []).length, 1);
  assert.doesNotMatch(html, /已按约定删除。/);
  assert.equal(orderRule(order.status, 'customer', false, true), '');
  assert.doesNotMatch(html, /查看预约资料|举报 \/ 投诉|有疑问点下方投诉|评价会公开显示/);
  assert.doesNotMatch(html, /10:00–11:00 ·\s*<\/small>/);
});

test('complaint in progress shows the post-adjudication retention wording', () => {
  const state = freshState();
  const order = { ...filled({ hours: 1 }), status: '投诉处理中', endedAt: 3, complaints: [{ category: '其他服务问题', reason: '待处理', by: 'customer', at: 4 }] };
  const html = orderCard({ state, role: 'customer' }, order);
  assert.match(html, /投诉处理完后再保留 30 天/);
});

test('stylist review form does not claim public display', () => {
  const state = freshState();
  const html = orderCard({ state, role: 'stylist' }, { ...filled({ hours: 1 }), status: '已完成', endedAt: 3, completedAt: 4 });
  assert.doesNotMatch(html, /评价会公开显示/);
});

test('pending or suspended stylists cannot accept new orders, while suspended hands can continue', () => {
  const state = freshState();
  state.stylists[0].status = 'pending';
  const pending = orderCard({ state, role: 'stylist' }, { ...booking({ hours: 1 }), status: '待接单' });
  assert.match(pending, /disabled data-action="accept"/);
  state.stylists[0].status = 'suspended';
  const accepted = orderCard({ state, role: 'stylist' }, { ...filled({ hours: 1 }), status: '已接单', demoStart: Date.now() });
  assert.match(accepted, /data-action="checkin"/);
  assert.doesNotMatch(accepted, /data-action="checkin" disabled/);
  const serving = orderCard({ state, role: 'stylist' }, { ...filled({ hours: 1 }), status: '服务中' });
  assert.doesNotMatch(serving, /<fieldset disabled/);
});
