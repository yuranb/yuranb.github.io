"""把 Noto Sans SC 固定到 800 字重，只留用到的字，分两份：本页的，和共用预约页另外多出来的。
用法：python subset.py NotoSansSC[wght].ttf ../font [还没进仓库的文案.txt]"""
import pathlib
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

here = pathlib.Path(__file__).resolve().parent.parent
shared = here / '../..'


def chars(files):
    return {c for f in files if not f.name.endswith('.test.mjs') for c in f.read_text('utf8') if ord(c) > 31}


def save(wanted, path):
    font = TTFont(sys.argv[1])
    options = subset.Options(flavor='woff2', layout_features=['kern', 'palt', 'liga', 'calt'], name_IDs=['*'])
    tool = subset.Subsetter(options)
    tool.populate(text=''.join(sorted(wanted)))
    tool.subset(font)
    font = instantiateVariableFont(font, {'wght': 800})
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16):
            record.string = 'MinimalSans'
    font.flavor = 'woff2'
    font.save(path)
    print(path.name, len(wanted), path.stat().st_size)


out = pathlib.Path(sys.argv[2])
look = here / 'skin.css'
page = chars([*here.glob('*.mjs'), here / 'index.html', shared / 'service-content.mjs', shared / 'config.mjs'])
flow = chars([*shared.glob('*.mjs'), shared / 'index.html', look, *map(pathlib.Path, sys.argv[3:])])
save(page, out / 'minimal-sans.woff2')
save(flow - page, out / 'minimal-flow.woff2')
