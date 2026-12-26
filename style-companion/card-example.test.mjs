import test from 'node:test';
import assert from 'node:assert/strict';
import { whyForYou, exampleConclusions, photoPurpose } from './card-example.mjs';
import { exampleSheet, exampleImagePlan, conclusionsFor, matchingPhoto, outfitCopy, outfitPhotos, photoLook, renderSheet, validateImagePlan, validateSheet } from './brief.mjs';
import { lookColors } from './outfit-library.mjs';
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
    // 没分男女款时不配照片，颜色看单品。
    assert.equal(photos.every(Boolean), ['女', '男'].includes(gender), id + gender);
    const real = photos.map((photo, index) => (photo?.colors || lookColors([sheet.look, plan.secondLook][index])).map(color => color.label));
    const colors = plan.colors.split('、');
    assert.ok(colors.every(color => real.flat().includes(color)), id + gender + plan.colors);
    assert.ok(real.every(set => set.some(color => colors.includes(color))), id + gender + '两套都要有颜色');
    assert.equal(plan.cut.split('；').length, 2, id + gender + plan.cut);
  }
});

test('a customer who gave no men or women style never gets one guessed for them', () => {
  for (const { id } of OCCASIONS) for (const gender of ['', '其他']) for (const note of ['', '热天旅行。']) {
    const b = brief({ occasion: id, gender, note: id === 'other' ? note || '去听音乐会' : note });
    const sheet = exampleSheet(b);
    const plan = exampleImagePlan(b, sheet.look);
    for (const look of [sheet.look, plan.secondLook]) {
      assert.equal(matchingPhoto(b, look), undefined, id + gender);
      assert.ok(!look.dress && look.bottom[0] !== 'aline' && look.top[0] !== 'blouse', id + gender);
    }
    assert.notDeepEqual(sheet.look, plan.secondLook, id + gender);
    assert.equal(sheet.hairNow, '见面看过脸型，再定发型');
    assert.ok([sheet.summary, sheet.extras, plan.secondSummary, plan.colors, plan.cut].every(line => line && line.length <= CARD_LINE_MAX), id + gender);
    // 搭配师自己点了男款照片，第二套和发型跟着这张走。
    const man = outfitPhotos(b).find(photo => photo.gender === 'm');
    assert.equal(matchingPhoto(b, exampleImagePlan(b, photoLook(man)).secondLook).gender, 'm');
    assert.equal(exampleSheet(b, man.id).hairNow, '两侧和后颈修干净');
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

test('the reason uses the goals and the avoid box only when the look answers them', () => {
  assert.match(why('daily-f', { avoid: '高跟鞋' }), /^不穿高跟.*平底的帆布鞋/);
  assert.equal(why('date-f', { avoid: ' 高跟鞋 ' }), '不穿高跟，选了平底鞋');
  assert.match(why('commute-m', { goals: ['显高', '更正式'] }), /^想正式点，用西装撑起正式感/);
  // 没填过、这套对不上，或“不想要”里写的不只是这三个字，就只说场合和衣服。
  for (const [id, patch] of [
    ['daily-f', {}], ['commute-m', { avoid: '高跟鞋' }], ['date-f', { goals: ['更正式'] }],
    ['daily-f', { avoid: '不介意高跟鞋' }], ['daily-f', { avoid: '除了高跟鞋都行' }], ['daily-f', { avoid: '高跟鞋？' }],
  ]) assert.equal(why(id, patch), why(id), id + JSON.stringify(patch));
});

test('a photo borrowed from another occasion is described by its clothes only', () => {
  const places = /^(平时|上班|旅行|过年|约会|面试|参加婚礼|这次)穿/;
  for (const { id: occasion } of OCCASIONS) for (const gender of ['女', '男', '']) for (const note of ['', '热天旅行。']) {
    const b = brief({ occasion, gender, note });
    for (const photo of outfitPhotos(b)) {
      const line = exampleSheet(b, photo.id).summary;
      assert.ok(line.length <= CARD_LINE_MAX, line);
      assert.equal(places.test(line), photo.occasion === occasion, occasion + photo.id + line);
    }
  }
  const wedding = brief({ occasion: 'wedding', gender: '男' });
  assert.equal(exampleSheet(wedding, 'travel-m').summary, '里面一身黑，外面短羽绒，利落又挡风');
  assert.equal(exampleSheet({ ...wedding, goals: ['更正式'] }, 'commute-m').summary, '想正式点，用西装撑起正式感');
  // 第一套、第二套说到这套西装时口径一致，不限定“见客户”。
  assert.match(photoPurpose({ id: 'commute-m' }), /见人稳重不呆板/);
  assert.match(why('commute-m'), /见人稳重不呆板/);
});

test('the warm travel choice selects matching summer photos, reasons and wearing tips for both genders', () => {
  for (const [gender, suffix, item, tip] of [['女', 'f', '阔腿裤', '裤脚'], ['男', 'm', '短裤', '坐下']]) {
    const b = brief({ gender, occasion: 'travel', note: '热天旅行。要走一整天' });
    const sheet = exampleSheet(b);
    const plan = exampleImagePlan(b, sheet.look);
    const photo = matchingPhoto(b, sheet.look);
    assert.equal(photo.id, 'travel-' + suffix + '-warm');
    assert.ok(photo.title.includes(item) && plan.cut.includes(item));
    assert.ok(sheet.summary.includes('短袖') && sheet.detail.includes(tip));
    assert.match(outfitCopy(b, sheet.look, true).summary, /^热天/);
    assert.ok(sheet.extras.split('、').every(name => photo.items.includes(name)));
    validateSheet(sheet, b, true);
    validateImagePlan(plan, { hours: 3, brief: b, sheet });
    const html = renderSheet({ hours: 3, brief: b, sheet, imagePlan: plan, endedAt: 1 }, 'customer');
    assert.ok(html.includes(photo.src) && html.includes(sheet.summary) && html.includes(sheet.detail));
    assert.doesNotMatch(html, /羽绒|雪地靴|保暖|针织帽/);
    for (const note of ['热天旅行', '热天旅行，想凉快', '热天旅行。酒店冷气足', '这次是热天旅行。希望凉快一点。', '那边天热']) {
      const warm = { ...b, note };
      assert.equal(matchingPhoto(warm, exampleSheet(warm).look).id, 'travel-' + suffix + '-warm', note);
    }
    for (const note of ['', '冷天旅行。', '冷天旅行', '冷天旅行。上次去的是热天', '上次热天去的，这次冷', '左肩容易滑']) {
      const cold = { ...b, note };
      assert.equal(matchingPhoto(cold, exampleSheet(cold).look).id, 'travel-' + suffix);
    }
  }
});

test('free-form notes do not change the example text', () => {
  const notes = [
    '要走一整天', '周五要见客户', '不想穿高跟鞋', '不介意穿高跟鞋', '那边很冷', '想正式一点', '想每天不重样', '回老家见长辈',
    '走两步路就到', '见客户是上周的事', '明天要见新客户，这是室友的原话，我在家休息', '要见新客户，纯属转述',
    '小王说，要见家里长辈，我去爬山', '室友说，要走一整天，我在家休息', '高跟鞋', '更正式',
  ];
  for (const { id: occasion } of OCCASIONS) for (const patch of [{}, { goals: ['更正式'] }, { avoid: '高跟鞋' }]) {
    const all = note => {
      const b = brief({ occasion, gender: '', ...patch, note });
      return outfitPhotos(b).map(photoLook).map(look => [exampleSheet(b, matchingPhoto(b, look).id), exampleImagePlan(b, look), outfitCopy(b, look), outfitCopy(b, look, true)]);
    };
    const plain = all('');
    for (const note of notes) assert.deepEqual(all(note), plain, note);
  }
});

test('every reason fits one line, and the second look does not repeat what the customer asked for', () => {
  for (const photo of OUTFIT_PHOTOS) for (const patch of [{}, { goals: ['更正式'] }, { avoid: '高跟鞋' }]) for (const { id } of OCCASIONS) {
    const text = why(photo.id, { occasion: id, ...patch });
    assert.ok(text.length <= CARD_LINE_MAX, text);
  }
  const b = brief({ avoid: '高跟鞋', occasion: 'daily' });
  const [first, second] = outfitPhotos(b).map(photoLook);
  assert.match(outfitCopy(b, first).summary, /不穿高跟/);
  assert.doesNotMatch(outfitCopy(b, second, true).summary, /不穿高跟/);
});

test('every photo used as a second outfit names its purpose, including everyday clothes after travel', () => {
  for (const photo of OUTFIT_PHOTOS) {
    const first = OUTFIT_PHOTOS.find(entry => entry.gender === photo.gender && entry.id !== photo.id);
    const b = brief({ occasion: first.occasion, gender: photo.gender === 'm' ? '男' : '女' });
    const plan = exampleImagePlan(b, photoLook(first), photoLook(photo));
    const purpose = plan.secondSummary;
    assert.ok(purpose.length <= CARD_LINE_MAX, photo.id + ': fits the saved card field');
    const use = { daily: /平时.*穿/, commute: /上班.*穿/, travel: /冷天.*穿/, newyear: /过年.*穿/, date: /约会.*穿/ }[photo.occasion];
    assert.match(purpose, use, photo.id);
    assert.equal(purpose, outfitCopy(b, photoLook(photo), true).summary);
    assert.ok(!purpose.includes('客户备注'));
  }
  const b = brief({ occasion: 'travel', gender: '女' });
  const daily = OUTFIT_PHOTOS.find(photo => photo.id === 'daily-f');
  assert.equal(outfitCopy(b, photoLook(daily), true).summary, '回来后平时穿，热了可以脱开衫。');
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
  assert.match(desk, /暂存仅自己可见，点“保存并结束”后发给客户。<\/p><div class="actions"><button data-action="end">保存并结束<\/button>/);
  assert.doesNotMatch(show('customer'), /暂存|保存并结束/);
  assert.match(show('stylist', { brief: undefined }), /data-action="end">结束服务</, '没有卡片的旧单不提保存');
  assert.match(show('stylist', { status: '待接单' }), /<button data-action="accept">接单<.*class="quiet reject" data-action="reject">/);
});

test('an old one-line summary is still shown as written', () => {
  const b = brief({ services: ['analysis'], occasion: 'daily' });
  assert.match(renderSheet({ brief: b, hours: 2, sheet: { summary: '以前写的话。' }, endedAt: 1 }, 'customer'), /为什么适合你<\/small> 以前写的话。/);
});
