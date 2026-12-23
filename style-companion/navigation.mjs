// 视图切换滚动与焦点策略（纯函数，便于 Node 单元测试）。

export const IN_PAGE_ANCHORS = new Set(['lookbook', 'discover']);

export function isAnchorPath(path) {
  return IN_PAGE_ANCHORS.has(String(path || '').trim());
}

function fallbackPrefix() {
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export function createNavIdAllocator({ existingId = null, sessionPrefix } = {}) {
  const prefix = sessionPrefix || (typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : fallbackPrefix());
  const issued = new Set();
  let seq = 0;

  const hasExisting = existingId !== null && existingId !== undefined && existingId !== '';
  if (hasExisting) issued.add(existingId);

  const allocate = () => {
    let candidate = '';
    do {
      seq += 1;
      candidate = prefix + ':' + seq;
    } while (issued.has(candidate));
    issued.add(candidate);
    return candidate;
  };

  return {
    currentInitialId: hasExisting ? existingId : allocate(),
    allocate,
  };
}

export function decideHashNavigation({
  path,
  currentView,
  isActiveTrigger,
  historyStateId,
}) {
  const normalized = String(path || 'home').trim() || 'home';
  if (isAnchorPath(normalized)) {
    if (currentView === 'home') {
      return { action: 'anchor', rerender: false, scroll: 'anchor', anchorId: normalized, focus: 'none' };
    }
    return { action: 'navigate-anchor', rerender: true, scroll: 'anchor', anchorId: normalized, focus: 'none' };
  }

  const hasStampedHistory = historyStateId !== null
    && historyStateId !== undefined
    && historyStateId !== '';

  if (isActiveTrigger || !hasStampedHistory) {
    return { action: 'navigate', rerender: true, scroll: 'top', focus: 'heading' };
  }

  return { action: 'history', rerender: true, scroll: 'restore', historyId: historyStateId, focus: 'none' };
}

export function focusViewTarget(mainEl) {
  if (!mainEl) return null;
  const heading = mainEl.querySelector?.('h1');
  const target = heading || mainEl;
  if (heading && !heading.hasAttribute?.('tabindex') && heading.tabIndex < 0) {
    heading.tabIndex = -1;
  } else if (heading && typeof heading.tabIndex !== 'number') {
    heading.tabIndex = -1;
  }
  target.focus?.({ preventScroll: true });
  return target;
}
