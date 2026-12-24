import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import {
  SLUGS, COMPLETE_SLUGS, SILK, STORAGE_KEY, safeColor, previewInk, normalizeStyle,
  loadStyles, parseFavorites, selectedStyles, selectionText, createCard, init,
} from './index.mjs';

const names = ['静奢杂志', '岭南满洲窗', '街头潮流', '光影橱窗', '温柔生活手账', '礼宾酒店', '极简问答', '港风画报'];
const data = (slug, extra = {}) => ({ slug, name: names[SLUGS.indexOf(slug)], tagline: '给日常一点新感觉。', mood: '自在', color: '#eadac4', ink: '#333333', ...extra });
const all = SLUGS.map(slug => normalizeStyle(data(slug), slug));

// A small DOM double exercises state and safe text sinks without dependencies.
class Node {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.dataset = {};
    this.style = { setProperty: (key, value) => { this.style[key] = value; } };
    this.hidden = false;
    this.value = '';
    this._text = '';
  }
  set textContent(value) { this._text = String(value); this.children = []; }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set innerHTML(_) { throw new Error('HTML injection sink used'); }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this._text = ''; this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name]; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  async fire(type) { for (const listener of this.listeners[type] ?? []) await listener(); }
  focus() { this.focused = true; }
  select() { this.selected = true; }
}
const find = (node, predicate) => predicate(node) ? node : node.children.map(child => find(child, predicate)).find(Boolean);
const favorite = card => find(card, node => node.className === 'button favorite');
function environment({ stored = null, records = Object.fromEntries(SLUGS.map(slug => [slug, data(slug)])), writeText = async () => {} } = {}) {
  const nodes = new Map();
  const doc = {
    createElement: tag => new Node(tag),
    getElementById: id => {
      if (!nodes.has(id)) nodes.set(id, new Node('div'));
      return nodes.get(id);
    },
  };
  const store = new Map(stored === null ? [] : [[STORAGE_KEY, stored]]);
  const win = {
    localStorage: { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) },
    navigator: { clipboard: { writeText } },
    fetch: async url => {
      const slug = url.split('/')[1];
      return { ok: Boolean(records[slug]), json: async () => records[slug] };
    },
  };
  return { doc, win, store, get: id => doc.getElementById(id) };
}

test('fixed order and stable numbers preserve the requested eight styles', () => {
  assert.deepEqual(SLUGS, ['magazine', 'lingnan', 'street', 'window3d', 'journal', 'concierge', 'minimal', 'hkposter']);
  assert.deepEqual(all.map(style => style.number), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(SILK.number, 0);
  assert.equal(SILK.href, '../?style=silk');
});

test('accepts only full six-digit hex colors and keeps fallback text readable', () => {
  for (const color of ['red', '#abc', '#12345678', 'url(https://example.com)', '#ffffff; color:red', null, 123456]) {
    assert.equal(safeColor(color), '#eeeee8');
  }
  assert.equal(safeColor('#aAbB09'), '#aAbB09');
  assert.equal(previewInk('#ffffff', '#ffffff'), '#000000');
  assert.equal(previewInk('#000000', '#000000'), '#ffffff');
  assert.equal(previewInk('#ffffff', '#123456'), '#123456');
});

test('invalid metadata and injected slugs cannot create cards or paths', () => {
  for (const record of [null, {}, data('street', { slug: '../../evil' }), data('street', { name: '' }), data('street', { tagline: 17 })]) {
    assert.equal(normalizeStyle(record, 'street'), null);
  }
  assert.equal(normalizeStyle(data('street'), '../../evil'), null);
  const style = normalizeStyle(data('street', { mood: ['酷', '自由', {}], color: 'red', ink: 'url(x)' }), 'street');
  assert.equal(style.mood, '酷 · 自由');
  assert.equal(style.color, '#eeeee8');
  assert.equal(style.ink, '#242421');
  assert.equal(style.href, './street/');
});

test('metadata requests settle independently, omit failures, retain original numbering and order', async () => {
  const requested = [];
  const styles = await loadStyles(async url => {
    requested.push(url);
    const slug = url.split('/')[1];
    if (slug === 'magazine') throw new Error('offline');
    if (slug === 'lingnan') return { ok: false };
    if (slug === 'window3d') return { ok: true, json: async () => { throw new Error('not JSON'); } };
    if (slug === 'concierge') return { ok: true, json: async () => data('street') };
    return { ok: true, json: async () => data(slug) };
  });
  assert.deepEqual(requested, SLUGS.map(slug => `./${slug}/style.json`));
  assert.deepEqual(styles.map(style => style.number), [3, 5, 7, 8]);
  assert.deepEqual(await loadStyles(async () => { throw new Error('offline'); }), []);
});

test('favorites ignore corrupted data, unknown keys and duplicates', () => {
  for (const raw of [null, '{', '{}', 'true', '123', '"street"']) assert.equal(parseFavorites(raw).size, 0);
  assert.deepEqual([...parseFavorites('["street","street","journal","unknown",3,null]')], ['street', 'journal']);
});

test('selection copy uses exact display names in numeric order, excludes missing styles and includes comparison', () => {
  const favorites = new Set(['journal', 'street', 'silk', 'missing']);
  assert.equal(selectionText([...all, SILK], favorites), '我喜欢：0 号 丝绸版、3 号 街头潮流、5 号 温柔生活手账');
  assert.equal(selectionText(all.filter(style => style.slug !== 'street'), favorites), '我喜欢：5 号 温柔生活手账');
  assert.equal(selectionText(all, new Set()), '');
  assert.deepEqual(selectedStyles(all, favorites).map(style => style.number), [3, 5]);
});

test('metadata is literal text and preview paths never come from JSON', () => {
  const env = environment();
  const attack = '<img src=x onerror=alert(1)>';
  const style = normalizeStyle(data('street', { name: attack, tagline: attack, mood: attack, href: 'javascript:alert(1)', preview: 'https://example.com/image' }), 'street');
  const card = createCard(env.doc, style, new Set(), () => {});
  assert.equal(find(card, node => node.tagName === 'h3').textContent, attack);
  assert.equal(find(card, node => node.className === 'card-tagline').textContent, attack);
  assert.equal(find(card, node => node.tagName === 'a').href, './street/');
  const image = find(card, node => node.tagName === 'img');
  assert.equal(image.src, './previews/street.webp');
  assert.equal(image.width, 960);
  assert.equal(image.loading, 'lazy');
  assert.equal(image.hidden, false, 'lazy image needs layout to start loading');
});

test('failed previews expose color and name fallback, loaded previews become visible', async () => {
  const env = environment();
  const card = createCard(env.doc, all[0], new Set(), () => {});
  const preview = find(card, node => node.className === 'preview');
  const image = find(card, node => node.tagName === 'img');
  assert.equal(preview.style['--preview-color'], '#eadac4');
  assert.match(preview.textContent, /静奢杂志/);
  await image.fire('error');
  assert.equal(image.hidden, true);
  await image.fire('load');
  assert.equal(image.hidden, false);
  assert.equal(image.style.opacity, '1');
});

test('all cards have stable accessible toggle buttons and new-tab open links', async () => {
  const env = environment();
  const saved = new Set();
  const card = createCard(env.doc, all[2], saved, slug => saved.add(slug));
  const button = favorite(card);
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(button.getAttribute('aria-label'), '喜欢 3 号 街头潮流');
  await button.fire('click');
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  const link = find(card, node => node.tagName === 'a');
  assert.equal(link.target, '_blank');
  assert.equal(link.rel, 'noopener');
});

test('init loads eight cards, restores favorites and stores only its own key', async () => {
  const env = environment({ stored: '["journal"]' });
  env.store.set('style-companion-v3', 'booking data');
  await init(env.doc, env.win);
  assert.equal(env.get('style-grid').children.length, 3);
  assert.equal(env.get('selection-summary').textContent, '已选：5 号');
  assert.equal(env.get('copy-selection').disabled, false);
  assert.equal(env.get('load-status').hidden, true);
  await favorite(env.get('other-grid').children[1]).fire('click');
  assert.equal(env.get('selection-summary').textContent, '已选：3 号、5 号');
  assert.deepEqual(JSON.parse(env.store.get(STORAGE_KEY)), ['journal', 'street']);
  assert.equal(env.store.get('style-companion-v3'), 'booking data');
  await favorite(env.get('other-grid').children[2]).fire('click');
  assert.equal(env.get('selection-summary').textContent, '已选：3 号');
  const reloaded = environment({ stored: env.store.get(STORAGE_KEY) });
  await init(reloaded.doc, reloaded.win);
  assert.equal(reloaded.get('selection-summary').textContent, '已选：3 号');
});

test('all missing styles show a calm empty state and keep 0 available', async () => {
  const env = environment({ records: {}, stored: '["street"]' });
  await init(env.doc, env.win);
  assert.equal(env.get('style-grid').children.length, 0);
  assert.equal(env.get('load-status').hidden, false);
  assert.match(env.get('load-status').textContent, /0 号丝绸版/);
  assert.equal(env.get('copy-selection').disabled, true);
  await favorite(env.get('comparison-card').children[0]).fire('click');
  assert.equal(env.get('selection-summary').textContent, '已选：0 号');
  assert.equal(env.get('copy-selection').disabled, false);
});

test('blocked local storage keeps liking usable and explains its lifetime', async () => {
  const env = environment();
  Object.defineProperty(env.win, 'localStorage', { get() { throw new Error('blocked'); } });
  await init(env.doc, env.win);
  await favorite(env.get('other-grid').children[1]).fire('click');
  assert.equal(env.get('selection-summary').textContent, '已选：3 号');
  assert.match(env.get('local-note').textContent, /仅在本次浏览/);
});

test('clipboard success copies the requested format and reports completion', async () => {
  let copied;
  const env = environment({ stored: '["journal","street"]', writeText: async text => { copied = text; } });
  await init(env.doc, env.win);
  await env.get('copy-selection').fire('click');
  assert.equal(copied, '我喜欢：3 号 街头潮流、5 号 温柔生活手账');
  assert.match(env.get('copy-status').textContent, /已复制/);
  assert.equal(env.get('manual-copy').hidden, true);
});

for (const missing of [false, true]) test(`clipboard ${missing ? 'unavailable' : 'rejected'} offers selectable manual text`, async () => {
  const env = environment({ stored: '["street"]', writeText: async () => { throw new Error('denied'); } });
  if (missing) env.win.navigator = {};
  await init(env.doc, env.win);
  await env.get('copy-selection').fire('click');
  assert.equal(env.get('manual-copy').hidden, false);
  assert.equal(env.get('copy-text').value, '我喜欢：3 号 街头潮流');
  assert.equal(env.get('copy-text').focused, true);
  assert.equal(env.get('copy-text').selected, true);
  await favorite(env.get('other-grid').children[1]).fire('click');
  assert.equal(env.get('manual-copy').hidden, true);
  assert.equal(env.get('copy-text').value, '');
  assert.equal(env.get('copy-selection').disabled, true);
});

test('a delayed clipboard failure cannot restore stale selection text', async () => {
  let reject;
  const env = environment({ stored: '["street"]', writeText: () => new Promise((_, failure) => { reject = failure; }) });
  await init(env.doc, env.win);
  const pending = env.get('copy-selection').fire('click');
  await favorite(env.get('other-grid').children[1]).fire('click');
  reject(new Error('denied'));
  await pending;
  assert.equal(env.get('manual-copy').hidden, true);
  assert.equal(env.get('copy-status').textContent, '');
});

test('entry has keyboard landmarks, local assets, manual fallback and demo disclaimer', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const css = await readFile(new URL('./index.css', import.meta.url), 'utf8');
  const source = await readFile(new URL('./index.mjs', import.meta.url), 'utf8');
  assert.match(html, /lang="zh-CN"/);
  assert.match(html, /href="#styles"/);
  assert.match(html, /演示版，不产生真实交易，人物均为虚构/);
  assert.match(html, /<textarea[^>]+readonly/);
  assert.match(css, /min-height: 46px/);
  assert.match(css, /repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(html + css + source, /https?:\/\//);
  assert.doesNotMatch(source, /innerHTML|insertAdjacentHTML|document\.write/);
});

test('港风画报的小海报图片都在主站素材库里', () => {
  const source = readFileSync(new URL('./hkposter/app.mjs', import.meta.url), 'utf8');
  const names = [...source.matchAll(/'((?:swatch|look)-[a-z]+)'/g)].map(match => match[1]);
  assert.ok(names.length >= 8);
  for (const name of names) assert.ok(existsSync(new URL(`../assets/${name}.webp`, import.meta.url)), name);
});

test('complete journeys lead with stable numbers, actual captures and a local favicon', async () => {
  const env = environment();
  await init(env.doc, env.win);
  assert.deepEqual([...COMPLETE_SLUGS], ['window3d', 'magazine', 'minimal']);
  assert.deepEqual(env.get('style-grid').children.map(card => card.dataset.slug), [...COMPLETE_SLUGS]);
  for (const id of ['style-grid', 'other-grid', 'comparison-card']) {
    for (const card of env.get(id).children) {
      const status = find(card, node => node.className === 'card-status');
      assert.ok(status.textContent.startsWith(card.dataset.slug === 'window3d' ? '正式版' : '备选'));
    }
  }
  assert.ok(readFileSync(new URL('./index.html', import.meta.url), 'utf8').includes('href="' + SILK.href + '"'));
  assert.deepEqual(env.get('other-grid').children.map(card => card.dataset.slug), ['lingnan', 'street', 'journal', 'concierge', 'hkposter']);
  for (const card of env.get('style-grid').children) {
    const img = find(card, node => node.tagName === 'img');
    assert.match(img.src, /-complete\.webp$/);
    assert.equal(img.loading, 'eager');
    assert.ok(existsSync(new URL(img.src, import.meta.url)));
    assert.match(card.textContent, /完整版/);
  }
  for (const card of env.get('other-grid').children) assert.match(card.textContent, /只做了首页/);
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(html, /<title>搭伴 · 广州陪逛搭配师 · 风格总览<\/title>/);
  assert.match(html, /完整版：从首页一直走到预约、订单和形象卡片/);
  assert.match(html, /rel="icon"[^>]+href=".\/favicon.svg"/);
  assert.ok(existsSync(new URL('./favicon.svg', import.meta.url)));
});
