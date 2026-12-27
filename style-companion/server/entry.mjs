// 服务器版的入口：先向服务器要数据，再打开和静态版同一套页面。
import { keyring, pull, remote, remoteStore } from './client.mjs';
import { server, showOrder } from './pages.mjs';

// 私密链接：把钥匙存进这台设备，再把它从地址栏里拿掉。
function openLink() {
  const key = location.hash.match(/^#o\/([a-f0-9]{64})$/)?.[1];
  if (!key) return null;
  const known = keyring.all().some(entry => entry.key === key);
  if (!known) keyring.put(key);
  history.replaceState(history.state, '', '#orders');
  return { key, known };
}
function openedLink({ key, known }) {
  const id = keyring.all().find(entry => entry.key === key)?.id;
  if (id) {
    showOrder(id);
    return;
  }
  if (remote.problem) return;
  if (!known) keyring.drop(key);
  document.querySelector('#notice').textContent = '这条链接找不到订单，请检查是不是复制完整了。';
}

const opened = openLink();
// 开着页面时又点进一条私密链接。
window.addEventListener('hashchange', () => {
  const again = openLink();
  if (!again) return;
  setTimeout(async () => {
    remote.version = undefined;
    await remote.check();
    openedLink(again);
  });
});

try {
  if (opened) remote.need = 'customer';
  await pull();
  globalThis.dabianStore = remoteStore(server);
  await import('../app.mjs?v=6');
  window.bootReady();
  if (opened) openedLink(opened);
} catch (error) {
  console.error(error);
  window.bootLost();
}
