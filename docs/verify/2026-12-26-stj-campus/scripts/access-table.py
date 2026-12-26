import json,collections,glob,sys
A=sys.argv[1]+'/'
B=[('Harlan Pryce',-142,-74,-87,-56),('Brennock',-45,4.5,-85,-67),('Gate skyway',4.5,11,-85,-67),('Clock tower',11,19,-86,-68),('Wexcombe',19,78,-93,-68),('DeVarne',35,53,-68,-27),('Lantern Hall',-53,-35,-61,-27),('Aldergrove',30,61,-5,45),('Chapel',-29,10,50,70),('Gym',107,156,3,29),('Pool',156,191,-1,37),('Red tower',-185,-175,-46,-36),('Front buildings',-110,110,-150,-93),('Front buildings',78,160,-93,-35)]
def bld(x,z):
  for n,a,b,c,d in B:
    if a<=x<=b and c<=z<=d: return n
  return None
# storeys and buildings by mode with the spread over seeds, and rooms (cut at each storey) nobody entered
import json,collections,glob,sys
M=['before','today','finished'];MO=['core.tdm','core.ctf','core.koth']
rows=[json.loads(l) for f in glob.glob(A+'w-*.jsonl') for l in open(f)]
R={m:json.load(open(A+f'rooms-{m}.json')) for m in M};cell={m:{} for m in M};area={m:collections.Counter() for m in M};mid={m:collections.defaultdict(lambda:[0,0,0]) for m in M};reach={m:{r['id']:r['reach'] for r in R[m]['rooms']} for m in M}
def st2(k): y=k/2; return 0 if y<-1 else 1 if y<2.6 else 2 if y<6.6 else 3 if y<10.6 else 4
for m in M:
  for ix,k,iz,r in R[m]['cells']:
    q=(r,st2(k));cell[m][(ix,k,iz)]=q;area[m][q]+=.25;v=mid[m][q];v[0]+=(ix+.5)/2;v[1]+=k/2;v[2]+=(iz+.5)/2
def room(m,ix,k,iz):
  for d in (0,1,-1,2):
    r=cell[m].get((ix,k+d,iz))
    if r: return r
S5=['cellar','ground','second','third','higher'];Z=collections.Counter();T=collections.Counter();Vis={m:collections.Counter() for m in M};seed=collections.defaultdict(collections.Counter);roofs=collections.Counter()
for r in rows:
  m,mo=r['label'],r['mode'];T[m,mo]+=r['all'];seen=set()
  for k,n in r['H'].items():
    ix,y,iz=map(int,k.split(','));q=room(m,ix,y,iz);b=bld((ix+.5)/2,(iz+.5)/2)
    if q: Vis[m][q]+=n
    if b and b!='Front buildings' and q is None and y>=6: roofs[m,mo]+=n;Z[m,mo,b,'roofs']+=n;seed[m,mo,r['seed']]['roofs']+=n
    if b and q: s=S5[st2(y)];Z[m,mo,b,s]+=n;seed[m,mo,r['seed']][s]+=n
    if b and q is None and y<6 and b!='Front buildings': pass
print(len(rows),'matches')
def sh(m,mo,f): return 100*sum(n for (a,c,b,s),n in Z.items() if a==m and c==mo and f(b,s))/max(1,T[m,mo])
H=[(mo,m) for mo in MO for m in M]
def line(name,f): print(f'{name:28}',' '.join(f'{sh(m,mo,f):6.2f}' for mo,m in H))
print(' '*28,' '.join(f'{mo[5:8]+m[0]:>6}' for mo,m in H))
line('indoors, all',lambda b,s:s!='roofs')
for s in S5+['roofs']: line(s,lambda b,x,s=s:x==s)
for b in dict.fromkeys(x[0] for x in B): line(b,lambda c,s,b=b:c==b); line('  third and higher, roofs',lambda c,s,b=b:c==b and s in('third','higher','roofs')) if b in('Harlan Pryce','Brennock','Clock tower','Wexcombe','DeVarne') else None
print('third+higher+roofs per seed, %');
for mo,m in H: print(' ',mo[5:],m,[round(100*sum(seed[m,mo,s][x] for x in('third','higher','roofs'))/max(1,sum(r['all'] for r in rows if (r['label'],r['mode'],r['seed'])==(m,mo,s))),2) for s in range(1,7)])
for m in M:
  c=collections.defaultdict(lambda:[0,0,0,0]);un=[]
  for q,a in area[m].items():
    if a<4: continue
    v=mid[m][q];n=a*4;x,y,z=v[0]/n,v[1]/n,v[2]/n;b=bld(x,z) or 'elsewhere';k=(b,S5[q[1]]);c[k][0]+=1
    if Vis[m][q]: c[k][3]+=1
    elif reach[m][q[0]]: c[k][2]+=1;un.append((b,S5[q[1]],round(a),round(x,1),round(y,1),round(z,1)))
    else: c[k][1]+=1
  print(m,'rooms, entered, never entered though open, no way in:',sum(v[0] for v in c.values()),sum(v[3] for v in c.values()),sum(v[2] for v in c.values()),sum(v[1] for v in c.values()))
  for k in sorted(c): print('   ',k[0],k[1],c[k][0],c[k][3],c[k][2],c[k][1])
  json.dump(sorted(un,key=lambda u:(u[0],u[1],-u[2])),open(A+f'unused-{m}.json','w'))
print('=== paired');import statistics as stt
def per(m,mo,f):
  o=[]
  for s in range(1,7):
    r=[r for r in rows if (r['label'],r['mode'],r['seed'])==(m,mo,s)][0];n=0
    for k,v in r['H'].items():
      ix,y,iz=map(int,k.split(','));b=bld((ix+.5)/2,(iz+.5)/2)
      if not b or b=='Front buildings': continue
      if f(b,y/2,room(m,ix,y,iz) is not None): n+=v
    o.append(100*n/r['all'])
  return o
F={'second floors':lambda b,y,i:i and 2.6<=y<6.6 and b not in('Gym','Pool','Red tower'),'third floors and higher':lambda b,y,i:i and y>=6.6,'roofs':lambda b,y,i:not i and y>=6.6 and b not in('Gym','Pool','Red tower'),'gym and pool upstairs':lambda b,y,i:y>=2.6 and b in('Gym','Pool'),'red tower':lambda b,y,i:y>=2.6 and b=='Red tower','Harlan Pryce, all floors':lambda b,y,i:i and b=='Harlan Pryce','Harlan Pryce, third':lambda b,y,i:i and b=='Harlan Pryce' and y>=6.6,'ground floors and cellars':lambda b,y,i:i and y<2.6}
for b0 in ('Harlan Pryce','Brennock','Wexcombe','DeVarne','Aldergrove','Lantern Hall','Chapel','Gym','Pool'): F[b0]=lambda b,y,i,b0=b0:(i or y>=3) and b==b0
F['Clock tower and skyway']=lambda b,y,i:(i or y>=3) and b in('Clock tower','Gate skyway')
del F['Harlan Pryce, all floors'];nc=0
for n,f in F.items():
  for mo in MO:
    v={m:per(m,mo,f) for m in M};a=[]
    for m in M[1:]:
      d=[x-y for x,y in zip(v[m],v['before'])];nc+=1;h=2.571*stt.stdev(d)/6**.5;a.append(('* ' if h and abs(stt.mean(d))>h else '')+f"{m}-before {stt.mean(d):+.2f} ±{2.571*stt.stdev(d)/6**.5:.2f}")
    print(f'{n:28}{mo[5:]:5}',' '.join(f'{stt.mean(v[m]):6.2f}' for m in M),' ',' | '.join(a))
print(nc,'comparisons, * leaves out zero')
for m in M: print(m,{mo:sum(r['kills'] for r in rows if r['label']==m and r['mode']==mo) for mo in MO})
