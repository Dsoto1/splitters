import json,sys,collections as C,statistics as S,os
E='./'
O=json.load(open(E+'open.json'))['out']
def outer(o): return sum(1 for r in o['roof'] if r is None)==1
def fit(o): return all(o['fit'].values())
def dist(a,b): return ((a['at']['x']-b['at']['x'])**2+(a['at']['z']-b['at']['z'])**2)**.5
def lowwin(i,R=12):
    o=O[i]; f=min(x for x in o['floors'] if x is not None); r=[]
    for j,w in enumerate(O):
        if w['sill']<=0 or not outer(w) or None in w['floors'] or abs(min(w['floors'])-f)>1.5: continue
        if max(w['at']['y']-x for x in w['floors'])>=2.2: continue
        d=dist(o,w)
        if d<R: r.append((round(d,1),j,fit(w)))
    return sorted(r)
runs=[]
for f in sys.argv[1:]:
    runs+=json.load(open(f))
by=C.defaultdict(list)
for r in runs: by[(r['mode'],r['arm'])].append(r)
def ms(v): return f"{S.mean(v):.1f} ±{(S.stdev(v)/len(v)**.5 if len(v)>1 else 0):.1f}"
for k,rs in by.items():
    print('\n==',k,len(rs),'matches')
    print('kills',ms([r['kills'] for r in rs]),'takes',ms([sum(1 for f in r['flags'] if f[1]=='take') for r in rs]),'captures',ms([sum(1 for f in r['flags'] if f[1]=='capture') for r in rs]),'tick ms',ms([r['mean'] for r in rs]),'p95',ms([r['p95'] for r in rs]))
    T=[t for r in rs for t in r['tries']]; print('tries',len(T),dict(C.Counter(t['end'] for t in T)))
    wx=sum(1 for r in rs for c in r['cross'] if O[c[3]]['sill']>0); print('crossings',sum(len(r['cross']) for r in rs),'through windows',wx)
    L=[(r['seed'],l) for r in rs for l in r['loss']]
    at=[l for l in L if l[1]['o']>=0 and O[l[1]['o']]['sill']<=0 and outer(O[l[1]['o']])]
    print('losses',len(L),'within 5 m of an outer door',len(at),'while trying one',sum(1 for l in L if l[1]['ty'] is not None))
    def rep(key,R=60):
        n=0
        last=C.defaultdict(list)
        for s,l in sorted(at,key=lambda x:(x[0],x[1]['t'])):
            kk=(s,l['o'],key(l)); 
            if key(l) is not None and any(l['t']-t<=R*60 for t in last[kk]): n+=1
            last[kk].append(l['t'])
        return n
    print('again at the same door within 60 s: same side',rep(lambda l:l['team']),' same squad',rep(lambda l:l['sq']))
    pw=[l for _,l in at if any(fit(O[w]) for w in l['win'])]; print('door losses with an open low window within 12 m',len(pw))
    # what the 60 s/12 m rule prices: corridors within 12 m of the loss, and how far those pass from the door itself
    pr=oth=0
    for _,l in at:
        for tr in (l['cs'] or []):
            for a,b in tr:
                if a<12: pr+=1; oth+= b>3
    print('corridors priced by door losses',pr,'of those not through that door (>3 m off)',oth)
    tab=C.defaultdict(lambda:C.Counter())
    for r in rs:
        for t in r['tries']: tab[t['o']]['try']+=1; tab[t['o']][t['end']]+=1; tab[t['o']]['h']+=t['h']
        for l in r['loss']:
            if l['o']>=0: tab[l['o']]['L']+=1
        for l in r['hits']:
            if l['o']>=0: tab[l['o']]['hit']+=1
        for c in r['cross']: tab[c[3]]['x'+c[4]]+=1
    for s,key in (('most losses','L'),('most tries','try')):
        print(s)
        for i,c in sorted(tab.items(),key=lambda x:-x[1][key])[:12]:
            o=O[i]
            if o['sill']<=0 and outer(o): print(' ',i,o['style'],[round(v) for v in o['at'].values()],'w',round(o['w'],1),dict(c),'windows',lowwin(i)[:4])
