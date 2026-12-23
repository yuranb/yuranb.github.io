import { CONFIG } from './config.mjs';
import { bindBookingValidation } from './booking-validation.mjs';
import { book, price, slotAvailable, firstBookableDate, REFUND_COPY } from './rules.mjs';
import { $, esc, yuan, option, options, times, verification, boundary, mallDisclaimer, dateString, badges, rating, checkedText, handleForm, liveModeration } from './ui.mjs';

export function detail(ctx, id) {
  const person = ctx.state.stylists.find(entry => entry.id === id);
  if (!person || person.status !== 'approved') {
    $('#main').innerHTML = '<p class="empty">该搭配师当前不可预约。</p>';
    return;
  }
  const date = firstBookableDate(person, ctx.state.orders, ctx.now());
  const reviews = ctx.state.orders.filter(order => order.stylistId === id && order.reviews.customer);
  $('#main').innerHTML = [
    '<a href="#home">← 所有搭配师</a><div class="section-head"><div>',
    '<p class="eyebrow">广州 · ' + esc(person.area) + '</p><h1>' + esc(person.name) + '</h1></div>',
    '<span class="status">' + rating(person) + '</span></div>',
    '<div class="split"><section class="panel">' + badges(person),
    '<p>' + esc(person.bio) + '</p><h3>擅长场景</h3><p>' + esc(person.scene) + '</p>',
    '<p>商品预算参考：' + esc(person.budget) + '；服务单价：' + yuan(ctx.state.config.hourlyCents) + '/小时。</p>',
    verification + '<p class="warning">' + boundary + '。</p>',
    '<h3>穿搭灵感</h3><div class="works"><div class="work">简洁线条<br>作品占位</div>',
    '<div class="work">色彩组合<br>作品占位</div><div class="work">日常衣橱<br>作品占位</div></div>',
    '<h3>客户评价</h3>',
    person.sampleReview ? '<p>“' + esc(person.sampleReview) + '”</p><small>虚构示例评价</small>' : '<p>新入驻，暂无评价。</p>',
    reviews.map(order => '<p>★ ' + order.reviews.customer.stars + ' · ' + esc(order.reviews.customer.text) + '</p>').join(''),
    '</section><section class="panel"><h2>预约陪逛</h2>',
    '<p>每天 ' + person.available[0] + ':00–' + person.available[1] + ':00 可约</p>',
    '<form id="booking" class="form-grid">',
    '<label>日期<input type="date" name="date" min="' + date + '" value="' + date + '" required></label>',
    '<label>时长<select name="hours">' + [1, 2, 3, 4, 5, 6, 7, 8].map(hours => option(hours, hours + ' 小时')).join('') + '</select></label>',
    '<div class="full"><p id="slot-label">选择可约时段（不可约时段已禁用）</p><div id="slots" class="slots" role="group" aria-labelledby="slot-label"></div></div>',
    '<label>开始时段<select name="start" required>' + times.map(time => option(time, time + ':00')).join('') + '</select></label>',
    '<label>公共商场<select name="mall" required>' + options(CONFIG.malls.filter(mall => mall.area === person.area).map(mall => mall.name)) + '</select></label>',
    '<label class="full">需求说明<textarea name="note" maxlength="500" required aria-describedby="booking-note-error" placeholder="例如：挑两套通勤装，商品预算 800 元。不要填写联系方式。"></textarea><span id="booking-note-error" class="field-error" role="alert"></span></label>',
    '<label class="full"><input name="adult" type="checkbox" required>我已年满 18 岁，同意公共区域陪逛及服务边界</label>',
    '<div class="total full" id="total"></div><p class="full subtle">' + REFUND_COPY + '。本单服务费，不含商品和交通。<br>' + mallDisclaimer + '</p>',
    '<button type="submit" class="full" id="pay">模拟支付并预约</button>',
    '<small class="full">仅生成本地演示订单，不扣款。</small></form></section></div>',
  ].join('');

  const form = $('#booking');
  liveModeration(form, ['note']);
  const refresh = () => {
    const start = form.elements.start;
    const hours = Number(form.elements.hours.value);
    const selectedDate = form.elements.date.value;
    for (const entry of start.options) {
      entry.disabled = !slotAvailable(person, ctx.state.orders, selectedDate, Number(entry.value), hours, ctx.now());
    }
    const valid = [...start.options].filter(entry => !entry.disabled);
    if (start.selectedOptions[0]?.disabled) start.value = valid[0]?.value || '';
    $('#slots').innerHTML = times.map(time => {
      const available = slotAvailable(person, ctx.state.orders, selectedDate, time, hours, ctx.now());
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
    $('#total').textContent = '合计 ' + yuan(price(hours, ctx.state.config).paid);
    $('#pay').disabled = !valid.length;
  };
  form.elements.date.onchange = refresh;
  form.elements.hours.onchange = refresh;
  form.elements.start.onchange = refresh;
  refresh();
  form.onsubmit = event => {
    event.preventDefault();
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
      ctx.go('orders');
      ctx.notify('模拟支付成功，等待搭配师接单。');
    }, 'start');
  };
  bindBookingValidation(form, ctx, person);
}
