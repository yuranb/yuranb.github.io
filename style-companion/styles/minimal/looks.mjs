// 搭配数据：每个场合男女各一套，外加形象卡片的短句。只有数据，不碰页面。
import { OCCASIONS, SERVICES, PLANS } from '../../service-content.mjs';

export const ITEMS = {
  'denim': '牛仔外套', 'tee-stripe': '条纹 T 恤', 'tee': '白 T 恤', 'pants-cream': '米白长裤', 'chino': '卡其裤', 'sneaker': '白球鞋',
  'cap': '棒球帽', 'tote': '帆布包', 'socks': '中筒袜', 'blazer-camel': '驼色西装', 'blazer-navy': '藏蓝西装', 'shirt': '浅蓝衬衫',
  'shirt-white': '白衬衫', 'pants-char': '炭灰西裤', 'pants-grey': '浅灰西裤', 'loafer': '乐福鞋', 'loafer-brown': '棕色乐福鞋', 'glasses': '细框眼镜',
  'belt': '皮带', 'briefcase': '公文包', 'tote-black': '黑色托特包', 'puffer': '橙色羽绒服', 'puffer-cream': '米白羽绒服', 'turtle': '高领毛衣',
  'hoodie': '灰色卫衣', 'jeans': '直筒牛仔裤', 'jeans-dark': '深色牛仔裤', 'boots': '短靴', 'boots-black': '黑短靴', 'beanie': '红色针织帽',
  'beanie-green': '绿色针织帽', 'backpack': '双肩包', 'crossbody': '斜挎包', 'scarf-plaid': '格纹围巾', 'sunnies': '墨镜', 'coat': '驼色大衣',
  'coat-cream': '米白大衣', 'crew-wine': '酒红毛衣', 'pleated': '百褶裙', 'mary-black': '黑色玛丽珍鞋', 'beret': '贝雷帽', 'scarf': '酒红围巾',
  'cardigan': '针织开衫', 'satin': '墨绿缎面裙', 'mary': '酒红玛丽珍鞋', 'minibag': '红色小包', 'overshirt': '麂皮衬衫', 'watch': '手表',
  'necklace': '细项链', 'earrings': '耳环', 'comb': '发梳', 'swatches': '色卡',
};

// 落下的顺序。前三件先定调，外套压在里衣上面。
export const SLOTS = ['hat', 'inner', 'shoes', 'bottom', 'outer', 'bag', 'jewel', 'extra'];

const set = (hat, inner, shoes, bottom, outer, bag, jewel, extra) => ({ hat, inner, shoes, bottom, outer, bag, jewel, extra });

// ground / ink：每个场合整个画面只有一个颜色。
export const LOOKS = {
  daily: {
    ground: '#F6CE46', ink: '#17150F',
    女: { items: set('cap', 'tee-stripe', 'sneaker', 'pants-cream', 'denim', 'tote', 'earrings', 'socks'),
      colors: [['米白', '#F0E7D6'], ['牛仔蓝', '#4F79A8'], ['草绿', '#2F6B52']],
      lines: ['条纹打底，牛仔外套敞开穿。', '白鞋配米白裤，走一天不累。'], hair: '头发扎低一点，戴帽也不乱。' },
    男: { items: set('cap', 'tee', 'sneaker', 'jeans', 'hoodie', 'backpack', 'watch', 'socks'),
      colors: [['浅灰', '#A9ADB0'], ['牛仔蓝', '#5C7FA6'], ['草绿', '#2F6B52']],
      lines: ['卫衣里露一截白 T，就不邋遢。', '裤子选直筒，别选紧身。'], hair: '头发太短先别剪，留到眉毛再说。' },
  },
  commute: {
    ground: '#A9CFE8', ink: '#0F1A24',
    女: { items: set('glasses', 'shirt', 'loafer', 'pants-char', 'blazer-camel', 'tote-black', 'watch', 'belt'),
      colors: [['驼色', '#BB8450'], ['浅蓝', '#BCD3EA'], ['炭灰', '#3B3C42']],
      lines: ['驼色西装配浅蓝衬衫，精神。', '平底乐福鞋，赶地铁也跑得动。'], hair: '剪到锁骨，早上五分钟能理好。' },
    男: { items: set('glasses', 'shirt-white', 'loafer-brown', 'pants-grey', 'blazer-navy', 'briefcase', 'watch', 'belt'),
      colors: [['藏蓝', '#26344F'], ['浅灰', '#85898D'], ['皮棕', '#6D3C20']],
      lines: ['藏蓝配浅灰，见客户够正式。', '皮带、鞋和包都用棕色。'], hair: '头发先留到眉毛，再约设计发型。' },
  },
  travel: {
    ground: '#8FD1B4', ink: '#0E1F18',
    女: { items: set('beanie-green', 'turtle', 'boots', 'jeans', 'puffer', 'crossbody', 'sunnies', 'scarf-plaid'),
      colors: [['橙色', '#EE6A2C'], ['奶油白', '#F7EBCF'], ['松绿', '#2C5A48']],
      lines: ['外套挑亮的，拍照不用找人。', '里面穿薄，进屋脱了也完整。'], hair: '扎低马尾，摘了帽子也整齐。' },
    男: { items: set('beanie', 'turtle', 'boots-black', 'jeans-dark', 'puffer-cream', 'backpack', 'sunnies', 'scarf-plaid'),
      colors: [['米白', '#F1E6D0'], ['深蓝', '#2B3C58'], ['砖红', '#B9331F']],
      lines: ['浅外套上镜，深裤子耐脏。', '靴子大半码，给厚袜子留位。'], hair: '两侧剪短，摘帽抓两下就好。' },
  },
  newyear: {
    ground: '#CB2F25', ink: '#FFF6E4',
    女: { items: set('beret', 'crew-wine', 'mary-black', 'pleated', 'coat-cream', 'crossbody', 'earrings', 'scarf-plaid'),
      colors: [['米白', '#F5E9D0'], ['酒红', '#7C1F2B'], ['黑', '#26262B']],
      lines: ['酒红穿里面，喜庆又不抢眼。', '米白大衣显气色，长辈喜欢。'], hair: '发尾卷一点，合照更有精神。' },
    男: { items: set('beret', 'turtle', 'boots-black', 'pants-char', 'coat', 'tote-black', 'watch', 'scarf'),
      colors: [['驼色', '#C69A66'], ['奶油白', '#F7EBCF'], ['酒红', '#8E1720']],
      lines: ['红色只留给围巾，一点就够。', '驼色大衣见长辈，稳当。'], hair: '年前两周剪，过年刚好自然。' },
  },
  date: {
    ground: '#F3A9B6', ink: '#2A0D14',
    女: { items: set('beret', 'tee', 'mary', 'satin', 'cardigan', 'minibag', 'necklace', 'earrings'),
      colors: [['墨绿', '#1F5A49'], ['奶油白', '#F8ECD2'], ['正红', '#C4242B']],
      lines: ['裙子有光泽，上衣就穿简单。', '包和鞋都用红色，其余收着。'], hair: '刘海别太厚，露一点额头。' },
    男: { items: set('glasses', 'tee', 'boots', 'jeans-dark', 'overshirt', 'tote', 'watch', 'belt'),
      colors: [['麂皮棕', '#8A5A36'], ['深蓝', '#2B3C58'], ['白', '#F4F2EC']],
      lines: ['麂皮衬衫当外套，不会太隆重。', '里面白 T，干净最要紧。'], hair: '提前三天剪头发，别当天剪。' },
  },
  wedding: {
    ground: '#F4B98E', ink: '#25130A',
    女: { items: set('beret', 'shirt-white', 'mary', 'satin', 'blazer-camel', 'minibag', 'necklace', 'earrings'),
      colors: [['墨绿', '#1F5A49'], ['驼色', '#BB8450'], ['酒红', '#7B1626']],
      lines: ['避开白裙，墨绿得体又好看。', '西装披着，室内冷气也不怕。'], hair: '头发盘低，耳环就露出来了。' },
    男: { items: set('glasses', 'shirt', 'loafer', 'pants-grey', 'blazer-navy', 'briefcase', 'watch', 'belt'),
      colors: [['藏蓝', '#26344F'], ['浅蓝', '#BCD3EA'], ['浅灰', '#85898D']],
      lines: ['穿藏蓝，黑西装留给新郎。', '不打领带，领口扣到第二颗。'], hair: '提前一周剪，两侧收干净。' },
  },
  interview: {
    ground: '#C3D2D6', ink: '#10191C',
    女: { items: set('glasses', 'shirt-white', 'loafer', 'pants-grey', 'blazer-navy', 'tote-black', 'watch', 'belt'),
      colors: [['藏蓝', '#26344F'], ['白', '#F5F4F0'], ['浅灰', '#85898D']],
      lines: ['藏蓝加白，稳，不会出错。', '新鞋提前走两天，别当天磨脚。'], hair: '头发别到耳后，露出整张脸。' },
    男: { items: set('glasses', 'shirt', 'loafer-brown', 'pants-char', 'blazer-navy', 'briefcase', 'watch', 'belt'),
      colors: [['藏蓝', '#26344F'], ['浅蓝', '#BCD3EA'], ['炭灰', '#3B3C42']],
      lines: ['肩线对准肩膀，比牌子要紧。', '衬衫先熨好，扣子扣整齐。'], hair: '提前一周剪，露出眉毛。' },
  },
  other: {
    ground: '#D5DBC4', ink: '#171A10',
    女: { items: set('cap', 'tee', 'sneaker', 'jeans', 'cardigan', 'crossbody', 'watch', 'socks'),
      colors: [['奶油白', '#F8ECD2'], ['牛仔蓝', '#5C7FA6'], ['焦糖', '#A5562F']],
      lines: ['开衫加牛仔裤，去哪都不突兀。', '场合见面再细说，先备这身。'], hair: '先看脸型，再决定剪不剪。' },
    男: { items: set('cap', 'tee', 'boots', 'chino', 'overshirt', 'backpack', 'watch', 'belt'),
      colors: [['麂皮棕', '#8A5A36'], ['卡其', '#B58D5D'], ['白', '#F4F2EC']],
      lines: ['同色系深浅搭，不用动脑筋。', '场合见面再细说，先备这身。'], hair: '头发先留到眉毛，再约设计发型。' },
  },
};

// 选“其他”或跳过性别：长裤、平底鞋，不预设男女。
export function lookFor(occasion, gender) {
  const base = LOOKS[occasion] || LOOKS.other;
  if (gender === '女' || gender === '男') return { ground: base.ground, ink: base.ink, ...base[gender] };
  return {
    ground: base.ground, ink: base.ink, ...base.男,
    hair: '发型见面看过脸型，再给建议。',
  };
}

const SKIRTS = new Set(['satin', 'pleated']);

function heightLine(height, bottom) {
  if (SKIRTS.has(bottom)) return height && height < 160 ? '裙腰提高一点，裙摆到小腿。' : '上衣塞进裙腰，比例就好了。';
  if (!height) return '裤脚刚碰鞋面，人就利落。';
  if (height < 165) return '裤腰高一点，裤脚刚碰鞋面。';
  if (height < 178) return '上衣前面塞一点，腰线就有了。';
  return '买裤子先看裤长，别吊着。';
}

const BUDGET_LINES = {
  '300 元以内': '300 元以内：先换鞋。',
  '300–800 元': '300–800 元：先买裤子和鞋。',
  '800–1500 元': '800–1500 元：先买外套和鞋。',
  '1500 元以上': '1500 元以上：多花在外套上。',
  '先逛再说': '先试，不急着买。',
};

export const MAX_LINES = 5;
export const MAX_CHARS = 24;

export function cardFor(answers) {
  const look = lookFor(answers.occasion, answers.gender);
  const occasion = OCCASIONS.find(item => item.id === answers.occasion) || OCCASIONS.at(-1);
  const style = answers.style && !answers.style.startsWith('说不清') ? answers.style : '';
  return {
    look,
    title: occasion.id === 'other' ? '随身一套' : occasion.label,
    facts: [answers.gender === '其他' ? '' : answers.gender, answers.age, answers.height ? answers.height + ' cm' : '', style].filter(Boolean),
    lines: [...look.lines, heightLine(answers.height, look.items.bottom), look.hair, BUDGET_LINES[answers.budget] || BUDGET_LINES['先逛再说']],
  };
}

// 想帮的项目越多，建议的时长越长；规则取自 PLANS 里各档包含的服务。
export function planFor(services = []) {
  if (!services.length) return PLANS[1];
  return PLANS.find(plan => services.every(id => plan.services.includes(id))) || PLANS.at(-1);
}

export const serviceLabel = id => SERVICES.find(item => item.id === id)?.label || '';
