#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D (independent review, never merged): the report's tables from the readings of
# tools/proto/asb5-jaded-analyse.py and the runs' own .json files.
#   python3 -B tools/proto/asb5-jaded-summary.py <raw dir> <readings dir>
import csv, glob, json, os, statistics, sys

RAW, AN = sys.argv[1], sys.argv[2]
def rows(name):
    p = f'{AN}/{name}'
    return list(csv.DictReader(open(p))) if os.path.exists(p) else []
REG = rows('regions.csv')
def reg(tag, shot, region, view='1'):
    for r in REG:
        if r['tag'] == tag and r['shot'] == shot and r['region'] == region and r['view'] == view: return r
    return None
def lum(tag, shot, region, view='1'):
    r = reg(tag, shot, region, view); return float(r['luma']) if r else None
f3 = lambda x: '-' if x is None else f'{x:.3f}'
pct = lambda a, b: '-' if a is None or b is None or not b else f'{(a / b - 1) * 100:+.0f} %'

print('== Lighting and reading: the wall at noon, one player (luma 0..1; px: the band\'s height in the picture)')
for q in ['low', 'medium', 'high']:
    tag = f'{q}-s1-h12-mix'
    for shot in ['near', 'far', 'inS']:
        pre = 'Si' if shot == 'inS' else 'S'
        for h in ['o0', 'oc', 'od', 'i0', 'ic', 'id']:
            s = f'{shot}-{h}'
            if not reg(tag, s, f'{pre}-mid'): continue
            mid, foot, band, under = (lum(tag, s, f'{pre}-{x}') for x in ['mid', 'foot', 'band', 'under'])
            b = reg(tag, s, f'{pre}-band')
            print(f'{q:6} {shot:4} {h}  wall {f3(mid)}  foot {f3(foot)} ({pct(foot, mid)})  band {f3(band)} sd {b["sd"] if b else "-"} px {b["h"] if b else "-"}  under {f3(under)}')

print('\n== The cornice\'s shadow on the band: band and damp with the cornice (od) against without (ob), noon')
for q in ['low', 'medium', 'high']:
    for shot in ['near', 'far']:
        a = lum(f'{q}-s1-h12-mix', f'{shot}-od', 'S-band'); b = lum(f'{q}-s1-h12-mix-b', f'{shot}-ob', 'S-band') or lum(f'{q}-s1-h12-mix', f'{shot}-ob', 'S-band')
        print(f'{q:6} {shot:4} with {f3(a)} without {f3(b)} {pct(a, b)}')

print('\n== Other hours, one player: wall, foot, band (south wall outside; south wall inside)')
for tag in sorted({r['tag'] for r in REG if '-h7.5-' in r['tag'] or '-h23-' in r['tag'] or '-h9-' in r['tag']}):
    for shot in ['near', 'far', 'inS']:
        pre = 'Si' if shot == 'inS' else 'S'
        for h in ['o0', 'od', 'i0', 'id']:
            s = f'{shot}-{h}'
            if not reg(tag, s, f'{pre}-mid'): continue
            mid, foot, band = (lum(tag, s, f'{pre}-{x}') for x in ['mid', 'foot', 'band'])
            b = reg(tag, s, f'{pre}-band')
            print(f'{tag:18} {shot:4} {h}  wall {f3(mid)}  foot {f3(foot)} ({pct(foot, mid)})  band {f3(band)} sd {b["sd"]}  brightest pixel in the band {b["max"]}')

print('\n== Two players: the same place seen by seat 1 and by seat 2 (luma; exposure of each view)')
for q in ['low', 'medium', 'high']:
    tag = f'{q}-s2-h12-mix'
    worst = {}
    for h in ['o0', 'oc', 'od', 'i0', 'ic', 'id']:
        for place, (sa, va), (sb, vb), pre in [('near', (f'pair-near_far-{h}', '1'), (f'pair-far_near-{h}', '2'), 'S'), ('far', (f'pair-far_near-{h}', '1'), (f'pair-near_far-{h}', '2'), 'S'), ('inS', (f'pair-inS_open-{h}', '1'), (f'pair-open_inS-{h}', '2'), 'Si')]:
            out = []
            for rid in ['foot', 'mid', 'band', 'cornice']:
                a = reg(tag, sa, f'{pre}-{rid}', va); b = reg(tag, sb, f'{pre}-{rid}', vb)
                if not a or not b: continue
                d = (float(b['luma']) / float(a['luma']) - 1) * 100
                worst[rid] = max(worst.get(rid, 0), abs(d))
                solo = lum(f'{q}-s1-h12-mix', f'{place}-{h}', f'{pre}-{rid}')
                out.append(f'{rid} {a["luma"]}/{b["luma"]} ({d:+.1f} %; one player {f3(solo)}; px {a["h"]})')
            if out:
                e = reg(tag, sa, f'{pre}-mid', va); g = reg(tag, sb, f'{pre}-mid', vb)
                print(f'{q:6} {h} {place:4} exposure {e["exposure"]}/{g["exposure"]}  ' + ' | '.join(out))
    if worst: print(f'{q:6} largest difference between the seats: ' + ', '.join(f'{k} {v:.1f} %' for k, v in worst.items()))

print('\n== Camera moving sideways (12 steps of 4 cm): the largest step of a region\'s mean brightness, of 255')
for r in rows('strafe.csv'):
    if r['region'].split('-')[1] in ('foot', 'tide', 'band', 'under', 'cornice'):
        print(f'{r["quality"]:6} {r["view"]:4} {r["house"]} {r["region"]:10} rows {r["rows"]:>3}  mean {r["mean"]}  largest step {float(r["mean_max_step"]) * 255:.1f}  contrast (sd) {r["sd"]} +- {r["sd_sd_over_steps"]}')

print('\n== Lone bright pixels on the lower wall (sun at the tide line)')
for r in rows('specks.csv'):
    if int(r['specks']) > 0 or r['shot'].startswith('corner'): print(f'{r["tag"]:20} {r["shot"]:12} view {r["view"]} wall {r["wall"]}: {r["specks"]}')

print('\n== A fighter before the wall: contrast along the outline (dE median; share of outline pairs under dE 10), D against plain')
F = rows('fighter.csv')
keys = sorted({(r['tag'], r['view'], r['look'], r['pose'], r['dist'], r['zone']) for r in F})
for k in keys:
    got = {r['house']: r for r in F if (r['tag'], r['view'], r['look'], r['pose'], r['dist'], r['zone']) == k}
    if 'o0' in got and 'od' in got and k[5] != 'all':
        a, b = got['o0'], got['od']
        print(f'{k[0]:18} v{k[1]} {k[2][5:]:10} {k[3]:6} {k[4]:>2} m {k[5]:5} plain dE {a["dE_median"]:>6} weak {a["weak_share(dE<10)"]:>5} | D dE {b["dE_median"]:>6} weak {b["weak_share(dE<10)"]:>5} | pairs {a["pairs"]}/{b["pairs"]} mask {a["mask"]}')

print('\n== Cost: every house in one version (0 plain, c cornice alone, d look D); the whole scene and per frame at two houses')
runs = []
for f in sorted(glob.glob(f'{RAW}/*.json')):
    try: j = json.load(open(f))
    except Exception: continue
    if isinstance(j, dict) and j.get('serve') in ('0', 'c', 'd') and j.get('costAfterTour'): runs.append(j)
for j in sorted(runs, key=lambda j: (j['quality'], j['seats'], j['tag'])):
    c = j['costAfterTour']
    v = {x['house'] + ' ' + x['view']: x for x in j['views']}
    print(f'{j["tag"]:24} verts {c["vertices"]} tris {c["triangles"]:.0f} geo {c["geometryMiB"]} MiB tex {c["textureMiB"]} MiB textures {c["textures"]} materials {c["materials"]} meshes {c["meshes"]} programs {c["programs"]} (+{j.get("programsAfterWarmup")} after the warm-up) | ' + ' | '.join(f'{k}: {x["draws"]} draws {x["triangles"]} tris' for k, x in v.items()))
