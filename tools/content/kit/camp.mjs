// The camp (kit-prop type `camp`, docs/CONTENT_PIPELINE.md, "Kit props"; the camp and vessel kit, 2026-12-27): what people
// carry out with them and what they make of what they find there. Poles are saplings, cut and peeled, never quite straight;
// canvas is sewn from strips, sags between its poles and is pegged down; rope holds the lot together. Nothing glows, no
// marks, no text.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { cross, norm, sub } from '../env/mesh.mjs';
import { Mesh, bar, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, ringAt, sheet, skin, tube } from './vessel.mjs';

const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
/**
 * Canvas is a sheet, and its hem is doubled, `folds` rows of it (m thick). The old shelters were made so, and a round is
 * stopped by the sheet and goes through where it is doubled (sim/match.ts looks for its way out from behind): the
 * share that stops one stays as it was (tools/content/compare-pieces.mts). A fraction (2.25) hems the next row that much.
 */
const hemmed = (folds, thick = 0.012) => (row) => thick * clamp01(folds - row);

// ---------------------------------------------------------------- poles, rope and logs

/** Peeled wood: grain along `p`, greyer and darker towards the ground. */
function woodColours(seed, wood, dark, reach = 0.35) {
  const n = noise3(seed + 13);
  return (p, tone = 0.3) => scale3(mix3(wood, dark, clamp01(tone + n(p[0] * 6, p[1] * 6, p[2] * 6) * 0.35)), groundShade(p[1], reach, 0.72));
}

/** A sapling for a pole from `a` to `b`: a hair bent, thinner at its far end, its cut ends pale. `steps` rings along it. */
export function pole(m, a, b, r0, r1, sides, colour, r, { steps = 3, bend = 0.012, cut = null, ends = true, square = false, broad = 1 } = {}) {
  const d = norm(sub(b, a));
  const side = norm(Math.abs(d[1]) > 0.9 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]));
  const over = cross(d, side);
  const [bu, bv] = [r.jitter(bend), r.jitter(bend)];
  const L = len(sub(b, a));
  const path = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const s = Math.sin(Math.PI * t) * L;
    const q = lerp3(a, b, t);
    return [0, 1, 2].map((k) => q[k] + (side[k] * bu + over[k] * bv) * s);
  });
  const radius = path.map((_, i) => r0 + (r1 - r0) * (i / steps));
  // (Squared: a beam as wide as the pole would be thick, one side up; `broad` times as wide on that side, where it leans.)
  if (square) { tube(m, path, radius.map((k) => [k * Math.SQRT2, k * broad * Math.SQRT2]), 4, colour, { phase: Math.PI / 4, flat: true, up: over }); if (ends) for (const [q, s, rad] of [[path[0], -1, r0], [path[steps], 1, r1]]) quadN(m, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => [0, 1, 2].map((j) => q[j] + (side[j] * i + over[j] * k * broad) * rad)), scale3(d, s), cut ?? ((p) => scale3(colour(p), 1.35))); return; }
  tube(m, path, radius, sides, colour, { phase: r.range(0, 1) });
  if (!ends) return;
  // (`ends: 'far'`: the near one stands in the ground, and nobody sees it.)
  for (const [q, s, rad] of [[path[0], -1, r0], [path[steps], 1, r1]].slice(ends === 'far' ? 1 : 0)) {
    const n = scale3(d, s);
    const rim = Array.from({ length: sides }, (_, k) => { const t = (k / sides) * Math.PI * 2; return [0, 1, 2].map((j) => q[j] + (side[j] * Math.cos(t) + over[j] * Math.sin(t)) * rad * 0.98); });
    if (ends === 'far') sheet(m, rim, n, cut ?? ((p) => scale3(colour(p), 1.35)));
    else fan(m, rim, n, cut ?? ((p) => scale3(colour(p), 1.35)), q);
  }
}

/** Rope wound round a pole at `c`, along its direction `d`, `long` metres of it: a sleeve a little thicker than the pole, bulging in the middle. */
function winding(m, c, d, rad, long, colour, sides = 6) {
  const at = (k) => [0, 1, 2].map((j) => c[j] + d[j] * long * k);
  if (sides === 'square') { // (round a squared timber that leans in the plane across z)
    tube(m, [at(-0.5), at(0.5)], rad * Math.SQRT2, 4, (p) => colour(p), { phase: Math.PI / 4, flat: true, up: [0, 0, 1], caps: true });
    return;
  }
  if (sides === 'plain') { // (a sleeve that doesn't bulge)
    tube(m, [at(-0.5), at(0.5)], rad, 5, (p) => colour(p), { phase: 0.2 });
    return;
  }
  tube(m, [at(-0.5), at(0), at(0.5)], [rad, rad * 1.14, rad], sides, (p, n, b) => scale3(colour(p), b ? 0.86 : 1));
}

/**
 * A field stone: a rough block with its corners knocked off, `size` [across, high, deep], standing on `at`, turned by `yaw`.
 * Every face is flat, as split stone is.
 */
export function stone(m, r, at, size, yaw, colour, { cols = 7 } = {}) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const put = (x, y, z) => [at[0] + (x * c + z * s) * size[0] * 0.5, at[1] + y * size[1], at[2] + (-x * s + z * c) * size[2] * 0.5];
  const knock = Array.from({ length: cols }, () => r.range(0.86, 1.04));
  const rows = [[0.8, 0], [1, 0.42], [0.72, 0.9]].map(([k, y], q) => Array.from({ length: cols }, (_, i) => { const a = (i / cols) * Math.PI * 2; const f = k * knock[i] * (q === 1 ? 1 : r.range(0.92, 1.06)); return put(Math.cos(a) * f, y + (q === 2 ? r.jitter(0.07) : 0), Math.sin(a) * f); }));
  skin(m, rows, colour, { wrap: true, hard: [1], seam: () => true });
  // Its top: a shallow crown, a face to each side.
  const top = put(r.jitter(0.2), 1, r.jitter(0.2));
  for (let i = 0; i < cols; i++) triN(m, rows[2][i], rows[2][(i + 1) % cols], top, [0, 1, 0], colour);
}

// ---------------------------------------------------------------- the fire

/**
 * A camp fire that has gone out: field stones in a ring, a bed of ash and coals, split wood leant together over it, black
 * where it burned, and two brands fallen in. No flame and no glow: it lights nothing, as the old one didn't. Settings `g`:
 * `stones`, `logs`. `look`: `stone` (a list), `bark`, `split`, `ash`.
 */
export function campfireMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const n1 = noise3(seed + 3);
  const tones = look.stone.map(hex);
  const [bark, split, ash] = [look.bark, look.split, look.ash].map(hex);
  const coal = hex('#17130f');
  const R = Math.min(w, d) / 2;
  const count = level === 2 ? 0 : g.stones;
  // The bed: ash, blacker in the middle.
  const seg = [14, 8, 8][level];
  const bed = Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [Math.cos(a) * R * 0.74, 0.012, Math.sin(a) * R * 0.74]; });
  fan(m, bed, [0, 1, 0], (p, n, mid) => (mid ? coal : scale3(ash, 0.8 + 0.3 * n1(p[0] * 9, 1, p[2] * 9))), [0, 0.05, 0]);
  for (let i = 0; i < count; i++) {
    const a = ((i + r.jitter(0.12)) / count) * Math.PI * 2;
    const tone = scale3(tones[i % tones.length], r.range(0.88, 1.1));
    const wide = ((Math.PI * 2 * R * 0.8) / count) * r.range(0.98, 1.12);
    const tall = r.range(0.13, 0.19);
    const deep = r.range(0.17, 0.22);
    const k = R - deep / 2 - 0.004;
    // Soot on the side that looks at the fire.
    const colour = (p, n) => { const inward = clamp01(-(n[0] * Math.cos(a) + n[2] * Math.sin(a))); return scale3(mix3(tone, coal, 0.62 * inward), (1 + 0.16 * n1(p[0] * 13, p[1] * 13, p[2] * 13)) * groundShade(p[1], 0.1, 0.7)); };
    if (level === 0) stone(m, r, [Math.cos(a) * k, 0, Math.sin(a) * k], [wide, tall, deep], Math.PI / 2 - a, colour);
    else {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const q = (u, v, y) => [c * (k + v) - s * u, y, s * (k + v) + c * u];
      const [x, z] = [wide / 2, deep / 2];
      const lo = [q(-x, -z, 0), q(x, -z, 0), q(x, z, 0), q(-x, z, 0)];
      const hi = [q(-x * 0.7, -z * 0.7, tall), q(x * 0.7, -z * 0.7, tall), q(x * 0.7, z * 0.7, tall), q(-x * 0.7, z * 0.7, tall)];
      quadN(m, hi[0], hi[1], hi[2], hi[3], [0, 1, 0], (p) => colour(p, [0, 1, 0]));
      for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; const o = norm(cross(sub(lo[f], lo[e]), [0, 1, 0])); const mid = lerp3(lo[e], lo[f], 0.5); const want = (mid[0] - c * k) * o[0] + (mid[2] - s * k) * o[2] < 0 ? scale3(o, -1) : o; quadN(m, lo[e], lo[f], hi[f], hi[e], want, (p) => colour(p, want)); }
    }
  }
  if (level === 2) {
    // From afar: a low ring and a dark heap.
    const ring = (k, y) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * R * k, y, Math.sin(a) * R * k]; });
    skin(m, [ring(1, 0), ring(0.86, 0.15), ring(0.66, 0.05)], (p, n, b) => scale3(tones[0], b ? 0.4 : 0.85), { wrap: true, hard: [1] });
  }
  // Split wood leant together, each piece three-sided or round, charred towards the top where it met the fire.
  const lean = level === 2 ? 3 : g.logs;
  for (let i = 0; i < lean; i++) {
    const a = ((i + r.jitter(0.15)) / lean) * Math.PI * 2 + 0.4;
    const foot = [Math.cos(a) * R * r.range(0.52, 0.6), 0.035, Math.sin(a) * R * r.range(0.52, 0.6)];
    const head = [-Math.cos(a) * r.range(0.02, 0.07), i === 0 ? h - 0.006 : h * r.range(0.78, 0.95), -Math.sin(a) * r.range(0.02, 0.07)];
    const [r0, r1] = [r.range(0.034, 0.046), r.range(0.024, 0.032)];
    const isSplit = i % 3 === 1;
    const c = (p) => { const burn = clamp01((p[1] / h - 0.12) * 1.7 + 0.25 * n1(p[0] * 11, p[1] * 11, p[2] * 11)); return mix3(isSplit ? split : bark, coal, burn); };
    pole(m, foot, head, r0, r1, level === 0 ? (isSplit ? 4 : 6) : 3, c, r, { steps: level === 0 ? 3 : 1, bend: 0.03, cut: (p) => mix3(split, coal, clamp01(p[1] / h + 0.1)), ends: level === 0 });
  }
  if (level === 0) for (const s of [0.9, 3.6]) pole(m, [Math.cos(s) * R * 0.55, 0.05, Math.sin(s) * R * 0.55], [Math.cos(s + 2.2) * R * 0.3, 0.055, Math.sin(s + 2.2) * R * 0.3], 0.03, 0.026, 5, (p) => mix3(coal, ash, clamp01(0.25 + 0.5 * n1(p[0] * 15, 3, p[2] * 15))), r, { steps: 2, cut: scale3(coal, 1.4) });
  return fill(m, size);
}

// ---------------------------------------------------------------- the shelter

/**
 * The frame of a shelter: two pairs of poles crossed and lashed at the head, a ridge pole let into their forks. Settings `g`:
 * `leg` a pole's radius; `ends` where the pairs stand; `foot` how far from the middle a pole's line meets the ground, `fork` how
 * high the two lines cross; `ridge` its height; `head` how much thicker or thinner a pole is at its head; `broad` how much
 * broader a squared timber is across its lean. Bare, it has two rails on either side (`rails`, their heights), lashed between
 * the poles, and its timbers are squared (`square`); with `cloth` (settings; `over` how far past the poles, `lift` how far over
 * the ridge pole) canvas hangs over it instead, sewn from three widths a side, sagging between the poles, pegged down, with a
 * small gable at either end. It collides as the old piece's own boxes (`boxes`, in metres): between the poles one can walk in.
 * `look`: `wood`, `dark`, `rope`; the canvas `cloth`, `patch`, `grime` 0–1, `stripe` (every second strip).
 */
export function shelterMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const wood = woodColours(seed, hex(look.wood), hex(look.dark));
  const rope = hex(look.rope);
  const ropeC = (p) => scale3(rope, groundShade(p[1], 0.3, 0.75));
  const [zb, zf] = g.ends; // where the two pairs stand, back and front
  const foot = g.foot; // (the canvas lies outside the poles, and its pegs outside that)
  const cross0 = g.fork; // the height the pairs cross at
  const top = h - 0.02;
  const sides = [g.square ? 6 : 5, 4, 3][level]; // (five are enough under canvas)
  const xAt = (y) => foot * (1 - y / cross0);
  const broad = g.broad ?? 1;
  const stand = (g.leg * broad * foot) / Math.hypot(foot, cross0); // a pole is cut square to its length, so its middle starts this high
  for (const z of [zb, zf]) {
    for (const s of [-1, 1]) {
      // Where they cross one pole lies before the other, each notched for it; squared timbers are halved into one another, one a
      // hair thinner (no two faces in one plane).
      const dz = g.square ? 0 : s * g.leg * 0.45;
      const leg = g.square && s > 0 ? g.leg - 0.003 : g.leg;
      pole(m, [s * xAt(stand), stand, z + dz], [s * xAt(top), top, z + dz], leg, leg * (g.head ?? 0.99), sides, (p) => wood(p, s > 0 ? 0.2 : 0.45), r, { square: g.square, broad, steps: level === 0 && g.square ? 2 : 1, bend: 0, ends: level === 0 && (g.square || 'far') });
      if (level === 0) winding(m, [s * xAt(cross0 - (g.square ? 0.2 : 0.05)), cross0 - (g.square ? 0.2 : 0.05), z + dz], norm([-s * foot, cross0, 0]), g.leg * (g.square ? 1.05 : 1.12), g.square ? 0.1 : 0.13, ropeC, g.square ? 'square' : 'plain');
    }
  }
  const ridge = g.ridge;
  pole(m, [0, ridge, -d / 2 + 0.002], [0, ridge, d / 2 - 0.002], g.leg * (g.square ? 1 : 0.95), g.leg * (g.square ? 0.98 : 0.8), sides, (p) => wood(p, 0.15), r, { square: g.square, steps: level === 0 && g.square ? 2 : 1, bend: 0, ends: level === 0 });
  if (level < 2 && !g.cloth) {
    for (const y of g.rails) {
      for (const s of [-1, 1]) {
        const x = s * xAt(y);
        pole(m, [x, y, zb], [x, y, zf], g.leg * (g.square ? 1.04 : 0.84), g.leg * (g.square ? 1 : 0.76), level === 0 ? 6 : 4, (p) => wood(p, 0.55), r, { square: g.square, steps: level === 0 && !g.square ? 2 : 1, bend: g.square ? 0 : 0.004, ends: level === 0 });
        if (level > 0) continue;
        // Round poles are lashed; squared rails are let into the legs and held by a peg.
        for (const [z, out] of [[zb, -1], [zf, 1]]) {
          if (g.square) { const f = z + out * g.leg * 0.97; box(m, [x - 0.018, y - 0.018, Math.min(f, f + out * 0.022)], [x + 0.018, y + 0.018, Math.max(f, f + out * 0.022)], (p) => wood(p, 0.9), [out < 0 ? 'pz' : 'nz']); }
          else winding(m, [x, y, z + s * g.leg * 0.45], norm([-s * foot, cross0, 0]), g.leg * 1.12, 0.09, ropeC, 6);
        }
      }
    }
  }
  if (g.cloth) canvasOver(m, r, seed, { ...g.cloth, xAt, rails: g.rails, ridge: ridge + (g.cloth.lift ?? g.leg), foot: w / 2, zb, zf, leg: g.leg }, look, level);
  fill(m, size);
  m.boxes = g.boxes;
  return m;
}

/** Canvas: two sides from the ridge to the ground, lying on the poles and hanging in a hand's breadth between them, in uneven folds, its foot drawn up between the pegs. */
function canvasOver(m, r, seed, g, look, level) {
  const cloth = hex(look.cloth);
  const stripe = look.stripe ? hex(look.stripe) : null;
  const n1 = noise3(seed + 31);
  const n2 = noise3(seed + 47);
  const cols = [7, 3, 1][level];
  const [low, high] = g.rails;
  // Its rows, from the hem to the ridge.
  const ys = [[0, low, low + (high - low) * 0.66, high + (g.ridge - high) * 0.36, g.ridge], [0, (low + high) / 2, g.ridge], [0, g.ridge]][level];
  const rows = ys.length - 1;
  // It is sewn from three widths of cloth: where they start and end among its columns.
  const edges = level === 0 ? [0, 3, 4, 7] : level === 1 ? [0, 1, 2, 3] : [0, 1];
  const width = (c) => edges.filter((e) => e > 0 && e <= c).length;
  const [z0, z1] = [g.zb - g.over, g.zf + g.over];
  // Its columns: one on each pair of poles and one a hand beside it, where the canvas has dropped off the pole (its collision boxes lie there), and the two seams.
  const bay = g.zf - g.zb;
  const near = (s) => [z0, ...[0, 0.06, 0.29, 0.71, 0.94, 1].map((k) => g.zb + s * g.leg * 0.45 + bay * k), z1];
  const zsOf = (s) => (level === 0 ? near(s) : Array.from({ length: cols + 1 }, (_, c) => z0 + ((z1 - z0) * c) / cols));
  const grime = look.grime ?? 0.35;
  const colour = (inside) => (p, n, b, c) => {
    // Rain and earth climb from the hem; the ridge is bleached; the inside is in its own shade.
    const t = clamp01(p[1] / g.ridge);
    const base = stripe && width(c) % 2 ? stripe : cloth;
    const blot = 1 + 0.12 * n1(p[0] * 2.3, p[1] * 2.3, p[2] * 2.3) + 0.06 * n2(p[0] * 9, p[1] * 9, p[2] * 9);
    const dirt = clamp01(grime * (1.25 - t * 2.4));
    return scale3(mix3(base, [0.09, 0.065, 0.04], dirt * 0.75), blot * (inside ? 0.5 : 0.92 + 0.14 * t));
  };
  const skinOf = g.leg * 1.14 + 0.02; // how far outside the poles' middle line the canvas lies: clear of a pole's round, also where it drops off beside it
  for (const s of [-1, 1]) {
    // Every column of the cloth hangs its own way: in or out, more towards the hem.
    const hang = Array.from({ length: cols + 1 }, (_, c) => (level ? 0 : r.jitter(1) * 0.5 + (c % 2 ? 0.6 : -0.4)));
    const zs = zsOf(s);
    const lift = Array.from({ length: cols + 1 }, (_, c) => (level || edges.includes(c) ? 0 : r.range(0.01, 0.03)));
    const at = (c, i) => {
      const y = ys[i];
      const z = zs[c];
      // (At the ridge the two halves lap over each other: their columns stand at different places, and edge to edge a hairline of sky would show.)
      const x = i === ys.length - 1 ? (level ? 0 : -0.006) : Math.max(0, g.xAt(y)) + skinOf;
      let inward = 0;
      if (level === 0) {
        // Between the pairs of poles it hangs in, most of all half way up.
        const span = c < 2 || c > cols - 2 ? 0 : c === 2 || c === cols - 2 ? 0.7 : 1;
        const rest = clamp01(y / low) * clamp01((g.ridge - y) / (g.ridge - high));
        inward = span * (rest * g.leg * 1.5 + (g.sag + g.fold * hang[c]) * [0, 0.3, 1, 0.8, 0][i]);
      }
      const k = 0.87; // the side's slope: how much of the hanging goes in, how much down
      return [s * (x - inward * k), Math.max(0, y + 0.012 - Math.max(0, inward) * (1 - k)) + (i === 0 ? lift[c] : 0), z];
    };
    const col = (c) => (s > 0 ? c : cols - c); // so that it faces outward on either side
    const P = Array.from({ length: rows + 1 }, (_, i) => Array.from({ length: cols + 1 }, (_, c) => at(col(c), i)));
    skin(m, P, colour(false), { back: hemmed(level ? g.hem : g.hem - 1), lining: colour(true), seam: level < 2 ? (c) => edges.includes(c) : null });
    if (level > 0) continue;
    // The seams between its widths, felled flat: a strip of double cloth laid on each.
    for (const c of edges.slice(1, -1)) {
      const line = Array.from({ length: rows + 1 }, (_, i) => at(c, i)).map((p) => [-0.014, 0.014].map((o) => [p[0] + s * 0.009, p[1] + 0.005, p[2] + s * o]));
      skin(m, line, (p, n, b) => scale3(colour(false)(p, n, b, 0), 0.66));
    }
    // Pegs, driven in aslant through the hem at the end of every width.
    for (const c of edges) {
      const p = at(c, 0);
      const z = p[2] + (c === 0 ? 0.02 : c === cols ? -0.02 : 0);
      pole(m, [p[0] - s * 0.012, 0, z], [s * (g.foot - 0.016), 0.12, z], 0, 0.017, 3, () => scale3(hex(look.dark), 1.1), r, { steps: 1, bend: 0, ends: 'far' });
    }
  }
  // A short gable at either end, from the ridge to a hand under the forks.
  if (level < 2 && g.gable) {
    for (const [z, s] of [[z0 + 0.01, -1], [z1 - 0.01, 1]]) {
      const y0 = g.gable;
      const half = g.xAt(y0) + g.leg * 1.1;
      const mid = (y0 + g.ridge) / 2;
      const P = [[half, y0, 0.05, 0.03], ...(level ? [[half * 0.5, mid, 0, 0.02]] : []), [0.02, g.ridge, 0.003, 0]].map(([k, y, up, out]) => [[k * s, y, z], [0, y + up, z + s * out], [-k * s, y, z]]);
      const plain = (inside) => (p, n, b) => colour(inside)(p, n, b, 0); // (cut from one width: no stripe on it)
      skin(m, P, plain(false), { back: hemmed(2), lining: plain(true) });
    }
  }
}

// ---------------------------------------------------------------- the lantern

/**
 * A tin lantern: a stepped foot, four corner posts with a wire cross in each opening, a hipped roof with a vent and a ring to
 * carry it by, a candle stub inside. Its flame is the game's own small candle flame (the family's `flame`), where the old
 * lantern's stood; the lantern itself glows nowhere. `look`: `tin`, `edge` (rubbed bright), `wax`.
 */
export function lanternMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const m = new Mesh();
  const X = w / 2;
  const n1 = noise3(seed + 3);
  const [tin, edge, wax] = [hex(look.tin), hex(look.edge), hex(look.wax)];
  const metal = (k) => (p) => scale3(mix3(tin, edge, clamp01(n1(p[0] * 14, p[1] * 14, p[2] * 14) * 0.5 + 0.12)), k * groundShade(p[1], 0.06, 0.8));
  const [y0, y1, y2] = [0.045, 0.27, 0.355]; // the opening's foot and head, the roof's top
  const e = X * 0.76;
  box(m, [-X, 0, -X], [X, 0.02, X], metal(0.95), level ? ['ny'] : []);
  if (level < 2) box(m, [-X * 0.86, 0.02, -X * 0.86], [X * 0.86, y0, X * 0.86], metal(1), ['ny']);
  const t = level === 0 ? 0.0085 : 0.011;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(m, [sx * e - t, y0, sz * e - t], [sx * e + t, y1, sz * e + t], metal(1.05), level < 2 ? ['ny', 'py'] : ['ny', 'py', sx < 0 ? 'px' : 'nx', sz < 0 ? 'pz' : 'nz']);
  // The roof: its eaves stand out all round.
  const ring = (k, y) => [[-k, y, -k], [k, y, -k], [k, y, k], [-k, y, k]];
  const side = (a, b, c) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const o = [[0, 0.5, -1], [1, 0.5, 0], [0, 0.5, 1], [-1, 0.5, 0]][i]; quadN(m, a[i], a[j], b[j], b[i], o, c); } };
  side(ring(X, y1), ring(X, y1 + 0.012), metal(1.1));
  quadN(m, ...ring(X, y1), [0, -1, 0], metal(0.35));
  side(ring(X, y1 + 0.012), ring(X * 0.36, y2), metal(1));
  quadN(m, ...ring(X * 0.36, y2), [0, 1, 0], metal(0.8));
  if (level < 2) side(ring(X * 0.3, y2), ring(X * 0.3, y2 + 0.022), metal(0.55));
  side(ring(X * 0.42, y2 + 0.022), ring(X * 0.05, y2 + 0.052), metal(1.05));
  if (level === 0) {
    quadN(m, ...ring(X * 0.42, y2 + 0.022), [0, -1, 0], metal(0.3));
    // A cross of wire in every opening, so that nothing falls in: one wire laid over the other.
    for (let i = 0; i < 4; i++) {
      const [ux, uz] = [[1, 0], [0, 1], [1, 0], [0, 1]][i];
      const [ox, oz] = [[0, -e], [e, 0], [0, e], [-e, 0]][i];
      const at = (u, y, o) => [ox * o + ux * u, y, oz * o + uz * u];
      const k = e - t;
      bar(m, at(-k, y0 + 0.004, 0.975), at(k, y1 - 0.004, 0.975), 0.0045, metal(0.9));
      bar(m, at(k, y0 + 0.004, 1.025), at(-k, y1 - 0.004, 1.025), 0.0045, metal(0.9));
    }
  }
  // The candle.
  const sides = [8, 5, 0][level];
  if (sides) {
    skin(m, [ringAt(0.034, y0, sides), ringAt(0.03, 0.142, sides)], (p) => scale3(wax, 0.75 + p[1] * 1.6), { wrap: true });
    fan(m, ringAt(0.03, 0.142, sides), [0, 1, 0], scale3(wax, 1.02));
    if (level === 0) tube(m, [[0, 0.14, 0], [0.003, 0.158, 0]], 0.004, 3, () => hex('#1c1611'));
  }
  // The ring stands up over the roof.
  const [r0, cy] = [0.026, h - 0.026 - 0.005];
  const turns = [10, 6, 4][level];
  const loop = Array.from({ length: turns }, (_, i) => { const q = (i / turns) * Math.PI * 2 + Math.PI / 2; return [Math.cos(q) * r0, cy + Math.sin(q) * r0, 0]; });
  tube(m, loop, 0.005, [4, 3, 3][level], metal(1.1), { closed: true, up: [0, 0, 1] });
  return fill(m, size);
}

// ---------------------------------------------------------------- the banner

/**
 * A banner on its pole: heavy cloth hung by loops from a turned pole with a knob at either end, falling in soft folds to a
 * point, a border along its foot and two bands over it. Plain colours, no badge. `look`: `cloth`, `band`, `wood`.
 */
export function bannerMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [cloth, band, wood] = [hex(look.cloth), hex(look.band), hex(look.wood)];
  const n1 = noise3(seed + 3);
  const K = d / 2; // the knobs' radius is what makes it as deep as it is
  const py = h - K;
  const pr = 0.06;
  const grain = (p) => scale3(wood, 0.95 + 0.16 * n1(p[0] * 2, p[1] * 17, p[2] * 17));
  // The pole with its knobs, turned in one piece.
  const half = [[w / 2, 0.02], [w / 2 - 0.02, K * 0.55], [w / 2 - 0.09, K], [w / 2 - 0.17, K * 0.72], [w / 2 - 0.2, pr * 1.5], [w / 2 - 0.235, pr]];
  const line = level === 0 ? half : level === 1 ? [half[1], half[2], half[5]] : [half[2], half[5]];
  const path = [...line.map(([x, k]) => [-x, k]), ...[...line].reverse().map(([x, k]) => [x, k])];
  tube(m, path.map(([x]) => [x, py, 0]), path.map(([, k]) => k), [10, 6, 4][level], grain, { caps: true });
  // The cloth: gathered a little under the pole, wider folds below, its foot cut to a point.
  const W = g.cloth / 2;
  const top = py - pr - 0.05;
  const cols = [12, 4, 2][level];
  const point = (x) => g.point * Math.abs(x / W) ** 1.05; // how high the foot is here
  const ts = [[0, 0.055, 0.11, 0.2, 0.25, 0.5, 0.75, 1], [0, 0.11, 0.25, 1], [0, 1]][level];
  const phase = r.range(0, 6);
  const P = ts.map((t) => Array.from({ length: cols + 1 }, (_, c) => {
    const x = -W + (2 * W * c) / cols;
    const y = point(x) + (top - point(x)) * t;
    const free = 1 - t;
    const fold = level === 0 ? (0.022 + 0.05 * free) * Math.sin((c / cols) * Math.PI * 2 * g.folds + phase * 0.3 + free * 0.7) + 0.02 * free * Math.sin(c * 2.1 + phase) : 0;
    return [x * (1 - 0.03 * t + 0.02 * free), y + (t === 1 ? -0.018 * Math.abs(Math.sin((c / cols) * Math.PI * g.loops)) : 0), Math.max(-K * 0.52, Math.min(K * 0.52, fold))];
  }));
  const stripes = level === 0 ? [0, 2] : level === 1 ? [0] : [];
  const colour = (dim) => (p, n, b) => { const base = stripes.includes(b) ? band : cloth; const shade = (1 + 0.09 * n1(p[0] * 3, p[1] * 2, 5) + 0.05 * n1(p[0] * 15, p[1] * 15, 9)) * (0.9 + 0.12 * (p[1] / h)); return scale3(base, shade * dim); };
  skin(m, P, colour(1), { hard: level === 0 ? [1, 2, 3] : level === 1 ? [1] : [], back: () => 0, lining: colour(0.72) });
  // The loops it hangs by, over the pole and sewn to its head.
  if (level === 0) {
    for (let k = 0; k <= g.loops; k++) {
      const x = -W * 0.94 + (2 * W * 0.94 * k) / g.loops;
      const n = 7;
      const hw = 0.05;
      const strap = Array.from({ length: n + 1 }, (_, i) => { const q = -Math.PI / 2 + 0.55 + (i / n) * (Math.PI * 2 - 1.1); return [Math.cos(q) * (pr + 0.012), py + Math.sin(q) * (pr + 0.012)]; });
      const S = [[0.006, top + 0.004 - 0.02], ...strap.map(([z, y]) => [z, y]), [-0.006, top + 0.004 - 0.02]];
      skin(m, S.map(([z, y]) => [[x + hw, y, z], [x - hw, y, z]]), (p) => scale3(cloth, 0.92), { back: () => 0, lining: (p) => scale3(cloth, 0.6) });
    }
  }
  return fill(m, size);
}

// ---------------------------------------------------------------- the awning

/**
 * A camp awning against a wall (the wall is at −x): two brackets of poles, each an upright, an arm and a strut lashed together,
 * a batten along the wall and a rail along the front, canvas over them with a scalloped edge hanging down. Settings `g`:
 * `brackets` [z, …], `drop` (how far the edge hangs), `front` (the rail's height). `look`: `cloth`, `stripe`, `wood`, `dark`, `rope`.
 */
export function leanToMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const X = w / 2;
  const Z = d / 2;
  const wood = woodColours(seed, hex(look.wood), hex(look.dark), 0.12);
  const ropeC = () => hex(look.rope);
  const [cloth, stripe] = [hex(look.cloth), hex(look.stripe ?? look.cloth)];
  const n1 = noise3(seed + 17);
  const sides = [6, 3, 3][level];
  const k = 0.026;
  const steps = 1;
  const wall = -X + k + 0.012;
  const front = X - k - 0.02;
  const [yb, yf] = [h - k - 0.022, g.front];
  const opt = { steps, bend: 0, ends: level === 0 };
  for (const z of g.brackets) {
    pole(m, [wall, 0, z], [wall, yb - 0.02, z], k, k * 0.9, sides, (p) => wood(p, 0.35), r, opt);
    pole(m, [wall - 0.005, yf - 0.05, z + k * 1.5], [front, yf - 0.05, z + k * 1.5], k * 0.95, k * 0.85, sides, (p) => wood(p, 0.2), r, opt);
    pole(m, [wall + 0.005, 0.14, z - k * 1.4], [front * 0.62, yf - 0.055, z - k * 1.4], k * 0.85, k * 0.8, sides, (p) => wood(p, 0.5), r, opt);
    if (level === 0) {
      winding(m, [wall, yf - 0.05, z], [0, 1, 0], k * 1.35, 0.07, ropeC, 6);
      winding(m, [front * 0.6, yf - 0.06, z + k * 1.4], [1, 0, 0], k * 1.3, 0.06, ropeC, 6);
    }
  }
  pole(m, [wall, yb, -Z + 0.004], [wall, yb, Z - 0.004], k, k * 0.95, sides, (p) => wood(p, 0.3), r, opt);
  pole(m, [front, yf, -Z + 0.004], [front, yf, Z - 0.004], k, k * 0.92, sides, (p) => wood(p, 0.25), r, opt);
  // The canvas, from the wall over the front rail and down in scallops.
  const cols = [12, 2, 1][level];
  const strip = [2, 1, 1][level];
  const colour = (dim) => (p, n, b, c) => scale3(Math.floor(c / strip) % 2 ? stripe : cloth, dim * (0.95 + 0.1 * n1(p[0] * 3, p[1] * 3, p[2] * 3) + 0.05 * n1(p[0] * 13, p[1] * 13, p[2] * 13)) * (0.88 + 0.14 * p[1]));
  const z = (c) => Z - 0.012 - ((d - 0.024) * c) / cols;
  const over = k + 0.006;
  const slope = level === 0 ? [0, 0.34, 0.7, 1] : [0, 1];
  const rows = [
    ...(level < 2 ? [Array.from({ length: cols + 1 }, (_, c) => [X - 0.001, yf - g.drop * (level === 0 ? (c % 2 ? 1 : 0.62) : 0.85), z(c)])] : []),
    ...[...slope].reverse().map((t) => Array.from({ length: cols + 1 }, (_, c) => {
      const between = level === 0 ? Math.abs(Math.sin((c / cols) * Math.PI)) * Math.sin(Math.PI * t) * 0.035 + (c % 2 ? 0.008 * Math.sin(Math.PI * t) : 0) : 0;
      return [-X + 0.002 + (X - 0.004 - (-X + 0.002)) * t, h - 0.001 + (yf + over - (h - 0.001)) * t - between, z(c)];
    })),
  ];
  skin(m, rows, colour(1), { hard: level < 2 ? [1] : [], seam: strip > 1 || level === 1 ? (c) => c % strip === 0 : null, back: () => 0, lining: colour(0.55) });
  return fill(m, size);
}

// ---------------------------------------------------------------- the stump and the log

/** Bark: ridges run along the wood, `c` counts them round it; moss where `look.moss` says, on the side the sun doesn't reach (−z) and near the ground. */
function barkColours(seed, look, reach = 0.3) {
  const [bark, crack] = [hex(look.bark), hex(look.crack)];
  const moss = look.moss ? hex(look.moss) : null;
  const n1 = noise3(seed + 3);
  const n2 = noise3(seed + 19);
  return (p, n, c) => {
    const base = mix3(bark, crack, clamp01((c % 2 ? 0.45 : 0.12) + 0.4 * n1(p[0] * 9, p[1] * 5, p[2] * 9)));
    const green = moss ? clamp01((look.mossy ?? 0.6) * (0.35 + 0.75 * Math.max(0, n?.[1] ?? 0) - 0.4 * (n?.[2] ?? 0)) + 0.95 * n2(p[0] * 4, p[1] * 4, p[2] * 4) - 0.1) * 0.85 : 0;
    return scale3(moss ? mix3(base, moss, green) : base, groundShade(p[1], reach, 0.68));
  };
}

/** The dark scars across a birch's bark: `n` thin marks, each within one facet of the skin `P` (its rows along the wood, its columns round it), `half` as high. */
function scars(m, P, n, r, colour, half = 0.005) {
  const cols = P[0].length;
  const mid = (ring) => [0, 1, 2].map((j) => ring.reduce((s, p) => s + p[j], 0) / cols);
  for (let k = 0; k < n; k++) {
    const b = Math.min(P.length - 2, Math.floor(r.range(0, P.length - 1)));
    const c = Math.floor(r.range(0, cols));
    const [A, B, C, D] = [P[b][c], P[b + 1][c], P[b + 1][(c + 1) % cols], P[b][(c + 1) % cols]];
    const long = len(sub(B, A));
    const [u0, u1, v] = [r.range(0.02, 0.3), r.range(0.6, 0.98), r.range(0.08, 0.92)];
    const o = mid(P[b]);
    const n0 = norm(cross(sub(D, A), sub(B, A)));
    const facet = lerp3(lerp3(A, D, 0.5), lerp3(B, C, 0.5), 0.5);
    const out = scale3(n0, (facet[0] - o[0]) * n0[0] + (facet[1] - o[1]) * n0[1] + (facet[2] - o[2]) * n0[2] < 0 ? -1 : 1);
    const at = (u, w) => { const q = lerp3(lerp3(A, D, u), lerp3(B, C, u), w); return [0, 1, 2].map((j) => q[j] + out[j] * 0.004); };
    const dv = (half * r.range(0.7, 1.5)) / long;
    quadN(m, at(u0, v), at((u0 + u1) / 2, v - dv), at(u1, v), at((u0 + u1) / 2, v + dv), out, colour);
  }
}

/** A flat patch that faces exactly `n`, whatever its corners do (a sawn face isn't quite level): no edges and no cracks between two of them. */
function patch(m, points, n, colour) {
  const c = typeof colour === 'function' ? colour : () => colour;
  const [a, b, d] = points;
  const turned = norm(cross(sub(b, a), sub(d, a))).reduce((s, x, j) => s + x * n[j], 0) < 0;
  const ids = (turned ? [...points].reverse() : points).map((p) => m.vertex(p, n, [0, 0], c(p)));
  for (let i = 1; i + 1 < ids.length; i++) m.tri(ids[0], ids[i], ids[i + 1]);
}

/** A sawn face: `rim` its outline round `mid`, bark at the edge, then the paler sapwood and the darker heart in two rings. */
function sawn(m, rim, mid, n, look, { rings = [0.93, 0.45], tone = 1 } = {}) {
  bare(m, () => sawnFace(m, rim, mid, n, look, rings, tone)); // (no plank's grain runs over it)
}
function sawnFace(m, rim, mid, n, look, rings, tone) {
  const [pale, heart, crack] = [hex(look.cut), hex(look.heart), hex(look.crack)];
  const at = (k) => rim.map((p) => [0, 1, 2].map((j) => mid[j] + (p[j] - mid[j]) * k));
  const loops = [rim, ...rings.map(at)];
  const N = rim.length;
  for (let q = 0; q + 1 < loops.length; q++) {
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      const c = q === 0 ? scale3(crack, 0.9) : (p) => scale3(mix3(heart, pale, clamp01(Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) / Math.hypot(rim[i][0] - mid[0], rim[i][1] - mid[1], rim[i][2] - mid[2]))), tone);
      patch(m, [loops[q][i], loops[q][j], loops[q + 1][j], loops[q + 1][i]], n, c);
    }
  }
  const last = loops[loops.length - 1];
  for (let i = 0; i < N; i++) patch(m, [last[i], last[(i + 1) % N], mid], n, (p) => scale3(mix3(heart, pale, p === mid ? 0 : rings.length ? rings[rings.length - 1] : 1), tone));
}

/**
 * The stump of a felled tree: roots that spread at its foot, ridged bark, a sawn face with its rings a little aslant, and
 * the splinters that stood when the trunk went over. Settings `g`: `roots`, `cut` (how high it was sawn), `sides`.
 * `look`: `bark`, `crack`, `cut`, `heart`, `moss`, `mossy` 0–1.
 */
export function stumpMesh(seed, size, g, look, level) {
  const [w, h] = size;
  const r = rng(seed);
  const m = new Mesh();
  const R = w / 2;
  const sides = [g.sides, 6, 5][level];
  const col = barkColours(seed, look);
  const turnBy = r.range(0, 6);
  const toe = (a) => Math.max(0, Math.cos(a * g.roots + turnBy)) ** 1.6;
  const slant = (a) => 0.022 * Math.cos(a - 1.1);
  const prof = level === 0 ? [[0.87, 0, 1], [0.78, 0.075, 0.7], [0.7, 0.24, 0.16], [0.62, g.cut, 0]] : level === 1 ? [[0.95, 0, 0], [0.71, 0.27, 0], [0.62, g.cut, 0]] : [[0.93, 0, 0], [0.63, g.cut, 0]];
  const wob = Array.from({ length: sides }, () => r.range(0.97, 1.03));
  const P = prof.map(([k, y, spread], q) => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    const ridge = level === 0 ? (i % 2 ? 0.94 : 1.03) * wob[i] : 1;
    const rad = R * (k * ridge + 0.2 * spread * toe(a));
    return [Math.cos(a) * rad, y + (q === prof.length - 1 && level === 0 ? slant(a) : 0), Math.sin(a) * rad];
  }));
  skin(m, P, (p, n, b, c) => col(p, n, c), { wrap: true, lay: (row, c) => [prof[row][1], (c / sides) * 2 * Math.PI * R * 0.75] });
  if (look.scars && level === 0) scars(m, P.slice(1), 12, r, hex(look.crack), 0.006);
  const top = P[P.length - 1];
  const mid = [0, g.cut + 0.004, 0];
  sawn(m, top, mid, [0, 1, 0], look, { rings: level === 0 ? [0.88] : [] });
  // The hinge the saw left: splinters along one side, the tallest as high as the piece.
  const count = level === 0 ? 5 : level === 1 ? 2 : 1;
  const [pale, heart] = [hex(look.cut), hex(look.heart)];
  for (let k = 0; k < count; k++) {
    const a = 3.6 + (k - (count - 1) / 2) * 0.36;
    const rad = R * 0.5;
    const tall = k === Math.floor(count / 2) ? h : g.cut + (h - g.cut) * r.range(0.3, 0.75);
    const half = level === 0 ? r.range(0.018, 0.03) : 0.04;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const base = (u, v) => [c * (rad + v) - s * u, g.cut - 0.012, s * (rad + v) + c * u];
    const tip = [c * (rad + 0.004), tall, s * (rad + 0.004)];
    // (Three sides: bark on the outer one, torn wood on the two that meet inside.)
    const B = [base(half, 0.026), base(-half, 0.026), base(0, -0.022)];
    for (let e = 0; e < 3; e++) along(m, [0, 1, 0], () => { const [p, q] = [B[e], B[(e + 1) % 3]]; const o = [(p[0] + q[0]) / 2 - c * (rad + 0.006), 0.05, (p[2] + q[2]) / 2 - s * (rad + 0.006)]; triN(m, p, q, tip, o, (v) => (e === 0 ? col(v, null, 1) : mix3(heart, pale, clamp01(0.35 + (v[1] - g.cut) * 4)))); });
  }
  return fill(m, size);
}

/**
 * A felled log lying along z, a little flattened where it rests: ridged bark, both ends sawn, the stubs of its lopped
 * branches; the tallest stub gives the piece its height. Settings `g`: `sides`, `thick` (the trunk's height), `stubs`
 * [[z, angle from straight up towards +x, length, radius], …]. `look`: as for the stump.
 */
export function logMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const col = barkColours(seed, look, 0.2);
  const sides = [g.sides, 6, 5][level];
  const zs = level === 0 ? [-0.5, -0.36, -0.18, 0.02, 0.2, 0.37, 0.5] : level === 1 ? [-0.5, 0, 0.5] : [-0.5, 0.5];
  const ry = g.thick / 2;
  const rx = w / 2 - 0.012;
  const wob = Array.from({ length: sides }, () => r.range(0.975, 1.02));
  const swell = zs.map((z) => (level === 2 ? 0.97 : 0.86 + 0.14 * Math.min(1, Math.abs(z) * 2) + (level === 0 && Math.abs(z) < 0.5 ? r.jitter(0.015) : 0)));
  // Rings from one end to the other: with their corners this way round the skin faces out.
  const P = zs.map((z, q) => Array.from({ length: sides }, (_, i) => {
    const a = (-i / sides) * Math.PI * 2;
    const k = swell[q] * (level === 0 ? (i % 2 ? 0.955 : 1.01) * wob[i] : 1);
    return [Math.cos(a) * rx * k, Math.max(0, ry + Math.sin(a) * ry * k * (Math.sin(a) < -0.7 ? 1.02 : 1)), z * d];
  }));
  skin(m, P, (p, n, b, c) => col(p, n, c), { wrap: true, lay: (row, c) => [zs[row] * d, (c / sides) * 2 * Math.PI * ry] });
  if (look.scars && level === 0) scars(m, P, 34, r, hex(look.crack));
  for (const [q, s] of [[0, -1], [zs.length - 1, 1]]) sawn(m, P[q], [r.jitter(0.02), ry * 1.03, zs[q] * d], [0, 0, s], look, { rings: level === 0 ? [0.92, 0.46] : level === 1 ? [0.92] : [] });
  for (const [z, tilt, long, rad] of level === 2 ? g.stubs.slice(0, 1) : g.stubs) {
    const [s, c] = [Math.sin(tilt), Math.cos(tilt)];
    const from = [s * rx * 0.62, ry + c * ry * 0.62, z];
    const to = [s * rx * 0.62 + s * long, ry + c * ry * 0.62 + c * long, z + 0.02];
    const n = level === 0 ? 6 : 3;
    const path = level === 0 ? [from, lerp3(from, to, 0.45), to] : [from, to];
    tube(m, path, level === 0 ? [rad * 1.45, rad * 1.05, rad] : [rad * 1.3, rad], n, (p, q) => col(p, q, 0));
    const dir = norm(sub(to, from));
    const u = norm(cross(dir, [0, 0, 1]));
    const v = cross(u, dir);
    const rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [0, 1, 2].map((j) => to[j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * rad * 0.99); });
    sawn(m, rim, to, dir, look, { rings: level === 0 ? [0.8] : [], tone: 0.92 });
  }
  return fill(m, size);
}

// ---------------------------------------------------------------- the long tent

/**
 * Felled logs stacked along z, three on the ground and two on them: each as a `logMesh`, both ends sawn, a lopped stub on some. `g.logs`: [[x, y, half
 * across, half high, z0, z1], …]; `g.stubs`: [[log, z, angle from straight up towards +x, how far it stands out, radius], …]; `g.boxes`. `look`: as for a log.
 */
export function logStackMesh(seed, size, g, look, level) {
  const r = rng(seed);
  const m = new Mesh();
  const sides = [g.sides, 8, 6][level];
  const col = barkColours(seed, look, 0.35);
  g.logs.forEach(([x, y, rx, ry, z0, z1], k) => {
    const n = level === 0 ? 3 : 1;
    const zs = Array.from({ length: n + 1 }, (_, i) => z0 + ((z1 - z0) * i) / n);
    const wob = Array.from({ length: sides }, () => r.range(0.98, 1.015));
    const turn = level === 0 ? r.range(0, 1) : 0.5;
    const tone = r.range(0.86, 1.1);
    const P = zs.map((z, q) => { const swell = level === 0 && q > 0 && q < n ? r.range(0.98, 1) : 1; return Array.from({ length: sides }, (_, i) => { const a = (-(i + turn) / sides) * Math.PI * 2; const u = (level === 0 ? wob[i] * swell : 1.03) ; return [x + Math.cos(a) * rx * u, Math.max(0, y + Math.sin(a) * ry * u), z]; }); });
    skin(m, P, (p, q, b, c) => scale3(col(p, q, c), tone), { wrap: true, lay: (row, c) => [zs[row], (c / sides) * 2 * Math.PI * ry + k] });
    if (look.scars && level === 0) scars(m, P, 9, r, hex(look.crack));
    for (const [q, s] of [[0, -1], [n, 1]]) sawn(m, P[q], [x + r.jitter(0.02), y, zs[q]], [0, 0, s], look, { rings: level === 0 ? [0.92, 0.45] : level === 1 ? [0.9] : [], tone: r.range(0.92, 1.06) });
  });
  if (level < 2) for (const [k, z, tilt, out, rad] of g.stubs) {
    const [x, y, rx, ry] = g.logs[k];
    const [s, c] = [Math.sin(tilt), Math.cos(tilt)];
    const from = [x + s * rx * 0.8, y + c * ry * 0.8, z];
    const to = [x + s * (rx + out), y + c * (ry + out), z + 0.015];
    const n = level === 0 ? 6 : 3;
    tube(m, [from, to], [rad * 1.35, rad], n, (p, q) => col(p, q, 0));
    const dir = norm(sub(to, from));
    const u = norm(cross(dir, [0, 0, 1]));
    const v = cross(u, dir);
    sawn(m, Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [0, 1, 2].map((j) => to[j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * rad * 0.99); }), to, dir, look, { rings: [], tone: 0.92 });
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/**
 * A ridge tent pitched for a while: canvas sewn in widths over a ridge between two poles, steep below and sagging above, low
 * walls, one end laced shut, at the other (+z) one flap closed and one tied back with the dark behind it; ropes to pegs fore
 * and aft and at the four corners. Settings `g`: `half` [[x, y], …], its section from the ground to the ridge in metres;
 * `long`, half its canvas's length; `give` how much of the usual sag; `thick` the cloth, in metres; `door` [how far the open flap
 * is tied back at the foot, at which height the doorway closes, how far the shut flap laps over the middle, how far both stand
 * inside the canvas's end]; `corner` and `fore`, where the ropes start and end; `hem`; `boxes`. `look`: `cloth`, `trim`, `wood`, `dark`,
 * `rope`, `grime`.
 */
export function longTentMesh(seed, size, g, look, level) {
  const [, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const wood = woodColours(seed, hex(look.wood), hex(look.dark), 0.25);
  const ropeC = (p) => scale3(hex(look.rope), groundShade(p[1], 0.3, 0.75));
  const [cloth, trim] = [hex(look.cloth), hex(look.trim)];
  const n1 = noise3(seed + 31);
  const n2 = noise3(seed + 47);
  const L = g.long;
  const top = g.half[g.half.length - 1][1];
  const shade = (k, base = cloth) => (p) => {
    const t = clamp01(p[1] / top);
    const blot = 1 + 0.11 * n1(p[0] * 2.1, p[1] * 2.1, p[2] * 2.1) + 0.05 * n2(p[0] * 9, p[1] * 9, p[2] * 9);
    return scale3(mix3(base, [0.09, 0.065, 0.04], clamp01((look.grime ?? 0.35) * (1.2 - t * 3)) * 0.75), blot * k * (0.9 + 0.16 * t));
  };
  const half = level === 0 ? g.half : level === 1 ? [g.half[0], g.half[1], g.half[3], g.half[g.half.length - 1]] : [g.half[0], g.half[1], g.half[g.half.length - 1]];
  const cols = [8, 2, 1][level];
  const give = g.give ?? 1;
  // The roof and walls, each side a sheet of its own from the hem to the ridge.
  for (const s of [-1, 1]) {
    const hang = Array.from({ length: cols + 1 }, () => (level ? 0 : r.jitter(1)));
    const at = (c, i) => {
      const [x, y] = half[i];
      const z = -L + (2 * L * c) / cols;
      const span = Math.sin((Math.PI * c) / cols); // between its two poles the ridge gives, and the sides hang in
      const free = level === 0 && i > 0 && i < half.length - 1 ? 1 : 0;
      const dip = level === 0 ? give * (i === half.length - 1 ? 0.028 * span : i === 0 ? 0 : 0.02 * span) : 0;
      return [s * Math.max(0, x - free * give * (0.022 * span + 0.011 * hang[c] * (c % (cols / 4) ? 1 : 0.2))), y - dip, z];
    };
    const col = (c) => (s > 0 ? c : cols - c);
    const P = half.map((_, i) => Array.from({ length: cols + 1 }, (__, c) => at(col(c), i)));
    skin(m, P, (p, n, b) => (level === 0 && b === 0 ? shade(0.94)(p) : shade(1)(p)), { hard: [1], back: hemmed(g.hem, g.thick), lining: shade(0.42) });
    if (level > 0) continue;
    // The seams between its widths, and the eaves' band where the wall is sewn on.
    for (const c of [2, 6]) skin(m, half.map((_, i) => { const p = at(c, i); return [-0.013, 0.013].map((o) => [p[0] + s * 0.013, p[1] + 0.012, p[2] + s * o]); }), shade(0.68), { back: () => 0.017 });
    skin(m, [0, 1].map((q) => Array.from({ length: cols + 1 }, (_, c) => { const p = at(col(c), 1); return [p[0] + s * (q ? 0.018 : 0.026), p[1] + (q ? 0.024 : -0.045), p[2]]; })), shade(0.82, trim), { back: () => 0.02 });
  }
  // Its ends. Each is a sheet between the slopes: rows at the section's heights, columns across.
  const across = (i, k, z, bulge = 0) => { const [x, y] = half[i]; return [x * k, y, z + bulge * (1 - Math.abs(k)) * (i === 0 || i === half.length - 1 ? 0.3 : 1)]; };
  const ks = level === 0 ? [-1, -0.5, 0, 0.5, 1] : [-1, 1];
  // (Counter-clockwise from above: the far end runs from −x to +x, the near one back.)
  const shut = half.map((_, i) => ks.map((k) => across(i, k, -L + 0.008, level ? 0 : -0.02 * (Math.abs(k) === 0.5 ? 1.4 : 1))));
  skin(m, shut, shade(0.9), { back: hemmed(g.hem, g.thick), lining: shade(0.36), seam: level === 0 ? (c) => c === 2 : null });
  const [tied, close, lap = 0.05, back = 0.008] = g.door;
  const widest = half[0][0];
  const xIn = (y, k) => { let i = 0; while (i + 2 < half.length && half[i + 1][1] < y) i++; const [a, b] = [half[i], half[i + 1]]; const t = clamp01((y - a[1]) / (b[1] - a[1])); return (a[0] + (b[0] - a[0]) * t) * k; };
  if (level < 2) {
    const ys = half.map(([, y]) => y);
    // The closed flap, on the −x side, laps a hand over the middle; the open one hangs back in a fold towards +x.
    const flap = (from, to, bulge) => ys.map((y) => from.map((_, j) => { const q = j / (from.length - 1); const x0 = xIn(y, 1) * -1; const x1 = to(y); return [x0 + (x1 - x0) * (1 - q), y, L - back + bulge * Math.sin(q * Math.PI) + (level ? 0 : 0.008 * (j % 2))]; }));
    skin(m, flap(level === 0 ? [0, 1, 2, 3] : [0, 1], (y) => lap * clamp01((top - y) / 0.5), level ? 0 : 0.014), shade(0.92), { back: hemmed(g.hem, g.thick), lining: shade(0.36) });
    const open = (y) => (y >= close ? 0 : tied * ((close - y) / (close - ys[0])) ** 0.8);
    const right = ys.map((y) => { const x1 = xIn(y, 1); const x0 = Math.min(x1, open(y)); return (level === 0 ? [0, 0.3, 0.6, 1] : [0, 1]).map((q, j) => [x1 + (x0 - x1) * q, y, L - back + (level ? 0 : (j === 2 ? 0.02 : 0.008 * (j % 2)) * clamp01((close + 0.3 - y) / 0.6))]); });
    skin(m, right, shade(0.9), { back: hemmed(g.hem, g.thick), lining: shade(0.36) });
    // The groundsheet, seen through the doorway.
    quadN(m, [-widest + 0.02, 0.018, -L + 0.02], [widest - 0.02, 0.018, -L + 0.02], [widest - 0.02, 0.018, L - 0.03], [-widest + 0.02, 0.018, L - 0.03], [0, 1, 0], (p) => scale3(trim, 0.5 + 0.12 * n1(p[0] * 3, 1, p[2] * 3)));
    // (Its underside, a finger lower and still inside the collision boxes, so that a round goes through it as through cloth.)
    quadN(m, [-widest + 0.02, 0.008, -L + 0.02], [widest - 0.02, 0.008, -L + 0.02], [widest - 0.02, 0.008, L - 0.03], [-widest + 0.02, 0.008, L - 0.03], [0, -1, 0], scale3(trim, 0.4));
  } else skin(m, half.map((_, i) => ks.map((k) => across(i, -k, L - 0.008))), shade(0.7), { back: () => 0, lining: shade(0.36) });
  // Poles and ropes.
  const sides = [6, 4, 3][level];
  for (const s of [-1, 1]) {
    const z = s * (L + 0.026);
    pole(m, [0, 0, z], [0, h, z], 0.027, 0.023, sides, (p) => wood(p, 0.3), r, { steps: 1, bend: 0, ends: level === 0 });
    const [y0, z1, y1] = g.fore;
    tube(m, [[0, y0, z + s * 0.012], [0, y1, s * z1]], 0.0095, 3, ropeC);
    pole(m, [0, 0, s * (d / 2 - 0.035)], [0, 0.15, s * (d / 2 - 0.001)], 0.013, 0.017, level === 0 ? 4 : 3, (p) => scale3(hex(look.dark), 1.1), r, { steps: 1, bend: 0, ends: false });
    if (level === 2) continue;
    if (level === 0) tube(m, [[-0.03, y0 + 0.012, z], [0.03, y0 + 0.012, z]], 0.034, 6, ropeC, { caps: true });
    const [cx, cy, ex, ey] = g.corner;
    for (const q of [-1, 1]) {
      tube(m, [[q * cx, cy, s * (L - 0.06)], [q * ex, ey, s * (L - 0.012)]], 0.0085, 3, ropeC);
      pole(m, [q * (size[0] / 2 - 0.035), 0, s * (L - 0.012)], [q * (size[0] / 2 - 0.001), 0.135, s * (L - 0.012)], 0.012, 0.015, 3, (p) => scale3(hex(look.dark), 1.1), r, { steps: 1, bend: 0, ends: false });
    }
  }
  // (From afar the corner pegs are gone, and with them what makes the piece as wide as it is.)
  return Object.assign(fill(m, level === 2 ? [2 * widest, h, d] : size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- the hand cart

/**
 * A broad farm wheel on side `s` (-1, 1) of a cart, on an axle along x at height `cy`, `cz` along, `half` to the end of its nave: an iron tyre 2 `tyre` wide,
 * felloes `felloe` deep, `spokes` (the first at `turn`, `stout` times as broad in the wheel's plane). `near`: in full, else for the middle distance.
 */
export function farmWheel(m, s, g, { timber, metal, r }, near) {
  const { cy, cz, half, tyre } = g;
  const seg = near ? 16 : 9;
  const stout = g.stout ?? 1; // (how much broader its spokes are in the wheel's plane)
  const xw = half - 0.045 - tyre;
  const [ro, ri] = [cy, cy - (g.felloe ?? 0.18)];
  const round = (x, rad, n = seg, phase = 0) => Array.from({ length: n }, (_, i) => { const a = phase + (i / n) * Math.PI * 2; return [x, cy + Math.sin(a) * rad, cz + Math.cos(a) * rad]; });
  const x = s * xw;
  const fell = Array.from({ length: seg }, () => r.range(0.15, 0.6));
  // The tyre with its edge, the felloes' two faces and their inner side: rings along the axle, so that the skin faces out.
  const [i0, i1] = [x - s * tyre, x + s * tyre]; // the wheel's inner and outer face
  const list = near ? [[i0, ri], [i0, ro], [i1, ro], [i1, ro - 0.02], [i1, ri], [i0, ri]] : [[i0, ri], [i0, ro], [i1, ro], [i1, ri], [i0, ri]];
  const rings = (s > 0 ? list : [...list].reverse()).map(([q, rad]) => round(q, rad));
  const band = (b) => (s > 0 ? b : rings.length - 2 - b);
  skin(m, rings, (p, n, b, c) => (band(b) === 1 || (near && band(b) === 2) ? metal(band(b) === 1 ? 0.85 : 1.1)(p) : timber(fell[(Math.floor(c / 2) * 2) % seg], band(b) === rings.length - 2 ? 0.6 : 1)(p)), { wrap: true, hard: rings.map((_, i) => i) });
  // The nave, turned, with a cap.
  const nave = near ? [[xw - tyre - 0.05, 0.1], [xw - tyre * 0.7, 0.145], [half - 0.09, 0.135], [half, 0.08]] : [[xw - tyre, 0.12], [half, 0.085]];
  const hubSides = near ? 8 : 5;
  const line = s > 0 ? nave : [...nave].reverse();
  skin(m, line.map(([q, rad]) => round(s * q, rad, hubSides)), (p, n, b) => (near && (s > 0 ? b === 2 : b === 0) ? metal(1.05)(p) : timber(0.5)(p)), { wrap: true, hard: near ? [2] : [] });
  fan(m, round(s * half, near ? 0.08 : 0.085, hubSides), [s, 0, 0], near ? metal(0.8) : timber(0.6, 0.7));
  const spokes = near ? g.spokes : Math.ceil(g.spokes / 2);
  for (let k = 0; k < spokes; k++) {
    const a = (k / spokes) * Math.PI * 2 + (g.turn ?? 0.2);
    const dir = [0, Math.sin(a), Math.cos(a)];
    const from = [x, cy + dir[1] * 0.1, cz + dir[2] * 0.1];
    const to = [x + s * 0.012, cy + dir[1] * (ri + 0.02), cz + dir[2] * (ri + 0.02)];
    tube(m, [from, to], [[0.03 * stout, 0.062], [0.024 * stout, 0.048]], near ? 4 : 3, timber(0.2, 0.95), { up: [1, 0, 0], phase: Math.PI / 4 });
  }
}

/**
 * A two-wheeled cart of planks on two long shafts whose ends are its handles (towards −z), stood on its two legs: a bed with
 * low sides, stakes at the corners and halfway, a rail round three sides, broad farm wheels with iron tyres. Settings `g`:
 * `wheel` [height of the axle, z, half the axle's length, half the tyre's width], `felloe` how far its rim of planks reaches in,
 * `spokes`, `turn` the first one's angle, `stout` how much broader they are; `beam` how far the axle's timber reaches down; `bar`
 * [from, to, z] a bar between the shafts under the front end; `boxes`. `look`: `wood`, `dark`,
 * `iron`, `rust` 0–1, `paint` (the sides, if they were ever painted).
 */
export function handCartMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const [wood, dark, iron] = [look.wood, look.dark, look.iron].map(hex);
  const paint = look.paint ? hex(look.paint) : null;
  const n1 = noise3(seed + 3);
  const n2 = noise3(seed + 23);
  const D = d / 2;
  const timber = (t, k = 1) => (p) => scale3(mix3(wood, dark, clamp01(t + 0.3 * n1(p[0] * 8, p[1] * 8, p[2] * 5))), k * groundShade(p[1], 0.35, 0.7));
  const sided = (t, k = 1) => (p) => { const bare = timber(t, k)(p); return paint ? mix3(scale3(paint, k * 0.95), bare, clamp01(0.35 + 1.5 * n2(p[0] * 4, p[1] * 7, p[2] * 4))) : bare; };
  const metal = (k = 1) => (p) => scale3(mix3(iron, [0.17, 0.065, 0.025], clamp01(look.rust * (0.55 + 0.9 * n2(p[0] * 9, p[1] * 9, p[2] * 9)))), k * groundShade(p[1], 0.3, 0.72));
  const near = level === 0;
  // The shafts run the whole length under the bed and thin out into handles; legs at the front, a bar across.
  const sx = 0.7;
  for (const s of [-1, 1]) {
    // (Four-sided, set square: a beam.)
    const run = [[-D, 0.66, 0.026], [-D + 0.34, 0.665, 0.042], [-1.42, 0.69, 0.084], [1.95, 0.595, 0.088]];
    if (near) tube(m, run.map(([z, y]) => [s * sx, y, z]), run.map(([, , k]) => k * Math.SQRT2), 4, timber(0.45), { caps: true, phase: Math.PI / 4, flat: true });
    else bar(m, [s * sx, 0.67, -D], [s * sx, 0.6, level === 1 ? 1.95 : -0.9], 0.16, timber(0.45), { ends: level === 1 });
    if (level < 2) along(m, [0, 1, 0], () => box(m, [s * 0.74 - 0.055, 0, -1.475], [s * 0.74 + 0.055, 0.7, -1.365], timber(0.55), level ? ['ny', 'py'] : ['py']));
    else quadN(m, [s * 0.74 - 0.055, 0, -1.42], [s * 0.74 + 0.055, 0, -1.42], [s * 0.74 + 0.055, 0.7, -1.42], [s * 0.74 - 0.055, 0.7, -1.42], [0, 0, -1], timber(0.55));
  }
  if (level < 2) box(m, [-0.79, 0.655, -1.46], [0.79, 0.745, -1.38], timber(0.4), near ? [] : ['ny']);
  // (A bar let into both under the front end of the bed.)
  if (level < 2 && g.bar) box(m, [-sx + 0.03, g.bar[0], g.bar[2] - 0.045], [sx - 0.03, g.bar[1], g.bar[2] + 0.045], timber(0.55), ['nx', 'px']);
  // The bed: cross-bearers, planks lengthwise, low sides.
  const [zb, zf, X] = [-0.985, D - 0.012, 0.955];
  const [cy, cz, half, tyre] = g.wheel;
  if (level === 2) {
    // From afar: a box, a rail round it, two discs.
    box(m, [-X, 0.76, zb], [X, 1.0, zf], (p, n) => (n[1] > 0.5 ? timber(0.35)(p) : sided(0.35, 0.95)(p)));
    for (const s of [-1, 1]) {
      for (const z of [zb + 0.035, zf - 0.04]) for (const f of [-1, 1]) quadN(m, [s * (X - 0.03), 1, z - 0.045], [s * (X - 0.03), 1, z + 0.045], [s * (X - 0.03), h, z + 0.045], [s * (X - 0.03), h, z - 0.045], [f, 0, 0], timber(0.35));
      for (const f of [-1, 1]) quadN(m, [s * (X - 0.035), 1.32, zb], [s * (X - 0.035), 1.32, zf], [s * (X - 0.035), 1.39, zf], [s * (X - 0.035), 1.39, zb], [f, 0, 0], timber(0.25));
      const at = (x, k) => { const a = (k / 8) * Math.PI * 2; return [x, cy + Math.sin(a) * cy, cz + Math.cos(a) * cy]; };
      const [x0, x1] = [s * (half - 0.045 - 2 * tyre), s * (half - 0.045)];
      for (let k = 0; k < 8; k++) quadN(m, at(x0, k), at(x1, k), at(x1, k + 1), at(x0, k + 1), [0, Math.sin(((k + 0.5) / 8) * Math.PI * 2), Math.cos(((k + 0.5) / 8) * Math.PI * 2)], metal(0.9));
      for (const [x, f] of [[x1, s], [x0, -s]]) fan(m, Array.from({ length: 8 }, (_, k) => at(x, k)), [f, 0, 0], (p, n, mid) => timber(0.45, mid ? 0.45 : 0.85)(p));
    }
    return Object.assign(fill(m, [2 * (half - 0.045), h, d]), { boxes: g.boxes });
  }
  if (near) for (const z of [-0.8, 0.96, 1.85]) box(m, [-X + 0.03, 0.8, z - 0.045], [X - 0.03, 0.92, z + 0.045], timber(0.6), ['py']);
  const planks = near ? 7 : 1;
  for (let i = 0; i < planks; i++) along(m, [0, 0, 1], () => {
    const [a, b] = [i, i + 1].map((k) => -X + (2 * X * k) / planks);
    const gap = near ? 0.005 : 0.012;
    const [e0, e1] = near ? [r.range(0.012, 0.028), r.range(0.012, 0.026)] : [0.012, 0.012]; // (their ends a little behind the side boards', and those behind the stakes': no two faces in one plane)
    box(m, [a + gap, 0.92, zb + e0], [b - gap, 0.96, zf - e1], timber(r.range(0.05, 0.6)), near ? ['ny', 'nx', 'px'] : []);
  });
  if (near) quadN(m, [-X, 0.915, zb + 0.02], [X, 0.915, zb + 0.02], [X, 0.915, zf - 0.02], [-X, 0.915, zf - 0.02], [0, -1, 0], timber(0.6, 0.6));
  if (near) quadN(m, [-X + 0.02, 0.923, zb + 0.03], [X - 0.02, 0.923, zb + 0.03], [X - 0.02, 0.923, zf - 0.03], [-X + 0.02, 0.923, zf - 0.03], [0, 1, 0], scale3(dark, 0.25)); // (the dark between two planks)
  const t = 0.034;
  for (const s of [-1, 1]) along(m, [0, 0, 1], () => box(m, [Math.min(s * X, s * (X - t)), 0.69, zb], [Math.max(s * X, s * (X - t)), 1.0, zf - 0.006], sided(0.3), near ? [] : ['ny']));
  box(m, [-X + t, 0.69, zb], [X - t, 1.0, zb + t], sided(0.45), near ? ['nx', 'px'] : ['ny', 'nx', 'px']);
  if (near) box(m, [-X + t, 0.69, zf - 0.07], [X - t, 0.92, zf - 0.034], sided(0.5), ['nx', 'px', 'py']);
  // Stakes and rails.
  const [slat, rung] = [0.048, 0.034];
  const rail = (a, b, y, high, thick, tone) => { const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]; const cross0 = x1 - x0 > 0.1; along(m, cross0 ? [1, 0, 0] : [0, 0, 1], () => box(m, [x0 - (cross0 ? 0 : thick / 2), y - high / 2, a[1] - (cross0 ? thick / 2 : 0)], [x1 + (cross0 ? 0 : thick / 2), y + high / 2, b[1] + (cross0 ? thick / 2 : 0)], timber(tone), cross0 ? ['nx', 'px'] : ['nz', 'pz'])); };
  const post = (x, z, k, top) => along(m, [0, 1, 0], () => box(m, [x - k, 0.72, z - k], [x + k, top, z + k], timber(0.35), ['ny']));
  for (const s of [-1, 1]) {
    for (const z of [zb + 0.052, zf - 0.058]) post(s * (X - 0.05), z, 0.058, h - 0.004);
    if (near) post(s * (X - 0.02), 0.5, 0.03, 1.42);
    rail([s * (X - 0.05), zb + 0.05], [s * (X - 0.05), zf - 0.06], 1.345, 0.11, slat, 0.25);
    if (near) rail([s * (X - 0.05), zb + 0.05], [s * (X - 0.05), zf - 0.06], 1.15, 0.045, rung, 0.5);
  }
  rail([-X + 0.06, zb + 0.05], [X - 0.06, zb + 0.05], 1.34, 0.106, slat, 0.3); // (a hair lower than the two it meets: no two faces in one plane)
  if (near) {
    rail([-X + 0.06, zb + 0.05], [X - 0.06, zb + 0.05], 1.144, 0.042, rung, 0.55);
    for (const s of [-1, 1]) for (const z of [zb + 0.052, zf - 0.058]) fan(m, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [s * (X - 0.05) + a * 0.058, h - 0.004, z + b * 0.058]), [0, 1, 0], timber(0.1, 1.1), [s * (X - 0.05), h, z]);
  }
  // The axle and the wheels on it.
  box(m, [-half + 0.2, cy - (g.beam ?? 0.06), cz - 0.06], [half - 0.2, cy + 0.06, cz + 0.06], timber(0.65), ['nx', 'px']);
  for (const s of [-1, 1]) farmWheel(m, s, { cy, cz, half, tyre, spokes: g.spokes, turn: g.turn, stout: g.stout, felloe: g.felloe }, { timber, metal, r }, near);
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

// ---------------------------------------------------------------- the rowing boat

/**
 * A small rowing boat drawn up on land, clinker built: strakes that lap over one another round a pointed bow (+z) and a flat
 * stern, a rail round the top, boards on the floor, two thwarts, and its oars shipped over the sides, blades on the ground.
 * Settings `g`: `stations` [[z, half its width at the rail, half its width at the bottom, height of the bottom, height of
 * the rail], …] from the stern to the bow in metres; `floor`, `thwarts` [[z, height], …]; `oar` [[x, y] of the grip, [x, y]
 * of the blade's tip, z]; `boxes`. `look`: `wood`, `dark`, `paint` (the uppermost strake), `tar` (the lowest), `iron`.
 */
export function rowboatMesh(seed, size, g, look, level) {
  const r = rng(seed);
  const m = new Mesh();
  const [wood, dark, iron] = [look.wood, look.dark, look.iron].map(hex);
  const n1 = noise3(seed + 3);
  const n2 = noise3(seed + 23);
  const near = level === 0;
  const timber = (t, k = 1, base = wood) => (p) => scale3(mix3(base, dark, clamp01(t + 0.3 * n1(p[0] * 9, p[1] * 11, p[2] * 5))), k * groundShade(p[1], 0.16, 0.66));
  const worn = (colour, t, k = 1) => { const c = hex(colour); return (p) => mix3(scale3(c, k * groundShade(p[1], 0.16, 0.7)), timber(t, k)(p), clamp01(0.22 + 1.3 * n2(p[0] * 5, p[1] * 9, p[2] * 5))); };
  const S = near ? g.stations : level === 1 ? g.stations.filter((_, i) => i % 2 === 0 || i === g.stations.length - 1) : [g.stations[0], g.stations[2], g.stations[5], g.stations[g.stations.length - 1]];
  // A ring round the boat, counter-clockwise from above: from the bow down the −x side, over the stern, up the +x side.
  const last = S.length - 1;
  const ring = (at) => [...S.map((s, i) => at(s, i, -1)).reverse(), ...S.slice(0, last).map((s, i) => at(s, i, 1))];
  const corners = [0, last, last + 1]; // the bow's stem and the stern's two edges
  const seam = (c) => corners.includes(c);
  // The hull's outline at a share of its height: full above, drawn in towards the bottom.
  // How far along the ring each of its columns lies: the planks' grain runs round the boat.
  const way = (() => { const P = ring(([z, top], i, s) => [s * top, 0, z]); const far = [0]; for (let c = 1; c <= P.length; c++) far.push(far[c - 1] + len(sub(P[c % P.length], P[c - 1]))); return (step) => (row, c) => [far[c], row * step]; })();
  const side = (t, out = 0) => ring(([z, top, low, y0, y1], i, s) => { const k = Math.sin(t * Math.PI * 0.5) ** 0.8; const x = low + (top - low) * k; return [s * (x > 0.002 ? x + out : 0.004), y0 + (y1 - y0) * t, z + (i === last ? out : i === 0 ? -out : 0)]; });
  const edges = near ? [0, 0.25, 0.5, 0.75, 1] : level === 2 ? [0, 1] : look.paint ? [0, 0.75, 1] : [0, 0.25, 1];
  const strakes = edges.length - 1;
  const lap = near ? 0.011 : 0;
  const tones = Array.from({ length: 6 }, () => r.range(0.1, 0.5));
  for (let b = 0; b < strakes; b++) {
    const [t0, t1] = [edges[b], edges[b + 1]];
    const colour = t0 === 0.75 && look.paint ? worn(look.paint, tones[b]) : t1 === 0.25 && look.tar ? worn(look.tar, tones[b], 0.9) : timber(tones[b]);
    // Each strake stands out at its lower edge over the one below, which runs on behind it.
    const rows = near ? [side(t0, -0.008), side(t0, lap), b === strakes - 1 ? side(1) : side(t1 + 0.07, -0.009)] : [side(t0), side(t1)];
    skin(m, rows, (p, n, q) => (near && q === 0 ? scale3(colour(p), 0.45) : colour(p)), { wrap: true, hard: [1], seam, lay: way(0.13) });
  }
  fan(m, side(0, -0.004), [0, -1, 0], timber(0.7, 0.5));
  // Inside: the planking down to the floor boards (it runs on under them), then the boards.
  const wall = g.wall;
  const inside = (y, k) => ring(([z, top, low, y0, y1], i, s) => { const t = clamp01((y - y0) / (y1 - y0)); const x = low + (top - low) * Math.sin(t * Math.PI * 0.5) ** 0.8 - k; return [s * Math.max(0.004, x - (i === last - 1 ? 0.03 : 0)), y, i === last ? z - 0.15 : i === 0 ? z + k : z]; });
  const rim = (k, up = 0) => ring(([z, top, , , y1], i, s) => [s * Math.max(0.004, top - k), y1 + up, i === last ? z - k * 2.4 : i === 0 ? z + k : z]);
  // With `bench` [how wide, how far under the rail] a bench runs along both sides and over bow and stern, boarded down to the floor.
  const [seat, drop] = g.bench ?? [0, 0];
  const boarded = (y, k) => ring(([z, top], i, s) => [s * Math.max(0.004, top - k - (i === last - 1 ? 0.02 : 0)), typeof y === 'function' ? y(i) : y, Math.max(S[0][0] + k, Math.min(S[last][0] - k * 1.6, z))]);
  const under = g.bench ? boarded(g.floor - 0.03, wall + seat) : inside(g.floor - 0.03, wall);
  if (g.bench && level < 2) skin(m, [rim(wall, -drop), boarded((i) => S[i][4] - drop, wall + seat), under], (p, n, b) => (b ? timber(0.5, 0.74) : timber(0.35, 0.92))(p), { wrap: true, hard: [1], seam, lay: way(0.16) });
  else skin(m, level === 2 ? [rim(wall), under] : [rim(wall), inside(g.floor + 0.12, wall), under], (p) => timber(0.55, 0.72)(p), { wrap: true, seam, lay: way(0.16) });
  const deck = g.bench ? boarded(g.floor, wall + seat - 0.012) : inside(g.floor, wall - 0.012);
  if (near) {
    // Floor boards, lengthwise, a dark line between any two.
    fan(m, deck.map((p) => [p[0], g.floor - 0.004, p[2]]), [0, 1, 0], scale3(dark, 0.3), [0, g.floor - 0.004, -0.1]);
    const wide = 0.128;
    for (let k = -2; k <= 2; k++) {
      const x0 = k * wide;
      // As long as the hull lets it be.
      const fits = S.filter(([, top]) => top - 0.12 > Math.abs(x0) + wide / 2).map(([z]) => z);
      const [z0, z1] = [Math.min(...fits) + 0.05, Math.max(...fits) - (k ? 0.02 : 0)];
      along(m, [0, 0, 1], () => quadN(m, [x0 - wide / 2 + 0.004, g.floor, z0], [x0 + wide / 2 - 0.004, g.floor, z0], [x0 + wide / 2 - 0.004, g.floor, z1], [x0 - wide / 2 + 0.004, g.floor, z1], [0, 1, 0], timber(r.range(0.15, 0.6), 0.9)));
    }
  } else fan(m, deck, [0, 1, 0], timber(0.45, 0.8), [0, g.floor, -0.1]);
  // The rail, over the edge of the planking on both sides.
  const cap = near ? [rim(-0.022, -0.045), rim(-0.024, -0.001), rim(wall + 0.012, -0.001), rim(wall + 0.012, -0.035)] : [rim(0), rim(wall)];
  skin(m, cap, (p, n, b) => timber(0.3, b === 1 || !near ? 1.12 : 0.85)(p), { wrap: true, hard: cap.map((_, i) => i), seam, lay: way(0.07) });
  const widthAt = (z) => { let i = 0; while (i + 2 < g.stations.length && g.stations[i + 1][0] < z) i++; const [a, b] = [g.stations[i], g.stations[i + 1]]; const t = clamp01((z - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t; };
  if (level < 2) for (const [z, y] of g.thwarts) { const x = widthAt(z + (z > 0 ? 0.1 : 0)) - 0.045; box(m, [-x, y - 0.03, z - 0.1], [x, y, z + 0.1], timber(0.25, 1), near ? ['nx', 'px'] : ['nx', 'px', 'ny']); }
  if (near && !g.bench) for (const z of [-0.58, 0.08]) for (const s of [-1, 1]) { const x = widthAt(z); bar(m, [s * (x - 0.05), g.floor + 0.01, z], [s * (x - 0.036), 0.44, z], 0.028, timber(0.5, 0.85)); }
  // The oars: grips up inside the boat, looms over the rail between two pins, blades out on the ground.
  const [grip, tip, oz] = g.oar;
  for (const s of [-1, 1]) {
    const along = norm([s * (tip[0] - grip[0]), tip[1] - grip[1], 0]);
    const at = (q) => [s * grip[0] + along[0] * q, grip[1] + along[1] * q, oz];
    const long = Math.hypot(tip[0] - grip[0], tip[1] - grip[1]);
    const blade = long * 0.42;
    if (near) tube(m, [at(0), at(0.1), at(0.12), at(long - blade + 0.03)], [0.02, 0.02, 0.03, 0.026], 6, timber(0.15, 1.08), { caps: true });
    else tube(m, [at(0), at(long - blade)], 0.028, 3, timber(0.15, 1.08));
    // The blade: flat, and wider at its end.
    const up = [-along[1] * s, along[0] * s, 0];
    // (Lying on its edge by half, as an oar does that was put down in a hurry.)
    const [ca, sa] = [Math.cos(0.85), Math.sin(0.85)];
    const q = (v, z, h) => { const p = at(v); const [u, k] = [z * sa + h * ca, z * ca - h * sa]; return [p[0] + up[0] * u, p[1] + up[1] * u, oz + k]; };
    const [v0, v1, v2] = [long - blade, long - blade * 0.55, long];
    if (!near) { for (const f of [1, -1]) { const w = [q(v0, 0, 0), q(v1, -0.105, 0), q(v2, -0.118, 0), q(v2, 0.118, 0), q(v1, 0.105, 0)].map((c) => [c[0] + up[0] * f * 0.006, c[1] + up[1] * f * 0.006, c[2]]); patch(m, w, scale3(up, f), look.paint ? worn(look.paint, 0.2, 1.05) : timber(0.2, 1.08)); } continue; }
    const P = [[v0, 0.022], [v1, 0.105], [v2, 0.118]].map(([v, k]) => [q(v, -k, 0.006), q(v, 0, 0.006), q(v, k, 0.006)]);
    const face = look.paint ? worn(look.paint, 0.2, 1.05) : timber(0.2, 1.08);
    for (const [f, h] of [[1, 0.005], [-1, -0.005]]) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const w = [P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]].map((p) => [p[0] + up[0] * h, p[1] + up[1] * h, p[2]]); quadN(m, ...w, scale3(up, f), i === 1 ? face : timber(0.2, 1.08)); }
    // (Its edge, all round.)
    const rimOf = [P[0][0], P[1][0], P[2][0], P[2][2], P[1][2], P[0][2]];
    for (let i = 0; i + 1 < rimOf.length; i++) { const [a, b] = [rimOf[i], rimOf[i + 1]]; const w = [[a, 0.005], [b, 0.005], [b, -0.005], [a, -0.005]].map(([c, h]) => [c[0] + up[0] * h, c[1] + up[1] * h, c[2]]); const c0 = at((v0 + v2) / 2); quadN(m, ...w, sub(lerp3(a, b, 0.5), c0), timber(0.35, 0.95)); }
    for (const o of [-0.035, 0.035]) box(m, [s * (widthAt(oz) - 0.008) - 0.007, g.stations[3][4] - 0.03, oz + o - 0.007], [s * (widthAt(oz) - 0.008) + 0.007, g.stations[3][4] + 0.075, oz + o + 0.007], scale3(iron, 1), ['ny']);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}
