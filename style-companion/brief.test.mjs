import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMeasurement, validateBrief, validateSheet, visibleBrief, exampleSheet, renderSheet,
  matchingPhoto, samplePhotos, outfitCopy, bindPhoto } from './brief.mjs';
import { CARD_LINE_MAX, CARD_DETAIL_MAX, SAMPLE_CARDS, SERVICES, PLANS, OCCASIONS, GENDERS } from './service-content.mjs';
import { freshState, loadStateInfo, STORAGE_KEY, validState } from './store.mjs';
import { mergeStates, writeSingleTab } from './sync.mjs';
import { arrive, book, transition, complain, adjudicate, REPORT_REASONS, RESOLVED } from './rules.mjs';
import { OUTFIT_PHOTOS } from './outfit-photos.mjs';
import { orderCard } from './orders.mjs';
import { whyForYou } from './card-example.mjs';
import { lookItems } from './outfit-library.mjs';

const brief = (patch = {}) => ({
  occasion: 'travel', services: ['outfit'], gender: '女', age: '18–24 岁', height: 162, weight: 50.5,
  size: '上衣 M', styles: ['简约'], goals: ['显高'], avoid: '不穿高跟鞋', budget: '先逛再说', note: '', ...patch,
});

function booking(patch = {}) {
  const state = freshState();
  return { id: 'test', ...book({
    city: '广州', stylistId: 's1', date: '2099-01-01', start: 10, hours: 1, adult: true,
    mall: '正佳广场', brief: brief(), ...patch,
  }, state.stylists[0], [], state.config) };
}

const start = order => transition(arrive(transition(order, 'accept', 'stylist', 1), 'stylist', 1), 'checkin', 'stylist', 2);
const load = order => loadStateInfo(JSON.stringify({ ...freshState(), orders: [order] }));
const finish = order => transition({ ...order, sheet: exampleSheet(order.brief) }, 'end', 'stylist', 3);

test('structured brief allows only known, unique options and enforces bounds in rules and persisted state', () => {
  for (const patch of [
    { services: [] }, { services: ['outfit', 'outfit'] }, { services: ['fake'] }, { styles: ['简约', '休闲', '优雅', '甜美'] },
    { styles: ['简约', '简约'] }, { goals: ['fake'] }, { gender: 'bad' }, { occasion: 'other' }, { occasion: 'bad' },
    { height: 119 }, { height: 221 }, { height: 162.1 }, { height: '180' }, { weight: 50.55 }, { weight: 29.9 },
    { weight: 200.1 }, { weight: '30' }, { age: '15' }, { budget: 'other' }, { extra: 'x' }, { note: null },
    { size: 'https://example.com' }, { avoid: '微信号 abc12345' }, { note: 'https://example.com' }, { size: '长'.repeat(501) },
  ]) {
    const bad = brief(patch);
    assert.throws(() => booking({ brief: bad }));
    assert.equal(load({ ...booking(), brief: bad }).recovered, true);
  }
  for (const height of [120, 220]) for (const weight of [30, 60.1, 200]) validateBrief(brief({ height, weight }));
  assert.equal(booking({ brief: brief({ occasion: 'other', note: '毕业典礼' }) }).note, '毕业典礼');
  assert.equal(booking({ brief: brief({ height: null, weight: null, gender: '', age: '', size: '',
    budget: '', styles: [], goals: [], avoid: '' }) }).note, '旅行 · 服装搭配');
  assert.throws(() => booking({ sheet: {} }));
});

test('optional measurements are decimal input and cannot silently round or use exponents', () => {
  assert.equal(parseMeasurement('height', ''), null);
  assert.equal(parseMeasurement('weight', '63.1'), 63.1);
  for (const value of ['65.00', '6e1', '1e-6']) assert.throws(() => parseMeasurement('weight', value));
  for (const value of ['160.5', '1.6e2']) assert.throws(() => parseMeasurement('height', value));
});

test('private profile and settlement visibility in the actual order markup', () => {
  const state = freshState();
  const fields = ['height', 'weight', 'age', 'gender', 'size'];
  for (const status of ['待接单', '已接单', '服务中', '待确认', '已完成', '已取消', '已拒单', '投诉处理中', ...RESOLVED]) {
    const order = { ...booking(), status };
    for (const role of ['customer', 'admin', 'stylist']) {
      const visible = role === 'customer' || (role === 'stylist' && !['待接单', '已取消', '已拒单'].includes(status));
      const b = visibleBrief(order, role);
      for (const key of fields) assert.equal(Object.hasOwn(b, key), visible);
      const html = orderCard({ state, role }, order);
      assert.equal(html.includes('brief-private'), visible);
      assert.equal(html.includes('上衣 M'), visible);
      assert.equal(html.includes('身材资料不向管理员显示'), role === 'admin');
      assert.match(html, /旅行.*服装搭配.*简约.*显高.*不穿高跟鞋.*先逛再说/);
      if (role === 'customer') assert.doesNotMatch(html, /平台收入|到手金额|搭配师结算|¥50\.00|¥150\.00/);
    }
  }
});

test('text is escaped once and arbitrary note text is not relabelled as an option', () => {
  const order = booking({ brief: brief({ note: 'hair', avoid: '<script>' }) });
  const html = orderCard({ state: freshState(), role: 'customer' }, order);
  assert.equal(html.split('>hair<').length, 2);
  assert.match(html, /&lt;script&gt;/);
});

test('every selected service imposes exactly the corresponding short card requirements', () => {
  const base = { summary: '一套日常搭配' };
  for (const { id } of SERVICES) {
    const b = brief({ services: [id] });
    const sheet = { ...base };
    if (id === 'hair') sheet.hairNow = '短发';
    if (['shoes', 'bags', 'accessories'].includes(id)) sheet.extras = '板鞋';
    if (id === 'outfit') sheet.look = SAMPLE_CARDS[0].look;
    validateSheet(sheet, b, true);
    for (const key of Object.keys(sheet)) {
      const copy = { ...sheet };
      delete copy[key];
      assert.throws(() => validateSheet(copy, b, true), /请补全/);
    }
  }
  const order = start(booking({ brief: brief({ services: PLANS[2].services }) }));
  assert.throws(() => transition(order, 'end', 'stylist', 3), /搭配图.*为什么适合你.*这次头发怎么弄.*鞋包配饰/);
  assert.throws(() => validateSheet({ look: { top: ['tee', 'white'] } }, order.brief, true), /为什么适合你.*搭配图.*下装/);
  assert.equal(load({ ...order, sheet: base }).recovered, false);
  assert.equal(load({ ...finish(order), sheet: base }).recovered, false);
  assert.equal(load({ ...booking(), sheet: base }).recovered, true);
  assert.equal(load({ ...finish(order), sheet: undefined }).recovered, false);
});

test('card rejects oversized, unmoderated and malformed values including optional rows and look', () => {
  const b = brief();
  validateSheet({ summary: '字'.repeat(CARD_LINE_MAX), detail: '字'.repeat(CARD_DETAIL_MAX) }, b);
  for (const sheet of [
    { summary: '字'.repeat(CARD_LINE_MAX + 1) }, { next: '字'.repeat(CARD_LINE_MAX + 1) },
    { detail: '字'.repeat(CARD_DETAIL_MAX + 1) }, { next: null }, { hairNext: 'https://example.com' },
    { detail: 'https://example.com' }, { summary: '多\n行' }, { hairNow: 5 }, { analysis: '旧字段' },
    { look: null }, { look: {} }, { look: { ...SAMPLE_CARDS[0].look, shoes: ['tee', 'white'] } },
  ]) {
    assert.throws(() => validateSheet(sheet, b));
    assert.equal(load({ ...start(booking()), sheet }).recovered, true);
  }
});

test('all occasions and genders use the shared photo, its copy and colors, including both unspecified choices', () => {
  const seen = new Set();
  for (const { id } of OCCASIONS) for (const gender of ['', ...GENDERS]) {
    const b = brief({ occasion: id, gender, services: PLANS[2].services, note: '逛街' });
    const source = ({ wedding: 'commute', interview: 'commute', other: 'daily' })[id] || id;
    const photos = samplePhotos(b);
    assert.deepEqual(photos.map(p => p.gender), gender === '男' ? ['m'] : gender === '女' ? ['f'] : ['f', 'm']);
    for (const photo of photos) {
      assert.equal(photo.occasion, source);
      seen.add(photo.id);
      const sheet = exampleSheet(b, photo.id);
      validateSheet(sheet, b, true);
      assert.equal(matchingPhoto(b, sheet.look), photo);
      assert.equal(sheet.summary, whyForYou(b, sheet.look, photo));
      const wornExtras = new Set(photo.items);
      assert.ok(sheet.extras && sheet.extras.length <= CARD_LINE_MAX);
      for (const item of sheet.extras.split('、')) assert.ok(wornExtras.has(item), photo.id + ': accessories describe items actually worn');
      for (const line of photo.lines) assert.ok(sheet.detail.includes(line), photo.id + ': every wearing tip is kept');
      assert.doesNotMatch(sheet.extras, /裤脚|袖口|衬衫领|烫线/);
      const order = transition({ ...start(booking({ brief: b })), sheet }, 'end', 'stylist', 3);
      const html = renderSheet(load(order).state.orders[0], 'customer');
      assert.ok(html.includes('data-photo="' + photo.id + '"'));
      assert.ok(html.includes(photo.title) && html.includes(photo.items.join('、')));
      assert.match(html, /AI 示意图/);
      let art;
      bindPhoto({
        dataset: { photo: photo.id },
        querySelector: key => key === 'img' ? { addEventListener() {} }
          : { insertAdjacentHTML: (_, markup) => { art = markup; } },
      });
      assert.ok(art.includes(photo.src));
      assert.equal(art.match(/<li /g).length, 3);
      for (const color of photo.colors) {
        assert.ok(art.includes('background:' + color.hex));
        assert.ok(art.includes('>' + color.label + '</li>'));
      }
      assert.equal(html.includes('借用'), id !== source);
      if (id === 'wedding') assert.doesNotMatch(html, /吊带长裙/);
      sheet.look.shoes[1] = 'red';
      assert.ok(!matchingPhoto(b, sheet.look));
      assert.equal(matchingPhoto(b, exampleSheet(b, photo.id).look), photo);
      const copy = outfitCopy(b, sheet.look);
      assert.match(copy.extras, /正红/);
      validateSheet({ ...sheet, ...copy }, b, true);
      const changed = renderSheet({ ...order, sheet: { ...sheet, ...copy } }, 'customer');
      assert.match(changed, /<svg class="outfit-art"/);
      assert.doesNotMatch(changed, /data-photo=|AI 示意图/);
    }
  }
  assert.equal(seen.size, OUTFIT_PHOTOS.length);
});

test('all ten photo cards keep one name per accessory, and edited looks use library names', () => {
  const expected = {
    'daily-f': '米白帆布鞋、原色帆布托特包', 'daily-m': '白色低帮鞋、橄榄绿月牙胸包',
    'commute-f': '黑色乐福鞋、黑色托特包', 'commute-m': '黑色系带皮鞋、黑色公文托特包',
    'travel-f': '棕色雪地靴、棕色斜挎包、雾蓝针织帽', 'travel-m': '棕色系带户外靴、深灰双肩包、灰色针织帽',
    'newyear-f': '深棕短靴、梅子色手提包', 'newyear-m': '棕色系带短靴、深咖邮差包',
    'date-f': '棕色平底鞋、棕色腋下包', 'date-m': '藏蓝帆布鞋、黑色竖款斜挎包',
  };
  assert.equal(Object.keys(expected).length, OUTFIT_PHOTOS.length);
  for (const photo of OUTFIT_PHOTOS) {
    const b = brief({ occasion: photo.occasion, gender: photo.gender === 'm' ? '男' : '女' });
    const sheet = exampleSheet(b, photo.id);
    assert.equal(sheet.extras, expected[photo.id], photo.id);
    for (const name of sheet.extras.split('、')) assert.ok(photo.items.includes(name), photo.id + ': photo name');
    const ended = transition({ ...start(booking({ brief: b })), sheet }, 'end', 'stylist', 3);
    const html = renderSheet(ended, 'customer');
    assert.ok(html.includes(sheet.extras));
    for (const item of lookItems(sheet.look).filter(item => ['shoes', 'bag', 'hat', 'accessory'].includes(item.slot))) {
      if (!photo.items.includes(item.text)) assert.ok(!html.includes(item.text), photo.id + ': conflicting library alias ' + item.text);
    }
    const changed = structuredClone(sheet.look);
    changed.shoes = ['runner', 'red'];
    assert.equal(matchingPhoto(b, changed), undefined);
    assert.match(outfitCopy(b, changed).extras, /正红运动鞋/);
    assert.doesNotMatch(outfitCopy(b, changed).extras, /雪地靴|帆布鞋|低帮鞋/);
  }
});

test('customer sees only released cards including complaints after delivery and completion', () => {
  const active = start(booking());
  active.sheet = exampleSheet(active.brief);
  assert.equal(renderSheet(active, 'customer'), '');
  assert.equal(renderSheet(complain(active, 'customer', REPORT_REASONS[0], '需要核实', 3), 'customer'), '');
  const ended = finish(active);
  const completed = transition(ended, 'confirm', 'customer', 4);
  for (const source of [ended, completed]) {
    const complaint = complain(source, 'customer', REPORT_REASONS[0], '需要核实', 5);
    const resolved = adjudicate(complaint, 'none', 0, '已核实', 'admin', 6);
    for (const order of [source, complaint, resolved]) {
      assert.equal(load(order).recovered, false);
      const html = renderSheet(order, 'customer');
      assert.ok(html.includes(order.sheet.summary));
      assert.doesNotMatch(html, /<details[^>]* open/);
      assert.equal(renderSheet(order, 'admin'), '');
    }
  }
});

test('legacy orders keep v3 storage, normal booking rules and a card-free lifecycle', () => {
  assert.equal(STORAGE_KEY, 'style-companion-v3');
  assert.equal(freshState().version, 3);
  const old = { ...booking(), note: '通勤装' };
  delete old.brief;
  const active = start(old);
  const done = transition(transition(active, 'end', 'stylist', 3), 'confirm', 'customer', 4);
  for (const order of [old, active, done]) {
    assert.equal(load(order).recovered, false);
    const html = orderCard({ role: 'stylist', state: freshState() }, order);
    assert.match(html, /通勤装/);
    assert.doesNotMatch(html, /sheet-form|brief-summary/);
  }
});

test('old demo profiles refresh before validation and merge without masking real account conflicts', () => {
  const base = freshState();
  base.orders.push(booking());
  for (const person of base.stylists) {
    Object.assign(person, { bio: '原简介', styles: '旧风格', scene: '旧场景', sceneIds: ['old'], budget: '', sampleReview: '' });
  }
  const local = structuredClone(base);
  Object.assign(local.stylists[0], { status: 'suspended', suspensionReason: '暂停测试' });
  const latest = loadStateInfo(JSON.stringify(base));
  assert.equal(latest.recovered, false);
  assert.deepEqual(latest.state.stylists, freshState().stylists);
  const merged = mergeStates(base, local, latest.state);
  assert.equal(merged.stylists[0].status, 'suspended');
  assert.equal(merged.stylists[0].suspensionReason, '暂停测试');
  assert.equal(merged.orders.length, 1);
  assert.ok(validState(merged));
  assert.equal(base.stylists[0].bio, '原简介');
  latest.state.stylists[0].status = 'pending';
  assert.throws(() => mergeStates(base, local, latest.state), /另一个标签页/);
});

test('single-tab fallback checks raw data immediately before every write', () => {
  const storage = { value: null, getItem() { return this.value; }, setItem(key, value) { this.value = value; } };
  writeSingleTab(storage, STORAGE_KEY, null, 'first');
  writeSingleTab(storage, STORAGE_KEY, 'first', 'second');
  storage.value = 'remote';
  assert.throws(() => writeSingleTab(storage, STORAGE_KEY, 'second', 'overwrite'), /刷新/);
  assert.equal(storage.value, 'remote');
});

test('v3 wire data keeps a newyear order but uses only scene ids understood by old tabs', async () => {
  const { serializeState } = await import('./store.mjs');
  const state = freshState();
  state.orders.push(booking({ brief: brief({ occasion: 'newyear' }) }));
  const raw = serializeState(state);
  const legacy = JSON.parse(raw);
  for (const person of legacy.stylists) {
    assert.ok(person.sceneIds.length && person.sceneIds.every(id => ['commute', 'travel', 'weekend', 'date'].includes(id)));
  }
  assert.equal(legacy.orders[0].brief.occasion, 'newyear');
  assert.ok(state.stylists.some(person => person.sceneIds.includes('newyear')));
  assert.deepEqual(loadStateInfo(raw).state, state);
});

test('order and application ids also work on local HTTP without randomUUID', async () => {
  const { newId } = await import('./rules.mjs');
  const fallback = { getRandomValues: array => array.fill(255) };
  assert.match(newId(fallback), /^ffffffff-ffff-4fff-bfff-ffffffffffff$/);
  assert.equal(newId({ randomUUID: () => 'native' }), 'native');
});

test('lost selection stays empty across refreshes instead of silently scheduling another time', async () => {
  const { updateSlots } = await import('./detail.mjs?v=5');
  const slots = [10, 14, 19].map(value => ({ value: String(value), checked: value === 19 }));
  const person = freshState().stylists[0];
  const state = { requested: '19', picked: 'true' };
  const update = (hours, orders = []) => updateSlots(slots, state, person, orders, '2099-01-01', hours, 0);
  assert.equal(update(2).selected.value, '19');
  assert.match(update(3).reason, /19:00.*重选.*3/);
  assert.equal(slots.some(slot => slot.checked), false);
  assert.equal(update(2).selected, undefined);
  state.requested = '14';
  slots[1].checked = true;
  assert.match(update(2, [booking({ start: 14 })]).reason, /14:00.*重选/);
  delete state.picked;
  delete state.reselect;
  const passive = update(2, [booking({ start: 14 })]).reason;
  assert.match(passive, /14:00 这天约不了，请选一个/);
  assert.doesNotMatch(passive, /重选|失效/);
  assert.equal(slots.some(slot => slot.checked), false);
});

test('book requires brief, ignores unrecognized top-level client data and checks combined free text', () => {
  assert.throws(() => booking({ brief: undefined, note: '通勤' }));
  assert.ok(!Object.hasOwn(booking({ height: 166 }), 'height'));
  assert.equal(load({ ...booking(), height: 166 }).recovered, true);
  assert.throws(() => validateBrief(brief({ size: '138 0013', avoid: '8000' })));
  assert.throws(() => validateBrief(brief({ size: '微信', avoid: 'abc12345' })));
  validateBrief(brief({ size: '衣'.repeat(500), avoid: '甲'.repeat(500), note: '乙'.repeat(500) }));
});

test('readBrief reads all selections, trims text and preserves decimal weight', async () => {
  const { readBrief } = await import('./brief.mjs');
  const expected = brief({ note: '五天', services: ['outfit', 'hair'], styles: ['简约', '复古'] });
  const data = new FormData();
  for (const [key, value] of Object.entries(expected)) {
    for (const entry of [].concat(value)) data.append(key, String(entry));
  }
  const elements = { namedItem: key => ({ value: ' ' + data.get(key) + ' ' }) };
  const original = globalThis.FormData;
  try {
    globalThis.FormData = class { constructor() { return data; } };
    assert.deepEqual(readBrief({ elements }), expected);
  } finally {
    globalThis.FormData = original;
  }
});

test('selecting each plan updates hours and services, then recalculates the current price', async () => {
  const { applyPlan, bookingTotal } = await import('./detail.mjs?v=5');
  const hours = new EventTarget();
  const services = SERVICES.map(service => Object.assign(new EventTarget(), { value: service.id }));
  const form = { dataset: {}, elements: { hours }, querySelectorAll: () => services };
  let changes = 0;
  hours.addEventListener('change', () => changes++);
  for (const plan of PLANS) {
    applyPlan(form, plan);
    assert.equal(hours.value, plan.hours);
    assert.deepEqual(services.filter(item => item.checked).map(item => item.value), plan.services);
    const config = { hourlyCents: 21000, stylistCents: 5000 };
    assert.equal(bookingTotal(hours.value, plan.services, config).amount, '合计 ¥' + plan.hours * 210 + '.00');
    assert.equal(bookingTotal(hours.value, plan.services, config).durationLabel, plan.title + ' · ' + plan.hours + ' 小时');
    assert.equal(bookingTotal(5, plan.services, config).durationLabel, '自选服务 · 5 小时');
  }
  assert.equal(changes, PLANS.length);
  form.dataset.extras = 'hair';
  applyPlan(form, PLANS[0]);
  assert.deepEqual(services.filter(item => item.checked).map(item => item.value), ['hair', 'outfit']);
});

test('sticky payment waits until the slot section clears the fixed bar', async () => {
  const { stickyReady } = await import('./detail.mjs?v=5');
  assert.equal(stickyReady(804, 1700, 812, 70), false);
  assert.equal(stickyReady(735, 1700, 812, 70), false);
  assert.equal(stickyReady(698, 1700, 812, 70), true);
  assert.equal(stickyReady(-230, 460, 812, 70), true);
  assert.equal(stickyReady(-900, -10, 812, 70), false);
});

test('the no-lock app refuses stale saves both before work and immediately before writing', async () => {
  const nodes = {};
  const node = selector => nodes[selector] ??= {
    querySelectorAll: () => [], insertAdjacentHTML() {}, style: { removeProperty() {} },
    getBoundingClientRect: () => ({ bottom: 0 }),
  };
  let raw = null;
  let reads = 0;
  let changeAt = Infinity;
  let writes = 0;
  const mocks = {
    navigator: {}, history: { state: { scNavId: 1 } }, location: { hash: '#orders' },
    setInterval() {}, window: { addEventListener() {}, scrollY: 0 },
    document: { querySelector: node, getElementById: () => null, querySelectorAll: () => [], addEventListener() {}, body: { dataset: {} } },
    localStorage: {
      getItem() {
        if (++reads === changeAt) raw = JSON.stringify({ ...freshState(), clockOffset: 123 });
        return raw;
      },
      setItem(key, value) { writes++; raw = value; },
    },
  };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  try {
    for (const [name, value] of Object.entries(mocks)) Object.defineProperty(globalThis, name, { value, configurable: true });
    await import('./silk-entry.mjs?v=5');
    for (const offset of [1, 5]) {
      raw = null;
      changeAt = reads + offset;
      await node('#reset').onclick();
      assert.equal(writes, 0);
      assert.equal(JSON.parse(raw).clockOffset, 123);
      assert.match(node('#notice').textContent, /刷新/);
    }
    raw = null;
    changeAt = Infinity;
    await node('#reset').onclick();
    assert.equal(writes, 1);
    assert.ok(JSON.parse(raw).stylists.every(person => person.sceneIds.every(id =>
      ['commute', 'travel', 'weekend', 'date'].includes(id))));
  } finally {
    for (const name of Object.keys(mocks)) {
      if (originals[name]) Object.defineProperty(globalThis, name, originals[name]);
      else delete globalThis[name];
    }
  }
});

test('daily cardigan and jeans remain when changing one shoe color, and manual text is escaped', () => {
  const b = brief({ occasion: 'daily' });
  const sheet = exampleSheet(b);
  assert.deepEqual(sheet.look.outer, ['cardigan', 'olive']);
  assert.deepEqual(sheet.look.bottom, ['jeans', 'sky']);
  assert.doesNotMatch(JSON.stringify(sheet), /帽子|羽绒服/);
  sheet.look.shoes[1] = 'red';
  sheet.summary = '<script>';
  const html = renderSheet({ brief: b, sheet, endedAt: 3 }, 'customer');
  assert.match(html, /开衫.*牛仔裤.*正红板鞋/);
  assert.doesNotMatch(html, /<script>|羽绒服/);
  assert.match(renderSheet({ brief: brief({ services: ['analysis'] }), sheet: { summary: '旧的一句话' }, endedAt: 1 }, 'customer'), /为什么适合你<\/small> 旧的一句话/);
});

test('legacy end without a delivered card keeps both orders, including after confirmation and adjudication', () => {
  const other = { ...booking({ start: 15 }), id: 'unrelated' };
  const active = start(booking());
  for (const sheet of [undefined, { summary: '未交付的草稿' }]) {
    assert.throws(() => transition({ ...active, sheet }, 'end', 'stylist', 3), /请补全/);
    const ended = { ...active, sheet, status: '待确认', endedAt: 3 };
    const confirmed = transition(ended, 'confirm', 'customer', 4);
    const disputed = complain(confirmed, 'customer', REPORT_REASONS[0], '待核实', 5);
    for (const order of [ended, confirmed, disputed, adjudicate(disputed, 'partial', 500, '已核实', 'admin', 6)]) {
      const result = loadStateInfo(JSON.stringify({ ...freshState(), orders: [order, other] }));
      assert.equal(result.recovered, false);
      assert.deepEqual(result.state.orders[1], other);
      for (const role of ['customer', 'stylist']) {
        const html = renderSheet(result.state.orders[0], role);
        assert.match(html, /未填写形象卡片/);
        assert.doesNotMatch(html, /未交付的草稿/);
      }
    }
  }
});

test('cross-field checks detect contact and address only, without inventing blocked phrases', () => {
  validateBrief(brief({ avoid: '不喜欢太大的包', note: '夜里去看演唱会' }));
  validateBrief(brief({ avoid: '不要双肩包', note: '养了狗，要耐脏' }));
  assert.throws(() => validateBrief(brief({ avoid: '包夜' })), /违禁/);
  assert.throws(() => validateBrief(brief({ avoid: '我住天河路', note: '18号' })), /住址/);
});

test('booking click and default both survive a draft restore, report a taken slot and clear on a free date', async () => {
  const { detail } = await import('./detail.mjs?v=5');
  const { trackDrafts, captureDrafts, restoreDrafts } = await import('./drafts.mjs');
  const state = freshState();
  const date = '2099-01-01';
  const ctx = { state, now: () => 0 };
  const root = { querySelectorAll: () => [form], contains: node => node === form };
  let form;
  let nodes;
  let scrollTarget;
  const originalDocument = globalThis.document;
  const originalWindow = globalThis.window;
  function mount() {
    const slots = ['10', '14'].map(value => ({ name: 'start', value, checked: false, focus() {} }));
    const elements = [...slots];
    for (const [name, value] of Object.entries({ hours: '1', date, occasion: 'daily', note: '', plan: 'single', height: '', weight: '', mall: '正佳广场', meet: '一楼服务台', adult: 'on' })) {
      elements[name] = Object.assign(new EventTarget(), { name, value });
      elements.push(elements[name]);
    }
    elements.adult.checked = true;
    elements.namedItem = key => elements[key];
    form = Object.assign(new EventTarget(), {
      id: 'booking', elements, dataset: {}, closest: () => null, getBoundingClientRect: () => ({ bottom: 1500 }),
      querySelectorAll: selector => selector === '[name=start]' ? slots : selector === '[name=services]' ? [{ value: 'outfit', checked: true, setCustomValidity() {} }] : [],
      querySelector: () => null,
    });
    const listeners = {};
    nodes = {
      '#booking': form,
      '#slots': {
        getBoundingClientRect: () => ({ top: scrollTarget ? 180 : 580 }),
        addEventListener: (type, fn) => { listeners[type] = fn; },
        scrollIntoView() { scrollTarget = this; }, querySelector: () => slots[0],
      },
      '#plans': { getBoundingClientRect: () => ({ top: -400, bottom: 0 }) },
      '#pay': { getBoundingClientRect: () => ({ top: 1510 }), textContent: '模拟支付并预约' },
      '#sticky-pay': { type: 'button', setAttribute() {} },
      '#sticky-booking-bar': { offsetHeight: 70, contains: () => false, classList: { toggle() {} }, setAttribute() {} },
    };
    detail(ctx, 's1');
    trackDrafts(root);
    return { slots, listeners };
  }
  try {
    globalThis.document = { querySelector: key => nodes[key] ??= { style: {} }, getElementById: () => form };
    globalThis.window = { innerWidth: 390, innerHeight: 664, scrollTo() {}, addEventListener(type, fn) { this[type] = fn; } };
    for (const requested of ['10', '14']) {
      state.orders = [];
      scrollTarget = null;
      const { slots, listeners } = mount();
      if (requested === '14') {
        slots[1].checked = true;
        listeners.click({ target: slots[1] });
      }
      const draft = captureDrafts(root);
      assert.equal(draft.forms[0].requested, requested);
      state.orders = [booking({ start: Number(requested) })];
      const restored = mount();
      restoreDrafts(root, draft);
      assert.equal(form.dataset.requested, requested);
      assert.ok(restored.slots.every(slot => !slot.checked));
      assert.match(nodes['#slot-problem'].textContent, new RegExp(requested + ':00.*' + (requested === '14' ? '重选' : '这天约不了')));
      assert.equal(nodes['#pay'].textContent, '还差：选开始时间');
      form.elements.date.value = '2099-01-02';
      form.elements.date.onchange();
      assert.equal(nodes['#slot-problem'].textContent, '');
      assert.equal(nodes['#pay'].textContent, '模拟支付并预约');
      nodes['#sticky-pay'].onclick({ preventDefault() {} });
      assert.equal(scrollTarget, nodes['#slots']);
      window.scroll();
      assert.equal(nodes['#sticky-pay'].type, 'submit');
    }
  } finally {
    globalThis.document = originalDocument;
    globalThis.window = originalWindow;
  }
});
