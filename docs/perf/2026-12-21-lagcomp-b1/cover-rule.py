# On paper only: B1's stamp held to at most N ticks behind today's, reckoned from rounds already judged at every stamp
# between the two (cover-frames.mjs). N = 0 is today, no N is B1.
#   python3 cover-rule.py <cover-frames*.json> ...
import json, sys
T = 1000 / 60
rows = [x for f in sys.argv[1:] for x in json.load(open(f))]
NS = [0, 1, 2, 3, 4, 6, 99]
for mode in ('split', 'online'):
    for fps in (30, 60):
        a = [x for x in rows if x['fps'] == fps and (x['mode'] == 'online') == (mode == 'online')]
        if not a: continue
        runs = len({(x['phase'], x.get('delay'), x.get('shooter'), x.get('swap')) for x in a})
        gaps = [x['read'] - x['sent'] for x in a]
        print(f"{mode} {fps} fps, {runs} runs; ticks between the stamps: " + ', '.join(f"{g}: {gaps.count(g)}" for g in sorted(set(gaps))))
        for n in NS:
            seen = hits = 0; late = []
            for x in a:
                gap = max(0, x['read'] - x['sent']); k = max(0, gap - n)
                for i, y, s in x['aims']:
                    if k >= len(s): raise SystemExit('a stamp that was not judged')
                    c = s[k] != '-'
                    if x['sight']: seen += 1; hits += c
                    elif c: late.append(x['gone'])
            print(f"  {'today' if n == 0 else 'B1' if n == 99 else f'at most {n}':10} in sight {100 * hits / max(1, seen):5.1f} of 100 | behind cover {len(late) / runs:6.1f} a run, longest {round(max(late, default=0) * T)} ms")
