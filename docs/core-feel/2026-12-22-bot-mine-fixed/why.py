# The second run (rep-*): is every match the same as the first (out-*)? Time in an enemy mine's blast, and why bots stopped.
import json,glob,os,sys
D=os.path.dirname(os.path.abspath(__file__)); skip={'tickMs','tickP95','thinkMs'}; diff=n=0
for f in [] if len(sys.argv)>1 else glob.glob(f'{D}/out-*/*-koth-?.json'):
    a,b=json.load(open(f)),json.load(open(f.replace('/out-','/rep-')))
    for x,y in zip(a,b,strict=True):
        n+=1; d=[k for k in x if k not in skip and x[k]!=y[k]]; diff+=bool(d)
        if d: print('differs',f,x['seed'],d)
print('matches',n,'different',diff)
for m in ['riot_junction','runway_nine']:
    for a in ['main','own','shoot','round','both','ignore']:
        C=[c for f in glob.glob(f'{D}/{sys.argv[1] if len(sys.argv)>1 else "rep"}-*/{a}-{m}-koth-?.counters.json') for c in json.load(open(f))]; al=sum(c['alive'] for c in C); w={}
        if not C: continue
        for c in C:
            for k,v in c['why'].items(): w[k or '-']=w.get(k or '-',0)+v
        sp=[sum(c['stopsBySpot'][i] for c in C) for i in range(8)]
        print(m,a,f"in blast {100*sum(c['inBlast'] for c in C)/al:.2f}%",'why % of life',{k:round(100*v/al,2) for k,v in sorted(w.items(),key=lambda t:-t[1])},'stops by spot %',[round(100*x/max(1,sum(sp))) for x in sp])
