# python3 short.py short-now.json.gz
import gzip, json, sys
from collections import Counter
o = json.load(gzip.open(sys.argv[1])); H = [h for r in o for h in r['holds']]
for c in ('special', 'ordinary', 'melee'):
    X = [h for h in H if h['cls'] == c]; S = [h for h in X if h['short']]
    print(c, 'holds', len(X), 'put away before up', len(S), f'{100*len(S)/max(1,len(X)):.0f}%', '| all put in hand by', dict(Counter(h['by'] for h in X)), '| short ones by', dict(Counter(h['by'] for h in S)))
    C = [h for h in S if 'move' in h]
    print('   chosen then dropped', len(C), '| what changed', dict(Counter(h['move'] for h in C)), '| putting back keeps it: distance', sum(h['keepDist'] for h in C), 'target', sum(h['keepTarget'] for h in C), 'magazines', sum(h['keepMags'] for h in C), 'all three', sum(h['sameState'] for h in C), '| new gun', sum(h['newGun'] for h in C), '| closer', sum(h['db'] < h['da'] for h in C), '| next', Counter(h['next'] for h in S).most_common(4))
print('| map | class | bot-s in hand | raising s | with an enemy in sight | on short holds s | with an enemy in sight |')
for m in list(dict.fromkeys(r['map'] for r in o)) + [None]:
    for c in ('special', 'ordinary', 'melee'):
        t = Counter()
        for r in o:
            if m in (None, r['map']): t.update(r['T'][c])
        if t['held']: print(f"| {m or 'all'} | {c} | {t['held']/60:.0f} | {t['raising']/60:.1f} ({100*t['raising']/t['held']:.1f}%) | {t['raisingSeen']/60:.1f} | {t['wasted']/60:.1f} | {t['wastedSeen']/60:.1f} |")
W = Counter(h['w'] for h in H); S = Counter(h['w'] for h in H if h['short']); print({w: f'{S[w]}/{n}' for w, n in W.most_common(30)})

for c in ('special', 'ordinary', 'melee'):
    for by in ('spawn', 'choice', 'pickup'):
        S = [h for h in H if h['cls'] == c and h['short'] and h['by'] == by]
        if not S: continue
        g = sorted(h['gap'] for h in S if h.get('gap') is not None); q = lambda p: g[min(len(g) - 1, int(len(g) * p))] if g else None
        print(c, by, len(S), 'in hand s', round(sum(h['d'] for h in S) / 60, 1), '| already up when given', sum(h['ready'] for h in S), '| back to the gun before', sum(h['next'] == h['prev'] for h in S), '| margin at the drop 25/50/75%', q(.25), q(.5), q(.75), 'under 0.15', sum(x < .15 for x in g), 'under 0.3', sum(x < .3 for x in g), '| inside its own blast', sum(h.get('blast', False) for h in S), '| seen enemy', sum(h['seen'] > 0 for h in S), '| dist at drop median', sorted(h.get('dist', 0) for h in S)[len(S) // 2])
