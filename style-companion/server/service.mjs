import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { CONFIG, seedStylists } from '../config.mjs';
import { book, expireOrders, HOUR, review, complain, adjudicate, transition, slotReleased,
  apply, moderate, price, recognized } from '../rules.mjs';
import { validateImagePlan, validateSheet, visibleBrief, briefNeeds } from '../brief.mjs';
import { nextDate, shanghaiDate } from '../time.mjs';
import { sessions, hashPasscode, checkPasscode } from './auth.mjs';
import { Refusal, requireThat as check } from './storage.mjs';

export const token = () => randomBytes(32).toString('hex');
const digest = key => {
  check(typeof key === 'string' && /^[a-f0-9]{64}$/.test(key), '链接无效。');
  return createHash('sha256').update(key).digest('hex');
};
const valid = (ok, message, field) => check(ok, message, 400, field);
const hoursOK = a => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger)
  && a[0] >= 10 && a[1] <= 21 && a[0] < a[1];
const validAccount = id => typeof id === 'string' && /^[a-z][a-z0-9_-]{1,31}$/.test(id) && id !== 'admin';
const day = 24 * HOUR;
const active = o => ['已接单', '服务中'].includes(o.status);
const closed = o => o.endedAt ?? (recognized(o) || slotReleased(o) ? o.adjudication?.at ?? o.closedAt : null);

export function initialState(now, sampleHash) {
  const { hourlyCents, stylistCents } = CONFIG;
  const state = { version: 1, config: { hourlyCents, stylistCents }, people: [], orders: [], invites: [] };
  if (sampleHash) {
    state.people = seedStylists.slice(0, 3).map(p => ({ ...p, sample: true, hash: sampleHash }));
    for (const p of state.people) {
      const brief = { occasion: 'travel', services: ['outfit'], gender: '', age: '', height: null, weight: null,
        size: '', styles: [], goals: [], avoid: '', budget: '', note: '' };
      const o = book({ city: p.city, stylistId: p.id, adult: true, date: nextDate(shanghaiDate(now)),
        hours: 1, start: p.available[0], mall: CONFIG.malls.find(m => m.area === p.area).name,
        meet: '一楼服务台', brief }, p, [], state.config, null, now);
      state.orders.push({ ...transition(o, 'cancel', 'customer', now), sample: true, id: randomUUID(), closedAt: now });
    }
  }
  return state;
}

// Keep the non-sensitive plan so the delivered card can still be viewed.
function maintain(order, now) {
  let [next] = expireOrders([order], now);
  if (next !== order && next.status === '已取消') next.closedAt = order.createdAt + 2 * HOUR;
  const end = closed(next);
  if (end != null && !next.cleaned && now >= end + 30 * day) {
    const { occasion, services } = next.brief;
    next = { ...next, cleaned: true, brief: { occasion, services }, note: briefNeeds(next.brief).join(' · ') };
    delete next.phone;
    if (!next.endedAt) { delete next.sheet; delete next.imagePlan; }
  }
  return next;
}

function project(order, role) {
  const { keyHash, phone, closedAt, ...out } = order;
  out.brief = visibleBrief(order, role);
  if (role === 'stylist' && active(order) && phone) out.phone = phone;
  if (role !== 'stylist' && !order.endedAt) { delete out.sheet; delete out.imagePlan; }
  if (role !== 'admin') {
    const { paid, stylist } = order.money;
    out.money = role === 'customer' ? { paid } : { paid, stylist };
    out.settlement = { refund: order.refund };
    if (role === 'stylist') out.settlement.stylist = order.settlement.stylist;
  }
  return out;
}

function view(state, role, me, keys, payment) {
  const customer = role === 'customer', admin = role === 'admin';
  const allowed = customer ? new Set(keys.map(digest)) : null;
  const selected = state.orders.filter(o => admin || (customer ? allowed.has(o.keyHash)
    : me.status === 'approved' && o.stylistId === me.id));
  const ids = new Set(selected.map(o => o.stylistId));
  const stylists = state.people.filter(p => admin || (customer ? p.status === 'approved' || ids.has(p.id) : p === me))
    .map(({ hash, ...p }) => p);
  const busy = customer ? state.orders.filter(o => !slotReleased(o)).map(({ stylistId, date, start, hours }) =>
    ({ stylistId, date, start, hours })) : [];
  return { stylists, orders: selected.sort((a, b) => b.createdAt - a.createdAt).map(o => project(o, role)),
    busy, activeStylist: me?.id, config: state.config, payment };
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

function changeOrder(action, b, role, o, now) {
  switch (action) {
    case 'review': return review(o, role, b.text, b.stars);
    case 'complain': return complain(o, role, b.category, b.reason, now);
    case 'adjudicate': return adjudicate(o, b.kind, b.refund, b.reason, role, now);
    case 'card':
    case 'end': {
      check(role === 'stylist' && o.status === '服务中');
      const updated = { ...o, sheet: validateSheet(b.sheet, o.brief) };
      if (b.imagePlan) {
        valid(Object.keys(b.imagePlan).every(k => ['colors', 'cut', 'secondLook', 'secondSummary'].includes(k)), '卡片内容无效。');
        updated.imagePlan = validateImagePlan(b.imagePlan, updated);
      } else delete updated.imagePlan;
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

export function service({ store, secret, adminHash, sampleHash, secure, payment = true, now = Date.now }) {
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
      if (!state) await persist(initialState(time, sampleHash));
    }
    // Leave headroom under the transaction size limit, even after a long shutdown.
    for (;;) {
      let changes = 0;
      const orders = state.orders.map(o => {
        if (changes >= 150) return o;
        const updated = maintain(o, time);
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
      check(invites.some(i => i.id === id), '邀请已过期或已使用。');
      const applicant = profile(b);
      valid(!person, '这个账号已有人用，请换一个。', 'id');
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
      const order = book(b, person, orders, config, null, time);
      valid(b.quote === order.money.paid, '价格已变化，请刷新核对后下单。', 'hours');
      const id = randomUUID();
      await persist({ orders: [{ ...order, phone: b.phone, keyHash, id }, ...orders] });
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
      if (stylist && action !== 'state') check(me.status === 'approved', '账号待审核或已停用。');
    }
    if (action === 'state') {
      const keys = b.keys ?? [];
      valid(Array.isArray(keys) && keys.length <= 100, '请分批查询。');
      return view(state, role, me, keys, payment);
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
      await persist({ config: updated });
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
      await persist({ people: people.map(p => p === person ? update : p) });
    } else {
      const o = orders.find(item => item.id === b.id);
      check(o && (admin ? action === 'adjudicate' : stylist ? o.stylistId === me.id : digest(b.key) === o.keyHash));
      const update = changeOrder(action, b, role, o, time);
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
        if (e.field || /^[\u3400-\u9fff]/.test(e.message)) throw new Refusal(e.message, 400, e.field);
        throw e;
      }
    });
    queue = result.catch(() => {});
    return result;
  };
}
