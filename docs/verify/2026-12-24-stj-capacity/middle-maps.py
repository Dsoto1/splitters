# Every public map with and without squares about its middle, from squares.mjs' counts (NAMES=1): r7-<low|high>-<zero|middle>-<part>.json in the current folder.
# Prints the sums, the maps that got dearer anywhere, and a line for each map with over 5 % more triangles.
import json,re
N=re.compile(r'splat_|zone_smoke|pickupBatch|pickupShape|debris|puff|static_guns|static_pickups|sc_train|sc_trap|flag_embers|lootOutline|disc_|discRim|sc_plate|ammobox|_holes|mount_|avatar|char')
def keep(r):
    # what stands on the map only; named draws brought to the picture's own count where the two differ (another picture's names)
    o=[]
    for i,k0 in((0,'draws'),(1,'tris')):
        a=sum(v[i] for v in r['who'].values()); k=sum(v[i] for k,v in r['who'].items() if not N.search(k)); o.append(k*r['now'][k0]/a if a else 0)
    return tuple(o)
def load(q,w,ps):
    o={}
    for p in ps:
        for m in json.load(open(f'r7-{q}-{w}-{p}.json')):
            o[m['map']]={r['name']:keep(r) for r in m['rows']}
    return o
ms=lambda d,t:.03336*d+1.2235e-6*t
for q,ps in(('low',(1,2,3)),('high',(1,'1b',2,3))):
    a,b=load(q,'zero',ps),load(q,'middle',ps); R=[]
    for m in a:
        n=len(a[m]); D=[sum(x[m][k][i] for k in a[m])/n for i in(0,1) for x in(a,b)]
        w=max((ms(b[m][k][0]-a[m][k][0],b[m][k][1]-a[m][k][1]),k) for k in a[m]); xa=max(ms(*v) for v in a[m].values()); xb=max(ms(*v) for v in b[m].values())
        R.append((m,D[0],D[1],100*(D[1]/D[0]-1),max(v[0] for v in a[m].values()),max(v[0] for v in b[m].values()),D[2],D[3],100*(D[3]/D[2]-1),ms(D[1]-D[0],D[3]-D[2]),w,xb-xa))
    t=[sum(r[i] for r in R) for i in(1,2,6,7)]
    print('==',q,len(R),'maps draws %+.1f%% tris %+.1f%%'%(100*(t[1]/t[0]-1),100*(t[3]/t[2]-1)),'mean ms',round(sum(r[9] for r in R)/len(R),2),'maps dearer in ms',[(r[0],round(r[9],2)) for r in R if r[9]>0.005],'dearest place dearer in ms',[(r[0],round(r[11],2)) for r in R if r[11]>0.03])
    for r in sorted(R,key=lambda r:-r[8]):
        if r[8]>5 or r[5]>r[4] or r[2]>r[1]+.05: print('%-18s %.1f->%.1f (%+.0f%%) dearest %d->%d tris %dk->%dk %+.1f%% | ms %+.2f worst place %+.2f %s | dearest ms %+.2f'%(*r[:6],r[6]/1e3,r[7]/1e3,r[8],r[9],*r[10],r[11]))
    print('best',[(r[0],round(r[3])) for r in sorted(R,key=lambda r:r[3])[:10]])
print('\n| Map | Triangles | Which | Place with the largest rise | Draws, mean | ms by the phone |\n|---|---|---|---|---|---|')
def raw(q,w,ps):
    return {m['map']:{r['name']:r for r in m['rows']} for p in ps for m in json.load(open(f'r7-{q}-{w}-{p}.json'))}
def kind(k):
    x=re.search(r'env_.*_l(\d)_',k)
    return f"plants, level {int(x[1])+1}" if x else 'walls and floors' if 'map_merged' in k else 'joined furniture' if 'static' in k else 'other'
for q,ps in(('low',(1,2,3)),('high',(1,'1b',2,3))):
    A,B=raw(q,'zero',ps),raw(q,'middle',ps)
    for m in sorted(A):
        if m=='bunker_cross': continue
        a={k:keep(r) for k,r in A[m].items()}; b={k:keep(r) for k,r in B[m].items()}; n=len(a); ta,tb=[sum(v[1] for v in x.values()) for x in(a,b)]
        if tb<=1.05*ta: continue
        s={}
        for k in a:
            for x,g in((A,-1),(B,1)):
                for w,v in x[m][k]['who'].items():
                    if not N.search(w): s[kind(w)]=s.get(kind(w),0)+g*v[1]
        top=sorted(s.items(),key=lambda x:-x[1])[:2]; k=max(a,key=lambda k:b[k][1]-a[k][1]); da,db=[sum(v[0] for v in x.values())/n for x in(a,b)]
        print(f"| {m} ({q}) | {ta/n/1e3:.0f}k → {tb/n/1e3:.0f}k (+{100*(tb/ta-1):.1f} %) | {', '.join(f'{g} {100*v/ta:+.0f} %' for g,v in top if v>0)} | {k}, {a[k][1]/1e3:.0f}k → {b[k][1]/1e3:.0f}k | {da:.0f} → {db:.0f} | {ms(db-da,(tb-ta)/n):+.2f} |")
