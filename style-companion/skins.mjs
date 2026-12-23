// 相对预约入口 index.html。与首屏脚本的白名单及样式路径一起由测试核对。
function skin(slug, name, anchor, themeColor) {
  const dir = 'styles/' + slug + '/';
  return { slug, name, anchor, themeColor, home: dir + 'index.html', css: dir + 'skin.css?v=5' };
}

export const SKINS = [
  skin('magazine', '静奢杂志', '#who', '#cbd2d4'),
  skin('window3d', '光影橱窗', '#stylists', '#111214'),
  skin('minimal', '极简问答', '#who', '#F3A9B6'),
];

export const getSkin = slug => SKINS.find(entry => entry.slug === slug);
