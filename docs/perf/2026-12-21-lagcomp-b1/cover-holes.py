# The four later online cases of cover-frames.mjs (jumps, a stall, mixed versions, two joined players).
#   python3 cover-holes.py <cover-frames-online.json> ...
# Per 100 aims with the target in sight on the host; hits a run at a target fully behind cover, their longest time
# since, and per 100 such aims; at the old stamp and B1's. Mixed versions: also at the stamp the build really sent.
import json, sys
T = 1000 / 60
def at(s, k):
    # (Never a stamp that wasn't judged: a long freeze puts the old one far past B1's.)
    if k >= len(s): raise SystemExit(f'the stamp {k} ticks on was not judged (only {len(s)} were)')
    return s[max(k, 0)]
for f in sys.argv[1:]:
    rows = json.load(open(f))
    print('==', f)
    for fps in (30, 60):
        a = [x for x in rows if x['fps'] == fps]
        if not a: continue
        n = len({x['phase'] for x in a})
        air = sum(x['hostY'] > 0.1 for x in a)
        tag = a[0].get('tag')
        # An old client's stamp is its reading frame's: what it sent is the old stamp, B1's is not in the aims.
        for name, k in ([('sent', lambda x: 0)] if tag == 'oldclient' else [('old', lambda x: x['read'] - x['sent']), ('B1', lambda x: 0)]):
            seen = [at(q[2], k(x)) for x in a if x['sight'] for q in x['aims']]
            hid = [(x['gone'], at(q[2], k(x))) for x in a if not x['sight'] for q in x['aims']]
            H = [g for g, c in hid if c != '-']
            rw = sorted(x['tick'] - x['sent'] - k(x) for x in a)
            print(f"{fps} fps {name:4} seen {100 * sum(c != '-' for c in seen) / max(1, len(seen)):5.1f} of 100 ({len(seen)}) | behind cover {len(H) / n:6.1f} a run, longest {round(max(H) * T) if H else 0} ms, {100 * len(H) / max(1, len(hid)):5.1f} of 100 ({len(hid)}) | rewind {rw[len(rw) // 2]} most {rw[-1]} | inputs {len(a)}, in the air {air}")
        if a[0].get('stall'):
            # The inputs made while it lasted and just after: how far the aim is from the target each stamp judges.
            for p in sorted({x['phase'] for x in a}):
                b = [x for x in a if x['phase'] == p and 0 <= x['tick'] - x['stallAt'] <= 24]
                print('  ', p, [(x['tick'] - x['stallAt'], 'rw', x['tick'] - x['sent'], 'old', x['tick'] - x['read'], 'hits', sum(at(q[2], x['read'] - x['sent']) != '-' for q in x['aims']), sum(q[2][0] != '-' for q in x['aims']), 'of', len(x['aims']), 'gone', x['gone']) for x in b])
