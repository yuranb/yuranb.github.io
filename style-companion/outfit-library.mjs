// 搭配图的数据：每个部位能选哪些单品、哪些颜色。画法在 outfit-art.mjs。
// 一套搭配写作 look = { 部位: [单品 id, 颜色 id] }，只存 id，不存图片。

export const COLORS = {
  white: ['白色', '#f7f5f0'], cream: ['奶油色', '#eee3cf'], oat: ['燕麦色', '#d6c3a3'], camel: ['驼色', '#b98d5b'],
  brown: ['棕色', '#6f4a33'], black: ['黑色', '#232323'], charcoal: ['深灰', '#4a4b4e'], grey: ['浅灰', '#b9babb'],
  navy: ['深蓝', '#24344f'], denim: ['牛仔蓝', '#5d7fa3'], sky: ['浅蓝', '#b4cbdd'], forest: ['深绿', '#2f4a3c'],
  olive: ['橄榄绿', '#6d7048'], wine: ['酒红', '#6e2433'], red: ['正红', '#b3282d'], pink: ['浅粉', '#e6bfbd'],
  gold: ['金色', '#c4a15a'], silver: ['银色', '#c2c6ca'],
};

export const GARMENTS = {
  outer: { label: '外套', items: { puffer: '羽绒服', coat: '大衣', trench: '风衣', blazer: '西装外套', jacket: '夹克', cardigan: '针织开衫' } },
  top: { label: '上衣', items: { tee: 'T 恤', shirt: '衬衫', knit: '毛衣', polo: '翻领针织衫', hoodie: '卫衣', blouse: '女式衬衫' } },
  bottom: { label: '下装', items: { straight: '直筒裤', wide: '阔腿裤', trousers: '西裤', jeans: '牛仔裤', aline: 'A 字裙', shorts: '短裤' } },
  dress: { label: '连衣裙', items: { shirtdress: '衬衫裙', knitdress: '针织裙', slip: '吊带长裙' } },
  shoes: { label: '鞋', items: { sneaker: '板鞋', runner: '运动鞋', loafer: '乐福鞋', ankleboot: '短靴', flats: '平底鞋', derby: '皮鞋' } },
  bag: { label: '包', items: { crossbody: '斜挎包', tote: '托特包', backpack: '双肩包', shoulder: '腋下包' } },
  hat: { label: '帽子', items: { beanie: '针织帽', cap: '棒球帽', bucket: '渔夫帽', beret: '贝雷帽' } },
  accessory: { label: '配饰', items: { scarf: '围巾', necklace: '项链', bracelet: '手链', belt: '腰带', watch: '手表', earrings: '耳饰' } },
};
export const SLOTS = Object.keys(GARMENTS);

// 上衣加下装，或者一条连衣裙；两种只能选一种。鞋必选，其余可空。
export function lookProblem(look) {
  if (!look || typeof look !== 'object' || Array.isArray(look)) return '搭配格式错误';
  for (const [slot, value] of Object.entries(look)) {
    if (!Object.hasOwn(GARMENTS, slot)) return '搭配里有未知部位';
    if (!Array.isArray(value) || value.length !== 2) return '搭配格式错误';
    const [item, color] = value;
    if (typeof item !== 'string' || !Object.hasOwn(GARMENTS[slot].items, item)) return `${GARMENTS[slot].label}里没有这一款`;
    if (typeof color !== 'string' || !Object.hasOwn(COLORS, color)) return '没有这个颜色';
  }
  if (look.dress && (look.top || look.bottom)) return '连衣裙和上衣、下装只能选一种';
  if (!look.dress && !(look.top && look.bottom)) return '请选上衣和下装，或选一条连衣裙';
  if (!look.shoes) return '请选一双鞋';
  return '';
}

// 图下面的短说明，例如“深蓝夹克”。
export function lookItems(look) {
  return SLOTS.filter((slot) => look[slot]).map((slot) => {
    const [item, color] = look[slot];
    return { slot, item, color, hex: COLORS[color][1], text: COLORS[color][0] + GARMENTS[slot].items[item] };
  });
}

// 卡片上的 3 个颜色：按部位顺序取前三种不同的颜色。
export function lookColors(look, max = 3) {
  const ids = [...new Set(lookItems(look).map((piece) => piece.color))];
  return ids.slice(0, max).map((id) => ({ id, label: COLORS[id][0], hex: COLORS[id][1] }));
}
