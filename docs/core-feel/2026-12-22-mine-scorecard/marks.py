import hashlib,json,sys
TIME={'thinkMs','tickMs','tickP95','thinkP95','thinkMax'}
def strip(r):
    if isinstance(r,dict): return {k:strip(v) for k,v in r.items() if k not in TIME}
    if isinstance(r,list): return [strip(x) for x in r]
    return r
out=[]
for i in range(14):
    j=json.load(open(f'{sys.argv[1]}/s{i}.json'))
    for r in (j if isinstance(j,list) else j.get('rows',j.get('matches',[]))):
        out.append(f"{r.get('map')} {r.get('mode')} {r.get('seed')} "+hashlib.sha256(json.dumps(strip(r),sort_keys=True).encode()).hexdigest()[:16])
print('\n'.join(sorted(out)))
