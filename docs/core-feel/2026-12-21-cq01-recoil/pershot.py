import json,math,sys
def d3(a,c): return round(100*math.dist(a,c),1) if a and c else None
fn=sys.argv[1]; d=json.load(open(fn)); sh=d['shooter']; rows=d['rows']; ss=d['slots'][sh]
shots=[20,54,88,122,156,200,206,212,218,224,230]
trig=[e['f'] for e in d['log'] if e['k']=='trigger' and e['s']==ss and e['act']=='shoot']
stops=[e['f'] for e in d['log'] if e['k']=='diagStop']
print('triggers',len(trig),trig,'diagStops',len(stops))
for s in shots:
  b=rows[s-1]['av'][sh]; rng=range(s,s+6)
  pk=lambda k: max(d3(rows[f]['av'][sh]['J'].get(k),b['J'].get(k)) or 0 for f in rng)
  m=max(d3(rows[f]['av'][sh]['muzzle'],b['muzzle']) or 0 for f in rng)
  g=rows[s+3]['av'][sh]['grip']
  print(s,'muzzle',m,'upperarm',pk('upperarm_r'),'hand',pk('hand_r'),'clav',pk('clavicle_r'),'spine3',pk('spine_03'),'grip+3',g)
