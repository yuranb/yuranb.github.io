import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { limiter } from './auth.mjs';
import { Refusal, requireThat as check } from './storage.mjs';

const types = { html: 'text/html', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml',
  json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const safe = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store', 'Permissions-Policy': 'payment=(), camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};

async function assets(url) {
  let name = url.pathname.slice('/style-companion/'.length);
  if (name.endsWith('/') || !name) name += 'index.html';
  const type = types[name.split('.').at(-1)];
  check(url.pathname.startsWith('/style-companion/') && typeof type === 'string'
    && /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.[a-z0-9]+$/i.test(name) && (!name.startsWith('server/') || name === 'server/shared.mjs'), '找不到页面。', 404);
  let data = await readFile(new URL('../' + name, import.meta.url));
  if (name === 'styles/window3d/index.html' || (name === 'index.html' && url.searchParams.get('style') === 'window3d')) {
    data = data.toString().replace('<head>', '<head><meta name="dabian" content="shared">')
      .replace("else bootApp.src = './app.mjs?v=6'", "else bootApp.src = './shared.mjs'")
      .replace('./app.mjs?v=6', '/style-companion/server/shared.mjs').replace(/<div class="demo">.*?<\/div>/, '<div class="demo">广州 · 共享预约 · 演示，不会扣款</div>')
      .replace('演示版只把内容存在你的浏览器里，请填虚构信息。', '选好搭配师再提交。请用虚构信息试用。');
  }
  return { type, data };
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

export function web(run, { origin, proxy = false, now = Date.now } = {}) {
  const minute = 60000;
  const any = limiter(180, minute, now), login = limiter(12, 10 * minute, now);
  const loginAll = limiter(60, 10 * minute, now), orders = limiter(60, 1440 * minute, now);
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
        const { type, data } = await assets(url);
        res.writeHead(200, { ...safe, 'Content-Type': type });
        return res.end(req.method === 'HEAD' ? undefined : data);
      }
      check(req.method === 'POST' && /^\/api\/[a-z]+$/.test(url.pathname), '接口无效。', 405);
      const expected = origin || 'http://127.0.0.1:' + req.socket.localPort;
      check(req.headers.origin === expected && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin'),
        '只允许从本站操作。');
      check(/^application\/json\b/i.test(req.headers['content-type']), '只接受 JSON。', 415);
      const ip = (proxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
      const action = url.pathname.slice(5);
      guard(any(ip));
      if (['login', 'join'].includes(action)) guard(login(ip) && loginAll('all'));
      if (action === 'book') guard(orders(ip));
      if (!['state', 'login', 'logout'].includes(action)) guard(writes(ip) && all('all'));
      const { cookie, ...result } = await run(action, await body(req), req.headers.cookie);
      json(200, result, cookie ? { 'Set-Cookie': cookie } : {});
    } catch (error) {
      if (error instanceof Refusal) json(error.status, { message: error.message, field: error.field });
      else if (error.code === 'ENOENT' && req.method === 'GET') json(404, { message: '文件不存在。' });
      else {
        console.error('请求失败', error.code || error.name);
        json(503, { message: '服务暂不可用，请用原链接重试。' });
      }
    }
  });
}
