// 礼宾酒店风格 · 核心数据、价格计算与 10 秒形象卡片生成引擎（纯内存，无外部请求）
import { CONFIG, SCENES, seedStylists } from '../../config.mjs';
import {
  OCCASIONS,
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOALS,
  GOODS_BUDGETS,
  PROFILE_COPY,
} from '../../service-content.mjs';

export {
  CONFIG,
  SCENES,
  seedStylists,
  OCCASIONS,
  SERVICES,
  SERVICE_STEPS,
  PLANS,
  PLAN_NOTE,
  GENDERS,
  AGE_RANGES,
  STYLES,
  GOALS,
  GOODS_BUDGETS,
  PROFILE_COPY,
};

export const GENDER_BODY_DEFAULTS = {
  女: { heightCm: 164, weightKg: 52 },
  男: { heightCm: 176, weightKg: 68 },
  其他: { heightCm: 170, weightKg: 60 },
};

export const DEFAULT_PROFILE = {
  occasion: 'commute',
  services: ['hair', 'outfit', 'shoes', 'bags'],
  gender: '女',
  ageRange: '25–34 岁',
  heightCm: GENDER_BODY_DEFAULTS.女.heightCm,
  weightKg: GENDER_BODY_DEFAULTS.女.weightKg,
  skipBody: false,
  style: '简约',
  budget: '300–800 元',
};

export const REAL_ADVICE_NOTE = {
  tag: '礼宾实在话 · 真实案例口吻',
  quote: '曾有位男客人头发太短，搭配师没硬推荐造型品，只说：“先留到眉毛长度，留好再来设计发型。”',
  sub: '不凑单、不画饼，适合就说适合，暂时不适合也直接说。',
};

export const GUARANTEES = [
  {
    code: 'I',
    title: '只在公共商场',
    text: '仅在广州开放商圈的公共商场见面，不进私人空间。',
  },
  {
    code: 'II',
    title: '签到前取消全额退款',
    text: '行程有变，只要搭配师尚未签到，取消即全额退回。',
  },
  {
    code: 'III',
    title: '不代付不推销',
    text: '只收陪逛搭配服务费，不代付商品，买不买全凭你意。',
  },
  {
    code: 'IV',
    title: '双方满 18 岁',
    text: '客户与搭配师均须年满 18 岁，正经陪逛交流穿搭。',
  },
];

// 8 位搭配师的专属礼宾织物牌（编号、纹样、色条、默认试做场合与风格）
export const STYLIST_PLAQUES = {
  s1: {
    no: 'NO. 01',
    pattern: 'pinstripe',
    fabric: '精纺条纹羊毛',
    swatches: ['#28313A', '#EEE7DC', '#9C7E63'],
    motif: 'collar',
    presetOccasion: 'commute',
    presetStyle: '简约',
  },
  s2: {
    no: 'NO. 02',
    pattern: 'ripstop',
    fabric: '防风斜纹尼龙',
    swatches: ['#3E5A4F', '#DCD2C3', '#C28A5B'],
    motif: 'zip',
    presetOccasion: 'travel',
    presetStyle: '运动',
  },
  s3: {
    no: 'NO. 03',
    pattern: 'herringbone',
    fabric: '人字纹粗花呢',
    swatches: ['#5E3F33', '#D4A16B', '#282B28'],
    motif: 'button',
    presetOccasion: 'date',
    presetStyle: '复古',
  },
  s4: {
    no: 'NO. 04',
    pattern: 'ribknit',
    fabric: '细坑条精梳棉',
    swatches: ['#6B6258', '#EFE9DF', '#3A4F4A'],
    motif: 'hanger',
    presetOccasion: 'commute',
    presetStyle: '简约',
  },
  s5: {
    no: 'NO. 05',
    pattern: 'waffle',
    fabric: '透气华夫格棉',
    swatches: ['#4B6264', '#E6DCCD', '#A37B54'],
    motif: 'sole',
    presetOccasion: 'daily',
    presetStyle: '休闲',
  },
  s6: {
    no: 'NO. 06',
    pattern: 'plaid',
    fabric: '暗调苏格兰格',
    swatches: ['#8A4236', '#2A3842', '#E0CEB1'],
    motif: 'vest',
    presetOccasion: 'newyear',
    presetStyle: '复古',
  },
  s7: {
    no: 'NO. 07',
    pattern: 'selvedge',
    fabric: '原色赤耳丹宁',
    swatches: ['#2F4A66', '#EFEBE3', '#B5855A'],
    motif: 'pocket',
    presetOccasion: 'commute',
    presetStyle: '简约',
  },
  s8: {
    no: 'NO. 08',
    pattern: 'suede',
    fabric: '柔雾牛麂皮',
    swatches: ['#6E5440', '#DDD4C6', '#333633'],
    motif: 'loafer',
    presetOccasion: 'daily',
    presetStyle: '休闲',
  },
};

export function hourlyYuan(config = CONFIG) {
  return config.hourlyCents / 100;
}

export function planPriceYuan(hours, config = CONFIG) {
  return (hours * config.hourlyCents) / 100;
}

export function formatYuan(amount) {
  return `¥${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export function recommendPlan(selectedServices = [], config = CONFIG) {
  const list = Array.isArray(selectedServices) ? selectedServices : [];
  let plan = PLANS[0];
  if (list.includes('analysis') || list.length >= 5) {
    plan = PLANS[2];
  } else if (list.length >= 2) {
    plan = PLANS[1];
  }
  const totalYuan = planPriceYuan(plan.hours, config);
  return {
    plan,
    totalYuan,
    label: `${plan.hours} 小时 · ${formatYuan(totalYuan)}`,
  };
}

// 风格点睛色微调（保留克制的酒店礼宾审美）
const STYLE_ACCENTS = {
  新中式: { name: '朱砂釉', hex: '#8F3E33' },
  复古: { name: '干邑棕', hex: '#8B5A3C' },
  优雅: { name: '香槟金棕', hex: '#A58B68' },
  街头: { name: '暗钴蓝', hex: '#3B5470' },
  甜美: { name: '烟粉陶', hex: '#A6726D' },
  运动: { name: '松石绿', hex: '#4B6B62' },
};

// 24 组模板：8 场合 ×（女 / 男 / 其他）
// 每条内容保证简洁、实在、绝无身材贬低；line.full 严格 ≤ 24 字。
const LOOK_MATRIX = {
  daily: {
    女: {
      title: '松弛有骨感，出门不费力',
      flatlayKey: 'daily_f',
      colors: [
        { role: '主色', name: '燕麦白', hex: '#DDD4C5' },
        { role: '辅助', name: '浅丹宁', hex: '#6E8399' },
        { role: '点睛', name: '焦糖皮', hex: '#8A5B3C' },
      ],
      hair: '齐肩发或低丸子头，留点碎发最省事。',
      items: '针织开衫配白T与直筒牛仔裤，好穿耐洗。',
      shoesBag: '焦糖棕乐福鞋配斜挎小包，腾出双手。',
      remind: '少叠装饰，把领口和袖口理整齐就显精神。',
    },
    男: {
      title: '干净利落，随手穿出门',
      flatlayKey: 'daily_m',
      colors: [
        { role: '主色', name: '灰橄榄', hex: '#5D6659' },
        { role: '辅助', name: '石洗灰', hex: '#7A7D7D' },
        { role: '点睛', name: '本白棉', hex: '#E3DDD2' },
      ],
      hair: '头发太短先留到眉毛长度，再约设计发型。',
      items: '工装衬衫外套叠白T与锥形休闲裤。',
      shoesBag: '白底板鞋配帆布托特，久走不累脚。',
      remind: '裤脚盖到鞋面微堆一点，别拖地也别过短。',
    },
    其他: {
      title: '中性松弛，耐看且好打理',
      flatlayKey: 'daily_u',
      colors: [
        { role: '主色', name: '暖灰卡其', hex: '#8D8273' },
        { role: '辅助', name: '炭石黑', hex: '#343638' },
        { role: '点睛', name: '米白棉', hex: '#E6DFD3' },
      ],
      hair: '顺着发流吹出蓬松感，耳后理干净。',
      items: '微宽松夹克配重磅素T与直筒宽腿裤。',
      shoesBag: '低帮德比或休闲鞋加软质邮差包。',
      remind: '全身色块控制在三色内，看着最清爽。',
    },
  },
  commute: {
    女: {
      title: '从早会到晚风，克制有精神',
      flatlayKey: 'commute_f',
      colors: [
        { role: '主色', name: '深炭灰', hex: '#3B3F42' },
        { role: '辅助', name: '象牙白', hex: '#E7E0D4' },
        { role: '点睛', name: '胡桃棕', hex: '#73533F' },
      ],
      hair: '齐肩发微内扣，吹干就能出门上班。',
      items: '精裁微廓西装叠真丝感上衣与高腰西裤。',
      shoesBag: '低跟乐福鞋配托特包，装下电脑。',
      remind: '广州冷气足，外搭选薄垂感不易皱。',
    },
    男: {
      title: '挺括不紧绷，见客户也稳当',
      flatlayKey: 'commute_m',
      colors: [
        { role: '主色', name: '藏青灰', hex: '#2F3A47' },
        { role: '辅助', name: '烟灰米', hex: '#C7BFB2' },
        { role: '点睛', name: '深咖皮', hex: '#5D4032' },
      ],
      hair: '头发太短先留到眉毛长度，留好再剪层次。',
      items: '挺括短西装或夹克配牛津衬衫与垂感西裤。',
      shoesBag: '暗棕乐福鞋配结构公文包，走动利落。',
      remind: '腰带和鞋尽量同色，整个人立刻整齐。',
    },
    其他: {
      title: '无性别利落线条，早八省心',
      flatlayKey: 'commute_u',
      colors: [
        { role: '主色', name: '深苔黑', hex: '#2C3330' },
        { role: '辅助', name: '暖雾灰', hex: '#B9B1A5' },
        { role: '点睛', name: '旧铜棕', hex: '#86664C' },
      ],
      hair: '干净清爽为主，前额刘海留出呼吸感。',
      items: '无领短西装配直领衬衫与双褶直筒裤。',
      shoesBag: '哑光皮鞋加方形手提托特，线条干净。',
      remind: '材质选垂顺混纺，久坐少褶更体面。',
    },
  },
  travel: {
    女: {
      title: '少带几件，五天穿得不重样',
      flatlayKey: 'travel_f',
      colors: [
        { role: '主色', name: '驼卡其', hex: '#A58665' },
        { role: '辅助', name: '雾墨绿', hex: '#465448' },
        { role: '点睛', name: '暖燕麦', hex: '#E5DDD0' },
      ],
      hair: '戴帽久就扎低马尾，摘帽顺手也好看。',
      items: '防风长风衣内搭薄针织与好走的直筒裤。',
      shoesBag: '厚底防滑短靴配轻便斜挎包与针织帽。',
      remind: '厚度留给外套，进室内脱下仍是完整一套。',
    },
    男: {
      title: '轻装耐穿，城际和拍照都合适',
      flatlayKey: 'travel_m',
      colors: [
        { role: '主色', name: '军苔绿', hex: '#4B5546' },
        { role: '辅助', name: '砂石米', hex: '#C6BAA7' },
        { role: '点睛', name: '炭棕皮', hex: '#5E4638' },
      ],
      hair: '碎短发留到眉骨上方，旅途抓一下即成型。',
      items: '多袋防风夹克叠薄毛衣与耐磨休闲长裤。',
      shoesBag: '轻便短靴或徒步鞋，加一只旅行波士顿包。',
      remind: '挑一深一浅两件内搭，行程三天随时换。',
    },
    其他: {
      title: '一层一减，应对温差最稳妥',
      flatlayKey: 'travel_u',
      colors: [
        { role: '主色', name: '深卡其', hex: '#7A6855' },
        { role: '辅助', name: '海雾灰', hex: '#58666C' },
        { role: '点睛', name: '奶白色', hex: '#E7E0D3' },
      ],
      hair: '好洗好吹为先，配顶纯色棒球帽很加分。',
      items: '宽松壳式外套内搭卫衣与抽绳直筒裤。',
      shoesBag: '缓冲休闲鞋加斜挎小包，腾出双手拿相机。',
      remind: '尽量避开易皱棉麻，箱子里卷着装不占地方。',
    },
  },
  newyear: {
    女: {
      title: '喜庆但不艳俗，长辈看着舒心',
      flatlayKey: 'newyear_f',
      colors: [
        { role: '主色', name: '暖米白', hex: '#E6DCCB' },
        { role: '辅助', name: '暗酒红', hex: '#7D3530' },
        { role: '点睛', name: '哑金棕', hex: '#A88C68' },
      ],
      hair: '半扎发留出两侧弧度，显得温柔有精神。',
      items: '立领盘扣短羊毛外套配垂感中长半身裙。',
      shoesBag: '圆头低跟短靴配复古手拎小方包。',
      remind: '红色放小面积更耐看，不用全身大红。',
    },
    男: {
      title: '体面暖和，串门聚会都不违和',
      flatlayKey: 'newyear_m',
      colors: [
        { role: '主色', name: '深胡桃', hex: '#4B3A31' },
        { role: '辅助', name: '燕麦灰', hex: '#CFC6B8' },
        { role: '点睛', name: '枣褐红', hex: '#743731' },
      ],
      hair: '若头发太短提前留到眉眼间，过年好打理。',
      items: '插肩呢大衣叠半高领针织与深色直筒裤。',
      shoesBag: '枣褐切尔西短靴配硬挺皮质手拿包。',
      remind: '领口露一点枣褐或暗红，节日气韵刚刚好。',
    },
    其他: {
      title: '温润有仪式感，节后也能常穿',
      flatlayKey: 'newyear_u',
      colors: [
        { role: '主色', name: '深松烟', hex: '#373432' },
        { role: '辅助', name: '绢米色', hex: '#DFD4C0' },
        { role: '点睛', name: '绛陶红', hex: '#863B34' },
      ],
      hair: '梳理出自然纹理感，发尾干净利落即可。',
      items: '中式立领短大衣配针织与垂顺宽腿裤。',
      shoesBag: '软皮乐福鞋加绛红围巾与简约托特包。',
      remind: '选一件平时也能穿的红棕配件，绝不压箱底。',
    },
  },
  date: {
    女: {
      title: '柔和不刻意，灯光下自有质感',
      flatlayKey: 'date_f',
      colors: [
        { role: '主色', name: '奶油杏', hex: '#E3D8C8' },
        { role: '辅助', name: '炭石色', hex: '#323130' },
        { role: '点睛', name: '玫瑰木', hex: '#8E5A53' },
      ],
      hair: '松散微卷或低发髻，留一点自然颈线。',
      items: '柔雾短外套配交叠针织与垂感百褶长裙。',
      shoesBag: '窄楦低跟单鞋配精致马鞍斜挎小包。',
      remind: '选柔软贴合不紧绷的面料，坐下聊天更自在。',
    },
    男: {
      title: '放松不邋遢，比平时精致一分',
      flatlayKey: 'date_m',
      colors: [
        { role: '主色', name: '烟棕麂', hex: '#634E40' },
        { role: '辅助', name: '暖黑灰', hex: '#2F3032' },
        { role: '点睛', name: '象牙白', hex: '#E6DFD4' },
      ],
      hair: '头发太短早留到眉毛，见面前两天别硬剃。',
      items: '短款麂皮拉链夹克内搭细针织与深色直裤。',
      shoesBag: '干净低帮皮靴配极简小斜挎或皮质卡包。',
      remind: '香氛和衣褶都要克制，干净比时髦更管用。',
    },
    其他: {
      title: '低调有记忆点，吃饭看展都自在',
      flatlayKey: 'date_u',
      colors: [
        { role: '主色', name: '深栗黑', hex: '#342B28' },
        { role: '辅助', name: '香槟米', hex: '#D8CCBA' },
        { role: '点睛', name: '暗茶绿', hex: '#4B5E56' },
      ],
      hair: '顺毛或微蓬纹理，干净有精神就最动人。',
      items: '软肩西装夹克配贴肤针织与垂坠阔腿裤。',
      shoesBag: '漆感哑光乐福鞋加小号皮质腋下/斜挎包。',
      remind: '首饰留一件点睛就好，别把全身堆太满。',
    },
  },
  wedding: {
    女: {
      title: '端庄不抢戏，室内户外都合宜',
      flatlayKey: 'date_f',
      colors: [
        { role: '主色', name: '雾灰蓝', hex: '#6D7F8E' },
        { role: '辅助', name: '香槟白', hex: '#E6DED1' },
        { role: '点睛', name: '浅铜金', hex: '#A88E6E' },
      ],
      hair: '低盘发或半挽发，露出耳饰更显得体。',
      items: '软呢短披肩外套配垂感中长连衣裙或半裙。',
      shoesBag: '稳跟浅口单鞋配小巧链条/手拿包。',
      remind: '避开纯白大裙摆，把主角留给新人。',
    },
    男: {
      title: '恰如其分的正式，告别死板西装',
      flatlayKey: 'commute_m',
      colors: [
        { role: '主色', name: '石青蓝', hex: '#364454' },
        { role: '辅助', name: '柔米白', hex: '#E7E0D5' },
        { role: '点睛', name: '栗木棕', hex: '#754F38' },
      ],
      hair: '发长合适就抓出清爽侧分，短发留长再修。',
      items: '无垫肩休闲西装配细支衬衫与同色西裤。',
      shoesBag: '擦亮的栗棕乐福鞋，配简洁皮质手拿包。',
      remind: '领带不是必须，松开第一颗扣更轻松自然。',
    },
    其他: {
      title: '优雅有分寸，拍照柔和不突兀',
      flatlayKey: 'commute_u',
      colors: [
        { role: '主色', name: '苔灰绿', hex: '#505E57' },
        { role: '辅助', name: '珍珠米', hex: '#E4DCD0' },
        { role: '点睛', name: '暖古铜', hex: '#997C5E' },
      ],
      hair: '理顺两侧鬓角，整体干净利落即可。',
      items: '轻垂感西装外套配衬衫式内搭与直筒长裤。',
      shoesBag: '低跟软皮鞋配简约硬壳小方包。',
      remind: '草坪婚礼避开细高跟，粗跟平底更安心。',
    },
  },
  interview: {
    女: {
      title: '沉稳有专业感，不穿得像卖保险',
      flatlayKey: 'commute_f',
      colors: [
        { role: '主色', name: '墨炭蓝', hex: '#2E3842' },
        { role: '辅助', name: '纯暖白', hex: '#EAE5DB' },
        { role: '点睛', name: '哑灰棕', hex: '#7C6D60' },
      ],
      hair: '束低马尾或理顺发尾，眉眼露出来显信任。',
      items: '合肩挺括西装配圆领内搭与九分直筒裤。',
      shoesBag: '低跟皮鞋或乐福鞋配简洁矩形公文包。',
      remind: '重点看肩线合不合身，不紧也不垮就对了。',
    },
    男: {
      title: '干练可靠，让面试官聚焦你的话',
      flatlayKey: 'commute_m',
      colors: [
        { role: '主色', name: '深海军蓝', hex: '#2A3440' },
        { role: '辅助', name: '浅雾白', hex: '#E7E4DD' },
        { role: '点睛', name: '黑胡桃', hex: '#4B3A30' },
      ],
      hair: '头发太短提前留到眉毛，见面前保持干净。',
      items: '单排扣合身西装配挺括衬衫与中缝西裤。',
      shoesBag: '深色牛津或乐福鞋，配扁挺文件夹公文包。',
      remind: '坐下时袜子要盖住小腿，细节最显靠谱。',
    },
    其他: {
      title: '干净克制，突出专业与清晰度',
      flatlayKey: 'commute_u',
      colors: [
        { role: '主色', name: '炭石灰', hex: '#383B3E' },
        { role: '辅助', name: '洁米白', hex: '#E8E3DA' },
        { role: '点睛', name: '沉木色', hex: '#6B5849' },
      ],
      hair: '整体利落不遮眼，线上出镜也显精神。',
      items: '精简短西装外套配衬衫与九分垂感西裤。',
      shoesBag: '哑光平底皮鞋加结构方正托特包。',
      remind: '线上采访上半身重点看领口与肩线轮廓。',
    },
  },
  other: {
    女: {
      title: '先建立百搭骨架，再添个性单品',
      flatlayKey: 'daily_f',
      colors: [
        { role: '主色', name: '暖烟灰', hex: '#66615B' },
        { role: '辅助', name: '燕麦米', hex: '#E0D7C9' },
        { role: '点睛', name: '古铜棕', hex: '#8A6749' },
      ],
      hair: '按平时打理时间定长度，不盲目跟风剪短。',
      items: '微廓外套叠素色内搭与高腰直筒下装。',
      shoesBag: '软皮乐福鞋加中等大小通勤/日常包。',
      remind: '不确定场合时，带去和搭配师现场细聊。',
    },
    男: {
      title: '先买对基本款，少走冤枉路',
      flatlayKey: 'daily_m',
      colors: [
        { role: '主色', name: '深卡其灰', hex: '#58534C' },
        { role: '辅助', name: '米灰白', hex: '#DED8CE' },
        { role: '点睛', name: '深海青', hex: '#354957' },
      ],
      hair: '头发太短先留到眉毛长度，留好再约设计。',
      items: '挺括衬衫外套配重磅素T与直筒长裤。',
      shoesBag: '简约皮面运动鞋加结实帆布/皮质托特。',
      remind: '先把衣柜里常穿的两件带来沟通最省钱。',
    },
    其他: {
      title: '以舒适为底色，按需求慢慢补齐',
      flatlayKey: 'daily_u',
      colors: [
        { role: '主色', name: '橄榄灰', hex: '#565A51' },
        { role: '辅助', name: '暖云白', hex: '#E4DDD2' },
        { role: '点睛', name: '鞍皮棕', hex: '#815B41' },
      ],
      hair: '保持发根清爽蓬松，耳侧收干净最耐看。',
      items: '轻挺外套配简洁内搭与直筒长裤。',
      shoesBag: '好走路的低帮鞋加随身轻量斜挎包。',
      remind: '说不清风格没关系，试穿对比一下就清楚。',
    },
  },
};

// 安全裁剪至不超过 maxLen 字符（保证句尾标点自然，不截断半个意群）
function clampLine(text, maxLen = 20) {
  const clean = String(text || '').trim();
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen - 1).replace(/[，、；：]$/, '') + '。';
}

function ratioLineFor(profile) {
  if (profile.skipBody) {
    return '暂不参考身高体重，先按肩线比例试版。';
  }
  const h = Number(profile.heightCm) || 0;
  const w = Number(profile.weightKg) || 0;
  if (h > 0 && h < 162) {
    return '偏小巧，选高腰短外搭把腿线往上提。';
  }
  if (h >= 176) {
    return '偏高挑，长线条和垂感大衣很好撑起来。';
  }
  if (h > 0 && w > 0) {
    const bmi = w / ((h / 100) * (h / 100));
    if (bmi >= 24.5) {
      return '选有筋骨感的微廓直筒，顺身形更利落。';
    }
    if (bmi < 18.8) {
      return '用一点叠穿和挺括肩线，轮廓更舒展。';
    }
  }
  return '肩线合身、腰线清楚，直筒剪裁最稳妥。';
}

function reminderLineFor(baseRemind, profile) {
  if (profile.budget === '300 元以内') {
    return '预算精打细算，先盯版型和领口少堆件。';
  }
  if (profile.style === '说不清，帮我找') {
    return '不确定风格，先试三件中性基本款找感觉。';
  }
  if (profile.style === '新中式') {
    return '用盘扣立领或温润素色点睛，别铺太满。';
  }
  if (profile.style === '复古') {
    return '旧感放一件单品就行，其余保持干净利落。';
  }
  return baseRemind;
}

export function buildImageCard(rawProfile = {}, config = CONFIG) {
  const profile = { ...DEFAULT_PROFILE, ...rawProfile };
  const occasionObj = OCCASIONS.find(o => o.id === profile.occasion) || OCCASIONS[1];
  const genderKey = ['女', '男', '其他'].includes(profile.gender) ? profile.gender : '女';
  const entry = (LOOK_MATRIX[occasionObj.id] || LOOK_MATRIX.commute)[genderKey];

  // 深拷贝配色并按风格动态微调点睛色
  const colors = entry.colors.map(c => ({ ...c }));
  if (STYLE_ACCENTS[profile.style] && profile.style !== '简约' && profile.style !== '休闲') {
    const nextAccent = STYLE_ACCENTS[profile.style];
    if (nextAccent.hex !== colors[0].hex && nextAccent.hex !== colors[1].hex) {
      colors[2] = { role: '点睛', name: nextAccent.name, hex: nextAccent.hex };
    }
  }

  // 每条完整文字（tag + '：' + text）严格 ≤ 24 字（tag 2 字 + '：' 1 字 = 3 字，正文 ≤ 21 字）
  const rawLines = [
    { tag: '比例', text: ratioLineFor(profile) },
    { tag: '发型', text: entry.hair },
    { tag: '穿法', text: entry.items },
    { tag: '鞋包', text: entry.shoesBag },
    { tag: '提醒', text: reminderLineFor(entry.remind, profile) },
  ];

  const lines = rawLines.map(({ tag, text }) => {
    const clamped = clampLine(text, 21);
    return {
      tag,
      text: clamped,
      full: `${tag}：${clamped}`,
    };
  });

  const recommended = recommendPlan(profile.services, config);
  const bodyPart = profile.skipBody
    ? '身高体重略'
    : `${profile.heightCm || 164}cm · ${profile.weightKg || 52}kg`;
  const summaryParts = [
    occasionObj.label,
    genderKey,
    profile.ageRange || '25–34 岁',
    bodyPart,
    profile.style || '简约',
  ];

  return {
    occasionId: occasionObj.id,
    occasionLabel: occasionObj.label,
    genderLabel: genderKey,
    title: entry.title,
    summaryMeta: summaryParts.join(' · '),
    budgetMeta: `参考商品预算 ${profile.budget || '先逛再说'}`,
    flatlayKey: entry.flatlayKey,
    colors,
    lines,
    recommended,
    note: '演示版形象卡，仅在页面内存即时生成，不保存不上传。',
  };
}
