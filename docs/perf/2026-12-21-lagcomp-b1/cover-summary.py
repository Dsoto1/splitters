#!/usr/bin/env python3
"""The tables of cover-frames.mjs: python3 cover-summary.py cover-frames-split.json cover-frames-online.json ...
Each aim is one bullet judged at both stamps. Aims are the 36 round the drawn body that the shooter's camera has in
sight; when the drawn body has gone from the screen there are none."""
import json, sys, collections
TICK = 1000 / 60
rows = [r for f in sys.argv[1:] for r in json.load(open(f))]
def hits(r, a):
    k = r['read'] - r['sent']
    s = a[2]
    if not 0 <= k: return None
    if k >= len(s): k = len(s) - 1  # (the match clamps a stamp to now)
    return s[0] != '-', s[k] != '-', s[0], s[k]
def who(r): return ('split, ' + r['shooter'] + ' player') if r['mode'] == 'split' else f"online, {r['link']} ms"
def state(r): return 'open' if r['sight'] == 12 else 'partly' if r['sight'] else 'behind'
def pct(v, p): v = sorted(v); return v[min(len(v) - 1, int(p * len(v)))] if v else None
def table(key):
    g = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0, 0, 0, 0]))
    late = collections.defaultdict(lambda: ([], []))
    for r in rows:
        for a in r['aims']:
            h = hits(r, a)
            if h is None: continue
            c = g[key(r)][state(r)]
            c[0] += 1; c[1] += h[1]; c[2] += h[0]; c[3] += h[0] and not h[1]; c[4] += h[1] and not h[0]
            if state(r) == 'open' and a[0] == 0:
                c = g[key(r)]['open, centre']; c[0] += 1; c[1] += h[1]; c[2] += h[0]; c[3] += h[0] and not h[1]; c[4] += h[1] and not h[0]
            if r['gone']:
                if h[1]: late[key(r)][0].append(r['gone'])
                if h[0]: late[key(r)][1].append(r['gone'])
    for k in sorted(g):
        print(f'\n{k}')
        for s in ('open', 'open, centre', 'partly', 'behind'):
            n, o, b, bo, oo = g[k][s]
            if n: print(f'  {s:13} aims {n:5}  old {o:5} ({100*o/n:4.1f}%)  B1 {b:5} ({100*b/n:4.1f}%)  only B1 {bo:4}  only old {oo:4}')
        for name, v in zip(('old', 'B1 '), late[k]):
            if v: print(f'  hits after fully behind cover, {name}: {len(v):4}  median {pct(v,.5)} ticks ({pct(v,.5)*TICK:.0f} ms)  95% {pct(v,.95)} ({pct(v,.95)*TICK:.0f})  longest {max(v)} ({max(v)*TICK:.0f})')
print('rows', len(rows))
table(lambda r: r['mode'])
table(lambda r: f"{who(r)}, {r['fps']} fps, {'one in 15 late' if r['delay'] else 'on time'}")
rew = collections.defaultdict(collections.Counter)
for r in rows: rew[f"{who(r)}, {r['fps']} fps, {r['delay']}"][(r['tick'] - r['read'], r['tick'] - r['sent'])] += 1
print('\nrewind used, ticks (old, B1): inputs')
for k in sorted(rew): print(' ', k, dict(rew[k].most_common(5)), 'max B1', max(b for _, b in rew[k]))
