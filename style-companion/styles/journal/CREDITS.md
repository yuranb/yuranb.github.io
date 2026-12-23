# 温柔生活手账（journal）素材与字体说明

纯静态页面，不加载外部 CDN、第三方字体、图标库或统计脚本，运行时零第三方请求。

## 字体

只用系统自带字体，不打包字体文件：

- 正文与标题：`system-ui, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`
- 手写标注：`"Kaiti SC", "STKaiti", "BiauKai", "DFKai-SB", "KaiTi"` 等楷体，没有时退回衬线体

## 图形

纸张、书脊、胶带、书签带、铅笔圈、路线虚线用本地 CSS 与内联 SVG 绘制；六项服务的小图标见 `icons.mjs`，只作标记，不表示穿搭。

## 图片

- 首屏和形象卡的平铺图来自全站共用素材 `../../outfit-photos.mjs` 与 `../../assets/outfits/`，来源见 `../../assets/CREDITS.md`。本文件夹不存副本，照片缺失时显示占位。
- 搭配师旁的风格小样来自 `../../assets/swatch-*.webp`，首屏的备用图是 `swatch-tailor.webp` 与 `look-weekend.webp`，许可证见 `../../assets/CREDITS.md`。图片不是搭配师本人。
