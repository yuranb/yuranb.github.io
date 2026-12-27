#!/usr/bin/env node

// 手动浏览器排版检查。CI 只跑 node --test，这个脚本由本地验收时调用。
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CONFIG, seedStylists } from './config.mjs';
import { price, allocation } from './rules.mjs';
import { exampleSheet, exampleImagePlan } from './brief.mjs';

const baseInput = process.argv[2] || 'http://127.0.0.1:8765/style-companion/';
const widths = [320, 390, 768, 1440];
const pages = [
  ['首页', 'home'],
  ['预约页', 'detail/s1'],
  ['订单页', 'orders'],
  ['写卡片', 'desk'],
  ['管理员页', 'admin'],
];
const root = new URL(baseInput);
const repoRoot = root.pathname.endsWith('/styles/window3d/')
  ? new URL('../../', root)
  : new URL(root.pathname.endsWith('/') ? root : `${root}/`);
const homeUrl = new URL('styles/window3d/', repoRoot);
const appUrl = new URL('index.html?style=window3d', repoRoot);
const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

function chromeProfileState() {
  const now = Date.now();
  const tomorrow = new Date(now + 86400000).toISOString().slice(0, 10);
  const brief = {
    occasion: 'commute', services: ['analysis', 'hair', 'outfit', 'shoes', 'bags', 'accessories'],
    gender: '男', age: '', height: null, weight: null, size: '', styles: ['简约'],
    goals: ['显精神'], avoid: '', budget: '', note: '',
  };
  const config = { hourlyCents: CONFIG.hourlyCents, stylistCents: CONFIG.stylistCents };
  const money = price(3, config);
  const completedSheet = exampleSheet(brief);
  const completedImage = exampleImagePlan(brief, completedSheet.look);
  const common = {
    city: '广州', stylistId: 's1', date: tomorrow, start: 10, hours: 3, mall: '正佳广场', meet: '商场北门',
    adult: true, brief, note: '上班通勤，想显精神。', money, refund: 0,
    settlement: allocation(money, 0), reviews: {}, complaints: [],
    adjudication: null, timeout: null,
  };
  const live = (id, status, start, extra = {}) => ({
    ...common, id, start, status, createdAt: now,
    checkedInAt: null, endedAt: null, completedAt: null,
    ...extra,
  });
  return JSON.stringify({
    version: 3, config, stylists: structuredClone(seedStylists), activeStylist: 's1', clockOffset: 0,
    orders: [
      { ...common, id: 'layout-check-complete', start: 10, hours: 3, status: '已完成',
        createdAt: now, checkedInAt: now + 1000, endedAt: now + 2000, completedAt: now + 3000,
        sheet: completedSheet, imagePlan: completedImage },
      live('layout-check-pending', '待接单', 14),
      live('layout-check-accepted', '已接单', 16, { checkedInAt: null }),
      live('layout-check-serving', '服务中', 18, { checkedInAt: now + 1000 }),
      live('layout-check-complaint', '投诉处理中', 12, {
        complaints: [{ category: '服务问题', reason: '排版检查演示', by: 'customer', at: now }],
      }),
    ],
  });
}

async function waitForJson(port, pathname, timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}${pathname}`);
      if (response.ok) return response.json();
    } catch { /* Chrome has not opened the debugging port yet. */ }
    await sleep(100);
  }
  throw new Error(`Chrome remote debugging 未在 ${timeout}ms 内启动`);
}

async function createCdp(port) {
  const tabs = await waitForJson(port, '/json');
  const tab = tabs.find(entry => entry.type === 'page') || tabs[0];
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    const resolve = pending.get(message.id);
    if (!resolve) return;
    pending.delete(message.id);
    resolve(message);
  };
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, message => message.error ? reject(new Error(JSON.stringify(message.error))) : resolve(message.result));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text || '浏览器脚本失败');
    return result.result?.value;
  };
  return { socket, call, evaluate };
}

const pageScript = String.raw`(() => {
  const chinese = /[\u3400-\u9fff]/g;
  const rect = element => { const r = element.getBoundingClientRect(); return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height }; };
  function textLines(element) {
    const lines = [];
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let index = 0; index < node.length; index += 1) {
        const range = document.createRange();
        range.setStart(node, index); range.setEnd(node, index + 1);
        const box = range.getBoundingClientRect();
        if (!box.width && !box.height) continue;
        let line = lines.find(entry => Math.abs(entry.top - box.top) < 1);
        if (!line) { line = { top:box.top, text:'' }; lines.push(line); }
        line.text += node.data[index];
      }
    }
    return lines.sort((a, b) => a.top - b.top);
  }
  function firstVisibleTextLeft(element) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (let index = 0; index < node.length; index += 1) {
        const range = document.createRange();
        range.setStart(node, index); range.setEnd(node, index + 1);
        const box = range.getBoundingClientRect();
        if (box.width && box.height) return box.left;
      }
    }
    return null;
  }
  function compactText(element) { return (element?.textContent || '').replace(/\s+/g, ' ').trim(); }
  const failures = [];
  const notes = [];
  const fail = message => failures.push(message);
  const note = message => notes.push(message);
  const overflow = document.documentElement.scrollWidth > innerWidth + 1;
  if (overflow) fail('页面横向超出 ' + document.documentElement.scrollWidth + 'px > ' + innerWidth + 'px');

  const title = document.querySelector('.pitch h1');
  if (document.body.dataset.uiHome === 'window3d' && title) {
    const lines = textLines(title);
    if (lines.length !== 2) fail('首屏标题不是两行，实际 ' + lines.length + ' 行');
    if (lines.some(line => (line.text.match(chinese) || []).length < 2)) fail('首屏标题出现单字成行');
  }

  const filters = [...document.querySelectorAll('#filters button')];
  if (document.body.dataset.uiHome === 'window3d' && filters.length) {
    if (filters.some(button => rect(button).height < 44)) fail('首页筛选按钮点击高度小于 44px');
    if (innerWidth < 600 && new Set(filters.map(button => Math.round(rect(button).left))).size > 3) fail('首页筛选按钮在窄屏超过 3 列');
    if (filters.some(button => textLines(button).some(line => (line.text.match(chinese) || []).length === 1))) fail('首页筛选按钮出现单字成行');
  }

  const fabric = [...document.querySelectorAll('.fabric-tabs span')];
  if (document.body.dataset.uiHome === 'window3d' && fabric.length) {
    if (fabric.length !== 5) fail('“在哪穿？”选项数量不是五个');
    if (fabric.some(option => textLines(option).some(line => (line.text.match(chinese) || []).length === 1))) fail('“在哪穿？”出现单字成行');
  }

  const card = document.querySelector('.outfit-card-image');
  if (card) {
    const heading = card.querySelector('.outfit-card-head h3');
    const labels = [...card.querySelectorAll('dt')].filter(element => element.getClientRects().length);
    if (heading && labels.length) {
      const leftFor = label => {
        const look = label.closest('.outfit-look');
        return look?.querySelector('.outfit-card-lead') || heading;
      };
      labels.forEach(label => {
        const reference = leftFor(label);
        if (Math.abs(rect(label).left - rect(reference).left) > 1.5) fail('形象卡片左缘未对齐：' + compactText(label));
      });
    }
    for (const labelText of ['适合的颜色', '适合的版型', '这次头发怎么弄']) {
      const label = labels.find(element => compactText(element) === labelText);
      if (label && textLines(label).length > 1) fail('形象卡片标签折成多行：' + labelText);
    }
  } else if (document.body.dataset.view === 'orders') note('当前订单页没有可显示的形象卡片');

  const picks = [...document.querySelectorAll('.outfit-picks .outfit-pick')];
  if (picks.length) {
    if (picks.some(pick => getComputedStyle(pick).flexDirection !== 'column')) fail('整套照片缩略图没有采用图片在上、文字在下');
    if (picks.some(pick => {
      const image = pick.querySelector('img'), span = pick.querySelector('span');
      return image && span && rect(span).top < rect(image).bottom - 1;
    })) fail('整套照片缩略图文字跑到图片上方');
    if (picks.some(pick => textLines(pick.querySelector('span')).some(line => (line.text.match(chinese) || []).length === 1))) fail('整套照片缩略图出现单字成行');
  } else if (document.body.dataset.view === 'desk') note('接单台没有可填写的整套照片缩略图');

  const disclaimer = document.querySelector('.booking-disclaimer');
  if (disclaimer) {
    const lines = textLines(disclaimer).map(line => line.text.trim()).filter(Boolean);
    if (lines.some(line => line === '（演示）。')) fail('付款说明的演示括号单独成行');
    const submit = document.querySelector('#booking #pay');
    const disclaimerLeft = firstVisibleTextLeft(disclaimer);
    const submitLeft = submit ? rect(submit).left : null;
    if (disclaimerLeft !== null && submitLeft !== null && Math.abs(disclaimerLeft - submitLeft) > 1) {
      fail('付款说明内容左缘未与提交按钮对齐：' + Math.round(disclaimerLeft) + 'px vs ' + Math.round(submitLeft) + 'px');
    }
  }

  const tickets = [...document.querySelectorAll('.ticket')];
  tickets.forEach(ticket => {
    if (ticket.scrollWidth > ticket.clientWidth + 1) fail('价格区吊牌裁字：' + compactText(ticket));
  });

  const orderActionGroups = [...document.querySelectorAll('[data-order] .actions')];
  orderActionGroups.forEach(group => {
    const buttons = [...group.querySelectorAll(':scope > :is(button,.button)')]
      .filter(button => button.getClientRects().length);
    const rows = [];
    buttons.forEach(button => {
      const box = rect(button);
      let row = rows.find(entry => Math.abs(entry.top - box.top) <= 1);
      if (!row) {
        row = { top: box.top, buttons: [] };
        rows.push(row);
      }
      row.buttons.push({ button, box });
    });
    if (rows.length > 1 && rows.every(row => row.buttons.length === 1)) {
      const first = rows[0].buttons[0].box;
      for (const row of rows.slice(1)) {
        const current = row.buttons[0].box;
        if (Math.abs(current.left - first.left) > 1 || Math.abs(current.right - first.right) > 1) {
          fail('同组上下按钮左右边缘未对齐：' + compactText(group));
        }
      }
    }
  });

  const targets = [...document.querySelectorAll('button, .button, label, .tag, .choice-chip, .slot-option, .outfit-pick, .plan-card, .fabric-tabs span, .gender span, .tabs button')];
  let scanned = 0;
  for (const element of targets) {
    if (element.matches('#sides button, .outfit-pick') || (element.matches('button') && element.closest('.choices'))) continue;
    if (!compactText(element).match(chinese) || !element.getClientRects().length) continue;
    scanned += 1;
    const lines = textLines(element);
    for (let index = 1; index < lines.length; index += 1) {
      const previous = (lines[index - 1].text.match(chinese) || []).length;
      const current = (lines[index].text.match(chinese) || []).length;
      if (previous === 1 && current === 1) fail('按钮或标签连续单字成行：' + compactText(element));
    }
  }
  return { overflow, scanned, failures, notes };
})()`;

async function main() {
  const profile = await fs.mkdtemp(path.join('/tmp', 'dabian481b-layout-'));
  const port = await freePort();
  const chrome = spawn(chromePath, [
    '--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let cdp;
  const all = [];
  try {
    cdp = await createCdp(port);
    await cdp.call('Page.enable');
    await cdp.call('Network.enable');
    await cdp.call('Network.setCacheDisabled', { cacheDisabled: true });
    for (const [label, route] of pages) {
      for (const width of widths) {
        const isHome = route === 'home';
        const target = isHome
          ? new URL(`?layoutCheck=${Date.now()}`, homeUrl)
          : new URL(`${appUrl.search}&layoutCheck=${Date.now()}#${route}`, appUrl);
        await cdp.call('Page.navigate', { url: target.href });
        await sleep(900);
        await cdp.evaluate(`localStorage.setItem('style-companion-v3', ${JSON.stringify(chromeProfileState())})`);
        await cdp.call('Page.reload', { ignoreCache: true });
        await sleep(900);
        await cdp.call('Emulation.setDeviceMetricsOverride', { width, height: 1100, deviceScaleFactor: 1, mobile: false });
        await sleep(250);
        const result = await cdp.evaluate(pageScript);
        const entry = { page: label, width, ...result };
        all.push(entry);
        const status = result.failures.length ? 'FAIL' : 'PASS';
        console.log(`${status} ${label} ${width}px${result.notes.length ? ` (${result.notes.join('，')})` : ''}`);
        result.failures.forEach(message => console.log(`  - ${message}`));
      }
    }
  } finally {
    try { cdp?.socket.close(); } catch { /* already closed */ }
    if (!chrome.killed) chrome.kill('SIGTERM');
    await sleep(150);
    if (!chrome.killed) chrome.kill('SIGKILL');
    await fs.rm(profile, { recursive: true, force: true });
  }
  const failures = all.flatMap(entry => entry.failures.map(message => ({ ...entry, message })));
  console.log(`排版检查完成：${all.length} 个页面尺寸，${failures.length} 个失败`);
  if (failures.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
