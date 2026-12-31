"""Where the page's own time goes in a performance recording, part by part (the lead's list of 0.5 ms and more).
   python3 read3.py recording.json [more.json ...]     prints numbers only; the recordings stay where they are."""
import json, sys
from statistics import median as med
for path in sys.argv[1:]:
    d = json.load(open(path)); F = d['secondFields']; S = [dict(zip(F, row)) for row in d['perSecond']]; S = [s for s in S if s['frames'] > 5]
    keys = [k[:-3] for k in F if k.endswith('Avg') and k not in ('frameAvg', 'serverTickAvg') and k[:-3] + 'Max' in F]
    n = sum(s['frames'] for s in S); mean = lambda k, R: sum(s[k] * s['frames'] for s in R if s[k] >= 0) / max(1, sum(s['frames'] for s in R if s[k] >= 0))
    busy = sorted(S, key=lambda s: -s['frameAvg'])[:max(1, len(S) // 4)]; q = lambda v, p: sorted(v)[min(len(v) - 1, int(p * len(v)))]
    print(f"\n== {str(d.get('started', ''))[:16]}  {len(S)} s, {n} pictures; length mean {mean('frameAvg', S):.1f} ms, in the slowest quarter of the seconds {mean('frameAvg', busy):.1f}")
    print('   ms a picture:            mean | slowest quarter | a second in twenty has over | longest single one (middle second, worst)')
    for k in sorted(keys, key=lambda k: -mean(k + 'Avg', S)):
        a = [s[k + 'Avg'] for s in S if s[k + 'Avg'] >= 0]; m = [s[k + 'Max'] for s in S if s[k + 'Max'] >= 0]
        if a and mean(k + 'Avg', S) >= 0.05: print(f"   {k:22} {mean(k + 'Avg', S):7.2f} | {mean(k + 'Avg', busy):7.2f} | {q(a, .95):7.2f} | {med(m):6.1f} {max(m):6.1f}")
    for k in ('draws', 'meshes', 'casters', 'characters', 'effectsDrawn', 'outsideMs', 'snapMergeMs', 'serverTickAvg', 'blockingMs'):
        if k in F: print(f"   {k:22} {sum(s[k] for s in S) / len(S):7.2f} | {sum(s[k] for s in busy) / len(busy):7.2f}   (a second's own mean)")
