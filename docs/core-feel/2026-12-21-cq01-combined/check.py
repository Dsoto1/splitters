# CQ01 combined check (R1 + R2): per shot, the kick, its return, the hands, the flash. python3 check.py <run.json>...
import json, math, sys
def dist(a, b): return 100 * math.dist(a, b) if a and b else None
for fn in sys.argv[1:]:
    d = json.load(open(fn)); solo = 'slot' in d; sh = 0 if solo else d['shooter']; slot = d['slot'] if solo else d['slots'][sh]
    R = [r if solo else r['av'][sh] for r in d['rows']]
    trig = [e['f'] for e in d['log'] if e['k'] == 'trigger' and e['s'] == slot and e['act'] == 'shoot']
    mags = [r['mag'] if solo else r['mag'][sh] for r in d['rows']]
    shots = [f for f in range(1, len(mags)) if mags[f] < mags[f - 1]]
    print('\n==', '/'.join(fn.split('/')[-2:]), '| rounds', mags[0] - mags[-1], '| clips', len(trig), '| doubles', len(trig) - len(set(trig)))
    rest = R[shots[0] - 1]; ang = lambda r: math.degrees(math.asin(max(-1, min(1, r['gun'][1])))) if r.get('gun') else None
    for i, s in enumerate(shots):
        n = min(6, (shots[i + 1] - s) if i + 1 < len(shots) else 6); w = range(s, min(s + n, len(R)))
        b = R[s - 1]
        print(f"shot {i+1:2} f{s} from the frame before: muzzle {max(dist(R[f]['muzzle'], b['muzzle']) or 0 for f in w):.1f} cm, clavicle {max(dist(R[f]['J'].get('clavicle_r'), b['J'].get('clavicle_r')) or 0 for f in w):.1f}, spine {max(dist(R[f]['J'].get('spine_03'), b['J'].get('spine_03')) or 0 for f in w):.1f}", end='')
        if ang(b) is not None: print(f", rise {max(ang(R[f]) - ang(b) for f in w):+.2f} deg; from rest: muzzle {max(dist(R[f]['muzzle'], rest['muzzle']) or 0 for f in w):.1f} cm, rise {max(ang(R[f]) - ang(rest) for f in w):+.2f}", end='')
        print()
    last = shots[-1]
    print('after the last shot, muzzle from its settled place (cm) at +2,6,9,12,15,18 frames:', [round(dist(R[last + k]['muzzle'], R[last + 30]['muzzle']), 1) for k in (2, 6, 9, 12, 15, 18) if last + 30 < len(R)])
    G = [(f, R[f]['grip']) for f in range(len(R)) if R[f].get('grip')]
    for h in 'rl':
        v = [(g[h], f) for f, g in G if g[h] is not None]
        idle = [x for x, f in v if f < shots[0]]; act = [x for x, f in v if any(0 <= f - s < 12 for s in shots)]
        if act: print('hand', h, 'cm off its grip: idle max', max(idle, default=None), 'shooting min/max', min(act), max(act), '| missing', len(R) - len(v))
    if R[0].get('stock'):
        v = [(dist(r['stock'], r['J'].get('upperarm_r')), f) for f, r in enumerate(R)]; z = [r['stock'][2] - r['J']['upperarm_r'][2] for r in R]
        print('stock to the shoulder joint cm: at rest', round(v[shots[0] - 1][0], 1), 'shooting min/max', round(min(x for x, f in v if f >= shots[0]), 1), round(max(x for x, f in v if f >= shots[0]), 1), '| ahead of the joint cm: rest', round(100 * z[shots[0] - 1], 1), 'min/max', round(100 * min(z[shots[0]:]), 1), round(100 * max(z[shots[0]:]), 1), '| most the stock moved from rest cm', round(max(dist(r['stock'], R[shots[0] - 1]['stock']) for r in R[shots[0]:]), 1), '| fit kept', len({str(r.get('fit')) for r in R[shots[0]:]}), 'value(s)')
    fl = [(R[f]['fl'], f) for f in range(len(R)) if R[f].get('fl') is not None]
    print('flash frames', len(fl), 'cm off the muzzle, max', max([x for x, _ in fl], default=None))
    cams = [r['cam'] if solo else r['cams'][sh] for r in d['rows']]; print('camera pitch, shooter: min/max', min(cams), max(cams), 'at each shot', [cams[s] for s in shots][:4], '...')
