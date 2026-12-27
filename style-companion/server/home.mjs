// 首页的服务器版入口。搭配师和价格随网页一起到，之后定时看有没有变化。
import { api } from './client.mjs';

const embedded = JSON.parse(document.querySelector('#dabian-state').textContent);
let version = embedded?.version;
let update = () => {};
const live = globalThis.dabianHome = { ...embedded, listen(callback) { update = callback; } };

async function check() {
  if (document.hidden) return;
  try {
    const data = await api('state', { since: version });
    if (data.same) return;
    const same = JSON.stringify([data.stylists, data.config, data.reviews]) === JSON.stringify([live.stylists, live.config, live.reviews]);
    Object.assign(live, { stylists: data.stylists, config: data.config, reviews: data.reviews });
    version = data.version;
    if (!same) update();
  } catch { /* 下一轮再试，页面上的还能看。 */ }
}
// 网页到了、数据没到，先问一次，别拿示例名单顶替。
if (!embedded) await check();
live.stylists ||= [];
await import('../styles/window3d/app.mjs?v=6');
setInterval(check, 10000);
document.addEventListener('visibilitychange', check);
window.addEventListener('pageshow', event => { if (event.persisted) check(); });
