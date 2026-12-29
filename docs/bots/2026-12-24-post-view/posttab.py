import json,sys,collections
R=[json.loads(l) for l in open(sys.argv[1]) if l.startswith('{')]
print('maps',len(R),'errors',[r['id'] for r in R if 'err' in r])
R=[r for r in R if 'rows' in r]
for k in ('sniper','camp'):
  for hint in (False,True):
    A=[(r,p) for r in R for p in r['rows'] if p['k']==k and p['hint']==hint]
    if not A: continue
    n=len(A); rt=[(r,p) for r,p in A if r['routes']>0]
    print(f"\n{k} {'placed' if hint else 'found'}: {n} posts on {len({r['id'] for r,_ in A})} maps; with routes: {len(rt)}")
    for i,s in enumerate(('standing','crouched','lying')):
      f=lambda key,z=A:sum(p[key][i]==0 for _,p in z)
      print(f"  {s:9} no walkable ground in view its way {f('g')} ({100*f('g')/n:.0f}%), any way {f('gAny')} ({100*f('gAny')/n:.0f}%); no route its way {f('r',rt)} ({100*f('r',rt)/max(1,len(rt)):.0f}%), any way {f('rAny',rt)} ({100*f('rAny',rt)/max(1,len(rt)):.0f}%)")
W=[]
for r in R:
  s=[p for p in r['rows'] if p['k']=='sniper']
  if s: W.append((sum(p['g'][2]==0 for p in s)/len(s),r['id'],len(s),sum(p['g'][0]==0 for p in s),sum(p['g'][2]==0 for p in s),sum(p['gAny'][2]==0 for p in s)))
W.sort(reverse=True)
print('\nsniper posts by map: posts, blind standing, blind lying, blind lying all round')
for w in W[:25]: print(' ',*w[1:])
