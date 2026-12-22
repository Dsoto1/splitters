# All 20 limits: bound and value. Has the judge itself say each value, by holding it to bounds nothing can meet.
import json,subprocess,sys,re
S='/tmp/claude-0/s/635851531484/scratchpad/'; L=json.load(open('packages/server/src/tools/bot-limits.json'))
LOW={'captures','takes','hillTaken','killsPerMin','plants','pieces'}
j=json.loads(json.dumps(L))
for m in j['limits']:
    for k in j['limits'][m]: j['limits'][m][k]=1e9 if k in LOW else -1
json.dump(j,open(S+'nolimits.json','w'))
def run(d,lim=None):
    a=['pnpm','bot-report','--judge='+'+'.join(f'{S}{d}/s{i}.json' for i in range(14))]+([f'--limits={lim}'] if lim else [])
    o=subprocess.run(a,capture_output=True,text=True).stdout; return o[o.index('**Worse'):].split('\n\n|')[0]
for d in sys.argv[1:]: print(d); print(run(d,S+'nolimits.json'))
