# How far the front of the shooter's rifle moves on screen in the watcher's half (px at 1280x720): a patch of the
# barrel's front and the front sight at rest, found again in a later frame (least squares, then a parabola for the
# sub-pixel part). Excludes the muzzle tip, where the flash is.
#   python3 screenpx.py <run dir> '<[[rest frame, frame], ...]>' [x0,y0,x1,y1]
import json, sys
import numpy as np
from PIL import Image
run, pairs = sys.argv[1], json.loads(sys.argv[2])
x0, y0, x1, y1 = (int(v) for v in (sys.argv[3] if len(sys.argv) > 3 else '676,184,713,210').split(','))
R = 8
g = lambda f: np.asarray(Image.open(f'{run}/B-seat2-shoots-f{f:03d}.png').convert('L'), dtype=np.float64)
for a, b in pairs:
    A, B = g(a), g(b)
    t = A[y0:y1, x0:x1]
    E = np.full((2 * R + 1, 2 * R + 1), np.inf)
    for dy in range(-R, R + 1):
        for dx in range(-R, R + 1):
            E[dy + R, dx + R] = ((B[y0 + dy:y1 + dy, x0 + dx:x1 + dx] - t) ** 2).mean()
    iy, ix = np.unravel_index(np.argmin(E), E.shape)
    def sub(m, l, r):
        d = l - 2 * m + r
        return 0.0 if d <= 0 else 0.5 * (l - r) / d
    sx = ix - R + (sub(E[iy, ix], E[iy, ix - 1], E[iy, ix + 1]) if 0 < ix < 2 * R else 0)
    sy = iy - R + (sub(E[iy, ix], E[iy - 1, ix], E[iy + 1, ix]) if 0 < iy < 2 * R else 0)
    print(f'{run} f{a} -> f{b}: right {sx:+.1f} px, up {-sy:+.1f} px, moved {np.hypot(sx, sy):.1f} px (fit error {E[iy, ix]:.0f})')
