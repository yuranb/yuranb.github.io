import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { CONFIG } from '../config.mjs';
import { acceptDeadline, arrive, book, lastBookableDate, TOO_FAR, expireOrders, explain, HOUR, NO_CHECKIN, review, complain, adjudicate, transition, slotReleased,
  apply, moderate, price, recognized, retentionEndsAt, suspendStylist } from '../rules.mjs';
import { validateImagePlan, validateSheet, visibleBrief } from '../brief.mjs';
import { samplePeople, sampleOrders, keepFresh } from './samples.mjs';
import { sessions, hashPasscode, checkPasscode } from './auth.mjs';
import { Refusal, requireThat as check } from './storage.mjs';

export const token = () => randomBytes(32).toString('hex');
const validKey = key => typeof key === 'string' && /^[a-f0-9]{64}$/.test(key);
const digest = key => {
  check(validKey(key), '链接无效。');
  return createHash('sha256').update(key).digest('hex');
};
const valid = (ok, message, field) => check(ok, message, 400, field);
const hoursOK = a => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger)
  && a[0] >= 10 && a[1] <= 21 && a[0] < a[1];
const validAccount = id => typeof id === 'string' && /^[a-z][a-z0-9_-]{1,31}$/.test(id) && id !== 'admin';
const day = 24 * HOUR;
const active = o => ['已接单', '服务中'].includes(o.status);
const cleanDue = (order, now) => {
  const due = retentionEndsAt(order);
  return due != null && now >= due;
};
const cleanOrder = order => {
  const brief = { occasion: order.brief?.occasion, services: order.brief?.services };
  const adjudication = order.adjudication && { kind: order.adjudication.kind, at: order.adjudication.at };
  const next = { ...order, cleaned: true, brief, complaints: [], adjudication };
  for (const key of ['phone', 'sheet', 'imagePlan', 'filled', 'note', 'city', 'mall', 'meet', 'statements']) delete next[key];
  if (!adjudication) delete next.adjudication;
  return next;
};

export function initialState(now, hashes) {
  const { hourlyCents, stylistCents } = CONFIG;
  const state = { version: 1, config: { hourlyCents, stylistCents }, people: [], orders: [], invites: [] };
  if (hashes) {
    state.people = samplePeople(hashes);
    state.orders = sampleOrders(state.people, state.config, now);
  }
  return state;
}

function maintain(order, now) {
  let [next] = expireOrders([order], now);
  if (next !== order) next.rev = (order.rev ?? 0) + 1;
  if (next !== order && next.status === '已取消') next.closedAt = acceptDeadline(order);
  if (!next.cleaned && cleanDue(next, now)) next = cleanOrder(next);
  return next;
}

function project(order, role, now) {
  if (!order.cleaned && cleanDue(order, now)) order = cleanOrder(order);
  const { keyHash, phone, closedAt, filled, ...out } = order;
  // 搭配师只在接单后、结束前看得到身材和电话。
  out.brief = visibleBrief(role === 'stylist' && !active(order) ? { ...order, status: '待接单' } : order, role);
  if (role === 'stylist' && active(order)) {
    if (phone) out.phone = phone;
    if (filled) out.filled = filled;
  }
  if (role !== 'stylist' && !order.endedAt) { delete out.sheet; delete out.imagePlan; }
  if (role !== 'admin') {
    const { paid, stylist } = order.money;
    out.money = role === 'customer' ? { paid } : { paid, stylist };
    out.settlement = { refund: order.refund };
    if (role === 'stylist') out.settlement.stylist = order.settlement.stylist;
  }
  return out;
}

// 等着处理的排前面，其余按下单先后。
const urgent = ['投诉处理中', NO_CHECKIN, '待接单', '服务中', '已接单', '待确认'];
const rank = o => (urgent.indexOf(o.status) + 1) || 9;

function view(state, role, me, keys, { payment, demo }, now) {
  const customer = role === 'customer', admin = role === 'admin';
  const held = customer ? new Map(keys.map((key, i) => [digest(key), i])) : null;
  const selected = state.orders.filter(o => admin || (customer ? held.has(o.keyHash)
    : me && o.stylistId === me.id));
  const ids = new Set(selected.map(o => o.stylistId));
  const stylists = state.people.filter(p => admin || (customer ? p.status === 'approved' || ids.has(p.id) : p === me))
    .map(({ hash, joinReceipt, suspensionReason, ...p }) => ({ ...p, suspensionReason: customer ? '' : suspensionReason }));
  const out = { version: state.version, stylists, activeStylist: me?.id, config: state.config, payment, demo,
    // key 是第几把私钥能开这一单。每一单只用自己的那把。
    orders: selected.sort((a, b) => (customer ? 0 : rank(a) - rank(b)) || b.createdAt - a.createdAt)
      .map(o => ({ ...project(o, role, now), ...(customer && { key: held.get(o.keyHash) }) })) };
  if (customer) {
    out.busy = state.orders.filter(o => !slotReleased(o)).map(({ stylistId, date, start, hours }) => ({ stylistId, date, start, hours }));
    out.reviews = state.orders.filter(o => o.reviews.customer && !o.test).slice(0, 60)
      .map(({ stylistId, reviews }) => ({ stylistId, ...reviews.customer }));
  }
  return out;
}

function profile(b) {
  valid(validAccount(b.id) && b.id.length >= 4, '账号为 4–32 位小写字母、数字、下划线或短横线，字母开头。', 'id');
  valid(typeof b.pass === 'string' && b.pass.trim().length >= 12 && b.pass.length <= 128, '口令请填 12 至 128 个字符。', 'pass');
  valid(hoursOK(b.available), '请检查可约起止时间。', 'from');
  valid(typeof b.name === 'string' && b.name.length <= 20 && typeof b.styles === 'string' && b.styles.length <= 40
    && typeof b.bio === 'string' && ['粤语 / 普通话', '普通话', '粤语'].includes(b.languages), '请检查昵称、风格、语言和简介。');
  const { id, name, city, area, styles, languages, available, bio } = b;
  return apply({ id, name, city, area, styles, languages, available, bio, adult: b.adult === true, code: b.code === true });
}

const marks = f => f && Array.isArray(f.auto) && f.auto.every(name => typeof name === 'string')
  && f.base && typeof f.base === 'object' && Object.values(f.base).every(Array.isArray) && JSON.stringify(f).length < 8000;

function changeOrder(action, b, role, o, now) {
  switch (action) {
    case 'review': return review(o, role, b.text, b.stars);
    case 'complain': return complain(o, role, b.category, b.reason, now);
    case 'explain': return explain(o, role, b.text, now);
    case 'arrive': return arrive(o, role, now);
    case 'adjudicate': {
      const ruled = adjudicate(o, b.kind, b.refund, b.reason, role, now);
      // 资料已经到期删掉的单，裁决理由也不再留。
      return o.cleaned ? cleanOrder(ruled) : ruled;
    }
    case 'card':
    case 'end': {
      check(role === 'stylist' && o.status === '服务中');
      const updated = { ...o, sheet: validateSheet(b.sheet, o.brief) };
      if (b.imagePlan) {
        valid(Object.keys(b.imagePlan).every(k => ['colors', 'cut', 'secondLook', 'secondSummary'].includes(k)), '卡片内容无效。');
        updated.imagePlan = validateImagePlan(b.imagePlan, updated);
      } else delete updated.imagePlan;
      // 哪些格是程序写的，只有搭配师自己用。
      delete updated.filled;
      if (action === 'card' && marks(b.filled)) updated.filled = { auto: b.filled.auto, base: b.filled.base };
      return action === 'end' ? transition(updated, action, role, now) : updated;
    }
    default: {
      check(['accept', 'reject', 'checkin', 'confirm', 'cancel'].includes(action));
      const updated = transition(o, action, role, now);
      if (slotReleased(updated)) updated.closedAt = now;
      return updated;
    }
  }
}

const STALE = '对方刚改过，已经换成最新的，请看一眼再操作。';
const stale = (message = STALE, field) => new Refusal(message, 409, field, true);

export function service({ store, secret, adminHash, sampleHash, secure, payment = true, demo = true, now = Date.now }) {
  // 示例搭配师各有各的口令。本机可以共用一个。
  const hashes = typeof sampleHash === 'string' ? { s1: sampleHash, s2: sampleHash, s3: sampleHash } : sampleHash;
  let state, queue = Promise.resolve();
  const session = (id, hash) => sessions({ secret, hash, shopId: id, secure, now });
  async function persist(changes) {
    const next = { ...state, ...changes, version: (state?.version ?? 0) + 1 };
    try { await store.save(state, next); }
    catch (error) { state = undefined; throw error; } // ambiguous commit: reload before accepting another operation
    state = next;
  }
  async function refresh(time) {
    if (!state) {
      state = await store.load();
      if (!state) await persist(initialState(time, hashes));
      // 换过示例口令就更新摘要，旧登录随之失效。
      if (hashes && state.people.some(p => p.sample && hashes[p.id] && p.hash !== hashes[p.id])) {
        await persist({ people: state.people.map(p => p.sample && hashes[p.id] ? { ...p, hash: hashes[p.id] } : p) });
      }
    }
    // Leave headroom under the transaction size limit, even after a long shutdown.
    for (;;) {
      let changes = 0;
      const orders = state.orders.map(o => {
        if (changes >= 150) return o;
        const updated = maintain(keepFresh(o, state.orders, time), time);
        if (updated !== o) changes++;
        return updated;
      });
      const invites = state.invites.filter(i => !(changes < 150 && i.expires <= time && ++changes));
      if (!changes) return;
      await persist({ orders, invites });
    }
  }

  async function dispatch(action, b, cookie, time) {
    const { people, invites, orders, config } = state;
    const person = people.find(p => p.id === b.id);
    if (action === 'join') {
      const id = digest(b.invite);
      const used = '邀请已过期或已使用。';
      // 回音丢失时只恢复原账号的登录，资料和审核结果都以已保存的为准。
      if (!invites.some(i => i.id === id)) {
        check(person?.joinReceipt?.inviteHash === id && validKey(b.key) && person.joinReceipt.keyHash === digest(b.key)
          && typeof b.pass === 'string' && b.pass.length <= 128 && await checkPasscode(b.pass, person.hash), used);
        return { cookie: session(person.id, person.hash).open(), id: person.id,
          message: person.status === 'pending' ? '申请已收到，等待审核。' : '申请已收到。' };
      }
      const applicant = profile(b);
      valid(!person, '这个账号已有人用，请换一个。', 'id');
      // 旧客户端首次提交没有钥匙，仍可入驻，但不能凭用过的邀请重试。
      if (b.key !== undefined) applicant.joinReceipt = { inviteHash: id, keyHash: digest(b.key) };
      const hash = await hashPasscode(b.pass);
      await persist({ people: [...people, { ...applicant, hash }], invites: invites.filter(i => i.id !== id) });
      return { cookie: session(b.id, hash).open(), id: b.id };
    }
    if (action === 'login') {
      const hash = b.id === 'admin' ? adminHash : person?.hash;
      check(typeof b.pass === 'string' && b.pass.length <= 128 && await checkPasscode(b.pass, hash || adminHash) && hash,
        '账号或口令不正确。', 401);
      return { cookie: session(b.id, hash).open(), id: b.id };
    }
    if (action === 'book') {
      const keyHash = digest(b.key);
      const prior = orders.find(o => o.keyHash === keyHash);
      if (prior) return { id: prior.id };
      check(payment, '演示付款已关闭，暂不接单。', 409);
      valid(person && b.id === b.stylistId && typeof b.date === 'string' && typeof b.meet === 'string', '请重新选择搭配师和汇合点。');
      valid(typeof b.phone === 'string' && /^1[3-9]\d{9}$/.test(b.phone), '请填写 11 位手机号。', 'phone');
      valid(!('photo' in b || 'photos' in b || 'imagePlan' in b), '不接收照片。');
      valid(b.date <= lastBookableDate(time), TOO_FAR, 'date');
      let order;
      try { order = book(b, person, orders, config, null, time); }
      catch (e) { throw ['start', 'stylistId'].includes(e.field) ? stale(e.message, e.field) : e; }
      if (b.quote !== order.money.paid) throw stale('价格刚变了，请核对新价格再下单。', 'hours');
      const id = randomUUID();
      await persist({ orders: [{ ...order, phone: b.phone, keyHash, id, rev: 0, ...(b.test === true && { test: true }) }, ...orders] });
      return { id };
    }

    const role = b.role ?? 'customer';
    const admin = role === 'admin', stylist = role === 'stylist';
    const me = stylist ? people.find(p => p.id === b.account) : undefined;
    check(admin || stylist || role === 'customer');
    if (admin || stylist) {
      const auth = admin ? session('admin', adminHash) : me && session(me.id, me.hash);
      check(auth?.valid(cookie), '请先登录。', 401);
      if (action === 'logout') return { cookie: auth.close() };
      const existing = stylist && action !== 'state' ? orders.find(order => order.id === b.id) : undefined;
      const allowedWhileSuspended = stylist && me.status === 'suspended' && existing?.stylistId === me.id
        && ['arrive', 'checkin', 'card', 'end', 'complain', 'explain', 'review'].includes(action);
      if (stylist && action !== 'state') check(me.status === 'approved' || allowedWhileSuspended, '账号待审核或已暂停。');
    }
    if (action === 'state') {
      const keys = b.keys ?? [];
      valid(Array.isArray(keys) && keys.length <= 100, '请分批查询。');
      if (b.since === state.version) return { same: true };
      return view(state, role, me, keys, { payment, demo }, time);
    }
    if (action === 'invite') {
      check(admin);
      const invite = token();
      await persist({ invites: [...invites, { id: digest(invite), expires: time + day }] });
      return { invite };
    }
    if (action === 'prices') {
      check(admin);
      const updated = { hourlyCents: b.hourlyCents, stylistCents: b.stylistCents };
      price(1, updated);
      if (b.was && (b.was.hourlyCents !== config.hourlyCents || b.was.stylistCents !== config.stylistCents)) throw stale('价格刚被改过，请核对最新的再保存。');
      await persist({ config: updated });
    } else if (action === 'cleartest') {
      // 只删上线检查时标了“测试”的单。
      check(admin);
      const kept = orders.filter(o => !o.test);
      if (kept.length < orders.length) await persist({ orders: kept });
      return { removed: orders.length - kept.length };
    } else if (['approve', 'suspend', 'hours'].includes(action)) {
      check(person && (action === 'hours' ? person === me : admin));
      const update = { ...person };
      if (action === 'hours') {
        valid(hoursOK(b.available), '每天可约范围应在 10 至 21 点内，结束须晚于开始。', 'from');
        update.available = b.available;
      } else {
        update.status = action === 'approve' ? 'approved' : 'suspended';
        update.suspensionReason = action === 'approve' ? '' : moderate(b.reason);
        valid(action === 'approve' || update.suspensionReason, '请填写暂停理由。', 'reason');
      }
      if (action === 'suspend') {
        const suspended = suspendStylist(person, orders, b.reason, time);
        await persist({ people: people.map(p => p === person ? suspended.person : p), orders: suspended.orders });
      } else {
        await persist({ people: people.map(p => p === person ? update : p) });
      }
    } else {
      const o = orders.find(item => item.id === b.id);
      check(o && (admin ? action === 'adjudicate' : stylist ? o.stylistId === me.id : digest(b.key) === o.keyHash));
      check(action !== 'arrive' || demo);
      // 会盖掉别人刚写的，才核对版本。其余的看订单状态就够了：对方刚写了评价，不该拦住投诉。
      if (['card', 'end', 'adjudicate'].includes(action) && b.rev !== undefined && b.rev !== (o.rev ?? 0)) throw stale();
      const update = { ...changeOrder(action, b, role, o, time), rev: (o.rev ?? 0) + 1 };
      await persist({ orders: orders.map(item => item === o ? update : item) });
    }
    return {};
  }

  return (action, b = {}, cookie = '') => {
    const result = queue.then(async () => {
      const time = now();
      await refresh(time);
      if (action === 'tick') return {};
      try { return { ...await dispatch(action, b, cookie, time), now: time }; }
      catch (e) {
        if (e instanceof Refusal) throw e;
        // 只有状态对不上才会带 status：要么对方先动了，要么已经超时。
        if (e.field === 'status') throw stale(/这一步现在做不了/.test(e.message) ? STALE : e.message);
        if (e.field || /^[\u3400-\u9fff]/.test(e.message)) throw new Refusal(e.message, 400, e.field);
        throw e;
      }
    });
    queue = result.catch(() => {});
    return result;
  };
}
