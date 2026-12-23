import json,glob,statistics as st,collections as C
F='/tmp/claude-0/s/635851531484/scratchpad/foot/'
def rd(a):
    o={}
    for x in(a,a+'2'):
        for f in glob.glob(f'{F}{x}/maw-*.json'):
            d=json.load(open(f));r=(d if isinstance(d,list) else d.get('rows') or d.get('runs'))[0];o[r['seed']]=r
    return o
R={a:rd(a) for a in('old','today','crowd')}
G={'stuck':lambda r:sum(b['stuck'] for b in r['bots']),'loops':lambda r:sum(b['loops'] for b in r['bots']),'kills':lambda r:r['kills'],'captures':lambda r:r['captures'],'k/alive':lambda r:r['kills']*60/sum(b['alive'] for b in r['bots'])}
for lab,rng in(('1-12',range(1,13)),('13-24',range(13,25)),('1-24',range(1,25))):
    for n,g in G.items():
        o=[f"{lab} {n}: "+' '.join(f"{a} {sum(g(R[a][s]) for s in rng if s in R[a]):.1f}" for a in R)]
        for a,b in(('old','today'),('today','crowd')):
            d=[g(R[b][s])-g(R[a][s]) for s in rng if s in R[a] and s in R[b]]
            if len(d)>2:o.append(f"{a}->{b} {st.mean(d):+.2f} ±{2.1*st.stdev(d)/len(d)**.5:.2f} (up {sum(x>0 for x in d)}/{len(d)})")
        print(' | '.join(o))
for a in R:
    k=C.Counter()
    for r in R[a].values():
        for s,n in r['stuckAt']:k[s.rsplit(' ',1)[0]]+=n
    print(a,k.most_common(7))
