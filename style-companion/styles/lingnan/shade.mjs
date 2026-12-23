// 把衣物白模实时上色、打光。不用 WebGL，任何设备都能画。
import { rgb, MAP } from './glass.mjs';
const W = 320, H = 400, store = new Map();

export function loadPiece(id) {
  if (!store.has(id)) store.set(id, new Promise((ok, no) => {
    const im = new Image(); im.onerror = () => { store.delete(id); no(new Error('衣物图没有加载：' + id)); };
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = W * 5; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, W * 5, H).data, p = new Uint8Array(W * H * 5);
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) for (let k = 0; k < 5; k++) p[(j * W + i) * 5 + k] = d[(j * W * 5 + k * W + i) * 4];
      // 影子用的模糊遮罩
      const sw = W / 4 + 16, sh = H / 4 + 16, s = new Float32Array(sw * sh); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) s[((j >> 2) + 8) * sw + (i >> 2) + 8] += p[(j * W + i) * 5 + 3] / 255 / 16;
      const blur = (a, dx, dy) => { const o = new Float32Array(a.length); for (let j = 4; j < sh - 4; j++) for (let i = 4; i < sw - 4; i++) { let v = 0; for (let k = -3; k <= 3; k++) v += a[(j + dy * k) * sw + i + dx * k]; o[j * sw + i] = v / 7; } return o; };
      ok({ p, s: blur(blur(s, 1, 0), 0, 1), sw, sh });
    };
    im.src = new URL(`./img/pieces/${id}.webp`, import.meta.url).href;
  }));
  return store.get(id);
}

const LX = -.5, LY = .52, LZ = .69;
// scene: { w, h, bg:'#hex'|null, items:[{id,x,y,s,r,c:[主,辅,浅,金]}], light:{map,x,y,s,k}, ambient, sun }
export async function paint(canvas, scene) {
  const { w, h, bg = null, items, light, ambient = .42, sun = 1.15, shadow = .5, wallAmb = ambient * .92, wallSun = sun * .74 } = scene;
  const got = await Promise.all(items.map(i => loadPiece(i.id)));
  const N = w * h, col = new Float32Array(N * 3), al = new Float32Array(N);
  const map = light?.map, ls = light?.s || 1, lx = light?.x || 0, ly = light?.y || 0, lk = light?.k ?? .25, G = [1, 1, 1];
  const gobo = (x, y) => { // x,y 以画布宽为 1
    if (!map) { G[0] = G[1] = G[2] = 1; return; }
    const u = (x - lx) / ls, v = (y - ly + (x - lx) * lk) / ls;
    if (u <= 0 || v <= 0 || u >= 1 || v >= 1) { G[0] = G[1] = G[2] = 0; return; }
    const a = u * (MAP - 1), b = v * (MAP - 1), i = a | 0, j = b | 0, f = a - i, g = b - j, o = (j * MAP + i) * 3, i1 = i < MAP - 1 ? 3 : 0, j1 = j < MAP - 1 ? MAP * 3 : 0;
    for (let k = 0; k < 3; k++) G[k] = (map[o + k] * (1 - f) + map[o + i1 + k] * f) * (1 - g) + (map[o + j1 + k] * (1 - f) + map[o + j1 + i1 + k] * f) * g;
  };
  if (bg) { const c = rgb(bg).map(v => (v / 255) ** 2); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i, q = Math.imul(i * 7919 + j * 104729 ^ 0x5bd1e995, 1274126177), n = 1 + ((q ^ q >>> 15) >>> 8 & 255) / 255 * .03; gobo(i / w, j / w); for (let k = 0; k < 3; k++) col[o * 3 + k] = c[k] * n * (wallAmb + wallSun * G[k]); al[o] = 1; } }
  items.forEach((it, q) => {
    const { p, s, sw, sh } = got[q], sc = it.s * w / W, R = (it.r || 0) * Math.PI / 180, cs = Math.cos(R), sn = Math.sin(R), cx = it.x * w, cy = it.y * w;
    const c = it.c.map(v => rgb(v).map(t => (t / 255) ** 2)), rad = Math.hypot(W, H) * sc / 2, off = Math.max(3, w * .014) * (it.lift ?? 1);
    const box = (dx, dy, e) => [Math.max(0, Math.floor(cx + dx - rad - e)), Math.min(w - 1, Math.ceil(cx + dx + rad + e)), Math.max(0, Math.floor(cy + dy - rad - e)), Math.min(h - 1, Math.ceil(cy + dy + rad + e))];
    if (shadow) { const [x0, x1, y0, y1] = box(off, off * 1.3, 12 * sc); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const X = (i - cx - off) / sc, Y = (j - cy - off * 1.3) / sc, u = (X * cs + Y * sn + W / 2) / 4 + 8, v = (-X * sn + Y * cs + H / 2) / 4 + 8; if (u < 1 || v < 1 || u >= sw - 2 || v >= sh - 2) continue;
      const a = u | 0, b = v | 0, f = u - a, g = v - b, z = b * sw + a, m = ((s[z] * (1 - f) + s[z + 1] * f) * (1 - g) + (s[z + sw] * (1 - f) + s[z + sw + 1] * f) * g) * shadow; if (m < .004) continue;
      const o = j * w + i; if (bg) for (let k = 0; k < 3; k++) col[o * 3 + k] *= 1 - m; else { const A = al[o], nA = A + m * (1 - A); for (let k = 0; k < 3; k++) col[o * 3 + k] = nA ? col[o * 3 + k] * (A * (1 - m)) / nA : 0; al[o] = nA; } } }
    const [x0, x1, y0, y1] = box(0, 0, 0), S = [0, 0, 0, 0, 0];
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const X = (i + .5 - cx) / sc, Y = (j + .5 - cy) / sc, u = X * cs + Y * sn + W / 2 - .5, v = -X * sn + Y * cs + H / 2 - .5; if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) continue;
      const a = u | 0, b = v | 0; let m;
      if (sc < .7) { // 缩小时多取几点，免得锯齿
        S.fill(0); let n = 0; const e = .5 / sc; for (let y = -1; y <= 1; y += 1) for (let x = -1; x <= 1; x += 1) { const aa = Math.min(W - 1, Math.max(0, Math.round(u + x * e * .66))), bb = Math.min(H - 1, Math.max(0, Math.round(v + y * e * .66))), z = (bb * W + aa) * 5, mm = p[z + 3]; n += mm; S[0] += p[z] * mm; S[1] += p[z + 1] * mm; S[2] += p[z + 2] * mm; S[4] += p[z + 4] * mm; } if (n < 20) continue; S[0] /= n; S[1] /= n; S[2] /= n; S[4] /= n; m = n / 9 / 255;
      } else { const f = u - a, g = v - b, z = (b * W + a) * 5, w0 = (1 - f) * (1 - g), w1 = f * (1 - g), w2 = (1 - f) * g, w3 = f * g; for (let k = 0; k < 5; k++) S[k] = p[z + k] * w0 + p[z + 5 + k] * w1 + p[z + W * 5 + k] * w2 + p[z + W * 5 + 5 + k] * w3; m = S[3] / 255; if (m < .04) continue; }
      let nx = S[0] / 127.5 - 1, ny = S[1] / 127.5 - 1; const nz = Math.sqrt(Math.max(.02, 1 - nx * nx - ny * ny)), rx = nx * cs + ny * sn, ry = -nx * sn + ny * cs; nx = rx; ny = ry;
      const ao = S[2] / 255, d = Math.max(0, nx * LX + ny * LY + nz * LZ) * (.35 + .65 * ao), t = S[4] / 85, t0 = Math.min(3, t | 0), t1 = Math.min(3, t0 + 1), tf = t - t0;
      gobo(i / w + nx * .045 + .026, j / w - ny * .045 - .034); // 衣物比墙高一点，光的位置错开
      const hz = Math.max(0, nx * -.27 + ny * .29 + nz * .918), sp = t > 2.5 ? .7 * hz ** 14 : (it.gloss || 0) * hz ** 26, o = j * w + i;
      const A = al[o], nA = m + A * (1 - m);
      for (let k = 0; k < 3; k++) { const alb = c[t0][k] * (1 - tf) + c[t1][k] * tf, v2 = alb * (ambient * (.25 + .75 * ao) * (.82 + .18 * nz) + sun * d * G[k]) + sp * G[k]; col[o * 3 + k] = (v2 * m + col[o * 3 + k] * A * (1 - m)) / nA; }
      al[o] = nA;
    }
  });
  canvas.width = w; canvas.height = h; const g = canvas.getContext('2d'), im = g.createImageData(w, h), D = im.data;
  for (let o = 0; o < N; o++) { for (let k = 0; k < 3; k++) { const v = col[o * 3 + k]; D[o * 4 + k] = 255 * Math.min(1, Math.sqrt(v < .75 ? v : .75 + (1 - Math.exp(-(v - .75) * 3)) * .25)); } D[o * 4 + 3] = al[o] * 255; }
  g.putImageData(im, 0, 0);
}
