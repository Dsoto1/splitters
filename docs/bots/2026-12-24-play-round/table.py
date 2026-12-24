# table.py <dir>: arm A (without) against arm B (with), as lane A's table: by map, over all, paired by map and by match.
import json, glob, sys, math, collections
D=sys.argv[1]
def load(arm):
    out={}
    for f in sorted(glob.glob(f'{D}/{arm}-*-*.json')):
        for m in json.load(open(f)):
            k=(m['map'],m['mode'],m['seed']); assert k not in out,(arm,k); out[k]=m
    return out
A,B=load('A'),load('B'); K=sorted(set(A)&set(B)); print(f'A {len(A)}, B {len(B)}, in both {len(K)}; only one side: {sorted(set(A)^set(B))[:5]}')
s=lambda ms,f: sum(f(m) for m in ms)
def row(ms):
    n=len(ms); alive=s(ms,lambda m:sum(b['alive'] for b in m['bots']))
    q=s(ms,lambda m:m.get('navQueries') or 0)
    return dict(kpm=s(ms,lambda m:m['kills']/(m['seconds']/60))/n, stuck=s(ms,lambda m:sum(b['stuck'] for b in m['bots']))/n,
      idle=100*s(ms,lambda m:sum(b['idle'] for b in m['bots']))/alive, calm=100*s(ms,lambda m:sum(b['idleCalm'] for b in m['bots']))/alive,
      fails=100*s(ms,lambda m:m.get('navFails') or 0)/max(1,q), cov=100*s(ms,lambda m:m.get('coverage') or 0)/n,
      sd=s(ms,lambda m:m.get('spawnDeaths') or 0)/n, caps=s(ms,lambda m:m.get('captures') or 0)/n, tick=s(ms,lambda m:m['tickMs'])/n, think=s(ms,lambda m:m.get('thinkMs') or 0)/n)
def won(m):
    t=m.get('teams')
    if not t or len(t)<2: return None
    v=sorted(t.items(),key=lambda x:-x[1]); return 'draw' if v[0][1]==v[1][1] else v[0][0]
F=[('kpm','kills/min','{:.1f}'),('stuck','stuck','{:.1f}'),('idle','idle %','{:.1f}'),('fails','failed %','{:.2f}'),('cov','ground %','{:.1f}'),('sd','spawn deaths','{:.1f}')]
maps=sorted({k[0] for k in K}); diffs=collections.defaultdict(list); same=tot=ident=0
def line(name,ks):
    a,b=row([A[k] for k in ks]),row([B[k] for k in ks])
    print(f"| {name} ({len(ks)}) | "+' | '.join(f"{x.format(a[f])} → {x.format(b[f])}" for f,_,x in F)+' |',end=' '); return a,b
print('| map | '+' | '.join(l for _,l,_ in F)+' | won by |')
for m in maps:
    ks=[k for k in K if k[0]==m]; a,b=line(m,ks)
    for f in a: diffs[f].append(b[f]-a[f])
    wa,wb=collections.Counter(won(A[k]) for k in ks if won(A[k])),collections.Counter(won(B[k]) for k in ks if won(B[k]))
    print(', '.join(f'{t} {wa[t]} → {wb[t]}' for t in sorted(set(wa)|set(wb))))
line('ALL',K); print()
for m in sorted({k[1] for k in K}): line(m,[k for k in K if k[1]==m]); print()
for k in K:
    if won(A[k]): tot+=1; same+=won(A[k])==won(B[k])
    c=lambda m:{x:y for x,y in m.items() if x not in ('tickMs','tickP95','thinkMs')}
    ident+=c(A[k])==c(B[k])
print(f'same winner or a draw both times: {same} of {tot}; matches the same to the last number: {ident} of {len(K)}')
print('by map, mean change ± standard error:')
for f,l,_ in F+[('caps','captures',''),('tick','tick ms',''),('think','think ms','')]:
    d=diffs[f]; n=len(d); mu=sum(d)/n; se=math.sqrt(sum((x-mu)**2 for x in d)/(n-1)/n) if n>1 else 0; print(f'  {l}: {mu:+.2f} ± {se:.2f}')
print('sums: '+', '.join(f"{l} {s([A[k] for k in K],g)} → {s([B[k] for k in K],g)}" for l,g in [('kills',lambda m:m['kills']),('spawn deaths',lambda m:m.get('spawnDeaths') or 0),('captures',lambda m:m.get('captures') or 0),('failed searches',lambda m:m.get('navFails') or 0)]))
