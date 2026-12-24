#!/usr/bin/env python3
"""What the kit's results.json holds, copy against copy and place by place: python3 compare.py <results.json> [run]"""
import json, sys
d = json.load(open(sys.argv[1])); r = d['runs'][int(sys.argv[2]) if len(sys.argv) > 2 else -1]
rows = [q['id'] for q in d['kit']['rows']]; places = [p['name'] for p in d['kit']['places']]
at = {(s['row'], s['round'], s['level'], p['k']): p for s in r['steps'] for p in s['places']}
levels = sorted({s['level'] for s in r['steps']}, reverse=True)
for lv in levels:
    print('level', lv, r['game']['level'])
    print('%-34s' % 'place', *('%-26s' % x for x in rows))
    tot = {x: [0, 0, 0, 0] for x in rows}; n = 0
    for k, name in enumerate(places):
        got = [[at.get((x, a, lv, k)) for a in (1, 2)] for x in rows]
        if not all(any(g) for g in got): continue
        n += 1; cells = []
        for x, g in zip(rows, got):
            g = [p for p in g if p]; m = lambda f: sum(p[f] for p in g) / len(g)
            for i, f in enumerate(('ms', 'js', 'draws', 'tris')): tot[x][i] += m(f)
            cells.append('%6.1f %5.1f %5.0f %5.2fM' % (m('ms'), m('js'), m('draws'), m('tris') / 1e6) + ('' if len({p['draws'] for p in g}) == 1 and len({p['tris'] for p in g}) == 1 else '~'))
        print('%-34s' % name[:34], *('%-26s' % c for c in cells))
    if n: print('%-34s' % f'mean of {n}', *('%-26s' % ('%6.1f %5.1f %5.1f %5.2fM' % (tot[x][0] / n, tot[x][1] / n, tot[x][2] / n, tot[x][3] / n / 1e6)) for x in rows))
for s in r['steps']:
    un = [p['k'] for p in s['places'] if not p['settled']]; late = [(p['k'], p.get('later')) for p in s['places'] if p.get('later')]
    print(s['row'], s['round'], s['level'], s['state'], 'tries', s['tries'], 'load', s['load'] and {k: (round(v, 1) if isinstance(v, float) else v) for k, v in s['load'].items()}, 'unsettled', un, 'fetched later', late[-1:] , 'woke', [p['k'] for p in s['places'] if p.get('woke')], 'fault', [p['k'] for p in s['places'] if p.get('fault')])
    for x in s['notes']: print('    ', x[:200])
print('missing', r.get('missing')); print({k: v for k, v in r['game'].items()}); print(r['phone'])
