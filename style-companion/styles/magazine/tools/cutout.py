"""把衣物从平铺照片里抠出来（只抠上半截），让封面大字能压在照片背景上、衣服后面。
用法：python3 cutout.py 照片目录 输出目录
做法：背景和投影是平滑的，从四边往里漫，碰到清晰边缘停下；再把贴着边的投影剥掉。奶白外套、白衬衫领与背景太接近，手描轮廓补上。"""
import sys,os,numpy as np
from PIL import Image,ImageFilter as F,ImageDraw as D
NAMES={ # 边缘阈值, 剥投影的亮度下限, 手描轮廓, 轮廓所在区域是否完全以手描为准
 'commute-f':(8,.36,[],0),'daily-f':(11,.42,[],0),'daily-m':(13,.42,[],0),'date-f':(6,2,[(537,155),(530,175),(526,237),(507,285),(524,366),(505,520),(728,520),(715,393),(732,295),(706,230),(698,175),(693,155),(685,173),(678,237),(660,253),(615,259),(571,253),(551,237),(548,173)],(480,900)),'date-m':(11,.42,[],0),'travel-m':(15,.42,[],0),
 'commute-m':(11,.7,[(284,176),(296,155),(302,151),(364,149),(370,154),(379,176),(379,215),(330,255),(284,215)],0),
 'newyear-m':(11,.42,[(250,188),(254,162),(262,153),(325,153),(337,169),(342,192),(336,220),(300,245),(262,220)],0),
 'newyear-f':(9,.42,[(284,281),(330,283),(373,284),(387,303),(398,331),(420,332),(435,342),(447,377),(461,415),(485,466),(500,505),(137,505),(149,466),(177,401),(195,354),(214,331),(251,317),(277,293)],(0,520)),
 'travel-f':(9,.42,[(227,263),(240,240),(253,220),(273,187),(300,167),(318,161),(337,159),(355,162),(370,170),(393,193),(413,220),(430,253),(448,287),(451,307),(440,327),(447,343),(480,383),(500,420),(520,460),(530,505),(126,505),(140,453),(160,413),(187,373),(220,333),(203,310),(203,295),(220,270)],(0,555))}
def edges(im,t):
    a=np.asarray(im.filter(F.GaussianBlur(.8))).astype(float); a=np.concatenate([a,(a[...,:1]-a[...,2:])*1.6],2); g=np.zeros(a.shape[:2])
    for d in (1,2):
        for ax in (0,1): g=np.maximum(g,np.abs(np.roll(a,-d,ax)-np.roll(a,d,ax)).max(2)/(1 if d==1 or ax else 1.5))
    b=Image.fromarray(((g>t)*255).astype('uint8')).filter(F.MedianFilter(3)).filter(F.MaxFilter(7)); d=D.Draw(b)
    for e in range(10): d.rectangle((e,e,b.width-1-e,b.height-1-e),outline=0)
    D.floodfill(b,(0,0),128); return b.point(lambda v:0 if v==128 else 255).filter(F.MinFilter(9)).filter(F.MinFilter(3)).filter(F.MaxFilter(3))
def cut(path,t,low,line,own):
    im=Image.open(path).convert('RGB'); b=np.asarray(edges(im,t))>127
    a=np.asarray(im.filter(F.GaussianBlur(1))).astype(float); bg=np.median(a[60:120].reshape(-1,3),0); k=(a@bg)/(bg@bg); like=(k>low)&(k<1.04)&(np.abs(a-k[...,None]*bg).max(2)<(13 if 'travel-f' in path else 7))
    for _ in range(45):
        o=~b; b=b&~(like&(np.roll(o,1,0)|np.roll(o,-1,0)|np.roll(o,1,1)|np.roll(o,-1,1)))
    b=b.copy();
    if own: b[:,own[0]:own[1]]=0
    m=Image.fromarray((b*255).astype('uint8')).filter(F.MedianFilter(9)).filter(F.MinFilter(9)).filter(F.MaxFilter(7))
    if line:
        s=Image.new('L',(im.width*3,im.height*3)); D.Draw(s).polygon([(x*3,y*3) for x,y in line],fill=255); m.paste(255,mask=s.resize(im.size,Image.LANCZOS).filter(F.GaussianBlur(3)).point(lambda v:max(0,min(255,int((v-100)*4)))))
    m=np.asarray(m.filter(F.GaussianBlur(1))).copy(); m[500:]=255; m[:120]=0; return Image.fromarray(m)
if __name__=='__main__':
    for n in sys.argv[3:] or NAMES:
        m=cut(f'{sys.argv[1]}/{n}.webp',*NAMES[n]); o=Image.new('LA',m.size,0); o.putalpha(m); o=o.resize((675,900),Image.LANCZOS); o.convert('RGBA').save(f'{sys.argv[2]}/cut-{n}.webp',quality=40,method=6,alpha_quality=70); print(n,os.path.getsize(f'{sys.argv[2]}/cut-{n}.webp'))
