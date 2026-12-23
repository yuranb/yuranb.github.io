// 把客户的形象卡片画成一张图，存到手机里或发给朋友。全在本机画，不上传，也不用第三方库。
import { CARD_FIELDS, IMAGE_FIELDS, OCCASIONS, SECOND_SUMMARY } from './service-content.mjs';
import { lookColors, lookItems } from './outfit-library.mjs';
import { renderOutfit } from './outfit-art.mjs';
import { isBlank } from './moderation.mjs';
import { esc } from './ui.mjs';

const WIDTH = 1080;
const EDGE = 64;
// 单品绘图是横的，照片是竖的。
const DRAWN = { width: 1000, height: 770 };
const SERIF = '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", "SimSun", Georgia, serif';
const SANS = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif';
const INK = '#17201d';
const SOFT = '#5c6662';

// 图上写什么。只挑卡片里的内容，不碰客户填的身高、体重、年龄段，也不带订单号。
export function cardContent({ brief, sheet }, photoOf, plan) {
  const place = id => OCCASIONS.find(entry => entry.id === id).label;
  const row = id => [CARD_FIELDS.find(field => field.id === id).label, sheet[id]];
  const filled = rows => rows.filter(([, text]) => !isBlank(text));
  const looks = [[sheet.look, sheet.summary], [plan?.secondLook, plan?.secondSummary]].flatMap(([look, why], index) => {
    if (!look) return [];
    const photo = photoOf(look);
    const where = index ? photo && place(photo.occasion) : place(brief.occasion);
    return [{
      photo, look, why: isBlank(why) ? '' : why,
      tab: [index ? '第二套' : '第一套', where].filter(Boolean).join(' · '),
      badge: photo ? 'AI 示意图' : '绘图示意 · 近似款式',
      colors: (photo ? photo.colors : lookColors(look)).slice(0, 3),
      rows: index ? [['这一套', (photo ? photo.items : lookItems(look).map(item => item.text)).join('、')]] : filled([row('extras')]),
    }];
  });
  const pair = looks.length === 2;
  const name = brief.occasion === 'other' ? '这次' : place(brief.occasion);
  return {
    kicker: '形象卡片 · ' + place(brief.occasion),
    title: pair ? '给你的两套搭配' : looks[0]?.photo?.title || name + '穿搭',
    verdict: filled(IMAGE_FIELDS.map(field => [field.label, plan?.[field.id]])),
    looks,
    why: pair ? '' : sheet.summary,
    rows: filled([...(pair ? [] : [row('extras'), [SECOND_SUMMARY.label, plan?.secondSummary]]), row('hairNow'), row('hairNext')]),
  };
}

// 放不下就换行，一个字都不丢。标点跟着前一个字走，英文、数字和“T 恤”不从中间断开。
export function wrapText(text, width, measure) {
  const lines = [];
  for (const paragraph of String(text).trim().split(/\s*\n\s*/)) {
    let line = '';
    const pieces = paragraph.match(/[（「『“‘]*(?:[A-Za-z] \p{Script=Han}|[A-Za-z0-9]+(?:[.,:/-][A-Za-z0-9]+)*|\s+|.)[，。、；：！？）」』”’…%]*/gu) || [];
    for (const piece of pieces) {
      for (const part of measure(piece) > width ? piece : [piece]) {
        if (line && measure((line + part).trimEnd()) > width) {
          lines.push(line.trimEnd());
          line = part.trimStart();
        } else line += part;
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
export function layoutCard(card, measure) {
  const ops = [];
  const put = (text, x, y, width, size, { weight = 400, color = INK, family = SANS, leading = 1.5 } = {}) => {
    const font = weight + ' ' + size + 'px ' + family;
    for (const line of wrapText(text, width, part => measure(part, font))) {
      ops.push({ text: line, x, y: y + size * (leading / 2 + .36), font, color, width });
      y += size * leading;
    }
    return y;
  };
  const table = (rows, y, label = 224) => {
    for (const [name, text] of rows) {
      put(name, EDGE, y, label, 36, { color: SOFT, leading: 1.6 });
      y = put(text, EDGE + label, y, WIDTH - EDGE * 2 - label, 40, { leading: 1.45 }) + 8;
    }
    return y;
  };
  const tall = card.looks.some(look => look.photo) ? 4 / 3 : DRAWN.height / DRAWN.width;
  const picture = (look, x, y, width) => {
    const height = Math.round(width * tall);
    ops.push({ look, x, y, width, height });
    const size = width > 700 ? 30 : 24;
    const font = '400 ' + size + 'px ' + SANS;
    const wide = measure(look.badge, font) + size * 1.2;
    ops.push({ fill: 'rgba(255, 255, 255, .9)', x: x + width - wide - 16, y: y + height - size * 1.8 - 16, width: wide, height: size * 1.8 });
    ops.push({ text: look.badge, x: x + width - wide - 16 + size * .6, y: y + height - 16 - size * .56, font, color: INK, width: wide });
    const each = width / look.colors.length;
    look.colors.forEach(({ label, hex }, index) => {
      ops.push({ fill: hex, x: x + each * index, y: y + height, width: each + 1, height: 76 });
      put(label, x + each * index + 24, y + height + 14, each - 30, width > 700 ? 34 : 30, { color: inkOn(hex), leading: 1.4 });
    });
    return y + height + 76;
  };

  ops.push({ fill: '#c9a96e', x: EDGE, y: 78, width: 48, height: 4 });
  let y = put(card.kicker, EDGE + 68, 56, WIDTH - EDGE * 2 - 68, 32, { color: SOFT });
  y = put(card.title, EDGE, y + 8, WIDTH - EDGE * 2, 76, { weight: 900, family: SERIF, leading: 1.25 }) + 16;
  if (card.verdict.length) y = table(card.verdict, y, 250) + 12;

  if (card.looks.length === 2) {
    const gap = 12;
    const width = (WIDTH - gap) / 2;
    y = Math.max(...card.looks.map((look, index) => {
      const x = index * (width + gap);
      const left = x + (index ? 28 : EDGE);
      const room = width - EDGE - 28;
      let down = put(look.tab, left, picture(look, x, y, width) + 24, room, 34, { weight: 600 }) + 6;
      const say = (name, text, size, style) => put(text, left, put(name, left, down, room, 30, { color: SOFT }), room, size, style) + 10;
      if (look.why) down = say(CARD_FIELDS[0].label, look.why, 42, { weight: 600, leading: 1.4 });
      for (const [name, text] of look.rows) down = say(name, text, 36);
      return down;
    })) + 20;
    if (card.rows.length) {
      ops.push({ fill: '#d9dcd6', x: EDGE, y, width: WIDTH - EDGE * 2, height: 2 });
      y += 24;
    }
  } else {
    if (card.looks.length) y = picture(card.looks[0], 0, y, WIDTH) + 32;
    y = put(CARD_FIELDS[0].label, EDGE, y, WIDTH - EDGE * 2, 34, { color: SOFT });
    y = put(card.why, EDGE, y, WIDTH - EDGE * 2, 56, { weight: 600, leading: 1.4 }) + 20;
  }
  y = table(card.rows, y) + 24;
  y = put('搭伴 · 广州商场陪逛（演示）', EDGE, y, WIDTH - EDGE * 2, 30, { color: SOFT }) + 44;
  return { width: WIDTH, height: Math.ceil(y), ops };
}

const human = message => Object.assign(new Error(message), { human: true });

function loadPicture({ photo, look }) {
  // 没有照片的用单品绘图。写明宽高，有的浏览器才画得出来。
  const src = photo ? photo.src : 'data:image/svg+xml,' + encodeURIComponent(renderOutfit(look).replace('<svg ', '<svg width="' + DRAWN.width + '" height="' + DRAWN.height + '" '));
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(human('照片没加载出来，看看网络，再点一次。'));
    image.src = src;
  });
}

export async function drawCard(card) {
  const pictures = await Promise.all(card.looks.map(loadPicture));
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  const { width, height, ops } = layoutCard(card, (text, font) => {
    pen.font = font;
    return pen.measureText(text).width;
  });
  canvas.width = width;
  canvas.height = height;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, width, height);
  for (const op of ops) {
    if (op.look) {
      pen.fillStyle = '#e9eae5';
      pen.fillRect(op.x, op.y, op.width, op.height);
      const height = op.look.photo ? op.height : op.width * DRAWN.height / DRAWN.width;
      pen.drawImage(pictures[card.looks.indexOf(op.look)], op.x, op.y + (op.height - height) / 2, op.width, height);
    } else {
      pen.fillStyle = op.fill || op.color;
      if (op.fill) pen.fillRect(op.x, op.y, op.width, op.height);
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
  const file = new File([blob], name, { type: 'image/png' });
  if (touch && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] });
      return '';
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

export function saveCardMarkup(order, photoOf, plan) {
  cards.set(String(order.id), cardContent(order, photoOf, plan));
  return '<div class="save-card" data-save-card="' + esc(order.id) + '"><button type="button" class="quiet">保存成图片</button><span role="status"></span></div>';
}

export function bindSaveCard(element, draw = drawCard, send = deliver) {
  const box = element.querySelector('[data-save-card]');
  if (!box) return;
  const button = box.querySelector('button');
  const status = box.querySelector('[role="status"]');
  let busy = false;
  // 不用 disabled：键盘焦点要留在按钮上。
  button.onclick = async () => {
    if (busy) return;
    busy = true;
    button.textContent = '正在画图…';
    status.textContent = '';
    try {
      status.textContent = await send(await draw(cards.get(box.dataset.saveCard)), '形象卡片.png');
    } catch (error) {
      status.textContent = error.human ? error.message : '图片没存成。再点一次试试，还不行就直接截图。';
    }
    busy = false;
    button.textContent = '保存成图片';
  };
}
