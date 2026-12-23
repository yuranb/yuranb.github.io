import { CONFIG } from './config.mjs';
import { expireOrders } from './rules.mjs';
import { freshState, loadStateInfo, STORAGE_KEY } from './store.mjs';
import { mergeStates } from './sync.mjs';
import { captureDrafts, restoreDrafts, trackDrafts } from './drafts.mjs';
import { $, notify } from './ui.mjs';
import { home } from './home.mjs';
import { detail } from './detail.mjs';
import { orders } from './orders.mjs';
import { desk, application } from './stylist.mjs';
import { admin } from './admin.mjs';

function readLatest() {
  try {
    return loadStateInfo(localStorage.getItem(STORAGE_KEY), Date.now());
  } catch {
    return { state: freshState(), recovered: true };
  }
}

const initial = readLatest();
let baseline = structuredClone(initial.state);
let saving = 0;
let deferredStorage = false;

function locked(callback) {
  if (!navigator.locks) return Promise.reject(new Error('此浏览器不支持本地数据锁，请使用支持 Web Locks 的浏览器打开演示。'));
  return navigator.locks.request(STORAGE_KEY, callback);
}

function adopt(state) {
  const selected = ctx.state.activeStylist;
  ctx.state = structuredClone(state);
  if (ctx.state.stylists.some(person => person.id === selected)) ctx.state.activeStylist = selected;
  baseline = structuredClone(ctx.state);
}

const ctx = {
  state: initial.state,
  role: 'customer',
  now: () => Date.now() + ctx.state.clockOffset,
  notify,
  async save(reset = false) {
    const before = structuredClone(baseline);
    const local = structuredClone(ctx.state);
    saving++;
    try {
      await locked(() => {
        const latest = readLatest().state;
        const merged = reset ? freshState() : mergeStates(before, local, latest);
        merged.orders = expireOrders(merged.orders, Date.now() + merged.clockOffset);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        adopt(merged);
      });
    } catch (error) {
      adopt(readLatest().state);
      if (!error.field) error.global = true;
      if (error.name !== 'Error' || !/[\u4e00-\u9fff]/.test(error.message)) {
        const message = new Error('本地保存失败，请检查浏览器存储权限或空间后重试；输入内容已保留。');
        message.global = true;
        throw message;
      }
      throw error;
    } finally {
      saving--;
      if (!saving && deferredStorage) {
        deferredStorage = false;
        receiveStorage();
      }
    }
  },
  async run(callback) {
    try {
      await updateTimeouts();
      await callback();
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
  render,
};

function renderView() {
  const path = location.hash.slice(1) || 'home';
  const links = ctx.role === 'customer' ? [['home', '寻找搭配师'], ['orders', '我的订单']]
    : ctx.role === 'stylist' ? [['desk', '接单台'], ['apply', '入驻申请']] : [['admin', '管理概览']];
  $('#nav').innerHTML = links.map(([target, text]) =>
    '<a href="#' + target + '"' + (path === target ? ' aria-current="page"' : '') + '>' + text + '</a>').join('');
  if (ctx.role === 'admin') admin(ctx);
  else if (ctx.role === 'stylist') {
    if (path === 'apply') application(ctx);
    else desk(ctx);
  } else if (path.startsWith('detail/')) detail(ctx, path.split('/')[1]);
  else if (path === 'orders') orders(ctx);
  else home(ctx);
}

function render(preserve = false) {
  const snapshot = preserve ? captureDrafts($('#main')) : null;
  try {
    renderView();
  } catch {
    ctx.state = freshState();
    baseline = structuredClone(ctx.state);
    try {
      renderView();
    } catch {
      $('#main').textContent = '演示数据暂时无法显示，请使用底部按钮重置。';
    }
    notify('演示数据无法显示，已恢复初始演示数据。');
  }
  trackDrafts($('#main'));
  if (snapshot) restoreDrafts($('#main'), snapshot);
}

async function recoverIfNeeded() {
  let recovered = false;
  await locked(() => {
    const latest = readLatest();
    recovered = latest.recovered;
    if (recovered) localStorage.setItem(STORAGE_KEY, JSON.stringify(latest.state));
    adopt(latest.state);
  });
  return recovered;
}

async function updateTimeouts() {
  if (saving) return;
  let changed = false;
  await locked(() => {
    const latest = readLatest();
    const updated = expireOrders(latest.state.orders, Date.now() + latest.state.clockOffset);
    changed = updated.some((order, index) => order !== latest.state.orders[index]);
    latest.state.orders = updated;
    if (changed || latest.recovered) localStorage.setItem(STORAGE_KEY, JSON.stringify(latest.state));
    adopt(latest.state);
    if (latest.recovered) notify('演示数据损坏或版本不兼容，已恢复初始演示数据。');
  });
  if (changed) {
    render(true);
    notify('超时订单已自动更新，正在填写的内容已保留。');
  }
}

function receiveStorage() {
  if (saving) {
    deferredStorage = true;
    return;
  }
  const latest = readLatest();
  if (JSON.stringify(latest.state) === JSON.stringify(baseline)) return;
  adopt(latest.state);
  render(true);
  notify(latest.recovered ? '演示数据损坏或版本不兼容，已恢复初始演示数据。' : '已同步另一个标签页的演示数据。');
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
$('#reset').onclick = () => ctx.run(async () => {
  await ctx.save(true);
  ctx.setRole('customer', 'home');
  render();
  notify('演示数据与快进时间已重置。');
});
window.addEventListener('hashchange', () => {
  render();
  $('#main').focus({ preventScroll: true });
});
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY || event.key === null) receiveStorage();
});
setInterval(() => {
  updateTimeouts().catch(error => notify(error.message));
}, 30000);

render();
(async () => {
  try {
    if (initial.recovered) {
      await recoverIfNeeded();
      render();
      notify('演示数据损坏或版本不兼容，已恢复初始演示数据。');
    }
    await updateTimeouts();
  } catch (error) {
    notify(error.message);
  }
})();
