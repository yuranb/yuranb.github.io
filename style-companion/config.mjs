export const SCENES = [
  { id: 'commute', label: '通勤' },
  { id: 'weekend', label: '日常' },
  { id: 'date', label: '约会' },
  { id: 'travel', label: '旅行' },
  { id: 'newyear', label: '过年' },
];

export const CONFIG = {
  brand: '搭伴',
  city: '广州',
  openCities: ['广州'],
  areas: ['天河路商圈', '珠江新城', '北京路', '上下九'],
  hourlyCents: 20000,
  stylistCents: 5000,
  malls: [
    { name: '正佳广场', area: '天河路商圈', address: '广州市天河区天河路228号' },
    { name: '太古汇', area: '天河路商圈', address: '广州市天河区天河路383号' },
    { name: '广州K11购物艺术中心', area: '珠江新城', address: '广州市天河区珠江东路6号' },
    { name: '光明广场', area: '北京路', address: '广州市越秀区北京路商圈' },
    { name: '荔湾广场', area: '上下九', address: '广州市荔湾区上下九商圈，商场公共区域' },
  ],
};

const profiles = [
  ['小禾', '天河路商圈', '简约通勤', '粤语 / 普通话', '刚上班通勤 · 少买多搭', '300–800 元', [10, 21], '4.9'],
  ['阿蓝', '天河路商圈', '休闲运动', '普通话', '日常休闲 · 旅行穿搭', '200–600 元', [12, 20], '4.8'],
  ['木木', '珠江新城', '复古层次', '粤语 / 普通话', '约会 · 过年 · 色彩搭配', '500–1200 元', [11, 19], '4.9'],
  ['阿棠', '珠江新城', '简约通勤', '粤语 / 普通话', '通勤 · 过年 · 换季整理', '400–1000 元', [10, 21], null],
  ['小岚', '北京路', '休闲运动', '粤语', '日常休闲 · 轻便旅行', '200–700 元', [10, 20], '4.8'],
  ['阿青', '北京路', '复古层次', '普通话', '约会 · 过年 · 单品组合', '300–900 元', [11, 21], '4.7'],
  ['小榆', '上下九', '简约通勤', '粤语 / 普通话', '上班通勤 · 基础单品', '200–600 元', [10, 21], null],
  ['阿朴', '上下九', '休闲运动', '粤语 / 普通话', '日常休闲 · 舒适旅行', '200–800 元', [12, 20], '4.8'],
];

// 各写一句“适合谁”，遮住名字也能分清。
const biographies = [
  '刚上班，衣柜里全是卫衣？我帮你配出第一套通勤装。',
  '三件上衣配两条裤子，玩五天不重样。出门前来找我。',
  '喜欢复古，又怕穿得像演戏？分寸我来把握。',
  '换季先别急着买。告诉我你有什么，再看还缺哪件。',
  '行足一日都舒服，先至系好搭配。鞋同裤，我会陪你慢慢试。',
  '买了一直没穿的那件，见面时给我看看照片，我帮你想怎么穿。',
  '预算不多没关系，先把最常穿的几件买对。',
  '不爱逛街的找我。说清楚去哪穿、怕紧还是怕热，我带你直接去试。',
];

const sampleReviews = [
  '没催我买，先问我衣柜里已经有什么。',
  '三件上衣配了五天，行李箱轻了不少。',
  '颜色比我平时敢穿的亮，走在街上又不夸张。',
  '',
  '鞋要行几个圈先决定买唔买，好细心。',
  '压箱底的马甲终于穿出门了。',
  '',
  '说了要好走路，拿来的几双鞋都很舒服。',
];

// 和上面 profiles 里的“擅长”要对得上：能按哪个场合筛到，资料里就写着哪个场合。
const sceneIds = [
  ['commute'], ['weekend', 'travel'], ['date', 'newyear'], ['commute', 'newyear'],
  ['weekend', 'travel'], ['date', 'newyear'], ['commute'], ['weekend', 'travel'],
];

export const seedStylists = profiles.map((profile, index) => {
  const [name, area, styles, languages, scene, budget, available, rating] = profile;
  return {
    id: 's' + (index + 1),
    name,
    city: '广州',
    area,
    styles,
    languages,
    scene,
    sceneIds: sceneIds[index],
    budget,
    available,
    rating,
    sampleReview: sampleReviews[index],
    bio: biographies[index],
    status: 'approved',
    adult: true,
    suspensionReason: '',
  };
});
