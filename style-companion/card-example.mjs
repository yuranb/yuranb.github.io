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

// 客户的话只认下面这几种说法，而且要整个小句都对得上。读错比不提更糟，所以拿不准就当没看到。
// 小句前面只能有“我”、时间和去哪；要做的事得有“要、会、想”这类字，免得把以前的事当成这次的。
const WHEN = '(?:我们?|这次|那天|当天|到时候?|平时|每天|经常|常|今天|明天|后天|(?:这|下)?(?:周|星期|礼拜)[一二三四五六日天末]|上午|中午|下午|晚上|过年|回老家|出差|还|也|都|就|去)*';
const WANT = '(?:会|需要|需|要|得|想要|想|希望|打算|准备)';
const clause = (...cores) => new RegExp('^' + WHEN + '(?:' + cores.join('|') + ')$');
const wanted = (...cores) => clause(WANT + WHEN + '(?:' + cores.join('|') + ')');
const bit = '(?:一点|点|一些|些)';
const SAID = {
  mix: [clause('不重样'), wanted('不重样', '能?(?:换着穿|换着搭|反复穿|多穿几次)')],
  heels: [clause('(?:不想|不能|不要|不喜欢|不爱)穿高跟鞋?', '穿不了高跟鞋?', '不要高跟鞋?')],
  walk: [wanted('(?:走|逛|站)(?:一整?|整)天(?:的?路)?', '走(?:很多|好多|不少|很久的?|很长的?)路', '多走路', '久站', '暴走')],
  warm: [clause('怕冷', '(?:那边|那里|当地|外面)?(?:天气?)?会?(?:(?:很|好|特别|非常|挺|比较)冷|太冷了?)', '(?:那边|那里|当地|外面)?会?(?:下雪|零下(?:[0-9一二三四五六七八九十]+度)?)', '注意保暖'), wanted('保暖' + bit + '?')],
  client: [wanted('见(?:重要|新|大)?客户')],
  elders: [wanted('见(?:家里)?长辈')],
  formal: [clause('更?正式一点'), wanted('(?:穿得?|显得|看起来)?(?:更|比较)?正式' + bit)],
};
const NO_HEELS = /^(?:(?:不要|不想要|不想穿|不穿|不能穿|别穿)?高跟鞋?|穿高跟鞋?)$/;

// 备注里只要有一处像否定、提问、过去的事、有条件，或说的是别人，整条都不用。
const NEGATED = /[不没无未别勿莫甭否免]/;
const UNSURE = /[?？吗呢吧么嘛]|还是|或|哪|几点|多少|上周|上次|上个|上回|去年|昨|前天|前几|前阵|以前|之前|从前|过去|曾|刚|已经?|当时|那时|原来|本来|过(?!年|节)|了|取消|改|有变|推迟|除|如果|要是|万一|假如|的话|可能|也许|大概|好像|随便|都行|可以|也行|无所谓|介意|反正|但|可是|只是|其实|开玩笑|才怪|[他她它]|别人|人家|妈|爸|老公|老婆|先生|太太|对象|男友|女友|朋友|闺蜜|同事|老板|孩子|宝宝|娃|姐|妹|哥|弟|爷|奶/;

const parts = text => String(text || '').split(/([，。；！、,.;!\s…~～]+)/);

// 返回备注里明确说过的几件事；有一处拿不准就返回空的。
function readNote(note) {
  const said = new Set();
  const rest = parts(note).filter(part => {
    const found = Object.keys(SAID).filter(key => SAID[key].some(pattern => pattern.test(part)));
    found.forEach(key => said.add(key));
    return !found.length;
  }).join('').replace(/特别|分别/g, '');
  return NEGATED.test(rest) || UNSURE.test(rest) ? new Set() : said;
}

// “不想要”这一栏本来就是说不要什么，所以这里有“不”不算否定。
function avoidsHeels(avoid) {
  const text = String(avoid || '').replace(/以及|或者?|和/g, '、');
  return !UNSURE.test(text) && parts(text).some(part => NO_HEELS.test(part));
}

// 客户说过什么 → 这套里有没有对得上的。从上往下取第一条两头都有的。
const flatShoes = facts => facts.flat && '选了' + (facts.flat.startsWith('平底') ? '' : '平底的') + facts.flat;
const formal = facts => facts.formal && facts.formal + '够正式';
const NEEDS = [
  ['想换着穿', said => said.has('mix'), f => f.upper && f.lower && f.upper + '和' + f.lower + '能分开配'],
  ['不穿高跟', (said, b) => said.has('heels') || avoidsHeels(b.avoid), flatShoes],
  ['要多走路', said => said.has('walk'), flatShoes],
  ['要保暖', said => said.has('warm'), f => f.warm && '外面选了' + f.warm],
  ['要见客户', said => said.has('client'), formal],
  ['要见长辈', said => said.has('elders'), formal],
  // 点了“更正式”，备注又另有说法，就不替客户定。
  ['想正式点', (said, b) => said.has('formal') || (b.goals?.includes('更正式') && !/正式|随意/.test(b.note)), formal],
];

const PLACES = { daily: '平时', commute: '上班', other: '这次' };

export function whyForYou(brief, look, photo) {
  const facts = factsOf(look, photo);
  const said = readNote(brief.note);
  for (const [need, asked, answer] of NEEDS) {
    const reply = asked(said, brief) && answer(facts);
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
