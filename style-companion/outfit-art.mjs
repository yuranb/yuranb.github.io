import { COLORS, GARMENTS, lookColors, lookItems, lookProblem } from './outfit-library.mjs';
import { CARD_DETAIL, CARD_FIELDS } from './service-content.mjs';
import { esc } from './ui.mjs';

let sequence = 0;
const path = (d, fill = 'none', width = 1.1, attr = '') =>
  `<path d="${d}" fill="${fill}" stroke-width="${width}" ${attr}/>`;
const oval = (x, y, rx, ry, fill, width = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke-width="${width}"/>`;
const group = (transform, body) => `<g transform="${transform}">${body}</g>`;
const pair = body => body + group('translate(200 0) scale(-1 1)', body);
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const seam = d => path(d, 'none', .85, 'stroke-opacity=".65"');
const stitch = d => path(d, 'none', .8, 'stroke-dasharray="2 1.7" stroke-opacity=".55"');
const shade = (d, a = .16) => path(d, '#130e0c', 0, `opacity="${a}"`);
const light = (d, a = .19) => path(d, '#fff', 0, `opacity="${a}"`);

function textile(hex, id) {
  const rgb = hex.slice(1).match(/../g).map(v => parseInt(v, 16));
  const tone = t => 'rgb(' + rgb.map(v => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t)).join(',') + ')';
  const paint = name => `url(#${id}-${name})`;
  const gradient = (name, stops, direction = 'x2="1" y2=".12"') =>
    `<linearGradient id="${id}-${name}" ${direction}>` +
    stops.map(([at, t]) => `<stop offset="${at}" stop-color="${tone(t)}"/>`).join('') + '</linearGradient>';
  const defs = gradient('cloth', [[0,-.16],[.09,.1],[.16,0],[.24,-.11],[.36,.075],[.58,0],[.71,.05],[.82,-.14],[.92,0],[1,-.24]]) +
    gradient('roll', [[0,-.14],[.12,.12],[.38,.04],[.76,-.04],[1,-.26]], 'x2="0" y2="1"') +
    gradient('trim', [[0,-.24],[.26,.36],[.5,.08],[.85,-.25],[1,.13]], 'x2=".72" y2=".82"') +
    `<pattern id="${id}-rib" width="3" height="4" patternUnits="userSpaceOnUse">${shade('M0 0H1V4H0Z',.13)}${light('M1 0H2V4H1Z',.1)}</pattern>`;
  const ink = tone(-.49);
  const cloth = paint('cloth'), roll = paint('roll'), trim = paint('trim');
  const rib = d => path(d, roll) + path(d, paint('rib'), 0);
  const button = (x,y,r=2.6) => oval(x,y,r,r,ink,.5) + oval(x-.3,y-.5,r*.67,r*.62,tone(.26),0) + oval(x,y,.6,.6,ink,0);
  return { defs, ink, cloth, roll, trim, rib, button, tone, texture: paint('rib') };
}

// Flat patterns use a common centre front at x=100. Sleeves sit behind
// the bodice so the armhole seam remains visible even in pale colourways.
function upper(item, fabric) {
  const { cloth, roll, tone, rib, button, texture } = fabric;
  const outer = Object.hasOwn(GARMENTS.outer.items, item);
  const hem = { puffer: 258, coat: 282, trench: 278, blazer: 203, jacket: 185, cardigan: 193,
    tee: 164, shirt: 175, knit: 166, polo: 166, hoodie: 174, blouse: 162 }[item];
  const short = item === 'tee' || item === 'polo';
  const knit = ['knit','cardigan','polo'].includes(item);
  const cuff = 'M4 163L32 168 30 185 3 180Z';
  const sleeve = short ? 'M41 18Q32 19 27 31L4 78 39 94 54 64Z' :
    'M42 18Q28 20 24 43L13 95Q9 101 12 105L8 121 3 149Q0 156 5 164L31 169Q38 166 36 156L39 119 52 64Z';
  let arms = pair(path(sleeve, cloth) + shade(short ? 'M42 26L46 76 37 93Q42 59 42 26' :
    'M42 31Q42 99 21 164L31 169 43 98Z M11 105L31 95 13 109 29 107 10 114Z') +
    light(short ? 'M28 36L9 73 27 50Z' : 'M24 51L14 95 23 83Z M10 134L5 155 21 126Z') +
    (short ? stitch('M7 73L41 89') : (knit || item === 'hoodie' || item === 'jacket' ? rib(cuff) : path(cuff, roll)) +
      seam('M7 160L14 163 11 154M25 166L29 149') + (outer || item === 'shirt' ? button(11,173,1.8) : '')));
  let base = `M40 18L78 6Q100 1 122 6L160 18Q153 42 162 68L166 ${hem-2}Q100 ${hem+5} 34 ${hem-2}L38 68Q47 42 40 18Z`;
  if (item === 'blazer') {
    base = 'M39 17L78 6H122L161 17Q151 51 157 70Q150 97 156 125L164 192Q118 212 100 198Q80 211 36 192L44 125Q50 97 43 70Q49 51 39 17Z';
  } else if (item === 'shirt' || item === 'blouse') {
    base = `M40 18L78 6H122L160 18Q153 42 162 68L164 ${hem-16}Q139 ${hem+3} 100 ${hem}Q61 ${hem+3} 36 ${hem-16}L38 68Q47 42 40 18Z`;
  } else if (item === 'tee') {
    base = 'M40 18L78 6Q100 1 122 6L160 18Q151 45 161 74L163 162Q113 159 89 164Q56 166 37 161L39 74Q49 45 40 18Z';
  }
  const hemline = item === 'blazer' ? 'M39 190Q80 208 100 195Q118 208 161 190' :
    item === 'shirt' || item === 'blouse' ? `M38 ${hem-20}Q81 ${hem+11} 162 ${hem-20}` :
    item === 'tee' ? 'M39 156Q62 161 89 159Q113 154 161 157' : `M36 ${hem-7}Q100 ${hem} 164 ${hem-7}`;
  let body = path(base, cloth) + (knit ? path(base, texture, 0, 'opacity=".45"') : '') +
    pair(shade(`M42 64Q44 86 67 92L46 86Q56 119 50 ${hem-15}L43 ${hem-23}Z`, .11) +
      light(`M48 76Q59 99 61 ${hem-16}L52 ${hem-43}Z`,.13) +
      seam('M42 21L76 10M39 68Q48 68 57 62')) +
    stitch(hemline);
  const opening = path('M77 6Q100 -1 123 6Q119 34 100 35Q81 34 77 6Z',tone(-.28)) +
    seam('M81 12Q100 7 119 12') + path('M94 11H106V17H94Z','#ede9df',.5);
  const crew = opening + rib('M75 7L81 5C85 35 115 35 119 5L125 7C121 43 79 43 75 7Z');
  const band = rib(`M35 ${hem-16}Q100 ${hem-10} 165 ${hem-16}L165 ${hem-1}Q100 ${hem+5} 35 ${hem-1}Z`);
  const pocket = path('M118 58L150 55V85L135 91 118 88Z',roll) + stitch('M120 63L148 60V84L135 89 120 86Z');
  const lapel = opening + path('M77 6L100 100 123 6Q100 19 77 6Z',tone(-.34)) +
    pair(shade('M66 25L55 39 100 111 91 70Z') + path('M79 4L58 28 75 33 59 38 100 104Z',roll) +
      seam('M75 33L82 31') + stitch('M77 10L63 26 81 33 64 39 95 92'));
  const flaps = pair(path('M43 127L85 123 86 134 45 138Z',roll) + stitch('M45 130L82 126'));
  const placket = path(`M96 29H104V${hem}H96Z`,roll) + repeat(7,i=>button(100,41+i*20,1.8));
  let detail = '';
  switch (item) {
    case 'tee':
      detail = crew + pair(stitch('M42 20Q49 44 40 67') + seam('M8 70L42 84')) +
        shade('M39 151Q63 131 90 134Q59 136 39 151Z M157 132Q125 104 106 115Q130 112 157 132Z',.09) +
        light('M52 141Q81 120 112 131Q81 126 52 141Z');
      break;
    case 'knit':
      detail = band + rib('M74 5Q100 0 126 5L125 32Q100 41 75 32Z') + oval(100,6,26,4,tone(-.33)) +
        pair(seam('M75 26Q66 60 39 70') + stitch('M78 28Q68 61 40 73'));
      break;
    case 'polo':
      detail = band + opening + path('M95 24H105V66H95Z',roll) + button(100,43,2) + button(100,58,2) + collar(fabric);
      break;
    case 'shirt':
      detail = placket + opening + collar(fabric) + pocket + pair(stitch('M42 25L72 18') +
        seam('M12 162L21 130 24 131 18 163M52 85Q57 114 49 137') + button(18,148,1.4)) +
        shade('M105 118Q133 111 149 125Q125 117 105 118Z',.12);
      break;
    case 'blouse':
      arms = pair(path('M42 18Q26 20 22 46L6 127Q-4 154 14 165L31 168Q41 166 40 143L51 68Z',cloth) +
        shade('M42 43Q32 91 24 169L34 165Z M13 149L18 165 14 160Z') + path('M10 162L34 166 31 181 7 177Z',roll) +
        button(13,171,1.7) + seam('M16 162L10 149M28 164L34 144M21 163L18 146'));
      detail = opening + path('M74 9Q80 32 100 53Q121 29 126 9L100 42Z',roll) +
        pair(path('M78 5L62 12Q64 41 97 48Q72 24 78 5Z',roll) + seam('M69 40Q57 68 64 84M75 46Q64 79 71 97') +
          light('M87 44Q76 92 90 138L92 91Z')) + seam('M100 52V159') + repeat(5,i=>button(100,58+i*21,1.8));
      break;
    case 'hoodie':
      detail = band + path('M54 21C63 -8 137 -8 146 21L100 48Z',tone(-.31)) +
        pair(path('M103 47C61 34 56 11 81 3Q55 4 52 17Q51 35 73 41L98 51Z',roll) +
          seam('M91 43Q46 26 67 9M60 34L40 71') + stitch('M54 29L37 66') + oval(86,40,3,3,tone(.21))) +
        path('M86 40Q89 50 81 82M114 40Q109 66 116 87','none',2.2) + oval(81,81,1.6,4,tone(.4)) + oval(116,86,1.6,4,tone(.4)) +
        path('M70 101H130Q132 122 151 130L149 152H51L49 130Q68 122 70 101Z',cloth) + pair(stitch('M74 104Q70 126 51 133'));
      break;
    case 'cardigan':
      detail = opening + path('M79 6L100 85 121 6Q100 16 79 6Z',tone(-.25)) + band +
        pair(rib('M78 5L70 8 95 89V194H100V82Z') + path('M46 124H84V163H46Z',cloth) + rib('M46 121H84V130H46Z')) +
        repeat(5,i=>button(100,94+i*22,3.4));
      break;
    case 'jacket':
      detail = band + opening + collar(fabric) + path('M98 32V185H102V32Z',tone(-.3)) +
        path('M100 34V184','none',1.8,'stroke="#d2c8b0" stroke-dasharray="1 1"') +
        pair(path('M50 97L55 95 76 134 70 137Z',roll) + seam('M40 54L95 60')) + path('M97 32H103V44H97Z','#c7bda8');
      break;
    case 'coat':
    case 'blazer':
      detail = flaps + seam(`M100 90V${item === 'blazer' ? 198 : hem}`) + lapel + seam('M116 64L150 60 150 65 116 69Z') +
        (item === 'coat' ? pair(repeat(3,i=>button(85,104+i*31,3.8))) : button(100,107,3.5) + button(100,139,3.5) +
          pair(seam('M66 74Q78 103 72 123M48 86Q51 121 48 125') + stitch('M45 135L83 131') + button(14,165,1.6) + button(17,159,1.6)));
      break;
    case 'trench':
      detail = pair(path('M41 18L77 6 95 72 39 77Z',roll) + path('M39 18L70 9 73 17 42 26Z',roll) +
        button(66,14) + path('M45 161L67 129 73 133 51 165Z',roll) + repeat(4,i=>button(84,81+i*31,3.5))) +
        seam('M101 96V279') + lapel + path('M35 105Q100 111 165 105V119Q100 125 35 119Z',roll) +
        path('M84 104H110V125H84Z','none',3) + path('M92 115L70 196 85 199 101 118Z',cloth);
      break;
    case 'puffer':
      arms = pair(group('rotate(5 36 32)',path('M15 48Q16 24 33 21L56 29 56 50Q32 54 15 48Z',roll) +
        repeat(5,i=>group(`translate(0 ${i*25})`,path('M15 48Q32 52 56 48Q60 62 56 73Q36 77 15 73Q11 62 15 48Z',roll))) +
        rib('M19 173Q34 177 50 173V182Q35 186 19 182Z')));
      body = path('M35 47Q31 30 38 20L73 9H127L162 20Q169 30 165 47Q100 57 35 47Z',roll) +
        repeat(8,i=>group(`translate(0 ${i*26})`,path('M35 47Q100 56 165 47Q171 61 165 73Q100 83 35 73Q29 61 35 47Z',roll) +
          light('M42 52Q82 59 128 55Q82 62 42 52Z'))) +
        pair(seam('M40 23Q51 41 43 77L45 251') + stitch('M43 23Q54 41 46 77L48 251'));
      detail = path('M65 5Q100 -3 135 5L138 34Q100 43 62 34Z',roll) + oval(100,6,35,5,tone(-.29)) +
        path('M93 9H107V262H93Z',cloth) + repeat(8,i=>button(100,26+i*31)) + pair(path('M45 164L63 124 70 127 53 168Z',roll));
      break;
  }
  return arms + body + detail;
}

function collar({ roll }) {
  return pair(shade('M76 8L65 40 100 29Z') + path('M80 4L70 13 67 36 99 25Z',roll) + stitch('M70 32L95 24 80 8'));
}

function lower(item, { cloth, roll, button, tone }) {
  const jeans = item === 'jeans';
  const short = item === 'shorts';
  const wide = item === 'wide';
  const end = short ? 122 : 275;
  const x = wide ? 18 : short ? 29 : jeans ? 51 : 42;
  const body = `M50 4Q100 10 150 4Q166 47 166 75L${200-x} ${end}L107 ${end-1} 100 79 93 ${end-1} ${x} ${end} 34 75Q34 48 50 4Z`;
  const waist = path('M50 4Q100 11 150 4L154 18Q100 25 46 18Z',roll) +
    pair(path('M63 4L69 5 67 22 61 21Z',roll) + stitch('M64 6L62 20')) + button(100,14);
  if (item === 'aline') {
    return path('M49 4Q100 10 151 4L195 193Q100 221 5 193Z',cloth) + waist +
      pair(shade('M67 22L34 200 62 205Z') + light('M70 22L67 205 83 206Z') + seam('M62 22L50 89')) +
      stitch('M9 188Q100 215 191 188');
  }
  const pockets = jeans ? seam('M46 22Q69 46 86 22M44 25Q69 49 88 23') + button(45,28,1.6) + button(85,24,1.6) :
    seam('M64 21Q46 52 36 58') + stitch('M67 22Q51 50 37 61');
  return path(body,cloth) + waist + seam('M100 22V80M110 22V57Q109 67 100 69') + stitch('M113 22V58Q111 70 100 72') +
    pair(pockets + shade(`M99 78L93 ${end-2}Q89 ${end-36} 92 91Q91 81 74 72Q92 79 99 78Z`,.14) +
      shade('M40 70Q56 61 85 65Q53 65 40 70Z',.09) +
      light(`M62 58Q49 95 ${x+10} ${end-6}Q48 82 62 58Z`,.11) +
      seam(`M40 66L${x+4} ${end-1}`) + stitch(`M${x+1} ${end-7}L92 ${end-8}`)) +
    (item === 'trousers' ? pair(seam('M72 23Q64 87 68 272') + light('M73 24Q70 156 69 271Q64 96 73 24Z') +
      path('M75 23L69 64 67 24Z',tone(-.17),0)) : '') +
    (wide ? pair(shade('M71 21Q52 86 48 273L64 273Z M82 22L78 108 89 22Z',.11) +
      light('M72 24Q60 210 66 273L74 273Z',.14) + seam('M70 23L67 53M83 22L82 42')) : '') +
    (short ? pair(path('M32 110L94 109 93 122 29 122Z',roll) + stitch('M34 113L92 112') + seam('M78 22L74 46')) : '') +
    (jeans ? seam('M54 31L55 50 73 51 75 36') + pair(stitch('M48 20L64 22M97 84L90 272') +
      light('M46 80Q60 46 84 86L78 163Q62 133 53 165Z',.09) +
      shade('M43 147Q56 153 78 154Q54 156 43 147Z M45 162Q55 164 72 160Q56 168 45 162Z',.1) +
      path('M50 260L94 259 93 275H51Z',tone(.11)) + stitch('M53 271H90')) : '');
}

function dress(item, fabric) {
  const { cloth, roll, button, texture, rib } = fabric;
  const slip = item === 'slip';
  const shirt = item === 'shirtdress';
  const bodice = slip ? 'M62 29Q78 25 100 48Q122 25 138 29L150 61Q130 97 146 129L185 286Q100 306 15 286L54 129Q70 97 50 61Z' :
    'M43 18L77 6H123L157 18 158 61Q132 99 154 135L182 287Q100 305 18 287L46 135Q68 99 42 61Z';
  const arms = slip ? pair(path('M62 30Q61 -20 51 30L50 63','none',3)) :
    pair(path('M44 18Q32 20 26 39L2 148 28 155 48 59Z',cloth) + stitch('M6 142L30 148') + shade('M42 42L14 151 28 154Z'));
  return arms + path(bodice, cloth) + (item === 'knitdress' ? path(bodice,texture,0,'opacity=".65"') : '') +
    pair(shade('M68 113Q64 149 40 290L63 294Z M80 164Q75 235 83 296L90 295Z') +
      light('M73 136L65 292 77 294Z M54 125L22 286 37 289Z') + seam('M53 61L79 73')) +
    stitch('M21 282Q100 300 179 282') + (shirt ?
      path('M95 22H105V295H95Z',roll) + repeat(10,i=>button(100,39+i*24,2)) + collar(fabric) +
      path('M51 95Q100 101 149 95V107Q100 113 51 107Z',roll) +
      path('M78 102L56 171 68 173 88 105 98 163 109 162 90 101Z',cloth) + oval(85,102,8,7,roll) :
      slip ? seam('M56 81Q100 97 144 81') + light('M65 40L102 55 134 39Q100 66 65 40Z',.3) :
      rib('M78 2Q100 0 122 2L124 22Q100 30 76 22Z') + oval(100,4,22,3,fabric.tone(-.3)));
}

// Profiles are drawn from toe to heel, with a second shoe set behind.
function footwear(item, { cloth, roll, tone, trim }) {
  const boot = item === 'ankleboot';
  const sport = ['runner','sneaker'].includes(item);
  const sole = sport ? '#ede9df' : tone(-.42);
  const shapes = {
    sneaker: 'M4 72Q5 63 18 62L36 60 69 38 74 31 83 36Q103 53 119 36Q127 33 128 48L130 71Q68 82 4 72Z',
    runner: 'M4 71Q7 63 19 62Q34 59 45 48L68 33 74 26 84 31Q102 53 117 33L123 27Q128 32 126 40L132 65Q72 86 4 71Z',
    loafer: 'M3 72Q1 61 20 59Q48 58 64 42L77 40 81 47Q93 55 121 41Q128 40 128 55L127 68Q67 73 3 72Z',
    ankleboot: 'M3 74Q3 65 24 62Q45 61 69 36L66 6Q96 0 120 5L118 39Q129 52 126 68L88 68Q61 81 3 74Z',
    flats: 'M4 73Q5 62 18 60L43 56Q53 67 72 65Q96 63 119 45Q129 45 126 71Q55 82 4 73Z',
    derby: 'M3 74Q5 65 19 62L37 60Q59 56 74 37L87 41Q100 52 119 39Q129 40 128 69Q96 65 73 72Q43 81 3 74Z',
  };
  const details = {
    sneaker: path('M6 71Q9 61 34 61L40 75M103 43L121 37 128 50 111 53Z',roll) +
      path('M35 60L73 34 83 42 49 67Z',roll) + stitch('M31 62L37 73M97 44L106 72M54 68L89 46') +
      oval(64,69,1.4,1.4,tone(-.55)) + oval(71,69,1.4,1.4,tone(-.55)),
    runner: path('M6 70L26 60 49 67 78 47 88 50 57 74Z',roll) +
      path('M77 68Q111 63 125 39L130 52 110 70Z',trim) + path('M41 53L71 31 86 41 48 64Z',cloth) +
      stitch('M33 58L50 67M90 47L100 59M107 45L111 51') + light('M11 68L26 62 42 68Z',.38),
    loafer: path('M38 60L58 47Q62 55 80 53L64 63Q46 65 38 60Z',roll) +
      path('M52 56L59 54 65 56 58 58Z',tone(-.52)) + seam('M6 67Q10 62 40 62L53 68M109 49L111 68') +
      stitch('M8 68Q19 65 37 65M86 52Q99 57 124 45'),
    ankleboot: oval(93,5,27,3,tone(-.43)) + path('M83 12L110 11 107 43Q95 55 86 43Z',tone(-.31)) +
      repeat(8,i=>path(`M${85+i*3} 14L${88+i*2.5} 43`,'none',.65)) +
      stitch('M79 10L82 47Q93 58 112 47L115 8M69 36Q75 36 73 56') + path('M112 8L114 0H119L117 9Z',roll) +
      shade('M47 57L69 49Q78 51 86 68Q72 54 47 57Z') + light('M60 46L71 42 77 45Z'),
    flats: path('M5 71Q8 60 30 59Q37 65 33 75Z',trim) + seam('M43 60Q75 83 122 48M111 53L115 71') +
      path('M41 57Q29 47 32 55Q34 59 41 57Q52 47 52 54Q47 58 41 57Z',roll) + oval(41,57,2,2,trim),
    derby: path('M63 50L87 40Q98 57 123 41L117 51Q90 54 82 68L74 65Z',roll) +
      seam('M28 62Q38 64 39 75M113 53L117 68') + stitch('M24 63Q35 66 36 75M68 52L81 63 100 52'),
  };
  const shoe = path(shapes[item],cloth) + details[item] +
    light('M8 69Q12 63 35 63Q15 65 8 69Z M116 55L120 51 121 64Z',.22) +
    (sport || item === 'derby' ? repeat(sport ? 5 : 3,i=>group(`translate(${(sport?47:62)+i*6} ${(sport?55:50)-i*4})`,
      oval(5,6,2,2,tone(-.4)) + path('M-2 0L5 6','none',2.4,`stroke="${sport ? tone(.53) : tone(-.45)}"`))) : '') +
    (item === 'runner' ? path('M3 69Q29 78 62 72L130 61 134 73Q100 78 68 83Q8 90 3 69Z',sole) +
      shade('M82 73L130 65 133 72 100 75Z') + repeat(8,i=>path(`M${18+14*i} ${i<4?83:88-2*i}l8 -1`,'none',2.7)) :
      sport ? path('M4 70Q43 79 130 68V81Q13 93 4 76Z',sole) + stitch('M8 74Q41 82 127 73') + seam('M15 80Q51 86 129 78') :
      item === 'flats' ? path('M4 72Q49 78 127 69V78H105V74Q12 82 4 75Z',sole) :
      path('M3 72Q52 79 91 67L128 67V81H100L95 71Q37 86 3 77Z',sole) + seam('M99 78H127M99 75H127'));
  return group('translate(32 0) rotate(-5 76 54)',shoe) + group('translate(0 34)',shoe);
}

function handbag(item, { cloth, roll, trim, tone }) {
  const hardware = '#c6ab79';
  switch (item) {
    case 'crossbody':
      return path('M10 93C0 -19 129 -13 131 93','none',6) + path('M10 92C0 -18 129 -12 131 93','none',2,`stroke="${tone(.18)}"`) +
        path('M12 87L129 87 133 134Q130 147 118 147H20Q8 146 8 131Z',cloth) +
        path('M12 87H129V116Q75 132 11 116Z',roll) + stitch('M16 91H125V113Q75 127 16 113Z') +
        path('M61 112H80V131H61Z',hardware) + path('M64 119H77V124H64Z',tone(-.3)) +
        path('M6 71H14L15 89H6ZM126 74H135V90H127Z',roll) + oval(10,84,3,3,hardware) +
        oval(131,84,3,3,hardware) + path('M17 37L25 42 19 53 11 49Z','none',2,'stroke="#bda577"');
    case 'tote':
      return path('M4 49Q70 54 136 49L125 146H15Z',cloth) + path('M35 75C28 -19 112 -19 105 75','none',7) +
        stitch('M6 59H134M20 142H120') + shade('M4 49L28 133 20 146H15Z') + pairHandleTabs();
    case 'backpack':
      return path('M53 24C50 1 90 1 87 24','none',6) + path('M36 31C12 26 -3 61 7 125L20 136M104 31C128 26 143 61 133 125L120 136','none',8) +
        path('M5 78L15 80 14 89 5 88ZM126 80L136 78 136 88 126 89Z',trim) +
        path('M15 64Q15 19 69 18Q125 19 125 64L131 138Q120 151 71 148Q12 151 9 138Z',cloth) +
        path('M24 91Q25 71 70 75Q117 71 116 91V133Q70 143 24 133Z',roll) + seam('M25 91H116M25 69C18 12 120 12 115 69') +
        stitch('M29 70C22 17 114 17 111 70M27 95H114M28 129Q72 138 112 129') +
        path('M93 89H99V104H93ZM102 42L107 41 113 55 108 56Z',trim) + seam('M12 114L22 109M117 109L128 114');
    case 'shoulder':
      return path('M9 93C2 -16 143 -16 131 93','none',8) + path('M8 75Q70 100 132 75L137 132Q119 151 69 149Q10 151 3 132Z',cloth) +
        stitch('M9 81Q70 107 131 81') + path('M59 87H80V110H59Z',trim) + oval(69,108,5,5,hardware);
  }
}

function pairHandleTabs() {
  return [35,105].map(x=>group(`translate(${x} 54)`,seam('M-4 0H4V23H-4ZM-4 0L4 23M4 0L-4 23'))).join('');
}

function headwear(item, { cloth, roll, rib, button, tone }) {
  switch (item) {
    case 'beanie':
      return rib('M13 73Q10 8 65 7Q120 8 117 73Z') + seam('M65 8Q48 14 47 51M65 8Q82 14 84 50') +
        rib('M10 53Q67 48 120 53L119 84Q66 91 11 84Z');
    case 'cap':
      return path('M21 61C19 -6 127 -11 124 61Q89 76 21 61Z',cloth) +
        path('M22 53Q65 50 90 66Q47 95 2 76Z',roll) + stitch('M5 74Q44 88 85 66') +
        seam('M70 11Q41 19 42 53M70 11Q91 21 90 65') + button(70,10);
    case 'bucket':
      return path('M23 52L32 14Q65 2 98 14L107 52 129 78Q71 96 1 78Z',cloth) +
        path('M23 52Q65 65 107 52L129 78Q71 96 1 78Z',roll) + seam('M26 42Q65 54 104 42') +
        repeat(4,i=>group(`translate(0 ${i*4})`,stitch('M20 58Q65 72 110 58')));
    case 'beret':
      return path('M23 51H109L102 73Q65 76 27 65Z',tone(-.25)) + path('M73 18L77 8','none',4) +
        path('M25 62C4 58 1 45 18 36Q38 24 62 18Q97 10 119 33C136 52 120 68 103 69Q67 57 25 62Z',roll) +
        shade('M18 48Q21 56 56 52Q111 47 119 35Q115 54 77 55Q33 61 18 48Z') + seam('M106 65Q91 58 53 58') +
        light('M19 41Q47 26 73 23Q44 26 19 41Z',.36);
  }
}

function accessory(item, { cloth, roll, trim, tone, button }) {
  switch (item) {
    case 'scarf':
      return group('rotate(9 50 90)', path('M25 15H77V163H25Z',cloth) +
        repeat(13,i=>path(`M${26+i*4} 160l${i%3-1} ${10+i%4}`,'none',2))) +
        group('rotate(-10 50 90)',path('M24 14H70V145H24Z',cloth) + stitch('M24 134H70') +
          repeat(12,i=>path(`M${25+i*4} 145l${i%3-1} 12`,'none',2))) +
        path('M15 17Q51 -1 84 13L90 49Q58 65 12 61Z',roll) +
        path('M13 29Q46 34 85 12L87 26Q47 57 13 46Z',cloth) +
        shade('M22 60Q53 67 75 55L74 66Q63 60 22 70Z M28 90L39 120 35 86Z') +
        stitch('M15 56Q57 60 86 47M29 136L72 127M30 140L73 131') + seam('M18 24Q45 23 69 11');
    case 'watch':
      return path('M37 5H63L68 69V113L61 175H39L32 113V69Z',cloth) + stitch('M41 8L36 83 42 171M59 8L64 83 58 171') +
        repeat(5,i=>oval(50,135+i*8,1.6,1.6,tone(-.6))) + path('M37 18H63V25H37Z',roll) +
        path('M80 86H85V94H80Z',trim) + oval(50,90,31,31,trim) + oval(50,90,27,27,'#f3eee4') +
        repeat(12,i=>group(`rotate(${i*30} 50 90)`,path('M50 65V69','none',2))) + path('M38 82L50 90 65 77','none',2.5) + oval(50,90,2,2,trim) + seam('M50 90L44 113');
    case 'belt':
      return path('M5 41Q86 3 152 35V79Q99 103 8 83Z',cloth) +
        oval(88,34,64,24,tone(-.38)) + repeat(4,i=>oval(88,34,62-4*i,23-2*i,'none',1.8)) +
        path('M7 38Q54 79 152 39L150 80Q94 106 7 81Z',cloth) +
        stitch('M10 44Q56 80 149 44M10 77Q61 100 148 77') +
        path('M44 54L53 56V94L44 92Z',roll) +
        path('M63 54Q83 57 105 55V97Q84 100 63 97Z','none',5,'stroke="#bba67d"') +
        path('M66 75H96','none',4,'stroke="#bba67d"') +
        repeat(3,i=>oval(116+i*12,73-i*3,2,2,tone(-.48)));
    case 'necklace':
      return path('M50 10C-35 10 20 148 50 148S135 10 50 10Z','none',2.8) +
        oval(50,149,4,6,trim) + oval(50,163,11,13,trim) + button(50,10,3);
    case 'bracelet':
      return repeat(22,i=>group(`rotate(${i*360/22} 50 50)`,oval(50,10,7,8,trim))) + button(50,10,6);
    case 'earrings':
      return [25,75].map(x=>group(`translate(${x} 20)`,oval(0,0,8,8,trim) +
        oval(0,13,4,6,trim) + path('M0 17C-43 94 43 94 0 17Z',trim) + light('M-3 30Q-20 60 -5 64Z',.4))).join('');
  }
}

// Pattern bounds exclude the surrounding paper. Fit uniformly, never stretch.
function pattern(item, slot) {
  const upperHem = { puffer: 263, coat: 286, trench: 282, blazer: 207, jacket: 189, cardigan: 198,
    tee: 168, shirt: 188, knit: 188, polo: 170, hoodie: 190, blouse: 188 };
  const [draw, width, height, top = 0] = {
    outer: [upper,200,upperHem[item]], top: [upper,200,upperHem[item]],
    bottom: [lower,item === 'aline' ? 200 : item === 'wide' ? 170 : 140, item === 'shorts' ? 125 : item === 'aline' ? 210 : 280],
    dress: [dress,200,301], shoes: [footwear,168,item === 'ankleboot' ? 130 : 100,item === 'ankleboot' ? -6 : 23],
    bag: [handbag,141,152], hat: [headwear,130,91],
    accessory: [accessory,item === 'belt' ? 160 : 100,['bracelet','earrings','belt'].includes(item) ? 100 : 180],
  }[slot];
  return { draw, width, height, top, left: slot === 'bottom' ? (200-width)/2 : 0 };
}

// Reserve a separate rectangle for each piece. Move the smalls into
// the space above the trousers and share the remaining shelf out evenly.
function arrange(look) {
  const boxes = {};
  function shelf(slots,x,y,w,h) {
    const chosen = slots.filter(s=>look[s]);
    if (!chosen.length) return;
    const unit = w / chosen.length;
    chosen.forEach((slot,i)=>{ boxes[slot] = [x+i*unit,y,unit,h]; });
  }
  if (look.dress) {
    if (look.outer && !look.bag && !look.hat && !look.accessory) {
      boxes.outer = [5,0,286,320];
      boxes.dress = [292,14,293,414];
      boxes.shoes = [74,320,204,120];
    } else if (look.outer) {
      boxes.outer = [0,0,244,310];
      boxes.dress = [245,28,211,329];
      shelf(['shoes','accessory'],0,322,244,118);
      boxes.hat = [458,15,142,106];
      boxes.bag = [456,look.hat ? 130 : 78,144,192];
      if (!look.bag && look.accessory) {
        boxes.accessory = [470,160,110,180];
        boxes.shoes = [57,319,183,121];
      }
    } else {
      boxes.dress = [look.bag || look.hat || look.accessory ? 26 : 64,0,300,440];
      const extras = ['hat','bag','accessory'].filter(s=>look[s]);
      if (extras.length === 3) {
        boxes.hat = [370,0,137,100];
        shelf(extras.slice(1),326,100,272,196);
      } else shelf(extras,329,32,266,248);
      boxes.shoes = extras.length ? [340,292,200,142] : [369,180,197,164];
    }
  } else if (look.outer) {
    const long = ['puffer','coat','trench'].includes(look.outer[0]);
    boxes.outer = [0,0,237,long ? 310 : 268];
    boxes.top = [240,9,208,207];
    boxes.bottom = [449,look.hat ? 110 : 56,151,314];
    boxes.hat = [463,5,125,98];
    boxes.shoes = [24,long ? 312 : 276,190,long ? 128 : 149];
    if (look.bag && look.accessory) {
      const split = ['scarf','necklace','belt'].includes(look.accessory[0]) ? 346 : 368;
      boxes.bag = [238,220,split-238,196];
      boxes.accessory = [split,238,448-split,190];
    } else shelf(['bag','accessory'],238,228,210,200);
    if (!look.bag && !look.accessory) {
      boxes.shoes = [long ? 180 : 95, long ? 311 : 269, 212, long ? 127 : 159];
      boxes.top = [238,13,210,240];
    }
  } else {
    boxes.top = [5,4,297,253];
    boxes.bottom = [342,look.hat ? 92 : 28,230,341];
    boxes.hat = [340,0,151,92];
    shelf(['shoes','bag','accessory'],2,265,look.bag && look.accessory ? 337 : 307,171);
  }
  return boxes;
}

// Jewellery stays legible without expanding to the size of a garment.
const scaleLimits = { watch: .59, earrings: .53, bracelet: .67, belt: .79, necklace: .74, shoes: 1.07, hat: 1.02, shorts: 1.22 };
const label = items => items.map(p=>p.text).join('、');
function illustrate(items, boxes, title, width, height) {
  const prefix = 'garment-' + ++sequence;
  let defs = '';
  const art = items.map(({ slot, item, hex })=>{
    const { draw, width: w, height: h, left, top } = pattern(item,slot);
    const fabric = textile(hex, prefix + '-' + slot);
    defs += fabric.defs;
    const [x,y,bw,bh] = boxes[slot];
    const limit = items.length === 1 ? Infinity : (scaleLimits[item] ?? scaleLimits[slot] ?? 2);
    const scale = Math.min((bw-10)/w, (bh-10)/h, limit);
    const tx = x + (bw-w*scale)/2 - left*scale;
    const ty = y + (bh-h*scale)/2 - top*scale;
    return `<g stroke="${fabric.ink}" transform="translate(${tx} ${ty}) scale(${scale})">${draw(item,fabric)}</g>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc([title,label(items)].filter(Boolean).join(' · '))}" stroke-linecap="round" stroke-linejoin="round">
    <defs>${defs}<filter id="${prefix}-shadow" x="-12%" y="-12%" width="130%" height="135%"><feDropShadow dx="1.5" dy="3" stdDeviation="3" flood-color="#30281f" flood-opacity=".17"/></filter></defs>
    <g filter="url(#${prefix}-shadow)">${art}</g></svg>`;
}

// Read untrusted saved looks once, so validation and drawing use identical data.
function checkedLook(value) {
  try {
    if (!value || typeof value !== 'object' || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return null;
    const look = Object.create(null);
    for (const slot of Reflect.ownKeys(value)) {
      const pair = value[slot];
      if (typeof slot !== 'string' || !Array.isArray(pair) || pair.length !== 2) return null;
      look[slot] = [pair[0], pair[1]];
    }
    return lookProblem(look) ? null : look;
  } catch {
    return null;
  }
}

function drawLook(valid, title) {
  return valid ? illustrate(lookItems(valid), arrange(valid), title, 600, 440) : '';
}

export function renderOutfit(look, { title } = {}) {
  const valid = checkedLook(look);
  return drawLook(valid,title);
}

export function renderPiece(slot, item, color) {
  if (![slot,item,color].every(v=>typeof v === 'string') || !Object.hasOwn(GARMENTS,slot) || !Object.hasOwn(GARMENTS[slot].items,item) || !Object.hasOwn(COLORS,color)) return '';
  return illustrate(lookItems({ [slot]: [item,color] }), { [slot]: [12,12,216,216] }, '', 240,240);
}

const clean = s => typeof s === 'string' ? s.trim() : '';
export function renderCard({ title, facts, card, look, badge } = {}) {
  const valid = checkedLook(look);
  const art = drawLook(valid,clean(title));
  const palette = valid ? lookColors(valid).map(({ label,hex }) =>
    `<span><i style="background:${hex}"></i>${esc(label)}</span>`).join('') : '';
  const rows = CARD_FIELDS.filter(({ id })=>clean(card?.[id])).map(({ id,label })=>
    `<div><dt>${esc(label)}</dt><dd>${esc(clean(card[id]))}</dd></div>`).join('');
  const detail = clean(card?.[CARD_DETAIL.id]);
  const info = Array.isArray(facts) ? facts.map(clean).filter(Boolean).join('　·　') : clean(facts);
  return `<article class="outfit-card">
    <div class="oc-heading">
      ${clean(title) ? `<h3>${esc(clean(title))}</h3>` : ''}
      ${info ? `<div class="oc-facts">${esc(info)}</div>` : ''}
      ${clean(badge) ? `<span class="oc-badge">${esc(clean(badge))}</span>` : ''}
    </div>
    ${art ? `<div class="oc-art">${art}</div><div class="oc-colors">${palette}</div>` : ''}
    ${rows ? `<dl>${rows}</dl>` : ''}
    ${detail ? `<details><summary>${esc(CARD_DETAIL.label)}</summary><div>${esc(detail)}</div></details>` : ''}
  </article>`;
}
