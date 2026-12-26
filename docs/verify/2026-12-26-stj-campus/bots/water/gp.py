import json,glob,statistics as st
T={3:3.182,7:2.365,9:2.262,15:2.131,19:2.093,31:2.04}
R={}
for f in glob.glob('g-?.jsonl'):
  for l in open(f): r=json.loads(l);R[r['id'],r['label'],r['mode'],r['seed']]=r
for i in dict.fromkeys(k[0] for k in R):
 for mo in (None,'core.tdm','core.ctf'):
  for a,b in (('now','price'),('price','bank'),('now','bank')):
    ks=[k[2:] for k in R if k[0]==i and k[1]==a and (i,b,*k[2:]) in R and (mo is None or k[2]==mo)]
    if len(ks)<3: continue
    o=[]
    for f in('starts','secs','drowned','kills'):
      d=[R[(i,b,*k)][f]-R[(i,a,*k)][f] for k in ks];h=T.get(len(d)-1,2.1)*st.stdev(d)/len(d)**.5;o.append(f"{f} {st.mean(R[(i,a,*k)][f] for k in ks):.0f}>{st.mean(R[(i,b,*k)][f] for k in ks):.0f} ({st.mean(d):+.1f}±{h:.1f}{'*' if abs(st.mean(d))>h else ''})")
    print(i,mo or 'both',a,b,len(ks),'  '.join(o))
