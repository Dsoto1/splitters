"""Are the slow seconds held to a beat (40 pictures a second = 3 beats of a 120 Hz screen), or as long as the chip needs?
   python3 read2.py recording.json [more.json ...]     prints numbers only."""
import json, sys
from collections import Counter
from statistics import mean, pstdev
BEAT = 1000 / 120
for path in sys.argv[1:]:
    d = json.load(open(path)); F = d['secondFields']; S = [dict(zip(F, r)) for r in d['perSecond']]; P = (d['gpu'] or {}).get('pictures', [])
    print('\n==', d.get('started', '')[:16], 'screen', d['machine'].get('screen'), 'cap', d['settings'].get('frameCap'), 'scale', d['view'].get('scaling'), d['view'].get('scalingAtEnd'))
    slow = [s for s in S if s['gpuMs'] >= 60]
    print('   slow seconds, pictures in each:', [round(s['frames']) for s in slow])
    print('   other seconds, how many had so many pictures:', dict(sorted(Counter(round(s['frames']) for s in S if 0 < s['gpuMs'] < 60).items())))
    for name, q in (('chip 60+', [p for p in P if p[3] >= 60 and p[2] < 20]), ('chip under 40', [p for p in P if p[3] < 40 and p[2] < 20])):
        dt = [p[1] for p in q if p[1] < 60]
        if len(dt) < 10: print('  ', name, 'only', len(dt)); continue
        print(f'   {name}, page work under 20 ms: {len(dt)} pictures, mean {mean(dt):.2f}, spread {pstdev(dt):.2f}')
        print('     length (ms): pictures', dict(sorted(Counter(round(x) for x in dt).items())))
        near = sum(abs(x / BEAT - round(x / BEAT)) < 0.15 for x in dt) / len(dt)
        print(f'     within 1.25 ms of a whole beat of 120 Hz: {100 * near:.0f} % (30 % by chance)')
        by = Counter(); n = Counter()
        for p in q: by[int(p[2] // 3) * 3] += p[1]; n[int(p[2] // 3) * 3] += 1
        print('     mean length by page work (3 ms steps):', {f'{k}-{k + 3}': (n[k], round(by[k] / n[k], 1)) for k in sorted(n) if n[k] > 9})
