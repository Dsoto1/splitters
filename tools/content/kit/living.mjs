// A room to live in (kit-prop types `house` and `hall`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-living.md): a flat television
// on its foot, a wide rug, a pail, a corner desk and a tavern table with clipped corners. Each has the size, the front (+z) and about the cover of the piece it
// can stand in for. The screen is dark and shines on nothing; nothing moves, nothing is written on them.
import { rng } from '../env/rng.mjs';
import { box, clamp01, hex, mix3, quadN, scale3 } from './geom.mjs';
import { woodTone } from './crate.mjs';
import { along, ringAt, sheet, skin, tube } from './vessel.mjs';
import { piece, paint } from './oddments.mjs';
import { rugMesh } from './library.mjs';

const TAU = Math.PI * 2;
const WOOD = { jitter: 0.05, grime: 0.18, groundReach: 0.25 };

/** A flat television: a foot plate, a neck, a flat case with a dark screen to the front (+z). `look`: `case`, `foot`, `screen`. */
export const televisionMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const body = hex(look.case);
  const foot = hex(look.foot);
  const dark = hex(look.screen);
  const lit = (c) => (p, n) => scale3(c, (n[1] > 0.5 ? 1.25 : n[1] < -0.5 ? 0.6 : 0.95) * (0.92 + 0.1 * clamp01(p[1] / h)));
  const [y0, zb, zf] = [0.115, 0, 0.037];
  // The foot: a plate with drawn-in edges, the neck behind the case.
  if (level === 0) skin(m, [[0, 0], [0.009, 0], [0.016, 0.012]].map(([y, i]) => plate(0.29 - i, Z - i, y, 0.05)), lit(foot), { wrap: true, hard: [1] });
  if (level === 0) sheet(m, plate(0.278, Z - 0.012, 0.016, 0.05), [0, 1, 0], lit(foot));
  else box(m, [-0.29, 0, -Z], [0.29, 0.016, Z], lit(foot), ['ny']);
  box(m, [-0.045, 0.014, -0.02], [0.045, y0 + 0.03, zb + 0.004], lit(foot), ['ny', 'py']);
  // The case with vents painted on its back, the screen inside a narrow edge.
  box(m, [-X, y0, zb], [X, h, zf], lit(body), level === 2 ? ['pz'] : []);
  if (level === 0) for (let i = 0; i < 6; i++) { const v = y0 + 0.13 + i * 0.022; quadN(m, [-0.3, v, zb - 0.0015], [0.3, v, zb - 0.0015], [0.3, v + 0.008, zb - 0.0015], [-0.3, v + 0.008, zb - 0.0015], [0, 0, -1], scale3(body, 0.35)); }
  const e = level === 2 ? 0 : 0.016;
  const zs = level === 2 ? zf : zf + 0.002;
  // (A sky's pale slant across the dark glass, painted in: it stands still and is no light.)
  const glass = (p) => mix3(dark, [0.09, 0.11, 0.13], 0.55 * clamp01((p[0] / X) * 0.5 + (p[1] - y0) / (h - y0) - 0.45));
  const n = [4, 2, 1][level];
  for (let i = 0; i < n; i++) { const [a, b] = [-X + e + ((w - 2 * e) * i) / n, -X + e + ((w - 2 * e) * (i + 1)) / n]; quadN(m, [a, y0 + e * 1.6, zs], [b, y0 + e * 1.6, zs], [b, h - e, zs], [a, h - e, zs], [0, 0, 1], glass); }
  if (level === 0) box(m, [-0.03, y0 + 0.007, zf], [0.03, y0 + 0.015, zf + 0.003], scale3(foot, 1.6), ['nz']);
});

/** A rounded oblong lying at `y`: half `x` by half `z`, its corners cut round by `r`. */
function plate(x, z, y, r) {
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], k) => [0, 0.5, 1].map((t) => { const a = ((k + t) * Math.PI) / 2; return [sx * (x - r) + Math.cos(a) * r, y, sz * (z - r) + Math.sin(a) * r]; }));
}

/** The worn rug of the library (kit/library.mjs), lying with its fringes to the sides (±x): wider than deep. */
export function wideRugMesh(seed, size, g, look, level) {
  const m = rugMesh(seed, [size[2], size[1], size[0]], g, look, level);
  for (const A of [m.P, m.N]) for (let i = 0; i < A.length; i += 3) [A[i], A[i + 2]] = [A[i + 2], -A[i]];
  // (Its uppermost layer lies at the piece's own height at every level.)
  const top = size[1] - m.bounds()[1][1];
  for (let i = 1; i < m.P.length; i += 3) m.P[i] += top;
  return m;
}

/** A pail: a body that widens to its rolled rim, hoops round it, empty inside, its bail standing up. `g.staves`: of boards. `look`: `body`, `hoop`, `inside`. */
export const pailMesh = piece((m, seed, size, g, look, level) => {
  const [w, h] = size;
  const R = w / 2;
  const top = h * 0.74;
  const seg = [18, 10, 6][level];
  const wood = look.wood === 'yes';
  const c = hex(look.body);
  const inside = hex(look.inside);
  const base = paint(seed, c, { reach: 0.12, rust: Number(look.rust ?? 0) });
  const r = rng(seed);
  const tones = Array.from({ length: seg }, () => r.range(0.86, 1.1));
  const col = wood ? (p, n) => scale3(c, tones[Math.floor((((Math.atan2(p[2], p[0]) + TAU) % TAU) / TAU) * seg) % seg] * (0.78 + 0.3 * clamp01(p[1] / top))) : (p, n) => base(p, n);
  const at = (q, y) => ringAt(q, y, seg);
  const wide = (y) => 0.092 + (R - 0.006 - 0.092) * (y / top);
  skin(m, [at(wide(0), 0), at(wide(top), top)], col, { wrap: true });
  if (level < 2) {
    skin(m, [at(wide(top), top), at(wide(top) - 0.012, top)], (p) => scale3(c, 1.12), { wrap: true });
    skin(m, [at(wide(top) - 0.012, top), at(wide(0.02) - 0.01, 0.02)], (p) => scale3(inside, 0.35 + 0.65 * clamp01(p[1] / top)), { wrap: true });
    sheet(m, at(wide(0.02) - 0.01, 0.02), [0, 1, 0], scale3(inside, 0.4));
  } else sheet(m, at(wide(top), top), [0, 1, 0], scale3(inside, 0.55));
  const hoop = hex(look.hoop);
  if (level < 2) for (const y of wood ? [0.05, 0.165] : [0.022, top - 0.014]) skin(m, [at(wide(y - 0.009) + 0.0045, y - 0.009), at(wide(y + 0.009) + 0.0045, y + 0.009)], () => hoop, { wrap: true });
  // The bail: from ear to ear over the opening, a wooden grip at its top.
  const S = [10, 6, 4][level];
  const bow = Array.from({ length: S + 1 }, (_, k) => { const a = (k / S) * Math.PI; return [Math.cos(a) * (R - 0.004), top - 0.02 + Math.sin(a) * (h - top + 0.014), 0]; });
  tube(m, bow, 0.0045, [5, 3, 3][level], () => hoop, { caps: false });
  if (level === 0) { tube(m, [[-0.036, h - 0.0085, 0], [0.036, h - 0.0085, 0]], 0.0085, 7, () => scale3(hex('#7a5a3a'), 0.9), { caps: true }); for (const s of [-1, 1]) box(m, [s * (R - 0.004) - 0.004, top - 0.04, -0.012], [s * (R - 0.004) + 0.004, top - 0.006, 0.012], scale3(hoop, 0.9)); }
});

/** A corner desk: an L-shaped top on panels along its two walls (−z and −x), a drawer case under its right arm. `g.boxes`. `look`: `wood`, `top`, `metal`. */
export const cornerDeskMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z, i] = [w / 2, d / 2, -0.202];
  const r = rng(seed);
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  const side = woodTone(wood, r, WOOD, seed + 1);
  const T = 0.045;
  const y = h - T;
  const face = (c, k = 1) => (p, n) => scale3(c(p), k * (n[1] > 0.5 ? 1.05 : n[1] < -0.5 ? 0.5 : 1));
  // The top: boards along each arm.
  const boards = level === 0 ? 4 : 1;
  for (let b = 0; b < boards; b++) {
    const [a, e] = [b / boards, (b + 1) / boards];
    const cut = [...(b ? ['n'] : []), ...(b < boards - 1 ? ['p'] : [])];
    const t = woodTone(topC, r, WOOD, seed + 10 + b);
    along(m, [1, 0, 0], () => box(m, [-X, y, -Z + (i + Z) * a], [X, h, -Z + (i + Z) * e], face(t), cut.map((s) => s + 'z')));
    along(m, [0, 0, 1], () => box(m, [-X + (i + X) * a, y, i], [-X + (i + X) * e, h, Z], face(t), ['nz', ...cut.map((s) => s + 'x')]));
  }
  // Panels: along both walls, one at the end of each arm.
  const p = 0.03;
  along(m, [1, 0, 0], () => box(m, [-X + 0.05, 0, -Z + 0.02], [X - 0.03, y, -Z + 0.02 + p], face(side), ['py']));
  along(m, [0, 0, 1], () => box(m, [-X + 0.02, 0, -Z + 0.02], [-X + 0.02 + p, y, Z - 0.03], face(side), ['py']));
  along(m, [0, 1, 0], () => {
    box(m, [X - 0.03 - p, 0, -Z + 0.05], [X - 0.03, y, i - 0.03], face(side, 0.96), ['py', 'nz']);
    box(m, [-X + 0.05, 0, Z - 0.03 - p], [i - 0.03, y, Z - 0.03], face(side, 0.96), ['py', 'nx']);
  });
  // The frame under the top's inner edges, the drawer case at the right.
  along(m, [1, 0, 0], () => box(m, [i - 0.055, 0.62, i - 0.055], [0.44, y, i - 0.03], face(side, 0.9), ['py']));
  along(m, [0, 0, 1], () => box(m, [i - 0.055, 0.62, i - 0.03], [i - 0.03, y, Z - 0.06], face(side, 0.9), ['py']));
  const [a, b, lo] = [0.44, X - 0.06, 0.5];
  box(m, [a, lo, -Z + 0.05], [b, y, i - 0.045], face(side, 0.9), ['py', 'nz']);
  const metal = hex(look.metal);
  for (let k = 0; k < (level < 2 ? 2 : 0); k++) {
    const [q0, q1] = [lo + 0.012 + k * 0.12, lo + 0.012 + k * 0.12 + 0.108];
    box(m, [a + 0.012, q0, i - 0.045], [b - 0.008, q1, i - 0.03], face(woodTone(wood, r, WOOD, seed + 30 + k), 1.05), ['nz']);
    if (level === 0) box(m, [(a + b) / 2 - 0.06, (q0 + q1) / 2 - 0.006, i - 0.03], [(a + b) / 2 + 0.06, (q0 + q1) / 2 + 0.006, i - 0.014], metal, ['nz']);
  }
});

/** A heavy tavern table: thick planks with clipped corners on a deep closed frame, boards between four stout legs that widen to the floor. `g.boxes`. `look`: `wood`, `dark`, `iron`. */
export const tavernTableMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const r = rng(seed);
  const [T, C] = [0.09, 0.22];
  const y = h - T;
  const dark = woodTone(hex(look.dark), r, WOOD, seed + 2);
  const wood = (k = 1) => (p, v) => scale3(dark(p), k * (v[1] < -0.5 ? 0.5 : v[1] > 0.5 ? 1.08 : 1));
  // A body with clipped corners: `P` its outline [[x, z] …], from `lo` to `hi`.
  const slab = (P, lo, hi, tone, { top = true, shut = [] } = {}) => {
    const mx = P.reduce((t, p) => t + p[0], 0) / P.length;
    const mz = P.reduce((t, p) => t + p[1], 0) / P.length;
    if (top) sheet(m, P.map(([x, z]) => [x, hi, z]), [0, 1, 0], (p) => scale3(tone(p), 1.05));
    sheet(m, P.map(([x, z]) => [x, lo, z]), [0, -1, 0], (p) => scale3(tone(p), 0.5));
    for (let i = 0; i < P.length; i++) {
      const [p, q] = [P[i], P[(i + 1) % P.length]];
      if (shut.some((z) => Math.abs(p[1] - z) < 1e-4 && Math.abs(q[1] - z) < 1e-4)) continue;
      let n = [q[1] - p[1], 0, p[0] - q[0]];
      if (n[0] * (p[0] - mx) + n[2] * (p[1] - mz) < 0) n = n.map((v) => -v);
      quadN(m, [p[0], lo, p[1]], [q[0], lo, q[1]], [q[0], hi, q[1]], [p[0], hi, p[1]], n, (v) => scale3(tone(v), 0.9));
    }
  };
  // The planks, each cut to the clipped outline.
  const count = level === 0 ? 7 : 1;
  const reach = (z) => X - Math.max(0, Math.abs(z) - (Z - C));
  along(m, [1, 0, 0], () => {
    for (let k = 0; k < count; k++) {
      const [z0, z1] = [-Z + (d * k) / count + (k ? 0.003 : 0), -Z + (d * (k + 1)) / count - (k < count - 1 ? 0.003 : 0)];
      const zs = [z0, ...[-(Z - C), Z - C].filter((z) => z > z0 + 1e-4 && z < z1 - 1e-4), z1];
      slab([...zs.map((z) => [reach(z), z]), ...[...zs].reverse().map((z) => [-reach(z), z])], y, h, woodTone(hex(look.wood), r, WOOD, seed + 10 + k));
    }
    // The frame under them, drawn in a little.
    const [fx, fz, fc] = [X - 0.045, Z - 0.045, C - 0.02];
    slab([[fx, -fz + fc], [fx, fz - fc], [fx - fc, fz], [-fx + fc, fz], [-fx, fz - fc], [-fx, -fz + fc], [-fx + fc, -fz], [fx - fc, -fz]], 0.5, y + 0.002, (p) => scale3(dark(p), 1), { top: false });
  });
  // Boards between the legs, set back a little.
  along(m, [1, 0, 0], () => box(m, [-0.82, 0.26, -0.6], [0.82, 0.5, 0.6], wood(0.86), level < 2 ? ['py'] : ['ny', 'py']));
  // The legs, wider at the floor.
  along(m, [0, 1, 0], () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const at = (hx, hz, v, ox, oz) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [sx * ox + a * hx, v, sz * oz + b * hz]);
      const rows = [at(0.17, 0.155, 0, 0.87, 0.57), at(0.135, 0.125, 0.505, 0.8, 0.52)];
      skin(m, rows, wood(0.92), { wrap: true, seam: () => true });
    }
  });
  if (level === 0) {
    const iron = hex(look.iron);
    // Nails along both ends.
    for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) { const z = (k - 3) * (d / 7); box(m, [sx * (X - 0.24) - 0.013, h - 0.004, z - 0.013], [sx * (X - 0.24) + 0.013, h + 0.0015, z + 0.013], iron, ['ny']); }
  }
});
