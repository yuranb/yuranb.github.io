"""导出封面大衣。用法：python3 export.py 输出目录"""
import sys, coat as C
if __name__ == '__main__':
    im = C.coat(1.12).bake((106, 16, 28), (44, 26, 20))
    box = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
    im.crop(box).save(f'{sys.argv[1]}/hero-coat.webp', quality=80, method=6, alpha_quality=100)
