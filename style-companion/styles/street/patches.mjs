// 页面上的贴纸：六项服务各一张，八位搭配师各一件代表单品。形象卡不用这里的图。
const cuts = {
  analysis:
    '<path d="M6 37L16 9L35 16L25 44Z" fill="#fffdf1"/><path d="M13 37L35 10L48 21L25 46Z" fill="#ff7548"/><path d="M10 42L45 25L51 42L17 52Z" fill="#c3ff29"/><circle cx="19" cy="43" r="3"/>',
  hair: '<circle cx="13" cy="42" r="8"/><circle cx="42" cy="42" r="8"/><path d="M18 36L42 5Q44 20 19 38ZM38 36L15 5Q12 20 36 38Z" fill="#fff"/><circle cx="28" cy="26" r="3" fill="#c3ff29"/>',
  outfit:
    '<path d="M18 9L4 17L10 31L17 27L16 49H40L39 27L46 31L52 17L38 9Q28 17 18 9Z" fill="#c3ff29"/><path d="M17 10Q27 28 39 10M20 44H36M29 25H36V32H29Z"/>',
  shoes:
    '<path d="M6 19L19 21L29 14L39 28Q52 28 52 42H4Z" fill="#fff"/><path d="M5 34H52V43H4Z" fill="#ff7548"/><path d="M21 21L27 28M26 18L32 25"/>',
  bags: '<path d="M18 24V18A10 10 0 1 1 38 18V24"/><path d="M10 20H46L50 48H6Z" fill="#c3ff29"/><path d="M10 28Q28 37 46 28"/><rect x="24" y="28" width="8" height="8" fill="white"/>',
  accessories:
    '<path d="M5 13Q22 7 28 15Q40 8 51 13L47 29Q33 38 30 20H26Q22 39 9 29Z" fill="#ff7548"/><path d="M14 17L18 23M36 16L40 22"/>',
};
const things = {
  s1: '<path d="M42 16L16 28L5 66L25 72L32 54V106H88V54L95 72L115 66L104 28L78 16L60 30Z" fill="#fff"/><path d="M42 16L60 31L49 46L35 21ZM78 16L60 31L71 46L85 21Z" fill="#80caff"/><path d="M60 34V106M69 58H82V73L75 77L69 73Z"/>',
  s2: '<path d="M44 32V8H76V32"/><path d="M34 102V112M86 102V112"/><rect x="22" y="32" width="76" height="70" rx="11" fill="#ff683b"/><path d="M40 33V101M60 33V101M80 33V101"/><path d="M84 40L106 56L98 72L76 56Z" fill="#c3ff29"/>',
  s3: '<circle cx="33" cy="64" r="25" fill="#ffd541"/><circle cx="87" cy="64" r="25" fill="#ffd541"/><path d="M57 58Q60 50 63 58M9 56L4 38M111 56L116 38M22 60L34 48M76 60L88 48"/>',
  s4: '<path d="M60 38V30Q74 26 70 15Q64 6 54 13M60 38L10 76Q6 86 16 87H104Q114 86 110 76Z" fill="none"/><path d="M36 62H70V114H36Z" fill="#ff683b"/><path d="M36 76H70M36 100H70M44 114V120M53 114V120M62 114V120"/>',
  s5: '<path d="M8 40L40 45L64 26L84 56Q112 58 112 84V96H6Z" fill="#fff"/><path d="M6 80H112V97H6Z" fill="#2443e8"/><path d="M46 44L58 58M55 37L67 51M22 44L34 79M34 45L46 79"/>',
  s6: '<path d="M40 12L25 20Q36 44 21 60V108H99V60Q84 44 95 20L80 12L60 56Z" fill="#a0552c"/><path d="M60 56V108M40 66L50 80L40 94L30 80ZM80 66L90 80L80 94L70 80Z"/><path d="M40 70L46 80L40 90L34 80ZM80 70L86 80L80 90L74 80Z" fill="#ffd541"/>',
  s7: '<path d="M42 16L14 28L5 58L28 64L31 54V106H89V54L92 64L115 58L106 28L78 16Q60 36 42 16Z" fill="#fff"/><path d="M31 60H89V70H31ZM31 82H89V92H31Z" fill="#2443e8"/>',
  s8: '<path d="M18 74Q16 26 58 26Q98 26 98 74Z" fill="#2443e8"/><path d="M16 73H98Q122 78 115 93Q66 78 16 86Z" fill="#c3ff29"/><path d="M58 26Q42 46 42 73M58 26Q76 46 76 73M53 26H64"/>',
};
// 同一个图形画两遍，底下那遍描粗白边，就是裁好的贴纸。
const diecut = (art, box, line) =>
  `<svg class="diecut" aria-hidden="true" viewBox="${-line * 3} ${-line * 3} ${box + line * 6} ${box + line * 6}" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#fffef8" stroke-width="${line * 4.6}">${art}</g><g stroke="#171717" stroke-width="${line}">${art}</g></svg>`;
export const patch = (type) => diecut(cuts[type], 56, 2.6);
export const thing = (id) => diecut(things[id], 122, 4.6);
