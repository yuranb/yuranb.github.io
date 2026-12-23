// 形象卡片的内容：衣物、颜色、短句。纯数据与纯函数，不碰页面。
export const COLORS = {
  white: ['米白', '#f1ede2'], snow: ['白色', '#f7f7f4'], oat: ['燕麦', '#d9c9ac'], camel: ['驼色', '#b98650'], brown: ['深棕', '#5a3a28'], black: ['黑色', '#24262a'],
  grey: ['浅灰', '#b4b8ba'], char: ['炭灰', '#50555b'], navy: ['藏蓝', '#26375c'], denim: ['牛仔蓝', '#4f7199'], sky: ['浅蓝', '#a9c6de'], green: ['墨绿', '#2c5344'], olive: ['橄榄绿', '#77784a'],
  red: ['正红', '#bb2a22'], wine: ['酒红', '#7d2731'], rose: ['藕粉', '#d9a6a3'], amber: ['姜黄', '#d79a2f'], lilac: ['淡紫', '#b5a6cd'], teal: ['孔雀蓝', '#1f6f77'],
};
export const PIECES = { shirt: '衬衫', tee: 'T 恤', knit: '针织衫', cardigan: '开衫', blazer: '西装', coat: '大衣', jacket: '夹克', puffer: '羽绒服', cn: '盘扣外套', trousers: '西裤', jeans: '牛仔裤', skirt: '半裙', dress: '连衣裙', sneaker: '运动鞋', loafer: '乐福鞋', derby: '皮鞋', heel: '尖头平底鞋', tote: '托特包', saddle: '小挎包', messenger: '邮差包', backpack: '双肩包', handbag: '手提包', beanie: '针织帽', bucket: '渔夫帽', scarf: '围巾', necklace: '项链', watch: '手表' };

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
    男: L('红色穿里面，见长辈刚好', 'navy wine grey', 'coat navy', 'knit wine', 'trousers grey', 'derby brown', 'messenger brown', 'scarf grey'),
    其他: L('有年味，也不像红包', 'red char oat', 'cn red', 'knit oat', 'trousers char', 'loafer black', 'tote oat', 'scarf oat'),
  },
  date: {
    女: L('像平时的你，更好看点', 'rose wine white', 'cardigan white', '', 'dress rose', 'heel wine', 'handbag wine', 'necklace white'),
    男: L('干净，比隆重更要紧', 'brown white navy', 'jacket brown', 'knit white', 'trousers navy', 'loafer brown', 'messenger black', 'watch brown'),
    其他: L('舒服了，人就自然', 'lilac white char', 'cardigan lilac', 'tee white', 'trousers char', 'loafer black', 'saddle black', 'necklace white'),
  },
  wedding: {
    女: L('好看，但不抢新娘', 'teal oat camel', 'blazer oat', '', 'dress teal', 'heel oat', 'handbag camel', 'necklace white'),
    男: L('正式到位，不像伴郎', 'navy white brown', 'blazer navy', 'shirt white', 'trousers navy', 'derby brown', '', 'watch brown'),
    其他: L('体面，又坐得住', 'green white brown', 'blazer green', 'shirt white', 'trousers char', 'loafer brown', 'handbag brown', 'watch brown'),
  },
  interview: {
    女: L('让人先记住你说的话', 'char white navy', 'blazer char', 'shirt white', 'trousers char', 'loafer black', 'tote navy', 'watch black'),
    男: L('合身，比贵更重要', 'navy white black', 'blazer navy', 'shirt white', 'trousers char', 'derby black', 'tote black', 'watch black'),
    其他: L('整齐利落，不抢话', 'navy sky black', 'blazer navy', 'shirt sky', 'trousers black', 'loafer black', 'tote black', 'watch black'),
  },
  other: {
    女: L('先搭稳，再加一点亮', 'green white amber', 'shirt green', 'tee white', 'skirt oat', 'loafer brown', 'saddle brown', 'scarf amber'),
    男: L('先搭稳，再加一点亮', 'green white amber', 'jacket green', 'tee white', 'trousers oat', 'sneaker white', 'messenger brown', 'bucket amber'),
    其他: L('先搭稳，再加一点亮', 'teal white amber', 'jacket teal', 'tee white', 'jeans navy', 'sneaker white', 'backpack amber', 'bucket amber'),
  },
};

// 旅行分冷热：上面 travel 是冷的地方，这里是热的地方
const HOT = {
  女: L('薄的叠着穿，防晒也凉快', 'sky white camel', 'shirt sky', 'tee white', 'skirt oat', 'sneaker white', 'tote camel', 'bucket olive'),
  男: L('热天穿两层，薄的就行', 'white navy olive', 'shirt white', 'tee navy', 'trousers oat', 'sneaker white', 'backpack olive', 'bucket olive'),
  其他: L('少带厚的，别忘了帽子', 'green white amber', 'shirt green', 'tee white', 'jeans denim', 'sneaker white', 'backpack amber', 'bucket amber'),
};
export const CLIMATES = [['cold', '冷的地方'], ['hot', '热的地方']];
// 没选冷热时照冷的地方画，但写明气温未定
export const climateName = id => CLIMATES.find(c => c[0] === id)?.[1] || '气温未定，先按冷的地方示意';
const isHot = p => p.occasion === 'travel' && p.climate === 'hot';

// 风格只换一两件，场合的底子不动
const SWAP = {
  休闲: (i, g) => { i[3] = 'sneaker white'; }, 优雅: (i, g) => { i[3] = g === '女' ? 'heel black' : 'loafer brown'; i[5] = g === '女' ? 'necklace white' : 'scarf oat'; },
  甜美: i => { i[4] = 'handbag rose'; i[5] = 'scarf rose'; }, 运动: i => { i[3] = 'sneaker sky'; i[4] = 'backpack char'; }, 复古: (i, g) => { i[4] = g === '男' ? 'messenger camel' : 'saddle camel'; i[5] = 'scarf amber'; },
  街头: i => { i[0] = 'jacket black'; i[3] = 'sneaker red'; i[5] = 'bucket olive'; }, 新中式: (i, g) => { i[0] = g === '男' ? 'cn navy' : 'cn green'; },
};
const SLOTS = ['outer', 'inner', 'bottom', 'shoes', 'bag', 'extra'];
const vivid = k => { const [r, g, b] = [1, 3, 5].map(i => parseInt(COLORS[k][1].slice(i, i + 2), 16)); return Math.max(r, g, b) - Math.min(r, g, b); };
// 换过单品就从身上重新取三色：主衣、下装，再加一件最亮眼的，优先取换上的那件。项链是金色，不算
function palette(items, base) {
  const parts = items.map((s, i) => s && { id: s.split(' ')[0], key: s.split(' ')[1], i, fresh: s !== base.items[i] }).filter(p => p && p.id !== 'necklace');
  if (!parts.some(p => p.fresh)) return base.colors;
  const rest = parts.filter(p => p.i !== 0 && p.i !== 2).sort((a, b) => b.fresh - a.fresh || vivid(b.key) - vivid(a.key));
  return [...new Set([...parts.filter(p => p.i === 0 || p.i === 2), ...rest].map(p => p.key))].slice(0, 3);
}
export function outfit({ occasion = 'daily', gender, style, climate } = {}) {
  const hot = isHot({ occasion, climate }), look = (hot ? HOT : LOOKS[occasion] || LOOKS.other)[gender || '其他'], items = [...look.items];
  SWAP[style]?.(items, gender);
  if (hot) { if (/^jacket/.test(items[0])) items[0] = look.items[0]; if (/^scarf/.test(items[5])) items[5] = look.items[5]; } // 热的地方不加夹克和围巾
  return { title: look.title, colors: palette(items, look).map(k => COLORS[k]), items: items.map((s, i) => { if (!s) return null; const [id, a] = s.split(' '); return { slot: SLOTS[i], id, name: PIECES[id], color: COLORS[a], main: a }; }).filter(Boolean) };
}
const named = i => i.color[0] + i.name;

export function planFor(services = [], plans) {
  const need = services.includes('analysis') ? 'image' : services.length === 1 ? 'focus' : 'full';
  return plans.find(p => p.id === need);
}
function fit({ height, weight, ...p }, items) {
  const bmi = height && weight ? weight / (height / 100) ** 2 : 0, dress = items.some(i => i.id === 'dress' || i.id === 'skirt');
  if (bmi >= 26) return dress ? '腰线提高，料子选垂一点的' : '选直筒，不选紧身，更利落';
  if (bmi && bmi < 18.5) return isHot(p) ? '选挺一点的料子，更有精神' : '里外多叠一层，更有精神';
  if (!height) return '尺码见面试了再定，不猜';
  if (height < 162) return dress ? '腰线提高一点，腿会显长' : '上衣塞进裤腰，腿会显长';
  if (height < 176) return dress ? '裙长到小腿中间，刚好' : '裤长到鞋面，别堆在脚踝';
  return isHot(p) ? '上衣可以长一点，你撑得起' : '外套可以长一点，你撑得起';
}
// 没见过本人，只给方向，长短见面看了再定
function hair({ gender, age }) {
  const senior = age && /^(45|55)/.test(age);
  if (gender === '男') return senior ? '可试两侧剪短，见面再定' : '太短先留到眉毛，见面再定';
  if (gender === '女') return senior ? '可试蓬松短发，见面再定' : '可留到锁骨，见面看脸型再定';
  return '先不剪，见面看脸型再定';
}
const BUY = { '300 元以内': '先买鞋，其他用旧衣服配', '300–800 元': '先买外套，包用现有的', '800–1500 元': '外套和鞋先买，配饰以后补', '1500 元以上': '一次配齐，挑能穿几季的', '先逛再说': '先试不买，把尺码记下来' };

// 一张卡片最多 5 行短句（含标题），每行不超过 24 字
export function card(profile) {
  const buy = BUY[profile.budget] || '先看衣柜，缺什么再买';
  const o = outfit(profile), by = s => o.items.find(i => i.slot === s), a = by('outer'), b = by('inner') || by('bottom');
  return { ...o, lines: [['衣服', `${named(a)}，配${named(b)}`], ['版型', fit(profile, o.items)], ['头发', hair(profile)], ['先买', isHot(profile) ? buy.replace('外套', '上衣') : buy]] };
}

// 平铺位置（以画布宽为 1），从下往上叠
const PLACE = { inner: [.70, .27, .47, 5], bottom: [.67, .77, .46, 3], outer: [.31, .34, .60, -4], bag: [.40, .92, .29, 5], shoes: [.145, .93, .235, -6], extra: [.905, .53, .17, 8] };
const COATS = { messenger: [.395, .895, .35, -4], coat: [.31, .39, .66, -3], dress: [.68, .62, .66, 3], skirt: [.68, .80, .47, 3], puffer: [.31, .35, .62, -4], necklace: [.60, .20, .0, 0] };
export function flatlay(o) {
  const dress = o.items.some(i => i.id === 'dress');
  return ['inner', 'bottom', 'outer', 'bag', 'shoes', 'extra'].map(s => o.items.find(i => i.slot === s)).filter(Boolean).map(i => {
    let [x, y, s, r] = COATS[i.id]?.[2] ? COATS[i.id] : PLACE[i.slot]; if (dress && i.slot === 'outer') y = .33;
    return { id: i.id, x, y, s, r, c: tones(i.id, i.main) };
  });
}
const SECOND = { sneaker: '#8c9399', loafer: '#2a1f1b', derby: '#241a17', heel: '#d9c3a6', jeans: '#d9a050', blazer: '#2d3036', coat: '#4a3528', jacket: '#23262a', puffer: '#23262a', cn: '#e0b04a', backpack: '#2b2d2f', messenger: '#2e2622', watch: '#24262a', belt: '#24262a', mirror: '#24262a' };
export const tones = (id, key) => [id === 'necklace' ? '#e0b04a' : COLORS[key][1], SECOND[id] || '#4a3528', id === 'necklace' ? '#fbf6ea' : '#f3efe4', '#dcab48'];
