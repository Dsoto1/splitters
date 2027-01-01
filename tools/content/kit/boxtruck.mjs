// The box truck (kit-prop type `boxtruck`, docs/CONTENT_PIPELINE.md, "Kit props"; 2026-12-30): a delivery truck of the fifties that
// stands: a wide rounded cab with a raked windscreen over a short nose, a tall closed box behind it, all of it two colours split at
// one line. Its front is towards -z, its wheels stand on y = 0. Our own shape: no maker, no letters, a blank plate.
// Vertex colours; three levels drawn here; it collides as the boxes `boxesOf` gives, which hold what is drawn.

import { Mesh, box, clamp01, hex, mix3, quadN, scale3 } from './geom.mjs';
import { fill, sheet, skin, tube } from './vessel.mjs';
import { paints, turned } from './train.mjs';
import { apart, layerStep } from './coplanar.mjs';

/** A bent skin over rows of points that looks away from the piece's middle, whichever way round the rows run. */
function hull(m, rows, colour, opts = {}) {
  const [a, b] = [rows[0], rows[1]];
  const k = Math.floor((a.length - 1) / 2);
  const heart = [0, 1, 2].map((i) => rows.flat().reduce((s, p) => s + p[i], 0) / rows.flat().length);
  const [p, q, r, s] = [a[k], b[k], b[k + 1], a[k + 1]];
  const [u, v] = [[0, 1, 2].map((i) => r[i] - p[i]), [0, 1, 2].map((i) => s[i] - q[i])];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const out = [0, 1, 2].reduce((t, i) => t + n[i] * ((p[i] + r[i]) / 2 - heart[i]), 0);
  skin(m, out < 0 ? rows.map((row) => [...row].reverse()) : rows, colour, opts);
}

/** The points of a wheel's arch at `z`, radius `r` round the axle's height `y`, from its front foot over the top to its rear one, none under `foot`. */
function archOf(z, y, r, foot, seg) {
  const a = Math.asin(Math.max(0, foot - y) / r);
  return Array.from({ length: seg + 1 }, (_, i) => { const t = Math.PI - a - ((Math.PI - 2 * a) * i) / seg; return [z + r * Math.cos(t), Math.max(foot, y + r * Math.sin(t))]; });
}

/** One side's lower wall (x = s·X) from `z0` to `z1` and from `foot` to `top`, cut open over the wheel, with the well's dark roof and a lip round it. */
function wall(m, s, X, z0, z1, foot, top, arch, colour, dark, lip) {
  const cuts = [[z0, foot], ...arch, [z1, foot]];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [[a, ya], [b, yb]] = [cuts[i], cuts[i + 1]];
    if (b - a < 1e-6) continue;
    quadN(m, [s * X, ya, a], [s * X, yb, b], [s * X, top, b], [s * X, top, a], [s, 0, 0], colour);
  }
  const mid = (arch[0][0] + arch[arch.length - 1][0]) / 2;
  for (let i = 0; i + 1 < arch.length; i++) {
    const [[a, ya], [b, yb]] = [arch[i], arch[i + 1]];
    const n = [0, foot - (ya + yb) / 2 - 0.05, mid - (a + b) / 2];
    quadN(m, [s * X, ya, a], [s * X, yb, b], [s * (X - 0.36), yb, b], [s * (X - 0.36), ya, a], n, dark);
    if (!lip) continue;
    const far = ([z, y]) => { const L = Math.hypot(z - mid, y - foot + 0.02); return [z + ((z - mid) / L) * 0.045, y + (Math.max(0, y - foot) / L) * 0.045]; };
    const [[c, yc], [d, yd]] = [far(arch[i]), far(arch[i + 1])];
    const x = s * (X + 0.012);
    quadN(m, [x, ya, a], [x, yb, b], [x, yd, d], [x, yc, c], [s, 0, 0], lip);
  }
}

/** A wheel at `z`, `wide` across, its outer face at s·X: a tyre with a shoulder, a painted dish and a bright cap. */
function roadWheel(m, s, X, z, r, wide, c, level) {
  const seg = [14, 9, 6][level];
  const at = { phase: Math.PI }; // (A corner at the bottom at every level, so that it stands on the ground.)
  const mir = (rows) => (s > 0 ? rows : rows.map(([a, t]) => [a, -t]).reverse());
  const o = [0, r, z];
  const rubber = c.iron(0.5);
  turned(m, 'x', o, mir(level === 0 ? [[r, X - wide], [r, X - 0.035], [r - 0.035, X], [r * 0.62, X]] : [[r, X - wide], [r, X], [r * 0.62, X]]), seg, rubber, at);
  if (level === 2) { turned(m, 'x', o, mir([[r * 0.62, X], [0, X]]), seg, c.sill(0.9), at); return; }
  turned(m, 'x', o, mir(level ? [[r * 0.62, X], [0, X - 0.02]] : [[r * 0.62, X], [r * 0.55, X - 0.045], [r * 0.3, X - 0.045]]), seg, c.sill(0.95), at);
  if (!level) turned(m, 'x', o, mir([[r * 0.3, X - 0.045], [r * 0.24, X], [0, X + 0.004]]), 8, c.steel(1.15), at);
}

const LINE = 1.1; // Where the two colours meet.
const FOOT = 0.46; // The walls' lower edge.
const NOSE = 1.05; // Half the cab's width,
const BODY = 1.14; // and half the box's.
const BACK = -0.64; // The box's front wall; the cab ends at it.
const CORE = [0.72, 0.24]; // What is under the floor: half its width, its lower edge.
/** The cab's upper part, from the waist up: [height, half its width, its front's z, how round its corners are]. */
const CAB = [[1.42, 1.02, -1.86, 0.2], [2.06, 0.94, -1.5, 0.2], [2.2, 0.89, -1.43, 0.2], [2.29, 0.76, -1.28, 0.18], [2.325, 0.5, -1.05, 0.12]];
/** The nose: [z, half its width, the bonnet's height]. */
const BONNET = [[BACK, NOSE, 1.5], [-1.72, NOSE, 1.5], [-2.3, NOSE, 1.45], [-2.72, NOSE - 0.005, 1.37], [-2.93, NOSE - 0.03, 1.27], [-3.0, NOSE - 0.09, 1.17]];

/** What it collides as: [x0, y0, z0, x1, y1, z1], the round parts cut into steps that hold them. */
export function boxesOf(size, g) {
  const Z = size[2] / 2;
  const out = [];
  const add = (x, y0, z0, y1, z1) => out.push([-x, y0, z0, x, y1, z1]);
  // The box and its rounded roof edges, its rear step, what is under the floor.
  add(BODY + 0.012, FOOT, BACK, 2.95, 3.04);
  add(BODY, 2.95, BACK, 3.035, 3.03);
  add(BODY - 0.022, 3.035, BACK, size[1], 3.03);
  add(BODY - 0.04, 0.34, 2.9, 0.5, Z);
  add(CORE[0], CORE[1], -2.9, FOOT, 2.95);
  // The nose, a step for each fall of the bonnet, and the bumper round it.
  add(NOSE + 0.012, FOOT, -2.95, 1.28, BACK);
  add(NOSE, 1.28, -2.8, 1.4, BACK);
  add(NOSE - 0.03, 1.4, -2.6, 1.525, BACK);
  add(NOSE - 0.03, 0.5, -3.045, 1.22, -2.9);
  add(NOSE - 0.03, 1.22, -2.95, 1.33, -2.8);
  add(NOSE - 0.02, 0.34, -Z, 0.58, -2.9);
  // The cab above the waist, between the heights its corners stand at.
  const steps = [[0, 0, 0.34], [0, 0.34, 0.67], [0, 0.67, 1], [1, 0, 1], [2, 0, 1], [3, 0, 1]];
  for (const [i, a, b] of steps) {
    const [p, q] = [CAB[i], CAB[i + 1]];
    const at = (t) => p.map((v, k) => v + (q[k] - v) * t);
    const [lo, hi] = [at(a), at(b)];
    add(lo[1] + 0.012, lo[0], lo[2] - 0.012, hi[0], BACK);
  }
  // The wheels: two boxes to each, one inside the other's corners.
  g.axles.forEach((z, i) => { for (const s of [-1, 1]) { const [a, b] = i ? [0.64, BODY - 0.035] : [0.74, NOSE - 0.015]; for (const [h, k] of [[0.27, 0], [0.42, 0.09]]) out.push([s > 0 ? a : -b, k, z - h, s > 0 ? b : -a, FOOT + 0.02, z + h]); } });
  return out.map((b) => b.map((v) => +v.toFixed(3)));
}

/** The box truck. `g`: `axles` their z, front and rear, `r` the wheels' radius. */
export function boxTruckMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look); // (`paint` the lower colour, `trim` the upper one, `sill` the wheels, `roof` the box's roof.)
  const near = level === 0;
  const Z = size[2] / 2;
  const [low, high] = [c.paint(1), c.trim(1)];
  const glass = hex(look.glass);
  const pane = (p) => scale3(mix3(glass, hex(look.sky ?? '#7f98a3'), 0.45 * clamp01((p[1] - 1.5) / 0.6)), 1);
  const dark = c.iron(0.42);
  const seg = [10, 5, 3][level];

  // Under the floor, the walls below the line, the wheels.
  box(m, [-CORE[0], CORE[1], -2.9], [CORE[0], 1.0, 2.95], c.iron(0.5), ['py']);
  for (const s of [-1, 1]) {
    const [f, b] = g.axles;
    wall(m, s, NOSE, -2.93, BACK, FOOT, LINE, archOf(f, g.r, g.r + 0.1, FOOT, seg), low, dark, near ? c.paint(0.9) : null);
    wall(m, s, BODY, BACK, 3.02, FOOT, LINE, archOf(b, g.r, g.r + 0.1, FOOT, seg), low, dark, near ? c.paint(0.9) : null);
    roadWheel(m, s, NOSE - 0.02, f, g.r, 0.28, c, level);
    roadWheel(m, s, BODY - 0.04, b, g.r, 0.44, c, level);
    quadN(m, [s * NOSE, FOOT, -2.93], [s * (NOSE - 0.09), FOOT, -3], [s * (NOSE - 0.09), LINE, -3], [s * NOSE, LINE, -2.93], [s, 0, -1], low);
    quadN(m, [s * 0.9, FOOT, BACK], [s * BODY, FOOT, BACK], [s * BODY, LINE, BACK], [s * 0.9, LINE, BACK], [0, 0, -1], low);
    // The floor's edge between the wheels.
    if (level < 2) for (const [x, z0, z1] of [[NOSE, f + g.r + 0.1, BACK], [BODY, BACK, b - g.r - 0.1], [BODY, b + g.r + 0.1, 3.02]]) quadN(m, [s * x, FOOT, z0], [s * x, FOOT, z1], [s * 0.7, FOOT, z1], [s * 0.7, FOOT, z0], [0, -1, 0], dark);
  }

  // The nose above the line, and its face.
  const bonnet = level === 0 ? BONNET : level === 1 ? BONNET.filter((_, i) => i !== 2 && i !== 4) : [BONNET[0], BONNET[1], BONNET[3], BONNET[5]];
  const half = ([z, x, y]) => (near ? [[x, LINE], [x, LINE + (y - LINE) * 0.42], [x - 0.035, LINE + (y - LINE) * 0.72], [x - 0.13, LINE + (y - LINE) * 0.93], [x - 0.3, y], [0.02, y + 0.02]] : [[x, LINE], [x - 0.03, LINE + (y - LINE) * 0.7], [x - 0.22, y]]).map(([u, v]) => [u, v, z]);
  const round = (q) => { const h = half(q); return [...h, ...[...h].reverse().map(([u, v, z]) => [-u, v, z])]; };
  const cowl = bonnet.map(round);
  hull(m, cowl, high);
  const F = -3.0;
  const face = cowl[cowl.length - 1];
  sheet(m, [...face, [-(NOSE - 0.09), FOOT, F], [NOSE - 0.09, FOOT, F]], [0, 0, -1], high);
  // Grille: a dark mouth with bars, a round lamp to each side.
  const [gx, g0, g1] = [0.58, 0.66, 1.07];
  quadN(m, [-gx, g0, F - 0.005], [gx, g0, F - 0.005], [gx, g1, F - 0.005], [-gx, g1, F - 0.005], [0, 0, -1], c.iron(0.35));
  if (level < 2) for (const y of near ? [0.72, 0.84, 0.96, 1.07] : [0.76, 0.95]) box(m, [-gx - 0.03, y - 0.028, F - 0.035], [gx + 0.03, y + 0.028, F], c.trim(1.04), near ? ['pz'] : ['pz', 'nx', 'px']);
  if (near) box(m, [-0.035, g0 - 0.02, F - 0.028], [0.035, g1, F], c.trim(1), ['pz', 'ny', 'py']);
  for (const s of [-1, 1]) {
    const lampSeg = [14, 8, 5][level];
    const beam = scale3(hex(look.lamp ?? '#e6e3d6'), 0.9);
    turned(m, 'z', [s * 0.78, 0.93, 0], level < 2 ? [[0, F - 0.038], [0.095, F - 0.028]] : [[0, F - 0.03], [0.13, F - 0.03]], lampSeg, beam);
    if (level < 2) turned(m, 'z', [s * 0.78, 0.93, 0], near ? [[0.095, F - 0.028], [0.105, F - 0.044], [0.13, F - 0.04], [0.142, F]] : [[0.095, F - 0.028], [0.14, F - 0.01]], lampSeg, c.steel(1.15));
    if (near) turned(m, 'z', [s * 0.78, 0.7, 0], [[0, F - 0.025], [0.04, F - 0.02], [0.048, F]], 8, hex('#c9762a'));
  }
  // The front bumper runs a little round the corners; a blank plate on it.
  {
    const B = near ? Z - 0.01 : Z;
    const rim = [[NOSE - 0.03, -2.92], [NOSE - 0.05, -B + 0.045], [NOSE - 0.14, -B], [-NOSE + 0.14, -B], [-NOSE + 0.05, -B + 0.045], [-NOSE + 0.03, -2.92]];
    for (let i = 0; i + 1 < rim.length; i++) { const [p, q] = [rim[i], rim[i + 1]]; quadN(m, [p[0], 0.36, p[1]], [q[0], 0.36, q[1]], [q[0], 0.56, q[1]], [p[0], 0.56, p[1]], [p[0] + q[0], 0, -1], c.trim(0.98)); }
    sheet(m, rim.map(([x, z]) => [x, 0.56, z]), [0, 1, 0], c.trim(1.03));
    if (level < 2) sheet(m, rim.map(([x, z]) => [x, 0.36, z]), [0, -1, 0], dark);
    if (near) box(m, [-0.2, 0.4, -Z], [0.2, 0.52, -Z + 0.01], c.steel(0.85), ['pz']);
  }

  // The cab from the waist up: rings of a rectangle with round corners, the front leaning back.
  const nc = [3, 1, 1][level];
  const cab = level === 0 ? CAB : level === 1 ? [CAB[0], CAB[1], CAB[3], CAB[4]] : [CAB[0], CAB[2], CAB[4]];
  const plan = ([y, x, z, r]) => {
    const pts = [[x, y, BACK]];
    for (const [cx, cz, a0] of [[x - r, z + r, 0], [-x + r, z + r, Math.PI / 2]]) for (let i = 0; i <= nc; i++) { const a = a0 + (i / nc) * (Math.PI / 2); pts.push([cx + r * Math.cos(a), y, cz - r * Math.sin(a)]); }
    return [...pts, [-x, y, BACK]];
  };
  const rings = cab.map(plan);
  hull(m, rings, high);
  sheet(m, rings[rings.length - 1], [0, 1, 0], high);
  // Its glass: a dark rubber round each pane. (On the plane between the waist and the header.)
  {
    const [p, q] = [CAB[0], CAB[1]];
    const L = Math.hypot(q[2] - p[2], q[0] - p[0]);
    const nf = [0, (q[2] - p[2]) / L, -(q[0] - p[0]) / L];
    const front = (x, t, o) => [x, p[0] + (q[0] - p[0]) * t + nf[1] * o, p[2] + (q[2] - p[2]) * t + nf[2] * o];
    const M = Math.hypot(p[1] - q[1], q[0] - p[0]);
    const ns = (s) => [(s * (q[0] - p[0])) / M, (p[1] - q[1]) / M, 0];
    const side = (s, z, t, o) => { const n = ns(s); return [s * (p[1] + (q[1] - p[1]) * t) + n[0] * o, p[0] + (q[0] - p[0]) * t + n[1] * o, z]; };
    const [a, b] = [p[1] - 0.17, q[1] - 0.17];
    const lift = level === 2 ? 0.01 : 0.006;
    if (level < 2) quadN(m, front(-a, 0.15, 0.004), front(a, 0.15, 0.004), front(b, 0.99, 0.004), front(-b, 0.99, 0.004), nf, dark);
    quadN(m, front(-a + 0.035, 0.2, lift + 0.004), front(a - 0.035, 0.2, lift + 0.004), front(b - 0.035, 0.94, lift + 0.004), front(-b + 0.035, 0.94, lift + 0.004), nf, pane);
    const lean = (t) => p[2] + (q[2] - p[2]) * t + 0.24;
    for (const s of [-1, 1]) {
      if (level < 2) quadN(m, side(s, lean(0.15), 0.15, 0.004), side(s, -0.84, 0.15, 0.004), side(s, -0.84, 0.99, 0.004), side(s, lean(0.99), 0.99, 0.004), ns(s), dark);
      const split = -1.24; // (A small window that turns, before the large one.)
      for (const [z0, z1] of near ? [[null, split - 0.012], [split + 0.012, -0.875]] : [[null, -0.875]]) quadN(m, side(s, z0 ?? lean(0.2) + 0.04, 0.2, lift + 0.004), side(s, z1, 0.2, lift + 0.004), side(s, z1, 0.94, lift + 0.004), side(s, z0 ?? lean(0.94) + 0.03, 0.94, lift + 0.004), ns(s), pane);
      if (!near) continue;
      // The door's gaps, its handle, the mirror on its arm, a wiper.
      const gap = (y0, z0, y1, z1) => box(m, [s > 0 ? NOSE : -NOSE - 0.005, y0, z0], [s > 0 ? NOSE + 0.005 : -NOSE, y1, z1], c.iron(0.7), ['ny', 'py', 'nz', 'pz', s > 0 ? 'nx' : 'px']);
      gap(FOOT + 0.06, -0.775, 1.24, -0.763); gap(LINE - 0.36, -1.632, 1.24, -1.62); gap(FOOT + 0.06, -1.5, FOOT + 0.072, -0.763);
      box(m, [s > 0 ? NOSE : -NOSE - 0.03, 1.17, -0.95], [s > 0 ? NOSE + 0.03 : -NOSE, 1.2, -0.82], c.steel(1.1), [s > 0 ? 'nx' : 'px']);
      const X = size[0] / 2;
      tube(m, [[s * 1.0, 1.52, -1.66], [s * (X - 0.05), 1.56, -1.74], [s * (X - 0.05), 1.72, -1.74]], 0.011, 4, c.steel(1));
      box(m, [s > 0 ? X - 0.1 : -X, 1.62, -1.77], [s > 0 ? X : -X + 0.1, 1.8, -1.745], c.steel(1.05));
      const [w0, w1] = [front(s * 0.12, 0.17, 0.02), front(s * 0.62, 0.42, 0.02)];
      tube(m, [w0, w1], 0.009, 3, c.iron(0.8));
    }
  }

  // The box above the line: its long edges and its front corners round.
  const edge = (k) => (near ? [[BODY - k, LINE], [BODY - k, 2.94], [BODY - 0.025 - k, 3.03], [BODY - 0.1 - k, size[1] - k * 0.4]] : level === 1 ? [[BODY - k, LINE], [BODY - k, 2.96], [BODY - 0.08 - k, size[1] - k * 0.4]] : [[BODY, LINE], [BODY, size[1]]]);
  const slice = (z, k) => { const h = edge(k).map(([x, y]) => [x, y, z]); return [...h, ...[...h].reverse().map(([x, y]) => [-x, y, z])]; };
  const body = level < 2 ? [slice(BACK, 0.07), ...(near ? [slice(BACK + 0.02, 0.02)] : []), slice(BACK + 0.07, 0), slice(3.02, 0)] : [slice(BACK, 0), slice(3.02, 0)];
  const top = edge(0).length - 1;
  hull(m, body, (p, n, r, k) => (n[1] > 0.95 ? c.roof(1) : high)(p), { seam: (k) => level === 2 || k === top || k === top + 1, hard: level === 2 ? [0, 1] : [] });
  sheet(m, body[0], [0, 0, -1], high);
  const tail = body[body.length - 1];
  sheet(m, tail, [0, 0, 1], high);
  quadN(m, [-BODY, FOOT, 3.02], [BODY, FOOT, 3.02], [BODY, LINE, 3.02], [-BODY, LINE, 3.02], [0, 0, 1], low);
  // The rear: a roller door between two posts, lamps, a step.
  const [dx, d0, d1] = [0.94, 0.62, 2.78];
  if (level === 2) quadN(m, [-dx, d0, 3.03], [dx, d0, 3.03], [dx, d1, 3.03], [-dx, d1, 3.03], [0, 0, 1], c.trim(0.86));
  else {
    quadN(m, [-dx, d0, 3.024], [dx, d0, 3.024], [dx, d1, 3.024], [-dx, d1, 3.024], [0, 0, 1], c.iron(0.55));
    const slats = near ? 9 : 4;
    for (let i = 0; i < slats; i++) { const [a, b] = [d0 + ((d1 - d0) * i) / slats + 0.012, d0 + ((d1 - d0) * (i + 1)) / slats - 0.012]; quadN(m, [-dx + 0.02, a, 3.032], [dx - 0.02, a, 3.032], [dx - 0.02, b, 3.032], [-dx + 0.02, b, 3.032], [0, 0, 1], c.trim(0.88 + 0.015 * (i % 2))); }
    for (const s of [-1, 1]) box(m, [s * 1.04 - 0.05, 0.7, 3.02], [s * 1.04 + 0.05, 0.94, 3.034], hex('#8f1f18'), ['nz']);
    if (near) box(m, [-0.12, 0.72, 3.032], [0.12, 0.76, 3.04], c.steel(1), ['nz']);
  }
  box(m, [-BODY + 0.05, 0.36, 2.92], [BODY - 0.05, 0.48, Z], c.iron(0.85), level === 2 ? ['nz'] : []);
  // A strip along the line, seams, small lamps up at the corners.
  if (level < 2) for (const s of [-1, 1]) {
    const flat = (z0, z1, y0, y1, o, k, x = BODY) => box(m, [s > 0 ? x : -x - o, y0, z0], [s > 0 ? x + o : -x, y1, z1], k, ['nz', 'pz', 'ny', s > 0 ? 'nx' : 'px', ...(o < 0.009 ? ['py'] : [])]);
    flat(BACK + 0.075, 3.018, LINE - 0.018, LINE + 0.018, 0.01, c.steel(1.05));
    if (!near) continue;
    flat(-2.92, BACK - 0.005, LINE - 0.014, LINE + 0.014, 0.01, c.steel(1.05), NOSE);
    flat(BACK + 0.075, 3.018, 2.86, 2.885, 0.007, c.trim(0.9));
    for (const z of [0.28, 1.13, 1.98]) flat(z - 0.012, z + 0.012, LINE + 0.02, 2.86, 0.006, c.trim(0.9));
    for (const z of [BACK + 0.16, 2.9]) flat(z - 0.035, z + 0.035, 2.75, 2.8, 0.012, hex('#c9762a'));
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: boxesOf(size, g) });
}
