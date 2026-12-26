#!/usr/bin/env python3
"""A results.json of the phone kit, place by place and copy beside copy.
  python3 compare.py <results.json> [--run <n>|all] [--on phone|computer] [--level own|low|high] [--page <file.html>]
Without --run the last run. --run all: every run together, without the moments when the phone itself ran faster (below, `together`). --page writes a page with the pictures the phone drew, each copy beside the others. A row that names another one
("against") is compared with that, not with the first; rows drawn by the players' own cameras ("own") have a table to themselves."""
import html, json, random, statistics, sys, time

args = dict(zip(sys.argv[2::2], sys.argv[3::2]))
d = json.load(open(sys.argv[1]))
ALL = args.get('--run') == 'all'
# (A phone's and a computer's runs never stand in one table: --on takes one of the two, and several runs together are those of the last one's machine.)
if '--on' in args:
    d['runs'] = [x for x in d['runs'] if x['phone'].get('finger', True) == (args['--on'] == 'phone')]
machine = lambda x: ((x.get('game') or {}).get('chip'), tuple(x['phone'].get('screen') or []))
if ALL and any(machine(x) != machine(d['runs'][-1]) for x in d['runs']):
    print(f"{sum(machine(x) != machine(d['runs'][-1]) for x in d['runs'])} runs on another machine or screen left out")
    d['runs'] = [x for x in d['runs'] if machine(x) == machine(d['runs'][-1])]
if not d['runs']:
    sys.exit('no such run')
r = d['runs'][-1 if ALL else int(args.get('--run', -1))]
played = [q for q in d['kit']['rows'] if any(s['row'] == q['id'] for s in r['steps'])]
at = {(s['row'], s['round'], s['level'], p['k']): p for s in r['steps'] for p in s['places']}
mean = lambda a: sum(a) / len(a)
levels = [x for x in ('own', 'low', 'high') if any(s['level'] == x for s in r['steps']) and x == args.get('--level', x)]

def look(rows, places, level):
    ids = [q['id'] for q in rows]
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
    first, pair = ids[0], lambda i, n: [(at[(first, n, level, k)]['ms'], at[(i, n, level, k)]['ms']) for k in range(len(places)) if (first, n, level, k) in at and (i, n, level, k) in at]
    both = lambda i, k: [at[(i, n, level, k)]['ms'] for n in (1, 2) if (i, n, level, k) in at]
    print('\nAgainst', rows[0]['label'])
    for q in rows:
        i, first = q['id'], q['against'] if q.get('against') in ids else ids[0]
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
            line += f"\n{'':36} {'beside "' + next(x['label'] for x in rows if x['id'] == first) + '": ' if q.get('against') else ''}{100 * (sum(b for _, b in ms.values()) / sum(a for a, _ in ms.values()) - 1):+.1f} % in all, {', '.join(rounds)}; the middle place {100 * (ratio[len(ratio) // 2] - 1):+.1f} %, from {100 * (ratio[0] - 1):+.0f} to {100 * (ratio[-1] - 1):+.0f} %"
            line += f"\n{'':36} new under 60 a second: {', '.join(fell) or 'none'}"
        print(line)
    first = ids[0]
    again = [(at[(first, 1, level, k)]['ms'], at[(first, 2, level, k)]['ms']) for k in range(len(places)) if (first, 1, level, k) in at and (first, 2, level, k) in at]
    if again:
        print(f"{'The same map again at the end':36} {100 * (sum(b for _, b in again) / sum(a for a, _ in again) - 1):+.1f} %: what the phone (or anything beside it) does by itself")


FAST = 0.8

def together(rows, places, level):
    """Every run and round of every copy. A phone changes its own clock: for seconds, or for a minute and a half, every picture takes 0.4 to 0.75 of its
    usual time, whatever is drawn. Such moments say nothing about the map, and they fall on some copy by chance. What a place usually takes is the middle one of all its
    values, over all copies it is compared with and all rounds; a value under FAST of that is left out, where the copies are almost alike. A newer kit also times a fixed piece of arithmetic
    beside each place (`pace`, measure.js): under 0.85 of its middle value the phone was in such a moment, if the picture was quicker too (under 0.92 of the usual, or, where
    copies aren't alike, of the same copy's slowest round). The arithmetic alone can change its speed inside a browser while the pictures take as long as ever."""
    ids = [q['id'] for q in rows]
    values = [(n + 1, s, p) for n, run in enumerate(d['runs']) for s in run['steps'] if s['level'] == level and s['row'] in ids for p in s['places']]
    # (Alike are those that are compared with each other: one player's view and two on one screen never are.)
    named = {q['against'] for q in rows if q.get('against')}
    up = {q['id']: q.get('against') for q in rows}
    kin = lambda i: kin(up[i]) if up[i] else i if i in named else ids[0]
    each = {}
    for _, s, p in values: each.setdefault((kin(s['row']), p['k']), []).append(p['ms'])
    of = {id(p): statistics.median(each[kin(s['row']), p['k']]) for _, s, p in values}
    paces = [min(p['pace']) for run in d['runs'] for s in run['steps'] for p in s['places'] if p.get('pace')]
    alike = d['kit'].get('alike', not paces)
    own = {}
    for _, s, p in values: own.setdefault((s['row'], p['k']), []).append(p['ms'])
    most = {id(p): max(own[s['row'], p['k']]) for _, s, p in values}
    quick = lambda p: p.get('pace') and min(p['pace']) < 0.85 * statistics.median(paces) and p['ms'] < 0.92 * (of if alike else most)[id(p)]
    calm = lambda p: not quick(p) and (not alike or p['ms'] >= FAST * of[id(p)])
    ratios = sorted(p['ms'] / of[id(p)] for _, _, p in values)
    if any('saving' in x['phone'] for x in d['runs']): print('\nPower saving, as the owner said at the start:', ', '.join(f"run {n} {x['phone'].get('saving') or 'not asked'}" for n, x in enumerate(d['runs'], 1)))
    print(f"\n{len(d['runs'])} runs together, {len(values)} values; {sum(not calm(p) for _, _, p in values)} of them in fast moments; {sum(x < FAST for x in ratios)} under {FAST} of what the place usually takes, {sum(FAST <= x < FAST + 0.05 for x in ratios)} from there to {FAST + 0.05:.2f}")
    clock = lambda p: time.strftime('%H:%M:%S', time.gmtime(p['at'] / 1000))
    for n in range(1, len(d['runs']) + 1):
        for s in d['runs'][n - 1]['steps']:
            fast = [p for m, t, p in values if t is s and not calm(p)]
            if fast:
                print(f"  run {n}, {s['row']}, round {s['round']}: {len(fast)} of {len(s['places'])}, {clock(fast[0])} to {clock(fast[-1])}, {min(p['ms'] / of[id(p)] for p in fast):.2f} to {max(p['ms'] / of[id(p)] for p in fast):.2f} of the usual time")

    def means(keep, runs, f=lambda p: p['ms']):
        got = {i: {} for i in ids}
        for n, s, p in values:
            if n in runs and keep(p): got[s['row']].setdefault(p['k'], []).append(f(p))
        ks = [k for k in range(len(places)) if all(k in got[i] for i in ids)]
        return ks, {i: [mean(got[i][k]) for k in ks] for i in ids}

    every = range(1, len(d['runs']) + 1)
    random.seed(1)
    for label, keep, runs in [('all runs, as they are', lambda p: True, every), *((f'run {n}, as it is', lambda p: True, [n]) for n in every), *((f'run {n}, without the fast moments', calm, [n]) for n in every), ('ALL RUNS, WITHOUT THE FAST MOMENTS', calm, every)]:
        ks, got = means(keep, runs)
        if not ks: continue
        print(f'{label}, {len(ks)} places')
        for q in rows:
            a, b = got[q['against'] if q.get('against') in ids else ids[0]], got[q['id']]
            line = f"  {q['label'][:44]:44} {mean(b):6.2f} ms"
            if a is not b:
                # (How sure: the places drawn again and again by lot, the middle 95 of 100 answers.)
                lots = sorted(sum(b[j] for j in lot) / sum(a[j] for j in lot) - 1 for lot in ([random.randrange(len(ks)) for _ in ks] for _ in range(2000)))
                line += f"  {mean(b) - mean(a):+.2f} ms, {100 * (sum(b) / sum(a) - 1):+.1f} % ({100 * lots[50]:+.1f} to {100 * lots[1949]:+.1f})"
            print(line)
    ks, ms = means(calm, every)
    _, js = means(calm, every, lambda p: p['js'])
    _, draws = means(lambda p: True, every, lambda p: p['draws'])
    print('\nwithout the fast moments: ms, the script\'s share, places over 25 ms, over 33.3 ms; the slowest places; the slowest single value')
    for i in ids:
        worst = sorted(range(len(ks)), key=lambda j: -ms[i][j])[:4]
        one = max((p['ms'], places[p['k']], f'run {n} round {s["round"]}') for n, s, p in values if s['row'] == i)
        print(f"  {i:10} {mean(ms[i]):6.2f} {mean(js[i]):6.2f} {sum(x > 25 for x in ms[i]):3} {sum(x > 1000 / 30 for x in ms[i]):3}  " + ', '.join(f'{places[ks[j]]} {ms[i][j]:.1f}' for j in worst) + f'; {one[0]:.1f} {one[1]}, {one[2]}')
    print('\nplace by place, the first pair\'s largest loss first: ms, and against the copy it is compared with (ms, draws)')
    print(f"{'':34}" + ''.join(f'{i:>20}' for i in ids))
    base = lambda q: q['against'] if q.get('against') in ids else ids[0]
    lead = next((q for q in rows if q['id'] != base(q)), rows[0])
    for j in sorted(range(len(ks)), key=lambda j: ms[base(lead)][j] - ms[lead['id']][j]):
        print(f'{places[ks[j]][:33]:34}' + ''.join(f"{ms[q['id']][j]:8.1f}" + (f"{ms[q['id']][j] - ms[base(q)][j]:+6.1f}{draws[q['id']][j] - draws[base(q)][j]:+6.0f}" if q['id'] != base(q) else ' ' * 12) for q in rows))

OWN = ["the players' own views"]
groups = [(q, p) for q, p in (([q for q in played if not q.get('own')], [p['name'] for p in d['kit']['places']]), ([q for q in played if q.get('own')], OWN)) if q]
for level in levels:
    for rows, places in groups:
        (together if ALL else look)(rows, places, level)
if ALL:
    sys.exit()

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
