// 搭配数据：每个场合男女各一套，外加形象卡片的短句。只有数据和规则，不碰页面。
import { OCCASIONS, PLANS } from '../../service-content.mjs';

// 每件衣物：名字、主色名、主色。卡片上的三个颜色只从这里取，跟图对得上。
const THINGS = {
  'denim': ['牛仔外套', '牛仔蓝', '#4F79A8'], 'tee-stripe': ['条纹 T 恤', '条纹蓝', '#24456E'], 'tee': ['白 T 恤', '白', '#F4F2EC'],
  'pants-cream': ['米白长裤', '米白', '#F0E7D6'], 'chino': ['卡其裤', '卡其', '#B58D5D'], 'sneaker': ['白球鞋', '白', '#F7F5EF'],
  'cap': ['棒球帽', '草绿', '#2F6B52'], 'tote': ['帆布包', '米白', '#EFE5CF'], 'blazer-camel': ['驼色西装', '驼色', '#BB8450'],
  'blazer-navy': ['藏蓝西装', '藏蓝', '#26344F'], 'shirt': ['浅蓝衬衫', '浅蓝', '#BCD3EA'], 'shirt-white': ['白衬衫', '白', '#F5F4F0'],
  'pants-char': ['炭灰西裤', '炭灰', '#3B3C42'], 'pants-grey': ['灰西裤', '灰', '#85898D'], 'loafer': ['乐福鞋', '深咖', '#2A1B16'],
  'loafer-brown': ['棕色乐福鞋', '皮棕', '#6D3C20'], 'glasses': ['细框眼镜', '深咖', '#4A2C18'], 'belt': ['皮带', '深咖', '#3A2418'],
  'briefcase': ['公文包', '皮棕', '#6D4327'], 'tote-black': ['黑色托特包', '黑', '#2A2629'], 'puffer': ['橙色羽绒服', '橙色', '#EE6A2C'],
  'puffer-cream': ['米白羽绒服', '米白', '#F1E6D0'], 'turtle': ['高领毛衣', '奶油白', '#F7EBCF'], 'hoodie': ['灰色卫衣', '浅灰', '#A9ADB0'],
  'jeans': ['直筒牛仔裤', '牛仔蓝', '#5C7FA6'], 'jeans-dark': ['深色牛仔裤', '深蓝', '#2B3C58'], 'boots': ['短靴', '焦糖', '#A86E3C'],
  'boots-black': ['黑短靴', '黑', '#2B2524'], 'beanie': ['红色针织帽', '砖红', '#B9331F'], 'beanie-green': ['绿色针织帽', '松绿', '#2C5A48'],
  'backpack': ['双肩包', '松绿', '#2C4A3E'], 'crossbody': ['斜挎包', '焦糖', '#A5562F'], 'scarf-plaid': ['格纹围巾', '砖红', '#7A2A22'],
  'sunnies': ['墨镜', '黑', '#1C1A1B'], 'coat': ['驼色大衣', '驼色', '#C69A66'], 'coat-cream': ['米白大衣', '米白', '#F5E9D0'],
  'crew-wine': ['酒红毛衣', '酒红', '#7C1F2B'], 'pleated': ['百褶裙', '黑', '#26262B'], 'mary-black': ['黑色玛丽珍鞋', '黑', '#1C1A1C'],
  'beret': ['贝雷帽', '黑', '#23232A'], 'scarf': ['酒红围巾', '酒红', '#8E1720'], 'cardigan': ['针织开衫', '奶油白', '#F8ECD2'],
  'satin': ['墨绿缎面裙', '墨绿', '#1F5A49'], 'mary': ['酒红玛丽珍鞋', '酒红', '#7B1626'], 'minibag': ['红色小包', '正红', '#C4242B'],
  'overshirt': ['麂皮衬衫', '麂皮棕', '#8A5A36'], 'watch': ['手表', '皮棕', '#7A4A2A'], 'necklace': ['细项链', '金', '#D9A441'], 'earrings': ['耳环', '金', '#D9A441'],
  'tang': ['立领盘扣外套', '黛蓝', '#2F4652'], 'shorts': ['短裤', '卡其', '#B58D5D'], 'sandals': ['凉鞋', '皮棕', '#6D3C20'], 'sunhat': ['草帽', '草编', '#DCC08C'],
};
export const ITEMS = Object.fromEntries(Object.entries(THINGS).map(([id, [name]]) => [id, name]));

export const SLOTS = ['inner', 'shoes', 'hat', 'bottom', 'outer', 'jewel', 'bag', 'extra'];
// 男客人不配的包。
export const WOMENS_BAGS = ['minibag', 'tote', 'tote-black', 'crossbody'];

// 场合比服务内容里多分一档：旅行按冷热分开，不默认去冷的地方。
export const PLACES = OCCASIONS.flatMap(({ id, label, scene }) => id === 'travel'
  ? [{ id: 'travel', label: '冷天旅行', short: '冷天旅行', scene }, { id: 'travel-warm', label: '热天旅行', short: '热天旅行', scene }]
  : [{ id, label, short: label.replace('上班', '').replace('参加', ''), scene }]);
export const placeFor = id => PLACES.find(item => item.id === id) || PLACES.at(-1);

// 按落下的顺序写。每句话注明说的是哪几件，换了那件，这句就不再出现。
const outfit = (items, colors, lines, hair) => ({ items, colors, lines, hair });

// ground / ink：每个场合整个画面只有一个颜色。
export const LOOKS = {
  daily: {
    ground: '#F6CE46', ink: '#17150F',
    女: outfit({ inner: 'tee-stripe', shoes: 'sneaker', hat: 'cap', bottom: 'pants-cream', outer: 'denim', bag: 'tote' }, ['bottom', 'outer', 'hat'],
      [['条纹打底，牛仔外套敞开穿。', 'inner outer'], ['白鞋配米白裤，干净。', 'shoes bottom']], '头发扎低一点，戴帽也不乱。'),
    男: outfit({ inner: 'tee', shoes: 'sneaker', hat: 'cap', bottom: 'jeans', outer: 'hoodie', bag: 'backpack' }, ['outer', 'bottom', 'hat'],
      [['卫衣里露一截白 T，就不邋遢。', 'inner outer'], ['裤子选直筒，别选紧身。', 'bottom']], '头发太短先别剪，留到眉毛再说。'),
  },
  commute: {
    ground: '#A9CFE8', ink: '#0F1A24',
    女: outfit({ inner: 'shirt', shoes: 'loafer', hat: 'glasses', bottom: 'pants-char', outer: 'blazer-camel', jewel: 'watch', bag: 'tote-black' }, ['outer', 'inner', 'bottom'],
      [['驼色西装配浅蓝衬衫，精神。', 'outer inner'], ['平底乐福鞋，赶地铁方便。', 'shoes']], '剪到锁骨，早上好打理。'),
    男: outfit({ inner: 'shirt-white', shoes: 'loafer-brown', hat: 'glasses', bottom: 'pants-grey', outer: 'blazer-navy', bag: 'briefcase', extra: 'belt' }, ['outer', 'bottom', 'shoes'],
      [['藏蓝配灰，见客户够正式。', 'outer bottom'], ['皮带、鞋和包都用棕色。', 'extra shoes bag']], '头发先留到眉毛，再约设计发型。'),
  },
  travel: {
    ground: '#8FD1B4', ink: '#0E1F18',
    女: outfit({ inner: 'turtle', shoes: 'boots', hat: 'beanie-green', bottom: 'jeans', outer: 'puffer', bag: 'crossbody', extra: 'scarf-plaid' }, ['outer', 'inner', 'hat'],
      [['外套挑亮的，拍照不用找人。', 'outer'], ['带厚袜试靴子，再定尺码。', 'shoes']], '扎低马尾，摘了帽子也整齐。'),
    男: outfit({ inner: 'turtle', shoes: 'boots-black', hat: 'beanie', bottom: 'jeans-dark', outer: 'puffer-cream', bag: 'backpack' }, ['outer', 'bottom', 'hat'],
      [['浅外套上镜，深裤子耐脏。', 'outer bottom'], ['带厚袜试靴子，再定尺码。', 'shoes']], '两侧剪短，摘帽抓两下就好。'),
  },
  'travel-warm': {
    ground: '#2E69AE', ink: '#FFF6E4',
    女: outfit({ inner: 'tee-stripe', shoes: 'sandals', hat: 'sunhat', bottom: 'pants-cream', outer: 'shirt-white', jewel: 'sunnies', bag: 'tote' }, ['bottom', 'inner', 'hat'],
      [['白衬衫敞开当外套，防晒。', 'outer'], ['长裤选宽松的，不贴腿。', 'bottom']], '头发盘起来，脖子凉快。'),
    男: outfit({ inner: 'tee', shoes: 'sandals', hat: 'cap', bottom: 'shorts', outer: 'shirt', jewel: 'sunnies', bag: 'backpack' }, ['outer', 'bottom', 'hat'],
      [['衬衫敞开穿，进空调房再扣。', 'outer'], ['凉鞋先走一圈，不磨再买。', 'shoes']], '两侧剪短，出汗也清爽。'),
  },
  newyear: {
    ground: '#CB2F25', ink: '#FFF6E4',
    女: outfit({ inner: 'crew-wine', shoes: 'mary-black', hat: 'beret', bottom: 'pleated', outer: 'coat-cream', bag: 'crossbody' }, ['outer', 'inner', 'bottom'],
      [['酒红穿里面，喜庆又不抢眼。', 'inner'], ['米白大衣压得住，见长辈稳当。', 'outer']], '发尾卷一点，合照更有精神。'),
    男: outfit({ inner: 'turtle', shoes: 'boots-black', hat: 'glasses', bottom: 'pants-char', outer: 'coat', extra: 'scarf' }, ['outer', 'inner', 'extra'],
      [['红色只留给围巾，一点就够。', 'extra'], ['驼色大衣见长辈，稳当。', 'outer']], '年前两周剪，过年刚好自然。'),
  },
  date: {
    ground: '#F3A9B6', ink: '#2A0D14',
    女: outfit({ inner: 'tee', shoes: 'mary', bottom: 'satin', outer: 'cardigan', jewel: 'necklace', bag: 'minibag' }, ['bottom', 'outer', 'bag'],
      [['裙子有光泽，上衣就穿简单。', 'bottom inner'], ['包和鞋都用红色，其余收着。', 'bag shoes']], '刘海别太厚，露一点额头。'),
    男: outfit({ inner: 'tee', shoes: 'boots', hat: 'glasses', bottom: 'jeans-dark', outer: 'overshirt', jewel: 'watch' }, ['outer', 'bottom', 'inner'],
      [['麂皮衬衫当外套，不会太隆重。', 'outer'], ['里面白 T，干净最要紧。', 'inner']], '提前三天剪头发，别当天剪。'),
  },
  wedding: {
    ground: '#F4B98E', ink: '#25130A',
    女: outfit({ inner: 'shirt-white', shoes: 'mary', bottom: 'satin', outer: 'blazer-camel', jewel: 'earrings', bag: 'minibag' }, ['bottom', 'outer', 'shoes'],
      [['避开白裙，墨绿得体又好看。', 'bottom'], ['带件外套，室内冷气也不怕。', '']], '头发盘低，耳环就露出来了。'),
    男: outfit({ inner: 'shirt', shoes: 'loafer', hat: 'glasses', bottom: 'pants-grey', outer: 'blazer-navy', jewel: 'watch' }, ['outer', 'inner', 'bottom'],
      [['穿藏蓝，黑西装留给新郎。', 'outer'], ['不打领带，解开第一颗扣。', 'inner']], '提前一周剪，两侧收干净。'),
  },
  interview: {
    ground: '#C3D2D6', ink: '#10191C',
    女: outfit({ inner: 'shirt-white', shoes: 'loafer', hat: 'glasses', bottom: 'pants-grey', outer: 'blazer-navy', bag: 'tote-black' }, ['outer', 'inner', 'bottom'],
      [['藏蓝加白，稳当。', 'outer inner'], ['新鞋提前走两天，别当天磨脚。', 'shoes']], '头发别到耳后，露出整张脸。'),
    男: outfit({ inner: 'shirt', shoes: 'loafer-brown', hat: 'glasses', bottom: 'pants-char', outer: 'blazer-navy', bag: 'briefcase', extra: 'belt' }, ['outer', 'inner', 'bottom'],
      [['肩线对准肩膀，比牌子要紧。', 'outer'], ['衬衫先熨好，扣子扣整齐。', 'inner']], '提前一周剪，露出眉毛。'),
  },
  other: {
    ground: '#D5DBC4', ink: '#171A10',
    女: outfit({ inner: 'tee', shoes: 'sneaker', hat: 'cap', bottom: 'jeans', outer: 'cardigan', bag: 'crossbody' }, ['outer', 'bottom', 'bag'],
      [['开衫加牛仔裤，去哪都不突兀。', 'outer bottom'], ['场合见面再细说，先备这身。', '']], '先看脸型，再决定剪不剪。'),
    男: outfit({ inner: 'tee', shoes: 'boots', hat: 'cap', bottom: 'chino', outer: 'overshirt', bag: 'backpack' }, ['outer', 'bottom', 'inner'],
      [['同色系深浅搭，不用动脑筋。', 'outer bottom'], ['场合见面再细说，先备这身。', '']], '头发先留到眉毛，再约设计发型。'),
  },
};

// 喜欢的风格会真的换掉一两件，并换掉一句话。不适合这个场合的，就直说先别穿。
// 查找顺序：场合+性别 → 场合 → 组+性别 → 组。
const GROUP = { daily: 'casual', other: 'casual', date: 'casual', commute: 'work', wedding: 'formal', interview: 'formal', travel: 'cold', 'travel-warm': 'warm', newyear: 'newyear' };
const STYLE_RULES = {
  简约: {
    casual: ['小件少戴一件，就清爽。', { jewel: null }], work: ['小件少戴一件，就清爽。', { jewel: null }], formal: ['小件少戴一件，就清爽。'],
    cold: ['穿了高领，围巾可以省。', { extra: null }], warm: ['小件少戴一件，就清爽。', { jewel: null }], newyear: ['小件少戴一件，就清爽。'],
  },
  休闲: {
    casual: ['穿白球鞋，多走也行。', { shoes: 'sneaker' }], work: ['里面换白 T，西装照穿。', { inner: 'tee' }], formal: ['这天先正式，平时再松。'],
    cold: ['外套留点空，里面别太厚。'], warm: ['穿白球鞋，多走也行。', { shoes: 'sneaker' }], newyear: ['大衣配球鞋，也不失礼。', { shoes: 'sneaker' }],
  },
  优雅: {
    casual女: ['换乐福鞋，整身就安静了。', { shoes: 'loafer' }], date女: ['首饰戴一件就够。'], casual男: ['外套换西装，挑软一点的。', { outer: 'blazer-navy' }],
    work: ['首饰手表，戴一件就够。'], formal: ['首饰手表，戴一件就够。'], cold女: ['不太冷，就换成大衣。', { outer: 'coat-cream' }], cold男: ['不太冷，就换成大衣。', { outer: 'coat' }],
    warm女: ['换缎面裙，晚饭也能穿。', { bottom: 'satin' }], warm男: ['短裤换长裤，晚饭也合适。', { bottom: 'chino' }], newyear: ['大衣敞开穿，里面收窄。'],
  },
  甜美: {
    casual: ['外套穿针织开衫，软和。', { outer: 'cardigan' }], work: ['西装换针织开衫，软和。', { outer: 'cardigan' }], formal: ['这天收一收，先显利落。'],
    cold: ['帽子挑暖色，贴着脸。', { hat: 'beanie' }], warm女: ['包换红色小的，够亮。', { bag: 'minibag' }], warm男: ['浅色为主，亮色只留一处。'],
    newyear女: ['鞋换酒红玛丽珍。', { shoes: 'mary' }], newyear男: ['里面穿浅色，脸也亮。'],
  },
  运动: {
    casual: ['卫衣配球鞋，别穿整套。', { outer: 'hoodie', shoes: 'sneaker' }], work: ['西装配白球鞋，别再加。', { shoes: 'sneaker' }], formal: ['球鞋留到第二天穿。'],
    cold: ['背双肩包，两只手空出来。', { bag: 'backpack' }], warm: ['穿白球鞋，晚上也能多走。', { shoes: 'sneaker' }], newyear: ['大衣配球鞋，也不失礼。', { shoes: 'sneaker' }],
  },
  复古: {
    casual: ['只旧一件，穿麂皮衬衫。', { outer: 'overshirt' }], work: ['只旧一件，西装选驼色。', { outer: 'blazer-camel' }], wedding: ['只旧一件，西装选驼色。', { outer: 'blazer-camel' }],
    interview: ['只留眼镜，别的穿新的。'], cold: ['旧款留给帽子，别全身旧。'], warm: ['只旧一件，戴顶草帽。', { hat: 'sunhat' }], newyear: ['加一顶贝雷帽，刚好。', { hat: 'beret' }],
  },
  街头: {
    casual: ['卫衣放宽一码，鞋要干净。', { outer: 'hoodie', shoes: 'sneaker' }], work: ['西装放宽，配白球鞋。', { shoes: 'sneaker' }], formal: ['这天先收着，平时再穿。'],
    cold: ['羽绒挑短的，裤子放宽。'], warm: ['T 恤放宽一码，戴棒球帽。', { hat: 'cap' }], newyear: ['大衣里面穿卫衣。', { inner: 'hoodie' }],
  },
  新中式: {
    casual: ['只穿一件立领盘扣，够了。', { outer: 'tang' }], work: ['只穿一件立领盘扣，够了。', { outer: 'tang' }], wedding: ['只穿一件立领盘扣，够了。', { outer: 'tang' }],
    newyear: ['只穿一件立领盘扣，够了。', { outer: 'tang' }], interview: ['面试先穿西装，平时再穿。'], cold: ['带一件盘扣外套，进屋穿。'], warm: ['挑薄的盘扣衬衫，别穿整套。'],
  },
};
const styleRule = (style, occasion, sex) => {
  const rules = STYLE_RULES[style], group = GROUP[occasion];
  return rules && (rules[occasion + sex] || rules[occasion] || rules[group + sex] || rules[group]);
};

// 选“其他”或跳过性别：长裤、平底鞋，不预设男女。
export function lookFor(occasion, gender, style) {
  const place = LOOKS[occasion] ? occasion : 'other';
  const sex = gender === '女' ? '女' : '男';
  const base = LOOKS[place], own = base[sex];
  const items = { ...own.items };
  let lines = own.lines;
  const rule = styleRule(style, place, sex);
  if (rule) {
    const swap = Object.entries(rule[1] || {}).filter(([slot, id]) => (items[slot] ?? null) !== id);
    for (const [slot, id] of swap) if (id) items[slot] = id; else delete items[slot];
    const said = style + '：' + rule[0];
    const kept = lines.filter(([, about]) => !swap.some(([slot]) => about.split(' ').includes(slot)));
    lines = [...kept.slice(0, 1), [said, '']];
  }
  // 颜色取自真正摆出来的衣物；换完重名的，往后找一件补上。
  const colors = [];
  for (const slot of [...own.colors, 'outer', 'bottom', 'inner', 'shoes', 'bag', 'hat']) {
    const [, name, value] = THINGS[items[slot]] || [];
    if (name && colors.length < 3 && !colors.some(color => color[0] === name)) colors.push([name, value]);
  }
  return {
    ground: base.ground, ink: base.ink, items, colors, lines: lines.map(([text]) => text),
    hair: gender === '女' || gender === '男' ? own.hair : '发型见面看过脸型，再给建议。',
  };
}

// 落下的先后：没有帽子或眼镜的，首饰补到前面，答一句仍然落一件。
export function orderOf(items) {
  const order = items.hat ? SLOTS : ['inner', 'shoes', 'jewel', 'bottom', 'outer', 'bag', 'extra'];
  return order.filter(slot => items[slot]);
}

// 答到第 count 句时，桌上有哪些。
export function tableAt(answers, count) {
  const { items } = lookFor(answers.occasion, answers.gender, answers.style);
  return Object.fromEntries(orderOf(items).slice(0, count).map(slot => [slot, items[slot]]));
}

// 刚答完 key 这一句，桌上换了什么、多了什么。
export function changeAt(answers, key, count) {
  const before = tableAt({ ...answers, [key]: undefined }, count - 1), after = tableAt(answers, count);
  const swapped = key === 'style' ? Object.keys(after).filter(slot => before[slot] && before[slot] !== after[slot]) : [];
  const added = Object.keys(after).filter(slot => !before[slot]);
  const name = slot => ITEMS[after[slot]];
  return { swapped: swapped.map(name), added: added.map(name) };
}

const SKIRTS = new Set(['satin', 'pleated']);

function heightLine(height, bottom) {
  if (SKIRTS.has(bottom)) return height && height < 160 ? '裙腰提高一点，裙摆到小腿。' : '上衣塞进裙腰，比例就好了。';
  if (bottom === 'shorts') return height && height < 170 ? '短裤别过膝，腿显得长。' : '短裤到膝盖上面一点。';
  if (!height) return '裤脚刚碰鞋面，人就利落。';
  if (height < 165) return '裤腰高一点，裤脚刚碰鞋面。';
  if (height < 178) return '上衣前面塞一点，腰线就有了。';
  return '买裤子先看裤长，别吊着。';
}

// 先买什么，按这一身实际穿的来说。
function budgetLine(budget, items, warm) {
  const bottom = SKIRTS.has(items.bottom) ? '裙子' : '裤子';
  return {
    '300 元以内': '300 元以内：先换鞋。',
    '300–800 元': '300–800 元：先定' + bottom + '和鞋。',
    '800–1500 元': '800–1500 元：先定' + (warm ? bottom : '外套') + '和鞋。',
    '1500 元以上': '1500 元以上：多花在' + (warm ? '鞋' : '外套') + '上。',
  }[budget] || '先试，不急着买。';
}

export const MAX_LINES = 5;
export const MAX_CHARS = 24;

export function cardFor(answers) {
  const look = lookFor(answers.occasion, answers.gender, answers.style);
  const place = placeFor(answers.occasion);
  const style = answers.style && !answers.style.startsWith('说不清') ? answers.style : '';
  return {
    look,
    title: place.id === 'other' ? '随身一套' : place.label,
    facts: [answers.gender === '其他' ? '' : answers.gender, answers.age, answers.height ? answers.height + ' cm' : '', style].filter(Boolean),
    lines: [...look.lines, heightLine(answers.height, look.items.bottom), look.hair, budgetLine(answers.budget, look.items, place.id === 'travel-warm')],
  };
}

// 想帮的项目越多，建议的时长越长；规则取自 PLANS 里各档包含的服务。
export function planFor(services = []) {
  if (!services.length) return PLANS[1];
  return PLANS.find(plan => services.every(id => plan.services.includes(id))) || PLANS.at(-1);
}
