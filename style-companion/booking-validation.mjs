import { CONFIG } from './config.mjs';
import { price, slotAvailable } from './rules.mjs';
import { shanghaiDate } from './time.mjs';
import { liveValidation } from './ui.mjs';

function reject(message, field) {
  const error = new Error(message);
  error.field = field;
  throw error;
}

export function bindBookingValidation(form, ctx, person) {
  liveValidation(form, 'date', () => {
    const date = form.elements.date.value;
    if (!date || date < shanghaiDate(ctx.now())) reject('请选择广州今天或未来日期。', 'date');
  });
  liveValidation(form, 'hours', () => price(Number(form.elements.hours.value), ctx.state.config));
  liveValidation(form, 'start', () => {
    if (!slotAvailable(person, ctx.state.orders, form.elements.date.value,
      Number(form.elements.start.value), Number(form.elements.hours.value), ctx.now())) {
      reject('请选择尚未开始且在可约范围内的时段。', 'start');
    }
  });
  liveValidation(form, 'mall', () => {
    if (!CONFIG.malls.some(mall => mall.area === person.area && mall.name === form.elements.mall.value)) {
      reject('请选择公共商场。', 'mall');
    }
  });
  form.addEventListener('change', () => {
    if (slotAvailable(person, ctx.state.orders, form.elements.date.value,
      Number(form.elements.start.value), Number(form.elements.hours.value), ctx.now())) {
      form.elements.start.removeAttribute('aria-invalid');
      const error = document.getElementById(form.id + '-start-error');
      if (error) error.textContent = '';
    }
  });
}
