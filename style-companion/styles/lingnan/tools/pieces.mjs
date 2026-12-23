// 衣物裁片与部件。分色：0 主色，1 辅色，2 浅色（鞋底、纽扣），3 金属。
const S = Math.sin, C = Math.cos;
const mir = p => p.map(([x, y]) => [-x, y]);
export function smooth(p, n = 8, closed = true) { // Catmull-Rom 取样
  const o = [], L = p.length, at = i => closed ? p[(i + L) % L] : p[Math.max(0, Math.min(L - 1, i))];
  for (let i = 0; i < (closed ? L : L - 1); i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  if (!closed) o.push(p[L - 1]); return o;
}
const rrect = (x, y, w, h, r) => { const o = []; for (const [cx, cy, a] of [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]]) for (let k = 0; k <= 6; k++) { const t = (a + k * 15) * Math.PI / 180; o.push([cx + C(t) * r, cy + S(t) * r]); } return o; };
const ell = (cx, cy, rx, ry, n = 36) => Array.from({ length: n }, (_, k) => [cx + rx * C(k / n * 2 * Math.PI), cy + ry * S(k / n * 2 * Math.PI)]);

// —— 上衣通用裁片 ——
function top({ len = 76, chest = 27.5, hem = 28.5, cuff = 0, short = false, sw = 0, drop = 0, detail, open, over, tailHem = 0, view, ...rest }) {
  const body = [[-8.6, 1.2], [-25.5 - drop, -6.2], [-chest, -27], [-hem, -len + 6], ...Array.from({ length: 17 }, (_, k) => { const t = k / 8 - 1; return [t * (hem - .6), -len - tailHem * (1 - Math.abs(t) ** 2.4)]; }), [hem, -len + 6], [chest, -27], [25.5 + drop, -6.2], [8.6, 1.2]];
  const d = drop, sl = short
    ? [[22, -4.6], [25.5 + d, -6.2], [31 + d, -11], [42 + d, -27], [29.5 + sw, -34], [27, -28], [24, -24]]
    : [[22, -4.6], [25.5 + d, -6.2], [31 + d + sw * .5, -13], [53.5 + d + sw, -62.5], [41.5 + d + cuff, -68.5], [26.5, -31 - sw], [24, -24]];
  return {
    polys: [body, sl, mir(sl)], box: [-66, 66, -len - 14, 6], view: view || [-46, 46, 11],
    open: open || ((x, y, front) => (Math.hypot(x / 8.8, (y - 3) / (front ? 9.5 : 3.6)) - 1) * (front ? 8.8 : 3.6)),
    loose: (x, y) => (y < -len + 2.6 && Math.abs(x) < hem + 1) || (!short && Math.abs(x) > 38 && y < -58) || (short && Math.abs(x) > 31 && y < -24) || (Math.abs(x) < 8.4 && y > -4),
    pin: (x, y) => rest.swing ? (Math.abs(x) > 7.6 && Math.abs(x) < 25 && y > .4376 * (8.6 - Math.abs(x)) - 2 ? [x, y, .6] : null) : Math.abs(x) > 7.6 && Math.abs(x) < 20.5 && y > -7 ? [x, 4.5 - Math.abs(x) * .43, .6] : null,
    arm: y => 24 + Math.max(0, Math.min(1, (-y - 6) / 40)) * 6.5 + Math.max(0, -y - 46) * .06, over, detail, ...rest,
  };
}
const slT = (u, v) => (Math.abs(u) - 25.5) * .40 + (v + 6.2) * -.915; // 沿袖长的距离
const button = (r, x, y, T, R = .62, t = 2) => { const q = Math.hypot(x, y); r.h += .24 * (1 - T.step(q - R, .09)) - .12 * (1 - T.step(q - R * .66, .08)); if (q < R) r.t = t; if (q < R * 1.7) r.ao *= .85 + .15 * T.ss(R, R * 1.7, q); };
const armhole = (u, v, r, T, body) => { if (r.arm) r.h += .1 * (1 - T.step(T.sdPoly(body, u, v) - .05)); };
const stand = (t = 0, depth = 1) => ({ under: true, stitch: false, t, poly: [[-8.8, 3.2], [-5, 4.4], [0, 4.8], [5, 4.4], [8.8, 3.2], [8.4, -1], [6.5, -5.6], [0, -7], [-6.5, -5.6], [-8.4, -1]], n: X => [-X * .045, .1], ao: (X, Y, T) => .72 - .34 * depth * T.ss(3.4, -2, Y) });
const leaf = (pts, n, extra = {}) => [1, -1].map(s => ({ poly: smooth(pts.map(([x, y]) => [x * s, y]), 1), n: (X, Y, T) => { const q = n(X * s, Y, T); return [q[0] * s, q[1]]; }, ...extra }));
const shirtCollar = leaf([[.3, -6.2], [1.6, -4.7], [6.2, 2.4], [7.2, 3.5], [8.2, 3.9], [9.2, 3.5], [9.9, 2.4], [10.2, .8], [10, -1.2], [8.9, -6], [7.3, -11.2]], (X, Y, T) => [.24 + .2 * T.ss(3, -1, Y) + .1 * S(Y * .4), .06 + .62 * T.ss(-1.4, 3.4, Y - (X - 6) * .1)]);
const ribs = (a, amp = .16, f = 5.2) => amp * Math.abs(S(a * f));
const knitTex = (u, v, f = 3.6) => .07 * Math.abs(S(u * f + .9 * Math.abs(((v * 1.6) % 2 + 2) % 2 - 1))) + .03 * S(v * 10);

const shirt = top({ swing: .23, gust: .0022, squeeze: .07, fold: .75, bend: .06, tailHem: 6.5, len: 74, crinkle: 1, over: [stand(), ...shirtCollar],
  detail(u, v, r, T) { const au = Math.abs(u);
    if (r.l === 0 && !r.arm) {
      r.h += .16 * (T.step(u + 1.75) - T.step(u - 1.75)) + T.stitch(u + 1.35, v) + T.stitch(u - 1.35, v);
      for (let k = 0; k < 7; k++) button(r, u, v + 9.6 + k * 9.7, T);
      const x = u - 13, y = v + 27, d = Math.max(Math.abs(x) - 5.6, Math.abs(y) - 6.4, -y - 6.4 + Math.max(0, Math.abs(x) - 2) * .42); r.h += .12 * (1 - T.step(d)) + T.stitch(d + .45, x + y) + (d < 0 ? T.stitch(y - 4.2, x) : 0);
      const yk = v + 8.6 + au * .05; if (au > 3) r.h += .08 * T.step(yk) + T.stitch(yk - .4, u); if (v < -68) { const h = T.outline(u, v); r.h += T.stitch(h + .9, u) + .06 * T.step(h + .9); }
    }
    if (r.arm) { armhole(u, v, r, T, shirt.polys[0]); const t = slT(u, v); r.h += .18 * T.step(t - 54.5) + T.stitch(t - 55, au * 2); button(r, au - 47.6, v + 63.5, T, .55); }
  } });
// 首屏那件：同一裁片，褶更深
const hero = { ...shirt, fold: 1.9, squeeze: .24, freq: .36, crinkle: 1.5, bend: .05, phase: 1.1 };
const tee = top({ short: true, len: 70, chest: 28, hem: 28, crinkle: 1.1, view: [-46, 46, 15],
  detail(u, v, r, T) { armhole(u, v, r, T, tee.polys[0]); if (!r.arm) { const n = (Math.hypot(u / 8.8, (v - 3) / (r.l ? 3.6 : 9.5)) - 1) * (r.l ? 3.6 : 8.8); r.h += .15 * (1 - T.step(n - 2)) + (n < 2 ? ribs(Math.atan2(u, v - 3) * 9, .05) : T.stitch(n - 2.5, u * 2)); if (v < -66) r.h += T.stitch(v + 67.8, u); } else { const t = T.sdPoly([[42, -27], [29.5, -34], [30, -35], [43, -28]], Math.abs(u), v); r.h += T.stitch(t - 2, u); } } });
const crew = (extra = {}, opt = {}) => { const k = top({ len: 66, chest: 29, hem: 27.5, sw: 1.5, cuff: 1.5, drop: 1.5, fold: .7, bend: .08, crinkle: .8, g: .012, view: [-46, 46, 13], ...opt,
  detail(u, v, r, T) { armhole(u, v, r, T, k.polys[0]); const t = slT(u, v);
    if (r.arm ? t > 55 : v < -59.5) { r.h += ribs(r.arm ? (Math.abs(u) * .9 + v * .4) : u, .2, 4.4) - .12; } else r.h += knitTex(u, v);
    if (!r.arm && !opt.open) { const n = (Math.hypot(u / 8.8, (v - 3) / (r.l ? 3.6 : 9.5)) - 1) * (r.l ? 3.6 : 8.8); if (n < 2.8) r.h += .3 * (1 - T.step(n - 2.8)) + ribs(Math.atan2(u, v - 3) * 9, .14, 5); }
    extra.detail?.(u, v, r, T); } }); return k; };
const vOpen = (depth, w = 8.6) => (x, y, front) => front ? Math.max(Math.abs(x) - w * Math.max(0, (y + depth) / (depth + 1.2)), -y - depth) : (Math.hypot(x / 8.8, (y - 3) / 3.6) - 1) * 3.6;
const knit = crew();
const cardigan = crew({ detail(u, v, r, T) { if (r.l || r.arm) return; const e = Math.abs(u) - 8.6 * Math.max(0, (v + 30) / 31.2); if (e < 3.2 && (v > -30 ? e < 3.2 : Math.abs(u) < 2)) { const d = v > -30 ? e - 3.2 : Math.abs(u) - 2; r.h += .26 * (1 - T.step(d)) + ribs(v, .1, 4); } for (let k = 0; k < 4; k++) button(r, u, v + 34 + k * 8.4, T, .95); } }, { open: vOpen(30) });
const lapels = (depth, w, t = 0) => [
  ...leaf([[8.4, 3.4], [6.2, 2.4], [.4, -depth + 1.5], [1.2, -depth], [w + 1.4, -20], [w + 3.4, -14.2], [w - .4, -11.6], [10.5, -5]], (X, Y, T) => [.18 + .22 * T.ss(6, 1, X - Math.max(0, (Y + depth) * .2)), .05], { t }),
  ...leaf([[5.4, 4.6], [8.8, 4.2], [11.2, 1.4], [w + 2.6, -8.4], [w - .8, -11.8], [9.6, -5.4]], (X, Y, T) => [.25, .12 + .5 * T.ss(0, 4, Y)], { t, z: .5 }),
];
const flap = (u, v, cx, cy, w, h, r, T) => { const d = Math.max(Math.abs(u - cx) - w, Math.abs(v - cy) - h); r.h += .2 * (1 - T.step(d, .2)) + T.stitch(d + .5, u + v); if (d > 0 && d < 1.6) r.ao *= .8 + .2 * T.ss(0, 1.6, d); };
const blazer = top({ len: 74, chest: 28, hem: 28.5, fold: .55, bend: .12, crinkle: .5, open: vOpen(37), squeeze: .1, over: [stand(1), ...lapels(37, 12)], view: [-46, 46, 12],
  detail(u, v, r, T) { armhole(u, v, r, T, blazer.polys[0]); if (r.l) { r.t = 1; return; } if (!r.arm) { if (v < -36) r.h += .22 * T.step(u + 1.6 + Math.max(0, -v - 58) * .12); button(r, u - .8, v + 39, T, 1.05); button(r, u - .8, v + 49.5, T, 1.05); for (const s of [-1, 1]) { flap(u, v, s * 16.5, -51, 6.6, 2.3, r, T); r.h -= .12 * Math.exp(-((u - s * (13 + (v + 40) * .03)) ** 2) / .03) * (v < -20 ? 1 : 0); } flap(u, v, 15.5, -22, 4.6, .9, r, T); } else for (let k = 0; k < 3; k++) button(r, Math.abs(u) - 48.2 + k * .8, v + 62 - k * 2, T, .5); } });
const coat = top({ len: 104, chest: 29, hem: 34, sw: 1.5, drop: 1, fold: .9, bend: .09, crinkle: .55, squeeze: .16, open: vOpen(30), view: [-52, 52, 13], steps: 420, over: [stand(1), ...lapels(30, 13.5)],
  detail(u, v, r, T) { armhole(u, v, r, T, coat.polys[0]); if (r.l) { r.t = 1; return; } if (!r.arm) { r.h += .24 * T.step(u + 6) - (v > -30 ? .24 * T.step(u + 6) : 0); if (v < -30) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) button(r, u - 1 - s * 4.6, v + 35 + k * 14, T, 1.15); const b = Math.abs(v + 56) - 2.3; if (0 > b - .8) r.h += .45 * (1 - T.step(b, .25)) + T.stitch(b + .5, u); if (b > 0 && b < 2) r.ao *= .74 + .26 * T.ss(0, 2, b); const bk = Math.max(Math.abs(u) - 3, Math.abs(v + 56) - 3.3); if (bk < 0) { r.h += .4; if (bk > -.9) { r.t = 1; r.h += .2; } } for (const s of [-1, 1]) flap(u, v, s * 20, -70, 1.6, 8, r, T); } else { const t = slT(u, v); r.h += .3 * (Math.abs(t - 52) < 1.3 ? 1 : 0); } } });
const jacket = top({ len: 62, chest: 30, hem: 27, sw: 3, cuff: 0, drop: 2.5, fold: .8, bend: .06, crinkle: 1.2, view: [-46, 46, 14], open: (x, y, f) => (Math.hypot(x / 8.8, (y - 3) / (f ? 7 : 3.6)) - 1) * 3.6,
  over: [stand(1), ...leaf([[.5, -4.6], [6.6, 3], [8.2, 4.2], [10.6, 2.6], [11.4, -1], [9.4, -7.4], [2.4, -8.8]], (X, Y, T) => [.2 + .2 * T.ss(3, -2, Y), .08 + .55 * T.ss(-1, 3.6, Y)])],
  detail(u, v, r, T) { armhole(u, v, r, T, jacket.polys[0]); if (r.l) return; const t = slT(u, v); if (r.arm ? t > 55 : v < -56) r.h += ribs(r.arm ? Math.abs(u) + v * .4 : u, .22, 4) - .25; else if (!r.arm) { const z = Math.abs(u); r.h += .2 * (1 - T.step(z - 2.4)) + T.stitch(z - 2, v); if (z < .55) { r.t = 3; r.h += .12 * (S(v * 9 + (u > 0 ? 1.5 : 0)) > 0 ? 1 : 0); } for (const s of [-1, 1]) { const p = T.sdLine([[s * 12, -34], [s * 18, -48]], u, v)[0] - 1; r.h += .16 * (1 - T.step(p)) + T.stitch(p + .3, v); } } } });
const puffer = top({ len: 68, chest: 31, hem: 30, sw: 6, cuff: 2, drop: 3, fold: .4, bend: .2, crinkle: 0, squeeze: .06, view: [-50, 50, 15], open: (x, y, f) => (Math.hypot(x / 9, (y - 3) / (f ? 5 : 3)) - 1) * 3,
  over: [stand(1, .8), ...leaf([[.4, -6.6], [3.4, -1.6], [6.6, 3.4], [8.4, 6.2], [10.8, 5], [11.4, 1.2], [9.4, -3.4], [5, -7.2], [.4, -8.6]], (X, Y, T) => [.3, .1 + .4 * S((Y - X * .55) * .9)], { stitch: false })],
  detail(u, v, r, T) { const t = r.arm ? slT(u, v) : -v * 1 + Math.abs(u) * .05, p = r.arm ? 8.2 : 9.2, k = ((t + 2) % p + p) % p / p, w = Math.min(k, 1 - k) * 2; r.h += 1.9 * Math.sqrt(1 - (1 - w) * (1 - w)) + .9 * (T.noise(u * .28 + Math.floor((t + 2) / p) * 7, v * .12) - .5) * w - .3 * Math.exp(-w * 6) * T.noise(u * 1.1, t * .4); r.ao *= .74 + .26 * T.ss(0, .22, w); armhole(u, v, r, T, puffer.polys[0]); if (!r.arm && r.l === 0) { const z = Math.abs(u); if (z < 1.3) { r.h = 1.1; r.ao = 1; } if (z < .5) { r.t = 3; r.h += .1 * (S(v * 8) > 0 ? 1 : 0); } } } });
const cn = top({ len: 70, chest: 29, hem: 30, sw: 3, cuff: 2, drop: 1.5, fold: .8, bend: .06, crinkle: .7, view: [-46, 46, 13], open: (x, y, f) => (Math.hypot(x / 8.6, (y - 3) / (f ? 7.2 : 3.4)) - 1) * 3.6,
  over: [stand(1), ...leaf([[.35, -5], [5.4, -2.6], [7.8, 1], [8.4, 4.6], [9.8, 3.6], [10, .4], [7.6, -4.6], [.5, -8.4]], () => [.2, .22])],
  detail(u, v, r, T) { armhole(u, v, r, T, cn.polys[0]); if (r.l) return; if (!r.arm) { r.h += .14 * T.step(u + .2, .12); for (let k = 0; k < 5; k++) { const y = v + 12 + k * 11, a = Math.abs(u); for (const q of [-.42, .42]) if (a < 5) { const d = Math.abs(y - q) - .32; if (d < 0) { r.h += .5 * Math.sqrt(1 - (1 + d / .32) ** 2 * .9); r.t = 1; } } const e = Math.hypot(a - 5.4, y); if (e < 1) { r.h += .5 * Math.sqrt(1 - e * e * .9); r.t = 1; } const b = Math.hypot(u, y); if (b < 1.05) { r.h = .9 + .5 * Math.sqrt(1 - b * b * .8); r.t = 1; } } } else { const t = slT(u, v); if (t > 49) { r.h += .16; } r.h += T.stitch(t - 49.4, u); } } });

// —— 下装 ——
const leg = [[0, 0], [20, 0], [26, -24], [25.5, -60], [24, -103], [5.5, -103], [3.2, -60], [1.2, -31], [0, -28]];
const pants = (o, det) => ({ polys: [leg.map(([x, y]) => [x * (y < -40 ? o.w : 1), y]), mir(leg.map(([x, y]) => [x * (y < -40 ? o.w : 1), y]))], box: [-46, 46, -112, 4], view: [-44, 44, 3.5], loose: (x, y) => y < -101.6 || y > -1, pin: (x, y) => y > -1.6 ? [x * .97, y, 1.6] : null, squeeze: .1, fold: .6, freq: .3, bend: .06, crinkle: .7, g: .009, ...o,
  detail(u, v, r, T) { r.arm = false; const au = Math.abs(u); if (v > -3.8) { r.h += .22; for (const x of [-15, -7, 7, 15]) if (Math.abs(u - x) < .6) r.h += .25; } r.h += T.stitch(v + 4.1, u); if (r.l) { r.ao *= .8; return; } if (v > -29) r.h -= .1 * Math.exp(-(u * u) / .03); det(u, v, r, T, au); if (v < -99) r.h += T.stitch(v + 99.6, u); } });
const trousers = pants({ w: 1 }, (u, v, r, T, au) => { r.h += .5 * Math.exp(-((au - 13.5) ** 2) / .5) * T.ss(-5, -20, v); r.h -= .5 * Math.exp(-((au - 11) ** 2) / .06) * T.ss(-13, -4, v); const p = T.sdLine([[15, -4], [21, -20]], au, v)[0]; r.h -= .16 * Math.exp(-p * p / .05); button(r, u, v + 2, T, .8); });
const jeans = pants({ w: .92, crinkle: 1.8 }, (u, v, r, T, au) => { const p = T.sdLine(smooth([[10, -3.8], [12, -9.5], [22, -12]], 6, false), au, v)[0], fly = T.sdLine(smooth([[4, -3.8], [3.6, -16], [0, -22]], 6, false), u, v)[0], seam = T.sdLine([[25.4 * .93, -26], [24 * .92, -100]], au, v)[0]; for (const d of [p, fly - .25, seam - 1]) { const s = T.stitch(d, u + v); r.h += s; if (Math.abs(d) < .22 && s < -.02) r.t = 1; } if (Math.abs(v + 3.4) < .2 || Math.abs(v + 99.6) < .2) r.t = 1; r.h += .02 * S((u + v) * 14); button(r, u, v + 2, T, .85, 3); });
const skirtPoly = [[-16.5, 0], [16.5, 0], [22, -14], [36, -48], [45, -76], [24, -79], [0, -80], [-24, -79], [-45, -76], [-36, -48], [-22, -14]];
const skirt = { polys: [skirtPoly], box: [-50, 50, -86, 4], view: [-42, 42, 9], loose: (x, y) => y < -74 || y > -1, pin: (x, y) => y > -1.6 ? [x, y, 1.6] : null, squeeze: .32, fold: 1.7, freq: .36, bend: .05, crinkle: .35, g: .01, steps: 420,
  detail(u, v, r, T) { r.arm = false; if (v > -4) r.h += .25; r.h += T.stitch(v + 4.3, u); if (v < -70) r.h += T.stitch(T.outline(u, v) + 1.3, u); } };
const dressPoly = [[-7.5, 1.4], [-19, -2.6], [-20.4, -20], [-18.6, -38], [-30, -66], [-41, -106], [-20, -110], [0, -111], [20, -110], [41, -106], [30, -66], [18.6, -38], [20.4, -20], [19, -2.6], [7.5, 1.4]];
const dressSl = [[17, -1.9], [19, -2.6], [26, -7], [33.5, -20], [22.5, -25], [20.2, -17]];
const dress = { polys: [dressPoly, dressSl, mir(dressSl)], box: [-48, 48, -118, 5], view: [-52, 52, 9], arm: y => 19 + Math.max(0, -y - 4) * .2, open: vOpen(17, 7.6), squeeze: .26, fold: 1.5, freq: .38, bend: .05, crinkle: .5, g: .009, steps: 420,
  loose: (x, y) => y < -104 || (Math.abs(x) < 7.4 && y > -4) || (Math.abs(x) > 23 && y < -16), pin: (x, y) => (Math.abs(x) > 6.6 && Math.abs(x) < 18.6 && y > -4) ? [x, 3.2 - Math.abs(x) * .3, .6] : null,
  over: [{ under: true, stitch: false, poly: [[-7.4, 1.4], [0, 2], [7.4, 1.4], [2, -14], [-2, -14]], n: () => [0, .1], ao: () => .5 }],
  detail(u, v, r, T) { armhole(u, v, r, T, dressPoly); if (!r.arm) { const b = Math.abs(v + 38) - 1.7; if (b < 1) r.h += .35 * (1 - T.step(b, .22)); if (b > 0 && b < 1.6) r.ao *= .78 + .22 * T.ss(0, 1.6, b); if (!r.l && v > -36) r.h += .12 * T.step(u - Math.max(0, (v + 17)) * .3); if (v < -100) r.h += T.stitch(T.outline(u, v) + 1.2, u); if (v < -39 && v > -52) r.h -= .3 * Math.abs(S(u * 1.1)) * T.ss(-52, -39, v); } } };

export const CLOTH = { hero, shirt, tee, knit, cardigan, blazer, coat, jacket, puffer, cn, trousers, jeans, skirt, dress };

// —— 鞋（俯视一双）、包、帽、配饰 ——
const both = f => [f(1), f(-1)].flat();
const fx = (s, pts) => pts.map(([x, y]) => [50 + s * (3.5 + x), y]);
const foot = (s, w = 0, toe = 0) => smooth(fx(s, [[15.5, 11 - toe], [24.5 + w * .3 - toe * .5, 15.5], [31.5 + w, 30], [33 + w, 46], [31, 66], [28.6, 84], [27.4, 99], [18, 107.5], [8.4, 99], [7, 84], [5, 66], [2.4 - w * .4, 46], [2.8 - w * .3, 29], [7 + toe * .8, 15.5]]), 8);
const inset = (p, k) => { const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length; return p.map(([x, y]) => [cx + (x - cx) * (1 - k), cy + (y - cy) * (1 - k * .42)]); };
const mouth = (s, y0, y1, w = 1) => smooth(fx(s, [[17.5, y0], [17.5 + 8.2 * w, y0 + 7], [17 + 8.6 * w, (y0 + y1) / 2 + 4], [16.5 + 7 * w, y1 - 4], [17, y1], [17 - 7 * w, y1 - 4], [17.5 - 8.8 * w, (y0 + y1) / 2 + 4], [17.5 - 8.4 * w, y0 + 7]]), 8);
const hollow = (s, y0, y1, w, t = 1) => ({ poly: mouth(s, y0, y1, w), r: 3, h: -4, z: 7, t, detail(X, Y, r, T, d) { r.ao = .42 + .4 * T.ss(-1, -7, d) * T.ss(y0, y1, Y); } });
const grain = (X, Y, r, T, k = .08) => { r.h += k * (T.noise(X * 1.7, Y * 1.7) - .5) + k * .5 * (T.noise(X * 5, Y * 5) - .5); };
const sneaker = both(s => [
  { poly: foot(s, 1), r: 2, h: 3, t: 2, detail(X, Y, r, T, d) { r.h += .3 * S(d * 5); } },
  { poly: inset(foot(s), .13), r: 9, h: 7, z: 2, t: 0, detail(X, Y, r, T, d) { grain(X, Y, r, T, .16); const c = T.sdLine(smooth(fx(s, [[4, 42], [10, 33], [18, 30], [26, 34], [32, 44]]), 6, false), X, Y)[0]; r.h -= .5 * Math.exp(-c * c / .2); if (Y < 32) r.h += .12 * S(X * 3) * S(Y * 3); } },
  { poly: smooth(fx(s, [[8, 88], [11, 103], [18, 105.5], [25, 103], [28, 88], [24, 97], [12, 97]]), 6), r: 2, h: 1, z: 8, t: 1 },
  hollow(s, 66, 98, 1.05),
  { poly: smooth(fx(s, [[11, 39], [18, 37], [25, 39], [26, 66], [24, 77], [18, 79], [12, 77], [10, 66]]), 6), r: 4, h: 2.2, z: 7, t: 1 },
  ...[0, 1, 2, 3, 4].map(k => ({ tube: smooth(fx(s, [[8.4, 43 + k * 6.2], [14, 42 + k * 6.2], [22, 45 + k * 6.2], [28, 43.4 + k * 6.2]]), 5, false), w: 1.25, r: 1.25, h: 1.6, z: 9.4, t: 2, detail(X, Y, r, T, d, a) { r.h += .2 * S(a * 5); } })),
]);
const loafer = both(s => [
  { poly: foot(s, 0), r: 1.4, h: 1.5, t: 1 },
  { poly: inset(foot(s), .06), r: 10, h: 8, z: 1, detail(X, Y, r, T) { grain(X, Y, r, T, .05); const a = T.sdLine(smooth(fx(s, [[7, 60], [6.5, 40], [11, 29], [18, 25.5], [25, 29], [29.5, 40], [29, 60]]), 6, false), X, Y)[0]; r.h += .9 * Math.exp(-a * a / .5) * (1 + .3 * S((X + Y) * 4)) - .5 * Math.exp(-((a - 1.4) ** 2) / .2); } },
  hollow(s, 56, 101, 1.02),
  { poly: smooth(fx(s, [[2.6, 50], [12, 46.5], [24, 46.5], [33.4, 50], [32.6, 58.5], [24, 55.5], [12, 55.5], [3.4, 58.5]]), 5), r: 2, h: 1.4, z: 8.4, detail(X, Y, r, T, d) { const u = (X - 50) * s - 3.5 - 18; if (Math.abs(u) < 4.6 && Math.abs(Y - 51) < .9) { r.h -= 1.2; r.ao = .5; } r.h += T.stitch(d + .8, X) * 3; } },
]);
const derby = both(s => [
  { poly: foot(s, 0, 2), r: 1.4, h: 1.5, t: 1 },
  { poly: inset(foot(s, 0, 2), .06), r: 10, h: 8, z: 1, detail(X, Y, r, T) { grain(X, Y, r, T, .04); const u = (X - 50) * s - 21.5, c = Y - 31 - u * u * .012; r.h += .25 * T.ss(-.2, .2, c) - .3 * Math.exp(-((c - .7) ** 2) / .06) * (S(X * 5) > 0 ? 1 : 0); } },
  hollow(s, 68, 101, .98),
  ...[-1, 1].map(q => ({ poly: smooth(fx(s, [[18 + q * 1.1, 45], [18 + q * 9, 49], [18 + q * 13.4, 66], [18 + q * 13, 82], [18 + q * 9.4, 73], [18 + q * 1.4, 69]]), 5), r: 2.4, h: 1.3, z: 8, detail(X, Y, r, T, d) { r.h += T.stitch(d + .9, X + Y) * 3; } })),
  ...[0, 1, 2, 3].map(k => ({ tube: fx(s, [[12.6, 50 + k * 5], [23.4, 50 + k * 5]]), w: .8, r: .8, h: 1, z: 9.6, t: 1 })),
]);
const heel = both(s => [
  { poly: smooth(fx(s, [[16, 9], [21, 15], [30, 34], [31, 54], [27, 76], [26.5, 96], [18, 106], [10, 96], [9.5, 76], [5, 54], [5.5, 34], [12, 15]]), 8), r: 1, h: 1, t: 1 },
  { poly: smooth(fx(s, [[16, 10.5], [20.4, 16.5], [29, 35], [29.8, 54], [25.8, 76], [25.4, 95], [18, 104.6], [11.2, 95], [10.6, 76], [6.2, 54], [6.8, 35], [12.6, 16.5]]), 8), r: 8, h: 7, z: 1, detail(X, Y, r, T) { r.h += .04 * (T.noise(X * 1.2, Y * 1.2) - .5); } },
  { poly: smooth(fx(s, [[17.6, 36], [25.6, 45], [25, 62], [23, 78], [22.6, 93], [18, 101], [13.6, 93], [13.4, 78], [11, 62], [10, 45]]), 8), r: 3, h: -4, z: 6.6, t: 1, detail(X, Y, r, T, d) { r.ao = .5 + .4 * T.ss(-1, -6, d); } },
  { tube: smooth(fx(s, [[5.6, 64], [12, 60.5], [23, 60.5], [30.4, 64]]), 6, false), w: 1.7, r: 1.7, h: 1.6, z: 7.4 },
  { poly: fx(s, [[27, 60], [30.6, 60.6], [30.4, 65.6], [26.8, 65]]), r: .8, h: 1.2, z: 8.6, t: 3 },
]);
const handle = (x0, x1, y0, top, w, z, t = 0) => ({ tube: smooth([[x0, y0], [x0 + 1, (y0 + top) / 2], [x0 + (x1 - x0) * .22, top + 2], [50, top], [x1 - (x1 - x0) * .22, top + 2], [x1 - 1, (y0 + top) / 2], [x1, y0]], 10, false), w, r: w, h: w * .8, z, t });
const seam = (X, Y, r, T, p, k = 1) => { const [d, a] = T.sdLine(p, X, Y); r.h += k * T.stitch(d, a) * 5; };
const tote = [
  handle(31, 69, 52, 8, 1.7, -1), { poly: smooth([[11.5, 46.6], [30, 46], [50, 45.8], [70, 46], [88.5, 46.6], [87.6, 60], [86, 88], [84.4, 108], [80, 116.4], [50, 118], [20, 116.4], [15.6, 108], [14, 88], [12.4, 60]], 8), r: 7, h: 6, detail(X, Y, r, T, d) { grain(X, Y, r, T, .16); r.h += 1.7 * (T.noise(X * .06 + Y * .03, Y * .05 + 3) - .5) + T.stitch(d + 1.6, X + Y) * 5; const e = Math.abs(Y - 52.5) < .2 ? -.4 : 0; r.h += e; } },
  handle(31, 69, 62, 13, 1.7, 6.4), ...[31, 69].map(x => ({ poly: rrect(x - 3, 56, 6, 12, 1), r: 1, h: 1.2, z: 6.2, detail(X, Y, r, T, d) { r.h += T.stitch(d + .9, X + Y) * 6; } })),
];
const saddle = [
  { tube: smooth([[19, 66], [10, 40], [20, 16], [50, 8], [80, 16], [90, 40], [81, 66]], 10, false), w: 1.7, r: 1.7, h: 1.6, z: 0 },
  { poly: smooth([[17, 62], [83, 62], [87, 90], [80, 112], [50, 117], [20, 112], [13, 90]], 8), r: 9, h: 9, detail(X, Y, r, T) { grain(X, Y, r, T, .1); } },
  { poly: smooth([[15, 60], [50, 58], [85, 60], [87, 78], [80, 95], [62, 101], [50, 102], [38, 101], [20, 95], [13, 78]], 8), r: 6, h: 3.2, z: 7, detail(X, Y, r, T, d) { grain(X, Y, r, T, .1); r.h += T.stitch(d + 1.8, X + Y) * 6; } },
  ...[19, 81].map(x => ({ poly: ell(x, 64, 3, 3), r: 1.4, h: 1.6, z: 9.6, t: 3 })),
  { poly: rrect(45, 92, 10, 14, 2), r: 1.6, h: 1.6, z: 10, t: 3 }, { poly: rrect(47.6, 95, 4.8, 8, 1), r: .8, h: -1.4, z: 11, t: 3 },
];
// 长肩带松松绕一圈摊开，分两段，交叉处一上一下
const web = (z, p) => ({ tube: smooth(p, 10, false), w: 2.1, r: 1, h: 1.3, z, t: 1, detail(X, Y, r, T, d) { r.h += T.stitch(d + .7, X + Y) * 5; } });
const messenger = [
  web(0, [[13, 74], [4, 56], [5, 32], [20, 12], [44, 5], [66, 13], [71, 31], [58, 45], [40, 43], [32, 30], [42, 19]]),
  web(1.1, [[40, 43], [32, 30], [42, 19], [64, 18], [86, 30], [96, 52], [87, 74]]),
  { poly: rrect(83, 26, 8.4, 9, 1.2), r: 1, h: 1.2, z: 1.6, t: 3 },
  { poly: smooth([[12, 68], [50, 67.4], [88, 68], [89, 90], [87.4, 113], [84, 116], [50, 117], [16, 116], [12.6, 113], [11, 90]], 5), r: 4, h: 5, detail(X, Y, r, T, d) { grain(X, Y, r, T, .12); r.h += T.stitch(d + 1.5, X + Y) * 5; } },
  { poly: [[10.5, 67], [13, 65], [87, 65], [89.5, 67], [90, 96], [87, 99], [13, 99], [10, 96]], r: 2.4, h: 2.6, z: 4.6, detail(X, Y, r, T, d) { grain(X, Y, r, T, .14); r.h += T.stitch(d + 1.5, X + Y) * 6 + .8 * (T.noise(X * .05, Y * .07) - .5); } },
  ...[30, 70].flatMap(x => [{ poly: rrect(x - 3, 82, 6, 27, 1), r: 1, h: 1.2, z: 7, t: 1 }, { poly: rrect(x - 4.4, 99, 8.8, 6.6, 1), cut: rrect(x - 2.6, 100.8, 5.2, 3, .4), r: .9, h: 1.3, z: 8, t: 3 }]),
];
const backpack = [
  { tube: smooth([[42, 14], [43, 6], [50, 4], [57, 6], [58, 14]], 8, false), w: 1.8, r: 1.8, h: 1.8, t: 1 },
  { tube: smooth([[20, 40], [8, 60], [9, 92], [20, 108]], 8, false), w: 3.2, r: 2.4, h: 2, t: 1 }, { tube: smooth([[80, 40], [92, 60], [91, 92], [80, 108]], 8, false), w: 3.2, r: 2.4, h: 2, t: 1 },
  { poly: smooth([[20, 40], [26, 18], [50, 11], [74, 18], [80, 40], [82, 80], [80, 112], [50, 118], [20, 112], [18, 80]], 8), r: 12, h: 11, detail(X, Y, r, T) { grain(X, Y, r, T, .14); r.h += 2 * (T.noise(X * .07, Y * .05) - .5); const z = T.sdLine(smooth([[19, 62], [23, 36], [35, 23], [50, 20], [65, 23], [77, 36], [81, 62]], 8, false), X, Y)[0]; if (z < 1) { r.h += .7; if (z < .45) r.t = 3; } } },
  { poly: smooth([[26, 68], [50, 65], [74, 68], [77, 90], [73, 109], [50, 112], [27, 109], [23, 90]], 8), r: 7, h: 5, z: 9, detail(X, Y, r, T, d) { grain(X, Y, r, T, .14); const z = Math.abs(Y - 74 - ((X - 50) ** 2) * .002); if (z < 1 && Math.abs(X - 50) < 22) { r.h += .6; if (z < .45) r.t = 3; } r.h += T.stitch(d + 1.4, X + Y) * 5; } },
  { poly: rrect(43, 45, 14, 9, 1.4), r: 1, h: 1, z: 11, t: 1 },
];
const handbag = [
  handle(30, 70, 56, 14, 2.1, 2), { poly: smooth([[17, 54], [50, 53.6], [83, 54], [87, 80], [89, 106], [85, 114], [50, 116], [15, 114], [11, 106], [13, 80]], 8), r: 6, h: 7, detail(X, Y, r, T, d) { grain(X, Y, r, T, .08); r.h += T.stitch(d + 1.6, X + Y) * 6; } },
  { poly: smooth([[17, 53], [50, 52.4], [83, 53], [85, 68], [70, 80], [50, 83], [30, 80], [15, 68]], 10), r: 4, h: 2.4, z: 6.4, detail(X, Y, r, T, d) { grain(X, Y, r, T, .08); r.h += T.stitch(d + 1.6, X + Y) * 6; } },
  { poly: ell(50, 80, 4.4, 4.4), r: 2.2, h: 2.2, z: 9, t: 3 }, ...[30, 70].map(x => ({ poly: rrect(x - 3, 53, 6, 8, 2), r: 1.4, h: 1.4, z: 8, t: 3 })),
];
const beanie = [
  { poly: smooth([[17, 84], [18, 54], [30, 31], [50, 24], [70, 31], [82, 54], [83, 84]], 8), r: 22, h: 17, detail(X, Y, r) { const a = (X - 50) / (Math.max(.25, Math.sqrt(Math.max(0, 1 - ((84 - Y) / 62) ** 2)))); r.h += 1.1 * Math.abs(S(a * .62)); } },
  { poly: smooth([[15, 77], [32, 74.6], [50, 74], [68, 74.6], [85, 77], [87.6, 90], [85, 102], [68, 105], [50, 106], [32, 105], [15, 102], [12.4, 90]], 8), r: 8, h: 7, z: 14, detail(X, Y, r) { r.h += 1.3 * Math.abs(S((X - 50) * .62)); } },
];
const bucket = [
  { poly: smooth([[6, 84], [24, 66], [50, 62], [76, 66], [94, 84], [88, 100], [50, 108], [12, 100]], 8), r: 8, h: 5, detail(X, Y, r, T) { for (let k = 1; k < 6; k++) { const q = Math.hypot((X - 50) / 1.35, (Y - 66) * 1.05) - 22 - k * 3.6; r.h += T.stitch(q, X) * 6; } r.ao = .7 + .3 * T.ss(76, 92, Y); } },
  { poly: smooth([[24, 72], [28, 42], [36, 31], [50, 28], [64, 31], [72, 42], [76, 72], [50, 81]], 8), r: 14, h: 13, z: 4, detail(X, Y, r, T) { grain(X, Y, r, T, .14); const q = T.sdLine(smooth([[28, 42], [50, 38], [72, 42]], 8, false), X, Y)[0]; r.h -= .6 * Math.exp(-q * q / .16); r.h += 1.2 * (T.noise(X * .1, Y * .1) - .5); } },
];
const scarfT = (X, Y, r, T) => { r.h += .28 * S(X * 2.6) * S(Y * 2.6) + 1.6 * (T.noise(X * .12, Y * .035) - .5); };
const fringe = (x0, x1, y, s) => Array.from({ length: 9 }, (_, k) => ({ tube: [[x0 + (x1 - x0) * k / 8, y], [x0 + (x1 - x0) * k / 8 + s * S(k * 2.1), y + 11]], w: .95, r: .9, h: .9, z: 1 }));
const scarf = [
  ...fringe(24, 45, 106, 1), ...fringe(56, 76, 94, 1.2),
  { poly: smooth([[54, 40], [76, 38], [79, 66], [78, 96], [54, 96], [55, 66]], 5), r: 6, h: 5, detail: scarfT },
  { poly: smooth([[26, 40], [48, 42], [47, 74], [47, 108], [22, 108], [24, 74]], 5), r: 6, h: 5.4, z: 1.5, detail: scarfT },
  { poly: smooth([[20, 34], [30, 18], [50, 13], [70, 18], [80, 34], [77, 48], [62, 56], [50, 58], [38, 56], [23, 48]], 8), r: 9, h: 8, z: 4, cut: smooth([[36, 27], [50, 23], [64, 27], [60, 35], [50, 38], [40, 35]], 6), detail(X, Y, r, T) { scarfT(X, Y, r, T); r.h += 2 * S(Math.hypot(X - 50, (Y - 28) * 1.3) * .5); } },
];
const chain = smooth([[34, 16], [24, 40], [28, 66], [40, 84], [50, 91], [60, 84], [72, 66], [76, 40], [66, 16], [50, 9]], 10);
const necklace = [{ tube: [...chain, chain[0]], w: 1.25, r: 1.25, h: 1.5, t: 3, detail(X, Y, r, T, d, a) { r.h += .8 * Math.abs(S(a * 1.4)); } }, { poly: ell(50, 100, 7.5, 8.5), r: 6, h: 6, z: .6, t: 2 }, { poly: ell(50, 91.5, 2, 2), r: 1, h: 1.4, z: 3, t: 3 }];
const belt = [
  { tube: smooth([[50, 34], [74, 40], [82, 62], [72, 84], [50, 90], [28, 84], [18, 62], [27, 42], [46, 35]], 10, false), w: 5, r: 1.4, h: 2, detail(X, Y, r, T, d) { r.h += T.stitch(d + 1.3, X + Y) * 6; } },
  { poly: rrect(42, 25, 17, 19, 2.5), cut: rrect(45.6, 28.6, 9.8, 11.8, 1.2), r: 1.6, h: 2, z: 2.4, t: 3 }, { tube: [[45, 34.5], [57.5, 34.5]], w: .9, r: .9, h: 1, z: 4, t: 3 },
  ...[0, 1, 2].map(k => ({ poly: ell(66 + k * 4.6, 37.4 + k * k * 1.2 + k * 1.2, .9, .9), r: .5, h: -.6, z: 1.6, t: 1 })),
];
const watch = [
  { poly: rrect(40.8, 4, 18.4, 40, 2.4), r: 1.6, h: 2, detail(X, Y, r, T, d) { r.h += T.stitch(d + 1.6, Y) * 6; } }, { poly: [[40, 84], [60, 84], [58.8, 114], [57, 118], [54, 120.4], [50, 121.4], [46, 120.4], [43, 118], [41.2, 114]], r: 1.6, h: 2, detail(X, Y, r, T, d) { r.h += T.stitch(d + 1.6, Y) * 6; if (Math.abs(X - 50) < .9 && ((Y - 92) % 6 + 6) % 6 < 2 && Y > 90) { r.h -= 1; r.t = 1; } } },
  { poly: rrect(74, 58, 5, 7, 1.5), r: 1.4, h: 1.4, z: 1, t: 3 }, { poly: ell(50, 62, 26, 26, 60), r: 3, h: 4, z: 1, t: 3 },
  { poly: ell(50, 62, 22, 22, 60), r: .8, h: -.6, z: 5, t: 2, detail(X, Y, r) { const a = Math.atan2(Y - 62, X - 50), q = Math.hypot(X - 50, Y - 62); if (q > 17 && q < 20 && Math.abs(S(a * 6)) < .12) r.t = 3; } },
  { tube: [[50, 62], [50, 47]], w: .7, r: .7, h: .5, z: 5, t: 1 }, { tube: [[50, 62], [60, 67]], w: .8, r: .8, h: .5, z: 5, t: 1 },
];
const comb = [
  { poly: smooth([[12, 40], [30, 33], [50, 31], [70, 33], [88, 40], [89, 52], [86, 62], [14, 62], [11, 52]], 8), r: 5, h: 5, detail(X, Y, r, T, d) { r.h += .5 * Math.exp(-((d + 4) ** 2) / .3); } },
  ...Array.from({ length: 17 }, (_, k) => ({ tube: [[15.5 + k * 4.3, 58], [15.5 + k * 4.3, 92 - Math.abs(k - 8) * .5]], w: k % 16 ? 1.15 : 2.4, r: 1.6, h: 2.6, z: .4 })),
];
const mirror = [
  { poly: rrect(45, 74, 10, 44, 5), r: 5, h: 5 }, { poly: ell(50, 45, 33, 36, 60), r: 5, h: 6 }, { poly: ell(50, 45, 27, 30, 60), r: 2, h: -2, z: 5, t: 2, detail(X, Y, r, T) { const q = (X - 50) * .7 + (Y - 45) * .7; r.h += .5 * T.step(q - 4, .3) - .5 * T.step(q - 11, .3) + .4 * T.step(q - 13, .3) - .4 * T.step(q - 15, .3); } }, { poly: ell(50, 112, 1.8, 1.8), r: 1, h: -1.6, z: 4, t: 1 },
];
export const RELIEF = { comb, mirror, sneaker, loafer, derby, heel, tote, saddle, messenger, backpack, handbag, beanie, bucket, scarf, necklace, belt, watch };
