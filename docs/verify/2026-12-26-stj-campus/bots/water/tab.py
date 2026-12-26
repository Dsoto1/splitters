import json,glob,collections,statistics as st,sys
rows=[json.loads(l) for f in glob.glob('s-*.jsonl') for l in open(f)]
by={(r['id'],r['mode'],r['seed'],r['label']):r for r in rows}
def m(r,k):
  if k=='swims': return len(r['swims'])
  if k=='secs': return sum(s['secs'] for s in r['swims'])
  if k=='share': return 100*sum(s['secs'] for s in r['swims'])/r['alive']
  if k=='long': return sum(s['secs']>15 for s in r['swims'])
  if k=='us': return 1000*r['navMs']/r['paths']
  return r[k]
T={3:3.182,7:2.365}
K=['swims','secs','share','wetKills','drowned','kills','paths','us']
print('scan, seed 1 tdm')
for i in dict.fromkeys(r['id'] for r in rows):
  a,b=(by.get((i,'core.tdm',1,l)) for l in('now','price'))
  if a and b: print(f'{i:18}',' '.join(f'{k} {m(a,k):.0f}>{m(b,k):.0f}' for k in K))
print('five maps, seeds 2-5')
for i in ['saltmarsh_harbor','sunken_kingdom','norman_shores','pharaohs_reach','primeval_park']:
  for mo in(['core.tdm','core.ctf'],['core.tdm'],['core.ctf']):
    P=[(by[i,x,s,'now'],by[i,x,s,'price']) for x in mo for s in(2,3,4,5) if (i,x,s,'now') in by and (i,x,s,'price') in by]
    if len(P)<3: continue
    print(f'{i} {[x[5:] for x in mo]} n={len(P)}')
    for k in K:
      d=[m(b,k)-m(a,k) for a,b in P];h=T.get(len(P)-1,2.4)*st.stdev(d)/len(d)**.5
      print(f'   {k:9}{st.mean(m(a,k) for a,b in P):9.2f} -> {st.mean(m(b,k) for a,b in P):9.2f}  {st.mean(d):+.2f} ±{h:.2f}{" *" if abs(st.mean(d))>h else ""}')
