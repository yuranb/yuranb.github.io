// 没交的表单在这个标签页里留一份，刷新后还在，关掉标签页就没了。口令不放进来。
import { sessionStore } from './plan-choice.mjs';

const PREFIX = 'style-companion-draft-';

export function readTab(key) {
  try {
    const saved = JSON.parse(sessionStore().getItem(PREFIX + key));
    return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

// 存不进去也不影响这次填写。
export function writeTab(key, data) {
  try {
    if (data) sessionStore().setItem(PREFIX + key, JSON.stringify(data));
    else sessionStore().removeItem(PREFIX + key);
  } catch { /* 存储已禁用。 */ }
}
