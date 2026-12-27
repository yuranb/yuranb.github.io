// 存储接口的服务器版，方法和 browser-store.mjs 一一对应。
// 页面照旧改 ctx.state 再 save；这里把改动翻成一个服务器动作，做完取回最新的。
import { captureDrafts, restoreDrafts } from '../drafts.mjs';
import { readTab, writeTab } from '../tab-draft.mjs';
import { CONFIG } from '../config.mjs';
import { stamp } from '../sheet-fill.mjs';
import { $, notify } from '../ui.mjs';

const POLL = 8000;

export async function api(action, body = {}) {
  let response, data;
  try {
    response = await fetch('/api/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000),
    });
    data = await response.json();
  } catch {
    throw Object.assign(new Error('连不上服务器，请检查网络后再试。填的内容还在。'), { offline: true });
  }
  if (response.ok) return data;
  throw Object.assign(new Error(data.message || '没有成功，请再试一次。'), { status: response.status, field: data.field, changed: data.changed });
}

// 浏览器不让存时退回内存，至少这一页能用完。
function saved(name) {
  let value = null;
  try { value = localStorage.getItem(name); } catch { /* 隐私模式。 */ }
  return {
    get: () => value,
    set(next) {
      value = next;
      try { localStorage.setItem(name, next); } catch { /* 只留在内存里。 */ }
    },
  };
}

const keyStore = saved('dabian-keys');
const accountStore = saved('dabian-account');
export const account = accountStore;

// 每一单一把私钥，记着它是哪一单的。早先只存了钥匙，没有单号，读到后由服务器告诉我们。
export const keyring = {
  all() {
    try {
      return JSON.parse(keyStore.get() || '[]').map(entry => typeof entry === 'string' ? { key: entry } : entry)
        .filter(entry => /^[a-f0-9]{64}$/.test(entry?.key));
    } catch { return []; }
  },
  put(key, id) {
    const rest = this.all().filter(entry => entry.key !== key);
    keyStore.set(JSON.stringify([...rest, { key, ...(id && { id }) }]));
  },
  drop(key) { keyStore.set(JSON.stringify(this.all().filter(entry => entry.key !== key))); },
  of(id) { return this.all().find(entry => entry.id === id)?.key; },
};
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const steps = { 已接单: 'accept', 已拒单: 'reject', 已取消: 'cancel', 服务中: 'checkin', 待确认: 'end', 已完成: 'confirm' };

// 一次保存只会改一处。找出改了哪里，翻成一个动作；没有要告诉服务器的就返回空。
export function translate(before, after) {
  // 上次申请可能已通过审核，列表里已有同名账号，仍要让服务器核实这次重试。
  const person = after.stylists.find(p => p.invite || !before.stylists.some(old => old.id === p.id));
  if (person) return ['join', person];
  const booking = after.orders.find(o => !before.orders.some(old => old.id === o.id));
  if (booking) {
    const { stylistId, city, date, start, hours, mall, meet, adult, brief, phone, money } = booking;
    return ['book', { id: stylistId, stylistId, city, date, start, hours, mall, meet, adult, brief, phone, quote: money.paid }];
  }
  if (!same(before.config, after.config)) return ['prices', { ...after.config, was: before.config }];
  for (const p of after.stylists) {
    const old = before.stylists.find(entry => entry.id === p.id);
    if (p.status !== old.status) return [p.status === 'approved' ? 'approve' : 'suspend', { id: p.id, reason: p.suspensionReason }];
    if (!same(p.available, old.available)) return ['hours', { id: p.id, available: p.available }];
  }
  for (const o of after.orders) {
    const old = before.orders.find(entry => entry.id === o.id);
    if (same(o, old)) continue;
    const base = { id: o.id, rev: old.rev };
    const written = Object.keys(o.reviews).find(role => !old.reviews[role]);
    if (written) return ['review', { ...base, ...o.reviews[written] }];
    if (o.demoStart !== old.demoStart) return ['arrive', base];
    if ((o.statements?.length ?? 0) > (old.statements?.length ?? 0)) return ['explain', { ...base, text: o.statements.at(-1).text }];
    if (o.complaints.length > old.complaints.length) {
      const { category, reason } = o.complaints.at(-1);
      return ['complain', { ...base, category, reason }];
    }
    if (o.adjudication && !old.adjudication) {
      return ['adjudicate', { ...base, kind: o.adjudication.kind, reason: o.adjudication.reason, refund: o.refund }];
    }
    const card = { sheet: o.sheet, imagePlan: o.imagePlan };
    if (o.status !== old.status) return [steps[o.status], { ...base, ...(o.status === '待确认' && card) }];
    return ['card', { ...base, ...card, filled: o.filled }];
  }
  return null;
}

// 补上页面会读、但服务器不给这个身份看的几项，免得本地先算一遍时出错。
function shape(data) {
  const state = {
    version: 3, clockOffset: data.now - Date.now(), config: data.config, stylists: data.stylists, payment: data.payment,
    demo: data.demo, busy: data.busy, reviews: data.reviews, activeStylist: data.activeStylist ?? data.stylists[0]?.id,
    orders: data.orders.map(({ key, ...order }) => ({
      ...order,
      money: { stylist: 0, platform: 0, ...order.money },
      settlement: { stylist: 0, platform: 0, ...order.settlement },
      ...(order.filled && { filled: { ...order.filled, draft: stamp(order) } }),
    })),
  };
  const keys = sent;
  for (const order of data.orders) {
    if (order.key !== undefined && keys[order.key] && !keys[order.key].id) keyring.put(keys[order.key].key, order.id);
  }
  return state;
}
let sent = [];

const needs = path => path === 'admin' ? 'admin' : path === 'desk' ? 'stylist' : 'customer';
const seen = state => state && [state.config, state.stylists, state.orders, state.busy, state.reviews, state.payment];
const here = () => (globalThis.location?.hash ?? '').slice(1) || 'home';

// 还没登录、还没取到数据时，页面也要有个空底子可读。
export const blank = () => ({ version: 3, clockOffset: 0, config: CONFIG, stylists: [], orders: [], activeStylist: undefined });
export const remote = {
  need: needs(here()), problem: 'loading', state: blank(), version: undefined, stash: null, booked: null,
};
let turn = 0;

// 取最新的。拿到的和现在一样就返回 false。
export async function pull() {
  const need = remote.need, mine = ++turn;
  let problem = '', data = null;
  if (need === 'stylist' && !account.get()) problem = 'login';
  else {
    const asked = remote.problem ? undefined : remote.version;
    if (need === 'customer') sent = keyring.all().slice(-100);
    try {
      data = await api('state', { role: need, since: asked, ...(need === 'customer' ? { keys: sent.map(entry => entry.key) } : { account: account.get() }) });
    } catch (error) {
      if (mine !== turn) return false;
      if (error.status === 401) problem = 'login';
      else if (remote.problem || remote.loaded !== need) problem = 'offline';
      if (!problem) throw error;
      remote.why = error.message;
    }
  }
  // 后发的先到，或者中途换了页面，这次的就不要了。
  if (mine !== turn || need !== remote.need) return false;
  const old = remote.problem;
  if (problem) {
    if (problem === 'login' && !old) keepDrafts();
    remote.problem = problem;
    return problem !== old;
  }
  if (data.same) return false;
  const next = shape(data);
  const changed = Boolean(old) || remote.loaded !== need || !same(seen(next), seen(remote.state));
  Object.assign(remote, { state: next, version: data.version, problem: '', loaded: need });
  return changed;
}

// 登录过期时，正在写的先收着，重新登录后放回去。
function keepDrafts() {
  const main = $('#main');
  if (main?.querySelector('form[id]')) remote.stash = { need: remote.need, drafts: captureDrafts(main) };
}
export function returnDrafts() {
  const { stash } = remote;
  remote.stash = null;
  if (stash?.need === remote.need) restoreDrafts($('#main'), stash.drafts);
}

// 和表单草稿一样只留在当前标签页。口令不保存，重试时重新核对。
async function join(body) {
  const saved = remote.joining ?? readTab('joining');
  const key = saved.invite === body.invite && /^[a-f0-9]{64}$/.test(saved.key) ? saved.key : newKey();
  remote.joining = { invite: body.invite, key };
  writeTab('joining', remote.joining);
  const result = await api('join', { ...body, key });
  remote.joining = null;
  writeTab('joining', null);
  account.set(result.id);
  return result.message;
}

async function send(action, body) {
  const auth = remote.need === 'customer' ? {} : { role: remote.need, account: account.get() };
  if (action !== 'book') {
    const key = remote.need === 'customer' && keyring.of(body.id);
    await api(action, { ...auth, ...body, ...(key && { key }) });
    return;
  }
  // 先存钥匙再下单。断网时不知道成没成，下次还用这一把，服务器认得，不会约成两单。
  const key = remote.trying || newKey();
  keyring.put(key);
  try {
    const { id } = await api('book', { ...body, key });
    remote.trying = null;
    keyring.put(key, id);
    remote.booked = { id, body };
  } catch (error) {
    if ([400, 409].includes(error.status)) {
      keyring.drop(key);
      remote.trying = null;
    } else remote.trying = key;
    throw error;
  }
}

export function remoteStore(server) {
  let receive = () => {}, busy = false, composing = false, missed = 0;

  // 有变化就告诉页面。正在用输入法打字时等打完再换。
  async function check() {
    if (busy || document.hidden || remote.saving) return;
    busy = true;
    try {
      const changed = await pull();
      if (missed > 1) notify('已经重新连上。');
      missed = 0;
      if (changed || remote.waiting) {
        remote.waiting = composing;
        if (!composing) receive();
      }
    } catch (error) {
      // 偶尔一次没连上不打扰，连着两次才说。
      if (++missed === 2) notify(error.offline ? '连不上服务器，正在重试。现在看到的可能不是最新的。' : error.message);
    } finally { busy = false; }
  }
  remote.check = check;

  return {
    server,
    // 页面会直接改自己那份，不能和服务器给的共用一个对象，否则没提交成的改动会被当成已经办好。
    initial: { state: structuredClone(remote.state), recovered: false },
    warning: '',
    read: () => remote.state,
    async commit(before, local, reset, adopt) {
      const change = translate(before, local);
      if (!change) return;
      remote.saving = true;
      try {
        if (change[0] === 'join') {
          server.joinNotice = await join(change[1]);
          // 进接单台时会用新登录取资料，不把含口令的申请表放到页面数据里。
          adopt(remote.state);
          return;
        }
        await send(...change);
        // 已经办成了。万一这一下没取到最新的，先用本地算出来的，下一轮再对。
        await pull().catch(() => { remote.state = structuredClone(local); });
        adopt(remote.state);
      } catch (error) {
        if (error.status === 401) {
          keepDrafts();
          remote.problem = 'login';
          error.changed = true;
          error.message = '登录过期了，请重新登录。写好的内容还在。';
        } else if (error.changed) await pull().catch(() => {});
        throw error;
      } finally { remote.saving = false; }
    },
    recover: async () => false,
    refresh: async () => '',
    listen(callback) {
      receive = remote.arrive = callback;
      setInterval(() => { if (remote.problem !== 'login') check(); }, POLL);
      document.addEventListener('visibilitychange', check);
      window.addEventListener('online', check);
      document.addEventListener('compositionstart', () => { composing = true; });
      document.addEventListener('compositionend', () => { composing = false; });
    },
    latest(baseline, ctx) {
      const first = remote.shown !== remote.need + remote.problem;
      if (!first && same(seen(remote.state), seen(baseline))) return null;
      return { state: remote.state, quiet: () => server.redraw(ctx, first, news(baseline, remote.state)) };
    },
  };
}

// 只说有动静的单，资料类的小变化不出声。
function news(before, after) {
  const fresh = after.orders.filter(o => !before.orders.some(old => old.id === o.id));
  if (fresh.length) return remote.need === 'customer' ? '' : '来了新订单。';
  const moved = after.orders.filter(o => before.orders.some(old => old.id === o.id && old.status !== o.status));
  return moved.length ? '订单有新进展：' + moved.map(o => o.date + ' ' + o.start + ':00 · ' + o.status).slice(0, 2).join('；') : '';
}

// 换到另一个身份的页面时，先去取那个身份能看的。
export function visit(path) {
  const need = needs(path);
  if (need === remote.need) return;
  Object.assign(remote, { need, problem: 'loading' });
  pull().then(changed => { if (changed) remote.arrive(); });
}
