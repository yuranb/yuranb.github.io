// Each look pairs a top, bottom and shoe. Shared shapes use different seams,
// collars, proportions and palettes to stay readable in the small print layout.
const looks = [
  [['短风衣配直筒裤','搭一双轻便跑鞋。','#c3d945','#35393a','#dcdccd'],
   ['宽松夹克配工装裤','裤脚别堆在鞋面上。','#8d9c63','#313739','#fffcf3']],
  [['短西装配半裙','乐福鞋露一点脚背。','#adb7c3','#343944','#66453b'],
   ['灰西装配直筒裤','公文包跟皮鞋顺色。','#8a939d','#283440','#3f3027']],
  [['防风外套配阔腿裤','换双走惯了的运动鞋。','#f9792f','#475351','#cbd2cd'],
   ['薄冲锋衣配工装裤','背上小包，腾出双手。','#d9571e','#393b39','#ded9bc']],
  [['红开衫配百褶裙','小包选深色就好。','#b42d31','#60524b','#402c25'],
   ['酒红开衫配长裤','鞋和包都用深棕色。','#952337','#685646','#322722']],
  [['翻领皮衣配长裙','裙摆停在脚踝上方。','#704737','#d9bc96','#372e2b'],
   ['皮夹克配直筒裤','把领口的内搭理平整。','#573e34','#878077','#312920']],
];
const tips = {
  '显高':'上衣短一点，露出腰线。',
  '显精神':'试试挺一点的领口。',
  '更成熟':'全身只留一处亮色。',
  '更年轻':'换一只轻巧的小包。',
  '更正式':'试试有棱角的硬挺包型。',
  '更随意':'袖子卷一折，露出手腕。',
  '好打理':'先看洗标，能机洗更省事。',
};
const styleTips = {
  '简约':'鞋包尽量顺色，少加配饰。',
  '休闲':'袖口卷一折，留点松量。',
  '优雅':'把包换成细提手的款式。',
  '甜美':'试试在包带上系条小丝巾。',
  '运动':'换成斜挎包，走路更方便。',
  '复古':'加一条旧铜色扣头的腰带。',
  '街头':'试试宽松一号的上衣。',
  '新中式':'用一枚盘扣胸针点缀领口。',
};
const serviceTips = {
  '发型建议':'先想想每天能花几分钟打理。',
  '全面形象分析':'上衣贴近脸，看看气色。',
  '服装搭配':'抬手坐下，都试试松紧。',
  '鞋子':'在店里多走几步再定。',
  '包和帽子':'试试包能否装下随身物。',
  '配饰':'首饰先挑一件就好。',
};
function illustration([title,,top,bottom,shoe], i, male) {
  const skirt = title.includes('裙');
  const collar = [
    'M50 17Q32 -7 60 1Q90 -7 75 17L64 27Z',
    'M51 10L38 27L47 26L42 33L64 73L87 32L82 26L91 25L76 10L64 61Z',
    'M47 18L41 5Q63 -3 84 5L81 18L63 32Z',
    'M46 13Q64 34 81 13L64 60Z',
    'M44 14L46 5L80 5L85 14L76 35L64 21L52 35Z',
  ][i];
  const trouser = skirt ? 'M12 4H75Q76 50 99 125Q47 137 -10 125Q8 58 12 4Z' :
    'M12 4H77L90 159H51L43 54L37 159H-2Z';
  const runner = i === 0 || i === 2;
  const foot = `<path fill="${shoe}" d="M0 5Q8 2 15 7Q28 16 42 3Q52 17 69 20Q89 23 88 36Q65 45 0 38Q-4 19 0 5Z"/>
    <path d="M0 31Q58 37 88 29V38Q56 46 0 38Z" fill="${runner ? '#fefdf5':'#272321'}"/>
    <path d="M2 10Q21 24 41 7L55 17L45 31L23 20L3 26Z" fill="url(#fold)"/>
    <path d="${runner ? 'M47 9l-9 9m16 -4l-9 9m16 -6l-8 9' : 'M46 8L36 26'}" stroke="${runner ? '#6a6863' : '#eee'}" opacity=".82" stroke-width="2"/>`;
  return `<svg viewBox="0 0 360 235" role="img" aria-label="${title}，配鞋和包的平铺示意图">
    <defs>
      <linearGradient id="fold">
        <stop stop-opacity=".22"/><stop offset=".17" stop-color="#fff" stop-opacity=".16"/>
        <stop offset=".27" stop-opacity=".13"/><stop offset=".42" stop-color="#fff" stop-opacity=".19"/>
        <stop offset=".55" stop-opacity=".17"/><stop offset=".78" stop-color="#fff" stop-opacity=".14"/>
        <stop offset="1" stop-opacity=".32"/>
      </linearGradient>
    </defs>
    <g stroke="#131716" stroke-opacity=".25" stroke-linejoin="round">
      <g transform="translate(194 24) rotate(8 40 80) scale(.98 1.16)">
        <path d="${trouser}" fill="${bottom}"/><path d="${trouser}" fill="url(#fold)"/>
        <path d="${skirt ? 'M25 10L13 126M41 10L40 131M56 10L72 129' : 'M26 9L19 157M63 9L70 157M14 12L9 32L25 22M75 12L78 32L64 22'}" fill="none"/>
        ${title.includes('工装') ? '<path d="M5 53H30V77H5ZM57 53H81V77H57Z" fill="url(#fold)"/>':''}
        <path d="M12 4H77V12H12Z" fill="url(#fold)"/>
        <circle cx="44" cy="8" r="2" fill="#beac7d"/>
      </g>
      <g transform="translate(15 20) rotate(-8 63 64) scale(${male ? 1.22 : 1.13} 1.1)">
        <path id="coat" fill="${top}" d="M46 11L18 24Q8 32 4 69L0 109L19 113L31 57L27 119Q56 124 101 119L97 57L111 113L130 108L123 56Q119 28 108 24L81 11Q65 23 46 11Z"/>
        <use href="#coat" fill="url(#fold)"/>
        <path d="M31 57L20 26M97 57L107 25M64 20V120M29 111H100M1 100L20 105M109 106L128 101" fill="none"/>
        <path d="M48 13H80L64 60Z" fill="#fcf6e7"/>
        <path d="${collar}" fill="${i === 4 ? '#eddfc9':top}"/>
        <path d="${collar}" fill="url(#fold)"/>
        <path d="M34 83L52 76V92L34 99ZM76 76L94 83V99L76 92Z" fill="url(#fold)"/>
        ${[63,77,91,105].map(y=>`<circle cx="64" cy="${y}" r="1.8" fill="#efe7ca"/>`).join('')}
      </g>
      <g transform="translate(275 92) rotate(-9) scale(.85)">
        <path d="M13 4Q30 -62 61 4" fill="none" stroke="${bottom}" stroke-width="5" stroke-opacity="1"/>
        <path d="M6 0H68L73 51H0Z" fill="${bottom}"/><path d="M6 0H68L72 20L33 28L4 20Z" fill="url(#fold)"/>
        <rect x="31" y="21" width="10" height="9" fill="#ceae75"/>
      </g>
      <g transform="translate(32 182) rotate(-20)">${foot}</g>
      <g transform="translate(66 196) rotate(-13)">${foot}</g>
    </g>
  </svg>`;
}

export function drawCard(occasion, data, index) {
  const male = data.gender === '男';
  const outfit = looks[index][Number(male)];
  const [title, detail, ...colors] = outfit;
  const tip = tips[data.goal] || serviceTips[data.service] || styleTips[data.style] ||
    (data.budget === '300 元以内' ? '优先试衣柜里缺的那件。' : '先带上自己常穿的鞋去试。');
  return `<div class="card-head">搭伴 / ${occasion.label} · 形象卡 <span>示意图</span></div>
    ${illustration(outfit, index, male)}
    <div class="chips" aria-label="建议配色">${colors.map(c => `<i style="background:${c}"></i>`).join('')}</div>
    <h3>${title}</h3><p>${detail}</p><p>${tip}</p>`;
}
