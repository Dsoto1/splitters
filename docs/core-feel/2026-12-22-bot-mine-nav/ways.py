import json,glob,statistics as st
from collections import Counter,defaultdict
S='/tmp/claude-0/s/635851531484/scratchpad/'; E=[];bad=Counter();n=0
for f in sorted(glob.glob(S+'ways/*.ways.json')):
    b=f.split('/')[-1][:-10]; cell,w,s=b.rsplit('-',2); 
    a=json.load(open(f.replace('.ways',''))); c=json.load(open(S+f'joined2/out-{s}/both-{cell}-{w}.json'))
    for x,y in zip(a,c):
        n+=1
        for k in x:
            if x[k]!=y.get(k): bad[k]+=1
    for r in json.load(open(f)): E.append(dict(r,cell=cell,run=b,seed=int(s)+r['match'],x=r['way']-r['plain']))
print(n,'matches, fields that differ',dict(bad)); print(len(E),'ways set out on',Counter(r['kind'] for r in E))
# One encounter: the same bot, looks less than 10 s apart: the longest extra of them.
G=defaultdict(list)
for r in sorted(E,key=lambda r:r['tick']):
    g=G[(r['run'],r['match'],r['bot'])]
    if g and r['tick']-g[-1][-1]['tick']<600: g[-1].append(r)
    else: g.append([r])
def q(v,p): v=sorted(v); return round(v[min(len(v)-1,int(p*len(v)))],1)
def out(name,v): x=[r['x'] for r in v]; print(name,len(x),'extra median',q(x,.5),'95%',q(x,.95),'max',round(max(x),1),'| >40',sum(a>40 for a in x),'>100',sum(a>100 for a in x),'| <0',sum(a<-0.5 for a in x))
out('every way',E); enc=[max(g,key=lambda r:r['x']) for G1 in G.values() for g in G1]; out('encounters',enc)
for c in sorted({r['cell'] for r in E}): out(c,[r for r in E if r['cell']==c]); 
for k in('circle','place','whole route'): out(k,[r for r in E if r['kind']==k])
for r in sorted(E,key=lambda r:-r['x'])[:14]: print(round(r['x'],1),{k:r[k] for k in('cell','run','seed','tick','bot','kind','plain','way','at','goal','mines')})
print('--- over 100 m, by place'); C=defaultdict(list)
import math
for e in enc:
    if e['x']>100:
        L=json.load(open(f"/home/user/wt-minenav/docs/core-feel/2026-12-22-bot-mine-nav/layout-{e['cell'].split('-')[0]}{'-ctf' if 'ctf' in e['cell'] else ''}.json"))
        near=min(L,key=lambda l:math.dist((l['pos']['x'],l['pos']['z']),(e['at'][0],e['at'][2]))); p=near['pos']
        C[(e['cell'],(round(p['x']),round(p['y']),round(p['z'])),tuple(round(v) for v in e['goal']))].append((e['x'],e['plain'],e['way'],math.dist((p['x'],p['z']),(e['at'][0],e['at'][2])),(e['run'],e['match'])))
for k,v in sorted(C.items(),key=lambda x:-len(x[1])): print(k,len(v),'in',len({x[4] for x in v}),'matches; extra',round(min(x[0] for x in v)),'-',round(max(x[0] for x in v)),'plain',round(st.median(x[1] for x in v)),'way',round(st.median(x[2] for x in v)),'mine off',round(st.median(x[3] for x in v),1))
print('--- 40 to 100'); print(Counter((e['cell'],e['kind']) for e in enc if 40<e['x']<=100))
print('share of encounters over 40',round(100*sum(e['x']>40 for e in enc)/len(enc),1),'over 100',round(100*sum(e['x']>100 for e in enc)/len(enc),1))
