import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { limiter } from './auth.mjs';
import { PAGES, rewrite, embed } from './html.mjs';
import { Refusal, requireThat as check } from './storage.mjs';

const types = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml',
  json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const safe = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store', 'Permissions-Policy': 'payment=(), camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

const pack = promisify(gzip);
const root = new URL('../', import.meta.url);
// 只发网页用得到的文件。服务器自己的代码、测试和说明都不发。
const browserFiles = ['client.mjs', 'entry.mjs', 'home.mjs', 'pages.mjs', 'server.css'].map(name => 'server/' + name);
export const allowed = name => /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.[a-z0-9]+$/i.test(name)
  && (name.startsWith('server/') ? browserFiles.includes(name) : /^(?:[^/]+$|assets\/|theme-parts\/|styles\/window3d\/|styles\/config\.mjs$)/.test(name))
  && (name.endsWith('.html') ? PAGES.includes(name) : typeof types[name.split('.').at(-1)] === 'string');

function files(cached) {
  const kept = new Map();
  return async name => {
    if (kept.has(name)) return kept.get(name);
    const type = types[name.split('.').at(-1)];
    let data = await readFile(new URL(name, root));
    if (PAGES.includes(name)) data = Buffer.from(rewrite(name, data.toString()));
    const text = /^text|json|svg/.test(type);
    const file = { type: text ? type + '; charset=utf-8' : type, data, text,
      etag: '"' + createHash('sha256').update(data).digest('base64url').slice(0, 24) + '"',
      zipped: text && !data.includes('{{state}}') ? await pack(data) : null };
    if (cached) kept.set(name, file);
    return file;
  };
}
async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    check(size <= 16384, '内容太长。', 413);
    chunks.push(chunk);
  }
  let parsed;
  try { parsed = JSON.parse(Buffer.concat(chunks).toString()); } catch {}
  check(parsed && typeof parsed === 'object' && !Array.isArray(parsed), '请求格式错误。', 400);
  return parsed;
}

// 数据库没有回音时别让访客干等。动作可能其实成了，客人重试用的还是同一把钥匙，不会重复下单。
async function within(ms, promise) {
  let timer;
  const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), ms); });
  try { return await Promise.race([promise, late]); } finally { clearTimeout(timer); }
}

// origin 留空就认当前网址自己：Cloud Run 按网址转发，Host 就是本站。绑了别的网址也不用重新部署。
// proxy 为真时，访客地址取 X-Forwarded-For 最右边那一段，那是 Google 自己加的，访客改不了。
export function web(run, { origin, proxy = false, now = Date.now } = {}) {
  const minute = 60000, load = files(proxy);
  // 猜口令：同一地址对同一账号 10 分钟 8 次，换账号猜也有上限。输错自己的，不会连累别的账号。
  const any = limiter(180, minute, now), login = limiter(8, 10 * minute, now), logins = limiter(40, 10 * minute, now);
  const loginAll = limiter(120, 10 * minute, now), orders = limiter(60, 1440 * minute, now);
  const writes = limiter(240, 1440 * minute, now), all = limiter(2000, 1440 * minute, now);
  const guard = ok => check(ok, '请求较多，请稍后重试。', 429);
  return createServer(async (req, res) => {
    const json = (code, data, headers) => {
      res.writeHead(code, { ...safe, 'Content-Type': 'application/json', ...headers });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      if (['GET', 'HEAD'].includes(req.method)) {
        if (['/', '/style-companion'].includes(url.pathname)) {
          res.writeHead(302, { ...safe, Location: '/style-companion/styles/window3d/' });
          return res.end();
        }
        let name = url.pathname.slice('/style-companion/'.length);
        if (name.endsWith('/') || !name) name += 'index.html';
        check(url.pathname.startsWith('/style-companion/') && allowed(name), '找不到页面。', 404);
        // 服务器版只有光影橱窗这一套。# 后面的页面地址浏览器会自己带过去。
        if (name === 'index.html' && url.searchParams.get('style') !== 'window3d') {
          res.writeHead(302, { ...safe, Location: '/style-companion/index.html?style=window3d' });
          return res.end();
        }
        const { type, data, text, etag, zipped } = await load(name);
        const headers = { ...safe, 'Content-Type': type, 'Cache-Control': text ? 'no-cache' : 'public, max-age=86400', ETag: etag };
        let content = data;
        if (data.includes('{{state}}')) {
          // 首页带着最新的搭配师和价格一起到，不会先闪一下旧的。
          const { version, config, stylists, payment, reviews } = await within(5000, run('state', {})).catch(() => ({}));
          content = data.toString().replace('{{state}}', () => embed(version ? { version, config, stylists, payment, reviews } : null));
          delete headers.ETag;
          headers['Cache-Control'] = 'no-store';
        } else if (req.headers['if-none-match']?.includes(etag)) {
          res.writeHead(304, headers);
          return res.end();
        } else if (zipped && /\bgzip\b/.test(req.headers['accept-encoding'])) {
          content = zipped;
          Object.assign(headers, { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
        }
        res.writeHead(200, headers);
        return res.end(req.method === 'HEAD' ? undefined : content);
      }
      check(req.method === 'POST' && /^\/api\/[a-z]+$/.test(url.pathname), '接口无效。', 405);
      const host = req.headers.host ?? '';
      const expected = origin || (proxy ? 'https://' + host : /^(127\.0\.0\.1|localhost):\d+$/.test(host) && 'http://' + host);
      check(req.headers.origin === expected && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin'),
        '只允许从本站操作。');
      check(/^application\/json\b/i.test(req.headers['content-type']), '只接受 JSON。', 415);
      const ip = (proxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
      const action = url.pathname.slice(5);
      guard(any(ip));
      const { cookie: _, ...input } = await body(req);
      const visitor = ip + ' ' + String(input.id).slice(0, 40);
      if (['login', 'join'].includes(action)) {
        check(login(visitor) && logins(ip) && loginAll('all'), '试得太多了，请 10 分钟后再试。', 429);
      }
      if (action === 'book') guard(orders(ip));
      if (!['state', 'login', 'logout'].includes(action)) guard(writes(ip) && all('all'));
      const { cookie, ...result } = await within(15000, run(action, input, req.headers.cookie));
      // 口令对了就不算试错，来回登录不会把自己拦住。
      if (action === 'login') login.clear(visitor);
      json(200, result, cookie ? { 'Set-Cookie': cookie } : {});
    } catch (error) {
      if (error instanceof Refusal) json(error.status, { message: error.message, field: error.field, changed: error.changed });
      else if (error.code === 'ENOENT' && req.method === 'GET') json(404, { message: '文件不存在。' });
      else {
        console.error('请求失败', error.code || error.name);
        json(503, { message: '服务器暂时打不开，请过一会儿再试。' });
      }
    }
  });
}
