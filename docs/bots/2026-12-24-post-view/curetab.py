# The cures side by side, from cures.mts's rows. python3 -I curetab.py cures.jsonl
import json,sys
R=[json.loads(l) for l in open(sys.argv[1]) if l.startswith('{')]
print('maps',len(R),'errors',[(r['id'],r['err']) for r in R if 'err' in r]); R=[r for r in R if 'rows' in r]
for k in ('sniper','camp'):
  for i,z in enumerate(('small','standard','large')):
    A=[(r,p['at'][i]) for r in R for p in r['rows'] if p['k']==k and p['at'][i]]
    n=len(A); seen=lambda v:v[0]+v[1]>0
    if not n: print(k,z,0); continue
    if k=='sniper':
      T=C=E=N=0; tr=cr=tg=cg=0
      for r,a in A:
        t,c=tuple(a['turn'][:2]),tuple(a['crouch'])
        if not seen(t) and not seen(c): N+=1; continue
        T+=t>c; C+=c>t; E+=t==c; tr+=t[0]; cr+=c[0]; tg+=t[1]; cg+=c[1]
      lie=sum(not seen(a['turn']) for _,a in A)
      print(f"{k} {z}: blind lying {n} on {len({r['id'] for r,_ in A})} maps | turned worth more {T}, crouched the old way {C}, same {E}, neither {N} | in view on average: turned {tr/max(1,n-N):.1f} routes {tg/max(1,n-N):.1f} ground, crouched {cr/max(1,n-N):.1f} and {cg/max(1,n-N):.1f}")
      print(f"   nothing lying any way {lie}: crouched the old way {sum(not seen(a['turn']) and seen(a['crouch']) for _,a in A)}, crouched some way {sum(not seen(a['turn']) and seen(a['both']) for _,a in A)}, only standing {sum(not seen(a['turn']) and not seen(a['both']) and seen(a['stand']) for _,a in A)}, never {sum(not seen(a['turn']) and not seen(a['both']) and not seen(a['stand']) for _,a in A)}")
    else:
      print(f"{k} {z}: blind crouched {n} on {len({r['id'] for r,_ in A})} maps | turned sees {sum(seen(a['turn']) for _,a in A)}; not any way crouched {sum(not seen(a['turn']) for _,a in A)}, of them standing {sum(not seen(a['turn']) and seen(a['stand']) for _,a in A)}")
