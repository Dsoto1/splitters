import sys; from PIL import Image, ImageDraw
import numpy as np
g=sys.argv[1]
L=lambda n,s,sp,k: Image.open(f'{g}-{n}-{s}-{sp}-{k}.png').convert('RGB')
for sp in ('bright','dark'):
    W=Image.new('RGB',(1280*2+20,720+40+720+40+360+40),(20,20,20)); d=ImageDraw.Draw(W)
    y=30
    for n in (2,4):
        for i,k in enumerate(('old','now')):
            W.paste(L(n,'1280x720',sp,k),(i*1300,y)); d.text((i*1300+8,y-20),f'{g} {sp} {n} views, {"today" if k=="old" else "each view its own edge"}',fill=(255,255,255))
        y+=750
    W.paste(L(1,'1280x360',sp,'now'),(0,y)); W.paste(L(1,'640x360',sp,'now'),(1300,y)); d.text((8,y-20),'one player, a page of 1280x360 and one of 640x360',fill=(255,255,255))
    W.save(f'sheet-{g}-{sp}.png')
    A=lambda im: np.asarray(im).astype(float)@[.2126,.7152,.0722]
    for n,(w,h),R in ((2,(1280,360),[(0,0),(0,360)]),(4,(640,360),[(0,0),(640,0),(0,360),(640,360)])):
        one=A(L(1,f'{w}x{h}',sp,'now'))
        def patch(a,x,y): return a[max(0,y-20):y+20,max(0,x-20):x+20].mean()
        P=[(24,24),(w-24,24),(24,h-24),(w-24,h-24),(w//2,24),(w//2,h-24),(w//2,h//2)]
        for k in ('old','now'):
            f=A(L(n,'1280x720',sp,k)); V=[f[y:y+h,x:x+w] for x,y in R]
            print(g,sp,n,k,'seat vs seat 1, %: '+' | '.join(' '.join('%+.0f'%(100*(patch(v,*p)/max(patch(V[0],*p),.5)-1)) for p in P) for v in V[1:]), '  vs one player: '+' | '.join(' '.join('%+.0f'%(100*(patch(v,*p)/max(patch(one,*p),.5)-1)) for p in P) for v in V))
