// 相对预约入口 index.html。与首屏脚本的白名单及样式路径一起由测试核对。
function skin(slug, name, anchor, themeColor) {
  const dir = 'styles/' + slug + '/';
  return { slug, name, anchor, themeColor, home: dir + 'index.html', css: dir + 'skin.css?v=5' };
}

// 橱窗沿用各搭配师在首页的陈列。其他皮肤和新入驻的搭配师仍使用共用图库。
function display(id, title, description) {
  return [{ src: 'styles/window3d/displays/' + id + '.webp', width: 640, height: 716,
    alt: description, caption: title + '\nAI 示意图' }];
}
const displays = {
  s1: display('s1', '灰西装配直筒裤', '灰西装配深色直筒裤和公文包'),
  s2: display('s2', '橙色外套配双肩包', '橙色外套配双肩包和运动鞋'),
  s3: display('s3', '皮夹克配浅色裙子', '皮夹克配浅色裙子和弯月包'),
  s4: display('s4', '双色针织开衫', '红色和棕色针织开衫'),
  s5: display('s5', '直筒裤配运动鞋', '卡其色直筒裤配运动鞋'),
  s6: display('s6', '防风衣配吊坠项链', '蓝绿色防风衣配吊坠项链'),
  s7: display('s7', '开衫配乐福鞋', '针织开衫配直筒裤和乐福鞋'),
  s8: display('s8', '防风衣配阔腿裤', '绿色防风衣配阔腿裤和运动鞋'),
};

export const SKINS = [
  skin('magazine', '静奢杂志', '#who', '#cbd2d4'),
  {
    ...skin('window3d', '光影橱窗', '#stylists', '#111214'), photos: displays,
    planText: {
      focus: '试一两件衣服。鞋包可以另选。',
      full: '配好衣服和鞋包。发型和配饰也给建议。',
      image: '找适合你的颜色和版型，卡片里给两套搭配。',
    },
    planNote: '按小时收服务费。衣服另付，试完也可以不买。',
    bookingNote: '演示不扣款。订单只存在浏览器里。想试接单，把页面顶部的体验角色切到「搭配师」。',
  },
  skin('minimal', '极简问答', '#who', '#F3A9B6'),
];

export const getSkin = slug => SKINS.find(entry => entry.slug === slug);
