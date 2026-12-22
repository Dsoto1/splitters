# Every measure by arm, from out/*.json (bot-report's rows) and the counters. table.py <out dir> [mode]
import json,sys,glob,os
D=sys.argv[1]; mode=sys.argv[2] if len(sys.argv)>2 else 'koth'
for f in sorted(glob.glob(f'{D}/*-{mode}-?.json')):
    n=os.path.basename(f)[:-5]; rows=json.load(open(f)); c=f[:-5]+'.counters.json'; cnt=json.load(open(c)) if os.path.exists(c) else []
    hz=al=0
    for r in rows:
        for b in r['bots']: al+=b['alive']; hz+=sum(b['doing'].get('hazard',[0,0]))
    print(n,len(rows),'kills',sum(r['kills'] for r in rows),'mine kills',sum(r['weaponKills'].get('core.mine',0) for r in rows),f'hazard {100*hz/al:.1f}%',[{k:round(v,1) for k,v in x.items()} for x in cnt][:3])
