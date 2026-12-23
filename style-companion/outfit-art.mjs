// 平铺搭配图与一页形象卡片。只依赖 outfit-library.mjs 的数据，不请求任何外部资源。
// 画法约定：
// - 每一款按真实尺寸画（u = 每厘米多少个绘图单位），外套、上衣、鞋、包之间的比例因此可信；
// - 光从左上方来，所有裁片都用同一套明暗（panel），线宽按最终图面换算，放大缩小都一致；
// - 衣服以 x=0 为前中线，y=0 为肩颈点，左右裁片用 mir 镜像路径数据，不镜像光线。
import { COLORS, GARMENTS, lookColors, lookItems, lookProblem } from './outfit-library.mjs';
import { CARD_DETAIL, CARD_FIELDS } from './service-content.mjs';
import { textOnColor } from './color-contrast.mjs';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
const n = (value) => Math.round(value * 100) / 100;

/* ---------- 颜色：在 OKLab 里只动明度，颜色不发脏 ---------- */

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function toLab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function toHex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => Math.round(255 * Math.min(1, Math.max(0, toGamma(Math.max(0, v))))).toString(16).padStart(2, '0')).join('');
}
function palette(hex) {
  const [L, a, b] = toLab(hex);
  const at = (light, chroma = 1) => toHex([Math.min(0.995, Math.max(0.06, light)), a * chroma, b * chroma]);
  const pale = L > 0.8;
  const dark = L < 0.42;
  return {
    hex, L, pale, dark, warm: a + b * 1.4 > 0.02,
    base: hex,
    hi: at(L + (dark ? 0.17 : pale ? 0.05 : 0.12), 0.85),
    lo: at(L - (dark ? 0.12 : pale ? 0.22 : 0.2), 1.05),
    deep: at(L - (dark ? 0.16 : pale ? 0.34 : 0.3)),
    under: at(L - (dark ? 0.08 : pale ? 0.12 : 0.13)),
    // 外轮廓永远比衣身深；深色衣服里面的缝线反过来用浅一档。
    edge: at(dark ? L * 0.55 : pale ? L - 0.42 : L - 0.27, 0.9),
    seam: at(dark ? L + 0.2 : pale ? L - 0.3 : L - 0.2),
    hiO: dark ? 0.62 : pale ? 0.95 : 0.6,
    loO: dark ? 0.85 : pale ? 0.5 : 0.6,
  };
}

/* ---------- 路径工具：路径里只用 M L C Q Z 和 "x,y" 绝对坐标 ---------- */

const PAIR = /(-?[\d.]+),(-?[\d.]+)/g;
const mir = (d) => d.replace(PAIR, (_, x, y) => `${-x},${y}`);
const mirF = (folds) => folds.map(([a, b, c, d, e, f, ...rest]) => [-a, b, -c, d, -e, f, ...rest]);
// 半边轮廓（上中点到下中点，画右半边）合成左右对称的整片。
function sym(half) {
  const steps = [...half.matchAll(/([MLCQ])([^MLCQZ]*)/g)].map(([, cmd, body]) => ({ cmd, pts: [...body.matchAll(PAIR)].map((m) => [+m[1], +m[2]]) }));
  const flip = ([x, y]) => `${n(-x)},${n(y)}`;
  let out = half;
  for (let i = steps.length - 1; i > 0; i -= 1) {
    const from = steps[i - 1].pts.at(-1);
    out += ` ${steps[i].cmd}${[...steps[i].pts.slice(0, -1).reverse(), from].map(flip).join(' ')}`;
  }
  return `${out} Z`;
}
// 两头尖、中间宽的褶。
function lens([x0, y0, cx, cy, x1, y1, w]) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / len) * w;
  const ny = ((x1 - x0) / len) * w;
  return `M${n(x0)},${n(y0)} Q${n(cx + nx)},${n(cy + ny)} ${n(x1)},${n(y1)} Q${n(cx - nx)},${n(cy - ny)} ${n(x0)},${n(y0)} Z`;
}

/* ---------- 画笔 ---------- */

const METAL = {
  gold: ['#fbeec4', '#c99f4f', '#8c6527', '#ecd08a', '#a87d38'],
  silver: ['#ffffff', '#b4b9be', '#73797f', '#e6e9eb', '#969ca2'],
  dark: ['#8b8d90', '#4a4c50', '#1f2023', '#6c6e72', '#2c2d30'],
};

function kit(doc, hex, k, u, box) {
  const c = palette(hex);
  const f = u / 4;
  const w = (size) => n(size / k);
  // 滤镜范围用图形坐标写死，细长的裁片也不会被切掉影子。
  const pad = 16 * f;
  const area = `x="${n(box[0] - pad)}" y="${n(box[1] - pad)}" width="${n(box[2] - box[0] + pad * 2)}" height="${n(box[3] - box[1] + pad * 2)}"`;
  const def = (key, make) => {
    if (!doc.ids.has(key)) {
      const id = `${doc.uid}-${doc.ids.size}`;
      doc.ids.set(key, id);
      doc.defs.push(make(id));
    }
    return doc.ids.get(key);
  };
  const blur = (s) => `url(#${def(`blur${n(s * f)}/${box}`, (id) => `<filter id="${id}" filterUnits="userSpaceOnUse" ${area} color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${n(s * f)}"/></filter>`)})`;
  const tile = (key, tw, th, body, extra = '') => `url(#${def(key, (id) => `<pattern id="${id}" width="${tw}" height="${th}" patternUnits="userSpaceOnUse"${extra}>${body}</pattern>`)})`;
  const T = {
    c, w, f, k,
    pal: palette,
    // 罗纹、针织、斜纹、呢料四种面料质感。
    rib: (p, turn = 0, pal = c, o = 0.5) => tile(`rib${p}/${turn}/${pal.hex}/${o}`, p, p * 4,
      `<rect width="${n(p * 0.42)}" height="${p * 4}" fill="${pal.dark ? pal.deep : pal.lo}" opacity="${o}"/><rect x="${n(p * 0.58)}" width="${n(p * 0.24)}" height="${p * 4}" fill="${pal.hi}" opacity="${o}"/>`,
      turn ? ` patternTransform="rotate(${turn})"` : ''),
    knit: (p, turn = 0, o = 0.42) => tile(`knit${p}/${turn}/${hex}/${o}`, p, n(p * 0.8),
      `<path d="M0,0 L${p / 2},${n(p * 0.55)} L${p},0" fill="none" stroke="${c.dark ? c.seam : c.lo}" stroke-width="${n(p * 0.2)}" opacity="${o}"/>`,
      turn ? ` patternTransform="rotate(${turn})"` : ''),
    twill: (p = 2.6, o = 0.3) => tile(`twill${p}/${hex}/${o}`, p, p,
      `<rect width="${n(p * 0.45)}" height="${p}" fill="${c.dark ? c.seam : c.hi}" opacity="${o}"/>`, ' patternTransform="rotate(32)"'),
    wool: () => tile(`wool/${hex}`, 17, 17, [[2, 2, 3, 1], [8, 1, -2, 3], [13, 4, 3, 1], [4, 8, -3, 1], [10, 9, 3, -1], [15, 11, -1, 3], [2, 14, 3, 1], [8, 14, 2, -1]]
      .map(([x, y, dx, dy], i) => `<path d="M${x},${y} l${dx},${dy}" stroke="${i % 2 ? c.hi : c.lo}" stroke-width=".55" opacity="${c.dark ? 0.26 : 0.3}"/>`).join('')),
    ball: () => `url(#${def(`ball/${hex}`, (id) => `<radialGradient id="${id}" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="${c.hi}"/><stop offset=".5" stop-color="${c.base}"/><stop offset="1" stop-color="${c.lo}"/></radialGradient>`)})`,
    metal: (kind, turn = 25) => `url(#${def(`metal${kind}${turn}`, (id) => `<linearGradient id="${id}" gradientTransform="rotate(${turn} .5 .5)">${METAL[kind].map((color, i) => `<stop offset="${i * 25}%" stop-color="${color}"/>`).join('')}</linearGradient>`)})`,
    // 一块裁片：底色、面料、体积明暗、褶、外轮廓，cast 是它落在下面一层上的影子。
    p(d, { pal = c, fill = pal.base, tex = [], folds = [], creases = [], rim = 13, power = 1, cast = 0.22, line = 1, extra = '' } = {}) {
      const id = def(`clip${doc.ids.size}`, (key) => `<clipPath id="${key}"><path d="${d}"/></clipPath>`);
      const r = rim * f;
      const pair = (list, o) => list.map((fold) => {
        const shift = fold[6] * 0.9;
        return `<path d="${lens(fold)}" fill="${pal.lo}" opacity="${n(o * pal.loO * (fold[7] ?? 1) * 1.55)}"/><path d="${lens(fold)}" transform="translate(${n(-shift)},${n(-shift * 0.6)})" fill="${pal.hi}" opacity="${n(o * pal.hiO * (fold[7] ?? 1) * 0.8)}"/>`;
      }).join('');
      return (cast ? `<path d="${d}" transform="translate(${n(1.6 * f)},${n(3 * f)})" fill="#2a2520" opacity="${cast}" filter="${blur(3)}"/>` : '')
        + `<path d="${d}" fill="${fill}"/><g clip-path="url(#${id})">`
        + tex.map((url) => `<path d="${d}" fill="${url}"/>`).join('')
        + (rim ? `<g filter="${blur(rim * 0.42)}"><path d="${d}" transform="translate(${n(-r * 0.2)},${n(-r * 0.26)})" fill="none" stroke="${pal.lo}" stroke-width="${n(r)}" opacity="${n(pal.loO * power)}"/><path d="${d}" transform="translate(${n(r * 0.42)},${n(r * 0.46)})" fill="none" stroke="${pal.hi}" stroke-width="${n(r * 0.6)}" opacity="${n(pal.hiO * power * 0.8)}"/>${pair(folds, 1)}</g>` : '')
        + (creases.length ? `<g filter="${blur(1.1)}">${pair(creases, 0.9)}</g>` : '')
        + `${extra}</g>`
        + (line ? `<path d="${d}" fill="none" stroke="${pal.edge}" stroke-width="${w(1.6 * line)}" stroke-linejoin="round"/>` : '');
    },
    // 缝线、明线、平涂。
    s: (d, size = 1.25, color = c.seam, o = 1) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w(size)}" stroke-linecap="round" stroke-linejoin="round" opacity="${o}"/>`,
    st: (d, color = c.seam, o = 0.85) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w(1)}" stroke-dasharray="${w(4)} ${w(2.6)}" opacity="${o}"/>`,
    a: (d, fill, o = 1) => `<path d="${d}" fill="${fill}" opacity="${o}"/>`,
    soft: (d, fill, o, s = 3) => `<path d="${d}" fill="${fill}" opacity="${o}" filter="${blur(s)}"/>`,
    glow: (d, color, size, o, s = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${size}" opacity="${o}" stroke-linecap="round" filter="${blur(s)}"/>`,
    btn(x, y, r = 2.6, color = null) {
      const pal = color ? palette(color) : palette(toHex(((lab) => [lab[0] > 0.8 ? lab[0] - 0.05 : lab[0] < 0.42 ? lab[0] + 0.1 : lab[0] - 0.16, lab[1], lab[2]])(toLab(hex))));
      return `<circle cx="${n(x + r * 0.2)}" cy="${n(y + r * 0.4)}" r="${r}" fill="#1c1815" opacity=".3"/><circle cx="${x}" cy="${y}" r="${r}" fill="${pal.base}" stroke="${pal.edge}" stroke-width="${w(1)}"/><circle cx="${x}" cy="${y}" r="${n(r * 0.66)}" fill="none" stroke="${pal.hi}" stroke-width="${w(0.7)}" opacity=".7"/>`
        + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => `<circle cx="${n(x + dx * r * 0.24)}" cy="${n(y + dy * r * 0.24)}" r="${n(r * 0.12)}" fill="${pal.dark ? pal.seam : pal.deep}"/>`).join('');
    },
    hw: c.warm ? 'gold' : 'silver',
  };
  return T;
}

/* ---------- 上半身通用裁片 ---------- */

const both = (fn) => fn((d) => d, (list) => list, 1) + fn(mir, mirF, -1);

// 长袖：从肩点 S 到袖口，o/i 是袖口外侧、内侧，under 是腋下点。
function sleeve(s, o, i, under, puff = 0) {
  return `M${s} C${s[0] + 24 + puff},${s[1] + 14} ${o[0] - 12 + puff},${o[1] - 128} ${o} L${i} C${i[0] - 3 + puff * 0.2},${i[1] - 56} ${under[0] + 2},${under[1] + 54} ${under} C${under[0] - 16},${under[1] - 20} ${s[0] - 14},${s[1] + 34} ${s} Z`;
}
const sleeveFolds = (s, o) => {
  const [x, y] = [(s[0] + o[0]) / 2, (s[1] + o[1]) / 2];
  return [[x - 6, y - 72, x + 8, y - 30, x + 10, y + 30, 5, 0.8], [x - 10, y + 6, x + 4, y + 8, x + 18, y - 4, 4, 0.9], [x - 4, y + 34, x + 6, y + 38, x + 20, y + 26, 3.4, 0.8], [x + 10, y + 50, x + 12, y + 76, x + 18, y + 104, 4, 0.7]];
};
// 衣身半边：领口点、肩点、腋下、腰、下摆。
function bodyHalf({ neck, dip, s, under, waist, hem, tail = 0 }) {
  return `M0,${dip} C${neck[0] * 0.55},${dip} ${neck[0] * 0.92},${dip * 0.62} ${neck} L${s} C${s[0] - 9},${s[1] + 28} ${s[0] - 8},${under[1] - 30} ${under} C${under[0] - 2},${under[1] + 40} ${waist[0]},${waist[1] - 30} ${waist} C${waist[0]},${waist[1] + 40} ${hem[0]},${hem[1] - 30} ${hem} `
    + (tail ? `C${hem[0] - 14},${hem[1] + 4} ${hem[0] - 30},${hem[1] + tail} ${hem[0] - 62},${hem[1] + tail} L0,${hem[1] + tail}` : `C${hem[0] - 40},${hem[1] + 4} 40,${hem[1] + 5} 0,${hem[1] + 5}`);
}
const bodyFolds = (under, hemY) => {
  const right = [[under[0] - 4, under[1] + 8, under[0] - 30, under[1] + 22, under[0] - 58, under[1] + 24, 4.5, 0.8], [under[0] - 8, under[1] + 30, under[0] - 22, under[1] + 64, under[0] - 50, under[1] + 84, 5, 0.6], [under[0] - 34, hemY - 92, under[0] - 40, hemY - 48, under[0] - 30, hemY - 6, 7, 0.7]];
  return [...right, ...mirF(right), [10, under[1] + 60, 22, hemY - 70, 16, hemY - 8, 6, 0.45]];
};
// 翻领：fold 领口折线顶点，v 前中领深，tip 领尖。
function shirtCollar(T, { x = 28, top = -15, v = 24, tip = [30, 46], tex = [], spread = 0 }) {
  const leaf = `M${x},${top} C${x - 6},${top + 15} ${x * 0.42 + spread},${v - 10} ${1 + spread},${v} L${tip} C${tip[0] + 7},${tip[1] - 17} ${x + 11},${top + 28} ${x + 10},${top + 13} C${x + 9},${top + 4} ${x + 5},${top} ${x},${top} Z`;
  return both((m) => T.p(m(leaf), { rim: 6, cast: 0.3, tex }) + T.st(m(`M${3 + spread},${v + 3} L${tip[0] - 1.6},${tip[1] - 4} C${tip[0] + 4},${tip[1] - 18} ${x + 7},${top + 28} ${x + 7},${top + 13}`)));
}
const collarInside = (T, x = 28, top = -15, v = 24) => T.p(`M${-x - 6},${top + 6} C${-x * 0.5},${top - 7} ${x * 0.5},${top - 7} ${x + 6},${top + 6} L${x},${v} L0,${v + 12} L${-x},${v} Z`, { fill: T.c.under, rim: 9, cast: 0 })
  + T.s(`M${-x + 3},${top + 8} C${-x * 0.4},${top + 15} ${x * 0.4},${top + 15} ${x - 3},${top + 8}`)
  + T.a(`M-6,${top + 14} L6,${top + 14} L6,${top + 20} L-6,${top + 20} Z`, T.c.pale ? T.c.lo : '#efe9dc', 0.85);
// 圆领罗纹：外圈 half 宽、领深 dip，罗纹宽 band。
function crew(T, { x = 38, y = 2, dip = 40, band = 9, back = 8 }) {
  const ring = `M${x},${y} C${x - 3},${dip * 0.72} ${x * 0.56},${dip} 0,${dip} C${-x * 0.56},${dip} ${-x + 3},${dip * 0.72} ${-x},${y} L${-x + band},${y - 4} C${-x + band + 3},${dip * 0.58} ${-x * 0.44},${dip - band} 0,${dip - band} C${x * 0.44},${dip - band} ${x - band - 3},${dip * 0.58} ${x - band},${y - 4} Z`;
  const ticks = Array.from({ length: 27 }, (_, i) => {
    const t = Math.PI * (0.06 + (0.88 * i) / 26);
    const p = (r, e) => `${n(Math.cos(t) * r)},${n(y + Math.sin(t) ** 0.85 * (e - y))}`;
    return `M${p(x - band, dip - band)} L${p(x - 1, dip)}`;
  }).join(' ');
  return {
    back: T.p(`M${-x},${y} C${-x * 0.6},${back - 12} ${x * 0.6},${back - 12} ${x},${y} L${x - 4},${dip - 6} L${-x + 4},${dip - 6} Z`, { fill: T.c.under, rim: 8, cast: 0 })
      + T.s(`M${-x + band},${y - 2} C${-x * 0.45},${back + 3} ${x * 0.45},${back + 3} ${x - band},${y - 2}`)
      + T.a(`M-7,${back + 4} L7,${back + 4} L7,${back + 11} L-7,${back + 11} Z`, T.c.pale ? T.c.lo : '#efe9dc', 0.8),
    front: T.p(ring, { rim: 5, cast: 0.18, extra: T.s(ticks, 0.8, T.c.seam, 0.55) }),
  };
}

/* ---------- 上衣 ---------- */

function tee(T) {
  const s = [90, 19];
  const under = [104, 104];
  const slv = `M90,19 C108,24 134,52 153,82 C144,100 131,116 116,128 C112,120 108,112 104,104 C88,84 76,52 90,19 Z`;
  const body = sym(bodyHalf({ neck: [39, 2], dip: 40, s, under, waist: [103, 180], hem: [104, 262] }));
  const neck = crew(T, { x: 40, dip: 41, band: 9 });
  return neck.back
    + both((m, mf) => T.p(m(slv), { rim: 11, folds: mf([[98, 66, 112, 74, 130, 72, 4, 0.9], [102, 88, 112, 94, 124, 96, 3.4, 0.8]]) })
      + T.st(m('M148,81 C139,97 128,110 114,121')) + T.st(m('M150,82 C141,98 130,112 115,123.6')))
    + T.p(body, { folds: bodyFolds(under, 262), creases: [[90, 112, 74, 122, 58, 122, 1.6, 0.7], [-90, 112, -76, 124, -60, 126, 1.6, 0.7], [-60, 236, -40, 230, -26, 240, 1.4, 0.5]] })
    + T.st('M-103,254 C-60,259 60,259 103,254') + T.st('M-103,257 C-60,262 60,262 103,257')
    + neck.front;
}

function shirt(T) {
  const s = [89, 20];
  const under = [103, 106];
  const cuff = [[143, 246], [110, 250]];
  const body = sym(bodyHalf({ neck: [34, 0], dip: 26, s, under, waist: [100, 176], hem: [104, 250], tail: 26 }));
  return collarInside(T)
    + both((m, mf) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 2)), { folds: mf(sleeveFolds(s, cuff[0])), creases: mf([[104, 150, 114, 154, 126, 146, 1.6], [106, 164, 116, 166, 130, 156, 1.4]]) })
      + T.p(m('M108,248 L144.5,244 C146,252 147,262 147,270 L112,274 C110,266 109,256 108,248 Z'), { rim: 6 })
      + T.st(m('M112,251.4 L142,248')) + T.st(m('M114.5,270.4 L144,267')) + T.btn(m === mir ? -118 : 118, 262, 2.1))
    + T.p(body, { folds: bodyFolds(under, 258), creases: [[92, 114, 76, 126, 60, 126, 1.7, 0.8], [-92, 114, -74, 128, -56, 130, 1.7, 0.8], [60, 196, 66, 226, 60, 256, 2, 0.5], [-58, 186, -66, 220, -62, 258, 2, 0.6]] })
    + both((m) => T.s(m('M36,12 C54,18 72,25 86,31')) + T.st(m('M83,31 C78,54 82,82 97,104')))
    + T.st('M-100,250 C-88,254 -76,272 -43,272 L43,272 C76,272 88,254 100,250')
    + T.p('M-7.5,24 L7.5,24 L7.5,275.4 L-7.5,275.4 Z', { rim: 4, cast: 0.14, line: 0.65 }) + T.st('M-5,30 L-5,275') + T.st('M5,30 L5,275')
    + [30, 62, 98, 134, 170, 206, 240].map((y) => T.btn(0, y, 2.3)).join('')
    + T.p('M34,84 L77,84 L77,122 L55.5,133 L34,122 Z', { rim: 5, cast: 0.12, line: 0.65 }) + T.s('M34,91 L77,91')
    + shirtCollar(T, {});
}

function knit(T) {
  const s = [96, 24];
  const under = [106, 112];
  const cuff = [[151, 226], [114, 231]];
  const k = [T.knit(5.2)];
  const body = sym(bodyHalf({ neck: [38, 2], dip: 34, s, under, waist: [107, 180], hem: [103, 238] }));
  const neck = crew(T, { x: 41, dip: 36, band: 12 });
  const cable = (x) => {
    const wave = (a) => `M${x},36 ${Array.from({ length: 9 }, (_, i) => `C${x + (i % 2 ? -a : a)},${n(44 + i * 22.4)} ${x + (i % 2 ? -a : a)},${n(50 + i * 22.4)} ${x},${n(58.4 + i * 22.4)}`).join(' ')}`;
    return T.glow(`M${x},34 L${x},238`, T.c.lo, 17, T.c.loO * 0.55, 3) + [9, -9].map((a) => T.s(wave(a), 5.4, T.c.lo, 0.55) + T.s(wave(a), 2.6, T.c.hi, 0.75)).join('') + T.s(`M${x - 11},30 L${x - 11},238 M${x + 11},30 L${x + 11},238`, 1, T.c.seam, 0.45);
  };
  return neck.back
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 5)), { tex: [T.knit(5.2, -13 * dir)], rim: 16, folds: mf(sleeveFolds(s, cuff[0])) })
      + T.p(m('M113.5,228 C124,231 140,229 151.5,223 C151,236 150,248 147,259 C138,263 128,264 118.5,263 C116,252 114.5,240 113.5,228 Z'), { rim: 7, tex: [T.rib(4.4, -3 * dir)] }))
    + T.p(body, { tex: k, rim: 16, folds: bodyFolds(under, 238), extra: cable(-34) + cable(34) + cable(0) })
    + T.p('M-103,236 C-60,243 60,243 103,236 C104,246 102,256 99,264 C50,270 -50,270 -99,264 C-102,256 -104,246 -103,236 Z', { rim: 7, tex: [T.rib(4.6)], cast: 0.16 })
    + neck.front;
}

function polo(T) {
  const s = [87, 20];
  const under = [100, 106];
  const cuff = [[139, 236], [107, 240]];
  const body = sym(bodyHalf({ neck: [34, 0], dip: 24, s, under, waist: [98, 180], hem: [98, 240] }).replace(/^M0,24 C\S+ \S+ /, 'M0,82 C8,66 28,34 '));
  return collarInside(T, 27, -14, 66)
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 1)), { tex: [T.rib(3, -11 * dir, T.c, 0.26)], folds: mf(sleeveFolds(s, cuff[0])) })
      + T.p(m('M106.5,238 C118,241 130,239 139.5,234 C139,244 138,253 136,261 C128,264 119,265 111,264 C109,254 107.5,246 106.5,238 Z'), { rim: 6, tex: [T.rib(4, -4 * dir)] }))
    + T.p(body, { tex: [T.rib(3, 0, T.c, 0.26)], folds: bodyFolds(under, 240) })
    + both((m) => T.st(m('M81,30 C76,54 80,82 94,104')))
    + T.a('M0,82 L-24,4 C-10,12 10,12 24,4 Z', T.c.under) + T.soft('M0,80 L-22,14 L22,14 Z', T.c.deep, 0.35, 4)
    + T.p('M-98,238 C-60,244 60,244 98,238 C99,247 98,256 96,263 C50,269 -50,269 -96,263 C-98,256 -99,247 -98,238 Z', { rim: 6, tex: [T.rib(4)], cast: 0.14 })
    + both((m) => T.p(m('M27,2 C20,30 8,58 -1,80 L3,90 C14,68 28,40 34,12 Z'), { rim: 4, tex: [T.rib(2.6, 18)], cast: 0.2, line: 0.7 }))
    + both((m) => T.p(m('M27,-15 C21,4 14,24 9,40 L41,58 C44,40 42,14 38,-2 C36,-11 32,-15 27,-15 Z'), { rim: 7, cast: 0.3 }) + T.s(m('M13,38 L39,52.6 C41,36 39,14 35,-1'), 1, T.c.seam, 0.8));
}

function hoodie(T) {
  const s = [97, 25];
  const under = [108, 114];
  const cuff = [[154, 228], [116, 233]];
  const body = sym(bodyHalf({ neck: [40, 4], dip: 40, s, under, waist: [109, 180], hem: [106, 240] }));
  return T.p('M-52,24 C-66,-14 -48,-62 0,-66 C48,-62 66,-14 52,24 C30,44 -30,44 -52,24 Z', { rim: 14, folds: [[-40, -34, -52, -10, -44, 16, 5], [38, -40, 54, -14, 46, 14, 5]] })
    + T.p('M-34,14 C-44,-18 -30,-44 0,-47 C30,-44 44,-18 34,14 C24,34 10,42 0,44 C-10,42 -24,34 -34,14 Z', { fill: T.c.under, rim: 14, power: 1.2, cast: 0, folds: [[0, -42, 2, -10, 0, 24, 5, 0.8]] })
    + T.s('M0,-46 L0,20', 1.1) + T.st('M-39,14 C-49,-20 -33,-49 0,-52 C33,-49 49,-20 39,14')
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 6)), { rim: 16, folds: mf(sleeveFolds(s, cuff[0])), creases: mf([[110, 160, 122, 164, 134, 154, 2], [112, 176, 124, 178, 138, 168, 1.8]]) })
      + T.p(m('M115.5,230 C126,233 142,231 154.5,225 C154,236 153,248 150,258 C141,262 130,263 120.5,262 C118,252 116.5,240 115.5,230 Z'), { rim: 7, tex: [T.rib(4.4, -4 * dir)] }))
    + T.p(body, { rim: 16, folds: bodyFolds(under, 240) })
    + both((m) => T.st(m('M91,34 C85,60 89,90 102,111')) + T.st(m('M94,34 C88,60 92,90 105,111')))
    + both((m) => T.p(m('M52,22 C48,8 42,2 34,0 C34,20 18,40 -7,52 C-4,58 2,62 8,62 C30,54 48,40 52,22 Z'), { rim: 7, cast: 0.24 }) + T.st(m('M37,6 C35,24 20,42 -3,54')))
    + T.p('M-56,164 L56,164 L78,206 C79,218 79,230 78,241 L-78,241 C-79,230 -79,218 -78,206 Z', { rim: 9, cast: 0.2, line: 0.8 })
    + both((m) => T.st(m('M52,168 L74,208 L74,238'))) + T.st('M-52,168 L52,168')
    + T.p('M-106,238 C-60,245 60,245 106,238 C107,248 105,258 102,266 C50,272 -50,272 -102,266 C-105,258 -107,248 -106,238 Z', { rim: 7, tex: [T.rib(4.6)], cast: 0.16 })
    + [[-22, 1, 118], [20, -1, 106]].map(([x, d, end]) => T.s(`M${x},40 C${x - 3 * d},70 ${x + 3 * d},92 ${x},${end}`, 5.2, T.c.edge, 0.5) + T.s(`M${x},40 C${x - 3 * d},70 ${x + 3 * d},92 ${x},${end}`, 3.6, T.c.pale ? T.c.lo : T.c.hi) + T.s(`M${x},${end - 1} L${x},${end + 9}`, 4.6, '#a9adb1') + `<circle cx="${x}" cy="40" r="2.7" fill="#b9bdc1" stroke="#5f6468" stroke-width="${T.w(1)}"/>`).join('');
}

function blouse(T) {
  const s = [72, 18];
  const under = [86, 98];
  const body = sym(bodyHalf({ neck: [27, 0], dip: 16, s, under, waist: [80, 160], hem: [90, 240] }));
  const slv = 'M72,18 C98,8 118,44 126,92 C134,140 146,186 142,224 C134,234 116,238 102,232 C96,196 92,146 86,98 C66,76 62,40 72,18 Z';
  const gathers = [[104, 232, 104, 206, 100, 176, 2.6], [113, 236, 114, 204, 110, 168, 3], [123, 236, 126, 200, 122, 160, 3.2], [133, 232, 138, 200, 134, 170, 2.8], [78, 18, 92, 26, 104, 50, 2.8], [76, 24, 88, 40, 94, 66, 2.6]];
  return T.p('M-27,-6 C-22,-16 -12,-18 0,-18 C12,-18 22,-16 27,-6 L24,16 L-24,16 Z', { fill: T.c.under, rim: 7, cast: 0 })
    + both((m, mf) => T.p(m(slv), { folds: mf([[100, 60, 116, 100, 118, 150, 6, 0.8]]), creases: mf(gathers) })
      + T.p(m('M104,231 C114,236 130,235 141,223 C143,232 143,242 141,250 C131,255 118,257 107,255 C105,247 104,239 104,231 Z'), { rim: 5 }) + T.btn(m === mir ? -112 : 112, 245, 2))
    + T.p(body, { folds: [...bodyFolds(under, 240), [36, 40, 46, 90, 40, 150, 5, 0.7], [-36, 40, -46, 90, -38, 150, 5, 0.7]], creases: [[34, 12, 38, 40, 34, 76, 1.8], [44, 15, 50, 44, 46, 70, 1.6], [-34, 12, -38, 40, -34, 76, 1.8], [-44, 15, -50, 44, -46, 70, 1.6]] })
    + T.st('M-89,234 C-50,239 50,239 89,234')
    + T.s('M4,40 L4,244', 1.1) + [116, 146, 176, 206].map((y) => T.btn(0, y, 2)).join('')
    + T.p('M-27,-7 C-20,2 -10,5 0,5 C10,5 20,2 27,-7 C30,0 31,9 30,16 C20,27 10,31 0,32 C-10,31 -20,27 -30,16 C-31,9 -30,0 -27,-7 Z', { rim: 5, cast: 0.24, creases: [[-28, 6, -14, 18, 2, 24, 1.6], [28, 4, 16, 17, 2, 24, 1.6]] })
    + T.p('M-4,40 C-12,66 -22,96 -26,130 L-6,136 C-2,104 2,72 6,42 Z', { rim: 6, cast: 0.3, creases: [[-2, 44, -10, 80, -16, 130, 2]] })
    + T.p('M2,40 C12,64 18,86 20,112 L38,106 C36,80 24,56 10,38 Z', { rim: 6, cast: 0.3, creases: [[6, 42, 20, 70, 29, 106, 2]] })
    + T.p('M-2,36 C-16,16 -42,14 -52,28 C-56,42 -40,54 -24,52 C-14,50 -6,44 -2,40 Z', { rim: 7, cast: 0.3, creases: [[-4, 37, -22, 30, -44, 32, 2], [-6, 40, -20, 42, -34, 46, 1.5]] })
    + T.p('M4,36 C18,18 42,18 50,32 C52,45 38,54 24,51 C14,49 8,44 4,40 Z', { rim: 7, cast: 0.3, creases: [[6, 37, 22, 32, 42, 35, 2], [8, 40, 20, 43, 32, 45, 1.5]] })
    + T.p('M-6,30 C0,27 8,28 11,33 C13,40 10,47 5,49 C-2,50 -8,47 -9,41 C-9,36 -8,32 -6,30 Z', { rim: 4, cast: 0.25, creases: [[-2, 32, 1, 39, 0, 47, 1.2]] });
}

/* ---------- 外套 ---------- */

// 西装领一组：门襟止点 by，驳头尖 tip，领尖 col。
function tailored(T, { s, under, waist, hem, by, tip, col, notch = [46, 46], edge, wrap = 7, folds, tex = [] }) {
  const [hx, hy] = hem;
  const front = `M34,-2 L${s} C${s[0] - 9},${s[1] + 30} ${s[0] - 8},${under[1] - 30} ${under} C${under[0] - 3},${under[1] + 36} ${waist[0]},${waist[1] - 34} ${waist} C${waist[0] + 1},${waist[1] + 44} ${hx},${hy - 60} ${hx},${hy} ${edge} L${-wrap},${by} C${-wrap + 14},${n(by * 0.74)} 26,${n(by * 0.3)} 34,-2 Z`;
  // 驳头里侧是一条几乎直的翻折线，外侧到驳点前才收进来。
  const roll = `C${n(20 - wrap * 0.2)},${n(by * 0.42)} ${n(6 - wrap * 0.5)},${n(by * 0.76)} ${-wrap},${by}`;
  const lapel = `M25,18 ${roll} C${n(tip[0] * 0.36)},${n(by * 0.86)} ${n(tip[0] * 0.82)},${n(tip[1] + (by - tip[1]) * 0.5)} ${tip} L${notch} Z`;
  const outer = `M0,-22 C11,-22 23,-21 35,-13 C44,-5 ${col[0] - 6},${col[1] - 16} ${col} L${notch} L25,18 C28,6 18,-8 0,-9`;
  const sides = [mir, (d) => d].map((m) => ({
    front: T.p(m(front), { tex, folds: m === mir ? mirF(folds) : folds }),
    lapel: T.p(m(lapel), { tex, rim: 8, cast: 0.34 }) + T.st(m(`M${n(tip[0] * 0.3)},${n(by * 0.84)} C${n(tip[0] * 0.5)},${n(by * 0.74)} ${n(tip[0] * 0.8)},${n(tip[1] + (by - tip[1]) * 0.42)} ${tip[0] - 4.4},${tip[1] + 2}`), T.c.seam, 0.6),
  }));
  return {
    // 里布和后领，再是左片、左驳头、压在上面的右片。
    base: T.p(`M-32,-8 C-14,-19 14,-19 32,-8 L12,${by + 4} L-12,${by + 4} Z`, { fill: T.c.under, rim: 12, cast: 0 })
      + T.s('M-22,2 C-10,8 10,8 22,2', 1) + T.a('M-8,9 L8,9 L8,18 L-8,18 Z', T.c.pale ? T.c.lo : '#ece5d6', 0.9)
      + sides[0].front + sides[0].lapel + sides[1].front,
    top: sides[1].lapel + T.p(sym(outer), { tex, rim: 6, cast: 0.3 }),
  };
}
const tailoredFolds = (under, hemY) => [[under[0] - 6, under[1] + 8, under[0] - 30, under[1] + 26, under[0] - 50, under[1] + 24, 4, 0.7], [under[0] - 18, under[1] + 50, under[0] - 26, (under[1] + hemY) / 2, under[0] - 14, hemY - 6, 7, 0.55], [30, hemY - 130, 38, hemY - 60, 32, hemY - 4, 7, 0.5]];
const flap = (T, x, y, w, h, tilt = 3, tex = []) => {
  const box = `M${x},${y} L${x + w},${y + tilt} L${x + w + 1},${y + tilt + h - 4} C${x + w + 1},${y + tilt + h} ${x + w - 2},${y + tilt + h} ${x + w - 4},${y + tilt + h} L${x + 4},${y + h} C${x},${y + h} ${x},${y + h - 2} ${x},${y + h - 4} Z`;
  return both((m) => T.p(m(box), { rim: 5, cast: 0.26, line: 0.75, tex }) + T.st(m(`M${x + 2.6},${y + 3} L${x + 2.6},${y + h - 3} L${x + w - 2},${y + tilt + h - 3} L${x + w - 2},${y + tilt + 3}`), T.c.seam, 0.6));
};

function blazer(T) {
  const s = [93, 20];
  const under = [104, 110];
  const cuff = [[148, 262], [114, 267]];
  const j = tailored(T, { s, under, waist: [97, 180], hem: [108, 296], by: 134, tip: [63, 54], col: [57, 34], edge: 'C84,303 60,305 40,302 C16,298 2,276 -4,246 C-7,220 -7,170 -7,134', folds: tailoredFolds(under, 296) });
  return both((m, mf) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 2)), { folds: mf(sleeveFolds(s, cuff[0])) }) + [0, 7, 14, 21].map((dy) => T.btn((m === mir ? -1 : 1) * n(120 - dy * 0.08), 258 - dy, 2.1)).join('') + T.s(m('M124,265 C124,252 122,240 121,230'), 1))
    + j.base
    + both((m) => T.s(m('M66,122 C64,160 66,196 68,214'), 1.1, T.c.seam, 0.8))
    + T.p('M46,94 L76,88 L77,97 L47,103 Z', { rim: 3, cast: 0.2, line: 0.7 })
    + flap(T, 34, 212, 54, 20)
    + T.btn(0, 146, 4) + T.btn(1, 188, 4)
    + j.top;
}

function coat(T) {
  const s = [96, 21];
  const under = [110, 118];
  const cuff = [[158, 270], [120, 276]];
  const tex = [T.wool()];
  const folds = [...tailoredFolds(under, 436), [84, 250, 92, 340, 88, 430, 9, 0.7], [56, 290, 60, 360, 54, 432, 8, 0.6]];
  const j = tailored(T, { s, under, waist: [110, 210], hem: [126, 436], by: 150, tip: [74, 62], col: [66, 38], notch: [52, 52], wrap: 12, edge: 'C80,443 30,444 -12,442', folds, tex });
  return both((m, mf) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 4)), { tex, rim: 16, folds: mf(sleeveFolds(s, cuff[0])) }) + T.s(m('M121,254 C134,256 148,252 157,248'), 1) + T.btn(m === mir ? -128 : 128, 264, 2.6))
    + j.base
    + both((m) => T.s(m('M74,130 C70,190 72,240 72,250'), 1.1, T.c.seam, 0.7))
    + T.st('M-7,156 L-7,438', T.c.seam, 0.7)
    + both((m) => T.p(m('M46,226 L60,222 L72,286 L58,290 Z'), { tex, rim: 4, cast: 0.24, line: 0.75 }) + T.st(m('M49,228 L60.5,287')))
    + [164, 214, 264].map((y) => T.btn(2, y, 4.8)).join('')
    + j.top;
}

function trench(T) {
  const s = [94, 21];
  const under = [106, 114];
  const cuff = [[154, 266], [116, 272]];
  const skirt = [[84, 214, 96, 320, 100, 420, 8], [54, 214, 62, 320, 58, 424, 7], [22, 214, 28, 320, 24, 426, 6, 0.7]];
  const j = tailored(T, { s, under, waist: [94, 202], hem: [130, 422], by: 136, tip: [78, 66], col: [66, 36], notch: [52, 52], wrap: 30, edge: 'C84,431 20,433 -30,431', folds: [[96, 124, 78, 150, 60, 196, 5], [70, 150, 60, 176, 52, 198, 4], ...skirt] });
  return both((m, mf) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 3)), { rim: 14, folds: mf(sleeveFolds(s, cuff[0])) })
      + T.st(m('M118,266 C132,268 146,264 153,260'))
      + T.p(m('M115,238 C128,242 144,238 153,232 L154,241 C144,247 129,250 116,247 Z'), { rim: 4, cast: 0.25, line: 0.75 }) + T.s(m('M130,239 L139,237 L140,247 L131,249 Z'), 2.2, T.c.dark ? '#6d5a45' : '#4a3a2b'))
    + j.base
    + T.st('M-25,140 L-25,428') + both((m, mf) => T.p(m('M52,214 L66,210 L78,276 L64,281 Z'), { rim: 4, cast: 0.24, line: 0.75 }) + T.st(m('M55,216 L66.6,278')) + T.btn((m === mir ? -1 : 1) * 66, 245, 2.6))
    // 右肩挡风片
    + T.p('M34,2 L93,21 C84,48 85,86 103,122 C80,136 50,142 26,134 C34,80 36,36 34,2 Z', { rim: 8, cast: 0.26, line: 0.75 }) + T.st('M98.6,118.6 C78,130.6 52,136.6 29,130')
    + [[-14, 158], [34, 158], [-14, 184], [34, 184], [-14, 244], [34, 244], [-14, 288], [34, 288]].map(([x, y]) => T.btn(x, y, 4)).join('')
    + both((m) => T.p(m('M52,9 L94,22 L90,32 L50,19.6 C47,16 48,11 52,9 Z'), { rim: 4, cast: 0.25, line: 0.75 }) + T.btn((m === mir ? -1 : 1) * 57, 16, 2.2))
    + T.p('M-92,196 C-50,205 50,205 92,196 L92,213 C50,222 -50,222 -92,213 Z', { rim: 5, cast: 0.32, line: 0.8 }) + T.st('M-90,199.5 C-50,208 50,208 90,199.5') + T.st('M-90,209.6 C-50,218 50,218 90,209.6')
    + T.p('M14,204 C26,226 32,258 30,292 L16,298 C16,262 10,232 0,210 Z', { rim: 5, cast: 0.34, line: 0.8 })
    + T.p('M-14,199 L14,199 L14,223 L-14,223 Z M-8,205 L-8,217 L8,217 L8,205 Z', { pal: T.pal('#5a4330'), rim: 3, cast: 0.3, line: 0.7 }).replaceAll('<path ', '<path fill-rule="evenodd" clip-rule="evenodd" ')
    + j.top;
}

function jacket(T) {
  const s = [96, 22];
  const under = [109, 114];
  const cuff = [[154, 234], [116, 239]];
  const front = 'M36,-2 L96,22 C87,50 88,84 109,114 C108,170 110,220 108,254 C80,260 30,262 0,262 L0,30 C16,24 28,12 36,-2 Z';
  const tex = [T.twill(2.4, 0.16)];
  const folds = [...bodyFolds(under, 254).slice(0, 3), [26, 90, 34, 160, 28, 250, 6, 0.5]];
  return collarInside(T, 30, -17, 30)
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 5)), { tex, rim: 15, folds: mf(sleeveFolds(s, cuff[0])), creases: mf([[110, 162, 122, 166, 136, 156, 1.8], [112, 178, 126, 180, 140, 170, 1.6]]) })
      + T.p(m('M115.5,236 C126,239 142,237 154.5,231 C154,241 153,251 150,260 C141,264 130,265 120.5,264 C118,254 116.5,245 115.5,236 Z'), { rim: 6, tex: [T.rib(4, -4 * dir)] }))
    + both((m, mf) => T.p(m(front), { tex, folds: mf(folds) }) + T.st(m('M89,32 C82,56 86,86 103,112')) + T.st(m('M92,32 C85,56 89,86 106,112')) + T.s(m('M38,14 C58,22 76,30 90,37'), 1.1))
    + both((m) => T.p(m('M44,176 L60,166 L88,216 L72,226 Z'), { rim: 4, cast: 0.24, line: 0.75, tex }) + T.st(m('M48,177 L73,221')) + T.btn((m === mir ? -1 : 1) * 68, 196, 2.4))
    + T.p('M-108,252 C-60,260 60,260 108,252 C109,264 107,276 104,286 C50,293 -50,293 -104,286 C-107,276 -109,264 -108,252 Z', { rim: 7, tex: [T.rib(4.6)], cast: 0.16 })
    + T.p('M-22,258.6 L22,258.6 L22,290 L-22,290 Z', { rim: 5, cast: 0, line: 0.7, tex })
    // 拉链：两边布带、齿、拉头
    + T.a('M-4.6,26 L4.6,26 L4.6,290 L-4.6,290 Z', T.c.dark ? T.c.deep : T.c.lo) + T.s('M0,28 L0,289', 3.6, '#8f9499') + `<path d="M0,28 L0,289" stroke="#e9ebec" stroke-width="${T.w(2.6)}" stroke-dasharray="${T.w(1.8)} ${T.w(1.8)}" fill="none"/>`
    + T.st('M-9,32 L-9,288') + T.st('M9,32 L9,288')
    + `<path d="M-3,44 L3,44 L3.4,52 L-3.4,52 Z M-2,52 L2,52 L2.6,68 L-2.6,68 Z" fill="${T.metal('silver')}" stroke="#565b60" stroke-width="${T.w(1)}"/>`
    + shirtCollar(T, { x: 30, top: -18, v: 28, tip: [38, 54], tex, spread: 3 });
}

function cardigan(T) {
  const s = [93, 23];
  const under = [106, 112];
  const cuff = [[150, 230], [113, 235]];
  const tex = [T.knit(5.6)];
  const front = 'M35,-1 L93,23 C84,52 86,82 106,112 C106,170 109,220 106,256 C76,262 30,264 -4,264 L-4,146 C12,104 30,50 35,-1 Z';
  const band = 'M36,-4 C32,46 14,98 -7,140 L-7,287 L9,287 L9,146 C26,106 44,52 45,2 Z';
  return T.p('M-38,-4 C-16,-16 16,-16 38,-4 L10,148 L-10,148 Z', { fill: T.c.under, tex: [T.knit(5.6)], rim: 13, cast: 0 })
    + T.s('M-36,2 C-14,10 14,10 36,2') + T.a('M-8,10 L8,10 L8,18 L-8,18 Z', T.c.pale ? T.c.lo : '#efe9dc', 0.85)
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 6)), { tex: [T.knit(5.6, -13 * dir)], rim: 16, folds: mf(sleeveFolds(s, cuff[0])) })
      + T.p(m('M112.5,232 C123,235 138,233 150.5,227 C150,240 149,252 146,263 C137,267 126,268 117,267 C114.5,255 113,243 112.5,232 Z'), { rim: 7, tex: [T.rib(4.6, -4 * dir)] }))
    + [mir, (d) => d].map((m) => {
      const right = m !== mir;
      const mf = right ? (x) => x : mirF;
      return T.p(m(front), { tex, rim: 16, folds: mf(bodyFolds(under, 250).slice(0, 3)) })
        + T.p(m('M32,190 L82,190 L82,244 C66,248 48,248 32,246 Z'), { tex, rim: 7, cast: 0.2, line: 0.75 }) + T.p(m('M31,184 L83,184 L83,196 L31,196 Z'), { rim: 4, cast: 0.2, line: 0.75, tex: [T.rib(4)] })
        + T.p(m('M-4,262 C30,263 76,261 106,254 C107,266 105,278 102,286 C70,291 26,291 -4,290 Z'), { rim: 6, tex: [T.rib(4.8)], cast: 0.14 })
        + T.p(m(band), { rim: 6, tex: [T.rib(3.6, right ? 8 : -8)], cast: 0.28, line: 0.85 });
    }).join('')
    + T.p('M36,-4 C22,-17 -22,-17 -36,-4 L-45,2 C-30,-26 30,-26 45,2 Z', { rim: 5, cast: 0.1, line: 0.85 })
    + [156, 186, 216, 246, 274].map((y) => T.btn(1, y, 4)).join('');
}

function puffer(T) {
  // 绗缝：每一格是一块独立鼓起的裁片，两头收在缝线上。
  const cell = (a0, b0, a1, b1, bulge, sag) => {
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const [ma, mb] = [mid(a0, a1), mid(b0, b1)];
    const [t, b] = [mid(a0, b0), mid(a1, b1)];
    const len = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) || 1;
    const [ux, uy] = [(b0[0] - a0[0]) / len, (b0[1] - a0[1]) / len];
    return `M${n(a0[0])},${n(a0[1])} Q${n(t[0])},${n(t[1] + sag)} ${n(b0[0])},${n(b0[1])} Q${n(mb[0] + ux * bulge)},${n(mb[1] + uy * bulge)} ${n(b1[0])},${n(b1[1])} Q${n(b[0])},${n(b[1] + sag)} ${n(a1[0])},${n(a1[1])} Q${n(ma[0] - ux * bulge)},${n(ma[1] - uy * bulge)} ${n(a0[0])},${n(a0[1])} Z`;
  };
  const puckers = (a, b, y) => Array.from({ length: 6 }, (_, i) => {
    const x = a + ((b - a) * (i + 0.7)) / 6.2;
    return [x, y, x + (i % 2 ? 2 : -2), y + 7, x + (i % 2 ? 4 : -3), y + 14 + (i % 3) * 3, 1.5, 0.8];
  });
  const rows = 8;
  const top = 26;
  const step = 38.5;
  const edgeX = (y) => (y < 112 ? 98 + (y - 26) * 0.16 : 112 - Math.max(0, y - 250) * 0.05);
  const body = both((m, mf) => Array.from({ length: rows }, (_, i) => {
    const y0 = top + i * step;
    const y1 = y0 + step;
    return T.p(m(cell([5, y0], [edgeX(y0), y0 + (i ? 0 : -2)], [5, y1], [edgeX(y1), y1], i > 1 ? 7 : 1, 3)), { rim: 14, power: 1.1, cast: i ? 0.1 : 0.2, creases: mf([...puckers(8, 104, y0 + 1), ...puckers(14, 104, y1 - 13).map((v) => [...v.slice(0, 7), 0.55])]) });
  }).join(''));
  const arm = both((m, mf) => Array.from({ length: 6 }, (_, i) => {
    const at = (t) => {
      const cx = 104 + 42 * t ** 0.8;
      const cy = 40 + 216 * t;
      const half = 27 - 5 * t;
      const lean = 0.98 - 0.72 * Math.min(1, t * 2.1);
      return [[cx - Math.cos(lean) * half, cy + Math.sin(lean) * half], [cx + Math.cos(lean) * half, cy - Math.sin(lean) * half]];
    };
    const [a0, b0] = at(i / 6);
    const [a1, b1] = at((i + 1) / 6);
    const list = Array.from({ length: 3 }, (_, j) => {
      const t = (j + 0.8) / 3.4;
      const [x, y] = [a0[0] + (b0[0] - a0[0]) * t, a0[1] + (b0[1] - a0[1]) * t];
      return [x, y, x + 2, y + 7, x + 3, y + 15, 1.4, 0.8];
    });
    // 第一格是袖山：从肩点拱出来，压到衣身下面。
    const d = i ? cell(a0, b0, a1, b1, 6, 2) : `M90,22 C106,24 ${n(b1[0] - 8)},36 ${n(b1[0])},${n(b1[1])} Q${n((a1[0] + b1[0]) / 2)},${n((a1[1] + b1[1]) / 2 + 2)} ${n(a1[0])},${n(a1[1])} L88,60 Z`;
    return T.p(m(d), { rim: 12, power: 1.1, cast: 0.14, creases: mf(i ? list : [[104, 28, 110, 42, 108, 58, 1.8, 0.8], [116, 36, 120, 48, 118, 60, 1.6, 0.7]]) });
  }).join('') + T.p(m('M126,257 L166,250 L167,261 L128,268 Z'), { rim: 4, tex: [T.rib(3.4)] }));
  return T.p('M-44,30 C-56,-10 -44,-48 0,-52 C44,-48 56,-10 44,30 Z', { rim: 15, power: 1.1, creases: [[-34, -36, -30, -20, -34, 0, 2], [0, -50, 1, -40, 0, -26, 2], [32, -38, 32, -22, 36, -6, 2]] })
    + T.p('M-30,30 C-40,-4 -30,-32 0,-35 C30,-32 40,-4 30,30 Z', { fill: T.c.under, rim: 14, power: 1.2, cast: 0 }) + T.s('M0,-35 L0,20')
    + T.st('M-34,26 C-45,-6 -33,-37 0,-40 C33,-37 45,-6 34,26')
    + arm
    + both((m) => T.p(m('M5,28 L5,12 C18,10 30,4 38,-3 L99,24 L99,30 Z'), { rim: 10, cast: 0.1 }))
    + body
    + both((m) => T.p(m('M3,-4 C16,-6 30,-10 40,-12 C46,0 46,16 42,26 C30,32 14,35 3,35 Z'), { rim: 10, power: 1.1, cast: 0.3, creases: [[14, -4, 16, 8, 14, 20, 1.6], [28, -8, 32, 6, 29, 18, 1.6]] }))
    + T.p('M-5.4,-3 L5.4,-3 L5.4,336 L-5.4,336 Z', { rim: 4, cast: 0.16, line: 0.7 })
    + T.s('M0,0 L0,335', 3.4, '#85898d') + `<path d="M0,0 L0,335" stroke="#e9ebec" stroke-width="${T.w(2.4)}" stroke-dasharray="${T.w(1.8)} ${T.w(1.8)}" fill="none"/>`
    + `<path d="M-3,6 L3,6 L3.4,14 L-3.4,14 Z M-2,14 L2,14 L2.6,30 L-2.6,30 Z" fill="${T.metal('silver')}" stroke="#565b60" stroke-width="${T.w(1)}"/>`
    + both((m) => T.s(m('M60,226 L82,262'), 3.4, T.c.edge) + T.s(m('M59.4,226 L81.4,262'), 1.4, T.c.hi, 0.8));
}

/* ---------- 下装 ---------- */

// 裤子：腰 w、臀 hip、裆深 rise、脚口外 o 内 i、裤长 len。
function legs(T, { w = 78, hip = 101, rise = 114, o, i, len, folds = [], creases = [], tex = [], band = 15 }) {
  const drop = len - rise;
  const leg = `M0,${band - 2} L${w},${band - 3} C${w + 9},${band + 22} ${hip - 1},${rise - 52} ${hip},${rise - 10} C${n(hip + (o - hip) * 0.18)},${n(rise + drop * 0.32)} ${n(o - (o - hip) * 0.22)},${n(len - drop * 0.34)} ${o},${len} C${n(o * 0.7 + i * 0.3)},${len + 3.4} ${n(o * 0.3 + i * 0.7)},${len + 3.4} ${i},${len + 1} C${n(i - 1)},${n(len - drop * 0.42)} ${n(i * 0.45 + 1)},${n(rise + drop * 0.24)} 1,${rise + 4} L0,${rise} Z`;
  return T.p(`M${-w + 3},4 C-30,10 30,10 ${w - 3},4 L${w - 5},14 L${-w + 5},14 Z`, { fill: T.c.under, rim: 5, cast: 0 })
    + [mir, (d) => d].map((m) => T.p(m(leg), { tex, rim: 14, folds: m === mir ? mirF(folds) : folds, creases: m === mir ? mirF(creases) : creases })).join('');
}
const waistband = (T, w, h = 15, loops = [30, 62], tex = []) => T.p(`M${-w},0 C-30,6 30,6 ${w},0 L${w + 2},${h - 2} C30,${h + 5} -30,${h + 5} ${-w - 2},${h - 2} Z`, { rim: 5, cast: 0.2, line: 0.85, tex })
  + both((m) => loops.map((x) => T.p(m(`M${x},${-1 + (w - x) * 0.05} L${x + 5},${-1.4 + (w - x) * 0.05} L${x + 5},${h + 4} L${x},${h + 4} Z`), { rim: 2, cast: 0.2, line: 0.6 })).join(''));

function straight(T) {
  return legs(T, { o: 106, i: 22, len: 398, folds: [[10, 118, 34, 112, 66, 96, 5, 0.9], [8, 130, 36, 134, 70, 122, 4, 0.7], [56, 150, 66, 260, 62, 390, 9, 0.8], [30, 230, 50, 248, 84, 238, 5, 0.7], [90, 40, 98, 120, 96, 240, 5, 0.6]], creases: [[6, 116, 26, 116, 44, 106, 1.6], [28, 252, 44, 262, 62, 258, 1.4, 0.7], [70, 372, 60, 382, 40, 384, 1.6, 0.7]] })
    + waistband(T, 78)
    + T.s('M0,18 L0,114') + T.st('M13,20 L13,80 C12,94 6,102 1,106')
    + both((m) => T.s(m('M58,17 L84,72')) + T.st(m('M54.6,18 L81,74')) + T.st(m('M27,391 C50,393.6 80,393.6 104,390')))
    + T.btn(0, 10, 3);
}

function trousers(T) {
  const crease = 'M46,20 C54,110 61,260 64,399';
  return legs(T, { w: 76, hip: 98, o: 98, i: 28, len: 404, folds: [[10, 118, 30, 114, 54, 102, 4, 0.6], [78, 160, 84, 280, 82, 396, 7, 0.5]], creases: [[34, 18, 38, 56, 42, 96, 2, 1.1], [56, 17, 58, 50, 56, 82, 1.8, 1]] })
    // 裤中缝：迎光面一条亮，背光面一条暗
    + both((m) => T.glow(m(crease), T.c.hi, 7, T.c.hiO * 0.8, 2.4) + T.s(m(crease), 1.5, T.c.dark ? T.c.hi : T.c.seam, 0.9))
    + waistband(T, 76, 16, [34, 62])
    + T.s('M0,18 L0,114') + T.st('M12,20 L12,82 C11,96 6,102 1,106')
    + T.p('M-14,2.4 L10,2.4 C14,2.6 14,18 10,18.6 L-14,18.6 Z', { rim: 3, cast: 0.18, line: 0.65 }) + T.s('M-9,10.4 L-3,10.4', 2.4, T.c.edge)
    + both((m) => T.s(m('M62,18 L82,76'), 1.4) + T.s(m('M29,403 L96,402'), 0.6, T.c.seam, 0));
}

function wide(T) {
  const drape = [[36, 60, 44, 220, 40, 410, 8, 0.9], [66, 70, 78, 230, 82, 410, 8, 0.9], [94, 120, 108, 260, 114, 408, 7, 0.8], [18, 180, 22, 300, 20, 410, 5, 0.7]];
  return legs(T, { w: 72, hip: 104, rise: 122, o: 138, i: 8, len: 412, folds: drape, creases: [[28, 18, 32, 50, 36, 110, 2.4, 1], [44, 18, 50, 60, 54, 120, 2.4, 1], [58, 17, 66, 60, 72, 110, 2, 0.8]] })
    + waistband(T, 72, 19, [])
    + T.s('M0,20 L0,122') + T.st('M12,22 L12,88 C11,102 6,108 1,112')
    + both((m) => T.s(m('M66,20 C74,42 82,64 87,84'), 1.4) + T.st(m('M11,403 C50,408 100,407 136,402'), T.c.seam, 0.5))
    + T.btn(-5, 8, 2.6) + T.btn(5, 8, 2.6);
}

function jeans(T) {
  const top = T.c.hex === COLORS.denim[1] || T.c.hex === COLORS.navy[1] || T.c.hex === COLORS.sky[1] ? '#d39a55' : T.c.seam;
  const stitch = (d) => T.st(d, top, 1);
  return legs(T, { o: 100, i: 24, len: 396, tex: [T.twill(2.2, 0.26)], folds: [[10, 118, 30, 114, 54, 104, 4, 0.7], [30, 232, 52, 246, 82, 236, 5, 0.5]], creases: [[14, 112, 40, 104, 72, 84, 2, 1], [14, 122, 40, 118, 78, 100, 2, 1], [16, 132, 44, 132, 82, 118, 1.8, 0.8], [36, 244, 50, 252, 70, 246, 1.6, 0.9], [38, 258, 54, 266, 74, 258, 1.6, 0.8], [36, 372, 54, 378, 80, 370, 1.8, 0.9], [34, 384, 52, 388, 78, 382, 1.4, 0.8]] })
    // 大腿和小腿的水洗泛白
    + both((m) => T.glow(m('M54,140 C58,180 58,210 60,236'), T.c.hi, 26, T.c.pale ? 0.3 : 0.5, 9) + T.glow(m('M61,280 L62,340'), T.c.hi, 18, T.c.pale ? 0.2 : 0.3, 9))
    + waistband(T, 77, 16, [36, 64], [T.twill(2.2, 0.26)]) + stitch('M-75,3.4 C-30,9 30,9 75,3.4') + stitch('M-77,12 C-30,18 30,18 77,12')
    + T.s('M0,18 L0,114') + stitch('M14,20 L14,78 C13,94 7,102 1,106') + stitch('M17,20 L17,79 C16,97 8,105 1,109')
    + both((m) => {
      const scoop = 'M36,18 C38,40 56,54 86,54';
      return T.soft(m('M37,18 C40,38 57,51 86,51 L85,44 C62,43 47,34 45,18 Z'), T.c.deep, 0.55, 1.4) + T.s(m('M50,18 C53,30 64,38 81,39'), 1, T.c.seam, 0.7) + T.s(m(scoop), 1.8, T.c.edge) + stitch(m('M33,18 C35,43 55,57.4 87,57.4')) + stitch(m('M30.4,18 C32,46 54,60.6 87.6,60.6'))
        + stitch(m('M97,96 C98,180 96,280 97,388')) + stitch(m('M27,389 C50,392 76,392 98,389'))
        + [[39, 21], [82, 51]].map(([x, y]) => `<circle cx="${m === mir ? -x : x}" cy="${y}" r="1.7" fill="#b9814a" stroke="#5e4326" stroke-width="${T.w(0.8)}"/>`).join('');
    })
     + T.btn(0, 11, 3.4, '#9a7a52');
}

function aline(T) {
  const half = 'M0,12 C30,12 52,11 68,8 C78,44 98,150 122,264 C96,276 40,282 0,282';
  return T.p('M-64,4 C-30,10 30,10 64,4 L62,14 L-62,14 Z', { fill: T.c.under, rim: 5, cast: 0 })
    + T.p(sym(half), { rim: 15, folds: [[-40, 70, -62, 170, -74, 274, 11, 0.9], [38, 60, 56, 170, 66, 276, 11, 0.9], [66, 60, 88, 160, 102, 268, 8, 0.8], [-62, 80, -88, 180, -104, 266, 8, 0.7], [0, 120, 8, 200, 12, 280, 9, 0.7]], creases: [[30, 14, 33, 34, 34, 56, 1.8, 1], [-30, 14, -33, 34, -34, 56, 1.8, 1]] })
    + T.st('M-120,258 C-96,269 -40,276 0,276 C40,276 96,269 120,258', T.c.seam, 0.7)
    + both((m) => T.s(m('M26,16 C32,100 42,190 50,279'), 1.1, T.c.seam, 0.8) + T.s(m('M56,18 L68,58'), 1.3))
    + T.p('M-66,-2 C-30,4 30,4 66,-2 L70,14 C30,21 -30,21 -70,14 Z', { rim: 5, cast: 0.2, line: 0.85 }) + T.s('M58,0 L61,15', 1);
}

function shorts(T) {
  return legs(T, { w: 77, hip: 102, rise: 112, o: 114, i: 10, len: 190, folds: [[8, 114, 34, 108, 60, 92, 5, 0.8], [40, 90, 54, 140, 56, 186, 8, 0.7], [84, 100, 92, 140, 90, 186, 7, 0.6]], creases: [[34, 18, 38, 50, 42, 86, 2, 1], [54, 17, 58, 46, 60, 76, 1.8, 0.9]] })
    + both((m) => T.p(m('M8,174 C40,178 82,178 115,172 L116,192 C80,198 40,198 9,195 Z'), { rim: 6, cast: 0.2, line: 0.85 }))
    + waistband(T, 77, 16) + T.s('M0,18 L0,112') + T.st('M13,20 L13,80 C12,94 6,100 1,104')
    + both((m) => T.s(m('M60,18 L84,72')) + T.st(m('M56.6,19 L81,74')))
    + T.btn(0, 11, 3);
}

/* ---------- 连衣裙 ---------- */

const skirtFolds = (y0, y1, spread) => [[-spread * 0.3, y0, -spread * 0.5, (y0 + y1) / 2, -spread * 0.62, y1, 9, 0.9], [spread * 0.24, y0, spread * 0.4, (y0 + y1) / 2, spread * 0.48, y1, 9, 0.9], [spread * 0.5, y0, spread * 0.72, (y0 + y1) / 2, spread * 0.84, y1 - 6, 7, 0.8], [-spread * 0.52, y0, -spread * 0.74, (y0 + y1) / 2, -spread * 0.88, y1 - 6, 7, 0.7], [-spread * 0.06, y0, -spread * 0.12, (y0 + y1) / 2, -spread * 0.14, y1, 7, 0.6]];

function shirtdress(T) {
  const s = [78, 18];
  const under = [90, 100];
  const cuff = [[126, 226], [96, 230]];
  const body = sym('M0,24 C18,24 28,16 32,0 L78,18 C70,46 72,72 90,100 C88,130 74,160 71,174 C84,250 108,360 118,452 C80,466 30,470 0,470');
  const gather = [-56, -42, -28, 22, 36, 50, 62].map((x, i) => [x, 184, x * 1.1, 204, x * 1.24, 236 + (i % 3) * 14, 2, 0.9]);
  return collarInside(T, 26, -14, 22)
    + both((m, mf) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 3)), { folds: mf(sleeveFolds(s, cuff[0])) })
      + T.p(m('M94,228 L127,224 C129,232 130,242 130,250 L98,254 C96,246 95,236 94,228 Z'), { rim: 5 }) + T.st(m('M98,231 L125,228')) + T.btn(m === mir ? -103 : 103, 243, 2))
    + T.p(body, { rim: 15, folds: [...skirtFolds(190, 462, 118), [78, 108, 62, 130, 44, 168, 5, 0.7], [-78, 108, -62, 130, -44, 168, 5, 0.7]], creases: gather })
    + both((m) => T.st(m('M73,28 C67,50 70,74 85,98')) + T.s(m('M34,11 C48,17 62,22 75,28')) + T.p(m('M28,84 L58,84 L58,112 L43,120 L28,112 Z'), { rim: 4, cast: 0.12, line: 0.65 }) + T.s(m('M28,90 L58,90')))
    + T.st('M-117,446 C-80,459 -30,463 0,463 C30,463 80,459 117,446', T.c.seam, 0.7)
    + T.p('M-7,22 L7,22 L7,469.6 L-7,469.6 Z', { rim: 4, cast: 0.14, line: 0.65 })
    + [28, 58, 88, 118, 148, 214, 250, 286, 322, 358, 394].map((y) => T.btn(0, y, 2.2)).join('')
    + T.p('M-74,168 C-30,175 30,175 74,168 L75,184 C30,191 -30,191 -75,184 Z', { rim: 5, cast: 0.3, line: 0.8 })
    + T.p('M10,180 C24,200 30,232 28,268 L16,272 C16,236 10,206 0,186 Z', { rim: 4, cast: 0.3, line: 0.8 })
    + T.p('M-4,182 C-14,200 -22,222 -24,246 L-12,250 C-10,226 -2,204 6,186 Z', { rim: 4, cast: 0.3, line: 0.8 })
    + T.p('M-6,170 L8,170 C10,176 10,184 8,189 L-6,189 C-8,184 -8,176 -6,170 Z', { rim: 4, cast: 0.25, line: 0.8 })
    + shirtCollar(T, { x: 26, top: -14, v: 22, tip: [29, 42] });
}

function knitdress(T) {
  const s = [74, 19];
  const under = [82, 98];
  const cuff = [[120, 252], [93, 256]];
  const ribs = [T.rib(5, 0, T.c, 0.42)];
  const body = sym('M0,10 C14,10 24,6 28,0 L74,19 C66,46 68,72 82,98 C80,128 71,152 71,174 C72,210 88,232 89,262 C90,330 84,390 83,438 C50,444 20,445 0,445');
  return T.p('M-27,8 C-30,-6 -27,-26 -24,-34 C-10,-38 10,-38 24,-34 C27,-26 30,-6 27,8 L0,16 Z', { fill: T.c.under, rim: 6, cast: 0 })
    + both((m, mf, dir) => T.p(m(sleeve(s, cuff[0], cuff[1], under, 0)), { tex: [T.rib(5, -12 * dir, T.c, 0.42)], folds: mf(sleeveFolds(s, cuff[0])) }) + T.s(m('M92,238 C102,240 112,237 119,233'), 1.1))
    + T.p(body, { tex: ribs, rim: 17, power: 1.15, folds: [[70, 108, 48, 126, 30, 128, 5, 0.7], [-70, 108, -50, 128, -30, 130, 5, 0.7], [66, 160, 44, 172, 20, 170, 5, 0.8], [-66, 160, -44, 176, -22, 174, 5, 0.8], [62, 186, 42, 194, 24, 190, 4, 0.7], [-40, 260, -46, 350, -40, 438, 8, 0.6], [44, 260, 52, 350, 48, 438, 8, 0.6]] })
    + both((m) => T.s(m('M70,26 C62,48 64,74 78,97'), 1.1))
    + T.s('M-83,426 C-50,432 50,432 83,426', 1.1)
    + T.p('M-28,-1 C-30,-12 -27,-26 -24,-32 C-10,-25 10,-25 24,-32 C27,-26 30,-12 28,-1 C22,9 10,13 0,13 C-10,13 -22,9 -28,-1 Z', { tex: [T.rib(4, 0, T.c, 0.5)], rim: 7, cast: 0.2 });
}

function slip(T) {
  const strap = 'M44,-26 C42,-2 40,16 41,33';
  const body = sym('M0,60 C16,58 34,46 42,30 C50,46 62,62 74,72 C73,108 62,132 62,156 C64,200 92,320 100,506 C70,518 30,522 0,522');
  const sheen = [[-30, 80, -44, 150, -30, 230, 9, 1.3], [26, 160, 50, 270, 46, 470, 10, 1.2], [-20, 200, -46, 320, -58, 514, 12, 1.2], [60, 210, 78, 320, 80, 510, 9, 1], [4, 240, 0, 340, -10, 520, 9, 1]];
  return T.p('M-41,34 C-20,50 20,50 41,34 L70,72 L-70,72 Z', { fill: T.c.under, rim: 8, cast: 0 })
    + both((m) => T.s(m('M41,34 C46,10 46,-10 44,-26'), 4, T.c.edge) + T.s(m('M41,34 C46,10 46,-10 44,-26'), 2.4, T.c.base) + T.s(m(strap), 4.6, T.c.edge) + T.s(m(strap), 2.8, T.c.hi))
    + T.p(body, { rim: 16, power: 1.15, folds: sheen, extra: T.glow('M-46,96 C-40,150 -58,250 -66,500', T.c.hi, 9, T.c.hiO * 0.75, 4) + T.glow('M22,150 C30,230 34,330 26,516', T.c.hi, 13, T.c.hiO * 0.8, 5) + T.glow('M-30,62 C-14,82 14,84 32,60', T.c.hi, 5, T.c.hiO, 2) + T.glow('M-22,80 C-8,98 12,98 26,80', T.c.hi, 4, T.c.hiO * 0.8, 2) + T.glow('M-16,170 C-8,260 -22,360 -24,518', T.c.lo, 12, T.c.loO * 0.7, 5), creases: [[-36, 44, -2, 82, 38, 46, 3, 1.2], [-32, 62, 0, 100, 36, 64, 2.8, 1.1], [-24, 84, 2, 114, 30, 84, 2.4, 0.9], [-56, 104, -36, 118, -14, 112, 2, 0.8], [56, 120, 34, 134, 14, 128, 2, 0.8]] })
    + T.st('M-40,36 C-32,49 -16,62 0,64 C16,62 32,49 40,36', T.c.seam, 0.7)
    + both((m) => T.st(m('M44,35 C52,49 62,62 72,71'), T.c.seam, 0.6))
    + T.s('M-99,498 C-70,510 -30,514 0,514 C30,514 70,510 99,498', 1, T.c.seam, 0.7)
    + T.s('M70,514 C68,450 64,412 58,380', 1.5, T.c.edge);
}

/* ---------- 鞋：10 单位 = 1 厘米，鞋尖朝左，地面 y=0 ---------- */

const pair = (one, dx = 58, dy = -64) => `<g transform="translate(${dx},${dy})">${one}</g>${one}`;
// 鞋带贴着鞋舌走，只到鞋面最高的一线为止。
const laces = (T, rows, color, size = 6) => rows.map(([x0, y0, x1, y1]) => [[size, T.pal(color).edge], [size - T.w(2), color]].map(([wide, paint]) => `<path d="M${x0},${y0} Q${n((x0 + x1) / 2 - 1)},${n((y0 + y1) / 2 - 2)} ${x1},${y1}" fill="none" stroke="${paint}" stroke-width="${n(wide)}" stroke-linecap="round"/>`).join('')).join('');
const eyelets = (T, list, color = '#6b6f73') => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${color}"/>`).join('');

function sneaker(T) {
  const sole = T.pal('#f3f0ea');
  const lace = T.c.pale ? '#fbfaf7' : '#f1ede4';
  const tab = T.pal(T.c.dark ? T.c.hi : T.c.under);
  return pair(
    T.p('M136,-104 C142,-122 154,-138 167,-143 C176,-146 184,-141 185,-132 L182,-100 Z', { rim: 7, cast: 0.1 })
    + T.p('M158,-121 C188,-104 230,-101 266,-111 L262,-84 L172,-82 Z', { fill: T.c.under, rim: 6, cast: 0 })
    + T.p('M8,-26 C7,-44 16,-57 36,-62 C62,-68 84,-73 104,-84 C124,-95 142,-110 158,-122 L176,-112 C186,-95 212,-87 236,-93 C248,-97 256,-107 264,-111 C271,-113 275,-108 274,-101 C272,-90 268,-80 270,-62 C272,-48 274,-38 273,-26 Z', { rim: 11, folds: [[60, -66, 74, -52, 72, -34, 4, 0.6], [180, -88, 200, -62, 230, -52, 5, 0.6]], creases: [[78, -70, 84, -60, 82, -48, 1.8, 0.8], [87, -74, 93, -64, 92, -52, 1.6, 0.7]] })
    + T.s('M54,-66 C68,-55 72,-41 71,-27') + T.st('M58.6,-67 C72,-56 76,-41 75,-27')
    + T.p('M92,-78 C98,-81 101,-82 104,-84 C124,-95 142,-110 158,-122 L176,-112 C160,-92 140,-70 126,-47 C113,-53 101,-64 92,-78 Z', { rim: 6, cast: 0.2, line: 0.8 })
    + T.st('M97,-77 C105,-65 115,-57 124,-52 C138,-74 154,-93 170,-111')
    + T.s('M126,-47 C150,-40 186,-38 212,-27') + T.st('M128,-43 C150,-36 180,-34 203,-26')
    + T.st('M180,-104 C192,-89 214,-82 237,-88')
    + T.p('M238,-94 C249,-98 256,-107 264,-111 C271,-113 275,-108 274,-101 C272,-91 269,-83 269.4,-71 C258,-66 246,-69 239,-76 C237,-82 237,-88 238,-94 Z', { pal: tab, rim: 5, cast: 0.15, line: 0.8 })
    + T.s('M239,-76 C236,-58 238,-40 242,-27')
    + eyelets(T, [[107, -73], [119, -81], [131, -90], [143, -99], [155, -109]])
    + laces(T, [[107, -73, 97, -80], [119, -81, 110, -87], [131, -90, 123, -96], [143, -99, 136, -105], [155, -109, 148, -115]], lace)
    + T.p('M4,-28 C40,-32 80,-29 130,-28 L275,-28 C278,-20 278,-10 275,-3 C190,1 80,1 14,-1 C5,-7 2,-18 4,-28 Z', { pal: sole, rim: 6, cast: 0.3 })
    + T.s('M5,-20 C60,-23 180,-21 277,-20', 1, sole.seam) + T.st('M7,-25 C60,-28 180,-25.5 276,-25', sole.seam));
}

function runner(T) {
  const sole = T.pal('#f4f2ed');
  const up = 'M6,-34 C8,-54 20,-64 40,-69 C70,-76 92,-82 112,-95 C130,-107 146,-121 160,-133 L178,-122 C188,-105 214,-97 236,-104 C250,-109 260,-121 270,-127 C277,-130 282,-124 280,-116 C276,-104 271,-94 273,-76 C275,-60 277,-50 276,-36 Z';
  return pair(
    T.p('M138,-114 C144,-134 156,-150 170,-155 C180,-158 188,-152 188,-143 L184,-110 Z', { rim: 7, cast: 0.1, tex: [T.knit(6, 0, 0.4)] })
    + T.p('M160,-132 C190,-115 232,-113 272,-127 L264,-96 L174,-92 Z', { fill: T.c.under, rim: 6, cast: 0 })
    + T.p(up, { rim: 11, tex: [T.knit(5.4, 20, 0.42)], folds: [[84, -80, 92, -62, 88, -40, 4, 0.6]] })
    // 鞋头护片、鞋眼片、侧面支撑条、后跟杯
    + T.p('M6,-34 C8,-54 20,-64 40,-69 C44,-56 54,-45 74,-36 Z', { rim: 5, cast: 0.12, line: 0.8 })
    + T.p('M98,-87 C104,-90 108,-92 112,-95 C130,-107 146,-121 160,-133 L178,-122 C164,-103 148,-84 136,-62 C122,-66 108,-75 98,-87 Z', { rim: 5, cast: 0.18, line: 0.8 })
    + T.s('M74,-36 C104,-44 128,-46 150,-43 C180,-40 206,-46 234,-62', 1.2) + T.st('M80,-33 C108,-39 130,-41 151,-38 C182,-35 208,-40 234,-55')
    + Array.from({ length: 10 }, (_, i) => `<ellipse cx="${n(168 + (i % 5) * 12)}" cy="${n(-76 + (i > 4 ? 12 : 0) - Math.abs((i % 5) - 2) * 1.6)}" rx="2.6" ry="2" fill="${T.c.edge}" opacity=".55"/>`).join('')
    + T.st('M186,-105 C200,-95 218,-93 236,-98')
    + T.p('M238,-105 C250,-109 260,-121 270,-127 C277,-130 282,-124 280,-116 C276,-104 271,-94 273,-76 C275,-60 277,-50 276,-36 L240,-36 C232,-58 232,-84 238,-105 Z', { rim: 7, cast: 0.18, line: 0.8 }) + T.st('M243,-104 C238,-84 238,-60 245,-40')
    + T.s('M276,-127 C288,-138 291,-122 279,-114', 3.2, T.c.edge)
    + eyelets(T, [[113, -84], [124, -92], [135, -101], [146, -111], [157, -121]])
    + laces(T, [[113, -84, 103, -90], [124, -92, 115, -98], [135, -101, 127, -108], [146, -111, 138, -117], [157, -121, 150, -127]], T.c.pale ? '#8c9197' : '#f3f1ec')
    + T.p('M0,-24 C6,-37 24,-42 50,-39 C90,-33 130,-32 172,-37 C210,-42 250,-47 281,-44 C290,-36 292,-24 284,-12 C230,-6 200,-10 170,-9 C120,-6 60,-3 28,-8 C12,-12 2,-16 0,-24 Z', { pal: sole, rim: 8, cast: 0.3, folds: [[60, -26, 130, -14, 200, -28, 4, 0.8]] })
    + T.s('M4,-23 C60,-17 130,-18 178,-24 C220,-29 250,-33 289,-31', 1.1, sole.seam)
    + T.p('M16,-11 C60,-4 120,-8 170,-10 C200,-11 240,-6 284,-12 C282,-6 278,-2 268,-1 C200,1 90,2 34,-1 C24,-3 18,-7 16,-11 Z', { pal: T.pal('#3a3b3d'), rim: 3, cast: 0.2, line: 0.8 }));
}

function loafer(T) {
  const heel = T.pal('#33261f');
  const strapD = 'M76,-64 C90,-69 104,-76 115,-80 C129,-66 140,-46 148,-19 L111,-19 C107,-38 95,-54 76,-64 Z';
  return pair(
    T.p('M122,-80 C136,-82 146,-79 158,-76 C186,-70 224,-71 256,-80 L250,-50 L126,-46 Z', { pal: T.pal('#c3a279'), rim: 8, cast: 0 })
    + T.p('M6,-18 C6,-36 18,-47 42,-53 C66,-59 86,-67 104,-76 C113,-80 121,-82 127,-79 C140,-62 170,-54 202,-59 C224,-63 242,-73 254,-80 C262,-84 269,-80 268,-72 C265,-62 263,-54 264,-42 C265,-32 267,-26 266,-18 Z', { rim: 11, power: 1.2, folds: [[84, -58, 90, -44, 86, -28, 3, 0.6]] })
    + T.glow('M27,-40 C42,-49 58,-53 72,-57', T.c.hi, 7, T.c.hiO, 2) + T.glow('M244,-58 C250,-52 252,-42 251,-32', T.c.hi, 7, T.c.hiO * 0.7, 2)
    // 围盖的手缝褶
    + T.s('M27,-31 C44,-32 70,-37 90,-50 C98,-56 105,-66 109,-76', 1.7) + Array.from({ length: 9 }, (_, i) => T.s(`M${n(32 + i * 6.4)},${n(-31.6 - i * i * 0.17)} l1.6,5`, 1, T.c.edge, 0.8)).join('')
    + T.p(strapD, { rim: 6, cast: 0.28, line: 0.85 })
    + T.st('M82,-63 C100,-53 111,-40 115,-23') + T.st('M115,-75 C126,-63 135,-46 143,-23')
    + T.a('M100,-61 C107,-65 113,-68 118,-68 C121,-63 124,-58 125,-53 C119,-52 114,-50 110,-47 C108,-52 105,-57 100,-61 Z', T.c.edge) + T.s('M100,-61 C107,-65 113,-68 118,-68', 1, T.c.hi, 0.6)
    + T.st('M131,-73 C144,-56 172,-48.6 204,-54 C226,-58 243,-67 256,-75')
    + T.s('M228,-65 C224,-50 226,-32 229,-19')
    + T.p('M2,-19 C40,-23 80,-20 130,-18 L271,-19 L271,-10 L206,-9 C150,-5 60,-3 14,-6 C4,-9 0,-13 2,-19 Z', { pal: heel, rim: 4, cast: 0.3 })
    + T.st('M6,-16 C60,-19 180,-15 269,-16', '#a98a68')
    + T.p('M204,-10 L271,-11 L269,0 L207,0 Z', { pal: heel, rim: 3, cast: 0.25 }) + T.s('M205,-5 L270,-5.6', 0.9, heel.seam), 58, -56);
}

function ankleboot(T) {
  const sole = T.pal('#2b2927');
  return pair(
    T.p('M136,-196 C160,-204 220,-206 250,-200 L248,-188 L138,-184 Z', { fill: T.c.under, rim: 6, cast: 0 })
    + T.p('M8,-34 C6,-54 22,-68 48,-74 C78,-81 108,-94 122,-118 C132,-138 134,-164 134,-192 C166,-184 218,-186 252,-198 C254,-160 252,-128 260,-100 C266,-78 268,-54 268,-34 Z', { rim: 14, power: 1.15, folds: [[112, -104, 134, -92, 150, -98, 5, 0.9], [106, -88, 134, -74, 160, -80, 5, 0.8], [236, -190, 244, -140, 250, -100, 6, 0.6]], creases: [[108, -100, 126, -90, 142, -96, 2, 0.9], [98, -86, 122, -76, 146, -82, 2, 0.8]] })
    + T.glow('M30,-56 C50,-66 72,-68 92,-76', T.c.hi, 10, T.c.hiO, 2.4)
    // 侧边松紧
    + T.p('M172,-188 L222,-191 C220,-150 214,-116 200,-90 C186,-112 174,-148 172,-188 Z', { pal: T.c.dark ? T.c : T.pal(T.c.under), rim: 6, cast: 0, line: 0.75, tex: [T.rib(6, 0, T.c, 0.7)] })
    + T.st('M167,-187 C169,-145 182,-108 200,-83 C218,-110 225,-150 227,-190')
    + T.s('M200,-84 C196,-66 200,-48 204,-35')
    + T.p('M238,-196 L252,-200 L256,-224 C250,-230 242,-228 240,-222 Z M244,-206 L248,-207 L250,-219 L245,-219 Z', { rim: 3, cast: 0.15, line: 0.75 })
    + T.st('M137,-188 C166,-180 218,-182 251,-193')
    // 厚底齿纹
    + T.p(`M2,-36 C40,-42 90,-37 140,-36 L274,-37 L276,0 L210,0 L206,-12 L176,-12 L170,-4 L156,-4 L152,-10 L140,-4 L126,-4 L122,-10 L110,-3 L96,-3 L92,-9 L80,-2 L66,-2 L62,-8 L50,-2 L36,-3 L32,-9 L22,-8 C8,-14 0,-24 2,-36 Z`, { pal: sole, rim: 5, cast: 0.3 })
    + T.s('M4,-27 C60,-31 180,-27 274,-28', 1.1, sole.seam) + T.st('M7,-33 C60,-37 180,-32.4 272,-33', '#a58d6a'), 64, -78);
}

function flats(T) {
  return pair(
    T.p('M74,-40 C100,-46 190,-46 256,-68 L252,-30 L80,-22 Z', { pal: T.pal('#d9c3a2'), rim: 8, cast: 0 })
    + T.p('M8,-8 C6,-22 18,-34 40,-39 C54,-42 66,-46 76,-48 C82,-40 96,-30 130,-26 C176,-24 220,-40 250,-66 C258,-72 266,-70 267,-62 C268,-44 264,-24 262,-7 Z', { rim: 9, power: 1.2 })
    + T.glow('M26,-26 C40,-33 54,-36 66,-38', T.c.hi, 6, T.c.hiO, 1.6) + T.glow('M244,-44 C250,-40 252,-30 251,-22', T.c.hi, 6, T.c.hiO * 0.7, 1.8)
    + T.s('M76,-48 C82,-40 96,-30 130,-26 C176,-24 220,-40 250,-66', 4.4, T.c.edge) + T.s('M76,-48 C82,-40 96,-30 130,-26 C176,-24 220,-40 250,-66', 2.8, T.c.dark ? T.c.hi : T.c.lo)
    + T.s('M206,-41 C204,-28 206,-16 208,-8')
    + T.p('M78,-46 C66,-60 50,-62 46,-54 C44,-46 60,-40 78,-43 Z', { rim: 4, cast: 0.3, line: 0.8 })
    + T.p('M80,-46 C88,-62 104,-66 110,-58 C112,-49 96,-40 80,-42 Z', { rim: 4, cast: 0.3, line: 0.8 })
    + T.p('M74,-49 C78,-52 84,-51 85,-47 C86,-42 82,-39 78,-39 C74,-40 72,-45 74,-49 Z', { rim: 2, cast: 0.2, line: 0.8 })
    + T.p('M6,-9 C60,-10 180,-9 265,-9 L266,0 L214,0 L212,-4 C150,-2 60,-1 16,-2 C10,-3 6,-6 6,-9 Z', { pal: T.pal('#4a3626'), rim: 2, cast: 0.28, line: 0.8 }), 56, -60);
}

function derby(T) {
  const sole = T.pal('#2c211b');
  const lining = T.pal('#b89469');
  return pair(
    T.p('M134,-94 C140,-110 150,-121 160,-124 C169,-126 175,-120 175,-112 L172,-88 Z', { rim: 6, cast: 0.1 })
    + T.p('M152,-106 C182,-91 226,-89 262,-99 L256,-76 L168,-74 Z', { pal: lining, rim: 6, cast: 0 })
    + T.p('M4,-20 C4,-38 16,-49 40,-55 C70,-61 94,-69 114,-84 C128,-94 140,-101 150,-108 L168,-99 C180,-83 210,-77 232,-84 C244,-88 252,-96 260,-99 C267,-101 272,-96 270,-88 C267,-78 263,-70 264,-54 C266,-38 268,-30 267,-20 Z', { rim: 11, power: 1.25, folds: [[88, -64, 96, -50, 92, -32, 3.4, 0.7]], creases: [[84, -64, 91, -54, 89, -42, 1.7, 0.7]] })
    + T.glow('M21,-38 C34,-47 44,-50 56,-53', T.c.hi, 8, T.c.hiO, 2)
    + T.s('M58,-58 C70,-48 74,-34 72,-20', 1.5) + T.st('M62.4,-59 C74.6,-48 78,-34 76,-20') + T.st('M65.6,-59.6 C78,-48 81,-34 79,-20')
    + T.p('M100,-73 C106,-77 110,-81 114,-84 C128,-94 140,-101 150,-108 L168,-99 C180,-83 210,-77 232,-84 C234,-62 232,-40 236,-20 L156,-20 C152,-44 130,-62 100,-73 Z', { rim: 9, power: 1.1, cast: 0.24, line: 0.9 })
    + T.st('M107,-74 C134,-62 155,-46 160,-23') + T.st('M171,-93 C184,-78 208,-72 229,-78')
    + T.s('M232,-84 C236,-62 234,-40 237,-20') + T.glow('M248,-66 C252,-56 252,-44 251,-34', T.c.hi, 7, T.c.hiO * 0.7, 2.2)
    + eyelets(T, [[118, -75], [129, -82], [140, -89], [151, -97]], T.c.edge)
    + laces(T, [[118, -75, 109, -80], [129, -82, 121, -88], [140, -89, 133, -96], [151, -97, 144, -103]], T.c.dark ? T.c.seam : T.c.deep, 5)
    + T.p('M-2,-21 C40,-26 90,-22 140,-20 L272,-21 L272,-12 L204,-11 C150,-7 60,-4 10,-7 C0,-10 -4,-15 -2,-21 Z', { pal: sole, rim: 4, cast: 0.3 })
    + T.st('M2,-18 C60,-22 180,-17 270,-18', '#b08f68')
    + T.p('M202,-12 L272,-13 L269,2 L206,2 Z', { pal: sole, rim: 3, cast: 0.25 }) + T.s('M204,-5 L270,-5.6', 0.9, sole.seam), 58, -58);
}

/* ---------- 包：8 单位 = 1 厘米 ---------- */

function strap(T, d, size, pal = T.c) {
  return T.glow(d, '#2a2520', size, 0.22, 2) + `<path d="${d}" fill="none" stroke="${pal.edge}" stroke-width="${size + T.w(3.4)}"/><path d="${d}" fill="none" stroke="${pal.base}" stroke-width="${size}"/><path d="${d}" fill="none" stroke="${pal.hi}" stroke-width="${n(size * 0.3)}" opacity="${pal.hiO * 0.7}" transform="translate(${n(-size * 0.14)},${n(-size * 0.14)})"/>` + T.st(d, pal.seam, 0.7);
}
const ring = (T, x, y, r, size = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#3b3226" stroke-width="${size + T.w(2)}"/><circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${T.metal(T.hw)}" stroke-width="${size}"/>`;

function crossbody(T) {
  return strap(T, 'M-88,-52 C-112,-120 -118,-222 -34,-246 C40,-264 72,-204 98,-150 C112,-118 100,-82 88,-52', 6)
    + `<g transform="translate(58,-215) rotate(47)"><rect x="-8" y="-6.5" width="16" height="13" rx="2" fill="none" stroke="#3b3226" stroke-width="${n(2.6 + T.w(2))}"/><rect x="-8" y="-6.5" width="16" height="13" rx="2" fill="none" stroke="${T.metal(T.hw)}" stroke-width="2.6"/></g>`
    + ring(T, -88, -52, 7) + ring(T, 88, -52, 7)
    + T.p('M-92,-48 C-60,-56 60,-56 92,-48 C98,-10 100,40 96,72 C94,84 86,88 76,89 C30,93 -30,93 -76,89 C-86,88 -94,84 -96,72 C-100,40 -98,-10 -92,-48 Z', { rim: 13, power: 1.1, cast: 0.3 })
    + T.st('M-88,40 L-89,70 C-87,79 -82,82 -74,83 C-30,87 30,87 74,83 C82,82 87,79 89,70 L88,40')
    + T.p('M-93,-50 C-60,-59 60,-59 93,-50 C97,-24 98,-2 95,16 C88,42 48,50 0,50 C-48,50 -88,42 -95,16 C-98,-2 -97,-24 -93,-50 Z', { rim: 13, power: 1.1, cast: 0.38, folds: [[-60, -40, -20, -30, 40, -42, 7, 0.6]] })
    + T.st('M-88,-45 C-91,-20 -92,-2 -89,14 C-82,37 -46,44 0,44 C46,44 82,37 89,14 C92,-2 91,-20 88,-45')
    + `<rect x="-13" y="30" width="26" height="18" rx="3" fill="${T.metal(T.hw)}" stroke="#4d3f28" stroke-width="${T.w(1.3)}"/><rect x="-6" y="36" width="12" height="5" rx="2.5" fill="#3e3322" opacity=".55"/>`;
}

function tote(T) {
  return T.p('M-122,-96 C-60,-104 60,-104 122,-96 L118,-78 L-118,-78 Z', { fill: T.c.under, rim: 8, cast: 0 })
    + strap(T, 'M-56,-92 C-60,-160 -44,-212 0,-212 C44,-212 60,-160 56,-92', 10)
    + T.p('M-124,-90 C-60,-84 60,-84 124,-90 C122,-20 114,70 108,122 C106,132 98,136 88,136 C30,140 -30,140 -88,136 C-98,136 -106,132 -108,122 C-114,70 -122,-20 -124,-90 Z', { rim: 18, power: 1.05, cast: 0.32, folds: [[-70, -70, -60, 20, -74, 120, 11, 0.6], [76, -66, 62, 10, 70, 110, 10, 0.6], [-30, 60, 10, 84, 60, 70, 8, 0.4]] })
    + T.st('M-120,-80 C-60,-74 60,-74 120,-80') + T.st('M-103,112 C-102,126 -96,130 -86,130 C-30,134 30,134 86,130 C96,130 102,126 103,112')
    + strap(T, 'M-56,-40 C-64,-120 -50,-186 0,-186 C50,-186 64,-120 56,-40', 11)
    + both((m) => T.p(m('M48,-52 L64,-52 L64,-20 C62,-12 50,-12 48,-20 Z'), { rim: 4, cast: 0.25, line: 0.8 }) + T.st(m('M51,-48 L51,-20 M61,-48 L61,-20')) + `<circle cx="${m === mir ? -56 : 56}" cy="-24" r="3" fill="${T.metal(T.hw)}" stroke="#4d3f28" stroke-width="${T.w(0.9)}"/>`);
}

function backpack(T) {
  return both((m) => T.p(m('M62,-128 C108,-110 128,-40 122,60 C120,96 112,120 100,134 L90,120 C104,80 104,-20 84,-84 C78,-104 70,-114 56,-118 Z'), { rim: 8, cast: 0.26 }))
    + strap(T, 'M-24,-160 C-26,-194 26,-194 24,-160', 9)
    + T.p('M-98,-90 C-96,-146 -56,-166 0,-166 C56,-166 96,-146 98,-90 C102,-20 104,80 100,142 C98,158 86,164 70,165 C24,169 -24,169 -70,165 C-86,164 -98,158 -100,142 C-104,80 -102,-20 -98,-90 Z', { rim: 20, power: 1.05, cast: 0.32, folds: [[-66, -120, -76, -40, -70, 20, 9, 0.6], [60, -124, 74, -50, 70, 10, 9, 0.6]] })
    + T.s('M-90,-52 C-88,-116 -52,-138 0,-138 C52,-138 88,-116 90,-52', 5, T.c.edge) + T.s('M-90,-52 C-88,-116 -52,-138 0,-138 C52,-138 88,-116 90,-52', 2.4, '#a6abaf')
    + `<path d="M-64,-118 l-8,-3 l-10,15 l7,5 Z" fill="${T.metal('silver')}" stroke="#4b5055" stroke-width="${T.w(1)}"/>`
    + T.p('M-80,14 C-78,0 -66,-6 -50,-7 C-16,-10 16,-10 50,-7 C66,-6 78,0 80,14 C83,56 84,100 81,136 C78,146 70,150 58,151 C20,154 -20,154 -58,151 C-70,150 -78,146 -81,136 C-84,100 -83,56 -80,14 Z', { rim: 14, power: 1.05, cast: 0.32, line: 0.9 })
    + T.s('M-72,18 C-40,10 40,10 72,18', 5, T.c.edge) + T.s('M-72,18 C-40,10 40,10 72,18', 2.4, '#a6abaf') + `<path d="M58,13 l12,2 l3,18 l-8,1 Z" fill="${T.metal('silver')}" stroke="#4b5055" stroke-width="${T.w(1)}"/>`
    + T.st('M-75,40 C-77,80 -77,112 -75,132 C-72,141 -66,144 -56,145 C-20,148 20,148 56,145 C66,144 72,141 75,132 C77,112 77,80 75,40')
    + T.st('M-84,-20 C-40,-28 40,-28 84,-20');
}

function shoulder(T) {
  return strap(T, 'M-96,-34 C-88,-104 -48,-126 0,-126 C48,-126 88,-104 96,-34', 13)
    + ring(T, -97, -36, 8) + ring(T, 97, -36, 8)
    + T.p('M-108,-34 C-60,-24 60,-24 108,-34 C114,-26 116,-10 112,16 C108,44 88,62 56,66 C20,70 -20,70 -56,66 C-88,62 -108,44 -112,16 C-116,-10 -114,-26 -108,-34 Z', { rim: 16, power: 1.15, cast: 0.34, folds: [[-86, -20, -60, 6, -70, 44, 6, 0.7], [84, -20, 62, 4, 74, 40, 6, 0.7], [-40, 30, 0, 46, 44, 30, 7, 0.5]], creases: [[-92, -24, -78, -8, -74, 12, 2.2], [92, -24, 80, -8, 78, 12, 2.2], [-76, -24, -66, -12, -62, 0, 1.8], [76, -24, 66, -12, 64, 0, 1.8]] })
    + T.s('M-100,-28 C-56,-18 56,-18 100,-28', 5, T.c.edge) + T.s('M-100,-28 C-56,-18 56,-18 100,-28', 2.4, T.hw === 'gold' ? '#d9bb79' : '#c5c9cc')
    + `<path d="M74,-27 l9,-1 l5,20 l-9,2 Z" fill="${T.metal(T.hw)}" stroke="#4d3f28" stroke-width="${T.w(1)}"/>`
    + T.st('M-104,16 C-100,38 -84,54 -54,58 C-20,62 20,62 54,58 C84,54 100,38 104,16');
}

/* ---------- 帽子：8 单位 = 1 厘米 ---------- */

function beanie(T) {
  const lines = [-72, -58, -43, -28, -14, 0, 14, 28, 43, 58, 72].map((x) => `M${x},44 C${n(x * 1.08)},0 ${n(x * 0.86)},-52 ${n(x * 0.16)},-88`).join(' ');
  return T.p('M-82,46 C-90,-20 -64,-84 0,-92 C64,-84 90,-20 82,46 Z', { rim: 18, extra: T.s(lines, 6, T.c.lo, 0.5) + T.s(lines, 2, T.c.dark ? T.c.deep : T.c.seam, 0.7), folds: [[-50, -60, -62, -20, -56, 30, 6, 0.6]] })
    + T.p('M-88,34 C-40,44 40,44 88,34 C92,50 91,70 86,86 C40,96 -40,96 -86,86 C-91,70 -92,50 -88,34 Z', { rim: 11, cast: 0.34, tex: [T.rib(10, 0, T.c, 0.7)] });
}

function cap(T) {
  // 四分之三侧面，帽檐朝左。
  return T.p('M-70,42 C-110,42 -148,56 -154,71 C-153,83 -128,85 -96,79 C-58,73 -8,68 32,54 L-20,34 Z', { rim: 9, cast: 0.34 })
    + [0, 6, 12, 18].map((d) => T.st(`M${-68 + d * 0.6},${44 + d * 1.2} C${-104 + d},${47 + d * 0.9} ${-136 + d * 1.2},${58 + d * 0.6} ${-144 + d * 1.6},${70 + d * 0.3}`, T.c.seam, 0.6)).join('')
    + T.p('M-72,44 C-80,-20 -44,-72 18,-74 C76,-74 106,-26 100,50 C96,58 84,62 72,62 C24,54 -28,46 -72,44 Z', { rim: 18, power: 1.1, cast: 0.26, folds: [[60, -50, 84, -10, 84, 40, 7, 0.6]] })
    + T.s('M16,-74 C-18,-44 -30,2 -28,47') + T.st('M11,-73 C-23,-43 -35,2 -33,46') + T.s('M20,-74 C48,-46 54,4 46,57') + T.st('M24,-73 C52,-45 58,4 50.4,58')
    + T.s('M-72,37 C-26,39 24,46 72,54 C84,54 94,51 100,44', 1.1)
    + `<ellipse cx="18" cy="-75" rx="8" ry="4.6" fill="${T.c.base}" stroke="${T.c.edge}" stroke-width="${T.w(1.6)}"/>`
    + [[-2, -30], [66, -26], [-54, -14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="${T.c.deep}" stroke="${T.c.seam}" stroke-width="${T.w(1)}"/>`).join('');
}

function bucket(T) {
  const rows = [0.26, 0.5, 0.74].map((t) => `M${n(-68 - 40 * t)},${n(4 + 54 * t)} C${n(-38 - 16 * t)},${n(24 + 52 * t)} ${n(38 + 16 * t)},${n(24 + 52 * t)} ${n(68 + 40 * t)},${n(4 + 54 * t)}`);
  return T.p('M-70,2 C-86,16 -101,36 -108,58 C-80,84 80,84 108,58 C101,36 86,16 70,2 Z', { rim: 13, cast: 0.34, folds: [[-66, 26, -80, 46, -84, 68, 5, 0.7], [54, 28, 66, 48, 66, 72, 5, 0.7]] })
    + rows.map((d) => T.st(d, T.c.seam, 0.75)).join('')
    + T.p('M-70,6 C-68,-24 -60,-52 -54,-66 C-36,-78 36,-78 54,-66 C60,-52 68,-24 70,6 C40,22 -40,22 -70,6 Z', { rim: 15, cast: 0.24, folds: [[-30, -50, -20, -26, -34, 6, 6, 0.5], [26, -58, 40, -30, 34, 4, 6, 0.5]] })
    + T.s('M-54,-66 C-38,-52 38,-52 54,-66', 1.4) + T.st('M-55,-61 C-38,-47 38,-47 55,-61')
    + T.st('M-69,-2 C-40,13 40,13 69,-2') + T.s('M50,-54 C56,-34 61,-14 62,8', 1.1)
    + [[-22, -12], [-10, -10]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.8" fill="${T.c.deep}" stroke="${T.c.seam}" stroke-width="${T.w(1)}"/>`).join('');
}

function beret(T) {
  return T.p('M-62,34 C-40,48 44,50 70,32 L66,50 C40,62 -36,62 -58,50 Z', { rim: 6, cast: 0.3, fill: T.c.under })
    + T.p('M-68,40 C-108,24 -122,-10 -98,-36 C-70,-62 -10,-70 44,-58 C100,-46 126,-12 110,14 C100,32 84,40 72,40 C40,50 -36,52 -68,40 Z', { rim: 22, power: 1.1, tex: [T.wool()], cast: 0.34, folds: [[-92, -4, -50, 22, 0, 24, 9, 0.8], [104, -4, 70, 22, 20, 26, 8, 0.8], [-40, -46, -10, -30, 40, -40, 9, 0.5]], creases: [[-62, 38, -58, 24, -66, 10, 2.4], [-40, 44, -38, 30, -44, 18, 2.2], [40, 45, 40, 30, 48, 18, 2.2], [62, 41, 62, 28, 72, 14, 2.4]] })
    + T.p('M-4,-62 C-6,-72 -2,-82 4,-82 C10,-82 10,-72 8,-61 Z', { rim: 3, cast: 0.2 });
}

/* ---------- 配饰 ---------- */

function scarf(T) {
  const fringe = (x0, x1, y0, y1) => Array.from({ length: 13 }, (_, i) => {
    const t = (i + 0.5) / 13;
    const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    const d = `M${n(x)},${n(y - 2)} C${n(x + (i % 2 ? 1 : -1))},${n(y + 9)} ${n(x + (i % 3) - 1)},${n(y + 16)} ${n(x + (i % 2 ? 2 : -1))},${n(y + 25 + (i % 3))}`;
    return T.s(d, 4, T.c.edge) + T.s(d, 2.4, T.c.base);
  }).join('');
  const tex = [T.twill(3.2, 0.22)];
  return fringe(4, 58, 206, 214) + T.p('M10,-10 C30,40 44,120 60,214 C42,214 22,212 4,206 C2,130 -10,60 -26,0 Z', { tex, rim: 12, folds: [[4, 20, 24, 110, 32, 208, 6, 0.9]], creases: [[14, 60, 32, 130, 46, 210, 2, 0.8]] })
    + fringe(-58, -8, 238, 240) + T.p('M-30,-10 C-44,60 -56,150 -60,238 C-42,241 -24,242 -6,240 C-2,150 10,70 26,-4 Z', { tex, rim: 12, cast: 0.34, folds: [[-8, 10, -30, 120, -40, 236, 6, 0.9], [8, 20, -8, 110, -18, 238, 5, 0.7]], creases: [[-18, 40, -40, 130, -50, 236, 2, 0.8]] })
    + T.s('M-59.6,230 C-42,233 -24,234 -6,232', 1) 
    + T.p('M-54,-54 C-40,-78 40,-80 56,-54 C66,-34 54,-4 26,8 C8,16 -14,14 -32,6 C-58,-8 -66,-34 -54,-54 Z', { tex, rim: 13, power: 1.1, cast: 0.34, folds: [[-50, -40, -10, -10, 44, -22, 7, 1], [-44, -20, -6, 6, 34, -4, 6, 0.9]], creases: [[-52, -44, -14, -18, 44, -32, 2, 0.8], [-46, -24, -10, 0, 34, -10, 2, 0.8]] })
    + T.p('M-40,-58 C-22,-68 24,-68 42,-58 C34,-42 -30,-42 -40,-58 Z', { fill: T.c.under, rim: 6, cast: 0, line: 0.85 });
}

const isMetal = (T) => (T.c.hex === COLORS.gold[1] ? 'gold' : T.c.hex === COLORS.silver[1] ? 'silver' : '');
function bead(T, x, y, r) {
  return `<circle cx="${n(x + r * 0.16)}" cy="${n(y + r * 0.3)}" r="${r}" fill="#2a2520" opacity=".2"/><circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${T.ball()}" stroke="${T.c.edge}" stroke-width="${T.w(0.9)}"/><ellipse cx="${n(x - r * 0.32)}" cy="${n(y - r * 0.38)}" rx="${n(r * 0.24)}" ry="${n(r * 0.17)}" fill="#fff" opacity="${T.c.dark ? 0.6 : 0.95}"/>`;
}
const chain = (T, pts, kind, size, wire = T.w(1.7)) => pts.map(([x, y, turn], i) => {
  const at = `cx="${n(x)}" cy="${n(y)}" rx="${size}" ry="${n(i % 2 ? size * 0.34 : size * 0.66)}" transform="rotate(${n(turn)} ${n(x)} ${n(y)})" fill="none"`;
  // 深边、金属本色、朝光一侧的细高光。
  return `<ellipse ${at} stroke="${METAL[kind][2]}" stroke-width="${n(wire + T.w(1.6))}"/><ellipse ${at} stroke="${METAL[kind][wire > 2 ? 1 : 3]}" stroke-width="${n(wire)}"/>`
    + (wire > 2 ? `<ellipse ${at} stroke="${METAL[kind][0]}" stroke-width="${n(wire * 0.36)}" stroke-dasharray="${n(size * 1.1)} ${n(size * 1.7)}"/>` : '');
}).join('');
// 沿椭圆等距取点。
const around = (count, rx, ry, from, to, drop = 0) => Array.from({ length: count }, (_, i) => {
  const t = from + ((to - from) * i) / (count - 1);
  const x = Math.cos(t) * rx;
  const y = Math.sin(t) * ry + (Math.sin(t) > 0 ? drop * Math.sin(t) ** 3 : 0);
  return [x, y, (Math.atan2(Math.cos(t) * ry, -Math.sin(t) * rx) * 180) / Math.PI];
});

function necklace(T) {
  const kind = isMetal(T);
  if (!kind) {
    const pts = around(44, 78, 96, -Math.PI / 2 + 0.1, Math.PI * 1.5 - 0.1, 10);
    return pts.map(([x, y]) => bead(T, x, y, 5.9)).join('') + `<circle cx="0" cy="-96" r="5" fill="${T.metal('gold')}" stroke="#6b5020" stroke-width="${T.w(1)}"/>`;
  }
  return chain(T, around(76, 76, 88, -Math.PI / 2, Math.PI * 1.5, 26), kind, 4.4)
    + `<circle cx="0" cy="120" r="5" fill="none" stroke="${METAL[kind][2]}" stroke-width="3.4"/><circle cx="0" cy="120" r="5" fill="none" stroke="${METAL[kind][3]}" stroke-width="1.8"/>`
    + T.soft('M-15,146 a17,17 0 1 0 34,0 a17,17 0 1 0 -34,0', '#2a2520', 0.3, 1.2)
    + `<circle cx="0" cy="142" r="17" fill="${T.metal(kind)}" stroke="${METAL[kind][2]}" stroke-width="${T.w(1.5)}"/><circle cx="0" cy="142" r="12.6" fill="none" stroke="${METAL[kind][2]}" stroke-width="${T.w(1)}" opacity=".7"/><path d="M0,132 L2.4,139.6 L10,142 L2.4,144.4 L0,152 L-2.4,144.4 L-10,142 L-2.4,139.6 Z" fill="${METAL[kind][0]}" stroke="${METAL[kind][2]}" stroke-width="${T.w(0.7)}"/>`;
}

function bracelet(T) {
  const kind = isMetal(T);
  if (!kind) return around(23, 68, 54, -Math.PI / 2 + 0.16, Math.PI * 1.5 - 0.16).map(([x, y]) => bead(T, x, y, 8)).join('') + `<circle cx="0" cy="-54" r="9" fill="${T.metal('gold')}" stroke="#6b5020" stroke-width="${T.w(1.2)}"/>`;
  return T.glow('M-68,6 C-64,74 68,74 69,6', '#2a2520', 7, 0.3, 0.9)
    + chain(T, around(44, 68, 54, -Math.PI / 2 + 0.2, Math.PI * 1.5 - 0.2), kind, 7, 2.6)
    + `<rect x="-14" y="-60" width="28" height="11" rx="5.5" fill="${T.metal(kind)}" stroke="${METAL[kind][2]}" stroke-width="${T.w(1.4)}"/>`;
}

function earrings(T) {
  const kind = isMetal(T);
  // 圈形：粗细从上到下渐变，耳针在顶端。
  const hoop = 'M0,-26 C16,-26 28,-12 28,6 C28,25 16,38 0,38 C-16,38 -28,25 -28,6 C-28,-12 -16,-26 0,-26 Z M0,-20 C-12,-20 -21,-8 -21,5 C-21,18 -12,26 0,26 C12,26 21,18 21,5 C21,-8 12,-20 0,-20 Z';
  const one = kind
    ? `<path d="${hoop}" transform="translate(1,2.4)" fill="#2a2520" fill-rule="evenodd" opacity=".22"/><path d="M-7,-25 C-7,-37 9,-38 10,-22" fill="none" stroke="${METAL[kind][2]}" stroke-width="2"/><path d="M-7,-25 C-7,-37 9,-38 10,-22" fill="none" stroke="${METAL[kind][3]}" stroke-width=".9"/><path d="${hoop}" fill="${T.metal(kind)}" fill-rule="evenodd" stroke="${METAL[kind][2]}" stroke-width="${T.w(1.4)}"/><path d="M-24.6,4 C-24,-10 -14,-22 -2,-23 M20,24 C15,30 8,33 0,32.6" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".85"/>`
    : `<path d="M0,-6 L0,16" stroke="#8c6527" stroke-width="3.6"/><path d="M0,-6 L0,16" stroke="#ecd08a" stroke-width="1.8"/><circle cx="0" cy="-14" r="8" fill="${T.metal('gold')}" stroke="#6b5020" stroke-width="${T.w(1.2)}"/>${bead(T, 0, 30, 16)}`;
  return `<g transform="translate(-34,0)">${one}</g><g transform="translate(36,10)">${one}</g>`;
}

function belt(T) {
  // 扣好的一圈，正面略俯视。
  const metal = T.metal(T.hw);
  return T.p('M-118,-14 C-112,-44 -60,-58 0,-58 C60,-58 112,-44 118,-14 L114,12 C100,-14 56,-28 0,-28 C-56,-28 -100,-14 -114,12 Z', { fill: T.c.under, rim: 8, cast: 0.24 })
    + T.p('M-118,-14 C-108,14 -58,30 0,30 C58,30 108,14 118,-14 C122,-4 122,10 118,18 C104,46 58,62 0,62 C-58,62 -104,46 -118,18 C-122,10 -122,-4 -118,-14 Z', { rim: 10, power: 1.1, cast: 0.34 })
    + T.st('M-117,-7 C-104,20 -56,35 0,35 C56,35 104,20 117,-7') + T.st('M-117,12 C-100,40 -56,57 0,57 C56,57 100,40 117,12')
    + [48, 62, 76].map((x) => `<ellipse cx="${x}" cy="${n(44.4 - (x * x) / 620)}" rx="2.4" ry="2.8" fill="${T.c.deep}"/>`).join('')
    + T.p('M22,28 L34,27 L36,60 L24,62 Z', { rim: 3, cast: 0.28, line: 0.8 })
    + `<rect x="-24" y="24" width="40" height="44" rx="5" fill="none" stroke="#3d3222" stroke-width="${n(6 + T.w(2.4))}"/><rect x="-24" y="24" width="40" height="44" rx="5" fill="none" stroke="${metal}" stroke-width="6"/><path d="M-22,46 L18,45" stroke="#3d3222" stroke-width="${n(4.4 + T.w(2))}" stroke-linecap="round"/><path d="M-22,46 L18,45" stroke="${metal}" stroke-width="4.4" stroke-linecap="round"/>`;
}

function watch(T) {
  const kind = isMetal(T);
  const caseKind = kind || T.hw;
  const band = 'M-15,-24 C-15,-60 -12,-96 -11,-118 C-10,-124 10,-124 11,-118 C12,-96 15,-60 15,-24 Z';
  const tail = 'M-15,24 C-15,64 -12,104 -11,130 C-8,140 8,140 11,130 C12,104 15,64 15,24 Z';
  const links = (y0, y1) => Array.from({ length: Math.round((y1 - y0) / 7) }, (_, i) => `M-15,${n(y0 + i * 7)} L15,${n(y0 + i * 7)}`).join(' ');
  const strapArt = kind
    ? [band, tail].map((d, i) => T.p(d, { rim: 6, cast: 0.3, extra: T.s(i ? links(40, 140) : links(-120, -34), 1.4, METAL[kind][2]) + T.s('M-5.4,-130 L-5.4,140 M5.4,-130 L5.4,140', 1.2, METAL[kind][2]) })).join('')
    : T.p(band, { rim: 6, cast: 0.3 }) + T.p(tail, { rim: 6, cast: 0.3 }) + T.st('M-11.4,-36 C-11,-64 -9,-96 -8,-116 M11.4,-36 C11,-64 9,-96 8,-116 M-11.4,36 C-11,64 -9,104 -8,128 M11.4,36 C11,64 9,104 8,128')
      + [84, 94, 104, 114].map((y) => `<ellipse cx="0" cy="${y}" rx="1.5" ry="2" fill="${T.c.dark ? '#0c0c0c' : T.c.deep}"/>`).join('')
      + `<rect x="-14" y="-130" width="28" height="15" rx="3" fill="none" stroke="#3d3a35" stroke-width="${n(3.4 + T.w(2))}"/><rect x="-14" y="-130" width="28" height="15" rx="3" fill="none" stroke="${T.metal(caseKind)}" stroke-width="3.4"/>`;
  return strapArt
    + both((m) => ['M14,-34 L20,-34 L23,-18 L14,-22 Z', 'M14,34 L20,34 L23,18 L14,22 Z'].map((d) => `<path d="${m(d)}" fill="${T.metal(caseKind)}" stroke="#4d4a44" stroke-width="${T.w(1.2)}"/>`).join(''))
    + `<rect x="29" y="-5" width="7" height="10" rx="2" fill="${T.metal(caseKind)}" stroke="#4d4a44" stroke-width="${T.w(1)}"/>`
    + T.soft('M-28,6 a30,30 0 1 0 60,0 a30,30 0 1 0 -60,0', '#2a2520', 0.35, 1.6)
    + `<circle r="31" fill="${T.metal(caseKind)}" stroke="#4d4a44" stroke-width="${T.w(1.6)}"/><circle r="25.6" fill="#f8f6f1" stroke="#6a665e" stroke-width="${T.w(1.2)}"/>`
    + Array.from({ length: 12 }, (_, i) => `<path d="M0,-23 L0,${i % 3 ? -19.6 : -17}" transform="rotate(${i * 30})" stroke="#3b3935" stroke-width="${i % 3 ? 1 : 1.8}"/>`).join('')
    + '<path d="M0,0 L-9.4,-8.6" stroke="#2b2a28" stroke-width="2.4" stroke-linecap="round"/><path d="M0,0 L11.4,-14.6" stroke="#2b2a28" stroke-width="1.7" stroke-linecap="round"/><path d="M-1,5 L1.4,-18" stroke="#a5452f" stroke-width=".8" transform="rotate(200)"/><circle r="1.9" fill="#2b2a28"/>'
    + '<path d="M-20,-10 C-16,-19 -6,-23 4,-22 C-6,-18 -13,-12 -17,-3 Z" fill="#fff" opacity=".55"/>';
}

/* ---------- 款式表：u 每厘米单位数，box 图形边界，zoom 摆拍时小件略放大 ---------- */

export const ART = {
  outer: { puffer: { draw: puffer, box: [-169, -53, 169, 336] }, coat: { draw: coat, box: [-159, -23, 159, 444] }, trench: { draw: trench, box: [-155, -23, 155, 432] }, blazer: { draw: blazer, box: [-148, -22, 148, 304] }, jacket: { draw: jacket, box: [-155, -21, 155, 292] }, cardigan: { draw: cardigan, box: [-151, -19, 151, 291] } },
  top: { tee: { draw: tee, box: [-153, -3, 153, 267] }, shirt: { draw: shirt, box: [-147, -19, 147, 276] }, knit: { draw: knit, box: [-152, -3, 152, 269] }, polo: { draw: polo, box: [-140, -18, 140, 268] }, hoodie: { draw: hoodie, box: [-155, -66, 155, 271] }, blouse: { draw: blouse, box: [-143, -18, 143, 256] } },
  bottom: { straight: { draw: straight, box: [-107, -1, 107, 401] }, wide: { draw: wide, box: [-139, -1, 139, 415] }, trousers: { draw: trousers, box: [-99, -1, 99, 407] }, jeans: { draw: jeans, box: [-102, -1, 102, 399] }, aline: { draw: aline, box: [-122, -2, 122, 282] }, shorts: { draw: shorts, box: [-116, -1, 116, 197] } },
  dress: { shirtdress: { draw: shirtdress, box: [-131, -18, 131, 471] }, knitdress: { draw: knitdress, box: [-121, -38, 121, 446] }, slip: { draw: slip, box: [-101, -28, 101, 523] } },
  shoes: { sneaker: { draw: sneaker, u: 10, zoom: 1.2, box: [3, -208, 336, 1] }, runner: { draw: runner, u: 10, zoom: 1.2, box: [-1, -220, 348, 1] }, loafer: { draw: loafer, u: 10, zoom: 1.2, box: [1, -138, 329, 0] }, ankleboot: { draw: ankleboot, u: 10, zoom: 1.1, box: [1, -306, 341, 1] }, flats: { draw: flats, u: 10, zoom: 1.2, box: [6, -130, 324, 0] }, derby: { draw: derby, u: 10, zoom: 1.2, box: [-3, -183, 330, 2] } },
  bag: { crossbody: { draw: crossbody, u: 8, zoom: 1, box: [-108, -253, 108, 93] }, tote: { draw: tote, u: 8, box: [-125, -218, 125, 140] }, backpack: { draw: backpack, u: 8, box: [-124, -191, 124, 169] }, shoulder: { draw: shoulder, u: 8, zoom: 1.1, box: [-114, -133, 114, 69] } },
  hat: { beanie: { draw: beanie, u: 8, zoom: 1.2, box: [-91, -92, 91, 94] }, cap: { draw: cap, u: 8, zoom: 1.15, box: [-154, -80, 101, 83] }, bucket: { draw: bucket, u: 8, zoom: 1.1, box: [-108, -75, 108, 78] }, beret: { draw: beret, u: 8, zoom: 1.1, box: [-110, -82, 115, 59] } },
  accessory: { scarf: { draw: scarf, zoom: 0.8, box: [-61, -73, 61, 268] }, necklace: { draw: necklace, u: 8, zoom: 1.4, box: [-84, -102, 85, 159] }, bracelet: { draw: bracelet, u: 16, zoom: 2.2, box: [-76, -63, 77, 65] }, belt: { draw: belt, u: 8, zoom: 1.0, box: [-121, -58, 121, 72] }, watch: { draw: watch, u: 10, zoom: 1.75, box: [-31, -132, 36, 138] }, earrings: { draw: earrings, u: 16, zoom: 2.9, box: [-62, -35, 65, 61] } },
};

/* ---------- 版面 ---------- */

const W = 1000;
const H = 770;
const GAP = 6; // 厘米
const MARGIN = 40;
const size = (slot, item) => {
  const { box, u = 4, zoom = 1 } = ART[slot][item];
  return { slot, item, w: ((box[2] - box[0]) / u) * zoom, h: ((box[3] - box[1]) / u) * zoom };
};

// 主件各占一列，小件试遍各列的上方、下方或单独一列，取画面最满、最均衡的一种。
function arrange(look) {
  const parts = Object.fromEntries(Object.entries(look).map(([slot, [item]]) => [slot, size(slot, item)]));
  const mains = ['outer', 'top', 'dress', 'bottom'].filter((slot) => parts[slot]);
  const minors = ['hat', 'accessory', 'bag', 'shoes'].filter((slot) => parts[slot]);
  const spots = [];
  mains.forEach((_, col) => spots.push([col, 'up'], [col, 'down']));
  spots.push([mains.length, 'side']);
  let best = null;
  const measure = (plan) => {
    const cols = [...mains.map((slot) => ({ up: [], main: parts[slot], down: [] })), { up: [], main: null, down: [] }];
    plan.forEach(([col, where], i) => cols[col][where === 'up' ? 'up' : 'down'].push(parts[minors[i]]));
    const used = cols.filter(({ up, main, down }) => main || up.length || down.length).map((col) => {
      const rows = [];
      const side = !col.main;
      if (side) col.down.forEach((part) => rows.push([part]));
      else {
        if (col.up.length) rows.push(col.up);
        rows.push([col.main]);
        if (col.down.length) rows.push(col.down);
      }
      const rowW = (row) => row.reduce((sum, part) => sum + part.w, 0) + GAP * (row.length - 1);
      const rowH = (row) => Math.max(...row.map((part) => part.h));
      return { rows, w: Math.max(...rows.map(rowW)), h: rows.reduce((sum, row) => sum + rowH(row), 0) + GAP * (rows.length - 1), rowW, rowH, side };
    });
    const width = used.reduce((sum, col) => sum + col.w, 0) + GAP * (used.length - 1);
    const height = Math.max(...used.map((col) => col.h));
    const scale = Math.min((W - MARGIN * 2) / width, (H - MARGIN * 2) / height);
    const slack = used.reduce((sum, col) => sum + (H / scale - col.h) * col.w, 0) / ((W / scale) * (H / scale));
    return { cols: used, width, height, scale, score: scale * (1 - slack * 0.35) };
  };
  const walk = (i, plan, cost) => {
    if (i === minors.length) {
      const made = measure(plan);
      const score = made.score * (1 - cost);
      if (!best || score > best.score + 1e-9) best = { ...made, score };
      return;
    }
    const slot = minors[i];
    for (const [col, where] of spots) {
      if ((slot === 'hat' && where === 'down') || (slot === 'shoes' && where === 'up')) continue;
      const penalty = slot === 'bag' && where === 'up' ? 0.05 : 0;
      walk(i + 1, [...plan, [col, where]], cost + penalty);
    }
  };
  walk(0, [], 0);

  const { cols, width, scale } = best;
  const wide = W / scale;
  const tall = H / scale;
  const placeable = Object.keys(parts).length;
  // 剩下的横向空间匀给列距，两侧边距不小于 MARGIN。
  const gapX = GAP + ((wide - width - (MARGIN * 2) / scale) / (cols.length + 0.6)) * 0.9;
  let x = (wide - (width + (cols.length - 1) * (gapX - GAP))) / 2;
  const placed = [];
  cols.forEach((col) => {
    const free = tall - col.h;
    const alone = col.rows.length === 1;
    const gapY = alone ? GAP : GAP + (free - (MARGIN * 2) / scale) / (col.rows.length + 0.6);
    const block = col.h + (col.rows.length - 1) * (gapY - GAP);
    // 单独一列时，上衣略高、下装略低，画面有错落。
    let y = (tall - block) * (alone ? { top: 0.4, bottom: 0.62 }[col.rows[0][0].slot] ?? 0.5 : 0.5);
    for (const row of col.rows) {
      const h = col.rowH(row);
      const extra = (col.w - col.rowW(row)) / (row.length + 1);
      let px = x + extra;
      for (const part of row) {
        const room = extra * 1.4 + (row.length === 1 ? (gapX - GAP) * 0.7 : 0);
        const grow = mains.includes(part.slot) ? 1 : Math.max(1, Math.min(placeable <= 3 ? 1.45 : 1.18, 1 + room / part.w, 1 + (alone ? 1 : ((gapY - GAP) * 0.9) / part.h)));
        placed.push({ ...part, cx: (px + part.w / 2) * scale, cy: (y + h / 2) * scale, scale: scale * grow });
        px += part.w + GAP + extra;
      }
      y += h + gapY;
    }
    x += col.w + gapX;
  });
  return placed;
}

let serial = 0;
function newDoc() {
  serial += 1;
  return { uid: `oa${serial.toString(36)}`, ids: new Map(), defs: [] };
}
function drawPiece(doc, { slot, item, color, cx, cy, scale }) {
  const { draw, box, u = 4, zoom = 1 } = ART[slot][item];
  const k = (scale * zoom) / u;
  const x = cx - ((box[0] + box[2]) / 2) * k;
  const y = cy - ((box[1] + box[3]) / 2) * k;
  return `<g data-slot="${slot}" transform="translate(${n(x)},${n(y)}) scale(${Math.round(k * 1e4) / 1e4})">${draw(kit(doc, COLORS[color][1], k, u, box))}</g>`;
}
const wrap = (doc, label, body, w = W, h = H) => `<svg class="outfit-art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}"><defs>${doc.defs.join('')}</defs>${body}</svg>`;

function safeProblem(look) {
  try {
    return lookProblem(look);
  } catch {
    return '搭配格式错误';
  }
}

export function renderOutfit(look, options) {
  if (safeProblem(look)) return '';
  const title = line(options?.title);
  const doc = newDoc();
  const body = arrange(look).map((part) => drawPiece(doc, { ...part, color: look[part.slot][1] })).join('');
  const names = lookItems(look).map((piece) => piece.text).join('、');
  return wrap(doc, `${title ? `${title}：` : ''}搭配图，${names}`, body);
}

// 单件图：给选款面板和预览页用。
export function renderPiece(slot, item, color) {
  if (!Object.hasOwn(GARMENTS, slot) || !Object.hasOwn(GARMENTS[slot].items, item) || !Object.hasOwn(COLORS, color)) return '';
  const doc = newDoc();
  const part = size(slot, item);
  const scale = Math.min(540 / part.w, 540 / part.h);
  return wrap(doc, COLORS[color][0] + GARMENTS[slot].items[item], drawPiece(doc, { slot, item, color, cx: 300, cy: 300, scale }), 600, 600);
}

/* ---------- 一页形象卡片 ---------- */

const line = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const plain = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});
const inkOn = textOnColor;

export function renderCard(input) {
  const { title, facts, card, look, badge } = plain(input);
  const text = plain(card);
  const head = line(title);
  const about = (Array.isArray(facts) ? facts : [facts]).map(line).filter(Boolean);
  const note = line(badge);
  const art = renderOutfit(look, { title: head });
  const colors = art ? lookColors(look) : [];
  const pieces = art ? lookItems(look).map((piece) => piece.text) : [];
  const [lead, ...rows] = CARD_FIELDS.map(({ id, label }) => ({ label, value: line(text[id]) }));
  const filled = rows.filter((row) => row.value);
  const more = line(text[CARD_DETAIL.id]);
  return `<article class="outfit-card"><div class="outfit-card-face">`
    + (head || about.length || note ? `<div class="outfit-card-head">${head ? `<h3>${esc(head)}</h3>` : ''}${about.length || note ? `<p><span>${about.map(esc).join(' · ')}</span>${note ? `<small>${esc(note)}</small>` : ''}</p>` : ''}</div>` : '')
    + (art ? `<div class="outfit-card-art">${art}</div><ul class="outfit-card-colors" aria-label="这套的颜色">${colors.map(({ label, hex }) => `<li style="background:${hex};color:${inkOn(hex)}">${esc(label)}</li>`).join('')}</ul>` : '')
    + (lead.value || filled.length ? `<div class="outfit-card-text">${lead.value ? `<p class="outfit-card-lead"><small>${esc(lead.label)}</small> ${esc(lead.value)}</p>` : ''}${filled.length ? `<dl>${filled.map(({ label, value }) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>` : ''}</div>` : '')
    + '</div>'
    + (more || pieces.length ? `<details class="outfit-card-more"><summary>${esc(CARD_DETAIL.label)}</summary>${more ? `<p>${esc(more)}</p>` : ''}${pieces.length ? `<p>这一套：${pieces.map(esc).join('、')}。</p>` : ''}</details>` : '')
    + '</article>';
}
