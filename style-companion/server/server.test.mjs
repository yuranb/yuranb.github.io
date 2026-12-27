import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPasscode } from './auth.mjs';
import { cloudStore, localStore, meter } from './storage.mjs';
import { service, token } from './service.mjs';
import { web } from './http.mjs';
import { exampleSheet } from '../brief.mjs';
import { HOUR } from '../rules.mjs';

const pass = 'sample-passcode', hash = await hashPasscode(pass);
const setup = (opts = {}) => service({ adminHash: hash, sampleHash: hash, secret: token(), store: localStore(), ...opts });
const brief = { occasion: 'travel', services: ['outfit'], gender: '女', age: '', height: 165, weight: 51,
  size: 'M', styles: [], goals: [], avoid: '', budget: '', note: '' };
function booking(extra) {
  return { id: 's1', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, quote: 20000, mall: '正佳广场',
    meet: '一楼服务台', city: '广州', adult: true, phone: '13000000000', brief, key: token(), ...extra };
}
async function account(run, id) {
  const { cookie } = await run('login', { id, pass });
  return (action, payload) => run(action, { role: id === 'admin' ? 'admin' : 'stylist', account: id, ...payload }, cookie);
}
function request(url, action, json, origin = url) {
  return fetch(url + '/api/' + action, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(json) });
}
async function serve(t, run) {
  const server = web(run);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return 'http://127.0.0.1:' + server.address().port;
}

test('ten independent HTTP requests, one winner, partial overlap blocked, cancel releases', async t => {
  const run = setup(), url = await serve(t, run);
  const payloads = Array.from({ length: 10 }, () => booking({ hours: 2, quote: 40000 }));
  const results = await Promise.all(payloads.map(b => request(url, 'book', b)));
  assert.equal(results.filter(r => r.ok).length, 1);
  assert.equal(results.filter(r => r.status === 400).length, 9);
  const winner = results.findIndex(r => r.ok), { id } = await results[winner].json();
  await assert.rejects(run('book', booking({ start: 11 })), /已被预约/);
  await run('cancel', { id, key: payloads[winner].key });
  await run('book', booking());
  assert.equal((await request(url, 'book', booking(), 'https://example.invalid')).status, 403);
  assert.equal((await fetch(url + '/style-companion/server/start.mjs')).status, 404);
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
  assert.deepEqual(cleaned.sheet, sheet);
});

test('one-time onboarding, pending and suspended sessions blocked, hours enforced', async () => {
  const run = setup(), admin = await account(run, 'admin');
  const { invite } = await admin('invite');
  const b = { invite, id: 'tester', name: '小春', pass, styles: '简约', languages: '粤语', bio: '陪你试穿',
    city: '广州', area: '天河路商圈', adult: true, code: true, available: [10, 20] };
  await run('join', b);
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
  assert.equal((await applicant('state')).orders.length, 0);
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

test('SIGKILL after HTTP success, same data and key after restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-test-'));
  let child;
  async function start() {
    child = spawn(process.execPath, [fileURLToPath(new URL('./start.mjs', import.meta.url))],
      { env: { PORT: '0', DABIAN_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
    const [chunk] = await once(child.stdout, 'data');
    return chunk.toString().match(/http:\/\/127.0.0.1:\d+/)[0];
  }
  async function stop() {
    if (child?.pid && child.exitCode === null && !child.signalCode) {
      const done = once(child, 'exit');
      child.kill('SIGKILL');
      await done;
    }
  }
  try {
    const data = booking(), first = await request(await start(), 'book', data);
    const { id } = await first.json();
    assert.ok(id);
    await stop();
    const second = await start();
    const { orders } = await (await request(second, 'state', { keys: [data.key] })).json();
    assert.equal(orders[0].id, id);
    assert.equal((await (await request(second, 'book', data)).json()).id, id);
  } finally { await stop(); await rm(dir, { recursive: true, force: true }); }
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
  const item = first.orders[0];
  for (let i = 0; i < 498; i++) db.rows.set('apps/dabian/orders/demo' + i, { ...item, id: 'demo' + i });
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
    const response = await request(url, 'book', booking({ date: new Date(Date.UTC(2099, 0, i + 1)).toISOString().slice(0, 10) }));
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
