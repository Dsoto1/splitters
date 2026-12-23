"""Deathmatch, both arms: python3 table.py rows.jsonl"""
import glob,json,statistics as st,sys,os
from collections import defaultdict
R=defaultdict(dict)
for l in open(sys.argv[1]):
    m=json.loads(l); m['lives']=[dict(zip(('slot','at','first','contact','life','end'),v)) for v in m['lives']]; R[m['map']].setdefault(m['arm'],{})[m['seed']]=m
def row(ms):
    k=[x for m in ms for x in m['kills']]; life=[x[5] for x in k]; n=len(k); mins=sum(m['seconds'] for m in ms)/60
    back=[l for m in ms for l in m['lives'] if not l['first']]; w=[l['contact'] for l in back if l['contact'] is not None]; w1=[l['contact'] for m in ms for l in m['lives'] if l['first'] and l['contact'] is not None]
    sp=[]
    for m in ms:
        by=defaultdict(int); slots={l['slot'] for l in m['lives']}
        for x in m['kills']:
            if x[2] is not None and x[2]!=x[1]: by[x[2]]+=1
        v=[by[s] for s in slots]; sp.append(st.pstdev(v))
    p=lambda a,b:100*sum(a<=x<b for x in life)/max(1,n)
    return dict(n=n,early=sum(x<5 for x in life),d3=p(0,3),d36=p(3,6),d5=p(0,5),walk=st.median(w) if w else 0,walk1=st.median(w1) if w1 else 0,kpm=n/mins,spread=st.mean(sp),mins=mins/len(ms))
print('| Map | bots | arm | deaths | under 3 s | 3 to 6 s | under 5 s | walk to contact, coming back (first life) | kills a minute | spread | minutes | the same matches |');print('|---|---|---|---|---|---|---|---|---|---|---|---|')
key=lambda m:json.dumps([m['kills'],m['seconds'],[(l['slot'],l['at'],l['contact'],l['life']) for l in m['lives']]])
for name in list(R)+['all']:
    for a in('off','on'):
        ms=[m for q in(R if name=='all' else [name]) for m in R[q].get(a,{}).values()]
        if not ms: continue
        r=row(ms); both=[(R[q]['off'][s],R[q]['on'][s]) for q in(R if name=='all' else [name]) for s in R[q].get('off',{}) if s in R[q].get('on',{})]
        print(f"| {name} | {ms[0]['players'] if name!='all' else ''} | {a} | {r['n']} | {r['d3']:.1f} % | {r['d36']:.1f} % | {r['d5']:.1f} % ({r['early']}) | {r['walk']:.1f} s ({r['walk1']:.1f}) | {r['kpm']:.1f} | {r['spread']:.1f} | {r['mins']:.1f} | {sum(key(x)==key(y) for x,y in both)} of {len(both)} |")
