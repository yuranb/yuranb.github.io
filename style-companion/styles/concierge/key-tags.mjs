// 钥匙柜里 8 把钥匙的织物牌面：纹理与小图样由代码绘制，不含照片和品牌标志。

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

// 纯装饰，名字和“适合谁”由旁边的文字给出。
export function renderKeyFabric(id, tag) {
  const [c0, c1, c2] = tag.swatches;
  return `<svg class="key-fabric" viewBox="0 0 120 48" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs>${fabricPattern(`fab-${id}`, tag.pattern, c0, c1, c2)}</defs>
    <rect width="120" height="48" fill="url(#fab-${id})"/>
    <g transform="translate(30 1)">${motifPath(tag.motif)}</g>
  </svg>`;
}
