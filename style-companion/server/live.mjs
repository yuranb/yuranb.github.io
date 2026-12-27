// 上线后检查：node server/live.mjs https://网址 [口令文件]
// 口令文件默认是 .deploy/dabian.passcode.txt。查本机版就把第二个参数写成 local。
// 下的单都标着“测试”，查完一起清掉。客人的、示例的单都不碰。
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { exampleSheet } from '../brief.mjs';

const [address, file = '.deploy/dabian.passcode.txt'] = process.argv.slice(2);
if (!address) {
  console.error('用法：node live.mjs https://网址 [口令文件]');
  process.exit(1);
}
const base = new URL(address).origin;
const codes = file === 'local' ? { admin: 'local-owner-476', s1: 'local-style-476', s2: 'local-style-476' }
  : Object.fromEntries((await readFile(file, 'utf8')).trim().split('\n').slice(1).map(line => line.split('\t')));

let failed = 0;
const ok = (value, text) => {
  console.log((value ? 'ok    ' : 'FAIL  ') + text);
  if (!value) failed++;
};
const get = path => fetch(base + path, { signal: AbortSignal.timeout(30000) });
async function call(action, body = {}, { cookie, headers, origin = base } = {}) {
  const response = await fetch(base + '/api/' + action, { method: 'POST', signal: AbortSignal.timeout(30000),
    headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data, cookie: response.headers.get('set-cookie')?.split(';')[0], raw: response.headers.get('set-cookie') };
}
async function login(id) {
  const { status, cookie, raw } = await call('login', { id, pass: codes[id] });
  if (status !== 200) throw new Error(id + ' 登录不了，返回 ' + status);
  const who = { role: id === 'admin' ? 'admin' : 'stylist', account: id };
  return Object.assign((action, body) => call(action, { ...who, ...body }, { cookie }), { raw });
}

let admin;
try {
  const home = await get('/');
  const page = await home.text();
  ok(home.status === 200 && page.includes('小禾') && !page.includes('{{state}}'), '首页打得开，带着最新名单');
  const app = await get('/style-companion/index.html?style=window3d');
  ok(app.status === 200 && (await app.text()).includes('server/entry.mjs'), '订单页打得开');
  ok((await get('/style-companion/assets/logo.svg')).status !== 500 && (await get('/style-companion/server/service.mjs')).status === 404, '服务器自己的代码不对外');
  ok(/default-src 'none'/.test(home.headers.get('content-security-policy')), '安全响应头在');

  admin = await login('admin');
  ok(!base.startsWith('https') || /^__Host-.*HttpOnly.*Secure/.test(admin.raw), '登录凭证只走加密连接，网页脚本读不到');
  const s1 = await login('s1'), s2 = await login('s2');

  // 找两个没人约的时段，放在快到 60 天上限的地方，不占近期的。
  const { data: open } = await call('state', {});
  const person = open.stylists.find(p => p.id === 's1');
  const slots = [];
  for (let i = 58 - Math.floor(Math.random() * 10); slots.length < 2 && i > 0; i--) {
    const date = new Date(Date.now() + i * 864e5).toISOString().slice(0, 10), start = person.available[0];
    if (!open.busy.some(b => b.stylistId === 's1' && b.date === date)) slots.push({ date, start });
  }
  const order = slot => ({ id: 's1', stylistId: 's1', city: '广州', ...slot, hours: 1, quote: open.config.hourlyCents, mall: '正佳广场', meet: '一楼服务台',
    adult: true, phone: '13000000000', key: randomBytes(32).toString('hex'), test: true,
    brief: { occasion: 'daily', services: ['outfit'], gender: '女', age: '', height: 165, weight: 55, size: '', styles: [], goals: [], avoid: '', budget: '', note: '上线检查，可以清掉' } });
  const a = order(slots[0]), b = order(slots[1]);
  const booked = await call('book', a), id = booked.data.id;
  ok(booked.status === 200 && id, '客人约好一单');
  ok((await call('book', a)).data.id === id, '同一单重复提交，还是那一单');
  ok((await call('book', { ...a, key: randomBytes(32).toString('hex') })).status === 409, '同一时段第二个人约不了');
  const mine = async (run, orderId = id) => (await run('state')).data.orders.find(o => o.id === orderId);
  const customer = async key => (await call('state', { keys: [key] })).data.orders[0];
  const pending = await mine(s1);
  ok(pending && !pending.phone && !pending.brief.height, '接单前，搭配师看不到电话和身高');
  ok((await s1('accept', { id })).status === 200 && (await mine(s1)).phone === a.phone, '搭配师接单，看到电话');
  ok((await customer(a.key)).status === '已接单', '客人那边变成已接单');
  ok((await s1('checkin', { id })).status === 409, '没到约定时间，签不了到');
  ok((await s1('arrive', { id })).status === 200 && (await s1('checkin', { id })).status === 200, '用演示按钮跳到约定时间，签到成功');
  const sheet = { ...exampleSheet(a.brief), summary: '上线检查写的一句。' };
  await s1('card', { id, sheet });
  ok(!(await customer(a.key)).sheet, '卡片没交付前，客人看不到');
  ok((await s1('end', { id, sheet })).status === 200 && (await customer(a.key)).sheet?.summary === sheet.summary, '交付后，客人看到卡片');
  const ended = await mine(s1);
  ok(!ended.phone && !ended.brief.height, '结束后，搭配师那边的电话和身高消失');
  ok((await call('confirm', { id, key: a.key })).status === 200 && (await customer(a.key)).status === '已完成', '客人确认逛完');

  const second = (await call('book', b)).data.id;
  ok((await call('cancel', { id: second, key: a.key })).status === 403, '拿第一单的链接，取消不了第二单');
  ok((await call('cancel', { id: second, key: b.key })).status === 200 && (await customer(b.key)).status === '已取消', '用自己的链接取消第二单');
  ok((await customer(a.key)).status === '已完成', '第一单没受影响');

  ok((await call('state', { role: 'admin' })).status === 401 && (await call('state', { role: 'stylist', account: 's1' })).status === 401, '没登录看不到后台');
  ok((await s2('review', { id, stars: 1, text: '越权' })).status === 403 && !await mine(s2), '别的搭配师看不到也动不了这一单');
  ok((await s1('prices', { hourlyCents: 100, stylistCents: 50 })).status === 403, '搭配师改不了价格');
  ok((await call('state', {}, { origin: 'https://example.com' })).status === 403, '别的网站发来的请求被拒绝');

  // 用一个不存在的账号试错口令，不会锁住真账号。每次都伪造一段访客地址，限制仍要生效。
  const tries = [];
  for (let i = 0; i < 9; i++) tries.push((await call('login', { id: 'live-check', pass: 'wrong' }, { headers: { 'X-Forwarded-For': '10.0.0.' + i } })).status);
  ok(tries.slice(0, 8).every(status => [401, 429].includes(status)) && tries[8] === 429, '口令连错 8 次后被拦，伪造地址也没用');
} catch (error) {
  ok(false, '中途停下：' + error.message);
} finally {
  if (admin) {
    const { data } = await admin('cleartest').catch(() => ({ data: {} }));
    const left = (await admin('state').catch(() => null))?.data.orders?.filter(o => o.test).length;
    ok(left === 0, '清掉 ' + (data.removed ?? 0) + ' 张测试单，没有留下');
  }
}
console.log(failed ? failed + ' 项没过' : '全部通过 all checks passed');
process.exitCode = failed ? 1 : 0;
