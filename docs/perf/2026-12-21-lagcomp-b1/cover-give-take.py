#!/usr/bin/env python3
"""The three lines at the top of the report, from cover-frames.mjs' rows: python3 cover-give-take.py <json>...
give: aims at the body where the shooter's screen drew it, while the target was not yet fully behind cover on their OWN
screen: how many the match counts. take: the same once they were. Cap N: B1's stamp, but never more than N ticks back
(reckoned from the same rounds judged at that later tick; no build has it)."""
import json, sys, collections
LEAD = {('second', 30): 30, ('second', 60): 8, ('first', 30): 33, ('first', 60): 0}
rows = [r for f in sys.argv[1:] for r in json.load(open(f)) if not r.get('swap')]
hid = min(r['hostX'] for r in rows if r['sight'] == 0)
G = collections.defaultdict(lambda: dict(p=set(), g=collections.Counter(), t=collections.Counter(), rew=[]))
CAPS = (8, 9, 10)
for r in rows:
    split = r['mode'] == 'split'
    lead = LEAD[(r['shooter'], r['fps'])] if split else 8
    own = (r['hostX'] - hid) / 0.00522 + lead
    g = G[('split' if split else f"online {r['link']}/{r['wireUp']}" if 'wireUp' in r else 'online 0/0', r['fps'], bool(r['delay']))]
    g['p'].add((r.get('shooter'), r['phase'])); g['rew'].append(r['tick'] - r['read'])
    c = g['t'] if own >= 0 else g['g']
    for i, y, a in r['aims']:
        hit = lambda t: a[min(max(t - r['sent'], 0), len(a) - 1)] != '-'
        c['n'] += 1; c['main'] += hit(r['read']); c['b1'] += hit(r['sent'])
        for k in CAPS: c[k] += hit(max(r['sent'], r['tick'] - k))
for k in sorted(G):
    g = G[k]; n = len(g['p'])
    print(f"{k[0]:12} {k[1]} fps {'late' if k[2] else 'on time':7} passes {n}, main's rewind mean {sum(g['rew'])/len(g['rew']):.2f}")
    for name, c in (('give', g['g']), ('take', g['t'])):
        print(f"   {name} of {c['n']:5} aims: " + ', '.join(f"{'cap ' if isinstance(q, int) else ''}{q} {c[q]} ({100*c[q]/c['n']:.1f} per 100; {c[q]/n:.0f} a pass)" for q in ('main', 'b1') + CAPS))
