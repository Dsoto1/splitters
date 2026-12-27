import json,sys
for f in sys.argv[1:]:
    R=[json.loads(l) for l in open(f)]; n=len(R); a=lambda g: sum(map(g,R))/n; t=lambda g: sum(map(g,R))
    k=t(lambda r:r['kills']); print(f"{f.split('/')[-1]:22} {n} matches: living time mid {a(lambda r:r['lv']['mid']):.1f} % top {a(lambda r:r['lv']['top']):.1f} %; kills {k} ({', '.join(str(r['kills']) for r in R)}); from mid {t(lambda r:r['from']['mid'])} top {t(lambda r:r['from']['top'])}, victims mid {t(lambda r:r['on']['mid'])} top {t(lambda r:r['on']['top'])}; > 3.4 m above {t(lambda r:r['above'])}; early {t(lambda r:r['early'])} of {t(lambda r:r['arrivals'])}; stuck {t(lambda r:r['stuck'])} (up {t(lambda r:r['stuckUp'])}); embers {t(lambda r:r['side'].get('embers',0))} tide {t(lambda r:r['side'].get('tide',0))}; kills at posts {t(lambda r:r['hintKills'])}; caps {t(lambda r:sum(r['caps'].values()))}")
    H={}
    for r in R:
        for h,s in r['hint'].items(): H[h]=H.get(h,0)+s
    if H: print('   seconds at each post:',H)
