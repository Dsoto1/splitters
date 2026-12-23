# Four corners of every view (40 px patches, 24 px in): brightness (0-255), and the difference against seat 1 and one player.
import sys; from PIL import Image, ImageDraw
import numpy as np
D=sys.argv[1]
L=lambda n,s,k: Image.open(f'{D}/low-{n}-{s}-dark-{k}.png').convert('RGB')
A=lambda im: np.asarray(im).astype(float)@[.2126,.7152,.0722]
KS=[('asIs','as drawn'),('level','one eye'),('noEdge','one eye, no shade')]
for n,(w,h),R in ((2,(1280,360),[(0,0),(0,360)]),(4,(640,360),[(0,0),(640,0),(0,360),(640,360)])):
    P=[(24,24),(w-24,24),(24,h-24),(w-24,h-24)]
    patch=lambda a,x,y: a[y-20:y+20,x-20:x+20].mean()
    for k,name in KS:
        f=A(L(n,'1280x720',k)); V=[f[y:y+h,x:x+w] for x,y in R]; one=A(L(1,f'{w}x{h}',k))
        c=[[patch(v,*p) for p in P] for v in V]; o=[patch(one,*p) for p in P]
        fmt=lambda r: ' '.join('%6.2f'%x for x in r)
        print(f'{n} views, {name}: one player', fmt(o))
        for i,r in enumerate(c): print('   seat',i+1,fmt(r),' vs seat 1 %',' '.join('%+5.1f'%(100*(a/b-1)) for a,b in zip(r,c[0])),' vs one player %',' '.join('%+5.1f'%(100*(a/b-1)) for a,b in zip(r,o)), ' largest pixel difference to seat 1: %.0f'%np.abs(V[i]-V[0]).max(),' to one player: %.0f'%np.abs(V[i]-one).max(),' mean %.3f'%np.abs(V[i]-one).mean())
W=Image.new('RGB',(1280*3+40,30+720+40+720+40+360),(20,20,20)); d=ImageDraw.Draw(W)
for i,(k,name) in enumerate(KS):
    x=i*1300; y=30
    for n in (2,4): d.text((x+8,y-20),f'Low, dark, {n} seats, {name}',fill='white'); W.paste(L(n,'1280x720',k),(x,y)); y+=760
    d.text((x+8,y-20),f'one player: page 640x360 ({name})',fill='white'); W.paste(L(1,'640x360',k),(x,y))
W.save(f'{D}/sheet.jpg',quality=85)
