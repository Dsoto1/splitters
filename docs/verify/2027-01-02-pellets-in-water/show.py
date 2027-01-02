import json,sys
a=json.load(open(sys.argv[1]));b=json.load(open(sys.argv[2])) if len(sys.argv)>2 else a
T=lambda d:{(r['id'],r['alt'],r['wet']):r for r in d['table']}
x,y=T(a),T(b); ws=[0,.25,.5,.75,1,2,3]
for i,al in dict.fromkeys((k[0],k[1]) for k in x):
    print(f"{i[5:]+(' alt' if al else ''):20}",' '.join(f"{x[i,al,w]['dmg']:>6}>{y[i,al,w]['dmg']:<6}({y[i,al,w]['hits']})" for w in ws),x[i,al,0]['shots'])
d=[k for k in a['dry'] if a['dry'][k]!=b['dry'][k]]; print(len(a['dry']),'dry cases, differ:',len(d),d[:6],'smallest log',min(a['sizes'].values())); print(a['time']);print(b['time'])
