# The bullet holes in roads and walks, builds under each other. sheet.py <out.jpg> <folder> <name>[=label] …
import sys,os
from PIL import Image,ImageDraw,ImageFont
out,folder,*names=sys.argv[1:]
names=[(n.split('=')[0],n.split('=')[-1]) for n in names]
spots=[('road','a road, off its lines'),('road-line',"on the road's middle line"),('walk','a paved walk'),('concrete-walk','a concrete walk')]
cols=[('own','as the player sees it'),('02m','2 m'),('04m','4 m'),('08m','8 m'),('16m','18 m'),('30m','33 m'),('60m','65 m')]
W,H,L,T=250,141,150,24
f=ImageFont.load_default(size=13)
im=Image.new('RGB',(L+W*len(cols),T+len(spots)*len(names)*(H+4)),(24,24,26)); d=ImageDraw.Draw(im)
for c,(_,t) in enumerate(cols): d.text((L+c*W+6,5),t,fill=(230,230,230),font=f)
y=T
for s,label in spots:
    for n,(name,title) in enumerate(names):
        d.text((6,y+8),label if n==0 else '',fill=(230,230,230),font=f); d.text((6,y+H-22),title,fill=(170,200,255),font=f)
        for c,(k,_) in enumerate(cols):
            p=os.path.join(folder,f'{name}-{s}-{k}.jpg')
            if not os.path.exists(p): continue
            a=Image.open(p).convert('RGB'); w,h=a.size
            if k=='own': # The middle of the player's own view: where they aim.
                cw=int(w*0.42); ch=int(cw*H/W); x0=(w-cw)//2; y0=(h-ch)//2; a=a.crop((x0,y0,x0+cw,y0+ch))
            else:
                ch=int(w*H/W)
                if ch<=h: y0=(h-ch)//2; a=a.crop((0,y0,w,y0+ch))
            im.paste(a.resize((W-3,H),Image.LANCZOS),(L+c*W,y))
        y+=H+4
im.save(out,quality=88); print(out,im.size)
