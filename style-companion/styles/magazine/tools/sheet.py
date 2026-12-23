import sys,time; from wardrobe import *; import coat as C
L=dict(coat=lambda k:C.coat(k,hanger=0),blazer=lambda k:C.coat(k,1070,0,(700,850),150),shirt=shirt,knit=knit,turtle=lambda k:knit(k,'rib',.8,'turtle'),tee=tee,down=down,trucker=trucker,trousers=trousers,wide=lambda k:trousers(k,'wool',(236,484),1,(256,486)),jeans=lambda k:trousers(k,'denim',crease=0),skirt=skirt,dress=dress,sneakers=sneakers,loafers=loafers,flats=flats,boots=boots,tote=tote,crossbody=crossbody,backpack=backpack,beanie=beanie,scarf=scarf,belt=belt,jewelry=jewelry,watch=watch,comb=comb)
T=dict(blazer=(44,52,72),coat=(110,24,34),shirt=(236,236,230),knit=(214,200,178),turtle=(60,62,66),tee=(240,240,236),down=(52,66,58),trucker=(74,98,130),trousers=(70,72,78),wide=(188,176,156),jeans=(52,70,100),skirt=(120,130,124),dress=(34,44,62),sneakers=(238,238,232),loafers=(70,34,24),flats=(28,26,28),boots=(44,32,26),tote=(130,84,50),crossbody=(110,24,34),backpack=(56,60,58),beanie=(110,24,34),scarf=(170,164,152),belt=(60,36,26),jewelry=(212,176,110),watch=(50,34,28),comb=(90,48,24))
S2=dict(sneakers=(226,224,216),crossbody=(212,176,110),flats=(212,176,150),watch=(200,200,198),belt=(200,186,150),down=(30,32,32),shirt=(230,228,220),tote=(212,176,110))
if __name__=='__main__':
    names=sys.argv[1:] or list(L); c=7; W=Image.new('RGBA',(c*280,((len(names)+c-1)//c)*340),(205,211,212,255))
    for i,n in enumerate(names):
        t=time.time(); im=L[n](.42 if len(names)>4 else .8).bake(T[n],S2.get(n,(46,32,26)))
        if len(names)<=4: W=Image.new('RGBA',im.size,(205,211,212,255)) if i==0 else W; W.alpha_composite(im); break
        im.thumbnail((270,330)); W.alpha_composite(im,(i%c*280,i//c*340)); print(n,round(time.time()-t,1),end=' ')
    W.convert('RGB').save('ward.png')
