import json,collections,sys,glob
L=[json.loads(l) for f in glob.glob('dr*.jsonl') if 'dr-t' not in f for l in open(f)]
for r in sorted(L,key=lambda r:(r['id'],r['seed'],r['label'])):
  if r['id'] not in sys.argv[1:]: continue
  s=r['stays'];print(r['id'],r['seed'],f"{r['label']:6}",'kills',r['kills'],'drowned',r['drowned'],'stays',len(s),dict(collections.Counter(x['how'] for x in s)),'secs',round(sum(x['secs'] for x in s)),'longest',max([x['secs'] for x in s] or [0]),'under>15',sum(x['maxUnder']>15 for x in s))
