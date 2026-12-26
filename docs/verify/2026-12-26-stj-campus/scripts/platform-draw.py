import json,sys
from PIL import Image,ImageDraw,ImageFont
r2=json.load(open(sys.argv[1]))['without'];r=json.load(open(sys.argv[2]))['with']
K=5;X0,X1,Z0,Z1=-200,200,-125,112;W=(X1-X0)*K+90;H=(Z1-Z0)*K;top=90;im=Image.new('RGB',(W,H+top),(236,234,228));d=ImageDraw.Draw(im)
F=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',s)
P=lambda x,z:((x-X0)*K,(z-Z0)*K+top)
keys=r['keys'];st=[i for i,k in enumerate(keys) if k.endswith('standing')]
for g in r['ground']:
    x,z=g[0],g[1]
    if not(Z0<=z<Z1):continue
    v=[g[2+i] for i in st];h=any(q&1 for q in v);b=any(q&2 for q in v)
    c=(205,202,194)
    if h and b:c=(240,190,120)
    elif h:c=(200,60,50)
    elif b:c=(70,120,190)
    a,e=P(x-1,z-1);d.rectangle([a,e,a+2*K-1,e+2*K-1],fill=c)
for q in r['boxes']:
    a,b=P(q[0],q[1]);c,e=P(q[2],q[3])
    if e>top and (c-a>2 or e-b>2) and (q[2]-q[0]<1.6 or q[3]-q[1]<1.6 ):d.rectangle([a,max(b,top),c,e],fill=(95,92,88))
seen={}
for k,p in r['places'].items():
    for i,m in p['starts']:seen[i]=min(m,seen.get(i,999))
for s in r['starts']:
    x,y=P(s['p'][0],s['p'][2]);R=9
    if not(Z0<=s['p'][2]<Z1):continue
    col={'embers':(170,40,30),'tide':(30,70,150)}.get(s['side'],(60,60,60))
    if s['id'] in seen:
        d.ellipse([x-R,y-R,x+R,y+R],fill=col,outline=(0,0,0));d.text((x+12,y-10),f"{seen[s['id']]} m",font=F(17),fill=(0,0,0),stroke_width=3,stroke_fill=(255,255,255))
    else:d.ellipse([x-R,y-R,x+R,y+R],fill=(255,255,255),outline=col,width=3)
a=P(-184.6,-44.0);b=P(-176,-36.4);d.rectangle([*a,*b],fill=(0,0,0));d.text((a[0]-2,a[1]-26),'tower',font=F(20),fill=(0,0,0),stroke_width=3,stroke_fill=(255,255,255))
d.rectangle([0,0,W,top],fill=(255,255,255));x=16
for c,t in [((240,190,120),'both can hit'),((200,60,50),'only the holder hits'),((70,120,190),'only the ground hits back'),((205,202,194),'out of sight')]:
    d.rectangle([x,14,x+26,36],fill=c,outline=(0,0,0));d.text((x+34,14),t,font=F(19),fill=(0,0,0));x+=70+int(F(19).getlength(t))
d.text((16,52),'A person standing on the platform. Dots: starts, west side red, east side blue, shared grey; filled = can be hit, with the distance; hollow = cannot.',font=F(19),fill=(0,0,0))
im.save(sys.argv[3],quality=88);print(im.size,len(seen))
