import json,math,sys
d=json.load(open(sys.argv[1])); g={m:x['name'] for x in d['groups'] for m in x['members']}
B=[]
for e in d['entities']:
    if e['kind']!='block': continue
    p,s=e['position'],e['size']; t=(e.get('pitch') or 0,e.get('roll') or 0,e.get('yaw') or 0); rot=any(abs(a)>1e-6 for a in t)
    hx,hy,hz=[v/2 for v in s]; cy=p[1]+hy
    if rot:
        # extents of a rotated box
        cp,sp=math.cos(t[0]),math.sin(t[0]);cr,sr=math.cos(t[1]),math.sin(t[1]);c,S=math.cos(t[2]),math.sin(t[2])
        X=[(x*hx,y*hy,z*hz) for x in(-1,1) for y in(-1,1) for z in(-1,1)]; Q=[]
        for x,y,z in X:
            x,y=x*cr-y*sr,x*sr+y*cr; y,z=y*cp-z*sp,y*sp+z*cp; x,z=x*c+z*S,-x*S+z*c; Q.append((x,y,z))
        hx,hy,hz=[max(q[i] for q in Q) for i in range(3)]
    B.append(dict(id=e['id'][6:],m=e['material'][5:],t=e.get('tint'),rot=rot,a=(p[0]-hx,cy-hy,p[2]-hz),b=(p[0]+hx,cy+hy,p[2]+hz)))
E=.004
def ov(a,b,i): return min(a['b'][i],b['b'][i])-max(a['a'][i],b['a'][i])
def sh(b): return f"{b['id']} {b['m']} {b['t']} "+' '.join(f"{b['a'][i]:.2f}..{b['b'][i]:.2f}" for i in range(3))+(' tilted' if b['rot'] else '')+' ['+g.get('block_'+b['id'],'-')+']'
def solid(x,y,z): return any(c['a'][0]<x<c['b'][0] and c['a'][1]<y<c['b'][1] and c['a'][2]<z<c['b'][2] for c in B if not c['rot'])
print('--- corner only')
for i,a in enumerate(B):
    for b in B[i+1:]:
        if a['rot'] or b['rot'] or abs(ov(a,b,0))>E or abs(ov(a,b,2))>E or ov(a,b,1)<.8: continue
        x=max(a['a'][0],b['a'][0]); z=max(a['a'][2],b['a'][2]); y=(max(a['a'][1],b['a'][1])+min(a['b'][1],b['b'][1]))/2
        n=[solid(x+i*.05,y,z+j*.05) for i,j in((1,1),(1,-1),(-1,1),(-1,-1))]
        if sum(n)==2: print(sh(a),'|',sh(b),f'at {x:.2f},{z:.2f}')
print('--- touches nothing')
for a in B:
    if not any(b is not a and all(ov(a,b,i)>-E for i in range(3)) for b in B): print(sh(a))
print('--- foot hangs 1 to 30 cm over what is under it')
for a in B:
    if a['b'][0]-a['a'][0]<.15 or a['b'][2]-a['a'][2]<.15 or a['rot']and False: continue
    if a['b'][1]-a['a'][1]<.6: continue
    cx,cz=(a['a'][0]+a['b'][0])/2,(a['a'][2]+a['b'][2])/2
    under=[b for b in B if b is not a and not b['rot'] and b['a'][0]<cx<b['b'][0] and b['a'][2]<cz<b['b'][2] and b['b'][1]<=a['a'][1]+E]
    if under:
        gap=a['a'][1]-max(b['b'][1] for b in under)
        if .01<gap<.31: print(f'{gap:.2f}',sh(a))
print('--- slits: side by side faces 1 to 25 cm apart, both taller than 1 m')
for i,a in enumerate(B):
    for b in B[i+1:]:
        if a['rot'] or b['rot'] or ov(a,b,1)<1: continue
        for k,o in((0,2),(2,0)):
            if ov(a,b,o)>.25 and -.25<ov(a,b,k)<-.01:
                y=(max(a['a'][1],b['a'][1])+min(a['b'][1],b['b'][1]))/2; m=(max(a['a'][k],b['a'][k])+min(a['b'][k],b['b'][k]))/2; n=(max(a['a'][o],b['a'][o])+min(a['b'][o],b['b'][o]))/2
                if not solid(*( (m,y,n) if k==0 else (n,y,m))): print(f'{-ov(a,b,k):.2f}',sh(a),'|',sh(b))
print('--- tilted'); print(len([1 for b in B if b['rot']]))
for b in B:
    if b['rot'] and b['b'][1]-b['a'][1]>.3: print(sh(b))
