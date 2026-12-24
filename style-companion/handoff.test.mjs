import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { getSkin, SKINS } from './skins.mjs?v=5';
import { saveHandoff, bookingUrl, readHandoff, rememberEdit, clearHandoff, clearImported, importedFields } from './handoff.mjs?v=5';
import { planChoice, PLAN_STORAGE_KEY } from './plan-choice.mjs';
import { PLANS } from './service-content.mjs';
import { bookingChanged, updateSlots } from './detail.mjs?v=5';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const key = 'style-companion-handoff';

test('only a bare entry or #home replaces the history entry with the window home', () => {
  const script = read('index.html').match(/<script id="default-entry">([\s\S]*?)<\/script>/)[1];
  for (const search of ['', '?style=silk', '?style=other', '?lang=zh', ...SKINS.map(s => '?style=' + s.slug)]) {
    for (const hash of ['', '#home', '#detail/s4', '#orders', '#discover', '#home/extra']) {
      const calls = [];
      runInNewContext(script, { location: { search, hash, replace: url => calls.push(url) } });
      const direct = ['', '#home'].includes(search + hash);
      assert.deepEqual(calls, direct ? ['./styles/window3d/'] : [], search + hash);
    }
  }
});

function start(search) {
  const head = read('index.html').split('</head>')[0];
  const root = {};
  const document = {
    documentElement: root,
    createElement: () => ({ setAttribute(name, value) { this[name] = value; } }),
    head: { appendChild(link) { root.link = link; } },
  };
  root.setAttribute = (name, value) => { root[name] = value; };
  const setTimeout = (run, ms) => (root.timer = { run, ms });
  const clearTimeout = timer => { if (root.timer === timer) delete root.timer; };
  runInNewContext(head.match(/<script id="skin-start">([\s\S]*?)<\/script>/)[1], {
    document, URLSearchParams, location: { search }, setTimeout, clearTimeout,
  });
  return root;
}

test('each style blocks first paint on its own CSS and links work from a subdirectory', () => {
  assert.deepEqual(SKINS.map(x => x.slug), ['magazine', 'window3d', 'minimal']);
  for (const skin of SKINS) {
    const { slug, home, anchor, css } = skin;
    const root = start('?lang=zh&style=' + slug);
    assert.equal(root['data-skin'], slug);
    assert.equal(root.link.href, css);
    assert.equal(root.link.blocking, undefined);
    assert.equal(root.hidden, true);
    root.link.onload();
    assert.equal(root.hidden, false);
    assert.equal(root.timer, undefined);
    assert.ok(read(css).includes('html[data-skin="' + slug + '"]'));
    assert.ok(read(home).includes('id="' + anchor.slice(1) + '"'));
    const base = 'https://example.org/project/';
    assert.equal(new URL(bookingUrl(slug), base + home).href, base + home + anchor);
    assert.equal(new URL(bookingUrl(slug, 's4'), base + home).href, base + 'index.html?style=' + slug + '#detail/s4');
  }
});

test('a slow or missing stylesheet cannot keep the page hidden', () => {
  const slow = start('?style=minimal');
  assert.equal(slow.timer.ms, 3000);
  slow.timer.run();
  assert.equal(slow.hidden, false);
  slow.link.onload();
  assert.equal(slow.hidden, false);
  const missing = start('?style=magazine');
  missing.link.onerror();
  assert.equal(missing.hidden, false);
  assert.equal(missing.timer, undefined);
});

test('both entry points and every shared skin dependency use the same versioned URL', () => {
  const version = read('index.html').match(/\.\/app\.mjs(\?v=\d+)/)[1];
  const expected = ['silk-entry.mjs', 'app.mjs', 'detail.mjs', 'handoff.mjs', 'skins.mjs', 'theme.css', 'card.css', 'skin.css'];
  const seen = new Set();
  for (const dir of ['./', ...SKINS.map(skin => './styles/' + skin.slug + '/')]) {
    const files = readdirSync(new URL(dir, import.meta.url)).filter(file =>
      file === 'index.html' || file === 'SKINS.md' || (file.endsWith('.mjs') && !file.endsWith('.test.mjs')));
    for (const file of files) {
      for (const [, prefix, name, query] of read(dir + file).matchAll(/['"]([./]*)([\w-]+\.(?:mjs|css))([^'"]*)['"]/g)) {
        if (!expected.includes(name)) continue;
        // 风格页有自己的 ./app.mjs，只有返回共用目录的引用才参与比对。
        if (dir !== './' && prefix !== '../../' && name !== 'skin.css') continue;
        assert.equal(query, version, dir + file + ' → ' + name);
        seen.add(name);
      }
    }
  }
  assert.deepEqual(seen, new Set(expected));
});

test('missing, malformed and unexpected style names leave the original boot path untouched', () => {
  for (const slug of ['', 'silk', 'other', 'constructor', '__proto__', '../magazine', 'minimal/../']) {
    assert.equal(getSkin(slug), undefined);
    const root = start(slug ? '?style=' + slug : '');
    assert.equal(root['data-skin'], undefined);
    assert.equal(root.link, undefined);
    assert.equal(root.hidden, undefined);
  }
});

function storage(t, store) {
  const state = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: store || {
    setItem: (key, value) => state.set(key, value), getItem: key => state.get(key), removeItem: key => state.delete(key),
  } });
  planChoice.load();
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original);
    else delete globalThis.sessionStorage;
    planChoice.load();
  });
  return state;
}

test('round trip uses the existing plan store and never transfers a mall, time or consent', t => {
  const state = storage(t);
  const data = {
    occasion: 'travel', gender: '女', age: '25–34 岁', height: 169, weight: 54.5,
    styles: ['简约', '复古'], goals: ['好打理'], budget: '800–1500 元', note: '去看雪',
  };
  assert.ok(saveHandoff({ ...data, weight: '54.5', date: '2099-01-01', start: 10, mall: '正佳广场', adult: true, hours: 3, services: ['outfit', 'analysis'] }));
  assert.deepEqual(readHandoff().data, data);
  assert.deepEqual([...state.keys()].sort(), [key, PLAN_STORAGE_KEY].sort());
  const { from, ...current } = JSON.parse(state.get(key));
  assert.deepEqual(from.plan, { hours: 3, services: ['analysis', 'outfit'] });
  assert.doesNotMatch(JSON.stringify(current), /services|hours|analysis|outfit|mall|start|date|adult/);
  planChoice.load();
  assert.equal(planChoice.get().hours, 3);
  assert.deepEqual(planChoice.get().services, ['analysis', 'outfit']);
  clearHandoff();
  assert.equal(state.size, 0);
  assert.equal(planChoice.get(), null);
});

test('corruption is isolated to each field on read and bad notes are dropped', t => {
  const state = storage(t);
  for (const raw of ['{', 'null', '1', '[]']) {
    state.set(key, raw);
    assert.deepEqual(readHandoff().data, {});
  }
  for (const note of ['微信 abc12345', 'a'.repeat(501), 42, '   ']) {
    state.set(key, JSON.stringify({
      occasion: 'interview', age: '17', gender: 'unknown', height: '160.1', weight: 52.34, budget: 300, note,
      goals: '好打理', styles: ['未知', '复古', '复古', '休闲', '甜美', '运动'], edited: 'bad', plan: 'false',
    }));
    assert.deepEqual(readHandoff(), { data: { occasion: 'interview', styles: ['复古', '休闲', '甜美'] }, edited: [], plan: false, from: {} });
  }
  saveHandoff({ height: 155, weight: 51 });
  saveHandoff({ height: 221, weight: 20, hours: -3, services: ['nope'] });
  assert.equal(planChoice.get(), null);
  assert.equal(readHandoff().data.height, undefined);
  assert.equal(readHandoff().data.weight, undefined);
});

test('booking edits, including deliberate blanks, win over a repeated handoff', t => {
  storage(t);
  saveHandoff({ height: '165', gender: '女', hours: '3', styles: ['复古'] });
  assert.deepEqual(planChoice.get().services, PLANS[2].services);
  rememberEdit('gender', '');
  rememberEdit('height', '170');
  rememberEdit('styles', []);
  planChoice.pick('full');
  rememberEdit('plan');
  saveHandoff({ height: '165', gender: '女', hours: 3, styles: ['复古'], occasion: 'daily' });
  assert.deepEqual(readHandoff().data, { height: 170, occasion: 'daily' });
  assert.equal(planChoice.get().hours, 2);
});

test('explicitly reselecting the original height and plan overrides only those booking edits', t => {
  storage(t);
  const first = { height: 165, hours: 1, gender: '女' };
  saveHandoff(first);
  rememberEdit('height', 170);
  rememberEdit('gender', '');
  planChoice.pick('full');
  rememberEdit('plan');
  planChoice.load();
  assert.equal(readHandoff().data.height, 170);
  assert.equal(planChoice.get().hours, 2);
  saveHandoff(first, { touched: [] });
  assert.equal(readHandoff().data.height, 170);
  assert.equal(planChoice.get().hours, 2);
  saveHandoff(first, { touched: ['height', 'plan'] });
  planChoice.load();
  assert.deepEqual(readHandoff().data, { height: 165 });
  assert.deepEqual(readHandoff().edited, ['gender']);
  assert.equal(planChoice.get().hours, 1);
  assert.deepEqual(planChoice.get().services, PLANS[0].services);
});

test('only changed answers replace edits, including blanks and plan selections', t => {
  storage(t);
  saveHandoff({ gender: '女', height: 165, styles: ['简约', '复古'], hours: 1 });
  rememberEdit('gender', '');
  rememberEdit('height', 171);
  rememberEdit('styles', ['运动']);
  planChoice.pick('full');
  rememberEdit('plan');
  saveHandoff({ height: '165', styles: ['复古', '简约'], hours: '1', services: ['outfit'] });
  assert.deepEqual(readHandoff().data, { height: 171, styles: ['运动'] });
  assert.equal(planChoice.get().hours, 2);
  saveHandoff({ height: 168, gender: '男', hours: 3 });
  planChoice.load();
  assert.deepEqual(readHandoff().data, { height: 168, gender: '男', styles: ['运动'] });
  assert.deepEqual(readHandoff().edited, ['styles']);
  assert.deepEqual(planChoice.get().services, PLANS[2].services);
  assert.equal(planChoice.get().hours, 3);
  planChoice.pick('focus');
  rememberEdit('plan');
  saveHandoff({ hours: 3, services: [...PLANS[2].services].reverse() });
  assert.equal(planChoice.get().hours, 1);
  saveHandoff({ hours: 3, services: ['outfit', 'analysis'] });
  assert.deepEqual(planChoice.get().services, ['analysis', 'outfit']);
  assert.equal(planChoice.get().hours, 3);
  assert.deepEqual(readHandoff().edited, ['styles']);
});

test('new plan after a manual choice applies and clearing imports preserves later manual edits', t => {
  storage(t);
  rememberEdit('height', 171);
  planChoice.pick('full');
  rememberEdit('plan');
  saveHandoff({ occasion: 'travel', hours: 3 });
  assert.equal(planChoice.get().hours, 3);
  assert.deepEqual(importedFields(readHandoff()), ['occasion', 'plan']);
  planChoice.pick('focus');
  rememberEdit('plan');
  assert.deepEqual(clearImported(), ['occasion']);
  planChoice.load();
  assert.equal(planChoice.get().hours, 1);
  assert.deepEqual(readHandoff().data, { height: 171 });
  assert.deepEqual(importedFields(readHandoff()), []);
  saveHandoff({ hours: 3 });
  assert.equal(planChoice.get().hours, 1);
});

test('cached booking refreshes only when displayed values, imports or the stored plan change', t => {
  const state = storage(t);
  saveHandoff({ height: 165, hours: 1 });
  const initial = readHandoff();
  assert.equal(bookingChanged(initial), false);
  state.set(PLAN_STORAGE_KEY, JSON.stringify({ plan: 'full' }));
  assert.equal(bookingChanged(initial), true);
  assert.equal(planChoice.get().hours, 2);
  assert.equal(bookingChanged(initial), false);
  saveHandoff({ height: 158 });
  assert.equal(bookingChanged(initial), true);
  const next = readHandoff();
  rememberEdit('height', 158);
  assert.equal(bookingChanged(next), true);
  assert.equal(bookingChanged(readHandoff()), false);
});

test('blocked session storage leaves the booking usable', t => {
  const blocked = () => { throw Error('blocked'); };
  storage(t, { getItem: blocked, setItem: blocked, removeItem: blocked });
  assert.equal(saveHandoff({ gender: '女', hours: 2 }), false);
  assert.deepEqual(readHandoff().data, {});
  assert.doesNotThrow(() => clearHandoff());
});

test('a skinned booking waits for an explicit start even when a slot is free', () => {
  const slots = ['10', '11'].map(value => ({ value, checked: false }));
  const selection = {};
  const choose = () => updateSlots(slots, selection, { available: [10, 21] }, [], '2099-01-01', 1, 0, false);
  assert.equal(choose().selected, undefined);
  assert.equal(slots.some(x => x.checked), false);
  selection.requested = '11';
  assert.equal(choose().selected.value, '11');
});
