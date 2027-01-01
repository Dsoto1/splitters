import sys,json,numpy as np
from PIL import Image,ImageDraw
d,g=sys.argv[1:3]; V=[v['name'] for v in json.load(open('v.json'))]; cols=['a','hidden','all','diff']; W,H=480,270
o=Image.new('RGB',(W*4,(H+18)*len(V)),'#111'); D=ImageDraw.Draw(o)
for j,v in enumerate(V):
    im={k:np.asarray(Image.open(f'{d}/{v}-{g}-{k}.png').convert('RGB'),float) for k in('a','b','c','hidden','all')}
    f=lambda k:np.abs(im[k]-im['a']).max(-1)
    print(v,{k:(round(float((f(k)>6).mean()*100),2),round(float((f(k)>20).mean()*100),2),int(f(k).max()),round(float(im[k].mean()-im['a'].mean()),2)) for k in('b','c','hidden','all')})
    for i,k in enumerate(cols):
        a=im[k] if k!='diff' else np.repeat(np.clip(f('hidden')*6,0,255)[...,None],3,-1)
        o.paste(Image.fromarray(a.astype('uint8')).resize((W,H)),(i*W,j*(H+18)+18)); D.text((i*W+4,j*(H+18)+4),f'{v} {k}',fill='#fff')
o.save(f'{d}/sheet-{g}.jpg',quality=85)
