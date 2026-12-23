# 素材与字体说明（concierge · 礼宾酒店）

本目录（`style-companion/styles/concierge/`）为纯静态原型，运行时**零第三方网络请求**，不引用任何外部 CDN、字体、统计脚本或外链图片。

## 字体
- 全部使用本地系统字体回退栈：
  - 衬线标题与卡片主标：`"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif`
  - 正文与界面标签：`-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`
  - 价目与编号等宽数字：`font-variant-numeric: tabular-nums`

## 视觉图形与纹理
- 烟熏胡桃皮礼宾台、胡桃木竖向格栅肌理、2700K 顶灯光锥、两件式鞍皮迎宾夹（半圆拇指抽取缺口与厚棉纸迎宾卡）、磨砂锡青铜八角房卡钥匙牌与细噪点纹理均为原生 CSS 与内联 SVG 绘制。
- 8 位虚构搭配师的带黄铜铆孔织物号牌（`flatlay.mjs` 的 `renderStylistPlaqueSvg`）均由代码生成 SVG，非真人照片。
- 形象卡片中的平铺衣物搭配图（`flatlay.mjs` 的 `renderFlatlaySvg`）均由代码生成 SVG，采用 3/4 侧面剪影鞋履与柔和布面光照渐变，仅展示衣物、内搭、下装、鞋履、包袋与小配件，不画人、不使用品牌标志。
- 图像素材总下载体积：**0 KB**（全部代码绘制，远低于 1.2 MB 上限）。

## 文案与数据来源
- 服务文案、场合、服务项目、流程、时长方案与表单选项均引自 `../../service-content.mjs`。
- 城市、商圈、公共商场、小时单价与 8 位虚构搭配师引自 `../../config.mjs`。
