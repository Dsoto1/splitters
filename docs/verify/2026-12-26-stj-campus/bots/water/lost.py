import json
a=json.load(open('lost-now.json'));b=json.load(open('lost-price.json'));print(sum(v['n'] for v in a.values()),'routes')
for k in a:
  A,B=a[k]['R'],b[k]['R'];ok=lambda x:bool(x and x[2]);P=[(x,y) for x,y in zip(A,B) if x and y];W=[(x,y) for x,y in P if x[1]>1];D=[(x,y) for x,y in P if x[1]<=1]
  print(f"{k:18}{len(A):6} lost {sum(ok(x) and not ok(y) for x,y in zip(A,B))} gained {sum(ok(y) and not ok(x) for x,y in zip(A,B))} | through water {len(W)} -> {sum(y[1]>1 for x,y in P)} | metres {sum(x[1] for x,y in P):.0f} -> {sum(y[1] for x,y in P):.0f} | those longer by {sum(y[0]-x[0] for x,y in W)/max(1,len(W)):.1f} of {sum(x[0] for x,y in W)/max(1,len(W)):.0f} m | dry: longer {sum(y[0]>1.05*x[0] for x,y in D)} shorter {sum(y[0]<.95*x[0] for x,y in D)} of {len(D)}, length {sum(y[0] for x,y in D)/max(1,sum(x[0] for x,y in D))-1:+.2%}")
