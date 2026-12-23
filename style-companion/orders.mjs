import {
  renderBrief, renderSheet, validateSheet, exampleSheet, sheetFields, sheetRequired,
  showOutfit, samplePhotos, matchingPhoto, bindPhoto, outfitCopy,
} from './brief.mjs';
import { CARD_DETAIL, CARD_DETAIL_MAX, CARD_LINE_MAX } from './service-content.mjs';
import { COLORS, GARMENTS, SLOTS, lookProblem } from './outfit-library.mjs';
import { transition, review, complain, adjudicate, parseYuan, validatePartialRefund, REFUND_COPY, REPORT_REASONS, recognized } from './rules.mjs';
import { $, esc, yuan, option, options, checkedText, handleForm, liveModeration, liveValidation, clearErrors, fieldError } from './ui.mjs';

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
    renderSheet(order, ctx.role),
    order.brief && order.endedAt !== null && ctx.role === 'customer'
      ? '<details><summary>查看预约资料</summary>' + renderBrief(order, ctx.role) + '</details>'
      : order.brief ? renderBrief(order, ctx.role) : '<p>' + esc(order.note) + '</p>',
    ctx.role === 'stylist' && order.status === '服务中' && order.brief ? sheetForm(order, person) : '',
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
    const target = element.querySelector('[data-photo]');
    if (target) bindPhoto(target);
    const sheet = element.querySelector('.sheet-form');
    if (sheet) bindSheet(sheet, ctx, index);
    element.querySelectorAll('[data-action]').forEach(button => {
      button.onclick = () => ctx.run(async () => {
        if (!button.isConnected || button.disabled) return;
        const position = index();
        const order = ctx.state.orders[position];
        const action = button.dataset.action;
        if (action === 'cancel' && !window.confirm('确认取消订单？将全额模拟退款 ' + yuan(order.money.paid) + '。')) return;
        const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
        if (ctx.role === 'stylist' && person.status !== 'approved') throw new Error('账号待审核或已暂停。');
        const current = action === 'end' && sheet ? { ...order, sheet: readSheet(sheet, order) } : order;
        ctx.state.orders[position] = transition(current, action, ctx.role, ctx.now());
        await ctx.save();
        ctx.render();
        ctx.notify('订单已更新为' + ctx.state.orders[index()].status + '。');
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
          ctx.notify(ctx.role === 'customer' ? '订单已进入投诉处理中（演示：切换到平台管理员可裁决）' : '订单已进入投诉处理中，可切换管理员裁决。');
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
          ctx.notify('订单已更新为' + ctx.state.orders[index()].status + '。');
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

function sheetForm(order, person) {
  const saved = order.sheet || {};
  const samples = samplePhotos(order.brief);
  const current = matchingPhoto(order.brief, saved.look);
  const picker = samples.length > 1 ? '<label>示例搭配<select name="sample">'
    + samples.map(photo => '<option value="' + esc(photo.id) + '"' + (photo === current ? ' selected' : '') + '>'
      + esc(photo.title) + '</option>').join('') + '</select></label>' : '';
  const fields = sheetFields.map(field => {
    const required = sheetRequired(field, order.brief);
    const attrs = ' name="' + field.id + '" placeholder="' + esc(field.placeholder) + '"';
    const value = esc(saved[field.id]);
    if (field === CARD_DETAIL) {
      return '<details><summary>' + esc(field.label) + '（选填）</summary><label>最多 ' + CARD_DETAIL_MAX
        + ' 字<textarea' + attrs + ' maxlength="' + CARD_DETAIL_MAX + '">' + value + '</textarea></label></details>';
    }
    return '<label class="image-sheet-row">' + esc(field.label) + (required ? ' *' : '')
      + '<input' + attrs + ' maxlength="' + CARD_LINE_MAX + '" value="' + value + '"></label>';
  }).join('');
  const pieces = SLOTS.map(slot => {
    const { label, items } = GARMENTS[slot];
    const [item, color] = saved.look?.[slot] || [];
    const select = (name, options, selected) => '<select name="' + name + '">'
      + Object.entries(options).map(([id, value]) => '<option value="' + esc(id) + '"'
        + (selected === id ? ' selected' : '') + '>' + esc(value) + '</option>').join('') + '</select>';
    return '<div class="image-sheet-row"><label>' + esc(label) + '款式'
      + select(slot, { '': '不选', ...items }, item) + '</label><label>' + esc(label) + '颜色'
      + select(slot + 'Color', Object.fromEntries(Object.entries(COLORS).map(([id, [text]]) => [id, text])), color)
      + '</label></div>';
  }).join('');
  return [
    '<form id="sheet-' + esc(order.id) + '" class="sheet-form"><h3>填写形象卡片</h3>',
    '<fieldset' + (person.status !== 'approved' ? ' disabled' : '') + '><legend>每行最多 ' + CARD_LINE_MAX + ' 字，带 * 的结束服务前必填</legend>',
    picker, '<button type="button" data-example>填入示例内容（演示）</button>', fields,
    '<h4>搭配图' + (order.brief.services.includes('outfit') ? ' *' : '（选填）') + '</h4>',
    '<p>选上衣和下装，或选连衣裙，再配一双鞋。</p>', pieces,
    '<div data-preview aria-label="搭配预览"></div><button type="submit">保存形象卡片</button></fieldset></form>',
  ].join('');
}

function selectedLook(form) {
  const look = {};
  for (const slot of SLOTS) {
    const item = form.elements[slot].value;
    if (item) look[slot] = [item, form.elements[slot + 'Color'].value];
  }
  return Object.keys(look).length ? look : undefined;
}

function readSheet(form, order) {
  if (form.dataset.remoteConflict) throw new Error('另一页面已修改形象卡片，请刷新后核对。');
  clearErrors(form);
  try {
    const sheet = {};
    for (const field of sheetFields) {
      const value = checkedText(form, field.id);
      if (value) sheet[field.id] = value;
    }
    const look = selectedLook(form);
    if (look) sheet.look = look;
    return validateSheet(sheet, order.brief);
  } catch (error) {
    if (error.field === CARD_DETAIL.id) form.querySelector('details').open = true;
    if (error.field && error.field !== 'look') fieldError(form, error.field, error.message);
    throw error;
  }
}

function bindSheet(form, ctx, index) {
  liveModeration(form, sheetFields.map(field => field.id));
  const brief = ctx.state.orders[index()].brief;
  let previous = selectedLook(form);
  const preview = event => {
    const look = selectedLook(form);
    const problem = look && lookProblem(look);
    const target = form.querySelector('[data-preview]');
    if (!look || problem) {
      target.textContent = problem || '';
      return;
    }
    if (event && previous) {
      const before = outfitCopy(brief, previous);
      const after = outfitCopy(brief, look);
      for (const key of ['summary', 'extras', 'detail']) {
        const input = form.elements[key];
        if (!before[key] || input.value !== before[key] || before[key] === after[key]) continue;
        input.value = after[key] || '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    previous = look;
    showOutfit(target, brief, look);
  };
  form.addEventListener('change', event => {
    if (SLOTS.some(slot => [slot, slot + 'Color'].includes(event.target.name))) preview(event);
  });
  preview();
  form.querySelector('[data-example]').onclick = () => {
    const sample = exampleSheet(brief, form.elements.sample?.value);
    for (const field of sheetFields) form.elements[field.id].value = sample[field.id] || '';
    for (const slot of SLOTS) {
      const [item, color] = sample.look[slot] || ['', Object.keys(COLORS)[0]];
      form.elements[slot].value = item;
      form.elements[slot + 'Color'].value = color;
    }
    for (const input of form.querySelectorAll('[name]')) input.dispatchEvent(new Event('input', { bubbles: true }));
    preview();
  };
  form.onsubmit = event => {
    event.preventDefault();
    ctx.run(async () => {
      if (!form.isConnected) return;
      const order = ctx.state.orders[index()];
      const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
      if (order.status !== '服务中' || person.status !== 'approved') throw new Error('当前不能修改形象卡片。');
      order.sheet = readSheet(form, order);
      await ctx.save();
      ctx.render();
      ctx.notify('形象卡片已保存，订单仍在服务中。');
    });
  };
}
