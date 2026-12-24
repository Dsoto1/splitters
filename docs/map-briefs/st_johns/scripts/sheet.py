# sheet-n.py <out.jpg> <title> "<label 1>|<label 2>|…" "<caption>|<1.png>|<2.png>|…" …: one row a view, as many columns as labels; "-" leaves a cell empty; W=<cell width> (960)
import sys, os
from PIL import Image, ImageDraw, ImageFont
out,title,labels,*rows=sys.argv[1:]; L=labels.split('|'); f=lambda s: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',s)
W=int(os.environ.get('W','960')); H=round(W*9/16); g=12; top=64; cap=40; n=len(L)
o=Image.new('RGB',(n*W+(n+1)*g,top+len(rows)*(H+cap)+g),'white'); d=ImageDraw.Draw(o); d.text((g,14),title,font=f(30),fill='black')
for i,r in enumerate(rows):
    c,*ps=r.split('|'); assert len(ps)==n,(c,len(ps)); y=top+i*(H+cap); d.text((g,y+8),c,font=f(21),fill='black')
    for k,p in enumerate(ps):
        x=g+k*(W+g)
        if p=='-': d.rectangle((x,y+cap,x+W,y+cap+H),fill='#eeeeee')
        else: o.paste(Image.open(p).convert('RGB').resize((W,H),Image.LANCZOS),(x,y+cap))
        t=L[k]; w=d.textlength(t,font=f(20)); d.rectangle((x,y+cap,x+w+20,y+cap+32),fill='white'); d.text((x+10,y+cap+4),t,font=f(20),fill='black')
o.save(out,quality=88); print(out,o.size)
