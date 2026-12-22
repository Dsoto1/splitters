import json,glob,random,statistics as st
S='/tmp/claude-0/s/635851531484/scratchpad/'; ST='/home/user/wt-minenav/docs/core-feel/2026-12-22-bot-mine-nav/'
def rows(ps): return {(r['seed'],f.split('/')[-1].split('.')[0].split('-')[k]):r for f,k in ps for r in json.load(open(f))}
old=rows([(f,1) for f in glob.glob(S+'pairs/eyescore-*.json') if 'counters' not in f])
table=rows([(f,3) for f in glob.glob(ST+'out-2?/both-runway_nine-ctf-?.json')])
new=rows([(f,3) for f in glob.glob(S+'joined2/out-2?/both-runway_nine-ctf-?.json')]+[(f,1) for f in glob.glob(S+'pairs/mineland-*.json') if 'counters' not in f])
print("owner's table, its own older code: captures",round(st.mean(r['captures'] for r in table.values()),2),'takes',round(st.mean(r['takes'] for r in table.values()),2),len(table))
a,b=(json.load(open(S+f)) for f in ('pairs/mineland-0-25.json','joined2/out-25/both-runway_nine-ctf-0.json')); print('with and without the counter, fields that differ:',{k for x,y in zip(a,b) for k in x if x[k]!=y.get(k)})
K=sorted(set(old)&set(new)); print(len(K),'pairs')
for name,f in (('captures',lambda r:r['captures']),('takes',lambda r:r['takes']),('stopped s',lambda r:sum(b['why'].get('hazard',0) for b in r['bots']))):
    for lab,ks in (('first 16',[k for k in K if k[0]<33]),('32 new',[k for k in K if k[0]>32]),('all',K)):
        d=[f(new[k])-f(old[k]) for k in ks]; random.seed(1); b=sorted(st.mean(random.choices(d,k=len(d))) for _ in range(10000)); by={}
        for k,x in zip(ks,d): by.setdefault(k[0],[]).append(x)
        v=[st.mean(x) for x in by.values()]; bb=sorted(st.mean(random.choices(v,k=len(v))) for _ in range(10000))
        print(name,lab,'old',round(st.mean(f(old[k]) for k in ks),2),'new',round(st.mean(f(new[k]) for k in ks),2),'diff',round(st.mean(d),2),'by pair',[round(b[250],2),round(b[9749],2)],'by seed',[round(bb[250],2),round(bb[9749],2)])
