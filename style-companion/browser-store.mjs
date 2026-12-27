// 存储接口的静态版：读最新、写入、听变化都在这个浏览器的 localStorage 里。
// 服务器版在 server/client.mjs，用同一组方法，页面不用分两套。
import { expireOrders } from './rules.mjs';
import { freshState, loadStateInfo, serializeState, STORAGE_KEY } from './store.mjs';
import { mergeStates, writeSingleTab } from './sync.mjs';

const CHANGED = '数据已变，请刷新后重试，未覆盖其他页面的数据。';
const RESET = '演示数据损坏或版本不兼容，已恢复初始演示数据。';

export function browserStore() {
  function readLatest() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return { ...loadStateInfo(raw, Date.now()), raw };
    } catch {
      return { state: freshState(), recovered: true };
    }
  }
  const initial = readLatest();
  let lastRaw = initial.raw;
  const singleTab = !navigator.locks?.request;

  async function locked(callback) {
    if (!singleTab) return navigator.locks.request(STORAGE_KEY, callback);
    if (localStorage.getItem(STORAGE_KEY) !== lastRaw) throw new Error(CHANGED);
    return callback();
  }
  function write(state) {
    const raw = serializeState(state);
    if (singleTab) writeSingleTab(localStorage, STORAGE_KEY, lastRaw, raw);
    else localStorage.setItem(STORAGE_KEY, raw);
    lastRaw = raw;
  }

  return {
    initial,
    warning: singleTab ? '此浏览器使用单标签页保存，请只开一个页面。' : '',
    read: () => readLatest().state,
    // adopt 在锁里执行，别的标签页插不进来。
    commit: (before, local, reset, adopt) => locked(() => {
      const latest = readLatest().state;
      const merged = reset ? freshState() : mergeStates(before, local, latest);
      merged.orders = expireOrders(merged.orders, Date.now() + merged.clockOffset);
      write(merged);
      adopt(merged);
    }),
    async recover(adopt) {
      let recovered = false;
      await locked(() => {
        const latest = readLatest();
        recovered = latest.recovered;
        if (recovered) write(latest.state);
        adopt(latest.state);
      });
      return recovered;
    },
    // 补算超时。返回要给用户看的一句话，没有变化就是空的。
    async refresh(adopt, notify) {
      let changed = false;
      await locked(() => {
        const latest = readLatest();
        const updated = expireOrders(latest.state.orders, Date.now() + latest.state.clockOffset);
        changed = updated.some((order, index) => order !== latest.state.orders[index]);
        latest.state.orders = updated;
        if (changed || latest.recovered) write(latest.state);
        adopt(latest.state);
        if (latest.recovered) notify(RESET);
      });
      return changed ? '超时订单已自动更新，正在填写的内容已保留。' : '';
    },
    listen(receive) {
      window.addEventListener('storage', event => {
        if (event.key === STORAGE_KEY || event.key === null) receive();
      });
    },
    // 收到变化后取最新的。refused 表示不能接，message 是给用户看的话。
    latest(baseline) {
      const { state, raw, recovered } = readLatest();
      if (singleTab && raw !== lastRaw) return { refused: true, message: CHANGED };
      if (JSON.stringify(state) === JSON.stringify(baseline)) return null;
      return { state, message: recovered ? RESET : '已同步另一个标签页的演示数据。' };
    },
  };
}
