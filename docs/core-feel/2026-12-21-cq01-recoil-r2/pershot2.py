# Per-shot table for the R2 probe (from lane B's pershot.py): shots found from the magazine; per shot the peak
# movement over the 6 frames after it, from the frame before (cm, in the shooter's body frame), the frames until the
# muzzle is back within 3 mm of where it was before the shot (singles) or before the burst (after its last round),
# the grip report 3 frames after, the flash's distance from the muzzle, and the after-clip time per body per frame.
import json, math, sys
def d3(a, c): return round(100 * math.dist(a, c), 2) if a and c else None
d = json.load(open(sys.argv[1])); sh = d['shooter']; rows = d['rows']; ss = d['slots'][sh]
shots = [f for f in range(1, len(rows)) if rows[f]['mag'][sh] < rows[f - 1]['mag'][sh]]
trig = [e['f'] for e in d['log'] if e['k'] == 'trigger' and e['s'] == ss and e['act'] == 'shoot']
print(f"{d.get('weapon')} kickOff={d.get('kickOff')} look={rows[0]['av'][sh]['look']}")
print('rounds', len(shots), shots)
print('triggers', len(trig), trig)
A = lambda f: rows[f]['av'][sh]
def peak(s, key, base, n=6):
    vals = []
    for f in range(s, min(len(rows), s + n)):
        p = A(f)['muzzle'] if key == 'muzzle' else A(f)['J'].get(key)
        b = base['muzzle'] if key == 'muzzle' else base['J'].get(key)
        vals.append(d3(p, b) or 0)
    return max(vals)
burst = [s for s in shots if s >= shots[0] and any(abs(s - t) <= 7 and s != t for t in shots)]
print(f"{'shot':>5} {'muzzle':>7} {'upperarm':>8} {'hand_r':>7} {'hand_l':>7} {'clav':>6} {'spine3':>6} {'kick':>5} {'back(f)':>7} {'grip r/l +3':>12} {'flash cm/on':>12}")
for k, s in enumerate(shots):
    b = A(s - 1)
    back = None
    # The window: to the next round, at most 10 frames (a fresh page's first round reaches the body late).
    n = min(10, (shots[k + 1] - s) if k + 1 < len(shots) else 8)
    if s not in burst[1:]:
        pk = peak(s, 'muzzle', b, n)
        if pk >= 0.3:
            for f in range(s, min(len(rows), s + 40)):
                if f > s + 1 and (d3(A(f)['muzzle'], b['muzzle']) or 0) < 0.3 and (d3(A(f - 1)['muzzle'], b['muzzle']) or 0) >= 0.3:
                    back = f - s
    g = A(min(len(rows) - 1, s + 3))['grip']
    fl = [A(f)['flash'] for f in range(s - 1, min(len(rows), s + 6))]
    fd = max([x for q in fl for x in (q['rig'], q['star']) if x is not None] or [0])
    fon = sum(1 for q in fl if q['rig'] is not None or q['star'] is not None)
    fd = f"{fd}/{fon}f"
    kick = max(A(f).get('kick', 0) for f in range(s, min(len(rows), s + 6)))
    kick = max(A(f).get('kick', 0) for f in range(s, min(len(rows), s + n)))
    print(f"{s:>5} {peak(s,'muzzle',b,n):>7} {peak(s,'upperarm_r',b,n):>8} {peak(s,'hand_r',b,n):>7} {peak(s,'hand_l',b,n):>7} {peak(s,'clavicle_r',b,n):>6} {peak(s,'spine_03',b,n):>6} {kick:>5} {str(back) if back is not None else '-':>7} {str(g['r'])+'/'+str(g['l']) if g else '-':>12} {fd:>12}")
if burst:
    b0 = A(burst[0] - 1)
    span = range(burst[0], min(len(rows), burst[-1] + 7))
    mx = max(d3(A(f)['muzzle'], b0['muzzle']) or 0 for f in span)
    rec = None
    for f in range(burst[-1] + 1, len(rows)):
        if (d3(A(f)['muzzle'], b0['muzzle']) or 0) < 0.3: rec = f - burst[-1]; break
    print(f"burst: {len(burst)} rounds, muzzle off its pre-burst place at most {mx} cm; back within 3 mm {rec} frames after the last round")
quiet = [d3(A(f)['muzzle'], A(f - 1)['muzzle']) or 0 for f in range(2, shots[0])]
print('idle frame-to-frame muzzle drift before the first shot: max', max(quiet) if quiet else None, 'cm')
gr = [A(f)['grip'] for f in range(len(rows)) if A(f)['grip'] and A(f)['grip']['r'] is not None]
print('grip over the run: right', min(g['r'] for g in gr), '-', max(g['r'] for g in gr), 'cm; left', min(g['l'] for g in gr if g['l'] is not None), '-', max(g['l'] for g in gr if g['l'] is not None), 'cm')
for i, name in ((sh, 'shooter'), (1 - sh, 'watcher')):
    ms = [r['av'][i]['poseMs'] for r in rows if r['av'][i] and r['av'][i]['poses']]
    kicked = [r['av'][i]['poseMs'] for r in rows if r['av'][i] and r['av'][i]['poses'] and r['av'][i].get('kick', 0) > 0]
    print(f"{name}: after-clip work {sum(ms)/len(ms):.4f} ms a pose over {len(ms)} poses" + (f"; {sum(kicked)/len(kicked):.4f} ms over the {len(kicked)} kicked ones" if kicked else ''))
