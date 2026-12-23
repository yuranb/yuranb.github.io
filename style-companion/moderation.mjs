import { BLOCKED_WORDS } from './blocked-words.mjs';

// 只有空白或看不见的字符，等于没填。只用来判断，不改原文。
export const isBlank = value => !String(value ?? '').replace(/[\s\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu, '');

const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu, '');

export function moderate(value = '') {
  const original = String(value).trim();
  const text = normalize(original);
  const compact = text.replace(/[\s\p{P}\p{S}]/gu, '');
  for (const word of BLOCKED_WORDS) {
    let index = compact.indexOf(word);
    while (index !== -1) {
      const before = compact.slice(0, index);
      const after = compact.slice(index + word.length);
      const excluded = (word === '色情' && after.startsWith('侣'))
        || (word === '做爱' && /^(?:豆|马仕|心|用|美|好)/.test(after))
        || (word === '开房' && after.startsWith('车'))
        || (word === '性服务' && /(?:一次|弹)$/.test(before))
        || (word === '包养' && (after.startsWith('护') || /^眼(?!前)/.test(after)))
        || (['特殊服务', '上门服务'].includes(word) && /(?:没有|不需要|不要)$/.test(before));
      if (!excluded) throw new Error('内容含违禁服务词，请仅填写正规的陪逛与穿搭需求。');
      index = compact.indexOf(word, index + word.length);
    }
  }

  checkContact(original);
  if (text.length > 500) throw new Error('文字最多 500 字。');
  return original;
}

export function checkContact(value) {
  const text = normalize(value);
  // 号码识别只跨常见电话分隔符，不删除顿号或逗号拼接预算数字。
  const numerals = '零一二三四五六七八九';
  const digits = text.replace(/[零〇一二两三四五六七八九o幺壹贰叁肆伍陆柒捌玖]/g, character =>
    character === '〇' || character === 'o' ? '0' : character === '两' ? '2' : character === '幺' ? '1' : '壹贰叁肆伍陆柒捌玖'.includes(character) ? String('壹贰叁肆伍陆柒捌玖'.indexOf(character) + 1) : String(numerals.indexOf(character)));
  const mobile = /(?<!\d)(?:\+?86[ ()-]*)?1[3-9](?:[\s().-]*\d){9}(?!\d)/;
  // 按完整数字串判定，保留各段形状，避免把多档预算拼成手机号。
  const commaMobile = [...digits.matchAll(/\d+(?:\s*,\s*\d+)+/g)].some(([value]) => {
    const groups = value.split(/\s*,\s*/);
    const number = groups.join('');
    const prices = groups.every(group => /^[1-9]\d{2,4}$/.test(group));
    return /^1[3-9]\d{9}$/.test(number) && (/^\d{3}\s*,\s*\d{4}\s*,\s*\d{4}$/.test(value) || !prices);
  });
  const landline = /(?<!\d)0\d{2,3}[ ()-]*\d{7,8}(?!\d)/;
  const marker = '(?:微信|薇信|威信|微[ _.-]*信|v[ _.-]*x|w[ _.-]*x|薇|wechat|weixin|扣扣|qq|q(?=\\s*[:：])|telegram|whatsapp|电话|加\\s*个?\\s*v|小红书(?:号|同名)?|抖音|(?<![a-z-])line\\b|邮箱)';
  const account = new RegExp(marker + '[\\s号号码是搜:@：,，]{0,8}(?:id[ :：]*)?(?:[a-z][a-z0-9_#.-]{2,}|[0-9]{5,})', 'i');
  const explicitContact = /(?:加我|联系我).{0,8}(?:微信|电话|薇信|扣扣)|(?:微信|电话).{0,8}(?:加我|联系)/;
  const link = /https?:|www\.|[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
  if (mobile.test(digits) || commaMobile || landline.test(digits) || account.test(text) || explicitContact.test(text) || link.test(text)) {
    throw new Error('请勿填写手机号、微信号或其他联系方式。');
  }
  const localAddress = /(?:我家(?:在|地址)|我住|住在|地址是)[^,，。；！？\n]{0,50}(?:(?:路|街|巷|弄)\s*\d{1,6}号|\d{1,6}(?:栋|幢|号楼|楼|单元|室))/;
  // 跨逗号仍识别门牌、楼栋和房间；单独楼层可用于商场集合。
  const continuedAddress = /(?:我家(?:在|地址)|我住|住在|地址是)[^。；！？\n]{0,50}(?:(?:路|街|巷|弄)\s*\d{1,6}号|\d{1,6}(?:栋|幢|号楼|单元|室))/;
  if (localAddress.test(digits) || continuedAddress.test(digits)) {
    throw new Error('请勿填写私人住址；见面地点只能选择公共商场。');
  }
}
