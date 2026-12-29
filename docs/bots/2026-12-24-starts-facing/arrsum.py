# arrsum.py <folder with new-/old-….jsonl>: arrivals with and without the turned starts.
import json,sys,glob,random
from collections import defaultdict
random.seed(5)
rows=[json.loads(l) for f in sorted(glob.glob(sys.argv[1]+'/*.jsonl')) for l in open(f)]
print(len(rows),'arrivals;', {v:sum(r['v']==v for r in rows) for v in ('old','new')})
FIVE=300
def rates(rs):
    n=len(rs)
    if not n: return None
    first=lambda r: min(r.get('taken',10**9),r.get('dealt',10**9))
    return dict(n=n,contact=100*sum(first(r)<=FIVE for r in rs)/n,hit=100*sum(r.get('taken',10**9)<=FIVE for r in rs)/n,
      gives=100*sum(r.get('dealt',10**9)<=FIVE for r in rs)/n, firstmine=100*sum(r.get('dealt',10**9)<r.get('taken',10**9) and first(r)<=FIVE for r in rs)/n,
      dead=100*sum(r.get('life',10**9)<=FIVE for r in rs)/n)
def med(rs):
    t=sorted(min(r.get('taken',10**9),r.get('dealt',10**9)) for r in rs); 
    return t[len(t)//2]/60 if t else float('nan')
NAMES=dict(contact='first contact within 5 s',hit='hit within 5 s',gives='hits someone within 5 s',firstmine='strikes first, within 5 s',dead='dead within 5 s')
def cmp(sel,title,boot=1000):
    o=[r for r in rows if r['v']=='old' and sel(r)]; w=[r for r in rows if r['v']=='new' and sel(r)]
    a,b=rates(o),rates(w)
    if not a or not b: print(title,'none'); return
    print(f"\n{title}: {a['n']} -> {b['n']} arrivals; median time to first contact {med(o):.1f} -> {med(w):.1f} s")
    co,cw=defaultdict(list),defaultdict(list)
    for r in o: co[(r['map'],r['mode'],r['seed'])].append(r)
    for r in w: cw[(r['map'],r['mode'],r['seed'])].append(r)
    ks=sorted(co.keys()|cw.keys()); d=defaultdict(list)
    for _ in range(boot):
        pick=[random.choice(ks) for _ in ks]
        x,y=rates([r for k in pick for r in co.get(k,[])]),rates([r for k in pick for r in cw.get(k,[])])
        if not x or not y: continue
        for n in NAMES: d[n].append(y[n]-x[n])
    for n,t in NAMES.items():
        v=sorted(d[n]); lo,hi=v[int(.025*len(v))],v[int(.975*len(v))-1]
        print(f"  {t:28s} {a[n]:5.1f} -> {b[n]:5.1f} %   {b[n]-a[n]:+5.1f}  (95 %: {lo:+.1f} to {hi:+.1f}){'  <<' if lo>0 or hi<0 else ''}")
cmp(lambda r:r['b']==1,'AT A TURNED START, both modes')
for m in ('core.tdm','core.deathmatch'): cmp(lambda r:r['b']==1 and r['mode']==m,'at a turned start, '+m)
cmp(lambda r:r['b']==1 and r['at']>2,'at a turned start, after the opening tick')
cmp(lambda r:r['b']==0,'at the other fixed starts')
cmp(lambda r:r['b']==-1,'elsewhere')
cmp(lambda r:True,'ALL ARRIVALS on these maps')
print('\nby map, at a turned start (n old/new; dead within 5 s; hit; strikes first)')
for m in sorted({r['map'] for r in rows}):
    a=rates([r for r in rows if r['v']=='old' and r['b']==1 and r['map']==m]); b=rates([r for r in rows if r['v']=='new' and r['b']==1 and r['map']==m])
    if a and b: print(f"  {m:18s} {a['n']:5d}/{b['n']:<5d} dead {a['dead']:5.1f} -> {b['dead']:5.1f}   hit {a['hit']:5.1f} -> {b['hit']:5.1f}   first {a['firstmine']:5.1f} -> {b['firstmine']:5.1f}")
    else: print(f"  {m:18s} {a and a['n']} {b and b['n']}")
