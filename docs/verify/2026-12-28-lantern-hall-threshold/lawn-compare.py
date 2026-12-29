# compares two runs of lawn-all-maps.mts: python3 lawn-compare.py now-0.json,now-1.json cure-0.json,cure-1.json
import json, sys
def load(a):
    d = {}
    for f in a.split(','): d.update(json.load(open(f)))
    return d
n, c = load(sys.argv[1]), load(sys.argv[2])
T = lambda d, i: round(sum(v[i] for v in d.values()), 1)
print('over all', T(n, 0), '->', T(c, 0), '| under a roof', T(n, 1), '->', T(c, 1), '| ditches m', T(n, 2), '->', T(c, 2))
for k in sorted(n):
    if n[k] != c[k]: print(k.ljust(24), n[k], '->', c[k])
