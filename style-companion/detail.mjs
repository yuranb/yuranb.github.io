import { CONFIG } from './config.mjs';
import { bindBookingValidation } from './booking-validation.mjs';
import { book, price, slotAvailable, firstBookableDate, REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, times, verification, boundary, mallDisclaimer, dateString, badges, rating, checkedText, handleForm, liveModeration } from './ui.mjs';
import { getStylistGallery } from './looks.mjs';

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
    '<span class="look-plate-monogram" aria-hidden="true">' + esc(mainImg.initial || person.name.slice(-1)) + '</span>',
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
    '<label>日期<input type="date" name="date" min="' + date + '" value="' + date + '" required></label>',
    '<label>时长<select name="hours">' + [1, 2, 3, 4, 5, 6, 7, 8].map(hours => option(hours, hours + ' 小时')).join('') + '</select></label>',
    '<div class="full"><p id="slot-label" class="slot-label">选择可约时段（不可约时段已禁用）</p><div id="slots" class="slots" role="group" aria-labelledby="slot-label"></div></div>',
    '<label>开始时段<select name="start" required>' + times.map(time => option(time, time + ':00')).join('') + '</select></label>',
    '<label>公共商场<select name="mall" required>' + options(CONFIG.malls.filter(mall => mall.area === person.area).map(mall => mall.name)) + '</select></label>',
    '<label class="full">需求说明<textarea name="note" maxlength="500" required aria-describedby="booking-note-error" placeholder="例如：挑两套通勤装，商品预算 800 元。不要填写联系方式。"></textarea><span id="booking-note-error" class="field-error" role="alert"></span></label>',
    '<label class="full booking-consent"><input name="adult" type="checkbox" required>我已年满 18 岁，同意公共区域陪逛及服务边界</label>',
    '<div class="total full" id="total"><strong id="total-amount"></strong><span id="total-summary"></span></div>',
    '<p class="full subtle booking-disclaimer">' + REFUND_COPY + '。本单服务费，不含商品和交通。<br>' + mallDisclaimer + '</p>',
    '<button type="submit" class="full booking-submit" id="pay">模拟支付并预约</button>',
    '<small class="full muted">仅生成本地演示订单，不扣款。</small></form></section></div>',
    '<div id="sticky-booking-bar" class="sticky-booking-bar" aria-label="快捷预约栏">',
    '<div class="sticky-booking-info"><strong id="sticky-total"></strong><small id="sticky-summary"></small></div>',
    '<button type="submit" form="booking" id="sticky-pay" class="sticky-booking-btn">模拟支付并预约</button>',
    '</div>',
  ].join('');

  const form = $('#booking');
  liveModeration(form, ['note']);
  const stickyBar = $('#sticky-booking-bar');
  const stickyPay = $('#sticky-pay');
  const mainPay = $('#pay');
  let lastTotal = '';
  let hasValidSlot = false;
  let submitting = false;

  const syncButtons = () => {
    const disabled = !hasValidSlot || submitting;
    mainPay.disabled = disabled;
    stickyPay.disabled = disabled;
  };

  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 820px)') : null;
  let payVisible = false;
  const syncStickyVisibility = visible => {
    payVisible = Boolean(visible);
    const isMobile = mq ? mq.matches : window.innerWidth <= 820;
    const hide = !isMobile || payVisible;
    if (hide && stickyBar.contains(document.activeElement) && isMobile && !mainPay.disabled) {
      mainPay.focus({ preventScroll: true });
    }
    stickyBar.classList.toggle('is-hidden', hide);
    if (hide) {
      stickyBar.setAttribute('aria-hidden', 'true');
      stickyBar.inert = true;
      stickyPay.tabIndex = -1;
    } else {
      stickyBar.removeAttribute('aria-hidden');
      stickyBar.inert = false;
      stickyPay.tabIndex = 0;
    }
  };
  const checkPayInView = () => {
    const rect = mainPay.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    return rect.bottom > 0 && rect.top < vh;
  };
  const onMqChange = () => syncStickyVisibility(checkPayInView());
  let payObserver = null;
  if (typeof IntersectionObserver === 'function') {
    payObserver = new IntersectionObserver(entries => {
      const entry = entries[0];
      syncStickyVisibility(Boolean(entry?.isIntersecting));
    }, { threshold: 0.05 });
    payObserver.observe(mainPay);
  }
  const onWinScroll = payObserver ? null : () => syncStickyVisibility(checkPayInView());
  if (mq?.addEventListener) mq.addEventListener('change', onMqChange);
  else if (mq?.addListener) mq.addListener(onMqChange);
  if (onWinScroll) window.addEventListener('scroll', onWinScroll, { passive: true });
  syncStickyVisibility(checkPayInView());
  ctx.onCleanup?.(() => {
    payObserver?.disconnect();
    if (mq?.removeEventListener) mq.removeEventListener('change', onMqChange);
    else if (mq?.removeListener) mq.removeListener(onMqChange);
    if (onWinScroll) window.removeEventListener('scroll', onWinScroll);
  });

  const refresh = () => {
    const start = form.elements.start;
    const hours = Number(form.elements.hours.value);
    const selectedDate = form.elements.date.value;
    const now = ctx.now();
    for (const entry of start.options) {
      entry.disabled = !slotAvailable(person, ctx.state.orders, selectedDate, Number(entry.value), hours, now);
    }
    const valid = [...start.options].filter(entry => !entry.disabled);
    if (start.selectedOptions[0]?.disabled) start.value = valid[0]?.value || '';
    $('#slots').innerHTML = times.map(time => {
      const available = slotAvailable(person, ctx.state.orders, selectedDate, time, hours, now);
      return '<button type="button" class="quiet slot" data-slot="' + time + '"'
        + (available ? '' : ' disabled') + ' aria-pressed="' + (start.value === String(time)) + '">' + time + ':00</button>';
    }).join('');
    $('#slots').querySelectorAll('button').forEach(button => {
      button.onclick = () => {
        start.value = button.dataset.slot;
        refresh();
        start.focus();
      };
    });
    const amountText = '合计 ' + yuan(price(hours, ctx.state.config).paid);
    const rangeText = start.value
      ? selectedDate + ' · ' + start.value + ':00–' + (Number(start.value) + hours) + ':00（' + hours + ' 小时）'
      : '当前日期暂无可约的连续 ' + hours + ' 小时时段';
    const totalEl = $('#total');
    $('#total-amount').textContent = amountText;
    $('#total-summary').textContent = rangeText;
    if (lastTotal && lastTotal !== amountText) {
      totalEl.classList.remove('is-updated');
      void totalEl.offsetWidth;
      totalEl.classList.add('is-updated');
    }
    lastTotal = amountText;

    $('#sticky-total').textContent = amountText;
    $('#sticky-summary').textContent = start.value
      ? selectedDate + ' ' + start.value + ':00–' + (Number(start.value) + hours) + ':00'
      : '请更换日期、时段或时长';
    hasValidSlot = valid.length > 0;
    syncButtons();
  };
  form.elements.date.onchange = refresh;
  form.elements.hours.onchange = refresh;
  form.elements.start.onchange = refresh;
  refresh();
  form.onsubmit = event => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    syncButtons();
    handleForm(form, async () => {
      const note = checkedText(form, 'note');
      const data = Object.fromEntries(new FormData(form));
      const order = book({
        ...data, note, city: CONFIG.city, stylistId: id,
        start: Number(data.start), hours: Number(data.hours), adult: data.adult === 'on',
      }, person, ctx.state.orders, ctx.state.config, dateString(ctx.now()), ctx.now());
      order.id = crypto.randomUUID();
      ctx.state.orders.unshift(order);
      await ctx.save();
      ctx.go('confirmation/' + order.id);
      ctx.notify('模拟支付成功，已为您生成预约邀约函（演示）。');
    }, 'start').finally(() => {
      submitting = false;
      if (document.getElementById('pay') && document.getElementById('sticky-pay')) syncButtons();
    });
  };
  bindBookingValidation(form, ctx, person);
}
