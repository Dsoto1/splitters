import json,glob,collections
R=[json.loads(l) for f in glob.glob('f-?.jsonl') for l in open(f)]
for lab in dict.fromkeys(r['label'] for r in R):
  C=[r for r in R if r['label']==lab]
  ci=[r for r in C if r['id']=='cinder_foundry']
  if ci:
    F=[f for r in ci for f in r['falls']];print('==',lab,'cinder',len(ci),'matches kills',sum(r['kills'] for r in ci),'own',len(F),collections.Counter(f['w'] for f in F))
    for w,c in collections.Counter(f['why'] for f in F).most_common(): print('   ',c,w,'| foe',sum(1 for f in F if f['why']==w and f.get('foe')),'| doing',collections.Counter(f.get('doing') for f in F if f['why']==w).most_common(4))
    print('   places',collections.Counter((round(f['at'][0]/6)*6,round(f['at'][1]),round(f['at'][2]/6)*6) for f in F if 'at' in f).most_common(12)); import statistics as st; print('   ago median',st.median(f['ago'] for f in F if 'ago' in f))
  O=collections.defaultdict(lambda:[0,0,collections.Counter(),collections.Counter()])
  for r in C:
    o=O[r['id']];o[0]+=r['kills'];o[1]+=r['own'];o[2].update(f['w'] for f in r['falls']);o[3].update(f['why'] for f in r['falls'])
  print(lab,'maps',len(O),'without any',sum(o[1]==0 for o in O.values()))
  for i,o in sorted(O.items(),key=lambda x:-x[1][1]/max(1,x[1][0])):
    if o[1]: print(f'  {i:20}{o[1]:4} of {o[0]:4} {100*o[1]/o[0]:4.1f} % {dict(o[2])} {o[3].most_common(4)}')
