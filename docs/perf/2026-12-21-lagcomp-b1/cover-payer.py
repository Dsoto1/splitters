#!/usr/bin/env python3
"""Who pays for each hit B1 recovers: was the target already fully behind cover ON THEIR OWN SCREEN, and for how long.
python3 cover-payer.py <json>...   Rows of cover-frames.mjs. The target's own view runs ahead of the match by LEAD ms
(measured by OWN=1 on a shared screen, the target's camera against the match, while running); online the target is the
host, at 60. Time behind = how far past the first fully hidden place their own screen has them, at running speed."""
import json, sys, collections
LEAD = {('second', 30): 30, ('second', 60): 8, ('first', 30): 33, ('first', 60): 0}
V = 5.22 / 1000 # m a ms
rows = [r for f in sys.argv[1:] for r in json.load(open(f))]
hid = min(r['hostX'] for r in rows if r['sight'] == 0)
G = collections.OrderedDict()
for r in rows:
    n = r['read'] - r['sent']
    lead = LEAD[(r['shooter'], r['fps'])] if r['mode'] == 'split' else 8
    own = (r['hostX'] - hid) / V + lead
    k = (r['fps'], 'late' if r['delay'] else 'on time', 'split' if r['mode'] == 'split' else f"online {r['link']}/{r.get('wireUp', 0)}")
    g = G.setdefault(k, dict(new=[], old=[], lost=0))
    for _, _, a in r['aims']:
        b, o = a[0] != '-', a[min(max(n, 0), len(a) - 1)] != '-'
        if o: g['old'].append(own)
        if b and not o: g['new'].append(own)
        if o and not b: g['lost'] += 1
def say(v):
    c = sorted(x for x in v if x >= 0)
    return f"{len(v):5}, behind cover on own screen {len(c):5} ({100*len(c)/len(v):.0f} %)" + (f", for {c[len(c)//2]:.0f} ms median, {c[int(.95*len(c))]:.0f} 95 %, {c[-1]:.0f} worst" if c else '')
print(f"fully hidden from x = {hid:.2f}")
for k in sorted(G): g = G[k]; print(f"{k[0]} fps {k[1]:7} {k[2]}\n   hits today      {say(g['old'])}\n   B1 adds         {say(g['new'])}\n   B1 takes away   {g['lost']:5}")
