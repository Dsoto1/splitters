"""MOUNT-EAR's 368 beside main's: python3 earcmp.py <off dir> <on dir> <maps dir>"""
import json,glob,math,sys,os,hashlib
LOOSE={'tickMs','tickP95','thinkMs'}
def rows(d): return {f"{r['mode']} {r['map']} {r['seed']}":r for f in glob.glob(d+'/s*.json') for r in json.load(open(f))}
a,b=rows(sys.argv[1]),rows(sys.argv[2]); ks=sorted(a.keys()&b.keys()); print(len(a),len(b),'both',len(ks))
ROOF={'tank','hauler','armored_rover','gunship'}; roof=set(); other=set()
for f in glob.glob(sys.argv[3]+'/*.json'):
    d=json.load(open(f)); m={e.get('model') for e in d.get('entities',[]) if isinstance(e,dict) and e.get('kind')=='mount'}
    (roof if m&ROOF else other if m else set()).add(os.path.basename(f)[:-5])
mp=lambda k:k.split()[1]
strip=lambda v:{k:strip(x) for k,x in v.items() if k not in LOOSE} if isinstance(v,dict) else [strip(x) for x in v] if isinstance(v,list) else v
same=lambda k:json.dumps(strip(a[k]),sort_keys=True)==json.dumps(strip(b[k]),sort_keys=True)
for n,g in (('no mount at all',[k for k in ks if mp(k) not in roof|other]),('other mounts',[k for k in ks if mp(k) in other]),('a roof gun or gunship on the map',[k for k in ks if mp(k) in roof])):
    print(n,len(g),'the same tick for tick',sum(map(same,g)), 'differ:',[k for k in g if not same(k)][:12] if n!='a roof gun or gunship on the map' else '')
def ci(name,g,f):
    d=[f(b[k])-f(a[k]) for k in g]; n=len(d); m=sum(d)/n; sd=math.sqrt(sum((x-m)**2 for x in d)/max(1,n-1)); base=sum(f(a[k]) for k in g)/n; h=1.98*sd/math.sqrt(n)
    print(f'  {name}: n {n} main {base:.2f} now {base+m:.2f} ({100*(m-h)/base:+.1f} to {100*(m+h)/base:+.1f} %)' if base else f'  {name}: n {n} main 0, now {m:.2f}')
kpm=lambda r:60*sum(r['weaponKills'].values())/r['seconds']
R=[k for k in ks if mp(k) in roof]
ci('kills a minute, roof-gun maps',R,kpm); ci('kills a minute, all',ks,kpm)
for mode in sorted({k.split()[0] for k in R}): ci('  '+mode,[k for k in R if k.startswith(mode+' ')],kpm)
c=[k for k in R if k.startswith('core.ctf ')]
if c: ci('captures a match',c,lambda r:r['captures'])
for w in ('core.tank_cannon','core.mount_rockets','core.mount_mg','core.speeder_guns'): print('  kills with',w,sum(a[k]['weaponKills'].get(w,0) for k in R),'->',sum(b[k]['weaponKills'].get(w,0) for k in R))
