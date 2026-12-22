import json,os,random,statistics as st
D=os.path.dirname(os.path.abspath(__file__)); random.seed(1)
def ci(v): b=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(4000)); return f'{st.mean(v):.1f} [{b[100]:.1f}, {b[3899]:.1f}]'
for a in ['main','both']:
    R=[json.loads(l) for l in open(f'{D}/hold-{a}.jsonl') if l[0]=='{']
    for n in range(4):
        r=[x for x in R if x['mines']==n]; print(a,'mines',n,'matches',len(r),*(f'{k} {ci([x[k] for x in r])}' for k in ('through','holderDeaths','attackerDeaths','byMine','mineHits','mineDamage','gone')),'seconds to cross',round(sum(x['crossSeconds'] for x in r)/max(1,sum(x['through'] for x in r)),1),sep=' | ')
