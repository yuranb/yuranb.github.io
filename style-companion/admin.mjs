import { price, parseYuan, recognized, HOUR, NO_CHECKIN, suspendStylist } from './rules.mjs';
import { $, esc, yuan, decimal, checkedText, handleForm, liveModeration, liveValidation, clearErrors } from './ui.mjs';
import { orderCard, bindOrders } from './orders.mjs';

export function admin(ctx) {
  const settled = ctx.state.orders.filter(recognized);
  const income = settled.reduce((sum, order) => sum + order.settlement.platform, 0);
  $('#main').innerHTML = [
    '<p class="eyebrow">平台运行概览</p><h1>平台管理</h1>',
    '<section class="panel"><div class="money"><span>已结算订单<b>' + settled.length + '</b></span>',
    '<span>平台收入<b>' + yuan(income) + '</b></span>',
    '<span>等你裁决<b>' + ctx.state.orders.filter(order => ['投诉处理中', NO_CHECKIN].includes(order.status)).length + '</b></span></div>',
    '<p class="subtle">只统计已完成及已裁决订单的最终平台所得；等裁决的暂不计入。</p></section>',
    ctx.server ? ctx.server.adminTop(ctx) : '<section class="panel"><h2>快进演示时间</h2><p>已快进 ' + ctx.state.clockOffset / HOUR + ' 小时。当前广州时间：' + esc(new Date(ctx.now()).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })) + '</p>'
      + '<p>待接单满 2 小时，或到了约定时间还没人接，自动取消并全额退款。约定结束后 24 小时仍没签到，转给管理员裁决。待确认满 24 小时自动完成。投诉中的订单不变。</p>'
      + '<div class="actions"><button data-fast="2">+2 小时</button><button data-fast="24">+24 小时</button></div></section>',
    '<section class="panel"><h2>价格与分成</h2><form id="pricing" class="form-grid">',
    '<label>客户每小时价格（元）<input name="hourly" inputmode="decimal" value="' + decimal(ctx.state.config.hourlyCents) + '" required></label>',
    '<label>搭配师每小时所得（元）<input name="stylist" inputmode="decimal" value="' + decimal(ctx.state.config.stylistCents) + '" required></label>',
    '<p class="full subtle">最多两位小数。平台每小时所得 ' + yuan(ctx.state.config.hourlyCents - ctx.state.config.stylistCents) + '。只影响新订单，旧订单保留快照。</p>',
    '<button>保存价格配置</button></form></section>',
    '<h2>入驻审核与账号</h2><div class="grid">',
    ctx.state.stylists.map(person => [
      '<article class="panel"' + (ctx.server ? ' data-person-card' : '') + '><h3>' + esc(person.name) + '</h3>',
      '<p>' + esc(person.city) + ' · ' + esc(person.area) + ' · ' + esc(person.styles) + '</p>',
      '<p>' + esc(person.bio) + '</p><p>' + person.available[0] + ':00–' + person.available[1] + ':00 · ' + esc(person.languages) + '</p>',
      '<p class="subtle">示例人物，未做实名核验</p>',
      '<p>状态：' + ({ approved: '已审核', pending: '待审核', suspended: '已暂停' })[person.status] + '</p>',
      person.suspensionReason ? '<p class="warning">暂停理由：' + esc(person.suspensionReason) + '</p>' : '',
      person.status !== 'approved' ? '<button data-approve="' + esc(person.id) + '">' + (person.status !== 'pending' ? '恢复账号' : ctx.server ? '通过入驻审核' : '通过演示入驻审核') + '</button>' : '',
      person.status !== 'suspended' ? '<details><summary>暂停账号</summary><form id="suspend-' + esc(person.id) + '" class="suspend" data-person="' + esc(person.id) + '"><p class="subtle">现在暂停会取消 ' + ctx.state.orders.filter(order => order.stylistId === person.id && order.status === '待接单').length + ' 张待接单并全额退款，保留 ' + ctx.state.orders.filter(order => order.stylistId === person.id && ['已接单', '服务中'].includes(order.status)).length + ' 张已接单或服务中的单。</p><label>暂停理由<textarea name="reason" required maxlength="500"></textarea></label><button>写明理由并暂停</button></form></details>' : '',
      '</article>',
    ].join('')).join(''),
    '</div><h2>全部订单与投诉裁决</h2>',
    ctx.state.orders.length ? ctx.state.orders.map(order => orderCard(ctx, order)).join('') : '<p class="empty">暂无订单或投诉。</p>',
  ].join('');
  for (const name of ['hourly', 'stylist']) {
    liveValidation($('#pricing'), name, () => {
      const config = {};
      for (const [field, key] of [['hourly', 'hourlyCents'], ['stylist', 'stylistCents']]) {
        try {
          config[key] = parseYuan($('#pricing').elements[field].value);
        } catch (error) {
          error.field = field;
          throw error;
        }
      }
      price(1, config);
      clearErrors($('#pricing'));
    });
  }
  $('#pricing').onsubmit = event => {
    event.preventDefault();
    const form = event.target;
    handleForm(form, async () => {
      if (form.dataset.remoteConflict) {
        const error = new Error(ctx.server ? '价格刚被改过，请刷新页面核对后再保存。' : '价格配置已在另一标签页修改，请重新打开管理员页确认后再保存。');
        error.global = true;
        throw error;
      }
      const config = {};
      for (const [field, key] of [['hourly', 'hourlyCents'], ['stylist', 'stylistCents']]) {
        try {
          config[key] = parseYuan(form.elements[field].value);
        } catch (error) {
          error.field = field;
          throw error;
        }
      }
      price(1, config);
      ctx.state.config = config;
      await ctx.save();
      ctx.render();
      ctx.notify('价格已保存，仅新订单使用新价格。');
    }, 'stylist');
  };
  document.querySelectorAll('[data-fast]').forEach(button => {
    button.onclick = () => ctx.run(async () => {
      ctx.state.clockOffset += Number(button.dataset.fast) * HOUR;
      if (ctx.state.clockOffset > 365 * 24 * HOUR) {
        ctx.state.clockOffset -= Number(button.dataset.fast) * HOUR;
        throw new Error('演示最多快进一年，请重置数据后继续。');
      }
      await ctx.save();
      ctx.render();
      ctx.notify('演示时间已快进，超时订单已更新。');
    });
  });
  document.querySelectorAll('[data-approve]').forEach(button => {
    button.onclick = () => ctx.run(async () => {
      const person = ctx.state.stylists.find(entry => entry.id === button.dataset.approve);
      person.status = 'approved';
      person.suspensionReason = '';
      await ctx.save();
      ctx.render();
      ctx.notify(ctx.server ? '已通过，客户现在能约' + person.name + '了。' : '演示入驻状态已更新；示例人物，未做实名核验。');
    });
  });
  document.querySelectorAll('.suspend').forEach(form => {
    liveModeration(form, ['reason']);
    form.onsubmit = event => {
      event.preventDefault();
      handleForm(form, async () => {
        const reason = checkedText(form, 'reason');
        if (!reason) throw new Error('暂停账号必须填写理由。');
        const person = ctx.state.stylists.find(entry => entry.id === form.dataset.person);
        const suspended = suspendStylist(person, ctx.state.orders, reason, ctx.now());
        ctx.state.stylists = ctx.state.stylists.map(entry => entry === person ? suspended.person : entry);
        ctx.state.orders = suspended.orders;
        await ctx.save();
        ctx.render();
        ctx.notify('账号已暂停。');
      }, 'reason');
    };
  });
  bindOrders(ctx);
}
