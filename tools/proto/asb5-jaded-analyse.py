#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D (independent review, never merged): the readings from the PNGs of tools/proto/asb5-jaded-run.mjs.
#   python3 -B tools/proto/asb5-jaded-analyse.py <raw dir> [<out dir>]
# Writes regions.csv (every wall region of every picture: size, mean and sd of luma, mean Lab), band-rows.csv (the
# band's rows from its top down: how far the cornice's shadow reaches), strafe.csv (how much a region's rows change
# while the camera moves sideways), fighter.csv (the contrast along a fighter's outline, zone by zone), inside.csv (a
# house against the plain house, the same view: pixels that are brighter) and pair.csv (the same place by seat).
# Luma: 0.2126 R + 0.7152 G + 0.0722 B of the picture's own (gamma) values, 0..1. dE: CIE76 in Lab (D65).
import csv, glob, json, os, re, sys
import numpy as np
from PIL import Image

RAW = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else RAW
os.makedirs(OUT, exist_ok=True)

def load(path):
    return np.asarray(Image.open(path).convert('RGB'), dtype=np.float32) / 255.0

def luma(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722

def lab(rgb):
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]], dtype=np.float32)
    xyz = lin @ m.T / np.array([0.95047, 1.0, 1.08883], dtype=np.float32)
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)

def fix(meta):
    """Pictures taken before the run script moved the boxes to the picture's own rows (two seats: the views are stacked)."""
    if meta.get('rows') == 'picture': return meta
    H = meta['size'][1]
    for v in meta['views']:
        dy = v['rect'][1] - (H - v['rect'][1] - v['rect'][3])
        for b in v['boxes']: b['y0'] += dy; b['y1'] += dy
    meta['rows'] = 'picture'
    return meta

def box_px(b, rect, shrink=1):
    """A region's box clipped to its view, a pixel in from its edges."""
    x0 = int(np.ceil(max(b['x0'], rect[0]))) + shrink; x1 = int(np.floor(min(b['x1'], rect[0] + rect[2]))) - shrink
    y0 = int(np.ceil(max(b['y0'], rect[1]))) + (1 if b['y1'] - b['y0'] > 6 else 0); y1 = int(np.floor(min(b['y1'], rect[1] + rect[3]))) - (1 if b['y1'] - b['y0'] > 6 else 0)
    return (x0, y0, x1, y1) if (not b.get('behind')) and x1 - x0 >= 3 and y1 - y0 >= 1 else None

def view_exposure(meta, vi):
    """A view's own exposure: the scene's after the frame (the first seat's) divided by the first lift, times its own."""
    lifts = meta.get('lifts') or [1]
    own = lifts[vi] if vi < len(lifts) and lifts[vi] else lifts[0]
    return meta['exposure'] / (lifts[0] or 1) * (own or 1)

RUNS = {}
for f in sorted(glob.glob(f'{RAW}/*.json')):
    try:
        j = json.load(open(f))
    except Exception:
        continue
    if isinstance(j, dict) and 'tag' in j and 'quality' in j:
        RUNS[j['tag']] = j
def run_of(name):
    best = None
    for t in RUNS:
        if name.startswith(t + '-') and (best is None or len(t) > len(best)): best = t
    return best

def write(name, head, rows):
    with open(f'{OUT}/{name}', 'w', newline='') as fh:
        w = csv.writer(fh); w.writerow(head); w.writerows(rows)
    print(name, len(rows))

# ---- Wall regions ----
regions, bandrows, pictures = [], [], {}
for mf in sorted(glob.glob(f'{RAW}/*.json')):
    base = mf[:-5]
    if not os.path.exists(base + '.png'): continue
    meta = json.load(open(mf))
    if not isinstance(meta, dict) or 'views' not in meta: continue
    fix(meta)
    name = os.path.basename(base); tag = run_of(name)
    if tag is None: continue
    shot = name[len(tag) + 1:]
    if shot.startswith('strafe-') or shot.startswith('fighter-'): continue
    img = load(base + '.png'); Y = luma(img); L = lab(img)
    r = RUNS[tag]
    for vi, v in enumerate(meta['views']):
        for b in v['boxes']:
            p = box_px(b, v['rect'])
            if not p: continue
            x0, y0, x1, y1 = p
            y = Y[y0:y1, x0:x1]; l = L[y0:y1, x0:x1].reshape(-1, 3).mean(0)
            regions.append([tag, r['quality'], r['seats'], r['hour'], r['serve'], shot, vi + 1, b['id'], x1 - x0, y1 - y0, round(float(y.mean()), 4), round(float(y.std()), 4), *[round(float(c), 2) for c in l], round(view_exposure(meta, vi), 4), round(float(y.max()), 4)])
            if b['id'].endswith('-band') and y1 - y0 >= 4:
                rows = y.mean(1)
                for i, val in enumerate(rows): bandrows.append([tag, shot, vi + 1, b['id'], i, y1 - y0, round(float(val), 4)])
# ---- Specks: single bright pixels on a wall's lower part (sun showing at the tide line of a shaded wall) ----
def specks(Y, x0, y0, x1, y1):
    """Pixels more than 0.06 brighter than every pixel two away from them (left, right, up, down): lone bright dots."""
    a = Y[y0:y1, x0:x1]
    if a.shape[0] < 6 or a.shape[1] < 6: return 0, []
    c = a[2:-2, 2:-2]
    ring = np.maximum.reduce([a[2:-2, :-4], a[2:-2, 4:], a[:-4, 2:-2], a[4:, 2:-2]])
    hit = c > ring + 0.06
    ys, xs = np.nonzero(hit)
    return int(hit.sum()), [(int(x) + x0 + 2, int(y) + y0 + 2) for x, y in list(zip(xs, ys))[:8]]
speckrows = []
for mf in sorted(glob.glob(f'{RAW}/*.json')):
    base = mf[:-5]; name = os.path.basename(base); tag = run_of(name)
    if tag is None or not os.path.exists(base + '.png'): continue
    shot = name[len(tag) + 1:]
    if not re.match(r'(corner|cornerw|east|north|near|far)-', shot): continue
    meta = fix(json.load(open(mf))); Y = None
    for vi, v in enumerate(meta['views']):
        byw = {}
        for b in v['boxes']:
            w, rid = b['id'].split('-')
            if rid in ('foot', 'tide', 'above', 'mid') and not b.get('behind'): byw.setdefault(w, []).append(b)
        for w, bs in byw.items():
            if len(bs) < 4: continue
            rx, ry, rw, rh = v['rect']
            x0 = int(max(rx, min(b['x0'] for b in bs))) + 2; x1 = int(min(rx + rw, max(b['x1'] for b in bs))) - 2
            y0 = int(max(ry, min(b['y0'] for b in bs))); y1 = int(min(ry + rh, max(b['y1'] for b in bs)))
            if x1 - x0 < 8 or y1 - y0 < 8: continue
            if Y is None: Y = luma(load(base + '.png'))
            n, where = specks(Y, x0, y0, x1, y1)
            speckrows.append([tag, RUNS[tag]['quality'], RUNS[tag]['seats'], RUNS[tag]['hour'], shot, vi + 1, w, (x1 - x0) * (y1 - y0), n, ' '.join(f'{x}:{y}' for x, y in where)])
write('specks.csv', ['tag', 'quality', 'seats', 'hour', 'shot', 'view', 'wall', 'px', 'specks', 'first_at'], speckrows)

write('regions.csv', ['tag', 'quality', 'seats', 'hour', 'serve', 'shot', 'view', 'region', 'w', 'h', 'luma', 'sd', 'L', 'a', 'b', 'exposure', 'max'], regions)
write('band-rows.csv', ['tag', 'shot', 'view', 'region', 'row_from_top', 'rows', 'luma'], bandrows)

# ---- Camera moving sideways: how much each row of a region changes from step to step ----
strafe = []
seqs = {}
for mf in sorted(glob.glob(f'{RAW}/*-strafe-*.json')):
    name = os.path.basename(mf)[:-5]; tag = run_of(name)
    if tag is None: continue
    m = re.match(r'strafe-(\w+)-(\w+)-(\d+)$', name[len(tag) + 1:])
    if m: seqs.setdefault((tag, m.group(1), m.group(2)), []).append(mf[:-5])
for (tag, view, house), files in sorted(seqs.items()):
    per = {}
    for base in sorted(files):
        meta = fix(json.load(open(base + '.json'))); Y = luma(load(base + '.png')); v = meta['views'][0]
        for b in v['boxes']:
            p = box_px(b, v['rect'])
            if not p: continue
            x0, y0, x1, y1 = p
            y = Y[y0:y1, x0:x1]
            per.setdefault(b['id'], []).append((float(y.mean()), float(y.std()), y.mean(1)))
    # The eye may re-adapt a little while the camera moves (every region steps together, the plain house's too): each
    # step is scaled by its own middle-of-the-wall mean, so what is left is the region's own change.
    midk = next((k for k in per if k.endswith('-mid')), None)
    if midk:
        ref = np.array([x[0] for x in per[midk]]); ref = ref / ref.mean()
        for rid in per:
            if len(per[rid]) == len(ref): per[rid] = [(m / f, sd / f, rows / f) for (m, sd, rows), f in zip(per[rid], ref)]
    for rid, steps in per.items():
        if len(steps) < 4: continue
        n = min(len(s[2]) for s in steps)
        rows = np.stack([s[2][:n] for s in steps])  # steps x rows
        means = np.array([s[0] for s in steps]); sds = np.array([s[1] for s in steps])
        strafe.append([tag, RUNS[tag]['quality'], view, house, rid, len(steps), n, round(float(means.mean()), 4), round(float(means.std()), 5), round(float(np.abs(np.diff(means)).max()), 5), round(float(sds.mean()), 4), round(float(sds.std()), 5), round(float(rows.std(0).mean()), 5), round(float(rows.std(0).max()), 5)])
write('strafe.csv', ['tag', 'quality', 'view', 'house', 'region', 'steps', 'rows', 'mean', 'mean_sd_over_steps', 'mean_max_step', 'sd', 'sd_sd_over_steps', 'row_flicker_mean', 'row_flicker_max'], strafe)

# ---- A fighter before the wall: contrast along its outline ----
def edge_pairs(mask):
    """Pairs (inside pixel, outside pixel) along the outline: left and right of every row, the top of every column."""
    ys, xs = np.nonzero(mask)
    H, W = mask.shape
    pairs = []  # (y_in, x_in, y_out, x_out, kind)
    for y in np.unique(ys):
        row = xs[ys == y]
        xl, xr = int(row.min()), int(row.max())
        if xr - xl < 3: continue
        if xl - 2 >= 0: pairs.append((y, xl + 1, y, xl - 2, 'side'))
        if xr + 2 < W: pairs.append((y, xr - 1, y, xr + 2, 'side'))
    for x in np.unique(xs):
        col = ys[xs == x]
        yt = int(col.min())
        if col.max() - yt < 3 or yt - 2 < 0: continue
        pairs.append((yt + 1, x, yt - 2, x, 'top'))
    return pairs

fighter = []
for af in sorted(glob.glob(f'{RAW}/*-fighter-*-a.png')):
    base = af[:-6]; name = os.path.basename(base); tag = run_of(name)
    if tag is None or not os.path.exists(base + '-m.png'): continue
    m = re.match(r'fighter-(.+)-([oi][0cdb])-(\w+)-(\d+)$', name[len(tag) + 1:])
    if not m: continue
    look, house, pose, dist = m.group(1), m.group(2), m.group(3), int(m.group(4))
    A = load(af); M = load(base + '-m.png'); B = load(base + '-b.png')
    meta = fix(json.load(open(base + '-a.json'))); r = RUNS[tag]
    for vi, v in enumerate(meta['views']):
        boxes = {b['id']: b for b in v['boxes']}
        body = boxes.get('body')
        if not body or body.get('behind'): continue
        rx, ry, rw, rh = v['rect']
        w = body['x1'] - body['x0']; h = body['y1'] - body['y0']
        x0 = int(max(rx, body['x0'] - w)); x1 = int(min(rx + rw, body['x1'] + w)); y0 = int(max(ry, body['y0'] - 0.5 * h)); y1 = int(min(ry + rh, body['y1'] + 0.3 * h))
        if x1 - x0 < 6 or y1 - y0 < 6: continue
        a = A[y0:y1, x0:x1]; mm = M[y0:y1, x0:x1]
        mask = np.abs(mm - a).sum(-1) > 0.30
        # (Where the flat paint failed: the picture without it tells its pixels, its shadow among them.)
        how = 'paint'
        if mask.sum() < 12:
            mask = np.abs(B[y0:y1, x0:x1] - a).sum(-1) > 0.12; how = 'difference'
        if mask.sum() < 12:
            fighter.append([tag, r['quality'], r['seats'], r['hour'], vi + 1, look, house, pose, dist, 'none', 0, 0, 'all', 0, '', '', '', '', '', '']); continue
        Ya = luma(a); La = lab(a)
        ys, _ = np.nonzero(mask)
        top, bot = int(ys.min()), int(ys.max())
        wall = {'crate': 'S', 'shade': 'N'}.get(pose, 'E')
        def sy(rid, key):
            b = boxes.get(f'{wall}-{rid}'); return None if not b or b.get('behind') else b[key] - y0
        tide = sy('tide', 'y0'); band0 = sy('band', 'y0'); band1 = sy('band', 'y1')
        pairs = edge_pairs(mask)
        zones = {'all': [], 'foot': [], 'wall': [], 'band': [], 'top': []}
        for (yi, xi, yo, xo, kind) in pairs:
            de = float(np.linalg.norm(La[yi, xi] - La[yo, xo])); dy = float(Ya[yi, xi] - Ya[yo, xo])
            rec = (de, dy, float(Ya[yi, xi]), float(Ya[yo, xo]))
            zones['all'].append(rec)
            if kind == 'top': zones['top'].append(rec)
            if kind == 'side':
                if band0 is not None and band0 <= yo <= band1: zones['band'].append(rec)
                elif tide is not None and yo >= tide: zones['foot'].append(rec)
                else: zones['wall'].append(rec)
        for z, recs in zones.items():
            if len(recs) < 3: continue
            x = np.array(recs)
            fighter.append([tag, r['quality'], r['seats'], r['hour'], vi + 1, look, house, pose, dist, how, int(mask.sum()), bot - top + 1, z, len(recs), round(float(np.median(x[:, 0])), 2), round(float(x[:, 0].mean()), 2), round(float((x[:, 0] < 10).mean()), 3), round(float(np.abs(x[:, 1]).mean()), 4), round(float(x[:, 2].mean()), 4), round(float(x[:, 3].mean()), 4)])
write('fighter.csv', ['tag', 'quality', 'seats', 'hour', 'view', 'look', 'house', 'pose', 'dist', 'mask', 'mask_px', 'height_px', 'zone', 'pairs', 'dE_median', 'dE_mean', 'weak_share(dE<10)', 'abs_luma_diff', 'luma_body', 'luma_behind'], fighter)

# ---- Inside: a house against its plain twin, the same view and load ----
inside = []
TWIN = {'od': 'o0', 'oc': 'o0', 'ob': 'o0', 'id': 'i0', 'ic': 'i0'}
for f in sorted(glob.glob(f'{RAW}/*-in*-*.png')):
    name = os.path.basename(f)[:-4]; tag = run_of(name)
    if tag is None: continue
    m = re.match(r'(in\w+)-([oi][0cdb])$', name[len(tag) + 1:])
    if not m or m.group(2) not in TWIN: continue
    twin = f'{RAW}/{tag}-{m.group(1)}-{TWIN[m.group(2)]}.png'
    if not os.path.exists(twin): continue
    Yd = luma(load(f)); Y0 = luma(load(twin)); d = Yd - Y0
    r = RUNS[tag]
    brighter = d > 0.12
    inside.append([tag, r['quality'], r['seats'], r['hour'], m.group(1), m.group(2), round(float(Y0.mean()), 4), round(float(Yd.mean()), 4), round(float(brighter.mean()), 5), round(float((d < -0.12).mean()), 5), round(float(d.max()), 3), round(float(Yd.max()), 3), round(float(Y0.max()), 3)])
    Image.fromarray((np.clip(0.5 + d * 2, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/diff-{name}.png')
write('inside.csv', ['tag', 'quality', 'seats', 'hour', 'view', 'house', 'luma_plain', 'luma_house', 'share_brighter_0.12', 'share_darker_0.12', 'max_brighter', 'max_luma_house', 'max_luma_plain'], inside)
