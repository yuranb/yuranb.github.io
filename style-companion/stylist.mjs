import { CONFIG } from './config.mjs';
import { apply } from './rules.mjs';
import { $, esc, yuan, options, option, verification, checkedText, handleForm, liveModeration } from './ui.mjs';
import { orderCard, bindOrders } from './orders.mjs';

export function defaultStylist(state) {
  const pending = state.orders.find(order => ['待接单', '已接单', '服务中', '待确认'].includes(order.status)
    && state.stylists.some(person => person.id === order.stylistId && person.status === 'approved'));
  return pending?.stylistId || state.activeStylist;
}

export function desk(ctx) {
  if (!$('#active-stylist')) {
    ctx.state.activeStylist = defaultStylist(ctx.state);
  }
  const person = ctx.state.stylists.find(entry => entry.id === ctx.state.activeStylist);
  const orders = ctx.state.orders.filter(order => order.stylistId === person.id);
  $('#main').innerHTML = [
    '<p class="eyebrow">搭配师工作室</p><h1>接单台</h1>',
    '<label>正在体验的搭配师<select id="active-stylist">',
    ctx.state.stylists.map(entry => option(entry.id, entry.name + ' · ' + ({ approved: '已审核', pending: '待审核', suspended: '已暂停' })[entry.status])).join(''),
    '</select></label><p>演示默认到手 ' + yuan(ctx.state.config.stylistCents) + '/小时，不保证单量。每单按预约时的分成快照结算。</p>',
    verification,
    person.suspensionReason ? '<p class="warning">暂停理由：' + esc(person.suspensionReason) + '</p>' : '',
    orders.length ? orders.map(order => orderCard(ctx, order)).join('') : '<p class="empty">暂时没有订单。</p>',
  ].join('');
  $('#active-stylist').value = person.id;
  $('#active-stylist').onchange = event => ctx.run(async () => {
    ctx.state.activeStylist = event.target.value;
    await ctx.save();
    ctx.render();
  });
  bindOrders(ctx);
  if (person.status !== 'approved') {
    document.querySelectorAll('[data-action]').forEach(button => {
      button.disabled = true;
      button.title = '账号待审核或已暂停';
    });
  }
}

export function application(ctx) {
  $('#main').innerHTML = [
    '<div class="application"><p class="eyebrow">成为陪逛搭配师</p><h1>把搭配经验，变成一份可能。</h1>',
    '<p>演示默认到手 ' + yuan(ctx.state.config.stylistCents) + '/小时，不保证单量。</p>',
    '<div class="panel"><form id="application" class="form-grid">',
    '<label>昵称（虚构）<input name="name" required maxlength="20"></label>',
    '<label>城市<select name="city">' + options(CONFIG.openCities) + '</select></label>',
    '<label>服务商圈<select name="area">' + options(CONFIG.areas) + '</select></label>',
    '<label>风格<input name="styles" required maxlength="40"></label>',
    '<label>可约开始<select name="from">' + options(Array.from({ length: 11 }, (_, index) => index + 10)) + '</select></label>',
    '<label>可约结束<select name="to">' + options(Array.from({ length: 11 }, (_, index) => index + 11)) + '</select></label>',
    '<label>服务语言<select name="languages">' + options(['粤语 / 普通话', '普通话', '粤语']) + '</select></label>',
    '<label class="full">简介<textarea name="bio" required maxlength="500"></textarea></label>',
    '<p class="full subtle">实名状态：演示，未核验。学生认证状态：演示，未核验。无需证件、身份证号或真实个人资料。</p>',
    '<label class="full"><input type="checkbox" name="adult" required>我已年满 18 岁</label>',
    '<label class="full"><input type="checkbox" name="code" required>同意服务守则：仅限公共商场、10:00–21:00，禁止色情、变相交易和交换联系方式</label>',
    '<button>提交演示申请</button></form></div></div>',
  ].join('');
  const form = $('#application');
  liveModeration(form, ['name', 'styles', 'bio']);
  form.elements.to.value = '21';
  form.onsubmit = event => {
    event.preventDefault();
    handleForm(form, async () => {
      for (const name of ['name', 'styles', 'bio']) checkedText(form, name);
      const data = Object.fromEntries(new FormData(form));
      const person = apply({
        ...data, adult: data.adult === 'on', code: data.code === 'on',
        available: [Number(data.from), Number(data.to)],
      });
      person.id = crypto.randomUUID();
      ctx.state.stylists.push(person);
      ctx.state.activeStylist = person.id;
      await ctx.save();
      ctx.go('desk');
      ctx.notify('申请已保存为待审核，身份资料未核验。');
    }, 'bio');
  };
}
