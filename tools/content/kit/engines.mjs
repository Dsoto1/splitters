// Two small steam engines (kit-prop type `train`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-ruins-3.md), from the steam train's own
// parts (train.mjs: paint, wheels, turned bodies): one with a round boiler before a long cab, one with its boiler between square tanks. Unlike the steam
// train's engine they look towards +z, as the old ones they can stand in for; each has that one's size and collision boxes. Wheels on y = 0, no marks,
// nothing glows.
import { Mesh, bar, box, clamp01, hex, quadN, scale3 } from './geom.mjs';
import { fan, fill, sheet, tube } from './vessel.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { paints, turned, wheel } from './train.mjs';
import { prism } from './depot.mjs';

const TAU = Math.PI * 2;
const both = (a, b) => [Math.min(a, b), Math.max(a, b)];

/**
 * `g`: `floor` (underside of the footplate), `plate` [half wide, from z, to z, thick], `cab` { x, z0, z1, sill, eave, band [out, high], sides [[z0, z1], …] its
 * windows, back [half wide, y0, y1] }, `roof` { z0, z1, eave, top, thick }, `boiler` [y, radius, front] or `tanks` [half wide, shoulder, top, front], `stack` [z,
 * radius, cap radius, cap from, top], `dome` [z, radius, top], `drivers` { x0, x1, r, z: [rear, front] }, `small` { x0, x1, r, z: [...] }, `cylinder` [x, y, r,
 * z0, z1, nose], `lamps` [x, y, r, z0, z1], `beams` [half wide, high, rear y, front y], `buffer` [x, radius], `box` [x0, x1, y1, z0, z1] or none, `boxes`.
 */
export function smallEngineMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  c.wheel = c.trim;
  const near = level === 0;
  const D = size[2] / 2;
  const { cab, roof } = g;
  const y0 = g.floor;
  const pane = hex(look.glass);
  const glass = (lo, hi) => (p) => scale3(pane, 0.8 + 0.8 * clamp01((p[1] - lo) / (hi - lo)));

  // The footplate, its front corners cut off; the beams at both ends with their buffers and hooks.
  const [px, pz0, pz1, pt] = g.plate;
  const plan = [[px, pz0], [px, pz1 - 0.25], [px - 0.25, pz1], [0.25 - px, pz1], [-px, pz1 - 0.25], [-px, pz0]];
  plan.slice(0, 5).forEach(([x, z], i) => { const [u, w] = plan[i + 1]; quadN(m, [x, y0, z], [u, y0, w], [u, y0 + pt, w], [x, y0 + pt, z], [w - z, 0, x - u], c.trim(0.95)); });
  sheet(m, plan.map(([x, z]) => [x, y0 + pt, z]), [0, 1, 0], (p) => c.iron(1.05)(p));
  sheet(m, plan.map(([x, z]) => [x, y0, z]), [0, -1, 0], (p) => c.iron(0.5)(p));
  const [bw, bh, rearY, frontY] = g.beams;
  box(m, [-bw, rearY, -D + 0.25], [bw, rearY + bh, cab.z0 + 0.3], c.iron(0.85), near ? [] : ['pz']);
  box(m, [-bw, frontY, g.small.z[1] + g.small.r - 0.02], [bw, frontY + bh, D - 0.25], c.iron(0.85), near ? [] : ['nz']);
  const [ux, ur] = g.buffer;
  for (const [s, y] of [[-1, rearY + bh / 2], [1, frontY + bh / 2]]) {
    const run = (rows) => (s > 0 ? rows : rows.map(([r, z]) => [r, -z]).reverse());
    for (const x of [-ux, ux]) turned(m, 'z', [x, y, 0], run(near ? [[ur * 0.6, D - 0.27], [ur * 0.5, D - 0.06], [ur, D - 0.06], [ur, D - 0.02], [ur * 0.8, D], [0, D]] : level === 1 ? [[ur * 0.6, D - 0.26], [ur * 0.6, D - 0.06], [ur, D - 0.06], [ur, D], [0, D]] : [[ur, D - 0.26], [ur, D], [0, D]]), [10, 8, 5][level], (p, n) => c.steel(Math.abs(n[2]) > 0.7 ? 0.95 : 0.75)(p));
    const [h0, h1] = both(s * (D - 0.26), s * (D - 0.12));
    box(m, [-0.2, y - 0.16, h0], [0.2, y + 0.16, h1], c.steel(0.7), [s > 0 ? 'nz' : 'pz']);
    if (near) tube(m, [[0, y + 0.03, s * (D - 0.13)], [0, y + 0.04, s * (D - 0.03)], [0, y - 0.07, s * (D - 0.035)], [0, y - 0.09, s * (D - 0.09)]], 0.032, 5, c.steel(1), { caps: true });
  }

  // Under the cab a well, round its foot a band; the cab, its windows, the roof.
  const skirt = px - 0.25;
  box(m, [-skirt, y0, cab.z0 + 0.25], [skirt, cab.sill, pz0], c.iron(0.75), near ? ['py'] : ['py', 'pz']);
  const [out, bandH] = cab.band;
  // (Its corners cut off, so that a shot along its end meets a face.)
  const [X1, Zb, Zf, k0] = [cab.x + out, cab.z0 - out, cab.z1 + out, 0.14];
  const belt = [[X1, Zf - k0], [X1 - k0, Zf], [k0 - X1, Zf], [-X1, Zf - k0], [-X1, Zb + k0], [k0 - X1, Zb], [X1 - k0, Zb], [X1, Zb + k0]];
  belt.forEach(([x, z], i) => { const [u, w] = belt[(i + 1) % 8]; quadN(m, [x, cab.sill, z], [u, cab.sill, w], [u, cab.sill + bandH, w], [x, cab.sill + bandH, z], [x + u, 0, z + w - Zf - Zb], c.trim(1)); });
  for (const [y, k] of [[cab.sill, -1], [cab.sill + bandH, 1]]) sheet(m, belt.map(([x, z]) => [x, y, z]), [0, k, 0], c.trim(k > 0 ? 1.05 : 0.6));
  if (near) for (const s of [-1, 1]) for (const y of [bandH - 0.09]) box(m, [both(s * (cab.x + out), s * (cab.x + out + 0.008))[0], cab.sill + y, Zb + k0], [both(s * (cab.x + out), s * (cab.x + out + 0.008))[1], cab.sill + y + 0.035, Zf - k0], c.brass(0.95), [s > 0 ? 'nx' : 'px']);
  // (Up to the roof's underside, where it crosses them.)
  const lid = roof.eave + (roof.top - roof.eave - roof.thick) * (1 - (cab.x / (roof.x - 0.06)) ** 2) ** 0.3 + 0.02;
  const walls = (k = 1) => (p) => scale3(c.paint(k)(p), 0.86 + 0.14 * clamp01((p[1] - cab.sill) / 1.4));
  box(m, [-cab.x, cab.sill + bandH, cab.z0], [cab.x, lid, cab.z1], walls(), ['ny', 'py']);
  const window = (n, P, a0, a1, lo, hi) => {
    sheet(m, [P(a0, lo, 0.006), P(a1, lo, 0.006), P(a1, hi, 0.006), P(a0, hi, 0.006)], n, glass(lo, hi));
    if (level === 2) return;
    const f = 0.075;
    const strip = (u0, u1, v0, v1, o) => { const [p, q] = [P(u0, v0, 0), P(u1, v1, o)]; const [a, b] = [p.map((k, i) => Math.min(k, q[i])), p.map((k, i) => Math.max(k, q[i]))]; box(m, a, b, c.trim(1), [n[0] ? (n[0] > 0 ? 'nx' : 'px') : n[2] > 0 ? 'nz' : 'pz']); };
    strip(a0 - f, a1 + f, hi, hi + f, 0.05);
    strip(a0 - f - 0.02, a1 + f + 0.02, lo - f, lo, 0.07);
    for (const [u0, u1] of [[a0 - f, a0], [a1, a1 + f], ...(near && a1 - a0 > 0.8 ? [[(a0 + a1) / 2 - 0.025, (a0 + a1) / 2 + 0.025]] : [])]) strip(u0, u1, lo, hi, 0.044);
  };
  const [wy0, wy1] = cab.glass;
  for (const s of [-1, 1]) for (const [a, b] of cab.sides) window([s, 0, 0], (u, y, o) => [s * (cab.x + o), y, u], a, b, wy0, wy1);
  window([0, 0, -1], (u, y, o) => [u, y, cab.z0 - o], -cab.back[0], cab.back[0], cab.back[1], cab.back[2]);
  // Two round panes over the boiler.
  if (level < 2) for (const s of [-1, 1]) {
    const [x, y, r] = cab.eyes;
    const O = [s * x, y, 0];
    fan(m, Array.from({ length: near ? 14 : 8 }, (_, k) => { const a = (k / (near ? 14 : 8)) * TAU; return [O[0] + Math.cos(a) * r, y + Math.sin(a) * r, cab.z1 + 0.006]; }), [0, 0, 1], glass(y - r, y + r));
    if (near) turned(m, 'z', O, [[r + 0.045, cab.z1], [r + 0.045, cab.z1 + 0.035], [r, cab.z1 + 0.035], [r, cab.z1 + 0.007]], 14, c.brass(1));
  }
  const arch = (hw, up) => { const n = [10, 6, 4][level]; return Array.from({ length: n + 1 }, (_, i) => { const t = -Math.PI / 2 + (i / n) * Math.PI; const k = Math.sin(t); return [hw * k, roof.eave + up + (roof.top - roof.eave - roof.thick) * Math.cos(t) ** 0.6]; }); };
  const [over, under] = [arch(roof.x, roof.thick), arch(roof.x - 0.06, 0)];
  for (let i = 0; i + 1 < over.length; i++) {
    const [a, b, e, f] = [over[i], over[i + 1], under[i], under[i + 1]];
    const n = [-(b[1] - a[1]), b[0] - a[0], 0];
    quadN(m, [...a, roof.z0], [...b, roof.z0], [...b, roof.z1], [...a, roof.z1], n, c.roof(1));
    quadN(m, [...e, roof.z0], [...f, roof.z0], [...f, roof.z1], [...e, roof.z1], [-n[0], -n[1], 0], c.iron(0.45));
    for (const [z, k] of [[roof.z0, -1], [roof.z1, 1]]) quadN(m, [...e, z], [...f, z], [...b, z], [...a, z], [0, 0, k], c.roof(0.85));
    // The wall under the arch, before and behind.
    const cut = (q, r) => { const x = Math.max(-cab.x, Math.min(cab.x, q[0])); const t = r[0] === q[0] ? 0 : (x - q[0]) / (r[0] - q[0]); return [x, Math.max(lid, q[1] + (r[1] - q[1]) * t)]; };
    const [p, q] = [cut(e, f), cut(f, e)];
    if (q[0] - p[0] > 0.01) for (const [z, k] of [[cab.z0, -1], [cab.z1, 1]]) quadN(m, [p[0], lid, z], [q[0], lid, z], [...q, z], [...p, z], [0, 0, k], walls());
  }
  for (const [a, e, s] of [[over[0], under[0], -1], [over[over.length - 1], under[under.length - 1], 1]]) quadN(m, [...a, roof.z0], [...a, roof.z1], [...e, roof.z1], [...e, roof.z0], [s, -0.3, 0], c.roof(0.85));
  if (near) { const z = 0.5; const q = roof.z0 + (roof.z1 - roof.z0) * z; for (let i = 0; i + 1 < over.length; i++) { const [a, b] = [over[i], over[i + 1]]; const n = [-(b[1] - a[1]), b[0] - a[0]]; const L = Math.hypot(...n); const up = ([x, y]) => [x + (n[0] / L) * 0.004, y + (n[1] / L) * 0.004 - (y > roof.top - 0.01 ? 0.004 : 0)]; quadN(m, [...up(a), q - 0.02], [...up(b), q - 0.02], [...up(b), q + 0.02], [...up(a), q + 0.02], [...n, 0], c.roof(0.6)); } }

  // The boiler: round, with bands and a smokebox, or between two square tanks.
  let back;
  if (g.boiler) {
    const [cy, r, front] = g.boiler;
    back = cy + r;
    const O = [0, cy, 0];
    const zs = front - 1.2;
    const rows = [[r, cab.z1 - 0.05]];
    if (near) for (const z of [cab.z1 + 0.62]) rows.push([r, z], [r + 0.016, z + 0.025], [r, z + 0.05]);
    rows.push([r, zs]);
    turned(m, 'z', O, rows, [18, 12, 8][level], (p, n, i) => (i % 3 ? c.brass(1) : c.boiler(1))(p));
    const s = r + 0.022;
    turned(m, 'z', O, near ? [[r, zs], [s, zs], [s, front - 0.03], [s - 0.03, front], [0.53, front], [0.53, front + 0.08], [0.47, front + 0.12], [0.2, front + 0.18], [0, front + 0.19]] : [[r, zs], [s, zs], [s, front], [0.5, front], [0.46, front + 0.12], [0, front + 0.18]], [18, 12, 8][level], (p, n, i) => c.iron(i < 3 ? 0.8 : 0.95)(p));
    box(m, [-0.7, y0 + pt, cab.z1], [0.7, cy - r * 0.62, front - 0.12], c.iron(0.65), ['ny', 'py', 'nz']);
    if (near) { for (const y of [-0.2, 0.2]) box(m, [-0.55, cy + y - 0.03, front + 0.06], [0.08, cy + y + 0.03, front + 0.165], c.steel(0.7), ['nz']); turned(m, 'z', [0.0, cy, front + 0.17], [[0.05, 0], [0.05, 0.075], [0, 0.075]], 8, c.brass(1)); }
    if (near) for (const e of [-1, 1]) { const [x, y] = [e * (r + 0.075), cy + 0.32]; bar(m, [x, y, cab.z1 + 0.03], [x, y, front - 0.2], 0.03, c.brass(1), { ends: true }); for (const z of [cab.z1 + 0.35, front - 0.3]) bar(m, [e * (r - 0.09), y, z], [x, y, z], 0.032, c.brass(0.9)); }
  } else {
    const [tx, shoulder, top, front] = g.tanks;
    back = top;
    const foot = y0 + pt;
    const outline = (k) => [[tx - k, foot], [tx - k, shoulder - k], [tx * 0.82 - k, shoulder + (top - shoulder) * 0.62 - k], [tx * 0.5, top - k], [-tx * 0.5, top - k], [k - tx * 0.82, shoulder + (top - shoulder) * 0.62 - k], [k - tx, shoulder - k], [k - tx, foot]];
    prism(m, 2, outline(0), cab.z1 - 0.05, front - 0.1, c.boiler(1), { skip: [7] });
    prism(m, 2, outline(0.09), front - 0.12, front, c.iron(0.8), { skip: [7] });
    const dy = 2.08;
    turned(m, 'z', [0, dy, 0], near ? [[0.56, front - 0.01], [0.56, front + 0.05], [0.5, front + 0.09], [0.2, front + 0.14], [0, front + 0.15]] : [[0.56, front - 0.01], [0.54, front + 0.07], [0, front + 0.14]], [18, 10, 6][level], c.iron(1));
    if (near) { for (const y of [-0.2, 0.2]) box(m, [-0.58, dy + y - 0.03, front + 0.02], [0.08, dy + y + 0.03, front + 0.125], c.steel(0.7), ['nz']); turned(m, 'z', [0, dy, front + 0.13], [[0.05, 0], [0.05, 0.08], [0, 0.08]], 8, c.brass(1)); }
    // A painted panel on each tank inside a frame, a filler cap on top.
    for (const s of [-1, 1]) {
      const [a, b, lo, hi] = [cab.z1 + 0.42, front - 0.4, foot + 0.38, shoulder - 0.32];
      const face = (z0, z1, v0, v1, o, col) => box(m, [both(s * tx, s * (tx + o))[0], v0, z0], [both(s * tx, s * (tx + o))[1], v1, z1], col, [s > 0 ? 'nx' : 'px']);
      if (level === 2) { sheet(m, [[lo, a], [lo, b], [hi, b], [hi, a]].map(([y, z]) => [s * (tx + 0.006), y, z]), [s, 0, 0], c.paint(1)); continue; }
      sheet(m, [[lo, a], [lo, b], [hi, b], [hi, a]].map(([y, z]) => [s * (tx + 0.006), y, z]), [s, 0, 0], c.paint(0.95));
      const f = 0.07;
      face(a - f, b + f, hi, hi + f, 0.022, c.trim(1)); face(a - f, b + f, lo - f, lo, 0.022, c.trim(1)); face(a - f, a, lo, hi, 0.018, c.trim(1)); face(b, b + f, lo, hi, 0.018, c.trim(1));
      if (near) turned(m, 'y', [s * tx * 0.7, 0, 0.35], [[0.13, shoulder - 0.02], [0.13, shoulder + 0.2], [0.09, shoulder + 0.24], [0, shoulder + 0.24]], 9, c.brass(0.9));
    }
  }

  // On top: the stack, the dome, near by a pair of safety valves and a whistle.
  const [sz, sr, cr, cap, top] = g.stack;
  turned(m, 'y', [0, 0, sz], near ? [[sr * 1.35, back - 0.16], [sr * 1.3, back + 0.02], [sr, back + 0.12], [sr * 0.94, cap - 0.03], [cr * 0.9, cap], [cr, cap + 0.09], [cr, top - 0.07], [cr * 0.95, top], [cr * 0.7, top], [cr * 0.62, top - 0.2], [0, top - 0.2]] : [[sr * 1.2, back - 0.16], [sr, cap], [cr, cap + 0.07], [cr, top], [cr * 0.66, top], [0, top - 0.16]], [12, 10, 6][level], (p, n, i) => (i > (near ? 7 : 3) ? scale3(hex(look.iron), 0.3) : c.iron(near && (i === 5 || i === 6) ? 1.1 : 0.85)(p)));
  const [dz, dr, dt] = g.dome;
  turned(m, 'y', [0, 0, dz], near ? [[dr * 1.12, back - 0.13], [dr * 1.08, back + 0.03], [dr * 0.98, back + 0.07], [dr * 0.98, dt - 0.22], [dr * 0.84, dt - 0.09], [dr * 0.48, dt - 0.015], [0, dt]] : [[dr, back - 0.13], [dr, dt - 0.16], [dr * 0.5, dt - 0.01], [0, dt]], [12, 9, 6][level], (p, n, i) => (look.brassDome ? c.brass(1) : c.paint(1.02))(p));
  if (near) for (const s of [-1, 1]) turned(m, 'y', [s * 0.11, 0, cab.z1 + 0.18], [[0.06, back - 0.05], [0.06, back + 0.12], [0.08, back + 0.13], [0.08, back + 0.17], [0.03, back + 0.2], [0, back + 0.2]], 8, c.brass(1.05));

  // Lamps on the front corners, a chest on the footplate.
  const [lx, ly, lr, lz0, lz1] = g.lamps;
  for (const s of [-1, 1]) {
    turned(m, 'z', [s * lx, ly, 0], near ? [[0, lz0], [lr * 0.86, lz0], [lr * 0.86, lz1 - 0.1], [lr, lz1 - 0.09], [lr, lz1 - 0.005], [lr * 0.84, lz1], [lr * 0.82, lz1 - 0.04]] : [[0, lz0], [lr * 0.95, lz0], [lr, lz1], [0, lz1]].slice(level === 2 ? 1 : 0), [10, 8, 6][level], (p, n, i) => (!near && i === 2 - (level === 2) ? scale3(hex('#d9d2b4'), 0.75) : c.brass(1)(p)));
    if (near) { fan(m, Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * TAU; return [s * lx + Math.cos(a) * lr * 0.83, ly + Math.sin(a) * lr * 0.83, lz1 - 0.035]; }), [0, 0, 1], (p, n, mid) => scale3(hex('#d9d2b4'), mid ? 0.95 : 0.65)); box(m, [s * lx - 0.07, Math.min(ly - lr * 0.7, y0 + pt), lz0 + 0.08], [s * lx + 0.07, ly - lr * 0.6, lz0 + 0.2], c.iron(0.8), ['py', 'ny']); }
  }
  if (g.box) for (const s of [-1, 1]) { const [x0, x1, by, bz0, bz1] = g.box; const [a, b] = both(s * x0, s * x1); box(m, [a, y0 + pt, bz0], [b, by, bz1], c.paint(0.9), ['ny']); if (near) box(m, [a - 0.02, by, bz0 - 0.02], [b + 0.02, by + 0.035, bz1 + 0.02], c.iron(1), ['ny']); }

  // The frame between the small wheels, the axles, the wheels, the cylinders and what they drive.
  const { drivers: dr2, small } = g;
  box(m, [-small.x0 + 0.03, 0.34, small.z[0] - 0.24], [small.x0 - 0.03, y0, small.z[1] + 0.24], c.iron(0.5), ['py']);
  if (level < 2) box(m, [-small.x0 + 0.05, 0.17, g.pan[0]], [small.x0 - 0.05, 0.36, g.pan[1]], c.iron(0.45), ['py']);
  if (near) for (const z of dr2.z) tube(m, [[-dr2.x0, dr2.r, z], [dr2.x0, dr2.r, z]], 0.075, 7, c.steel(0.6));
  const crank = -1.9;
  const pin = (z) => [dr2.r + Math.sin(crank) * 0.29, z + Math.cos(crank) * 0.29];
  const [cx, cy, cr2, cz0, cz1, nose] = g.cylinder;
  for (const s of [-1, 1]) {
    for (const z of dr2.z) wheel(m, s, dr2.x0, dr2.x1, z, dr2.r, c, level, { spokes: 7, turn: crank, weight: true });
    for (const z of small.z) wheel(m, s, small.x0, small.x1, z, small.r, c, level, {});
    turned(m, 'z', [s * cx, cy, 0], near ? [[0, cz0], [cr2, cz0], [cr2, cz0 + 0.1], [cr2 - 0.02, cz0 + 0.12], [cr2 - 0.02, cz1 - 0.12], [cr2, cz1 - 0.1], [cr2, cz1], [cr2 * 0.55, cz1 + 0.01], [cr2 * 0.5, nose], [0, nose]] : level === 1 ? [[0, cz0], [cr2, cz0], [cr2, cz1], [cr2 * 0.55, cz1], [cr2 * 0.5, nose], [0, nose]] : [[cr2, cz0], [cr2, cz1], [0, nose]], [12, 10, 6][level], (p, n, i) => ((near ? i === 3 : i === 1 - (level === 2)) ? c.paint(0.95) : i > (near ? 6 : 2) ? c.steel(0.9) : c.iron(0.95))(p));
    box(m, [both(s * small.x1, s * (cx + 0.05))[0], cy + cr2 * 0.7, cz0 + 0.12], [both(s * small.x1, s * (cx + 0.05))[1], y0 + 0.01, cz1 - 0.12], c.iron(0.85), ['py']);
    if (level === 2) continue;
    // (The connecting rod lies outside the coupling rod, both on the pins.)
    const [p0, p1] = [pin(dr2.z[1]), pin(dr2.z[0])];
    const X = dr2.x1 + 0.03;
    const rod = c.steel(1.2);
    const long = (a, b, u0, u1, hh) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const v = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; prism(m, 0, [[a[1] + v[1] * hh, a[0] + v[0] * hh], [b[1] + v[1] * hh, b[0] + v[0] * hh], [b[1] - v[1] * hh, b[0] - v[0] * hh], [a[1] - v[1] * hh, a[0] - v[0] * hh]], ...both(s * u0, s * u1), rod); };
    long(p1, p0, X, X + 0.09, 0.1);
    const head = [cy, -0.02 + g.slide];
    long(p0, head, X + 0.105, X + 0.195, 0.1);
    for (const [q, to] of [[p0, X + 0.22], [p1, X + 0.2]]) turned(m, 'x', [0, q[0], q[1]], s > 0 ? [[0.15, dr2.x1 - 0.03], [0.15, to], [0, to]] : [[0, -to], [0.15, -to], [0.15, 0.03 - dr2.x1]], near ? 11 : 7, c.steel(1.05));
    if (!near) continue;
    tube(m, [[s * cx, cy, cz0 + 0.02], [s * cx, cy, head[1] - 0.05]], 0.045, 7, rod, { caps: true });
    for (const y of [cy - 0.16, cy + 0.16]) bar(m, [s * cx, y, cz0 + 0.02], [s * cx, y, head[1] - 0.25], 0.05, c.steel(0.95), { ends: true });
    box(m, [both(s * (cx - 0.1), s * (X + 0.2))[0], cy - 0.13, head[1] - 0.1], [both(s * (cx - 0.1), s * (X + 0.2))[1], cy + 0.13, head[1] + 0.12], c.steel(0.9));
    // A step and a rail to hold on to behind the cab's door.
    const [e0, e1] = both(s * (cab.x - 0.16), s * (cab.x + out));
    box(m, [e0, cab.sill - 0.42, cab.z0 + 0.02], [e1, cab.sill - 0.37, cab.z0 + 0.29], c.iron(0.9));
    for (const z of [cab.z0 + 0.05, cab.z0 + 0.27]) box(m, [both(s * (cab.x - 0.1), s * (cab.x - 0.06))[0], cab.sill - 0.4, z - 0.02], [both(s * (cab.x - 0.1), s * (cab.x - 0.06))[1], cab.sill, z + 0.02], c.iron(0.7), ['py', 'ny']);
    const rx = s * (cab.x + 0.075);
    bar(m, [rx, cab.sill + bandH + 0.08, cab.z0 + 0.1], [rx, wy1 - 0.1, cab.z0 + 0.1], 0.035, c.brass(1), { ends: true, up: [0, 0, 1] });
    for (const y of [cab.sill + bandH + 0.13, wy1 - 0.15]) bar(m, [rx, y, cab.z0 + 0.1], [s * (cab.x - 0.02), y, cab.z0 + 0.1], 0.028, c.brass(0.9));
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}
