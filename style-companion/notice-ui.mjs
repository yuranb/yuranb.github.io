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
  let focusBefore = null;
  const onFocusIn = event => {
    if (event.relatedTarget && !dock.contains(event.relatedTarget)) focusBefore = event.relatedTarget;
  };
  const close = () => {
    const hadFocus = dock.contains(doc.activeElement);
    notice.textContent = '';
    sync();
    // 关闭按钮随提示条一起隐藏，焦点还给之前的位置；原位置已不在时交给主内容。
    if (hadFocus) {
      const usable = focusBefore?.isConnected && focusBefore.getClientRects().length;
      (usable ? focusBefore : doc.getElementById('main'))?.focus({ preventScroll: true });
    }
    focusBefore = null;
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

  dock.addEventListener('focusin', onFocusIn);
  closeBtn?.addEventListener('click', close);
  doc.addEventListener?.('keydown', onKeyDown);
  sync();

  return () => {
    observer?.disconnect();
    dock.removeEventListener('focusin', onFocusIn);
    closeBtn?.removeEventListener('click', close);
    doc.removeEventListener?.('keydown', onKeyDown);
  };
}

if (typeof document !== 'undefined') {
  mountNoticeDock(document);
}
