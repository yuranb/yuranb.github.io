// 代码绘制的平铺衣物搭配图（严禁画人）与 8 位搭配师织物号牌 SVG 引擎
// 全部为纯内联 SVG 矢量图形，零外链、零 <img>、零品牌标志。

function hexToRgb(hex) {
  const clean = String(hex || '#666666').replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map(ch => ch + ch).join('')
    : clean.padEnd(6, '6').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function shade(hex, ratio) {
  const [r, g, b] = hexToRgb(hex);
  const adj = ch => {
    if (ratio >= 0) return Math.round(ch + (255 - ch) * ratio);
    return Math.round(ch * (1 + ratio));
  };
  return `rgb(${adj(r)}, ${adj(g)}, ${adj(b)})`;
}

function lum(hex) {
  const [r, g, b] = hexToRgb(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function edgeTone(hex) {
  return lum(hex) > 0.62 ? shade(hex, -0.26) : shade(hex, -0.4);
}

function seamColor(hex) {
  return lum(hex) > 0.58 ? shade(hex, -0.22) : shade(hex, 0.28);
}

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));
}

// 抽象织物领标（无任何品牌字样或标识）
function wovenLabel(x, y, fill = '#EDE6DA', border = '#A89680') {
  return `<rect x="${x}" y="${y}" width="18" height="6" rx="0.8" fill="${fill}" stroke="${border}" stroke-width="0.6" opacity="0.85"/>`;
}

// ---------- 平铺上装/外套（左上区 x: 24..182, y: 18..162） ----------
function drawTopGarment(variant, main, aux, accent, uid) {
  const stroke = edgeTone(main);
  const seam = seamColor(main);
  const light = shade(main, 0.14);
  const innerShadow = shade(main, -0.26);
  const gradFill = `url(#garmentLit-${uid})`;

  if (variant === 'blazer_f' || variant === 'blazer_m' || variant === 'blazer_u') {
    const isFemale = variant === 'blazer_f';
    const waistIn = isFemale ? 13 : 5;
    const hemW = isFemale ? 45 : 43;
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M58 28 L80 22 Q98 20 116 22 L138 28 L168 58 L155 132 L139 132 L143 76
                 L${136 - waistIn * 0.25} 102 L${98 + hemW} 152 L50 152
                 L${60 + waistIn * 0.25} 102 L53 76 L57 132 L41 132 L28 58 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M58 28 L80 22 Q98 20 116 22 L138 28 L168 58 L155 132 L139 132 L143 76
                 L${136 - waistIn * 0.25} 102 L${98 + hemW} 152 L50 152
                 L${60 + waistIn * 0.25} 102 L53 76 L57 132 L41 132 L28 58 Z"
              fill="${gradFill}"/>
        <path d="M58 28 L80 22 Q98 20 116 22 L138 28 L168 58 L155 132 L139 132 L143 76
                 L${136 - waistIn * 0.25} 102 L${98 + hemW} 152 L50 152
                 L${60 + waistIn * 0.25} 102 L53 76 L57 132 L41 132 L28 58 Z"
              fill="url(#twill-${uid})" opacity="0.42"/>
        <!-- 内搭领口与后领标 -->
        <path d="M80 22 Q98 30 116 22 L98 96 Z" fill="${aux}" stroke="${shade(aux, -0.22)}" stroke-width="0.75"/>
        <path d="M82 22 Q98 29 114 22" fill="none" stroke="${innerShadow}" stroke-width="3.2" stroke-linecap="round"/>
        ${wovenLabel(89, 25)}
        <!-- 驳头立体层次与暗影 -->
        <path d="M80 22 L68 38 L78 52 L73 61 L98 98 L98 94 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85" stroke-linejoin="round"/>
        <path d="M116 22 L128 38 L118 52 L123 61 L98 98 L98 94 Z" fill="${shade(main, 0.08)}" stroke="${stroke}" stroke-width="0.85" stroke-linejoin="round"/>
        <!-- 胸省与自然衣褶 -->
        <path d="M74 92 L71 138" stroke="${innerShadow}" stroke-opacity="0.24" stroke-width="1"/>
        <path d="M122 92 L125 138" stroke="${innerShadow}" stroke-opacity="0.24" stroke-width="1"/>
        <!-- 胸袋与袋盖 -->
        <path d="M62 110 L86 110 L86 119 Q74 122 62 119 Z" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.8"/>
        <path d="M110 110 L134 110 L134 119 Q122 122 110 119 Z" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.8"/>
        <line x1="112" y1="68" x2="128" y2="68" stroke="${seam}" stroke-width="1.3" stroke-linecap="round"/>
        <path d="M115 68 L118 62 L123 68 Z" fill="${accent}" opacity="0.85"/>
        <!-- 门襟与纽扣 -->
        <line x1="98" y1="98" x2="98" y2="151" stroke="${seam}" stroke-width="0.85" stroke-dasharray="2.5 2"/>
        <circle cx="94" cy="108" r="2.6" fill="${accent}" stroke="${stroke}" stroke-width="0.6"/>
        ${isFemale ? '' : `<circle cx="94" cy="126" r="2.6" fill="${accent}" stroke="${stroke}" stroke-width="0.6"/>`}
        <!-- 袖缝与叠扣 -->
        <line x1="42" y1="122" x2="56" y2="123" stroke="${seam}" stroke-width="0.75" stroke-dasharray="2 2"/>
        <line x1="140" y1="123" x2="154" y2="122" stroke="${seam}" stroke-width="0.75" stroke-dasharray="2 2"/>
        <circle cx="46" cy="127" r="1.4" fill="${accent}"/>
        <circle cx="150" cy="127" r="1.4" fill="${accent}"/>
      </g>`;
  }

  if (variant === 'trench_f') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M59 24 L80 18 Q98 15 116 18 L137 24 L169 58 L154 130 L137 130 L140 76
                 L138 156 L58 156 L56 76 L59 130 L42 130 L27 58 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M59 24 L80 18 Q98 15 116 18 L137 24 L169 58 L154 130 L137 130 L140 76
                 L138 156 L58 156 L56 76 L59 130 L42 130 L27 58 Z"
              fill="${gradFill}"/>
        <path d="M59 24 L80 18 Q98 15 116 18 L137 24 L169 58 L154 130 L137 130 L140 76
                 L138 156 L58 156 L56 76 L59 130 L42 130 L27 58 Z"
              fill="url(#twill-${uid})" opacity="0.34"/>
        <path d="M82 18 L98 54 L114 18 Z" fill="${aux}" stroke="${shade(aux, -0.25)}" stroke-width="0.75"/>
        ${wovenLabel(89, 20)}
        <path d="M81 18 L66 36 L80 49 L76 58 L98 58 L98 54 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        <path d="M115 18 L130 36 L116 49 L120 58 L98 58 L98 54 Z" fill="${shade(main, 0.08)}" stroke="${stroke}" stroke-width="0.85"/>
        <path d="M100 50 L132 45 L128 74 L100 66 Z" fill="${light}" stroke="${stroke}" stroke-width="0.8"/>
        <!-- 双排扣 -->
        <circle cx="88" cy="70" r="2.6" fill="${shade(accent, -0.32)}" stroke="${stroke}" stroke-width="0.5"/>
        <circle cx="108" cy="70" r="2.6" fill="${shade(accent, -0.32)}" stroke="${stroke}" stroke-width="0.5"/>
        <circle cx="88" cy="86" r="2.6" fill="${shade(accent, -0.32)}" stroke="${stroke}" stroke-width="0.5"/>
        <circle cx="108" cy="86" r="2.6" fill="${shade(accent, -0.32)}" stroke="${stroke}" stroke-width="0.5"/>
        <!-- 腰带与金属扣 -->
        <rect x="56" y="98" width="84" height="9" rx="2" fill="${shade(main, -0.1)}" stroke="${stroke}" stroke-width="0.85"/>
        <rect x="92" y="96.5" width="12" height="12" rx="1.5" fill="none" stroke="#C8A984" stroke-width="1.8"/>
        <path d="M104 103 L116 130 L108 133 L98 106 Z" fill="${shade(main, -0.06)}" stroke="${stroke}" stroke-width="0.8"/>
        <!-- 衣摆暗褶 -->
        <path d="M76 112 L74 152 M122 112 L124 152" stroke="${innerShadow}" stroke-opacity="0.22" stroke-width="1.1"/>
        <!-- 袖绊 -->
        <rect x="41" y="116" width="17" height="5" rx="1" fill="${shade(main, -0.12)}" stroke="${stroke}" stroke-width="0.65"/>
        <rect x="138" y="116" width="17" height="5" rx="1" fill="${shade(main, -0.12)}" stroke="${stroke}" stroke-width="0.65"/>
      </g>`;
  }

  if (variant === 'field_m' || variant === 'field_u') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M58 26 L80 20 Q98 18 116 20 L138 26 L168 57 L154 130 L137 130 L138 74
                 L138 150 L58 150 L58 74 L59 130 L42 130 L28 57 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M58 26 L80 20 Q98 18 116 20 L138 26 L168 57 L154 130 L137 130 L138 74
                 L138 150 L58 150 L58 74 L59 130 L42 130 L28 57 Z"
              fill="${gradFill}"/>
        <path d="M58 26 L80 20 Q98 18 116 20 L138 26 L168 57 L154 130 L137 130 L138 74
                 L138 150 L58 150 L58 74 L59 130 L42 130 L28 57 Z"
              fill="url(#twill-${uid})" opacity="0.44"/>
        <path d="M78 20 Q98 14 118 20 L115 34 Q98 30 81 34 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        ${wovenLabel(89, 22)}
        <rect x="93" y="34" width="10" height="116" fill="${shade(main, -0.08)}" stroke="${stroke}" stroke-width="0.8"/>
        <circle cx="98" cy="48" r="2.2" fill="${accent}"/>
        <circle cx="98" cy="74" r="2.2" fill="${accent}"/>
        <circle cx="98" cy="100" r="2.2" fill="${accent}"/>
        <circle cx="98" cy="126" r="2.2" fill="${accent}"/>
        <!-- 抽绳腰线 -->
        <line x1="60" y1="90" x2="136" y2="90" stroke="${innerShadow}" stroke-opacity="0.3" stroke-width="1" stroke-dasharray="3 2"/>
        <!-- 四大风琴贴袋 -->
        <rect x="65" y="54" width="22" height="24" rx="1.5" fill="${shade(main, 0.05)}" stroke="${stroke}" stroke-width="0.8"/>
        <path d="M64 54 L88 54 L88 61 L76 65 L64 61 Z" fill="${shade(main, -0.06)}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="109" y="54" width="22" height="24" rx="1.5" fill="${shade(main, 0.05)}" stroke="${stroke}" stroke-width="0.8"/>
        <path d="M108 54 L132 54 L132 61 L120 65 L108 61 Z" fill="${shade(main, -0.06)}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="64" y="102" width="24" height="30" rx="2" fill="${shade(main, 0.05)}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="64" y="102" width="24" height="8" rx="1" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="108" y="102" width="24" height="30" rx="2" fill="${shade(main, 0.05)}" stroke="${stroke}" stroke-width="0.8"/>
        <rect x="108" y="102" width="24" height="8" rx="1" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.8"/>
      </g>`;
  }

  if (variant === 'mandarin_f' || variant === 'mandarin_u') {
    const knotColor = lum(aux) < 0.62 ? aux : accent;
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M60 28 L80 22 Q98 18 116 22 L136 28 L166 57 L152 126 L136 126 L137 76
                 L142 142 L54 142 L59 76 L60 126 L44 126 L30 57 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M60 28 L80 22 Q98 18 116 22 L136 28 L166 57 L152 126 L136 126 L137 76
                 L142 142 L54 142 L59 76 L60 126 L44 126 L30 57 Z"
              fill="${gradFill}"/>
        <path d="M60 28 L80 22 Q98 18 116 22 L136 28 L166 57 L152 126 L136 126 L137 76
                 L142 142 L54 142 L59 76 L60 126 L44 126 L30 57 Z"
              fill="url(#rib-${uid})" opacity="0.22"/>
        <!-- 立领与暗滚边 -->
        <path d="M80 20 Q98 13 116 20 L114 34 Q98 28 82 34 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        <path d="M82 32 Q98 26 114 32" fill="none" stroke="${knotColor}" stroke-width="1.8"/>
        ${wovenLabel(89, 21)}
        <line x1="98" y1="30" x2="98" y2="142" stroke="${knotColor}" stroke-width="1.5"/>
        <!-- 精致盘扣 -->
        <g stroke="${knotColor}" fill="${knotColor}">
          <path d="M87 48 Q98 44 109 48" fill="none" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="91" cy="48" r="2.2"/><circle cx="105" cy="48" r="2.2"/>
          <path d="M87 74 Q98 70 109 74" fill="none" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="91" cy="74" r="2.2"/><circle cx="105" cy="74" r="2.2"/>
          <path d="M87 100 Q98 96 109 100" fill="none" stroke-width="1.8" stroke-linecap="round"/>
          <circle cx="91" cy="100" r="2.2"/><circle cx="105" cy="100" r="2.2"/>
        </g>
        <line x1="44" y1="120" x2="60" y2="121" stroke="${knotColor}" stroke-width="2"/>
        <line x1="136" y1="121" x2="152" y2="120" stroke="${knotColor}" stroke-width="2"/>
      </g>`;
  }

  if (variant === 'balmacaan_m') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M62 24 L82 18 Q98 15 114 18 L134 24 Q158 46 168 64 L154 136 L138 136 L137 78
                 L143 156 L53 156 L59 78 L58 136 L42 136 L28 64 Q38 46 62 24 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M62 24 L82 18 Q98 15 114 18 L134 24 Q158 46 168 64 L154 136 L138 136 L137 78
                 L143 156 L53 156 L59 78 L58 136 L42 136 L28 64 Q38 46 62 24 Z"
              fill="${gradFill}"/>
        <path d="M62 24 L82 18 Q98 15 114 18 L134 24 Q158 46 168 64 L154 136 L138 136 L137 78
                 L143 156 L53 156 L59 78 L58 136 L42 136 L28 64 Q38 46 62 24 Z"
              fill="url(#twill-${uid})" opacity="0.5"/>
        <!-- 插肩线与高领内搭 -->
        <path d="M82 28 Q70 50 59 78" fill="none" stroke="${seam}" stroke-width="0.95" stroke-dasharray="3 2"/>
        <path d="M114 28 Q126 50 137 78" fill="none" stroke="${seam}" stroke-width="0.95" stroke-dasharray="3 2"/>
        <path d="M82 18 L98 35 L114 18 Z" fill="${aux}" stroke="${shade(aux, -0.2)}" stroke-width="0.75"/>
        ${wovenLabel(89, 20)}
        <path d="M82 18 L66 37 L83 46 L98 35 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        <path d="M114 18 L130 37 L113 46 L98 35 Z" fill="${shade(main, 0.08)}" stroke="${stroke}" stroke-width="0.85"/>
        <!-- 暗门襟与呢料垂褶 -->
        <line x1="98" y1="35" x2="98" y2="156" stroke="${seam}" stroke-width="1"/>
        <line x1="103" y1="35" x2="103" y2="156" stroke="${innerShadow}" stroke-width="0.65" opacity="0.4"/>
        <path d="M74 90 L70 152 M124 90 L128 152" stroke="${innerShadow}" stroke-opacity="0.2" stroke-width="1.2"/>
        <circle cx="98" cy="48" r="2.6" fill="${accent}"/>
        <line x1="65" y1="108" x2="77" y2="134" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <line x1="131" y1="108" x2="119" y2="134" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
      </g>`;
  }

  if (variant === 'suede_m') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M56 30 L80 22 Q98 19 116 22 L140 30 L167 60 L153 128 L137 128 L139 76
                 L139 142 L57 142 L57 76 L59 128 L43 128 L29 60 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M56 30 L80 22 Q98 19 116 22 L140 30 L167 60 L153 128 L137 128 L139 76
                 L139 142 L57 142 L57 76 L59 128 L43 128 L29 60 Z"
              fill="${gradFill}"/>
        <path d="M56 30 L80 22 Q98 19 116 22 L140 30 L167 60 L153 128 L137 128 L139 76
                 L139 142 L57 142 L57 76 L59 128 L43 128 L29 60 Z"
              fill="url(#suede-${uid})" opacity="0.45"/>
        ${wovenLabel(89, 24)}
        <path d="M78 22 L66 36 L86 43 L98 30 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        <path d="M118 22 L130 36 L110 43 L98 30 Z" fill="${shade(main, 0.08)}" stroke="${stroke}" stroke-width="0.85"/>
        <!-- 磨砂金属拉链 -->
        <line x1="98" y1="30" x2="98" y2="142" stroke="#C8AE8C" stroke-width="2.4"/>
        <line x1="98" y1="30" x2="98" y2="142" stroke="#4D3D2D" stroke-width="0.9" stroke-dasharray="1.8 1.8"/>
        <rect x="95.5" y="42" width="5" height="9" rx="1" fill="#D5BC9B" stroke="${stroke}" stroke-width="0.5"/>
        <!-- 罗纹收口 -->
        <rect x="57" y="133" width="82" height="9" rx="1" fill="${shade(main, -0.18)}" stroke="${stroke}" stroke-width="0.75"/>
        <line x1="43" y1="120" x2="59" y2="121" stroke="${shade(main, -0.24)}" stroke-width="5"/>
        <line x1="137" y1="121" x2="153" y2="120" stroke="${shade(main, -0.24)}" stroke-width="5"/>
        <line x1="66" y1="100" x2="77" y2="120" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
        <line x1="130" y1="100" x2="119" y2="120" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>
      </g>`;
  }

  if (variant === 'wrap_f') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M58 30 L80 22 Q98 19 116 22 L138 30 L165 58 L151 126 L135 126 L137 76
                 L139 144 Q98 150 57 144 L59 76 L61 126 L45 126 L31 58 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M58 30 L80 22 Q98 19 116 22 L138 30 L165 58 L151 126 L135 126 L137 76
                 L139 144 Q98 150 57 144 L59 76 L61 126 L45 126 L31 58 Z"
              fill="${gradFill}"/>
        <path d="M58 30 L80 22 Q98 19 116 22 L138 30 L165 58 L151 126 L135 126 L137 76
                 L139 144 Q98 150 57 144 L59 76 L61 126 L45 126 L31 58 Z"
              fill="url(#rib-${uid})" opacity="0.24"/>
        <path d="M78 22 L98 76 L118 22 Z" fill="${aux}" stroke="${shade(aux, -0.22)}" stroke-width="0.75"/>
        ${wovenLabel(89, 24)}
        <path d="M78 22 L114 104" fill="none" stroke="${stroke}" stroke-width="1.1"/>
        <path d="M118 22 L98 76" fill="none" stroke="${stroke}" stroke-width="1.1"/>
        <path d="M57 102 L139 102" fill="none" stroke="${accent}" stroke-width="2.4" opacity="0.9"/>
        <circle cx="110" cy="102" r="3.2" fill="${accent}" stroke="${stroke}" stroke-width="0.6"/>
        <path d="M110 102 L121 124 L114 126 L106 104 Z" fill="${accent}" opacity="0.9"/>
      </g>`;
  }

  if (variant === 'cardigan_f') {
    return `
      <g class="fl-top" data-piece="outerwear">
        <path d="M58 28 L79 22 Q98 20 117 22 L138 28 L165 58 L151 128 L135 128 L137 76
                 L138 146 L58 146 L59 76 L61 128 L45 128 L31 58 Z"
              fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M58 28 L79 22 Q98 20 117 22 L138 28 L165 58 L151 128 L135 128 L137 76
                 L138 146 L58 146 L59 76 L61 128 L45 128 L31 58 Z"
              fill="${gradFill}"/>
        <path d="M58 28 L79 22 Q98 20 117 22 L138 28 L165 58 L151 128 L135 128 L137 76
                 L138 146 L58 146 L59 76 L61 128 L45 128 L31 58 Z"
              fill="url(#rib-${uid})" opacity="0.34"/>
        <path d="M78 22 L98 70 L118 22 Z" fill="#F3EDE2" stroke="${stroke}" stroke-width="0.8"/>
        ${wovenLabel(89, 25)}
        <path d="M79 22 L98 70 L98 146" fill="none" stroke="${shade(main, -0.18)}" stroke-width="4" stroke-linecap="round"/>
        <circle cx="98" cy="82" r="2.5" fill="${accent}" stroke="${stroke}" stroke-width="0.55"/>
        <circle cx="98" cy="98" r="2.5" fill="${accent}" stroke="${stroke}" stroke-width="0.55"/>
        <circle cx="98" cy="114" r="2.5" fill="${accent}" stroke="${stroke}" stroke-width="0.55"/>
        <circle cx="98" cy="130" r="2.5" fill="${accent}" stroke="${stroke}" stroke-width="0.55"/>
        <rect x="58" y="139" width="80" height="7" fill="${shade(main, -0.14)}" opacity="0.72"/>
        <rect x="65" y="110" width="22" height="20" rx="2" fill="none" stroke="${seam}" stroke-width="1"/>
        <rect x="109" y="110" width="22" height="20" rx="2" fill="none" stroke="${seam}" stroke-width="1"/>
      </g>`;
  }

  // 默认：工装翻领衬衫外套（daily_m / daily_u）
  return `
    <g class="fl-top" data-piece="outerwear">
      <path d="M58 28 L80 21 Q98 19 116 21 L138 28 L167 57 L153 128 L137 128 L139 74
               L139 148 Q98 152 57 148 L57 74 L59 128 L43 128 L29 57 Z"
            fill="${main}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
      <path d="M58 28 L80 21 Q98 19 116 21 L138 28 L167 57 L153 128 L137 128 L139 74
               L139 148 Q98 152 57 148 L57 74 L59 128 L43 128 L29 57 Z"
            fill="${gradFill}"/>
      <path d="M58 28 L80 21 Q98 19 116 21 L138 28 L167 57 L153 128 L137 128 L139 74
               L139 148 Q98 152 57 148 L57 74 L59 128 L43 128 L29 57 Z"
            fill="url(#twill-${uid})" opacity="0.42"/>
      <path d="M80 21 Q98 36 116 21 Z" fill="${accent}" stroke="${shade(accent, -0.25)}" stroke-width="0.75"/>
      ${wovenLabel(89, 24)}
      <path d="M80 21 L66 37 L84 44 L98 32 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
      <path d="M116 21 L130 37 L112 44 L98 32 Z" fill="${shade(main, 0.08)}" stroke="${stroke}" stroke-width="0.85"/>
      <line x1="98" y1="32" x2="98" y2="149" stroke="${seam}" stroke-width="0.9"/>
      <circle cx="98" cy="54" r="2.2" fill="${shade(main, -0.38)}"/>
      <circle cx="98" cy="78" r="2.2" fill="${shade(main, -0.38)}"/>
      <circle cx="98" cy="102" r="2.2" fill="${shade(main, -0.38)}"/>
      <circle cx="98" cy="126" r="2.2" fill="${shade(main, -0.38)}"/>
      <rect x="65" y="56" width="23" height="26" rx="1.5" fill="${shade(main, 0.06)}" stroke="${stroke}" stroke-width="0.8"/>
      <path d="M65 56 L88 56 L88 64 L76.5 68 L65 64 Z" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.75"/>
      <rect x="108" y="56" width="23" height="26" rx="1.5" fill="${shade(main, 0.06)}" stroke="${stroke}" stroke-width="0.8"/>
      <path d="M108 56 L131 56 L131 64 L119.5 68 L108 64 Z" fill="${shade(main, -0.07)}" stroke="${stroke}" stroke-width="0.75"/>
    </g>`;
}

// ---------- 折叠内搭与小配件（左下区 x: 24..184, y: 170..236） ----------
function drawLayerAccessory(type, aux, accent, uid) {
  const s = edgeTone(aux);
  if (type === 'scarf_hat') {
    return `
      <g class="fl-layer" data-piece="accessory">
        <rect x="28" y="178" width="90" height="46" rx="5" fill="${aux}" stroke="${s}" stroke-width="0.9"/>
        <rect x="28" y="178" width="90" height="46" rx="5" fill="url(#rib-${uid})" opacity="0.28"/>
        <line x1="28" y1="194" x2="118" y2="194" stroke="${accent}" stroke-width="3.2" opacity="0.78"/>
        <g stroke="${s}" stroke-width="1.1" stroke-linecap="round">
          <line x1="118" y1="183" x2="127" y2="183"/>
          <line x1="118" y1="191" x2="128" y2="191"/>
          <line x1="118" y1="199" x2="126" y2="199"/>
          <line x1="118" y1="208" x2="128" y2="208"/>
          <line x1="118" y1="216" x2="127" y2="216"/>
        </g>
        <!-- 针织冷帽 -->
        <path d="M137 216 Q137 180 159 180 Q181 180 181 216 Z" fill="${accent}" stroke="${edgeTone(accent)}" stroke-width="0.9"/>
        <path d="M137 216 Q137 180 159 180 Q181 180 181 216 Z" fill="url(#rib-${uid})" opacity="0.34"/>
        <rect x="135" y="210" width="48" height="14" rx="3" fill="${shade(accent, -0.1)}" stroke="${edgeTone(accent)}" stroke-width="0.8"/>
      </g>`;
  }

  if (type === 'silk_fold') {
    return `
      <g class="fl-layer" data-piece="inner">
        <rect x="30" y="176" width="96" height="52" rx="4" fill="${aux}" stroke="${s}" stroke-width="0.9"/>
        <path d="M53 176 L78 197 L103 176 Z" fill="${shade(aux, -0.11)}" stroke="${s}" stroke-width="0.8"/>
        <circle cx="78" cy="208" r="2.1" fill="${accent}"/>
        <circle cx="78" cy="220" r="2.1" fill="${accent}"/>
        <!-- 折叠真丝方巾 -->
        <path d="M138 180 L176 190 L168 228 L130 218 Z" fill="${accent}" stroke="${edgeTone(accent)}" stroke-width="0.9"/>
        <path d="M142 186 L170 193 L164 222 L136 215 Z" fill="none" stroke="#F3EDE2" stroke-opacity="0.55" stroke-width="0.95"/>
        <!-- 精致金属细框眼镜（居于衬衫左下干净区，不压领口） -->
        <g transform="translate(35, 206)" opacity="0.9">
          <circle cx="7" cy="5" r="4.2" fill="rgba(243,237,226,0.22)" stroke="#A3845F" stroke-width="1"/>
          <circle cx="19" cy="5" r="4.2" fill="rgba(243,237,226,0.22)" stroke="#A3845F" stroke-width="1"/>
          <line x1="11.2" y1="5" x2="14.8" y2="5" stroke="#A3845F" stroke-width="1"/>
        </g>
      </g>`;
  }

  // 折叠针织衫 + 卷起皮带扣小物件
  return `
    <g class="fl-layer" data-piece="inner">
      <rect x="28" y="176" width="106" height="52" rx="6" fill="${aux}" stroke="${s}" stroke-width="0.9"/>
      <rect x="28" y="176" width="106" height="52" rx="6" fill="url(#rib-${uid})" opacity="0.28"/>
      <path d="M60 176 Q81 192 102 176" fill="none" stroke="${s}" stroke-width="2.2"/>
      <path d="M64 176 Q81 187 98 176" fill="${shade(aux, -0.18)}" opacity="0.55"/>
      <path d="M44 188 L44 226 M118 188 L118 226" stroke="${s}" stroke-width="0.8" opacity="0.45"/>
      <!-- 卷起的皮带与铜扣（与针织保持舒适间距） -->
      <ellipse cx="163" cy="202" rx="18" ry="15" fill="${accent}" stroke="${edgeTone(accent)}" stroke-width="0.9"/>
      <ellipse cx="163" cy="202" rx="12" ry="9.5" fill="#EBE3D5" stroke="${edgeTone(accent)}" stroke-width="0.8"/>
      <rect x="172" y="196" width="10" height="12" rx="1.5" fill="none" stroke="#C8AE8C" stroke-width="2"/>
    </g>`;
}

// ---------- 下装（中区 x: 196..304, y: 20..232） ----------
function drawBottomGarment(type, main, aux, accent, uid) {
  const fill = (type === 'denim' || type === 'skirt_pleat' || type === 'trouser_alt') ? aux : shade(main, -0.05);
  const stroke = edgeTone(fill);
  const seam = seamColor(fill);

  if (type === 'skirt_pleat') {
    return `
      <g class="fl-bottom" data-piece="bottom">
        <rect x="216" y="24" width="66" height="14" rx="2" fill="${shade(fill, -0.14)}" stroke="${stroke}" stroke-width="0.9"/>
        <path d="M216 38 L282 38 L305 220 Q249 232 193 220 Z" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <path d="M216 38 L282 38 L305 220 Q249 232 193 220 Z" fill="url(#garmentLit-${uid})"/>
        <g stroke="${seam}" stroke-width="0.95" opacity="0.62">
          <line x1="227" y1="38" x2="210" y2="222"/>
          <line x1="239" y1="38" x2="229" y2="225"/>
          <line x1="249" y1="38" x2="249" y2="226"/>
          <line x1="260" y1="38" x2="268" y2="225"/>
          <line x1="271" y1="38" x2="288" y2="222"/>
        </g>
        <line x1="216" y1="32" x2="282" y2="32" stroke="${accent}" stroke-width="1.8" opacity="0.82"/>
      </g>`;
  }

  const isDenim = type === 'denim';
  const stitch = isDenim ? '#C9A77A' : seam;
  return `
    <g class="fl-bottom" data-piece="bottom">
      <path d="M209 22 L289 22 L294 226 L259 226 L249 94 L239 226 L204 226 Z"
            fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
      <path d="M209 22 L289 22 L294 226 L259 226 L249 94 L239 226 L204 226 Z"
            fill="url(#garmentLit-${uid})"/>
      <path d="M209 22 L289 22 L294 226 L259 226 L249 94 L239 226 L204 226 Z"
            fill="url(#twill-${uid})" opacity="0.32"/>
      <rect x="209" y="22" width="80" height="14" rx="1.5" fill="${shade(fill, -0.1)}" stroke="${stroke}" stroke-width="0.85"/>
      <rect x="219" y="22" width="4" height="16" fill="${shade(fill, -0.18)}"/>
      <rect x="247" y="22" width="4" height="16" fill="${shade(fill, -0.18)}"/>
      <rect x="275" y="22" width="4" height="16" fill="${shade(fill, -0.18)}"/>
      <circle cx="249" cy="29" r="2.4" fill="${accent}"/>
      <line x1="249" y1="36" x2="249" y2="88" stroke="${stitch}" stroke-width="0.95" stroke-dasharray="2.5 2"/>
      ${isDenim
        ? `<path d="M209 42 Q225 44 229 64" fill="none" stroke="${stitch}" stroke-width="1.05"/>
           <path d="M289 42 Q273 44 269 64" fill="none" stroke="${stitch}" stroke-width="1.05"/>
           <rect x="203" y="216" width="37" height="11" fill="${shade(fill, 0.24)}" stroke="${stroke}" stroke-width="0.75"/>
           <rect x="258" y="216" width="37" height="11" fill="${shade(fill, 0.24)}" stroke="${stroke}" stroke-width="0.75"/>`
        : `<line x1="226" y1="42" x2="221" y2="218" stroke="${seam}" stroke-width="0.85" opacity="0.5"/>
           <line x1="272" y1="42" x2="277" y2="218" stroke="${seam}" stroke-width="0.85" opacity="0.5"/>
           <line x1="210" y1="42" x2="219" y2="70" stroke="${stroke}" stroke-width="1"/>
           <line x1="288" y1="42" x2="279" y2="70" stroke="${stroke}" stroke-width="1"/>`}
    </g>`;
}

// ---------- 包袋（右上区 x: 320..418, y: 20..124） ----------
function drawBag(type, color, metalHex) {
  const stroke = edgeTone(color);
  const light = shade(color, 0.14);
  if (type === 'saddle') {
    return `
      <g class="fl-bag" data-piece="bag">
        <path d="M342 54 Q342 18 370 18 Q398 18 398 54" fill="none" stroke="${color}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M332 52 L408 52 L404 96 Q370 118 336 96 Z" fill="${color}" stroke="${stroke}" stroke-width="1"/>
        <path d="M332 52 L408 52 Q400 84 370 90 Q340 84 332 52 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
        <circle cx="370" cy="86" r="4.8" fill="${metalHex}" stroke="${stroke}" stroke-width="0.65"/>
        <line x1="340" y1="59" x2="400" y2="59" stroke="${seamColor(color)}" stroke-width="0.8" stroke-dasharray="2 2"/>
      </g>`;
  }

  if (type === 'duffel') {
    return `
      <g class="fl-bag" data-piece="bag">
        <path d="M351 48 Q351 28 370 28 Q389 28 389 48" fill="none" stroke="${shade(color, -0.18)}" stroke-width="4" stroke-linecap="round"/>
        <rect x="322" y="50" width="96" height="60" rx="14" fill="${color}" stroke="${stroke}" stroke-width="1"/>
        <line x1="330" y1="62" x2="410" y2="62" stroke="${metalHex}" stroke-width="1.8"/>
        <rect x="346" y="50" width="6" height="60" fill="${shade(color, -0.2)}"/>
        <rect x="388" y="50" width="6" height="60" fill="${shade(color, -0.2)}"/>
        <rect x="362" y="76" width="16" height="10" rx="2" fill="none" stroke="${metalHex}" stroke-width="1.4"/>
      </g>`;
  }

  const isBrief = type === 'brief';
  return `
    <g class="fl-bag" data-piece="bag">
      <path d="M348 50 Q348 22 370 22 Q392 22 392 50" fill="none" stroke="${color}" stroke-width="4.2" stroke-linecap="round"/>
      <path d="${isBrief ? 'M324 50 L416 50 L416 110 L324 110 Z' : 'M326 50 L414 50 L406 118 L334 118 Z'}"
            fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
      ${isBrief
        ? `<path d="M324 50 L416 50 L416 76 Q370 83 324 76 Z" fill="${light}" stroke="${stroke}" stroke-width="0.85"/>
           <rect x="364" y="72" width="12" height="9" rx="1.5" fill="${metalHex}" stroke="${stroke}" stroke-width="0.65"/>`
        : `<line x1="334" y1="62" x2="406" y2="62" stroke="${seamColor(color)}" stroke-width="0.95" stroke-dasharray="2.5 2"/>
           <rect x="366" y="59" width="8" height="6" rx="1" fill="${metalHex}"/>`}
    </g>`;
}

// ---------- 3/4 侧面剪影双鞋平铺（右下区 x: 318..424, y: 146..234） ----------
function drawShoes(type, color, soleColor = '#EDE6D8') {
  const stroke = edgeTone(color);
  const dark = shade(color, -0.26);
  const light = shade(color, 0.14);

  if (type === 'sneaker') {
    const one = (tx, ty, op = 1) => `
      <g transform="translate(${tx}, ${ty})" opacity="${op}">
        <!-- 后跟鞋面与主体 -->
        <path d="M0 16 L6 0 L19 3 Q31 12 46 11 L68 15 Q77 18 76 26 L0 26 Z"
              fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- 鞋领暗口 -->
        <path d="M6 0 Q14 7 24 4" fill="none" stroke="${dark}" stroke-width="2.5" stroke-linecap="round"/>
        <!-- 后跟拼色片 -->
        <path d="M0 16 L6 0 L14 2 L12 18 Z" fill="${light}" stroke="${stroke}" stroke-width="0.7"/>
        <!-- 鞋带与穿孔 -->
        <g stroke="${dark}" stroke-width="1.2" stroke-linecap="round">
          <line x1="30" y1="8" x2="36" y2="12"/>
          <line x1="36" y1="10" x2="42" y2="14"/>
          <line x1="42" y1="12" x2="48" y2="15"/>
        </g>
        <!-- 清晰白色橡胶厚底 -->
        <path d="M-1 25 H77 V31 Q76 34 70 34 H4 Q-1 34 -1 30 Z"
              fill="${soleColor}" stroke="${stroke}" stroke-width="0.9"/>
        <line x1="0" y1="29" x2="76" y2="29" stroke="#C5B69E" stroke-width="0.6"/>
      </g>`;
    return `<g class="fl-shoes" data-piece="shoes" data-view="profile">${one(340, 160, 0.88)}${one(324, 190, 1)}</g>`;
  }

  if (type === 'boot') {
    const one = (tx, ty, op = 1) => `
      <g transform="translate(${tx}, ${ty})" opacity="${op}">
        <!-- 后跟提耳 -->
        <path d="M12 -22 L12 -30 Q16 -32 18 -29 L18 -22" fill="none" stroke="${dark}" stroke-width="2" stroke-linecap="round"/>
        <!-- 切尔西靴筒与鞋头 -->
        <path d="M12 -22 H40 L44 10 Q56 16 74 18 Q84 20 82 28 H8 L8 -8 Z"
              fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- 侧面弹力布片 -->
        <rect x="20" y="-18" width="14" height="24" rx="4" fill="${dark}" opacity="0.72"/>
        <!-- 鞋头高光 -->
        <path d="M52 17 Q68 18 76 23" fill="none" stroke="${light}" stroke-width="1.2" opacity="0.65" stroke-linecap="round"/>
        <!-- 分明靴底与粗方跟 -->
        <path d="M6 27 H83 V31 H42 V29 H26 V33 H6 Z" fill="#2A221C" stroke="#18130F" stroke-width="0.8"/>
      </g>`;
    return `<g class="fl-shoes" data-piece="shoes" data-view="profile">${one(346, 174, 0.85)}${one(322, 196, 1)}</g>`;
  }

  if (type === 'flat') {
    const one = (tx, ty, op = 1) => `
      <g transform="translate(${tx}, ${ty})" opacity="${op}">
        <!-- 玛丽珍 / 杏仁头低跟单鞋 -->
        <path d="M4 22 Q4 6 12 2 Q18 14 38 14 Q52 14 70 16 Q82 18 81 26 H4 Z"
              fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
        <!-- 浅口弧线与细扣带 -->
        <path d="M15 8 Q34 15 52 14" fill="none" stroke="${dark}" stroke-width="1.2"/>
        <line x1="36" y1="6" x2="40" y2="17" stroke="${color}" stroke-width="3.2"/>
        <line x1="36" y1="6" x2="40" y2="17" stroke="${stroke}" stroke-width="0.9"/>
        <circle cx="38" cy="11" r="1.8" fill="#D5BC9B"/>
        <!-- 纤细鞋底与小方跟 -->
        <path d="M4 25 H81 V28 H40 V26 H16 V32 H6 V28 Z" fill="#322820" stroke="#18130F" stroke-width="0.75"/>
      </g>`;
    return `<g class="fl-shoes" data-piece="shoes" data-view="profile">${one(338, 162, 0.88)}${one(324, 194, 1)}</g>`;
  }

  // 压缝乐福鞋（清晰低跟、U型鞋口与黄铜马衔）
  const one = (tx, ty, op = 1) => `
    <g transform="translate(${tx}, ${ty})" opacity="${op}">
      <path d="M2 24 L8 6 Q20 12 34 8 L46 6 Q54 14 70 16 Q82 18 81 26 H2 Z"
            fill="${color}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>
      <!-- 舌片与压缝线 -->
      <path d="M36 6 Q48 16 64 17" fill="none" stroke="${seamColor(color)}" stroke-width="0.9" stroke-dasharray="2 1.8"/>
      <!-- 鞍皮横带与黄铜扣 -->
      <path d="M34 10 L46 9 L48 18 L36 18 Z" fill="${light}" stroke="${stroke}" stroke-width="0.75"/>
      <rect x="38.5" y="12" width="7" height="3.2" rx="0.8" fill="none" stroke="#D1B794" stroke-width="1.2"/>
      <!-- 清晰鞋跟与薄沿边底 -->
      <path d="M2 25 H81 V29 H36 V27 H19 V33 H2 Z" fill="#2B221B" stroke="#18130F" stroke-width="0.8"/>
    </g>`;
  return `<g class="fl-shoes" data-piece="shoes" data-view="profile">${one(340, 162, 0.88)}${one(324, 194, 1)}</g>`;
}

// 10 套核心平铺结构映射（5 场合 × 男女，外加中性变体）
const FLATLAY_SPECS = {
  daily_f:   { top: 'cardigan_f', layer: 'knit',      bottom: 'denim',       bag: 'saddle', shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 2 },
  daily_m:   { top: 'shacket',    layer: 'knit',      bottom: 'trouser_alt', bag: 'tote',   shoe: 'sneaker', bagColorIdx: 0, shoeColorIdx: 2 },
  daily_u:   { top: 'shacket',    layer: 'knit',      bottom: 'trouser',     bag: 'tote',   shoe: 'sneaker', bagColorIdx: 1, shoeColorIdx: 2 },
  commute_f: { top: 'blazer_f',   layer: 'silk_fold', bottom: 'trouser',     bag: 'tote',   shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 0 },
  commute_m: { top: 'blazer_m',   layer: 'silk_fold', bottom: 'trouser',     bag: 'brief',  shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 2 },
  commute_u: { top: 'blazer_u',   layer: 'knit',      bottom: 'trouser',     bag: 'brief',  shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 0 },
  travel_f:  { top: 'trench_f',   layer: 'scarf_hat', bottom: 'trouser',     bag: 'saddle', shoe: 'boot',    bagColorIdx: 1, shoeColorIdx: 1 },
  travel_m:  { top: 'field_m',    layer: 'scarf_hat', bottom: 'trouser_alt', bag: 'duffel', shoe: 'boot',    bagColorIdx: 2, shoeColorIdx: 2 },
  travel_u:  { top: 'field_u',    layer: 'scarf_hat', bottom: 'trouser_alt', bag: 'duffel', shoe: 'sneaker', bagColorIdx: 1, shoeColorIdx: 2 },
  newyear_f: { top: 'mandarin_f', layer: 'silk_fold', bottom: 'skirt_pleat', bag: 'saddle', shoe: 'flat',    bagColorIdx: 1, shoeColorIdx: 1 },
  newyear_m: { top: 'balmacaan_m',layer: 'knit',      bottom: 'trouser',     bag: 'brief',  shoe: 'boot',    bagColorIdx: 0, shoeColorIdx: 2 },
  newyear_u: { top: 'mandarin_u', layer: 'scarf_hat', bottom: 'trouser',     bag: 'tote',   shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 0 },
  date_f:    { top: 'wrap_f',     layer: 'silk_fold', bottom: 'skirt_pleat', bag: 'saddle', shoe: 'flat',    bagColorIdx: 2, shoeColorIdx: 1 },
  date_m:    { top: 'suede_m',    layer: 'knit',      bottom: 'trouser_alt', bag: 'saddle', shoe: 'boot',    bagColorIdx: 1, shoeColorIdx: 0 },
  date_u:    { top: 'blazer_u',   layer: 'silk_fold', bottom: 'trouser',     bag: 'saddle', shoe: 'loafer',  bagColorIdx: 2, shoeColorIdx: 0 },
};

export function renderFlatlaySvg(flatlayKey, colors = [], options = {}) {
  const c0 = colors[0]?.hex || '#4B4843';
  const c1 = colors[1]?.hex || '#E0D7C9';
  const c2 = colors[2]?.hex || '#8A6749';
  const palette = [c0, c1, c2];
  const spec = FLATLAY_SPECS[flatlayKey] || FLATLAY_SPECS.commute_f;
  const uid = `${flatlayKey}_${options.uid || 'card'}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const bagColor = palette[spec.bagColorIdx] || c2;
  const shoeColor = palette[spec.shoeColorIdx] || c2;
  const label = options.ariaLabel || '平铺衣物、鞋履与包袋搭配示意图';

  return `
    <svg class="flatlay-svg" viewBox="0 0 440 276" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <filter id="drop-${uid}" x="-8%" y="-8%" width="120%" height="124%">
          <feDropShadow dx="1" dy="4" stdDeviation="4" flood-color="#271E16" flood-opacity="0.22"/>
        </filter>
        <linearGradient id="garmentLit-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFF9EF" stop-opacity="0.16"/>
          <stop offset="48%" stop-color="#FFFFFF" stop-opacity="0"/>
          <stop offset="100%" stop-color="#1A120C" stop-opacity="0.18"/>
        </linearGradient>
        <pattern id="twill-${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(42)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="#1E1813" stroke-width="0.6" stroke-opacity="0.15"/>
        </pattern>
        <pattern id="rib-${uid}" width="4" height="8" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#1E1813" stroke-width="0.65" stroke-opacity="0.17"/>
        </pattern>
        <pattern id="suede-${uid}" width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="1.2" r="0.55" fill="#F2ECE1" fill-opacity="0.15"/>
          <circle cx="3.7" cy="3.6" r="0.55" fill="#18120E" fill-opacity="0.15"/>
        </pattern>
      </defs>
      <!-- 亚麻棉纸衬底 -->
      <rect x="0" y="0" width="440" height="276" rx="2" fill="#EBE3D5"/>
      <!-- 细框裁切标线 -->
      <rect x="9" y="9" width="422" height="258" fill="none" stroke="#B7A892" stroke-width="0.75" opacity="0.66"/>
      <g fill="none" stroke="#8E7A62" stroke-width="1" stroke-linecap="square" opacity="0.76">
        <path d="M9 19 V9 H19"/><path d="M421 9 H431 V19"/>
        <path d="M9 257 V267 H19"/><path d="M421 267 H431 V257"/>
      </g>
      <!-- 纸面平铺陈列 -->
      <g filter="url(#drop-${uid})">
        ${drawTopGarment(spec.top, c0, c1, c2, uid)}
        ${drawLayerAccessory(spec.layer, c1, c2, uid)}
        ${drawBottomGarment(spec.bottom, c0, c1, c2, uid)}
        ${drawBag(spec.bag, bagColor, '#D4B894')}
        ${drawShoes(spec.shoe, shoeColor, '#F2ECE1')}
      </g>
      <!-- 独立底部图例栏 -->
      <line x1="22" y1="246" x2="418" y2="246" stroke="#C5B69E" stroke-width="0.7"/>
      <text x="22" y="260" font-size="8.2" letter-spacing="1.8" fill="#635547" font-family="Georgia, serif">FLAT-LAY STUDY</text>
      <text x="418" y="260" text-anchor="end" font-size="8.5" letter-spacing="1.2" fill="#635547" font-family="sans-serif">衣物 · 鞋 · 包搭配示意</text>
    </svg>`.trim();
}

// ---------- 搭配师带铆孔织物号牌 SVG（8 位完全独立纹理、色条与小构件） ----------
function fabricPattern(id, type, c0, c1, c2) {
  switch (type) {
    case 'pinstripe':
      return `<pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse">
        <rect width="9" height="9" fill="${c0}"/>
        <line x1="2" y1="0" x2="2" y2="9" stroke="${c1}" stroke-width="0.75" opacity="0.5"/>
      </pattern>`;
    case 'ripstop':
      return `<pattern id="${id}" width="11" height="11" patternUnits="userSpaceOnUse">
        <rect width="11" height="11" fill="${c0}"/>
        <path d="M0 0 H11 M0 0 V11" stroke="${c1}" stroke-width="0.65" opacity="0.34"/>
      </pattern>`;
    case 'herringbone':
      return `<pattern id="${id}" width="14" height="10" patternUnits="userSpaceOnUse">
        <rect width="14" height="10" fill="${c0}"/>
        <path d="M0 5 L7 0 L14 5 M0 10 L7 5 L14 10" fill="none" stroke="${c1}" stroke-width="1" opacity="0.38"/>
      </pattern>`;
    case 'ribknit':
      return `<pattern id="${id}" width="6" height="10" patternUnits="userSpaceOnUse">
        <rect width="6" height="10" fill="${c0}"/>
        <line x1="1.5" y1="0" x2="1.5" y2="10" stroke="${c1}" stroke-width="1.5" opacity="0.28"/>
      </pattern>`;
    case 'waffle':
      return `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse">
        <rect width="8" height="8" fill="${c0}"/>
        <rect x="1.5" y="1.5" width="5" height="5" fill="none" stroke="${c1}" stroke-width="0.75" opacity="0.36"/>
      </pattern>`;
    case 'plaid':
      return `<pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse">
        <rect width="18" height="18" fill="${c0}"/>
        <rect x="0" y="6" width="18" height="3.5" fill="${c1}" opacity="0.4"/>
        <rect x="6" y="0" width="3.5" height="18" fill="${c2}" opacity="0.4"/>
        <line x1="0" y1="14" x2="18" y2="14" stroke="${c2}" stroke-width="0.8" opacity="0.58"/>
      </pattern>`;
    case 'selvedge':
      return `<pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" fill="${c0}"/>
        <line x1="0" y1="0" x2="0" y2="6" stroke="${c1}" stroke-width="0.75" opacity="0.28"/>
      </pattern>`;
    default: // suede
      return `<pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse">
        <rect width="9" height="9" fill="${c0}"/>
        <circle cx="2" cy="3" r="0.85" fill="${c1}" opacity="0.22"/>
        <circle cx="6.5" cy="6.5" r="0.85" fill="${c2}" opacity="0.28"/>
      </pattern>`;
  }
}

function motifPath(motif) {
  switch (motif) {
    case 'collar':
      return '<path d="M16 14 L30 28 L44 14 M22 14 L30 34 L38 14" stroke="#F3EDE2" stroke-width="1.45" fill="none"/>';
    case 'zip':
      return '<line x1="30" y1="10" x2="30" y2="38" stroke="#F3EDE2" stroke-width="1.5" stroke-dasharray="2.5 2"/><rect x="27" y="16" width="6" height="9" rx="1" stroke="#F3EDE2" stroke-width="1.25" fill="none"/>';
    case 'button':
      return '<circle cx="30" cy="24" r="11" stroke="#F3EDE2" stroke-width="1.35" fill="none"/><circle cx="27" cy="21" r="1.4" fill="#F3EDE2"/><circle cx="33" cy="21" r="1.4" fill="#F3EDE2"/><circle cx="27" cy="27" r="1.4" fill="#F3EDE2"/><circle cx="33" cy="27" r="1.4" fill="#F3EDE2"/>';
    case 'hanger':
      return '<path d="M30 14 C30 10 36 10 34 15 C32 18 30 19 30 21 L12 32 H48 L30 21" stroke="#F3EDE2" stroke-width="1.35" fill="none" stroke-linejoin="round"/>';
    case 'sole':
      return '<path d="M14 28 Q30 36 46 28 Q42 18 30 20 Q18 18 14 28 Z" stroke="#F3EDE2" stroke-width="1.35" fill="none"/><line x1="20" y1="25" x2="40" y2="25" stroke="#F3EDE2" stroke-width="1.05"/>';
    case 'vest':
      return '<path d="M20 12 L30 24 L40 12 L44 36 H16 Z" stroke="#F3EDE2" stroke-width="1.35" fill="none" stroke-linejoin="round"/>';
    case 'pocket':
      return '<path d="M18 14 H42 V30 L30 36 L18 30 Z" stroke="#F3EDE2" stroke-width="1.35" fill="none"/><line x1="20" y1="18" x2="40" y2="18" stroke="#F3EDE2" stroke-width="0.9" stroke-dasharray="2 2"/>';
    default: // loafer
      return '<path d="M14 28 H46 V22 Q38 16 30 18 Q18 14 14 28 Z" stroke="#F3EDE2" stroke-width="1.35" fill="none"/><line x1="26" y1="20" x2="34" y2="20" stroke="#F3EDE2" stroke-width="1.4"/>';
  }
}

export function renderStylistPlaqueSvg(stylist, plaque) {
  const [c0, c1, c2] = plaque.swatches;
  const pid = `fab-${stylist.id}`;
  return `
    <svg class="plaque-svg" viewBox="0 0 120 88" role="img" aria-label="${esc(stylist.name)} · ${esc(plaque.fabric)} 风格示意牌" xmlns="http://www.w3.org/2000/svg">
      <defs>${fabricPattern(pid, plaque.pattern, c0, c1, c2)}</defs>
      <rect x="0" y="0" width="120" height="88" rx="4" fill="url(#${pid})"/>
      <rect x="3.5" y="3.5" width="113" height="81" rx="2.5" fill="none" stroke="#F3EDE2" stroke-opacity="0.32" stroke-width="0.85"/>
      <!-- 钥匙牌黄铜铆孔 -->
      <circle cx="13" cy="13" r="4.8" fill="#BFA688" stroke="#2B2118" stroke-width="0.7"/>
      <circle cx="13" cy="13" r="2.4" fill="#171310"/>
      <!-- 右侧三块代表色条 -->
      <rect x="92" y="4" width="24" height="27" fill="${c0}" opacity="0.96"/>
      <rect x="92" y="31" width="24" height="26" fill="${c1}" opacity="0.96"/>
      <rect x="92" y="57" width="24" height="27" fill="${c2}" opacity="0.96"/>
      <line x1="92" y1="4" x2="92" y2="84" stroke="#171310" stroke-opacity="0.28" stroke-width="0.8"/>
      <!-- 暗底保护衬垫与剪裁纹样居中，编号右下对齐不拥挤 -->
      <rect x="20" y="16" width="54" height="38" rx="3" fill="#14100D" fill-opacity="0.3"/>
      <g transform="translate(17, 11)">${motifPath(plaque.motif)}</g>
      <rect x="8" y="61" width="54" height="17" rx="2" fill="#14100D" fill-opacity="0.52"/>
      <!-- 衬线编号 -->
      <text x="35" y="72.5" text-anchor="middle" font-size="9" font-weight="600" letter-spacing="1.4" fill="#F3EDE2" font-family="Georgia, serif">${esc(plaque.no)}</text>
    </svg>`.trim();
}
