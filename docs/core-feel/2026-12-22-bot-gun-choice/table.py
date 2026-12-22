# python3 table.py holds.json: the tables in README.md
import json, sys
o = json.load(open(sys.argv[1])); H = [h for r in o for h in r['holds']]
def row(n, H):
    t = lambda k: sum(h[k] for h in H)
    if H: print(f"| {n} | {len(H)} | {t('s'):.0f} | {t('oil')} | {t('puddles')} | {t('igniter')} | {t('lit')} ({t('litInHold')} in the hold) | {sum(h['lit'] > 0 for h in H)} | {t('dmg'):.0f} | {t('kills')} | {t('self'):.0f} |")
print('| holds | n | s | oil shots | puddles | igniter shots | puddles lit | holds that lit one | enemy damage | kills | self damage |')
G = [h for h in H if h['gunOnHand']]
row('all', H); row('a damaging gun on hand', G)
R = [h for h in G if h['s'] >= 0.3]; row('...held 0.3 s or more', R); row('...shorter', [h for h in G if h['s'] < 0.3])
row('...that laid oil', [h for h in G if h['oil']])
for m in dict.fromkeys(r['map'] for r in o): row(m, [h for h in G if h['map'] == m]); row(m + ' 0.3 s+', [h for h in R if h['map'] == m])
for skip in (None, 'erosion'):
    S = {}
    for r in o:
        if r['map'] == skip: continue
        for w, x in r['side'].items():
            t = S.setdefault(w, dict(s=0, near=0, dmg=0, kills=0))
            for k in t: t[k] += x[k]
    print('without', skip, {w: (round(S[w]['near']), round(S[w]['dmg']), S[w]['kills'], round(S[w]['dmg'] / S[w]['near'], 1)) for w in ('core.oil_slicker', 'core.pistol')})
    X = [h for h in H if h['map'] != skip]; print('  oil incl. damage after the gun was gone:', round(sum(h['dmg'] for h in X) / sum(h['nearS'] for h in X), 1), 'per s near an enemy')
