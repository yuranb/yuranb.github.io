import { renderBrief, renderSheet, validateSheet, exampleSheet } from './brief.mjs';
import { PLAN_SHEET_FIELDS } from './service-content.mjs';
import { transition, review, complain, adjudicate, parseYuan, validatePartialRefund, REFUND_COPY, REPORT_REASONS, recognized } from './rules.mjs';
import { $, esc, yuan, option, options, checkedText, handleForm, liveModeration, liveValidation } from './ui.mjs';

const customerActions = {
  '待接单': [['cancel', '取消并退款']],
  '已接单': [['cancel', '取消并退款']],
  '待确认': [['confirm', '确认完成']],
};
const stylistActions = {
  '待接单': [['accept', '接单'], ['reject', '拒单并退款']],
  '已接单': [['checkin', '到场签到']],
  '服务中': [['end', '结束服务']],
};

export function orderCard(ctx, order) {
  const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
  const actions = ctx.role === 'customer' ? customerActions[order.status] || []
    : ctx.role === 'stylist' ? stylistActions[order.status] || [] : [];
  const canComplain = ['已接单', '服务中', '待确认', '已完成'].includes(order.status);
  const html = [
    '<article class="panel" data-order="' + esc(order.id) + '">',
    '<div class="order-top"><h3>' + esc(person.name) + ' · ' + esc(order.date) + '</h3>',
    '<span class="status">' + esc(order.status) + '</span></div>',
    '<small>订单 ' + esc(order.id.slice(0, 8)) + ' · ' + order.start + ':00–' + (order.start + order.hours) + ':00 · ' + esc(order.mall) + '</small>',
    '<p>' + esc(order.note) + '</p>',
    renderBrief(order,ctx.role), renderSheet(order,ctx.role),
    ctx.role==='stylist'&&order.status==='服务中'&&order.brief ? sheetForm(order) : '',
    ctx.role === 'admin' ? '<p class="subtle">下单快照：客户 ' + yuan(order.money.paid) + ' / 搭配师 ' + yuan(order.money.stylist) + ' / 平台 ' + yuan(order.money.platform) + '</p>' : '',
    '<div class="money"><span>客户实付（模拟）<b>' + yuan(order.money.paid) + '</b></span>',
    '<span>退款<b>' + yuan(order.settlement.refund) + '</b></span>',
    ctx.role !== 'customer' ? '<span>' + (ctx.role === 'stylist' ? '我的到手金额' : '搭配师结算') + '<b>' + yuan(order.settlement.stylist) + '</b></span>' : '',
    ctx.role === 'admin' ? '<span>平台' + (recognized(order) ? '收入' : '预计结算') + '<b>' + yuan(order.settlement.platform) + '</b></span>' : '',
    '</div>',
    order.refund ? '<p class="warning">已模拟退款 ' + yuan(order.refund) + (order.refund === order.money.paid ? '（全额）' : '（部分）') + '</p>' : '',
    order.timeout ? '<p class="warning">' + esc(order.timeout) + '</p>' : '',
    order.adjudication ? '<p class="warning">裁决理由：' + esc(order.adjudication.reason) + '</p>' : '',
    '<p class="subtle">' + REFUND_COPY + '。签到后只能通过投诉处理。</p>',
    order.status === '待接单' && ctx.role === 'customer' ? '<p>等待搭配师接单（演示：把右上角角色切到‘搭配师’即可接单）</p>' : '',
    '<div class="actions">' + actions.map(([action, label]) => '<button' + (action === 'cancel' ? ' class="quiet"' : '') + ' data-action="' + action + '">' + label + '</button>').join('') + (ctx.role === 'customer' ? '<a class="button quiet order-invite-link" href="#confirmation/' + esc(order.id) + '">查看邀约函</a>' : '') + '</div>',
  ];
  if (order.status === '服务中' && ctx.role !== 'admin') {
    html.push('<div class="emergency"><button class="quiet" data-emergency>紧急求助（演示）</button><p class="error">演示按钮，无人响应；遇险请拨打 110</p></div>');
  }
  if (ctx.role !== 'admin') {
    if (!['待接单', '已取消', '已拒单'].includes(order.status)) {
      html.push('<details class="review-details"><summary>评价' + (ctx.role === 'customer' ? '搭配师' : '客户') + ' / 查看评价</summary>');
      if (order.reviews[ctx.role]) {
        html.push('<p>已评价：' + order.reviews[ctx.role].stars + ' 星 · ' + esc(order.reviews[ctx.role].text) + '</p>');
      } else {
        html.push(
          '<form id="review-' + esc(order.id) + '" class="review form-grid">',
          '<p class="full subtle">仅已完成订单可评价，双方各一次。</p>',
          '<label>评分<select name="stars">' + options([5, 4, 3, 2, 1]) + '</select></label>',
          '<label class="full">评价内容<textarea name="text" required maxlength="500" aria-describedby="review-' + esc(order.id) + '-text-error"></textarea>',
          '<span id="review-' + esc(order.id) + '-text-error" class="field-error" role="alert"></span></label>',
          '<button>提交评价</button></form>',
        );
      }
      for (const [role, entry] of Object.entries(order.reviews)) {
        if (role !== ctx.role) html.push('<p>对方评价：' + entry.stars + ' 星 · ' + esc(entry.text) + '</p>');
      }
      html.push('</details>');
    }
    if (canComplain) {
      html.push(
        '<details class="complaint-details"><summary>举报 / 投诉（演示）</summary>',
        '<form id="complaint-' + esc(order.id) + '" class="complaint form-grid">',
        '<label>举报或投诉原因<select name="category" required>' + option('', '请选择原因') + options(REPORT_REASONS) + '</select></label>',
        '<label class="full">问题说明<textarea name="reason" required maxlength="500" aria-describedby="complaint-' + esc(order.id) + '-reason-error"></textarea>',
        '<span id="complaint-' + esc(order.id) + '-reason-error" class="field-error" role="alert"></span></label>',
        '<button>提交演示举报 / 投诉</button></form></details>',
      );
    }
  }
  if (ctx.role !== 'admin' && !canComplain) html.push('<p class="subtle">投诉入口在已接单、服务中、待确认或已完成阶段开放；当前订单不可新增投诉。</p>');
  for (const complaint of order.complaints) {
    html.push('<p class="warning">投诉记录：' + esc(complaint.category) + ' · ' + esc(complaint.reason) + '</p>');
  }
  if (ctx.role === 'admin' && order.status === '投诉处理中') {
    html.push(
      '<form id="decision-' + esc(order.id) + '" class="decision form-grid">',
      '<label>裁决结果<select name="kind">' + option('full', '全额退款') + option('partial', '部分退款') + option('none', '不退款') + '</select></label>',
      '<label>部分退款金额（元）<input name="amount" inputmode="decimal" placeholder="例如 66.67" disabled></label>',
      '<label class="full">裁决 / 暂停账号理由<textarea name="reason" required maxlength="500" aria-describedby="decision-' + esc(order.id) + '-reason-error"></textarea>',
      '<span id="decision-' + esc(order.id) + '-reason-error" class="field-error" role="alert"></span></label>',
      '<p class="full subtle">余额按下单分成比例结算，取整差额归平台；裁决不可重复。</p>',
      '<div class="actions full"><button type="submit">提交演示裁决</button><button type="button" class="quiet" data-suspend-order>写明理由并暂停该搭配师</button></div>',
      '</form>',
    );
  }
  html.push('</article>');
  return html.join('');
}

export function bindOrders(ctx) {
  document.querySelectorAll('[data-order]').forEach(element => {
    const index = () => ctx.state.orders.findIndex(order => order.id === element.dataset.order);
    const sheet=element.querySelector('.sheet-form');
    if(sheet){
     sheet.querySelector('[data-example]').onclick=()=>{const values=exampleSheet(ctx.state.orders[index()].brief);for(const [k,v] of Object.entries(values))sheet.elements[k].value=v;};
     sheet.onsubmit=e=>{e.preventDefault();ctx.run(async()=>{const o=ctx.state.orders[index()];o.sheet=validateSheet(Object.fromEntries(new FormData(sheet)),o.brief);await ctx.save();ctx.notify('建议单已保存');});};
    }
    let busy=false;
    element.querySelectorAll('[data-action]').forEach(button => {
      button.onclick = () => ctx.run(async () => {
        if(busy)return;
        const position = index();
        if (button.dataset.action === 'cancel' && !window.confirm('确认取消订单？将全额模拟退款 ' + yuan(ctx.state.orders[position].money.paid) + '。')) return;
        const person = ctx.state.stylists.find(entry => entry.id === ctx.state.orders[position].stylistId);
        if (ctx.role === 'stylist' && person.status !== 'approved') throw new Error('账号待审核或已暂停。');
        if(button.dataset.action==='end'&&sheet){const o=ctx.state.orders[position];o.sheet=validateSheet(Object.fromEntries(new FormData(sheet)),o.brief,true);}
        busy=true; element.querySelectorAll('button').forEach(b=>b.disabled=true);
        try {
        ctx.state.orders[position] = transition(ctx.state.orders[position], button.dataset.action, ctx.role, ctx.now());
        await ctx.save();
        ctx.render();
        ctx.notify('订单已更新为：'+ctx.state.orders[position].status);
        } finally {busy=false;element.querySelectorAll('button').forEach(b=>b.disabled=false);}
      });
    });
    const reviewForm = element.querySelector('.review');
    if (reviewForm) {
      liveModeration(reviewForm, ['text']);
      reviewForm.onsubmit = event => {
        event.preventDefault();
        handleForm(reviewForm, async () => {
          const text = checkedText(reviewForm, 'text');
          const position = index();
          ctx.state.orders[position] = review(ctx.state.orders[position], ctx.role, text, Number(reviewForm.elements.stars.value));
          await ctx.save();
          ctx.render();
          ctx.notify('评价已保存。');
        }, 'text');
      };
    }
    const complaintForm = element.querySelector('.complaint');
    if (complaintForm) {
      liveModeration(complaintForm, ['reason']);
      complaintForm.onsubmit = event => {
        event.preventDefault();
        handleForm(complaintForm, async () => {
          const reason = checkedText(complaintForm, 'reason');
          const position = index();
          ctx.state.orders[position] = complain(ctx.state.orders[position], ctx.role, complaintForm.elements.category.value, reason, ctx.now());
          await ctx.save();
          ctx.render();
          ctx.notify(ctx.role === 'customer' ? '已提交，等待平台处理（演示：切换到平台管理员可裁决）' : '订单已进入投诉处理中，可切换管理员裁决。');
        }, 'reason');
      };
    }
    element.querySelector('[data-emergency]')?.addEventListener('click', () => {
      ctx.notify('演示按钮，无人响应；遇险请拨打 110');
    });
    const decisionForm = element.querySelector('.decision');
    if (decisionForm) {
      liveModeration(decisionForm, ['reason']);
      liveValidation(decisionForm, 'amount', () => {
        if (decisionForm.elements.kind.value === 'partial') {
          validatePartialRefund(ctx.state.orders[index()].money.paid, parseYuan(decisionForm.elements.amount.value));
        }
      });
      decisionForm.elements.kind.onchange = () => {
        const partial = decisionForm.elements.kind.value === 'partial';
        decisionForm.elements.amount.disabled = !partial;
        decisionForm.elements.amount.required = partial;
        if (!partial) {
          decisionForm.elements.amount.removeAttribute('aria-invalid');
          const error = document.getElementById(decisionForm.id + '-amount-error');
          if (error) error.textContent = '';
        }
      };
      decisionForm.onsubmit = event => {
        event.preventDefault();
        handleForm(decisionForm, async () => {
          const reason = checkedText(decisionForm, 'reason');
          const kind = decisionForm.elements.kind.value;
          let amount = 0;
          if (kind === 'partial') {
            try {
              amount = parseYuan(decisionForm.elements.amount.value);
            } catch (error) {
              error.field = 'amount';
              throw error;
            }
          }
          const position = index();
          ctx.state.orders[position] = adjudicate(ctx.state.orders[position], kind, amount, reason, ctx.role, ctx.now());
          await ctx.save();
          ctx.render();
          ctx.notify('裁决已保存，收入按裁决结果更新。');
        }, 'reason');
      };
      decisionForm.querySelector('[data-suspend-order]').onclick = () => {
        handleForm(decisionForm, async () => {
          const reason = checkedText(decisionForm, 'reason');
          if (!reason) throw new Error('暂停账号必须填写理由。');
          const person = ctx.state.stylists.find(entry => entry.id === ctx.state.orders[index()].stylistId);
          person.status = 'suspended';
          person.suspensionReason = reason;
          await ctx.save();
          ctx.render();
          ctx.notify('搭配师账号已暂停，投诉仍可继续裁决。');
        }, 'reason');
      };
    }
  });
}

export function orders(ctx) {
  $('#main').innerHTML = '<p class="eyebrow">预约与服务记录</p><h1>我的订单</h1>'
    + (ctx.state.orders.length ? ctx.state.orders.map(order => orderCard(ctx, order)).join('')
      : '<p class="empty">还没有订单。<a href="#home">了解搭配师</a></p>');
  bindOrders(ctx);
}

function sheetForm(order){return '<form id="sheet-'+esc(order.id)+'" class="sheet-form"><h3>填写形象建议单</h3>'+PLAN_SHEET_FIELDS.map(f=>'<label>'+esc(f.label)+(!f.optional&&(!f.service||order.brief.services.includes(f.service))?' *':'')+'<textarea name="'+f.id+'" maxlength="200" placeholder="'+esc(f.placeholder)+'">'+esc(order.sheet?.[f.id]||'')+'</textarea></label>').join('')+'<button type="button" data-example>填入示例内容（演示）</button><button>保存建议单</button></form>';}
