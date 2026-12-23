// 和预约页用同一份时价：平台改过价，首页跟着变。
import { CONFIG } from '../config.mjs';
import { loadState, STORAGE_KEY } from '../../store.mjs';
import { yuan } from '../../ui.mjs';

export function hourlyCents() {
  try {
    const cents = loadState(localStorage.getItem(STORAGE_KEY), Date.now()).config.hourlyCents;
    if (Number.isSafeInteger(cents) && cents > 0) return cents;
  } catch { /* 读不到就用默认价。 */ }
  return CONFIG.hourlyCents;
}

// 整数金额写成 ¥200，不写“.00”，其余和预约页一样。
export const money = hours => yuan(hourlyCents() * hours).replace(/\.00$/, '');
