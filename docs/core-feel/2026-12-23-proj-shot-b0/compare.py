"""CQ01-PROJ-SHOT: an arm's matches beside B0's marks.

  python3 compare.py marks <rows.json ...> > b0.marks.json      one line a match, from bot-report --json files
  python3 compare.py T b0.marks.json <rows.json ...>            must be the same match for match, but for shot counts
  python3 compare.py A b0.marks.json <rows.json ...>            matches without a projectile gun's fire must be the same; per mode, kills a minute and captures with 95 % intervals
"""
import json, math, pathlib, sys

# The guns whose main trigger launches a projectile (what sends the new event), from the game's own weapon files.
GUNS = {d['id'] for d in map(lambda f: json.load(open(f)), sorted(pathlib.Path(__file__).resolve().parents[3].glob('content/weapons/*.json'))) if d.get('kind') == 'projectile'}
assert len(GUNS) == 29, len(GUNS)
# May differ between equal matches: this machine's clock, and what counts `shot` events.
LOOSE = {'tickMs', 'tickP95', 'thinkMs', 'weaponUse', 'postShots'}


def strip(v):
    if isinstance(v, dict):
        return {k: strip(x) for k, x in v.items() if k not in LOOSE}
    return [strip(x) for x in v] if isinstance(v, list) else v


def mark(r):
    import hashlib
    guns = {w: n for w, n in r['launched'].items() if w in GUNS}
    return dict(key=f"{r['mode']} {r['map']} {r['seed']}", print=r['print'], row=hashlib.sha256(json.dumps(strip(r), sort_keys=True).encode()).hexdigest()[:16],
                seconds=r['seconds'], kills=r['kills'], byBots=sum(r['weaponKills'].values()), deaths=r['deaths'], captures=r['captures'], guns=guns)


def rows(files):
    return [mark(r) for f in files for r in json.load(open(f))]


def main():
    what, *rest = sys.argv[1:]
    if what == 'marks':
        ms = sorted(rows(rest), key=lambda m: m['key'])
        assert len({m['key'] for m in ms}) == len(ms), 'a match twice'
        print('[\n' + ',\n'.join(json.dumps(m) for m in ms) + '\n]')
        return
    base = {m['key']: m for m in json.load(open(rest[0]))}
    arm = {m['key']: m for m in rows(rest[1:])}
    print(f'{len(base)} matches in B0, {len(arm)} in this arm, missing here {len(base.keys() - arm.keys())}, unknown to B0 {len(arm.keys() - base.keys())}')
    both = sorted(base.keys() & arm.keys())
    same = [k for k in both if base[k]['print'] == arm[k]['print']]
    rowsame = [k for k in both if base[k]['row'] == arm[k]['row']]
    print(f'the same tick for tick: {len(same)} of {len(both)}; the same in every other number: {len(rowsame)}')
    if what == 'T':
        for k in both:
            if k not in same or k not in rowsame:
                print('  DIFFERS', k)
        sys.exit(0 if len(same) == len(rowsame) == len(base) == len(arm) else 1)
    quiet = [k for k in both if not base[k]['guns'] and not arm[k]['guns']]
    bad = [k for k in quiet if k not in same]
    print(f'no projectile gun fired in {len(quiet)}: of them the same {len(quiet) - len(bad)}', *bad[:20])
    for mode in sorted({k.split()[0] for k in both}):
        ks = [k for k in both if k.startswith(mode + ' ')]
        for name in ('byBots', 'captures') if mode == 'core.ctf' else ('byBots',):
            per = (lambda m: 60 * m[name] / m['seconds']) if name == 'byBots' else (lambda m: m[name])
            d = [per(arm[k]) - per(base[k]) for k in ks]
            n, mean = len(d), sum(d) / len(d)
            b = sum(per(base[k]) for k in ks) / n
            half = 1.96 * math.sqrt(sum((x - mean) ** 2 for x in d) / max(1, n - 1) / n)
            lo, hi = 100 * (mean - half) / b if b else 0, 100 * (mean + half) / b if b else 0
            verdict = 'REGRESSION' if hi < 0 and 100 * mean / b < -10 else 'more seeds' if lo < -10 else 'held'
            print(f"{mode:14} {'kills a minute' if name == 'byBots' else 'captures':15} n {n:3}  {b:6.2f} -> {b + mean:6.2f}  {mean:+.2f} ± {half:.2f} ({lo:+.1f} to {hi:+.1f} %)  {verdict}")
    sys.exit(1 if bad else 0)


main()
