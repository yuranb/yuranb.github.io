// 形象卡与价格的计算，全部在内存里完成。
import { CONFIG } from '../config.mjs';
import { OCCASIONS, PLANS } from '../../service-content.mjs';
import { pickPhoto } from '../../outfit-photos.mjs';

export const EMPTY_PROFILE = {
  occasion: '', gender: '', view: '', services: [],
  ageRange: '', heightCm: null, weightKg: null, style: '', budget: '',
};

export const LIMITS = {
  heightCm: { min: 130, max: 210, unit: 'cm', name: '身高' },
  weightKg: { min: 30, max: 180, unit: 'kg', name: '体重' },
};

export const formatYuan = amount => `¥${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
export const hourlyYuan = (config = CONFIG) => config.hourlyCents / 100;
export const planPriceYuan = (hours, config = CONFIG) => (hours * config.hourlyCents) / 100;

// 空着不算错；超出范围或不是整数时给一句提示，数值不进卡片。
export function readMeasure(field, raw) {
  const { min, max, unit, name } = LIMITS[field];
  const text = String(raw ?? '').trim();
  if (!text) return { value: null, error: '' };
  const value = Number(text);
  if (!Number.isInteger(value) || value < min || value > max) {
    return { value: null, error: `${name}请填 ${min}–${max} 之间的整数（${unit}），不想填可以空着。` };
  }
  return { value, error: '' };
}

// 选了形象分析按 3 小时，两项以上按 2 小时，单项 1 小时；没选就不替客人定。
export function recommendPlan(services = [], config = CONFIG) {
  if (!services.length) return null;
  const id = services.includes('analysis') ? 'image' : services.length > 1 ? 'full' : 'focus';
  const plan = PLANS.find(item => item.id === id);
  return { plan, label: `${plan.hours} 小时 · ${formatYuan(planPriceYuan(plan.hours, config))}` };
}

// 照片只有五个场合。面试看通勤，其他看日常；婚礼女款避开奶白长裙，改看过年那套。
function photoOccasion(occasion, gender) {
  if (occasion === 'interview') return 'commute';
  if (occasion === 'wedding') return gender === 'f' ? 'newyear' : 'commute';
  return occasion === 'other' ? 'daily' : occasion;
}

const BORROWED = {
  'wedding-f': '婚礼暂时没有专门的图，先看过年这套',
  'wedding-m': '婚礼暂时没有专门的图，先看通勤这套',
  'interview-f': '面试先看通勤这套',
  'interview-m': '面试先看通勤这套',
  'other-f': '场合见面再细聊，先看日常这套',
  'other-m': '场合见面再细聊，先看日常这套',
};

const OWN_LINES = {
  'wedding-f': ['奶白短外套配深棕百褶裙，够正式', '包选梅子色，有喜气，不抢新人'],
  'wedding-m': ['藏蓝西装配白衬衫，够正式了', '黑皮鞋提前擦亮，公文包可以不带'],
};

// 每套图按身高给一句长度建议：[偏矮, 中等, 偏高]。
const LENGTH_TIPS = {
  'daily-f': ['牛仔裤脚改到鞋面', '牛仔裤按常规长度试', '牛仔裤先找加长码'],
  'daily-m': ['工装裤脚改到鞋面', '工装裤按常规长度试', '工装裤先找加长码'],
  'commute-f': ['半裙先试短一点的', '半裙试到小腿中段', '半裙先试长一点的'],
  'commute-m': ['西裤脚改到鞋面', '西裤按常规长度试', '西装先看袖长够不够'],
  'travel-f': ['羽绒服试短一截的', '羽绒服试到小腿中段', '羽绒服先看袖长'],
  'travel-m': ['工装裤脚收到靴口', '工装裤按常规长度试', '工装裤先找加长码'],
  'newyear-f': ['百褶裙先试短一点的', '百褶裙试到小腿中段', '百褶裙先试长一点的'],
  'newyear-m': ['长裤脚改到靴口', '长裤按常规长度试', '长裤先找加长码'],
  'date-f': ['长裙改短，别拖到地', '长裙试到脚踝上方', '长裙先试长一点的'],
  'date-m': ['直筒裤脚改到鞋面', '直筒裤按常规长度试', '直筒裤先找加长码'],
};
const HEIGHT_BANDS = { f: [158, 168], m: [170, 180] };

const AGE_TIPS = {
  '18–24 岁': '先买常穿的那件',
  '25–34 岁': '挑平时也能穿的',
  '35–44 岁': '肩和腰多试一码',
  '45–54 岁': '贴身的挑软一点',
  '55 岁以上': '鞋先试走两圈',
};

// 身高管长度，年龄段管先顾哪一头，合成一句；都没填就没有这句。
export function fitTip(photo, { heightCm, ageRange }) {
  const age = AGE_TIPS[ageRange] || '';
  if (!heightCm) return age && `${ageRange}，${age}`;
  const [low, high] = HEIGHT_BANDS[photo.gender];
  const tip = LENGTH_TIPS[photo.id][heightCm < low ? 0 : heightCm < high ? 1 : 2];
  return `${heightCm}cm，${tip}${age && `；${age}`}`;
}

function cardFor(profile, gender) {
  const photo = pickPhoto(photoOccasion(profile.occasion, gender), gender);
  const key = `${profile.occasion}-${gender}`;
  const tip = fitTip(photo, profile);
  return {
    photo,
    occasionLabel: OCCASIONS.find(item => item.id === profile.occasion).label,
    borrowed: BORROWED[key] || '',
    colors: photo.colors,
    lines: [...(OWN_LINES[key] || photo.lines).slice(0, tip ? 2 : 3), ...(tip ? [tip] : [])],
  };
}

// status：occasion / gender 表示还差哪一项；choose 表示请客人自己挑；ready 表示出卡。
export function buildCard(profile) {
  if (!profile.occasion) return { status: 'occasion' };
  if (!profile.gender) return { status: 'gender' };
  const gender = { 女: 'f', 男: 'm' }[profile.gender] || profile.view;
  if (!gender) return { status: 'choose', options: ['f', 'm'].map(g => ({ view: g, ...cardFor(profile, g) })) };
  return { status: 'ready', canSwitch: profile.gender === '其他', view: gender, ...cardFor(profile, gender) };
}

export const GUARANTEES = [
  { title: '只在公共商场', text: '见面和逛街都在广州的公共商场里。' },
  { title: '开始前可取消，全额退款', text: '约定开始前、搭配师签到前都能取消。' },
  { title: '不代付，不推销', text: '只收服务费。东西买不买，你说了算。' },
  { title: '双方满 18 岁', text: '客户和搭配师都须年满 18 岁。' },
];

// 钥匙牌正面的“适合谁”，由 config.mjs 里各人的介绍缩短而来；点开看原话。
export const KEY_TAGS = {
  s1: { who: '刚上班，不知先买什么', pattern: 'pinstripe', swatches: ['#28313A', '#EEE7DC', '#9C7E63'], motif: 'collar', occasion: 'commute' },
  s2: { who: '出门几天，想带得少', pattern: 'ripstop', swatches: ['#3E5A4F', '#DCD2C3', '#C28A5B'], motif: 'zip', occasion: 'travel' },
  s3: { who: '爱年代感，又怕像戏服', pattern: 'herringbone', swatches: ['#8A5A2F', '#E9C79B', '#282B28'], motif: 'button', occasion: 'date' },
  s4: { who: '换季了，不知道添什么', pattern: 'ribknit', swatches: ['#7B7469', '#EFE9DF', '#3A4F4A'], motif: 'hanger', occasion: 'commute' },
  s5: { who: '走一整天，脚要舒服', pattern: 'waffle', swatches: ['#4F7276', '#E6DCCD', '#A37B54'], motif: 'sole', occasion: 'daily' },
  s6: { who: '买了衣服，一直没穿', pattern: 'plaid', swatches: ['#8A3B33', '#2A3842', '#E0CEB1'], motif: 'vest', occasion: 'newyear' },
  s7: { who: '预算不多，先买对基本款', pattern: 'selvedge', swatches: ['#2F5480', '#EFEBE3', '#B5855A'], motif: 'pocket', occasion: 'commute' },
  s8: { who: '不爱逛街，怕麻烦', pattern: 'suede', swatches: ['#5B4636', '#DDD4C6', '#B08A62'], motif: 'loafer', occasion: 'daily' },
};
