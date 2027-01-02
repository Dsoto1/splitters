import json,sys,collections as C,statistics as S
E='/tmp/claude-0/s/635851531484/scratchpad/ent/'; O=json.load(open(E+'open.json'))['out']
D={i for i,o in enumerate(O) if o['sill']<=0 and sum(r is None for r in o['roof'])==1}
def load(fs): return {r['seed']:r for f in fs.split(',') for r in json.load(open(E+f+'.json')) if 'seed' in r}
def per(r):
    at=[l for l in r['loss'] if l['o'] in D]; last=C.defaultdict(list); rep=0
    for l in sorted(at,key=lambda l:l['t']):
        k=(l['o'],l['team']); rep+=any(l['t']-t<=3600 for t in last[k]); last[k].append(l['t'])
    T=r['tries']; n=max(1,len(T)); fl=C.Counter(f[1] for f in r['flags'])
    return dict(kills=r['kills'],door_losses=len(at),repeats=rep,hits_at_doors=sum(h['o'] in D for h in r['hits']),tries=len(T),in_pct=100*sum(t['end']=='in' for t in T)/n,lost_pct=100*sum(t['end']=='lost' for t in T)/n,stalls=sum(t['end']=='stall' for t in T),takes=fl['take'],captures=fl['capture'],tick_ms=r['mean'],p95_ms=r['p95'])
a,b=load(sys.argv[1]),load(sys.argv[2]); ss=sorted(set(a)&set(b)); A=[per(a[s]) for s in ss]; B=[per(b[s]) for s in ss]
import math
t={5:2.78,10:2.26,20:2.09,40:2.02}.get(len(ss),2.1)
print(len(ss),'pairs')
for k in A[0]:
    d=[y[k]-x[k] for x,y in zip(A,B)]; m=S.mean(d); c=t*S.stdev(d)/math.sqrt(len(d)) if len(d)>1 else 0
    print(f"{k:14} {S.mean([x[k] for x in A]):8.2f} -> {S.mean([x[k] for x in B]):8.2f}  diff {m:+7.2f} [{m-c:+.2f}, {m+c:+.2f}]",'*' if abs(m)>c and c else '')
