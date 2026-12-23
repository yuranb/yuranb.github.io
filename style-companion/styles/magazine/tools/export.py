"""导出衣橱：每件一张三联灰度 WebP（明暗 | 副色蒙版 | 高光），颜色在浏览器里上。用法：python3 export.py 输出目录 [名字…]"""
import sys, os; from sheet import *
K=dict(coat=.52,blazer=.54,shirt=.54,knit=.54,turtle=.5,tee=.52,down=.54,trucker=.54,trousers=.44,wide=.44,jeans=.44,skirt=.46,dress=.48,boots=.38,tote=.44,crossbody=.42,backpack=.42,beanie=.4,scarf=.42,belt=.36,jewelry=.42,watch=.36,comb=.62)
if __name__=='__main__':
    out=sys.argv[1]
    for n in sys.argv[2:] or list(L):
        if n.startswith('hero'):
            im=C.coat(1.12,buttons=() if n=='hero-fly' else (706,868,1030)).bake((106,16,28),(44,26,20)); b=im.getchannel('A').point(lambda v:255 if v>2 else 0).getbbox(); im.crop(b).save(f'{out}/{n}-coat.webp',quality=80,method=6,alpha_quality=100); print('hero',im.crop(b).size); continue
        k=K.get(n,.42); s=L[n](k); im=pack(s); a=im.crop((0,0,s.w,s.h)).getchannel('A').point(lambda v:255 if v>3 else 0).getbbox()
        W=a[2]-a[0]; o=Image.new('RGBA',(W*3,a[3]-a[1]))
        for i in range(3): o.paste(im.crop((s.w*i+a[0],a[1],s.w*i+a[2],a[3])),(W*i,0))
        o.save(f'{out}/{n}.webp',quality=72,method=6,alpha_quality=100); print(n,W,a[3]-a[1],k,os.path.getsize(f'{out}/{n}.webp'))
