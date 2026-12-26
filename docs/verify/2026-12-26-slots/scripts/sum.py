import json,glob,sys,statistics as st
from collections import Counter
d,m=sys.argv[1:3]; med=lambda a: round(st.median(a),1) if a else None
print('mode | map | n | players | minutes (median, min-max) | ended by | wins | final median | kills/player/10min | spawn kills <3s % | <5s % | walk to contact median s | fight share | stuck/bot/10min')
for f in sorted({(x.split('/')[-1].split('-')[0]) for x in glob.glob(d+'/*.json')}):
    for k in(m,'zz_'+m):
        R=[json.load(open(x)) for x in sorted(glob.glob(f'{d}/{f}-{k}-*.json'))]
        if not R: continue
        mins=[r['seconds']/60 for r in R]; W=Counter((r['end'] or {}).get('team') or ('ffa' if not r['teams'] else 'draw') for r in R); K=[len(r['kills']) for r in R]; n=sum(K)
        print(f,'NEW' if k[0]=='z' else 'old',len(R),R[0]['players'],f"{med(mins)} ({min(mins):.1f}-{max(mins):.1f})",dict(Counter(r['endedBy'] for r in R)),dict(W),[med([r['final'][i] for r in R if len(r['final'])>i]) for i in range(len(R[0]['final']))][:2],round(sum(k/p['players']/p['seconds']*600 for k,p in zip(K,R))/len(R),1),f"{100*sum(r['spawnKills'] for r in R)/max(1,n):.1f}",f"{100*sum(r['spawnKillsWide'] for r in R)/max(1,n):.1f}",med([w for r in R for w in r['walks']]),med([r['fightShare'] for r in R]),round(sum(sum(r.get('stuck') or [0])/r['players']/r['seconds']*600 for r in R)/len(R),1))
