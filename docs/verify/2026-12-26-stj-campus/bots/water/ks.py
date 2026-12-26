import json,glob,math,statistics as st,sys,collections
f=sys.argv[1];ref=sys.argv[2].split(',');R=[json.loads(l) for l in open(f)]
D={(r['label'],r['id'],r['seed']):r for r in R};labs=list(dict.fromkeys(r['label'] for r in R));T={1:0,2:12.7,3:4.3,4:3.18,5:2.78,6:2.57,8:2.36,10:2.26,12:2.2}
K=[('stuck',lambda r:r['stuck']),('of them wet',lambda r:r['stuckWet']),('wet secs',lambda r:r['wetSecs']),('drowned',lambda r:r['drowned']),('kills',lambda r:r['kills']-r['drowned']),('stays',lambda r:len(r['stays']))]
for id in dict.fromkeys(r['id'] for r in R):
  for k,g in K:
    row=f'{id[-18:]:18} {k:12}'
    for l in sorted(labs):
      S=[s for s in range(1,41) if (l,id,s) in D]
      if not S: continue
      row+=f' | {l} {st.mean(g(D[l,id,s]) for s in S):.1f} (n{len(S)})'
      for q in ref:
        C=[s for s in S if (q,id,s) in D]
        if q!=l and len(C)>1:
          d=[g(D[l,id,s])-g(D[q,id,s]) for s in C];row+=f' vs {q} {st.mean(d):+.1f}±{T.get(len(C),2.1)*st.stdev(d)/math.sqrt(len(C)):.1f}'
    print(row)
  for l in sorted(labs):
    c=collections.Counter();h=collections.Counter()
    for r in R:
      if r['label']==l and r['id']==id: c.update(r['where']);h.update(x['how'] for x in r['stays'])
    print('  ',l,dict(h),c.most_common(9))
