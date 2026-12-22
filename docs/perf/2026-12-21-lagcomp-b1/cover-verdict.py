#!/usr/bin/env python3
"""The report's comparison from cover-frames.mjs' rows, counted per pass (one run of the target behind cover).
python3 cover-verdict.py <json>...   Hits are over the 36 aims a tick that the shooter's camera has in sight.
cap: hits after cover if B1 kept nothing later than the old stamp's latest in the same runs; seen: if a round at a
target already fully behind cover on the host were judged at the old stamp (B1 only while in sight there)."""
import json, sys, collections
T = 1000 / 60
G = collections.OrderedDict()
rows = [r for f in sys.argv[1:] for r in json.load(open(f))]
of = lambda r: (r['mode'], r.get('link'), r.get('wireUp'), r.get('shooter'), r['fps'], r['delay'], r['phase'])
count = collections.Counter(map(of, rows))
# A pass whose stamps fell on half ticks, where the script's rounding and the page's differ, matched few frames: left out.
for k, n in count.items():
    if n < 60: print('left out, incomplete:', k, n, 'inputs')
if 1:
    for r in rows:
        if count[of(r)] < 60: continue
        w = 'split' if r['mode'] == 'split' else f"online {r['link']:3}/{r.get('wireUp', 0):2} ms{' host shoots' if r.get('swap') else ''}"
        k = (r['fps'], 'late' if r['delay'] else 'on time', w)
        g = G.setdefault(k, dict(passes=set(), open=[0, 0, 0], part=[0, 0, 0], back=[0, 0, 0], old=[], b1=[], rw=[], ro=[], down=[], up=[]))
        g['passes'].add((r.get('shooter'), r['phase']))
        n = r['read'] - r['sent']; g['rw'].append(r['tick'] - r['sent']); g['ro'].append(r['tick'] - r['read'])
        if r.get('down') is not None: g['down'].append(r['down']); g['up'].append(r['up'])
        s = 'open' if r['sight'] == 12 else 'part' if r['sight'] else 'back'
        for _, _, a in r['aims']:
            b, o = a[0] != '-', a[min(max(n, 0), len(a) - 1)] != '-'
            c = g[s]; c[0] += 1; c[1] += o; c[2] += b
            if s == 'back':
                if o: g['old'].append(r['gone'])
                if b: g['b1'].append(r['gone'])
def p(v, q): v = sorted(v); return v[min(len(v) - 1, int(q * len(v)))]
def l(v): return f"{p(v,.5):2}/{p(v,.95):2}/{max(v):2} ticks ({p(v,.5)*T:.0f}/{p(v,.95)*T:.0f}/{max(v)*T:.0f} ms)"
for k in sorted(G):
    g = G[k]; n = len(g['passes']); f = lambda c: f"{100*c[1]/c[0]:4.1f} → {100*c[2]/c[0]:4.1f} %"
    cap = sum(x <= max(g['old']) for x in g['b1'])
    print(f"{k[0]} fps {k[1]:7} {k[2]:13} passes {n} | rewind median {p(g['ro'],.5)} → {p(g['rw'],.5)} (max {max(g['rw'])}) | open {f(g['open'])} | partly {f(g['part'])} | after cover {f(g['back'])} of {g['back'][0]/n:.0f} aims a pass")
    print(f"      hits after cover a pass: {len(g['old'])/n:.0f} → {len(g['b1'])/n:.0f} (cap {cap/n:.0f}, seen {len(g['old'])/n:.0f}) | old {l(g['old'])} | B1 {l(g['b1'])}")
# The wire, first in the report: what each delay did, in ticks, mean and range, and the change against no delay.
print('\nthe wire, ticks measured on the match (mean, least to most)')
for fps in (30, 60):
    z = next((g for k, g in G.items() if k[0] == fps and k[2].startswith('online   0/ 0') and g['down']), None)
    for k in sorted(G):
        g = G[k]
        if k[0] != fps or not g['down'] or not z: continue
        m = lambda v: sum(v) / len(v)
        print(f"  {fps} fps {k[1]:7} {k[2]}: " + ', '.join(f"{n} {m(g[c]):.2f} ({min(g[c])}-{max(g[c])}) {m(g[c])-m(z[c]):+.2f}" for n, c in (('down', 'down'), ('up', 'up'), ('rewind B1', 'rw'), ('rewind old', 'ro'))))
print('\ninputs on the way (online): never taken by the match, or taken two to a tick')
P = collections.OrderedDict()
for r in rows:
    if r['mode'] == 'online': P.setdefault((r['link'], r.get('wireUp', 0), r['delay'], r['fps'], r['phase']), []).append(r)
W = collections.OrderedDict()
for k, v in P.items():
    q = {r['seq'] for r in v}; t = collections.Counter(r['tick'] for r in v); w = W.setdefault(k[:4], [0, 0, 0])
    w[0] += max(q) - min(q) + 1; w[1] += max(q) - min(q) + 1 - len(q); w[2] += sum(n - 1 for n in t.values())
for k, (n, lost, two) in W.items(): print(f"  {k[0]}/{k[1]} ms{', late' if k[2] else ''}, {k[3]} fps: {n} sent, {lost} lost ({100*lost/n:.1f} %), {two} taken with another ({100*two/n:.1f} %)")
