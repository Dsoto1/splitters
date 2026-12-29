import json,collections,sys
S=sys.argv[1]; bad=0; T=collections.defaultdict(collections.Counter)
for m in ('cinder_foundry','pharaohs_reach'):
    P=lambda f:[(json.loads(l.split(' | other')[0]),l.split('kills: ')[1].strip()) for l in open(f'{S}/{m}-{f}.txt') if l.startswith('{')]
    o,n=P('old'),P('new'); assert len(o)==len(n)==4,(m,len(o),len(n))
    E=collections.defaultdict(collections.Counter); waves=collections.Counter()
    for l in open(f'{S}/{m}-events.jsonl'):
        e=json.loads(l); k=(e['seed'],e.get('w'))
        if e['e']=='shot':
            E[k]['shots']+=1; E[k]['charge']+=e.get('c',0)
            if [h for h in e['hit'] if h is not None]: E[k]['hits']+=1
        elif e['e'] in('impact','land') and e['hit'] is not None: E[k]['hits']+=1; E[k][e['e']]+=1
        elif e['e']=='wave': waves[e['seed']]+=1
    for (a,ao),(b,bo) in zip(o,n):
        for w,r in b['group1'].items():
            old={k:v for k,v in r.items() if k not in('hits','charge')}
            ev=E[(b['seed'],'core.'+w)]
            ok=old==a['group1'][w] and ev['shots']==r['shots'] and ev['hits']==r['hits'] and abs(ev['charge']-r['charge'])<0.02*max(1,r['shots'])/2
            bad+=not ok
            for k,v in r.items(): T[(m,w)][k]+=v
            T[(m,w)]['land']+=ev['land']; T[(m,w)]['rawcharge']+=ev['charge']
        assert ao==bo and a['kills']==b['kills']
    print(m,'waves',dict(waves))
print('rows that disagree',bad)
for k,v in T.items(): print(k,dict(v))
