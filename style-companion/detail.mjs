import { PLANS, PLAN_NOTE, SERVICE_STEPS, OCCASIONS, SERVICES, GENDERS, AGE_RANGES, STYLES, GOALS, GOODS_BUDGETS, PROFILE_COPY } from './service-content.mjs';
import { readBrief } from './brief.mjs';
import { CONFIG } from './config.mjs';
import { bindBookingValidation } from './booking-validation.mjs';
import { book, newId, price, slotAvailable, firstBookableDate, REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, times, verification, boundary, mallDisclaimer, dateString, badges, rating, handleForm, liveModeration } from './ui.mjs';
import { getStylistGallery } from './looks.mjs';
import { readSavedPlan } from './plan-choice.mjs';

export function detail(ctx, id) {
  const index = ctx.state.stylists.findIndex(entry => entry.id === id);
  const person = index >= 0 ? ctx.state.stylists[index] : null;
  if (!person || person.status !== 'approved') {
    $('#main').innerHTML = '<p class="empty">该搭配师当前不可预约。</p>';
    return;
  }
  const date = firstBookableDate(person, ctx.state.orders, ctx.now());
  const reviews = ctx.state.orders.filter(order => order.stylistId === id && order.reviews.customer);
  const gallery = getStylistGallery(person, index);
  const mainImg = gallery[0];
  const secondaryImgs = gallery.slice(1);
  const ratingClass = person.rating === null ? 'status is-new' : 'status';

  $('#main').innerHTML = [
    '<a class="back-link" href="#home">← 返回全部搭配师</a>',
    '<div class="detail-head">',
    '<div>',
    '<p class="section-eyebrow">广州 · ' + esc(person.area) + '</p>',
    '<h1 class="detail-title">' + esc(person.name) + '</h1>',
    '</div>',
    '<span class="' + ratingClass + '">' + rating(person) + '</span>',
    '</div>',
    '<div class="detail-split">',
    '<section class="detail-showcase">',
    '<div class="detail-gallery" aria-label="风格示意图画廊">',
    '<figure class="detail-gallery-main">',
    '<img src="' + esc(mainImg.src) + '" width="' + mainImg.width + '" height="' + mainImg.height + '" alt="' + esc(mainImg.alt) + '" decoding="async">',
    '<figcaption class="look-badge">造型示意图 · 非本人照片或真实作品</figcaption>',
    '</figure>',
    '<div class="detail-gallery-side">',
    secondaryImgs.map(item => [
      '<figure class="detail-gallery-sub">',
      '<img src="' + esc(item.src) + '" width="' + item.width + '" height="' + item.height + '" alt="' + esc(item.alt) + '" loading="lazy" decoding="async">',
      '<figcaption>' + esc(item.caption) + '</figcaption>',
      '</figure>',
    ].join('')).join(''),
    '</div>',
    '</div>',
    '<div class="panel detail-profile">',
    badges(person),
    '<p class="detail-bio">' + esc(person.bio) + '</p>',
    '<dl class="detail-facts">',
    '<div><dt>擅长场景</dt><dd>' + esc(person.scene) + '</dd></div>',
    '<div><dt>商品预算参考</dt><dd>' + esc(person.budget) + '</dd></div>',
    '<div><dt>服务单价</dt><dd>' + yuan(ctx.state.config.hourlyCents) + ' / 小时</dd></div>',
    '<div><dt>可约时段</dt><dd>每日 ' + person.available[0] + ':00–' + person.available[1] + ':00</dd></div>',
    '</dl>',
    '<section><h2>这次会怎么进行</h2><ol class="service-steps">',
    SERVICE_STEPS.map((step, i) => '<li class="service-step"><span class="service-step-num">0' + (i + 1)
      + '</span><h3>' + esc(step.title)
      + '</h3><p>' + esc(step.text) + '</p></li>').join(''),
    '</ol></section>',
    verification,
    '<p class="warning">' + boundary + '。</p>',
    '<div class="detail-reviews">',
    '<h3>客户评价</h3>',
    person.sampleReview ? '<blockquote>“' + esc(person.sampleReview) + '”<small>虚构示例评价</small></blockquote>' : '<p class="muted">新入驻，暂无评价。</p>',
    reviews.map(order => '<p class="detail-review-row">★ ' + order.reviews.customer.stars + ' · ' + esc(order.reviews.customer.text) + '</p>').join(''),
    '</div>',
    '</div>',
    '</section>',
    '<section class="panel booking-panel" aria-label="预约陪逛">',
    '<p class="section-eyebrow">预约陪逛 · 本地演示</p>',
    '<h2>安排一次清晰轻松的逛街</h2>',
    '<p class="muted booking-hours">每天 ' + person.available[0] + ':00–' + person.available[1] + ':00 可约 · ' + yuan(ctx.state.config.hourlyCents) + ' / 小时</p>',
    '<form id="booking" class="form-grid">',
    '<fieldset class="plan-options full"><legend>服务方案</legend>',
    PLANS.map((plan, index) => [
      '<label class="plan-card"><input type="radio" name="plan" value="' + esc(plan.id) + '"' + (!index ? ' checked' : '') + '>',
      '<strong>' + esc(plan.title) + '</strong><span>' + plan.hours + ' 小时 · ' + yuan(price(plan.hours, ctx.state.config).paid) + '</span>',
      '<span>' + esc(plan.text) + '</span></label>',
    ].join('')).join(''),
    '</fieldset><p class="full">' + esc(PLAN_NOTE) + '</p>',
    '<label>日期<input type="date" name="date" min="' + date + '" value="' + date + '" required></label>',
    '<label>时长<select name="hours">' + [1, 2, 3, 4, 5, 6, 7, 8].map(hours => option(hours, hours + ' 小时')).join('') + '</select></label>',
    '<fieldset class="full slot-options" id="slots"><legend class="slot-label">选择可约时段（不可约时段已禁用）</legend>',
    times.map(t => '<label class="slot-option"><input type="radio" name="start" value="' + t + '" required>' + t + ':00</label>').join(''),
    '<span id="slot-problem" class="field-error full" role="alert"></span></fieldset>',
    '<label>公共商场<select name="mall" required>' + options(CONFIG.malls.filter(mall => mall.area === person.area).map(mall => mall.name)) + '</select></label>',
    profileMarkup(),
    '<label class="full booking-consent"><input name="adult" type="checkbox" required>我已年满 18 岁，同意公共区域陪逛及服务边界</label>',
    '<div class="total full" id="total" aria-live="polite" aria-atomic="true"><strong id="total-amount"></strong><span id="total-summary"></span></div>',
    '<p class="full subtle booking-disclaimer">' + REFUND_COPY + '。本单服务费，不含商品和交通。<br>' + mallDisclaimer + '</p>',
    '<button type="submit" class="full booking-submit" id="pay">模拟支付并预约</button>',
    '<small class="full muted">仅生成本地演示订单，不扣款。</small></form></section></div>',
    '<div id="sticky-booking-bar" class="sticky-booking-bar" aria-label="快捷预约栏">',
    '<div class="sticky-booking-info"><strong id="sticky-total"></strong><small id="sticky-summary"></small></div>',
    '<button type="button" form="booking" id="sticky-pay" class="sticky-booking-btn">选时间和需求</button>',
    '</div>',
  ].join('');

  const form = $('#booking');
  liveModeration(form, ['note', 'size', 'avoid']);
  const { occasion, note, hours, date: dateInput } = form.elements;
  const hint = () => {
    note.placeholder = OCCASIONS.find(entry => entry.id === occasion.value)?.hint || '';
    note.required = occasion.value === 'other';
    $('#note-required').textContent = note.required ? ' *' : '';
  };
  try {
    const scene = sessionStorage.getItem('style-companion-scene');
    const found = scene && OCCASIONS.find(entry => entry.scene === scene);
    if (found) occasion.value = found.id;
  } catch { /* 隐私模式下仍可手动选择场合。 */ }
  const saved = readSavedPlan();
  if (saved) {
    form.elements.plan.value = saved.plan.id;
    applyPlan(form, saved.plan);
    hours.value = saved.hours;
    if (person.available[1] - person.available[0] >= saved.hours) {
      dateInput.value = firstBookableDate(person, ctx.state.orders, ctx.now(), saved.hours);
    }
  }
  occasion.onchange = hint;
  hint();

  const slots = [...form.querySelectorAll('[name=start]')];
  const mainPay = $('#pay');
  const stickyPay = $('#sticky-pay');
  let lastTotal = '';
  let lastSummary = '';
  let submitting = false;
  let hasValidSlot = false;

  const syncButtons = () => {
    mainPay.disabled = submitting || !hasValidSlot;
    stickyPay.disabled = submitting || (stickyPay.type === 'submit' && !hasValidSlot);
  };
  bindStickyBar(ctx, form, stickyPay, mainPay, syncButtons);

  function refresh() {
    const duration = Number(hours.value);
    const selectedDate = dateInput.value;
    const now = ctx.now();
    const { selected, reason } = updateSlots(slots, form.dataset, person, ctx.state.orders, selectedDate, duration, now);
    const problem = $('#slot-problem');
    if (problem.textContent !== reason) problem.textContent = reason;
    hasValidSlot = Boolean(selected);
    syncButtons();
    const range = selected ? selected.value + ':00–' + (Number(selected.value) + duration) + ':00' : '';
    const { amount, durationLabel } = bookingTotal(duration, form.elements.plan.value, ctx.state.config);
    const summary = selected ? selectedDate + ' · ' + range + '（' + durationLabel + '）'
      : reason || '当前日期暂无可约的连续 ' + duration + ' 小时时段';
    if (lastTotal === amount && lastSummary === summary) return;
    const total = $('#total');
    total.innerHTML = '<strong id="total-amount">' + esc(amount) + '</strong><span id="total-summary">' + esc(summary) + '</span>';
    if (lastTotal && lastTotal !== amount) {
      total.classList.remove('is-updated');
      void total.offsetWidth;
      total.classList.add('is-updated');
    }
    lastTotal = amount;
    lastSummary = summary;
    $('#sticky-total').textContent = amount;
    $('#sticky-summary').textContent = selected ? selectedDate + ' ' + range : '请更换日期、时段或时长';
  }
  form.addEventListener('change', event => {
    if (event.target.name !== 'services') return;
    const extras = new Set((form.dataset.extras || '').split(',').filter(Boolean));
    if (event.target.checked) extras.add(event.target.value);
    else extras.delete(event.target.value);
    form.dataset.extras = [...extras].join(',');
  });
  for (const input of form.querySelectorAll('[name=plan]')) {
    input.onchange = () => {
      const plan = PLANS.find(entry => entry.id === input.value);
      applyPlan(form, plan);
    };
  }
  const selectSlot = event => {
    if (event.target.name !== 'start' || !event.target.checked) return;
    form.dataset.requested = event.target.value;
    delete form.dataset.reselect;
    refresh();
  };
  $('#slots').addEventListener('change', selectSlot);
  $('#slots').addEventListener('click', selectSlot);
  form.addEventListener('restorebooking', refresh);
  dateInput.onchange = refresh;
  hours.onchange = refresh;
  refresh();
  bindBookingValidation(form, ctx, person);
  form.onsubmit = event => {
    event.preventDefault();
    if (submitting || !hasValidSlot) return;
    submitting = true;
    syncButtons();
    handleForm(form, async () => {
      try {
        const brief = readBrief(form);
        const data = Object.fromEntries(new FormData(form));
        const order = book({
          date: data.date, mall: data.mall, brief, city: CONFIG.city, stylistId: id,
          start: Number(data.start), hours: Number(data.hours), adult: data.adult === 'on',
        }, person, ctx.state.orders, ctx.state.config, dateString(ctx.now()), ctx.now());
        order.id = newId();
        ctx.state.orders.unshift(order);
        await ctx.save();
        ctx.go('confirmation/' + order.id);
        ctx.notify('模拟支付成功，订单待接单，已生成预约邀约函（演示）。');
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

export function updateSlots(slots, selection, person, orders, date, hours, now) {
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
    if (selection.reselect) {
      reason = selection.requested + ':00 原时段已失效，请重选连续 ' + hours + ' 小时的时段。';
    } else selected = requested;
  } else {
    selected = slots.find(slot => slot.checked) || slots.find(slot => !slot.disabled);
    if (selected) selection.requested = selected.value;
  }
  for (const slot of slots) slot.checked = slot === selected;
  return { selected, reason };
}

export function bookingTotal(duration, planId, config) {
  const custom = PLANS.find(plan => plan.id === planId)?.hours !== duration;
  return {
    amount: '合计 ' + yuan(price(duration, config).paid),
    durationLabel: (custom ? '已改为 ' : '') + duration + ' 小时',
  };
}

export function applyPlan(form, plan) {
  const { hours } = form.elements;
  hours.value = plan.hours;
  const services = form.querySelectorAll('[name=services]');
  const extras = (form.dataset.extras || '').split(',');
  for (const item of services) item.checked = plan.services.includes(item.value) || extras.includes(item.value);
  services[0].dispatchEvent(new Event('input', { bubbles: true }));
  hours.dispatchEvent(new Event('change', { bubbles: true }));
}

export function stickyReady(slotsTop, formBottom, viewportHeight, barHeight) {
  return slotsTop + 44 <= viewportHeight - barHeight && formBottom > 0;
}

function bindStickyBar(ctx, form, stickyPay, mainPay, syncButtons) {
  const bar = $('#sticky-booking-bar');
  const inView = element => {
    const rect = element.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight;
  };
  const slots = $('#slots');
  const readyToPay = () => stickyReady(slots.getBoundingClientRect().top, form.getBoundingClientRect().bottom,
    window.innerHeight, bar.offsetHeight);
  const sync = () => {
    const mobile = window.innerWidth <= 820;
    const hide = !mobile || inView(mainPay);
    const ready = readyToPay();
    if (stickyPay.type !== (ready ? 'submit' : 'button')) {
      stickyPay.type = ready ? 'submit' : 'button';
      stickyPay.textContent = ready ? mainPay.textContent : '选时间和需求';
      syncButtons();
    }
    if (hide && bar.contains(document.activeElement) && mobile && !mainPay.disabled) mainPay.focus({ preventScroll: true });
    bar.classList.toggle('is-hidden', hide);
    bar.inert = hide;
    bar.setAttribute('aria-hidden', String(hide));
    stickyPay.tabIndex = hide ? -1 : 0;
  };
  stickyPay.onclick = event => {
    if (stickyPay.type === 'submit' && readyToPay()) return;
    event.preventDefault();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    slots.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'center' });
    const target = slots.querySelector('input:checked') || slots.querySelector('input:enabled') || form.elements.date;
    target.focus({ preventScroll: true });
  };
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  sync();
  ctx.onCleanup?.(() => {
    window.removeEventListener('scroll', sync);
    window.removeEventListener('resize', sync);
  });
}

function profileMarkup() {
  const select = (name, label, values, required = false) => '<label class="profile-group">' + label
    + '<select name="' + name + '"' + (required ? ' required' : '') + '><option value="">请选择</option>'
    + values.map(x => option(x.id || x, x.label || x)).join('') + '</select></label>';
  const choices = (name, label, values) => '<fieldset class="profile-group choice-group"><legend>' + label + '</legend>'
    + values.map(x => '<label class="choice-chip"><input type="checkbox" name="' + name + '" value="' + esc(x.id || x) + '"'
      + (name === 'services' && PLANS[0].services.includes(x.id) ? ' checked' : '') + '>' + esc(x.label || x) + '</label>').join('')
    + '</fieldset>';
  return [
    '<section class="profile-form full"><h3>' + esc(PROFILE_COPY.title) + '</h3>',
    '<p>' + esc(PROFILE_COPY.lead) + '</p><p>' + esc(PROFILE_COPY.privacy) + '</p>',
    select('occasion', '场合 *', OCCASIONS, true), choices('services', '想做什么 *', SERVICES),
    select('gender', '性别', GENDERS), select('age', '年龄段', AGE_RANGES),
    '<label class="profile-group">身高 cm<input name="height" type="number" min="120" max="220" step="1"></label>',
    '<label class="profile-group">体重 kg<input name="weight" type="number" min="30" max="200" step="0.1"></label>',
    '<label class="profile-group">平时尺码<input name="size" maxlength="500" placeholder="' + esc(PROFILE_COPY.sizePlaceholder) + '"></label>',
    choices('styles', '喜欢的风格（最多 3 个）', STYLES), choices('goals', '想要的效果', GOALS),
    '<label class="profile-group">不想要的<textarea name="avoid" maxlength="500" placeholder="' + esc(PROFILE_COPY.avoidPlaceholder) + '"></textarea></label>',
    select('budget', '商品预算', GOODS_BUDGETS),
    '<label class="profile-group">补充说明<span id="note-required"></span><textarea name="note" maxlength="500"></textarea></label></section>',
  ].join('');
}
