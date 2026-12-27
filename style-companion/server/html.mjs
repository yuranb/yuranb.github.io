// 服务器版直接用静态版的两个网页，只换入口脚本和几句说明。原句对不上就启动失败，不会悄悄漏换。
const DEMO = '演示版 · 不收款 · 人物均为虚构，请填虚构信息';
const ENTRANCE = (home = '') => '<a href="' + home + '#desk">搭配师登录</a><a href="' + home + '#admin">管理员登录</a>';

const edits = {
  'index.html': [
    [/<div class="demo">.*?<\/div>/, '<div class="demo">' + DEMO + '</div>'],
    [/\s*<label class="role">[\s\S]*?<\/label>/, ''],
    [/<p>别填姓名、联系方式或住址。<\/p>/, '<p>这是演示版，不收款。请用虚构信息，别填真实姓名、电话或住址。</p>'],
    [/<button id="reset"[^>]*>.*?<\/button>/, '<p class="staff-links">' + ENTRANCE() + '</p>'],
    [/else bootApp\.src = '\.\/app\.mjs\?v=\d+';/, "else bootApp.src = './server/entry.mjs';"],
    // 入口要先向服务器要数据，画好以后自己报告。
    [/bootApp\.onload = bootReady;/, ''],
    [/<\/head>/, '<link rel="stylesheet" href="./server/server.css"></head>'],
  ],
  'styles/window3d/index.html': [
    [/<div class="demo">.*?<\/div>/, '<div class="demo">' + DEMO + '</div>'],
    [/<script type="module" src="\.\/app\.mjs\?v=\d+"><\/script>/,
      '<script type="application/json" id="dabian-state">{{state}}</script><script type="module" src="../../server/home.mjs"></script>'],
    [/演示版只把内容存在你的浏览器里，请填虚构信息。/, '这是演示版，请填虚构信息。'],
    [/在订单页顶部把体验角色切到「平台管理员」，可以模拟全退、部分退或不退。/, '管理员看完双方的说明，会全退、部分退或不退。'],
    [/<footer class="wrap">([\s\S]*?)<\/footer>/, (all, inner) => '<footer class="wrap">'
      + inner.replace('</a>', '</a>' + ENTRANCE('../../index.html?style=window3d')) + '</footer>'],
    [/<\/head>/, '<link rel="stylesheet" href="../../server/server.css"></head>'],
  ],
};
export const PAGES = Object.keys(edits);

export function rewrite(name, source) {
  return edits[name].reduce((text, [from, to]) => {
    if (!from.test(text)) throw new Error('网页改过，服务器版要跟着改：' + name + ' 里找不到 ' + from);
    return text.replace(from, to);
  }, source);
}
// 放进网页里的数据不能提前结束脚本标签。
export const embed = data => JSON.stringify(data ?? null).replace(/</g, '\\u003c');
