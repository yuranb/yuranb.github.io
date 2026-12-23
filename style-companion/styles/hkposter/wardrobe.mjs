const icons = {
  analysis: 'M20 5A15 17 0 1 0 20 39A15 17 0 1 0 20 5M30 35L44 49Q48 47 49 44L34 30M10 24L21 12M14 28L21 21',
  hair: 'M8 33L36 5L47 16L19 44L8 33ZM12 30L21 39M16 26L25 35M20 22L29 31M24 18L33 27M28 14L37 23M32 10L41 19',
  outfit: 'M18 12L5 20V32L14 28V46H40V28L49 32V20L36 12Q27 23 18 12ZM27 17V45M18 12L22 21L27 17L32 21L36 12',
  shoes: 'M6 17L13 15Q19 24 26 18L37 30Q49 31 49 37V41H5L6 17ZM5 36H49M27 20L22 24M31 24L26 28M35 28L30 32M7 26Q14 25 16 36',
  bags: 'M10 18H44L47 45H7L10 18ZM18 23V15A9 9 0 0 1 36 15V23M9 26L27 34L45 26M25 31H29V37H25Z',
  accessories: 'M6 8Q7 28 27 33Q46 28 48 8M27 33L20 40L27 48L34 40ZM8 16L12 14M13 24L16 21M18 28L21 25M46 16L42 14M41 24L38 21M36 28L33 25',
};
export const serviceIcon = id => `<svg viewBox="0 0 54 54" width="48" height="48" aria-hidden="true"
  fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;

// Garment names are paired with silhouettes so the lines and illustration stay together.
const looks = {
  daily: [['tee','阔腿裤','短袖配阔腿裤，前摆塞一点。'],['stripe','直筒裤','条纹短袖配直筒裤，露出鞋面。'], '#f4dfaf #20495a #a42f24'],
  commute: [['shirt','直筒裙','翻领衬衫配直筒裙，试试坐下。'],['shirt','西裤','衬衫配西裤，肩线落在肩头。'], '#c9dcd5 #26374a #803523'],
  travel: [['stripe','短裤','条纹短袖配短裤，留点活动量。'],['tee','工装裤','短袖配工装裤，裤脚别拖地。'], '#f5cb54 #3e5643 #923a23'],
  newyear: [['knit','伞裙','短针织衫配伞裙，留出腰线。'],['knit','直筒裤','圆领针织配直筒裤，袖口别太长。'], '#b82a24 #493228 #e4bb62'],
  date: [['vneck','伞裙','小 V 领配伞裙，裙摆过膝。'],['polo','西裤','短袖翻领衫配西裤，领口松一颗。'], '#a92f48 #2e3538 #c58e44'],
  wedding: [['vneck','直筒裙','小 V 领配直筒裙，选柔和的色调。'],['shirt','西裤','翻领衬衫配西裤，衣摆收好。'], '#ae7987 #38334a #ac7439'],
  interview: [['shirt','西裤','翻领衬衫配西裤，抬手试松量。'],['shirt','直筒裤','衬衫配直筒裤，检查领口和袖口。'], '#cbd6e6 #293640 #663832'],
  other: [['tee','直筒裙','短袖配直筒裙，腰头留一指。'],['polo','阔腿裤','翻领衫配阔腿裤，裤脚到鞋面。'], '#749d90 #282e35 #8c4224'],
};
const accents = { 简约:'#433831', 休闲:'#855030', 优雅:'#702238', 甜美:'#da828e',
  运动:'#eb6336', 复古:'#8b4226', 街头:'#2c3238', 新中式:'#18664c' };

function top(kind, color, fitted, accent) {
  const long = kind === 'shirt' || kind === 'knit';
  const collar = ['shirt','polo'].includes(kind);
  const hem = fitted ? 122 : 143;
  return `<g transform="translate(10 20) rotate(-7 80 80)" fill="${color}">
    <path d="M55 13L23 25L${long ? '0 130L20 137L37 69':'2 70L27 80L34 65'}L30 ${hem}Q80 ${hem+6} 130 ${hem}L126 65L${long ? '142 137L162 130L137 25':'133 80L158 70L137 25'}L105 13Q80 8 55 13Z"/>
    <path fill="#181f2530" stroke="none" d="M23 25L37 65L31 ${hem}L46 86L39 100L41 60ZM137 25L126 65L130 ${hem}L117 84L127 54Z"/>
    <path fill="#0003" d="M55 13Q80 4 105 13${kind === 'vneck' ? 'L80 52Z' : 'Q80 50 55 13Z'}"/>
    ${kind === 'tee' ? '<path fill="none" d="M51 15Q80 59 109 15M95 52H116V71L105 76L95 71ZM7 63L29 72M131 72L154 63"/>' : ''}
    ${kind === 'knit' ? '<path stroke="#ffead2" stroke-opacity=".5" fill="none" d="M51 15Q80 59 109 15M42 45L49 108M115 45L108 108"/>' : ''}
    ${kind === 'stripe' ? Array.from({length:6},(_,i) => `<path stroke="${accent}" stroke-width="4" d="M36 ${48+i*12}H124"/>`).join('') : ''}
    ${collar ? `<path d="M55 13L63 5L80 31L97 5L105 13L99 39L80 31L61 39Z"/>
      <path d="M80 31V${long?hem:61}M94 52H114V72L104 76L94 72Z"/>
      ${Array.from({length:long?5:1},(_,i) => `<circle cx="81" cy="${48+i*17}" r="2" fill="#fff9e0"/>`).join('')}` : ''}
    <path opacity=".45" fill="none" d="M32 ${hem-6}Q80 ${hem} 128 ${hem-6}M43 78L49 66M109 102L119 116"/>
    ${long ? '<path d="M0 130L20 137L19 145L-1 138ZM142 137L162 130L163 138L143 145Z"/>' : ''}
  </g>`;
}
function bottom(type, color) {
  const skirt = type.endsWith('裙');
  const width = type === '伞裙' ? 69 : type === '阔腿裤' ? 58 : 46;
  const h = type === '短裤' ? 110 : skirt ? 179 : 228;
  return `<g fill="${color}" transform="translate(266 18) rotate(6)">
    <path d="M-36 0H36Q45 24 45 57L${width} ${h}${skirt ? 'Q0 199 -'+width+' '+h : 'H8L0 68L-8 '+h+'H-'+width}L-45 57Q-45 24 -36 0Z"/>
    <path stroke="#fff7dc" stroke-opacity=".42" fill="none" d="M-38 10H38M-24 11Q-27 27 -43 32M24 11Q27 27 43 32M0 10V50Q7 49 7 39V10"/>
    <path fill="#0003" stroke="none" d="M-22 14L-34 ${h}H-24ZM20 14L30 ${h}H21Z"/>
    <path fill="none" stroke="#fff7dc" stroke-opacity=".36" stroke-dasharray="2 2"
      d="${skirt ? 'M-'+(width-2)+' 174Q0 192 '+(width-2)+' 174' : 'M-'+(width-2)+' '+(h-6)+'H-9M9 '+(h-6)+'H'+(width-2)}"/>
    <circle r="2" cy="5" fill="#c6a168"/>
    ${type === '工装裤' ? '<path d="M14 73H43V109H14ZM-14 73H-43V109H-14ZM14 82H43M-14 82H-43"/>' : ''}
  </g>`;
}
function accessories(accent, casual) {
  return `<g fill="${accent}" transform="translate(7 191) rotate(-8)">
    <path d="M19 46Q19 -10 38 -10Q58 -10 58 46" stroke="${accent}" stroke-width="6" fill="none"/>
    <path d="M5 18H72L76 65Q38 71 1 65Z"/>
    <path d="M5 18L1 39L37 48L75 39L72 18Z" fill="#0001"/>
    <rect x="32" y="40" width="10" height="9" fill="#efc35d"/>
  </g>${[0,1].map(i => `<g transform="translate(${95+6*i} ${191+41*i}) rotate(${i?7:-9})">
    <path fill="${casual?'#fff7e3':'#38251e'}" d="M2 32L5 7Q17 16 30 4L52 20Q74 21 77 32Q64 39 2 36Z"/>
    <path fill="${casual?'#c9bca6':'#211f20'}" d="M2 32Q65 35 77 30V37Q48 42 2 38Z"/>
    <path stroke="${casual?accent:'#e8ba59'}" stroke-width="3" d="M25 18L32 9M33 21L39 14M41 24L47 19"/>
  </g>`).join('')}`;
}
export function illustration(id, gender, style) {
  const [female,male,palette] = looks[id];
  const [kind,lower,outfit] = gender === '女' ? female : gender === '男' ? male :
    [id === 'other' ? 'tee' : male[0], '阔腿裤', '上衣配阔腿裤，抬手试试松紧。'];
  const colors = palette.split(' ');
  if (accents[style]) colors[2] = accents[style];
  const casual = ['daily','travel','other'].includes(id);
  const shoes = casual ? '帆布鞋配小包，轻装好走路。' : '深色皮鞋配手袋，露一点脚踝。';
  const drawing = `<svg class="outfit" viewBox="0 0 335 282" role="img" aria-label="上衣、${lower}、鞋和包的平铺示意图">
    <g stroke="#231c1d" stroke-opacity=".65" stroke-width="1.2" stroke-linejoin="round">
      ${top(kind,colors[0],gender==='女',colors[2])}
      ${bottom(lower,colors[1])}
      ${accessories(colors[2],casual)}
    </g></svg>`;
  return {colors,outfit,shoes,drawing};
}
