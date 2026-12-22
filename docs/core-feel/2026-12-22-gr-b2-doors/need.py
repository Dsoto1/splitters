# What each map would need if an opening with no walkable ground under it took no place (14 places; floors that give way share one).
import json,glob,os
D=os.path.dirname(os.path.abspath(__file__)); C={f['map']:f['census'] for f in json.load(open(D+'/out/census.json'))}
print('| Map | Openings now | Of them windows | With walkable ground | ...that can ever be shut | Floors with ground (one place for all) | Needs: every door / only those that can shut | Over 14? |\n|---|---|---|---|---|---|---|---|')
for p in sorted(glob.glob(D+'/out/f/s-*.json')):
    f=json.load(open(p))[0]; c=C[f['map']]; g=[o for o in c if o['ground']>0]; s=[o for o in g if o['why']]; fl=sum(f['ground'].values()); a,b=len(g)+(fl>0),len(s)+(fl>0)
    print(f"| {f['map']} | {len(c)} | {sum(o['kind']=='window' for o in c)} | {len(g)} | {len(s)} | {fl} {f['ground'] or ''} | {a} / {b} | {'yes' if b>14 else 'only counting every door' if a>14 else 'no'} |")
