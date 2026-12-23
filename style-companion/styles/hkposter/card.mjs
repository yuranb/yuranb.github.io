// 形象卡的文字与数字规则。照片数据由调用方传入，这里不依赖照片是否存在。
export const RANGES = {
  height: { min: 140, max: 210, unit: 'cm', label: '身高' },
  weight: { min: 35, max: 160, unit: 'kg', label: '体重' },
};

// 空着返回 null；超出范围返回 { error }，卡片不采用这个数。
export function readMeasure(name, raw, badInput = false) {
  const { min, max, unit, label } = RANGES[name];
  if (badInput) return { error: `${label}请填数字，单位 ${unit}` };
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < min || value > max) {
    return { error: `${label}请填 ${min}–${max} ${unit} 之间的数` };
  }
  return { value };
}

// 照片只拍了五种场合，其余三种借最接近的一套，并在卡片上说明。
// 婚礼不借约会那套：奶白长裙会和新人撞色。
const BORROWED = {
  wedding: ['commute', '赴宴先求得体，别和新人撞色'],
  interview: ['commute', '面试求稳，领口先理平整'],
  other: ['daily', '场合还没定，先从好走动的穿起'],
};
export const photoOccasion = id => BORROWED[id]?.[0] ?? id;

// 按照片里的下装和鞋来说，三档依次是偏矮、居中、偏高。
const HEIGHT = {
  裤: ['裤脚到鞋面就停', '裤脚刚好碰鞋面', '裤长先看够不够'],
  靴: ['裤脚到靴口就停', '裤脚刚搭上靴口', '裤长先看够不够'],
  裙: ['裙摆先试短一点', '裙摆试到小腿肚', '裙子先试长一档'],
  长裙: ['裙摆别拖到鞋面', '裙摆试到脚踝上', '裙子先试长一档'],
};
function bottomKind(items) {
  const has = word => items.some(item => item.includes(word));
  if (has('长裙')) return '长裙';
  if (has('裙')) return '裙';
  return has('靴') ? '靴' : '裤';
}
const AGE = {
  '18–24 岁': '颜色可以放开试',
  '25–34 岁': '一件要能穿两处',
  '35–44 岁': '先看料子再看款',
  '45–54 岁': '挑领口挺一点的',
  '55 岁以上': '先试抬手和走路',
};
const CUTS = { f: [160, 170], m: [170, 180] };

// 身高决定裤长或裙长，年龄段决定先挑什么。两样都没填时返回空。
export function personalLine({ height, age, gender, items = [] }) {
  const [low, high] = CUTS[gender] ?? CUTS.m;
  const fit = height && HEIGHT[bottomKind(items)][height < low ? 0 : height < high ? 1 : 2];
  const taste = AGE[age];
  if (fit && taste) return `${height} cm，${fit}；${taste}。`;
  if (fit) return `你 ${height} cm，${fit}。`;
  if (taste) return `${age}，${taste}。`;
  return '';
}

const STYLE = {
  简约: '想要简约，全身三个颜色就够。',
  休闲: '想要休闲，先挑软一点的料子。',
  优雅: '想要优雅，先看垂不垂、皱不皱。',
  甜美: '想要甜美，换一件浅色上衣就够。',
  运动: '想要运动感，先换一双运动鞋。',
  复古: '想要复古，只留一件有年代感。',
  街头: '想要街头，上衣换宽一号来试。',
  新中式: '想要新中式，先试一件立领或盘扣。',
  '说不清，帮我找': '风格说不清？到店先试两套再说。',
};
export const styleLine = style => STYLE[style] ?? '';

// 照片还没到位时，只说不涉及具体单品的话。
const NO_PHOTO = ['先试整套，再决定买哪件。', '走两圈、坐一坐，舒服再说。'];

// 共用短句有的不带句号，这里补齐。
const stop = line => line && (/[。！？]$/.test(line) ? line : line + '。');

// 最多三行。没填的地方用照片自带的句子补上。
export function cardLines({ photo, occasion, style, ...person }) {
  const own = photo?.lines ?? NO_PHOTO;
  const reason = BORROWED[occasion]?.[1];
  const [first, second, third] = reason ? [reason, ...own] : own;
  return [first, styleLine(style) || second, personalLine({ ...person, items: photo?.items }) || third]
    .filter(Boolean).map(stop).slice(0, 3);
}

const BUDGET = {
  '300 元以内': '先用家里的，只添一件',
  '300–800 元': '先买鞋或下装',
  '800–1500 元': '够搭一套，先试齐再买',
  '1500 元以上': '也先试齐，再挑值得的',
  '先逛再说': '只试不买也可以',
};
// 卡片以外的便条：客人填的每一项都看得见用在哪里。
export function memoRows({ services = [], budget, weight }) {
  return [
    services.length && ['重点看', services.join('、')],
    budget && ['商品预算', `${budget}，${BUDGET[budget]}`],
    weight && ['体重', `${weight} kg，只供搭配师选尺码`],
  ].filter(Boolean);
}
