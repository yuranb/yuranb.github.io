"""重新裁字。用法：python3 fonts.py NotoSerifSC.ttf BodoniModa.ttf ../fonts [共用文案定稿.md]（需要 fonttools 和 brotli）

song-black / song-light：首页用到的字。
song-*-more：预约、订单等共用页面才有的字，只在 skin.css 里引用。
song-rest：其余常用字（GB2312 一级），昵称里出现才会下载。
三份互不重叠，范围写回 skin.css 的 unicode-range。
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

style = Path(__file__).resolve().parent.parent
root = style.parent.parent
song, bodoni, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])


def chars(paths):
    text = ''.join(p.read_text('utf8') for p in paths)
    return {c for c in text if ord(c) > 0x2E7F or c in '“”‘’—–…·×−'}


ascii_ = {chr(c) for c in range(0x20, 0x7F)}
shared = [p for p in root.glob('*.mjs') if '.test.' not in p.name] + [root / 'index.html']
home = chars([style / 'index.html', style / 'magazine.mjs', style / 'looks.mjs', root / 'config.mjs', root / 'service-content.mjs']) | ascii_ | set('“”‘’—–…·×−¥')
# 共用文案正在改时，把定稿一起传进来，新字不会漏。
more = chars(shared + [Path(p) for p in sys.argv[4:]]) - home
level1 = {bytes([hi, lo]).decode('gb2312') for hi in range(0xB0, 0xD8) for lo in range(0xA1, 0xFF) if (hi, lo) < (0xD7, 0xFA)}
rest = level1 - home - more


def save(source, axes, text, name):
    font = instantiateVariableFont(TTFont(source), axes)
    options = subset.Options(flavor='woff2', layout_features=['kern', 'lnum', 'palt'], hinting=False, name_IDs=[0, 13, 14])
    job = subset.Subsetter(options)
    job.populate(text=''.join(sorted(text)))
    job.subset(font)
    font.flavor = 'woff2'
    font.save(out / name)


def ranges(text):
    codes, runs = sorted(map(ord, text)), []
    for code in codes:
        if runs and code == runs[-1][1] + 1:
            runs[-1][1] = code
        else:
            runs.append([code, code])
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in runs)


for weight, name in ((900, 'black'), (200, 'light')):
    save(song, {'wght': weight}, home, f'song-{name}.woff2')
    save(song, {'wght': weight}, more, f'song-{name}-more.woff2')
save(song, {'wght': 900}, rest, 'song-rest.woff2')
# 首页的大数字用 bodoni.woff2；这份笔画粗一点，给预约和订单里的小数字。
save(bodoni, {'opsz': 20, 'wght': 500}, set('0123456789¥.:–-, '), 'bodoni-text.woff2')

# 只改范围，不动别的样式。
skin = style / 'skin.css'
css = skin.read_text('utf8')
for name, text in (('home', home), ('more', more)):
    css = re.sub(rf'(unicode-range: )[^;]*(; /\* {name} \*/)', lambda m: m[1] + ranges(text) + m[2], css)
skin.write_text(css, 'utf8')
print(len(home), len(more), len(rest))
