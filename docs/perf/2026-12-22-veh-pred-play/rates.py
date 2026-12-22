import json, sys
k = ['how','who','fps','costMs','hitchMs','pageHitchMs','linkStallMs','tps','droppedPct','dropsPerMin','maxQueue','meanQueueMs','perMin','p50','p95','max','over08','over15','over6']
print('| ' + ' | '.join(k) + ' |')
for r in json.load(open(sys.argv[1])): print('| ' + ' | '.join(str(round(r[x],1) if isinstance(r.get(x), float) and x=='costMs' else r.get(x, '')) for x in k) + ' |')
