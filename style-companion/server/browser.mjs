// 验收用的真浏览器：一个无头 Chrome，里面开几个互相隔离的窗口（各自的 cookie 和本地存储）。
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function chrome() {
  const profile = await mkdtemp(join(tmpdir(), 'dabian-chrome-'));
  const child = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--use-angle=metal', '--hide-scrollbars',
      // 几个窗口互相盖住时也都算“正在看”，和几台手机并排放着一样。
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion', 'about:blank'],
    { stdio: 'ignore' });
  const exited = new Promise(resolve => child.once('exit', resolve));
  const remove = () => rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  try {
    let port;
    for (let i = 0; i < 80 && !port; i++) {
      await sleep(150);
      port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then(text => text.split('\n'), () => null);
    }
    if (!port) throw new Error('Chrome 没有起来。');
    const socket = new WebSocket('ws://127.0.0.1:' + port[0] + port[1]);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    let last = 0;
    const waiting = new Map(), listeners = new Map();
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.id) {
        const { resolve, reject } = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      } else listeners.get(message.sessionId)?.(message);
    };
    const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
      // 页面卡死时不会有回音，别一直等。
      const timer = setTimeout(() => reject(new Error(method + ' 15 秒没有回音，页面可能卡死了。')), 15000);
      waiting.set(++last, { resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); } });
      socket.send(JSON.stringify({ id: last, method, params, sessionId }));
    });

    // 每次调用都是一个全新的隔离窗口。传入 like 就在同一个浏览器里再开一页。
    async function open(name, { width = 390, height = 844, like } = {}) {
      const context = like?.context ?? (await send('Target.createBrowserContext')).browserContextId;
      const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId: context });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      const page = { name, context, errors: [], failed: [], requests: 0, dialogs: [], call };
      const watched = new Map();
      page.watch = event => new Promise(resolve => watched.set(event, resolve));
      listeners.set(sessionId, ({ method, params }) => {
        watched.get(method)?.(params);
        if (method === 'Runtime.exceptionThrown') page.errors.push(params.exceptionDetails.exception?.description);
        else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') page.errors.push(params.args.map(a => a.description || a.value).join(' '));
        else if (method === 'Network.requestWillBeSent' && params.request.url.includes('/api/')) page.requests++;
        else if (method === 'Network.responseReceived' && params.response.status >= 400) page.failed.push(params.response.status + ' ' + new URL(params.response.url).pathname);
        else if (method === 'Page.javascriptDialogOpening') {
          page.dialogs.push(params.message);
          call('Page.handleJavaScriptDialog', { accept: true });
        }
      });
      for (const domain of ['Runtime', 'Page', 'Network']) await call(domain + '.enable');
      await call('Emulation.setFocusEmulationEnabled', { enabled: true });
      await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      page.size = (w, h = w < 700 ? 844 : 900) => call('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
      await page.size(width, height);
      page.eval = async expression => {
        const { result, exceptionDetails } = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (exceptionDetails) throw new Error(name + '：' + (exceptionDetails.exception?.description || exceptionDetails.text) + '\n' + expression.slice(0, 300));
        return result.value;
      };
      page.wait = async (expression, what = expression, ms = 8000) => {
        const start = Date.now();
        for (;;) {
          if (await page.eval(expression).catch(() => false)) return Date.now() - start;
          if (Date.now() - start > ms) {
            throw new Error(name + ' 等不到：' + what + '\n' + await page.eval('location.href + "\\n" + document.querySelector("#notice")?.textContent + "\\n" + document.body.innerText.slice(0, 900)'));
          }
          await sleep(60);
        }
      };
      page.go = async (url, view) => {
        // 只差 # 后面时浏览器不会重新载入，先离开一下。
        await call('Page.navigate', { url: 'about:blank' });
        await call('Page.navigate', { url });
        if (view) await page.wait('document.body?.dataset.view === ' + JSON.stringify(view) + ' && !document.documentElement.hidden', '页面 ' + view);
        else await page.wait('document.readyState === "complete"');
        await page.eval('document.fonts.ready.then(() => 1)');
      };
      // 只点看得见、没禁用的，和真人一样。selector 里可以带 [data-order="…"]。
      page.click = async selector => {
        const find = 'document.querySelector(' + JSON.stringify(selector) + ')';
        await page.wait('(e => e && !e.disabled && e.getClientRects().length)(' + find + ')', '可以点的 ' + selector);
        await page.eval('(e => { e.closest("details:not([open])")?.setAttribute("open", ""); e.scrollIntoView({ block: "center", behavior: "instant" }); e.click(); })(' + find + ')');
      };
      page.fill = async (selector, values) => {
        await page.wait('!!document.querySelector(' + JSON.stringify(selector) + ')', selector);
        const missing = await page.eval('((form, values) => { const missing = []; for (const [name, value] of Object.entries(values)) {'
          + 'const all = [...form.querySelectorAll("[name=\'" + name + "\']")]; if (!all.length) { missing.push(name); continue; }'
          + 'if (["radio", "checkbox"].includes(all[0].type)) { for (const item of all) { const on = [].concat(value).some(v => v === true || String(v) === item.value);'
          + 'if (on !== item.checked && (item.type === "checkbox" || on)) { if (item.disabled) missing.push(name + "=" + item.value + " 不可选"); item.click(); } } }'
          + 'else { all[0].value = value; if (all[0].value !== String(value)) missing.push(name + "=" + value); all[0].dispatchEvent(new Event("input", { bubbles: true })); all[0].dispatchEvent(new Event("change", { bubbles: true })); } }'
          + 'return missing; })(document.querySelector(' + JSON.stringify(selector) + '), ' + JSON.stringify(values) + ')');
        if (missing.length) throw new Error(name + ' 填不上：' + missing.join('、'));
      };
      page.text = selector => page.eval('document.querySelector(' + JSON.stringify(selector) + ')?.innerText ?? ""');
      page.shot = async (file, { selector, full } = {}) => {
        await mkdir(join(file, '..'), { recursive: true });
        await page.eval(selector ? 'document.querySelector(' + JSON.stringify(selector) + ').scrollIntoView({ block: "start", behavior: "instant" })' : 'window.scrollTo(0, 0)');
        if (full) {
          // 懒加载的图先逐屏走一遍。
          await page.eval('(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); await Promise.race([new Promise(r => setTimeout(r, 1500)), Promise.all([...document.images].filter(i => i.getClientRects().length).map(i => i.decode().catch(() => {})))]); })()');
        }
        await sleep(200);
        const options = { format: 'jpeg', quality: 80 };
        if (full) {
          const { cssContentSize } = await call('Page.getLayoutMetrics');
          Object.assign(options, { captureBeyondViewport: true, clip: { x: 0, y: 0, width: cssContentSize.width, height: Math.min(cssContentSize.height, 9000), scale: 1 } });
        }
        const { data } = await call('Page.captureScreenshot', options);
        await writeFile(file, Buffer.from(data, 'base64'));
      };
      page.offline = off => call('Network.emulateNetworkConditions', { offline: off, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      page.close = () => send('Target.closeTarget', { targetId });
      return page;
    }
    return { open, async close() {
      await Promise.race([send('Browser.close').catch(() => {}), sleep(3000)]);
      child.kill();
      await Promise.race([exited, sleep(5000)]);
      await remove();
    } };
  } catch (error) {
    child.kill('SIGKILL');
    await exited;
    await remove();
    throw error;
  }
}
