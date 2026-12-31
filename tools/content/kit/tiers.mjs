// Stone tiers to sit on, bent round one centre (kit-prop kinds `roundtiers`, and `fountaincorner` with `tiers.turn`; docs/coordination/2026-12-30-round-tiers.md):
// the owner's fountain seating at St. Jasper's (30 December 2026). A section is a slice of the ring; sections beside each other meet face to face, and each
// closes its own ends, so that a row of them stops cleanly wherever it stops. Our own shapes and colours.
import { rng } from '../env/rng.mjs';
import { Mesh, groundShade, hex, quadN, scale3 } from './geom.mjs';

/** The tiers' outer line (m from the centre). */
const outer = (T) => T.from + T.deep * T.count;
const rad = (deg) => (deg * Math.PI) / 180;
/** How far a tread stands out over its riser, how thick its edge is, and how much of that is rounded off (m). */
const LIP = { out: 0.025, thick: 0.07, round: 0.022 };
/** Half the width of the joint between two slabs (m). */
const JOINT = 0.006;
/** Flat lengths to a section at each level. */
const FACETS = [6, 3, 2];

/**
 * Sections of tiers round (0, F), behind it: each `T.turn` degrees, `n` of them side by side, the middle of the row on −z. `T`: `from` (the first tier's
 * front, m from the centre), `deep`, `high`, `count`. Each section is two slabs long, a tone to each; the joints between slabs show on the near level.
 */
export function roundTiers(m, seed, T, { F, n = 1, stone, level }) {
  const facets = FACETS[level];
  const all = n * facets;
  const step = rad(T.turn) / facets;
  const at = (i) => (i - all / 2) * step;
  const p = (r, i, y) => [r * Math.sin(at(i)), y, F - r * Math.cos(at(i))];
  const back = outer(T);
  const near = level === 0;
  const lip = near ? LIP.out : 0;
  // (By its place in the section: every section of a kind is the same stone, so they can stand in any order.)
  const r = rng(seed);
  const tone = Array.from({ length: 2 * (T.count + 1) }, () => 1 + r.range(-1, 1) * (level === 2 ? 0 : 0.055));
  const slab = (k, i) => scale3(stone, tone[k * 2 + (((i % facets) * 2 >= facets) ? 1 : 0)]);
  for (let k = 0; k < T.count; k++) {
    const [r0, r1, y0, y1] = [T.from + T.deep * k, T.from + T.deep * (k + 1), T.high * k, T.high * (k + 1)];
    for (let i = 0; i < all; i++) {
      const c = slab(k, i);
      const mid = (at(i) + at(i + 1)) / 2;
      const out = [-Math.sin(mid), 0, Math.cos(mid)]; // (towards the centre: the way one sits)
      const top = scale3(c, 1.05);
      const riser = (q) => scale3(c, q[1] > y0 + 0.2 ? 0.9 : 0.72);
      if (!near) {
        quadN(m, p(r1, i, y1), p(r1, i + 1, y1), p(r0, i + 1, y1), p(r0, i, y1), [0, 1, 0], top);
        quadN(m, p(r0, i, y0), p(r0, i + 1, y0), p(r0, i + 1, y1), p(r0, i, y1), out, riser);
        continue;
      }
      // Near: a tread with a worn edge, a little over its riser, the riser in its shade. Where two slabs meet each gives half the joint's width.
      const joint = (q) => q > 0 && q < all && (q * 2) % facets === 0;
      const strip = (a, b, tone, dim = 1) => {
        const [e, base, over] = [r0, r0 + lip, k + 1 < T.count ? r1 + lip : r1];
        const line = (d, u) => quadN(m, a(d[0], d[1]), b(d[0], d[1]), b(d[2], d[3]), a(d[2], d[3]), u, d[4]);
        line([over, y1, e + LIP.round, y1, scale3(tone, 1.05 * dim)], [0, 1, 0]);
        line([e + LIP.round, y1, e, y1 - LIP.round, scale3(tone, 1.1 * dim)], [out[0], 1, out[2]]);
        line([e, y1 - LIP.round, e, y1 - LIP.thick, scale3(tone, 0.96 * dim)], out);
        line([e, y1 - LIP.thick, base, y1 - LIP.thick, scale3(tone, 0.5 * dim)], [0, -1, 0]);
        line([base, y1 - LIP.thick, base, y0, (q) => scale3(tone, (q[1] > y0 + 0.2 ? 0.8 : 0.66) * dim)], out);
      };
      const edge = (q, s) => (rr, y) => { const v = p(rr, q, y); return [v[0] + s * JOINT * Math.cos(at(q)), y, v[2] + s * JOINT * Math.sin(at(q))]; };
      strip(edge(i, joint(i) ? 1 : 0), edge(i + 1, joint(i + 1) ? -1 : 0), c);
      if (joint(i)) strip(edge(i, -1), edge(i, 1), c, 0.55);
    }
    // Both ends: the slab's own side, straight to the centre, down to the ground.
    for (const [i, s] of [[0, -1], [all, 1]]) {
      const n3 = [s * Math.cos(at(i)), 0, s * Math.sin(at(i))];
      const side = (q) => scale3(slab(k, Math.min(i, all - 1)), 0.9 * groundShade(q[1], 0.4, 0.75));
      quadN(m, p(r0 + lip, i, 0), p(r1 + (k + 1 < T.count ? lip : 0), i, 0), p(r1 + (k + 1 < T.count ? lip : 0), i, y1), p(r0 + lip, i, y1), n3, side);
      if (near) quadN(m, p(r0, i, y1 - LIP.thick), p(b0(r0), i, y1 - LIP.thick), p(b0(r0), i, y1), p(r0, i, y1 - LIP.round), n3, side);
    }
  }
  for (let i = 0; i < all; i++) {
    const mid = (at(i) + at(i + 1)) / 2;
    quadN(m, p(back, i, 0), p(back, i + 1, 0), p(back, i + 1, T.high * T.count), p(back, i, T.high * T.count), [Math.sin(mid), 0, -Math.cos(mid)], (q) => scale3(slab(T.count, i), 0.88 * groundShade(q[1], 0.5, 0.75)));
  }
  return m;
}
const b0 = (r0) => r0 + LIP.out;

/**
 * What they collide as: boxes in strips across, each holding all that is drawn in it (a shot is tested against what is drawn inside a box); a strip
 * ends where the drawn line (a tier's front, or past its corner the end's side) has come `off` m inside the box, square to that line.
 */
export function roundTierBoxes(T, F, n = 1, off = 0.1) {
  const half = (rad(T.turn) * n) / 2;
  const back = outer(T);
  const cm = (v) => Math.round(v * 1000) / 1000;
  const boxes = [];
  for (let k = 0; k < T.count; k++) {
    const r0 = T.from + T.deep * k;
    const y = cm(T.high * (k + 1));
    const [front, side] = [r0 * Math.sin(half), back * Math.sin(half)];
    /** The near line of the slice over x: the tier's front, past its corner the end's side. */
    const lo = (x) => (x <= front ? Math.sqrt(r0 * r0 - x * x) : x / Math.tan(half));
    const inside = (a, b) => { const d = Math.abs(lo(b) - lo(a)); return d / Math.hypot(1, d / Math.max(1e-6, b - a)); };
    for (let x = 0; x < side - 0.01; ) {
      let to = x;
      const stop = x < front - 0.01 ? front : side;
      while (to < stop && inside(x, Math.min(stop, to + 0.02)) <= off) to = Math.min(stop, to + 0.02);
      if (stop - to < 0.06) to = stop;
      // (The tread's edge stands out a little over its riser; a flat facet lies a little inside the true circle.)
      const [z0, z1] = [cm(F - Math.sqrt(back * back - x * x)), cm(F - Math.min(lo(x), lo(to)))];
      for (const s of x === 0 ? [0] : [-1, 1]) boxes.push([cm(s === 0 ? -to : s < 0 ? -to : x), 0, z0, cm(s === 0 ? to : s < 0 ? -x : to), y, z1]);
      x = to;
    }
  }
  return boxes;
}

/** One section by itself, centred on its footprint; its front (+z) looks at the centre, which lies `g.at` m before its middle. */
export function roundTiersMesh(seed, size, g, look, level) {
  const m = new Mesh();
  roundTiers(m, seed, g, { F: g.at, stone: hex(look.stone), level });
  if (level === 0) m.boxes = roundTierBoxes(g, g.at);
  return m;
}
