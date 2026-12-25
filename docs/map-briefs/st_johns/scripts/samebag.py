# samebag.py <a.json> <b.json>: do two maps hold the same things, in whatever order and under whatever generated names?
import json,sys,re
from collections import Counter
def norm(v,ren):
    if isinstance(v,dict): return {k:norm(x,ren) for k,x in v.items() if k not in('id',)}
    if isinstance(v,list): return [norm(x,ren) for x in v]
    if isinstance(v,float): return round(v,4)
    if isinstance(v,str): return re.sub(r'local\.building_\d+',lambda m: ren.get(m.group(0),m.group(0)),v)
    return v
def load(p):
    m=json.load(open(p)); defs=m.get('setPieceDefs') or m.get('classicStructure',{}).get('setPieceDefs') or []
    ren={}
    for d in (defs.values() if isinstance(defs,dict) else defs): ren[d['id']]='B:'+str(d.get('displayName') or d.get('name'))
    out={}
    for k,v in m.items():
        if isinstance(v,list): out[k]=Counter(json.dumps(norm(x,ren),sort_keys=True) for x in v)
        elif isinstance(v,dict) and k=='classicStructure':
            for q,w in v.items(): out[k+'.'+q]=Counter(json.dumps(norm(x,ren),sort_keys=True) for x in w) if isinstance(w,list) else Counter([json.dumps(norm(w,ren),sort_keys=True)])
        else: out[k]=Counter([json.dumps(norm(v,ren),sort_keys=True)])
    return out
a,b=load(sys.argv[1]),load(sys.argv[2]); n=0
for k in sorted(set(a)|set(b)):
    x,y=a.get(k,Counter()),b.get(k,Counter()); g,c=x-y,y-x; n+=sum(g.values())+sum(c.values())
    if g or c: print(k,'only in the first',sum(g.values()),'only in the second',sum(c.values())); [print('   -',s[:int(sys.argv[3]) if len(sys.argv)>3 else 230]) for s in list(g)[:6]]; [print('   +',s[:int(sys.argv[3]) if len(sys.argv)>3 else 230]) for s in list(c)[:6]]
print(sys.argv[1].split('/')[-2:],'against',sys.argv[2].split('/')[-2:],n,'things differ')
