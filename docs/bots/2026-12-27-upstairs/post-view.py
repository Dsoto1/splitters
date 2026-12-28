import json,sys,collections
P=collections.OrderedDict(); G=None
def add(a,b):
    for k,v in b.items():
        if isinstance(v,dict): d=a.setdefault(k,{}); [d.__setitem__(x,d.get(x,0)+y) for x,y in v.items()]
        elif isinstance(v,list): a.setdefault(k,[]).extend(v)
        else: a[k]=a.get(k,0)+v
G={}
for f in sys.argv[1:]:
    for l in open(f):
        r=json.loads(l)
        for h,v in r['P'].items(): add(P.setdefault(h,{}),v)
        add(G,r['G'])
al={}
for v in P.values(): add(al,v)
def row(n,v):
    s=v['s'] or 1; d=sorted(v['dist']); q=lambda p:d[int(p*(len(d)-1))] if d else '-'
    g=sorted(v['guns'].items(),key=lambda x:-x[1])[:4]
    print(f"{n:18s} {v['s']:7.0f} s free {100*v['free']/s:4.0f}% cone {100*v['cone']/s:4.0f}% target {100*v['seen']/s:4.0f}% nearest {q(.25)}/{q(.5)}/{q(.75)} m shots/min {60*v['shots']/s:5.1f} hit {v['hits']} kills {v['kills']} died {v['died']} posted {100*v['posted']/s:3.0f}% {v['kinds']} st {v['stances']} guns {[(a.replace('core.',''),round(100*b/s)) for a,b in g]}")
for h,v in P.items(): row(h,v)
row('ALL POSTS',al); row('everywhere else',G)
