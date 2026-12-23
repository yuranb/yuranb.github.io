// 衣物图的入口：主线程只负责读图和贴图，逐像素计算交给后台线程。不用 WebGL，任何设备都能画。
import { makePiece, render, W, H } from './render.mjs';

const raw = new Map(), local = new Map(), mapIds = new WeakMap(), sent = new Set(), queue = [];
let worker = null, broken = false, busy = null, jobs = 0, nMaps = 0;

function pixels(id) {
  if (!raw.has(id)) raw.set(id, new Promise((ok, no) => {
    const im = new Image(); im.onerror = () => { raw.delete(id); no(new Error('衣物图没有加载：' + id)); };
    im.onload = () => { const c = document.createElement('canvas'); c.width = W * 5; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); ok(g.getImageData(0, 0, W * 5, H).data); };
    im.src = new URL(`./img/pieces/${id}.webp`, import.meta.url).href;
  }));
  return raw.get(id);
}

function start() {
  if (worker || broken) return worker;
  try {
    worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { if (busy?.job !== data.job) return; const b = busy; busy = null; b.ok(new Uint8ClampedArray(data.data)); pump(); };
    worker.onerror = e => { e.preventDefault(); broken = true; worker = null; if (busy) queue.unshift(busy); busy = null; pump(); };
  } catch { broken = true; }
  return worker;
}
// 没有后台线程时，每算 10 毫秒就让一次路
async function slow({ scene }) {
  const got = []; for (const { id } of scene.items) { if (!local.has(id)) local.set(id, makePiece(await pixels(id))); got.push(local.get(id)); }
  const run = render(scene, got); for (;;) { const t = performance.now(); let s; do s = run.next(); while (!s.done && performance.now() - t < 10); if (s.done) return s.value; await new Promise(r => setTimeout(r)); }
}
async function pump() {
  if (busy || !queue.length) return;
  const b = busy = queue.shift();
  try {
    if (!start()) { const d = await slow(b); busy = null; b.ok(d); pump(); return; }
    for (const { id } of b.scene.items) if (!sent.has(id)) { const d = await pixels(id); if (broken) return; worker.postMessage({ piece: id, data: d.buffer }, [d.buffer]); raw.delete(id); sent.add(id); }
    const { map, ...light } = b.scene.light || {}; let id = 0;
    if (map) { id = mapIds.get(map); if (!id) { mapIds.set(map, id = ++nMaps); worker.postMessage({ map: id, data: map }); } }
    worker.postMessage({ job: b.job, light: id, scene: { ...b.scene, light: map ? light : null } });
  } catch (e) { busy = null; b.no(e); pump(); }
}

// scene: { w, h, bg:'#hex'|null, items:[{id,x,y,s,r,c:[主,辅,浅,金]}], light:{map,x,y,s,k}, ambient, sun }；urgent：插到队首
export async function paint(canvas, scene, urgent = false) {
  const data = await new Promise((ok, no) => { const b = { job: ++jobs, scene, ok, no }; urgent ? queue.unshift(b) : queue.push(b); pump(); });
  canvas.width = scene.w; canvas.height = scene.h; canvas.getContext('2d').putImageData(new ImageData(data, scene.w, scene.h), 0, 0);
  return canvas;
}
