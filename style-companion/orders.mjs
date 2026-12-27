import {
  renderBrief, renderSheet, validateSheet, validateImagePlan, validateDelivery, hasImagePlan, hasKeptPlan, briefNeeds,
  sheetFields, sheetRequired, showOutfit, outfitPhotos, photoLook, matchingPhoto, bindPhoto, bindImageCard, genderUnknown,
} from './brief.mjs';
import { CARD_DETAIL, CARD_DETAIL_MAX, CARD_LINE_MAX, IMAGE_FIELDS, OCCASIONS, SECOND_SUMMARY, planTitle } from './service-content.mjs';
import { meetingPlace, meetingPlan, orderCode } from './meeting.mjs';
import { COLORS, GARMENTS, SLOTS, lookProblem } from './outfit-library.mjs';
import { OUTFITS, selectedLook, setValue, sheetFiller, writeLook } from './sheet-fill.mjs';
import { transition, arrive, explain, canExplain, appointmentPhase, checkinOpens, NO_CHECKIN, review, complain, adjudicate, parseYuan, validatePartialRefund, orderRule, REPORT_REASONS, recognized, retentionEndsAt, suspendStylist } from './rules.mjs';
import { clockText } from './time.mjs';
import { $, esc, yuan, option, options, meetingRows, checkedText, handleForm, liveModeration, liveValidation, clearErrors, clearNotice, getNoticeVersion, fieldError } from './ui.mjs';

const customerActions = {
  '待接单': [['cancel', '取消并退款']],
  '已接单': [['cancel', '取消并退款']],
  '待确认': [['confirm', '确认逛完了']],
};
const stylistActions = {
  '待接单': [['accept', '接单'], ['reject', '拒单并退款']],
  '已接单': [['checkin', '到场签到']],
  '服务中': [['end', '保存并结束']],
};
const cardRetentionDate = order => {
  const due = retentionEndsAt(order);
  return due == null ? '' : new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' })
    .format(new Date(due));
};

const PARTY = { customer: '客人', stylist: '搭配师' };
// 已接单的单，按钮跟着时间变：没到时间不能签到，到了约定时间客户不能直接取消，过了约定时间双方都只能说明情况。
const actionsFor = (role, status, phase) => {
  const actions = ({ customer: customerActions, stylist: stylistActions })[role]?.[status] || [];
  if (phase === 'missed' || (role === 'customer' && phase === 'begun') || (role === 'stylist' && phase === 'early')) return [];
  return actions;
};

export function orderCard(ctx, order) {
  const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
  const now = ctx.now?.() ?? Date.now();
  const phase = appointmentPhase(order, now);
  const actions = actionsFor(ctx.role, order.status, phase);
  const canWorkWhileSuspended = ctx.role === 'stylist' && person.status === 'suspended'
    && ['已接单', '服务中'].includes(order.status);
  const meeting = ctx.role === 'admin' ? [] : meetingPlan(order, ctx.role, phase);
  // 电话只有服务器版有，而且只给正在服务这一单的搭配师。
  if (order.phone) meeting.push(['客户手机', order.phone + '（虚构）']);
  const local = ctx.server ? '' : '（本地演示）';
  // 有卡片要交的单，结束时会连卡片一起存下。
  const delivers = ctx.role === 'stylist' && order.status === '服务中' && Boolean(order.brief);
  const canComplain = !order.cleaned && phase !== 'missed' && ['已接单', '服务中', '待确认', '已完成'].includes(order.status);
  const place = meetingPlace(order);
  const meta = ['订单 ' + orderCode(order), order.start + ':00–' + (order.start + order.hours) + ':00', place,
    order.sample ? '示例' : order.test ? '测试' : ''].filter(Boolean).join(' · ');
  const due = cardRetentionDate(order);
  const html = [
    '<article class="panel" data-order="' + esc(order.id) + '">',
    '<div class="order-top"><h3>' + esc(person.name) + ' · ' + esc(order.date) + '</h3>',
    '<span class="status">' + esc(order.status) + '</span></div>',
    '<small>' + esc(meta) + '</small>',
    ctx.role === 'customer' && order.status === '投诉处理中' && due === '' ? '<p class="warning">投诉处理完后再保留 30 天。</p>' :
      ctx.role === 'customer' && order.endedAt !== null && !order.cleaned && due ? '<p class="warning">卡片保留到 ' + due + '，请先存图。</p>' : '',
    meeting.length ? '<section class="meeting-plan"><h4>' + (meeting.length > 1 ? '怎么碰头' : '联系客户') + '</h4>' + meetingRows(meeting) + '</section>' : '',
    order.brief ? '<p class="order-plan">' + esc(planTitle(order.hours, order.brief.services)) + ' · ' + order.hours + ' 小时 · ' + yuan(order.money.paid) + '</p>' : '',
    order.cleaned ? '<p class="warning">资料和卡片已按约定删除，只留付款记录。</p>' : renderSheet(order, ctx.role),
    order.cleaned ? '' : order.brief && order.endedAt !== null && ctx.role === 'customer'
      ? '<details><summary>查看预约资料</summary>' + renderBrief(order, ctx.role) + '</details>'
      : order.brief ? renderBrief(order, ctx.role) : '<p>' + esc(order.note) + '</p>',
    delivers ? sheetForm(order, person) : '',
    ctx.role === 'admin' ? '<p class="subtle">下单快照：客户 ' + yuan(order.money.paid) + ' / 搭配师 ' + yuan(order.money.stylist) + ' / 平台 ' + yuan(order.money.platform) + '</p>' : '',
    '<div class="money"><span>' + (ctx.role === 'customer' ? '已付（模拟）' : '客户已付（模拟）') + '<b>' + yuan(order.money.paid) + '</b></span>',
    '<span>退款<b>' + yuan(order.settlement.refund) + '</b></span>',
    ctx.role !== 'customer' ? '<span>' + (ctx.role === 'stylist' ? '我的到手金额' : '搭配师结算') + '<b>' + yuan(order.settlement.stylist) + '</b></span>' : '',
    ctx.role === 'admin' ? '<span>平台' + (recognized(order) ? '收入' : '预计结算') + '<b>' + yuan(order.settlement.platform) + '</b></span>' : '',
    '</div>',
    order.refund ? '<p class="warning">已模拟退款 ' + yuan(order.refund) + (order.refund === order.money.paid ? '（全额）' : '（部分）') + '</p>' : '',
    order.cancelReason ? '<p class="warning">' + esc(order.cancelReason) + '</p>' : '',
    order.timeout ? '<p class="warning">' + esc(order.timeout) + '</p>' : '',
    order.adjudication?.reason ? '<p class="warning">裁决理由：' + esc(order.adjudication.reason) + '</p>' : '',
    '<p class="subtle">' + orderRule(order.status, ctx.role, Boolean(order.sheet), order.cleaned, phase) + '</p>',
    order.status === '待接单' && ctx.role === 'customer' ? '<p>' + (ctx.server?.waiting ?? '等搭配师接单。想试接单，把顶部角色从“客户”切到“搭配师”，再点“接单”。') + '</p>' : '',
    delivers ? '<p class="deliver-note">暂存仅自己可见，点“保存并结束”后发给客户。</p>' : '',
    ctx.role === 'stylist' && phase === 'early' ? '<p class="checkin-time">' + clockText(checkinOpens(order)) + ' 起可以签到。' + (ctx.state.demo !== false ? '下面的按钮仅演示用，只让这一单跳到约定时间。' : '') + '</p>' : '',
    '<div class="actions">' + (ctx.role === 'stylist' && phase === 'early' && ctx.state.demo !== false ? '<button class="quiet" data-arrive>演示：跳到约定时间</button>' : '') + actions.map(([action, label]) => '<button' + (({ cancel: ' class="quiet"', reject: ' class="quiet reject"' })[action] || '')
      + (ctx.role === 'stylist' && person.status !== 'approved' && !canWorkWhileSuspended ? ' disabled' : '') + ' data-action="' + action + '">'
      + (action === 'end' && !delivers ? '结束服务' : label) + '</button>').join('') + (ctx.role === 'customer' ? '<a class="button quiet order-invite-link" href="#confirmation/' + esc(order.id) + '">看预约单</a>' + (ctx.server?.copyButton(order) ?? '') : '') + '</div>',
  ];
  if (order.status === '服务中' && ctx.role !== 'admin') {
    html.push('<div class="emergency"><button class="quiet" data-emergency>紧急求助（演示）</button><p class="error">演示按钮，无人响应；遇险请拨打 110</p></div>');
  }
  if (ctx.role !== 'admin') {
    // 橱窗版只在可评价或已有评价可读时给入口。投诉后保留双方已写的评价。
    const windowView = ctx.skin?.slug === 'window3d';
    const canReview = order.status === '已完成';
    const hasReviews = Object.keys(order.reviews).length > 0;
    const showReviews = hasReviews || (!order.cleaned && (windowView ? canReview : !['待接单', '已取消', '已拒单'].includes(order.status)));
    if (showReviews) {
      const readOnly = order.cleaned || (windowView && (!canReview || Boolean(order.reviews[ctx.role])));
      const title = readOnly ? '查看评价' : '评价' + (ctx.role === 'customer' ? '搭配师' : '客户') + ' / 查看评价';
      html.push('<details class="review-details"><summary>' + title + local + '</summary>');
      if (order.reviews[ctx.role]) {
        html.push('<p>已评价' + local + '：' + order.reviews[ctx.role].stars + ' 星 · ' + esc(order.reviews[ctx.role].text) + '</p>');
      } else if (!readOnly) {
        html.push(
          '<form id="review-' + esc(order.id) + '" class="review form-grid">',
          '<p class="full subtle">仅已完成订单可评价，双方各一次。' + (ctx.role === 'customer' ? '评价会公开显示，请不要写联系方式。' : '客户会看到评价，请不要写联系方式。') + '</p>',
          '<label>评分<select name="stars">' + options([5, 4, 3, 2, 1]) + '</select></label>',
          '<label class="full">评价内容<textarea name="text" required maxlength="500" aria-describedby="review-' + esc(order.id) + '-text-error"></textarea>',
          '<span id="review-' + esc(order.id) + '-text-error" class="field-error" role="alert"></span></label>',
          '<button>提交评价</button></form>',
        );
      }
      for (const [role, entry] of Object.entries(order.reviews)) {
        if (role !== ctx.role) html.push('<p>对方评价' + local + '：' + entry.stars + ' 星 · ' + esc(entry.text) + '</p>');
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
        '<button>提交投诉（演示）</button></form></details>',
      );
    }
  }
  for (const complaint of order.complaints) {
    html.push('<p class="warning">' + PARTY[complaint.by] + '投诉：' + esc(complaint.category) + ' · ' + esc(complaint.reason) + '</p>');
  }
  for (const entry of order.statements ?? []) html.push('<p class="warning">' + PARTY[entry.by] + '说明：' + esc(entry.text) + '</p>');
  if (canExplain(order, ctx.role, now)) {
    html.push(
      '<form id="explain-' + esc(order.id) + '" class="explain form-grid">',
      '<label class="full">' + (order.status === '投诉处理中' ? '补充说明（对方投诉了，你可以说明一次）' : '说明情况（只能提交一次）') + '<textarea name="text" required maxlength="500" aria-describedby="explain-' + esc(order.id) + '-text-error"></textarea>',
      '<span id="explain-' + esc(order.id) + '-text-error" class="field-error" role="alert"></span></label>',
      '<button>提交说明（演示）</button></form>',
    );
  }
  if (ctx.role === 'admin' && ['投诉处理中', NO_CHECKIN].includes(order.status)) {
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

// 办成了的提示，读完就收，不一直压着客户的卡片。报错和缺项不走这里。正停在提示条上时先不收。
export function notifyDone(ctx, message, wait = 4000) {
  ctx.notify(message);
  const version = getNoticeVersion();
  const close = () => {
    if (getNoticeVersion() !== version || !globalThis.document) return;
    if ($('#notice-dock')?.matches?.(':hover, :focus-within')) later();
    else clearNotice();
  };
  const later = () => setTimeout(close, wait)?.unref?.();
  later();
}

// 只在跨过断点时调整单套说明，手机上手动展开过的回到手机宽度后仍展开。
export function bindCardDetails(folds, wide) {
  const mobileOpen = new Set();
  const sync = () => {
    for (const fold of folds) {
      if (wide.matches) {
        if (fold.open) mobileOpen.add(fold);
        fold.open = true;
      } else {
        fold.open = mobileOpen.has(fold);
      }
    }
    if (!wide.matches) mobileOpen.clear();
  };
  if (wide.matches) sync();
  wide.addEventListener('change', sync);
  return () => wide.removeEventListener('change', sync);
}

export function bindOrders(ctx) {
  const folds = document.querySelectorAll('.image-sheet .outfit-card-face + .outfit-card-more');
  if (folds.length) ctx.onCleanup(bindCardDetails(folds, matchMedia('screen and (min-width: 768px)')));
  document.querySelectorAll('[data-order]').forEach(element => {
    const index = () => ctx.state.orders.findIndex(order => order.id === element.dataset.order);
    const target = element.querySelector('[data-photo]');
    if (target) bindPhoto(target);
    bindImageCard(element);
    const sheet = element.querySelector('.sheet-form');
    if (sheet) bindSheet(sheet, ctx, index);
    element.querySelectorAll('[data-action]').forEach(button => {
      button.onfocus = () => keepAboveNotice(button);
      button.onclick = () => ctx.run(async () => {
        if (!button.isConnected || button.disabled) return;
        const position = index();
        const order = ctx.state.orders[position];
        const action = button.dataset.action;
        if (action === 'cancel' && !window.confirm('确认取消订单？将全额模拟退款 ' + yuan(order.money.paid) + '。')) return;
        if (action === 'reject' && !window.confirm('确认拒单？客户会全额退款 ' + yuan(order.money.paid) + '（模拟），不能撤回。')) return;
        if (action === 'checkin' && !window.confirm('确认已经和客户碰头？签到后客户不能再取消。')) return;
        const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
        if (ctx.role === 'stylist' && person.status !== 'approved'
          && !(person.status === 'suspended' && ['已接单', '服务中'].includes(order.status)
            && ['checkin', 'end'].includes(action))) throw new Error('账号待审核或已暂停。');
        const current = action === 'end' && sheet ? { ...order, ...readSheet(sheet, order, true), filled: undefined } : order;
        ctx.state.orders[position] = transition(current, action, ctx.role, ctx.now());
        await ctx.save();
        ctx.render();
        focusOrder(order.id);
        notifyDone(ctx, {
          accept: '已接单，约定开始前 30 分钟起可以签到', reject: '已拒单，全额退款（模拟）', cancel: '已取消，全额退款（模拟）',
          checkin: current.brief ? '已签到，逛完填好下方卡片再结束' : '已签到，开始逛',
          end: current.brief ? '卡片已发给客户，等对方确认' : '已结束服务', confirm: '已确认完成，可以写条评价',
        }[action]);
      });
    });
    const jump = element.querySelector('[data-arrive]');
    if (jump) jump.onclick = () => ctx.run(async () => {
      const position = index();
      ctx.state.orders[position] = arrive(ctx.state.orders[position], ctx.role, ctx.now());
      await ctx.save();
      ctx.render();
      focusOrder(element.dataset.order);
      notifyDone(ctx, '这一单已当作到了约定时间，可以签到了（仅演示用）。');
    });
    const explainForm = element.querySelector('.explain');
    if (explainForm) {
      liveModeration(explainForm, ['text']);
      explainForm.onsubmit = event => {
        event.preventDefault();
        handleForm(explainForm, async () => {
          const text = checkedText(explainForm, 'text');
          const position = index();
          ctx.state.orders[position] = explain(ctx.state.orders[position], ctx.role, text, ctx.now());
          await ctx.save();
          ctx.render();
          focusOrder(element.dataset.order);
          notifyDone(ctx, '说明已提交，管理员裁决时会看到。');
        }, 'text');
      };
    }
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
          focusOrder(element.dataset.order, '.review-details summary');
          notifyDone(ctx, '评价已保存。');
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
          focusOrder(element.dataset.order);
          notifyDone(ctx, ctx.server ? '投诉已提交，等管理员处理。结果会自动显示在这里。' : ctx.role === 'customer' ? '订单已进入投诉处理中（演示：切换到平台管理员可裁决）' : '订单已进入投诉处理中，可切换管理员裁决。');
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
          focusOrder(element.dataset.order);
          ctx.notify('订单已更新为' + ctx.state.orders[index()].status + '。');
        }, 'reason');
      };
      decisionForm.querySelector('[data-suspend-order]').onclick = () => {
        handleForm(decisionForm, async () => {
          const reason = checkedText(decisionForm, 'reason');
          if (!reason) throw new Error('暂停账号必须填写理由。');
          const person = ctx.state.stylists.find(entry => entry.id === ctx.state.orders[index()].stylistId);
          const suspended = suspendStylist(person, ctx.state.orders, reason, ctx.now());
          ctx.state.stylists = ctx.state.stylists.map(entry => entry === person ? suspended.person : entry);
          ctx.state.orders = suspended.orders;
          await ctx.save();
          ctx.render();
          focusOrder(element.dataset.order);
          ctx.notify('搭配师账号已暂停，投诉仍可继续裁决。');
        }, 'reason');
      };
    }
  });
}

export function orders(ctx) {
  $('#main').innerHTML = '<p class="eyebrow">预约与服务记录</p><h1>我的订单</h1>'
    + (ctx.state.orders.length ? ctx.state.orders.map(order => orderCard(ctx, order)).join('')
      : '<p class="empty">还没有订单。<a href="#home">去选搭配师</a></p>');
  bindOrders(ctx);
}

// 重新渲染后焦点留在刚操作的这一单，键盘和读屏不用从头找。
function focusOrder(id, selector = '.order-top h3') {
  const card = [...document.querySelectorAll('[data-order]')].find(element => element.dataset.order === id);
  const target = card?.querySelector(selector);
  if (!target) return;
  if (target.tagName === 'H3') target.tabIndex = -1;
  target.focus();
}

// 提示条浮在页面底部。要点的按钮被它压住时，把页面往上滚一点。等浏览器自己滚完、提示条出来后再量。
export const hiddenBy = (dock, control, gap = 12) => dock.height && control.bottom + gap > dock.top && control.top < dock.bottom
  && control.right > dock.left && control.left < dock.right ? Math.ceil(control.bottom + gap - dock.top) : 0;

function keepAboveNotice(control, last = NaN, frames = 0) {
  requestAnimationFrame(() => {
    if (!control?.isConnected) return;
    if (window.scrollY !== last && frames < 90) {
      keepAboveNotice(control, window.scrollY, frames + 1);
      return;
    }
    const top = hiddenBy($('#notice-dock').getBoundingClientRect(), control.getBoundingClientRect());
    if (top) window.scrollBy({ top, behavior: 'instant' });
  });
}

function outfitPicker(key, title, brief, saved, required = brief.services.includes('outfit')) {
  const { prefix } = OUTFITS[key];
  const photos = outfitPhotos(brief);
  const both = new Set(photos.map(photo => photo.gender)).size > 1;
  const picks = photos.map(photo => {
    const label = OCCASIONS.find(entry => entry.id === photo.occasion).label + (both ? (photo.gender === 'm' ? ' · 男' : ' · 女') : '');
    // 读屏名称先念看得见的字，再念照片标题。
    return '<button type="button" class="outfit-pick" data-pick="' + esc(photo.id) + '" aria-pressed="false" aria-label="'
      + esc(label + '，' + photo.title) + '"><img src="' + esc(photo.src) + '" width="900" height="1200" alt="" loading="lazy" decoding="async"><span>'
      + esc(label) + '</span></button>';
  }).join('');
  const pieces = SLOTS.map(slot => {
    const { label, items } = GARMENTS[slot];
    const [item, color] = saved?.[slot] || [];
    const select = (name, choices, selected) => '<select name="' + name + '">'
      + Object.entries(choices).map(([id, value]) => '<option value="' + esc(id) + '"'
        + (selected === id ? ' selected' : '') + '>' + esc(value) + '</option>').join('') + '</select>';
    return '<div class="image-sheet-row"><label>' + esc(label) + '款式'
      + select(prefix + slot, { '': '不选', ...items }, item) + '</label><label>' + esc(label) + '颜色'
      + select(prefix + slot + 'Color', Object.fromEntries(Object.entries(COLORS).map(([id, [text]]) => [id, text])), color)
      + '</label></div>';
  }).join('');
  return '<section class="outfit-picker" data-outfit="' + key + '"><h4>' + title + (required ? ' *' : '（选填）') + '</h4>'
    + '<div class="outfit-picks" role="group" aria-label="' + title + '，点一张照片">' + picks + '</div>'
    + '<span class="field-error" role="alert"></span><div data-preview></div>'
    + '<details><summary>改单品（不改也行）</summary>' + pieces + '</details></section>';
}

// 换了搭配，手写的字不改，只在旁边提示。
const checkNote = field => '<span class="line-check" data-check="' + field.id + '" hidden>搭配换了，请核对这一格</span>';

function sheetForm(order, person) {
  const saved = order.sheet || {};
  const plan = order.imagePlan || {};
  const image = hasImagePlan(order);
  const row = (field, value, required) => '<label class="image-sheet-row">' + esc(field.label) + (required ? ' *' : '')
    + '<input name="' + field.id + '" placeholder="' + esc(field.placeholder) + '" maxlength="' + CARD_LINE_MAX
    + '" value="' + esc(value) + '">' + checkNote(field) + '</label>';
  const { note, goals, avoid } = order.brief;
  // 写理由时不用往上翻，客户说过的就在旁边。
  const asked = '<p class="sheet-asked"><b>客户备注</b>' + esc(note || '没写') + '<small>' + esc(['场合：' + briefNeeds(order.brief)[0],
    goals.length && '想要：' + goals.join('、'), avoid && '不想要：' + avoid].filter(Boolean).join('；')) + '</small></p>';
  const lines = sheetFields.filter(field => field !== CARD_DETAIL);
  const required = lines.filter(field => sheetRequired(field, order.brief));
  const optional = lines.filter(field => !required.includes(field));
  return [
    '<form id="sheet-' + esc(order.id) + '" class="sheet-form"><h3>填写形象卡片</h3>',
    '<fieldset' + (person.status !== 'approved' && !(person.status === 'suspended' && ['已接单', '服务中'].includes(order.status)) ? ' disabled' : '') + '><legend>点一张整套照片，再写几句短话。每行最多 ' + CARD_LINE_MAX + ' 字，带 * 的结束前要填。</legend>',
    '<button type="button" class="quiet" data-example>一键填示例（演示）</button>',
    '<p class="subtle">只填空着的，你写过的不会改。照片都是 AI 示意图。'
      + (genderUnknown(order.brief) ? '客户没指定男女款，示例先配长裤搭配。' : '') + '</p>',
    image ? '<h4>形象分析</h4>' + IMAGE_FIELDS.map(field => row(field, plan[field.id], true)).join('') : '',
    outfitPicker('look', image ? '第一套搭配' : '整套搭配', order.brief, saved.look),
    asked, required.map(field => row(field, saved[field.id], true)).join(''),
    image ? outfitPicker('secondLook', '第二套搭配', order.brief, plan.secondLook) + row(SECOND_SUMMARY, plan[SECOND_SUMMARY.id], false) : '',
    hasKeptPlan(order) ? '<section class="kept-plan"><h4>以前写过的草稿</h4><p>这单不用填这几项。留着，结束后客户会看到；不要就清掉。</p>'
      + IMAGE_FIELDS.map(field => row(field, plan[field.id], false)).join('')
      + outfitPicker('secondLook', '第二套搭配', order.brief, plan.secondLook, false) + row(SECOND_SUMMARY, plan[SECOND_SUMMARY.id], false)
      + '<button type="button" class="quiet" data-clear-kept>清掉这几项</button></section>' : '',
    '<details><summary>再补几句（选填）</summary>' + optional.map(field => row(field, saved[field.id], false)).join(''),
    '<label class="image-sheet-row">' + esc(CARD_DETAIL.label) + '<textarea name="' + CARD_DETAIL.id + '" placeholder="' + esc(CARD_DETAIL.placeholder)
      + '" maxlength="' + CARD_DETAIL_MAX + '">' + esc(saved[CARD_DETAIL.id]) + '</textarea>' + checkNote(CARD_DETAIL) + '</label></details>',
    '<button type="submit" class="quiet">暂存卡片</button></fieldset></form>',
  ].join('');
}

function clearLookError(section) {
  delete section.dataset.invalid;
  section.querySelector('.field-error').textContent = '';
}

// 每个缺项旁边都写提示，再把光标带到第一个。
function showGaps(form, gaps) {
  for (const { id, tip } of gaps) {
    if (!OUTFITS[id]) {
      fieldError(form, id, tip, false);
      continue;
    }
    const section = form.querySelector('[data-outfit="' + id + '"]');
    section.dataset.invalid = 'true';
    section.querySelector('.field-error').textContent = tip;
  }
  const first = form.querySelector('[aria-invalid="true"], [data-invalid]');
  (first?.dataset.outfit ? first.querySelector('.outfit-pick') : first)?.focus();
}

function readSheet(form, order, complete = false) {
  if (form.dataset.remoteConflict) throw new Error('另一页面已修改形象卡片，请刷新后核对。');
  clearErrors(form);
  form.querySelectorAll('[data-invalid]').forEach(clearLookError);
  const read = (fields, lookKey) => {
    const result = {};
    for (const { id } of fields) {
      const value = checkedText(form, id);
      if (value) result[id] = value;
    }
    const look = selectedLook(form, lookKey);
    if (look) result[lookKey] = look;
    return result;
  };
  try {
    const card = { sheet: read(sheetFields, 'look') };
    if (form.elements[IMAGE_FIELDS[0].id]) {
      const plan = read([...IMAGE_FIELDS, SECOND_SUMMARY], 'secondLook');
      card.imagePlan = Object.keys(plan).length ? plan : undefined;
    }
    const draft = { ...order, ...card };
    if (complete) validateDelivery(draft);
    else validateSheet(card.sheet, order.brief);
    if (card.imagePlan) validateImagePlan(card.imagePlan, draft);
    return card;
  } catch (error) {
    if (error.missing) showGaps(form, error.missing);
    else if (error.field) fieldError(form, error.field, error.message);
    throw error;
  }
}

// 吸顶的预览压住控件时，返回要往回滚多少。
export function coveredBy(preview, control, gap = 8) {
  return control.top < preview.bottom + gap && control.bottom > preview.top ? Math.ceil(preview.bottom + gap - control.top) : 0;
}

// 浏览器会先把焦点平滑滚进画面，等它停下再量。
function keepClear(section, preview, last = NaN, frames = 0) {
  requestAnimationFrame(() => {
    if (window.scrollY !== last && frames < 90) {
      keepClear(section, preview, window.scrollY, frames + 1);
      return;
    }
    const control = document.activeElement;
    if (!preview.firstElementChild || preview.contains(control) || !section.contains(control)) return;
    const top = coveredBy(preview.getBoundingClientRect(), (control.closest('label') || control).getBoundingClientRect());
    if (top) window.scrollBy({ top: -top, behavior: 'instant' });
  });
}

function bindOutfit(form, section, brief, filler, changed) {
  const key = section.dataset.outfit;
  const { prefix } = OUTFITS[key];
  const target = section.querySelector('[data-preview]');
  const picks = [...section.querySelectorAll('[data-pick]')];
  const sync = event => {
    const look = selectedLook(form, key);
    const photo = matchingPhoto(brief, look);
    const problem = look && lookProblem(look);
    for (const pick of picks) pick.setAttribute('aria-pressed', String(pick.dataset.pick === photo?.id));
    if (event) {
      filler.follow(key, event.type === 'click');
      changed();
    }
    if (!look || problem) {
      target.textContent = problem || '';
      return;
    }
    clearLookError(section);
    if (photo) target.textContent = '';
    else showOutfit(target, look);
    if (event) keepClear(section, target);
  };
  for (const pick of picks) {
    pick.onclick = event => {
      writeLook(form, key, photoLook(outfitPhotos(brief).find(photo => photo.id === pick.dataset.pick)));
      sync(event);
    };
  }
  section.addEventListener('focusin', () => keepClear(section, target));
  form.addEventListener('change', event => {
    if (SLOTS.some(slot => [prefix + slot, prefix + slot + 'Color'].includes(event.target.name))) sync(event);
  });
  sync();
  return sync;
}

function bindSheet(form, ctx, index) {
  const order = ctx.state.orders[index()];
  const { brief } = order;
  const image = hasImagePlan(order);
  liveModeration(form, [...sheetFields, ...(image || hasKeptPlan(order) ? [...IMAGE_FIELDS, SECOND_SUMMARY] : [])].map(field => field.id));
  const notes = [...form.querySelectorAll('[data-check]')];
  const filler = sheetFiller(form, { order, image, show: stale => {
    for (const note of notes) {
      const old = note.hidden;
      note.hidden = !stale.includes(note.dataset.check);
      // 折起来的那格也要看得到。
      if (old && !note.hidden && note.closest('details')) note.closest('details').open = true;
    }
  } });
  // 还没选好的提示，选好就撤。只动自己发出的那一条。
  let told = '';
  const tell = () => {
    const partial = filler.partial();
    const message = partial.length ? (image ? partial.map(key => key === 'look' ? '第一套' : '第二套').join('和') : '这一套')
      + '还没选齐，选齐后会自动补上理由' + (image ? '、颜色和版型。' : '。') : '';
    if (message) ctx.notify(message);
    else if (told && $('#notice')?.textContent === told) clearNotice();
    told = message;
  };
  const retell = () => { if (told && $('#notice')?.textContent === told) tell(); };
  const syncs = [...form.querySelectorAll('[data-outfit]')].map(section => bindOutfit(form, section, brief, filler, retell));
  // 开始补填后，缺项提示就不用再挡着表单；字段旁的提示还在。
  form.addEventListener('input', () => {
    if ($('#notice')?.textContent.startsWith('请补全形象卡片')) clearNotice();
  });
  const clear = form.querySelector('[data-clear-kept]');
  if (clear) clear.onclick = () => {
    for (const { id } of [...IMAGE_FIELDS, SECOND_SUMMARY]) setValue(form.elements[id], '');
    writeLook(form, 'secondLook', {});
    for (const sync of syncs) sync();
    clearLookError(form.querySelector('[data-outfit="secondLook"]'));
    ctx.notify('已清空，点“暂存卡片”或“保存并结束”后生效。');
  };
  form.querySelector('[data-example]').onclick = () => {
    filler.example();
    for (const sync of syncs) sync();
    tell();
  };
  form.onsubmit = event => {
    event.preventDefault();
    ctx.run(async () => {
      if (!form.isConnected) return;
      const position = index();
      const current = ctx.state.orders[position];
      const person = ctx.state.stylists.find(entry => entry.id === current.stylistId);
      if (current.status !== '服务中' || (person.status !== 'approved' && !(person.status === 'suspended' && ['已接单', '服务中'].includes(current.status)))) throw new Error('当前不能修改形象卡片。');
      const card = readSheet(form, current);
      ctx.state.orders[position] = { ...current, ...card, filled: filler.record({ ...current, ...card }) };
      await ctx.save();
      ctx.render();
      focusOrder(current.id, '.sheet-form [type=submit]');
      ctx.notify('卡片已暂存，客户还看不到。');
      keepAboveNotice([...document.querySelectorAll('[data-order]')].find(card => card.dataset.order === current.id)?.querySelector('[data-action=end]'));
    });
  };
}
