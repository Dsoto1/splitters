// The railway (kit-prop type `train`, docs/CONTENT_PIPELINE.md, "Kit props"; the Steam Train, 2026-12-28): a small steam
// locomotive as the frontier knew them, a bell, a lamp and a balloon stack on a black boiler, and the flat wagon it pulls.
// Its front looks towards -z, its wheels stand on y = 0 (the top of the rails). Paint and brass are vertex colours; nothing
// glows, no marks, no text.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { norm } from '../env/mesh.mjs';
import { Mesh, bar, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, sheet, tube } from './vessel.mjs';
import { apart } from './coplanar.mjs';

/** How far a layer stands off what is under it at the middle and the far level (m): the depth buffer tells no less apart from there (kit/coplanar.mjs). */
const APART = [0, 0.0085, 0.033];

const RUST = [0.17, 0.065, 0.025];
const AXES = { x: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], y: [[0, 1, 0], [0, 0, 1], [1, 0, 0]], z: [[0, 0, 1], [1, 0, 0], [0, 1, 0]] };

/**
 * A turned part on the axis `ax` ('x', 'y', 'z') through `o`: its outline [[radius, along], …], followed so that what is
 * outside lies to the left (a rim towards more `along`, a front face towards the axis). Smooth round it, a crease at
 * every corner of the outline. `colour(p, n, row)`; `phase` turns it.
 */
export function turned(m, ax, o, rows, seg, colour, { phase = 0, to = Math.PI * 2 } = {}) {
  const [A, U, V] = AXES[ax];
  const at = (a, r, t) => [0, 1, 2].map((k) => o[k] + A[k] * t + (U[k] * Math.cos(a) + V[k] * Math.sin(a)) * r);
  for (let i = 0; i + 1 < rows.length; i++) {
    const [[r0, t0], [r1, t1]] = [rows[i], rows[i + 1]];
    const L = Math.hypot(r1 - r0, t1 - t0) || 1;
    const [nr, na] = [(t1 - t0) / L, (r0 - r1) / L];
    const normal = (a) => [0, 1, 2].map((k) => A[k] * na + (U[k] * Math.cos(a) + V[k] * Math.sin(a)) * nr);
    const col = typeof colour === 'function' ? (p, n) => colour(p, n, i) : () => colour;
    const put = (a, r, t) => { const [p, n] = [at(a, r, t), normal(a)]; return m.vertex(p, n, [0, 0], col(p, n)); };
    const ang = (k) => phase + (k / seg) * to;
    const around = to > 6.28;
    // (U, V, A) is right-handed: round towards V, then along A, is outward. Neighbours in a row share their corners.
    const ring = (r, t) => { const ids = Array.from({ length: around ? seg : seg + 1 }, (_, k) => put(ang(k), r, t)); return (k) => ids[k % ids.length]; };
    if (r0 > 1e-6 && r1 > 1e-6) { const [q, w] = [ring(r0, t0), ring(r1, t1)]; for (let k = 0; k < seg; k++) m.quad(q(k), q(k + 1), w(k + 1), w(k)); }
    else if (r0 > 1e-6) { const q = ring(r0, t0); const flat = Math.abs(t1 - t0) < 1e-6 ? put(0, 0, t1) : null; for (let k = 0; k < seg; k++) m.tri(q(k), q(k + 1), flat ?? put(ang(k + 0.5), 0, t1)); }
    else { const w = ring(r1, t1); const flat = Math.abs(t1 - t0) < 1e-6 ? put(0, 0, t0) : null; for (let k = 0; k < seg; k++) m.tri(flat ?? put(ang(k + 0.5), 0, t0), w(k + 1), w(k)); }
  }
}

/** The colours both have: paint that chips and dulls, iron that rusts from the ground up, brass, planks. */
export function paints(seed, look) {
  const [n1, n2] = [noise3(seed + 3), noise3(seed + 23)];
  const [iron, steel, paint, trim, brass, wood, dark] = ['iron', 'steel', 'paint', 'trim', 'brass', 'wood', 'dark'].map((k) => hex(look[k] ?? '#808080'));
  const rusty = (p, k) => clamp01((look.rust ?? 0.2) * k * (0.35 + 1.1 * n2(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1) + 0.5 * n1(p[0] * 11, p[1] * 11, p[2] * 11)));
  const soot = (p) => 1 - 0.1 * clamp01(0.5 + n1(p[0] * 1.7, p[1] * 1.7, p[2] * 1.7));
  const coat = (c, wear) => (k = 1) => (p) => scale3(mix3(c, RUST, rusty(p, wear)), k * soot(p) * groundShade(p[1], 0.7, 0.62));
  const plank = (tone, k = 1) => (p) => scale3(mix3(wood, dark, clamp01(tone + 0.35 * n1(p[0] * 7, p[1] * 7, p[2] * 2.5))), k * groundShade(p[1], 0.5, 0.7));
  return { boiler: coat(hex(look.boiler ?? look.iron), 0.6), roof: coat(hex(look.roof ?? look.iron), 0.7), sill: coat(hex(look.sill ?? look.paint ?? '#808080'), 0.35), iron: coat(iron, 0.8), steel: coat(steel, 0.5), paint: coat(paint, 0.55), trim: coat(trim, 0.45), brass: coat(brass, 0.12), plank, black: scale3(iron, 0.35), look };
}

/** Turns a finished piece half round: it is drawn with its front towards +z and stands with it towards -z. */
export function turnRound(m) {
  for (let i = 0; i < m.P.length; i += 3) for (const q of [m.P, m.N]) for (const k of [0, 2]) q[i + k] = -q[i + k];
  return m;
}

/**
 * A wheel on the axle at height `r`, its outer face towards `s` (±1 on x), `x0` to `x1` from the middle: a tyre, a rim,
 * spokes and a hub over a dark disc, or from afar a plain disc.
 */
export function wheel(m, s, x0, x1, z, r, c, level, { spokes = 0, turn = 0, weight = false } = {}) {
  const seg = [spokes ? 18 : 11, spokes ? 9 : 7, spokes ? 7 : 5][level];
  const o = [0, r, z];
  const down = { phase: Math.PI }; // (A corner at the bottom at every level: with few sides the wheel still reaches the rail, and nothing sinks.)
  const mir = (rows) => (s > 0 ? rows : rows.map(([a, t]) => [a, -t]).reverse());
  // (For the wheel on the other side the outline is mirrored and followed backwards, so it still faces outward.)
  if (level === 2) { turned(m, 'x', o, mir(spokes ? [[r, x0], [r, x1], [0, x1]] : [[r, x1], [0, x1]]), seg, (p, n) => (Math.abs(n[0]) < 0.5 ? c.steel(0.8) : c.wheel(0.8))(p), down); return; }
  if (level === 0) turned(m, 'x', o, mir([[0, x0], [r, x0]]), seg, (p) => c.iron(0.5)(p), down);
  const [rim, hub, deep] = [r * 0.82, r * 0.24, x0 + (x1 - x0) * 0.35];
  const paint = [c.steel(0.95), c.steel(1.05), c.iron(0.5), spokes && level === 0 ? c.iron(0.45) : c.wheel(0.8)];
  const rows = level ? [[r, x0], [r, x1], [rim, x1], [0, x1]] : [[r, x0], [r, x1], [rim, x1], [rim, deep], [0, deep]];
  const k = rows.length - 2;
  turned(m, 'x', o, mir(rows), seg, (p, n, i) => (level ? [paint[0], paint[1], c.wheel(0.75)] : paint)[s > 0 ? i : k - i](p), down);
  if (level) { turned(m, 'x', o, mir([[hub * 1.3, x1 + 0.02], [0, x1 + 0.02]]), 6, (p) => c.steel(0.9)(p)); return; }
  for (let i = 0; i < spokes; i++) {
    const a = turn + ((i + 0.5) / spokes) * Math.PI * 2;
    const [d, e] = [[0, Math.sin(a), Math.cos(a)], [0, Math.cos(a), -Math.sin(a)]];
    const at = (k0, w, x) => [s * x, r + d[1] * k0 + e[1] * w, z + d[2] * k0 + e[2] * w];
    const [w0, w1, xf] = [r * 0.062, r * 0.044, x1 - 0.018];
    quadN(m, at(hub * 0.8, -w0, xf), at(rim, -w1, xf), at(rim, w1, xf), at(hub * 0.8, w0, xf), [s, 0, 0], c.wheel(1));
    for (const q of [-1, 1]) quadN(m, at(hub * 0.8, q * w0, xf), at(rim, q * w1, xf), at(rim, q * w1, deep), at(hub * 0.8, q * w0, deep), [0, e[1] * q, e[2] * q], c.wheel(0.75));
  }
  turned(m, 'x', o, mir([[hub, deep], [hub, x1 + 0.03], [0, x1 + 0.03]]), 10, (p) => c.wheel(0.9)(p));
  if (weight) { // The counterweight, between the spokes on the side away from the crank.
    const n = 5;
    const arc = (k0) => Array.from({ length: n + 1 }, (_, i) => { const a = turn + Math.PI + (i / n - 0.5) * 1.9; return [s * (x1 - 0.008), r + Math.sin(a) * k0, z + Math.cos(a) * k0]; });
    sheet(m, arc(rim * 0.99), [s, 0, 0], c.wheel(0.85));
  }
}

/**
 * A steam locomotive. `size` [across the roof, to the top of the stack, over the couplers]. `g`: `boiler` [height of its
 * middle, radius], `deck` the footplate's top, `boxes` what it collides as.
 */
export function locomotiveMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.trim;
  const near = level === 0;
  const [W, D] = [w / 2, d / 2];
  const [cy, br] = g.boiler;
  const top = g.deck;
  const seg = [22, 12, 8][level];
  const O = [0, cy, 0];
  const pane = scale3(hex(look.glass ?? '#1c2a30'), 1);
  const cab = { x: 1.42, z0: -2.62, z1: -0.72, eave: 3.46 };

  // The frame between the wheels, the footplate along both sides, the beams across its ends.
  box(m, [-0.66, 0.42, -3.1], [0.66, top - 0.12, 2.76], c.iron(0.55), near ? ['py'] : ['py', 'ny']);
  const plate = [[-1.46, top - 0.12, -3.2], [1.46, top, 2.8]];
  box(m, ...plate, (p, n) => (Math.abs(n[0]) > 0.5 || Math.abs(n[2]) > 0.5 ? c.trim(0.95)(p) : c.iron(n[1] < 0 ? 0.5 : 1.05)(p)), level === 2 ? ['ny'] : []);
  for (const z of [-3.15, 2.8]) box(m, [-1.36, 0.72, z - 0.08], [1.36, top - 0.03, z + 0.12], c.trim(1), z > 0 ? ['nz'] : ['pz']);

  // The boiler, its smokebox and door.
  const [z0, z1, zs, front] = [cab.z1 - 0.04, 1.78, 1.78, 2.72];
  const bands = near ? [-0.1, 0.62, 1.32] : [];
  const rows = [[br, z0]];
  for (const z of bands) rows.push([br, z], [br + 0.018, z + 0.03], [br, z + 0.06]);
  if (level < 2) rows.push([br, z1]);
  if (level < 2) turned(m, 'z', O, rows, seg, (p, n, i) => (i % 3 ? c.brass(1)(p) : c.boiler(1)(p)));
  const sb = br + 0.05;
  turned(m, 'z', O, near ? [[br, zs], [sb, zs], [sb, front], [sb - 0.06, front + 0.02], [0.6, front + 0.02], [0.57, front + 0.07], [0.3, front + 0.12], [0, front + 0.14]] : level === 1 ? [[br, zs], [sb, zs], [sb, front], [0, front + 0.1]] : [[br, z0], [sb, front], [0, front + 0.1]], seg, (p, n, i) => (level === 2 && i === 0 ? c.boiler(0.95) : c.iron(i < 2 ? 0.8 : i < 4 ? 0.72 : 0.92))(p));
  if (near) { // The door's hinges and its handle.
    for (const y of [-0.22, 0.22]) box(m, [-0.62, cy + y - 0.03, front + 0.05], [0.1, cy + y + 0.03, front + 0.125], c.steel(0.7), ['nz']);
    turned(m, 'z', [0, cy, front + 0.1], [[0.05, 0], [0.05, 0.1], [0, 0.1]], 8, c.brass(1));
    bar(m, [0, cy, front + 0.17], [0.13, cy - 0.17, front + 0.17], 0.03, c.brass(1), { ends: true });
  }
  // The firebox below its back end, the saddle below its front.
  box(m, [-0.62, top, cab.z1], [0.62, cy - 0.45, 0.35], c.iron(0.7), level === 2 ? ['ny', 'py', 'nz', 'pz'] : ['ny', 'py', 'nz']);
  box(m, [-0.5, top, 1.92], [0.5, cy - 0.55, 2.6], c.iron(0.65), ['ny', 'py']);

  // On top of it: the balloon stack, the bell, the sand dome, the steam dome with its whistle.
  const back = cy + br;
  const stack = near
    ? [[0.36, back - 0.1], [0.33, back + 0.06], [0.2, back + 0.14], [0.2, back + 0.5], [0.47, h - 0.44], [0.47, h - 0.36], [0.27, h - 0.06], [0.31, h - 0.05], [0.31, h], [0.25, h], [0.22, h - 0.14], [0, h - 0.14]]
    : [[0.3, back - 0.1], [0.2, back + 0.14], [0.2, back + 0.5], [0.47, h - 0.4], [0.28, h], [0, h - 0.05]];
  if (level === 2) stack.splice(0, 5, [0.24, back - 0.02], [0.24, back + 0.5], [0.45, h - 0.4], [0.28, h], [0, h - 0.02]);
  turned(m, 'y', [0, 0, 2.24], stack, [16, 9, 5][level], (p, n, i) => (i >= stack.length - (near ? 3 : 2) ? c.black : c.iron(near && (i === 1 || i === 4 || i === 7) ? 1.15 : 0.85)(p)));
  const dome = (z, rad, high, col) => turned(m, 'y', [0, 0, z], near
    ? [[rad * 1.18, back - 0.09], [rad * 1.12, back + 0.05], [rad, back + 0.09], [rad, back + high * 0.6], [rad * 0.86, back + high * 0.82], [rad * 0.5, back + high * 0.96], [0, back + high]]
    : [[rad * 1.05, back - 0.09], [rad, back + high * 0.65], [0, back + high]], [16, 9, 5][level], (p, n, i) => (near && i < 2 ? c.brass(0.9)(p) : col(p)));
  dome(1.12, 0.27, 0.5, c.paint(1));
  dome(-0.12, 0.31, 0.62, c.brass(1));
  if (near) {
    turned(m, 'y', [0, 0, -0.12], [[0.035, back + 0.58], [0.035, back + 0.74], [0.05, back + 0.75], [0.05, back + 0.86], [0, back + 0.88]], 8, c.brass(1.05));
    for (const s of [-1, 1]) bar(m, [s * 0.23, back - 0.06, 0.52], [s * 0.2, back + 0.42, 0.52], 0.045, c.iron(0.9), { up: [0, 0, 1] });
    bar(m, [-0.24, back + 0.43, 0.52], [0.24, back + 0.43, 0.52], 0.06, c.iron(0.9), { ends: true });
    turned(m, 'y', [0, 0, 0.52], [[0.17, back + 0.12], [0.15, back + 0.17], [0.1, back + 0.3], [0.08, back + 0.37], [0, back + 0.41]], 12, c.brass(1.05));
    turned(m, 'y', [0, 0, 0.52], [[0, back + 0.13], [0.17, back + 0.12]], 12, c.brass(0.4));
  } else if (level === 1) box(m, [-0.14, back, 0.42], [0.14, back + 0.42, 0.62], c.brass(0.95), ['ny']);
  // The lamp before the stack: a box on a bracket, a pale lens in a brass ring.
  const ly = back + 0.05;
  if (near) box(m, [-0.2, ly - 0.12, 2.5], [0.2, ly, 2.68], c.iron(0.7), ['ny']);
  box(m, [-0.23, ly, 2.46], [0.23, ly + 0.46, 2.84], c.paint(0.95), level ? ['ny'] : []);
  if (near) {
    turned(m, 'z', [0, ly + 0.23, 2.84], [[0.205, 0], [0.205, 0.05], [0.175, 0.05], [0.175, 0.02]], 16, c.brass(1.05));
    fan(m, Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return [Math.cos(a) * 0.176, ly + 0.23 + Math.sin(a) * 0.176, 2.862]; }), [0, 0, 1], (p, n, mid) => scale3(hex('#d9d2b4'), mid ? 1 : 0.7));
    turned(m, 'y', [0, 0, 2.65], [[0.13, ly + 0.46], [0.13, ly + 0.52], [0.05, ly + 0.58], [0, ly + 0.58]], 8, c.brass(0.95));
  } else if (level === 1) quadN(m, [-0.16, ly + 0.07, 2.845], [0.16, ly + 0.07, 2.845], [0.16, ly + 0.39, 2.845], [-0.16, ly + 0.39, 2.845], [0, 0, 1], scale3(hex('#d9d2b4'), 0.8));

  // The cab: panelled sides, windows with dark panes, an arched roof over it.
  const cw = (k = 1) => (p) => scale3(c.paint(k)(p), 0.86 + 0.14 * clamp01((p[1] - top) / 1.2));
  box(m, [-cab.x, top, cab.z0], [cab.x, cab.eave, cab.z1], cw(1), ['ny', 'py']);
  const window = (s, axis, a0, a1, y0, y1, at) => {
    // (`axis` x: on a side wall, from z a0 to a1; z: on the front or back wall, from x a0 to a1.)
    const n = axis === 'x' ? [s, 0, 0] : [0, 0, s];
    const P = (a, y, out) => (axis === 'x' ? [at + s * out, y, a] : [a, y, at + s * out]);
    quadN(m, P(a0, y0, 0.006), P(a1, y0, 0.006), P(a1, y1, 0.006), P(a0, y1, 0.006), n, (p) => scale3(pane, 0.8 + 0.8 * clamp01((p[1] - y0) / (y1 - y0))));
    if (!near) return;
    const f = 0.055;
    const lo = (u0, u1, v0, v1, o) => { const [p, q] = [P(u0, v0, 0), P(u1, v1, o)]; return [p.map((k, i) => Math.min(k, q[i])), p.map((k, i) => Math.max(k, q[i]))]; };
    const skip = axis === 'x' ? [s > 0 ? 'nx' : 'px'] : [s > 0 ? 'nz' : 'pz'];
    box(m, ...lo(a0 - f, a1 + f, y1, y1 + f, 0.034), c.trim(1), skip);
    box(m, ...lo(a0 - f - 0.02, a1 + f + 0.02, y0 - f, y0, 0.05), c.trim(1.05), skip);
    for (const [u0, u1] of [[a0 - f, a0], [a1, a1 + f], ...(axis === 'x' ? [[(a0 + a1) / 2 - 0.025, (a0 + a1) / 2 + 0.025]] : [])]) box(m, ...lo(u0, u1, y0, y1, 0.03), c.trim(0.95), [...skip, 'py', 'ny']);
  };
  for (const s of [-1, 1]) {
    window(s, 'x', -2.28, -1.06, 2.36, 3.12, s * cab.x);
    window(1, 'z', s > 0 ? 0.98 : -1.28, s > 0 ? 1.28 : -0.98, 2.42, 3.1, cab.z1);
    window(-1, 'z', s > 0 ? 0.3 : -1.1, s > 0 ? 1.1 : -0.3, 2.42, 3.1, cab.z0);
    if (near) {
      // A moulding below the window, corner strips, a brass rail to hold on to, two steps up.
      const strip = (z, y0, y1) => box(m, [Math.min(s * cab.x, s * (cab.x + 0.022)), y0, z - 0.035], [Math.max(s * cab.x, s * (cab.x + 0.022)), y1, z + 0.035], c.trim(1), [s > 0 ? 'nx' : 'px', 'ny', 'py']);
      for (const z of [cab.z0 + 0.036, cab.z1 - 0.036]) strip(z, top, cab.eave);
      for (const y of [top + 0.05, 2.12]) box(m, [Math.min(s * cab.x, s * (cab.x + 0.018)), y, cab.z0 + 0.075], [Math.max(s * cab.x, s * (cab.x + 0.018)), y + 0.05, cab.z1 - 0.075], c.brass(0.9), [s > 0 ? 'nx' : 'px', 'nz', 'pz']);
      bar(m, [s * (cab.x + 0.07), 1.35, cab.z0 - 0.1], [s * (cab.x + 0.07), 2.5, cab.z0 - 0.1], 0.032, c.brass(1), { ends: true });
      for (const y of [1.4, 2.45]) bar(m, [s * (cab.x + 0.07), y, cab.z0 - 0.1], [s * (cab.x - 0.04), y, cab.z0 + 0.02], 0.026, c.brass(0.9));
      for (const y of [0.36, 0.7]) box(m, [Math.min(s * 1.1, s * 1.48), y, -3.02], [Math.max(s * 1.1, s * 1.48), y + 0.045, -2.72], c.iron(0.9));
      for (const z of [-2.99, -2.75]) box(m, [Math.min(s * 1.115, s * 1.145), 0.37, z - 0.02], [Math.max(s * 1.115, s * 1.145), top - 0.1, z + 0.02], c.iron(0.7), ['py']);
    }
  }
  const arch = (k, up) => { const n = [8, 4, 2][level]; return Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [W * k * t, cab.eave - 0.12 + up + (g.roof - cab.eave + 0.05) * Math.cos((t * Math.PI) / 2) ** 0.8]; }); };
  const [over, under] = [arch(1, 0.075), arch(0.985, 0)];
  const [rz0, rz1] = [cab.z0 - 0.42, cab.z1 + 0.34];
  for (let i = 0; i + 1 < over.length; i++) {
    const [a, b, e, f] = [over[i], over[i + 1], under[i], under[i + 1]];
    const n = [-(b[1] - a[1]), b[0] - a[0], 0];
    quadN(m, [a[0], a[1], rz0], [b[0], b[1], rz0], [b[0], b[1], rz1], [a[0], a[1], rz1], n, c.roof(1));
    if (level < 2) quadN(m, [e[0], e[1], rz0], [f[0], f[1], rz0], [f[0], f[1], rz1], [e[0], e[1], rz1], [-n[0], -n[1], 0], c.iron(0.45));
    for (const [z, k] of [[rz0, -1], [rz1, 1]]) quadN(m, [e[0], e[1], z], [f[0], f[1], z], [b[0], b[1], z], [a[0], a[1], z], [0, 0, k], c.trim(0.9));
    // The wall under the arch, front and back.
    {
      const x = [e, f].map((q) => Math.max(-cab.x, Math.min(cab.x, q[0])));
      if (x[1] - x[0] > 0.01) {
        const y = x.map((q) => Math.max(cab.eave, e[1] + ((f[1] - e[1]) * (q - e[0])) / (f[0] - e[0])));
        for (const [z, k] of [[cab.z0, -1], [cab.z1, 1]]) quadN(m, [x[0], cab.eave, z], [x[1], cab.eave, z], [x[1], y[1], z], [x[0], y[0], z], [0, 0, k], cw(1));
      }
    }
  }
  for (const s of [-1, 1]) { const [a, e] = [over[s > 0 ? over.length - 1 : 0], under[s > 0 ? under.length - 1 : 0]]; quadN(m, [a[0], a[1], rz0], [a[0], a[1], rz1], [e[0], e[1], rz1], [e[0], e[1], rz0], [s, 0, 0], c.trim(0.9)); }
  if (near) box(m, [-0.42, g.roof - 0.06, -2.15], [0.42, g.roof + 0.1, -1.25], c.roof(0.85), ['ny']);

  // The coal bunker behind the cab, heaped.
  const [bz0, bz1, by] = [-3.18, cab.z0, 2.02];
  box(m, [-1.24, top, bz0], [1.24, by, bz1], cw(0.98), ['ny', 'py', 'pz']);
  if (near) for (const s of [-1, 1]) box(m, [Math.min(s * 1.24, s * 1.16), by, bz0], [Math.max(s * 1.24, s * 1.16), by + 0.04, bz1], c.trim(1), ['ny', 'pz']);
  if (near) box(m, [-1.16, by, bz0], [1.16, by + 0.04, bz0 + 0.07], c.trim(1), ['ny', 'nx', 'px']);
  const [cu, cv] = [[9, 3], [4, 2], [1, 1]][level];
  const coal = Array.from({ length: cv + 1 }, (_, j) => Array.from({ length: cu + 1 }, (_, i) => {
    const [a, b] = [i / cu, j / cv];
    const heap = Math.sin(Math.PI * (0.08 + 0.84 * a)) * (0.5 + 0.5 * Math.min(1, b * 1.6));
    return [-1.16 + 2.32 * a, by - 0.1 + 0.34 * heap + (level === 2 ? 0 : r.jitter(0.055)), bz0 + 0.05 + (bz1 - bz0 - 0.05) * b];
  }));
  for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) {
    const [a, b, e, f] = [coal[j][i], coal[j][i + 1], coal[j + 1][i + 1], coal[j + 1][i]];
    const tone = level === 2 ? 0.9 : r.range(0.55, 1.35);
    const col = scale3(hex('#1b1a1c'), tone);
    triN(m, a, b, e, [0, 1, 0], col);
    triN(m, a, e, f, [0, 1, 0], scale3(col, level === 2 ? 1 : 0.8));
  }

  // Wheels: two pairs driven and coupled, two small pairs under the cylinders.
  const [dr, dz] = [0.56, [-0.24, -1.58]];
  const crank = -1.9;
  const pin = (z) => [dr + Math.sin(crank) * 0.27, z + Math.cos(crank) * 0.27];
  for (const s of [-1, 1]) {
    for (const z of dz) wheel(m, s, 0.8, 0.96, z, dr, c, level, { spokes: 9, turn: crank, weight: true });
    for (const z of [1.14, 2.1, -2.78]) wheel(m, s, 0.8, 0.93, z, 0.34, c, level, {});
    // The cylinder and what it drives.
    const X = 1.28;
    const cyl = [[0, 1.24], [0.3, 1.24], [0.3, 2.16], [0, 2.16]];
    turned(m, 'z', [s * X, 0.74, 0], near ? [[0, 1.24], [0.31, 1.24], [0.31, 1.32], [0.275, 1.32], [0.275, 2.08], [0.31, 2.08], [0.31, 2.16], [0.12, 2.16], [0.12, 2.2], [0, 2.2]] : level === 1 ? cyl : cyl.slice(1), [13, 8, 5][level], (p, n, i) => (near ? (i === 3 ? c.paint(0.95) : i > 6 ? c.brass(0.9) : c.iron(0.95)) : i === 2 - level ? c.paint(0.95) : c.iron(0.9))(p));
    if (near) {
      box(m, [Math.min(s * 1.04, s * 1.5), 0.98, 1.36], [Math.max(s * 1.04, s * 1.5), top - 0.12, 2.04], c.iron(0.85), ['py']);
      const rod = c.steel(1.25);
      bar(m, [s * X, 0.74, 0.62], [s * X, 0.74, 1.25], 0.05, rod);
      for (const y of [0.62, 0.86]) bar(m, [s * X, y, 0.42], [s * X, y, 1.26], 0.04, c.steel(0.95), { ends: true });
      box(m, [Math.min(s * 1.2, s * 1.36), 0.63, 0.54], [Math.max(s * 1.2, s * 1.36), 0.85, 0.76], c.steel(1));
      const [p0, p1] = dz.map(pin);
      // (The connecting rod lies outside the coupling rod, both on the pin.)
      const long = (a, b, x0, x1, hh) => { const u = norm([0, b[0] - a[0], b[1] - a[1]]); const v = [0, u[2], -u[1]]; const at = (q, k, x) => [s * x, q[0] + v[1] * k, q[1] + v[2] * k]; for (const k of [-1, 1]) quadN(m, at(a, k * hh, x0), at(b, k * hh, x0), at(b, k * hh, x1), at(a, k * hh, x1), [0, v[1] * k, v[2] * k], rod); quadN(m, at(a, -hh, x1), at(b, -hh, x1), at(b, hh, x1), at(a, hh, x1), [s, 0, 0], rod); quadN(m, at(a, -hh, x0), at(b, -hh, x0), at(b, hh, x0), at(a, hh, x0), [-s, 0, 0], rod); };
      long(p1, p0, 1.04, 1.1, 0.052);
      long(p0, [0.74, 0.65], 1.15, 1.2, 0.055);
      for (const [y, z] of [p0, p1]) { const rows2 = [[0.085, 0.95], [0.085, z === p0[1] ? 1.23 : 1.13], [0, z === p0[1] ? 1.23 : 1.13]]; turned(m, 'x', [0, y, z], s > 0 ? rows2 : rows2.map(([q, t]) => [q, -t]).reverse(), 9, c.steel(1.1)); }
    } else if (level === 1) {
      const [p0, p1] = dz.map(pin);
      bar(m, [s * 1.07, ...p1], [s * 1.07, ...p0], 0.09, c.steel(1.15));
      bar(m, [s * 1.18, ...p0], [s * X, 0.74, 1.25], 0.08, c.steel(1.15));
    }
    // A rail along the boiler.
    if (near) {
      bar(m, [s * (br + 0.1), cy + 0.22, z0 + 0.05], [s * (br + 0.1), cy + 0.22, front - 0.12], 0.028, c.brass(1), { ends: true });
      for (const z of [-0.35, 1.0, front - 0.2]) bar(m, [s * (br - 0.06), cy + 0.22, z], [s * (br + 0.1), cy + 0.22, z], 0.03, c.brass(0.9));
    }
  }

  // The pilot: slats from the beam down to a rail bent to a point.
  const [pz0, pz1, py] = [2.92, D, 0.12];
  const foot = (x, lift = 0) => [x * 1.08, py + lift, pz0 + 0.02 + (pz1 - pz0 - 0.05) * (1 - Math.abs(x) / 1.05)];
  if (level < 2) {
    const n = near ? 13 : 7;
    for (let i = 0; i < n; i++) { const x = -1.05 + (2.1 * i) / (n - 1); bar(m, foot(x), [x * 0.86, 0.86, pz0 - 0.02], near ? 0.06 : 0.1, c.trim(near ? r.range(0.88, 1.04) : 0.9), { up: [0, 0, 1] }); }
    for (const s of [-1, 1]) bar(m, foot(s * 1.05, s * 0.004), foot(0, s * 0.004), near ? 0.075 : 0.09, c.trim(0.85), { ends: true });
    box(m, [-0.95, 0.8, pz0 - 0.03], [0.95, 0.92, pz0 + 0.07], c.trim(1), ['nz']);
  } else for (const s of [-1, 1]) quadN(m, foot(s * 1.05), foot(0), [0, 0.86, pz0], [s * 0.9, 0.86, pz0], [s, 0.6, 1.4], c.trim(0.75));
  // The coupler behind.
  {
    box(m, [-0.09, 0.8, -D + 0.12], [0.09, 0.95, -3.2], c.iron(0.8), ['pz']);
    turned(m, 'y', [0, 0, -D + 0.12], level === 2 ? [[0.12, 0.75], [0.12, 1.0]] : [[0, 0.75], [0.12, 0.75], [0.12, 1.0], [0, 1.0]], [10, 6, 4][level], c.iron(0.9));
  }
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}

/** Side sills and end sills, a pair of beams down the middle and truss rods under them, of a wagon with its floor at `top`: `X` half its width, `E` half its length, `rods` whether it has the truss rods. */
export function underframe(m, c, level, { X, E, top, rods = true }) {
  const near = level === 0;
  for (const s of [-1, 1]) along(m, [0, 0, 1], () => box(m, [Math.min(s * X, s * (X - 0.12)), top - 0.34, -E + 0.01], [Math.max(s * X, s * (X - 0.12)), top - 0.07, E - 0.01], c.sill(1), near ? ['py'] : ['py', s > 0 ? 'nx' : 'px']));
  for (const s of [-1, 1]) along(m, [1, 0, 0], () => box(m, [-X + 0.001, top - 0.4, Math.min(s * (E - 0.02), s * (E + 0.1))], [X - 0.001, top - 0.05, Math.max(s * (E - 0.02), s * (E + 0.1))], c.sill(0.92)));
  if (level < 2) along(m, [0, 0, 1], () => box(m, [-0.3, top - 0.42, -E + 0.02], [0.3, top - 0.09, E - 0.02], c.sill(0.6), ['py', 'pz', 'nz']));
  if (near) quadN(m, [-X + 0.1, top - 0.075, -E], [X - 0.1, top - 0.075, -E], [X - 0.1, top - 0.075, E], [-X + 0.1, top - 0.075, E], [0, -1, 0], c.plank(0.8, 0.45));
  if (near && rods) for (const x of [-0.85, 0.85]) {
    const path = [[-2.95, top - 0.3], [-0.75, top - 0.62], [0.75, top - 0.62], [2.95, top - 0.3]];
    tube(m, path.map(([z, y]) => [x, y, z]), 0.02, 4, c.steel(0.9), { flat: true });
    for (const z of [-0.75, 0.75]) box(m, [x - 0.05, top - 0.6, z - 0.05], [x + 0.05, top - 0.07, z + 0.05], c.sill(0.7), ['py']);
  }
}

/** Two trucks of four wheels: side frames with springs, axle boxes. `zs`: how far from the middle they stand. */
export function trucks(m, c, level, zs = 2.15) {
  const near = level === 0;
  for (const t of [-1, 1]) {
    const zc = t * zs;
    if (level < 2) box(m, [-0.95, 0.5, zc - 0.16], [0.95, 0.72, zc + 0.16], c.iron(0.55), ['py']);
    for (const s of [-1, 1]) {
      for (const z of [zc - 0.52, zc + 0.52]) {
        wheel(m, s, 0.78, 0.92, z, 0.38, c, level, {});
        if (near) turned(m, 'x', [0, 0.38, z], s > 0 ? [[0.09, 0.9], [0.09, 1.16], [0, 1.16]] : [[0, -1.16], [0.09, -1.16], [0.09, -0.9]], 8, c.steel(0.8));
      }
      if (near) {
        const f = (y0, y1, z0, z1) => box(m, [Math.min(s * 1.0, s * 1.08), y0, z0], [Math.max(s * 1.0, s * 1.08), y1, z1], c.iron(0.95));
        f(0.55, 0.63, zc - 0.75, zc + 0.75);
        f(0.24, 0.31, zc - 0.62, zc + 0.62);
        for (const z of [zc - 0.52, zc + 0.52]) f(0.31, 0.55, z - 0.11, z + 0.11);
        for (const z of [zc - 0.12, zc + 0.12]) turned(m, 'y', [s * 1.04, 0, z], [[0.07, 0.31], [0.088, 0.39], [0.07, 0.47], [0.088, 0.55]], 7, c.steel(0.75));
      } else if (level === 1) box(m, [Math.min(s * 0.98, s * 1.08), 0.26, zc - 0.7], [Math.max(s * 0.98, s * 1.08), 0.62, zc + 0.7], c.iron(0.85), [s > 0 ? 'nx' : 'px']);
    }
  }
}

/** A coupler at each end, reaching to `D`. */
export function couplers(m, c, level, { E, D }) {
  const near = level === 0;
  for (const s of [-1, 1]) {
    if (level < 2) box(m, [-0.08, 0.79, Math.min(s * (E + 0.09), s * (D - 0.12))], [0.08, 0.94, Math.max(s * (E + 0.09), s * (D - 0.12))], c.iron(0.8), [s > 0 ? 'nz' : 'pz']);
    if (level < 2) turned(m, 'y', [0, 0, s * (D - 0.12)], [[0, 0.75], [0.12, 0.75], [0.12, 0.99], [0, 0.99]], near ? 10 : 6, c.iron(0.95));
  }
}

/** A brake wheel at height `by` on its staff, which stands at [x, y, z]. */
export function brakeWheel(m, c, level, [bx, y0, bz], by) {
  const near = level === 0;
  bar(m, [bx, y0, bz], [bx, by - 0.01, bz], near ? 0.035 : 0.06, c.steel(0.9), { up: [0, 0, 1] });
  if (near) {
    turned(m, 'y', [bx, by, bz], [[0.17, -0.02], [0.2, -0.02], [0.2, 0.02], [0.17, 0.02], [0.17, -0.02]], 12, c.iron(1.1));
    turned(m, 'y', [bx, by, bz], [[0.03, -0.03], [0.03, 0.03], [0, 0.03]], 6, c.iron(0.9));
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; bar(m, [bx + Math.cos(a) * 0.012, by, bz + Math.sin(a) * 0.012], [bx + Math.cos(a) * 0.18, by, bz + Math.sin(a) * 0.18], 0.022, c.iron(1)); }
  } else turned(m, 'y', [bx, by, bz], [[0, -0.02], [0.2, -0.02], [0.2, 0.02], [0, 0.02]], 7, c.iron(1.1));
}

/**
 * A flat wagon: a deck of planks across two sills, stake pockets with four posts left in them, two trucks of four wheels.
 * `size` [over the posts, to their tops, over the couplers]; `g`: `deck` its top, `posts` the z of the posts, `boxes`.
 */
export function flatwagonMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const r = rng(seed);
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.iron;
  const near = level === 0;
  const [W, D] = [w / 2, d / 2];
  const [X, E, top] = [1.3, D - 0.28, g.deck];
  // The deck: planks across, each cut a little differently, dark between them.
  const n = [22, 1, 1][level];
  const step = (2 * E) / n;
  for (let i = 0; i < n; i++) along(m, [1, 0, 0], () => {
    const gap = near ? 0.008 : 0;
    const [a, b] = [-E + i * step + gap, -E + (i + 1) * step - gap];
    const [e0, e1] = near ? [r.range(0, 0.035), r.range(0, 0.035)] : [0, 0];
    box(m, [-X - 0.04 + e0, top - 0.07 - (near ? 0 : 0.1), a], [X + 0.04 - e1, top - (near ? r.range(0, 0.014) : 0), b], c.plank(near ? r.range(0.05, 0.75) : 0.35, 1), near ? ['ny'] : ['ny']);
  });
  if (near) quadN(m, [-X, top - 0.066, -E], [X, top - 0.066, -E], [X, top - 0.066, E], [-X, top - 0.066, E], [0, 1, 0], c.black);
  underframe(m, c, level, { X, E, top });
  // Stake pockets along the sides; posts in four of them, and what they wear down on the deck's edge.
  for (const s of [-1, 1]) {
    if (near) for (const z of [-2.9, -1.0, 0, 1.0, 2.9]) box(m, [Math.min(s * X, s * (X + 0.075)), top - 0.31, z - 0.07], [Math.max(s * X, s * (X + 0.075)), top - 0.1, z + 0.07], c.iron(0.9), [s > 0 ? 'nx' : 'px']);
    for (const z of g.posts) {
      const [x0, x1] = [X + 0.045, W];
      const lean = near ? r.range(-0.03, 0.03) : 0;
      along(m, [0, 1, 0], () => {
        const [hx, hz] = [(x1 - x0) / 2, 0.085];
        const cx = (x0 + x1) / 2;
        const at = (y, a, b, k) => [s * (cx + a * hx * k), y, z + (y - top) * lean + b * hz * k];
        const [y0, y1] = [top - 0.36, h];
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [p, q] = a ? [[a, -1], [a, 1]] : [[-1, b], [1, b]];
          quadN(m, at(y0, ...p, 1), at(y0, ...q, 1), at(y1, ...q, 0.86), at(y1, ...p, 0.86), [s * a, 0, b], c.plank(0.3, 1));
        }
        if (level < 2) quadN(m, at(y1, -1, -1, 0.86), at(y1, 1, -1, 0.86), at(y1, 1, 1, 0.86), at(y1, -1, 1, 0.86), [0, 1, 0], c.plank(0, 1.15));
      });
      if (near) for (const y of [top - 0.29, top - 0.14]) box(m, [Math.min(s * X, s * (W - 0.002)), y - 0.03, z - 0.11], [Math.max(s * X, s * (W - 0.002)), y + 0.03, z + 0.11], c.iron(1), [s > 0 ? 'nx' : 'px']);
    }
  }
  trucks(m, c, level);
  couplers(m, c, level, { E, D });
  if (level < 2) brakeWheel(m, c, level, [0.95, top - 0.3, -E - 0.05], top + 0.72);
  return Object.assign(fill(apart(turnRound(m), APART[level]), size), { boxes: g.boxes });
}
