# contact.py <out.jpg> <columns> <cell width> <png>…: a contact sheet, each picture's name on it (for my own eyes)
import sys,os
from PIL import Image, ImageDraw, ImageFont
out,c,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); P=[p for p in sys.argv[4:] if os.path.exists(p)]; h=w*675//1200
f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15); rows=(len(P)+c-1)//c
o=Image.new('RGB',(c*w,rows*h),'white'); d=ImageDraw.Draw(o)
for i,p in enumerate(P):
    im=Image.open(p).convert('RGB').resize((w,h),Image.LANCZOS); x,y=(i%c)*w,(i//c)*h; o.paste(im,(x,y)); t='/'.join(p.split('/')[-2:]).replace('.png',''); d.rectangle((x,y,x+d.textlength(t,font=f)+8,y+20),fill='black'); d.text((x+4,y+1),t,font=f,fill='yellow')
o.save(out,quality=85); print(out,o.size,len(P))
