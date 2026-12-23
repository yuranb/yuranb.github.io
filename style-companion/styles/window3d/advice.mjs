// 形象卡的短句：最多三行，每行不超过 24 字。体重只留给搭配师，不进卡片。
export const LIMITS = { height: [120, 220], weight: [30, 200] };

export function measureIn(key, value) {
  const [min, max] = LIMITS[key];
  const n = Number(value);
  return value !== '' && value != null && n >= min && n <= max ? n : null;
}

const AGE = {
  '18–24 岁': '先买能反复穿的',
  '25–34 岁': '肩线要正好合身',
  '35–44 岁': '要能配上旧衣服',
  '45–54 岁': '料子先摸摸看',
  '55 岁以上': '鞋底挑软一点的',
};
// 男女装的常规版长不同，分开看高矮。
const RANGE = { f: [158, 168], m: [168, 178] };
const LENGTH = {
  skirt: ['裙子先试短款', '裙长按常规款试', '裙子先看加长款'],
  trouser: ['裤长多半要改短', '裤脚刚盖住鞋面', '裤子先看加长款'],
};
export function fitLine({ height, age }, { fit = 'f', skirt = false } = {}) {
  const cm = measureIn('height', height);
  const [low, high] = RANGE[fit];
  const length = cm && LENGTH[skirt ? 'skirt' : 'trouser'][cm < low ? 0 : cm <= high ? 1 : 2];
  const parts = [length, AGE[age]].filter(Boolean);
  if (!parts.length) return '';
  return (cm ? `按 ${Math.round(cm)} cm：` : `${age}：`) + parts.join('，');
}

const TIPS = {
  goal: {
    '显高': '上下选相近的颜色，更显长',
    '显精神': '领口和肩线，挑挺一点的',
    '更成熟': '颜色收一收，只留一处亮',
    '更年轻': '颜色亮一档，版型别太板',
    '更正式': '挑料子挺、没有图案的',
    '更随意': '尺码放松一点，别绷着',
    '好打理': '先看洗标，能机洗更省事',
  },
  service: {
    '全面形象分析': '颜色先贴近脸，对着镜子看',
    '发型建议': '先想好每天肯花几分钟打理',
    '服装搭配': '抬手、坐下，都试试松紧',
    '鞋子': '在店里多走几步再定',
    '包和帽子': '把随身东西装进去试试',
    '配饰': '配饰挑一两件就够',
  },
  style: {
    '简约': '全身颜色别超过三种',
    '休闲': '留点松量，坐下也舒服',
    '优雅': { f: '挑垂一点的料子，更柔和', m: '挑垂顺的料子，更利落' },
    '甜美': { f: '颜色换浅一档，更甜一点', m: '想柔和些，颜色换浅一档' },
    '运动': '挑有弹力、好活动的料子',
    '复古': '颜色往棕和墨绿里挑',
    '街头': '上身试大一码，看看肩线',
    '新中式': '版型宽松直身，颜色素一点',
    '说不清，帮我找': '先试两种，留下舒服的那套',
  },
  budget: {
    '300 元以内': '先补缺的那件，别的用旧的配',
    '300–800 元': '先买两件主力，别的慢慢添',
    '800–1500 元': '一整套分两三次买齐也行',
    '1500 元以上': '先买常穿的，不急着买满',
    '先逛再说': '先试不买，合适再定',
  },
};
// 最后改的那一项优先，客人能看到自己的选择马上起作用。
export function tipLine(data, last, fit = 'f') {
  const key = [last, ...Object.keys(TIPS)].find(k => TIPS[k]?.[data[k]]);
  if (!key) return '';
  const tip = TIPS[key][data[key]];
  return typeof tip === 'string' ? tip : tip[fit];
}
export function cardLines(base, data, last, outfit) {
  const extra = [fitLine(data, outfit), tipLine(data, last, outfit.fit)].filter(Boolean);
  return [...base.slice(0, 3 - extra.length), ...extra];
}
