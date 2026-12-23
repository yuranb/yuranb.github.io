// 8 位示例搭配师的展示文字和面料。只在页面上用，不写进本地存储，旧标签页读不到也不受影响。
// weave 是 theme.css 里的卡头纹底，band 是封面里最显眼的三个颜色。reasons 按场景 id，example 是虚构示例。
export const STYLIST_COPY = {
  s1: {
    fabric: '#3A3B3F', weave: 'pinstripe', band: ['#1B1A1B', '#F1F0EE', '#8A8C92'],
    reasons: { commute: '西装配衬衫，见客户也稳妥' },
    example: ['下周入职，衣柜里全是卫衣。', '公司穿得多正式？', '一件西装外套，两件衬衫轮着换。'],
  },
  s2: {
    fabric: '#CBB797', weave: 'fleece', band: ['#F4EFE6', '#9C9C9E', '#5F7186'],
    reasons: { weekend: '卫衣配运动裤，省事不邋遢', travel: '几件衣服换着搭，箱子不重' },
    example: ['去云南玩五天，只想带一个小箱子。', '早晚冷不冷，走路多不多？', '三件上衣配两条裤子，怎么换都搭。'],
  },
  s3: {
    fabric: '#4A2E1E', weave: 'tartan', band: ['#5E1F2B', '#C39A5B', '#8A4B24'],
    reasons: { date: '复古但不夸张', newyear: '酒红配格纹，喜庆不俗气' },
    example: ['喜欢灯芯绒，又怕穿得像演戏。', '平时最常穿哪双鞋？', '只留一件复古外套，里面穿素色毛衣。'],
  },
  s4: {
    fabric: '#F1ECE0', weave: 'shirting', band: ['#16181A', '#FFFFFF', '#B9B7B2'],
    reasons: { commute: '衬衫配西裤，几件就够轮换', newyear: '黑白打底，添一点红就够' },
    example: ['每到换季，总觉得没衣服穿。', '哪几件你穿得最多？', '旧衬衫接着穿，只补一条黑西裤。'],
  },
  s5: {
    fabric: '#7C8C70', weave: 'mesh', band: ['#F26A1B', '#1D1D1F', '#C9CCC8'],
    reasons: { weekend: '好走好动，出门吃饭也得体', travel: '先选好走的鞋，再配裤子' },
    example: ['周末带孩子跑一天，鞋总磨脚。', '一天大概走多少路？', '先定一双跑鞋，再配短裤和上衣。'],
  },
  s6: {
    fabric: '#B9802F', weave: 'herringbone', band: ['#2F4A2C', '#E0A93A', '#8E4A20'],
    reasons: { date: '暖色大衣，吃饭看展都合适', newyear: '旧衣服换种穿法，见亲戚也新鲜' },
    example: ['姜黄毛衣买了两年，一次没穿过。', '当初喜欢它哪一点？', '外面套驼色大衣，露一点黄就好看。'],
  },
  s7: {
    fabric: '#A9C2DC', weave: 'oxford', band: ['#F3EDE0', '#CDAF9F', '#6F8FB2'],
    reasons: { commute: '衬衫配半裙，先把基本款买对' },
    example: ['五百块，想配一套上班穿的。', '家里哪条裙子还能用？', '先买一件浅蓝衬衫，剩下的钱留着买鞋。'],
  },
  s8: {
    fabric: '#3F5D75', weave: 'denim', band: ['#C4262A', '#F2F2F0', '#1D1D1F'],
    reasons: { weekend: '牛仔外套一披就能出门', travel: '耐脏好走，口袋也够装' },
    example: ['白天逛公园，晚上吃饭，不想换衣服。', '最受不了紧的，还是厚的？', '牛仔外套配宽松工装裤，鞋选好走的。'],
  },
};

// 按场合筛选后写在卡片上的理由。新入驻的人没有专门写过，就说本人填的风格。
export function sceneReason(person, sceneId) {
  return STYLIST_COPY[person.id]?.reasons[sceneId] || '按你的场合来，风格偏' + person.styles;
}
