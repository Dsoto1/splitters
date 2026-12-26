import re,glob,math
for lab in('old','new','new2'):
  rows=[]
  for s in range(1,7):
    try: L=open(f'r-{lab}-{s}.txt')
    except: continue
    for l in L:
      m=re.match(r'(\d+) \S+ secs (\S+) from (\S+) to (\S+) now (\S+) (alive|dead)',l)
      if m:
        f,t,n=[tuple(map(float,m[i].split(','))) for i in(3,4,5)];rows.append((s,int(m[1]),float(m[2]),f,t,n,m[6]))
  if not rows: continue
  st=[r for r in rows if r[2]>5 and math.dist(r[3],r[4])<5]
  wet=[r for r in rows if r[6]=='alive' and r[5][1]<-.5]
  print(lab,'rides',len(rows),'never got 5 m away',len(st),'got off into water',len(wet),'dead aboard',sum(r[6]=='dead' for r in rows))
  for r in st+[w for w in wet if w not in st]: print('   ',r)
