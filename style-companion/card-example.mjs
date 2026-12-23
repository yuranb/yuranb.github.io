// 一键示例的文字：为什么适合你、适合的颜色、适合的版型。
// 只说两种话：衣服上看得见的，和客户自己写过的。对不上就不提，留给搭配师写。
import { CARD_LINE_MAX, OCCASIONS } from './service-content.mjs';
import { GARMENTS, lookColors } from './outfit-library.mjs';

// 照着照片写的。upper 和 lower 是能分开穿的两件；flat 是看得出的平底鞋；formal 是撑得起正式场合的那一件。
const PHOTO_FACTS = {
  'daily-f': { upper: '开衫', lower: '牛仔裤', flat: '帆布鞋', cut: '短开衫配直筒牛仔裤', why: '开衫随时穿脱，帆布鞋好走' },
  'daily-m': { upper: '翻领短袖', lower: '工装裤', flat: '低帮鞋', cut: '翻领短袖配直筒工装裤', why: '翻领显精神，胸包空出双手' },
  'commute-f': { upper: '衬衫', lower: '半裙', flat: '乐福鞋', formal: '衬衫', cut: '衬衫配 A 字半裙', why: '衬衫利落，乐福鞋好走' },
  'commute-m': { upper: '西装', lower: '西裤', formal: '西装', cut: '合肩西装配直筒西裤', why: '西装配白衬衫，见人够正式' },
  'travel-f': { upper: '毛衣', lower: '长裤', flat: '雪地靴', warm: '长羽绒服', cut: '长羽绒服配直筒裤', why: '长羽绒服挡风，斜挎包空出双手' },
  'travel-m': { upper: '毛衣', lower: '工装裤', flat: '户外靴', warm: '羽绒服', cut: '短羽绒服配宽松工装裤', why: '高领加羽绒服，挡风又保暖' },
  'newyear-f': { upper: '毛衣', lower: '百褶裙', cut: '短外套配百褶裙', why: '梅子色有年味，又不像大红抢眼' },
  'newyear-m': { upper: '毛衣', lower: '长裤', formal: '衬衫领', cut: '毛衣配直筒长裤', why: '酒红有年味，衬衫领显精神' },
  'date-f': { upper: '开衫', lower: '吊带长裙', flat: '平底鞋', cut: '短开衫配收腰长裙', why: '浅粉温柔，平底鞋好散步' },
  'date-m': { upper: '夹克', lower: '长裤', flat: '帆布鞋', cut: '短夹克配直筒裤', why: '夹克随意，白内搭显干净' },
};

// 改过单品的搭配没有照片，从单品库里推。
function drawnFacts(look) {
  const name = slot => look[slot] && GARMENTS[slot].items[look[slot][0]];
  const is = (slot, ...ids) => ids.includes(look[slot]?.[0]) ? name(slot) : '';
  const upper = name('top') || name('outer');
  const lower = name('bottom') || name('dress');
  const [first, second, ...rest] = lookColors(look, Infinity).map(color => color.label);
  const outside = name('outer') || name('top');
  const cut = [outside, lower].filter(Boolean).join('配');
  return {
    upper, lower, flat: is('shoes', 'sneaker', 'runner', 'loafer', 'flats'), warm: is('outer', 'puffer'),
    formal: is('outer', 'blazer') || is('top', 'shirt', 'blouse'), cut,
    why: rest.length > 1 ? cut : second ? first + '配' + second + '，颜色不杂' : '一身' + first + '，颜色不杂',
  };
}

const factsOf = (look, photo) => PHOTO_FACTS[photo?.id] || drawnFacts(look);

// 说到了，而且同一小句里前后没有“不、别、没”这类否定。
const says = (text, pattern) => String(text || '').split(/[，。；！？、,.;!?\s]/).some(part => {
  const found = part.match(pattern);
  return found && !/还是/.test(part) && !/[不别没无免非]/.test(part.slice(0, found.index)) && !/^.{0,3}[不别没少]/.test(part.slice(found.index + found[0].length));
});

// 客户说过什么 → 这套里有没有对得上的。从上往下取第一条两头都有的。
const flatShoes = facts => facts.flat && '选了' + (facts.flat.startsWith('平底') ? '' : '平底的') + facts.flat;
const formal = facts => facts.formal && facts.formal + '够正式';
const NEEDS = [
  ['想换着穿', b => says(b.note, /[不别]重样|换着穿|换着搭|反复穿|多穿几次/), f => f.upper && f.lower && f.upper + '和' + f.lower + '能分开配'],
  ['不穿高跟', b => /高跟/.test(b.avoid) || /不[^，。；]{0,3}高跟/.test(b.note), flatShoes],
  ['要多走路', b => says(b.note, /走.{0,3}路|[走逛站](?:一整?|整)天|久站|暴走/), flatShoes],
  ['要保暖', b => says(b.note, /怕冷|很冷|好冷|太冷|下雪|零下|保暖/), f => f.warm && '外面选了' + f.warm],
  ['要见客户', b => says(b.note, /见客户/), formal],
  ['要见长辈', b => says(b.note, /见长辈/), formal],
  ['想正式点', b => says(b.note, /正式/) || b.goals?.includes('更正式'), formal],
];

const PLACES = { daily: '平时', commute: '上班', other: '这次' };

export function whyForYou(brief, look, photo) {
  const facts = factsOf(look, photo);
  for (const [need, asked, answer] of NEEDS) {
    const reply = asked(brief) && answer(facts);
    if (reply) return need + '，' + reply;
  }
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
