// 离线工具：把每件衣物烘成“白模”贴图（法线、遮蔽、遮罩、分色），页面里再实时上色、投彩色玻璃光。
// 衣服用质点弹簧布料模拟挂在衣架上的样子；鞋、包、帽子、配饰用分层浮雕建模。
// 页面运行时不加载本文件。用法：node bake.mjs 名称 输出.raw 宽 [质点间距] [步数]
// 输出原始字节：W×H×5（法线x、法线y、遮蔽、遮罩、分色），H = W×1.25。
import fs from 'node:fs';
import { CLOTH, RELIEF } from './pieces.mjs';

export const ss = (a, b, t) => { t = Math.max(0, Math.min(1, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export function sdPoly(p, x, y) {
  let d = 1e9, inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const ax = p[i][0], ay = p[i][1], bx = p[j][0], by = p[j][1];
    const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9)));
    const qx = wx - ex * t, qy = wy - ey * t; d = Math.min(d, qx * qx + qy * qy);
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  d = Math.sqrt(d); return inside ? -d : d;
}
export function sdLine(p, x, y) {
  let d = 1e9, best = 0, len = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i][0], ay = p[i][1], ex = p[i + 1][0] - ax, ey = p[i + 1][1] - ay, wx = x - ax, wy = y - ay, L2 = ex * ex + ey * ey || 1e-9;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / L2)), q = Math.hypot(wx - ex * t, wy - ey * t), L = Math.sqrt(L2);
    if (q < d) { d = q; best = len + t * L; } len += L;
  }
  return [d, best];
}
const hash = (a, b) => { const t = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return t - Math.floor(t); };
export const noise = (a, b) => { const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const step = (d, w = 0.16) => ss(-w, w, d);
const stitch = (d, along) => Math.exp(-(d * d) / 0.014) * (Math.sin(along * 11) > -0.35 ? -0.045 : 0.012);

const [, , NAME, OUT, WW, SP, ST] = process.argv;
const SSAA = 2, W = Number(WW) * SSAA, H = W * 1.25;
const buf = () => new Float32Array(W * H);
const nx = buf(), ny = buf(), ao = buf().fill(1), tint = buf(), D = new Float32Array(W * H).fill(-1e9), LY = new Int8Array(W * H).fill(-1), bump = buf();
let sx = 1;

if (CLOTH[NAME]) cloth(CLOTH[NAME]); else if (RELIEF[NAME]) relief(RELIEF[NAME]); else throw new Error('没有这件：' + NAME);
finish();

function cloth(c) {
  const S = Number(SP || 1.1), STEPS = Number(ST || c.steps || 380);
  const [X0, X1, Y0, Y1] = c.box, NX = Math.round((X1 - X0) / S) + 1, NY = Math.round((Y1 - Y0) / S) + 1;
  const outline = (x, y) => Math.min(...c.polys.map(p => sdPoly(p, x, y)));
  const open = (x, y, l) => { const o = c.open?.(x, y, l === 0); return o === undefined ? 9 : o; }; // 负值是开口
  const sdf = (x, y, l) => Math.max(outline(x, y), -open(x, y, l));
  const idx = [new Int32Array(NX * NY).fill(-1), new Int32Array(NX * NY).fill(-1)], px = [], py = [], pz = [], ux = [], uy = [], side = [];
  let a7 = 7; const rnd = () => (a7 = (a7 * 16807) % 2147483647) / 2147483647;
  const f = c.fold ?? 1;
  for (let l = 0; l < 2; l++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + i * S, y = Y0 + j * S; if (sdf(x, y, l) > S * 1.45) continue;
    idx[l][j * NX + i] = px.length; const w = Math.min(1, Math.max(0, (-y - 6) / 50));
    const sl = c.swing && sdPoly(c.polys[0], x, y) > 0 ? Math.sign(x) : 0;
    if (sl) { const t = (Math.abs(x) - 25.5) * .447 - (y + 6.2) * .894, a = c.swing * ss(0, 16, t), X = Math.abs(x) - 25.5, Y = y + 6.2; px.push(sl * (25.5 + X * Math.cos(a) + Y * Math.sin(a))); py.push(-6.2 - X * Math.sin(a) + Y * Math.cos(a)); } // 袖子先转到下垂的角度
    else { px.push(x * (1 - (c.squeeze ?? 0.16) * w)); py.push(y); }
    const flat = c.arm && sdPoly(c.polys[0], x, y) > 0 ? .12 : 1; // 袖子先摊平，免得垂下来拧住
    pz.push((l === 0 ? 1 : -1) * 2.2 + flat * Math.sin(x * (c.freq ?? 0.42) + (l ? 1.7 : c.phase ?? 0.4) + Math.sin(y * 0.06) * 0.9) * 1.7 * w * f + (rnd() - 0.5) * 0.3);
    ux.push(x); uy.push(y); side.push(l);
  }
  const N = px.length, x = Float64Array.from(px), y = Float64Array.from(py), z = Float64Array.from(pz), ox = x.slice(), oy = y.slice(), oz = z.slice();
  const ca = [], cb = [], cr = [], ck = [];
  const add = (a, b, k) => { if (a < 0 || b < 0) return; ca.push(a); cb.push(b); cr.push(Math.hypot(ux[a] - ux[b], uy[a] - uy[b])); ck.push(k); };
  const bend = c.bend ?? 0.035;
  for (let l = 0; l < 2; l++) { const g = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NY) ? -1 : idx[l][j * NX + i];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = g(i, j); if (a < 0) continue; add(a, g(i + 1, j), 1); add(a, g(i, j + 1), 1); add(a, g(i + 1, j + 1), .35); add(a, g(i + 1, j - 1), .35); add(a, g(i + 3, j), bend); add(a, g(i, j + 3), bend * 1.4); } }
  for (let q = 0; q < NX * NY; q++) { const a = idx[0][q], b = idx[1][q]; if (a < 0 || b < 0 || outline(ux[a], uy[a]) < -S * .75 || c.loose(ux[a], uy[a])) continue; ca.push(a); cb.push(b); cr.push(.2); ck.push(1); }
  const pin = new Uint8Array(N), arm = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const p = outline(ux[i], uy[i]) > -S * .75 ? c.pin(ux[i], uy[i]) : null;
    if (p) { pin[i] = 1; x[i] = ox[i] = p[0]; y[i] = oy[i] = p[1]; z[i] = oz[i] = (side[i] ? -1 : 1) * (p[2] ?? .5); }
    if (c.arm && sdPoly(c.polys[0], ux[i], uy[i]) > 2.5) arm[i] = 1;
  }
  const hold = new Float64Array(N); if (c.swing) for (let i = 0; i < N; i++) if (arm[i]) hold[i] = .02 * ss(6, 20, -uy[i]);
  const PX = x.slice(), PY = y.slice(), PZ = z.slice(), M = ca.length, A = Int32Array.from(ca), B = Int32Array.from(cb), R = Float64Array.from(cr), K = Float64Array.from(ck), G = c.g ?? .011;
  for (let s = 0; s < STEPS; s++) {
    const damp = s < STEPS * .5 ? .985 : .94, gust = Math.max(0, 1 - s / (STEPS * .45));
    for (let i = 0; i < N; i++) { const vx = (x[i] - ox[i]) * damp, vy = (y[i] - oy[i]) * damp, vz = (z[i] - oz[i]) * damp; ox[i] = x[i]; oy[i] = y[i]; oz[i] = z[i]; x[i] += vx; y[i] += vy - G; z[i] += vz + (arm[i] ? 0 : gust) * (c.gust ?? .004) * Math.sin(s * .05 + x[i] * .23 + (side[i] ? 2 : 0)) + (side[i] ? -.0006 : .0006); }
    for (let it = 0; it < 14; it++) {
      const rev = it & 1;
      for (let q = 0; q < M; q++) { const k = rev ? M - 1 - q : q, a = A[k], b = B[k], dx = x[b] - x[a], dy = y[b] - y[a], dz = z[b] - z[a], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - R[k]) / d * .5 * K[k]; x[a] += dx * e; y[a] += dy * e; z[a] += dz * e; x[b] -= dx * e; y[b] -= dy * e; z[b] -= dz * e; }
      for (let i = 0; i < N; i++) {
        if (pin[i]) { x[i] = PX[i]; y[i] = PY[i]; z[i] = PZ[i]; continue; }
        if (hold[i]) { x[i] += (PX[i] - x[i]) * hold[i]; y[i] += (PY[i] - y[i]) * hold[i]; }
        if (arm[i] && !hold[i]) { const s2 = ux[i] < 0 ? -1 : 1, lim = c.arm(y[i]); if (x[i] * s2 < lim) x[i] += (s2 * lim - x[i]) * .5; }
        if (z[i] < -6) z[i] = -6;
      }
      for (let q = 0; q < NX * NY; q++) { const a = idx[0][q], b = idx[1][q]; if (a >= 0 && b >= 0 && z[a] < z[b] + .25) { const m = (z[b] + .25 - z[a]) / 2; z[a] += m; z[b] -= m; } }
    }
  }
  // 正视光栅化
  const [VX0, VX1, VY1] = c.view; sx = W / (VX1 - VX0);
  const vn = [0, 1, 2].map(() => new Float64Array(N)), tris = [];
  for (let l = 0; l < 2; l++) for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = idx[l][j * NX + i], b = idx[l][j * NX + i + 1], e = idx[l][(j + 1) * NX + i], d = idx[l][(j + 1) * NX + i + 1]; if (a >= 0 && b >= 0 && e >= 0) tris.push([a, b, e, l]); if (b >= 0 && d >= 0 && e >= 0) tris.push([b, d, e, l]); }
  for (const [a, b, e] of tris) { const p = [x[b] - x[a], y[b] - y[a], z[b] - z[a]], q = [x[e] - x[a], y[e] - y[a], z[e] - z[a]], n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; for (const v of [a, b, e]) for (let k = 0; k < 3; k++) vn[k][v] += n[k]; }
  for (let i = 0; i < N; i++) { const r = Math.hypot(vn[0][i], vn[1][i], vn[2][i]) || 1; for (let k = 0; k < 3; k++) vn[k][i] /= r; }
  const U = buf(), V = buf();
  for (const [a, b, e, l] of tris) {
    const Xa = (x[a] - VX0) * sx, Ya = (VY1 - y[a]) * sx, Xb = (x[b] - VX0) * sx, Yb = (VY1 - y[b]) * sx, Xc = (x[e] - VX0) * sx, Yc = (VY1 - y[e]) * sx;
    const ar = (Xb - Xa) * (Yc - Ya) - (Xc - Xa) * (Yb - Ya); if (Math.abs(ar) < 1e-9) continue;
    const x0 = Math.max(0, Math.floor(Math.min(Xa, Xb, Xc))), x1 = Math.min(W - 1, Math.ceil(Math.max(Xa, Xb, Xc))), y0 = Math.max(0, Math.floor(Math.min(Ya, Yb, Yc))), y1 = Math.min(H - 1, Math.ceil(Math.max(Ya, Yb, Yc)));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const w1 = ((i - Xa) * (Yc - Ya) - (Xc - Xa) * (j - Ya)) / ar, w2 = ((Xb - Xa) * (j - Ya) - (i - Xa) * (Yb - Ya)) / ar, w0 = 1 - w1 - w2; if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const zz = w0 * z[a] + w1 * z[b] + w2 * z[e], o = j * W + i; if (zz <= D[o]) continue; const u = w0 * ux[a] + w1 * ux[b] + w2 * ux[e], v = w0 * uy[a] + w1 * uy[b] + w2 * uy[e]; if (sdf(u, v, l) > 0) continue;
      D[o] = zz; U[o] = u; V[o] = v; LY[o] = l; let q0 = w0 * vn[0][a] + w1 * vn[0][b] + w2 * vn[0][e], q1 = w0 * vn[1][a] + w1 * vn[1][b] + w2 * vn[1][e], q2 = w0 * vn[2][a] + w1 * vn[2][b] + w2 * vn[2][e]; if (q2 < 0) { q0 = -q0; q1 = -q1; q2 = -q2; } q2 = Math.max(q2, .12); nx[o] = q0 / q2; ny[o] = q1 / q2;
    }
  }
  const T = { ss, step, stitch, noise, sdPoly, sdLine, outline }, cr2 = c.crinkle ?? 1;
  for (let o = 0; o < W * H; o++) if (LY[o] >= 0) {
    const u = U[o], v = V[o], r = { h: 0, t: 0, ao: 1 }; r.arm = sdPoly(c.polys[0], u, v) > 0; r.l = LY[o]; c.detail(u, v, r, T);
    r.h += cr2 * (.34 * (noise(u * .16 + v * .09, v * .10 - u * .05) - .5) + .10 * (noise(u * .5 - v * .3, v * .22 + 9) - .5) + .012 * (noise(u * 3, v * 3) - .5));
    bump[o] = r.h; tint[o] = r.t; ao[o] = r.ao * (LY[o] === 1 ? .6 : 1);
  }
  // 压在上面的领子、翻领、腰带
  for (const p of c.over || []) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = VX0 + i / sx, Y = VY1 - j / sx, o = j * W + i, d = sdPoly(p.poly, X, Y);
    if (d < 0) { if (p.under && LY[o] === 0) continue; LY[o] = p.under ? 1 : 2; D[o] = p.under ? -3 : 4 + (p.z || 0); const n = p.n(X, Y, T); nx[o] = n[0]; ny[o] = n[1]; ao[o] = p.ao ? p.ao(X, Y, T) : 1; tint[o] = p.t || 0; const r = { h: 0, t: p.t || 0 }; p.detail?.(X, Y, r, T, d); tint[o] = r.t; bump[o] = r.h + .32 * ss(0, .5, -d) + (p.stitch === false ? 0 : stitch(d + .7, X + Y)); }
    else if (!p.under && LY[o] >= 0 && d < 2.6) ao[o] *= .6 + .4 * ss(0, 2.6, d);
  }
}

function relief(parts) {
  // 坐标 0..100 × 0..125，y 向下；每层是一块面或一根管，按顺序往上叠
  sx = W / 100;
  for (const p of parts) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = i / sx, Y = j / sx, o = j * W + i; let d, along = 0;
    if (p.tube) { const q = sdLine(p.tube, X, Y); d = q[0] - p.w; along = q[1]; } else d = sdPoly(p.poly, X, Y);
    if (p.cut && sdPoly(p.cut, X, Y) < 0) continue;
    if (d >= 0) { if (LY[o] >= 0 && d < 2.2 && !p.flat) ao[o] *= .66 + .34 * ss(0, 2.2, d); continue; }
    const k = Math.min(1, -d / p.r), base = p.z ?? 0, dome = Math.sqrt(1 - (1 - k) * (1 - k)) * p.h, r = { h: base + dome, t: p.t || 0, ao: 1 };
    p.detail?.(X, Y, r, { ss, step, noise, sdPoly, sdLine, stitch }, d, along);
    LY[o] = 0; bump[o] = r.h; D[o] = r.h; tint[o] = r.t; ao[o] = r.ao; nx[o] = ny[o] = 0;
  }
}

function finish() {
  const R = Math.max(2, Math.round(W / 133)), A2 = buf().fill(1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i; if (LY[o] < 0) continue; let occ = 0, n = 0;
    for (let a = 0; a < 10; a++) for (let r = 1; r <= 5; r++) { const ii = Math.round(i + Math.cos(a * Math.PI / 5) * r * R), jj = Math.round(j + Math.sin(a * Math.PI / 5) * r * R); if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; const q = jj * W + ii; n++; if (LY[q] < 0) continue; const dz = D[q] - D[o]; if (dz > 0) occ += Math.min(1, dz / (r * R / sx) * .9) * (dz < 9 ? 1 : .3); }
    A2[o] = 1 - .95 * occ / n; }
  const w = W / SSAA, h = H / SSAA, out = Buffer.alloc(w * h * 5);
  const f = [buf(), buf()];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = j * W + i; if (LY[o] < 0) continue; const s = q => LY[q] >= 0; const l = i > 0 && s(o - 1) ? o - 1 : o, r = i < W - 1 && s(o + 1) ? o + 1 : o, t = j > 0 && s(o - W) ? o - W : o, b = j < H - 1 && s(o + W) ? o + W : o;
    const clampv = v => Math.max(-2.2, Math.min(2.2, v)); const a = nx[o] - clampv((bump[r] - bump[l]) / Math.max(1, r - l) * sx), c = ny[o] + clampv((bump[b] - bump[t]) / Math.max(1, (b - t) / W) * sx), q = Math.hypot(a, c, 1); f[0][o] = a / q; f[1][o] = c / q; }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let a = 0, b = 0, c = 0, m = 0, t = 0; for (let y = 0; y < SSAA; y++) for (let x = 0; x < SSAA; x++) { const o = (j * SSAA + y) * W + i * SSAA + x; if (LY[o] < 0) continue; m++; a += f[0][o]; b += f[1][o]; c += ao[o] * A2[o]; t += tint[o]; }
    const o = j * w + i, q = m || 1, by = v => Math.max(0, Math.min(255, Math.round(v))); out[o] = by(127.5 + a / q * 127.5); out[w * h + o] = by(127.5 + b / q * 127.5); out[2 * w * h + o] = m ? by(c / q * 255) : 255; out[3 * w * h + o] = by(m / SSAA / SSAA * 255); out[4 * w * h + o] = by(t / q * 85); }
  fs.writeFileSync(OUT, out);
}
