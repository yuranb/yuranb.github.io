export const CONFIG = {
  brand: '搭伴', city: '广州', openCities: ['广州'],
  areas: ['天河路商圈', '珠江新城', '北京路', '上下九'],
  hourlyCents: 20000, stylistCents: 5000,
  malls: [
    { name: '正佳广场', area: '天河路商圈', address: '广州市天河区天河路228号' },
    { name: '太古汇', area: '天河路商圈', address: '广州市天河区天河路383号' },
  ],
};
export const seedStylists = [
  { id: 's1', name: '小禾', city: '广州', area: '天河路商圈', styles: '简约通勤', languages: '粤语 / 普通话', bio: '从衣橱里真正需要的单品开始，陪你找到适合日常的搭配。', scene: '初入职场 · 胶囊衣橱', available: [10, 21], status: 'approved', adult: true, verification: '实名已核验（模拟）', student: '学生认证已通过（模拟）', rating: '4.9', review: '会先听预算和需求，建议很实用。' },
  { id: 's2', name: '阿蓝', city: '广州', area: '天河路商圈', styles: '休闲运动', languages: '普通话', bio: '重视舒适度、预算和重复穿搭，一起把逛街变得轻松。', scene: '周末休闲 · 旅行穿搭', available: [12, 20], status: 'approved', adult: true, verification: '实名已核验（模拟）', student: '未申请学生认证', rating: '4.8', review: '没有推销，试穿过程很轻松。' },
  { id: 's3', name: '木木', city: '广州', area: '天河路商圈', styles: '复古层次', languages: '粤语 / 普通话', bio: '用颜色与层次发现新组合，帮你整理自己的穿衣思路。', scene: '换季选购 · 色彩搭配', available: [11, 19], status: 'approved', adult: true, verification: '实名已核验（模拟）', student: '学生认证已通过（模拟）', rating: '4.9', review: '讲解清楚，也尊重我的选择。' },
];
