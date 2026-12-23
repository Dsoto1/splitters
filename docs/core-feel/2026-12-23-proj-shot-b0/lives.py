"""Where lives start and how long until contact, from tools/bots/modes.ts --quick files:  python3 lives.py <dir>"""
import glob, json, statistics as st, sys
from collections import defaultdict

by = defaultdict(list)
for f in sorted(glob.glob(sys.argv[1] + '/*.json')):
    m = json.load(open(f))
    by[(m['mode'][5:], m['map'])].append(m)


def med(v):
    v = [x for x in v if x is not None]
    return f'{st.median(v):.1f}' if v else '-'


print('| Mode | Map | bots | min a match | results | kills a min | returns beside a mate | walk: first life | beside a mate | at a point | returns killed 3 to 6 s after | nearest mate at spawn, 10 s on (m) |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
for (mode, name), ms in sorted(by.items()):
    lives = [l for m in ms for l in m['lives']]
    back = [l for l in lives if not l['first']]
    mate = [l for l in back if l['from'] == 'mate']
    point = [l for l in back if l['from'] != 'mate']
    early = sum(1 for l in back if l['end'] == 'killed' and 3 <= l['life'] < 6)
    mins = [m['seconds'] / 60 for m in ms]
    result = ', '.join(':'.join(map(str, m['final'])) if m['final'] else str((m['ffaTop'] or ['?'])[0]) for m in ms)
    print(f"| {mode} | {name} | {ms[0]['players']} | {', '.join(f'{x:.1f}' for x in mins)} | {result} | {sum(len(m['kills']) for m in ms) / sum(mins):.1f} | "
          f"{f'{100 * len(mate) / len(back):.0f} % of {len(back)}' if back else '-'} | {med([l['contact'] for l in lives if l['first']])} | {med([l['contact'] for l in mate])} | {med([l['contact'] for l in point])} | "
          f"{100 * early / max(1, len(back)):.1f} % | {med([l['mate'] for l in back])}, {med([l['mate10'] for l in back])} |")
