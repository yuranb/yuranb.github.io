import { moderate } from './rules.mjs';

export const $ = selector => document.querySelector(selector);
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
export const yuan = cents => '¥' + (cents / 100).toFixed(2);
export const decimal = cents => (cents / 100).toFixed(2);
export const option = (value, label = value) => '<option value="' + esc(value) + '">' + esc(label) + '</option>';
export const options = values => values.map(value => option(value)).join('');
export const times = Array.from({ length: 11 }, (_, index) => index + 10);
export const verification = '<p class="subtle">实名状态：演示，未核验<br>学生认证状态：演示，未核验</p>';
export const boundary = '只在商场公共区域陪逛和给搭配建议，不代付、不推销、不私下联系';
export const mallDisclaimer = '商场仅作见面地点示例，与平台没有合作关系。';

export function dateString(now) {
  const date = new Date(now);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function notify(message) {
  $('#notice').textContent = message;
}

export function clearErrors(form) {
  form.querySelectorAll('.field-error').forEach(element => element.textContent = '');
  form.querySelectorAll('[aria-invalid]').forEach(element => element.removeAttribute('aria-invalid'));
}

export function fieldError(form, name, message) {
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
  input.setAttribute('aria-describedby', id);
  input.setAttribute('aria-invalid', 'true');
  error.textContent = message;
  input.focus();
}

export function checkedText(form, name) {
  try {
    return moderate(form.elements.namedItem(name).value);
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
      moderate(input.value);
      input.removeAttribute('aria-invalid');
      const error = document.getElementById(form.id + '-' + input.name + '-error');
      if (error) error.textContent = '';
    } catch (error) {
      fieldError(form, input.name, error.message);
    }
  });
}

export function handleForm(form, callback, fallback) {
  clearErrors(form);
  try {
    callback();
  } catch (error) {
    fieldError(form, error.field || fallback, error.message);
  }
}

export function badges(person) {
  return '<div class="pills"><span class="tag">' + esc(person.styles)
    + '</span><span class="tag">' + esc(person.languages) + '</span></div>';
}

export function rating(person) {
  return person.rating === null ? '新入驻' : '★ ' + esc(person.rating) + ' · 示例评分';
}
