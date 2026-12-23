# 温柔生活手账（journal）素材与字体说明

本风格版本纯静态运行，不加载任何外部 CDN、第三方字体、图标库或统计脚本，运行时零第三方请求。

## 字体

仅使用浏览器与操作系统自带字体栈，不打包额外字体文件：

- 正文与标题：`system-ui, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`
- 手写感便利贴与小标：`"Kaiti SC", "STKaiti", "BiauKai", "DFKai-SB", "KaiTi", "Noteworthy", "Bradley Hand", "Songti SC", serif`
- 数字与标尺刻度：`ui-monospace, "SF Mono", "Menlo", "Consolas", monospace`

## 代码绘制图形

- 全部平铺穿搭搭配图（外套、衬衫、针织、裤装、裙装、鞋履、包袋、配饰）、服务编号小图、和纸胶带纹理、邮戳、纸面点阵格纹、裁缝软尺标尺均由本地 CSS 与内联 SVG 绘制（见 `flatlay.mjs` 与 `styles.css`）。
- 搭配图仅绘制衣物与配件静物，不绘制人物。

## 复用的仓库本地图片

8 位虚构搭配师卡片右侧/顶部的“风格示意小样”直接复用本仓库 `../../assets/` 中已完成许可证核对的本地 WebP 图片（详见 `../../assets/CREDITS.md`）：

- `../../assets/swatch-tailor.webp`（s1 小禾）
- `../../assets/swatch-casual.webp`（s2 阿蓝）
- `../../assets/swatch-retro.webp`（s3 木木）
- `../../assets/swatch-atelier.webp`（s4 阿棠）
- `../../assets/swatch-knit.webp`（s5 小岚）
- `../../assets/swatch-earth.webp`（s6 阿青）
- `../../assets/swatch-shirt.webp`（s7 小榆）
- `../../assets/swatch-denim.webp`（s8 阿朴）

所有示意小样均在页面标注“风格示意 · 非本人照片”，单页图片总加载体积远低于 1.2 MB。
