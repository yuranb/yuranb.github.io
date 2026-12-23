// 满洲窗：八格彩色玻璃围着中间一格。首屏投光、填资料的窗、衣服上的光都用这一张图案。
// 每格是切角八边形，四角补三角，铅条描边；玻璃上蚀刻木棉花。
const RED = '#d5311c', AMB = '#f5a81a', BLU = '#1f56c0', GRN = '#17895a', VIO = '#7a3a9c', SKY = '#4fa9dd', ROS = '#e4668a', CLR = '#f4f1dc', ORG = '#ee6b1e', TEA = '#0f7f86';

// 每种场合一副玻璃，顺序：左上 上 右上 左 右 左下 下 右下
export const GLASS = {
  daily: [GRN, AMB, SKY, AMB, GRN, BLU, CLR, ORG],
  commute: [BLU, CLR, TEA, SKY, BLU, AMB, BLU, CLR],
  travel: [ORG, SKY, AMB, GRN, SKY, AMB, GRN, BLU],
  newyear: [RED, AMB, RED, ORG, RED, AMB, RED, ROS],
  date: [VIO, ROS, AMB, ROS, VIO, BLU, ROS, ORG],
  wedding: [ROS, AMB, VIO, AMB, ROS, CLR, GRN, AMB],
  interview: [BLU, SKY, BLU, CLR, TEA, BLU, AMB, SKY],
  other: [RED, AMB, BLU, GRN, VIO, SKY, ORG, GRN],
};
export const WINDOW = [0, .27, .73, 1]; // 三行三列的分割线
const CELLS = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
export const cellRect = i => { const [c, r] = i === 8 ? [1, 1] : CELLS[i]; return [WINDOW[c], WINDOW[r], WINDOW[c + 1] - WINDOW[c], WINDOW[r + 1] - WINDOW[r]]; };

export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

function kapok(g, x, y, r, rot = 0) {
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = rot + k * Math.PI * 2 / 5, p = (d, t) => [x + Math.cos(a + t) * r * d, y + Math.sin(a + t) * r * d];
    g.moveTo(...p(.2, 0)); g.bezierCurveTo(...p(.55, -.62), ...p(1, -.42), ...p(1, -.02)); g.bezierCurveTo(...p(1, .42), ...p(.55, .62), ...p(.2, 0));
    g.moveTo(...p(.34, 0)); g.lineTo(...p(.74, 0));
  }
  g.moveTo(x + r * .13, y); g.arc(x, y, r * .13, 0, 7);
}
const octagon = (x, y, w, h, c) => [[x + c, y], [x + w - c, y], [x + w, y + c], [x + w, y + h - c], [x + w - c, y + h], [x + c, y + h], [x, y + h - c], [x, y + c]];
const path = (g, p) => { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); g.closePath(); };

// lit：每格 0..1；mode 'light' 画透过来的光（铅条全黑），'glass' 画窗本身
export function drawWindow(g, S, colors, { lit = null, mode = 'light', active = -1 } = {}) {
  const lead = S * (mode === 'light' ? .013 : .011), frame = S * .02, dark = mode === 'light' ? '#000000' : '#1c2a26';
  g.clearRect(0, 0, S, S); g.fillStyle = mode === 'light' ? '#000' : '#0c1210'; g.fillRect(0, 0, S, S);
  g.lineJoin = 'miter';
  for (let i = 0; i < 9; i++) {
    const L = lit ? lit[i] ?? 0 : 1, centre = i === 8; let [x, y, w, h] = cellRect(i).map(v => v * S);
    const e = lead * .5, m = (v, edge) => v <= 0 || v >= S - 1 ? frame : e;
    const l = m(x), t = m(y), r = m(x + w), b = m(y + h); x += l; y += t; w -= l + r; h -= t + b;
    const cut = Math.min(w, h) * (centre ? .16 : .24), base = centre ? '#fbf5df' : colors[i], other = centre ? colors[(i * 3 + 1) % 8] : colors[(i + 3) % 8];
    const tone = (c, k) => mode === 'light' ? mix('#000000', c, k) : mix(dark, c, k);
    g.fillStyle = tone(other, L); g.fillRect(x, y, w, h);
    path(g, octagon(x, y, w, h, cut));
    if (mode === 'glass' && !centre) { const q = g.createLinearGradient(x, y, x + w * .4, y + h); q.addColorStop(0, tone(mix(base, '#ffffff', .2), L)); q.addColorStop(.55, tone(base, L)); q.addColorStop(1, tone(mix(base, '#000000', .22), L)); g.fillStyle = q; } else g.fillStyle = tone(base, centre && mode === 'glass' ? .0 + L * .96 : L);
    g.fill(); g.strokeStyle = mode === 'light' ? '#000' : '#0c1210'; g.lineWidth = lead * .62; g.stroke();
    // 蚀刻
    g.save(); path(g, octagon(x, y, w, h, cut)); g.clip();
    g.strokeStyle = centre ? (mode === 'light' ? '#e9b968' : 'rgba(90,110,90,.28)') : mode === 'light' ? mix(base, '#ffffff', .5) : `rgba(255,255,255,${.10 + .12 * L})`; g.lineWidth = S * (mode === 'light' ? .005 : .0032);
    if (centre) { if (mode === 'light') { kapok(g, x + w / 2, y + h / 2, w * .3, -1.57); g.stroke(); } }
    else if (mode === 'light') { kapok(g, x + w / 2, y + h / 2, Math.min(w, h) * .33, i); g.stroke(); }
    else { kapok(g, x + w / 2, y + h / 2, Math.min(w, h) * .44, i % 2 ? -1.57 : 1.57); g.stroke(); }
    path(g, octagon(x + cut * .2, y + cut * .2, w - cut * .4, h - cut * .4, cut * .9)); g.stroke();
    g.restore();
    if (active === i) { path(g, octagon(x + S * .006, y + S * .006, w - S * .012, h - S * .012, cut)); g.strokeStyle = '#ffd45c'; g.lineWidth = S * .008; g.stroke(); }
  }
  if (mode === 'light') { g.strokeStyle = '#000'; g.lineWidth = frame; g.strokeRect(frame / 2, frame / 2, S - frame, S - frame); }
}

// 给 CPU 打光用的小图：缩小后自然变柔
const cache = new Map(), M = 256; export { M as MAP };
export function lightMap(colors, lit) {
  const key = colors.join() + (lit || ''); if (cache.has(key)) return cache.get(key);
  const a = document.createElement('canvas'); a.width = a.height = 1024; drawWindow(a.getContext('2d'), 1024, colors, { lit });
  const b = document.createElement('canvas'); b.width = b.height = M; const g = b.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, M, M);
  const d = g.getImageData(0, 0, M, M).data, f = new Float32Array(M * M * 3); for (let i = 0; i < M * M; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = (d[i * 4 + k] / 255) ** 2;
  if (cache.size > 40) cache.clear(); cache.set(key, f); return f;
}
