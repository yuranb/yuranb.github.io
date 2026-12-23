import test from 'node:test';
import assert from 'node:assert/strict';
import { whyForYou, exampleConclusions } from './card-example.mjs';
import { exampleSheet, exampleImagePlan, conclusionsFor, matchingPhoto, outfitCopy, outfitPhotos, photoLook, renderSheet, validateImagePlan, validateSheet } from './brief.mjs';
import { CARD_LINE_MAX, GENDERS, OCCASIONS, PLANS } from './service-content.mjs';
import { OUTFIT_PHOTOS } from './outfit-photos.mjs';
import { freshState } from './store.mjs';
import { orderCard } from './orders.mjs';

const brief = (patch = {}) => ({
  occasion: 'commute', services: PLANS[2].services, gender: '女', age: '', height: null, weight: null,
  size: '', styles: [], goals: [], avoid: '', budget: '', note: '', ...patch,
});
const why = (id, patch) => {
  const photo = OUTFIT_PHOTOS.find(entry => entry.id === id);
  return whyForYou(brief({ occasion: photo.occasion, ...patch }), photoLook(photo), photo);
};

test('for every occasion and gender the example colours are colours of the two chosen looks', () => {
  for (const { id } of OCCASIONS) for (const gender of ['', ...GENDERS]) {
    const b = brief({ occasion: id, gender, note: id === 'other' ? '去听音乐会' : '' });
    const sheet = exampleSheet(b);
    const plan = exampleImagePlan(b, sheet.look);
    validateSheet(sheet, b, true);
    validateImagePlan(plan, { hours: 3, brief: b, sheet });
    const photos = [sheet.look, plan.secondLook].map(look => matchingPhoto(b, look));
    const real = photos.map(photo => photo.colors.map(color => color.label));
    const colors = plan.colors.split('、');
    assert.ok(colors.every(color => real.flat().includes(color)), id + gender + plan.colors);
    assert.ok(real.every(set => set.some(color => colors.includes(color))), id + gender + '两套都要有颜色');
    assert.equal(plan.cut.split('；').length, 2, id + gender + plan.cut);
  }
});

test('any pair of photos gives conclusions that fit on one line and never names a garment from elsewhere', () => {
  const names = photo => photo.items.join('');
  for (const first of OUTFIT_PHOTOS) for (const second of OUTFIT_PHOTOS) {
    if (first === second || first.gender !== second.gender) continue;
    const { colors, cut } = exampleConclusions([first, second].map(photo => ({ photo, look: photoLook(photo) })));
    assert.ok(colors && colors.length <= CARD_LINE_MAX && cut && cut.length <= CARD_LINE_MAX, colors + cut);
    for (const word of ['裙', '西装', '羽绒', '衬衫']) {
      if (cut.includes(word)) assert.ok((names(first) + names(second)).includes(word), first.id + second.id + cut);
    }
  }
});

test('changing the look or one colour changes the conclusions with it', () => {
  const b = brief({ gender: '男' });
  const [first, second, third] = outfitPhotos(b).map(photoLook);
  const before = conclusionsFor(b, first, second);
  assert.notDeepEqual(conclusionsFor(b, first, third), before);
  const drawn = structuredClone(first);
  drawn.outer[1] = 'red';
  assert.match(conclusionsFor(b, drawn, second).colors, /正红/);
  assert.equal(exampleImagePlan(b, first, third).secondLook, third, '已经选好的第二套不换');
  assert.deepEqual(conclusionsFor(b, first, third), (({ colors, cut }) => ({ colors, cut }))(exampleImagePlan(b, first, third)));
});

test('the reason uses what the customer wrote only when the look answers it', () => {
  assert.match(why('daily-f', { note: '要走一整天' }), /^要多走路.*帆布鞋/);
  assert.match(why('daily-f', { avoid: '高跟鞋' }), /^不穿高跟.*帆布鞋/);
  assert.match(why('commute-m', { note: '周五要见客户' }), /^要见客户，西装够正式/);
  assert.match(why('travel-f', { note: '那边很冷' }), /^要保暖.*羽绒服/);
  assert.match(why('travel-f', { note: '想每天不重样' }), /^想换着穿/);
  assert.equal(why('date-f', { avoid: '高跟鞋' }), '不穿高跟，选了平底鞋');
  // 没说过，或这套对不上，就只说场合和衣服。
  for (const [id, patch] of [
    ['daily-f', {}], ['commute-f', { note: '不用见客户' }], ['daily-m', { note: '不想太正式' }],
    ['date-f', { note: '那边很冷' }], ['commute-m', { note: '要走一整天' }], ['commute-m', { note: '正式还是休闲都行' }],
  ]) assert.doesNotMatch(why(id, patch), /^(要|想|不穿)/, id + JSON.stringify(patch) + why(id, patch));
});

test('every reason fits one line, and the second look does not repeat the note', () => {
  const notes = ['', '要走一整天', '见客户', '见长辈', '很冷', '不重样', '正式一点'];
  for (const photo of OUTFIT_PHOTOS) for (const note of notes) for (const { id } of OCCASIONS) {
    const text = why(photo.id, { occasion: id, note: note || '逛街' });
    assert.ok(text.length <= CARD_LINE_MAX, text);
  }
  const b = brief({ note: '要走一整天', occasion: 'daily' });
  const [first, second] = outfitPhotos(b).map(photoLook);
  assert.match(outfitCopy(b, first).summary, /多走路/);
  assert.doesNotMatch(outfitCopy(b, second, true).summary, /多走路/);
});

test('the note sits next to the reason field, escaped and without body details', () => {
  const state = freshState();
  const order = {
    id: 'x', stylistId: 's1', status: '服务中', date: '2099-01-01', start: 10, hours: 3, mall: '天河城', endedAt: null, note: '', refund: 0,
    brief: brief({ note: '<b>走一整天</b>', goals: ['显高'], avoid: '高跟鞋', height: 163, size: '上衣 M' }),
    money: { paid: 60000, stylist: 45000, platform: 15000 }, settlement: { refund: 0, stylist: 45000, platform: 15000 },
    complaints: [], reviews: {},
  };
  const html = orderCard({ state, role: 'stylist' }, order);
  const asked = html.match(/<p class="sheet-asked">.*?<\/p>/)[0];
  assert.match(asked, /&lt;b&gt;走一整天&lt;\/b&gt;.*场合：.*想要：显高.*不想要：高跟鞋/);
  assert.doesNotMatch(asked, /163|上衣 M/);
  assert.match(html, /sheet-asked.*?<\/p><label class="image-sheet-row">为什么适合你 \*/);
});

test('the stylist is told when the customer sees the card, and declining looks apart from accepting', () => {
  const order = {
    id: 'x', stylistId: 's1', status: '服务中', date: '2099-01-01', start: 10, hours: 1, mall: '天河城', endedAt: null, note: '旧订单', refund: 0,
    brief: brief({ services: ['outfit'] }), money: { paid: 20000, stylist: 15000, platform: 5000 },
    settlement: { refund: 0, stylist: 15000, platform: 5000 }, complaints: [], reviews: {},
  };
  const show = (role, patch) => orderCard({ state: freshState(), role }, { ...order, ...patch });
  const desk = show('stylist');
  assert.match(desk, /暂存卡片<\/button>/);
  assert.match(desk, /结束后，客户就能看到。<\/p><div class="actions"><button data-action="end">保存并结束<\/button>/);
  assert.doesNotMatch(show('customer'), /暂存|保存并结束/);
  assert.match(show('stylist', { brief: undefined }), /data-action="end">结束服务</, '没有卡片的旧单不提保存');
  assert.match(show('stylist', { status: '待接单' }), /<button data-action="accept">接单<.*class="quiet reject" data-action="reject">/);
});

test('an old one-line summary is still shown as written', () => {
  const b = brief({ services: ['analysis'], occasion: 'daily' });
  assert.match(renderSheet({ brief: b, hours: 2, sheet: { summary: '以前写的话。' }, endedAt: 1 }, 'customer'), /为什么适合你<\/small> 以前写的话。/);
});
