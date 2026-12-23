import './notice-ui.mjs';
import { CONFIG } from './config.mjs';
import { expireOrders } from './rules.mjs';
import { freshState, loadStateInfo, serializeState, STORAGE_KEY } from './store.mjs';
import { mergeStates, writeSingleTab } from './sync.mjs';
import { captureDrafts, restoreDrafts, trackDrafts } from './drafts.mjs';
import { $, notify, clearNotice, getNoticeVersion } from './ui.mjs';
import { getSkin } from './skins.mjs?v=5';
import { detail, clearBookingDraft, bookingChanged } from './detail.mjs?v=5';
import { clearHandoff, readHandoff } from './handoff.mjs?v=5';
import { orders } from './orders.mjs';
import { desk, application } from './stylist.mjs';
import { admin } from './admin.mjs';
import { renderInvitationCard } from './looks.mjs';
import { isAnchorPath, decideHashNavigation, focusViewTarget, createNavIdAllocator } from './navigation.mjs';

const skin = getSkin(document.documentElement?.dataset.skin);
// 首页模块会绑定筛选事件并下载 WebGL 布料。风格页有自己的首页。
let home;
if (skin) {
  document.querySelector('meta[name="theme-color"]').content = skin.themeColor;
  $('#brand').href = skin.home;
}

function readLatest() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return { ...loadStateInfo(raw, Date.now()), raw };
  } catch {
    return { state: freshState(), recovered: true };
  }
}

const initial = readLatest();
let baseline = structuredClone(initial.state);
let saving = 0;
let lastRaw = initial.raw;
const pendingSaves = new Set();
const lockedButtons = new Set();
const singleTab = !navigator.locks?.request;
if (singleTab) {
  $('#main').insertAdjacentHTML('beforebegin', '<p class="warning" role="status">此浏览器使用单标签页保存，请只开一个页面。</p>');
}
let deferredStorage = false;
let viewCleanup = null;
let viewRefresh = null;
const navIds = createNavIdAllocator({ existingId: history.state?.scNavId });
let currentNavId = navIds.currentInitialId;
const savedScroll = new Map();
let pendingActiveNav = false;
let pendingNavNoticeVersion = null;
let restoringScroll = false;

function rememberScroll() {
  if (!restoringScroll) savedScroll.set(currentNavId, window.scrollY);
}

function allocateNavEntry() {
  const id = navIds.allocate();
  currentNavId = id;
  history.replaceState({ ...(history.state || {}), scNavId: id }, '');
}

function scrollToTopAndFocus() {
  restoringScroll = true;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  focusViewTarget($('#main'));
  requestAnimationFrame(() => {
    restoringScroll = false;
  });
}

function scrollToAnchor(anchorId) {
  const target = document.getElementById(anchorId);
  if (!target) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

// 只有全新打开的地址才需要自己定位；刷新和后退由浏览器回到原位置。
const freshEntry = history.state?.scNavId == null;
if (freshEntry) {
  history.replaceState({ ...(history.state || {}), scNavId: currentNavId }, '');
}
savedScroll.set(currentNavId, window.scrollY);

function clearViewHooks() {
  if (viewCleanup) {
    viewCleanup();
    viewCleanup = null;
  }
  viewRefresh = null;
}

function confirmationView(ctx, id) {
  const order = ctx.state.orders.find(entry => entry.id === id);
  if (!order) {
    $('#main').innerHTML = '<p class="empty">未找到该演示订单。<a href="#orders">查看我的订单</a></p>';
    return;
  }
  const person = ctx.state.stylists.find(entry => entry.id === order.stylistId);
  $('#main').innerHTML = renderInvitationCard(order, person, CONFIG.malls);
}

async function locked(callback) {
  if (!singleTab) return navigator.locks.request(STORAGE_KEY, callback);
  if (localStorage.getItem(STORAGE_KEY) !== lastRaw) throw new Error('数据已变，请刷新后重试，未覆盖其他页面的数据。');
  return callback();
}

function writeState(state) {
  const raw = serializeState(state);
  if (singleTab) writeSingleTab(localStorage, STORAGE_KEY, lastRaw, raw);
  else localStorage.setItem(STORAGE_KEY, raw);
  lastRaw = raw;
}

function setSavingControls() {
  $('#role').disabled = Boolean(saving);
  if (saving) {
    for (const button of document.querySelectorAll('[data-order] button:enabled, #active-stylist:enabled')) {
      button.disabled = true;
      lockedButtons.add(button);
    }
  } else {
    for (const button of lockedButtons) button.disabled = false;
    lockedButtons.clear();
  }
}

function adopt(state) {
  const selected = ctx.state.activeStylist;
  ctx.state = structuredClone(state);
  if (ctx.state.stylists.some(person => person.id === selected)) ctx.state.activeStylist = selected;
  baseline = structuredClone(ctx.state);
}

const ctx = {
  skin,
  state: initial.state,
  role: 'customer',
  now: () => Date.now() + ctx.state.clockOffset,
  notify,
  async save(reset = false) {
    const before = structuredClone(baseline);
    const local = structuredClone(ctx.state);
    saving++;
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    pendingSaves.add(pending);
    setSavingControls();
    try {
      await locked(() => {
        const latest = readLatest().state;
        const merged = reset ? freshState() : mergeStates(before, local, latest);
        merged.orders = expireOrders(merged.orders, Date.now() + merged.clockOffset);
        writeState(merged);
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
      release();
      pendingSaves.delete(pending);
      setSavingControls();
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
    rememberScroll();
    clearNotice();
    if (location.hash === '#' + path) {
      pendingNavNoticeVersion = null;
      if (isAnchorPath(path)) {
        scrollToAnchor(path);
      } else {
        allocateNavEntry();
        render();
        scrollToTopAndFocus();
      }
    } else {
      pendingActiveNav = true;
      pendingNavNoticeVersion = getNoticeVersion();
      location.hash = path;
    }
  },
  async setRole(role, path) {
    while (pendingSaves.size) await Promise.all([...pendingSaves]);
    clearNotice();
    ctx.role = role;
    $('#role').value = role;
    ctx.go(path);
  },
  onCleanup(fn) {
    viewCleanup = typeof fn === 'function' ? fn : null;
  },
  onRefresh(fn) {
    viewRefresh = typeof fn === 'function' ? fn : null;
  },
  render,
};

function resolveView(path) {
  if (ctx.role === 'admin') return 'admin';
  if (ctx.role === 'stylist') return path === 'apply' ? 'apply' : 'desk';
  if (path.startsWith('detail/')) return 'detail';
  if (path.startsWith('confirmation/')) return 'confirmation';
  if (path === 'orders') return 'orders';
  return 'home';
}

function updateNav(path, viewName) {
  const links = ctx.role === 'customer' ? [['home', '寻找搭配师'], ['orders', '我的订单']]
    : ctx.role === 'stylist' ? [['desk', '接单台'], ['apply', '入驻申请']] : [['admin', '管理概览']];
  $('#nav').innerHTML = links.map(([target, text]) => {
    const href = skin && target === 'home' ? skin.home + skin.anchor : '#' + target;
    const current = path === target || (target === 'orders' && viewName === 'confirmation');
    return '<a href="' + href + '"' + (current ? ' aria-current="page"' : '') + '>' + text + '</a>';
  }).join('');
}

function renderView(preserve = false) {
  const path = location.hash.slice(1) || 'home';
  if (skin) {
    // 刷新、前进和后退时，体验角色跟着地址走。
    ctx.role = path === 'admin' ? 'admin' : ['apply', 'desk'].includes(path) ? 'stylist' : 'customer';
    $('#role').value = ctx.role;
  }
  const viewName = resolveView(path);
  if (skin && viewName === 'home') {
    location.replace(skin.home + (isAnchorPath(path) ? skin.anchor : ''));
    $('#main').textContent = '正在返回首页…';
    return false;
  }
  updateNav(path, viewName);

  // 异步同步或超时刷新停留在首页时，原地更新价格与列表，避免重建 WebGL 上下文、闪烁或跳回顶部。
  if (preserve && viewName === 'home' && document.body.dataset.view === 'home' && typeof viewRefresh === 'function') {
    viewRefresh(ctx);
    return true;
  }

  clearViewHooks();
  document.body.dataset.view = viewName;
  if (viewName === 'admin') admin(ctx);
  else if (viewName === 'apply') application(ctx);
  else if (viewName === 'desk') desk(ctx);
  else if (viewName === 'detail') detail(ctx, path.split('/')[1]);
  else if (viewName === 'confirmation') confirmationView(ctx, path.split('/')[1]);
  else if (viewName === 'orders') orders(ctx);
  else home(ctx);
  if (skin) {
    for (const link of $('#main').querySelectorAll('a[href="#home"]')) {
      link.href = skin.home + (viewName === 'confirmation' ? '' : skin.anchor);
    }
  }
  return false;
}

function render(preserve = false) {
  const snapshot = preserve ? captureDrafts($('#main')) : null;
  let refreshedInPlace = false;
  try {
    refreshedInPlace = renderView(preserve);
  } catch {
    clearViewHooks();
    ctx.state = freshState();
    baseline = structuredClone(ctx.state);
    try {
      renderView(false);
    } catch {
      $('#main').textContent = '演示数据暂时无法显示，请使用底部按钮重置。';
    }
    notify('演示数据无法显示，已恢复初始演示数据。');
  }
  if (!refreshedInPlace) {
    if (saving) setSavingControls();
    trackDrafts($('#main'));
    if (snapshot) restoreDrafts($('#main'), snapshot);
  }
}

async function recoverIfNeeded() {
  let recovered = false;
  await locked(() => {
    const latest = readLatest();
    recovered = latest.recovered;
    if (recovered) writeState(latest.state);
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
    if (changed || latest.recovered) writeState(latest.state);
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
  if (singleTab && latest.raw !== lastRaw) {
    notify('数据已变，请刷新后重试，未覆盖其他页面的数据。');
    return;
  }
  if (JSON.stringify(latest.state) === JSON.stringify(baseline)) return;
  adopt(latest.state);
  render(true);
  notify(latest.recovered ? '演示数据损坏或版本不兼容，已恢复初始演示数据。' : '已同步另一个标签页的演示数据。');
}

$('#brand').textContent = CONFIG.brand;
document.title = CONFIG.brand + ' · 广州陪逛搭配师（演示）';
$('.skip').onclick = event => {
  event.preventDefault();
  $('#main').focus();
};
$('#role').onchange = async event => {
  const role = event.target.value;
  await ctx.setRole(role, role === 'customer' ? 'home' : role === 'stylist' ? 'desk' : 'admin');
};
// index.html 里先禁用，接上切换后才放开，免得加载中选了却没反应。
$('#role').value = ctx.role;
$('#role').disabled = Boolean(saving);
$('#reset').onclick = () => ctx.run(async () => {
  await ctx.save(true);
  clearBookingDraft();
  clearHandoff();
  ctx.setRole('customer', 'home');
  render();
  notify('演示数据与快进时间已重置。');
});
window.addEventListener('scroll', () => {
  rememberScroll();
}, { passive: true });
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || (link.target && link.target !== '_self')) return;
  const targetPath = (link.getAttribute('href') || '').slice(1) || 'home';
  if (isAnchorPath(targetPath) || (location.hash.slice(1) || 'home') === targetPath) return;
  rememberScroll();
  pendingActiveNav = true;
});
window.addEventListener('hashchange', () => {
  const isActiveTrigger = pendingActiveNav;
  pendingActiveNav = false;
  const path = location.hash.slice(1) || 'home';
  const currentView = document.body.dataset.view || '';
  const decision = decideHashNavigation({
    path,
    currentView,
    isActiveTrigger,
    historyStateId: history.state?.scNavId,
  });

  if (decision.action !== 'anchor') {
    if (pendingNavNoticeVersion === null || getNoticeVersion() === pendingNavNoticeVersion) {
      clearNotice();
    }
    pendingNavNoticeVersion = null;
  }

  if (decision.action === 'anchor') {
    scrollToAnchor(decision.anchorId);
    return;
  }
  if (decision.action === 'navigate-anchor') {
    allocateNavEntry();
    render();
    scrollToAnchor(decision.anchorId);
    return;
  }
  if (decision.action === 'navigate') {
    allocateNavEntry();
    render();
    scrollToTopAndFocus();
    return;
  }
  currentNavId = decision.historyId;
  restoringScroll = true;
  render();
  if (savedScroll.has(currentNavId)) {
    const y = savedScroll.get(currentNavId);
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    requestAnimationFrame(() => {
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
      restoringScroll = false;
    });
  } else {
    restoringScroll = false;
  }
});
if (skin) {
  let previous;
  window.addEventListener('pagehide', () => {
    previous = document.body.dataset.view === 'detail' ? readHandoff() : null;
  });
  window.addEventListener('pageshow', event => {
    // 浏览器在 pageshow 之后还会回填旧表单值，等它完成再重画。
    if (event.persisted && previous && bookingChanged(previous)) requestAnimationFrame(() => render());
  });
}
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY || event.key === null) receiveStorage();
});
setInterval(() => {
  updateTimeouts().catch(error => notify(error.message));
}, 30000);

export function start(homeView) {
  home = homeView;
  render();
  if (freshEntry && isAnchorPath(location.hash.slice(1))) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant', block: 'start' });
  }
  syncInitialState();
}

async function syncInitialState() {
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
}

if (skin) start();
else if (window.bootApp && !window.bootApp.silkEntry) {
  // 缓存里的旧 index.html 直接加载 app.mjs。等首页画好再让旧入口检查启动结果。
  const { onload, onerror } = window.bootApp;
  window.bootApp.onload = () => import('./home.mjs').then(module => start(module.home)).then(onload, onerror);
}
