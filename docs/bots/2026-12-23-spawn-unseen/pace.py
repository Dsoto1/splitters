# python3 pace.py <off dir> <on dir>: kills a minute and how far a start's nearest enemy is, by map
import json,glob,os,sys,math,statistics as st
from collections import defaultdict
R=defaultdict(list); D=defaultdict(lambda:([],[]))
for f in sorted(glob.glob(sys.argv[2]+'/*.json')):
    r=[]
    for i,p in enumerate((sys.argv[1]+'/'+os.path.basename(f),f)):
        d=json.load(open(p)); r.append(len(d['kills'])/d['seconds']*60)
        D[d['map']][i].extend(min((x[2] for x in s['foes'] if x[2]>=0),default=999) for s in d['starts'] if s['foes'])
    R[d['map']].append(r)
for m,v in sorted(R.items()):
    x=[b-a for a,b in v]; e=2.1*st.stdev(x)/math.sqrt(len(x))
    print(m,len(v),f"{st.mean(a for a,b in v):.1f} -> {st.mean(b for a,b in v):.1f} ({st.mean(x):+.1f} ± {e:.1f})",f"on foot {st.median(D[m][0]):.0f} -> {st.median(D[m][1]):.0f} m",[round(y,1) for y in x])
