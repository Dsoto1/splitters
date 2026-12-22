import json,glob,random,statistics as st
S='/tmp/claude-0/s/635851531484/scratchpad/new/'; O='/home/user/wt-minenav/docs/core-feel/2026-12-22-bot-mine-nav/'
def L(p):
    o=[]
    for f in sorted(glob.glob(p)):
        if 'count' in f: continue
        for r in json.load(open(f)): r['w']=f[-6]; o.append(r)
    return o
haz=lambda r:sum(b['why'].get('hazard',0) for b in r['bots']); al=lambda r:sum(b['alive'] for b in r['bots'])
def m(rs):
    n=len(rs); sp=[[s['seconds'] for b in r['bots'] for s in b['spells'] if s['reason']=='hazard'] for r in rs]
    H=[r for r in rs if r.get('hill')]
    return dict(n=n,stopS=sum(map(haz,rs))/n,pct=100*sum(map(haz,rs))/sum(map(al,rs)),ten=sum(1 for x in sp for s in x if s>=10)/n,longest=sum(max(x or [0]) for x in sp)/n,kills=60*sum(r['kills'] for r in rs)/sum(r['seconds'] for r in rs),hill=100*sum(r['hill']['held'] for r in H)/max(1,sum(sum(r['hill'].values()) for r in H)),takes=sum(r['takes'] for r in rs)/n,caps=sum(r['captures'] for r in rs)/n,mine=sum(r['weaponKills'].get('core.mine',0) for r in rs)/n)
CELLS=['riot_junction-koth','runway_nine-koth','iron_compound-koth','riot_junction-ctf','runway_nine-ctf']
if __name__=='__main__':
    for c in ['*-koth','*-ctf']+CELLS:
        R={k:L(p%c) for k,p in (('before',S.replace('new/','joined/')+'out-2?/main-%s-?.json'),('new 25',S.replace('new/','joined/')+'out-25/both-%s-?.json'),('new 29',S.replace('new/','joined/')+'out-29/both-%s-?.json'),('table 25',O+'out-25/both-%s-?.json'),('table 29',O+'out-29/both-%s-?.json'),('table',O+'out-2?/both-%s-?.json'),('new',S.replace('new/','joined/')+'out-2?/both-%s-?.json'))}
        M={k:m(v) for k,v in R.items() if v}; print('##',c)
        for k,v in M.items(): print(f"  {k:9}",'  '.join(f"{a} {b:.2f}" for a,b in v.items()))
        if 'new' in M:
            for ref in ('table','before'):
              for k in ('stopS','caps','takes'):
                  sp=abs(M['table 25'][k]-M['table 29'][k]); d=M['new'][k]-M[ref][k]
                  # paired by map, seed and side: change and 95 % by bootstrap
                  f={'stopS':haz,'caps':lambda r:r['captures'],'takes':lambda r:r['takes']}[k]; key=lambda r:(r['map'],r['seed'],r['w']); base={key(r):f(r) for r in R[ref]}; by={}
                  for r in R['new']:
                      if key(r) in base: by.setdefault((r['map'],r['seed']),[]).append(f(r)-base[key(r)])
                  v=[st.mean(x) for x in by.values()]; random.seed(1); b=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(4000))
                  print(f"     {k}: new - {ref} {d:+.2f}, seed sets differ {sp:.2f} {'in' if abs(d)<=sp else 'OUT'}; paired {st.mean(v):+.2f} [{b[100]:+.2f}, {b[3899]:+.2f}]")
