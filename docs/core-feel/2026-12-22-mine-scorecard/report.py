# report.py <new dir> <base dir>: 20 limits side by side, match by match without times, the times apart. Run from wt-eyescore.
import json,sys,os,re,subprocess
S='/tmp/claude-0/s/635851531484/scratchpad/'; N,B=sys.argv[1:3]
T={'thinkMs','tickMs','tickP95','thinkP95','thinkMax'}
def st(r):
    if isinstance(r,dict): return {k:st(v) for k,v in r.items() if k not in T}
    if isinstance(r,list): return [st(x) for x in r]
    return r
def load(d):
    o={}
    for i in range(14):
        p=f'{S}{d}/s{i}.json'
        if os.path.exists(p) and os.path.getsize(p):
            for r in json.load(open(p)): o[(r['map'],r['mode'],r['seed'])]=r
    return o
n,b=load(N),load(B); full=len(n)==368
if full:
    L=json.load(open('packages/server/src/tools/bot-limits.json'))['limits']; LOW={'captures','takes','hillTaken','killsPerMin','plants','pieces'}
    def vals(d):
        o=subprocess.run(['python3',S+'limits.py',d],capture_output=True,text=True).stdout
        return [re.match(r'- (\S+): (.*?) (-?[\d.]+%?) is ',l).groups() for l in o.splitlines() if l.startswith('- ')]
    x,y=vals(N),vals(B); bounds=[(m,k,v) for m in L for k,v in L[m].items()]; assert len(x)==len(y)==len(bounds)==20
    print('| Mode | Limit | Bound | This code | Before |\n|---|---|---|---|---|')
    for (m,k,v),a,c in zip(bounds,x,y):
        assert m==a[0]==c[0] and a[1]==c[1]; print(f"| {m.replace('core.','')} | {a[1]} | {'at least' if k in LOW else 'at most'} {f'{v*100:g}%' if a[2].endswith('%') else f'{v:g}'} | {a[2]} | {c[2]} |")
diff=[k for k in sorted(n) if st(n[k])!=st(b.get(k))]
print(f'\nMatches here {len(n)}, there {len(b)}; the same without times: {len(n)-len(diff)}; different: {len(diff)}; missing here: {len(set(b)-set(n)) if full else "-"}')
for k in diff: print('- ',k,[f for f in n[k] if f not in T and st(n[k][f])!=st(b[k].get(f))][:10])
print('\n| Times (ms a tick; the machine shared with nothing of ours) | median match | 95 % of matches under | slowest match |\n|---|---|---|---|')
q=lambda v,p: sorted(v)[min(len(v)-1,int(p*len(v)))]
for f,t in (('thinkMs','bot thinking, mean'),('tickMs','whole tick, mean'),('tickP95','whole tick, 95th percentile')):
    for w,D in (('this code',n),('before',b)):
        v=[(D[k][f],k) for k in n if k in D]; s=[z[0] for z in v]; m=max(v); print(f'| {t}: {w} | {q(s,.5):.2f} | {q(s,.95):.2f} | {m[0]:.2f} ({m[1][0]} {m[1][1][5:]} {m[1][2]}) |')
