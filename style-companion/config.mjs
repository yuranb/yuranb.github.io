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
  ['小禾', '天河路商圈', '简约通勤', '粤语 / 普通话', '初入职场通勤 · 胶囊衣橱', '300–800 元', [10, 21], '4.9'],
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
  '刚上班，不知道通勤装先买哪几件？可以找我。',
  '要出门玩几天，想带得少又不重样，我来帮你配。',
  '喜欢有点年代感的衣服，又怕穿得像戏服，我帮你把握分寸。',
  '换季不知道添什么？先看你已经有的，再决定买不买。',
  '行足一日都舒服，先至系好搭配。鞋同裤，我会陪你慢慢试。',
  '有件衣服买了一直没穿？给我看看，我帮你想几种穿法。',
  '预算不多，想先把基本款买对，我陪你一件件挑。',
  '不爱逛街、怕麻烦的人找我。说清楚去哪、要多舒服，剩下我来找。',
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
