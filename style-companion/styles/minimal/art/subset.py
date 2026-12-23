"""把 Noto Sans SC 固定到 800 字重，只留页面里用到的字。
用法：python subset.py NotoSansSC[wght].ttf ../font/minimal-sans.woff2"""
import pathlib
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

here = pathlib.Path(__file__).resolve().parent.parent
files = [*here.glob('*.mjs'), here / 'index.html', here / '../../service-content.mjs', here / '../../config.mjs']
chars = {c for f in files for c in f.read_text('utf8') if ord(c) > 31}
font = TTFont(sys.argv[1])
options = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'liga', 'calt'], name_IDs=['*'])
tool = subset.Subsetter(options)
tool.populate(text=''.join(chars))
tool.subset(font)
font = instantiateVariableFont(font, {'wght': 800})
for record in font['name'].names:
    if record.nameID in (1, 3, 4, 6, 16):
        record.string = 'MinimalSans'
font.flavor = 'woff2'
font.save(sys.argv[2])
print(len(chars))
