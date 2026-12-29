// Traps, a spring, a raft, a pennant and marks on the floor (kit-prop types `tomb`, `camp`, `oddments` and `hull`, docs/CONTENT_PIPELINE.md, "Kit
// props"; docs/coordination/2026-12-29-ruins-2.md). (The chests are in tomb.mjs, the long banner in hall.mjs, the slot vent in hull.mjs: shapes we had.)
// Each has the size and the collision of the piece it can stand in for; most have none. The marks are plain: no letter, no brand.
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { clamp01, groundShade, hex, lathe, mix3, quadN, scale3, triN } from './geom.mjs';
import { sheet, skin, tube } from './vessel.mjs';
import { paint, piece } from './oddments.mjs';
import { prism } from './depot.mjs';
import { triangles, within } from './flatwork.mjs';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { const s = stream(seed); return (a = 0, b = 1) => s.range(a, b); };

/** A small spike: `sides` faces from a ring of radius r at `foot` to its point. */
function spike(m, foot, r, tip, sides, turn, colour) {
  const at = (i) => { const a = turn + (i / sides) * TAU; return [foot[0] + Math.cos(a) * r, foot[1], foot[2] + Math.sin(a) * r]; };
  for (let i = 0; i < sides; i++) {
    const a = turn + ((i + 0.5) / sides) * TAU;
    triN(m, at(i), at(i + 1), tip, [Math.cos(a), 0.15, Math.sin(a)], colour);
  }
}

/** Spikes in a plate in the floor, `g.count` by `g.count`, no two quite alike. `look`: `plate`, `steel`, `tip`, `rust`. */
export const floorSpikesMesh = piece((m, seed, size, g, look, level) => {
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const r = rng(seed);
  const plate = paint(seed + 1, hex(look.plate), { rust: look.rust });
  const [steel, tip] = [look.steel, look.tip].map(hex);
  const worn = noise3(seed + 4);
  const y = 0.018;
  prism(m, 0, [[-Z, 0], [Z, 0], [Z, y - 0.006], [Z - 0.012, y], [0.012 - Z, y], [-Z, y - 0.006]], -X, X, plate, { skip: level ? [0, 1, 5] : [0], ends: level < 2 });
  const n = level === 2 ? Math.ceil(g.count * 0.67) : g.count;
  const cell = (2 * X - 0.05) / n;
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const [x, z] = [(i - (n - 1) / 2) * cell, (k - (n - 1) / 2) * cell];
    // (The one in the middle stands to the full height: the piece keeps its size.)
    const high = i === (n >> 1) && k === (n >> 1) ? h : h * r(0.86, 0.99);
    const rust = clamp01(look.rust * (0.7 + worn(x * 9, 1, z * 9)));
    const col = (p) => mix3(scale3(mix3(steel, [0.13, 0.045, 0.02], rust), 0.55 + 0.45 * clamp01(p[1] / 0.2)), tip, 0.75 * clamp01((p[1] / h - 0.45) * 1.8));
    if (level === 0) sheet(m, Array.from({ length: 6 }, (_, q) => { const a = (q / 6) * TAU; return [x + Math.cos(a) * 0.042, y + 0.0025, z + Math.sin(a) * 0.042]; }), [0, 1, 0], hex('#141210'));
    spike(m, [x, y - 0.006, z], level === 2 ? 0.045 : 0.03, [x + r(-0.012, 0.012), high, z + r(-0.012, 0.012)], [5, 3, 3][level], r(0, 1), col);
  }
});

/** A sprung trap, open: two toothed jaws laid flat to −x and +x, the pan between them on its cross, a leaf spring at each end (±z), a ring for its chain. `look`: `steel`, `pan`, `rust`. */
export const bearTrapMesh = piece((m, seed, size, g, look, level) => {
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const steel = paint(seed + 1, hex(look.steel), { rust: look.rust });
  const bright = paint(seed + 2, hex(look.pan), { rust: look.rust * 0.7 });
  const R = X - 0.024;
  const zz = Z - 0.115;
  const n = [8, 5, 3][level];
  const jaw = (s, i, of = n) => { const a = (i / of) * Math.PI; return [s * Math.sin(a) * R, 0.052, -Math.cos(a) * zz]; };
  for (const s of [-1, 1]) {
    tube(m, Array.from({ length: n + 1 }, (_, i) => jaw(s, i)), 0.024, [5, 4, 3][level], steel);
    const teeth = [7, 5, 3][level];
    for (let i = 0; i < teeth; i++) {
      const p = jaw(s, i + 1, teeth + 1);
      const lean = 0.86;
      spike(m, [p[0], 0.058, p[2]], level === 2 ? 0.045 : 0.036, [p[0] * lean, h, p[2] * lean], level ? 3 : 4, i, bright);
    }
    // The leaf spring at this end: a bowed strap from the ground up over the jaws' hinge.
    const strap = level === 2 ? [[0.012, zz - 0.03], [0.1, Z - 0.02]] : [[0.012, zz - 0.06], [0.012, Z - 0.03], [0.045, Z], [0.085, Z - 0.03], [0.095, zz - 0.02]];
    for (let i = 0; i + 1 < strap.length; i++) {
      const [[y0, z0], [y1, z1]] = [strap[i], strap[i + 1]];
      const w = 0.042;
      const nn = [0, z1 - z0, -(y1 - y0) * 1].map((v) => v * 1);
      for (const q of [1, -1]) { const off = (q * 0.004) / Math.hypot(nn[1], nn[2]); quadN(m, [-w, y0 + nn[1] * off, s * (z0 + nn[2] * off)], [w, y0 + nn[1] * off, s * (z0 + nn[2] * off)], [w, y1 + nn[1] * off, s * (z1 + nn[2] * off)], [-w, y1 + nn[1] * off, s * (z1 + nn[2] * off)], [0, q * nn[1], q * s * nn[2]], steel); }
    }
  }
  // The cross it lies on, and the pan.
  if (level < 2) for (const [axis, reach] of [[0, X - 0.03], [2, zz]]) prism(m, axis, [[-0.017, 0], [0.017, 0], [0.017, axis ? 0.016 : 0.022], [-0.017, axis ? 0.016 : 0.022]], -reach, reach, steel, { skip: level ? [0] : [] });
  lathe(m, level === 0 ? [[0.05, 0.02], [0.05, 0.058], [0.098, 0.064], [0.1, 0.074], [0.09, 0.08], [0, 0.077]] : level === 1 ? [[0.1, 0.062], [0.1, 0.08], [0, 0.08]] : [[0.1, 0.07], [0, 0.08]], [12, 8, 5][level], (p) => bright(p, [0, 1, 0]), { hard: [1, 2, 3, 4] });
  if (level === 0) tube(m, Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return [0.085 + Math.cos(a) * 0.036, 0.014, Z - 0.05 + Math.sin(a) * 0.036]; }), 0.008, 4, steel, { closed: true });
});

/** A spring under a round cushion, to jump from. `look`: `cushion`, `rim`, `coil`. */
export const springPadMesh = piece((m, seed, size, g, look, level) => {
  const [R, h] = [size[0] / 2, size[1]];
  const [cushion, rim, coil] = [paint(seed + 1, hex(look.cushion)), paint(seed + 2, hex(look.rim), { rust: 0.1 }), paint(seed + 3, hex(look.coil), { rust: 0.15 })];
  const seg = [16, 12, 8][level];
  const y0 = h - 0.17;
  lathe(m, level === 0 ? [[R - 0.05, y0 - 0.03], [R - 0.004, y0 - 0.02], [R - 0.004, y0 + 0.02], [R - 0.03, y0 + 0.03], [R - 0.012, y0 + 0.055], [R - 0.012, y0 + 0.1], [R - 0.05, y0 + 0.145], [R - 0.13, h], [0, h]] : level === 1 ? [[R - 0.005, y0 - 0.03], [R - 0.005, y0 + 0.1], [R - 0.1, h], [0, h]] : [[R, y0 - 0.03], [R, y0 + 0.1], [R - 0.1, h], [0, h]], seg, (p, n) => (p[1] < y0 + 0.028 && level < 2 ? rim : cushion)(p, n), { hard: level === 0 ? [1, 2, 3] : [1] });
  sheet(m, Array.from({ length: seg }, (_, i) => { const a = (i / seg) * TAU; return [Math.cos(a) * (R - (level ? 0.005 : 0.05)), y0 - 0.03, Math.sin(a) * (R - (level ? 0.005 : 0.05))]; }), [0, -1, 0], (p) => scale3(rim(p), 0.6));
  // The foot, and the coil between: two and a half turns.
  lathe(m, level === 0 ? [[R - 0.06, 0], [R - 0.06, 0.022], [R - 0.075, 0.032], [0, 0.032]] : [[R - 0.06, 0], [R - 0.06, 0.032], [0, 0.032]], seg, (p, n) => rim(p, n), { hard: [1] });
  if (level === 2) { lathe(m, [[R * 0.62, 0.03], [R * 0.62, y0 - 0.03]], 5, (p) => scale3(coil(p), 0.6)); return; }
  const turns = 2.5;
  const n = Math.round(turns * [10, 6][level]);
  tube(m, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * turns * TAU; return [Math.cos(a) * R * 0.66, lerp(0.045, y0 - 0.045, i / n), Math.sin(a) * R * 0.66]; }), 0.026, [5, 3][level], coil);
});

/** A rubber boat: one round tube bent to a boat's outline, its two ends turned up, a ribbed floor in it, two thwarts, dark patches where it is held. `g.tube` its radius, `g.rise` how far the ends turn up, `g.boxes`. `look`: `rubber`, `patch`, `floor`. */
export const raftMesh = piece((m, seed, size, g, look, level) => {
  const [X, h, Z] = [size[0] / 2, size[1], size[2] / 2];
  const T = g.tube;
  const n = [24, 12, 8][level];
  const grime = noise3(seed + 2);
  const [rubber, patch, floor] = [look.rubber, look.patch, look.floor].map(hex);
  const tone = (c) => (p) => scale3(c, (0.94 + 0.1 * grime(p[0] * 3, p[1] * 3, p[2] * 3)) * groundShade(p[1], 0.3, 0.68));
  const power = (v, k) => Math.sign(v) * Math.abs(v) ** k;
  const at = (i, r, y) => { const a = (i / n) * TAU; const z = power(Math.sin(a), 0.72) * (Z - T + r); return [power(Math.cos(a), 0.5) * (X - T + r), y ?? T + (h - 2 * T) * clamp01((Math.abs(z) / (Z - T) - 0.45) / 0.55) ** 1.6, z]; };
  const path = Array.from({ length: n }, (_, i) => at(i, 0));
  const held = new Set(level === 0 ? [2, 10, 14, 22] : []);
  const sides = [8, 6, 4][level];
  // (Ring by ring, each its own colour: a patch ends at a ring.)
  path.forEach((p, i) => { const col = tone(held.has(i) || (level === 0 && (i === 5 || i === 6 || i === 17 || i === 18)) ? patch : rubber); void p; seg(m, path, i, T, sides, col); });
  // The floor, ribbed across: strips in turn, side by side in one plane.
  const inner = path.map((_, i) => { const p = at(i, -T * 0.35, 0.1); return [p[0], p[2]]; });
  const lift = (z) => Math.max(0.1, T + (h - 2 * T) * clamp01((Math.abs(z) / (Z - T * 1.35) - 0.45) / 0.55) ** 1.6 - 0.07); // (It rises with the ends.)
  const strips = [11, 7, 3][level];
  const reach = Math.max(...inner.map((p) => p[1]));
  for (let k = 0; k < strips; k++) {
    const [a, b] = [k, k + 1].map((q) => -reach + (2 * reach * q) / strips);
    const poly = within(inner, [[-X, a], [X, a], [X, b], [-X, b]]);
    if (poly) for (const s of level === 0 ? [1, -1] : [1]) sheet(m, poly.map(([x, z]) => [x, lift(z) - (s < 0 ? 0.05 : 0), z]), [0, s, 0], tone(scale3(floor, s < 0 ? 0.6 : k % 2 ? 0.82 : 1)));
  }
  for (const z of g.thwarts) tube(m, [[-(X - T * 1.2), 0.225, z], [X - T * 1.2, 0.225, z]], [0.1, 0.1], [8, 5, 4][level], tone(patch));
});
/** One length of a closed round path, from its ring i to the next. */
function seg(m, path, i, r, sides, colour) {
  const n = path.length;
  const ring = (k) => {
    const [a, b, p] = [path[(k + n - 1) % n], path[(k + 1) % n], path[k % n]];
    const d = [b[0] - a[0], b[2] - a[2]];
    const L = Math.hypot(...d);
    const [ox, oz] = [d[1] / L, -d[0] / L];
    return Array.from({ length: sides }, (_, s) => { const q = (-(s + 0.5) / sides) * TAU; return [p[0] + ox * Math.cos(q) * r, p[1] + Math.sin(q) * r / Math.cos(Math.PI / sides), p[2] + oz * Math.cos(q) * r / Math.cos(Math.PI / sides)]; });
  };
  skin(m, [ring(i), ring(i + 1)], (p, q) => colour(p, q), { wrap: true });
}

/** A pennant on a stout eight-cornered post: a foot, a shaft that
 * narrows, a painted head, the cloth wrapped round it under the head and blown towards −z in soft waves to a point. `g.boxes` hold the post; `g.z`: where it stands. `look`: `wood`, `cloth`, `border`, `band`. */
export const postPennantMesh = piece((m, seed, size, g, look, level) => {
  const [, h, d] = size;
  const Z = d / 2;
  const n1 = noise3(seed + 1);
  const [wood, cloth, border, band] = [look.wood, look.cloth, look.border, look.band].map(hex);
  const F = size[0] / 2;
  const grain = (p) => scale3(wood, (0.9 + 0.16 * n1(p[0] * 9, p[1] * 1.4, p[2] * 9)) * groundShade(p[1], 0.5, 0.7));
  const oct = (r, y) => Array.from({ length: 8 }, (_, i) => { const a = (i + 0.5) * (TAU / 8); const k = r / Math.cos(Math.PI / 8); return [Math.cos(a) * k, y, g.z + Math.sin(a) * k]; });
  const rows = level === 0 ? [[F, 0], [F - 0.004, 0.06], [0.206, 0.98], [0.196, 1.02], [0.166, 1.04], [0.112, 2.74], [0.112, 2.765], [0.196, 2.77], [0.2, 2.8], [0.2, 3.44], [0.196, 3.47], [0.1, 3.475], [0.1, 3.6], [0.158, 3.68], [0.158, 3.73], [0.03, h]] : level === 1 ? [[F, 0], [0.206, 1.02], [0.166, 1.04], [0.112, 2.765], [0.2, 2.77], [0.2, 3.47], [0.1, 3.475], [0.1, 3.6], [0.158, 3.7], [0.03, h]] : [[F, 0], [0.206, 1.02], [0.166, 1.04], [0.2, 2.77], [0.2, 3.47], [0.03, h]];
  const painted = (y) => y > 2.77 && (y < 3.473 || y > 3.6);
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[r0, y0], [r1, y1]] = [rows[i], rows[i + 1]];
    const c = painted((y0 + y1) / 2) ? (p) => scale3(band, 0.92 + 0.12 * n1(p[0] * 6, p[1] * 6, p[2] * 6)) : grain;
    const [a, b] = [oct(r0, y0), oct(r1, y1)];
    for (let k = 0; k < 8; k++) { const o = (k + 1) * (TAU / 8); quadN(m, a[k], a[(k + 1) % 8], b[(k + 1) % 8], b[k], [Math.cos(o) * Math.max(0.05, y1 - y0), r0 - r1, Math.sin(o) * Math.max(0.05, y1 - y0)], c); }
  }
  sheet(m, oct(0.03, h), [0, 1, 0], band);
  // The cloth: both sides, a hair apart, a border along its long edges.
  const from = g.z - 0.12;
  const cols = [9, 4, 1][level];
  const place = (u, v) => { // u: 0 at the post to 1 at the point; v: 0 its lower edge to 1 its upper
    const [lo, hi] = [lerp(2.79, 3.1, u) - 0.05 * Math.sin(u * 5) * (level < 2 ? 1 : 0), lerp(3.47, 3.16, u) - 0.05 * Math.sin(u * 5) * (level < 2 ? 1 : 0)];
    return [level === 2 ? 0 : 0.14 * u * Math.sin(u * 7.5), lerp(lo, hi, v), lerp(from, -Z, u)];
  };
  const vs = level === 0 ? [0, 0.13, 0.87, 1] : [0, 1];
  for (const s of [1, -1]) for (let i = 0; i < cols; i++) for (let k = 0; k + 1 < vs.length; k++) {
    const q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]].map(([a, b]) => { const p = place(a / cols, vs[b]); return [p[0] + s * 0.006, p[1], p[2]]; });
    const edge = level === 0 && k !== 1;
    quadN(m, ...q, [s, 0, 0], (p) => scale3(edge ? border : cloth, 0.9 + 1.1 * (p[0] - s * 0.006) * s + 0.06 * n1(p[0] * 4, p[1] * 4, p[2] * 4)));
  }
});

/**
 * A mark painted on a dark patch of floor, 2 cm high with a slope round it: its shapes are cut into the patch, side by side in one plane and corner on corner, so it can't
 * flicker against itself, and it lies as far over the floor as the marks before it. `g.mark`: 'warning' (a triangle in a triangle), 'dashes', 'cross',
 * 'round' (a ring round a disc between two bars). `look`: `patch`, `paint`.
 */
export const floorMarkMesh = piece((m, seed, size, g, look, level) => {
  const [X, y, Z] = [size[0] / 2, size[1], size[2] / 2];
  const wear = noise3(seed + 1);
  const [dark, light] = [look.patch, look.paint].map(hex);
  const e = 0.012;
  const [U, V] = [X - e, Z - e];
  const base = [[-U, -V], [U, -V], [U, V], [-U, V]];
  const n = [28, 14][level] ?? 14;
  const ring = (r, k = n) => Array.from({ length: k }, (_, i) => { const a = ((i + 0.5) / k) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const tri = (r, c = V * 0.2) => [90, 210, 330].map((a) => [Math.cos((a * Math.PI) / 180) * r, c - Math.sin((a * Math.PI) / 180) * r]);
  const slant = (x, half, lean, v) => [[x - half - lean, -v], [x + half - lean, -v], [x + half + lean, v], [x - half + lean, v]];
  const lay = (outline, holes, c, keep) => { for (const t of triangles(outline, holes)) sheet(m, t.map(([u, v]) => [u, y, v]), [0, 1, 0], (p) => mix3(c, dark, keep * clamp01(0.1 + 0.55 * wear(p[0] * 6, 1, p[2] * 6)))); };
  const painted = (outline, holes = []) => lay(outline, holes, light, 0.45);
  let cut = []; // what the paint takes from the patch
  if (g.mark === 'warning') { const [a, b, c] = [tri(V * 1.12), tri(V * 0.68), tri(V * 0.34)]; painted(a, [b]); lay(b, [c], dark, 0); painted(c); cut = [a]; }
  else if (g.mark === 'dashes') { cut = [-2, -1, 0, 1, 2].map((i) => slant(i * U * 0.37, U * 0.085, U * 0.1, V * 0.74)); cut.forEach((o) => painted(o)); }
  else if (g.mark === 'cross') { const k = V * 0.74; const t = V * 0.17; cut = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b]) => { const tip = [[a * (k + t), b * (k - t)], [a * (k - t), b * (k + t)]]; return a === b ? [...tip, [0, b * 2 * t]] : [...tip.reverse(), [a * 2 * t, 0]]; }); cut = [cut]; painted(cut[0]); }
  else {
    const [a, b, c] = [ring(V * 0.88), ring(V * 0.7), ring(V * 0.36)];
    const bars = [-1, 1].map((s) => [[s * (V * 0.88 + 0.08), -0.07], [s * (U - 0.1), -0.07], [s * (U - 0.1), 0.07], [s * (V * 0.88 + 0.08), 0.07]]);
    painted(a, [b]); lay(b, [c], dark, 0); painted(c); bars.forEach((o) => painted(o)); cut = [a, ...bars];
  }
  lay(base, cut, dark, 0);
  if (level > 0) return;
  // The slope down to the floor.
  const out = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]];
  base.forEach((p, i) => { const k = (i + 1) % 4; const w = [p[0] + base[k][0], p[1] + base[k][1]]; quadN(m, [out[i][0], 0, out[i][1]], [out[k][0], 0, out[k][1]], [base[k][0], y, base[k][1]], [p[0], y, p[1]], [w[0], 0.4, w[1]], scale3(dark, 0.8)); });
});
