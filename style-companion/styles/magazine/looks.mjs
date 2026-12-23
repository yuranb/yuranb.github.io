// 形象卡片的内容：照片和颜色取自共用的 outfit-photos.mjs，这里只写照片以外的短句。
// 规矩：每一句都对得上当前那张照片。照片里没有的，只能说“换成”“加一件”，不能说成已经有了。每行不超过 24 字。
import { OUTFIT_PHOTOS } from '../../outfit-photos.mjs';

export const CLIMATES = ['冷', '热'];
const byId = id => OUTFIT_PHOTOS.find(photo => photo.id === id);

// 场合 → 照片。没有专门照片的场合借用最合适的一张，并自己写穿法。
const PLAN = {
  daily: { title: '出门不用想', f: ['daily-f'], m: ['daily-m'] },
  commute: { title: '见客户也不慌', f: ['commute-f'], m: ['commute-m'] },
  cold: { title: '去冷的地方', f: ['travel-f'], m: ['travel-m'] },
  warm: { title: '天热，轻装就好',
    f: ['daily-f', '开衫随身带，空调冷就披上', '帆布包够大，脱下的开衫放得进'],
    m: ['daily-m', '翻领短袖配工装裤，一身轻便', '胸包斜挎，手空出来拍照'] },
  newyear: { title: '有年味，不扎眼', f: ['newyear-f'], m: ['newyear-m'] },
  date: { title: '不隆重，但用了心', f: ['date-f'], m: ['date-m'] },
  wedding: { title: '得体，不抢风头',
    f: ['newyear-f', '奶白外套配深棕裙，避开全白', '梅子色毛衣和包呼应，够喜气'],
    m: ['commute-m', '藏蓝西装配白衬衫，扣好外套', '黑皮鞋先擦亮，公文包留家里'] },
  interview: { title: '干净利落去面试',
    f: ['commute-f', '浅蓝衬衫收进裙腰，干净利落', '试包时看看放不放得下简历'],
    m: ['commute-m', '藏蓝西装配灰裤，肩膀要合身', '皮鞋提前穿一天，别当天才上脚'] },
  other: { title: '先从舒服开始', f: ['daily-f'], m: ['daily-m'] },
};

// 逐张对着照片写。lead：最值得先买的一件；goal：七个目标各一句，不超过 13 字，后面还要接身高那半句。
const FIT = {
  'daily-f': { lead: '开衫', goal: { 显高: '想显高，内搭塞进裤腰', 显精神: '米白内搭靠近脸，显精神', 更成熟: '想成熟些，开衫换成西装', 更年轻: '想年轻些，裤脚卷一圈', 更正式: '想正式些，鞋换成乐福鞋', 更随意: '开衫敞着穿，就够随意', 好打理: '开衫看洗标，能机洗再买' } },
  'daily-m': { lead: '工装裤', goal: { 显高: '想显高，短袖塞进裤腰', 显精神: '领口留开一颗，显精神', 更成熟: '翻领已经够稳，别加图案', 更年轻: '想年轻些，裤脚卷一圈', 更正式: '想正式些，裤子换成西裤', 更随意: '短袖下摆放出来就好', 好打理: '短袖挑能机洗、少起皱的' } },
  'commute-f': { lead: '半裙', skirt: 1, goal: { 显高: '裙和鞋都是深色，显腿长', 显精神: '浅蓝衬衫靠近脸，显精神', 更成熟: '衬衫配半裙，已经够稳重', 更年轻: '想年轻些，包换浅色的', 更正式: '想正式些，再加件西装', 更随意: '想随意些，袖子卷两圈', 好打理: '衬衫挑免熨的，省事' } },
  'commute-m': { lead: '西装', goal: { 显高: '想显高，裤脚别堆在鞋面', 显精神: '白衬衫靠近脸，显精神', 更成熟: '西装配衬衫，已经够稳重', 更年轻: '想年轻些，衬衫换浅蓝的', 更正式: '想正式些，加条深色领带', 更随意: '不打领带，就够随意', 好打理: '衬衫挑免熨的，省事' } },
  'travel-f': { lead: '羽绒服', goal: { 显高: '裤和靴都是棕色，显腿长', 显精神: '奶白外套靠近脸，显精神', 更成熟: '想成熟些，帽子换深色的', 更年轻: '雾蓝帽子显年轻，留着', 更正式: '想正式些，换双皮短靴', 更随意: '外套敞开穿，就够随意', 好打理: '奶白怕脏，可以换深色' } },
  'travel-m': { lead: '羽绒服', goal: { 显高: '想显高，靴子换成黑色', 显精神: '想显精神，加条浅色围巾', 更成熟: '想成熟些，裤子换直筒的', 更年轻: '想年轻些，帽子换亮色的', 更正式: '想正式些，外套换成大衣', 更随意: '外套敞开穿，就够随意', 好打理: '一身深色，不容易显脏' } },
  'newyear-f': { lead: '短外套', skirt: 1, goal: { 显高: '裙和靴都是深棕，显腿长', 显精神: '奶白外套靠近脸，显精神', 更成熟: '有领外套配深裙，够稳重', 更年轻: '想年轻些，毛衣换亮一点', 更正式: '想正式些，外套扣起来', 更随意: '外套敞开穿，就够随意', 好打理: '百褶裙先看洗标，再决定' } },
  'newyear-m': { lead: '毛衣', goal: { 显高: '想显高，毛衣塞一角进裤腰', 显精神: '白衬衫领露出来，显精神', 更成熟: '衬衫领露出来，就够稳重', 更年轻: '想年轻些，换条牛仔裤', 更正式: '想正式些，外面加件西装', 更随意: '想随意些，衬衫换成T恤', 好打理: '毛衣看洗标，能机洗再买' } },
  'date-f': { lead: '长裙', skirt: 1, goal: { 显高: '开衫短，裙子长，显腿长', 显精神: '浅粉开衫靠近脸，显精神', 更成熟: '想成熟些，开衫换深色的', 更年轻: '浅粉开衫显年轻，留着', 更正式: '想正式些，开衫换成西装', 更随意: '开衫不扣，就够随意', 好打理: '长裙看洗标，能机洗再买' } },
  'date-m': { lead: '夹克', goal: { 显高: '裤和鞋都是藏蓝，显腿长', 显精神: '白色内搭靠近脸，显精神', 更成熟: '想成熟些，鞋换成皮鞋', 更年轻: '帆布鞋显年轻，留着', 更正式: '想正式些，夹克换成西装', 更随意: '拉链拉开，就够随意', 好打理: '夹克挑能机洗的' } },
};

const has = (...ids) => id => ids.includes(id);
const sneakers = has('daily-f', 'daily-m', 'date-m'), boots = has('travel-f', 'travel-m'), brownBag = has('date-f', 'newyear-m', 'travel-f');
const cargo = has('daily-m', 'travel-m'), noInner = has('daily-m', 'commute-f', 'newyear-m'), smallBag = has('date-f', 'newyear-f', 'travel-f');
function styleLine(style, id, formal) {
  if (formal && ['休闲', '运动', '街头'].includes(style)) return `这个场合先正式，${style}留到平时`;
  switch (style) {
    case '简约': return '偏简约，包和鞋选没图案的';
    case '休闲': return sneakers(id) ? '偏休闲，鞋照图里穿就行' : boots(id) ? '偏休闲，靴子照图里穿就行' : '偏休闲，鞋换成软底球鞋';
    case '优雅': return smallBag(id) ? '偏优雅，图里的小包就合适' : '偏优雅，包换成小一号的';
    case '甜美': return id === 'date-f' ? '偏甜美，留住浅粉开衫就够' : noInner(id) ? '偏甜美，上衣换件浅粉的' : '偏甜美，里面换件浅粉的';
    case '运动': return boots(id) ? '偏运动，裤子换成束脚的' : '偏运动，鞋换成轻便跑鞋';
    case '复古': return brownBag(id) ? '偏复古，图里的棕包留着' : '偏复古，包换成棕色皮的';
    case '街头': return cargo(id) ? '偏街头，图里的工装裤留着' : FIT[id].skirt ? '偏街头，裙子换成工装裤' : '偏街头，裤子换宽一号的';
    case '新中式': return '偏新中式，上身换件盘扣的';
    default: return '先照图里这样试，再慢慢换';
  }
}

const HAIR = {
  女: { daily: '低马尾就好，露出脖子显利落', commute: '头发别到耳后，脸更清楚', cold: '戴帽子的日子，扎低马尾最省事', warm: '扎起来，走路拍照都利落', newyear: '提前一周修，别赶在除夕前', date: '洗干净吹蓬松，自然就好', wedding: '半扎起来，低头也不挡脸', interview: '扎起来，说话时手别碰头发' },
  男: { daily: '不用提前剪，见面看脸型和发长再定', commute: '两侧修短，上面留一点', cold: '帽子压过的头发，沾水抓一抓', warm: '出发前几天修短，路上好打理', newyear: '提前一周剪，长出来才自然', date: '要剪就提前三天，太短先留着', wedding: '前一周修，当天少抹发油', interview: '露出额头，看着精神' },
};

const heightLine = (height, skirt) => skirt
  ? (height < 163 ? '裙长先试短一点的' : height > 177 ? '裙长先试长一点的' : '裙长先试常规款')
  : (height < 163 ? '裤脚改短到鞋面' : height > 177 ? '裤子先试加长款' : '裤长先试常规款');
const budgetLine = (budget, lead) => ({
  '300 元以内': '只添一件，其余用家里的', '300–800 元': '一双鞋，再添一件上衣', '800–1500 元': `钱先花在${lead}，别的慢慢添`,
  '1500 元以上': '可以配齐一套，但别急着买', '先逛再说': '先试三件，不急着买',
})[budget];

// 选“其他”性别时不替人决定，两套都给看，用 second 切换。
export function buildLook({ occasion, gender, climate, style, goal, budget, height, second }) {
  const key = occasion.id === 'travel' ? (climate === '热' ? 'warm' : 'cold') : occasion.id;
  const plan = PLAN[key], [id, wear, carry] = plan[gender === '女' || (gender === '其他' && !second) ? 'f' : 'm'];
  const photo = byId(id), fit = FIT[id], tall = height && heightLine(height, fit.skirt);
  return {
    id, title: plan.title, src: photo.src, alt: photo.alt, colors: photo.colors,
    lines: [
      ['穿', wear || photo.lines[0]],
      style ? ['风格', styleLine(style, id, ['wedding', 'interview'].includes(key))] : ['配', carry || photo.lines.at(-1)],
      ['头发', gender === '其他' ? '存几张喜欢的发型，见面时一起看' : HAIR[gender][key] || HAIR[gender].daily],
      ['版型', goal ? fit.goal[goal] + (tall ? '，' + tall : '') : tall ? '先对齐肩线，' + tall : '肩线对齐肩膀，其余都好说'],
      ['先买', budget ? budgetLine(budget, fit.lead) : '先看衣柜，再决定添什么'],
    ],
  };
}

// 色块上的字：黑白两种都算一遍对比度，用高的那种。
const light = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
export const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
export const inkOn = hex => contrast(hex, '#ffffff') > contrast(hex, '#0c0d0e') ? '#ffffff' : '#0c0d0e';
