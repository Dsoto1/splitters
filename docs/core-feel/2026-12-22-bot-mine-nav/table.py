# Merge the arms (swapped sides get seed + 100, so no two matches share a key), judge each against bot-limits.json and
# print every measure by arm. table.py <dir> [mode] [arms]
import json,sys,glob,os,re,subprocess,random,statistics as st
D=os.path.abspath(sys.argv[1]); mode=sys.argv[2] if len(sys.argv)>2 else 'koth'; pre=sys.argv[3] if len(sys.argv)>3 else 'out-'
arms=['none','main','own','shoot','round','both']; out={}
for a in arms:
    rows=[];cnt=[]
    for f in sorted(glob.glob(f'{D}/{pre}*/{a}-*-{mode}-?.json')):
        w=int(f[-6]); R=json.load(open(f)); C=json.load(open(f[:-5]+'.counters.json')) if a!='none' else [None]*len(R)
        assert len(C)==len(R),f
        for r,c in zip(R,C): r['seed']+=100*w; r['cnt']=c; rows.append(r)
    if not rows: continue
    json.dump([{k:v for k,v in r.items() if k!='cnt'} for r in rows],open(f'/tmp/claude-0/s/635851531484/scratchpad/arm-{pre.strip("-")}-{mode}-{a}.json','w')); out[a]=rows
S=lambda rs,f:sum(f(b) for r in rs for b in r['bots'])
def line(rs):
    al=S(rs,lambda b:b['alive']); m=sum(r['seconds'] for r in rs)/60; n=len(rs)
    c=[r['cnt'] for r in rs if r['cnt']]; av=lambda k:round(sum(x[k] for x in c)/len(c),1) if c else 0
    return dict(n=n,idle=round(100*S(rs,lambda b:b['idleCalm'])/al,1),frozen=round(100*S(rs,lambda b:b['frozen'])/al,1),stopped=round(100*S(rs,lambda b:b['why'].get('hazard',0))/al,1),
     spells=round(sum(1 for r in rs for b in r['bots'] for s in b['spells'] if s['seconds']>=10 and s['reason']!='post')/n,1),
     goal=round(100*S(rs,lambda b:b['towardGoal'])/max(1,S(rs,lambda b:b['goalTime'])),1),kills=round(sum(r['kills'] for r in rs)/m,1),deaths=round(sum(r['deaths'] for r in rs)/n,1),
     mine=round(sum(r['weaponKills'].get('core.mine',0) for r in rs)/n,2),hill=round(100*sum(r['hill']['held'] for r in rs)/max(1,sum(sum(r['hill'].values()) for r in rs)),1) if rs[0].get('hill') else '-',
     captures=round(sum(r['captures'] for r in rs)/n,2),takes=round(sum(r['takes'] for r in rs)/n,2),longest=round(st.mean(max([s['seconds'] for b in r['bots'] for s in b['spells'] if s['reason']=='hazard'] or [0]) for r in rs),1),inBlast=round(100*sum(x['inBlast'] for x in c)/max(1,sum(x['alive'] for x in c)),2) if c else 0,
     cover=round(100*sum(r['coverage'] for r in rs)/n,1),stuck=round(S(rs,lambda b:b['stuck'])/(al/60),2),standing=av('standing'),gone=av('gone'),rounds=av('rounds'),vias=av('vias'),pops=av('pops'))
for where in ['all']+sorted({r['map'] for r in out['none']}):
    print('##',where)
    for a,rs in out.items(): print(f'{a:7}',line([r for r in rs if where in('all',r['map'])]))
print('## paired by map and seed, change from no mines (mean, 95% by bootstrap over seeds)')
for name,one in (('idle',lambda r:100*sum(b['idleCalm'] for b in r['bots'])/sum(b['alive'] for b in r['bots'])),('stopped',lambda r:100*sum(b['why'].get('hazard',0) for b in r['bots'])/sum(b['alive'] for b in r['bots'])),('kills a minute',lambda r:60*r['kills']/r['seconds']),('captures',lambda r:r['captures'])):
  print('#',name)
  base={(r['map'],r['seed']):one(r) for r in out['none']}; random.seed(1)
  for a,rs in out.items():
      if a=='none': continue
      k={}
      for r in rs: k.setdefault((r['map'],r['seed']%100),[]).append(one(r)-base[(r['map'],r['seed']%100)])
      v=[st.mean(x) for x in k.values()]; bs=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(4000)); print(f'{a:7}{st.mean(v):+.1f} [{bs[100]:+.1f}, {bs[3899]:+.1f}]')
for a in out:
    t=subprocess.run(['npx','tsx','src/tools/bot-report.ts',f'--judge=/tmp/claude-0/s/635851531484/scratchpad/arm-{pre.strip("-")}-{mode}-{a}.json'],cwd=f'{D}/../../../packages/server',capture_output=True,text=True).stdout
    i=t.find('Worse than'); print('## limits',a,(t[i-2:i+900].split('\n\n')[0] if i>=0 else next((l for l in t.split('\n') if 'held' in l.lower() and 'limit' in l.lower()),t[-300:])))
    m=[l for l in t.split('\n') if l.startswith('| all')]; print(m[0] if m else '')
