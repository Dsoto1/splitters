# Small, standard and large bots, before and after, on the matches both sides have; the range is a bootstrap over matches (95 %).
# python3 size.py '<before glob>' '<after glob>'
import random
import json,glob,collections
import gzip, sys
K=lambda r:(r['map'],r['mode'],r.get('set'),r['seed']); T={'tickMs','tickP95','thinkMs'}
load=lambda p:{K(r):r for f in glob.glob(p) for r in json.load(gzip.open(f) if f.endswith('.gz') else open(f))}
def strip(o): return {k:strip(v) for k,v in o.items() if k not in T} if isinstance(o,dict) else [strip(x) for x in o] if isinstance(o,list) else o
a=load')[0])
a=load(sys.argv[1]); b=load(sys.argv[2]); K=sorted(set(a)&set(b))
print('matches on both sides',len(K),'| identical',sum(strip(a[k])==strip(b[k]) for k in K))
random.seed(1); D=[[random.choice(range(len(K))) for _ in K] for _ in range(1000)]
def winner(r):
    t=r.get('teams') or {}
    s=sorted(t.items(),key=lambda x:-x[1]); return s[0][0] if len(s)>1 and s[0][1]>s[1][1] else None
def cell(r,z):
    w=winner(r); o=[0]*7
    for x in r['bots']:
        if z and x.get('size')!=z: continue
        o=[p+q for p,q in zip(o,(x['kills'],x['deaths'],x['alive'],1,x['team']==w if w else 0,1 if w else 0,0))]
    if not z: o[6]=r['spawnDeaths']
    return o
def show(name,f,z,modes=None):
    A=[cell(a[k],z) if not modes or k[1] in modes else [0]*7 for k in K]; B=[cell(b[k],z) if not modes or k[1] in modes else [0]*7 for k in K]
    su=lambda R,I:[sum(R[i][j] for i in I) for j in range(7)]
    I=range(len(K))
    try: x,y=f(su(A,I)),f(su(B,I)); d=sorted(f(su(B,i))-f(su(A,i)) for i in D)
    except ZeroDivisionError: return
    print(f'  {name:26s} {x:8.2f} -> {y:8.2f}   {y-x:+.2f} [{d[25]:+.2f}, {d[974]:+.2f}]{"  *" if d[25]*d[974]>0 else ""}')
M={'kills a bot-minute':lambda s:60*s[0]/s[2],'deaths a bot-minute':lambda s:60*s[1]/s[2],'seconds alive a death':lambda s:s[2]/s[1],'fights won %':lambda s:100*s[0]/(s[0]+s[1]),'on the winning team %':lambda s:100*s[4]/s[5]}
for z in ('small','standard','large'):
    print(z)
    for n,f in M.items(): show(n,f,z)
print('all, by mode: kills a bot-minute; spawn deaths % of deaths')
for m in sorted({k[1] for k in K}): show(m,M['kills a bot-minute'],None,{m}); show(m+' spawn',lambda s:100*s[6]/s[1],None,{m})
print('all'); show('kills a bot-minute',M['kills a bot-minute'],None); show('spawn deaths %',lambda s:100*s[6]/s[1],None)
tk=lambda R,w:sum(R[k]['weaponKills'].get(w,0) for k in K)
print('kills by weapon, most changed'); W={w for k in K for w in {**a[k]['weaponKills'],**b[k]['weaponKills']}}
for w in sorted(W,key=lambda w:-abs(tk(b,w)-tk(a,w)))[:12]: print('  ',w,tk(a,w),'->',tk(b,w))
print('winner known in',sum(winner(a[k]) is not None for k in K),'matches')
