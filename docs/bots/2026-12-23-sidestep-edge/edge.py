# python3 edge.py: matches with and without the change, pair by pair (the ROW lines of zz-walk.ts)
import glob,json,os,math,statistics as st
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'edge/')
def row(p):
    for l in open(p):
        if l.startswith('ROW'): return json.loads(l[4:])
def cmp(t,a,b,skip=()):
    fs=[os.path.basename(f) for f in sorted(glob.glob(S+b+'/*.err'))]; fs=[f for f in fs if f.rsplit('-',1)[0] not in skip]
    P=[(row(S+a+'/'+f),row(S+b+'/'+f)) for f in fs]
    print('\n'+t,len(P),'matches, the same',sum(x==y for x,y in P)); P=[(x,y) for x,y in P]
    for k in('kills','falls','stuck','loops','aliveMin'):
        d=[y[k]-x[k] for x,y in P]; print('  %-9s %6.0f -> %6.0f  %+.2f ± %.2f a match'%(k,sum(x[k] for x,y in P),sum(y[k] for x,y in P),st.mean(d),2*st.stdev(d)/math.sqrt(len(d))))
    if len(P)<20: return
    from collections import defaultdict
    M=defaultdict(int)
    for f,(x,y) in zip(fs,P): M[f.rsplit('-',1)[0]]+=y['falls']-x['falls']
    print({k:v for k,v in M.items() if v})
cmp('all maps','off','on'); cmp('without Erosion and Void Yard','off','on',('erosion','void_yard')); cmp('Erosion','off','on',[os.path.basename(f).rsplit('-',1)[0] for f in glob.glob(S+'on/*.err') if 'erosion' not in f]) if 0 else None
cmp('Void Yard','voff','von')
