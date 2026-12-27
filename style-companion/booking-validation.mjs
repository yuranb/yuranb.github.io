import { parseMeasurement } from './brief.mjs';
import { CONFIG } from './config.mjs';
import { lastBookableDate, price, TOO_FAR } from './rules.mjs';
import { shanghaiDate } from './time.mjs';
import { liveValidation } from './ui.mjs';

function reject(message, field) {
  const error = new Error(message);
  error.field = field;
  throw error;
}

export function bindBookingValidation(form, ctx, person) {
  const services = [...form.querySelectorAll('[name=services]')];
  const styles = [...form.querySelectorAll('[name=styles]')];
  const checkChoices = () => {
    services[0].setCustomValidity(services.some(entry => entry.checked) ? '' : '请至少选择一项服务。');
    const limitReached = styles.filter(entry => entry.checked).length >= 3;
    for (const item of styles) item.disabled = limitReached && !item.checked;
  };
  form.addEventListener('input', checkChoices);
  checkChoices();
  for (const name of ['height', 'weight']) {
    liveValidation(form, name, () => parseMeasurement(name, form.elements[name].value));
  }
  liveValidation(form, 'date', () => {
    const date = form.elements.date.value;
    if (!date || date < shanghaiDate(ctx.now())) reject('请选择广州今天或未来日期。', 'date');
    if (date > lastBookableDate(ctx.now())) reject(TOO_FAR, 'date');
  });
  liveValidation(form, 'hours', () => price(Number(form.elements.hours.value), ctx.state.config));
  liveValidation(form, 'mall', () => {
    if (!CONFIG.malls.some(mall => mall.area === person.area && mall.name === form.elements.mall.value)) {
      reject('请选择公共商场。', 'mall');
    }
  });
}
