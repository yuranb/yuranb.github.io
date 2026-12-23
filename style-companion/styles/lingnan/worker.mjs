// 后台线程：收衣物像素和场景，算好整张图再交回去。
import { makePiece, render } from './render.mjs';
const pieces = new Map(), maps = new Map();
onmessage = ({ data: m }) => {
  if (m.piece) { pieces.set(m.piece, makePiece(new Uint8ClampedArray(m.data))); return; }
  if (m.map) { maps.set(m.map, m.data); return; }
  if (m.light) m.scene.light.map = maps.get(m.light);
  const run = render(m.scene, m.scene.items.map(i => pieces.get(i.id))); let s; do s = run.next(); while (!s.done);
  postMessage({ job: m.job, data: s.value.buffer }, [s.value.buffer]);
};
