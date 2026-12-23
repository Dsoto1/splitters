#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D, contrast part: the report's table from contrast.csv (tools/proto/asb5-contrast-analyse.py).
#   python3 -B tools/proto/asb5-contrast-summary.py <dir with contrast.csv> [quality] [seats] [hour]
# One line per thing and zone; per wall "outline dE median / share of outline pairs under 10" at 6 m and at 18 m
# (two seats: the lower of the two views; a floor ring: the picture in which most of it shows, 6 m only). * marks hard to see: median under 10, or a quarter of the pairs under 10.
import csv, sys
from collections import defaultdict
rows = list(csv.DictReader(open(sys.argv[1] + '/contrast.csv')))
Q = sys.argv[2] if len(sys.argv) > 2 else 'low'; SEATS = sys.argv[3] if len(sys.argv) > 3 else '1'; HOUR = sys.argv[4] if len(sys.argv) > 4 else '12.25'
WALLS = ['ochre', 'clay', 'ivory', 'lapis']
cell = defaultdict(list)
for r in rows:
    if r['quality'] != Q or r['seats'] != SEATS or r['hour'] != HOUR or not r['dE_outline_median']: continue
    # (The late repeat of the first view counts for the floor rings only: a weapon's ring bobs under the floor.)
    if 'late' in r['shot'] and r['zone'] != 'ring': continue
    if r['zone'] == 'ring' and r['dist'] != '6': continue
    look = '' if r['zone'] == 'ring' else r['look'].replace('core.', '')
    cell[(r['thing'], look, r['zone'], r['wall'], r['dist'])].append((float(r['dE_outline_median']), float(r['weak_share(dE<10)']), int(r['pairs']), float(r['dE_against_behind_median']), int(r['px'])))
keys = sorted({k[:3] for k in cell}, key=lambda k: (['orange', 'blue', 'flagOrange', 'flagBlue', 'riflePale', 'rifleDark', 'healthPale', 'healthDark'].index(k[0]), k[1], k[2]))
print(f'{Q}, {SEATS} view(s), hour {HOUR} (software rendering)')
print(f"{'thing':11} {'look':10} {'zone':6} " + ' '.join(f'{w + " 6 m":>12} {w + " 18 m":>12}' for w in WALLS))
for k in keys:
    out = []
    for w in WALLS:
        for d in ('6', '18'):
            v = cell.get(k + (w, d))
            if not v: out.append(f"{'-':>12}"); continue
            de, weak, pairs, _, _ = max(v, key=lambda x: x[4]) if k[2] == 'ring' else min(v)
            out.append(f"{de:6.1f}/{weak:4.2f}{'*' if de < 10 or weak >= 0.25 else ' '}")
    print(f'{k[0]:11} {k[1]:10} {k[2]:6} ' + ' '.join(f'{x:>12}' for x in out))
