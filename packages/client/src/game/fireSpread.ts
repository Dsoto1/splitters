/**
 * A burning patch's fire, as numbers (owner, 2026-12-05: "oil drops look good, but the fire/ignite part doesnt";
 * docs/LOOK.md, "Burning patches"): pure, no Babylon, so tests read it. patchFire.ts draws from it.
 *
 * - **Where it burns**: flame sites are picked inside the patch's own drawn shape (splatShapes.ts' thickness field,
 *   more where the patch is thick, none outside it), and each is put on the patch's wrapped decal (the decal's own
 *   triangles, by their texture coordinates), so the fire stands on the road's top or the slope the patch lies on.
 * - **How it catches**: each site lights after a delay that grows with its distance from where the patch caught, so
 *   the fire runs across it over `spread` seconds; the ember glow on the decal follows the same front.
 * - **How it goes out**: over its last `die` seconds each spot goes out at its own moment (thin edges first, with
 *   noise), so it dies down unevenly, not all at once.
 * - **How it varies**: slowly. The glow and the light swell by sums of slow sines (all under 3 Hz; with Reduce flashing
 *   on under 1 Hz and a few per cent), never a flicker.
 */
import { seeded, type SplatShape } from './splatShapes.ts';
import { inTurn } from './viewSeats.ts';

/** A spot in a patch's texture space (u, v 0..1, as the decal's texture coordinates) and its thickness there. */
export interface ShapeSite {
  u: number;
  v: number;
  thick: number;
}

/** Below this thickness a texel is the patch's thin edge or a droplet: no flame stands there. */
export const SITE_MIN_THICK = 0.25;

/**
 * `n` flame sites inside a shape (seeded: the same patch picks the same ones): a texel is taken with a chance of its
 * thickness, so the thick middle gets more and the bare ground round it none. Texture space: u across, v up (row 0 of
 * the field is v = 1, as splatShapes.ts uploads it).
 */
export function shapeSites(shape: SplatShape, n: number, seed: number): ShapeSite[] {
  const rnd = seeded(seed);
  const out: ShapeSite[] = [];
  const size = shape.size;
  for (let tries = 0; out.length < n && tries < n * 200; tries++) {
    const col = Math.floor(rnd() * size);
    const row = Math.floor(rnd() * size);
    const t = shape.thick[row * size + col]!;
    if (t < SITE_MIN_THICK || rnd() > t) continue;
    out.push({ u: (col + 0.5) / size, v: 1 - (row + 0.5) / size, thick: t });
  }
  return out;
}

/** The share of a shape's field thick enough for flames (its burning area over the square's). */
export function burningShare(shape: SplatShape): number {
  let n = 0;
  // (Indexed: a for-of walks an iterator, an object a step, before the function is optimised.)
  const th = shape.thick;
  for (let i = 0; i < th.length; i++) if (th[i]! >= SITE_MIN_THICK) n++;
  return n / shape.thick.length;
}

/** A decal piece's triangles: world positions (xyz), texture coordinates (uv) and indices. */
export interface DecalSurface {
  positions: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/**
 * Where texture point (u, v) lies on a wrapped decal: the triangle of its pieces whose texture coordinates hold it,
 * interpolated; the highest where several do (a pool on a road and the ground under it: the road's top). Null where
 * the decal was clipped away (nothing drawn there).
 */
export function surfacePoint(pieces: readonly DecalSurface[], u: number, v: number): { x: number; y: number; z: number } | null {
  let best: { x: number; y: number; z: number } | null = null;
  for (const p of pieces) {
    const { positions: P, uvs: T, indices: I } = p;
    for (let i = 0; i + 2 < I.length; i += 3) {
      const a = I[i]!;
      const b = I[i + 1]!;
      const c = I[i + 2]!;
      const ax = T[a * 2]!;
      const ay = T[a * 2 + 1]!;
      const v0x = T[b * 2]! - ax;
      const v0y = T[b * 2 + 1]! - ay;
      const v1x = T[c * 2]! - ax;
      const v1y = T[c * 2 + 1]! - ay;
      const v2x = u - ax;
      const v2y = v - ay;
      const den = v0x * v1y - v1x * v0y;
      if (Math.abs(den) < 1e-12) continue;
      const s = (v2x * v1y - v1x * v2y) / den;
      const t = (v0x * v2y - v2x * v0y) / den;
      if (s < -1e-6 || t < -1e-6 || s + t > 1 + 1e-6) continue;
      const w = 1 - s - t;
      const x = P[a * 3]! * w + P[b * 3]! * s + P[c * 3]! * t;
      const y = P[a * 3 + 1]! * w + P[b * 3 + 1]! * s + P[c * 3 + 1]! * t;
      const z = P[a * 3 + 2]! * w + P[b * 3 + 2]! * s + P[c * 3 + 2]! * t;
      if (!best || y > best.y) best = { x, y, z };
    }
  }
  return best;
}

/**
 * How long after the patch caught each site lights (s): its distance from `from` over the farthest site's, times
 * `spread`, plus a little seeded jitter (a front that runs, not a ring that grows). Sites are any points with x, z.
 */
export function ignitionDelays(sites: readonly { x: number; z: number }[], from: { x: number; z: number }, spread: number, seed = 1): number[] {
  const rnd = seeded(seed);
  const d = sites.map((s) => Math.hypot(s.x - from.x, s.z - from.z));
  const far = Math.max(1e-3, ...d);
  return d.map((di) => Math.max(0, spread * (di / far) * (0.85 + rnd() * 0.15) + (rnd() - 0.5) * 0.04));
}

/** A spot's level as it catches: 0 before its delay, up to 1 over `rise` s after (eased, no pop). */
export function catchLevel(age: number, delay: number, rise = 0.22): number {
  const k = Math.max(0, Math.min(1, (age - delay) / rise));
  return k * k * (3 - 2 * k);
}

/**
 * When in the dying (0 its start .. 1 out) a spot goes out: thin spots and the edge first, the thick middle last, with
 * noise (`noise` 0..1, the spot's own) so it isn't a shrinking ring. Always within 0.15..1.
 */
export function outAt(thick: number, noise: number): number {
  return 0.15 + 0.85 * Math.max(0, Math.min(1, 0.6 * thick + 0.4 * noise));
}

/** A spot's level as the fire dies (`left` its seconds left, `die` the dying's length): 1, falling to 0 at its `out`. */
export function dyingLevel(left: number, die: number, out: number): number {
  if (left >= die) return 1;
  const u = 1 - Math.max(0, left) / die;
  return Math.max(0, Math.min(1, (out - u) / 0.18));
}

/**
 * A slow swell about 1 (the glow's and the light's variation): a sum of smooth sines, every one under 3 Hz (off) or
 * under 1 Hz (with Reduce flashing on, `calm`), `amp` its most either way. Never a flicker: its steepest change is a
 * few per cent a frame.
 */
export function swell(t: number, phase: number, amp: number, calm: boolean): number {
  const f = calm ? [0.21, 0.37, 0.53] : [0.7, 1.3, 2.1];
  const w = [0.5, 0.3, 0.2];
  let s = 0;
  for (let i = 0; i < 3; i++) s += w[i]! * Math.sin(Math.PI * 2 * f[i]! * t + phase * (i + 1.7));
  return 1 + amp * s;
}

/** The fastest a swell goes (Hz): the flicker check's rule is no more than 3 flashes a second, and calm under 1. */
export const SWELL_MAX_HZ = { off: 2.1, calm: 0.53 } as const;

/** Easing toward a target (`rate` per second, frame-rate independent). */
export function ease(from: number, to: number, dt: number, rate: number): number {
  return from + (to - from) * (1 - Math.exp(-rate * dt));
}

/**
 * How many of a fire's flames are drawn at `distance` m (its share 0..1): all within `full`, thinning to `far` of them at
 * `thin`, none past `range` (the glow on the ground stays).
 */
export function flameShare(distance: number, lod: { full: number; thin: number; far: number; range: number }): number {
  if (distance > lod.range) return 0;
  if (distance <= lod.full) return 1;
  const k = Math.min(1, (distance - lod.full) / Math.max(1e-3, lod.thin - lod.full));
  return 1 - (1 - lod.far) * k;
}

/** A fire drawn last frame keeps its place until another is this much nearer (firesDrawn). */
export const HOLD = 0.8;

/**
 * Which fires get flames this frame (the `cap` nearest drawn, the others glow only): indices into `distances`, nearest
 * first (on a split screen each player's in turn: `seat`, whom a fire is nearest to). Fires past `range` never do.
 */
export function firesDrawn(distances: readonly number[], cap: number, range: number, kept?: (i: number) => boolean, seat: (i: number) => number = () => 0): number[] {
  // Those drawn last frame count a little nearer (HOLD): two fires about as far off no longer trade the last place
  // back and forth as the camera moves, each popping in and out.
  const near = distances
    .map((d, i) => ({ d, i, r: kept?.(i) ? d * HOLD : d }))
    .filter((x) => x.d <= range)
    .sort((a, b) => a.r - b.r);
  return inTurn(near, (x) => seat(x.i))
    .slice(0, Math.max(0, cap))
    .map((x) => x.i);
}

/**
 * Where on the patch the fire caught: the nearest hint (where a flame, a blast or a burning neighbour was) brought
 * inside the patch (at most 0.9 of its radius from its middle), or its middle with none.
 */
export function ignitionPoint(middle: { x: number; z: number }, radius: number, hints: readonly { x: number; z: number }[]): { x: number; z: number } {
  let best: { x: number; z: number } | null = null;
  let bd = Infinity;
  for (const h of hints) {
    const d = Math.hypot(h.x - middle.x, h.z - middle.z);
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  if (!best || bd < 1e-3) return { x: middle.x, z: middle.z };
  const k = Math.min(bd, radius * 0.9) / bd;
  return { x: middle.x + (best.x - middle.x) * k, z: middle.z + (best.z - middle.z) * k };
}

/**
 * The ember glow over a patch's shape (`size` × `size`, rows from the top like the shape): its heat per texel, 0..1,
 * hot in the thick middle in a mottled pattern of seeded noise (two layers, `mix` 0..1 blending them, so the glow can
 * wander slowly), none outside the shape.
 */
export function emberHeat(shape: SplatShape, size: number, seed: number): { a: Float32Array; b: Float32Array; noise: Float32Array } {
  const a = new Float32Array(size * size);
  const b = new Float32Array(size * size);
  const noise = new Float32Array(size * size);
  const n1 = valueNoise(seed, 6);
  const n2 = valueNoise(seed + 17, 9);
  const n3 = valueNoise(seed + 41, 4);
  const n4 = valueNoise(seed + 77, 15);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const sr = Math.min(shape.size - 1, Math.floor(((row + 0.5) / size) * shape.size));
      const sc = Math.min(shape.size - 1, Math.floor(((col + 0.5) / size) * shape.size));
      const t = shape.thick[sr * shape.size + sc]!;
      const x = col / size;
      const y = row / size;
      const body = smooth(0.2, 0.75, t);
      const i = row * size + col;
      const n = n3(x, y);
      noise[i] = n;
      // (Nothing glows outside the shape or at its thin edge.)
      if (body === 0) continue;
      // Glowing cracks in a dark crust: the noise's ridges (where it crosses its middle) glow, the rest barely.
      // (Two scales mixed, each looked up turned by its own angle and warped by a third, so the cracks wander: value
      // noise's ridges unturned run along its cells' edges, straight lines and crosses square to the texture.)
      const wx = x + (n - 0.5) * 0.22;
      const wy = y + (n3(y + 0.37, x + 0.61) - 0.5) * 0.22;
      const r1 = 1 - Math.abs((at(n1, wx, wy, TURNS[0]) * 0.6 + at(n4, wx, wy, TURNS[1]) * 0.4) * 2 - 1);
      const r2 = 1 - Math.abs((at(n2, wx, wy, TURNS[2]) * 0.6 + at(n4, wx, wy, TURNS[3]) * 0.4) * 2 - 1);
      a[i] = body * (0.06 + 0.94 * r1 ** 5);
      b[i] = body * (0.06 + 0.94 * r2 ** 5);
    }
  }
  return { a, b, noise };
}

/** The four turns the glow's noises are looked up by: each angle's cosine and sine. */
const TURNS = ([0.62, -0.94, -0.41, 1.27] as const).map((a) => [Math.cos(a), Math.sin(a)] as const) as unknown as readonly [Turn, Turn, Turn, Turn];
type Turn = readonly [number, number];

/** Noise `n` looked up at (x, y) turned about the texture's middle. */
const at = (n: (x: number, y: number) => number, x: number, y: number, [c, s]: Turn): number => {
  const dx = x - 0.5;
  const dy = y - 0.5;
  return n(0.5 + dx * c - dy * s, 0.5 + dx * s + dy * c);
};

const smooth = (e0: number, e1: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return k * k * (3 - 2 * k);
};

/** Smooth seeded value noise over the unit square, `cells` across (tiling). */
function valueNoise(seed: number, cells: number): (x: number, y: number) => number {
  const rnd = seeded(seed);
  const g = Array.from({ length: cells * cells }, () => rnd());
  const at = (i: number, j: number) => g[((j % cells) + cells) % cells * cells + (((i % cells) + cells) % cells)]!;
  return (x, y) => {
    const fx = x * cells;
    const fy = y * cells;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = smooth(0, 1, fx - i);
    const v = smooth(0, 1, fy - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/**
 * The ember glow's texels now (RGBA bytes, rows from the bottom as a texture is uploaded, in `color` (0..1 each), or
 * grey without): each texel's heat times how far the front has reached it (`front`: the age
 * since it caught, against its distance in texture space from `from` (u, v) over `spread` s) and how far it has gone
 * out (`dying`: 0 burning .. 1 out, each texel at its own moment, `outAt`).
 */
const GREY = [1, 1, 1] as const;

export function emberTexels(
  heat: { a: Float32Array; b: Float32Array; noise: Float32Array },
  thick: (i: number) => number,
  size: number,
  o: { age: number; spread: number; from: { u: number; v: number }; mix: number; dying: number; color?: readonly [number, number, number] },
  out: Uint8Array,
): void {
  const far = Math.max(
    Math.hypot(o.from.u, o.from.v),
    Math.hypot(1 - o.from.u, o.from.v),
    Math.hypot(o.from.u, 1 - o.from.v),
    Math.hypot(1 - o.from.u, 1 - o.from.v),
  ) * 0.75;
  const c = o.color ?? GREY;
  for (let row = 0; row < size; row++) {
    const v = 1 - (row + 0.5) / size;
    for (let col = 0; col < size; col++) {
      const i = row * size + col;
      const u = (col + 0.5) / size;
      const h = heat.a[i]! * (1 - o.mix) + heat.b[i]! * o.mix;
      let k = h;
      if (k > 0) {
        // (Math.sqrt, not Math.hypot: that one makes a little something on every call, for every texel here.)
        const delay = (o.spread * Math.min(1, Math.sqrt((u - o.from.u) * (u - o.from.u) + (v - o.from.v) * (v - o.from.v)) / far)) * (0.85 + 0.15 * heat.noise[i]!);
        k *= catchLevel(o.age, delay, 0.25);
        if (o.dying > 0) k *= Math.max(0, Math.min(1, (outAt(thick(i), heat.noise[i]!) - o.dying) / 0.18));
      }
      const j = ((size - 1 - row) * size + col) * 4;
      const g = Math.max(0, Math.min(1, k)) * 255;
      out[j] = Math.round(g * c[0]);
      out[j + 1] = Math.round(g * c[1]);
      out[j + 2] = Math.round(g * c[2]);
      out[j + 3] = 255;
    }
  }
}
