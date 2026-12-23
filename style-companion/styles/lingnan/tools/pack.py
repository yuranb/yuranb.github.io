# 离线工具：并行调用 bake.mjs，各存成一张灰度条。需要 Pillow 与 cwebp。
# 用法：python3 pack.py 输出目录 [只烘这些件...]
import subprocess, sys, os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
NAMES = 'shirt tee knit cardigan blazer coat jacket puffer cn trousers jeans skirt dress sneaker loafer derby heel tote saddle messenger backpack handbag beanie bucket scarf necklace mirror watch comb'.split()
COLS, W, H = 7, 320, 400
only = sys.argv[2:] or NAMES
def one(n):
    r = subprocess.run(['node', HERE + '/bake.mjs', n, f'{OUT}/{n}.raw', str(W)], capture_output=True, text=True)
    return n, r.stderr[-300:]
with ThreadPoolExecutor(4) as ex:
    for n, e in ex.map(one, only):
        if e: print(n, e)
# 每件一张 5 联灰度条：法线x、法线y、遮蔽、遮罩、分色
for n in NAMES:
    p = f'{OUT}/{n}.raw'
    if not os.path.exists(p): continue
    b = open(p, 'rb').read(); im = Image.new('L', (W * 5, H))
    for k in range(5): im.paste(Image.frombytes('L', (W, H), b[k * W * H:(k + 1) * W * H]), (k * W, 0))
    im.save(f'{OUT}/{n}.png')
    subprocess.run(['cwebp', '-quiet', '-q', '84', '-m', '6', f'{OUT}/{n}.png', '-o', f'{OUT}/{n}.webp'], check=True)
