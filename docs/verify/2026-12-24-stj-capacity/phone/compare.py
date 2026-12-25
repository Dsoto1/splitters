#!/usr/bin/env python3
"""A results.json of the phone kit, place by place and copy beside copy.
  python3 compare.py <results.json> [--run <n>] [--level own|low] [--page <file.html>]
Without --run the last run. --page writes a page with the pictures the phone drew, each copy beside the others."""
import html, json, sys

args = dict(zip(sys.argv[2::2], sys.argv[3::2]))
d = json.load(open(sys.argv[1]))
r = d['runs'][int(args.get('--run', -1))]
rows = d['kit']['rows']
ids = [q['id'] for q in rows]
places = [p['name'] for p in d['kit']['places']]
at = {(s['row'], s['round'], s['level'], p['k']): p for s in r['steps'] for p in s['places']}
mean = lambda a: sum(a) / len(a)
levels = [x for x in ('own', 'low') if any(s['level'] == x for s in r['steps']) and x == args.get('--level', x)]

for level in levels:
    print(f"\n{r['game']['level'] if level == 'own' else level}: ms (the script's share), draws, triangles; both rounds' mean, ~ where the two rounds counted differently")
    print('%-36s' % '', *('%-31s' % q['label'][:30] for q in rows))
    total = {i: [] for i in ids}
    for k, name in enumerate(places):
        got = {i: [p for n in (1, 2) if (p := at.get((i, n, level, k)))] for i in ids}
        if not all(got.values()):
            continue
        cells = []
        for i in ids:
            v = [mean([p[f] for p in got[i]]) for f in ('ms', 'js', 'draws', 'tris')]
            total[i].append(v)
            same = len({(p['draws'], p['tris']) for p in got[i]}) == 1
            cells.append('%6.1f (%4.1f) %5.0f %5.2f M%s' % (v[0], v[1], v[2], v[3] / 1e6, ' ' if same else '~'))
        print('%-36s' % name[:35], *('%-31s' % c for c in cells))
    if total[ids[0]]:
        n = len(total[ids[0]])
        print('%-36s' % f'mean of {n}', *('%-31s' % ('%6.1f (%4.1f) %5.0f %5.2f M' % tuple(m / (1e6 if j == 3 else 1) for j, m in enumerate(map(mean, zip(*total[i]))))) for i in ids))

    # The answer in a few lines: every copy against the first one, over the places both have. The steps run there and back (1 2 3 4 4 3 2 1), so a phone that
    # slowly gets warm falls out of the mean of both rounds; each round by itself shows how much it was.
    first, pair = ids[0], lambda i, n: [(at[(ids[0], n, level, k)]['ms'], at[(i, n, level, k)]['ms']) for k in range(len(places)) if (ids[0], n, level, k) in at and (i, n, level, k) in at]
    both = lambda i, k: [at[(i, n, level, k)]['ms'] for n in (1, 2) if (i, n, level, k) in at]
    print('\nAgainst', rows[0]['label'])
    for q in rows:
        i = q['id']
        have = [k for k in range(len(places)) if both(i, k) and both(first, k)]
        if not have:
            continue
        ms = {k: (mean(both(first, k)), mean(both(i, k))) for k in have}
        under = lambda limit: [k for k in have if ms[k][1] > limit]
        line = f"{q['label'][:36]:36} {mean([b for _, b in ms.values()]):6.1f} ms, under 60 a second at {len(under(1000 / 60))} of {len(have)} places, under 30 at {len(under(1000 / 30))}"
        if i != first:
            ratio = sorted(b / a for a, b in ms.values())
            rounds = [f"round {n}: {100 * (sum(b for _, b in pair(i, n)) / sum(a for a, _ in pair(i, n)) - 1):+.1f} %" for n in (1, 2) if pair(i, n)]
            fell = [f"{places[k]} ({ms[k][0]:.1f} to {ms[k][1]:.1f})" for k in have if ms[k][0] <= 1000 / 60 < ms[k][1]]
            line += f"\n{'':36} {100 * (sum(b for _, b in ms.values()) / sum(a for a, _ in ms.values()) - 1):+.1f} % in all, {', '.join(rounds)}; the middle place {100 * (ratio[len(ratio) // 2] - 1):+.1f} %, from {100 * (ratio[0] - 1):+.0f} to {100 * (ratio[-1] - 1):+.0f} %"
            line += f"\n{'':36} new under 60 a second: {', '.join(fell) or 'none'}"
        print(line)
    again = [(at[(first, 1, level, k)]['ms'], at[(first, 2, level, k)]['ms']) for k in range(len(places)) if (first, 1, level, k) in at and (first, 2, level, k) in at]
    if again:
        print(f"{'The same map again at the end':36} {100 * (sum(b for _, b in again) / sum(a for a, _ in again) - 1):+.1f} %: what the phone (or anything beside it) does by itself")

print('\nLoads')
for s in r['steps']:
    load = s['load'] or {}
    odd = {'not settled': [p['k'] + 1 for p in s['places'] if not p['settled']], 'somebody or something came back into the picture': [p['k'] + 1 for p in s['places'] if p.get('woke')], 'graphics error': [p['k'] + 1 for p in s['places'] if p.get('fault')],
           'files after loading': max([p.get('later') or 0 for p in s['places']], default=0)}
    print('%-10s round %d %-4s %-8s %s' % (s['row'], s['round'], s['level'], s['state'], f"{load['shown']:.1f} s, {load['files']} files{', %.1f MB' % (load['bytes'] / 1e6) if 'bytes' in load else ''}" if load else 'never loaded'), *(f'· {k}: {v}' for k, v in odd.items() if v))
    for x in s['notes']:
        print('     ', x[:220])
print('\nNot in the kit:', ', '.join(r.get('missing') or []) or 'nothing')
print('Phone:', json.dumps(r['phone']), '\nGame:', json.dumps(r['game']))

if '--page' in args:
    level = levels[0]
    cell = lambda i, k: (lambda p: f"<td><img src='{p['picture']}'><br>{p['ms']:.1f} ms, {p['draws']:.0f} draws, {p['tris'] / 1e6:.2f} M</td>" if p and p.get('picture') else '<td></td>')(at.get((i, 1, level, k)))
    page = ["<!doctype html><meta charset='utf-8'><title>What the phone drew</title><style>body{background:#0b0f1a;color:#e6f0ff;font:13px system-ui;margin:12px}td,th{padding:4px 8px 8px 0;text-align:left;vertical-align:top}img{width:480px;display:block}</style><table><tr><th></th>", *(f"<th>{html.escape(q['label'])}</th>" for q in rows), '</tr>']
    for k, name in enumerate(places):
        page += [f'<tr><td>{k + 1}<br>{html.escape(name)}</td>', *(cell(i, k) for i in ids), '</tr>']
    open(args['--page'], 'w').write(''.join(page) + '</table>\n')
