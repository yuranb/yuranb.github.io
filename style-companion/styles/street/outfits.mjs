// Scene, silhouette, three fabric colours, and the matching shopping notes.
const looks = {
  daily: [
    ['tee', '#f9f8ed', '#385d81', '#f57b38', '宽松白T，配直筒牛仔裤', '橘色小包，配一双板鞋'],
    ['stripe', '#ffda4a', '#304473', '#fcf9ed', '短款条纹衫，配藏蓝半裙', '白色小包，搭低帮鞋'],
  ],
  commute: [
    ['shirt', '#b6d4ef', '#31374b', '#965737', '浅蓝衬衫，配深蓝西裤', '棕色手提包，配低帮鞋'],
    ['shirt', '#fbf5df', '#666157', '#632e35', '米白衬衫，配灰褐长裤', '酒红手提包，配低帮鞋'],
  ],
  travel: [
    ['zip', '#f58637', '#445044', '#f8f4e6', '橙色防风衣，配工装裤', '浅色挎包，鞋选磨合过的'],
    ['zip', '#91c2bd', '#394a70', '#ffcb36', '薄荷绿外套，配深蓝工装裤', '黄色挎包，配软底运动鞋'],
  ],
  newyear: [
    ['sweater', '#b33229', '#443b34', '#e3bd76', '红色圆领衫，配深棕直筒裤', '驼色小包，配低帮鞋'],
    ['sweater', '#963238', '#f2e1bb', '#4f3830', '酒红针织衫，配奶油色长裙', '深棕小包，鞋子也选深棕'],
  ],
  date: [
    ['shirt', '#eee5d6', '#586451', '#402e28', '浅色衬衫，配橄榄绿长裤', '咖色小包，配同色低帮鞋'],
    ['tee', '#edb1bc', '#302937', '#c53c36', '浅粉短袖，配深色半裙', '红色小包，配一双帆布鞋'],
  ],
};
const advice = {
  显高: '上衣下摆收进腰头，露出腰线',
  显精神: '试试卷起袖口，露出手腕',
  更成熟: '配饰只留一只简洁的表',
  更年轻: '试试让鞋带和包的颜色呼应',
  更正式: '换双皮鞋，上衣下摆收好',
  更随意: '袖口挽两圈，别刻意对齐',
  好打理: '先看洗标，优先选可机洗的',
};
const styleNotes = {
  简约: '配饰减到一件就够了',
  休闲: '肩膀放松，抬手试试松紧',
  优雅: '试条细项链，贴着领口走',
  甜美: '给包带系个小蝴蝶结',
  运动: '补一双吸汗的运动袜',
  复古: '加副细框眼镜试试看',
  街头: '戴顶低帽檐的棒球帽',
  新中式: '试试在包上挂个小盘扣',
};

function flatLay(kind, colors, skirt, short, tote) {
  const [top, bottom, bag] = colors;
  const shirt = kind === 'shirt';
  const jacket = kind === 'zip';
  const tee = kind === 'tee' || kind === 'stripe';
  const hem = short ? 121 : 146;
  const sleeves = tee ? 'M58 20L24 32L4 76L34 90L45 69' : 'M58 20L23 34L5 136L30 142L45 68';
  const side = `<path fill="${top}" d="${sleeves}L45 ${hem}H91V29Z"/>
    <path d="${tee ? 'M8 70L36 84' : 'M7 126L32 133M24 35L45 68'}M45 ${hem - 6}H91" fill="none" stroke-width="1"/>
    <path d="M45 67L59 110L45 ${hem}Z" fill="#111" opacity=".14" stroke="none"/>`;
  const shoe = `<path fill="${bag}" d="M2 3L13 7L30 1L49 16Q79 18 77 32H1Z"/>
    <path fill="#fffdf2" d="M1 25L77 24V32H1Z"/>
    <path d="M24 7L37 20M30 6L42 17M37 9L47 15" stroke="#151515" stroke-width="2.4"/>`;
  return `<svg viewBox="0 0 360 248" role="img" aria-label="上衣、${skirt ? '半裙' : '长裤'}、包和鞋的平铺搭配示意图">
   <g stroke="#171717" stroke-width="2" stroke-linejoin="round" fill="none">
    <g transform="translate(6 2) rotate(-6 90 80)">
     ${side}<g transform="translate(182 0) scale(-1 1)">${side}</g>
     <path d="M48 32H134V${hem - 2}H48Z" fill="${top}" stroke="none"/>
     <path d="M58 20Q90 45 124 20L110 15H72Z" fill="#191919"/>
     <path d="M58 20Q90 63 124 20L110 15Q91 42 72 15Z" fill="${top}"/>
     ${kind === 'stripe' ? '<path d="M46 61H136M46 80H136M46 99H136" stroke-width="7"/>' : ''}
     ${
       shirt || jacket
         ? `<path d="M91 40V${hem}M96 40V${hem}" stroke-width="1.3"/>
       <path fill="${top}" d="M58 20L72 15L91 39L68 50ZM124 20L110 15L91 39L114 50Z"/>
       <path d="M104 62H126V80L115 84L104 80Z" stroke-width="1.3"/>`
         : ''
     }
     ${jacket ? '<path d="M34 56L148 56M56 112L71 88M126 112L111 88" stroke-width="4"/>' : ''}
    </g>
    <g transform="translate(210 15) rotate(6 65 110)">
     <path d="${skirt ? 'M19 4H107L126 192Q70 207 0 192Z' : 'M19 4H107L124 214H74L63 75L52 214H2Z'}" fill="${bottom}"/>
     <g stroke="#fff" stroke-width="1.2" opacity=".64">
      <path d="M18 15H108M19 42Q40 39 41 15M108 42Q86 39 85 15M63 15V61L71 57V15M33 4V19M93 4V19"/>
      <path d="${skirt ? 'M31 58L19 194M83 73L94 197M2 184Q67 199 124 184' : 'M4 205H52M73 205H123M34 72L28 198M93 72L102 198'}"/>
      ${jacket ? '<path d="M12 83H46V119H9M81 83H113L116 119H81ZM12 93H46M81 93H113"/>' : ''}
     </g>
    </g>
    <g transform="translate(12 164) rotate(8 38 40)">
      <path d="M10 44C6 -6 58 -6 59 43" stroke-width="7"/>
      <path d="M10 44C6 -6 58 -6 59 43" stroke="${bag}" stroke-width="3"/>
      <rect x="0" y="25" width="73" height="${tote ? 54 : 44}" rx="${tote ? 2 : 11}" fill="${bag}"/>
      <path d="M1 35Q40 49 72 35"/><rect x="30" y="37" width="12" height="9" fill="#fffdf0"/>
    </g>
    <g transform="translate(100 171) rotate(-10)">${shoe}</g>
    <g transform="translate(113 210) rotate(-10)">${shoe}</g>
   </g></svg>`;
}

export function renderLook(scene, data, sample) {
  const femme = data.get('gender') === '女';
  const [kind, a, b, c, base, finish] = looks[scene.id][Number(femme)];
  const colors = [a, b, c];
  const skirt = femme && !['travel', 'commute'].includes(scene.id);
  const details =
    advice[data.get('goal')] || styleNotes[data.get('style')] || '先试上身，坐下走两步再决定';
  const extra =
    data.get('budget') === '300 元以内'
      ? '先用旧鞋包，缺哪件再添'
      : data.getAll('services').includes('hair')
        ? '带张平时的照片，见面聊发型'
        : data.has('goal') && styleNotes[data.get('style')];
  const lines = [base, finish, details, extra].filter(Boolean);
  return `<div class="card-heading"><strong>${scene.label} / ${sample ? '示例' : '形象卡'}</strong><small>搭伴 ★ GZ</small></div>
    ${flatLay(kind, colors, skirt, femme, scene.id === 'commute')}
    <div class="look-lines">${lines.map((line) => `<p>${line}</p>`).join('')}</div>
    <div class="swatches" aria-label="上衣、下装、包袋配色">${colors.map((color) => `<span style="background:${color}"></span>`).join('')}</div>`;
}
