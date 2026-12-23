// 形象卡片的内容：衣物、颜色、短句。纯数据与纯函数，不碰页面。
export const COLORS = {
  white: ['米白', '#f1ede2'], snow: ['白色', '#f7f7f4'], oat: ['燕麦', '#d9c9ac'], camel: ['驼色', '#b98650'], brown: ['深棕', '#5a3a28'], black: ['黑色', '#24262a'],
  grey: ['浅灰', '#b4b8ba'], char: ['炭灰', '#50555b'], navy: ['藏蓝', '#26375c'], denim: ['牛仔蓝', '#4f7199'], sky: ['浅蓝', '#a9c6de'], green: ['墨绿', '#2c5344'], olive: ['橄榄绿', '#77784a'],
  red: ['正红', '#bb2a22'], wine: ['酒红', '#7d2731'], rose: ['藕粉', '#d9a6a3'], amber: ['姜黄', '#d79a2f'], lilac: ['淡紫', '#b5a6cd'], teal: ['孔雀蓝', '#1f6f77'],
};
export const PIECES = { shirt: '衬衫', tee: 'T 恤', knit: '针织衫', cardigan: '开衫', blazer: '西装', coat: '大衣', jacket: '夹克', puffer: '羽绒服', cn: '盘扣外套', trousers: '西裤', jeans: '牛仔裤', skirt: '半裙', dress: '连衣裙', sneaker: '运动鞋', loafer: '乐福鞋', derby: '皮鞋', heel: '尖头平底鞋', tote: '托特包', saddle: '斜挎包', backpack: '双肩包', handbag: '手提包', beanie: '针织帽', bucket: '渔夫帽', scarf: '围巾', necklace: '项链', watch: '手表' };

// 顺序：外套、内搭、下装、鞋、包、配饰。写法 “衣物 主色 辅色”
const L = (title, colors, ...items) => ({ title, colors: colors.split(' '), items });
export const LOOKS = {
  daily: {
    女: L('省事，也不邋遢', 'sky white camel', 'cardigan sky', 'tee white', 'jeans denim', 'sneaker white', 'tote camel', 'necklace white'),
    男: L('换掉旧 T 恤，就精神了', 'navy white olive', 'jacket olive', 'tee white', 'jeans navy', 'sneaker white', 'tote black', 'watch brown'),
    其他: L('先把基本款穿对', 'white denim camel', 'shirt sky', 'tee white', 'jeans denim', 'sneaker white', 'tote camel', 'watch brown'),
  },
  commute: {
    女: L('进办公室，见客户都行', 'navy white camel', 'blazer navy', 'knit white', 'trousers oat', 'loafer brown', 'tote camel', 'necklace white'),
    男: L('不用领带，也够正式', 'char sky brown', 'blazer char', 'shirt sky', 'trousers navy', 'derby brown', 'tote brown', 'watch black'),
    其他: L('利落一点，话都好说', 'char white teal', 'blazer char', 'shirt white', 'trousers black', 'loafer black', 'tote teal', 'watch black'),
  },
  travel: {
    女: L('带得少，拍照不重样', 'amber white green', 'puffer amber', 'knit white', 'trousers green', 'sneaker white', 'saddle brown', 'beanie green'),
    男: L('一件外套，走五天', 'green oat black', 'puffer green', 'knit oat', 'jeans navy', 'sneaker black', 'backpack olive', 'beanie amber'),
    其他: L('先保暖，再谈好看', 'teal oat amber', 'puffer teal', 'knit oat', 'jeans denim', 'sneaker white', 'backpack amber', 'scarf amber'),
  },
  newyear: {
    女: L('红色穿一件，就够喜庆', 'red white camel', 'coat camel', 'knit red', 'skirt white', 'loafer brown', 'handbag wine', 'necklace white'),
    男: L('红色穿里面，见长辈刚好', 'navy wine grey', 'coat navy', 'knit wine', 'trousers grey', 'derby brown', 'saddle brown', 'scarf grey'),
    其他: L('有年味，也不像红包', 'red char oat', 'cn red', 'knit oat', 'trousers char', 'loafer black', 'tote oat', 'scarf oat'),
  },
  date: {
    女: L('像平时的你，更好看点', 'rose wine white', 'cardigan white', '', 'dress rose', 'heel wine', 'handbag wine', 'necklace white'),
    男: L('干净，比隆重更要紧', 'brown white navy', 'jacket brown', 'knit white', 'trousers navy', 'loafer brown', 'saddle black', 'watch brown'),
    其他: L('舒服了，人就自然', 'lilac white char', 'cardigan lilac', 'tee white', 'trousers char', 'loafer black', 'saddle black', 'necklace white'),
  },
  wedding: {
    女: L('好看，但不抢新娘', 'teal oat white', 'blazer oat', '', 'dress teal', 'heel oat', 'handbag oat', 'necklace white'),
    男: L('正式到位，不像伴郎', 'navy white wine', 'blazer navy', 'shirt white', 'trousers navy', 'derby brown', '', 'watch brown'),
    其他: L('体面，又坐得住', 'green white brown', 'blazer green', 'shirt white', 'trousers char', 'loafer brown', 'handbag brown', 'watch brown'),
  },
  interview: {
    女: L('让人先记住你说的话', 'char white navy', 'blazer char', 'shirt white', 'trousers char', 'loafer black', 'tote navy', 'watch black'),
    男: L('合身，比贵更重要', 'navy white black', 'blazer navy', 'shirt white', 'trousers char', 'derby black', 'tote black', 'watch black'),
    其他: L('整齐利落，不抢话', 'navy sky black', 'blazer navy', 'shirt sky', 'trousers black', 'loafer black', 'tote black', 'watch black'),
  },
  other: {
    女: L('先搭稳，再加一点亮', 'green white amber', 'shirt green', 'tee white', 'skirt oat', 'loafer brown', 'saddle brown', 'scarf amber'),
    男: L('先搭稳，再加一点亮', 'green white amber', 'jacket green', 'tee white', 'trousers oat', 'sneaker white', 'saddle brown', 'bucket amber'),
    其他: L('先搭稳，再加一点亮', 'teal white amber', 'jacket teal', 'tee white', 'jeans navy', 'sneaker white', 'backpack amber', 'bucket amber'),
  },
};

// 风格只换一两件，场合的底子不动
const SWAP = {
  休闲: (i, g) => { i[3] = 'sneaker white'; }, 优雅: (i, g) => { i[3] = g === '女' ? 'heel black' : 'loafer brown'; i[5] = g === '女' ? 'necklace white' : 'scarf oat'; },
  甜美: i => { i[4] = 'handbag rose'; i[5] = 'scarf rose'; }, 运动: i => { i[3] = 'sneaker sky'; i[4] = 'backpack char'; }, 复古: i => { i[4] = 'saddle camel'; i[5] = 'scarf amber'; },
  街头: i => { i[0] = 'jacket black'; i[3] = 'sneaker red'; i[5] = 'bucket olive'; }, 新中式: (i, g) => { i[0] = g === '男' ? 'cn navy' : 'cn green'; },
};
const SLOTS = ['outer', 'inner', 'bottom', 'shoes', 'bag', 'extra'];
export function outfit({ occasion = 'daily', gender, style } = {}) {
  const look = (LOOKS[occasion] || LOOKS.other)[gender || '其他'], items = [...look.items];
  SWAP[style]?.(items, gender);
  return { title: look.title, colors: look.colors.map(k => COLORS[k]), items: items.map((s, i) => { if (!s) return null; const [id, a] = s.split(' '); return { slot: SLOTS[i], id, name: PIECES[id], color: COLORS[a], main: a }; }).filter(Boolean) };
}
const named = i => i.color[0] + i.name;

export function planFor(services = [], plans) {
  const need = services.includes('analysis') ? 'image' : services.length === 1 ? 'focus' : 'full';
  return plans.find(p => p.id === need);
}
function fit({ height, weight }, items) {
  const bmi = height && weight ? weight / (height / 100) ** 2 : 0, dress = items.some(i => i.id === 'dress' || i.id === 'skirt');
  if (bmi >= 26) return dress ? '腰线提高，料子选垂一点的' : '选直筒，不选紧身，更利落';
  if (bmi && bmi < 18.5) return '里外多叠一层，更有精神';
  if (!height) return '尺码见面试了再定，不猜';
  if (height < 162) return dress ? '腰线提高一点，腿会显长' : '上衣塞进裤腰，腿会显长';
  if (height < 176) return dress ? '裙长到小腿中间，刚好' : '裤长到鞋面，别堆在脚踝';
  return '外套可以长一点，你撑得起';
}
function hair({ gender, age }) {
  const senior = age && /^(45|55)/.test(age);
  if (gender === '男') return senior ? '两侧剪短，顶上留一点' : '太短先别剪，留到眉毛再约';
  if (gender === '女') return senior ? '短发留点蓬松，好打理' : '留到锁骨，能扎也能放';
  return '先不剪，见面看脸型再说';
}
const BUY = { '300 元以内': '先买鞋，其他用旧衣服配', '300–800 元': '先买外套，包用现有的', '800–1500 元': '外套和鞋先买，配饰以后补', '1500 元以上': '一次配齐，挑能穿几季的', '先逛再说': '先试不买，把尺码记下来' };

// 一张卡片最多 5 行短句（含标题），每行不超过 24 字
export function card(profile) {
  const o = outfit(profile), by = s => o.items.find(i => i.slot === s), a = by('outer'), b = by('inner') || by('bottom');
  return { ...o, lines: [['衣服', `${named(a)}，配${named(b)}`], ['版型', fit(profile, o.items)], ['头发', hair(profile)], ['先买', BUY[profile.budget] || '先看衣柜，缺什么再买']] };
}

// 平铺位置（以画布宽为 1），从下往上叠
const PLACE = { inner: [.70, .27, .47, 5], bottom: [.67, .77, .46, 3], outer: [.31, .34, .60, -4], bag: [.40, .92, .29, 5], shoes: [.145, .93, .235, -6], extra: [.905, .53, .17, 8] };
const COATS = { coat: [.31, .39, .66, -3], dress: [.68, .62, .66, 3], skirt: [.68, .80, .47, 3], puffer: [.31, .35, .62, -4], necklace: [.60, .20, .0, 0] };
export function flatlay(o) {
  const dress = o.items.some(i => i.id === 'dress');
  return ['inner', 'bottom', 'outer', 'bag', 'shoes', 'extra'].map(s => o.items.find(i => i.slot === s)).filter(Boolean).map(i => {
    let [x, y, s, r] = COATS[i.id]?.[2] ? COATS[i.id] : PLACE[i.slot]; if (dress && i.slot === 'outer') y = .33;
    return { id: i.id, x, y, s, r, c: tones(i.id, i.main) };
  });
}
const SECOND = { sneaker: '#8c9399', loafer: '#2a1f1b', derby: '#241a17', heel: '#d9c3a6', jeans: '#d9a050', blazer: '#2d3036', coat: '#4a3528', jacket: '#23262a', puffer: '#23262a', cn: '#e0b04a', backpack: '#2b2d2f', watch: '#24262a', belt: '#24262a', mirror: '#24262a' };
export const tones = (id, key) => [id === 'necklace' ? '#e0b04a' : COLORS[key][1], SECOND[id] || '#4a3528', id === 'necklace' ? '#fbf6ea' : '#f3efe4', '#dcab48'];
