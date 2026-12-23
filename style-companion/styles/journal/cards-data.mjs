// 形象卡片搭配库：从 ../../service-content.mjs 与 ../../config.mjs 读取统一文案与搭配师数据。
// 硬约束：每张卡片不超过 5 行短句，每行全文（含标签）不超过 24 字；3 个颜色；纯衣物平铺图。

import { OCCASIONS, STYLES, GOALS, GOODS_BUDGETS } from '../../service-content.mjs';
import { seedStylists } from '../../config.mjs';
import { renderFlatlaySvg } from './flatlay.mjs';

// 15 套基础搭配方案：daily / commute / travel / newyear / date × 女 / 男 / 其他
// 每行 text（加上前缀「标签：」后整行不超过 24 字，故 body 控制在 <= 19 字）
const BASE_OUTFITS = {
  daily: {
    女: {
      code: 'D-01',
      label: '日常 · 松弛好搭',
      top: 'cardigan', topFabric: 'rib', innerColor: '#FAF7F0',
      bottom: 'wideJeans', bottomFabric: 'denim',
      bag: 'tote', shoe: 'sneakers', accessory: 'cap',
      shoeColor: '#EAE4D8', soleColor: '#CFC5B3',
      palette: [
        { name: '燕麦奶白', hex: '#DDD2BC' },
        { name: '水洗浅蓝', hex: '#7A96AE' },
        { name: '鼠尾草绿', hex: '#7E987F' },
      ],
      topColor: '#DDD2BC', bottomColor: '#7A96AE', bagColor: '#ECE4D4', accColor: '#7E987F',
      partLabels: { top: '坑条开衫', bottom: '直筒牛仔', bag: '帆布托特', shoe: '软底板鞋', accessory: '棒球帽' },
      lines: {
        fit: '上短下宽留腰线，买衣服先试肩宽',
        hair: '中长发抓夹盘起，利落不压个子',
        outfit: '坑条开衫叠白T，配浅蓝直筒牛仔裤',
        shoes: '软底板鞋加帆布托特，逛一天不累',
        tip: '衣服不贵先看领口，洗两次不变形再买',
      },
    },
    男: {
      code: 'D-02',
      label: '日常 · 省心利落',
      top: 'overshirt', topFabric: 'twill', innerColor: '#FAF7F0',
      bottom: 'cargoTrousers', bottomFabric: 'twill',
      bag: 'crossbody', shoe: 'sneakers', accessory: 'watch',
      shoeColor: '#DDD8CE', soleColor: '#B8B0A3',
      palette: [
        { name: '暖灰卡其', hex: '#B9AC98' },
        { name: '深炭军绿', hex: '#526052' },
        { name: '雾黑皮带', hex: '#3A3A38' },
      ],
      topColor: '#B9AC98', bottomColor: '#526052', bagColor: '#484B47', accColor: '#6A5342',
      partLabels: { top: '斜纹外套', bottom: '直筒工装', bag: '尼龙斜挎', shoe: '浅色跑鞋', accessory: '素面腕表' },
      lines: {
        fit: '选直筒别太紧，腰臀松一指最舒服',
        hair: '太短先留到眉毛，留够再约剪发型',
        outfit: '卡其衬衫外套搭白T，配军绿直筒裤',
        shoes: '浅色跑鞋配小斜挎，装手机钥匙刚好',
        tip: '别买胸口大字母，纯色耐看也能互搭',
      },
    },
    其他: {
      code: 'D-03',
      label: '日常 · 中性自在',
      top: 'overshirt', topFabric: 'denim', innerColor: '#FAF6EE',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'tote', shoe: 'loafers', accessory: 'cap',
      shoeColor: '#4B4036', soleColor: '#2E2620',
      palette: [
        { name: '雾蓝丹宁', hex: '#6E859A' },
        { name: '生胚米白', hex: '#E5DCCB' },
        { name: '焦糖棕', hex: '#9D6946' },
      ],
      topColor: '#6E859A', bottomColor: '#E5DCCB', bagColor: '#E8DFCF', accColor: '#9D6946',
      partLabels: { top: '丹宁衬衫', bottom: '米白直裤', bag: '帆布托特', shoe: '软底乐福', accessory: '灯芯绒帽' },
      lines: {
        fit: '落肩宽松不拖沓，裤脚卷一圈更精神',
        hair: '自然碎发拨松，早上少折腾三分钟',
        outfit: '丹宁衬衫当薄外套，配米白直筒裤',
        shoes: '棕底乐福配托特包，好走又显利落',
        tip: '上下一深一浅最稳，不容易穿得没重点',
      },
    },
  },
  commute: {
    女: {
      code: 'C-01',
      label: '通勤 · 利落耐看',
      top: 'blazer', topFabric: 'twill', innerColor: '#FBF8F2',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'tote', shoe: 'loafers', accessory: 'watch',
      shoeColor: '#4B3A30', soleColor: '#2E231D',
      palette: [
        { name: '暖灰驼色', hex: '#B9A48B' },
        { name: '象牙白', hex: '#EFECE3' },
        { name: '深胡桃棕', hex: '#5D4334' },
      ],
      topColor: '#B9A48B', bottomColor: '#4D5258', bagColor: '#5D4334', accColor: '#72513C',
      partLabels: { top: '无衬西装', bottom: '垂感西裤', bag: '通勤托特', shoe: '低跟乐福', accessory: '细带腕表' },
      lines: {
        fit: '把腰线露出一截，开会久坐也不臃肿',
        hair: '低马尾留两侧碎发，脱空调房不乱',
        outfit: '浅驼无衬西装叠白衫，配深灰垂裤',
        shoes: '低跟乐福配挺括托特，能装下水杯电脑',
        tip: '试西装先抬手看看，后背不紧绷才合身',
      },
    },
    男: {
      code: 'C-02',
      label: '通勤 · 干净稳重',
      top: 'blazer', topFabric: 'twill', innerColor: '#F8F9FA',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'commutePack', shoe: 'loafers', accessory: 'belt',
      shoeColor: '#3A322C', soleColor: '#241F1B',
      palette: [
        { name: '藏青灰', hex: '#3E4D5D' },
        { name: '云雾浅灰', hex: '#CFD2D0' },
        { name: '栗木棕', hex: '#7A5138' },
      ],
      topColor: '#3E4D5D', bottomColor: '#CFD2D0', bagColor: '#3A3A3D', accColor: '#7A5138',
      partLabels: { top: '轻薄西装', bottom: '浅灰西裤', bag: '方正邮差', shoe: '棕色乐福', accessory: '同色皮带' },
      lines: {
        fit: '肩线贴合不掉肩，裤长盖到鞋面微褶',
        hair: '太短先留到眉毛，留够再约剪发型',
        outfit: '藏青薄西装叠白衬衫，配浅灰直筒裤',
        shoes: '深棕乐福配邮差包，皮带和鞋尽量同色',
        tip: '广州写字楼冷气足，衬衫选防皱免烫款',
      },
    },
    其他: {
      code: 'C-03',
      label: '通勤 · 简约中性',
      top: 'oxfordShirt', topFabric: 'check', innerColor: '#FAF7F0',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'commutePack', shoe: 'loafers', accessory: 'watch',
      shoeColor: '#2E2D2C', soleColor: '#1E1D1C',
      palette: [
        { name: '浅燕麦灰', hex: '#D8D2C5' },
        { name: '深桉树绿', hex: '#3B5E4C' },
        { name: '炭石黑', hex: '#343638' },
      ],
      topColor: '#D8D2C5', bottomColor: '#3B5E4C', bagColor: '#343638', accColor: '#5B4D41',
      partLabels: { top: '牛津衬衫', bottom: '直筒西裤', bag: '极简公文', shoe: '黑色乐福', accessory: '素面腕表' },
      lines: {
        fit: '衬衫解开一颗扣，自然精神不显得僵',
        hair: '耳后顺理干净，配素面耳饰或眼镜框',
        outfit: '燕麦牛津衬衫，配深绿垂感直筒西裤',
        shoes: '黑乐福配极简邮差包，通勤不用换包',
        tip: '第一套先买耐洗纯色，以后添外套好配',
      },
    },
  },
  travel: {
    女: {
      code: 'T-01',
      label: '旅行 · 轻装好拍',
      top: 'windbreaker', topFabric: 'twill', innerColor: '#FBF7EE',
      bottom: 'midiSkirt', bottomFabric: 'twill',
      bag: 'crossbody', shoe: 'boots', accessory: 'scarf',
      shoeColor: '#5B4435', soleColor: '#342720',
      palette: [
        { name: '苔藓橄榄', hex: '#5D6C54' },
        { name: '奶油米白', hex: '#EDE5D5' },
        { name: '暖陶土橘', hex: '#B86442' },
      ],
      topColor: '#5D6C54', bottomColor: '#EDE5D5', bagColor: '#B86442', accColor: '#D89E7A',
      partLabels: { top: '防风外套', bottom: '垂感长裙', bag: '斜挎小包', shoe: '防滑短靴', accessory: '亮色围巾' },
      lines: {
        fit: '厚度留给外套，里面薄搭方便进出室内',
        hair: '戴帽扎低马尾，摘帽拨一下就顺滑',
        outfit: '橄榄防风外套叠薄毛衣，配米白长裙',
        shoes: '防滑短靴大半码，斜挎小包空出双手',
        tip: '带一条亮色围巾换着用，拍照更出片',
      },
    },
    男: {
      code: 'T-02',
      label: '旅行 · 少带耐走',
      top: 'windbreaker', topFabric: 'twill', innerColor: '#F2EFE8',
      bottom: 'cargoTrousers', bottomFabric: 'twill',
      bag: 'crossbody', shoe: 'sneakers', accessory: 'cap',
      shoeColor: '#4E544C', soleColor: '#DCD6CA',
      palette: [
        { name: '雾霾藏蓝', hex: '#4C6478' },
        { name: '卡其沙色', hex: '#C6B497' },
        { name: '暖橙拉链', hex: '#B8653F' },
      ],
      topColor: '#4C6478', bottomColor: '#C6B497', bagColor: '#4D514F', accColor: '#B8653F',
      partLabels: { top: '连帽冲锋', bottom: '耐脏长裤', bag: '胸前斜挎', shoe: '轻量跑鞋', accessory: '防晒帽' },
      lines: {
        fit: '外层留够叠穿余量，弯腰背书包不紧',
        hair: '短发留点额前长度，戴帽子不压塌顶',
        outfit: '藏蓝防风壳叠白T，配耐脏沙色长裤',
        shoes: '走过一万步的旧跑鞋，配斜挎放证件',
        tip: '三件上装轮换五天，行李箱能轻一半',
      },
    },
    其他: {
      code: 'T-03',
      label: '旅行 · 舒适叠穿',
      top: 'windbreaker', topFabric: 'twill', innerColor: '#FAF7EF',
      bottom: 'wideJeans', bottomFabric: 'denim',
      bag: 'crossbody', shoe: 'sneakers', accessory: 'scarf',
      shoeColor: '#EAE2D3', soleColor: '#C8BFA8',
      palette: [
        { name: '浅苔灰绿', hex: '#7A8C78' },
        { name: '中度丹宁', hex: '#637C95' },
        { name: '姜黄围巾', hex: '#C9964B' },
      ],
      topColor: '#7A8C78', bottomColor: '#637C95', bagColor: '#444643', accColor: '#C9964B',
      partLabels: { top: '轻便外套', bottom: '宽松牛仔', bag: '斜挎小包', shoe: '舒适板鞋', accessory: '针织围巾' },
      lines: {
        fit: '上下都留点松量，坐高铁长途不勒腰',
        hair: '带个小抓夹或帽子，风大时省心利落',
        outfit: '灰绿外套叠棉质长袖，配宽松牛仔裤',
        shoes: '耐走板鞋配小斜挎，拿车票手机顺手',
        tip: '按每天走路时间选鞋，新鞋别直接旅行',
      },
    },
  },
  newyear: {
    女: {
      code: 'N-01',
      label: '过年 · 喜气不俗',
      top: 'mandarinCoat', topFabric: 'twill', innerColor: '#FBF6EC',
      bottom: 'midiSkirt', bottomFabric: 'rib',
      bag: 'shoulderBag', shoe: 'maryJane', accessory: 'jewelry',
      shoeColor: '#64342D', soleColor: '#3C201B',
      palette: [
        { name: '酒酿枣红', hex: '#8F3C36' },
        { name: '杏仁米白', hex: '#EFE5D2' },
        { name: '暖金扣饰', hex: '#B99252' },
      ],
      topColor: '#8F3C36', bottomColor: '#EFE5D2', bagColor: '#5B3932', accColor: '#EFE5D2',
      partLabels: { top: '立领短袄', bottom: '米白长裙', bag: '小巧肩包', shoe: '低跟单鞋', accessory: '小巧耳饰' },
      lines: {
        fit: '短款立领配高腰裙，见长辈端庄又精神',
        hair: '半扎发别一枚素夹，露一点耳朵更灵',
        outfit: '枣红盘扣短大衣，叠米白坑条长裙',
        shoes: '低跟玛丽珍配小肩包，走亲戚不累脚',
        tip: '红只用一件就好，其余米白最衬气色',
      },
    },
    男: {
      code: 'N-02',
      label: '过年 · 精神得体',
      top: 'mandarinCoat', topFabric: 'twill', innerColor: '#F7F2E7',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'crossbody', shoe: 'loafers', accessory: 'scarf',
      shoeColor: '#3E2F26', soleColor: '#251C16',
      palette: [
        { name: '暖炭棕褐', hex: '#5D4C40' },
        { name: '米灰针织', hex: '#DFD6C5' },
        { name: '暗砖红', hex: '#9D4438' },
      ],
      topColor: '#5D4C40', bottomColor: '#DFD6C5', bagColor: '#3B3632', accColor: '#9D4438',
      partLabels: { top: '立领夹克', bottom: '暖灰长裤', bag: '皮质斜挎', shoe: '软皮乐福', accessory: '红棕围巾' },
      lines: {
        fit: '立领比连帽显精神，拍照肩背挺得住',
        hair: '提前一周修剪清爽，留到眉毛刚好打理',
        outfit: '深褐立领夹克叠米毛衣，配暖灰直筒裤',
        shoes: '棕皮乐福配小包，长辈看着干净踏实',
        tip: '不想全身穿红，换条砖红围巾就够年味',
      },
    },
    其他: {
      code: 'N-03',
      label: '过年 · 温润新中式',
      top: 'mandarinCoat', topFabric: 'twill', innerColor: '#FAF5EA',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'tote', shoe: 'boots', accessory: 'scarf',
      shoeColor: '#3E332C', soleColor: '#251F1B',
      palette: [
        { name: '墨玉深绿', hex: '#395246' },
        { name: '宣纸米白', hex: '#EDE6D8' },
        { name: '朱砂点缀', hex: '#A64B2C' },
      ],
      topColor: '#395246', bottomColor: '#EDE6D8', bagColor: '#4B4036', accColor: '#A64B2C',
      partLabels: { top: '盘扣外套', bottom: '垂感长裤', bag: '皮质托特', shoe: '圆头短靴', accessory: '朱砂围巾' },
      lines: {
        fit: '挺括短外套搭直裤，坐沙发吃茶也舒展',
        hair: '额前理清爽不遮眉，整体看着有精气神',
        outfit: '墨绿盘扣外套，叠宣纸米白直筒裤',
        shoes: '圆头短靴配托特，顺便装得下年礼小盒',
        tip: '盘扣不用太花哨，平时上班也能接着穿',
      },
    },
  },
  date: {
    女: {
      code: 'Y-01',
      label: '约会 · 柔和有质感',
      top: 'knitTop', topFabric: 'rib', innerColor: '#FAF7F0',
      bottom: 'knitDress', bottomFabric: 'rib',
      bag: 'shoulderBag', shoe: 'maryJane', accessory: 'jewelry',
      shoeColor: '#4A3A32', soleColor: '#2C221D',
      palette: [
        { name: '柔雾奶杏', hex: '#E3D4C0' },
        { name: '浅可可棕', hex: '#8E7360' },
        { name: '雾金细链', hex: '#B9945C' },
      ],
      topColor: '#E3D4C0', bottomColor: '#8E7360', bagColor: '#4A3A32', accColor: '#E9DFCE',
      partLabels: { top: '细坑针织', bottom: '垂感长裙', bag: '腋下小包', shoe: '浅口单鞋', accessory: '细链耳饰' },
      lines: {
        fit: '贴肤不紧勒，留一点肩颈线条更柔和',
        hair: '自然微卷或低扎，别喷太硬的定型',
        outfit: '奶杏细针织衫，配浅可可垂感长裙',
        shoes: '低跟单鞋配小腋下包，吃饭看展都自在',
        tip: '耳饰项链选一样就行，灯光下更有重点',
      },
    },
    男: {
      code: 'Y-02',
      label: '约会 · 松弛干净',
      top: 'knitTop', topFabric: 'rib', innerColor: '#F7F4EE',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'crossbody', shoe: 'loafers', accessory: 'watch',
      shoeColor: '#3B3028', soleColor: '#241D18',
      palette: [
        { name: '燕麦浅咖', hex: '#C7B6A0' },
        { name: '深墨炭灰', hex: '#3D4042' },
        { name: '暖棕表带', hex: '#7A5138' },
      ],
      topColor: '#C7B6A0', bottomColor: '#3D4042', bagColor: '#3C3733', accColor: '#7A5138',
      partLabels: { top: '半高针织', bottom: '直筒休闲', bag: '小巧斜挎', shoe: '哑光乐福', accessory: '皮带腕表' },
      lines: {
        fit: '针织比卫衣斯文，合身不紧最显干净',
        hair: '头发太短留到眉毛，见面前别临时剃短',
        outfit: '燕麦薄针织，配深炭灰直筒休闲裤',
        shoes: '哑光乐福鞋，鞋头擦干净就很加分',
        tip: '不用穿成相亲正装，自己舒服才不拘束',
      },
    },
    其他: {
      code: 'Y-03',
      label: '约会 · 克制温柔',
      top: 'cardigan', topFabric: 'rib', innerColor: '#FAF7F0',
      bottom: 'straightTrousers', bottomFabric: 'twill',
      bag: 'shoulderBag', shoe: 'boots', accessory: 'jewelry',
      shoeColor: '#3E332B', soleColor: '#261F1A',
      palette: [
        { name: '浅灰豆沙', hex: '#BFA79E' },
        { name: '暖白象牙', hex: '#EDE7DB' },
        { name: '暗古铜色', hex: '#8A6B4A' },
      ],
      topColor: '#BFA79E', bottomColor: '#EDE7DB', bagColor: '#3E332B', accColor: '#EDE7DB',
      partLabels: { top: '软糯开衫', bottom: '象牙长裤', bag: '小巧肩包', shoe: '软皮短靴', accessory: '极简细链' },
      lines: {
        fit: '柔软面料弱化棱角，聊起天来更轻松',
        hair: '顺着发流吹蓬松，不刻意就很耐看',
        outfit: '豆沙灰软开衫叠白T，配象牙直筒裤',
        shoes: '圆头短靴配小肩包，饭后散步也不磨脚',
        tip: '选你最常被夸舒服的颜色，不用硬凹',
      },
    },
  },
};

// 风格对配色和情绪的微调（只改 palette + 关键色，保持舒适真实）
const STYLE_PALETTES = {
  简约: null, // 保留默认低饱和色盘
  休闲: [
    { name: '雾灰燕麦', hex: '#CFC8B8' },
    { name: '灰蓝单宁', hex: '#637C95' },
    { name: '陶土橘棕', hex: '#A85C3E' },
  ],
  优雅: [
    { name: '香槟米白', hex: '#EFE6D5' },
    { name: '烟熏灰褐', hex: '#7C6D63' },
    { name: '暗莓豆沙', hex: '#8E4B49' },
  ],
  甜美: [
    { name: '奶油杏粉', hex: '#E8CFC4' },
    { name: '奶白燕麦', hex: '#F3ECE0' },
    { name: '薄荷灰绿', hex: '#7C9D89' },
  ],
  运动: [
    { name: '云灰白', hex: '#D8DDD9' },
    { name: '深石板蓝', hex: '#3D5263' },
    { name: '活力陶红', hex: '#B85A3A' },
  ],
  复古: [
    { name: '姜黄暖棕', hex: '#B8894B' },
    { name: '深胡桃褐', hex: '#5D4433' },
    { name: '墨绿格纹', hex: '#3E5748' },
  ],
  街头: [
    { name: '炭石黑灰', hex: '#3D4043' },
    { name: '水洗浅灰', hex: '#BFC4C7' },
    { name: '铁锈砖红', hex: '#A94B30' },
  ],
  新中式: [
    { name: '宣纸米白', hex: '#ECE4D3' },
    { name: '墨玉竹青', hex: '#3C594B' },
    { name: '朱砂印泥', hex: '#A24632' },
  ],
  '说不清，帮我找': null,
};

const OCCASION_MAP = {
  daily: 'daily',
  commute: 'commute',
  travel: 'travel',
  newyear: 'newyear',
  date: 'date',
  wedding: 'date',
  interview: 'commute',
  other: 'daily',
};

const EXTRA_OCCASION_META = {
  wedding: {
    label: '参加婚礼 · 体面不抢风头',
    overrideTip: '避开大面积纯白，素雅颜色最稳妥',
  },
  interview: {
    label: '面试 · 干净靠谱',
    overrideTip: '先看行业氛围，别穿太新发硬的鞋',
  },
  other: {
    label: '日常 · 按你需求微调',
    overrideTip: '见面先说清要走多久，再决定先试什么',
  },
};

// 安全裁剪到 24 字（按字符数计数），确保任何组合都不越界
export function fitLine(prefix, text, maxLen = 24) {
  const full = `${prefix}${text}`.replace(/\s+/g, '');
  if ([...full].length <= maxLen) return full;
  const chars = [...full];
  return chars.slice(0, maxLen - 1).join('') + '。';
}

function getGoalTip(goals, isSkirt = false) {
  if (!Array.isArray(goals) || goals.length === 0) return null;
  if (goals.includes('显高')) return isSkirt ? '上衣别盖过臀部，腰线越高腿越修长' : '内搭塞进裤腰一点，显高比买厚底鞋稳';
  if (goals.includes('显精神')) return '领口挺括、肩线贴合，一眼就会更精神';
  if (goals.includes('更成熟')) return '少用大印花和卡通，换纯色质感立竿见影';
  if (goals.includes('更年轻')) return '外套里面换件纯白T，看着立马轻松几岁';
  if (goals.includes('更正式')) return isSkirt ? '配低跟单鞋和小巧包，正式度刚刚好' : '把牛仔裤换成垂感直裤，正式度刚刚好';
  if (goals.includes('更随意')) return '袖口卷一折、解开领口扣，立马不拘束';
  if (goals.includes('好打理')) return '选免烫棉混纺和暗扣款，洗完挂干就行';
  return null;
}

function getBudgetTip(budget) {
  if (budget === '300 元以内') return '预算有限先买一件好上衣，下装用旧的';
  if (budget === '300–800 元') return '先配齐一整套能换穿的基础款，不冲动';
  if (budget === '800–1500 元') return '把钱花在外套和鞋子上，穿三年都不过时';
  if (budget === '1500 元以上') return '挑面料挺括、走线细的款式，耐穿更值';
  return null;
}

function getBodyNote(height, weight, gender, isSkirt = false) {
  const h = Number(height);
  const w = Number(weight);
  if (!h || !w) return null;
  const bmi = w / ((h / 100) * (h / 100));
  if (h <= 160 && gender === '女') {
    return isSkirt ? '裙长过膝露脚踝，小个子也能显轻盈' : '裤长九分露出脚踝，小个子也能显利落';
  }
  if (h >= 180) return '挑衣长盖过腰头一截，比例更舒展自然';
  if (bmi >= 24.5) return '面料选有点骨感的，别贴身反而更清爽';
  if (bmi < 18.8) return '内搭稍微选挺括些，肩线撑起来更精神';
  return null;
}

function buildDynamicOutfitText(baseSet, palette, overridePalette) {
  if (!overridePalette) return baseSet.lines.outfit;
  const c0 = palette[0].name.slice(0, 2);
  const c1 = palette[1].name.slice(0, 2);
  const topName = baseSet.partLabels.top || '上装';
  const bottomName = baseSet.partLabels.bottom || '下装';
  return `${c0}${topName}叠白内搭，配${c1}${bottomName}`;
}

export function matchStylistsForOccasion(occasionId) {
  const occ = OCCASIONS.find(o => o.id === occasionId);
  const sceneId = occ?.scene || 'weekend';
  const matched = seedStylists.filter(s => s.status === 'approved' && s.sceneIds.includes(sceneId));
  return matched.length ? matched.slice(0, 2) : seedStylists.slice(0, 2);
}

export function buildImageCard(profile = {}) {
  const occasionId = profile.occasion || 'commute';
  const gender = ['女', '男', '其他'].includes(profile.gender) ? profile.gender : '男';
  const style = STYLES.includes(profile.style) ? profile.style : '简约';
  const goals = Array.isArray(profile.goals) ? profile.goals : [];
  const budget = GOODS_BUDGETS.includes(profile.budget) ? profile.budget : '300–800 元';
  const age = profile.age || '';
  const height = profile.height || '';
  const weight = profile.weight || '';

  const baseKey = OCCASION_MAP[occasionId] || 'daily';
  const baseSet = BASE_OUTFITS[baseKey][gender] || BASE_OUTFITS.daily.男;
  const extra = EXTRA_OCCASION_META[occasionId] || null;

  // 选择配色：如果用户选了明确非默认风格，就微调为该风格色盘
  const overridePalette = STYLE_PALETTES[style];
  const palette = overridePalette ? overridePalette : baseSet.palette;

  const spec = {
    ...baseSet,
    palette,
    topColor: overridePalette ? overridePalette[0].hex : baseSet.topColor,
    bottomColor: overridePalette ? overridePalette[1].hex : baseSet.bottomColor,
    bagColor: overridePalette ? overridePalette[2].hex : baseSet.bagColor,
    accColor: overridePalette ? overridePalette[2].hex : baseSet.accColor,
  };

  // 构建 5 行短句（严格 <= 5 行，每行全文 <= 24 字，图文色盘与裙/裤一致）
  const isSkirt = baseSet.bottom === 'midiSkirt' || baseSet.bottom === 'knitDress';
  const bodyNote = getBodyNote(height, weight, gender, isSkirt);
  const goalTip = getGoalTip(goals, isSkirt);
  const budgetTip = getBudgetTip(budget);

  const rawFit = bodyNote || baseSet.lines.fit;
  const rawOutfit = buildDynamicOutfitText(baseSet, palette, overridePalette);
  const rawTip = extra?.overrideTip || goalTip || budgetTip || baseSet.lines.tip;

  const lines = [
    { tag: '版型', text: fitLine('版型：', rawFit) },
    { tag: '发型', text: fitLine('发型：', baseSet.lines.hair) },
    { tag: '衣着', text: fitLine('衣着：', rawOutfit) },
    { tag: '鞋包', text: fitLine('鞋包：', baseSet.lines.shoes) },
    { tag: '提醒', text: fitLine('提醒：', rawTip) },
  ];

  const occObj = OCCASIONS.find(o => o.id === occasionId) || OCCASIONS[0];
  const subtitleParts = [
    occObj.label,
    gender,
    age || '',
    height ? `${height}cm` : '',
    style !== '说不清，帮我找' ? `偏${style}` : '帮我找方向',
  ].filter(Boolean);

  const stylists = matchStylistsForOccasion(occasionId);
  const title = extra ? extra.label : baseSet.label;
  const svg = renderFlatlaySvg(spec, {
    id: `card-${spec.code}-${Math.abs(style.charCodeAt(0))}`,
    title: `${occObj.label}${gender}生平铺穿搭示意图`,
    showLabels: true,
    showTape: true,
  });

  return {
    code: spec.code,
    title,
    subtitle: subtitleParts.join(' · '),
    occasionLabel: occObj.label,
    gender,
    style,
    budget,
    colors: palette,
    lines,
    svg,
    stylists,
    spec,
  };
}

// 首屏右侧展示用的默认小样 SVG（温柔通勤女款/休闲男款混合，干净耐看）
export function renderHeroCollageSvg() {
  const heroSpec = {
    ...BASE_OUTFITS.commute.女,
    code: 'GZ-01',
    palette: [
      { name: '燕麦米白', hex: '#DDD2BC' },
      { name: '深桉树绿', hex: '#3B5E4C' },
      { name: '暖陶土棕', hex: '#A64B2C' },
    ],
    topColor: '#DDD2BC',
    bottomColor: '#3B5E4C',
    bagColor: '#A64B2C',
    accColor: '#A64B2C',
  };
  return renderFlatlaySvg(heroSpec, {
    id: 'hero-fl',
    title: '广州陪逛平铺穿搭小样示意图',
    showLabels: true,
    showTape: false,
  });
}

// 3 个一键试填示例（让怕填表的人一点就懂）
export const PRESETS = [
  {
    id: 'p-commute-m',
    label: '怕逛街男生 · 通勤',
    profile: {
      occasion: 'commute',
      goals: ['显精神', '好打理'],
      gender: '男',
      age: '25–34 岁',
      height: 175,
      weight: 70,
      style: '简约',
      budget: '300–800 元',
    },
  },
  {
    id: 'p-travel-f',
    label: '女生 · 五天旅行',
    profile: {
      occasion: 'travel',
      goals: ['显高', '好打理'],
      gender: '女',
      age: '25–34 岁',
      height: 160,
      weight: 50,
      style: '休闲',
      budget: '800–1500 元',
    },
  },
  {
    id: 'p-newyear',
    label: '过年见长辈',
    profile: {
      occasion: 'newyear',
      goals: ['显精神', '更正式'],
      gender: '女',
      age: '18–24 岁',
      height: 165,
      weight: 54,
      style: '新中式',
      budget: '300–800 元',
    },
  },
];
