import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { getSkin, SKINS } from './skins.mjs';
import { saveHandoff, bookingUrl, readHandoff, rememberEdit, clearHandoff } from './handoff.mjs';
import { planChoice, PLAN_STORAGE_KEY } from './plan-choice.mjs';
import { PLANS } from './service-content.mjs';
import { updateSlots } from './detail.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const key = 'style-companion-handoff';

function start(search) {
  const head = read('index.html').split('</head>')[0];
  const root = {};
  const document = {
    documentElement: root,
    createElement: () => ({ setAttribute(name, value) { this[name] = value; } }),
    head: { appendChild(link) { root.link = link; } },
  };
  root.setAttribute = (name, value) => { root[name] = value; };
  runInNewContext(head.match(/<script id="skin-start">([\s\S]*?)<\/script>/)[1], { document, URLSearchParams, location: { search } });
  return root;
}

test('each style blocks first paint on its own CSS and links work from a subdirectory', () => {
  assert.deepEqual(SKINS.map(x => x.slug), ['magazine', 'window3d', 'minimal']);
  for (const skin of SKINS) {
    const { slug, home, anchor, css } = skin;
    const root = start('?lang=zh&style=' + slug);
    assert.equal(root['data-skin'], slug);
    assert.equal(root.link.href, css);
    assert.equal(root.link.blocking, 'render');
    assert.equal(root.hidden, true);
    root.link.onload();
    assert.equal(root.hidden, false);
    assert.ok(read(css).includes('html[data-skin="' + slug + '"]'));
    assert.ok(read(home).includes('id="' + anchor.slice(1) + '"'));
    const base = 'https://example.org/project/';
    assert.equal(new URL(bookingUrl(slug), base + home).href, base + home + anchor);
    assert.equal(new URL(bookingUrl(slug, 's4'), base + home).href, base + 'index.html?style=' + slug + '#detail/s4');
  }
});

test('missing, malformed and unexpected style names leave the original boot path untouched', () => {
  for (const slug of ['', 'other', 'constructor', '__proto__', '../magazine', 'minimal/../']) {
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
  assert.doesNotMatch(state.get(key), /services|hours|analysis|outfit|mall|start|date|adult/);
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
    assert.deepEqual(readHandoff(), { data: { occasion: 'interview', styles: ['复古', '休闲', '甜美'] }, edited: [], plan: false });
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
