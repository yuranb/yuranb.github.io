# 素材来源

## 衣物图片（img/）
全部由本目录 `art/` 里的代码计算生成，没有使用照片、AI 生成图或第三方素材。做法：几何轮廓 → 布料高度场 → 打光 → 投影。仅作示意，不对应任何品牌或在售商品。

重新生成（需要 Python、numpy、scipy、Pillow）：

```sh
python art/wardrobe.py img          # 全部
python art/wardrobe.py img coat     # 只生成一件
```

## 价目区的照片
价目区的三档配图是共用素材 `../../assets/outfits/` 缩到宽 600 的小图（`plans/`），文字取自 `../../outfit-photos.mjs`，是 AI 生成的示意图，来源见该目录的 `CREDITS.md`。页面上已注明。形象卡片、开场和问答只用本目录画的衣物，不和照片混用。

## 字体（font/）
由 Noto Sans SC 固定到 800 字重再裁剪，内部名称改为 MinimalSans。`minimal-sans.woff2` 是本页用字，`minimal-flow.woff2` 只放预约、订单等共用页多出来的字，由 `skin.css` 叠用。

- 来源：https://github.com/google/fonts/tree/main/ofl/notosanssc
- 版权：Copyright 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'
- 许可证：SIL Open Font License 1.1，全文见 `font/OFL.txt`

改了本页或共用页的文字后要重新裁剪（需要 fonttools、brotli）。第三个参数可选，放还没进仓库的文案，提前补字：

```sh
python art/subset.py NotoSansSC.ttf font [extra.txt]
```
