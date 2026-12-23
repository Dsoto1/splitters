# python3 pairs.py <off dir> <on dir>: early deaths and kills a match, by map
import json,glob,os,sys,math,statistics as st
from collections import defaultdict
R=defaultdict(list)
for f in sorted(glob.glob(sys.argv[2]+'/*.json')):
    g=sys.argv[1]+'/'+os.path.basename(f)
    if not os.path.exists(g): continue
    r=[]
    for p in(g,f):
        d=json.load(open(p)); K=d['kills']; pk=d.get('picks',[])
        r.append((len(K),d['seconds']/60,sum(k[2] is not None and k[5]<5 for k in K),sum(k[2] is not None and k[5]<3 for k in K),len(pk),sum(q[5] for q in pk),sum(q[2] for q in pk)))
    R[d['mode']+' '+d['map']].append(r)
def line(m,rs):
    o=[m,len(rs)]
    for i in(0,2,3):
        x=[r[1][i]-r[0][i] for r in rs]; e=(2.1*st.stdev(x)/math.sqrt(len(x)) if len(x)>1 else 0)
        o.append(f"{sum(r[0][i] for r in rs)} → {sum(r[1][i] for r in rs)} ({st.mean(x):+.1f} ± {e:.1f})")
    a=sum(r[0][2] for r in rs)/max(1,sum(r[0][0] for r in rs)); b=sum(r[1][2] for r in rs)/max(1,sum(r[1][0] for r in rs)); o.append(f"{100*a:.1f} → {100*b:.1f} %")
    o.append(f"{sum(r[0][0] for r in rs)/sum(r[0][1] for r in rs):.1f} → {sum(r[1][0] for r in rs)/sum(r[1][1] for r in rs):.1f}")
    if rs[0][0][4]: o.append(f"{100*sum(r[0][5] for r in rs)/sum(r[0][4] for r in rs):.0f} → {100*sum(r[1][5] for r in rs)/sum(r[1][4] for r in rs):.0f} %"); o.append(f"{sum(r[0][6] for r in rs)/sum(r[0][4] for r in rs):.1f} → {sum(r[1][6] for r in rs)/sum(r[1][4] for r in rs):.1f}")
    print('| '+' | '.join(map(str,o))+' |')
print('| map | matches | kills | killed < 5 s | killed < 3 s | share < 5 s | kills a minute | (front point not looked at | rays a start) |')
for m in sorted(R): line(m,R[m])
for k in sorted({m.split()[0] for m in R}): line('all '+k,[r for m in R if m.startswith(k) for r in R[m]])
