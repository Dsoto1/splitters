"""Slow seconds of the graphics chip in a performance recording: work, or only waiting in line? (CHIP-SLOW-PLACES)
   python3 read.py recording.json [more.json ...]     prints numbers only; the recordings stay where they are."""
import json, sys
from statistics import median as med
SLOW = 60  # ms a picture, the second's own gpuMs
def r(x, n=1): return None if x is None else round(x, n)
def m(v): return r(med(v)) if v else None
for path in sys.argv[1:]:
    d = json.load(open(path)); F = d['secondFields']; S = [dict(zip(F, row)) for row in d['perSecond']]
    whole = next(k for k in F if k.lower() in ('gpums', 'gpuwholems', 'gpuwhole'))
    parts = [k for k in F if k.startswith('gpu') and k.endswith('Ms') and k != whole]
    timed = [s for s in S if s[whole] > 0]; slow = [s for s in timed if s[whole] >= SLOW]; rest = [s for s in timed if s[whole] < SLOW]
    print(f"\n== {d.get('started', '')[:16]}  {len(S)} s, timed {len(timed)}, slow {len(slow)}, disturbed readings {d['gpu'] and d['gpu']['disjoint']}")
    # The two places, in every recording: the chip in the seconds a stutter tells us the player stood within 12 m of them.
    by = {round(s['t']): s for s in timed}
    for X, Z in ((44, -55), (38, -72)):
        at = sorted({round(h['t']) for h in d['hitches'] if h.get('pos') and abs(h['pos'][0] - X) < 12 and abs(h['pos'][2] - Z) < 12})
        print(f"   within 12 m of ({X}, {Z}): second: chip ms, draws", {t: (r(by[t][whole]), by[t].get('draws')) for t in at if t in by} or 'no stutter there')
    if not slow: print('   slowest seconds', sorted((r(s[whole]) for s in timed), reverse=True)[:8]); continue
    keys = ['frames', 'frameAvg', 'draws', 'casters', 'characters', 'effectsDrawn', 'outsideMs', 'hiddenMs', 'focusChanges', 'governLevel', whole, *parts]
    print('   median a second:   slow | the others | the 3 s on either side of a slow run')
    T = {round(s['t']) for s in slow}; near = [s for s in rest if any(abs(s['t'] - t) <= 3.5 for t in T)]
    for k in keys:
        if k in F: print(f"   {k:14} {m([s[k] for s in slow])} | {m([s[k] for s in rest])} | {m([s[k] for s in near])}")
    # The passes one by one: does every one grow by the same factor (the chip slower, or not ours alone), or some (the view)?
    print('   each pass, slow / near:', {k: r(med([s[k] for s in slow if s[k] >= 0]) / max(0.01, med([s[k] for s in near if s[k] >= 0])), 1) for k in parts if [1 for s in slow if s[k] >= 0] and [1 for s in near if s[k] >= 0]})
    runs = []
    for s in slow:
        if runs and s['t'] - runs[-1][1]['t'] < 2.6: runs[-1][1] = s
        else: runs.append([s, s])
    P = [p for p in (d['gpu'] or {}).get('pictures', [])]
    # The page's clock against the recording's: a hitch knows both.
    off = med([h['at'] / 1000 - h['t'] for h in d['hitches'] if h.get('at')]) if d['hitches'] else 0
    def pics(a, b): return [p for p in P if a <= p[0] / 1000 - off <= b]
    for a, b in runs:
        a, b = a['t'] - 1, b['t']; q, w = pics(a, b), pics(a - 4, a) + pics(b, b + 4)
        pos = [(r(h['t'], 0), h['pos']) for h in d['hitches'] if a - 3 <= h['t'] <= b + 3 and h.get('pos')][:4]
        f = lambda v: (len(v), 'dt', m([p[1] for p in v]), 'work', m([p[2] for p in v]), 'chip', m([p[3] for p in v]), 'chip longer than its picture', f"{100 * sum(p[3] > p[1] for p in v) // max(1, len(v))} %")
        print(f"   {a:.0f}-{b:.0f} s: in it", *f(q), '| 4 s before and after', *f(w), '| at', pos)
    # Three pictures in a row take at least as long as the chip worked on them, if it was all work.
    if P:
        bad = [p for p in P if p[3] >= SLOW]; ok = [p for p in P if p[3] < SLOW]
        print('   pictures with the chip at', SLOW, 'or more:', len(bad), 'dt', m([p[1] for p in bad]), 'work', m([p[2] for p in bad]), 'chip', m([p[3] for p in bad]), '| the others: dt', m([p[1] for p in ok]), 'work', m([p[2] for p in ok]), 'chip', m([p[3] for p in ok]))
        print('   wait (dt - work):', m([p[1] - p[2] for p in bad]), '|', m([p[1] - p[2] for p in ok]))
