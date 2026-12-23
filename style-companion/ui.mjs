import { isBlank, moderate } from './moderation.mjs';
import { shanghaiDate } from './time.mjs';

export const $ = selector => document.querySelector(selector);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
export const yuan = cents => '¥' + (cents / 100).toFixed(2);
export const decimal = cents => (cents / 100).toFixed(2);
export const option = (value, label = value) => '<option value="' + esc(value) + '">' + esc(label) + '</option>';
export const options = values => values.map(value => option(value)).join('');
export const meetingRows = rows => '<dl>' + rows.map(([label, text]) => '<div><dt>' + esc(label) + '</dt><dd>' + esc(text) + '</dd></div>').join('') + '</dl>';
export const times = Array.from({ length: 11 }, (_, index) => index + 10);
export const verification = '<p class="subtle">实名状态：演示，未核验<br>学生认证状态：演示，未核验</p>';
export const boundary = '只在商场公共区域陪逛和给搭配建议，不代付、不推销、不私下联系';
export const mallDisclaimer = '商场仅作见面地点示例，与平台没有合作关系。';

export function dateString(now) {
  return shanghaiDate(now);
}

let noticeVersion = 0;

export function getNoticeVersion() {
  return noticeVersion;
}

export function clearNotice() {
  noticeVersion += 1;
  const el = $('#notice');
  if (!el) return;
  el.textContent = '';
  el.style.removeProperty('top');
}

export function notify(message) {
  const el = $('#notice');
  if (!el) return;
  const text = String(message ?? '').trim();
  noticeVersion += 1;
  if (!text) {
    el.textContent = '';
    el.style.removeProperty('top');
    return;
  }
  el.textContent = text;
  const demo = document.querySelector('.demo');
  const top = demo ? Math.ceil(demo.getBoundingClientRect().bottom + 8) : 40;
  el.style.top = Math.max(8, top) + 'px';
}

export function clearErrors(form) {
  form.querySelectorAll('.field-error').forEach(element => element.textContent = '');
  form.querySelectorAll('[aria-invalid]').forEach(element => element.removeAttribute('aria-invalid'));
}

export function fieldError(form, name, message, focus = true) {
  const input = form.elements.namedItem(name);
  if (!input) {
    notify(message);
    return;
  }
  const id = form.id + '-' + name + '-error';
  let error = document.getElementById(id);
  if (!error) {
    error = document.createElement('span');
    error.id = id;
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    input.insertAdjacentElement('afterend', error);
  }
  const folded = input.closest?.('details');
  if (folded) folded.open = true;
  input.setAttribute('aria-describedby', id);
  input.setAttribute('aria-invalid', 'true');
  error.textContent = message;
  if (focus) input.focus();
}

export function checkedText(form, name) {
  try {
    const input = form.elements.namedItem(name);
    const value = moderate(input.value);
    if (input.required && isBlank(value)) throw new Error('请填写' + ({ note: '需求说明', text: '评价', reason: '理由或问题说明' }[name] || '此项内容') + '。');
    return value;
  } catch (error) {
    error.field = name;
    throw error;
  }
}

export function liveModeration(form, names) {
  form.addEventListener('input', event => {
    const input = event.target;
    if (!names.includes(input.name)) return;
    try {
      checkedText(form, input.name);
      input.removeAttribute('aria-invalid');
      const error = document.getElementById(form.id + '-' + input.name + '-error');
      if (error) error.textContent = '';
    } catch (error) {
      fieldError(form, input.name, error.message, false);
    }
  });
}

export function liveValidation(form, name, validate) {
  const input = form.elements.namedItem(name);
  const check = () => {
    try {
      validate();
      input.removeAttribute('aria-invalid');
      const error = document.getElementById(form.id + '-' + name + '-error');
      if (error) error.textContent = '';
    } catch (error) {
      fieldError(form, error.field || name, error.message, false);
    }
  };
  input.addEventListener('input', check);
  input.addEventListener('change', check);
}

export async function handleForm(form, callback, fallback) {
  clearErrors(form);
  try {
    await callback();
  } catch (error) {
    if (error.global) notify(error.message);
    else fieldError(document.getElementById(form.id) || form, error.field || fallback, error.message);
  }
}

export function badges(person) {
  return '<div class="pills"><span class="tag">' + esc(person.styles)
    + '</span><span class="tag">' + esc(person.languages) + '</span></div>';
}

export function rating(person) {
  return person.rating === null ? '新入驻' : '★ ' + esc(person.rating) + ' · 示例评分';
}
