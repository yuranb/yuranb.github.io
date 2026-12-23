# 素材来源

## 字体

- 标题字：WDXL 滑油字（WDXL Lubrifont SC），SIL Open Font License 1.1。
- 来源：https://github.com/google/fonts/tree/main/ofl/wdxllubrifontsc
- 处理：用 `tools/font.py` 只保留页面用到的字，存为 `fonts/lingnan-display.woff`。许可全文见 `fonts/OFL.txt`。
- 正文用访客设备自带的系统字体，不下载。

## 图片

没有使用任何照片或第三方图片，也没有画人。

- `img/shirt.webp`、`img/pieces/*.webp`：衣服、鞋、包和配饰，由 `tools/bake.mjs` 和 `tools/pieces.mjs` 计算生成；男款邮差包也是这样画的。是示意图，不对应任何真实商品或品牌。
- `img/hero-wide.webp`、`img/hero-tall.webp`：首屏自己的画面截图，设备不支持 WebGL 时使用。
- 彩色玻璃、骑楼拱窗、花阶砖和木棉花纹：由页面代码绘制，参考岭南建筑常见的形和色，没有描摹某一处建筑。

## 说明

- `tools/` 只在制作时用，页面不加载。
- 页面运行时不请求任何第三方地址。
