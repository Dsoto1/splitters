# python3 starts.py rows.jsonl.gz: the tables of DM-STARTS
import gzip,json,sys,statistics as st
from collections import defaultdict
M=[]
for f in sys.argv[1:]:
    M+= [json.loads(l) for l in open(f)] if f.endswith('.jsonl') else [json.loads(l) for l in gzip.open(f,'rt')] if f.endswith('.gz') else [json.load(open(f))]
by=defaultdict(list)
INF=1e9
w=lambda v:INF if v<0 else v
for d in M:
    kills=defaultdict(list)
    for k in d['kills']: kills[k[1]].append(k)
    for r in d['starts']:
        if not r['foes']: continue
        # its death: the slot's first kill at or after the start whose life began then
        k=next((k for k in kills[r['slot']] if k[0]>=r['t']-.05 and abs(k[0]-k[5]-r['t'])<.25),None)
        r['life']=k[5] if k else None; r['killer']=k[2] if k else None
        F=r['foes']; r['s']=min(f[1] for f in F); r['w']=min(w(f[2]) for f in F); near=min(F,key=lambda f:f[1]); r['near']=near
        r['seen']=int(any(f[3] and f[1]<50 for f in F)); r['early']=bool(k and k[5]<5)
        fr=[(q[0],w(q[1]),q[2]) for q in r['free']]; r['fr']=fr
        b=min(fr,key=lambda q:(q[2],-q[1])) if fr else None; r['best']=b
        r['lead']=bool(b and (b[1]>=r['w']+5 and b[2]<=r['seen'] or r['seen'] and not b[2]))       # the lead's words, sight never given up
        r['both']=any(q[2]<=r['seen'] and q[1]>=r['w']+5 or r['seen'] and not q[2] and q[1]>=r['w'] for q in fr) # better in one, no worse in the other
        r['good']=sum(not q[2] and q[1]>=20 for q in fr); r['ourgood']=not r['seen'] and r['w']>=20
        by[d['map']].append(r)
pc=lambda a,b:f'{100*a/b:.0f} %' if b else '-'
med=lambda v:f'{st.median(v):.0f}' if v else '-'
def out(t,h,rows):
    print(f'\n**{t}**\n'); print('| '+' | '.join(h)+' |'); print('|'+'---|'*len(h))
    for r in rows: print('| '+' | '.join(map(str,r))+' |')
maps=list(by); A=lambda f:[f(m,by[m]) for m in maps]+[f('all',[r for m in maps for r in by[m]])]
def one(m,R):
    n=len(R); q=[r['near'] for r in R]
    return [m,n,med([r['s'] for r in R]),med([r['w'] for r in R]),pc(sum(r['seen'] for r in R),n),pc(sum(f[3] for f in q),n),pc(sum(f[4] for f in q),n),pc(sum(f[5] for f in q),n)]
for t,sel in(('Starts given that ended within 5 s',lambda r:r['early']),('All other starts',lambda r:not r['early'])):
    out(t,['Map','starts','nearest enemy, straight m','walking m','seen by anyone within 50 m','nearest sees it','nearest faces it','nearest comes'],A(lambda m,R:one(m,[r for r in R if sel(r)])))
def two(m,R):
    R=[r for r in R if r['best']]; n=len(R)
    return [m,n,med([r['w'] for r in R]),med([r['best'][1] for r in R]),pc(sum(r['seen'] for r in R),n),pc(sum(r['best'][2] for r in R),n),pc(sum(r['lead'] for r in R),n),pc(sum(r['both'] for r in R),n)]
for t,sel in(('The all-knowing pick, starts that ended within 5 s',lambda r:r['early']),('The all-knowing pick, all other starts',lambda r:not r['early'])):
    out(t,['Map','starts','walk, given','walk, best','seen, given','seen, best','best clearly better','a start better in one, no worse in the other'],A(lambda m,R:two(m,[r for r in R if sel(r)])))
def three(m,R):
    n=len(R); return [m,st.median(r['points'] for r in R),med([len(r['fr']) for r in R]),med([sum(not q[2] for q in r['fr']) for r in R]),med([r['good'] for r in R]),pc(sum(r['good']==0 and not r['ourgood'] for r in R),n),pc(sum(r['ourgood'] for r in R),n)]
out('What the map had free',['Map','points','free','free and unseen','free, unseen, 20 m or more','no such start at all','ours was one'],A(three))
def four(m,R):
    E=[r for r in R if r['early']]; K=[]
    for r in E:
        f=next((f for f in r['foes'] if f[0]==r['killer']),None); K.append((r,f))
    H=[(r,f) for r,f in K if f]; n=len(E)
    return [m,n,pc(sum(f is r['near'] for r,f in H),n),pc(sum(w(f[2])==r['w'] for r,f in H),n),med([f[1] for r,f in H]),med([w(f[2]) for r,f in H]),pc(sum(f[3] for r,f in H),n),sum(r['killer'] is not None and f is None and r['killer']!=r['slot'] for r,f in K),sum(r['killer'] is None or r['killer']==r['slot'] for r in E)]
out('Deaths within 5 s: the killer when the start was given',['Map','deaths','was the nearest','nearest by walking','straight m','walking m','saw it','not alive then','no killer'],A(four))
def band(m,R):
    o=[m]
    for sel in(lambda r:r['ourgood'],lambda r:not r['seen'] and r['w']<20,lambda r:r['seen'] and r['w']>=20,lambda r:r['seen'] and r['w']<20):
        q=[r for r in R if sel(r)]; o.append(f"{pc(sum(r['early'] for r in q),len(q))} of {len(q)}")
    return o
out('Share that ended within 5 s, by what the start was like',['Map','unseen, 20 m or more','unseen, nearer','seen, 20 m or more','seen, nearer'],A(band))
def five(m,R):
    R=[r for r in R if 'looked' in r]; U=[r for r in R if not r['looked']]; C=[r for r in R if r['looked']]; n=len(U)
    return [m,len(R),pc(n,len(R)),f"{med([r['w'] for r in U])}, {pc(sum(r['seen'] for r in U),n)}",f"{med([w(r['full'][1]) for r in U])}, {pc(sum(r['full'][2] for r in U),n)}",f"{pc(sum(r['early'] for r in U),n)} of {n}",f"{pc(sum(r['early'] for r in C),len(C))} of {len(C)}",pc(sum(r['early'] for r in U),sum(r['early'] for r in R))]
out('Starts at a point the choice never looked at',['Map','starts','never looked at','walk m and seen, given','walk m and seen, had it looked at all','ended within 5 s, never looked at','ended within 5 s, looked at','share of the early deaths'],A(five))
