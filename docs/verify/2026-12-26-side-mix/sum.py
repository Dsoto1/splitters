import json,collections,math
R=collections.defaultdict(list); seen=set()
for l in open('out.jsonl'):
  o=json.loads(l); k=(o['cell'],o['tag'],o['who'],o['ends'],o['seed'])
  if k in seen: continue
  seen.add(k); R[k[:4]].append(o)
def p(a,b):
  n=a+b; k=max(a,b)
  return min(1,2*sum(math.comb(n,i) for i in range(k,n+1))/2**n) if n else 1
med=lambda a:sorted(a)[len(a)//2]
G=collections.defaultdict(lambda:[0,0,0,0,0])
for k in sorted(R):
  L=R[k]; w=[sum(o['end'] and o['end']['team']==o['teams'][i] for o in L) for i in(0,1)]; d=len(L)-sum(w); m=[o['min'] for o in L]
  print(k,'n',len(L),f'side {w[0]}:{w[1]}',f'none {d}','min %.1f (%.1f-%.1f)'%(med(m),min(m),max(m)),'mix',[collections.Counter(o['mix'][i] for o in L).most_common(1)[0] for i in(0,1)] if k[2]=='own' else '')
  g=G[k[:3]]; g[0]+=w[0]; g[1]+=w[1]
  e=w if k[3]==0 else w[::-1]; g[2]+=e[0]; g[3]+=e[1]; g[4]+=d
for k,g in sorted(G.items()): print(k,f'BY SIDE {g[0]}:{g[1]} p={p(g[0],g[1]):.3f}  BY END {g[2]}:{g[3]} p={p(g[2],g[3]):.3f} none {g[4]}')
A={(o['cell'],o['ends'],o['seed']):o for k,L in R.items() if k[1]=='main' and k[2]=='own' for o in L}
for k,L in R.items():
  if k[1]=='mend': print('mend = main?',k[0],[o['sc']==A[(o['cell'],o['ends'],o['seed'])]['sc'] and o['min']==A[(o['cell'],o['ends'],o['seed'])]['min'] for o in L])
