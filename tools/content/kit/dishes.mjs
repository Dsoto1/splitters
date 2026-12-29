// Two dishes of an outpost (kit-prop type `station`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-ruins-3.md): a large one on a
// tapered tower with a fork, and a small one on a post over a cross of four feet. Both look up and towards −z, as the old ones they can stand in for; each
// has that one's size and collision boxes. Nothing is written on them and nothing glows.
import { bar, box, clamp01, hex, scale3 } from './geom.mjs';
import { sheet, tube } from './vessel.mjs';
import { paint, piece } from './oddments.mjs';
import { stacked } from './garden.mjs';
import { prism } from './depot.mjs';

const TAU = Math.PI * 2;
/** A rectangle's plan at height y, half widths x and z round (cx, cz), its corners cut off by `c`. */
const cutRect = (x, z, y, c, cx = 0, cz = 0) => [[x, z - c], [x - c, z], [c - x, z], [-x, z - c], [-x, c - z], [c - x, -z], [x - c, -z], [x, c - z]].map(([u, w]) => [cx + u, y, cz + w]);

/** The dish's own frame: `at` its middle [y, z] in the plane of its rim, `tilt` how far that plane leans from level. `at(r, a, t)`: r from the middle, t towards where it looks. */
const frame = ([y, z], tilt) => {
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const turn = ([u, d, n]) => [u, d * s + n * c, z * 0 + d * c - n * s];
  return { turn, at: (r, a, t) => { const p = turn([Math.cos(a) * r, Math.sin(a) * r, t]); return [p[0], y + p[1], z + p[2]]; }, dir: (a, nr, nn) => turn([Math.cos(a) * nr, Math.sin(a) * nr, nn]) };
};

/**
 * The dish itself, a closed shell: `rows` [[radius, along], …] from the middle of its back round the rim to the middle of its bowl, `seg` sides, `panels` of
 * them between two darker seams (0: none) where the bowl is wider than `open`, `tone(row)` the colour of a row's band.
 */
function shell(m, F, rows, seg, tone, seams = 0, open = 0) {
  const cuts = [];
  for (let k = 0; k < seg; k++) {
    const a = (k / seg) * TAU;
    if (seams && k % 2 === 1) cuts.push([a - seams, false], [a + seams, true]);
    else cuts.push([a, false]);
  }
  rows.slice(1).forEach(([r1, t1], j) => {
    const [r0, t0] = rows[j];
    const L = Math.hypot(r1 - r0, t1 - t0) || 1;
    const [nr, nn] = [(t1 - t0) / L, (r0 - r1) / L];
    const bowl = nn > 0.2;
    cuts.forEach(([a], k) => {
      const [b, after] = cuts[(k + 1) % cuts.length];
      const z = k + 1 === cuts.length ? b + TAU : b;
      const seam = after && Math.min(r0, r1) > open; // (The narrow strip between two panels, in the bowl's outer part: further in it would be too thin to draw without a flicker.)
      const col = seam && bowl ? (p, n) => scale3(tone(j)(p, n), 0.5) : tone(j);
      const put = (r, w, t, q) => { const [p, n] = [F.at(r, w, t), F.dir(q, nr, nn)]; return m.vertex(p, n, [0, 0], col(p, n)); };
      // (Seen from outside, along the way the rows run: a before b on the left.)
      const face = (i) => (i.length === 4 ? m.quad(...i) : m.tri(...i));
      if (r0 < 1e-6) face([put(0, a, t0, (a + z) / 2), put(r1, z, t1, z), put(r1, a, t1, a)].reverse());
      else if (r1 < 1e-6) face([put(r0, a, t0, a), put(r0, z, t0, z), put(0, a, t1, (a + z) / 2)].reverse());
      else face([put(r0, a, t0, a), put(r0, z, t0, z), put(r1, z, t1, z), put(r1, a, t1, a)].reverse());
    });
  });
}

/** What stands up from the bowl's middle: a post, a short horn on its head, three thin stays to the bowl. `g`: [foot along, to, radius below, above]. */
function feed(m, F, [t0, t1, r0, r1], level, metal, tip, stays) {
  const P = (t) => F.at(0, 0, t);
  const near = level === 0;
  if (near) tube(m, [P(t0 - 0.03), P(t0 + 0.05), P(t0 + 0.05), P(t1 - 0.2), P(t1 - 0.17), P(t1 - 0.03), P(t1)], [r0 * 1.5, r0 * 1.4, r0, r1, r1 * 1.55, r1 * 1.55, r1 * 1.1], 9, (p, n, row) => (row > 3 ? tip : metal)(p, n), { caps: true });
  else tube(m, [P(t0 - 0.03), P(t1)], [r0 * 1.1, r1 * 1.4], [9, 5, 3][level], metal, { caps: true });
  if (near) for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k / 3) * TAU; tube(m, [F.at(stays[0], a, stays[1]), F.at(r1, a, t1 - 0.12)], 0.011, 4, metal); }
}

/** The large dish. `g`: `at`, `tilt`, `rows` for each level, `accent` the row of its bowl that has the accent colour, `feed`, `stays`, `foot`, `tower`, `boxes`. */
export const largeDishMesh = piece((m, seed, size, g, look, level) => {
  const F = frame(g.at, (g.tilt * Math.PI) / 180);
  const near = level === 0;
  const [white, back, steel, base, accent] = ['bowl', 'back', 'steel', 'base', 'accent'].map((k, i) => paint(seed + i, hex(look[k]), { rust: look.rust ?? 0.05, reach: 0.3 }));
  const rows = g.rows[level];
  const rim = rows.reduce((b, q, i) => (q[0] > rows[b][0] ? i : b), 0);
  shell(m, F, rows, [24, 12, 8][level], (j) => (j === rows.length - 1 - g.accent ? accent : j < rim ? back : white), near ? 0.008 : 0, 0.8);
  feed(m, F, g.feed, level, steel, accent, g.stays);
  // Ribs behind the bowl, from the drum to the rim.
  if (level < 2) for (let k = 0; k < 10; k++) { const a = ((k + 0.5) / 10) * TAU; const [[r0, t0], [r1, t1]] = g.rib; if (near) bar(m, F.at(r0, a, t0), F.at(r1, a, t1), 0.06, steel, { up: F.dir(a, 0, 1) }); }
  // The foot, the tower with its cut corners, the fork.
  const [cz, fx, fz, fy] = g.foot;
  stacked(m, near ? [cutRect(fx, fz, 0, 0.05, 0, cz), cutRect(fx, fz, fy - 0.006, 0.05, 0, cz), cutRect(fx - 0.015, fz - 0.015, fy, 0.05, 0, cz)] : [cutRect(fx, fz, 0, 0.05, 0, cz), cutRect(fx, fz, fy, 0.05, 0, cz)], base);
  const [x0, z0, x1, z1, y1] = g.tower;
  const wide = (k) => [x0 + (x1 - x0) * k, z0 + (z1 - z0) * k];
  const course = (y, less = 0) => { const [x, z] = wide((y - fy) / (y1 - fy)); return cutRect(x - less, z - less, y, 0.06, 0, cz); };
  stacked(m, near ? [course(fy), course(y1)] : [course(fy), course(y1)], steel);
  for (const s of [-1, 1]) prism(m, 0, g.fork, s * g.cheek[s > 0 ? 0 : 1], s * g.cheek[s > 0 ? 1 : 0], steel, { skip: [g.fork.length - 1] });
  if (!near) return;
  for (const s of [-1, 1]) tube(m, [[s * (g.cheek[1] - 0.01), 1.79, g.pin], [s * (g.cheek[1] + 0.035), 1.79, g.pin]], 0.1, 10, accent, { caps: true });
  // A hatch in the tower's back, a cable up its side, bolts on the foot.
  const on = (x, y, out = 0.004) => { const [, z] = wide((y - fy) / (y1 - fy)); return [x, y, cz + z + out]; };
  sheet(m, [on(-0.22, 0.34), on(0.22, 0.34), on(0.22, 1.02), on(-0.22, 1.02)].map((p) => p), [0, 0.2, 1], (p, n) => scale3(base(p, n), 0.85));
  box(m, [0.12, 0.62, on(0, 0.62)[2] - 0.02], [0.16, 0.76, on(0, 0.62)[2] + 0.03], hex('#24272b'));
  for (const s of [-1, 1]) for (const q of [-1, 1]) box(m, [s * (fx - 0.11) - 0.035, fy - 0.004, cz + q * (fz - 0.11) - 0.035], [s * (fx - 0.11) + 0.035, fy + 0.035, cz + q * (fz - 0.11) + 0.035], (p, n) => scale3(steel(p, n), 0.7), ['ny']);
});

/** The small dish. `g`: as the large one; `pads` [across, z before, z behind, half a pad, height], `block` [half wide, z0, z1], `step` and `post` [half wide, z0, z1, top]. */
export const smallDishMesh = piece((m, seed, size, g, look, level) => {
  const F = frame(g.at, (g.tilt * Math.PI) / 180);
  const near = level === 0;
  const [white, back, steel, base, accent] = ['bowl', 'back', 'steel', 'base', 'accent'].map((k, i) => paint(seed + i, hex(look[k]), { rust: look.rust ?? 0.05, reach: 0.3 }));
  const rows = g.rows[level];
  const rim = rows.reduce((b, q, i) => (q[0] > rows[b][0] ? i : b), 0);
  shell(m, F, rows, [24, 12, 8][level], (j) => (j === rows.length - 1 - g.accent ? accent : j < rim ? back : white), near ? 0.01 : 0, 0.7);
  feed(m, F, g.feed, level, steel, accent, g.stays);
  const [px, za, zb, half, high] = g.pads;
  const plan = (x, z, k, cx, cz) => (near ? [cutRect(x, z, 0, k, cx, cz), cutRect(x, z, high - 0.02, k, cx, cz), cutRect(x - 0.02, z - 0.02, high, k, cx, cz)] : [cutRect(x, z, 0, k, cx, cz), cutRect(x, z, high, k, cx, cz)]);
  for (const s of [-1, 1]) for (const z of [za, zb]) {
    stacked(m, plan(half, half, half * 0.42, s * px, z), base);
    if (near) box(m, [s * px - 0.05, high - 0.004, z - 0.05], [s * px + 0.05, high + 0.03, z + 0.05], (p, n) => scale3(steel(p, n), 0.7), ['ny']);
  }
  const [bx, b0, b1] = g.block;
  box(m, [-bx, 0, b0], [bx, high - 0.006, b1], base, ['ny']);
  const level2 = ([x, z0, z1, top], y0, c, col) => stacked(m, [cutRect(x, (z1 - z0) / 2, y0, c, 0, (z0 + z1) / 2), cutRect(x, (z1 - z0) / 2, top, c, 0, (z0 + z1) / 2)], col);
  level2(g.step, high - 0.01, 0.05, steel);
  // The post, cut off slanting under the dish.
  const [x, z0, z1, top] = g.post;
  const y = (z) => top + (z - z0);
  prism(m, 0, [[z0, g.step[3] - 0.01], [z1, g.step[3] - 0.01], [z1, y(z1)], [z0, y(z0)]], -x, x, steel, { skip: [0] });
  if (!near) return;
  for (const s of [-1, 1]) tube(m, [[s * (x - 0.01), 1.02, 0.12], [s * (x + 0.04), 1.02, 0.12]], 0.09, 9, accent, { caps: true });
  box(m, [-0.13, 0.5, z1 - 0.004], [0.13, 0.86, z1 + 0.05], base, ['nz']);
  // Ribs across its back.
  for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU; const [[r0, t0], [r1, t1]] = g.rib; bar(m, F.at(r0, a, t0), F.at(r1, a, t1), 0.045, steel, { up: F.dir(a, 0, 1) }); }
});
