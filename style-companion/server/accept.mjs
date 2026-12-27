// 真浏览器验收。用法：node server/accept.mjs 截图目录 [order|join|trouble]
// 每一段自己起一台本机服务器、自己开浏览器，结束或出错都会删掉临时目录。
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chrome, sleep } from './browser.mjs';

const out = resolve(process.argv[2] || '验收截图'), only = process.argv[3];
const ADMIN = 'local-owner-476', STYLE = 'local-style-476';
const day = n => new Date(Date.now() + 8 * 36e5 + n * 864e5).toISOString().slice(0, 10);
const quote = JSON.stringify;

async function local() {
  const dir = await mkdtemp(join(tmpdir(), 'dabian-accept-'));
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  let child;
  const server = {
    url: 'http://127.0.0.1:' + port,
    async start() {
      child = spawn(process.execPath, [fileURLToPath(new URL('./start.mjs', import.meta.url))],
        { env: { PORT: String(port), DABIAN_DIR: dir }, stdio: ['ignore', 'pipe', 'inherit'] });
      await once(child.stdout, 'data');
    },
    async kill() {
      if (child.exitCode !== null || child.signalCode) return;
      child.kill('SIGKILL');
      await once(child, 'exit');
    },
    async close() { await server.kill(); await rm(dir, { recursive: true, force: true }); },
  };
  await server.start();
  return server;
}

async function part(name, run) {
  const pages = [], began = Date.now();
  const ok = (value, text) => {
    if (!value) throw new Error('不对：' + text);
    console.log('  ✓ ' + text);
  };
  let server, browser, failed;
  try {
    server = await local();
    browser = await chrome();
    const base = server.url + '/style-companion/index.html?style=window3d#';
    const open = async (...args) => { const page = await browser.open(...args); pages.push(page); return page; };
    const shot = (page, file, options) => page.shot(join(out, file + '.jpg'), options);
    const card = id => '[data-order=' + quote(id) + ']';
    const status = (page, id, text, ms) => page.wait('document.querySelector(' + quote(card(id) + ' .status') + ')?.textContent === ' + quote(text), '订单变成' + text, ms);
    // 约的都是几天后，用演示按钮跳到约定时间，再签到。
    const checkin = async (page, id) => {
      await page.click(card(id) + ' [data-arrive]');
      await page.wait('!!document.querySelector(' + quote(card(id) + ' [data-action=checkin]') + ')', '跳到约定时间后可以签到');
      await page.click(card(id) + ' [data-action=checkin]');
      await status(page, id, '服务中');
    };
    const notice = (page, text) => page.wait('document.querySelector("#notice").textContent.includes(' + quote(text) + ')', '提示：' + text);
    async function login(page, id, pass) {
      await page.go(base + (id === 'admin' ? 'admin' : 'desk'), 'apply');
      await page.fill('#login', id === 'admin' ? { pass } : { account: id, pass });
      await page.click('#login button');
      await page.wait('document.body.dataset.view === ' + quote(id === 'admin' ? 'admin' : 'desk'), '登录成功');
    }
    // 从首页点进去，把问卷填完，付款，拿到私密链接。
    async function reserve(page, stylist, { date, start, plan = 'image', phone = '13000000001', extra = {} }) {
      await page.go(server.url + '/');
      await page.click('#list a[href*="detail/' + stylist + '"]');
      await page.wait('document.body.dataset.view === "detail" && !!document.querySelector("#booking")', '预约页');
      const plans = await page.eval('[...document.querySelectorAll("#plans [name=plan]")].filter(p => p.value !== "custom").map(p => p.value)');
      await page.fill('#booking', { plan: plans[{ quick: 0, image: 2 }[plan]], date });
      await page.fill('#booking', { start, mall: await page.eval('[...document.querySelector("[name=mall]").options].find(o => o.value).value'),
        occasion: 'commute', phone, gender: '女', height: '165', weight: '55', note: '平时走路多，想要好走的鞋。', adult: true, ...extra });
    }
    async function pay(page) {
      await page.click('#pay');
      await page.wait('document.body.dataset.view === "confirmation" && !!document.querySelector("#private-link")', '预约单');
      return page.eval('({ id: location.hash.split("/")[1], link: document.querySelector("#private-link").value })');
    }
    console.log('【' + name + '】');
    await run({ server, base, open, ok, shot, card, status, checkin, notice, login, reserve, pay });
    const errors = pages.flatMap(page => page.errors.map(text => page.name + '：' + text));
    ok(!errors.length, '各个窗口都没有脚本报错' + errors.join('；'));
    console.log('  用时 ' + Math.round((Date.now() - began) / 1000) + ' 秒');
  } catch (error) {
    failed = error;
    console.log('  ✗ ' + error.message);
    for (const page of pages) {
      if (page.errors.length) console.log('    ' + page.name + ' 报错：' + page.errors.join('\n'));
      await page.shot(join(out, '出错-' + page.name + '.jpg')).catch(() => {});
    }
  } finally {
    await browser?.close();
    await server?.close();
  }
  return !failed;
}

const parts = {
  order: ['完整一单、投诉裁决、两单分开取消、拒单、强制杀掉再启动', async ({ server, base, open, ok, shot, card, status, checkin, notice, login, reserve, pay }) => {
    const guest = await open('客人'), stylist = await open('搭配师'), admin = await open('管理员', { width: 1200 });
    await login(stylist, 's1', STYLE);
    await login(admin, 'admin', ADMIN);
    await reserve(guest, 's1', { date: day(5), start: 14 });
    await shot(guest, '客人-填好预约', { full: true });
    const main = await pay(guest);
    ok(true, '客人填完问卷、付款（演示），拿到私密链接');
    await shot(guest, '客人-预约单', { full: true });

    const phone = await open('客人的另一台手机');
    await phone.go(main.link, 'orders');
    ok(await phone.eval('document.querySelectorAll("[data-order]").length') === 1 && !(await phone.eval('location.href')).includes(main.link.slice(-64)), '另一台手机用私密链接只看到这一单，钥匙不留在地址栏');

    let took = await stylist.wait('!!document.querySelector(' + quote(card(main.id)) + ')', '搭配师看到新单', 15000);
    ok(took < 15000, '搭配师没刷新，新单自己出现，等了 ' + (took / 1000).toFixed(1) + ' 秒');
    const before = await stylist.text(card(main.id));
    ok(!before.includes('13000000001') && !before.includes('165'), '接单前看不到电话和身高');
    await stylist.click(card(main.id) + ' [data-action=accept]');
    await status(stylist, main.id, '已接单');
    const after = await stylist.text(card(main.id));
    ok(after.includes('13000000001') && after.includes('165'), '接单后看得到电话和身高');
    await shot(stylist, '搭配师-接单后', { selector: card(main.id) });
    took = await phone.wait('document.querySelector(".status").textContent === "已接单"', '客人看到已接单', 15000);
    ok(took < 15000, '客人没刷新，状态自己变成已接单，等了 ' + (took / 1000).toFixed(1) + ' 秒');

    ok(after.includes('起可以签到') && !await stylist.eval('!!document.querySelector(' + quote(card(main.id) + ' [data-action=checkin]') + ')'), '没到约定时间，只写几点起可以签到');
    await checkin(stylist, main.id);
    ok(stylist.dialogs.some(text => text.includes('签到后客户不能再取消')), '签到前再确认一次');
    await guest.go(base + 'orders', 'orders');
    ok(!await guest.eval('!!document.querySelector(' + quote(card(main.id) + ' [data-action=cancel]') + ')'), '签到后客人没有取消按钮');
    const desk = card(main.id) + ' .sheet-form';
    await stylist.click(card(main.id) + ' [data-example]');
    const line = '肩线合身，走一天也舒服。';
    await stylist.fill(desk, { summary: line });
    await shot(stylist, '搭配师-写卡片', { selector: desk });
    await stylist.click(desk + ' [type=submit]');
    await notice(stylist, '卡片已暂存');
    await stylist.go(base + 'desk', 'desk');
    ok(await stylist.eval('document.querySelector(' + quote(desk + ' [name=summary]') + ').value') === line, '卡片暂存后刷新还在');
    await guest.go(base + 'orders', 'orders');
    await status(guest, main.id, '服务中');
    ok(!(await guest.text(card(main.id))).includes(line), '没交付前客人看不到卡片');
    await stylist.click(card(main.id) + ' [data-action=end]');
    await status(stylist, main.id, '待确认');
    const ended = await stylist.text(card(main.id));
    ok(!ended.includes('13000000001') && !ended.includes('身高'), '结束后搭配师那边的电话和身材消失');
    await status(guest, main.id, '待确认', 15000);
    ok(await guest.eval('document.querySelector(' + quote(card(main.id)) + ').textContent.includes(' + quote(line) + ')'), '客人看到搭配师亲手写的那句');
    await shot(guest, '客人-形象卡片', { selector: card(main.id) + ' .outfit-card, ' + card(main.id), full: true });
    await guest.click(card(main.id) + ' [data-action=confirm]');
    await status(guest, main.id, '已完成');
    await guest.fill('#review-' + main.id, { stars: '4', text: '讲得很清楚，鞋子好走。' });
    await guest.click('#review-' + main.id + ' button');
    await notice(guest, '评价已保存');
    await status(stylist, main.id, '已完成', 15000);
    await stylist.fill('#review-' + main.id, { stars: '5', text: '准时，需求说得清楚。' });
    await stylist.click('#review-' + main.id + ' button');
    await notice(stylist, '评价已保存');
    ok(true, '客人确认逛完，双方都写了评价');

    await guest.fill('#complaint-' + main.id, { category: '未按约提供服务', reason: '少逛了半小时。' });
    await shot(guest, '客人-投诉', { selector: '#complaint-' + main.id });
    await guest.click('#complaint-' + main.id + ' button');
    await status(guest, main.id, '投诉处理中');
    await status(admin, main.id, '投诉处理中', 15000);
    await status(stylist, main.id, '投诉处理中', 15000);
    await stylist.fill('#explain-' + main.id, { text: '商场提前清场，少了半小时。' });
    await stylist.click('#explain-' + main.id + ' button');
    await notice(stylist, '说明已提交');
    await admin.wait('document.querySelector(' + quote(card(main.id)) + ').innerText.includes("搭配师说明：商场提前清场")', '管理员看到说明', 15000);
    ok((await admin.text(card(main.id))).includes('客人投诉：'), '投诉写明是客人提的，搭配师补的说明管理员看得到');
    await admin.fill('#decision-' + main.id, { kind: 'partial' });
    await admin.fill('#decision-' + main.id, { amount: '100', reason: '少逛半小时，退 100 元。' });
    await shot(admin, '管理员-裁决', { selector: card(main.id) });
    await admin.click('#decision-' + main.id + ' [type=submit]');
    await notice(admin, '订单已更新为');
    await guest.wait('document.querySelector(' + quote(card(main.id)) + ').innerText.includes("少逛半小时，退 100 元。")', '客人看到裁决', 15000);
    ok((await guest.text(card(main.id))).includes('¥100.00'), '管理员部分退 100 元，客人自动看到金额和理由');
    await stylist.wait('document.querySelector(' + quote(card(main.id)) + ').innerText.includes("少逛半小时，退 100 元。")', '搭配师看到裁决', 15000);
    ok((await stylist.text(card(main.id))).includes('¥125.00'), '搭配师那边结算变成 125 元');
    await shot(guest, '客人-裁决结果', { selector: card(main.id) });

    // 同一位客人同时有两单，分开取消。
    await reserve(guest, 's1', { date: day(6), start: 11, plan: 'quick' });
    const first = await pay(guest);
    await reserve(guest, 's2', { date: day(6), start: 15, plan: 'quick' });
    const second = await pay(guest);
    await guest.go(base + 'orders', 'orders');
    ok(await guest.eval('document.querySelectorAll("[data-order]").length') === 3, '客人这里有三单');
    await guest.click(card(first.id) + ' [data-action=cancel]');
    await status(guest, first.id, '已取消');
    ok(await guest.text(card(second.id) + ' .status') === '待接单', '取消先约的那单，后约的没动');
    await guest.go(second.link, 'orders');
    const other = await open('第三台手机');
    await other.go(second.link, 'orders');
    await other.click(card(second.id) + ' [data-action=cancel]');
    await status(other, second.id, '已取消');
    await status(guest, second.id, '已取消', 15000);
    ok(true, '后约的那单用它自己的链接在别的手机上取消，原来的手机自动更新');

    await reserve(guest, 's1', { date: day(7), start: 10, plan: 'quick' });
    const refused = await pay(guest);
    await stylist.wait('!!document.querySelector(' + quote(card(refused.id)) + ')', '新单', 15000);
    await stylist.click(card(refused.id) + ' [data-action=reject]');
    await status(stylist, refused.id, '已拒单');
    await guest.go(base + 'orders', 'orders');
    await status(guest, refused.id, '已拒单');
    ok((await guest.text(card(refused.id))).includes('¥200.00'), '拒单后客人看到已拒单和全额退款');

    await server.kill();
    await guest.wait('document.querySelector("#notice").textContent.includes("连不上服务器")', '断线提示', 30000);
    ok(await guest.eval('document.querySelectorAll("[data-order]").length') === 4, '服务器被强制杀掉时，页面留着原来的内容并说明连不上');
    await server.start();
    await guest.go(base + 'orders', 'orders');
    ok(await guest.text(card(main.id) + ' .status') === '投诉已裁决·部分退款' && await guest.eval('document.querySelectorAll("[data-order]").length') === 4, '强制杀掉再启动，四单都在，状态没变');
  }],

  join: ['入驻审核、可约时间、改价', async ({ server, base, open, ok, shot, notice, login, reserve, pay }) => {
    const admin = await open('管理员', { width: 1200 }), guest = await open('客人'), fresh = await open('新搭配师');
    await fresh.go(base + 'apply', 'apply');
    ok((await fresh.text('#main')).includes('入驻要用邀请链接'), '没有邀请链接时，说明要先拿链接');
    await login(admin, 'admin', ADMIN);
    await admin.click('[data-invite]');
    await admin.wait('!!document.querySelector("#invite-link")', '邀请链接');
    const invite = await admin.eval('document.querySelector("#invite-link").value');
    await shot(admin, '管理员-邀请链接', { selector: '.copy-row' });
    await fresh.go(invite, 'apply');
    await fresh.fill('#application', { id: 's1', pass: 'spring-2027-try', name: '小春', styles: '法式简约', bio: '小个子也能穿长裙，我来帮你挑。', adult: true, code: true });
    await fresh.click('#application button:not([type=button])');
    await fresh.wait('document.querySelector("#application").innerText.includes("字母开头") && document.body.dataset.view === "apply"', '账号不合格的提示');
    await fresh.fill('#application', { id: 'xiaochun' });
    await shot(fresh, '搭配师-入驻申请', { full: true });
    await fresh.click('#application button:not([type=button])');
    await fresh.wait('document.body.dataset.view === "desk"', '提交后进接单台');
    ok((await fresh.text('#main')).includes('等管理员审核'), '提交后看到等审核');
    await shot(fresh, '搭配师-等审核', { full: true });
    const late = await open('拿旧链接的人');
    await late.go(invite, 'apply');
    await late.fill('#application', { id: 'second', pass: 'spring-2027-try', name: '小夏', styles: '简约', bio: '陪你试穿。', adult: true, code: true });
    await late.click('#application button:not([type=button])');
    await late.wait('document.body.innerText.includes("邀请已过期或已使用")', '链接用过的提示');
    ok(await late.eval('document.querySelector("#application [name=name]").value') === '小夏', '同一条邀请链接第二次用会被拒绝，填的内容还在');
    await guest.go(server.url + '/');
    await guest.wait('document.querySelectorAll("#list article, #list li, #list > *").length >= 3', '名单');
    ok(!(await guest.text('#list')).includes('小春'), '没审核前首页看不到新人');
    await admin.click('[data-approve=xiaochun]');
    await notice(admin, '客户现在能约小春了');
    let took = await fresh.wait('!document.querySelector("#main").innerText.includes("等管理员审核")', '新人看到已审核', 15000);
    ok(true, '审核通过，新人的页面自己更新，等了 ' + (took / 1000).toFixed(1) + ' 秒');
    await guest.wait('document.querySelector("#list").innerText.includes("小春")', '首页出现新人', 15000);
    ok(true, '首页自己出现新人');
    await shot(guest, '首页-有新人', { full: true });
    await fresh.click('#hours select');
    await fresh.fill('#hours', { from: '12', to: '18' });
    await fresh.click('#hours button');
    await notice(fresh, '可约时间已改成 12:00–18:00');
    await reserve(guest, 'xiaochun', { date: day(3), start: 12, plan: 'quick' });
    ok(await guest.eval('!document.querySelector("#booking [name=start][value=\\"10\\"]:enabled")'), '改完可约时间，客人约不了 10 点');
    await shot(guest, '客人-约新人', { full: true });

    // 客人填着单，管理员改价。
    await admin.fill('#pricing', { hourly: '220', stylist: '60' });
    await admin.click('#pricing button');
    await notice(admin, '价格已保存');
    await guest.wait('document.querySelector("#total").innerText.includes("220")', '新价格', 15000);
    ok(await guest.eval('document.querySelector("#booking [name=note]").value') === '平时走路多，想要好走的鞋。', '管理员改价后，客人页面换成新价，填的内容还在');
    const { id } = await pay(guest);
    ok((await guest.text('#main')).includes('¥220.00'), '新单按 220 元下单');
    await fresh.wait('!!document.querySelector(' + quote('[data-order="' + id + '"]') + ')', '新人收到单', 15000);
    ok(true, '新人收到第一单');

    await admin.click('#suspend-xiaochun textarea');
    await admin.fill('#suspend-xiaochun', { reason: '资料要补，先停几天。' });
    await admin.click('#suspend-xiaochun button');
    await notice(admin, '账号已暂停');
    await fresh.wait('document.querySelector("#main").innerText.includes("资料要补，先停几天。")', '暂停理由', 15000);
    ok(true, '暂停后，搭配师看到理由');
    await shot(fresh, '搭配师-被暂停', { full: true });
  }],

  trouble: ['口令、登录过期、断网、对方先改了、放到后台', async ({ server, base, open, ok, shot, card, status, checkin, notice, login, reserve, pay }) => {
    const guest = await open('客人'), stylist = await open('搭配师');
    await stylist.go(base + 'desk', 'apply');
    await stylist.fill('#login', { account: 's1', pass: 'not-this-one' });
    await stylist.click('#login button');
    await stylist.wait('document.querySelector("#login").innerText.includes("账号或口令不正确")', '口令错误提示');
    ok(true, '口令错了，提示就在口令框下面');
    await shot(stylist, '搭配师-口令错');
    await login(stylist, 's1', STYLE);

    // 断网时下单：说清楚、内容不丢，恢复后再点一次只有一单。
    await reserve(guest, 's1', { date: day(4), start: 16, plan: 'quick' });
    await guest.offline(true);
    await guest.click('#pay');
    await guest.wait('document.body.innerText.includes("连不上服务器")', '断网提示');
    ok(await guest.eval('document.querySelector("#booking [name=phone]").value') === '13000000001', '断网时下单，说明连不上，填的内容还在');
    await shot(guest, '客人-断网');
    await guest.offline(false);
    const { id, link } = await pay(guest);
    await guest.go(base + 'orders', 'orders');
    ok(await guest.eval('document.querySelectorAll("[data-order]").length') === 1, '恢复后再点一次，只有一单');

    // 正在写卡片时登录过期。
    await stylist.wait('!!document.querySelector(' + quote(card(id)) + ')', '新单', 15000);
    await stylist.click(card(id) + ' [data-action=accept]');
    await status(stylist, id, '已接单');
    await checkin(stylist, id);
    const words = '正在写，还没存的一句话';
    await stylist.fill(card(id) + ' .sheet-form', { summary: words });
    await stylist.call('Network.clearBrowserCookies');
    await stylist.wait('!!document.querySelector("#login")', '回到登录页', 15000);
    await stylist.fill('#login', { account: 's1', pass: STYLE });
    await stylist.click('#login button');
    await stylist.wait('!!document.querySelector(' + quote(card(id)) + ')', '重新登录');
    ok(await stylist.eval('document.querySelector(' + quote(card(id) + ' .sheet-form [name=summary]') + ').value') === words, '写卡片时登录过期，重新登录后没存的那句还在');

    // 搭配师的页面停着没更新，客人先取消了。
    await reserve(guest, 's1', { date: day(4), start: 10, plan: 'quick' });
    const race = await pay(guest);
    await stylist.wait('!!document.querySelector(' + quote(card(race.id)) + ')', '第二单', 15000);
    await stylist.eval('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"))');
    const phone = await open('另一台手机');
    await phone.go(race.link, 'orders');
    await phone.click('[data-action=cancel]');
    await status(phone, race.id, '已取消');
    const asked = stylist.requests;
    await sleep(10000);
    ok(stylist.requests === asked, '页面放到后台 10 秒，一次都没问服务器');
    ok(await stylist.text(card(race.id) + ' .status') === '待接单', '后台页面还停在旧状态');
    await stylist.click(card(race.id) + ' [data-action=accept]');
    await status(stylist, race.id, '已取消');
    ok(true, '客人先取消了，搭配师再点接单会被告知，并换成最新状态：' + await stylist.text('#notice'));
    ok(await stylist.eval('document.querySelector(' + quote(card(id) + ' .sheet-form [name=summary]') + ').value') === words, '这时另一单没写完的卡片还在');
    await shot(stylist, '搭配师-客人先取消了', { selector: card(race.id) });
    await stylist.eval('delete document.hidden; document.dispatchEvent(new Event("visibilitychange"))');

    await stylist.click('[data-logout]');
    await stylist.wait('!!document.querySelector("#login")', '退出');
    await stylist.go(base + 'desk', 'apply');
    ok(await stylist.eval('!!document.querySelector("#login") && !document.body.innerText.includes("13000000001")'), '退出后刷新要重新登录，看不到订单');
    const thief = await open('陌生人');
    await thief.go(link.slice(0, -4) + '0000', 'orders');
    ok((await thief.text('#notice')).includes('找不到订单') && await thief.eval('document.querySelectorAll("[data-order]").length') === 0, '链接改了几位就打不开');
    await server.kill();
    await thief.go('about:blank');
  }],
};

const chosen = Object.entries(parts).filter(([key]) => !only || key === only);
let good = true;
for (const [, [name, run]] of chosen) good = await part(name, run) && good;
process.exitCode = good ? 0 : 1;
console.log(good ? '全部通过' : '有没通过的');
