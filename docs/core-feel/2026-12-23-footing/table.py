import json,glob,re,sys,statistics as st,collections as C
B='/tmp/claude-0/s/635851531484/scratchpad/foot/'
ms=lambda v:f"{st.mean(v):.2f} ± {st.stdev(v):.2f}" if len(v)>1 else str(v)
def pair(a,b,name):
    k=sorted(set(a)&set(b)); d=[b[i]-a[i] for i in k]
    if len(d)>2:
        m=st.mean(d); h=2.1*st.stdev(d)/len(d)**.5; print(f'    {name}: today→ {m:+.2f} a match (95 % {m-h:+.2f} to {m+h:+.2f}, {len(d)} pairs)')
base={}
for arm in ('today','crowd','slab'):
    rows={};falls=[]
    for f in glob.glob(f'{B}{arm}/sky-*.err'):
        for l in open(f):
            if l.startswith('ROW '): r=json.loads(l[4:]); rows[r['seed']]=r
    for f in glob.glob(f'{B}{arm}/sky-*.txt'):
        falls+=[json.loads(l) for l in open(f) if l.startswith('{"seed"')]
    if rows:
        s=lambda k:sum(r[k] for r in rows.values())
        print(f"SKY {arm} n={len(rows)} kills {ms([r['kills'] for r in rows.values()])} per alive-min {s('kills')/s('aliveMin'):.3f} alive {s('aliveMin'):.0f} falls {s('falls')} stuck {s('stuck')} loops {s('loops')} | slab {sum(1 for f in falls if f.get('floor'))} none {sum(1 for f in falls if not f.get('floor'))}")
        print('    no slab, by doing', C.Counter(f.get('doing') for f in falls if not f.get('floor')).most_common(8))
        for k in('kills','falls','stuck'):
            v={i:r[k] for i,r in rows.items()}; 
            if arm=='today': base['sky',k]=v
            else: pair(base['sky',k],v,k)
        v={i:r['kills']/r['aliveMin'] for i,r in rows.items()}
        if arm=='today': base['sky','kam']=v
        else: pair(base['sky','kam'],v,'kills/alive-min')
    for m in('park','maw'):
        R={}
        for f in glob.glob(f'{B}{arm}/{m}-*.json'):
            d=json.load(open(f)); r=(d if isinstance(d,list) else d.get('rows') or d.get('runs'))[0]; R[r['seed']]=r
        if not R: continue
        al=lambda r:sum(b['alive'] for b in r['bots'])/60; sb=lambda r,k:sum(b[k] for b in r['bots'])
        V=R.values(); ends=C.Counter(x['end'] for r in V for x in r['runs'])
        print(f"{m.upper()} {arm} n={len(R)} kills {ms([r['kills'] for r in V])} per alive-min {sum(r['kills'] for r in V)/sum(map(al,V)):.3f} captures {ms([r['captures'] for r in V])} takes {ms([r['takes'] for r in V])} stuck {sum(sb(r,'stuck') for r in V)} loops {sum(sb(r,'loops') for r in V)} returns {sum(r['returns'] for r in V)} drops {sum(r['drops'] for r in V)} ends {dict(ends)}")
        ft=[r['firstTake'] for r in V if r['firstTake'] is not None]; fc=[r['firstCapture'] for r in V if r['firstCapture'] is not None]
        print(f"    first take median {st.median(ft):.0f} s ({len(ft)} of {len(R)}), first capture median {st.median(fc) if fc else 0:.0f} s ({len(fc)} of {len(R)})")
        print('    bot stuck old-list', sum(n for r in V for _,n in r['stuckAt'])); at=C.Counter()
        for r in V:
            for k,n in r['stuckAt']: at[k]+=n
        print('    stuck at', at.most_common(6))
        for k,g in(('kills',lambda r:r['kills']),('captures',lambda r:r['captures']),('stuck',lambda r:sb(r,'stuck')),('kills/alive-min',lambda r:r['kills']/al(r))):
            v={i:g(r) for i,r in R.items()}
            if arm=='today': base[m,k]=v
            else: pair(base[m,k],v,k)
        if '-v' in sys.argv:
            for i in sorted(R):
                r=R[i]; print(f"| {m} | {i} | {r['kills']} | {r['takes']} | {r['captures']} | {r['firstTake'] and round(r['firstTake'])} | {r['firstCapture'] and round(r['firstCapture'])} | {', '.join(f'{n} {k}' for k,n in C.Counter(x['end'] for x in r['runs']).items())} | {sb(r,'stuck')} | {sb(r,'loops')} |")
