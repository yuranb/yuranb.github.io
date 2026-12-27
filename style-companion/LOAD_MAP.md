# 加载清单

这张表按入口文件的真实引用和测试导入整理。四个正式入口是静态站默认转到的三套界面和 `?style=silk`。

|入口或运行者|实际加载|保留理由|
|---|---|---|
|静态 `index.html` 默认入口|`app.mjs`、`silk-entry.mjs`、`ui-tokens.css`、`app.css`、`theme.css`、`card.css`、`ui-interface.css`、`assets/outfits/*`|预约、订单和丝绸版启动|
|`styles/window3d/index.html`|根目录共享模块、`styles/window3d/app.mjs`、`style.css`、`skin.css`、`displays/*`、`collection.webp`、`props.webp`|正式光影橱窗|
|`styles/magazine/index.html`|根目录共享模块、`styles/magazine/magazine.mjs`、`magazine.css`、`skin.css`、`art/*`、`fonts/*`|保留杂志版|
|`styles/minimal/index.html`|根目录共享模块、`styles/minimal/app.mjs`、`minimal.css`、`skin.css`、`img/*`、`font/*`|保留极简版|
|`index.html?style=silk`|`silk-entry.mjs`、`silk.mjs`、共享卡片与 `assets/hero-silk-fallback.webp`|保留丝绸版|
|服务器 `server/html.mjs` 的 `PAGES`|`index.html`、`styles/window3d/index.html`|服务器只送出正式服务器入口，静态资源由依赖扫描测试核对|
|测试导入|所有保留的 `*.test.mjs`、`styles/window3d/window3d.test.mjs`、`styles/magazine/*test.mjs`、`styles/minimal/minimal.test.mjs`、`server/server.test.mjs`|行为、权限、图片和服务器承诺|

## 已删批次

以下目录没有被四个正式入口、服务器 `PAGES` 或保留测试导入，且在删除后用 `git grep` 复核无引用，整批删除并保留在 Git 历史中。

- `styles/concierge/`
- `styles/hkposter/`
- `styles/journal/`
- `styles/lingnan/`
- `styles/street/`
- `styles/index.html`、`styles/index.css`、`styles/index.mjs`、`styles/index.test.mjs`
- `styles/previews/`
- `assets/swatch-*.webp`

删除后仍保留三套正式皮肤、丝绸版、服务器真实接口和它们所需的图片、字体与测试。`./check` 的依赖扫描和浏览器流程是每次清理后的复核入口。
