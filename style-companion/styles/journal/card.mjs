// 形象卡的内容：图、颜色和单品都以共用照片 ../../outfit-photos.mjs 为准，这里只负责挑哪一套、写哪三句。
// 纯函数，不碰页面；照片数据由调用方传入，缺照片时也能给出不提具体单品的卡片。

import { AGE_RANGES, GOODS_BUDGETS, OCCASIONS } from '../../service-content.mjs';
import { seedStylists } from '../../config.mjs';

export const MAX_LINE = 24;
export const LOOK_OCCASIONS = ['daily', 'commute', 'travel', 'newyear', 'date'];
export const LOOK_GENDERS = ['女', '男'];

// 没有单独照片的场合，借最接近的一套，并在卡片上写明。
const BORROWED = { wedding: 'date', interview: 'commute' };

export const RANGES = {
  height: { min: 140, max: 210, unit: '厘米', example: 165 },
  weight: { min: 35, max: 150, unit: '公斤', example: 60 },
};

export const occasionLabel = id => OCCASIONS.find(o => o.id === id)?.label ?? '';

// 数字框：空着可以；超出范围给提示，不拿来写建议。
export function readNumber(kind, raw) {
  const { min, max, unit, example } = RANGES[kind];
  const text = String(raw ?? '').trim();
  if (!text) return { value: null, error: '' };
  const value = Number(text);
  if (!Number.isFinite(value) || value < min || value > max) {
    return { value: null, error: `请填 ${min}–${max} ${unit}，例如 ${example}；不想填就空着。` };
  }
  return { value: Math.round(value), error: '' };
}

// 先弄清看哪一套；缺哪样就回来问哪样。
export function resolveLook(profile = {}) {
  const { occasion, gender } = profile;
  if (!occasion) return { need: 'occasion' };
  const lookOccasion = occasion === 'other' ? profile.lookOccasion : (BORROWED[occasion] ?? occasion);
  if (!LOOK_OCCASIONS.includes(lookOccasion)) return { need: 'lookOccasion' };
  if (!gender) return { need: 'gender' };
  const lookGender = LOOK_GENDERS.includes(gender) ? gender : profile.lookGender;
  if (!LOOK_GENDERS.includes(lookGender)) return { need: 'lookGender' };
  return { need: null, occasion: lookOccasion, gender: lookGender, borrowed: lookOccasion !== occasion };
}

const KINDS = [
  ['bottom', /裤|裙/],
  ['shoes', /鞋|靴|乐福|德比/],
  ['bag', /包|托特/],
  ['hat', /帽/],
  ['inner', /内搭|打底/], // 只当里衣，不推荐先买
  ['outer', /外套|大衣|西装|羽绒|夹克|风衣|开衫/],
  ['top', /衫|T ?恤|毛衣|针织|卫衣|短袖|上衣|背心|POLO/i],
];
// 购买建议里用短名，读起来快；认不出就用照片里的全名。
const NOUNS = /(羽绒服|羽绒外套|西装外套|短外套|外套|大衣|夹克|开衫|衬衫|高领衫|高领毛衣|翻领短袖|内搭|针织衫|毛衣|卫衣|背心|polo ?衫|t ?恤|牛仔裤|工装裤|休闲裤|西装裤|西裤|直筒裤|长裤|吊带长裙|百褶裙|半身裙|半裙|连衣裙|长裙|乐福鞋|帆布鞋|德比鞋|皮鞋|低帮鞋|平底鞋|板鞋|运动鞋|徒步鞋|短靴|户外靴|雪地靴|登山靴)/i;
export const shortName = item => item.match(NOUNS)?.[0] ?? item;

const kindOf = item => KINDS.find(([, pattern]) => pattern.test(item))?.[0] ?? 'other';

export function sortItems(items = []) {
  const found = {};
  for (const item of items) found[kindOf(item)] ??= item;
  return found;
}

const isSkirt = found => /裙/.test(found.bottom ?? '');

// 身高和年龄合成一句试穿建议；体重不参与。
const AGE_FIT = {
  '18–24 岁': '别图大一号',
  '25–34 岁': '坐下试试勒不勒',
  '35–44 岁': '抬手试试肩膀',
  '45–54 岁': '腰上留一指松量',
  '55 岁以上': '弯腰走几步再定',
};

function heightFit(height, gender, skirt) {
  if (!height) return '';
  const [short, tall] = gender === '女' ? [160, 170] : [170, 180];
  if (height < short) return skirt ? '裙长可改短两指' : '裤脚改到不堆褶';
  if (height >= tall) return skirt ? '先看裙长够不够' : '先看裤长够不够';
  return skirt ? '裙长先按原样试' : '裤脚刚碰鞋面';
}

export function fitLine({ height, age }, gender, found = {}) {
  const parts = [heightFit(height, gender, isSkirt(found)), AGE_FIT[age] ?? ''].filter(Boolean);
  return `试穿：${parts.length ? parts.join('，') : '肩线对准，坐下抬手都试试'}`;
}

// 预算决定先买哪件，目标决定怎么挑，两样都看得见。
const GOAL_PICK = {
  显高: found => {
    if (/吊带|连衣/.test(found.bottom ?? '')) return '外搭选短一点';
    return isSkirt(found) ? '裙腰选高一点' : '裤腰选高一点';
  },
  显精神: () => '肩线要合身',
  更成熟: () => '少选大图案',
  更年轻: () => '别选太紧的',
  更正式: () => '挑不易皱的',
  更随意: () => '挑料子软的',
  好打理: () => '挑能机洗的',
};

function budgetPicks(budget, found) {
  const list = (...kinds) => kinds.map(kind => found[kind]).filter(Boolean).map(shortName);
  const pair = items => [items.slice(0, 2).join('和'), ...items].filter(Boolean);
  switch (budget) {
    case GOODS_BUDGETS[0]: return ['先买', pair(list('top', 'outer', 'bottom').slice(0, 1))];
    case GOODS_BUDGETS[1]: return ['先买', pair([...list('top', 'outer').slice(0, 1), ...list('bottom')])];
    case GOODS_BUDGETS[2]: return ['先买', pair([...list('outer', 'top').slice(0, 1), ...list('shoes')])];
    case GOODS_BUDGETS[3]: return ['预算够', ['整套一次配齐']];
    case GOODS_BUDGETS[4]: return ['先试', ['整套上身，不急着买']];
    default: return ['先买', pair(list('outer', 'top').slice(0, 1))];
  }
}

const length = text => [...text].length;

export function buyLine({ budget, goal }, found = {}) {
  const [verb, options] = budgetPicks(budget, found);
  const how = GOAL_PICK[goal]?.(found) ?? '';
  const heads = options.length ? options : ['最常穿的那件'];
  for (const head of heads) {
    const line = `${verb}：${[head, how].filter(Boolean).join('，')}`;
    if (length(line) <= MAX_LINE) return line;
  }
  return how ? `${verb}：最常穿的那件，${how}` : `${verb}：最常穿的那件`;
}

// 照片自带的第一句说清这一套；没有照片就不说单品。
export function buildCard(profile = {}, photo = null) {
  const look = resolveLook(profile);
  if (look.need) return { need: look.need };
  const found = sortItems(photo?.items);
  const lines = [
    ...(photo?.lines?.length ? [{ key: 'look', text: photo.lines[0] }] : []),
    { key: 'fit', text: fitLine(profile, look.gender, found) },
    { key: 'buy', text: buyLine(profile, found) },
  ];
  const picked = occasionLabel(profile.occasion);
  const shown = occasionLabel(look.occasion);
  const own = profile.occasion === 'other'; // 客人自己挑的那套，不用再说明是借来的
  return {
    need: null,
    look,
    title: photo?.title ?? `${own ? shown : picked}这一套`,
    subtitle: [picked, `${look.gender}款`, profile.style && profile.style !== '说不清，帮我找' ? `偏${profile.style}` : ''].filter(Boolean).join(' · '),
    note: look.borrowed && !own ? `${picked}先参考${shown}这套` : '',
    colors: photo?.colors?.slice(0, 3) ?? [],
    items: photo?.items ?? [],
    lines,
  };
}

// 按场合挑两位；风格对得上的排前面。
export function matchStylists(profile = {}) {
  const look = resolveLook(profile);
  const scene = OCCASIONS.find(o => o.id === (look.occasion ?? profile.occasion))?.scene;
  const list = seedStylists.filter(s => s.status === 'approved' && (!scene || s.sceneIds.includes(scene)));
  const hit = s => (profile.style && s.styles.includes(profile.style) ? 0 : 1);
  return [...list].sort((a, b) => hit(a) - hit(b)).slice(0, 2);
}

// 三个一键试填示例。
export const PRESETS = [
  { id: 'commute-m', label: '怕逛街的上班族', profile: { occasion: 'commute', goal: '显精神', gender: '男', age: AGE_RANGES[1], height: 175, weight: 70, style: '简约', budget: GOODS_BUDGETS[1] } },
  { id: 'travel-f', label: '去冷的地方玩五天', profile: { occasion: 'travel', goal: '好打理', gender: '女', age: AGE_RANGES[1], height: 158, weight: 50, style: '休闲', budget: GOODS_BUDGETS[2] } },
  { id: 'newyear-m', label: '过年回家见长辈', profile: { occasion: 'newyear', goal: '更正式', gender: '男', age: AGE_RANGES[3], height: 168, weight: 68, style: '说不清，帮我找', budget: GOODS_BUDGETS[1] } },
];
