import json,glob,sys
from collections import Counter
for d in sys.argv[1:]:
    print(d[-40:])
    for arm in('main','own','both'):
        K=Counter();H=Counter();al=st=other=n=lv=0;own=[];meant=Counter()
        for f in sorted(glob.glob(d+f'/{arm}-*.json')):
            if f.endswith('counters.json'):
                for c in json.load(open(f)):
                    n+=1; other+=c['ff']['kills'].get('mate:other',0)
                    for e in c['ff'].get('log',[]):
                        o=e['side'] in('self','mate'); k=('own' if o else 'enemy')+':'+e['how']+':'+e['by']
                        H[k]+=1; K[k]+=e['died']
                        if e['how']=='shot' and e['by'] in('mate','self') : meant[(k,e['meant'])]+=1
                        if o and e['died']: own.append((e['how'],e['by'],e['meant'],e['from'],e['dist'],e['via']))
            else:
                for r in json.load(open(f)):
                    for b in r['bots']: st+=b['why'].get('hazard',0); lv+=b['alive']
        print(arm,n,'killed',dict(K),'\n   hurt',dict(H),'\n   own-side total',sum(v for k,v in K.items() if k[:3]=='own'),'all',sum(K.values()),'stopped s/match',round(st/n,1),'%',round(100*st/lv,1),'other mate kills',other,'shot by own side',dict(meant)); print('   own:',own) if arm=='both' else 0
