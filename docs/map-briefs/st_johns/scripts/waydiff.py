# waydiff.py <today.json> <draft.json> <map with the things>: how the ways change, by kind of goal
import json,sys,collections
a=json.load(open(sys.argv[1]))['R']; b=json.load(open(sys.argv[2]))['R']; K={e['id']:e for e in json.load(open(sys.argv[3]))['entities']}
c=[k for k in a if a[k] is not None and b.get(k) is not None]; print('ways',len(a),len(b),'both',len(c),'lost',[k for k in a if a[k] is not None and b.get(k) is None][:5],'new',[k for k in b if k not in a][:3])
kind=lambda k: K.get(k.split(' -> ')[1],{}).get('kind')
def show(n,ks):
    d=sorted((round(b[k]-a[k],2),k,a[k],b[k]) for k in ks)
    if d: print(n,len(d),'mean %+.2f'%(sum(x[0] for x in d)/len(d)),'| >5 longer',sum(x[0]>5 for x in d),'| >5 shorter',sum(x[0]<-5 for x in d),'| longest',d[-1],'| shortest',d[0])
show('all',c); [show(t,[k for k in c if kind(k)==t]) for t in ('flag','hill','pickup','mount')]
fl=[k for k in c if K.get(k.split(' -> ')[0],{}).get('kind')=='flag']; print('flag to flag',[(a[k],b[k]) for k in fl])
G=collections.defaultdict(list); [G[k.split(' -> ')[1]].append((a[k],b[k])) for k in c if K.get(k.split(' -> ')[0],{}).get('kind')=='spawn']
for g,v in sorted(G.items()):
    x=sum(p for p,_ in v)/len(v); y=sum(q for _,q in v)/len(v)
    if abs(y-x)>3: print('  ',g,K[g].get('item') or K[g].get('model') or K[g]['kind'],'mean %.0f -> %.0f'%(x,y))
