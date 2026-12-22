# The table of detour.ts's rows: python3 detour.py both.jsonl
import json,sys,statistics as st
from collections import OrderedDict
g=OrderedDict()
for l in open(sys.argv[1]): r=json.loads(l); g.setdefault(r['case'],[]).append(r)
print('| Case | got there | walked, m: without / with mines | s: without / with | runs with a shot | mines gone | nearest to a mine, m | hurt |\n|---|---|---|---|---|---|---|---|')
m=lambda v:round(st.median(v),1) if v else '–'
for c,v in g.items(): print('|',c,'|',sum(r['there'] is not None for r in v),'of',len(v),'|',m([r['plain'] for r in v]),'/',m([r['walked'] for r in v if r['there'] is not None]),'|',m([r['plainThere'] for r in v if r['plainThere'] is not None]),'/',m([r['there'] for r in v if r['there'] is not None]),'|',sum(r['shots']>0 for r in v),'|',sum(r['gone'] for r in v),'|',min(r['near'] for r in v),'|',sum(r['lost']>0 for r in v),'|')
