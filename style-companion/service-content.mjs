// 服务内容与客户资料的唯一文案来源：首页、预约表单、订单和建议单都从这里取。
// 演示内容，人物与案例均为虚构。

export const OCCASIONS = [
  { id: 'daily', label: '日常', scene: 'weekend', hint: '例如：平时上课或带娃，想穿得省事又不邋遢。' },
  { id: 'commute', label: '上班通勤', scene: 'commute', hint: '例如：公司不要求正装，但常要见客户。' },
  { id: 'travel', label: '旅行', scene: 'travel', hint: '例如：去哪里、玩几天、当地冷不冷、想拍什么样的照片。' },
  { id: 'newyear', label: '过年', scene: 'newyear', hint: '例如：回老家见长辈，还是和朋友聚会；想不想穿红色。' },
  { id: 'date', label: '约会', scene: 'date', hint: '例如：吃饭还是看展，想显得正式一点还是随意一点。' },
  { id: 'wedding', label: '参加婚礼', scene: 'date', hint: '例如：室内还是户外、对着装有没有要求。' },
  { id: 'interview', label: '面试', scene: 'commute', hint: '例如：什么行业、线上还是现场。' },
  { id: 'other', label: '其他', scene: '', hint: '请说说是什么场合。' },
];

// short 用在预约和订单里：那里“全面形象分析”只指 3 小时的方案，单选这一项就叫“形象分析”。
export const SERVICES = [
  { id: 'analysis', label: '全面形象分析', short: '形象分析', desc: '看肤色、脸型、身形比例和平时习惯，找出适合你的颜色、版型和风格方向。' },
  { id: 'hair', label: '发型建议', desc: '结合脸型、发量和你愿意花多少时间打理，推荐长度、刘海和发色。只给建议，不剪不染。' },
  { id: 'outfit', label: '服装搭配', desc: '上衣、下装、外套或裙子，陪你在店里试，说清楚为什么合适。' },
  { id: 'shoes', label: '鞋子', desc: '按场合和要走多少路来选，顺便把裤长、裙长配好。' },
  { id: 'bags', label: '包和帽子', desc: '大小、颜色跟整套衣服配得上，也装得下你要带的东西。' },
  { id: 'accessories', label: '配饰', desc: '项链、手链、耳饰、腰带、围巾，挑一两件点睛，不堆砌。' },
];

export const SERVICE_STEPS = [
  { title: '先说说你的情况', text: '选好场合，填身高、体重、年龄段、喜欢的风格和预算。不想说的可以空着。' },
  { title: '见面聊清楚', text: '在约好的商场见面。搭配师对着你的资料，再问问平时怎么穿、最想改变什么。' },
  { title: '从头到脚搭一遍', text: '发型给建议，衣服和鞋子进店试，再配上包、帽子和首饰。买不买由你决定。' },
  { title: '带走一张形象卡片', text: '这次的搭配、发型和鞋包放在一页上。选全面形象分析并约满 3 小时，会给你颜色、版型建议和两套搭配。' },
];

// core 是这一档的核心服务，少一项就不再叫这个名字，改叫“自定义”。
// 只建议时长，价格一律用现有的 price(hours, config) 计算，不在这里写金额。
export const PLANS = [
  { id: 'focus', hours: 1, title: '解决一件事', text: '比如挑一件外套，或者给一条裙子配鞋和包。', services: ['outfit'], core: ['outfit'] },
  { id: 'full', hours: 2, title: '从头到脚搭一套', text: '围绕一个场合，把发型建议、衣服、鞋、包和配饰配齐。', services: ['hair', 'outfit', 'shoes', 'bags', 'accessories'], core: ['hair', 'outfit', 'shoes'] },
  { id: 'image', hours: 3, title: '全面形象分析', text: '给你颜色和版型建议，再搭两套衣服。', services: ['analysis', 'hair', 'outfit', 'shoes', 'bags', 'accessories'], core: ['analysis', 'outfit'] },
];
const hasCore = (plan, services) => plan.core.every(id => services.includes(id));
// 方案由时长和服务推出来：核心服务不齐，或时长不在三档里，都算自定义。
export function planFor(hours, services = []) {
  return PLANS.find(plan => plan.hours === hours && hasCore(plan, services));
}
// 要不要给颜色、版型和两套搭配。名字、星号、结束校验和卡片都看同一份核心服务；约得更久也照给。
export function givesTwoLooks(hours, services = []) {
  const plan = PLANS.find(entry => entry.id === 'image');
  return hours >= plan.hours && hasCore(plan, services);
}
export const planTitle = (hours, services) => planFor(hours, services)?.title || '自定义';
export const PLAN_NOTE = '时长是建议，能试几套要看商场和当天情况。服务费不含商品，也不保证一定买到。';

export const GENDERS = ['女', '男', '其他'];
export const AGE_RANGES = ['18–24 岁', '25–34 岁', '35–44 岁', '45–54 岁', '55 岁以上'];
export const STYLES = ['简约', '休闲', '优雅', '甜美', '运动', '复古', '街头', '新中式', '说不清，帮我找'];
export const GOALS = ['显高', '显精神', '更成熟', '更年轻', '更正式', '更随意', '好打理'];
export const GOODS_BUDGETS = ['300 元以内', '300–800 元', '800–1500 元', '1500 元以上', '先逛再说'];

export const PROFILE_COPY = {
  title: '说说你的情况',
  lead: '带 * 的必填，别的可以空着。',
  privacy: '身高、体重、年龄段和性别，搭配师接单后才能看到，订单取消或拒单后不再显示。演示版只存在你自己的浏览器里，请勿填写姓名和联系方式。',
  more: '再多说一点（选填）',
  moreReason: '尺码更准，见面也省时间',
  avoidPlaceholder: '例如：不穿高跟鞋，不喜欢太紧的。',
  sizePlaceholder: '例如：上衣 M，裤子 28，鞋 38',
};

// 形象建议单：搭配师填写，客户在订单里查看。
export const PLAN_SHEET_FIELDS = [
  { id: 'analysis', label: '整体分析', service: null, placeholder: '适合的颜色、版型和风格方向，以及原因。' },
  { id: 'hair', label: '发型建议', service: 'hair', placeholder: '长度、刘海、发色和打理方法。' },
  { id: 'outfit', label: '服装搭配', service: 'outfit', placeholder: '上衣、下装、外套怎么配。' },
  { id: 'shoes', label: '鞋子', service: 'shoes', placeholder: '鞋型、颜色和尺码提醒。' },
  { id: 'bags', label: '包和帽子', service: 'bags', placeholder: '大小、颜色和用法。' },
  { id: 'accessories', label: '配饰', service: 'accessories', placeholder: '戴什么，什么不用戴。' },
  { id: 'next', label: '以后怎么买', service: null, optional: true, placeholder: '下次先添什么，哪些不用再买。' },
];

export const SAMPLE_SHEET = {
  badge: '示例建议单 · 人物虚构',
  title: '第一次去哈尔滨，玩五天',
  facts: ['旅行', '女', '25–34 岁', '162 cm', '喜欢简约', '商品预算 800–1500 元'],
  sheet: {
    analysis: '平时穿得偏宽松，上半身容易显厚。这次把厚度留给外套，里面穿薄而暖的，再把腰线提高一点。主色用燕麦色和深绿，靠近脸的地方少用灰色。',
    hair: '帽子戴得久，扎低马尾最省事。想剪的话，到锁骨的长度比较合适，摘了帽子也容易理顺。',
    outfit: '长款羽绒服，里面是贴身羊毛衫，下面配加绒直筒裤。进了室内脱掉外套，也是完整的一套。',
    shoes: '防滑的厚底短靴，大半码，给厚袜子留位置。',
    bags: '能盖住耳朵的针织帽，加一个斜挎小包，两只手都能空出来。',
    accessories: '项链会被围巾挡住，这次不用戴。换一条颜色亮的围巾，拍照更好看。',
    next: '羊毛衫和直筒裤回广州还能穿，配一件薄外套就行。下次先添一双平时走路的鞋。',
  },
};

// 形象卡片：给客户看的一页小传单，10 秒看完。每行不超过 24 字，最多 5 行，加 3 个颜色和一张搭配图。
// PLAN_SHEET_FIELDS 是旧的长版，不再直接展示给客户。
export const CARD_LINE_MAX = 24;
export const CARD_DETAIL_MAX = 300;
export const CARD_FIELDS = [
  { id: 'summary', label: '一句话', services: null, placeholder: '例如：上身利落，下身宽松，显高。' },
  { id: 'hairNow', label: '头发现在', services: ['hair'], placeholder: '例如：太短先不动，两侧修干净。' },
  { id: 'hairNext', label: '留长以后', services: ['hair'], optional: true, placeholder: '例如：留到眉毛，再约一次设计。' },
  { id: 'extras', label: '鞋包配饰', services: ['shoes', 'bags', 'accessories'], placeholder: '例如：白色板鞋，深色斜挎包。' },
  { id: 'next', label: '下次先添', services: null, optional: true, placeholder: '例如：一件深蓝薄外套。' },
];
// 选填，默认收起，客户想细看才展开。
export const CARD_DETAIL = { id: 'detail', label: '想多了解一点', placeholder: '为什么这样搭、尺码提醒、哪些不用再买。' };

// 3 小时“全面形象分析”多出的内容，存在 order.imagePlan。
// 旧版页面遇到 sheet 里不认识的字段会清空全部订单，所以不能并进 sheet。
export const IMAGE_FIELDS = [
  { id: 'colors', label: '适合的颜色', placeholder: '例如：雾蓝、米白，脸边少用灰。' },
  { id: 'cut', label: '适合的版型', placeholder: '例如：腰线提高，裤子选直筒。' },
];
export const SECOND_SUMMARY = { id: 'secondSummary', label: '这套一句话', placeholder: '不写就用照片的标题。' };
export const SAMPLE_IMAGE = {
  f: { colors: '雾蓝、米白、深棕，脸边少用灰', cut: '腰线提高，选直筒裤或 A 字裙' },
  m: { colors: '藏蓝、松绿、炭灰，少穿全身黑', cut: '肩线合身，裤脚刚好搭到鞋面' },
};

export const SAMPLE_CARDS = [
  {
    id: 'travel-f', badge: '示例 · 人物虚构', title: '去哈尔滨玩五天', facts: ['旅行', '女', '162 cm'],
    card: {
      summary: '厚度留给外套，里面薄而暖。', hairNow: '扎低马尾，戴帽子也不乱。', hairNext: '想剪就到锁骨，摘帽好理顺。',
      extras: '防滑短靴，斜挎包空出双手。', next: '一双平时走路的鞋。',
      detail: '短靴大半码，给厚袜子留位置。项链会被围巾挡住，这次不用戴。羊毛衫和直筒裤回广州还能穿。',
    },
    look: { outer: ['puffer', 'oat'], top: ['knit', 'cream'], bottom: ['straight', 'charcoal'], shoes: ['ankleboot', 'brown'], bag: ['crossbody', 'forest'], hat: ['beanie', 'forest'], accessory: ['scarf', 'wine'] },
  },
  {
    id: 'daily-m', badge: '示例 · 人物虚构', title: '平时上班也能穿', facts: ['日常', '男', '175 cm'],
    card: {
      summary: '颜色少一点，版型合身就精神。', hairNow: '现在偏短，先别再剪。', hairNext: '留到眉毛，再约一次设计。',
      extras: '白色板鞋，深色双肩包。', next: '一件深蓝薄外套。',
      detail: '刘海留到眉毛，才有长度做层次。留的时候每个月把两侧和后颈修干净，不会显得邋遢。',
    },
    look: { outer: ['jacket', 'navy'], top: ['tee', 'white'], bottom: ['straight', 'charcoal'], shoes: ['sneaker', 'white'], bag: ['backpack', 'black'], accessory: ['watch', 'black'] },
  },
];
