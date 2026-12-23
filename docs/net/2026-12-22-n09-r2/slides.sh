for f in "$@"; do SHOW=100000 python3 judge.py $f | python3 -c "
import sys,ast,collections
d=collections.OrderedDict()
for l in sys.stdin:
    l=l.strip()
    if l.startswith('(') and ('drawn' in l[:14]):
        t=ast.literal_eval(l); d.setdefault((t[1],t[2]),[]).append((t[0],t[3],t[4],t[5]))
print('$f', len(d),'hand-overs with a frame at neither place'); 
for k,v in d.items(): print('   slot %d tick %d: %d frames over %.0f ms, %.0f m apart, %s'%(k[0],k[1],len(v),(v[-1][1]-v[0][1])*1000/60,max(x[2]+x[3] for x in v if not isinstance(x[2],str) and not isinstance(x[3],str)) if all(not isinstance(x[3],str) for x in v) else -1,'/'.join(sorted({x[0] for x in v}))))
"; done
