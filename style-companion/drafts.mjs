const tracked = new WeakMap();
let restoring = false;
// 恢复草稿时也会发 input，不是有人在改。
export const isRestoring = () => restoring;

function group(form, name) {
  return [...form.elements].filter(el => el.name === name);
}

export function trackDrafts(root) {
  for (const form of root.querySelectorAll('form[id]')) {
    const initial = Object.fromEntries([...form.elements].filter(input => input.name).map(input => [input.name, { value: input.value, checked: input.checked }]));
    const dirty = new Set();
    tracked.set(form, { initial, dirty });
    const mark = event => { if (!restoring && event.target.name) dirty.add(event.target.name); };
    form.addEventListener('input', mark);
    form.addEventListener('change', mark);
  }
}

// 只用于异步刷新；用户主动提交或导航时仍使用正常渲染。
export function captureDrafts(root) {
  const active = document.activeElement;
  return {
    scrollX: window.scrollX,
    scrollY: window.scrollY,
    forms: [...root.querySelectorAll('form[id]')].map(form => ({
      id: form.id,
      conflict: form.dataset.remoteConflict,
      requested: form.dataset.requested,
      slotDate: form.dataset.slotDate,
      extras: form.dataset.extras,
      dropped: form.dataset.dropped,
      filled: form.dataset.filled,
      reselect: form.dataset.reselect,
      picked: form.dataset.picked,
      folds: [...(form.querySelectorAll?.('details') || [])].map(fold => fold.open),
      open: form.closest('details')?.open,
      initial: tracked.get(form)?.initial || {},
      controls: [...form.elements].filter(input => input.name && tracked.get(form)?.dirty.has(input.name)).map(input => ({
        name: input.name, value: input.value, checked: input.checked, index: group(form, input.name).indexOf(input),
      })),
    })),
    focus: active?.form?.id ? {
      form: active.form.id, name: active.name, index: group(active.form, active.name).indexOf(active),
      start: active.selectionStart, end: active.selectionEnd,
    } : null,
  };
}

// 哪些格是程序写的：这一页动过的格用自己的记录，其余以刚读到的草稿为准。
function mergeFilled(latest, local, touched) {
  const [theirs, mine] = [latest, local].map(text => JSON.parse(text));
  const from = name => touched.includes(name) ? mine : theirs;
  return JSON.stringify({
    auto: [...new Set([...theirs.auto, ...mine.auto])].filter(name => from(name).auto.includes(name)),
    base: Object.fromEntries(Object.keys({ ...theirs.base, ...mine.base }).filter(name => from(name).base[name]).map(name => [name, from(name).base[name]])),
  });
}

export function restoreDrafts(root, snapshot) {
  restoring = true;
  for (const draft of snapshot.forms) {
    const form = document.getElementById(draft.id);
    if (!form || !root.contains(form)) continue;
    if (draft.conflict) form.dataset.remoteConflict = draft.conflict;
    if (draft.slotDate !== undefined) {
      form.dataset.slotDate = draft.slotDate;
      form.elements.date.value = draft.slotDate;
      delete form.dataset.requested;
      delete form.dataset.picked;
    }
    if (draft.requested) form.dataset.requested = draft.requested;
    if (draft.picked) form.dataset.picked = draft.picked;
    if (draft.extras) form.dataset.extras = draft.extras;
    if (draft.dropped) form.dataset.dropped = draft.dropped;
    if (draft.filled && form.dataset.filled) {
      form.dataset.filled = mergeFilled(form.dataset.filled, draft.filled, draft.controls.map(entry => entry.name));
    }
    if (draft.reselect) form.dataset.reselect = draft.reselect;
    if ((form.id === 'pricing' || form.id.startsWith('sheet-')) && draft.controls.length
      && Object.entries(draft.initial).some(([name, entry]) => form.elements.namedItem(name)?.value !== entry.value)) {
      form.dataset.remoteConflict = 'true';
    }
    form.querySelectorAll?.('details').forEach((fold, index) => { fold.open = draft.folds?.[index] ?? fold.open; });
    if (draft.open !== undefined && form.closest('details')) form.closest('details').open = draft.open;
    const changed = [];
    for (const entry of draft.controls) {
      const input = group(form, entry.name)[entry.index || 0];
      if (!input) continue;
      if (input.value !== entry.value || (typeof entry.checked === 'boolean' && input.checked !== entry.checked)) changed.push(entry);
      tracked.get(form)?.dirty.add(entry.name);
      input.value = entry.value;
      if (typeof entry.checked === 'boolean') input.checked = entry.checked;
    }
    // 先恢复全部数据，再由原有事件重新校验时段和表单关联。
    for (const entry of changed) {
      const input = group(form, entry.name)[entry.index || 0];
      if (!input) continue;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      if (input.tagName === 'SELECT' || input.type === 'date') input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (form.id === 'booking') form.dispatchEvent(new Event('restorebooking'));
  }
  restoring = false;
  const focus = snapshot.focus;
  const focusForm = focus && document.getElementById(focus.form);
  const input = focusForm && group(focusForm, focus.name)[focus.index || 0];
  if (input) {
    input.focus({ preventScroll: true });
    if (typeof focus.start === 'number' && typeof input.setSelectionRange === 'function') {
      input.setSelectionRange(focus.start, focus.end);
    }
  }
  window.scrollTo(snapshot.scrollX, snapshot.scrollY);
}
