// 六项服务的手绘小图标，只作标记，不画穿搭。穿搭图统一用全站共用的实物照片。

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
