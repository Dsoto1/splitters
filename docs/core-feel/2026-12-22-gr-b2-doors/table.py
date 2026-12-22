import json,sys,collections
for f in json.load(open(sys.argv[1])):
    c=f.pop('census')
    if len(c)<14 and '-a' not in sys.argv: continue
    p=c[14:]; g=[o for o in p if o['ground']>0]
    print(f"{f['map']:22} all {len(c):3}  windows {sum(o['kind']=='window' for o in c):3}  doors {sum(o['kind']=='door' for o in c):3}  boards/walls {sum(o['kind'].startswith('boards') for o in c):2} | past the 14th {len(p):3}: windows {sum(o['kind']=='window' for o in p):3}, can shut and has ground {sum(bool(o['why']) for o in g):2}",dict(collections.Counter((o['kind'],','.join(o['why'])) for o in g)), '| doors:',dict(collections.Counter(','.join(o['why']) or 'just opens' for o in c if o['kind']=='door')), '| with ground, all:',sum(o['ground']>0 for o in c))
