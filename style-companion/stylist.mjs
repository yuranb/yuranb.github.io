import { CONFIG } from './config.mjs';
import { allocation, apply, newId, price } from './rules.mjs';
import { $, esc, yuan, options, option, verification, checkedText, handleForm, liveModeration, meetingRows } from './ui.mjs';
import { orderCard, bindOrders } from './orders.mjs';
import { readTab, writeTab } from './tab-draft.mjs';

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
    ctx.server ? ctx.server.deskTop(ctx, person, orders) : '<label>正在体验的搭配师<select id="active-stylist">'
      + ctx.state.stylists.map(entry => option(entry.id, entry.name + ' · ' + ({ approved: '已审核', pending: '待审核', suspended: '已暂停' })[entry.status])).join('')
      + '</select></label>' + (person.status === 'suspended' ? '<p class="warning">账号已暂停：做完手上的单，不再接新单。理由：' + esc(person.suspensionReason) + '</p>' : person.status === 'pending' ? '<p class="warning">账号待审核，暂不能接新单。</p>' : ''),
    '<p>每小时到手 ' + yuan(ctx.state.config.stylistCents) + '（演示，不保证单量），按客户下单时价格结算。</p>',
    verification,
    orders.length ? orders.map(order => orderCard(ctx, order)).join('') : '<p class="empty">暂时没有订单。</p>',
  ].join('');
  if (ctx.server) ctx.server.bindDesk(ctx, person);
  else {
    $('#active-stylist').value = person.id;
    $('#active-stylist').onchange = event => ctx.run(async () => {
      ctx.state.activeStylist = event.target.value;
      await ctx.save();
      ctx.render();
    });
  }
  bindOrders(ctx);
}

// 钱都用下单和裁决的同一套算法来算，规则改了这里跟着变。
export function payTerms(config) {
  const money = cents => cents / 100 + ' 元';
  const one = price(1, config);
  const changed = ['hourlyCents', 'stylistCents'].some(key => config[key] !== CONFIG[key]);
  return '<section class="meeting-plan"><h2>逛一单到手多少</h2>'
    + meetingRows([1, 2, 3].map(hours => [hours + ' 小时', money(price(hours, config).stylist)]))
    + '<p class="subtle">' + (changed ? '这是当前的演示价' : '这是演示默认值') + '，不保证有单。每单按客户预约时的价格算，之后改价不影响。</p></section>'
    + '<section class="meeting-plan"><h2>取消和投诉怎么算</h2>' + meetingRows([
      ['你没接单', '你拒单，或者满 2 小时、到了约定时间还没接而自动取消，都全额退给客户，你到手 0 元。'],
      ['客户取消', '约定开始前、你签到前，客户可以取消，全额退款，你到手 0 元。到了约定时间或你签到后不能取消，想退款要走投诉。进入投诉后，客户也不能再自行取消。'],
      ['没有签到', '约定开始前 30 分钟起可以签到，约定结束后就不能签了。没签到的单，双方在 24 小时内说明情况，再由管理员裁决。'],
      ['你要取消', '接单后你不能自己取消，有问题走投诉。'],
      ['投诉结果', '进入投诉后由平台裁决。不退款，你照常到手；全额退款，你到手 0 元；退一部分，剩下的钱按原来的比例给你。比如 1 小时的单退一半，你到手 '
        + money(allocation(one, Math.floor(one.paid / 2)).stylist) + '。'],
    ]) + '</section>';
}

export function application(ctx) {
  $('#main').innerHTML = [
    '<div class="application"><p class="eyebrow">成为陪逛搭配师</p><h1>会搭衣服，就来陪人逛</h1>',
    payTerms(ctx.state.config),
    '<div class="panel"><form id="application" class="form-grid">',
    ctx.server?.joinFields ?? '',
    '<label>昵称（虚构）<input name="name" required maxlength="20"></label>',
    '<label>城市<select name="city">' + options(CONFIG.openCities) + '</select></label>',
    '<label>服务商圈<select name="area">' + options(CONFIG.areas) + '</select></label>',
    '<label>风格<input name="styles" required maxlength="40"></label>',
    '<label>可约开始<select name="from">' + options(Array.from({ length: 11 }, (_, index) => index + 10)) + '</select></label>',
    '<label>可约结束<select name="to">' + options(Array.from({ length: 11 }, (_, index) => index + 11)) + '</select></label>',
    '<label>服务语言<select name="languages">' + options(['粤语 / 普通话', '普通话', '粤语']) + '</select></label>',
    '<label class="full">简介<textarea name="bio" required maxlength="500"></textarea></label>',
    '<p class="full subtle">示例人物，未做实名核验。无需证件、身份证号或真实个人资料。</p>',
    '<label class="full"><input type="checkbox" name="adult" required>我已年满 18 岁</label>',
    '<label class="full"><input type="checkbox" name="code" required>同意服务守则：仅限公共商场、10:00–21:00，禁止色情、变相交易和交换联系方式</label>',
    '<button>' + (ctx.server ? '提交申请' : '提交演示申请') + '</button></form></div></div>',
  ].join('');
  const form = $('#application');
  liveModeration(form, ['name', 'styles', 'bio']);
  form.elements.to.value = '21';
  // 刷新后接着填。登录口令不存，要重新输入。
  const inputs = [...form.elements].filter(input => input.name && input.type !== 'password');
  const saved = readTab('application');
  for (const input of inputs) {
    const value = saved[input.name];
    if (input.type === 'checkbox') input.checked = value === true;
    else if (typeof value === 'string') input.value = value;
  }
  const keep = () => writeTab('application', Object.fromEntries(inputs.map(input => [input.name, input.type === 'checkbox' ? input.checked : input.value])));
  for (const type of ['input', 'change']) form.addEventListener(type, keep);
  form.onsubmit = event => {
    event.preventDefault();
    handleForm(form, async () => {
      for (const name of ['name', 'styles', 'bio']) checkedText(form, name);
      const data = Object.fromEntries(new FormData(form));
      const person = apply({
        ...data, adult: data.adult === 'on', code: data.code === 'on',
        available: [Number(data.from), Number(data.to)],
      });
      if (ctx.server) Object.assign(person, ctx.server.joining(data));
      else person.id = newId();
      ctx.state.stylists.push(person);
      ctx.state.activeStylist = person.id;
      await ctx.save();
      writeTab('application', null);
      ctx.go('desk');
      ctx.notify(ctx.server ? ctx.server.joinNotice || '申请已提交，等管理员审核。' : '申请已保存为待审核，身份资料未核验。');
    }, 'bio');
  };
}
