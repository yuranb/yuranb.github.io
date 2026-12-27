import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmod, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPasscode } from './auth.mjs';
import { cloudStore, localStore, meter } from './storage.mjs';
import { service, token, initialState } from './service.mjs';
import { PAGES, rewrite, embed } from './html.mjs';
import { remote, remoteStore, translate } from './client.mjs';
import { web } from './http.mjs';
import { exampleSheet } from '../brief.mjs';
import { HOUR } from '../rules.mjs';

const pass = 'sample-passcode', hash = await hashPasscode(pass);
const WAIT_MS = 10000;
const waitFor = (emitter, event, ms = WAIT_MS) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`等待 ${event} 超时`)), ms);
  once(emitter, event).then(value => { clearTimeout(timer); resolve(value); }, reject);
});
const boundedFetch = (input, init = {}) => fetch(input, { ...init, signal: init.signal ?? AbortSignal.timeout(WAIT_MS) });
const setup = (opts = {}) => service({ adminHash: hash, sampleHash: hash, secret: token(), store: localStore(), ...opts });
const brief = { occasion: 'travel', services: ['outfit'], gender: '女', age: '', height: 165, weight: 51,
  size: 'M', styles: [], goals: [], avoid: '', budget: '', note: '' };
const soon = days => new Date(Date.now() + 8 * HOUR + days * 24 * HOUR).toISOString().slice(0, 10);
function booking(extra) {
  return { id: 's1', stylistId: 's1', date: soon(30), start: 10, hours: 1, quote: 20000, mall: '正佳广场',
    meet: '一楼服务台', city: '广州', adult: true, phone: '13000000000', brief, key: token(), ...extra };
}
function application(invite) {
  return { invite, key: token(), id: 'tester', name: '小春', pass, styles: '简约', languages: '粤语', bio: '陪你试穿',
    city: '广州', area: '天河路商圈', adult: true, code: true, available: [10, 20] };
}
async function account(run, id) {
  const { cookie } = await run('login', { id, pass });
  return (action, payload) => run(action, { role: id === 'admin' ? 'admin' : 'stylist', account: id, ...payload }, cookie);
}
function request(url, action, json, origin = url, cookie = '') {
  return boundedFetch(url + '/api/' + action, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(json) });
}
async function serve(t, run) {
  const server = web(run);
  server.listen(0, '127.0.0.1');
  await waitFor(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return 'http://127.0.0.1:' + server.address().port;
}

test('ten independent HTTP requests, one winner, partial overlap blocked, cancel releases', async t => {
  const run = setup(), url = await serve(t, run);
  const payloads = Array.from({ length: 10 }, () => booking({ hours: 2, quote: 40000 }));
  const results = await Promise.all(payloads.map(b => request(url, 'book', b)));
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal(results.filter(r => r.status === 409).length, 9);
  assert.equal((await results.find(r => !r.ok).json()).changed, true);
  const winner = results.findIndex(r => r.ok), { id } = await results[winner].json();
  await assert.rejects(run('book', booking({ start: 11 })), /已被预约/);
  await run('cancel', { id, key: payloads[winner].key });
  await run('book', booking());
  assert.equal((await request(url, 'book', booking(), 'https://example.invalid')).status, 403);
  assert.equal((await boundedFetch(url + '/style-companion/server/start.mjs')).status, 404);
  assert.equal((await request(url, 'state', { role: 'admin' })).status, 401);
  assert.equal((await request(url, 'state', { role: 'stylist', account: 's1' })).status, 401);
});

test('no cross-order access, no private fields for admin or pending orders, delivery and 30 day erasure', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  const store = localStore(), run = setup({ now: () => time, store });
  const stylist = await account(run, 's1'), other = await account(run, 's2'), admin = await account(run, 'admin');
  const data = booking(), { key } = data, { id } = await run('book', data);
  const customer = () => run('state', { keys: [key] });
  const first = async fn => (await fn('state')).orders.find(o => o.id === id);
  assert.equal((await run('state', { keys: [token()] })).orders.length, 0);
  await assert.rejects(run('cancel', { id, key: token() }), { status: 403 });
  assert.equal(await first(other), undefined);
  await assert.rejects(other('accept', { id }), { status: 403 });
  assert.equal((await first(stylist)).phone, undefined);
  assert.equal((await first(stylist)).brief.height, undefined);
  await stylist('accept', { id });
  assert.equal((await first(stylist)).phone, data.phone);
  assert.equal((await first(stylist)).brief.height, 165);
  assert.equal((await first(admin)).brief.weight, undefined);
  assert.equal((await first(admin)).phone, undefined);
  assert.equal((await first(admin)).keyHash, undefined);
  await stylist('arrive', { id });
  await stylist('checkin', { id });
  await assert.rejects(run('cancel', { id, key }));
  const sheet = exampleSheet(brief);
  await stylist('card', { id, sheet });
  assert.equal((await first(customer)).sheet, undefined);
  await assert.rejects(stylist('end', { id, sheet: {} }));
  await stylist('end', { id, sheet });
  assert.equal((await first(stylist)).phone, undefined);
  assert.deepEqual((await first(customer)).sheet, sheet);
  await run('confirm', { id, key });
  await run('review', { id, key, stars: 5, text: '很耐心' });
  await run('complain', { id, key, category: '其他服务问题', reason: '时间不够' });
  await admin('adjudicate', { id, kind: 'partial', reason: '提前结束', refund: 5001 });
  assert.equal((await first(admin)).settlement.stylist, 3749);
  time += 30 * 24 * HOUR;
  await run('tick');
  const cleaned = (await store.load()).orders.find(o => o.id === id);
  assert.equal(cleaned.phone, undefined);
  assert.deepEqual(Object.keys(cleaned.brief), ['occasion', 'services']);
  assert.equal(cleaned.sheet, undefined);
  assert.equal(cleaned.imagePlan, undefined);
  assert.equal(cleaned.phone, undefined);
  assert.equal(cleaned.note, undefined);
  assert.equal(cleaned.complaints?.length ?? 0, 0);
  assert.equal(cleaned.adjudication?.reason, undefined);
  assert.equal(cleaned.reviews.customer.text, '很耐心');
});

test('one-time onboarding, pending and suspended sessions blocked, hours enforced', async () => {
  const run = setup(), admin = await account(run, 'admin');
  const { invite } = await admin('invite');
  const { key, ...b } = application(invite); // 旧客户端和旧账号没有重试钥匙。
  await run('join', b);
  await assert.rejects(run('join', b), /邀请已过期或已使用/);
  await assert.rejects(run('join', { ...b, key }), /邀请已过期或已使用/);
  await assert.rejects(run('join', { ...b, id: 'tester2' }), { status: 403 });
  const applicant = await account(run, b.id);
  const foreign = await run('book', booking());
  await assert.rejects(applicant('accept', foreign), { status: 403 });
  await admin('approve', b);
  await applicant('hours', { id: b.id, available: [12, 21] });
  const order = booking({ id: b.id, stylistId: b.id });
  await assert.rejects(run('book', order));
  const own = await run('book', { ...order, start: 12 });
  await admin('suspend', { id: b.id, reason: '暂不接单' });
  await assert.rejects(applicant('accept', own), { status: 403 });
  assert.equal((await applicant('state')).orders.filter(order => order.id === own.id).length, 1);
});

test('a lost join reply can only restore the same account with its invitation, key and passcode', async () => {
  const store = localStore(), run = setup({ store }), admin = await account(run, 'admin');
  const b = application((await admin('invite')).invite);
  await run('join', b); // 丢掉第一次的登录。
  const original = await store.load();
  const saved = original.people.find(p => p.id === b.id);
  assert.match(saved.joinReceipt.keyHash, /^[a-f0-9]{64}$/);
  for (const value of [b.key, b.invite, b.pass]) assert.ok(!JSON.stringify(original).includes(value));
  for (const change of [{ key: token() }, { key: undefined }, { key: '' }, { pass: 'wrong-passcode' },
    { pass: undefined }, { id: 'tester2' }, { invite: token() }]) {
    await assert.rejects(run('join', { ...b, ...change }), { status: 403, message: '邀请已过期或已使用。' });
  }
  const retry = await run('join', { ...b, name: '改了昵称', available: [13, 15] });
  assert.equal(retry.id, b.id);
  assert.equal(retry.message, '申请已收到，等待审核。');
  const me = await run('state', { role: 'stylist', account: b.id }, retry.cookie);
  assert.deepEqual(me.stylists.map(p => [p.id, p.name, p.available, p.status]), [[b.id, b.name, b.available, 'pending']]);
  assert.equal(await store.load(), original);
  for (const view of [me, await admin('state')]) assert.doesNotMatch(JSON.stringify(view), /joinReceipt|inviteHash|keyHash/);
});

test('two concurrent HTTP joins with one key both log in and write one application', async t => {
  const run = setup(), url = await serve(t, run), admin = await account(run, 'admin');
  const b = application((await admin('invite')).invite);
  const responses = await Promise.all([request(url, 'join', b), request(url, 'join', b)]);
  const replies = [];
  for (const res of responses) {
    assert.equal(res.status, 200);
    replies.push(await res.json());
    const cookie = res.headers.get('set-cookie').split(';')[0];
    const state = await run('state', { role: 'stylist', account: b.id }, cookie);
    assert.equal(state.activeStylist, b.id);
  }
  assert.equal(replies.filter(reply => reply.message === '申请已收到，等待审核。').length, 1);
  assert.equal((await admin('state')).stylists.filter(p => p.id === b.id).length, 1);
});

test('Firestore reload keeps the join receipt private and preserves approval or suspension on retry', async () => {
  const db = database(), first = setup({ store: cloudStore(db) }), admin = await account(first, 'admin');
  const b = application((await admin('invite')).invite);
  await first('join', b);
  assert.ok(db.rows.get('apps/dabian/people/' + b.id).joinReceipt);
  for (const status of ['pending', 'approved', 'suspended']) {
    if (status !== 'pending') await admin(status === 'approved' ? 'approve' : 'suspend', { id: b.id, reason: '资料待补' });
    const cold = setup({ store: cloudStore(db) });
    const { cookie, message } = await cold('join', b);
    assert.equal(message.includes('等待审核'), status === 'pending');
    const auth = { role: 'stylist', account: b.id };
    const me = await cold('state', auth, cookie);
    assert.deepEqual(me.stylists.map(p => [p.id, p.status]), [[b.id, status]]);
    if (status === 'approved') {
      const publicPerson = (await cold('state')).stylists.find(p => p.id === b.id);
      assert.ok(publicPerson && !('joinReceipt' in publicPerson));
    } else {
      await assert.rejects(cold('hours', { ...auth, id: b.id, available: [12, 18] }, cookie), { status: 403 });
    }
  }
});

test('suspending a stylist refunds pending orders and preserves active order work', async () => {
  const run = setup(), stylist = await account(run, 's1'), admin = await account(run, 'admin');
  const pending = booking({ key: token(), date: soon(31), start: 10 });
  const active = booking({ key: token(), date: soon(32), start: 10 });
  const { id: pendingId } = await run('book', pending);
  const { id: activeId } = await run('book', active);
  await stylist('accept', { id: activeId });
  await admin('suspend', { id: 's1', reason: '暂时不能接单' });
  const state = await run('state', { keys: [pending.key, active.key] });
  const cancelled = state.orders.find(order => order.id === pendingId);
  const kept = state.orders.find(order => order.id === activeId);
  assert.equal(cancelled.status, '已取消');
  assert.equal(cancelled.refund, cancelled.money.paid);
  assert.match(cancelled.cancelReason, /暂时不能接单/);
  assert.equal(kept.status, '已接单');
  const stylistState = await stylist('state');
  assert.equal(stylistState.orders.filter(order => [pendingId, activeId].includes(order.id)).length, 2);
  assert.equal(stylistState.orders.find(order => order.id === activeId).phone, active.phone);
  await stylist('arrive', { id: activeId });
  await stylist('checkin', { id: activeId });
  const sheet = exampleSheet(brief);
  await stylist('card', { id: activeId, sheet });
  await stylist('end', { id: activeId, sheet });
  assert.equal((await stylist('state')).orders.find(order => order.id === activeId).status, '待确认');
});

test('suspension cancellation gets closedAt and is cleaned after 30 days', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  const store = localStore(), run = setup({ now: () => time, store });
  const admin = await account(run, 'admin');
  const bookingData = booking({ key: token(), date: soon(34), start: 10 });
  const { id } = await run('book', bookingData);
  await admin('suspend', { id: 's1', reason: '暂时不能接单' });
  const before = (await store.load()).orders.find(order => order.id === id);
  assert.equal(before.status, '已取消');
  assert.equal(before.closedAt, time);
  assert.equal(before.rev, 1);
  time += 30 * 24 * HOUR;
  await run('tick');
  const after = (await store.load()).orders.find(order => order.id === id);
  assert.equal(after.cleaned, true);
  assert.deepEqual(Object.keys(after.brief), ['occasion', 'services']);
  assert.equal(after.phone, undefined);
  const customer = (await run('state', { keys: [bookingData.key] })).orders[0];
  assert.equal(customer.phone, undefined);
  assert.deepEqual(Object.keys(customer.brief), ['occasion', 'services']);
});

test('cleaned orders reject complaints and no longer offer complaint or review entry', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  const run = setup({ now: () => time }), stylist = await account(run, 's1'), admin = await account(run, 'admin');
  const data = booking({ key: token(), date: soon(35), start: 10 });
  const { id } = await run('book', data);
  await stylist('accept', { id });
  await stylist('arrive', { id });
  await stylist('checkin', { id });
  const sheet = exampleSheet(brief);
  await stylist('end', { id, sheet });
  await run('confirm', { id, key: data.key });
  await run('review', { id, key: data.key, stars: 5, text: '很好' });
  await run('complain', { id, key: data.key, category: '其他服务问题', reason: '仍需核实' });
  await admin('adjudicate', { id, kind: 'none', reason: '已核实', refund: 0 });
  time += 30 * 24 * HOUR;
  await run('tick');
  await assert.rejects(run('complain', { id, key: data.key, category: '其他服务问题', reason: '又来一次' }), /清理/);
  const html = JSON.stringify(await run('state', { keys: [data.key] }));
  assert.doesNotMatch(html, /又来一次/);
});

test('pending complaints survive 30 days and adjudication starts a new 30 day clock', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  const store = localStore(), run = setup({ now: () => time, store });
  const stylist = await account(run, 's1');
  let admin = await account(run, 'admin');
  const data = booking({ key: token(), date: soon(36), start: 10 });
  const { id } = await run('book', data);
  await stylist('accept', { id });
  await stylist('arrive', { id });
  await stylist('checkin', { id });
  await run('complain', { id, key: data.key, category: '其他服务问题', reason: '请保留这段说明' });
  time += 30 * 24 * HOUR;
  await run('tick');
  let pending = (await store.load()).orders.find(order => order.id === id);
  assert.equal(pending.cleaned, undefined);
  assert.equal(pending.complaints[0].reason, '请保留这段说明');
  admin = await account(run, 'admin');
  await admin('adjudicate', { id, kind: 'none', reason: '裁决理由', refund: 0 });
  const adjudicatedAt = time;
  time += 30 * 24 * HOUR - 1;
  await run('tick');
  pending = (await store.load()).orders.find(order => order.id === id);
  assert.equal(pending.cleaned, undefined);
  time = adjudicatedAt + 30 * 24 * HOUR;
  await run('tick');
  assert.equal((await store.load()).orders.find(order => order.id === id).cleaned, true);
});

test('lost acknowledgement then outage then secret rotation, same key still returns one order', async () => {
  const store = localStore(), run = setup({ store }), b = booking();
  await run('tick');
  const { save, load } = store;
  store.save = async (...args) => { await save(...args); throw new Error('lost'); };
  await assert.rejects(run('book', b), /lost/);
  store.load = async () => { throw new Error('quota'); };
  await assert.rejects(run('book', b), /quota/);
  store.load = load;
  store.save = save;
  const restored = setup({ store });
  assert.equal((await restored('book', b)).id, (await restored('book', b)).id);
  assert.equal((await load()).orders.filter(o => !o.sample).length, 1);
});

test('local file write failure is reported and leaves the previous bytes untouched', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-write-failure-'));
  const path = join(dir, 'state.json');
  const original = JSON.stringify({ version: 7, orders: [{ id: 'keep-me' }] });
  await writeFile(path, original);
  await chmod(dir, 0o555);
  try {
    const store = localStore(path);
    await assert.rejects(store.save(JSON.parse(original), { version: 8, orders: [] }), /EACCES|permission denied|read-only/);
  } finally {
    await chmod(dir, 0o755);
    assert.equal(await readFile(path, 'utf8'), original);
    await rm(dir, { recursive: true, force: true });
  }
});

test('truncated local JSON is an error and never becomes an empty database', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-corrupt-file-'));
  const path = join(dir, 'state.json');
  const broken = '{"version":7,"orders":[{"id":"keep-me"}';
  await writeFile(path, broken);
  try {
    await assert.rejects(localStore(path).load(), SyntaxError);
    assert.equal(await readFile(path, 'utf8'), broken);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('a failed persist does not change memory, so a retry reads the durable order list', async () => {
  let durable;
  let fail = false;
  const base = localStore();
  const store = {
    load: async () => durable,
    save: async (previous, next) => {
      if (fail) throw new Error('disk full');
      await base.save(previous, next);
      durable = structuredClone(next);
    },
  };
  const run = setup({ store });
  await run('tick');
  durable = await base.load();
  const data = booking();
  fail = true;
  await assert.rejects(run('book', data), /disk full/);
  fail = false;
  assert.equal((await run('state', { keys: [data.key] })).orders.length, 0);
  const retry = await run('book', data);
  assert.ok(retry.id);
  assert.equal((await store.load()).orders.filter(o => !o.sample).length, 1);
});

test('stale price snapshots are rejected before the new price is persisted', async () => {
  const run = setup(), admin = await account(run, 'admin');
  await admin('prices', { hourlyCents: 21000, stylistCents: 5000, was: { hourlyCents: 20000, stylistCents: 5000 } });
  await assert.rejects(admin('prices', { hourlyCents: 22000, stylistCents: 5000,
    was: { hourlyCents: 20000, stylistCents: 5000 } }), { status: 409 });
  assert.equal((await admin('state')).config.hourlyCents, 21000);
});

test('customer projections never expose stylist or platform money splits', async () => {
  const run = setup(), data = booking();
  await run('book', data);
  const order = (await run('state', { keys: [data.key] })).orders[0];
  assert.deepEqual(Object.keys(order.money).sort(), ['paid']);
  assert.equal(order.money.stylist, undefined);
  assert.equal(order.money.platform, undefined);
});

test('payment off, photo uploads, stale quotes and past Guangzhou slots fail, 2h timeout refunds', async () => {
  let time = Date.parse('2026-12-27T02:00:00Z');
  const run = setup({ now: () => time });
  await assert.rejects(setup({ payment: false })('book', booking()), /关闭/);
  for (const extra of [{ adult: false }, { photo: 'x' }, { quote: 1 }, { date: '2026-12-27' }]) {
    await assert.rejects(run('book', booking(extra)));
  }
  const data = booking();
  await run('book', data);
  time += 2 * HOUR;
  assert.equal((await run('state', { keys: [data.key] })).orders[0].refund, 20000);
});

test('SIGKILL after HTTP success, booking and join retries survive a server restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-test-'));
  let child;
  async function start() {
    child = spawn(process.execPath, [fileURLToPath(new URL('./start.mjs', import.meta.url))],
      { env: { PORT: '0', DABIAN_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
    const [chunk] = await waitFor(child.stdout, 'data');
    return chunk.toString().match(/http:\/\/127.0.0.1:\d+/)[0];
  }
  async function stop() {
    if (child?.pid && child.exitCode === null && !child.signalCode) {
      child.kill('SIGKILL');
      await waitFor(child, 'exit');
    }
  }
  try {
    const data = booking(), firstUrl = await start(), first = await request(firstUrl, 'book', data);
    const { id } = await first.json();
    assert.ok(id);
    const loginResponse = await request(firstUrl, 'login', { id: 's1', pass: 'local-style-476' });
    const cookie = loginResponse.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(cookie);
    const owner = await request(firstUrl, 'login', { id: 'admin', pass: 'local-owner-476' });
    const invited = await request(firstUrl, 'invite', { role: 'admin' }, firstUrl, owner.headers.get('set-cookie').split(';')[0]);
    const b = application((await invited.json()).invite);
    assert.equal((await request(firstUrl, 'join', b)).status, 200);
    await stop();
    const second = await start();
    const retry = await request(second, 'join', b);
    assert.equal((await retry.json()).message, '申请已收到，等待审核。');
    const fresh = retry.headers.get('set-cookie').split(';')[0];
    const me = await request(second, 'state', { role: 'stylist', account: b.id }, second, fresh);
    assert.equal((await me.json()).activeStylist, b.id);
    const { orders } = await (await request(second, 'state', { keys: [data.key] })).json();
    assert.equal(orders[0].id, id);
    assert.equal((await (await request(second, 'book', data)).json()).id, id);
    const oldLogin = await request(second, 'state', { role: 'stylist', account: 's1' }, second, cookie);
    assert.equal(oldLogin.status, 200);
  } finally { await stop(); await rm(dir, { recursive: true, force: true }); }
});

test('random SIGKILL during atomic writes leaves one complete order after every restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-atomic-kill-'));
  const path = join(dir, 'state.json');
  const rounds = process.env.DABIAN_LONG ? 30 : 5;
  const writer = `const { localStore } = await import(process.argv[2]);
const path = process.argv[1];
process.stdout.write('ready');
await new Promise(resolve => setTimeout(resolve, 5));
for (let version = 1; version <= 10; version++) {
  await localStore(path).save(null, { version, orders: [{ id: 'one' }], blob: 'x'.repeat(64_000_000) });
}
process.stdout.write('saved');`;
  try {
    for (let i = 0; i < rounds; i++) {
      await writeFile(path, JSON.stringify({ version: 0, orders: [] }));
      const child = spawn(process.execPath, ['--input-type=module', '-e', writer, path,
        fileURLToPath(new URL('./storage.mjs', import.meta.url))], { stdio: ['ignore', 'pipe', 'ignore'] });
      let output = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', chunk => { output += chunk; });
      await waitFor(child.stdout, 'data', WAIT_MS);
      setTimeout(() => child.kill('SIGKILL'), Math.floor(Math.random() * 100));
      await waitFor(child, 'exit', WAIT_MS);
      const saved = JSON.parse(await readFile(path, 'utf8'));
      assert.ok(saved.version >= 0 && saved.version <= 10);
      assert.equal(saved.orders.length, saved.version === 0 ? 0 : 1);
      if (output.includes('saved')) assert.equal(saved.version, 10);
    }
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('a fixed SESSION_SECRET keeps a staff session valid across service restarts', async () => {
  const store = localStore(), secret = 'fixed-session-secret-for-test'.padEnd(64, 'x');
  const first = setup({ store, secret, secure: true });
  const { cookie } = await first('login', { id: 's1', pass });
  const second = setup({ store, secret, secure: true });
  const state = await second('state', { role: 'stylist', account: 's1' }, cookie);
  assert.equal(state.stylists.find(person => person.id === 's1').id, 's1');
});

// Document-ordered, paginated test double. Deliberately fail a non-first page.
function database() {
  const rows = new Map([['apps/other', { preserve: true }]]);
  const ref = path => ({
    path, doc: id => ref(path + '/' + id), collection: name => ref(path + '/' + name),
    get: async () => ({ data: () => structuredClone(rows.get(path)) }),
    startAfter: last => ({ limit: n => page(path, n, last.id) }),
    limit: n => page(path, n, ''),
  });
  const page = (path, n, last) => ({ get: async () => {
    if (last && db.fail) throw new Error('page two');
    const docs = [...rows.keys()].filter(k => k.startsWith(path + '/') && k > path + '/' + last).sort().slice(0, n)
      .map(k => ({ id: k.split('/').at(-1), data: () => structuredClone(rows.get(k)) }));
    return { docs };
  } });
  const db = { rows, collection: ref, runTransaction: async fn => fn({
    get: r => r.get(), set: (r, v) => rows.set(r.path, structuredClone(v)), delete: r => rows.delete(r.path),
  }) };
  return db;
}

test('Firestore adapter loads all 501 orders, retries failed page and rejects stale writer', async () => {
  const db = database(), store = cloudStore(db), run = setup({ store });
  await run('tick');
  const first = await store.load();
  const item = first.orders.at(-1);
  for (let i = first.orders.length; i < 501; i++) db.rows.set('apps/dabian/orders/demo' + i, { ...item, id: 'demo' + i });
  db.fail = true;
  const cold = setup({ store });
  await assert.rejects(cold('state'), /page two/);
  db.fail = false;
  assert.equal((await (await account(cold, 'admin'))('state')).orders.length, 501);
  await cold('book', booking());
  await assert.rejects(run('book', booking()), { status: 409 });
  await assert.rejects(run('book', booking()), /已被预约/);
  assert.deepEqual(db.rows.get('apps/other'), { preserve: true });
});

test('single client refreshes and writes are capped before shared database limits', async t => {
  const db = database(), store = cloudStore(db), run = setup({ store }), url = await serve(t, run);
  await run('tick');
  const start = { ...store.count };
  for (let i = 0; i < 50001; i++) await run('state', { keys: [token()] });
  assert.deepEqual(store.count, start);
  let created = 0, limited = 0;
  for (let i = 0; i < 250; i++) {
    const response = await request(url, 'book', booking({ date: soon(i + 1) }));
    await response.text();
    if (response.ok) created++;
    if (response.status === 429) limited++;
  }
  assert.equal(created, 60);
  assert.equal(limited, 190);
  t.diagnostic(JSON.stringify({ cachedViews: 50001, start, created, limited, count: store.count }));
  assert.ok(store.count.reads < 50000 && store.count.writes < 20000);
  const usage = meter();
  for (const [kind, limit] of [['reads', 15000], ['writes', 6000]]) {
    usage.reserve(kind, limit);
    assert.throws(() => usage.reserve(kind, 1), { status: 429 });
  }
});


const source = name => readFile(new URL('../' + name, import.meta.url), 'utf8');

test('two orders keep their own keys, a stale page is told and changes nothing', async () => {
  const run = setup(), stylist = await account(run, 's1');
  const a = booking(), b = booking({ start: 14 });
  const { id: first } = await run('book', a), { id: second } = await run('book', b);
  const seen = await run('state', { keys: [a.key, b.key] });
  assert.equal(seen.orders.find(o => o.id === first).key, 0);
  assert.equal(seen.orders.find(o => o.id === second).key, 1);
  assert.equal(JSON.stringify(seen).includes('keyHash'), false);
  await assert.rejects(run('cancel', { id: second, key: a.key }), { status: 403 });
  await run('cancel', { id: second, key: b.key, rev: 0 });
  const after = (await run('state', { keys: [a.key, b.key] })).orders;
  assert.deepEqual([first, second].map(id => after.find(o => o.id === id).status), ['待接单', '已取消']);
  await assert.rejects(stylist('accept', { id: second, rev: 0 }), { status: 409, changed: true });
  assert.deepEqual(await run('state', { since: (await run('state')).version }).then(r => r.same), true);
  // 对方刚写了评价，不拦投诉；两页同时写卡片，后一页不能盖掉前一页。
  const sheet = exampleSheet(brief), third = booking({ start: 17 }), { id } = await run('book', third);
  await stylist('accept', { id });
  await stylist('arrive', { id });
  await stylist('checkin', { id });
  const { rev } = (await stylist('state')).orders.find(o => o.id === id);
  await stylist('card', { id, rev, sheet });
  await assert.rejects(stylist('card', { id, rev, sheet }), { status: 409, changed: true });
  await stylist('end', { id, sheet });
  await run('confirm', { id, key: third.key });
  const read = (await run('state', { keys: [third.key] })).orders[0].rev;
  await stylist('review', { id, stars: 5, text: '准时。' });
  await run('complain', { id, key: third.key, rev: read, category: '其他服务问题', reason: '时间不够。' });
  // 别人的订单只给出占用时段，不带单号和内容。
  const visitor = await run('state');
  assert.equal(visitor.orders.length, 0);
  assert.ok(visitor.busy.every(slot => Object.keys(slot).join() === 'stylistId,date,start,hours'));
});

test('samples cover every status through real rules, pending sample stays bookable, test orders can be cleared', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  for (let hour = 0; hour < 24; hour++) {
    const { orders } = initialState(time + hour * HOUR, { s1: hash, s2: hash, s3: hash });
    const found = new Set(orders.map(o => o.status));
    for (const status of ['待接单', '已接单', '服务中', '待确认', '已完成', '投诉处理中', '已取消', '已拒单']) assert.ok(found.has(status), status);
  }
  const run = setup({ now: () => time }), admin = await account(run, 'admin');
  time += 3 * HOUR;
  assert.ok((await admin('state')).orders.some(o => o.sample && o.status === '待接单'));
  const before = (await admin('state')).orders.length;
  await run('book', booking({ test: true }));
  assert.equal((await admin('cleartest')).removed, 1);
  assert.equal((await admin('state')).orders.length, before);
  await assert.rejects((await account(run, 's1'))('cleartest'), { status: 403 });
});

test('both pages still rewrite, server entry loads the same app version, only browser files are served', async t => {
  for (const name of PAGES) {
    const text = await source(name), page = rewrite(name, text);
    assert.doesNotMatch(page, /切到「|你的浏览器里|id="role"|id="reset"/);
    const version = text.match(/\/app\.mjs\?v=(\d+)/)[1];
    const entry = await source('server/' + (name === 'index.html' ? 'entry' : 'home') + '.mjs');
    assert.ok(entry.includes('app.mjs?v=' + version), name);
  }
  assert.equal(embed({ a: '</script>' }).includes('</'), false);
  const url = await serve(t, setup()), status = async path => (await boundedFetch(url + path)).status;
  for (const name of await readdir(new URL('.', import.meta.url))) {
    if (!/\.(mjs|css|md)$/.test(name)) continue;
    const ok = ['client.mjs', 'entry.mjs', 'home.mjs', 'pages.mjs', 'server.css'].includes(name);
    assert.equal(await status('/style-companion/server/' + name), ok ? 200 : 404, name);
  }
  for (const path of ['rules.test.mjs', 'README.md', '../package.json', '%2e%2e/package.json', 'styles/index.html']) {
    assert.equal(await status('/style-companion/' + path), 404, path);
  }
  assert.equal(await status('/'), 200);
});

test('each saved change becomes exactly one server action', () => {
  const order = { id: 'o1', rev: 3, status: '待接单', reviews: {}, complaints: [], money: { paid: 1 } };
  const state = { config: { hourlyCents: 2 }, stylists: [{ id: 's1', status: 'pending', available: [10, 20] }], orders: [order] };
  const next = change => { const copy = structuredClone(state); change(copy); return translate(state, copy); };
  assert.equal(next(() => {}), null);
  const retry = application(token());
  retry.id = 's1';
  assert.deepEqual(next(s => s.stylists.push(retry)), ['join', retry]);
  assert.deepEqual(next(s => { s.orders[0].status = '已接单'; }), ['accept', { id: 'o1', rev: 3 }]);
  assert.deepEqual(next(s => { s.orders[0].reviews.customer = { stars: 4, text: '好' }; }), ['review', { id: 'o1', rev: 3, stars: 4, text: '好' }]);
  assert.deepEqual(next(s => { s.orders[0].demoStart = 9; }), ['arrive', { id: 'o1', rev: 3 }]);
  assert.deepEqual(next(s => { s.orders[0].statements = [{ by: 'customer', text: '等了半小时', at: 9 }]; }), ['explain', { id: 'o1', rev: 3, text: '等了半小时' }]);
  assert.equal(next(s => { s.stylists[0].status = 'approved'; })[0], 'approve');
  assert.equal(next(s => { s.stylists[0].available = [12, 20]; })[0], 'hours');
  assert.deepEqual(next(s => { s.config.hourlyCents = 5; }), ['prices', { hourlyCents: 5, was: { hourlyCents: 2 } }]);
});

test('passcode guessing is limited per account and visitor, the forged address hop is ignored', async t => {
  const server = web(setup(), { proxy: true });
  server.listen(0, '127.0.0.1');
  await waitFor(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const { port } = server.address(), origin = 'https://127.0.0.1:' + port;
  const attempt = (id, word, hops) => boundedFetch('http://127.0.0.1:' + port + '/api/login', { method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Forwarded-For': hops }, body: JSON.stringify({ id, pass: word }) }).then(r => r.status);
  for (let i = 0; i < 8; i++) assert.equal(await attempt('admin', 'wrong', `10.0.0.${i}, 203.0.113.5`), 401);
  assert.equal(await attempt('admin', pass, '10.9.9.9, 203.0.113.5'), 429);
  // 口令对的登录不计数。
  for (let i = 0; i < 10; i++) assert.equal(await attempt('s1', pass, '203.0.113.5'), 200);
  assert.equal(await attempt('admin', pass, '203.0.113.6'), 200);
});

test('every file the two pages import is really served', async t => {
  const url = await serve(t, setup()), seen = new Set(), queue = PAGES.map(name => url + '/style-companion/' + name + (name === 'index.html' ? '?style=window3d' : ''));
  while (queue.length) {
    const file = queue.pop().replace(/#.*/, '');
    if (seen.has(file)) continue;
    seen.add(file);
    const response = await boundedFetch(file), text = await response.text();
    assert.equal(response.status, 200, file);
    if (!/\.(html|mjs|css)(\?|$)/.test(file)) continue;
    const found = file.includes('.html') ? text.matchAll(/<(?:script|link|img)[^>]*(?:src|href)="(\.[^"]+)"/g)
      : file.includes('.css') ? text.matchAll(/(?:url\(|@import )["']?(\.[^"')]+)/g)
        : text.matchAll(/(?:from|import)\s*\(?["'](\.[^"']+)["']/g);
    for (const [, next] of found) queue.push(new URL(next, file).href);
  }
  assert.ok(seen.size > 40, String(seen.size));
});

test('offline changes are never reported as done: join, cancel, accept and prices all fail again and are sent once back online', async () => {
  const before = { config: { hourlyCents: 2 }, stylists: [{ id: 's1', status: 'approved', available: [10, 20] }],
    orders: [{ id: 'o1', rev: 0, status: '待接单', reviews: {}, complaints: [], money: { paid: 1 } }] };
  const cases = {
    join: ['stylist', s => s.stylists.push({ id: 'new1' })],
    cancel: ['customer', s => { s.orders[0].status = '已取消'; }],
    accept: ['stylist', s => { s.orders[0].status = '已接单'; }],
    prices: ['admin', s => { s.config.hourlyCents = 5; }],
  };
  const realFetch = globalThis.fetch, was = { ...remote };
  try {
    for (const [action, [need, change]] of Object.entries(cases)) {
      Object.assign(remote, { need, problem: '', loaded: need, version: 1, state: structuredClone(before) });
      const store = remoteStore({}), sent = [], joinKeys = [];
      let online = false;
      globalThis.fetch = async (url, { body }) => {
        const name = url.split('/').at(-1);
        if (name !== 'state') sent.push(name);
        if (name === 'join') joinKeys.push(JSON.parse(body).key);
        if (!online) throw new TypeError('offline');
        return { ok: true, json: async () => (name === 'state' ? { same: true } : JSON.parse(body)) };
      };
      // 和 app.mjs 一样：页面直接改自己那份，没成就换回服务器那份。
      let page = store.initial.state;
      const base = structuredClone(page), adopt = state => { page = structuredClone(state); };
      for (const _ of [1, 2]) {
        change(page);
        await assert.rejects(store.commit(base, structuredClone(page), false, adopt), /连不上服务器/, action);
        adopt(store.read());
        assert.deepEqual(page, before, action + ' 没办成，页面要回到原样');
      }
      online = true;
      change(page);
      await store.commit(base, structuredClone(page), false, adopt);
      assert.deepEqual(sent, [action, action, action]);
      if (action === 'join') {
        assert.match(joinKeys[0], /^[a-f0-9]{64}$/);
        assert.equal(new Set(joinKeys).size, 1);
        assert.equal(remote.joining, null);
      }
    }
  } finally {
    globalThis.fetch = realFetch;
    Object.assign(remote, was);
  }
});

test('a suspended stylist can still complain, answer and check in, but not accept', async () => {
  const run = setup(), stylist = await account(run, 's1'), admin = await account(run, 'admin');
  const ids = [];
  const orders = [10, 12, 14].map(start => booking({ date: soon(33), start }));
  for (const order of orders) ids.push((await run('book', order)).id);
  for (const id of ids.slice(0, 2)) await stylist('accept', { id });
  await admin('suspend', { id: 's1', reason: '资料要补' });
  await assert.rejects(stylist('accept', { id: ids[2] }), { status: 403 });
  await stylist('complain', { id: ids[0], category: '其他服务问题', reason: '客人改了地点' });
  await run('explain', { id: ids[0], key: orders[0].key, text: '商场临时关门' });
  await run('complain', { id: ids[1], key: orders[1].key, category: '其他服务问题', reason: '一直没回复' });
  await stylist('explain', { id: ids[1], text: '已经在正门等' });
  await assert.rejects(stylist('explain', { id: ids[1], text: '再说一次' }), { status: 409 });
  const seen = (await admin('state')).orders;
  const [first, second] = ids.map(id => seen.find(order => order.id === id));
  assert.deepEqual([first.complaints[0].by, first.statements[0].by], ['stylist', 'customer']);
  assert.deepEqual([second.complaints[0].by, second.statements[0].by], ['customer', 'stylist']);
  const other = await account(run, 's2');
  await assert.rejects(other('explain', { id: ids[1], text: '不是我的单' }), { status: 403 });
});

test('after a missed check-in statement only the other party’s complaint allows one further response', async () => {
  let time = Date.parse('2026-12-28T12:00:00+08:00');
  const run = setup({ now: () => time }), stylist = await account(run, 's1');
  const data = booking({ date: '2026-12-28', start: 15 });
  const { id } = await run('book', data);
  await stylist('accept', { id });
  time += 4 * HOUR;
  const explain = text => run('explain', { id, key: data.key, text });
  await explain('没有等到人');
  await assert.rejects(explain('再说明一次'), { status: 409 });
  time += 60000;
  await stylist('complain', { id, category: '其他服务问题', reason: '客人没有来' });
  await assert.rejects(stylist('explain', { id, text: '回应自己的投诉' }), { status: 409 });
  await explain('我在约好的正门');
  await assert.rejects(explain('第三次'), { status: 409 });
  const [order] = (await run('state', { keys: [data.key] })).orders;
  assert.deepEqual(order.statements.map(s => s.text), ['没有等到人', '我在约好的正门']);
});

test('check-in only near the appointed time, and an order nobody checks in goes to the admin and is erased 30 days after its end', async () => {
  let time = Date.parse('2026-12-27T03:00:00Z');
  const store = localStore(), run = setup({ now: () => time, store });
  let stylist = await account(run, 's1');
  const data = booking({ date: '2026-12-28', start: 15 }), { key } = data, { id } = await run('book', data);
  const begin = Date.parse('2026-12-28T15:00:00+08:00'), over = begin + HOUR;
  const at = async () => (await run('state', { keys: [key] })).orders[0];
  await stylist('accept', { id });
  time = begin - HOUR / 2 - 1;
  stylist = await account(run, 's1');
  await assert.rejects(stylist('checkin', { id }), /12月28日 14:30 起可以签到/);
  await assert.rejects(run('explain', { id, key, text: '太早' }), { status: 409 });
  time = begin;
  await assert.rejects(run('cancel', { id, key }), /已到约定时间/);
  time = over;
  await assert.rejects(stylist('checkin', { id }), /约定时间已过/);
  await run('explain', { id, key, text: '等了一小时没人来' });
  time = over + 24 * HOUR - 1;
  assert.equal((await at()).status, '已接单');
  time++;
  assert.equal((await at()).status, '待管理员裁决');
  assert.equal((await at()).refund, 0);
  // 裁决前没补说明的一方，还可以补。
  await (await account(run, 's1'))('explain', { id, text: '我在另一个门' });
  assert.equal((await (await account(run, 'admin'))('state')).orders.find(o => o.id === id).statements.length, 2);
  time = over + 30 * 24 * HOUR - 1;
  await run('tick');
  assert.equal((await store.load()).orders.find(o => o.id === id).phone, data.phone);
  time++;
  await run('tick');
  const kept = (await store.load()).orders.find(o => o.id === id);
  assert.equal(kept.status, '待管理员裁决');
  for (const field of ['phone', 'statements', 'meet', 'note']) assert.equal(kept[field], undefined, field);
  assert.deepEqual(Object.keys(kept.brief), ['occasion', 'services']);
  await (await account(run, 'admin'))('adjudicate', { id, kind: 'full', refund: 0, reason: '没有签到，退款' });
  const ruled = (await store.load()).orders.find(o => o.id === id);
  assert.equal(ruled.refund, 20000);
  assert.equal(ruled.adjudication.reason, undefined);
});

test('orders nobody accepts are refunded at the start time, and the demo jump touches one order and can be switched off', async () => {
  let time = Date.parse('2026-12-28T06:00:00Z');
  const run = setup({ now: () => time });
  await run('tick');
  time += 3 * HOUR;
  const soon = booking({ date: '2026-12-28', start: 18 }), { id } = await run('book', soon);
  time += HOUR;
  await assert.rejects((await account(run, 's1'))('accept', { id }), { status: 409 });
  const [gone] = (await run('state', { keys: [soon.key] })).orders;
  assert.deepEqual([gone.status, gone.refund, gone.timeout], ['已取消', 20000, '到约定时间还没人接单，自动取消']);
  const stylist = await account(run, 's1'), a = booking(), b = booking({ start: 12 });
  const ids = [(await run('book', a)).id, (await run('book', b)).id];
  for (const one of ids) await stylist('accept', { id: one });
  await assert.rejects(run('arrive', { id: ids[0], key: a.key }), { status: 409 });
  await stylist('arrive', { id: ids[0] });
  await stylist('checkin', { id: ids[0] });
  await assert.rejects(stylist('checkin', { id: ids[1] }), /起可以签到/);
  const strict = setup({ demo: false }), order = booking(), placed = await strict('book', order), staff = await account(strict, 's1');
  await staff('accept', placed);
  assert.equal((await staff('state')).demo, false);
  await assert.rejects(staff('arrive', placed), { status: 403 });
});

test('只开放最近 60 天，网页和接口同一条', async () => {
  const run = setup();
  await assert.rejects(run('book', booking({ date: soon(61) })), { message: '只能约最近 60 天，请选近一点的日期。', field: 'date' });
  await assert.rejects(run('book', booking({ date: '2099-01-01' })), /最近 60 天/);
  assert.ok((await run('book', booking({ date: soon(60) }))).id);
});
