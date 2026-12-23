import { CONFIG } from './config.mjs';
import { expireOrders } from './rules.mjs';
import { freshState, loadState, STORAGE_KEY } from './store.mjs';
import { $, notify } from './ui.mjs';
import { home } from './home.mjs';
import { detail } from './detail.mjs';
import { orders } from './orders.mjs';
import { desk, application } from './stylist.mjs';
import { admin } from './admin.mjs';
import { renderInvitationCard } from './looks.mjs';

let viewCleanup = null;

function confirmationView(ctx, id) {
  const order = ctx.state.orders.find(entry => entry.id === id);
  if (!order) {
    $('#main').innerHTML = '<p class="empty">未找到该演示订单。<a href="#orders">查看我的订单</a></p>';
    return;
  }
  const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
  $('#main').innerHTML = renderInvitationCard(order, person, CONFIG.malls);
}

let initial;
try {
  initial = loadState(localStorage.getItem(STORAGE_KEY));
} catch {
  initial = freshState();
}

const ctx = {
  state: initial,
  role: 'customer',
  now: () => Date.now() + ctx.state.clockOffset,
  notify,
  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(ctx.state));
    } catch {
      notify('浏览器无法保存本地数据，本次操作仍可在当前页面体验。');
    }
  },
  run(callback) {
    try {
      const updated = expireOrders(ctx.state.orders, ctx.now());
      if (updated.some((order, index) => order !== ctx.state.orders[index])) {
        ctx.state.orders = updated;
        ctx.save();
        render();
      }
      callback();
    } catch (error) {
      notify(error.message);
    }
  },
  go(path) {
    if (location.hash === '#' + path) render();
    else location.hash = path;
  },
  setRole(role, path) {
    ctx.role = role;
    $('#role').value = role;
    ctx.go(path);
  },
  onCleanup(fn) {
    viewCleanup = typeof fn === 'function' ? fn : null;
  },
  render,
};

function render() {
  if (viewCleanup) {
    viewCleanup();
    viewCleanup = null;
  }
  ctx.state.orders = expireOrders(ctx.state.orders, ctx.now());
  ctx.save();
  const path = location.hash.slice(1) || 'home';
  const viewName = ctx.role === 'admin' ? 'admin'
    : ctx.role === 'stylist' ? (path === 'apply' ? 'apply' : 'desk')
      : path.startsWith('detail/') ? 'detail'
        : path.startsWith('confirmation/') ? 'confirmation'
          : path === 'orders' ? 'orders' : 'home';
  document.body.dataset.view = viewName;
  const links = ctx.role === 'customer' ? [['home', '寻找搭配师'], ['orders', '我的订单']]
    : ctx.role === 'stylist' ? [['desk', '接单台'], ['apply', '入驻申请']] : [['admin', '管理概览']];
  $('#nav').innerHTML = links.map(([target, text]) =>
    '<a href="#' + target + '"' + (path === target || (target === 'orders' && viewName === 'confirmation') ? ' aria-current="page"' : '') + '>' + text + '</a>').join('');
  if (ctx.role === 'admin') admin(ctx);
  else if (ctx.role === 'stylist') {
    if (path === 'apply') application(ctx);
    else desk(ctx);
  } else if (path.startsWith('detail/')) detail(ctx, path.split('/')[1]);
  else if (path.startsWith('confirmation/')) confirmationView(ctx, path.split('/')[1]);
  else if (path === 'orders') orders(ctx);
  else home(ctx);
}

$('#brand').textContent = CONFIG.brand;
document.title = CONFIG.brand + ' · 广州陪逛搭配师演示';
$('.skip').onclick = event => {
  event.preventDefault();
  $('#main').focus();
};
$('#role').onchange = event => {
  const role = event.target.value;
  ctx.setRole(role, role === 'customer' ? 'home' : role === 'stylist' ? 'desk' : 'admin');
};
$('#reset').onclick = () => {
  ctx.state = freshState();
  ctx.save();
  ctx.setRole('customer', 'home');
  render();
  notify('演示数据与快进时间已重置。');
};
window.addEventListener('hashchange', () => {
  render();
  $('#main').focus({ preventScroll: true });
});
setInterval(() => {
  const updated = expireOrders(ctx.state.orders, ctx.now());
  const changed = updated.some((order, index) => order !== ctx.state.orders[index]);
  if (changed) {
    ctx.state.orders = updated;
    ctx.save();
    render();
    notify('超时订单已自动更新。');
  }
}, 30000);
render();
