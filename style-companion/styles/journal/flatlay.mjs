// 纯代码绘制的平铺穿搭小样 SVG 模块（只画衣服、鞋、包、小配饰，不画人）。

function hexToRgb(hex) {
  const clean = String(hex || '#D8CCB8').replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map(c => c + c).join('')
    : clean.padEnd(6, '8').slice(0, 6);
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shade(hex, amount) {
  const { r, g, b } = hexToRgb(hex);
  if (amount >= 0) {
    return `rgb(${clamp(r + (255 - r) * amount)},${clamp(g + (255 - g) * amount)},${clamp(b + (255 - b) * amount)})`;
  }
  const f = 1 + amount;
  return `rgb(${clamp(r * f)},${clamp(g * f)},${clamp(b * f)})`;
}

function luminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function inkOn(hex) {
  return luminance(hex) > 0.54 ? '#2B2620' : '#FBF7EE';
}

function stitchOn(hex) {
  return luminance(hex) > 0.54 ? 'rgba(43,38,32,0.38)' : 'rgba(255,250,240,0.48)';
}

function lineOn(hex) {
  return luminance(hex) > 0.54 ? 'rgba(43,38,32,0.62)' : 'rgba(43,38,32,0.72)';
}

function escAttr(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function patternFill(prefix, kind, hex) {
  if (!kind || kind === 'plain') return '';
  if (kind === 'rib') return `url(#${prefix}-rib-${luminance(hex) > 0.5 ? 'd' : 'l'})`;
  if (kind === 'twill') return `url(#${prefix}-twill-${luminance(hex) > 0.5 ? 'd' : 'l'})`;
  if (kind === 'denim') return `url(#${prefix}-denim)`;
  if (kind === 'check') return `url(#${prefix}-check)`;
  return '';
}

function drawTop(kind, color, innerColor, accentColor, fabric, pfx) {
  const dark = shade(color, -0.18);
  const darker = shade(color, -0.32);
  const light = shade(color, 0.22);
  const st = stitchOn(color);
  const ln = lineOn(color);
  const pat = patternFill(pfx, fabric, color);
  const btn = luminance(color) > 0.6 ? '#6E5A49' : '#E7DAC6';

  const overlay = (d) => pat ? `<path d="${d}" fill="${pat}" pointer-events="none"/>` : '';

  switch (kind) {
    case 'blazer': {
      const body = 'M48,18 C58,12 66,10 66,10 L102,10 C102,10 110,12 120,18 Q138,32 152,50 Q149,88 142,126 L121,124 Q123,94 122,64 L118,64 Q119,114 123,162 Q103,168 86,166 L84,154 L82,166 Q65,168 45,162 Q49,114 50,64 L46,64 Q45,94 47,124 L26,126 Q19,88 16,50 Q30,32 48,18 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.35" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- inner shirt peek -->
        <path d="M67,11 L84,11 L101,11 L84,68 Z" fill="${innerColor}" stroke="${lineOn(innerColor)}" stroke-width="0.9"/>
        <path d="M68,11 L84,22 L100,11 L94,4 L74,4 Z" fill="${shade(innerColor, 0.08)}" stroke="${lineOn(innerColor)}" stroke-width="0.8"/>
        <!-- subtle soft shading along waist & inner sleeves -->
        <path d="M51,64 Q54,108 49,158" fill="none" stroke="${dark}" stroke-width="2" opacity="0.22"/>
        <path d="M117,64 Q114,108 119,158" fill="none" stroke="${dark}" stroke-width="2" opacity="0.22"/>
        <!-- lapels -->
        <path d="M66,10 L84,78 L62,48 L56,42 L61,34 Z" fill="${light}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M102,10 L84,78 L106,48 L112,42 L107,34 Z" fill="${light}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M84,78 L84,158" stroke="${dark}" stroke-width="1.4"/>
        <!-- flap pockets -->
        <rect x="52" y="118" width="23" height="6" rx="1.5" fill="${dark}" stroke="${ln}" stroke-width="0.9"/>
        <rect x="93" y="118" width="23" height="6" rx="1.5" fill="${dark}" stroke="${ln}" stroke-width="0.9"/>
        <path d="M100,82 L113,82" stroke="${ln}" stroke-width="1.2"/>
        <path d="M102,82 L104,76 L111,76 L111,82 Z" fill="${accentColor}" opacity="0.92"/>
        <!-- buttons & stitch -->
        <circle cx="84" cy="96" r="2.7" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <circle cx="84" cy="116" r="2.7" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <path d="M48,156 Q65,161 80,159 M88,159 Q103,161 120,156" fill="none" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2.5"/>
        <path d="M27,119 L45,118 M123,118 L141,119" stroke="${st}" stroke-width="0.9" stroke-dasharray="2.5,2.5"/>
        <circle cx="32" cy="112" r="1.4" fill="${btn}"/>
        <circle cx="136" cy="112" r="1.4" fill="${btn}"/>
      `;
    }
    case 'cardigan': {
      const body = 'M48,18 L66,12 L102,12 L120,18 L151,50 L141,128 L120,126 L121,64 L117,64 L119,156 L49,156 L51,64 L47,64 L48,126 L27,128 L17,50 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- rib tee peek -->
        <path d="M68,12 Q84,22 100,12 L84,66 Z" fill="${innerColor}" stroke="${lineOn(innerColor)}" stroke-width="0.9"/>
        <!-- v-neck placket -->
        <path d="M65,12 L84,72 L84,156 L77,156 L77,73 L59,14 Z" fill="${light}" opacity="0.78" stroke="${ln}" stroke-width="0.8"/>
        <path d="M103,12 L84,72 L84,156 L91,156 L91,73 L109,14 Z" fill="${light}" opacity="0.78" stroke="${ln}" stroke-width="0.8"/>
        <!-- hem & cuff ribbing -->
        <rect x="49" y="146" width="70" height="10" rx="1" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.8"/>
        <path d="M27,121 L47,120 L48,126 L27,128 Z" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.7"/>
        <path d="M121,120 L141,121 L141,128 L120,126 Z" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.7"/>
        <!-- patch pockets -->
        <path d="M55,112 L72,112 L72,132 Q72,135 69,135 L58,135 Q55,135 55,132 Z" fill="${shade(color, -0.06)}" stroke="${st}" stroke-width="1" stroke-dasharray="3,2"/>
        <path d="M96,112 L113,112 L113,132 Q113,135 110,135 L99,135 Q96,135 96,132 Z" fill="${shade(color, -0.06)}" stroke="${st}" stroke-width="1" stroke-dasharray="3,2"/>
        <!-- wooden buttons -->
        <circle cx="84" cy="80" r="3" fill="${accentColor}" stroke="${darker}" stroke-width="0.8"/>
        <circle cx="84" cy="99" r="3" fill="${accentColor}" stroke="${darker}" stroke-width="0.8"/>
        <circle cx="84" cy="118" r="3" fill="${accentColor}" stroke="${darker}" stroke-width="0.8"/>
        <circle cx="84" cy="137" r="3" fill="${accentColor}" stroke="${darker}" stroke-width="0.8"/>
      `;
    }
    case 'overshirt': {
      const body = 'M46,20 L66,12 L102,12 L122,20 L152,50 L142,125 L121,124 L121,62 L117,62 L119,154 L49,154 L51,62 L47,62 L47,124 L26,125 L16,50 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- inner tee -->
        <path d="M70,13 Q84,22 98,13 L84,38 Z" fill="${innerColor}" stroke="${lineOn(innerColor)}" stroke-width="0.8"/>
        <!-- shirt collar -->
        <path d="M64,12 L75,6 L84,21 L66,26 Z" fill="${light}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/>
        <path d="M104,12 L93,6 L84,21 L102,26 Z" fill="${light}" stroke="${ln}" stroke-width="1.1" stroke-linejoin="round"/>
        <!-- center placket -->
        <rect x="80" y="21" width="8" height="133" fill="${light}" opacity="0.45" stroke="${ln}" stroke-width="0.8"/>
        <!-- chest utility pockets -->
        <rect x="55" y="54" width="21" height="24" rx="2" fill="${shade(color, -0.05)}" stroke="${ln}" stroke-width="1"/>
        <path d="M55,54 L65.5,64 L76,54" fill="${dark}" opacity="0.35" stroke="${ln}" stroke-width="0.9"/>
        <rect x="92" y="54" width="21" height="24" rx="2" fill="${shade(color, -0.05)}" stroke="${ln}" stroke-width="1"/>
        <path d="M92,54 L102.5,64 L113,54" fill="${dark}" opacity="0.35" stroke="${ln}" stroke-width="0.9"/>
        <!-- contrast stitching -->
        <path d="M50,148 L118,148 M49,40 L119,40" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2.5"/>
        <circle cx="84" cy="40" r="2.2" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <circle cx="84" cy="64" r="2.2" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <circle cx="84" cy="88" r="2.2" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <circle cx="84" cy="112" r="2.2" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <circle cx="84" cy="136" r="2.2" fill="${btn}" stroke="${darker}" stroke-width="0.7"/>
        <!-- tiny accent tab on pocket -->
        <rect x="75.5" y="65" width="3.5" height="6" rx="0.8" fill="${accentColor}"/>
      `;
    }
    case 'windbreaker': {
      const body = 'M46,24 L60,12 L108,12 L122,24 L154,54 L144,128 L122,126 L122,66 L118,66 L121,162 L47,162 L50,66 L46,66 L46,126 L24,128 L14,54 Z';
      return `
        <!-- hood spread flat behind collar (kept within y>=2 so top folio never overlaps) -->
        <path d="M58,20 Q56,2 84,2 Q112,2 110,20 Q98,28 84,28 Q70,28 58,20 Z" fill="${dark}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M65,16 Q65,7 84,7 Q103,7 103,16 Q94,23 84,23 Q74,23 65,16 Z" fill="${innerColor}" stroke="${lineOn(innerColor)}" stroke-width="0.8"/>
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- yoke seam -->
        <path d="M48,50 Q84,60 120,50" fill="none" stroke="${st}" stroke-width="1.1" stroke-dasharray="3,2"/>
        <!-- zip placket -->
        <line x1="84" y1="24" x2="84" y2="162" stroke="${darker}" stroke-width="2.2"/>
        <line x1="84" y1="24" x2="84" y2="162" stroke="${accentColor}" stroke-width="1.1" stroke-dasharray="2,2"/>
        <rect x="81.5" y="32" width="5" height="8" rx="1.2" fill="${accentColor}" stroke="${ln}" stroke-width="0.7"/>
        <!-- drawstrings -->
        <path d="M77,24 Q74,40 72,50 M91,24 Q94,40 96,50" fill="none" stroke="${innerColor}" stroke-width="1.4" stroke-linecap="round"/>
        <circle cx="72" cy="50" r="1.8" fill="${accentColor}"/>
        <circle cx="96" cy="50" r="1.8" fill="${accentColor}"/>
        <!-- zippered angled pockets -->
        <path d="M54,108 L68,128" stroke="${ln}" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M114,108 L100,128" stroke="${ln}" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M47,153 Q84,157 121,153" fill="none" stroke="${st}" stroke-width="1" stroke-dasharray="3,2"/>
        <path d="M25,121 L46,120 M122,120 L143,121" stroke="${ln}" stroke-width="1" stroke-dasharray="2,2"/>
      `;
    }
    case 'mandarinCoat': {
      const body = 'M48,20 L66,12 L102,12 L120,20 L152,52 L143,130 L121,128 L122,64 L118,64 L123,168 L45,168 L50,64 L46,64 L47,128 L25,130 L16,52 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.35" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- mandarin stand collar -->
        <path d="M67,12 Q84,6 101,12 L101,23 Q84,19 67,23 Z" fill="${light}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M72,21 Q84,26 96,21" fill="none" stroke="${innerColor}" stroke-width="2.2"/>
        <!-- placket -->
        <line x1="84" y1="22" x2="84" y2="168" stroke="${dark}" stroke-width="1.4"/>
        <!-- subtle modern frog knots (盘扣) -->
        ${[42, 66, 90, 114].map(y => `
          <line x1="72" y1="${y}" x2="96" y2="${y}" stroke="${accentColor}" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="84" cy="${y}" r="3.2" fill="${accentColor}" stroke="${shade(accentColor, -0.35)}" stroke-width="0.7"/>
          <circle cx="72" cy="${y}" r="1.8" fill="${accentColor}"/>
          <circle cx="96" cy="${y}" r="1.8" fill="${accentColor}"/>
        `).join('')}
        <!-- welt pockets -->
        <path d="M52,126 L70,126 L70,130 L52,130 Z" fill="${dark}" opacity="0.65"/>
        <path d="M98,126 L116,126 L116,130 L98,130 Z" fill="${dark}" opacity="0.65"/>
        <!-- refined piping -->
        <path d="M47,161 L121,161" stroke="${st}" stroke-width="1" stroke-dasharray="3,2.5"/>
        <path d="M27,122 L46,121 M122,121 L141,122" stroke="${accentColor}" stroke-width="1.3" opacity="0.7"/>
      `;
    }
    case 'knitTop': {
      const body = 'M48,22 L66,14 L102,14 L120,22 L150,52 L140,122 L120,121 L120,66 L117,66 L118,148 L50,148 L51,66 L48,66 L48,121 L28,122 L18,52 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- mock neck ribbed collar -->
        <path d="M66,14 Q84,26 102,14 L102,5 Q84,12 66,5 Z" fill="${dark}" opacity="0.35" stroke="${ln}" stroke-width="1.1"/>
        <path d="M71,9 L71,18 M77,11 L77,20 M84,12 L84,21 M91,11 L91,20 M97,9 L97,18" stroke="${st}" stroke-width="0.9"/>
        <!-- vertical knit rib lines -->
        ${[58, 66, 74, 82, 90, 98, 106, 114].map(x => `<line x1="${x}" y1="30" x2="${x}" y2="140" stroke="${st}" stroke-width="0.7" opacity="0.5"/>`).join('')}
        <!-- ribbed cuffs & hem -->
        <rect x="50" y="137" width="68" height="11" fill="${dark}" opacity="0.4" stroke="${ln}" stroke-width="0.8"/>
        <path d="M28,113 L48,112 L48,121 L28,122 Z" fill="${dark}" opacity="0.4" stroke="${ln}" stroke-width="0.7"/>
        <path d="M120,112 L140,113 L140,122 L120,121 Z" fill="${dark}" opacity="0.4" stroke="${ln}" stroke-width="0.7"/>
        <!-- subtle woven accent label at hem -->
        <rect x="103" y="140" width="9" height="5" rx="1" fill="${accentColor}"/>
      `;
    }
    case 'oxfordShirt':
    default: {
      const body = 'M46,18 L66,10 L102,10 L122,18 L152,48 L142,126 L121,124 L121,62 L117,62 L119,148 Q84,158 49,148 L51,62 L47,62 L47,124 L26,126 L16,48 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- collar -->
        <path d="M64,10 L76,4 L84,22 L66,24 Z" fill="${light}" stroke="${ln}" stroke-width="1.1"/>
        <path d="M104,10 L92,4 L84,22 L102,24 Z" fill="${light}" stroke="${ln}" stroke-width="1.1"/>
        <rect x="80" y="21" width="8" height="131" fill="${light}" opacity="0.55" stroke="${ln}" stroke-width="0.8"/>
        <path d="M92,54 L112,54 L112,72 Q102,77 92,72 Z" fill="${shade(color, -0.04)}" stroke="${st}" stroke-width="0.9"/>
        ${[36, 58, 80, 102, 124].map(y => `<circle cx="84" cy="${y}" r="2" fill="${innerColor}" stroke="${darker}" stroke-width="0.7"/>`).join('')}
        <path d="M26,118 L47,117 M121,117 L142,118" stroke="${st}" stroke-width="0.9" stroke-dasharray="2.5,2"/>
      `;
    }
  }
}

function drawBottom(kind, color, accentColor, fabric, pfx) {
  const dark = shade(color, -0.16);
  const darker = shade(color, -0.32);
  const st = stitchOn(color);
  const ln = lineOn(color);
  const pat = patternFill(pfx, fabric, color);
  const overlay = (d) => pat ? `<path d="${d}" fill="${pat}" pointer-events="none"/>` : '';

  switch (kind) {
    case 'midiSkirt': {
      const body = 'M28,10 L86,10 L108,162 Q57,172 6,162 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- waistband -->
        <rect x="28" y="10" width="58" height="12" rx="1" fill="${dark}" opacity="0.6" stroke="${ln}" stroke-width="0.9"/>
        <!-- soft A-line pleats -->
        <path d="M40,22 L28,164 M57,22 L57,166 M74,22 L86,164" fill="none" stroke="${dark}" stroke-width="1.1" opacity="0.5"/>
        <path d="M46,22 L38,160 M68,22 L76,160" fill="none" stroke="${shade(color, 0.25)}" stroke-width="1.2" opacity="0.45"/>
        <!-- hem stitch -->
        <path d="M8,155 Q57,165 106,155" fill="none" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2.5"/>
        <rect x="28" y="14" width="58" height="3" fill="${accentColor}" opacity="0.4"/>
      `;
    }
    case 'knitDress': {
      const body = 'M34,8 L52,8 Q57,20 62,8 L80,8 L84,48 L96,170 Q57,178 18,170 L30,48 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <path d="M36,40 L78,40" stroke="${accentColor}" stroke-width="3.5" stroke-linecap="round" opacity="0.8"/>
        <circle cx="57" cy="40" r="2.2" fill="${shade(accentColor, -0.3)}"/>
        ${[36, 44, 52, 60, 68, 76].map(x => `<line x1="${x}" y1="48" x2="${x + (x - 57) * 0.45}" y2="168" stroke="${st}" stroke-width="0.7" opacity="0.45"/>`).join('')}
        <path d="M20,162 Q57,170 94,162" fill="none" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
      `;
    }
    case 'wideJeans': {
      const body = 'M20,10 L94,10 L102,166 L64,166 L57,62 L50,166 L12,166 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- denim waistband & belt loops -->
        <rect x="20" y="10" width="74" height="12" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.9"/>
        ${[28, 44, 70, 86].map(x => `<rect x="${x}" y="9" width="3.5" height="14" rx="0.8" fill="${shade(color, -0.05)}" stroke="${ln}" stroke-width="0.6"/>`).join('')}
        <!-- button & fly -->
        <circle cx="57" cy="16" r="2.6" fill="#C9A875" stroke="${darker}" stroke-width="0.7"/>
        <path d="M57,22 L57,54 Q52,58 49,54" fill="none" stroke="${st}" stroke-width="1" stroke-dasharray="2.5,2"/>
        <!-- curved denim pockets -->
        <path d="M21,28 Q35,34 38,22" fill="none" stroke="${st}" stroke-width="1.1"/>
        <path d="M93,28 Q79,34 76,22" fill="none" stroke="${st}" stroke-width="1.1"/>
        <!-- subtle fold crease & contrast hem -->
        <path d="M36,42 L31,152 M78,42 L83,152" fill="none" stroke="${shade(color, 0.28)}" stroke-width="2" opacity="0.28"/>
        <rect x="12" y="154" width="38" height="12" fill="${shade(color, 0.28)}" opacity="0.55" stroke="${ln}" stroke-width="0.8"/>
        <rect x="64" y="154" width="38" height="12" fill="${shade(color, 0.28)}" opacity="0.55" stroke="${ln}" stroke-width="0.8"/>
        <line x1="14" y1="158" x2="48" y2="158" stroke="${accentColor}" stroke-width="1" stroke-dasharray="3,2"/>
        <line x1="66" y1="158" x2="100" y2="158" stroke="${accentColor}" stroke-width="1" stroke-dasharray="3,2"/>
      `;
    }
    case 'cargoTrousers': {
      const body = 'M22,10 L92,10 L96,164 L64,164 L57,64 L50,164 L18,164 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <rect x="22" y="10" width="70" height="11" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.9"/>
        <!-- drawstring -->
        <path d="M54,15 Q49,28 50,36 M60,15 Q65,28 64,36" fill="none" stroke="${accentColor}" stroke-width="1.5" stroke-linecap="round"/>
        <!-- cargo side pockets -->
        <rect x="16" y="72" width="16" height="32" rx="2" fill="${shade(color, -0.06)}" stroke="${ln}" stroke-width="0.9"/>
        <line x1="16" y1="79" x2="32" y2="79" stroke="${st}" stroke-width="0.9"/>
        <rect x="82" y="72" width="16" height="32" rx="2" fill="${shade(color, -0.06)}" stroke="${ln}" stroke-width="0.9"/>
        <line x1="82" y1="79" x2="98" y2="79" stroke="${st}" stroke-width="0.9"/>
        <!-- ankle cinch stitch -->
        <line x1="18" y1="156" x2="50" y2="156" stroke="${st}" stroke-width="1.1" stroke-dasharray="2.5,2"/>
        <line x1="64" y1="156" x2="96" y2="156" stroke="${st}" stroke-width="1.1" stroke-dasharray="2.5,2"/>
      `;
    }
    case 'straightTrousers':
    default: {
      const body = 'M22,10 L92,10 L95,166 L64,166 L57,62 L50,166 L19,166 Z';
      return `
        <path d="${body}" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        ${overlay(body)}
        <!-- tailored waistband -->
        <rect x="22" y="10" width="70" height="11" fill="${dark}" opacity="0.5" stroke="${ln}" stroke-width="0.9"/>
        ${[32, 46, 68, 82].map(x => `<rect x="${x}" y="9" width="3" height="13" rx="0.6" fill="${shade(color, -0.08)}" stroke="${ln}" stroke-width="0.6"/>`).join('')}
        <circle cx="57" cy="15.5" r="2.2" fill="${accentColor}" stroke="${darker}" stroke-width="0.6"/>
        <path d="M57,21 L57,54" stroke="${st}" stroke-width="0.9"/>
        <!-- crisp center pleats -->
        <path d="M36,21 L34,158 M78,21 L80,158" fill="none" stroke="${dark}" stroke-width="0.9" opacity="0.45"/>
        <!-- slant pockets -->
        <path d="M22,26 L34,42 M92,26 L80,42" stroke="${ln}" stroke-width="1" opacity="0.65"/>
        <!-- hem stitch -->
        <line x1="20" y1="159" x2="49" y2="159" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
        <line x1="65" y1="159" x2="94" y2="159" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
      `;
    }
  }
}

function drawBag(kind, color, accentColor) {
  const dark = shade(color, -0.2);
  const light = shade(color, 0.22);
  const ln = lineOn(color);
  const st = stitchOn(color);

  switch (kind) {
    case 'tote':
      return `
        <path d="M24,34 C24,4 58,4 58,34" fill="none" stroke="${dark}" stroke-width="5" stroke-linecap="round"/>
        <path d="M24,34 C24,6 58,6 58,34" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M12,34 L70,34 L74,90 Q74,96 68,96 L14,96 Q8,96 8,90 Z" fill="${color}" stroke="${ln}" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M14,41 L68,41" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
        <rect x="28" y="54" width="26" height="22" rx="2" fill="${light}" opacity="0.5" stroke="${ln}" stroke-width="0.9"/>
        <circle cx="41" cy="48" r="2.5" fill="${accentColor}"/>
      `;
    case 'shoulderBag':
      return `
        <path d="M14,46 C14,8 70,8 70,46" fill="none" stroke="${dark}" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M10,48 Q42,56 74,48 L76,82 Q76,90 66,90 L18,90 Q8,90 8,82 Z" fill="${color}" stroke="${ln}" stroke-width="1.3"/>
        <path d="M12,50 Q42,68 72,50" fill="${light}" opacity="0.45" stroke="${ln}" stroke-width="1"/>
        <rect x="37" y="61" width="10" height="7" rx="2" fill="${accentColor}" stroke="${shade(accentColor, -0.35)}" stroke-width="0.8"/>
      `;
    case 'commutePack':
      return `
        <path d="M14,22 L70,22 L74,80 Q74,86 68,86 L16,86 Q10,86 10,80 Z" fill="${color}" stroke="${ln}" stroke-width="1.3"/>
        <path d="M12,24 L72,24 L70,56 Q42,64 14,56 Z" fill="${light}" opacity="0.4" stroke="${ln}" stroke-width="1.1"/>
        <rect x="27" y="12" width="30" height="10" rx="5" fill="none" stroke="${dark}" stroke-width="3.8"/>
        <rect x="22" y="48" width="5" height="20" rx="1.5" fill="${accentColor}" stroke="${ln}" stroke-width="0.7"/>
        <rect x="57" y="48" width="5" height="20" rx="1.5" fill="${accentColor}" stroke="${ln}" stroke-width="0.7"/>
        <line x1="16" y1="80" x2="68" y2="80" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
      `;
    case 'crossbody':
    default:
      return `
        <path d="M18,36 C12,6 68,2 68,36" fill="none" stroke="${accentColor}" stroke-width="3.2" stroke-dasharray="12,0" stroke-linecap="round"/>
        <rect x="12" y="34" width="60" height="46" rx="10" fill="${color}" stroke="${ln}" stroke-width="1.3"/>
        <path d="M12,48 Q42,62 72,48" fill="none" stroke="${ln}" stroke-width="1.1"/>
        <rect x="38" y="51" width="8" height="10" rx="2.5" fill="${accentColor}" stroke="${shade(accentColor, -0.3)}" stroke-width="0.8"/>
        <path d="M18,74 L66,74" stroke="${st}" stroke-width="0.9" stroke-dasharray="3,2"/>
      `;
  }
}

function drawShoeOne(kind, color, soleColor, accentColor) {
  const ln = lineOn(color);
  const dark = shade(color, -0.2);

  switch (kind) {
    case 'sneakers':
      return `
        <path d="M6,38 Q8,14 26,12 L42,10 Q48,22 68,28 Q80,30 82,38 Q82,42 74,42 L10,42 Q6,42 6,38 Z" fill="${color}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M6,38 L82,38 Q82,43 75,43 L10,43 Q6,43 6,38 Z" fill="${soleColor}" stroke="${ln}" stroke-width="0.9"/>
        <path d="M40,14 L46,24 M46,18 L52,27 M52,22 L57,29" stroke="${accentColor}" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M22,26 Q42,32 62,31" fill="none" stroke="${accentColor}" stroke-width="2" stroke-linecap="round"/>
      `;
    case 'maryJane':
      return `
        <path d="M6,36 Q8,18 22,18 L34,26 Q56,24 72,30 Q80,33 78,38 L10,38 Z" fill="${color}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M28,25 L34,26 Q40,16 48,16 L46,25 Z" fill="${dark}" stroke="${ln}" stroke-width="0.8"/>
        <rect x="6" y="38" width="16" height="5" rx="1" fill="${soleColor}" stroke="${ln}" stroke-width="0.8"/>
        <path d="M22,38 L78,38 L77,41 L22,41 Z" fill="${soleColor}" stroke="${ln}" stroke-width="0.7"/>
        <circle cx="44" cy="20" r="2" fill="${accentColor}"/>
      `;
    case 'boots':
      return `
        <path d="M10,6 L42,6 L42,24 Q64,26 76,32 Q80,36 78,42 L10,42 Z" fill="${color}" stroke="${ln}" stroke-width="1.25" stroke-linejoin="round"/>
        <rect x="20" y="9" width="12" height="16" rx="5" fill="${shade(color, -0.32)}" stroke="${ln}" stroke-width="0.7"/>
        <path d="M8,40 L79,40 Q79,45 73,45 L10,45 Q8,45 8,40 Z" fill="${soleColor}" stroke="${ln}" stroke-width="0.9"/>
        <path d="M14,6 L14,2" stroke="${accentColor}" stroke-width="2.5" stroke-linecap="round"/>
      `;
    case 'loafers':
    default:
      return `
        <path d="M6,36 Q10,16 26,18 L40,26 Q62,24 76,31 Q82,35 78,39 L8,39 Z" fill="${color}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M36,23 L54,23 L52,31 L34,31 Z" fill="${dark}" opacity="0.55" stroke="${ln}" stroke-width="0.8"/>
        <line x1="39" y1="27" x2="49" y2="27" stroke="${accentColor}" stroke-width="2" stroke-linecap="round"/>
        <path d="M6,39 L26,39 L26,44 L8,44 Q6,44 6,39 Z" fill="${soleColor}" stroke="${ln}" stroke-width="0.8"/>
        <path d="M26,39 L78,39 L77,42 L26,42 Z" fill="${soleColor}" stroke="${ln}" stroke-width="0.7"/>
      `;
  }
}

function drawAccessory(kind, color, accentColor) {
  const ln = lineOn(color);
  const dark = shade(color, -0.18);
  switch (kind) {
    case 'scarf':
      return `
        <rect x="8" y="10" width="58" height="22" rx="4" fill="${color}" stroke="${ln}" stroke-width="1.1"/>
        <path d="M18,10 L18,32 M30,10 L30,32 M42,10 L42,32 M54,10 L54,32" stroke="${accentColor}" stroke-width="1.2" opacity="0.55"/>
        <path d="M8,17 L66,17 M8,25 L66,25" stroke="${dark}" stroke-width="0.8" opacity="0.35"/>
        ${[13, 18, 23, 28].map(y => `<line x1="66" y1="${y}" x2="76" y2="${y + (y % 2 ? 1 : -1)}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`).join('')}
      `;
    case 'cap':
      return `
        <path d="M12,30 Q14,8 40,8 Q66,8 68,30 Z" fill="${color}" stroke="${ln}" stroke-width="1.2"/>
        <path d="M12,30 Q40,36 74,32 Q68,26 52,27 Q32,27 12,30 Z" fill="${dark}" stroke="${ln}" stroke-width="1.1"/>
        <path d="M40,8 Q40,18 40,28" stroke="${stitchOn(color)}" stroke-width="0.9" stroke-dasharray="2,2"/>
        <circle cx="40" cy="8" r="2.2" fill="${accentColor}"/>
      `;
    case 'belt':
      return `
        <circle cx="28" cy="24" r="18" fill="none" stroke="${dark}" stroke-width="8"/>
        <circle cx="28" cy="24" r="18" fill="none" stroke="${color}" stroke-width="5.5"/>
        <rect x="44" y="18" width="12" height="12" rx="2" fill="none" stroke="${accentColor}" stroke-width="2.4"/>
        <line x1="49" y1="24" x2="55" y2="24" stroke="${accentColor}" stroke-width="2"/>
        <line x1="56" y1="24" x2="72" y2="24" stroke="${color}" stroke-width="5.5" stroke-linecap="round"/>
      `;
    case 'jewelry':
      return `
        <!-- jewelry display card -->
        <rect x="10" y="6" width="54" height="40" rx="3" fill="#FFFDF8" stroke="#9B8E7E" stroke-width="1"/>
        <path d="M22,15 Q37,42 52,15" fill="none" stroke="${accentColor}" stroke-width="1.6"/>
        <circle cx="37" cy="30" r="3.6" fill="${color}" stroke="${accentColor}" stroke-width="1.1"/>
        <circle cx="26" cy="18" r="2.6" fill="${color}" stroke="${accentColor}" stroke-width="0.9"/>
        <circle cx="48" cy="18" r="2.6" fill="${color}" stroke="${accentColor}" stroke-width="0.9"/>
      `;
    case 'watch':
    default:
      return `
        <rect x="26" y="4" width="16" height="42" rx="3" fill="${color}" stroke="${ln}" stroke-width="1.1"/>
        <circle cx="34" cy="25" r="13" fill="#FFFDF8" stroke="${accentColor}" stroke-width="2.2"/>
        <line x1="34" y1="25" x2="34" y2="17" stroke="#2B2620" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="34" y1="25" x2="40" y2="27" stroke="#2B2620" stroke-width="1.3" stroke-linecap="round"/>
        <circle cx="34" cy="25" r="1.4" fill="${accentColor}"/>
      `;
  }
}

export function renderFlatlaySvg(spec, options = {}) {
  const id = String(options.id || 'fl').replace(/[^a-zA-Z0-9_-]/g, '');
  const compact = Boolean(options.compact);
  const title = escAttr(options.title || '平铺衣物搭配示意图');

  const topColor = spec.topColor || spec.palette[0].hex;
  const innerColor = spec.innerColor || '#F7F3EA';
  const bottomColor = spec.bottomColor || spec.palette[1].hex;
  const bagColor = spec.bagColor || spec.palette[2].hex;
  const shoeColor = spec.shoeColor || '#4C3B30';
  const soleColor = spec.soleColor || '#EAE2D3';
  const accColor = spec.accColor || spec.palette[2].hex;
  const accent = spec.palette[2].hex;

  const labels = spec.partLabels || {};
  const showLabels = !compact && options.showLabels !== false;

  const tag = (x, y, text, rotate = 0) => {
    if (!showLabels || !text) return '';
    const w = Math.max(42, [...text].length * 10.5 + 12);
    return `
      <g transform="translate(${x},${y}) rotate(${rotate})">
        <rect x="-2" y="-11" width="${w}" height="17" rx="2.5" fill="#FFFDF8" fill-opacity="0.94" stroke="#C5B8A0" stroke-width="0.75"/>
        <text x="4" y="1" font-size="9.5" fill="#3B332B" font-family='"Kaiti SC","STKaiti","PingFang SC",serif'>${escAttr(text)}</text>
      </g>
    `;
  };

  const swatchDots = options.showTape ? `
    <g transform="translate(184, 5) rotate(-1.5)">
      <polygon points="0,2 3,0 68,1 71,3 69,15 2,16 0,13" fill="#C6D7C3" fill-opacity="0.80" stroke="#99AE96" stroke-width="0.5"/>
      <line x1="6" y1="5" x2="64" y2="5" stroke="#FFFDF8" stroke-opacity="0.45" stroke-width="1" stroke-dasharray="4,3"/>
    </g>
  ` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 306" role="img" aria-label="${title}" class="flatlay-svg">
    <defs>
      <filter id="${id}-sh" x="-16%" y="-16%" width="136%" height="140%">
        <feDropShadow dx="1.5" dy="3.5" stdDeviation="3.4" flood-color="#3E3224" flood-opacity="0.16"/>
      </filter>
      <pattern id="${id}-rib-d" width="5" height="6" patternUnits="userSpaceOnUse">
        <line x1="2.5" y1="0" x2="2.5" y2="6" stroke="#2B2620" stroke-opacity="0.10" stroke-width="1"/>
      </pattern>
      <pattern id="${id}-rib-l" width="5" height="6" patternUnits="userSpaceOnUse">
        <line x1="2.5" y1="0" x2="2.5" y2="6" stroke="#FFFDF8" stroke-opacity="0.14" stroke-width="1"/>
      </pattern>
      <pattern id="${id}-twill-d" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0,6 L6,0 M-1,1 L1,-1 M5,7 L7,5" stroke="#2B2620" stroke-opacity="0.07" stroke-width="0.8"/>
      </pattern>
      <pattern id="${id}-twill-l" width="6" height="6" patternUnits="userSpaceOnUse">
        <path d="M0,6 L6,0 M-1,1 L1,-1 M5,7 L7,5" stroke="#FFFDF8" stroke-opacity="0.10" stroke-width="0.8"/>
      </pattern>
      <pattern id="${id}-denim" width="5" height="5" patternUnits="userSpaceOnUse">
        <path d="M0,5 L5,0" stroke="#FFFDF8" stroke-opacity="0.11" stroke-width="0.8"/>
        <circle cx="2" cy="2" r="0.55" fill="#1F2B38" fill-opacity="0.10"/>
      </pattern>
      <pattern id="${id}-check" width="12" height="12" patternUnits="userSpaceOnUse">
        <path d="M0,0 L12,0 M0,0 L0,12" stroke="#2B2620" stroke-opacity="0.08" stroke-width="0.8"/>
      </pattern>
      <pattern id="${id}-dot" width="18" height="18" patternUnits="userSpaceOnUse">
        <circle cx="9" cy="9" r="0.85" fill="#C6B9A3" fill-opacity="0.55"/>
      </pattern>
    </defs>

    <!-- warm paper background -->
    <rect x="0" y="0" width="440" height="306" rx="4" fill="#F8F3E7"/>
    <rect x="0" y="0" width="440" height="306" rx="4" fill="url(#${id}-dot)"/>
    <rect x="8" y="8" width="424" height="290" rx="2" fill="none" stroke="#DDD1BA" stroke-width="1" stroke-dasharray="4,3"/>

    <!-- subtle hand-drawn circle backdrop behind flatlay items -->
    <ellipse cx="136" cy="134" rx="108" ry="88" fill="${spec.palette[0].hex}" fill-opacity="0.13"/>
    <ellipse cx="300" cy="172" rx="92" ry="96" fill="${spec.palette[1].hex}" fill-opacity="0.11"/>

    <!-- flat-lay garments -->
    <g filter="url(#${id}-sh)">
      <!-- Top / outerwear (shifted down slightly so top folio code never collides) -->
      <g transform="translate(22, 38) rotate(-3) scale(1.04)">
        ${drawTop(spec.top, topColor, innerColor, accent, spec.topFabric, id)}
      </g>

      <!-- Bottom / skirt / dress -->
      <g transform="translate(212, 84) rotate(3.5) scale(0.96)">
        ${drawBottom(spec.bottom, bottomColor, accent, spec.bottomFabric, id)}
      </g>

      <!-- Bag -->
      <g transform="translate(328, 22) rotate(4.5) scale(0.94)">
        ${drawBag(spec.bag, bagColor, accent)}
      </g>

      <!-- Shoes pair (left shoe mirrored for natural angled pair, no feet) -->
      <g transform="translate(94, 232) rotate(-6) scale(-0.84, 0.84)">
        ${drawShoeOne(spec.shoe, shoeColor, soleColor, accent)}
      </g>
      <g transform="translate(108, 240) rotate(5) scale(0.84, 0.84)">
        ${drawShoeOne(spec.shoe, shoeColor, soleColor, accent)}
      </g>

      <!-- Accessory -->
      <g transform="translate(334, 212) rotate(-4) scale(0.96)">
        ${drawAccessory(spec.accessory, accColor, accent)}
      </g>
    </g>

    ${swatchDots}

    <!-- small handwritten-feel labels placed cleanly beside each garment -->
    ${tag(154, 62, labels.top || '上装', 1)}
    ${tag(338, 134, labels.bag || '包袋', 2)}
    ${tag(212, 276, labels.bottom || '下装', 0.5)}
    ${tag(44, 290, labels.shoe || '鞋履', -1)}
    ${tag(334, 282, labels.accessory || '配饰', 1.5)}

    <!-- corner folio stamp (short code placed strictly clear of hood/collar) -->
    <text x="18" y="24" font-size="9.5" fill="#5D5245" letter-spacing="1" font-weight="700" font-family='ui-monospace,"SF Mono",monospace'>NO. ${escAttr(spec.code || '01')}</text>
  </svg>`;
}

// 6 项服务用精简静物小图标（SVG，无人物）
export function renderServiceIconSvg(id) {
  const stroke = '#3E362D';
  const fillSoft = '#F1E6D2';
  const accent = '#A64B2C';
  const sage = '#3B5E4C';

  switch (id) {
    case 'analysis':
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <rect x="8" y="10" width="22" height="36" rx="2" fill="#EFE4CE" stroke="${stroke}" stroke-width="1.5" transform="rotate(-14 19 28)"/>
        <rect x="20" y="10" width="22" height="36" rx="2" fill="#C7D5C4" stroke="${stroke}" stroke-width="1.5" transform="rotate(2 31 28)"/>
        <rect x="32" y="10" width="22" height="36" rx="2" fill="#D98B6B" stroke="${stroke}" stroke-width="1.5" transform="rotate(16 43 28)"/>
        <circle cx="24" cy="40" r="2.2" fill="${stroke}"/>
      </svg>`;
    case 'hair':
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <rect x="10" y="18" width="44" height="10" rx="5" fill="${fillSoft}" stroke="${stroke}" stroke-width="1.5"/>
        <path d="M16,28 L16,42 M22,28 L22,42 M28,28 L28,42 M34,28 L34,42 M40,28 L40,42 M46,28 L46,42" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="14" cy="23" r="1.5" fill="${accent}"/>
      </svg>`;
    case 'outfit':
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <path d="M32,12 C32,6 38,6 38,11 C38,14 32,15 32,18 L12,34 L52,34 Z" fill="none" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
        <rect x="16" y="34" width="32" height="14" rx="2" fill="#C9D8C5" stroke="${stroke}" stroke-width="1.4"/>
        <line x1="22" y1="39" x2="42" y2="39" stroke="${sage}" stroke-width="1.2" stroke-dasharray="3,2"/>
      </svg>`;
    case 'shoes':
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <path d="M10,34 Q14,18 26,20 L36,27 Q50,26 55,32 L55,38 L10,38 Z" fill="#C99B79" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M10,38 L55,38 L55,42 L10,42 Z" fill="${fillSoft}" stroke="${stroke}" stroke-width="1.3"/>
        <line x1="28" y1="24" x2="34" y2="28" stroke="${stroke}" stroke-width="1.2"/>
      </svg>`;
    case 'bags':
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <path d="M23,22 C23,10 41,10 41,22" fill="none" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M15,22 L49,22 L52,46 L12,46 Z" fill="${fillSoft}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="27" y="29" width="10" height="8" rx="1.5" fill="${accent}" opacity="0.85"/>
      </svg>`;
    case 'accessories':
    default:
      return `<svg viewBox="0 0 64 56" width="56" height="48" aria-hidden="true">
        <circle cx="32" cy="28" r="14" fill="none" stroke="${accent}" stroke-width="1.8"/>
        <circle cx="32" cy="42" r="4.5" fill="#F5E5A8" stroke="${stroke}" stroke-width="1.4"/>
        <circle cx="24" cy="14" r="2.2" fill="${sage}"/>
        <circle cx="40" cy="14" r="2.2" fill="${sage}"/>
      </svg>`;
  }
}
