# 离线工具：从 WDXL Lubrifont SC 裁出本页用到的字。用法：python3 font.py 源字体.ttf
import sys, os, re, glob
from fontTools import subset
D = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = ''.join(open(f, encoding='utf8').read() for f in [D + '/index.html', D + '/main.mjs', D + '/looks.mjs'] )
base = D + '/../../'
src += ''.join(open(base + f, encoding='utf8').read() for f in ['service-content.mjs', 'config.mjs'])
chars = set(re.sub(r'[^\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]', '', src)) | {chr(c) for c in range(32, 127)}
o = subset.Options(flavor='woff', layout_features=['kern'], hinting=False, desubroutinize=True)
f = subset.load_font(sys.argv[1], o); s = subset.Subsetter(o); s.populate(text=''.join(chars)); s.subset(f)
subset.save_font(f, D + '/fonts/lingnan-display.woff', o); print(len(chars), os.path.getsize(D + '/fonts/lingnan-display.woff'))
