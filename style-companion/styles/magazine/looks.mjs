// 形象卡片的内容：场合 × 性别各一套。每行不超过 24 字。
// 单件写法：[款式, 颜色, 副色?]
const C = {
  ox: '#741420', white: '#efeee9', cream: '#e4dac6', oat: '#c9b999', camel: '#b98a55', ink: '#22262e', navy: '#2b3650',
  char: '#46484d', grey: '#7d8085', denim: '#5f7ea6', indigo: '#33466a', olive: '#5a5f45', pine: '#2f463c', sage: '#8b9b90',
  brown: '#5a3424', tan: '#a86f3e', black: '#26262a', sky: '#b9c9d8', blush: '#d3a9a2', gold: '#d4b06e', rust: '#93492a',
};
const N = { [C.ox]: '酒红', [C.white]: '白', [C.cream]: '米白', [C.oat]: '燕麦', [C.camel]: '驼色', [C.ink]: '墨色', [C.navy]: '深蓝', [C.char]: '深灰', [C.grey]: '中灰',
  [C.denim]: '牛仔蓝', [C.indigo]: '靛蓝', [C.olive]: '军绿', [C.pine]: '墨绿', [C.sage]: '灰绿', [C.brown]: '深棕', [C.tan]: '焦糖', [C.black]: '黑', [C.sky]: '浅蓝', [C.blush]: '灰粉', [C.gold]: '金色', [C.rust]: '铁锈' };
export const colorName = value => N[value] || '';

const look = (title, outer, inner, bottom, shoes, bag, extra, colors, wear, carry) =>
  ({ title, parts: { outer, inner, bottom, shoes, bag, extra }, colors, wear, carry });

const LOOKS = {
  daily: {
    女: look('出门不用想', ['trucker', C.denim], ['tee', C.white], ['wide', C.oat], ['sneakers', C.white], ['tote', C.tan], null,
      [C.denim, C.white, C.oat], '牛仔外套敞开穿，里面白T恤就够', '白球鞋走一天，托特包什么都装'),
    男: look('出门不用想', ['trucker', C.olive], ['tee', C.white], ['trousers', C.ink], ['sneakers', C.white], ['backpack', C.black], null,
      [C.olive, C.white, C.ink], '白T恤加军绿外套，天天能穿', '白球鞋擦干净，比买新的管用'),
  },
  commute: {
    女: look('见客户也不慌', ['blazer', C.char], ['shirt', C.white], ['wide', C.grey], ['loafers', C.black], ['tote', C.brown], ['jewelry', C.gold],
      [C.char, C.white, C.brown], '西装配白衬衫，外套要合肩', '乐福鞋配托特包，电脑也放得下'),
    男: look('见客户也不慌', ['blazer', C.navy], ['shirt', C.sky], ['trousers', C.char], ['loafers', C.brown], ['belt', C.brown], ['watch', C.brown],
      [C.navy, C.sky, C.brown], '深蓝西装配浅蓝衬衫，不打领带', '皮带和鞋用同一种棕'),
  },
  travel: {
    女: look('箱子轻一半', ['down', C.pine], ['turtle', C.cream], ['jeans', C.indigo], ['boots', C.brown], ['crossbody', C.tan], ['beanie', C.ox],
      [C.pine, C.cream, C.ox], '羽绒服管冷，里面高领薄一点', '短靴防滑，小包斜挎，手空出来'),
    男: look('箱子轻一半', ['down', C.ink], ['knit', C.oat], ['trousers', C.olive], ['boots', C.brown], ['backpack', C.char], ['beanie', C.ox],
      [C.ink, C.oat, C.olive], '厚度交给羽绒服，里面穿薄的', '一双短靴，一个双肩包，够了'),
  },
  newyear: {
    女: look('红一点就够', ['coat', C.camel], ['knit', C.ox], ['wide', C.cream], ['boots', C.black], ['crossbody', C.brown], ['jewelry', C.gold],
      [C.ox, C.camel, C.cream], '红色穿在里面，长辈喜欢你也自在', '短靴好走，拜年一天不累'),
    男: look('红一点就够', ['coat', C.char], ['turtle', C.ox], ['trousers', C.ink], ['boots', C.brown], null, ['scarf', C.grey],
      [C.ox, C.char, C.ink], '红色留给高领衫，用大衣压住它', '短靴配围巾，进门一脱就利落'),
  },
  date: {
    女: look('像你，又比平时好看', ['dress', C.ox], null, null, ['flats', C.black], ['crossbody', C.black], ['jewelry', C.gold],
      [C.ox, C.black, C.gold], '一条裙子就是一整套，不用再加', '平底鞋舒服，散步也不怕远'),
    男: look('像你，又比平时好看', ['blazer', C.brown], ['turtle', C.cream], ['jeans', C.indigo], ['loafers', C.black], null, ['watch', C.black],
      [C.brown, C.cream, C.indigo], '西装配高领，比衬衫松弛', '皮鞋擦亮，手表戴一块就好'),
  },
  wedding: {
    女: look('得体，不抢新娘', ['dress', C.sage], null, null, ['flats', C.tan], ['crossbody', C.brown], ['jewelry', C.gold],
      [C.sage, C.tan, C.brown], '灰绿长裙，喜气但不抢新娘', '平底鞋站得住，小包放手机就行'),
    男: look('得体，不抢新郎', ['blazer', C.char], ['shirt', C.white], ['trousers', C.char], ['loafers', C.black], ['belt', C.black], ['watch', C.black],
      [C.char, C.white, C.black], '深灰一整套，白衬衫要熨平', '黑皮鞋配黑皮带，别的不用加'),
  },
  interview: {
    女: look('先让人记住你', ['blazer', C.navy], ['shirt', C.white], ['trousers', C.char], ['flats', C.black], ['tote', C.black], null,
      [C.navy, C.white, C.char], '深蓝西装，肩膀合身最要紧', '平底鞋走得稳，包要放得下简历'),
    男: look('先让人记住你', ['blazer', C.navy], ['shirt', C.white], ['trousers', C.grey], ['loafers', C.black], ['belt', C.black], null,
      [C.navy, C.white, C.grey], '深蓝上衣配灰裤，不用穿全黑', '鞋和皮带都用黑的，不会错'),
  },
};
LOOKS.other = { 女: { ...LOOKS.daily.女, title: '先从舒服开始' }, 男: { ...LOOKS.daily.男, title: '先从舒服开始' } };
const NEUTRAL = look('按你舒服的来', ['trucker', C.ink], ['knit', C.oat], ['trousers', C.char], ['sneakers', C.white], ['tote', C.brown], null,
  [C.ink, C.oat, C.char], '外套、毛衣、直筒裤，谁穿都好看', '白球鞋配大包，走一天没问题');

const HAIR = {
  女: { daily: '低马尾就好，露出脖子显利落', commute: '头发别到耳后，脸更清楚', travel: '戴帽子的日子，扎低马尾最省事', newyear: '提前一周修，别赶在除夕前', date: '洗干净吹蓬松，比卷发自然', wedding: '半扎起来，低头也不挡脸', interview: '扎起来，回答时手别碰头发' },
  男: { daily: '太短先别剪，留到眉毛再设计', commute: '两侧修短，上面留一点', travel: '帽子压过的头发，沾水抓一抓', newyear: '提前一周剪，长出来才自然', date: '提前三天剪，别当天剪', wedding: '前一周修，当天少抹发油', interview: '露出额头，看着精神' },
};
const GOAL = {
  显高: '鞋和裤子一个颜色，腿更长', 显精神: '靠近脸的那件，颜色浅一点', 更成熟: '少图案，选有领子的', 更年轻: '露出脚踝，鞋子选轻的',
  更正式: '先换鞋，皮鞋最管用', 更随意: '袖子卷两圈，下摆放出来', 好打理: '挑不用熨的料子，机洗最省心',
};
const BUDGET = {
  '300 元以内': '只添一件，其余用家里的', '300–800 元': '先买鞋，再买一件上衣', '800–1500 元': '钱花在外套，里面穿基本款',
  '1500 元以上': '一次配齐一套，别零散买', '先逛再说': '先试三件，不急着买',
};
// 风格只动一两处：换一件的颜色，或者把鞋换轻。
const STYLE = {
  简约: {}, 休闲: { light: 1 }, 优雅: { bag: C.ox }, 甜美: { inner: C.blush }, 运动: { light: 1, bag: C.black },
  复古: { inner: C.rust, bag: C.brown }, 街头: { light: 1, bag: C.black, bottom: C.black }, 新中式: { inner: C.pine, bag: C.black }, '说不清，帮我找': {},
};

export const fitNote = height => !height ? '肩线对齐肩膀，其余都好说'
  : height < 163 ? '外套到大腿中段，别盖过膝盖' : height > 177 ? '长外套你压得住，放心试' : '长短都能穿，先看肩线合不合';

export function buildLook(answers) {
  const { occasion, gender, style, goal, budget, height } = answers;
  const base = gender === '其他' ? NEUTRAL : LOOKS[occasion.id][gender];
  const formal = ['wedding', 'interview'].includes(occasion.id), change = STYLE[style] || {};
  const parts = { ...base.parts }, colors = [...base.colors];
  let carry = base.carry;
  for (const key of ['inner', 'bag', 'bottom']) if (change[key] && parts[key] && !(formal && key === 'inner')) {
    const old = parts[key][1]; parts[key] = [parts[key][0], change[key], parts[key][2]];
    if (parts[key][0] === 'belt') parts[key][1] = old;
    else { const at = colors.indexOf(old); if (!colors.includes(change[key])) colors[at < 0 ? 2 : at] = change[key]; }
  }
  if (change.light && !formal && parts.shoes[0] !== 'sneakers') { parts.shoes = ['sneakers', C.white]; carry = '鞋换成白球鞋，整套就松下来了'; }
  // 三个颜色只写图里真有的，缺了就从穿着里补。
  const worn = Object.values(parts).filter(Boolean).map(part => part[1]);
  const shown = [...new Set([...colors.filter(color => worn.includes(color)), ...worn])].slice(0, 3);
  const hair = gender === '其他' ? '存几张喜欢的发型，见面时一起看' : (HAIR[gender][occasion.id] || HAIR[gender].daily);
  return {
    title: base.title, parts, colors: shown,
    lines: [
      ['穿', base === NEUTRAL || !change.inner || !parts.inner || formal ? base.wear : `里面换成${colorName(change.inner)}，外面照旧`],
      ['配', carry], ['头发', hair],
      ['版型', goal ? GOAL[goal] : fitNote(height)], ['先买', budget ? BUDGET[budget] : '先看衣柜，再决定添什么'],
    ],
  };
}
export const ALL = { LOOKS, NEUTRAL, HAIR, GOAL, BUDGET, STYLE };
