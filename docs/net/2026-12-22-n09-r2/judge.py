#!/usr/bin/env python3
"""N09-R2: every drawn frame near a hand-over, against the server's own ticks.
usage: judge.py run.json...   Draw ticks are the page's own (Interpolator lastDraw)."""
import json, sys, math
from collections import Counter
NEAR = 1.5      # m: within this of someone's own path is "where they were"
def judge(f, show=3):
    d = json.load(open(f)); V = d['viewer']; VS = d.get('viewers', [V])
    tr = {}                                   # slot -> {tick: (occ, alive, x,y,z)}
    for t, L in d['truth']:
        for s, o, a, x, y, z in L: tr.setdefault(s, {})[t] = (o, a, x, y, z)
    first, last = d['truth'][0][0], d['truth'][-1][0]
    H = []                                    # slot, tick, old occ, new occ: the slot full in both ticks
    gaps = 0
    for s, T in tr.items():
        if s in VS: continue
        prev = None
        for t in range(first, last + 1):
            c = T.get(t)
            if c and prev and c[0] != prev[1][0]:
                if prev[0] == t - 1: H.append((s, t, prev[1][0], c[0]))
                else: gaps += 1
            if c: prev = (t, c)
    P = d['pushes']; F = d['frames']
    nexth = {}
    for i, (s, h, *_) in enumerate(H): nexth[(s, h)] = min((g for q, g, *_ in H if q == s and g > h), default=10**9)
    def path(s, occ, a, b):
        T = tr[s]; return [T[t][2:] for t in range(a, b + 1) if t in T and T[t][0] == occ and T[t][1]]
    def dist(p, pts): return min((math.dist(p, q) for q in pts), default=math.inf)
    n = Counter(); rows = []; bad = []; waits = []; tail = []; ctl = Counter()
    for s, h, old, new in H:
        # The hand-over counts from the newcomer's first living tick: until then nobody new is there to draw.
        g = next((t for t in range(h, h + 400) if t in tr[s] and tr[s][t][0] == new and tr[s][t][1]), None)
        if g is None: n['newcomer never alive'] += 1; continue
        n['spawned a tick or more after'] += g > h; waits.append(g - h); free, h = h, g
        k = next((i for i, p in enumerate(P) if p[0] >= h), None)
        if k is None: continue
        for fr in F:
            if free <= fr[1] < P[k][0] and fr[0] >= free:
                q = next((x for x in fr[2] if x[0] == s), None)
                n['between (freed, not spawned): frames'] += 1
                if q: n['between: someone drawn'] += 1; tail.append(round(fr[0] - free, 1))
        p = P[k]; prevtick = P[k - 1][0] if k else p[0] - 2
        merged = p[0] - prevtick > 2; heldthen = s in p[2]
        before = tr[s][free - 1]; af = next((tr[s][t] for t in range(h, h + 120) if t in tr[s] and tr[s][t][0] == new and tr[s][t][1]), None)
        if not af: n['newcomer never alive'] += 1; continue
        me = tr[V].get(h); far = math.dist(af[2:], me[2:]) if me else 0; jump = math.dist(af[2:], before[2:])
        n['handovers'] += 1; n['far (60 m+)'] += far >= 60; n['far (150 m+)'] += far >= 150; n['first delivery merged'] += merged; n['held back then'] += heldthen
        n['the case: merged, held, old one alive'] += merged and heldthen and before[1] == 1
        n['old one alive'] += before[1]
        q = next((q for q in (p[4] if len(p) > 4 else []) if q[0] == s), None)
        if q and q[1]: n['the merge carried the old pose'] += min((math.dist(q[2:], z) for z in path(s, new, h, h + 14)), default=9e9) > NEAR
        seen = 0
        for fr in F:
            t, latest, poses, bodies, nv, differ, ms = fr[:7]
            own = next((q for q in reversed(fr[7]) if q[0]), None) if len(fr) > 7 else (1, t, latest)
            if not (h <= latest and p[0] <= t <= min(h + 90, nexth[(s, free)] - 8)) or latest >= nexth[(s, free)]: continue
            T = int(t); seen += 1
            newp, oldp = path(s, new, max(h, T - 14), T + 14), path(s, old, free - 60, free)
            for what, L in (('drawn', poses), ('body', bodies)):
                q = next((x for x in L if x[0] == s), None)
                if q is None:
                    n[f'{what}: newcomer alive, not drawn'] += bool(newp and tr[s].get(T, (0, 0))[1]); continue
                if what == 'body' and (own is None or own[2] < p[0]): n['body: placed before the snapshot came (left out)'] += 1; continue
                if what == 'body' and tr[s].get(T, (0, 0, 0))[1] == 0: continue
                a, b = dist(q[1:], newp), dist(q[1:], oldp)
                if a <= NEAR: n[f'{what}: right'] += 1
                elif b <= NEAR: n[f'{what}: AT THE OLD PLACE'] += 1; bad.append((what, s, h, round(t, 1), round(a, 1), 'far' if far >= 60 else 'near', 'merged' if merged else '', 'held' if heldthen else '', f'draw +{t-h:.0f}'))
                elif oldp and newp and b + a < min(math.dist(o, w) for o in oldp[-3:] for w in newp) + 6 and min(a, b) > 3: n[f'{what}: ON THE WAY from the old place'] += 1; bad.append((what + ' slide', s, h, round(t, 1), round(a, 1), round(b, 1), f'draw +{t-h:.0f}'))
                else: n[f'{what}: elsewhere'] += 1; bad.append((what + '?', s, h, round(t, 1), round(a, 1), round(b, 1), f'draw +{t-h:.0f}'))
        n['handovers with a frame after'] += seen > 0; n['frames after, in 1.5 s'] += seen
    # Control: everyone else, every frame, by the same measure.
    hs = {}
    for s, h, *_ in H: hs.setdefault(s, []).append(h)
    for fr in F:
        T = int(fr[0])
        for q in fr[2]:
            s = q[0]
            if s in VS or any(h - 20 <= T <= h + 100 for h in hs.get(s, [])) or T not in tr.get(s, {}): continue
            occ = tr[s][T][0]; pts = path(s, occ, T - 14, T + 14)
            if pts: ctl['right' if dist(q[1:], pts) <= NEAR else 'off'] += 1
    fps = 1000 * (len(F) - 1) / (F[-1][6] - F[0][6]) if len(F) > 1 else 0
    print(f"== {f}  {d['kind']} {d['map']} guards={d['guards']} frames {len(F)} ({fps:.1f}/s) events {len(d['events'])} slot empty between {gaps} page errors {len(d['errs'])} views {Counter(x[4] for x in F).most_common(2)} views differ {sum(x[5] for x in F)}")
    for k, v in n.items(): print(f'   {k}: {v}')
    print('   ticks from freed to spawned: most', max(waits, default=0), ' old one drawn past the freeing, ticks: most', max(tail, default=0), 'n', len(tail))
    print('   everyone else:', dict(ctl))
    for b in bad[:int(__import__("os").environ.get("SHOW", show))]: print('    ', b)
    return n
for f in sys.argv[1:]: judge(f, 12)
