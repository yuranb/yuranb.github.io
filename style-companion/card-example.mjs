// 一键示例的文字：为什么适合你、适合的颜色、适合的版型。
// 只说两种话：衣服上看得见的，和客户点选或填在专门一栏里的。对不上就不提，留给搭配师写。
import { CARD_LINE_MAX, OCCASIONS } from './service-content.mjs';
import { GARMENTS, lookColors } from './outfit-library.mjs';

// 照着照片写的。flat 是看得出的平底鞋；formal 是撑得起正式场合的那一件。
const PHOTO_FACTS = {
  'travel-f-warm': { flat: '帆布鞋', cut: '短袖衬衫配阔腿裤', why: '短袖配阔腿裤，走动时透风' },
  'travel-m-warm': { flat: '低帮鞋', cut: '短袖 T 恤配及膝短裤', why: '短袖配短裤凉快，斜挎包空出双手' },
  'daily-f': { flat: '帆布鞋', cut: '短开衫配直筒牛仔裤', why: '开衫随时穿脱，帆布鞋好走' },
  'daily-m': { flat: '低帮鞋', cut: '翻领短袖配直筒工装裤', why: '翻领显精神，胸包空出双手' },
  'commute-f': { flat: '乐福鞋', formal: '衬衫', cut: '合身衬衫配高腰 A 字裙', why: '浅蓝衬衫清爽，乐福鞋好走' },
  'commute-m': { formal: '西装', cut: '合肩西装配直筒西裤', why: '藏蓝西装配灰裤，见人稳重不呆板' },
  'travel-f': { flat: '雪地靴', cut: '长羽绒服配直筒裤', why: '长羽绒服挡风，斜挎包空出双手' },
  'travel-m': { flat: '户外靴', cut: '短羽绒服配宽松工装裤', why: '里面一身黑，外面短羽绒，利落又挡风' },
  'newyear-f': { cut: '短外套配百褶裙', why: '梅子色有年味，又不像大红抢眼' },
  'newyear-m': { formal: '衬衫领', cut: '毛衣配直筒长裤', why: '酒红有年味，衬衫领显精神' },
  'date-f': { flat: '平底鞋', cut: '短开衫配收腰长裙', why: '浅粉温柔，平底鞋好散步' },
  'date-m': { flat: '帆布鞋', cut: '短夹克配直筒裤', why: '夹克随意，白内搭显干净' },
};

const PHOTO_USES = {
  'travel-f-warm': '热天旅行穿，宽裤腿走动时透风。',
  'travel-m-warm': '热天出游穿，短袖配短裤凉快。',
  'daily-f': '平时出门穿，热了可以脱开衫。',
  'daily-m': '平时出门穿，胸包空出双手。',
  'commute-f': '上班穿，衬衫下摆收进裙腰。',
  'commute-m': '上班穿，藏蓝西装配灰裤，见人稳重不呆板。',
  'travel-f': '冷天旅行穿，长羽绒挡风，斜挎包解放双手。',
  'travel-m': '冷天出游穿，羽绒服和靴子保暖。',
  'newyear-f': '过年走亲戚穿，梅子色添点年味。',
  'newyear-m': '过年聚会穿，露一点白衬衫领。',
  'date-f': '约会散步穿，平底鞋走路方便。',
  'date-m': '约会出门穿，夹克可以敞开。',
};
export const photoPurpose = photo => PHOTO_USES[photo.id];

// 改过单品的搭配没有照片，从单品库里推。
function drawnFacts(look) {
  const name = slot => look[slot] && GARMENTS[slot].items[look[slot][0]];
  const is = (slot, ...ids) => ids.includes(look[slot]?.[0]) ? name(slot) : '';
  const [first, second, ...rest] = lookColors(look, Infinity).map(color => color.label);
  const outside = name('outer') || name('top');
  const cut = [outside, name('bottom') || name('dress')].filter(Boolean).join('配');
  return {
    flat: is('shoes', 'sneaker', 'runner', 'loafer', 'flats'),
    formal: is('outer', 'blazer') || is('top', 'shirt', 'blouse'), cut,
    why: rest.length > 1 ? cut : second ? first + '配' + second + '，颜色不杂' : '一身' + first + '，颜色不杂',
  };
}

const factsOf = (look, photo) => PHOTO_FACTS[photo?.id] || drawnFacts(look);

// 客户点选的，或在专门一栏里单独写的 → 这套里有没有对得上的。从上往下取第一条两头都有的。
// 备注不读：程序分不清是谁的事、哪一次的事。原文就在填写处旁边，由搭配师自己写进去。
const NEEDS = [
  ['不穿高跟', brief => brief.avoid?.trim() === '高跟鞋', ({ flat }) => flat && '选了' + (flat.startsWith('平底') ? '' : '平底的') + flat],
  ['想正式点', brief => brief.goals?.includes('更正式'), ({ formal }) => formal && '用' + formal + '撑起正式感'],
];

const PLACES = { daily: '平时', commute: '上班', other: '这次' };

export function whyForYou(brief, look, photo) {
  const facts = factsOf(look, photo);
  for (const [need, asked, answer] of NEEDS) {
    const reply = asked(brief) && answer(facts);
    if (reply) return need + '，' + reply;
  }
  // 借用别的场合的照片（卡片上会标“借用”），只说衣服，不说“参加婚礼穿，……短羽绒”。
  if (photo && photo.occasion !== brief.occasion) return facts.why;
  const place = PLACES[brief.occasion] || OCCASIONS.find(entry => entry.id === brief.occasion).label;
  return place + '穿，' + facts.why;
}

// 每套取两种主要颜色和一种版型，正好放进一行。
export function exampleConclusions(outfits) {
  const join = (values, mark) => {
    const kept = [...new Set(values)];
    while (kept.join(mark).length > CARD_LINE_MAX) kept.pop();
    return kept.join(mark);
  };
  return {
    colors: join(outfits.flatMap(({ look, photo }) => (photo ? photo.colors : lookColors(look)).slice(0, 2).map(color => color.label)), '、'),
    cut: join(outfits.map(({ look, photo }) => factsOf(look, photo).cut), '；'),
  };
}
