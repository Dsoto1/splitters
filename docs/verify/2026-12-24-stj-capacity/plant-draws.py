# What a map's hand-set plants cost in draws on Low, worked out without a browser, and what other ways of batching them would cost.
#   python3 plant-draws.py <before.json> <after.json> <places.json> [results.json of the phone kit, <row before> <row after>]
# places.json: [{"name", "eye": [x, y, z], "target": [x, y, z]}, …]. The game draws one batch for each kind, level of detail and square of ground
# (64 m, twice as wide a level; environmentVisuals.ts), one draw for each part of the model, if the batch's box is in view. That is repeated here
# at 639 x 294 and Low's distances. With results.json it first shows how near this comes to the measured draws: on 24 December over 45 places
# 17.6 and 18.8 draws worked out, 17.6 and 20.3 measured.
import collections, glob, json, math, os, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ENV = os.path.join(HERE, '../../../packages/client/public/env')
LOD, FOV, ASPECT, SQUARE = 0.6, 1.35, 639 / 294, 64


def levels(species):
    """[(from this distance, parts)], nearest first, out of the model file."""
    f = sorted(glob.glob(f'{ENV}/{species[4:]}.*.glb'))
    b = open(f[0], 'rb').read()
    g = json.loads(b[20:20 + struct.unpack('<I', b[12:16])[0]])
    return sorted((n.get('extras', {}).get('distance', 0), len(g['meshes'][n['mesh']]['primitives'])) for n in g['nodes'] if 'mesh' in n)


def plants(path):
    es = json.load(open(path))['entities']
    return [(e['model'], e.get('variant', 0), e['position']) for e in es if e['kind'] == 'prop' and e.get('model', '').startswith('env.')]


def planes(place):
    e, t = place['eye'], place['target']
    f = [t[i] - e[i] for i in range(3)]
    n = math.sqrt(sum(v * v for v in f)); f = [v / n for v in f]
    s = [f[2], 0, -f[0]]; n = math.hypot(s[0], s[2]) or 1; s = [v / n for v in s]
    u = [f[1] * s[2] - f[2] * s[1], f[2] * s[0] - f[0] * s[2], f[0] * s[1] - f[1] * s[0]]
    tan = math.tan(FOV / 2)
    return e, [f] + [[f[i] * k / math.sqrt(1 + k * k) + g * a[i] / math.sqrt(1 + k * k) for i in range(3)] for a, k in ((s, tan * ASPECT), (u, tan)) for g in (1, -1)]


def draws(plist, place, cut=None, square=SQUARE):
    """cut: plants with one level are left out from this distance on; square: how wide the squares of those plants are."""
    e, P = planes(place)
    batches = collections.defaultdict(list)
    for m, v, p in plist:
        L, d = KINDS[m], math.dist(p, e)
        if cut and len(L) == 1 and d > cut: continue
        lv = max(i for i, (far, _) in enumerate(L) if d / LOD >= far)
        size = square if len(L) == 1 else SQUARE * min(8, 2 ** lv)
        batches[(m, v, lv, math.floor(p[0] / size), math.floor(p[2] / size))].append(p)
    n = 0
    for (m, _, lv, _, _), c in batches.items():
        r, h = (0.4, 0.6) if len(KINDS[m]) == 1 else (1.2, 1.6) if 'shrub' in m or 'hedge' in m else (5, 9)
        lo = [min(p[i] for p in c) - (0 if i == 1 else r) for i in range(3)]
        hi = [max(p[i] for p in c) + (h if i == 1 else r) for i in range(3)]
        if all(sum(q[i] * ((hi if q[i] > 0 else lo)[i] - e[i]) for i in range(3)) >= 0 for q in P): n += KINDS[m][lv][1]
    return n


before, after, places = plants(sys.argv[1]), plants(sys.argv[2]), json.load(open(sys.argv[3]))
KINDS = {m: levels(m) for m in {p[0] for p in before + after}}
mean = lambda v: sum(v) / len(v)
base = [draws(before, p) for p in places]
if len(sys.argv) > 6:
    r = json.load(open(sys.argv[4])); steps = {s['row']: {p['k']: p['draws'] for p in s['places']} for s in r['runs'][-1]['steps']}
    at = {p['name']: k for k, p in enumerate(r['kit']['places'])}
    real = [steps[sys.argv[6]][at[p['name']]] - steps[sys.argv[5]][at[p['name']]] for p in places]
    mine = [draws(after, p) - b for p, b in zip(places, base)]
    print(f'measured {mean(real):.1f} more draws a picture, worked out {mean(mine):.1f}; furthest apart {max(abs(a - b) for a, b in zip(real, mine))}')
print(f'{len(places)} places, {len(before)} plants before, {len(after)} after: more draws a picture in the mean, and at the worst place')
for name, o in (('as the game does it', {}), ('plants with one level in squares of 128 m', {'square': 128}), ('in squares of 256 m', {'square': 256}), ('left out from 100 m on', {'cut': 100}), ('left out from 150 m on', {'cut': 150})):
    d = [draws(after, p, **o) - b for p, b in zip(places, base)]
    print(f'  {name:42s} {mean(d):5.1f} {max(d):4d}')
of = lambda ps, m: [p for p in ps if p[0] == m]
for m in sorted(KINDS):  # (batches never hold two kinds, so the kinds' shares add up)
    d, w = ([draws(of(after, m), q, **o) - draws(of(before, m), q) for q in places] for o in ({}, {'square': 256}))
    if any(d): print(f'  of them {m:34s} {mean(d):5.1f} {max(d):4d}   in squares of 256 m {mean(w):5.1f} {max(w):4d}')
