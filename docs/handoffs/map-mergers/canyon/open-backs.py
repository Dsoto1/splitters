# python3 open-backs.py <map.json> [how many to name] [fix]   (from the repository's root)
# Open edges (one triangle only) of each rock piece, in the game's own axes (x mirrored).
import json,struct,collections,sys,builtins
W='packages/client/public/kit/'
def mesh(model):
    b=builtins.open(W+model.replace('kit.','')+'.limestone.glb','rb').read(); l=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+l]); B=b[20+l+8:]
    n0=j['nodes'][j['scenes'][0]['nodes'][0]]; mi=next(n for n in j['nodes'] if 'mesh' in n); T=mi.get('translation',[0,0,0]); Sc=mi.get('scale',[1,1,1]); V=[];F=[]
    for p in j['meshes'][mi['mesh']]['primitives']:
        a=j['accessors'][p['attributes']['POSITION']]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',12); base=len(V)
        V+=[tuple(c*Sc[k]+T[k] for k,c in enumerate(struct.unpack_from('<3f',B,o+i*st))) for i in range(a['count'])]
        a=j['accessors'][p['indices']]; v=j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); f={5123:'H',5125:'I',5121:'B'}[a['componentType']]
        I=struct.unpack_from('<%d%s'%(a['count'],f),B,o); F+=[tuple(base+q for q in I[k:k+3]) for k in range(0,len(I),3)]
    return [(-x,y,z) for x,y,z in V],F
def opened(model):
    V,F=mesh(model); K=[tuple(round(c,2) for c in v) for v in V]; E=collections.Counter()
    for f in F:
        for a,b in ((0,1),(1,2),(2,0)):
            p,q=K[f[a]],K[f[b]]
            if p!=q: E[tuple(sorted((p,q)))]+=1
    return [e for e,n in E.items() if n==1]
# Every rock piece's open edges (its unseen back) that stand over the ground, so that they could be seen from behind.
import math
d=json.load(open(sys.argv[1])); t=d['terrain']; H_=t['heights']
def ground(x,z):
    fx=(x-t['origin'][0])/t['spacing'];fz=(z-t['origin'][1])/t['spacing'];c=max(0,min(t['cols']-2,int(fx)));q=max(0,min(t['rows']-2,int(fz)));u=fx-c;w=fz-q
    h=lambda a,b:H_[b*t['cols']+a]/100; a,b,e,f=h(c,q),h(c+1,q),h(c,q+1),h(c+1,q+1)
    return t.get('baseY',0)+((a*(1-u-w)+b*u+e*w) if u+w<=1 else (f*(u+w-1)+e*(1-u)+b*(1-w)))
g={i:G.get('name') for G in d.get('groups',[]) for i in G.get('members',[])}
P={}; out=collections.defaultdict(list)
for e in d['entities']:
    if e['kind']!='prop' or not e['model'].startswith('kit.crag') or 'boulder' in e['model'] or e.get('scale',1)<1.3 or 'behind the ledge' in g.get(e['id'],''): continue
    m=e['model']
    if m not in P:
        co='corner' in m or m.endswith('.end'); P[m]=[tuple((a+b)/2 for a,b in zip(p,q)) for p,q in opened(m)]; P[m]=[p for p in P[m] if p[2]<=-0.5 and (not co or p[0]<=-0.5) and p[1]>0.5]
    k=e.get('scale',1); c,s=math.cos(e['yaw'])*k,math.sin(e['yaw'])*k; X,Y,Z=e['position']; w=(-9,); n=0
    for x,y,z in P[m]:
        wx,wz=X+x*c+z*s,Z-x*s+z*c; gap=Y+y*k-ground(wx,wz); n+=gap>0.15; w=max(w,(round(gap,2),round(wx,1),round(wz,1)))
    out[g.get(e['id'],'?')].append((w,n,len(P[m]),m[9:]))
T=0
for k,v in out.items():
    b=sorted((x for x in v if x[0][0]>0.15),reverse=True); T+=len(b); print(f'{k}: {len(v)} pieces, {len(b)} open; ',[(x[0],x[3]) for x in b[:int(sys.argv[2]) if len(sys.argv)>2 else 8]])
print('all open',T)
if len(sys.argv)>3:
    F={}; ox,oz=t['origin'];sp=t['spacing']
    for e in d['entities']:
        if e['kind']!='prop' or e['model'] not in P or e.get('scale',1)<1.3 or 'behind the ledge' in g.get(e['id'],''): continue
        k=e.get('scale',1); c,s=math.cos(e['yaw']),math.sin(e['yaw']); X,Y,Z=e['position']
        for x,y,z in P[e['model']]:
            wx,wz=X+(x*c+z*s)*k,Z+(-x*s+z*c)*k; Yt=Y+y*k
            if Yt-ground(wx,wz)<=0.3: continue
            i,q=int((wx-ox)//sp),int((wz-oz)//sp)
            for a,b in ((i,q),(i+1,q),(i,q+1),(i+1,q+1)):
                gx,gz=ox+a*sp,oz+b*sp; dx,dz=gx-X,gz-Z; lx,lz=dx*c-dz*s,dx*s+dz*c; co='corner' in e['model'] or e['model'].endswith('.end')
                if lz<=-0.3*k and (not co or lx<=-0.3*k) and H_[b*t['cols']+a]/100<Yt: F[(gx,gz)]=max(F.get((gx,gz),-99),Yt)
    print('CLOSE',json.dumps([[x,z,math.ceil(y*10)/10] for (x,z),y in sorted(F.items())]))
