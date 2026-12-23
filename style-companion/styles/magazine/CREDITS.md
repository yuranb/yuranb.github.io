# 素材来源

## 图片
`wardrobe/` 里的衣服、鞋、包和配饰全部由本文件夹 `tools/` 的 Python 脚本绘制：先用路径画出衣片，叠成高度图，再计算明暗、褶皱和投影。没有使用照片，没有使用 AI 生图，也没有参照任何品牌的款式或标志。均为示意图。

除封面大衣外，每个文件是一张三联灰度图（明暗、副色蒙版、高光），颜色由 `wardrobe.mjs` 在浏览器里上，所以一件衣服可以换任意颜色。

重新生成（需要 numpy 和 Pillow）：

```sh
cd tools
python3 export.py ../wardrobe            # 全部衣物
python3 export.py ../wardrobe hero hero-fly   # 两张封面大衣
```

## 字体
只裁剪了本页用到的字，另外附许可证全文。

| 文件 | 来源 | 许可证 |
| --- | --- | --- |
| `fonts/song-black.woff2`、`fonts/song-light.woff2` | [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，字重 900 与 200 | [SIL OFL 1.1](fonts/OFL-NotoSerifSC.txt) |
| `fonts/bodoni.woff2` | [Bodoni Moda](https://github.com/google/fonts/tree/main/ofl/bodonimoda)，只含数字与 ¥ | [SIL OFL 1.1](fonts/OFL-BodoniModa.txt) |

改动页面文字后要重新裁字，否则新字会退回系统宋体。
