import json,sys,os,statistics as S,collections as C,random
R=json.load(open('s-test.json'))+(json.load(open('s-rest.json')) if os.path.exists('s-rest.json') else [])
W=(40,36,25); L=[dict(l,seed=r['seed']) for r in R for l in r['loss'] if l['o'] in W and l.get('at')]
X=[dict(e,seed=r['seed']) for r in R for e in r['expo']]; A=[l for r in R for l in r['loss'] if l['o'] not in W and l.get('kd') is not None]
# exposure sample lost within 2 s?
D=C.defaultdict(list)
for r in R:
    for l in r['loss']: D[(r['seed'],l['s'])].append(l['t'])
for e in X: e['lost']=any(0<t-e['t']<=120 for t in D[(e['seed'],e['s'])])
def pc(n,d): return f"{n}/{d} = {100*n/max(1,d):.0f} %"
def saw(l):
    k,v=l['kSaw'],l['vSaw']
    if k is None and v is None: return 'neither'
    if v is None: return 'victim never'
    if k is None: return 'victim first'
    return 'killer first' if k>v+6 else 'victim first' if v>k+6 else 'same'
print(len(R),'matches',len(L),'losses at the three',C.Counter(l['o'] for l in L))
def block(n,LL):
    print('==',n,len(LL)); N=len(LL)
    print(' saw',C.Counter(map(saw,LL))); q=[l['kd'] for l in LL if l['kd'] is not None]; print(' killer dist quart',S.quantiles(q,n=4))
    a=[l['at'] for l in LL if l.get('at')]
    if not a: return
    m=len(a)
    print(' target is killer',pc(sum(l['tgt']==l['k'] for l in LL),N),' has no target',pc(sum(l['tgt'] is None for l in LL),N))
    print(' doing',C.Counter(x['doing'] for x in a).most_common(9)); print(' side',C.Counter(x['side'] for x in a))
    print(' in opening (1 m)',pc(sum(abs(x['sd'])<1 and x['lat']<x['w']/2+.2 for x in a),m),' slow <1.5',pc(sum(x['v']<1.5 for x in a),m),' run >4.5',pc(sum(x['v']>4.5 for x in a),m))
    print(' toward(>.5)',pc(sum(x['nearer']>.5 for x in a),m),' away',pc(sum(x['nearer']<-.5 for x in a),m))
    print(' alone',pc(sum(x['co']==0 for x in a),m),' seen by 2+',pc(sum(x['seen']>1 for x in a),m),' by 3+',pc(sum(x['seen']>2 for x in a),m),'median seen/sees',S.median(x['seen'] for x in a),S.median(x['sees'] for x in a))
    print(' killer same side as victim',pc(sum(l.get('ks') is not None and l['ks']*l['at']['sd']>0 for l in LL),N),' killer doing',C.Counter(l['kdoing'] for l in LL).most_common(4))
block('all three',L)
for w in W: block(w,[l for l in L if l['o']==w])
block('elsewhere',[dict(l) for l in A])
print('== moments seen by an enemy at the three:',len(X),'lost within 2 s',pc(sum(e['lost'] for e in X),len(X)))
def risk(n,f):
    g=C.defaultdict(list); m=C.defaultdict(lambda:C.defaultdict(lambda:[0,0]))
    for e in X: k=f(e); g[k].append(e['lost']); c=m[k][e['seed']]; c[0]+=e['lost']; c[1]+=1
    print('--',n)
    for k in sorted(g,key=str):
        if len(g[k])<20: continue
        b=[]
        rnd=random.Random(1); ss=sorted({e['seed'] for e in X})
        for _ in range(1000):
            a=t=0
            for s in rnd.choices(ss,k=len(ss)): c=m[k].get(s,(0,0)); a+=c[0]; t+=c[1]
            b.append(100*a/max(1,t))
        b.sort(); print(f"   {str(k):34} {len(g[k]):5} {100*sum(g[k])/len(g[k]):5.1f} % [{b[25]:.1f}, {b[975]:.1f}]")
spd=lambda e:'slow' if e['v']<1.5 else 'run' if e['v']>4.5 else 'walk'
inn=lambda e:'opening' if abs(e['sd'])<1 and e['lat']<e['w']/2+.2 else e['side']
hp=lambda e:'hp<40' if e['hp']<40 else 'hp 40+'
risk('place',inn); risk('speed',spd); risk('place, speed',lambda e:(inn(e),spd(e))); risk('door, place',lambda e:(e['o'],inn(e)))
risk('company',lambda e:min(e['co'],3)); risk('enemies seeing',lambda e:min(e['seen'],5)); risk('hp',hp); risk('doing',lambda e:e['doing'])
risk('place by enemies',lambda e:(inn(e),'1' if e['seen']==1 else '2' if e['seen']==2 else '3+'))
risk('sees none',lambda e:('blind' if e['sees']==0 else 'sees'))
risk('healthy: place, speed',lambda e:(hp(e),inn(e),spd(e)))
risk('heading, outside',lambda e:(e['side'],'toward' if e['nearer']>.5 else 'away' if e['nearer']<-.5 else 'along'))
