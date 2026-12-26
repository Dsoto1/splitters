import json
a={};b={}
for h in 'ab': a.update(json.load(open(f'st1-now-{h}.json')));b.update(json.load(open(f'st2-{h}.json')))
ok=lambda x:bool(x and x[2]);T=[0]*4;same=0;U=[];LO=[]
for k in a:
  A,B=a[k]['R'],b[k]['R'];P=[(x,y) for x,y in zip(A,B) if ok(x) and ok(y)];l=sum(ok(x) and not ok(y) for x,y in zip(A,B));g=sum(ok(y) and not ok(x) for x,y in zip(A,B));lo=sum(y[0]>1.05*x[0]+1 for x,y in P);sh=sum(y[0]<.95*x[0]-1 for x,y in P)
  T=[p+q for p,q in zip(T,(l,g,lo,sh))];U.append((a[k]['us'],b[k]['us']))
  if l or g or lo+sh>40: print(f"{k:18}{len(A):6} lost {l} gained {g} longer {lo} shorter {sh} length {sum(y[0] for x,y in P)/max(1,sum(x[0] for x,y in P))-1:+.2%} deep {sum(x[1] for x,y in P):.0f}->{sum(y[1] for x,y in P):.0f}")
  elif lo+sh==0: same+=1
  LO+=[(round(y[0]-x[0]),k) for x,y in P if y[0]>1.05*x[0]+1]
print(len(a),sum(v['n'] for v in a.values()),'lost,gained,longer,shorter',T,'maps without a difference',same,'us',sum(u for u,_ in U)/len(U),sum(v for _,v in U)/len(U)); print('worst longer',sorted(LO)[-6:])
