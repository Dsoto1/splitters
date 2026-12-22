# The crosshair by itself, against main: python3 crosshair.py <main run.json> <with the kick.json>
import json, sys
a, b = (json.load(open(f))['rows'] for f in sys.argv[1:3])
print(len(a), len(b), 'frames; crosshairs on the page', len(a[0]['xh']), 'shown', [x['shown'] for x in a[0]['xh']])
def big(p, q): return max((abs(x - y) for x, y in zip(p, q)), default=0)
for i in range(len(a[0]['xh'])):
    for k in 'xywh': print('crosshair', i + 1, k, 'range on main', min(r['xh'][i][k] for r in a), max(r['xh'][i][k] for r in a), '| most it differs with the kick', max(abs(p['xh'][i][k] - q['xh'][i][k]) for p, q in zip(a, b)))
    print('  class/style differs on', sum((p['xh'][i]['cls'], p['xh'][i]['st'], p['xh'][i]['shown']) != (q['xh'][i]['cls'], q['xh'][i]['st'], q['xh'][i]['shown']) for p, q in zip(a, b)), 'frames')
for i in range(len(a[0]['camM'])): print('camera', i + 1, 'whole matrix, most any number differs', max(big(p['camM'][i], q['camM'][i]) for p, q in zip(a, b)), 'on', sum(p['camM'][i] != q['camM'][i] for p, q in zip(a, b)), 'frames')
for k in ('pitch', 'rp', 'mag', 'tpAim'): print(k, 'differs on', [f for f, (p, q) in enumerate(zip(a, b)) if p.get(k) != q.get(k)][:8])
