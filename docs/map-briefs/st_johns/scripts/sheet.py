# sheet.py <out.jpg> <title> "<label 1>|<label 2>|…" "<caption>|<1.png>|<2.png>|…" …: one row a view, as many columns as labels, each row in its first
# picture's own shape (nothing is squashed). An empty caption takes no room. A cell may be "-" (empty), "=line/line" (text) or "own label::picture.png". W=<cell width> (960)
import sys, os
from PIL import Image, ImageDraw, ImageFont
out,title,labels,*rows=sys.argv[1:]; L=labels.split('|'); f=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
W=int(os.environ.get('W','960')); g=12; top=64; n=len(L); R=[]
for r in rows:
    c,*ps=r.split('|'); assert len(ps)==n,(c,len(ps)); first=next(p.rpartition('::')[2] for p in ps if p!='-' and not p.startswith('=')); w,h=Image.open(first).size; R.append((c,ps,round(W*h/w),40 if c else g))
o=Image.new('RGB',(n*W+(n+1)*g,top+sum(h+cap for _,_,h,cap in R)+g-(0 if R[0][0] else g)),'white'); d=ImageDraw.Draw(o); d.text((g,14),title,font=f(30),fill='black'); y=top
y-=0 if R[0][0] else g
for c,ps,H,cap in R:
    d.text((g,y+8),c,font=f(21),fill='black')
    for k,p in enumerate(ps):
        x=g+k*(W+g); own,_,p=p.rpartition('::')
        if p=='-': continue
        if p.startswith('='):
            for j,s in enumerate(p[1:].split('/')): d.text((x+24,y+cap+H//2-60+j*34),s,font=f(20),fill='#555555')
            continue
        o.paste(Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS),(x,y+cap))
        t=own or L[k]; w=d.textlength(t,font=f(20)); d.rectangle((x,y+cap,x+w+20,y+cap+32),fill='white'); d.text((x+10,y+cap+4),t,font=f(20),fill='black')
    y+=H+cap
o.save(out,quality=88); print(out,o.size)
