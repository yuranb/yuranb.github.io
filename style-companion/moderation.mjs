import { BLOCKED_WORDS } from './blocked-words.mjs';

export function moderate(value = '') {
  const original = String(value).trim();
  const text = original.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '');
  const compact = text.replace(/[\s\p{P}\p{S}]/gu, '')
    .replace(/(?:[红黑白蓝绿黄紫粉橙灰棕米]色|同色)情侣/g, '情侣配色')
    .replace(/(?:背包|包包|手包|皮包)养护/g, '箱包护理');
  if (BLOCKED_WORDS.some(word => compact.includes(word))) {
    throw new Error('内容含违禁服务词，请仅填写正规的陪逛与穿搭需求。');
  }

  // 号码识别只跨常见电话分隔符，不删除顿号或逗号拼接预算数字。
  const numerals = '零一二三四五六七八九';
  const digits = text.replace(/[零〇一二两三四五六七八九o]/g, character =>
    character === '〇' || character === 'o' ? '0' : character === '两' ? '2' : String(numerals.indexOf(character)));
  const mobile = /(?<!\d)(?:\+?86[ ()-]*)?1[3-9](?:[\s().-]*\d){9}(?!\d)/;
  const landline = /(?<!\d)0\d{2,3}[ ()-]*\d{7,8}(?!\d)/;
  const marker = '(?:微信|薇信|威信|微[ _.-]*信|v[ _.-]*x|wx|wechat|weixin|扣扣|qq|q(?=\\s*[:：])|telegram|whatsapp|电话|加\\s*v)';
  const account = new RegExp(marker + '\\s*[:：]?\\s*(?:[a-z][a-z0-9_-]{2,}|[0-9]{5,})', 'i');
  const explicitContact = /(?:加我|联系我|联系).{0,8}(?:微信|电话|薇信|扣扣)|(?:微信|电话).{0,8}(?:加我|联系)/;
  const link = /https?:|www\.|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  if (mobile.test(digits) || landline.test(digits) || account.test(text) || explicitContact.test(text) || link.test(text)) {
    throw new Error('请勿填写手机号、微信号或其他联系方式。');
  }
  if (/(?:我家|住在)[^，。；！？\n]{0,50}(?:(?:路|街|巷|弄)\s*\d{1,6}号|\d{1,6}(?:栋|幢|号楼|楼|单元|室))/.test(digits)) {
    throw new Error('请勿填写私人住址；见面地点只能选择公共商场。');
  }
  if (text.length > 500) throw new Error('文字最多 500 字。');
  return original;
}
