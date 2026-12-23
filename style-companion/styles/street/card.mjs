// 形象卡的规则：卡片处于哪一步、按身高和年龄给哪句话、建议几小时、找哪位搭配师。
// 不碰页面，方便单独测试。照片数据由调用方传入，没有也能运行。

export const HEIGHT = { min: 130, max: 220, unit: 'cm', name: '身高' };
export const WEIGHT = { min: 30, max: 200, unit: 'kg', name: '体重' };

// 空着没问题；填了就要在范围内。返回要显示的提示，没问题时返回空字符串。
export function rangeHint(value, { min, max, unit, name }) {
  if (value === '' || value == null) return '';
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? '' : `${name}请填 ${min}–${max} ${unit}`;
}

// 场合 → 性别 →（选“其他”时）看哪一套 → 出卡
export function cardStep({ occasion, gender, pick }) {
  if (!occasion) return { step: 'start' };
  if (!gender) return { step: 'who' };
  const cut = { 女: 'f', 男: 'm' }[gender] || pick;
  return cut ? { step: 'look', cut, id: `${occasion}-${cut}` } : { step: 'pick' };
}

const hems = {
  trousers: ['裤脚刚碰鞋面就收', '裤子先试原长', '裤子找加长款'],
  any: ['长度先试短一点的', '长度先试原样', '长度找加长款'],
  skirt: ['裙子先试短一点的', '裙子先试原长', '裙子找加长款'],
};
const ages = {
  '18–24 岁': '颜色可以再跳一点',
  '25–34 岁': '挑平时也能穿的',
  '35–44 岁': '料子挑挺一点的',
  '45–54 岁': '肩线合身最要紧',
  '55 岁以上': '鞋要软底、好穿脱',
};

// 身高管长短，年龄段管料子和鞋；两样都没填就没有这句。
// bottom 是照片里的下装（trousers / skirt）；没有照片就不提裤裙。体重不参与。
export function personalLine({ height, age, cut, bottom = 'any' }) {
  const parts = [];
  if (height && !rangeHint(height, HEIGHT)) {
    const [short, tall] = cut === 'f' ? [158, 170] : [168, 182];
    const n = Number(height);
    parts.push(hems[bottom][n < short ? 0 : n > tall ? 2 : 1]);
  }
  if (ages[age]) parts.push(ages[age]);
  return parts.join('，');
}

// 选了形象分析给 3 小时，只解决一件事给 1 小时，其余按一整套算。
export function suggestPlan(services, plans) {
  const id = services.includes('analysis') ? 'image' : services.length === 1 ? 'focus' : 'full';
  return plans.find((p) => p.id === id);
}

const taste = {
  简约: '简约通勤',
  休闲: '休闲运动',
  运动: '休闲运动',
  街头: '休闲运动',
  复古: '复古层次',
  新中式: '复古层次',
};
const reach = (text) => {
  const n = (text.match(/\d+/g) || []).map(Number);
  if (!n.length) return null;
  return n.length > 1 ? n : text.includes('以内') ? [0, n[0]] : [n[0], Infinity];
};

// 先看场合，再看风格和预算；从搭配师卡片点过来的优先保留。
export function suggestStylist(people, { scene, style = '', budget = '', wanted = '' }) {
  const fit = people.filter((p) => p.sceneIds.includes(scene));
  const want = reach(budget);
  const score = (p) => {
    const [low, high] = reach(p.budget);
    return (
      (p.id === wanted ? 10 : 0) +
      (taste[style] === p.styles ? 2 : 0) +
      (want && want[0] < high && want[1] > low ? 1 : 0)
    );
  };
  return fit.reduce((best, p) => (best && score(best) >= score(p) ? best : p), null);
}
