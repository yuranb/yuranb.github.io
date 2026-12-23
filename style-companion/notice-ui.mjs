// 提示条外框与关闭控制：不改动 ui.mjs / app.mjs，独立监听 #notice 文本变化。

export function syncNoticeDock(dock, notice, closeBtn) {
  if (!dock || !notice) return false;
  const hasText = Boolean(String(notice.textContent || '').trim());
  if (hasText) {
    notice.style?.removeProperty?.('top');
    dock.dataset.open = 'true';
    if (closeBtn) closeBtn.hidden = false;
  } else {
    notice.style?.removeProperty?.('top');
    dock.dataset.open = 'false';
    if (closeBtn) closeBtn.hidden = true;
  }
  return hasText;
}

export function mountNoticeDock(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return () => {};
  const dock = doc.getElementById('notice-dock');
  const notice = doc.getElementById('notice');
  const closeBtn = doc.getElementById('notice-close');
  if (!dock || !notice) return () => {};

  const sync = () => syncNoticeDock(dock, notice, closeBtn);
  const close = () => {
    notice.textContent = '';
    sync();
  };

  const onKeyDown = event => {
    if (event.key === 'Escape' && dock.dataset.open === 'true') {
      close();
    }
  };

  let observer = null;
  if (typeof MutationObserver === 'function') {
    observer = new MutationObserver(sync);
    observer.observe(notice, { childList: true, characterData: true, subtree: true });
  }

  closeBtn?.addEventListener('click', close);
  doc.addEventListener?.('keydown', onKeyDown);
  sync();

  return () => {
    observer?.disconnect();
    closeBtn?.removeEventListener('click', close);
    doc.removeEventListener?.('keydown', onKeyDown);
  };
}

if (typeof document !== 'undefined') {
  mountNoticeDock(document);
}
