# 素材来源

## 图片
| 文件 | 来源 |
| --- | --- |
| `art/hero-coat.webp` | 封面大衣，由 `tools/` 的 Python 脚本绘制：先用路径画出衣片，叠成高度图，再算明暗、褶皱和投影。没有使用照片或 AI 生图。 |
| `../../assets/outfits/*.webp` | 共用的 AI 示意图，来源见该目录的 `CREDITS.md`。本页只引用，不改动，并在图上注明“AI 示意图”。 |
| `art/cut-*.webp` | 从上面十张共用图算出的抠图蒙版，只含透明度，用来让封面大字排在衣服后面。 |

页面里没有真人照片，也没有品牌标志。

重新生成（需要 numpy 和 Pillow）：

```sh
cd tools
python3 export.py ../art
python3 cutout.py ../../../assets/outfits ../art
```

共用照片换图后要重新生成蒙版，奶白外套、白衬衫领和吊带裙的手描轮廓也要跟着改。

## 字体
只裁剪了本页用到的字，另外附许可证全文。

| 文件 | 来源 | 许可证 |
| --- | --- | --- |
| `fonts/song-black.woff2`、`fonts/song-light.woff2` | [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，字重 900 与 200 | [SIL OFL 1.1](fonts/OFL-NotoSerifSC.txt) |
| `fonts/bodoni.woff2` | [Bodoni Moda](https://github.com/google/fonts/tree/main/ofl/bodonimoda)，只含数字与 ¥ | [SIL OFL 1.1](fonts/OFL-BodoniModa.txt) |

改动页面文字后要重新裁字，否则新字会退回系统宋体。
