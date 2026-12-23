export const SCENES = [
  { id: 'commute', label: '通勤' },
  { id: 'weekend', label: '周末' },
  { id: 'date', label: '约会' },
  { id: 'travel', label: '旅行' },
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
  ['小禾', '天河路商圈', '简约通勤', '粤语 / 普通话', '初入职场 · 胶囊衣橱', '300–800 元', [10, 21], '4.9'],
  ['阿蓝', '天河路商圈', '休闲运动', '普通话', '周末休闲 · 旅行穿搭', '200–600 元', [12, 20], '4.8'],
  ['木木', '珠江新城', '复古层次', '粤语 / 普通话', '换季选购 · 色彩搭配', '500–1200 元', [11, 19], '4.9'],
  ['阿棠', '珠江新城', '简约通勤', '粤语 / 普通话', '日常通勤 · 换季整理', '400–1000 元', [10, 21], null],
  ['小岚', '北京路', '休闲运动', '粤语', '日常休闲 · 轻便出行', '200–700 元', [10, 20], '4.8'],
  ['阿青', '北京路', '复古层次', '普通话', '色彩搭配 · 单品组合', '300–900 元', [11, 21], '4.7'],
  ['小榆', '上下九', '简约通勤', '粤语 / 普通话', '日常衣橱 · 基础单品', '200–600 元', [10, 21], null],
  ['阿朴', '上下九', '休闲运动', '粤语 / 普通话', '周末休闲 · 舒适穿搭', '200–800 元', [12, 20], '4.8'],
];

const biographies = [
  '从通勤场景出发，帮你梳理可重复组合的基础单品。',
  '把舒适度和活动需求放在前面，交流周末及旅行的轻便搭配。',
  '用配色和层次尝试复古组合，也说明日常重复穿搭的思路。',
  '围绕换季通勤，逐件讨论现有衣服与新单品怎样组合。',
  '从走路和出行的舒适度出发，挑选日常休闲单品。',
  '陪你比较颜色、面料和层次，让复古单品能融入平日衣橱。',
  '按日常场景整理基础单品，优先讨论容易互搭的组合。',
  '关注周末活动和穿着便利，把休闲运动单品搭成日常组合。',
];

const sceneIds = [
  ['commute'], ['weekend', 'travel'], ['date'], ['commute'],
  ['weekend', 'travel'], ['date'], ['commute'], ['weekend', 'travel'],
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
    sampleReview: rating ? '会先听预算和需求，建议讲解清楚。' : '',
    bio: biographies[index],
    status: 'approved',
    adult: true,
    suspensionReason: '',
  };
});
