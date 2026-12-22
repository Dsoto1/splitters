# The HEAT-NEVER tables from the rows beside it.
import json,os,random,statistics as st
D=os.path.dirname(os.path.abspath(__file__)); L=lambda f:[json.loads(l) for l in open(f'{D}/{f}.jsonl')]; random.seed(1)
def ci(v): b=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(4000)); return f'{st.mean(v):+.1f} [{b[100]:+.1f}, {b[3899]:+.1f}]'
print('## held 60 s'); 
for a in ('today','proposed'):
    for r in L('held-'+a): print(a,r['model'] or '-',r['weapon'][5:],'Rapid Fire' if r['rapid'] else '',r['style'],'shots',r['shots60s'],'peak',r['peak'],'hot at',r['overheatsAt'],'after',r['shotsFirst'],'cools',r['cool'],'locked',r['lockedShare'])
print('## scene: gunner who never lets go'); T={r['seed']:r for r in L('scene-today')};P={r['seed']:r for r in L('scene-proposed')}
for k in ('damage','kills','shots','overheats'): print(k,'today',round(st.mean(r[k] for r in T.values()),1),'proposed',round(st.mean(r[k] for r in P.values()),1),'difference',ci([P[s][k]-T[s][k] for s in T]))
print('## bot matches')
for a in ('today','proposed'):
    R=L('match-'+a); g={}
    for r in R:
        for w,x in r['by'].items():
            q=g.setdefault((r['map'],w),dict(n=0,damage=0,kills=0,shots=0,manned=0,overheats=0,would=0,peak=0,wouldPeak=0,bursts=[],all=0)); q['n']+=1; q['all']+=r['kills']
            for k in ('damage','kills','shots','manned','overheats','would'): q[k]+=x[k]
            q['peak']=max(q['peak'],x['peak']); q['wouldPeak']=max(q['wouldPeak'],x['wouldPeak']); q['bursts']+=x['bursts']
    for (m,w),q in g.items(): b=sorted(q['bursts']); print(a,m,w[5:],f"matches {q['n']} kills {q['kills']} of {q['all']} damage {q['damage']:.0f} shots {q['shots']} manned {q['manned']/60:.0f}s overheats {q['overheats']} (would {q['would']}) peak {q['peak']:.2f} (would {q['wouldPeak']:.2f}) bursts {len(b)} median {b[len(b)//2] if b else 0:.2f}s 95% {b[int(len(b)*.95)] if b else 0:.2f}s longest {b[-1] if b else 0:.2f}s")
