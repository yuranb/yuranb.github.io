// Line drawings for the six service stops, also used on the crew's name tags.
const cuts = {
  analysis:
    '<path d="M6 37L16 9L35 16L25 44Z" fill="#fffdf1"/><path d="M13 37L35 10L48 21L25 46Z" fill="#ff7548"/><path d="M10 42L45 25L51 42L17 52Z" fill="#c3ff29"/><circle cx="19" cy="43" r="3"/>',
  hair: '<circle cx="13" cy="42" r="8"/><circle cx="42" cy="42" r="8"/><path d="M18 36L42 5Q44 20 19 38ZM38 36L15 5Q12 20 36 38Z" fill="#fff"/><circle cx="28" cy="26" r="3" fill="#c3ff29"/>',
  outfit:
    '<path d="M18 9L4 17L10 31L17 27L16 49H40L39 27L46 31L52 17L38 9Q28 17 18 9Z" fill="#c3ff29"/><path d="M17 10Q27 28 39 10M20 44H36M29 25H36V32H29Z"/>',
  shoes:
    '<path d="M6 19L19 21L29 14L39 28Q52 28 52 42H4Z" fill="#fff"/><path d="M5 34H52V43H4Z" fill="#ff7548"/><path d="M21 21L27 28M26 18L32 25"/>',
  bags: '<path d="M18 24V18A10 10 0 1 1 38 18V24" stroke-width="5"/><path d="M10 20H46L50 48H6Z" fill="#c3ff29"/><path d="M10 28Q28 37 46 28"/><rect x="24" y="28" width="8" height="8" fill="white"/>',
  accessories:
    '<path d="M5 13Q22 7 28 15Q40 8 51 13L47 29Q33 38 30 20H26Q22 39 9 29Z" fill="#ff7548"/><path d="M14 17L18 23M36 16L40 22" stroke="white"/><path d="M27 35Q28 42 35 43Q28 44 27 51Q26 44 19 43Q26 42 27 35Z" fill="#c3ff29"/>',
};
export const patch = (type) =>
  `<svg aria-hidden="true" viewBox="0 0 56 56" width="56" height="56" fill="none" stroke="#171717" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${cuts[type]}</svg>`;
