export const SLUGS = Object.freeze([
  'magazine', 'lingnan', 'street', 'window3d',
  'journal', 'concierge', 'minimal', 'hkposter',
]);
export const COMPLETE_SLUGS = Object.freeze(['window3d', 'magazine', 'minimal']);
export const STORAGE_KEY = 'style-companion-style-favorites-v1';
const ALLOWED = new Set(['silk', ...SLUGS]);
export const SILK = Object.freeze({
  slug: 'silk', number: 0, name: '丝绸版', tagline: '打开对照一下你熟悉的感觉。',
  color: '#eae4da', ink: '#35352f', href: '../?style=silk',
});

export function safeColor(value, fallback = '#eeeee8') {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

// Preview text stays readable even when a valid ink color has little contrast.
export function previewInk(color, ink) {
  const luminance = hex => {
    const channels = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255)
      .map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const background = luminance(safeColor(color));
  const foreground = luminance(safeColor(ink, '#242421'));
  const contrast = (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05);
  return contrast >= 4.5 ? safeColor(ink, '#242421') : background > .179 ? '#000000' : '#ffffff';
}

export function normalizeStyle(data, slug) {
  if (!SLUGS.includes(slug) || !data || typeof data !== 'object' || data.slug !== slug) return null;
  if (!['name', 'tagline'].every(key => typeof data[key] === 'string' && data[key].trim())) return null;
  const mood = typeof data.mood === 'string' ? data.mood
    : Array.isArray(data.mood) ? data.mood.filter(value => typeof value === 'string').join(' · ') : '';
  return {
    slug, number: SLUGS.indexOf(slug) + 1, name: data.name, tagline: data.tagline, mood,
    color: safeColor(data.color), ink: safeColor(data.ink, '#242421'), href: `./${slug}/`,
  };
}

export async function loadStyles(fetcher = globalThis.fetch) {
  const styles = await Promise.all(SLUGS.map(async slug => {
    try {
      const response = await fetcher(`./${slug}/style.json`);
      if (!response.ok) return null;
      return normalizeStyle(await response.json(), slug);
    } catch { return null; }
  }));
  return styles.filter(Boolean);
}

export function parseFavorites(raw) {
  try {
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter(slug => ALLOWED.has(slug)) : []);
  } catch { return new Set(); }
}

export function selectedStyles(styles, favorites) {
  return styles.filter(style => favorites.has(style.slug)).sort((a, b) => a.number - b.number);
}

export function selectionText(styles, favorites) {
  const names = selectedStyles(styles, favorites).map(style => `${style.number} 号 ${style.name}`);
  return names.length ? `我喜欢：${names.join('、')}` : '';
}

function element(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createCard(doc, style, favorites, onToggle) {
  const card = element(doc, 'article', 'style-card');
  card.dataset.slug = style.slug;
  const status = style.slug === 'window3d' ? '正式版' : '备选';
  const complete = COMPLETE_SLUGS.includes(style.slug);
  if (complete) card.className += ' complete-card';
  const preview = element(doc, 'div', 'preview');
  preview.setAttribute('role', 'img');
  preview.setAttribute('aria-label', complete ? `${style.name}：390 像素手机首屏和形象卡片实拍` : `${style.name}风格预览`);
  preview.style.setProperty('--preview-color', safeColor(style.color));
  preview.style.setProperty('--preview-ink', previewInk(style.color, style.ink));
  const fallback = element(doc, 'div', 'preview-fallback');
  fallback.setAttribute('aria-hidden', 'true');
  fallback.append(element(doc, 'span', 'preview-fallback-name', style.name),
    element(doc, 'span', 'preview-fallback-note', status));
  preview.append(fallback);
  const image = element(doc, 'img');
  image.alt = '';
  image.width = 960;
  image.height = complete ? 1120 : 600;
  image.loading = complete ? 'eager' : 'lazy';
  image.decoding = 'async';
  image.style.opacity = '0';
  image.addEventListener('load', () => { image.hidden = false; image.style.opacity = '1'; });
  image.addEventListener('error', () => { image.hidden = true; });
  image.src = `./previews/${style.slug}${complete ? '-complete' : ''}.webp`;
  preview.append(image);
  const body = element(doc, 'div', 'card-body');
  const heading = element(doc, 'div', 'card-heading');
  const number = element(doc, 'span', 'card-number', String(style.number));
  number.setAttribute('aria-label', `${style.number} 号`);
  const titleGroup = element(doc, 'div');
  const title = element(doc, 'h3', 'card-title', style.name);
  title.id = `style-${style.slug}`;
  card.setAttribute('aria-labelledby', title.id);
  titleGroup.append(title);
  if (style.mood) titleGroup.append(element(doc, 'p', 'card-mood', style.mood));
  heading.append(number, titleGroup);
  const actions = element(doc, 'div', 'card-actions');
  const open = element(doc, 'a', 'button', complete ? '打开完整版 ↗' : '打开首页 ↗');
  open.href = style.href;
  open.target = '_blank';
  open.rel = 'noopener';
  open.setAttribute('aria-label', `打开 ${style.number} 号 ${style.name}（新标签页）`);
  const favorite = element(doc, 'button', 'button favorite');
  favorite.type = 'button';
  favorite.setAttribute('aria-label', `喜欢 ${style.number} 号 ${style.name}`);
  const updateFavorite = () => {
    const selected = favorites.has(style.slug);
    favorite.setAttribute('aria-pressed', String(selected));
    favorite.textContent = selected ? '♥ 已喜欢' : '♡ 喜欢';
  };
  updateFavorite();
  favorite.addEventListener('click', () => { onToggle(style.slug); updateFavorite(); });
  actions.append(open, favorite);
  const scope = complete ? ' · 完整版' : style.number === 0 ? '' : ' · 只做了首页';
  body.append(element(doc, 'p', 'card-status', status + scope));
  body.append(heading, element(doc, 'p', 'card-tagline', style.tagline), actions);
  card.append(preview, body);
  return card;
}

export async function init(doc = document, win = window) {
  const summary = doc.getElementById('selection-summary');
  const copy = doc.getElementById('copy-selection');
  const status = doc.getElementById('copy-status');
  const manual = doc.getElementById('manual-copy');
  const copyText = doc.getElementById('copy-text');
  const localNote = doc.getElementById('local-note');
  let favorites;
  try { favorites = parseFavorites(win.localStorage.getItem(STORAGE_KEY)); }
  catch {
    favorites = new Set();
    localNote.textContent = '当前浏览器无法保存，喜欢仅在本次浏览中保留。';
  }
  let styles = [SILK];
  let revision = 0;
  const refresh = () => {
    revision++;
    const selected = selectedStyles(styles, favorites);
    summary.textContent = selected.length ? `已选：${selected.map(style => `${style.number} 号`).join('、')}` : '还没选好，慢慢看。';
    copy.disabled = !selected.length;
    status.textContent = '';
    manual.hidden = true;
    copyText.value = '';
  };
  const toggle = slug => {
    if (favorites.has(slug)) favorites.delete(slug);
    else favorites.add(slug);
    try { win.localStorage.setItem(STORAGE_KEY, JSON.stringify([...favorites])); }
    catch { localNote.textContent = '当前浏览器无法保存，喜欢仅在本次浏览中保留。'; }
    refresh();
  };
  doc.getElementById('comparison-card').replaceChildren(createCard(doc, SILK, favorites, toggle));
  refresh();
  copy.addEventListener('click', async () => {
    const text = selectionText(styles, favorites);
    if (!text) return;
    const copiedRevision = revision;
    try {
      await win.navigator.clipboard.writeText(text);
      if (copiedRevision === revision) {
        manual.hidden = true;
        status.textContent = '已复制，可以发给朋友了。';
      }
    } catch {
      if (copiedRevision !== revision) return;
      copyText.value = text;
      manual.hidden = false;
      status.textContent = '未能自动复制，请手动复制下方文字。';
      copyText.focus();
      copyText.select();
    }
  });
  const loaded = await loadStyles(win.fetch.bind(win));
  styles = [...loaded, SILK];
  const featured = COMPLETE_SLUGS.map(slug => loaded.find(style => style.slug === slug)).filter(Boolean);
  doc.getElementById('style-grid').replaceChildren(...featured.map(style => createCard(doc, style, favorites, toggle)));
  doc.getElementById('other-grid').replaceChildren(...loaded.filter(style => !COMPLETE_SLUGS.includes(style.slug)).map(style => createCard(doc, style, favorites, toggle)));
  const loadStatus = doc.getElementById('load-status');
  loadStatus.hidden = loaded.length > 0;
  loadStatus.textContent = loaded.length ? '' : '风格提案陆续准备中，先看看下方的 0 号丝绸版。';
  refresh();
  return { styles, favorites };
}

if (typeof document !== 'undefined') void init();
