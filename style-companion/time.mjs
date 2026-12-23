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

export function nextDate(date) {
  return shanghaiDate(startInstant(date, 12) + 86400000);
}
