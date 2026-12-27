import './notice-ui.mjs';
import { CONFIG } from './config.mjs';
import { freshState } from './store.mjs';
import { browserStore } from './browser-store.mjs';
import { captureDrafts, restoreDrafts, trackDrafts } from './drafts.mjs';
import { $, notify, clearNotice, getNoticeVersion } from './ui.mjs';
import { getSkin } from './skins.mjs?v=6';
import { detail, clearBookingDraft, bookingChanged } from './detail.mjs?v=6';
import { clearHandoff, readHandoff } from './handoff.mjs?v=6';
import { writeTab } from './tab-draft.mjs';
import { orders } from './orders.mjs';
import { appointmentPhase } from './rules.mjs';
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

// 服务器版的入口会先放好自己的存储。没有就是静态版，全部存在这个浏览器里。
const store = globalThis.dabianStore || browserStore();
const server = store.server;
const { initial } = store;
let baseline = structuredClone(initial.state);
let saving = 0;
const pendingSaves = new Set();
const lockedButtons = new Set();
if (store.warning) {
  $('#main').insertAdjacentHTML('beforebegin', '<p class="warning" role="status">' + store.warning + '</p>');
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
  $('#main').innerHTML = renderInvitationCard(order, person, CONFIG.malls, server?.pendingNote, ctx.now());
  server?.linkPanel(ctx, order);
}

function setSavingControls() {
  if (!server) $('#role').disabled = Boolean(saving);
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
  server,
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
      await store.commit(before, local, reset, adopt);
    } catch (error) {
      adopt(store.read());
      // 对方抢先改了：先换上最新的，正在填的留着，再说明为什么没成。
      if (error.changed) render(true);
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
  const links = ctx.role === 'customer' ? [['home', '找搭配师'], ['orders', '我的订单']]
    : ctx.role === 'stylist' ? [['desk', '接单台'], ['apply', '入驻申请']] : [['admin', '管理概览']];
  if (server) server.links(ctx, links);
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
    if (!server) $('#role').value = ctx.role;
  }
  const viewName = server?.view(ctx, path) || resolveView(path);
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
  if (server?.draw(ctx, viewName, path)) { /* 登录、载入中和断网页由服务器版画。 */ }
  else if (viewName === 'admin') admin(ctx);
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

// 能不能签到、取消，跟着时间变。走到下一步时重画一次，正在填的留着。
const phases = () => ctx.state.orders.map(order => appointmentPhase(order, ctx.now())).join();
let shownPhases = '';
let composing = false;
document.addEventListener('compositionstart', () => { composing = true; });
document.addEventListener('compositionend', () => { composing = false; });

function render(preserve = false) {
  const snapshot = preserve ? captureDrafts($('#main')) : null;
  let refreshedInPlace = false;
  try {
    refreshedInPlace = renderView(preserve);
  } catch (error) {
    if (server) throw error;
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
  shownPhases = phases();
  if (!refreshedInPlace) {
    if (saving) setSavingControls();
    trackDrafts($('#main'));
    if (snapshot) restoreDrafts($('#main'), snapshot);
  }
}

async function updateTimeouts() {
  if (saving) return;
  const message = await store.refresh(adopt, notify);
  if (message) {
    render(true);
    notify(message);
  }
}

function receiveStorage() {
  if (saving) {
    deferredStorage = true;
    return;
  }
  const latest = store.latest(baseline, ctx);
  if (!latest) return;
  if (latest.refused) {
    notify(latest.message);
    return;
  }
  adopt(latest.state);
  if (latest.quiet) latest.quiet();
  else render(true);
  if (latest.message) notify(latest.message);
}

$('#brand').textContent = CONFIG.brand;
document.title = CONFIG.brand + ' · 广州陪逛搭配师（演示）';
$('.skip').onclick = event => {
  event.preventDefault();
  $('#main').focus();
};
if (!server) {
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
    writeTab('application', null);
    clearHandoff();
    ctx.setRole('customer', 'home');
    render();
    notify('演示数据与快进时间已重置。');
  });
}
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
store.listen(receiveStorage);
setInterval(() => {
  updateTimeouts().then(() => {
    if (!saving && !composing && phases() !== shownPhases) render(true);
  }).catch(error => notify(error.message));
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
      await store.recover(adopt);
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
