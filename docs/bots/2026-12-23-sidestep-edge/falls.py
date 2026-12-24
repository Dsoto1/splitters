# python3 falls.py <dir>: what bots fell from, by map and cause (the same order of causes as the footing page)
import json,sys,glob,os,math
from collections import Counter,defaultdict
T=defaultdict(Counter);K=Counter();P=defaultdict(Counter);D=Counter()
def cause(f):
    if f.get('takeoff')=='none' or 'at' not in f: return 'unknown'
    if f.get('link'): return 'parkour link'
    if f['thrown'] or f['push']>1 or f['pad']>=0: return 'thrown'
    if f['floor'] is not None and f['floor']: return 'floor'
    if f['dodge']: return 'dodge'
    s=math.hypot(*f['lastWish']) if f['lastWish'] else 0
    if .62<=s<=.78: return 'sidestep'
    return 'other'
HURT=len(sys.argv)>2 and sys.argv[2]
for p in sorted(glob.glob(sys.argv[1]+'/*.txt')):
    m=os.path.basename(p).rsplit('-',1)[0]; K[m]+=1; T[m]
    for l in open(p):
        if l.startswith('{'):
            f=json.loads(l)
            if (HURT=='landed')!=bool(f.get('landed')): continue
            D[(cause(f),f.get('died'))]+=f.get('hurt',0); c=cause(f); T[m][c]+=1
            if c in('sidestep','dodge'): P[m][(c,f['doing'],tuple(round(v/3)*3 for v in f['at']))]+=1
C=['sidestep','dodge','thrown','floor','parkour link','other','unknown']
print(len(K),'maps',sum(K.values()),'matches')
print('| Map | matches | falls | '+' | '.join(C)+' |')
for m in sorted(T,key=lambda m:-sum(T[m].values())):
    if sum(T[m].values()): print(f'| {m} | {K[m]} | {sum(T[m].values())} | '+' | '.join(str(T[m][c]) for c in C)+' |')
print('no fall on',sum(not sum(T[m].values()) for m in T)); a=sum(T.values(),Counter()); print('all',sum(a.values()),dict(a))
for m in P: print(m,P[m].most_common(4))
print({str(k):round(v) for k,v in D.items()})
