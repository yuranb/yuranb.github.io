import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG, seedStylists } from './config.mjs';
import {
  LOOK_SCENES,
  describeInvitationOrder,
  renderInvitationCard,
  renderLookbookMarkup,
  getStylistVisual,
  getStylistGallery,
  mountLookbook,
} from './looks.mjs';
import { renderHeroMarkup } from './hero.mjs';
import { mountServiceOverview, renderServiceOverviewMarkup, renderSampleCardsMarkup } from './service-showcase.mjs';
import { SCENE_STORAGE_KEY, FILTERS_STORAGE_KEY, LOOK_STORAGE_KEY, readSavedLook, writeSavedLook, syncSceneStorage, readSavedFilters, writeSavedFilters, clearHomeSessionState, createDetailReturn, bindHomeSession, filterToggleText } from './home.mjs';
import { syncNoticeDock, mountNoticeDock } from './notice-ui.mjs';
import { SAMPLE_CARDS, SERVICES } from './service-content.mjs';
import { HEAD_TO_TOE_SRC, OUTFIT_PHOTOS, pickPhoto } from './outfit-photos.mjs';
import { isAnchorPath, decideHashNavigation, focusViewTarget, createNavIdAllocator } from './navigation.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const assetFile = src => fileURLToPath(new URL(src, import.meta.url));

function makeOrder(overrides = {}) {
  const money = overrides.money || { paid: 20000, stylist: 5000, platform: 15000 };
  const refund = overrides.refund ?? 0;
  return {
    id: '12345678-abcd-ef01-2345-67890abcdef0',
    stylistId: 's1',
    date: '2026-12-25',
    start: 14,
    hours: 1,
    mall: '正佳广场',
    note: '需要一套简约通勤衬衫与长裤',
    status: '待接单',
    money,
    refund,
    settlement: overrides.settlement || {
      refund,
      stylist: refund === money.paid ? 0 : 5000,
      platform: refund === money.paid ? 0 : 15000,
    },
    timeout: null,
    adjudication: null,
    ...overrides,
  };
}

const samplePerson = seedStylists[0];

test('invitation card reflects every order status, actual refund, and never leaks platform split', () => {
  const cases = [
    {
      name: '待接单',
      order: makeOrder({ status: '待接单' }),
      expectTitle: '预约已提交，等小禾接单',
      expectRefund: false,
    },
    {
      name: '已接单',
      order: makeOrder({ status: '已接单' }),
      expectTitle: '小禾已接单，14:00 在正佳广场见',
      expectRefund: false,
    },
    {
      name: '服务中',
      order: makeOrder({ status: '服务中' }),
      expectTitle: '正在和小禾逛街',
      expectRefund: false,
    },
    {
      name: '待确认',
      order: makeOrder({ status: '待确认' }),
      expectTitle: '逛完了，等你确认',
      expectRefund: false,
    },
    {
      name: '已完成',
      order: makeOrder({ status: '已完成' }),
      expectTitle: '这次陪逛已完成',
      expectRefund: false,
    },
    {
      name: '投诉处理中',
      order: makeOrder({ status: '投诉处理中' }),
      expectTitle: '投诉正在处理',
      expectRefund: false,
    },
    {
      name: '已取消（手动）',
      order: makeOrder({ status: '已取消', refund: 20000 }),
      expectTitle: '这单已取消',
      expectRefund: true,
      expectRefundText: '已模拟退款 ¥200.00（全额）',
    },
    {
      name: '已取消（超时）',
      order: makeOrder({ status: '已取消', refund: 20000, timeout: '待接单满 2 小时自动取消' }),
      expectTitle: '小禾没及时接单，已自动取消',
      expectRefund: true,
      expectRefundText: '已模拟退款 ¥200.00（全额）',
      expectExtra: '待接单满 2 小时自动取消',
    },
    {
      name: '已拒单',
      order: makeOrder({ status: '已拒单', refund: 20000 }),
      expectTitle: '小禾接不了这单，已退款',
      expectRefund: true,
      expectRefundText: '已模拟退款 ¥200.00（全额）',
    },
    {
      name: '投诉已裁决·全额退款',
      order: makeOrder({
        status: '投诉已裁决·全额退款',
        refund: 20000,
        adjudication: { kind: 'full', reason: '未按约到场' },
      }),
      expectTitle: '投诉有结果了，全额退款',
      expectRefund: true,
      expectRefundText: '已模拟退款 ¥200.00（全额）',
      expectExtra: '未按约到场',
    },
    {
      name: '投诉已裁决·部分退款',
      order: makeOrder({
        status: '投诉已裁决·部分退款',
        refund: 6667,
        settlement: { refund: 6667, stylist: 3333, platform: 10000 },
        adjudication: { kind: 'partial', reason: '服务缩短二十分钟' },
      }),
      expectTitle: '投诉有结果了，部分退款',
      expectRefund: true,
      expectRefundText: '已模拟退款 ¥66.67（部分）',
      expectExtra: '服务缩短二十分钟',
    },
    {
      name: '投诉已裁决·不退款',
      order: makeOrder({
        status: '投诉已裁决·不退款',
        refund: 0,
        settlement: { refund: 0, stylist: 5000, platform: 15000 },
        adjudication: { kind: 'none', reason: '核实已按约完成' },
      }),
      expectTitle: '投诉有结果了，不退款',
      expectRefund: true,
      expectRefundText: '退款 ¥0.00',
      expectExtra: '核实已按约完成',
    },
  ];

  for (const tc of cases) {
    const info = describeInvitationOrder(tc.order, samplePerson.name);
    assert.equal(info.status, tc.order.status, tc.name);
    assert.equal(info.title, tc.expectTitle, tc.name);
    assert.equal(info.showRefund, tc.expectRefund, tc.name);

    const html = renderInvitationCard(tc.order, samplePerson, CONFIG.malls, undefined, 0);
    assert.ok(html.includes(tc.order.status), `${tc.name}: should display exact status`);
    assert.ok(html.includes(tc.expectTitle), `${tc.name}: should display status title`);
    assert.ok(!html.includes('待搭配师接单'), `${tc.name}: should not hardcode 待搭配师接单`);
    assert.doesNotMatch(html, /已为|您/, tc.name);
    if (tc.expectRefundText) {
      assert.ok(html.includes(tc.expectRefundText), `${tc.name}: missing refund text`);
    }
    if (tc.expectExtra) {
      assert.ok(html.includes(tc.expectExtra), `${tc.name}: missing extra detail`);
    }
    // 绝不泄露平台分成、搭配师到手金额或内部字段值（仅允许商场免责声明中的“与平台没有合作关系”）
    const withoutDisclaimer = html.replaceAll('商场只是见面地点，和平台没有合作。', '');
    assert.ok(!withoutDisclaimer.includes('平台'), `${tc.name}: must not mention 平台 outside mall disclaimer`);
    assert.ok(!html.includes('分成'), `${tc.name}: must not mention 分成`);
    assert.ok(!html.includes('¥150.00'), `${tc.name}: must not leak platform split`);
    assert.ok(!html.includes('¥50.00'), `${tc.name}: must not leak stylist split`);
    assert.ok(!html.includes('¥100.00'), `${tc.name}: must not leak adjudicated platform split`);
    assert.ok(!html.includes('¥33.33'), `${tc.name}: must not leak adjudicated stylist split`);
  }
});

test('stylist visual assets exist on disk, never reference removed linen, and stay stable across filter indices', () => {
  const newlyJoined = [
    { id: 'app-casual-1', name: '阿风', styles: '休闲运动', sceneIds: ['weekend'] },
    { id: 'app-casual-2', name: '小川', styles: '户外休闲', sceneIds: ['travel'] },
    { id: 'app-commute-1', name: '林夏', styles: '简约通勤', sceneIds: ['commute'] },
    { id: 'app-retro-1', name: '陈序', styles: '复古层次', sceneIds: ['date'] },
    { id: 'app-other-1', name: '周宁', styles: '极简混搭', sceneIds: ['commute'] },
  ];

  const allPeople = [...seedStylists, ...newlyJoined];
  const seedImages = new Set();

  for (const person of allPeople) {
    const v0 = getStylistVisual(person, 0);
    const v3 = getStylistVisual(person, 3);
    const v7 = getStylistVisual(person, 7);

    assert.deepEqual(v0, v3, `${person.id} visual must not change with filter index 3`);
    assert.deepEqual(v0, v7, `${person.id} visual must not change with filter index 7`);
    assert.ok(!v0.src.includes('linen'), `${person.id} must not use deleted linen swatch`);

    if (!person.id.startsWith('s')) {
      assert.equal(v0.src, '', `${person.id} must not borrow a cover`);
      assert.equal(getStylistGallery(person, 0).length, 1);
      continue;
    }
    const assetPath = assetFile(v0.src);
    assert.ok(fs.existsSync(assetPath), `${person.id} asset missing: ${assetPath}`);

    const gallery = getStylistGallery(person, 0);
    assert.equal(gallery.length, 3);
    for (const item of gallery) {
      const gPath = assetFile(item.src);
      assert.ok(fs.existsSync(gPath), `${person.id} gallery asset missing: ${gPath}`);
      assert.ok(!item.src.includes('linen'), `${person.id} gallery must not use deleted linen swatch`);
    }

    if (person.id.startsWith('s')) seedImages.add(v0.src);
  }

  // 8 位示例搭配师配图互不重复
  assert.equal(seedImages.size, 8);
});

test('hash navigation policy distinguishes active navigation, history restore, and in-page anchors', () => {
  assert.equal(isAnchorPath('lookbook'), true);
  assert.equal(isAnchorPath('discover'), true);
  assert.equal(isAnchorPath('detail/s1'), false);

  // 主动跳转（detail→confirmation, orders→confirmation, home→detail）回顶并聚焦标题
  assert.deepEqual(
    decideHashNavigation({ path: 'confirmation/abc', currentView: 'detail', isActiveTrigger: true, historyStateId: 's1:1' }),
    { action: 'navigate', rerender: true, scroll: 'top', focus: 'heading' },
  );
  assert.deepEqual(
    decideHashNavigation({ path: 'confirmation/abc', currentView: 'orders', isActiveTrigger: true, historyStateId: null }),
    { action: 'navigate', rerender: true, scroll: 'top', focus: 'heading' },
  );
  assert.deepEqual(
    decideHashNavigation({ path: 'detail/s4', currentView: 'home', isActiveTrigger: true, historyStateId: null }),
    { action: 'navigate', rerender: true, scroll: 'top', focus: 'heading' },
  );

  // 新开或未知历史条目（尚未打标）也回顶并聚焦
  assert.deepEqual(
    decideHashNavigation({ path: 'detail/s2', currentView: 'home', isActiveTrigger: false, historyStateId: null }),
    { action: 'navigate', rerender: true, scroll: 'top', focus: 'heading' },
  );

  // 浏览器后退到已打标的历史项（含刷新前旧编号）走恢复分支，仅当本地 savedScroll 命中时才滚动
  assert.deepEqual(
    decideHashNavigation({ path: 'home', currentView: 'detail', isActiveTrigger: false, historyStateId: 'old:0' }),
    { action: 'history', rerender: true, scroll: 'restore', historyId: 'old:0', focus: 'none' },
  );
  assert.deepEqual(
    decideHashNavigation({ path: 'detail/s1', currentView: 'orders', isActiveTrigger: false, historyStateId: 2 }),
    { action: 'history', rerender: true, scroll: 'restore', historyId: 2, focus: 'none' },
  );

  // 页内锚点在首页不重渲染（保护 WebGL），从内页跳转重渲染并滚至锚点
  assert.deepEqual(
    decideHashNavigation({ path: 'lookbook', currentView: 'home', isActiveTrigger: false, historyStateId: null }),
    { action: 'anchor', rerender: false, scroll: 'anchor', anchorId: 'lookbook', focus: 'none' },
  );
  assert.deepEqual(
    decideHashNavigation({ path: 'discover', currentView: 'detail', isActiveTrigger: false, historyStateId: null }),
    { action: 'navigate-anchor', rerender: true, scroll: 'anchor', anchorId: 'discover', focus: 'none' },
  );
});

test('createNavIdAllocator prevents scNavId collisions across page reloads', () => {
  // 刷新前会话生成了若干条目
  const firstSession = createNavIdAllocator({ sessionPrefix: 'session-a' });
  const preHome = firstSession.currentInitialId;
  const preDetail = firstSession.allocate();
  const preOrders = firstSession.allocate();
  assert.equal(new Set([preHome, preDetail, preOrders]).size, 3);

  // 在 #orders 刷新后，保留了 preOrders；新会话必须生成不与旧条目冲突的编号
  const reloaded = createNavIdAllocator({ existingId: preOrders, sessionPrefix: 'session-b' });
  assert.equal(reloaded.currentInitialId, preOrders);
  const postHome = reloaded.allocate();
  assert.notEqual(postHome, preHome);
  assert.notEqual(postHome, preDetail);
  assert.notEqual(postHome, preOrders);

  // 即使刷新前是 PR #8 的旧版数字编号，新会话也绝不重复
  const fromLegacy = createNavIdAllocator({ existingId: 2, sessionPrefix: 'session-c' });
  assert.equal(fromLegacy.currentInitialId, 2);
  const postLegacy1 = fromLegacy.allocate();
  assert.notEqual(postLegacy1, 1);
  assert.notEqual(postLegacy1, 2);
  assert.notEqual(postLegacy1, '2');

  // 刷新后新页面记录 scrollY=1800，后退到刷新前旧条目 preDetail 时 savedScroll 不会误命中
  const savedScroll = new Map([[postHome, 1800]]);
  const backDecision = decideHashNavigation({
    path: 'detail/s1',
    currentView: 'home',
    isActiveTrigger: false,
    historyStateId: preDetail,
  });
  assert.equal(backDecision.action, 'history');
  assert.equal(savedScroll.has(backDecision.historyId), false);
});

test('focusViewTarget focuses h1 with tabindex -1, falling back to main when absent', () => {
  const calls = [];
  const heading = {
    tabIndex: undefined,
    hasAttribute: () => false,
    focus(opts) { calls.push(['h1', opts]); },
  };
  const mainWithH1 = {
    querySelector: sel => (sel === 'h1' ? heading : null),
    focus(opts) { calls.push(['main', opts]); },
  };
  const focused1 = focusViewTarget(mainWithH1);
  assert.equal(focused1, heading);
  assert.equal(heading.tabIndex, -1);
  assert.deepEqual(calls[0], ['h1', { preventScroll: true }]);

  const mainNoH1 = {
    querySelector: () => null,
    focus(opts) { calls.push(['main', opts]); },
  };
  const focused2 = focusViewTarget(mainNoH1);
  assert.equal(focused2, mainNoH1);
  assert.deepEqual(calls[1], ['main', { preventScroll: true }]);
});

test('every scene shows the shared photo with its own title, colors, pieces and lines, for both genders', () => {
  assert.deepEqual(LOOK_SCENES.map(s => s.id), ['commute', 'weekend', 'date', 'travel', 'newyear']);
  assert.equal(LOOK_SCENES.find(s => s.id === 'weekend').label, '日常');
  const seen = new Set();
  for (const scene of LOOK_SCENES) {
    for (const gender of ['f', 'm']) {
      const photo = pickPhoto(scene.occasion, gender);
      assert.equal(photo.occasion, scene.occasion, '不能落到默认的日常照片');
      const html = renderLookbookMarkup(seedStylists, scene.id, gender);
      assert.deepEqual([...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]), [photo.src], '只放当前这一张');
      assert.match(html, /<img[^>]*loading="lazy"/);
      for (const text of [photo.title, photo.alt, ...photo.items, ...photo.lines, ...photo.colors.map(c => c.label)]) {
        assert.ok(html.includes(text), `${photo.id}: ${text}`);
      }
      assert.match(html, new RegExp(`aria-pressed="true"[^>]*data-look-gender="${gender}"`));
      assert.match(html, /AI 示意图/);
      seen.add(photo.id);
    }
  }
  assert.equal(seen.size, OUTFIT_PHOTOS.length);
});

function fakeLookbook() {
  const make = dataset => Object.assign(new EventTarget(), { dataset, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {} });
  const tabs = ['commute', 'travel'].map(id => make({ sceneTab: id }));
  const genders = ['f', 'm'].map(id => make({ lookGender: id }));
  const panel = { innerHTML: '', setAttribute() {}, classList: { add() {}, remove() {} }, querySelector: () => null };
  const container = {
    querySelector: () => panel,
    querySelectorAll: selector => (selector === '[data-scene-tab]' ? tabs : genders),
  };
  return { tabs, genders, panel, container };
}

test('gender switch keeps its choice when the scene changes', () => {
  const { tabs, genders, panel, container } = fakeLookbook();
  const lookbook = mountLookbook(container, { stylists: seedStylists });
  genders[1].dispatchEvent(new Event('click'));
  assert.ok(panel.innerHTML.includes(pickPhoto('commute', 'm').src));
  assert.deepEqual(genders.map(b => b.attrs['aria-pressed']), ['false', 'true']);
  tabs[1].dispatchEvent(new Event('click'));
  assert.ok(panel.innerHTML.includes(pickPhoto('travel', 'm').src));
  lookbook.destroy();
  genders[0].dispatchEvent(new Event('click'));
  assert.ok(panel.innerHTML.includes(pickPhoto('travel', 'm').src), '销毁后不再响应');
});

test('coming back to home keeps the look being viewed, in markup and after mounting', () => {
  const map = new Map();
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, val) => map.set(key, val), removeItem: key => map.delete(key) };
  assert.equal(readSavedLook(storage), 'f');
  assert.equal(readSavedLook(null), 'f');

  const first = fakeLookbook();
  mountLookbook(first.container, { stylists: seedStylists, initialScene: 'travel', onSelectGender: look => writeSavedLook(storage, look) });
  first.genders[1].dispatchEvent(new Event('click'));
  assert.deepEqual([...map], [[LOOK_STORAGE_KEY, 'm']], '只记款式，不混进筛选');

  writeSavedFilters(storage, { scene: 'travel' });
  assert.deepEqual(Object.keys(JSON.parse(map.get(FILTERS_STORAGE_KEY))).sort(), ['area', 'language', 'query', 'scene', 'style', 'time']);
  const look = readSavedLook(storage);
  assert.ok(renderLookbookMarkup(seedStylists, 'travel', look).includes(pickPhoto('travel', 'm').src));
  const second = fakeLookbook();
  mountLookbook(second.container, { stylists: seedStylists, initialScene: 'travel', initialGender: look });
  second.tabs[0].dispatchEvent(new Event('click'));
  assert.ok(second.panel.innerHTML.includes(pickPhoto('commute', 'm').src), '挂载后换场景仍是男款');
  second.genders[0].dispatchEvent(new Event('click'));
  assert.ok(second.panel.innerHTML.includes(pickPhoto('commute', 'f').src), '返回后能切回女款');

  writeSavedFilters(storage, {});
  assert.equal(readSavedLook(storage), 'm', '清空筛选不改正在看的款式');
  clearHomeSessionState(storage);
  assert.equal(map.size, 0);
  map.set(LOOK_STORAGE_KEY, 'x');
  assert.equal(readSavedLook(storage), 'f', '无效值按默认');
});

test('replaced look plates are gone from disk and code', () => {
  const left = fs.readdirSync(path.join(HERE, 'assets')).filter(name => name.startsWith('look-'));
  assert.deepEqual(left, []);
  for (const name of fs.readdirSync(HERE).filter(n => /\.(mjs|css|html)$/.test(n) && !n.endsWith('.test.mjs'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(HERE, name), 'utf8'), /assets\/look-/, name);
  }
});

test('stylist visual profiles are distinct and s2-s8 galleries never reuse s1 tailor suit', () => {
  const accents = new Set();
  const materials = new Set();
  for (const person of seedStylists) {
    const visual = getStylistVisual(person, 0);
    accents.add(visual.fabric);
    materials.add(visual.weave);

    const gallery = getStylistGallery(person, 0);
    assert.equal(gallery.length, 3, person.id);
    assert.notEqual(gallery[2].src, gallery[0].src, `${person.id} third image must not duplicate main`);
    if (person.id !== 's1') {
      assert.notEqual(gallery[2].src, './assets/covers/s1.webp', `${person.id} must not reuse s1 tailor suit`);
    }
  }
  assert.equal(accents.size, 8);
  assert.equal(materials.size, 8);
});

test('hero and service showcase compute prices dynamically and never leak stylist/platform splits', () => {
  const defaultHero = renderHeroMarkup(CONFIG);
  assert.match(defaultHero, /¥200/);
  assert.match(defaultHero, /从头到脚帮你搭好/);
  assert.doesNotMatch(defaultHero, /¥50|¥150|到手|分成/);

  const customConfig = { ...CONFIG, hourlyCents: 30000, stylistCents: 9000 };
  const html = renderServiceOverviewMarkup(customConfig);
  assert.match(html, /¥300\.00/);
  assert.match(html, /¥600\.00/);
  assert.match(html, /¥900\.00/);
  assert.match(html, /全面形象分析/);
  assert.match(html, /发型建议/);
  assert.match(html, /plan-options/);
  assert.match(html, /plan-card/);
  assert.match(html, /service-steps/);
  assert.match(html, /service-step/);
  assert.doesNotMatch(html, /¥90\.00|¥210\.00|¥50\.00|¥150\.00|到手|分成/);
});

test('head-to-toe photo is lazy and its numbers match the service list', () => {
  const html = renderServiceOverviewMarkup(CONFIG);
  assert.ok(html.includes(`data-src="${HEAD_TO_TOE_SRC}"`));
  assert.doesNotMatch(html, /<img[^>]* src=/, '紧挨首屏，浏览器自带的懒加载会提前下载');
  assert.doesNotMatch(html, /<svg/);
  const pins = [...html.matchAll(/data-service-pin="(\w+)"[^>]*>(\d\d)</g)];
  // 图上每个编号只出现一次，从 01 连到 05，和清单一一对应；整体分析没有单品，不编号。
  const listed = [...html.matchAll(/data-service-row="(\w+)"><span class="service-row-idx">([^<]+)</g)].map(m => [m[1], m[2]]);
  assert.deepEqual(listed.map(row => row[1]), ['整体', '01', '02', '03', '04', '05']);
  assert.deepEqual(pins.map(pin => pin[2]).sort(), ['01', '02', '03', '04', '05']);
  for (const [, id, number] of pins) assert.equal(number, new Map(listed).get(id), id);
  assert.deepEqual(new Set(pins.map(pin => pin[1])), new Set(SERVICES.map(item => item.id).filter(id => id !== 'analysis')));
  assert.match(html, /AI 示意图/);
});

test('head-to-toe photo only gets its address once it scrolls near', () => {
  const photo = { dataset: { src: HEAD_TO_TOE_SRC } };
  const container = { querySelectorAll: () => [], querySelector: () => photo };
  const before = globalThis.IntersectionObserver;
  let notify;
  let stopped = 0;
  globalThis.IntersectionObserver = class {
    constructor(callback) { notify = callback; }
    observe() {}
    disconnect() { stopped += 1; }
  };
  try {
    const destroy = mountServiceOverview(container);
    notify([{ isIntersecting: false }]);
    assert.equal(photo.src, undefined);
    notify([{ isIntersecting: true }]);
    assert.equal(photo.src, HEAD_TO_TOE_SRC);
    assert.equal(stopped, 1);
    destroy();
    delete photo.src;
    delete globalThis.IntersectionObserver;
    mountServiceOverview(container)();
    assert.equal(photo.src, HEAD_TO_TOE_SRC, '不支持时直接显示');
  } finally {
    globalThis.IntersectionObserver = before;
  }
});

test('sample cards are one photo, three named colors and at most three short lines', () => {
  const html = renderSampleCardsMarkup();
  assert.doesNotMatch(html, /待接入|预留|\.mjs|<details/);
  // 第一张是 3 小时的示例，结构不同，在 home.test.mjs 里单独测。
  const cards = html.split('<article').slice(2);
  assert.equal(cards.length, SAMPLE_CARDS.length);
  cards.forEach((card, index) => {
    const sample = SAMPLE_CARDS[index];
    const [occasion, gender] = sample.id.split('-');
    const photo = pickPhoto(occasion, gender);
    assert.ok(card.includes(sample.title) && card.includes(sample.badge));
    assert.deepEqual([...card.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m => m[1]), [photo.src]);
    assert.match(card, /<img[^>]*loading="lazy"/);
    assert.equal(card.match(/class="sample-card-swatch"/g).length, 3);
    photo.colors.forEach(color => assert.ok(card.includes(color.hex) && card.includes(color.label)));
    const lines = [...card.matchAll(/<li class="sample-card-line">([^<]+)</g)].map(m => m[1]);
    assert.ok(lines.length >= 2 && lines.length <= 3);
    lines.forEach(line => assert.ok(line.length <= 24, line));
    assert.deepEqual(lines[0], photo.lines[0]);
    assert.match(lines.at(-1), /^头发：/);
    const why = card.match(/<b>为什么适合你<\/b>([^<]+)</)[1];
    assert.ok(why.length <= 24 && sample.card.summary.startsWith(why), why);
    assert.equal(card.match(/class="sample-card-line"/g).length, 3);
  });
});

test('home sessionStorage helpers persist and clear filters and style-companion-scene', () => {
  const map = new Map();
  const storage = {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key),
  };

  syncSceneStorage(storage, 'newyear');
  assert.equal(storage.getItem(SCENE_STORAGE_KEY), 'newyear');
  assert.equal(readSavedFilters(storage).scene, 'newyear');

  writeSavedFilters(storage, { query: '小禾', area: '天河路商圈', scene: 'commute' });
  assert.equal(storage.getItem(SCENE_STORAGE_KEY), 'commute');
  assert.ok(storage.getItem(FILTERS_STORAGE_KEY));
  assert.equal(readSavedFilters(storage).area, '天河路商圈');

  writeSavedFilters(storage, { query: '', area: '', scene: '' });
  assert.equal(storage.getItem(SCENE_STORAGE_KEY), null);
  assert.equal(storage.getItem(FILTERS_STORAGE_KEY), null);

  storage.setItem(SCENE_STORAGE_KEY, 'travel');
  clearHomeSessionState(storage);
  assert.equal(storage.getItem(SCENE_STORAGE_KEY), null);
});

test('notice dock sync toggles open state, clears inline top, and toggles close button', () => {
  let removed = false;
  const dock = { dataset: { open: 'false' } };
  const notice = {
    textContent: '模拟支付成功',
    style: { removeProperty(prop) { if (prop === 'top') removed = true; } },
  };
  const closeBtn = { hidden: true };

  assert.equal(syncNoticeDock(dock, notice, closeBtn), true);
  assert.equal(dock.dataset.open, 'true');
  assert.equal(closeBtn.hidden, false);
  assert.equal(removed, true);

  notice.textContent = '';
  assert.equal(syncNoticeDock(dock, notice, closeBtn), false);
  assert.equal(dock.dataset.open, 'false');
  assert.equal(closeBtn.hidden, true);
});

test('returning straight from a detail page restores that card, any other route does not', () => {
  const tracker = createDetailReturn();
  tracker.navigate('#home', '#detail/s6');
  assert.equal(tracker.take(), '');
  tracker.navigate('#detail/s6', '#home');
  assert.equal(tracker.take(), 's6');
  assert.equal(tracker.take(), '', '只恢复一次');

  tracker.navigate('#detail/s6', '');
  assert.equal(tracker.take(), 's6', '无 hash 也是首页');
  tracker.navigate('#detail/s6', '#orders');
  tracker.navigate('#orders', '#home');
  assert.equal(tracker.take(), '', '先去订单再回首页，停在顶部');

  tracker.reset();
  assert.equal(tracker.take(), '', '重置后立即渲染的那一次');
  tracker.navigate('#detail/s6', '#home');
  assert.equal(tracker.take(), '', '重置后停在顶部');
  tracker.reset();
  tracker.navigate('#home', '#detail/s2');
  tracker.navigate('#detail/s2', '#home');
  assert.equal(tracker.take(), 's2', '重置后重新打开的详情照常恢复');
});

test('reset clears saved filters even when home is not mounted', () => {
  const map = new Map([[SCENE_STORAGE_KEY, 'date'], [FILTERS_STORAGE_KEY, '{"scene":"date"}'], [LOOK_STORAGE_KEY, 'm']]);
  const storage = { getItem: key => map.get(key) ?? null, setItem: (key, val) => map.set(key, val), removeItem: key => map.delete(key) };
  const doc = new EventTarget();
  const click = closest => doc.dispatchEvent(Object.defineProperty(new Event('click'), 'target', { value: { closest } }));
  bindHomeSession(doc, new EventTarget(), storage);
  click(() => null);
  assert.equal(map.size, 3);
  click(selector => (selector === '#reset' ? {} : null));
  assert.equal(map.size, 0);
});

test('collapsed filter button shows how many filters are on', () => {
  assert.equal(filterToggleText(false, 0), '筛选');
  assert.equal(filterToggleText(false, 7), '筛选（7）');
  assert.equal(filterToggleText(true, 7), '收起');
});

test('hero says image analysis needs its own hours, service list has no empty tab stops', () => {
  assert.match(renderHeroMarkup(CONFIG), /只挑一两件，约 1 小时。全面形象分析约 3 小时。/);
  const html = renderServiceOverviewMarkup(CONFIG);
  assert.doesNotMatch(html, /一次配齐|悬停/);
  assert.doesNotMatch(html, /service-row[^>]*tabindex/);
});

test('closing the notice returns focus to where it was, or to main', () => {
  const doc = new EventTarget();
  const make = extra => Object.assign(new EventTarget(), { isConnected: true, focus() { doc.activeElement = this; }, getClientRects: () => [1], ...extra });
  const closeBtn = make({ hidden: true });
  const input = make();
  const main = make();
  const notice = { textContent: '已保存', style: { removeProperty() {} } };
  const dock = make({ dataset: {}, contains: el => el === closeBtn });
  doc.getElementById = id => ({ 'notice-dock': dock, notice, 'notice-close': closeBtn, main })[id];
  const unmount = mountNoticeDock(doc);
  const enter = from => {
    notice.textContent = '已保存';
    doc.activeElement = closeBtn;
    dock.dispatchEvent(Object.assign(new Event('focusin'), { relatedTarget: from }));
  };

  enter(input);
  closeBtn.dispatchEvent(new Event('click'));
  assert.equal(doc.activeElement, input);

  enter(input);
  input.isConnected = false;
  closeBtn.dispatchEvent(new Event('click'));
  assert.equal(doc.activeElement, main);

  doc.activeElement = input;
  notice.textContent = '已保存';
  closeBtn.dispatchEvent(new Event('click'));
  assert.equal(doc.activeElement, input, '焦点不在提示条里时不移动');
  unmount();
});

test('theme keeps image card text full width and resets fieldset and dl defaults', () => {
  const css = fs.readFileSync(path.join(HERE, 'theme.css'), 'utf8')
    + fs.readdirSync(path.join(HERE, 'theme-parts')).sort()
      .map(name => fs.readFileSync(path.join(HERE, 'theme-parts', name), 'utf8')).join('\n');
  assert.doesNotMatch(css, /(^|\n)\.image-sheet-row \{[^}]*grid-template-columns: 92px/);
  assert.match(css, /label\.image-sheet-row,\s*div\.image-sheet-row \{[^}]*grid-template-columns/);
  assert.match(css, /\.sheet-form fieldset \{[^}]*border: 0/);
  assert.match(css, /\.brief-summary dd \{[^}]*margin: 0/);
});

test('every stylesheet part is whole and every animation it uses is defined', () => {
  const dir = path.join(HERE, 'theme-parts');
  const imported = [...fs.readFileSync(path.join(HERE, 'theme.css'), 'utf8').matchAll(/theme-parts\/([\w-]+\.css)/g)].map(m => m[1]);
  assert.deepEqual(imported.slice().sort(), fs.readdirSync(dir).sort(), 'theme.css imports each part once');
  let all = '';
  for (const name of imported) {
    const css = fs.readFileSync(path.join(dir, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(css.split('{').length, css.split('}').length, `${name}: braces balance`);
    assert.doesNotMatch(css, /,\s*\}/, `${name}: a selector list is cut off at the end`);
    all += css;
  }
  const defined = new Set([...all.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
  for (const [, value] of all.matchAll(/animation(?:-name)?:\s*([^;}]+)/g)) {
    const name = value.trim().split(/\s+/)[0];
    if (!['none', 'inherit', 'initial', 'unset', 'revert', 'revert-layer'].includes(name)) assert.ok(defined.has(name), `animation ${name} is defined`);
  }
});
