import json,sys,collections as C
d=json.load(open(sys.argv[1]));T=float(sys.argv[2]) if len(sys.argv)>2 else 20000
for v in d['views']:
    R=v['rows'];K=v['kinds'];tot=len(R);M=[r for r in R if not r['pass']];print('==',d['map'],v['at'],'total',tot,'main',len(M),'zones',v.get('zones'))
    P=C.Counter(r['pass'] for r in R);print('  passes',dict(P))
    for p in('DepthRenderer','volumetricLightScatteringMap'):
        q=[r for r in R if r['pass']==p];print('  ',p,len(q),'asked copy by copy: kept',sum(r.get('needs') is True for r in q),'dropped',sum(r.get('needs') is False for r in q),'single things',sum(r.get('needs') is None for r in q))
    kind=lambda k:'props' if k.startswith('merged') else 'still' if k.startswith('still') else 'plants' if k.startswith('foliage') else 'trees map' if k.startswith('env0') else 'trees border' if k.startswith('env') else 'batch'
    full=lambda k:K[k][4] if len(K[k])>4 else K[k][1]
    s=C.defaultdict(lambda:[0,0,0,0]); g=C.defaultdict(list)
    for r in M:
        if r.get('key'):g[r['key']].append(r)
    for k,rs in g.items():
        a=s[kind(k)];a[0]+=len(rs);seen=sum(r['idx']//3*r['inst'] for r in rs);
        if full(k)<=T and len(rs)>1:a[1]+=len(rs)-1;a[2]+=K[k][1]-seen
        a[3]+=1
    for k,a in s.items():print(f'   {k:13s} draws {a[0]:4d}, kinds {a[3]:3d}, light ones joined saves {a[1]:3d} for {a[2]/1e3:.0f}k more triangles')

    light=lambda k:k and full(k)<=T
    def after(p,i):
        q=[r for r in R if r['pass']==p];one={r['key'] for r in q if light(r.get('key'))};
        return len(q),sum(1 for r in q if not light(r.get('key')) and r.get('needs') is not False)+sum(1 for k in one if len(K[k])<4 or K[k][i])
    print('   both: depth %d -> %d, shafts %d -> %d'%(*after('DepthRenderer',2),*after('volumetricLightScatteringMap',3)))
