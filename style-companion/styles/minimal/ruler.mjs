// 软尺：拖尺子选数。键盘方向键、加减按钮同样可用。
export function ruler({ ask, min, max, value, unit, calm, change = () => {} }) {
  const GAP = 14;
  let now = value, offset = value, frame = 0, drag = null;
  const node = document.createElement('div');
  node.className = 'ruler';
  node.innerHTML = '<p class="reading"><button type="button" class="nudge" aria-label="减 1">−</button><output></output><button type="button" class="nudge" aria-label="加 1">+</button></p>'
    + '<div class="tape" role="slider" tabindex="0"><canvas aria-hidden="true"></canvas><i></i></div>';
  const [minus, plus] = node.querySelectorAll('.nudge');
  const output = node.querySelector('output'), tape = node.querySelector('.tape'), canvas = node.querySelector('canvas');
  tape.setAttribute('aria-label', ask.replace('？', '') + '，单位 ' + unit);
  tape.setAttribute('aria-valuemin', min);
  tape.setAttribute('aria-valuemax', max);
  const clamp = number => Math.min(max, Math.max(min, number));
  const tidy = number => Math.round(number * 10) / 10; // 体重可以有一位小数

  function draw() {
    const width = tape.clientWidth, height = tape.clientHeight, ratio = Math.min(devicePixelRatio || 1, 2);
    if (!width) return;
    if (canvas.width !== Math.round(width * ratio)) { canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); }
    const pen = canvas.getContext('2d');
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#17150F';
    pen.textAlign = 'center';
    pen.font = '700 17px MinimalSans, sans-serif';
    const reach = Math.ceil(width / 2 / GAP) + 6;
    for (let mark = Math.max(min, Math.floor(offset - reach)); mark <= Math.min(max, offset + reach); mark++) {
      const x = width / 2 + (mark - offset) * GAP;
      const tall = mark % 10 === 0 ? 34 : mark % 5 === 0 ? 25 : 14;
      pen.fillRect(x - .75, 0, mark % 5 === 0 ? 2 : 1.4, tall);
      if (mark % 10 === 0) pen.fillText(mark, x, height - 14);
    }
  }
  function say() {
    output.innerHTML = now + '<small>' + unit + '</small>';
    tape.setAttribute('aria-valuenow', now);
    tape.setAttribute('aria-valuetext', now + ' ' + unit);
  }
  function glide() {
    cancelAnimationFrame(frame);
    if (calm) { offset = now; draw(); return; }
    const tick = () => {
      offset += (now - offset) * .24;
      if (Math.abs(now - offset) < .01) offset = now;
      draw();
      if (offset !== now) frame = requestAnimationFrame(tick);
    };
    tick();
  }
  function set(number) { now = clamp(number); say(); glide(); change(now); }
  // 一格一格加减，小数留着；再走就出尺子了，停在原处。
  function nudge(by) { const to = tidy(now + by); if (to === clamp(to)) set(to); }

  tape.addEventListener('pointerdown', event => {
    cancelAnimationFrame(frame);
    tape.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, from: offset, was: now, last: event.clientX, time: event.timeStamp, speed: 0, moved: false };
  });
  tape.addEventListener('pointermove', event => {
    if (!drag) return;
    const dt = Math.max(1, event.timeStamp - drag.time);
    drag.speed = drag.speed * .6 + (event.clientX - drag.last) / dt * .4;
    if (dt > 60) drag.speed = 0;
    drag.last = event.clientX;
    drag.time = event.timeStamp;
    if (Math.abs(event.clientX - drag.x) > 3) drag.moved = true;
    offset = Math.min(max + 1.5, Math.max(min - 1.5, drag.from - (event.clientX - drag.x) / GAP));
    now = clamp(Math.round(offset));
    say(); draw();
  });
  const release = event => {
    if (!drag) return;
    const box = tape.getBoundingClientRect();
    const speed = event.timeStamp - drag.time > 60 ? 0 : drag.speed; // 停住再松手，就停在原处
    const away = (event.clientX - box.left - box.width / 2) / GAP;
    const { moved } = drag;
    drag = null;
    if (moved) set(Math.round(offset - speed * 160 / GAP));
    else if (Math.abs(away) < .5) glide(); // 点在红线上，不改数
    else set(Math.round(offset + away));
  };
  tape.addEventListener('pointerup', release);
  // 手指其实是在上下翻页，数字退回原来的。
  tape.addEventListener('pointercancel', () => { if (drag) { now = drag.was; drag = null; say(); glide(); } });
  tape.addEventListener('keydown', event => {
    const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[event.key];
    const to = event.key === 'Home' ? min : event.key === 'End' ? max : Math.abs(move) === 10 ? tidy(now + move) : null;
    if (to === null && !move) return;
    event.preventDefault();
    if (to === null) nudge(move); else set(to);
  });
  minus.onclick = () => nudge(-1);
  plus.onclick = () => nudge(1);
  new ResizeObserver(draw).observe(tape);
  document.fonts?.ready.then(draw);
  say();
  return { node, value: () => now };
}
