import json,re,sys
O='/tmp/claude-0/s/819811973769/scratchpad/seat/out/cnt-'
def cat(k):
  p,_,n=k.partition('|'); a=n.split('~')[0]
  if p!='main': return 'shadow passes' if 'Shadow' in p else 'other passes'
  if a=='-': return 'whole picture'
  R=[('avatar_|meshy_|held_|static_guns|fpBody|^view_|^optic','people, guns'),('door\\.leaf|doorNumbers|^door','door leaves'),('hardware\\.','door handles'),('door|frame|arch','door frames'),('^foliage_','ground plants'),('^env_','trees'),('lamp|light|lantern|glow','lamps'),('^pickup','pickups'),('^glass','glass'),('^map_','level'),('^path_','paths'),('^backdrop','surroundings'),('^mount|^city','vehicles, houses'),('^static_merged','props, merged'),('^static_batch','props, copies'),('^static_|^sc_|^kit|^prop','props, other')]
  for r,c in R:
    if re.search(r,a): return c
  return 'other: '+a[:20]
def load(t): return json.load(open(O+t+'.json'))
def group(t,mode='still'):
  d=load(t); out=[]
  for e in d:
    g={}
    for k,(n,tr) in e[mode]['by'].items(): g[cat(k)]=g.get(cat(k),0)+n/e[mode]['frames']
    out.append((e['name'],e['yaw'],g,sum(g.values())))
  return out
if __name__=='__main__':
  g=sys.argv[1]; mode=sys.argv[2]; run=sys.argv[3]; A=group(f'old-{g}-{run}',mode); B=group(f'new-{g}-{run}',mode); cs=sorted({c for x in A+B for c in x[2]}); n=len(A)
  print(g,mode,'mean over',n,'views: %.1f -> %.1f'%(sum(x[3] for x in A)/n,sum(x[3] for x in B)/n))
  rows=[(c,sum(x[2].get(c,0) for x in A)/n,sum(x[2].get(c,0) for x in B)/n) for c in cs]
  for c,a,b in sorted(rows,key=lambda r:-(r[2]-r[1])): print('  %-20s %6.1f %6.1f  %+5.1f'%(c,a,b,b-a))
  pl={}
  for a,b in zip(A,B): pl.setdefault(a[0],[]).append((a[3],b[3]))
  print('  by place:',{k:'%.0f -> %.0f'%(sum(x[0] for x in v)/4,sum(x[1] for x in v)/4) for k,v in pl.items()})
