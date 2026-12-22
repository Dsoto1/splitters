import json,glob,os,random,statistics as st
D=os.path.dirname(os.path.abspath(__file__)); A=['today','close','shells','both']; random.seed(1)
L=lambda w,a:[json.loads(l) for l in open(f'{D}/{w}-{a}.jsonl')] if os.path.exists(f'{D}/{w}-{a}.jsonl') else []
du={a:L('duel',a) for a in A}; en={a:L('encounter',a) for a in A}
def ci(v):
    b=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(4000)); return f'{st.mean(v):+.1f} [{b[100]:+.1f}, {b[3899]:+.1f}]'
print('## Duels, 15 s, 16 seeds: shots / fired 3 or more / damage / seconds within reach')
for who,gun in [('gunner',None),('pirate',None),('boglurker',None),('trooper',None),('heavy',None),('player bot','core.shotgun'),('player bot','core.sawed_off')]:
    for d in (10,25):
        for how in ('stand','strafe'):
            o=[]
            for a in A:
                r=[x for x in du[a] if (x['who'],x['gun'],x['dist'],x['how'])==(who,gun,d,how)]
                o.append(f"{a} {st.mean(x['shots'] for x in r):.1f}/{sum(x['shots']>=3 for x in r)}/{st.mean(x['damage'] for x in r):.0f}/{st.mean(x['inReach'] for x in r):.1f}" if r else f'{a} -')
            print(f'{who} {gun or ""} {d} m {how}:',' | '.join(o))
same=lambda w,x,y:sum({k:v for k,v in p.items() if k!='arm'}=={k:v for k,v in q.items() if k!='arm'} for p,q in zip([r for r in x if w(r)],[r for r in y if w(r)]))
print('player-bot duels the same, today vs both:',same(lambda r:r['who']=='player bot',du['today'],du['both']),'of',sum(r['who']=='player bot' for r in du['today']))
for m in sorted({r['map'] for r in en['today']}):
    print('##',m)
    for a in A:
        R=[r for r in en[a] if r['map']==m]; n=len(R)
        if not n: continue
        print(f"{a:7} n {n} | team deaths {sum(r['deaths'] for r in R)/n:.1f} | npc deaths {sum(r['npcKills'] for r in R)/n:.1f} | ended {sum(r['over']>0 for r in R)} | s {sum(r['seconds'] for r in R)/n:.0f} | team damage {sum(r['teamDamage'] for r in R)/n:.0f}")
        roles=sorted({k for r in R for k in r['roles'] if k.split('/')[0] in('gunner','pirate')})
        for k in roles:
            q=[r['roles'][k] for r in R if k in r['roles']]; al=sum(x['alive'] for x in q)
            print(f"        {k}: alive {al/n:.0f} s, out-of-reach cover {100*sum(x['outCover'] for x in q)/al:.1f}%, in reach {100*sum(x['inReach'] for x in q)/al:.1f}%, from its post {sum(x['away'] for x in q)/al:.1f} m, a minute alive: shots {60*sum(x['shots'] for x in q)/al:.1f}, damage {60*sum(x['damage'] for x in q)/al:.0f}, kills {60*sum(x['kills'] for x in q)/al:.2f}; life {al/sum(x['n'] for x in q):.1f} s")
    for a in A[1:]:
        t={r['seed']:r for r in en['today'] if r['map']==m}; v=[r['deaths']-t[r['seed']]['deaths'] for r in en[a] if r['map']==m]
        if v: print(f'   team deaths, {a} less today:',ci(v))
