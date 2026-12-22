# Shots beside a gun swap: per round, one kick, sized for the gun that fired it. python3 swap.py <run.json>...
import json, sys
for fn in sys.argv[1:]:
    d=json.load(open(fn)); sh=d['shooter']; slot=d['slots'][sh]; I=[r['inv'][sh] for r in d['rows']]
    R=[(f,'rifle' if I[f]['r']<I[f-1]['r'] else 'pistol') for f in range(1,len(I)) if I[f]['r']<I[f-1]['r'] or I[f]['p']<I[f-1]['p']]
    S=[e for e in d['log'] if e['k']=='sized' and e['s']==slot]
    print('==','/'.join(fn.split('/')[-2:]),'| swaps asked',d['swaps'],'| rounds',len(R),'| kicks',len(S),'| two on a frame',len(S)-len({e['f'] for e in S}))
    if {g for _,g in R}!={'rifle','pistol'}: print('  NOT A TEST: only one gun fired')
    if len(R)!=len(S): print('  ROUNDS AND KICKS DIFFER')
    for (f,g),e in zip(R,S): print(f"  round at f{f} {g:6s} kick at f{e['f']} on {e['gun']} ({e['style']}) size {e['size']} | drawn in the hands that frame {d['rows'][f]['gunOn'][sh]}")
