# 素材许可证清单

本页列出的摄影图片均已逐页核对原始许可证页面（核对日期：2026-12-23），确认允许商用与再分发，无水印、无 Unsplash+ 付费图；`outfits/` 下的平铺搭配图是 AI 示意图，说明见 [outfits/CREDITS.md](outfits/CREDITS.md)。全部素材存放在本地目录，不依赖外部 CDN。

页面中所有服装、配饰与陈列图均标注为“AI 示意图”，仅作风格方向沟通参考，不构成任何搭配师的真实作品或本人照片，且未出现可辨认的品牌标志、人物正脸或贴身衣物。

## 图像素材（`style-companion/assets/`，另有 `outfits/` 11 张、`covers/` 24 张 AI 示意图）

| 文件名 | 像素 / 体积 | 用途 | 原页链接 / 来源 | 作者 | 核对后许可证 | 画面与处理说明 |
| --- | --- | --- | --- | --- | --- | --- |
| `hero-silk-fallback.webp` | 1280×800 / 87.8 KB | 无 WebGL / 上下文丢失静态降级图 | [Unsplash](https://unsplash.com/photos/a-close-up-view-of-a-teal-colored-fabric-dQO-3ud96rQ) | [Jatin Gajjar](https://unsplash.com/@j3gajjar) | Free to use under the [Unsplash License](https://unsplash.com/license) | 深墨绿/蓝绿缎面褶皱特写；已适度压暗提升标题对比度，仅降级态加载 |


## 已替换/移除素材说明

- 首页场景与“从头到脚”改用 `outfits/` 照片后，移除 `look-commute.webp`、`look-weekend.webp`、`look-date.svg`、`look-travel.svg`、`look-newyear.svg`。
- 移除 `look-date.webp`（原 Unsplash `bdHdnhfFpt4`）：裁切人手后右侧毛衣悬空穿帮。
- 移除 `look-travel.webp`（原 Unsplash `zw_oaDbfzyE`）：鞋垫处清晰可见品牌字样（`Klein`），且鞋型为尖头高跟鞋，与文案“低跟单鞋”矛盾。
- 移除 `fonts/editorial-serif.woff` 和随附的 `fonts/OFL.txt`：标题统一用系统宋体后，没有页面引用这个子集字库。各风格页自带的字体不受影响。
- 名录卡头的八种面料纹理是 `theme.css` 里的渐变和内联 SVG，没有图片文件。

## 体积校验说明

- 8 位搭配师卡片配图互不重复；详情页三张图都出自本人的 `covers/` 封面，不借用别人的封面，也不用首页的搭配照片。首屏的平铺照片来自 `outfits/`：宽度超过 600px 时两张，600px 及以下只加载一张。
- 首屏以外的搭配师卡片图均配置 `loading="lazy"`，静态降级图 `hero-silk-fallback.webp` 仅在 WebGL 不可用或上下文丢失时加载。
