// 两张静物素材表里的单品，以及橱窗每个场合的陈列。
const SHEETS = {
  a: { file: './collection.webp', cols: 3, rows: 3 },
  b: { file: './props.webp', cols: 4, rows: 2 },
};
const CELLS = {
  windbreaker: ['a', 0], blazer: ['a', 1], parka: ['a', 2],
  cardigan: ['a', 3], bomber: ['a', 4], wide: ['a', 5],
  runner: ['a', 6], crescent: ['a', 7], loafer: ['a', 8],
  straight: ['b', 0], skirt: ['b', 1], briefcase: ['b', 2], backpack: ['b', 3],
  comb: ['b', 4], swatches: ['b', 5], necklace: ['b', 6],
};
// 同一件素材换染色，用滤镜完成，不增加图片体积。
const DYES = {
  khaki: 'contrast(.55) brightness(1.6) sepia(.6) saturate(.9)',
  olive: 'contrast(.65) brightness(1.15) sepia(.7) hue-rotate(28deg) saturate(.8)',
  navy: 'brightness(1.25) sepia(1) hue-rotate(185deg) saturate(.85)',
  grey: 'contrast(.7) brightness(1.4) saturate(.3)',
  cream: 'contrast(.48) brightness(2.2) sepia(.3)',
  brown: 'contrast(.8) brightness(1.05) sepia(.85) hue-rotate(-16deg) saturate(1.3)',
  denim: 'contrast(.6) brightness(1.35) sepia(1) hue-rotate(180deg) saturate(.75)',
  chocolate: 'brightness(1.05) sepia(.8) hue-rotate(-20deg) saturate(1.1)',
  canvas: 'contrast(.45) brightness(2) sepia(.4)',
  nightblue: 'brightness(.42) sepia(.9) hue-rotate(180deg) saturate(1.1)',
  skyblue: 'contrast(.75) brightness(1.55) sepia(.7) hue-rotate(172deg) saturate(.75)',
  black: 'grayscale(1) brightness(.42) contrast(1.1)',
  cocoa: 'brightness(.55) saturate(.8)',
  sage: 'grayscale(1) contrast(.7) brightness(1.7) sepia(.5) hue-rotate(48deg) saturate(.8)',
  plum: 'hue-rotate(-28deg) saturate(.55) brightness(.75)',
  burgundy: 'hue-rotate(-8deg) saturate(.75) brightness(.55)',
  blush: 'grayscale(1) contrast(.6) brightness(2.15) sepia(.55) hue-rotate(-52deg) saturate(1.1)',
  milk: 'grayscale(1) contrast(.6) brightness(1.75) sepia(.3)',
  pine: 'hue-rotate(75deg) saturate(.22) brightness(.55)',
  desert: 'grayscale(1) contrast(.75) brightness(.95) sepia(.62) saturate(.95)',
  marine: 'hue-rotate(160deg) saturate(.42) brightness(.4)',
  army: 'sepia(1) hue-rotate(25deg) saturate(.9) brightness(.95)',
  teal: 'hue-rotate(125deg) saturate(.42) brightness(.62)',
  sand: 'sepia(.9) saturate(.55) brightness(1.7)',
  moss: 'saturate(.38) brightness(.72)',
};

export function pieceStyle(kind, dye) {
  const [sheet, index] = CELLS[kind];
  const { file, cols, rows } = SHEETS[sheet];
  const x = index % cols * 100 / (cols - 1);
  const y = Math.floor(index / cols) * 100 / (rows - 1);
  return `background-image:url(${file});background-size:${cols * 100}% ${rows * 100}%;` +
    `background-position:${x}% ${y}%;${dye ? `--dye:${DYES[dye]};` : ''}`;
}
// spec 写成 'straight' 或 'straight/navy'
export function piece(spec, className = '', style = '') {
  const [kind, dye] = spec.split('/');
  return `<i class="piece ${className}" data-kind="${kind}" style="${pieceStyle(kind, dye)}${style}"></i>`;
}

// 场合 id 对应 config.mjs 的 SCENES。show 是没选款式时的陈列；
// f、m 跟形象卡的实物照片同一组颜色，照片未到位时形象卡也用它们。
const set = (title, pieces, colors, lines) => {
  const [top, bottom, bag, shoe] = pieces.split(' ');
  return { title, top, bottom, bag, shoe, colors: colors.map(([label, hex]) => ({ label, hex })), lines };
};
export const WINDOWS = {
  weekend: {
    tint: '#d5ff55',
    show: { title: '荧光防风衣配阔腿褶裤', top: 'windbreaker', bottom: 'wide', bag: 'crescent', shoe: 'runner' },
    f: set('灰绿开衫配浅蓝阔腿裤', 'cardigan/sage wide/denim crescent/canvas runner',
      [['灰绿', '#7d8a72'], ['浅蓝', '#7f90a5'], ['原麻色', '#c9bda6']],
      ['开衫敞着穿，里面搭浅色', '包和鞋选相近的浅色']),
    m: set('藏蓝防风衣配卡其裤', 'windbreaker/marine straight/khaki backpack/army runner',
      [['藏蓝', '#243243'], ['卡其', '#a08c6c'], ['橄榄绿', '#55553c']],
      ['藏蓝稳上身，卡其裤提亮不沉闷', '双肩包装得下一天的东西']),
  },
  commute: {
    tint: '#b1cefa',
    show: { title: '双排扣西装配褶裥半裙', top: 'blazer', bottom: 'skirt', bag: 'crescent', shoe: 'loafer' },
    f: set('浅蓝西装配深灰半裙', 'blazer/skyblue skirt crescent loafer',
      [['浅蓝', '#aebccd'], ['炭灰', '#35312f'], ['黑色', '#161616']],
      ['浅色放上身，脸色显亮', '鞋包都用黑色收尾，不添第四个色']),
    m: set('藏蓝西装配灰色直筒裤', 'blazer/nightblue straight/grey briefcase/black loafer',
      [['藏蓝', '#262b3b'], ['中灰', '#6c6b6a'], ['黑色', '#1d1d1d']],
      ['藏蓝配中灰，正式但没全黑那么板', '包和鞋都用黑皮，把通勤气场收稳']),
  },
  travel: {
    tint: '#ff9f55',
    show: { title: '机能外套配卡其阔腿裤', top: 'parka', bottom: 'wide/khaki', bag: 'backpack', shoe: 'runner' },
    f: set('奶白外套配深咖阔腿裤', 'parka/milk wide/chocolate backpack runner',
      [['奶白', '#d8cfc4'], ['深咖', '#4a382c'], ['深灰', '#3a4042']],
      ['奶白外套靠近脸，拍照衬得气色亮', '东西背在身后，腾出双手']),
    m: set('松绿外套配黑色直筒裤', 'parka/pine straight backpack runner',
      [['松绿', '#3a4436'], ['炭黑', '#35312f'], ['银白', '#d3d0c8']],
      ['口袋多，证件手机随手放', '穿走惯了的运动鞋出门']),
  },
  newyear: {
    tint: '#ff8b85',
    show: { title: '红色针织开衫配深棕半裙', top: 'cardigan', bottom: 'skirt/brown', bag: 'crescent', shoe: 'loafer' },
    f: set('梅子色开衫配深棕半裙', 'cardigan/plum skirt/chocolate crescent loafer',
      [['梅子色', '#6d2138'], ['深棕', '#4a382c'], ['黑色', '#161616']],
      ['梅子色有年味，又不扎眼', '鞋包统一用黑色，不抢梅子色']),
    m: set('酒红开衫配炭灰直筒裤', 'cardigan/burgundy straight briefcase/cocoa loafer',
      [['酒红', '#5a1620'], ['炭灰', '#35312f'], ['深咖', '#3b2620']],
      ['见长辈穿酒红，喜庆又稳', '包和裤子都压深色']),
  },
  date: {
    tint: '#ffcc8b',
    show: { title: '翻领皮衣配米白半裙', top: 'bomber', bottom: 'skirt/cream', bag: 'crescent/brown', shoe: 'loafer' },
    f: set('浅粉开衫配奶白半裙', 'cardigan/blush skirt/cream crescent/brown loafer',
      [['浅粉', '#d9b3ae'], ['奶白', '#d6ccb8'], ['焦糖棕', '#6e4a33']],
      ['两件都浅，包用棕色压住', '进空调房，开衫再扣上']),
    m: set('沙色夹克配藏蓝直筒裤', 'windbreaker/desert straight/navy necklace loafer',
      [['沙色', '#b3a179'], ['藏蓝', '#363d52'], ['银色', '#c3c5c9']],
      ['夹克拉链拉开，不拘谨', '一条银链点亮领口，别再叠加']),
  },
};
