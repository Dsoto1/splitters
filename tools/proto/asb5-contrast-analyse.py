#!/usr/bin/env python3
# PROTO AS-B5/B6 JADE-D, contrast part (independent review, never merged): readings from the PNGs of
# tools/proto/asb5-contrast-run.mjs.
#   python3 -B tools/proto/asb5-contrast-analyse.py <raw dir> [<out dir>]
# Writes contrast.csv: one row per picture, view (seat), thing and zone.
#   outline   pairs of pixels along the thing's outline (one just inside, one two pixels outside; left and right of
#             every row, the top of every column), from the picture as players see it; the outline itself is taken
#             from the flat-magenta picture of the same moment. dE: CIE76 in Lab (D65). dE_median, and the share of
#             pairs under 10 ("weak").
#   against   every pixel of the thing against the same pixel of the picture without it (what stands behind it):
#             median dE. For a pickup's floor ring this is "the ring against the floor under and beside it".
# Zones: fighter all / legs (under 0.9 m) / body; flag all / cloth (over 1.7 m) / pole (0.3 to 1.7 m) / base (under
# 0.3 m); pickup all / ring (the floor ring, painted apart) / model (the rest). A fighter's tag is its own zone.
import csv, glob, json, os, sys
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

def edge_pairs(mask):
    """(y_in, x_in, y_out, x_out): left and right of every row, the top of every column; thin parts count too."""
    ys, xs = np.nonzero(mask)
    H, W = mask.shape
    pairs = []
    for y in np.unique(ys):
        row = xs[ys == y]
        xl, xr = int(row.min()), int(row.max())
        mid = (xl + xr) // 2
        if xl - 2 >= 0: pairs.append((y, min(xl + 1, mid), y, xl - 2))
        if xr + 2 < W: pairs.append((y, max(xr - 1, mid), y, xr + 2))
    for x in np.unique(xs):
        col = ys[xs == x]
        yt, yb = int(col.min()), int(col.max())
        if yt - 2 >= 0: pairs.append((min(yt + 1, (yt + yb) // 2), x, yt - 2, x))
    return pairs

KIND = lambda t: 'fighter' if t in ('orange', 'blue') else 'flag' if t.startswith('flag') else 'pickup'
rows = []
for jf in sorted(glob.glob(f'{RAW}/c-*.json')):
    base = jf[:-5]
    if not all(os.path.exists(f'{base}-{x}.png') for x in 'amb'): continue
    j = json.load(open(jf))
    A = load(base + '-a.png'); M = load(base + '-m.png'); B = load(base + '-b.png')
    LA = lab(A); LB = lab(B); YA = luma(A)
    diff = np.abs(M - A).sum(-1) > 0.30
    # Where the flat paint took: magenta the things, cyan the floor rings, yellow the fighters' tags.
    hi = lambda c: M[..., c] > 0.6
    lo = lambda c: M[..., c] < 0.45
    P_thing = diff & hi(0) & hi(2) & lo(1); P_ring = diff & hi(1) & hi(2) & lo(0); P_tag = diff & hi(0) & hi(1) & lo(2)
    painted = P_thing | P_ring
    for vi, v in enumerate(j['views']):
        rx, ry, rw, rh = [int(round(x)) for x in v['rect']]
        boxes = {b['id']: b for b in v['boxes']}
        for name, t in j['things'].items():
            b = boxes.get(name)
            if not b or b.get('behind'): continue
            fl = boxes.get(name + '-floor')
            x0 = b['x0']; x1 = b['x1']; y0 = b['y0']; y1 = b['y1']
            if KIND(name) == 'pickup' and fl and not fl.get('behind'):
                x0 = min(x0, fl['x0']); x1 = max(x1, fl['x1']); y0 = min(y0, fl['y0']); y1 = max(y1, fl['y1'])
            if KIND(name) == 'fighter': y0 -= 0.35 * (y1 - y0)   # the tag floats over the head
            # (A thing cut by the view's edge is left out.)
            if x0 < rx + 2 or x1 > rx + rw - 2 or y0 < ry or y1 > ry + rh - 2: continue
            X0 = max(rx, int(x0) - 3); X1 = min(rx + rw, int(x1) + 4); Y0 = max(ry, int(y0) - 3); Y1 = min(ry + rh, int(y1) + 4)
            if X1 - X0 < 4 or Y1 - Y0 < 4: continue
            mask = painted[Y0:Y1, X0:X1]
            ringm = P_ring[Y0:Y1, X0:X1]; tagm = P_tag[Y0:Y1, X0:X1]
            head = [j['tag'], j['quality'], j['seats'], j['hour'], j['wall'], j['shot'], j['dist'], vi + 1, name, KIND(name), t['floor'], j.get('looks', {}).get(name, '')]
            if mask.sum() < 6:
                rows.append(head + ['all', int(mask.sum()), 0, '', '', '', '', '']); continue
            la = LA[Y0:Y1, X0:X1]; lb = LB[Y0:Y1, X0:X1]; ya = YA[Y0:Y1, X0:X1]
            yy = np.arange(mask.shape[0])[:, None] * np.ones((1, mask.shape[1]))
            hh = t['h'] - (yy + Y0 - b['y0']) / max(1e-6, b['y1'] - b['y0']) * (t['h'] + 0.05)
            if KIND(name) == 'fighter': zones = {'all': mask, 'legs': mask & (hh < 0.9), 'body': mask & (hh >= 0.9), 'tag': tagm}
            elif KIND(name) == 'flag': zones = {'all': mask, 'cloth': mask & (hh > 1.7), 'pole': mask & (hh > 0.3) & (hh <= 1.7), 'base': mask & (hh <= 0.3)}
            else:
                zones = {'all': mask, 'ring': ringm, 'model': mask & ~ringm}
            for z, zm in zones.items():
                n = int(zm.sum())
                if n < 4:
                    rows.append(head + [z, n, 0, '', '', '', '', '']); continue
                pairs = [p for p in edge_pairs(zm) if not (mask | tagm)[p[2], p[3]]]
                de = np.array([float(np.linalg.norm(la[yi, xi] - la[yo, xo])) for (yi, xi, yo, xo) in pairs]) if pairs else np.array([])
                against = np.linalg.norm(la[zm] - lb[zm], axis=-1)
                rows.append(head + [z, n, len(pairs),
                                    round(float(np.median(de)), 1) if len(de) else '', round(float((de < 10).mean()), 3) if len(de) else '',
                                    round(float(np.median(against)), 1), round(float(ya[zm].mean()), 3),
                                    round(float(np.mean([ya[yo, xo] for (_, _, yo, xo) in pairs])), 3) if pairs else ''])
with open(f'{OUT}/contrast.csv', 'w', newline='') as f:
    w = csv.writer(f)
    w.writerow(['tag', 'quality', 'seats', 'hour', 'wall', 'shot', 'dist', 'view', 'thing', 'kind', 'floor', 'look', 'zone', 'px', 'pairs', 'dE_outline_median', 'weak_share(dE<10)', 'dE_against_behind_median', 'luma_thing', 'luma_outside'])
    w.writerows(rows)
print(f'contrast.csv: {len(rows)} rows')
