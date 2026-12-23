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
  liveValidation(form, 'mall', () => {
    if (!CONFIG.malls.some(mall => mall.area === person.area && mall.name === form.elements.mall.value)) {
      reject('请选择公共商场。', 'mall');
    }
  });
}
