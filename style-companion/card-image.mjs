// 把客户的形象卡片画成一张图，存到手机里或发给朋友。全在本机画，不上传，也不用第三方库。
import { CARD_FIELDS, OCCASIONS } from './service-content.mjs';
import { lookColors } from './outfit-library.mjs';
import { renderOutfit } from './outfit-art.mjs';
import { isBlank } from './moderation.mjs';
import { esc } from './ui.mjs';
import { textOnColor } from './color-contrast.mjs';

const WIDTH = 1080;
const EDGE = 64;
// 单品绘图是横的，照片是竖的。
const DRAWN = { width: 1000, height: 770 };
const SERIF = '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", Georgia, serif';
const SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const INK = '#17201d';
const SOFT = '#5c6662';

// 跟各版 skin.css 的 .outfit-card 一致。问答版以第一套照片定底色，绘图默认粉色。
const silk = {
  paper: '#fff', ink: INK, soft: SOFT, accent: '#c9a96e', rule: '#d9dcd6', art: '#e9eae5',
  body: SANS, heading: SERIF, weight: 900, size: 76,
};
const magazine = {
  paper: '#f4f6f6', ink: '#151617', soft: '#4c5154', accent: '#741420', rule: '#4a4d50', art: '#ece4dc',
  body: SANS, heading: '"Dazi Song", "Songti SC", "Noto Serif CJK SC", serif', weight: 900, size: 86,
  panel: '#151617', panelInk: '#fff', panelSoft: '#b9bfc1',
};
const windowFont = '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
const window3d = {
  paper: '#fbfbf9', ink: '#17191c', soft: '#505459', accent: '#17191c', rule: '#cdcfd0', art: '#e1e3e4',
  body: windowFont, heading: windowFont, weight: 800, size: 76, clips: true,
};
const blocks = { daily: '#F6CE46', commute: '#A9CFE8', travel: '#8FD1B4', newyear: '#CB2F25' };
export function cardTheme(slug, card) {
  if (slug === 'magazine') return magazine;
  if (slug === 'window3d') return window3d;
  if (slug !== 'minimal') return silk;
  const occasion = card.looks[0]?.photo?.occasion;
  const ink = occasion === 'newyear' ? '#FFF6E4' : '#17150F';
  return {
    paper: blocks[occasion] || '#F3A9B6', ink, soft: ink, accent: ink, rule: ink, art: '#EFE8DF',
    body: '-apple-system, "PingFang SC", "HarmonyOS Sans SC", "Noto Sans SC", "Microsoft YaHei", sans-serif',
    heading: 'MinimalSans, MinimalFlow, "PingFang SC", "Noto Sans SC", sans-serif', weight: 800, size: 104,
  };
}

// 图上写什么。内容和网页上的卡片是同一份（brief.mjs 的 cardParts），这里只补上颜色和留长以后。
// 不碰客户填的身高、体重、年龄段，也不带订单号。
export function cardContent({ brief, sheet }, { title, conclusions, looks, rows }) {
  const filled = list => list.filter(([, text]) => !isBlank(text));
  const occasion = OCCASIONS.find(entry => entry.id === brief.occasion).label;
  return {
    kicker: (title.includes('形象卡片') ? '' : '形象卡片 · ') + occasion,
    title,
    verdict: filled(conclusions),
    looks: looks.map(({ tab, photo, look, note, label, lead, pieces, rows: own }) => ({
      tab, photo, look, badge: note, label: label ? CARD_FIELDS[0].label : '', lead,
      colors: (photo ? photo.colors : lookColors(look)).slice(0, 3),
      rows: filled(own.length ? own : [['这一套', lead === pieces ? '' : pieces]]),
    })),
    rows: filled([...rows, [CARD_FIELDS.find(field => field.id === 'hairNext').label, sheet.hairNext]]),
  };
}

// 一个组合表情由好几个字符拼成，要当成一个字。浏览器不支持就按单个字符。
const letters = text => Intl.Segmenter
  ? Array.from(new Intl.Segmenter('zh', { granularity: 'grapheme' }).segment(text), part => part.segment) : [...text];

// 放不下就换行，一个字都不丢。标点跟着前一个字走，英文、数字、“T 恤”和组合表情不从中间断开。
export function wrapText(text, width, measure) {
  const lines = [];
  for (const paragraph of String(text).trim().split(/\s*\n\s*/)) {
    const start = lines.length;
    let line = '';
    let end = 0;
    const ends = new Set(letters(paragraph).map(letter => end += letter.length));
    const pieces = paragraph.match(/[（「『“‘]*(?:[A-Za-z] \p{Script=Han}|[A-Za-z0-9]+(?:[.,:/-][A-Za-z0-9]+)*|\s+|.)[，。、；：！？）」』”’…%]*/gu) || [];
    let piece = '';
    end = 0;
    for (const next of pieces) {
      piece += next;
      if (!ends.has(end += next.length)) continue;
      for (const part of measure(piece) > width ? letters(piece) : [piece]) {
        if (line && measure((line + part).trimEnd()) > width) {
          lines.push(line.trimEnd());
          line = part.trimStart();
        } else line += part;
      }
      piece = '';
    }
    // 自填的长句只剩一两个字时，连同前面的几个汉字一起移下去。
    if (lines.length > start && letters(line).length <= 2) {
      const previous = lines.at(-1);
      const tail = previous.match(/(?:配\p{Script=Han}{2,4}|\p{Script=Han}{3})$/u);
      if (tail && tail.index >= 3 && !/[A-Za-z] $/.test(previous.slice(0, tail.index)) && measure(tail[0] + line) <= width) {
        lines[lines.length - 1] = previous.slice(0, tail.index);
        line = tail[0] + line;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

const inkOn = hex => {
  const [r, g, b] = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16));
  return .299 * r + .587 * g + .114 * b > 135 ? INK : '#fff';
};

// 先排好每样东西的位置，再一起画：高度跟着文字走。measure(文字, 字体) 返回宽度。
export function layoutCard(card, measure, theme = silk) {
  const ops = [];
  let { ink, soft } = theme;
  const leadStyle = theme === silk ? { weight: 600, leading: 1.4 }
    : { weight: theme.weight, family: theme.heading, leading: 1.4 };
  const put = (text, x, y, width, size, { weight = 400, color = ink, family = theme.body, leading = 1.5 } = {}) => {
    const font = weight + ' ' + size + 'px ' + family;
    for (const line of wrapText(text, width, part => measure(part, font))) {
      ops.push({ text: line, x, y: y + size * (leading / 2 + .36), font, color, width });
      y += size * leading;
    }
    return y;
  };
  const table = (rows, y, least = 224) => {
    const label = Math.max(least, ...rows.map(([name]) => measure(name, '400 36px ' + theme.body) + 32));
    for (const [name, text] of rows) {
      y = Math.max(put(name, EDGE, y, label - 16, 36, { color: soft, leading: 1.6 }),
        put(text, EDGE + label, y, WIDTH - EDGE * 2 - label, 40, { leading: 1.45 })) + 8;
    }
    return y;
  };
  const tall = card.looks.some(look => look.photo) ? 4 / 3 : DRAWN.height / DRAWN.width;
  const picture = (look, x, y, width) => {
    const height = Math.round(width * tall);
    ops.push({ look, x, y, width, height });
    const size = width > 700 ? 30 : 24;
    const font = '400 ' + size + 'px ' + theme.body;
    const wide = measure(look.badge, font) + size * 1.2;
    ops.push({ fill: 'rgba(255, 255, 255, .9)', x: x + width - wide - 16, y: y + height - size * 1.8 - 16, width: wide, height: size * 1.8 });
    ops.push({ text: look.badge, x: x + width - wide - 16 + size * .6, y: y + height - 16 - size * .56, font, color: INK, width: wide });
    const each = width / look.colors.length;
    look.colors.forEach(({ label, hex }, index) => {
      ops.push({ fill: hex, x: x + each * index, y: y + height, width: each + 1, height: 76 });
      const color = theme === silk ? inkOn(hex) : textOnColor(hex);
      put(label, x + each * index + 24, y + height + 14, each - 30, width > 700 ? 34 : 30, { color, leading: 1.4 });
    });
    return y + height + 76;
  };

  const top = theme.clips ? 112 : 56;
  ops.push({ fill: theme.accent, x: EDGE, y: top + 22, width: 48, height: theme === silk ? 4 : 8 });
  let y = put(card.kicker, EDGE + 68, top, WIDTH - EDGE * 2 - 68, 32, { color: theme === magazine ? theme.accent : soft });
  // 长标题在两件衣服之间换行，避免只剩一个字掉到第二行。
  const title = theme !== silk && measure(card.title, headingFont(theme)) > WIDTH - EDGE * 2
    ? card.title.replace('配', '\n配') : card.title;
  y = put(title, EDGE, y + 8, WIDTH - EDGE * 2, theme.size, { weight: theme.weight, family: theme.heading, leading: 1.25 }) + 16;
  if (card.verdict.length) y = table(card.verdict, y, 250) + 12;

  // 杂志版的图和说明共用一整块黑底，两套并排时中间也留黑。
  if (theme.panel) {
    ink = theme.panelInk;
    soft = theme.panelSoft;
    ops.push({ fill: theme.panel, x: 0, y, width: WIDTH });
    if (!card.looks.length) y += 32;
  }

  let { rows } = card;
  if (card.looks.length === 2) {
    const gap = 12;
    const width = (WIDTH - gap) / 2;
    y = Math.max(...card.looks.map((look, index) => {
      const x = index * (width + gap);
      const left = x + (index ? 28 : EDGE);
      const room = width - EDGE - 28;
      let down = put(look.tab, left, picture(look, x, y, width) + 24, room, 34, { weight: 600 }) + 6;
      const say = (name, text, size, style) => put(text, left, name ? put(name, left, down, room, 30, { color: soft }) : down, room, size, style) + 10;
      down = say(look.label, look.lead, 42, leadStyle);
      for (const [name, text] of look.rows) down = say(name, text, 36);
      return down;
    })) + 20;
    if (rows.length) {
      ops.push({ fill: theme.rule, x: EDGE, y, width: WIDTH - EDGE * 2, height: 2 });
      y += 24;
    }
  } else {
    // 有图，图下写这一套自己的话；没有图，就把第一行放大。
    const [look] = card.looks;
    if (look) y = picture(look, 0, y, WIDTH) + 32;
    const [label, lead] = look ? [look.label, look.lead] : rows[0] || ['', ''];
    rows = look ? [...look.rows, ...rows] : rows.slice(1);
    if (label) y = put(label, EDGE, y, WIDTH - EDGE * 2, 34, { color: soft });
    y = put(lead, EDGE, y, WIDTH - EDGE * 2, 56, leadStyle) + 20;
  }
  y = table(rows, y) + 24;
  y = put('搭伴 · 广州商场陪逛（演示）', EDGE, y, WIDTH - EDGE * 2, 30, { color: soft }) + 44;
  return { width: WIDTH, height: Math.ceil(y), ops };
}

const human = message => Object.assign(new Error(message), { human: true });

// 同一张图只取一次，备好的留着给保存用。没取到的不留，下次再取。
const pictures = new Map();
export function loadPicture({ photo, look }) {
  // 没有照片的用单品绘图。写明宽高，有的浏览器才画得出来。
  const src = photo ? photo.src : 'data:image/svg+xml,' + encodeURIComponent(renderOutfit(look).replace('<svg ', '<svg width="' + DRAWN.width + '" height="' + DRAWN.height + '" '));
  if (!pictures.has(src)) pictures.set(src, new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => {
      pictures.delete(src);
      reject(human('照片没加载出来，看看网络，再点一次。'));
    };
    image.src = src;
  }));
  return pictures.get(src);
}

// 卡片一出现在屏幕上就把每套的图备好，之后断网也能存。
function prepare(sheet, looks) {
  if (!globalThis.IntersectionObserver) return;
  const watch = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    watch.disconnect();
    // 这时没取到先不说，点保存时会再取一次。
    for (const look of looks) loadPicture(look).catch(() => {});
  });
  watch.observe(sheet);
}

function drawClips(pen) {
  pen.fillStyle = '#1c1d20';
  pen.fillRect(0, 0, WIDTH, 52);
  const rail = pen.createLinearGradient(0, 14, 0, 26);
  for (const [at, color] of [[0, '#929497'], [.22, '#fafafa'], [.45, '#86888a'], [.77, '#242629'], [1, '#afb0b1']]) rail.addColorStop(at, color);
  pen.fillStyle = rail;
  pen.fillRect(0, 14, WIDTH, 12);
  for (const x of [WIDTH * .2, WIDTH * .8]) {
    const clip = pen.createLinearGradient(x - 14, 0, x + 14, 0);
    for (const [at, color] of [[0, '#707476'], [.3, '#f8f8f8'], [.64, '#878a8e'], [1, '#dadbdb']]) clip.addColorStop(at, color);
    pen.fillStyle = clip;
    pen.fillRect(x - 14, 18, 28, 62);
  }
}

const headingFont = theme => theme.weight + ' ' + theme.size + 'px ' + theme.heading;

async function loadCardFont(theme, card) {
  if (theme === silk || !document.fonts) return;
  // 按实际文字加载页面上的字体子集，没覆盖的字和加载失败的字体由系统回落。
  const text = [card.title, ...card.looks.map(look => look.lead), card.rows[0]?.[1]].join('');
  try {
    await document.fonts.load(headingFont(theme), text);
  } catch { /* 字体加载失败也能存图。 */ }
  await document.fonts.ready;
}

export async function drawCard(card) {
  const theme = cardTheme(document.documentElement.dataset.skin, card);
  const [images] = await Promise.all([Promise.all(card.looks.map(loadPicture)), loadCardFont(theme, card)]);
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  const { width, height, ops } = layoutCard(card, (text, font) => {
    pen.font = font;
    return pen.measureText(text).width;
  }, theme);
  canvas.width = width;
  canvas.height = height;
  pen.fillStyle = theme.paper;
  pen.fillRect(0, 0, width, height);
  if (theme.clips) drawClips(pen);
  for (const op of ops) {
    if (op.look) {
      pen.fillStyle = theme.art;
      pen.fillRect(op.x, op.y, op.width, op.height);
      const height = op.look.photo ? op.height : op.width * DRAWN.height / DRAWN.width;
      pen.drawImage(images[card.looks.indexOf(op.look)], op.x, op.y + (op.height - height) / 2, op.width, height);
    } else {
      pen.fillStyle = op.fill || op.color;
      if (op.fill) pen.fillRect(op.x, op.y, op.width, op.height ?? height - op.y);
      else {
        pen.font = op.font;
        pen.fillText(op.text, op.x, op.y);
      }
    }
  }
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  // 手机内存紧，画完就放掉。
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('empty image');
  return blob;
}

// 手机先用系统分享，里面能存到相册；电脑，或分享用不了，就下载。返回要告诉客户的话。
export async function deliver(blob, name, { nav = navigator, touch = matchMedia('(pointer: coarse)').matches, download = saveFile } = {}) {
  if (touch) {
    try {
      const files = [new File([blob], name, { type: 'image/png' })];
      if (nav.canShare?.({ files })) {
        await nav.share({ files });
        return '';
      }
    } catch (error) {
      // 自己关掉分享框，不算出错。
      if (error.name === 'AbortError') return '';
    }
  }
  download(blob, name);
  return '图片开始下载了，在浏览器的“下载”里找。';
}

function saveFile(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

const cards = new Map();

export function saveCardMarkup(order, parts) {
  cards.set(String(order.id), cardContent(order, parts));
  return '<div class="save-card" data-save-card="' + esc(order.id) + '"><button type="button" class="quiet">保存成图片</button><span role="status"></span></div>';
}

export function bindSaveCard(element, draw = drawCard, send = deliver) {
  const box = element.querySelector('[data-save-card]');
  if (!box) return;
  const button = box.querySelector('button');
  const status = box.querySelector('[role="status"]');
  const id = box.dataset.saveCard;
  // 页面会因为别的操作重画，所以看这一单的卡片还在不在，不看按钮是不是原来那个。
  const showing = () => [...document.querySelectorAll('[data-save-card]')].some(other => other.dataset.saveCard === id);
  prepare(element.querySelector('.image-sheet'), cards.get(id).looks);
  let busy = false;
  // 不用 disabled：键盘焦点要留在按钮上。
  button.onclick = async () => {
    if (busy) return;
    busy = true;
    button.textContent = '正在画图…';
    status.textContent = '';
    try {
      const blob = await draw(cards.get(id));
      if (showing()) status.textContent = await send(blob, '形象卡片.png');
    } catch (error) {
      status.textContent = error.human ? error.message : '图片没存成。再点一次试试，还不行就直接截图。';
    }
    busy = false;
    button.textContent = '保存成图片';
  };
}
