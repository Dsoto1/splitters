# The scripted drill against the report: for every round on the body while the runner ran, the chance the report's own
# rounds give a shot at that spot (cover-frames-split.json, on time, target in sight; between its 9 x 4 aims by
# interpolation, mirrored when the runner came back out), summed, beside what the drill counted.
#   python3 expect.py <cover-frames-split.json> <drill-*.json> ...
import json, sys, math, collections
split = json.load(open(sys.argv[1]))
HS = [0.5, 1.15, 1.45, 1.65]
def tables(fps, hidden=False):
    t = {k: collections.defaultdict(lambda: [0, 0]) for k in ('today', 'b1')}
    for x in split:
        if x['fps'] != fps or x['delay'] or (x['sight'] == 0) != hidden: continue
        back = min(max(x['read'] - x['sent'], 0), 99)
        for i, y, s in x['aims']:
            for k, c in (('today', s[min(back, len(s) - 1)]), ('b1', s[0])):
                e = t[k][(i, y)]; e[0] += c != '-'; e[1] += 1
    return {k: {p: a / b for p, (a, b) in v.items()} for k, v in t.items()}
def at(t, side, up):
    i = max(-4, min(3.999, side / 0.1)); a = math.floor(i); u = i - a
    up = max(HS[0], min(HS[-1], up))
    j = next(n for n in range(3) if up <= HS[n + 1]); v = (up - HS[j]) / (HS[j + 1] - HS[j])
    g = lambda p, q: t.get((p, HS[q]), 0)
    return (g(a, j) * (1 - u) + g(a + 1, j) * u) * (1 - v) + (g(a, j + 1) * (1 - u) + g(a + 1, j + 1) * u) * v
runs = collections.defaultdict(list)
for f in sys.argv[2:]:
    d = json.load(open(f)); runs[d['fps']].append(d)
for fps, ds in sorted(runs.items()):
    t = tables(fps)
    for key, hit in (('today', 'hitToday'), ('b1', 'hitB1')):
        got = want = var = n = 0
        for d in ds:
            for r in d['rounds']:
                if not r['onBody'] or not r['moving'] or r['gone']: continue
                # (Which way it ran: the report's runner only ran in. Out, the lag is on the body's other side.)
                p = at(t[key], r['side'] if r['step'] > 0 else -r['side'], r['up'])
                n += 1; got += r[hit] != '-'; want += p; var += p * (1 - p)
        print(f"{fps} fps {key:5}: {n} rounds in sight, counted {got}, the report gives {want:.1f} +- {math.sqrt(var):.1f}")
    late = [r for d in ds for r in d['rounds'] if r['gone'] and r['onBody']]
    print(f"{fps} fps after cover: {len(late)} rounds, today {sum(r['hitToday'] != '-' for r in late)}, B1 {sum(r['hitB1'] != '-' for r in late)} | unlike {sum(d['unlike'] for d in ds)} lost {sum(d['lost'] for d in ds)} stampOff {sum(d.get('stampOff', 0) for d in ds)} of {sum(d['fired'] for d in ds)} | at today's stamp only {sum(r['hitToday'] != '-' and r['hitB1'] == '-' for d in ds for r in d['rounds'])}, at B1's only {sum(r['hitB1'] != '-' and r['hitToday'] == '-' for d in ds for r in d['rounds'])}")
    # At the edge the two depend on each other through the frame, so beside the report only as shares of 100.
    h = tables(fps, True)
    if late:
        for key, hit in (('today', 'hitToday'), ('b1', 'hitB1')):
            want = sum(at(h[key], r['side'] if r['step'] > 0 else -r['side'], r['up']) for r in late)
            print(f"{fps} fps after cover {key:5}: {len(late)} rounds on what was still to be seen, counted {sum(r[hit] != '-' for r in late)}, the report gives {want:.1f}")
