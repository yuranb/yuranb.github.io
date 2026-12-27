import { PLANS, PLAN_NOTE, OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS, PROFILE_COPY, givesTwoLooks, planFor, planTitle } from './service-content.mjs';
import { readBrief, briefNeeds } from './brief.mjs';
import { CONFIG } from './config.mjs';
import { isBlank } from './moderation.mjs';
import { MEETING_POINTS, MEETING_NOTE, meetingPlace } from './meeting.mjs';
import { bindBookingValidation } from './booking-validation.mjs';
import { book, newId, price, slotAvailable, firstBookableDate, lastBookableDate, longestHours, REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, times, verification, boundary, mallDisclaimer, dateString, badges, notify, handleForm, liveModeration } from './ui.mjs';
import { getStylistGallery, coverMarkup } from './looks.mjs';
import { STYLIST_COPY } from './stylist-copy.mjs';
import { planChoice } from './plan-choice.mjs';
import { readTab, writeTab } from './tab-draft.mjs';
import { readHandoff, rememberEdit, clearHandoff, importedFields, clearImported } from './handoff.mjs?v=6';
import { isRestoring } from './drafts.mjs';

const PAY = '模拟支付并预约';
const ACCEPT_COPY = '搭配师 2 小时内接单，没人接就全额退款。';

// 换一位搭配师时优先保留本页草稿。风格版另由 handoff 保存可跨页的资料。
// 方案、时长和服务不在这里，和首页共用 plan-choice.mjs 那一份。
// 场合和时间还可能来自首页，各自记住填的时候首页选的是什么；首页换了哪一项，只有那一项改用新的。
const SOURCES = { occasion: 'scene', start: 'time' };
const CARRIED = ['date', 'mall', 'meet', 'occasion', 'gender', 'age', 'height', 'weight', 'size', 'styles', 'goals', 'avoid', 'budget', 'note', 'phone', 'adult'];
// 刷新后还要在的几项。只存在这个标签页里，约好或重置就删；其余资料由 handoff 保存。
const TAB_KEY = 'booking';
const TAB_KEPT = ['date', 'start', 'mall', 'meet', 'size', 'avoid', 'phone', 'adult'];
let carried;
// 填单中途改了价，要说一声。记的是这一页第一次给客人看的单价。
let quoted = null;

function loadCarried(now) {
  if (carried !== undefined) return;
  const saved = readTab(TAB_KEY);
  carried = null;
  for (const name of TAB_KEPT) {
    const value = saved[name];
    if (name === 'adult' ? !Array.isArray(value) : typeof value !== 'string') continue;
    if (name === 'date' && value < dateString(now)) continue;
    carried = { ...carried, [name]: value };
  }
  if (carried?.start && typeof saved.time === 'string') carried.from = { time: saved.time };
}

function keepCarried() {
  const kept = Object.fromEntries(TAB_KEPT.filter(name => carried?.[name] !== undefined).map(name => [name, carried[name]]));
  writeTab(TAB_KEY, { ...kept, time: carried?.from?.time });
}

export function clearBookingDraft() {
  carried = null;
  quoted = null;
  writeTab(TAB_KEY, null);
}

// 从往返缓存回来时，内存里的方案和草稿还停在离开前。只让变过的资料重新带入。
export function bookingChanged(previous) {
  const choice = planChoice.get();
  if (planChoice.isSaved()) planChoice.load();
  const current = readHandoff();
  const changed = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  if (carried) {
    for (const name of previous.edited) {
      if (!current.edited.includes(name) || changed(previous.data[name], current.data[name])) delete carried[name];
    }
  }
  return changed(choice, planChoice.get()) || changed(previous.data, current.data)
    || changed(importedFields(previous), importedFields(current));
}

// 首页选过的场合和开始时间。隐私模式下读不到，仍可在这里手动选。
function homeChoices() {
  const read = key => {
    try {
      return sessionStorage.getItem('style-companion-' + key) || '';
    } catch {
      return '';
    }
  };
  let time = '';
  try {
    time = JSON.parse(read('filters')).time || '';
  } catch { /* 没筛选过。 */ }
  return { scene: read('scene'), time };
}

const controls = (form, name) => [...form.elements].filter(input => input.name === name);
const checkedServices = form => [...form.querySelectorAll('[name=services]')].filter(input => input.checked).map(input => input.value);

const SERVICE_FLOW = '说需求 → 见面聊 → 进店试 → 带走形象卡片';

function exampleMarkup(example) {
  if (!example) return '';
  return '<section class="detail-example"><h2>比如你这样来找我<small>虚构示例</small></h2><dl>'
    + ['你说', '我先问', '再这样搭'].map((label, i) => '<div><dt>' + label + '</dt><dd>' + esc(example[i]) + '</dd></div>').join('')
    + '</dl></section>';
}

export function detail(ctx, id) {
  const index = ctx.state.stylists.findIndex(entry => entry.id === id);
  const person = index >= 0 ? ctx.state.stylists[index] : null;
  if (!person || person.status !== 'approved') {
    $('#main').innerHTML = '<p class="empty">这位搭配师现在约不了。<a href="#home">看看其他人</a></p>';
    return;
  }
  // 服务器版看不到别人的订单，只知道哪些时段被占了，评价也是单独给的。
  const taken = () => ctx.state.busy || ctx.state.orders;
  loadCarried(ctx.now());
  const { hourlyCents } = ctx.state.config;
  quoted ??= hourlyCents;
  const date = firstBookableDate(person, taken(), ctx.now());
  const reviews = (ctx.state.reviews || ctx.state.orders.map(order => ({ stylistId: order.stylistId, ...order.reviews.customer })))
    .filter(entry => entry.stylistId === id && entry.stars);
  const gallery = ctx.skin?.photos?.[person.id] || getStylistGallery(person, index);
  const mainImg = gallery[0];
  const secondaryImgs = gallery.slice(1);
  const malls = CONFIG.malls.filter(mall => mall.area === person.area).map(mall => mall.name);
  // 商场没有默认值，只带客户自己选过的。上次选的这位不去，就空着写明原因。
  const lostMall = carried?.mall && !malls.includes(carried.mall) ? carried.mall : '';
  const handoff = ctx.skin && readHandoff();
  const untouched = new Set(handoff ? importedFields(handoff) : []);
  const imported = untouched.size > 0;

  $('#main').innerHTML = [
    '<a class="back-link" href="#home">← 返回全部搭配师</a>',
    '<div class="detail-head">',
    '<div>',
    '<p class="section-eyebrow">广州 · ' + esc(person.area) + '</p>',
    '<h1 class="detail-title">' + esc(person.name) + '</h1>',
    '</div>',
    '</div>',
    '<div class="detail-split">',
    '<section class="detail-showcase">',
    '<div class="detail-gallery' + (mainImg.src ? '' : ' is-blank') + '" aria-label="搭配示意图">',
    '<figure class="detail-gallery-main">',
    coverMarkup(mainImg),
    '<figcaption class="look-badge">' + esc(mainImg.caption) + '</figcaption>',
    '</figure>',
    !secondaryImgs.length ? '' : '<div class="detail-gallery-side">' + secondaryImgs.map(item => [
      '<figure class="detail-gallery-sub">',
      '<img src="' + esc(item.src) + '" width="' + item.width + '" height="' + item.height + '" alt="' + esc(item.alt) + '" loading="lazy" decoding="async">',
      '<figcaption>' + esc(item.caption) + '</figcaption>',
      '</figure>',
    ].join('')).join('') + '</div>',
    '</div>',
    '<div class="panel detail-profile">',
    badges(person),
    '<p class="detail-bio">' + esc(person.bio) + '</p>',
    '<dl class="detail-facts">',
    '<div><dt>擅长场景</dt><dd>' + esc(person.scene) + '</dd></div>',
    '<div><dt>常配的价位</dt><dd>' + esc(person.budget) + '</dd></div>',
    '<div><dt>服务单价</dt><dd>' + yuan(ctx.state.config.hourlyCents) + ' / 小时</dd></div>',
    '<div><dt>可约时段</dt><dd>每日 ' + person.available[0] + ':00–' + person.available[1] + ':00</dd></div>',
    '</dl>',
    exampleMarkup(STYLIST_COPY[person.id]?.example),
    '<p class="detail-flow">' + SERVICE_FLOW + '</p>',
    verification,
    '<p class="warning">' + boundary + '。</p>',
    reviews.length ? '<div class="detail-reviews"><h3>客户评价' + (ctx.server ? '（虚构示例）' : '（本地演示）') + '</h3>'
      + reviews.map(entry => '<p class="detail-review-row">★ ' + entry.stars + ' · ' + esc(entry.text) + '</p>').join('') + '</div>' : '',
    '</div>',
    '</section>',
    '<section class="panel booking-panel" aria-label="预约陪逛">',
    '<p class="section-eyebrow">预约陪逛 · ' + (ctx.server ? '演示' : '本地演示') + '</p>',
    '<h2>约' + esc(person.name) + '陪逛</h2>',
    '<p class="muted booking-hours">每天 ' + person.available[0] + ':00–' + person.available[1] + ':00 可约 · ' + yuan(ctx.state.config.hourlyCents) + ' / 小时</p>',
    '<form id="booking" class="form-grid">',
    imported ? '<div class="full handoff">已带入你刚才填的，可以改<button type="button" id="clear-handoff" class="quiet">清除带入内容</button></div>' : '',
    '<fieldset class="plan-options full" id="plans"><legend>约几个小时？</legend>',
    PLANS.map((plan, index) => [
      '<label class="plan-card"><input type="radio" name="plan" value="' + esc(plan.id) + '"' + (!index ? ' checked' : '') + '>',
      '<strong>' + esc(plan.title) + '</strong><span>' + plan.hours + ' 小时 · ' + yuan(price(plan.hours, ctx.state.config).paid) + '</span>',
      '<span>' + esc(ctx.skin?.planText?.[plan.id] ?? plan.text) + '</span></label>',
    ].join('')).join(''),
    '<label class="plan-card" id="plan-custom" hidden><input type="radio" name="plan" value="custom"><strong>自选服务</strong><span id="plan-custom-text"></span></label>',
    '</fieldset><p class="full">' + esc(ctx.skin?.planNote ?? PLAN_NOTE) + '</p>',
    '<label>日期<input type="date" name="date" min="' + date + '" max="' + lastBookableDate(ctx.now()) + '" value="' + date + '" required></label>',
    '<label>时长<select name="hours">' + [1, 2, 3, 4, 5, 6, 7, 8].map(hours => option(hours, hours + ' 小时')).join('') + '</select></label>',
    '<fieldset class="full slot-options" id="slots"><legend class="slot-label">选开始时间（划掉的时间约不了）</legend>',
    times.map(t => '<label class="slot-option"><input type="radio" name="start" value="' + t + '" required>' + t + ':00</label>').join(''),
    '<span id="slot-problem" class="field-error full" role="alert"></span></fieldset>',
    '<label>公共商场 *<select name="mall" required>' + option('', '请选择商场') + options(malls) + '</select>'
      + (lostMall ? '<small class="field-hint" id="mall-lost"></small>' : '') + '</label>',
    '<label>汇合点<select name="meet">' + options(MEETING_POINTS) + '</select><small class="field-hint">' + MEETING_NOTE + '</small></label>',
    profileMarkup(ctx.server?.privacy),
    ctx.server?.phoneField ?? '',
    '<label class="full booking-consent"><input name="adult" type="checkbox" required>我已满 18 岁，同意只在公共商场见面</label>',
    '<div class="total full" id="total" aria-live="polite" aria-atomic="true"></div>',
    '<p class="full subtle booking-disclaimer">' + REFUND_COPY + '。不含衣服和交通费。<br>' + mallDisclaimer + '</p>',
    '<p class="full booking-wait">' + ACCEPT_COPY + '</p>',
    '<button type="submit" class="full booking-submit" id="pay">' + PAY + '</button>',
    '<small class="full muted">' + esc(ctx.server?.bookingNote ?? ctx.skin?.bookingNote ?? '演示版不扣款，订单只留在你的浏览器里。') + '</small></form></section></div>',
    '<div id="sticky-booking-bar" class="sticky-booking-bar" aria-label="快捷预约栏">',
    '<div class="sticky-booking-info"><strong id="sticky-total"></strong><small id="sticky-summary"></small></div>',
    '<button type="button" form="booking" id="sticky-pay" class="sticky-booking-btn">选方案和时间</button>',
    '</div>',
  ].join('');

  const form = $('#booking');
  liveModeration(form, ['note', 'size', 'avoid']);
  const { occasion, note, hours, mall, meet, date: dateInput } = form.elements;
  const hint = () => {
    note.placeholder = OCCASIONS.find(entry => entry.id === occasion.value)?.hint || '';
    note.required = occasion.value === 'other';
    if (note.required) $('#more').open = true;
    $('#note-required').textContent = note.required ? ' *' : '';
  };
  const choices = ctx.skin ? {} : homeChoices();
  restoreCarried(form, choices);
  if (handoff) {
    for (const [name, value] of Object.entries(handoff.data)) {
      if (Object.hasOwn(carried || {}, name)) continue;
      const group = controls(form, name);
      if (Array.isArray(value)) {
        if (!group.some(input => input.checked)) {
          for (const input of group) input.checked = value.includes(input.value);
        }
      } else if (!group[0].value) group[0].value = value;
    }
  }
  if (lostMall) mall.value = '';
  showChoice(form, planChoice.get());
  const wanted = Number(hours.value);
  const longest = longestHours(person);
  if (!carried?.date && wanted > 1 && longest >= wanted) {
    dateInput.value = firstBookableDate(person, taken(), ctx.now(), wanted);
  }
  occasion.onchange = hint;
  hint();
  // 收起的部分有没填好的，先展开，浏览器才能把光标带过去。
  form.addEventListener('invalid', event => {
    const fold = event.target.closest('details');
    if (fold) fold.open = true;
  }, true);
  const syncMore = () => {
    const filled = MORE_FIELDS.filter(name => controls(form, name).some(input => (input.type === 'checkbox' ? input.checked : input.value))).length;
    $('#more-note').textContent = filled ? '已填 ' + filled + ' 项' : PROFILE_COPY.moreReason;
  };
  form.addEventListener('input', syncMore);
  syncMore();

  const slots = [...form.querySelectorAll('[name=start]')];
  const mainPay = $('#pay');
  const stickyPay = $('#sticky-pay');
  let lastTotal = '';
  let lastSummary = '';
  let submitting = false;
  let hasValidSlot = false;

  // 没填齐就不出现“支付”两个字，点了带去缺的那一项。
  const gap = () => bookingGaps(form, hasValidSlot)[0] || '';
  const syncButtons = () => {
    const missing = bookingGaps(form, hasValidSlot);
    mainPay.textContent = payLabel(missing);
    mainPay.type = missing.length ? 'button' : 'submit';
    mainPay.disabled = submitting;
    syncSticky();
  };
  const syncSticky = bindStickyBar(ctx, form, stickyPay, mainPay, gap);
  mainPay.onclick = event => {
    if (!gap()) return;
    event.preventDefault();
    goToGap(form, gap());
  };

  function refresh() {
    const duration = Number(hours.value);
    const selectedDate = dateInput.value;
    const now = ctx.now();
    const { selected, reason } = updateSlots(slots, form.dataset, person, taken(), selectedDate, duration, now, !ctx.skin);
    const problem = $('#slot-problem');
    const tooLong = duration > longest ? '这位搭配师每天最多约 ' + longest + ' 小时，请把时长改短' : '';
    const trouble = tooLong ? tooLong + '。' : reason;
    if (problem.textContent !== trouble) problem.textContent = trouble;
    if (ctx.skin) $('#slots .slot-label').textContent = selectedDate ? '选开始时间（划掉的时间约不了）' : '先选日期，再选开始时间';
    hasValidSlot = Boolean(selected);
    syncButtons();
    const range = selected ? selected.value + ':00–' + (Number(selected.value) + duration) + ':00' : '';
    const services = checkedServices(form);
    const analysisNote = $('#analysis-note');
    analysisNote.hidden = !services.includes('analysis') || givesTwoLooks(duration, services);
    analysisNote.style.display = analysisNote.hidden ? 'none' : '';
    const { amount, durationLabel } = bookingTotal(duration, services, ctx.state.config);
    syncPlan(form, duration, services, amount);
    rememberChoice(form);
    if (lostMall) $('#mall-lost').textContent = mall.value ? '' : person.name + '不去' + lostMall + '，请重选商场。';
    let schedule = '这天没有连续 ' + duration + ' 小时的空档，换一天看看';
    if (!selectedDate) schedule = '请选择日期';
    else if (tooLong) schedule = tooLong;
    else if (reason) schedule = reason;
    else if (selected) schedule = selectedDate + ' · ' + range;
    else if (ctx.skin && slots.some(slot => !slot.disabled)) schedule = '请选择开始时间';
    const repriced = quoted === hourlyCents ? '' : '价格刚调整过，原来 ' + yuan(quoted) + ' / 小时';
    const summary = [
      repriced,
      durationLabel,
      schedule,
      mall.value ? meetingPlace({ mall: mall.value, meet: meet.value }) : '还没选商场',
      services.length ? briefNeeds({ occasion: 'daily', services })[1] : '',
    ].filter(Boolean).join('\n');
    if (lastTotal === amount && lastSummary === summary) return;
    const total = $('#total');
    total.innerHTML = '<strong id="total-amount">' + esc(amount) + '</strong>'
      + summary.split('\n').map(line => '<span>' + esc(line) + '</span>').join('');
    if (lastTotal && lastTotal !== amount) {
      total.classList.remove('is-updated');
      void total.offsetWidth;
      total.classList.add('is-updated');
    }
    lastTotal = amount;
    lastSummary = summary;
    $('#sticky-total').textContent = amount;
    const timeHint = '请选时间';
    $('#sticky-summary').textContent = duration + ' 小时 · ' + (selected ? selectedDate.slice(5) + ' ' + range : timeHint)
      + '\n' + (mall.value || '还没选商场');
  }
  form.addEventListener('change', event => {
    if (event.target.name !== 'services') return;
    const extras = new Set((form.dataset.extras || '').split(',').filter(Boolean));
    const dropped = new Set((form.dataset.dropped || '').split(',').filter(Boolean));
    if (event.target.checked) extras.add(event.target.value);
    else extras.delete(event.target.value);
    if (event.target.checked) dropped.delete(event.target.value);
    else dropped.add(event.target.value);
    form.dataset.extras = [...extras].join(',');
    form.dataset.dropped = [...dropped].join(',');
    if (planFor(Number(hours.value), checkedServices(form))) delete form.dataset.trimmed;
    else if (!event.target.checked) form.dataset.trimmed = 'true';
    refresh();
  });
  for (const input of form.querySelectorAll('[name=plan]')) {
    // 已经选中的那一档再点一次，也把去掉的服务补回来。
    input.onchange = input.onclick = () => {
      const plan = PLANS.find(entry => entry.id === input.value);
      if (!plan || !input.checked) return;
      delete form.dataset.dropped;
      applyPlan(form, plan);
    };
  }
  const selectSlot = event => {
    if (event.target.name !== 'start' || !event.target.checked) return;
    form.dataset.requested = event.target.value;
    form.dataset.picked = 'true';
    delete form.dataset.reselect;
    refresh();
  };
  $('#slots').addEventListener('change', selectSlot);
  $('#slots').addEventListener('click', selectSlot);
  form.addEventListener('restorebooking', refresh);
  dateInput.onchange = mall.onchange = meet.onchange = refresh;
  hours.onchange = () => {
    followHours(form);
    refresh();
  };
  refresh();
  // 点一下只有时段算选过；下拉框点开没选，不算改。
  const remember = event => {
    const { name } = event.target;
    if (event.type === 'click' && name !== 'start') return;
    carry(form, name, choices);
    if (ctx.skin && !isRestoring()) {
      const field = ['hours', 'services'].includes(name) ? 'plan' : name;
      rememberEdit(field, carried?.[field]);
      if (untouched.delete(field) && !untouched.size) $('#clear-handoff').parentNode.remove();
    }
  };
  for (const type of ['input', 'change', 'click']) form.addEventListener(type, remember);
  for (const type of ['input', 'change']) form.addEventListener(type, syncButtons);
  bindBookingValidation(form, ctx, person);
  if (imported) $('#clear-handoff').onclick = () => {
    // 只撤掉带入的值。用户改过的格子、日期和商场不跟着清空。
    const names = clearImported();
    untouched.clear();
    for (const name of names) {
      if (name === 'plan' || Object.hasOwn(carried || {}, name)) continue;
      for (const input of controls(form, name)) {
        if (input.type === 'checkbox') input.checked = false;
        else input.value = '';
      }
    }
    if (names.includes('plan')) {
      delete form.dataset.extras;
      delete form.dataset.dropped;
      delete form.dataset.trimmed;
      showChoice(form, { ...PLANS[0], extras: [], dropped: [] });
    }
    $('#clear-handoff').parentNode.remove();
    hint();
    form.dispatchEvent(new Event('input'));
    refresh();
    $('#plans').querySelector('input:checked')?.focus();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (submitting || gap()) return;
    submitting = true;
    syncButtons();
    handleForm(form, async () => {
      try {
        const brief = readBrief(form);
        const data = Object.fromEntries(new FormData(form));
        const order = book({
          date: data.date, mall: data.mall, meet: data.meet, brief, city: CONFIG.city, stylistId: id,
          start: Number(data.start), hours: Number(data.hours), adult: data.adult === 'on',
        }, person, taken(), ctx.state.config, dateString(ctx.now()), ctx.now());
        order.id = newId();
        if (ctx.server) order.phone = data.phone;
        ctx.state.orders.unshift(order);
        await ctx.save();
        clearBookingDraft();
        clearHandoff(Boolean(ctx.skin));
        if (ctx.server) ctx.server.openBooked(ctx);
        else ctx.go('confirmation/' + order.id);
      } catch (error) {
        if (error.field === 'start') {
          refresh();
          error.field = 'date';
        }
        throw error;
      }
    }, 'note').finally(() => {
      submitting = false;
      syncButtons();
    });
  };
}

// 付款前可能缺的几项，按表单从上往下排。
const GAPS = {
  date: '选日期', start: '选开始时间', mall: '选商场', occasion: '选场合', services: '选服务', note: '写补充说明', phone: '填手机号', adult: '确认年满 18 岁',
};

// 付款前还差哪几项。都齐了返回空数组。
export function bookingGaps(form, slotReady) {
  const { date, occasion, note, mall, adult, phone } = form.elements;
  const done = {
    // 没有日期就谈不上时段，只说缺日期。
    date: date.value, start: slotReady || !date.value, mall: mall.value,
    phone: !phone || /^1[3-9]\d{9}$/.test(phone.value), occasion: occasion.value, services: checkedServices(form).length,
    note: !note.required || !isBlank(note.value), adult: adult.checked,
  };
  return Object.keys(GAPS).filter(name => !done[name]);
}

// 总是说出第一个缺项，按钮和点击后的定位保持一致。
function payLabel(missing) {
  return missing.length ? '还差：' + GAPS[missing[0]] : PAY;
}

// 只带到缺的那一项。这里不弹浏览器气泡，它会遮住下面的内容；真正提交时才报错。
function goToGap(form, name) {
  const target = name === 'start' ? null : controls(form, name)[0];
  if (!target) {
    const slots = $('#slots');
    slots.scrollIntoView({ behavior: 'instant', block: 'center' });
    (slots.querySelector('input:checked') || slots.querySelector('input:enabled') || form.elements.date).focus({ preventScroll: true });
    return;
  }
  if (name === 'note') $('#more').open = true;
  (target.closest('label, fieldset') || target).scrollIntoView({ behavior: 'instant', block: 'center' });
  target.focus({ preventScroll: true });
}

export function updateSlots(slots, selection, person, orders, date, hours, now, autoSelect = true) {
  for (const slot of slots) {
    slot.disabled = !slotAvailable(person, orders, date, Number(slot.value), hours, now);
    if (slot.disabled) slot.checked = false;
  }
  if (selection.slotDate !== date) delete selection.reselect;
  selection.slotDate = date;
  let selected;
  let reason = '';
  if (selection.requested) {
    const requested = slots.find(slot => slot.value === selection.requested);
    if (!requested || requested.disabled) selection.reselect = 'true';
    if (selection.reselect && requested && !requested.disabled) reason = '时长改了，请再选一次开始时间。';
    else if (selection.reselect) {
      reason = selection.requested + ':00 ' + (selection.picked ? '约不了，请重选' : '这天约不了，请选一个') + '连续 ' + hours + ' 小时的时段。';
    } else selected = requested;
  } else {
    selected = slots.find(slot => slot.checked);
    if (!selected && autoSelect) selected = slots.find(slot => !slot.disabled);
    if (selected) selection.requested = selected.value;
  }
  for (const slot of slots) slot.checked = slot === selected;
  return { selected, reason };
}

export function bookingTotal(duration, services, config) {
  return {
    amount: '合计 ' + yuan(price(duration, config).paid),
    durationLabel: planTitle(duration, services) + ' · ' + duration + ' 小时',
  };
}

// 选中的方案始终跟着时长和服务走，不在三档里就显示“自选服务”。
function syncPlan(form, duration, services, amount) {
  const id = planFor(duration, services)?.id || 'custom';
  for (const input of form.querySelectorAll('[name=plan]')) input.checked = input.value === id;
  $('#plan-custom').hidden = id !== 'custom';
  $('#plan-custom-text').textContent = duration + ' 小时 · ' + amount.replace('合计 ', '') + '，服务按下面勾选的来';
}

// 改时长后换到同时长的那一档，服务一起换。没有这一档，或核心服务是客户自己去掉的，就保留现在的服务。
// 只改时长不会勾回客户去掉的项。
export function followHours(form) {
  const hours = Number(form.elements.hours.value);
  const services = checkedServices(form);
  const current = form.elements.plan.value;
  const plan = PLANS.find(entry => entry.hours === hours);
  const fits = planFor(hours, services);
  if (!plan || current === fits?.id || (!fits && form.dataset.trimmed)) return;
  const wanted = planServices(form, plan);
  if (services.join() === wanted.join()) return;
  form.elements.plan.value = planFor(hours, wanted)?.id || 'custom';
  applyPlan(form, plan);
}

function showChoice(form, choice) {
  if (!choice) return;
  form.elements.hours.value = String(choice.hours);
  for (const item of form.querySelectorAll('[name=services]')) item.checked = choice.services.includes(item.value);
  if (choice.extras.length) form.dataset.extras = choice.extras.join(',');
  if (choice.dropped.length) form.dataset.dropped = choice.dropped.join(',');
  if (choice.trimmed) form.dataset.trimmed = 'true';
}

// 表单上显示的就是这次的选择，返回名录、换人和付款都用它。
function rememberChoice(form) {
  const wasSaved = planChoice.isSaved();
  const changed = planChoice.edit({
    hours: Number(form.elements.hours.value), services: checkedServices(form),
    extras: (form.dataset.extras || '').split(','), dropped: (form.dataset.dropped || '').split(','), trimmed: form.dataset.trimmed === 'true',
  });
  if (changed && wasSaved && !planChoice.isSaved()) notify('浏览器没存下你改的方案。这次照常能约，刷新后要重选。');
}

function carry(form, name, choices) {
  if (name === 'start') {
    if (form.dataset.picked) carried = { ...carried, start: form.dataset.requested };
  } else if (CARRIED.includes(name)) {
    const group = controls(form, name);
    const many = ['radio', 'checkbox'].includes(group[0].type);
    carried = { ...carried, [name]: many ? group.filter(input => input.checked).map(input => input.value) : group[0].value };
  } else return;
  const source = SOURCES[name];
  if (source) carried.from = { ...carried.from, [source]: choices[source] };
  if (TAB_KEPT.includes(name)) keepCarried();
}

function restoreCarried(form, choices) {
  const { scene, time } = choices;
  for (const name of CARRIED) {
    if (carried?.[name] === undefined) continue;
    for (const input of controls(form, name)) {
      if (Array.isArray(carried[name])) input.checked = carried[name].includes(input.value);
      else input.value = carried[name];
    }
  }
  // 回首页又换了场合或时间，以新选的为准；没换就用上次填的。
  // 旧的那份同时换成新的，之后只改身高这类资料，不会再把它带回来。
  const newer = key => choices[key] && carried?.from?.[key] !== choices[key];
  const replace = key => {
    if (carried?.from?.[key] === undefined) return;
    for (const name of Object.keys(SOURCES)) if (SOURCES[name] === key) carry(form, name, choices);
  };
  const found = OCCASIONS.find(entry => entry.scene === scene);
  if (found && newer('scene')) {
    form.elements.occasion.value = found.id;
    replace('scene');
  }
  const start = newer('time') ? time : carried?.start;
  if (start) Object.assign(form.dataset, { requested: start, picked: 'true' });
  if (newer('time')) replace('time');
}

// 客户去掉过的不勾回，去掉后凑不成这一档就显示“自选服务”；主动点整档时，会先清掉这份记录。
function planServices(form, plan) {
  const extras = (form.dataset.extras || '').split(',');
  const dropped = (form.dataset.dropped || '').split(',');
  return SERVICES.map(item => item.id).filter(id => (plan.services.includes(id) && !dropped.includes(id)) || extras.includes(id));
}

export function applyPlan(form, plan) {
  const { hours } = form.elements;
  hours.value = plan.hours;
  const services = form.querySelectorAll('[name=services]');
  const wanted = planServices(form, plan);
  delete form.dataset.trimmed;
  for (const item of services) item.checked = wanted.includes(item.value);
  services[0].dispatchEvent(new Event('input', { bubbles: true }));
  hours.dispatchEvent(new Event('change', { bubbles: true }));
}

export function stickyReady(slotsTop, formBottom, viewportHeight, barHeight) {
  return slotsTop + 44 <= viewportHeight - barHeight && formBottom > 0;
}

// 底部按钮按顺序带路：先看方案，再选时间，两样都看过才和主按钮一样。
export function stickyStep(plans, slotsTop, formBottom, viewportHeight, barHeight) {
  if (stickyReady(slotsTop, formBottom, viewportHeight, barHeight)) return 'pay';
  return plans.top > 120 && plans.bottom > viewportHeight - barHeight ? 'plan' : 'time';
}

export function bindStickyBar(ctx, form, stickyPay, mainPay, gap) {
  const bar = $('#sticky-booking-bar');
  const inView = element => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  };
  const plans = $('#plans');
  const slots = $('#slots');
  const currentStep = () => stickyStep(plans.getBoundingClientRect(), slots.getBoundingClientRect().top,
    form.getBoundingClientRect().bottom, window.innerHeight, bar.offsetHeight);
  const sync = () => {
    const mobile = window.innerWidth <= 820;
    const hide = !mobile || inView(mainPay);
    const step = currentStep();
    // 和主按钮同名时，读屏和 Tab 键只到主按钮，不会听到两个支付。
    const echo = step === 'pay';
    const label = echo ? mainPay.textContent : { plan: '选方案和时间', time: '选时间' }[step];
    if (stickyPay.textContent !== label) stickyPay.textContent = label;
    stickyPay.type = echo ? mainPay.type : 'button';
    stickyPay.setAttribute('data-step', step);
    stickyPay.disabled = mainPay.disabled;
    if ((hide || echo) && bar.contains(document.activeElement) && mobile && !mainPay.disabled) mainPay.focus({ preventScroll: true });
    bar.classList.toggle('is-hidden', hide);
    bar.inert = hide;
    bar.setAttribute('aria-hidden', String(hide));
    stickyPay.tabIndex = hide || echo ? -1 : 0;
    stickyPay.setAttribute('aria-hidden', String(echo));
  };
  // 点它不拿焦点：焦点在上面时，浏览器会让 aria-hidden 失效，读屏又会听到两个支付。
  stickyPay.onmousedown = event => event.preventDefault();
  stickyPay.onclick = event => {
    const step = currentStep();
    if (stickyPay.type === 'submit' && step === 'pay' && !gap()) return;
    event.preventDefault();
    if (step === 'pay') {
      if (gap()) goToGap(form, gap());
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const section = step === 'plan' ? plans : slots;
    section.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: step === 'plan' ? 'start' : 'center' });
    const target = section.querySelector('input:checked') || section.querySelector('input:enabled') || form.elements.date;
    target.focus({ preventScroll: true });
  };
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  ctx.onCleanup?.(() => {
    window.removeEventListener('scroll', sync);
    window.removeEventListener('resize', sync);
  });
  return sync;
}

const MORE_FIELDS = ['age', 'height', 'weight', 'size', 'styles', 'goals', 'avoid', 'note'];

function profileMarkup(privacy = PROFILE_COPY.privacy) {
  const select = (name, label, values, required = false) => '<label class="profile-group">' + label
    + '<select name="' + name + '"' + (required ? ' required' : '') + '><option value="">请选择</option>'
    + values.map(x => option(x.id || x, x.label || x)).join('') + '</select></label>';
  const choices = (name, label, values) => '<fieldset class="profile-group choice-group"><legend>' + label + '</legend>'
    + values.map(x => '<label class="choice-chip"><input type="checkbox" name="' + name + '" value="' + esc(x.id || x) + '"'
      + (name === 'services' && PLANS[0].services.includes(x.id) ? ' checked' : '') + '>' + esc(x.short || x.label || x) + '</label>').join('')
    + '</fieldset>';
  return [
    '<section class="profile-form full"><h3>' + esc(PROFILE_COPY.title) + '</h3>',
    '<p>' + esc(PROFILE_COPY.lead) + '</p><p>' + esc(privacy) + '</p>',
    select('occasion', '场合 *', OCCASIONS, true), choices('services', '想做什么 *', SERVICES),
    '<p class="field-hint" id="analysis-note" hidden style="display:none">颜色和版型建议、第二套搭配，要约满 3 小时并选上服装搭配。</p>',
    '<div class="profile-pair">' + select('gender', '性别', GENDERS) + select('budget', '买衣服的预算', GOODS_BUDGETS) + '</div>',
    '<details class="profile-more" id="more"><summary><span>' + esc(PROFILE_COPY.more) + '</span><small id="more-note" aria-live="polite"></small></summary>',
    '<div class="profile-pair">' + select('age', '年龄段', AGE_RANGES),
    '<label class="profile-group">平时尺码<input name="size" maxlength="500" placeholder="' + esc(PROFILE_COPY.sizePlaceholder) + '"></label>',
    '<label class="profile-group">身高 cm<input name="height" type="number" min="120" max="220" step="1"></label>',
    '<label class="profile-group">体重 kg<input name="weight" type="number" min="30" max="200" step="0.1"></label></div>',
    choices('styles', '喜欢的风格（最多 3 个）', STYLES), choices('goals', '最想达到的效果', GOALS),
    '<label class="profile-group">不想要的<textarea name="avoid" maxlength="500" placeholder="' + esc(PROFILE_COPY.avoidPlaceholder) + '"></textarea></label>',
    '<label class="profile-group"><span>补充说明<span id="note-required"></span></span><textarea name="note" maxlength="500"></textarea></label>',
    '</details></section>',
  ].join('');
}
