"""
Makes the pre-rendered pictures of a rolling blast (game/rocketBlast.ts, ROCKET-HYBRID, a prototype): a ball of burning gas
let go in a small box of air, worked out in 3D (moving air, heat that lifts it, whirls kept alive, soot where it burns
out), then drawn from the side into 64 small pictures, 8 by 8 on one sheet. Our own work: nothing from outside.

Each pixel holds no finished colour but what the shader needs to light it anywhere:
  red    how much heat shines out here (fire's glow through the smoke in front of it)
  green  how much light from above reaches this smoke
  blue   how much light from the right reaches it
  alpha  how much it covers

  python blast-book.py <seed> <out.png> [grid]     (needs numpy and numba; about two minutes a sheet)
"""
import sys, warnings; warnings.filterwarnings("ignore")
import numpy as np
from numba import njit, prange

SEED = int(sys.argv[1]); OUT = sys.argv[2]; N = int(sys.argv[3]) if len(sys.argv) > 3 else 112
FRAMES, SIDE, CELL = 64, 8, 128
LIFE = 1.0          # seconds of air the sheet spans, in the box's own time
SUB = 2             # steps a picture
DT = LIFE / (FRAMES * SUB)
rng = np.random.default_rng(SEED)

@njit(parallel=True, fastmath=True)
def advect(f, u, v, w, k, keep):
    n = f.shape[0]; o = np.empty_like(f)
    for z in prange(n):
        for y in range(n):
            for x in range(n):
                px = min(max(x - u[z, y, x] * k, 0.0), n - 1.001); py = min(max(y - v[z, y, x] * k, 0.0), n - 1.001); pz = min(max(z - w[z, y, x] * k, 0.0), n - 1.001)
                i = int(px); j = int(py); l = int(pz); a = px - i; b = py - j; c = pz - l
                o[z, y, x] = keep * ((1-c)*((1-b)*((1-a)*f[l,j,i]+a*f[l,j,i+1])+b*((1-a)*f[l,j+1,i]+a*f[l,j+1,i+1])) + c*((1-b)*((1-a)*f[l+1,j,i]+a*f[l+1,j,i+1])+b*((1-a)*f[l+1,j+1,i]+a*f[l+1,j+1,i+1])))
    return o

def sharp(f, u, v, w, k, keep=1.0):
    """MacCormack: there, back, and half the difference put right, held within what was near."""
    a = advect(f, u, v, w, k, 1.0); b = advect(a, u, v, w, -k, 1.0)
    r = a + 0.5 * (f - b)
    lo, hi = near(f, u, v, w, k)
    return np.clip(r, lo, hi) * keep

@njit(parallel=True, fastmath=True)
def near(f, u, v, w, k):
    n = f.shape[0]; lo = np.empty_like(f); hi = np.empty_like(f)
    for z in prange(n):
        for y in range(n):
            for x in range(n):
                i = int(min(max(x - u[z, y, x] * k, 0.0), n - 1.001)); j = int(min(max(y - v[z, y, x] * k, 0.0), n - 1.001)); l = int(min(max(z - w[z, y, x] * k, 0.0), n - 1.001))
                a = 1e9; b = -1e9
                for c in range(2):
                    for d in range(2):
                        for e in range(2):
                            q = f[l+c, j+d, i+e]
                            if q < a: a = q
                            if q > b: b = q
                lo[z, y, x] = a; hi[z, y, x] = b
    return lo, hi

kf = np.fft.fftfreq(N) * 2 * np.pi; kr = np.fft.rfftfreq(N) * 2 * np.pi
KZ, KY, KX = np.meshgrid(kf, kf, kr, indexing='ij'); K2 = KX**2 + KY**2 + KZ**2; K2[0, 0, 0] = 1

def project(u, v, w, swell):
    """Takes out of the wind what would pack or thin the air, but for `swell` (gas that has just burnt takes more room)."""
    U, V, W = np.fft.rfftn(u), np.fft.rfftn(v), np.fft.rfftn(w)
    d = (1j * (KX * U + KY * V + KZ * W) - np.fft.rfftn(swell)) / K2
    U += 1j * KX * d; V += 1j * KY * d; W += 1j * KZ * d
    s = (N, N, N)
    return np.fft.irfftn(U, s).astype(np.float32), np.fft.irfftn(V, s).astype(np.float32), np.fft.irfftn(W, s).astype(np.float32)

def grad(f):
    return (np.roll(f, -1, 2) - np.roll(f, 1, 2)) / 2, (np.roll(f, -1, 1) - np.roll(f, 1, 1)) / 2, (np.roll(f, -1, 0) - np.roll(f, 1, 0)) / 2

def noise(power, low=2):
    """Lumpy noise, -1..1, by octaves."""
    r = np.fft.rfftn(rng.standard_normal((N, N, N)))
    k = np.sqrt(K2) * N / (2 * np.pi)
    r *= np.where(k < low, 0, k ** -power)
    o = np.fft.irfftn(r, (N, N, N)); return (o / np.abs(o).max()).astype(np.float32)

z, y, x = np.mgrid[0:N, 0:N, 0:N].astype(np.float32) / N
lump, fine = noise(2.2), noise(1.6, 5)
# The gas at first: one uneven ball low in the box with two or three shoulders.
ball = np.full((N, N, N), 9.0, np.float32)
for i in range(4):
    a = rng.uniform(0, 2 * np.pi); r = 0 if i == 0 else rng.uniform(0.05, 0.085)
    cx, cz, cy = 0.5 + r * np.cos(a), 0.5 + r * np.sin(a), 0.57 + (0 if i == 0 else rng.uniform(-0.05, 0.04))
    s = 0.105 if i == 0 else rng.uniform(0.055, 0.08)
    ball = np.minimum(ball, np.sqrt((x - cx)**2 + (y - cy)**2 + (z - cz)**2) / s)
edge = np.clip((1.0 + 0.95 * lump + 0.35 * fine - ball) * 5, 0, 1)
fuel = edge * (0.75 + 0.5 * np.clip(lump * 1.6 + 0.4, 0, 1)); heat = edge.copy(); soot = edge * 0.15
dx, dy, dz = x - 0.5, y - 0.57, z - 0.5
push = edge * 2.6
# Wind of its own: big lumps, and small ones that break the ball's skin into curls.
stir = lambda: 0.55 * noise(1.9) + 0.9 * noise(1.2, 7) * np.clip(1.6 - ball, 0, 1)
u, v, w = push * dx * 7 + stir(), push * dy * 6 + stir(), push * dz * 7 + stir()

def picture(heat, soot):
    """From the side: light through the smoke, and the glow of what is hot behind it."""
    dens = soot * 26.0
    # Light from above (y grows downwards here) and from the right, thinned by the smoke on its way.
    st = 26.0 * 0.42 / N * 3.0
    top = np.exp(-st * (np.cumsum(soot, 1) - soot)); right = np.exp(-st * (np.cumsum(soot[:, :, ::-1], 2)[:, :, ::-1] - soot))
    a = 1 - np.exp(-(dens + heat * 7.0) * 3.0 / N * 1.15)
    glow = np.clip(heat - 0.10, 0, None) ** 1.5 * 3.2
    T = np.cumprod(1 - a, 0); T = np.concatenate([np.ones((1, N, N), np.float32), T[:-1]])
    A = (T * a).sum(0); m = np.maximum(A, 1e-3)
    return (T * a * glow).sum(0) / m, (T * a * top).sum(0) / m, (T * a * right).sum(0) / m, A

def shrink(p):
    """The box to a picture, by averages (the box is cut to what moves in it)."""
    from PIL import Image
    c = (0.05 * N, 0.0, 0.95 * N, 0.90 * N)
    return np.asarray(Image.fromarray(p.astype(np.float32), 'F').resize((CELL, CELL), Image.LANCZOS, box=c))

frames = []
for f in range(FRAMES):
    r, g, b, a = picture(heat, soot); frames.append([shrink(q) for q in (r, g, b, a)])
    for _ in range(SUB):
        k = DT * N
        burn = np.minimum(fuel, fuel * 6.0 * DT + 0.3 * DT * (fuel > 0)) * (heat > 0.12)
        fuel -= burn; heat += burn * 1.9; soot += burn * 1.5
        # Cooling: fast while white hot, at the rim first.
        heat = np.clip(heat - (1.5 * heat + 0.25 + 2.6 * heat ** 3) * DT, 0, 2.2)
        v -= (heat * 3.4 - soot * 0.12) * DT                   # up is minus
        ox, oy, oz = grad(w)[1] - grad(v)[2], grad(u)[2] - grad(w)[0], grad(v)[0] - grad(u)[1]
        m = np.sqrt(ox**2 + oy**2 + oz**2); gx, gy, gz = grad(m); q = np.sqrt(gx**2 + gy**2 + gz**2) + 1e-5
        gx /= q; gy /= q; gz /= q; e = 1.5 * DT * N * 0.16
        u += e * (gy * oz - gz * oy); v += e * (gz * ox - gx * oz); w += e * (gx * oy - gy * ox)
        drag = np.exp(-1.7 * DT); u *= drag; v *= drag; w *= drag
        u, v, w = project(u, v, w, burn / DT * 2.3 / N)
        nu, nv, nw = advect(u, u, v, w, k, 1.0), advect(v, u, v, w, k, 1.0), advect(w, u, v, w, k, 1.0)
        heat, soot, fuel = sharp(heat, u, v, w, k), sharp(soot, u, v, w, k, np.exp(-0.25 * DT)), sharp(fuel, u, v, w, k)
        u, v, w = nu, nv, nw
    if f % 16 == 0: print(f, round(float(heat.max()), 2), round(float(soot.sum()), 0), round(float(np.abs(v).max()), 2), flush=True)

F = np.stack([np.stack(q, -1) for q in frames])            # 64, 128, 128, 4
print('glow', np.percentile(F[..., 0], [50, 90, 99, 100]).round(2), 'cover', F[..., 3].max().round(2), 'edge', np.concatenate([F[:, 0, :, 3], F[:, -1, :, 3], F[:, :, 0, 3], F[:, :, -1, 3]], 1).max().round(3))
F[..., 0] = np.sqrt(np.clip(F[..., 0] / 2.6, 0, 1))         # (the root keeps the dim reds)
# No picture may touch its neighbour on the sheet.
i = np.arange(CELL); rim = np.clip(np.minimum(i, CELL - 1 - i) / 8, 0, 1); F[..., 3] *= rim[None, :, None] * rim[None, None, :]
sheet = np.zeros((SIDE * CELL, SIDE * CELL, 4), np.float32)
for f in range(FRAMES): sheet[(f // SIDE) * CELL:(f // SIDE + 1) * CELL, (f % SIDE) * CELL:(f % SIDE + 1) * CELL] = F[f]
from PIL import Image
Image.fromarray((np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(OUT)
