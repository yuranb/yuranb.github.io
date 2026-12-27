// 业务城市固定为广州；所有日期和开始时刻均使用 Asia/Shanghai。
const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function shanghaiDate(now) {
  const parts = Object.fromEntries(formatter.formatToParts(new Date(now)).map(part => [part.type, part.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}

export function startInstant(date, hour) {
  return Date.parse(date + 'T' + String(hour).padStart(2, '0') + ':00:00+08:00');
}

const clock = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// 例如“1月2日 13:30”，广州时间。
export function clockText(instant) {
  const part = Object.fromEntries(clock.formatToParts(new Date(instant)).map(entry => [entry.type, entry.value]));
  return part.month + '月' + part.day + '日 ' + part.hour + ':' + part.minute;
}

export function nextDate(date) {
  return shanghaiDate(startInstant(date, 12) + 86400000);
}
