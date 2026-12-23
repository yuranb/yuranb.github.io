// 衣橱：每件衣服存成一张三联灰度图（明暗 | 副色蒙版 | 高光），颜色在这里上。
const cache = new Map();
const LIN = new Float32Array(256), GAMMA = new Uint8ClampedArray(4097);
for (let i = 0; i < 256; i++) LIN[i] = ((i / 255) ** 2.2 * 2.2) ** 1.12;
for (let i = 0; i <= 4096; i++) GAMMA[i] = Math.round((i / 4096) ** (1 / 2.2) * 255);

export const SECOND = {
  sneakers: '#e2e0d8', crossbody: '#d4b06e', flats: '#d4b096', watch: '#c8c8c6', belt: '#c8ba96',
  down: '#1e2020', shirt: '#e6e4dc', tote: '#d4b06e', backpack: '#33241c', trucker: '#8a7a5c',
};
const hex = value => [1, 3, 5].map(i => (parseInt(value.slice(i, i + 2), 16) / 255) ** 2.2);

function load(name) {
  if (!cache.has(name)) cache.set(name, new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const w = image.naturalWidth / 3, h = image.naturalHeight;
      const canvas = document.createElement('canvas');
      canvas.width = w * 3; canvas.height = h;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      resolve({ w, h, px: context.getImageData(0, 0, w * 3, h).data });
    };
    image.onerror = () => { cache.delete(name); reject(new Error(name)); };
    image.src = new URL('wardrobe/' + name + '.webp', import.meta.url).href;
  }));
  return cache.get(name);
}

export async function paint(canvas, name, color, second = SECOND[name] || '#2e201a') {
  const ticket = canvas.ticket = Symbol(name);
  const { w, h, px } = await load(name);
  if (canvas.ticket !== ticket) return;
  canvas.width = w; canvas.height = h;
  const context = canvas.getContext('2d'), out = context.createImageData(w, h), data = out.data;
  const a = hex(color), b = hex(second);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w * 3 + x) * 4, o = (y * w + x) * 4, alpha = px[i + 3];
    if (!alpha) continue;
    const light = LIN[px[i]], mix = px[i + w * 4] / 255, shine = px[i + w * 8] / 510;
    for (let c = 0; c < 3; c++) data[o + c] = GAMMA[Math.min(4096, ((a[c] * (1 - mix) + b[c] * mix) * light + shine) * 4096 | 0)];
    data[o + 3] = alpha;
  }
  context.putImageData(out, 0, 0);
}

// 布样：从大衣的明暗里裁一块平整的布。
export async function swatch(canvas, name, color, x = 0.6, y = 0.55, size = 110) {
  const full = document.createElement('canvas');
  await paint(full, name, color);
  canvas.width = size; canvas.height = size;
  canvas.getContext('2d').drawImage(full, full.width * x, full.height * y, size, size, 0, 0, size, size);
}

export function garment(name, color, second) {
  const canvas = document.createElement('canvas');
  canvas.width = 2; canvas.height = 2;
  paint(canvas, name, color, second).catch(() => canvas.remove());
  return canvas;
}
