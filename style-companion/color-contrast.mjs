// 网页色块按 sRGB 相对亮度选择黑白字，使较高的一组对比度至少达到 4.5:1。
// https://www.w3.org/WAI/WCAG21/Techniques/general/G18
export function textOnColor(hex) {
  const linear = [1, 3, 5].map(offset => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const light = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  return (light + 0.05) / 0.05 >= 1.05 / (light + 0.05) ? '#000000' : '#ffffff';
}
