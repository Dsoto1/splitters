# pairs.py <base.json> <count.txt> <rows…>: the same matches with and without the turned starts.
import json,sys,math
from collections import defaultdict
base=json.load(open(sys.argv[1])); blocked={l.split()[0]:int(l.split()[1]) for l in open(sys.argv[2])}
new=[r for f in sys.argv[3:] for r in json.load(open(f))]
key=lambda r:(r['map'],r['mode'],r['seed']); B={key(r):r for r in base}; N={key(r):r for r in new}
print(f"{len(B)} without, {len(N)} with, pairs {len(B.keys()&N.keys())}")
TIMES={'thinkMs','tickMs','tickP95'}
def strip(r): return json.dumps({k:v for k,v in r.items() if k not in TIMES},sort_keys=True)
same=defaultdict(lambda:[0,0])
for k in B.keys()&N.keys():
    g='with blocked starts' if blocked.get(k[0],0) else 'without any'
    same[g][0]+=1; same[g][1]+=strip(B[k])==strip(N[k])
for g,(n,s) in same.items(): print(f"maps {g}: {n} pairs, {s} the same to the last number")
def vals(r):
    mins=r['seconds']/60; bots=r['bots']; al=sum(b.get('alive',0) for b in bots) or 1
    t=sorted(r['teams'].values()) if r.get('teams') else []
    return {'kills a match':r['kills'],'deaths a match':r['deaths'],'deaths just after a start, share':r['spawnDeaths']/max(1,r['deaths']),'deaths just after a start':r['spawnDeaths'],
      'idle, % of life':100*sum(b.get('idle',0) for b in bots)/al,'idle in calm, %':100*sum(b.get('idleCalm',0) for b in bots)/al,'frozen, %':100*sum(b.get('frozen',0) for b in bots)/al,
      'times stuck a bot and minute':sum(b.get('stuck',0) for b in bots)/len(bots)/mins,'failed searches, %':100*r['navFails']/max(1,r['navQueries']),
      'the sides apart, % of points':(100*(t[-1]-t[0])/max(1,sum(t)) if len(t)==2 else None),'captures':r['captures'] if r['mode']=='core.ctf' else None}
def table(keys,title):
    if not keys: return
    print(f"\n{title}: {len(keys)} pairs"); d=defaultdict(list); a=defaultdict(list)
    for k in keys:
        x,y=vals(B[k]),vals(N[k])
        for n in x:
            if x[n] is None or y[n] is None: continue
            d[n].append(y[n]-x[n]); a[n].append((x[n],y[n]))
    for n,v in d.items():
        m=sum(v)/len(v); se=math.sqrt(sum((q-m)**2 for q in v)/max(1,len(v)-1)/len(v)) if len(v)>1 else 0
        o=sum(p for p,_ in a[n])/len(v); w=sum(p for _,p in a[n])/len(v)
        print(f"  {n:34s} {o:9.3f} -> {w:9.3f}   {m:+.3f} ± {se:.3f}{'  <<' if se and abs(m)>2*se else ''}")
P=[k for k in B.keys()&N.keys() if blocked.get(k[0],0)]
table(P,'maps with blocked starts, all modes')
for mode in sorted({k[1] for k in P}): table([k for k in P if k[1]==mode],mode)
table([k for k in P if blocked[k[0]]>=4],'maps with four or more')
table(sorted(B.keys()&N.keys()),'all maps')
