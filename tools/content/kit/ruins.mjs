// Rubble, road blocks and old stone (kit-prop types `garden`, `barrier` and `hall`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-ruins.md):
// a heap of broken stone, a heap of bricks, a cast concrete block, a concrete barrier with its end broken off, a stone altar between four posts, a stout
// column with cut corners and hanging moss. (The wide container is station.mjs's canister.) Each has the size, the front (+z) and about the cover of the
// piece it can stand in for. Nothing is written on any of them.
import { convexHull } from '../env/rock.mjs';
import { cross, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { rng as stream } from '../env/rng.mjs';
import { box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { sheet, tube } from './vessel.mjs';
import { piece } from './oddments.mjs';
import { core, rect, stacked, stonework } from './garden.mjs';

const lerp = (a, b, t) => a + (b - a) * t;
const rng = (seed) => { const s = stream(seed); return (a = 0, b = 1) => s.range(a, b); };

// ---------------------------------------------------------------- rubble

/** A turn by yaw, then a lean about x and about z. */
const turner = (yaw, lx, lz) => {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lx), Math.sin(lx), Math.cos(lz), Math.sin(lz)];
  return ([x, y, z]) => {
    [x, y] = [x * cz - y * sz, x * sz + y * cz];
    [y, z] = [y * cx - z * sx, y * sx + z * cx];
    return [x * cy + z * sy, y, z * cy - x * sy];
  };
};
/**
 * A broken lump: a block of half sizes `h` round `at`, its corners a little out of true (`rough`) and `chips` of them knocked off, turned and leaning
 * (`turn`: [yaw, about x, about z]). What would lie under the ground is cut off flat there.
 */
function lump(m, at, h, turn, colour, r, { rough = 0.12, chips = 2 } = {}) {
  const put = turner(...turn);
  const pts = [];
  const from = Math.floor(r(0, 8));
  for (let i = 0; i < 8; i++) {
    const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    const p = s.map((v, k) => v * h[k] * (1 - r(0, rough)));
    if ((i * 3 + from) % 8 < chips) for (let k = 0; k < 3; k++) { const q = [...p]; q[k] -= s[k] * h[k] * r(0.35, 0.8); pts.push(q); }
    else pts.push(p);
  }
  const world = pts.map(put).map((p) => [p[0] + at[0], Math.max(0, p[1] + at[1]), p[2] + at[2]]);
  for (const f of convexHull(world)) {
    const [a, b, c] = f.map((i) => world[i]);
    const n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-7 || Math.max(a[1], b[1], c[1]) < 0.002) continue;
    triN(m, a, b, c, n, colour);
  }
}
/** What lies between the lumps: a low uneven heap of crumbs, `R` half as wide and deep, `h` high in the middle. */
function crumbs(m, R, h, n, colour, r) {
  const ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = (-i / n) * Math.PI * 2; const q = k * r(0.78, 1); return [Math.cos(a) * R[0] * q, y ? y * r(0.6, 1.2) : 0, Math.sin(a) * R[1] * q]; });
  const [a, b] = [ring(1, 0), ring(0.55, h * 0.75)];
  const top = [r(-0.05, 0.05), h, r(-0.05, 0.05)];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; quadN(m, a[i], a[j], b[j], b[i], [0, 1, 0], colour); triN(m, b[i], b[j], top, [0, 1, 0], colour); }
}

/**
 * A heap of broken stone. `g.lumps`: [x, y, z, half w, half h, half d, yaw, about x, about z], the largest first; `g.bits`: small ones round them, how
 * many. `look`: `stone`, `moss`, `fresh` (where it broke).
 */
export const rubbleMesh = piece((m, seed, size, g, look, level) => {
  const r = rng(seed);
  const base = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: look.much ?? 0.35, reach: 0.16 });
  const tone = () => { const k = r(0.84, 1.14); const f = hex(look.fresh); const t = r(0, 0.25); return (p, n) => scale3(mix3(base(p, n), f, t), k); };
  crumbs(m, [size[0] * 0.43, size[2] * 0.43], 0.055, [11, 7, 5][level], (p, n) => scale3(base(p, n), 0.78), rng(seed + 1));
  g.lumps.forEach(([x, y, z, a, b, c, ...turn], i) => {
    const colour = tone();
    const own = rng(seed + 10 + i);
    if (level === 2 && i > 4) return;
    lump(m, [x, y, z], [a, b, c], turn, colour, own, { rough: 0.26, chips: level === 0 ? 2 + (i % 3) : 0 });
  });
  if (level < 2) for (let i = 0; i < g.bits; i++) {
    const own = rng(seed + 60 + i);
    const a = (i / g.bits) * Math.PI * 2 + own(-0.25, 0.25);
    const h = own(0.02, 0.042);
    if (level === 0 || i % 3 === 0) lump(m, [Math.cos(a) * size[0] * own(0.36, 0.45), h * 0.7, Math.sin(a) * size[2] * own(0.36, 0.45)], [h * own(1, 1.4), h, h * own(0.9, 1.3)], [own(0, 6), own(-0.4, 0.4), own(-0.4, 0.4)], tone(), own, { rough: 0.3, chips: 0 });
  }
});

/**
 * A heap of bricks from a fallen wall: lumps of masonry that held together, loose bricks on and round them. `g.walls`: [x, y, z, courses, bricks a
 * course, yaw, about x, about z]; `g.bricks`: [x, y, z, yaw, about x, about z], the ones that show most first. `look`: `brick`, `dark`, `mortar`.
 */
export const brickRubbleMesh = piece((m, seed, size, g, look, level) => {
  const r = rng(seed);
  const n = noise3(seed + 3);
  const [brick, dark, mortar] = [look.brick, look.dark, look.mortar].map(hex);
  const tone = (t = r(0, 1), k = r(0.85, 1.15)) => (p) => scale3(mix3(mix3(brick, dark, t * t), mortar, 0.45 * clamp01(1.5 * n(p[0] * 9, p[1] * 9, p[2] * 9) - 0.15)), k * groundShade(p[1], 0.14, 0.72));
  const [L, H, D] = [0.125, 0.0425, 0.06];
  /** A block from `lo` to `hi`, put where `place` says; what lies on the ground is left out, farther off its underside too. */
  const block = (place, lo, hi, c) => {
    const at = Array.from({ length: 8 }, (_, i) => place([i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]]));
    const mid = place([0, 1, 2].map((k) => (lo[k] + hi[k]) / 2));
    for (const f of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5], [2, 3, 7, 6], [0, 1, 5, 4]].slice(0, level ? 5 : 6)) {
      const q = f.map((i) => at[i]);
      if (Math.max(...q.map((p) => p[1])) > 0.002) quadN(m, ...q, sub([0, 1, 2].map((k) => (q[0][k] + q[2][k]) / 2), mid), c);
    }
  };
  const bed = (p) => scale3(mix3(mortar, brick, 0.45), 0.62 * groundShade(p[1], 0.1, 0.8));
  if (level === 0) crumbs(m, [size[0] * 0.37, size[2] * 0.38], 0.06, 11, bed, rng(seed + 1));
  else {
    // Farther off: a flat cone of crumbs, and a few of the loose bricks, a little larger and without their undersides.
    const rim = Array.from({ length: 5 }, (_, i) => { const a = (-i / 5) * Math.PI * 2; return [Math.cos(a) * size[0] * 0.4, 0, Math.sin(a) * size[2] * 0.42]; });
    for (let i = 0; i < 5; i++) triN(m, rim[i], rim[(i + 1) % 5], [0, 0.09, 0], [0, 1, 0], bed);
    for (const i of g.far.slice(0, level === 1 ? 6 : 4)) {
      const [x, y, z, ...turn] = g.bricks[i];
      const put = turner(...turn);
      block((p) => { const q = put(p); return [q[0] + x, Math.max(0, q[1] + y), q[2] + z]; }, [-L * 1.2, -H * 1.2, -D * 1.2], [L * 1.2, H * 1.2, D * 1.2], tone(r(0.1, 0.6), r(0.9, 1.15)));
    }
  }
  g.walls.forEach(([x, y, z, courses, across, ...turn], w) => {
    const put = turner(...turn);
    const place = (p) => { const q = put(p); return [q[0] + x, Math.max(0, q[1] + y), q[2] + z]; };
    const [hw, hh] = [across * (L + 0.006), courses * (H + 0.006)];
    // (Farther off the lump is one block.)
    const slab = (lo, hi, c) => block(place, lo, hi, c);
    if (level > 0) return slab([-hw, -hh, -D], [hw, hh, D], tone(0.35, 1));
    slab([-hw + 0.02, -hh + 0.008, -D + 0.008], [hw - 0.05, hh - 0.008, D - 0.008], (p) => scale3(mortar, groundShade(p[1], 0.14, 0.72)));
    for (let c = 0; c < courses; c++) for (let i = 0; i < across; i++) {
      const off = c % 2 ? L * 0.5 : -L * 0.5;
      const x0 = -hw + i * 2 * (L + 0.006) + off;
      const y0 = -hh + c * 2 * (H + 0.006);
      slab([Math.max(-hw - L * 0.3, x0), y0, -D - r(0, 0.004)], [Math.min(hw + L * 0.3, x0 + 2 * L), y0 + 2 * H, D + r(0, 0.004)], tone());
    }
  });
  if (level === 0) g.bricks.forEach(([x, y, z, ...turn], i) => {
    const c = tone();
    const own = rng(seed + 90 + i);
    const half = i % 4 === 3 ? 0.55 : 1;
    lump(m, [x, y, z], [L * half, H, D], turn, c, own, { rough: 0.05, chips: i % 3 === 0 ? 1 : 0 });
  });
});

// ---------------------------------------------------------------- concrete

/** Cast concrete: mottled, streaked by rain, dark at the ground. */
function cast(seed, c, grime = 0.4) {
  const n = noise3(seed + 1);
  return (p, q = [0, 0, 1]) => {
    const k = 1 + 0.08 * n(p[0] * 2.6, p[1] * 2.6, p[2] * 2.6) + 0.05 * n(p[0] * 10, p[1] * 10, p[2] * 10);
    const rain = q[1] < 0.6 ? 1 - grime * 0.3 * clamp01(n(p[0] * 6, 0.4, p[2] * 6) + 0.25) : 1.05;
    return scale3(c, k * rain * groundShade(p[1], 0.3, 1 - grime * 0.6));
  };
}
/** A square plan of half width `a` at height y with its corners cut off, `c` at each (or four of them). */
const cutPlan = (a, y, c) => { const [p, q, r, s] = Array.isArray(c) ? c : [c, c, c, c]; return [[a, y, a - p], [a - p, y, a], [q - a, y, a], [-a, y, a - q], [-a, y, r - a], [r - a, y, -a], [a - s, y, -a], [a, y, s - a]]; };

/**
 * A cast block a crane sets down: its edges bevelled, a groove round it where the form's halves met, the holes of the form's ties, one corner knocked
 * off, a hollow in its top with a loop in it. `look`: `concrete`, `grime`, `paint` (a worn coat over it, none: plain).
 */
export const castBlockMesh = piece((m, seed, size, g, look, level) => {
  const [w, h] = size;
  const X = w / 2;
  const bare = cast(seed, hex(look.concrete), look.grime);
  const wear = noise3(seed + 8);
  const coat = look.paint ? cast(seed + 2, hex(look.paint), look.grime) : null;
  const c = coat ? (p, n) => mix3(coat(p, n), bare(p, n), clamp01(0.2 + 0.75 * wear(p[0] * 3, p[1] * 3, p[2] * 3))) : bare;
  if (level > 0) return box(m, [-X, 0, -X], [X, h, X], c, ['ny']);
  const e = g.bevel;
  const chip = [e, g.chip, e, e * 2.2];
  const ground = [e, e, e * 2.6, e];
  const mid = h * 0.52;
  stacked(m, [cutPlan(X, 0, ground), cutPlan(X, 0.16, e), cutPlan(X, mid - 0.012, e), cutPlan(X - 0.012, mid, e), cutPlan(X, mid + 0.012, e), cutPlan(X, h - 0.34, e), cutPlan(X, h - 0.14, [e, g.chip * 0.45, e, e]), cutPlan(X, h - e, chip), cutPlan(X - e, h, [e * 0.6, g.chip * 0.9, e * 0.6, e * 1.6])], (p, n) => {
    return scale3(c(p, n), Math.abs(p[1] - mid) < 0.005 ? 0.5 : 1);
  });
  const dark = hex(look.hole ?? '#26241f');
  // The ties' holes and the loop's hollow: dark, 2 mm before the face.
  const hole = (o, u, v, n, r) => sheet(m, Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2; return [0, 1, 2].map((k) => o[k] + n[k] * 0.002 + u[k] * Math.cos(a) * r + v[k] * Math.sin(a) * r); }), n, dark);
  for (const [u, n] of [[[1, 0, 0], [0, 0, 1]], [[1, 0, 0], [0, 0, -1]], [[0, 0, 1], [1, 0, 0]], [[0, 0, 1], [-1, 0, 0]]]) for (const a of [-0.3, 0.3]) for (const y of [0.32, h - 0.42]) hole([0, 1, 2].map((k) => n[k] * X + u[k] * a + (k === 1 ? y : 0)), u, [0, 1, 0], n, 0.022);
  sheet(m, [[0.13, 0.055], [0.13, -0.055], [-0.13, -0.055], [-0.13, 0.055]].map(([x, z]) => [x, h + 0.002, z]), [0, 1, 0], dark);
});

/**
 * A cast road barrier with one end broken off: whole from −x, then falling in steps to a low stump at +x. `g.profile`: [[half its depth, height], …] from
 * the ground; `g.top`: [[x, height], …] from −x, the last at +x; `g.bars`: steel that stands out of the break, [x, y, z, dx, dy, dz]; `g.boxes`.
 * `look`: `concrete`, `fresh` (the break), `grime`, `paint` (over its upper half, none: plain), `rust`.
 */
export const brokenBarrierMesh = piece((m, seed, size, g, look, level) => {
  const X = size[0] / 2;
  const c = cast(seed, hex(look.concrete), look.grime);
  const fresh = cast(seed + 5, hex(look.fresh), 0.15);
  const nick = noise3(seed + 21);
  const coat = look.paint ? hex(look.paint) : null;
  const prof = level === 2 ? [g.profile[0], g.profile[2], g.profile.at(-1)] : g.profile;
  const wide = (y) => { let i = 0; while (i < prof.length - 2 && y > prof[i + 1][1]) i++; const [[a, y0], [b, y1]] = [prof[i], prof[i + 1]]; return lerp(a, b, (y - y0) / (y1 - y0)); };
  const line = (pts, x) => { let i = 0; while (i < pts.length - 2 && x > pts[i + 1][0]) i++; const [[a, p], [b, q]] = [pts[i], pts[i + 1]]; return lerp(p, q, clamp01((x - a) / (b - a))); };
  const flat = (x) => g.top.findIndex(([t]) => t >= x - 1e-6) <= 1;
  // Where it is cut across: every quarter of a metre, and finer along the break.
  const cuts = level === 0 ? [...new Set([...g.top.map((t) => t[0]), ...Array.from({ length: 9 }, (_, i) => -X + (i * 2 * X) / 8), ...g.fine])].sort((a, b) => a - b) : g.top.filter((_, i) => level === 1 || i !== 2 || g.top.length < 5).map((t) => t[0]);
  // The break is rough: each side's edge has its own height there.
  const edge = [1, -1].map((s) => cuts.map((x, i) => { const y = line(g.top, x); return level === 0 && !flat(x) && i < cuts.length - 1 ? Math.max(0.3, y + 0.055 * nick(x * 7, s * 4, 0.3)) : y; }));
  for (const [k, s] of [[0, 1], [1, -1]]) {
    for (let j = 0; j + 1 < prof.length; j++) {
      const [ya, yb] = [prof[j][1], prof[j + 1][1]];
      const under = (from, to) => {
        // What stands of this course between two cuts, under the broken edge.
        const pts = [];
        const add = (x, y) => { const q = pts.at(-1); if (!q || Math.hypot(q[0] - x, q[1] - y) > 1e-6) pts.push([x, y]); };
        for (let i = from; i <= to; i++) {
          add(cuts[i], Math.min(yb, Math.max(ya, edge[k][i])));
          if (i < to) for (const y of edge[k][i] > edge[k][i + 1] ? [yb, ya] : [ya, yb]) { const [p, q] = [edge[k][i], edge[k][i + 1]]; if ((p - y) * (q - y) < -1e-9) add(lerp(cuts[i], cuts[i + 1], (y - p) / (q - p)), y); }
        }
        return pts;
      };
      const strips = level === 0 ? cuts.slice(1).map((_, i) => [i, i + 1]) : [[0, cuts.length - 1]];
      for (const [from, to] of strips) {
        const top = under(from, to);
        const poly = [[cuts[from], ya], ...top, [cuts[to], ya]].filter((q, i, all) => { const [a, b] = [all[i - 1], all[i + 1]]; return !a || !b || Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) > 1e-9; });
        const P = ([x, y]) => [x, y, s * wide(y)];
        const paint = ya >= 0.45 ? coat : null;
        const colour = (p, n) => { const own = c(p, n); return paint ? mix3(scale3(paint, groundShade(p[1], 0.3, 0.8)), own, 0.25 + 0.5 * clamp01(nick(p[0] * 5, p[1] * 5, s))) : own; };
        const n = [0, prof[j][0] - prof[j + 1][0], s * (yb - ya)];
        for (let i = 1; i + 1 < poly.length; i++) { const t = [poly[0], poly[i], poly[i + 1]].map(P); if (Math.hypot(...cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-8) triN(m, ...t, n, colour); }
      }
    }
  }
  // Its top, and the break: a ridge down the middle that is rougher than its edges.
  for (let i = 0; i + 1 < cuts.length; i++) {
    const E = (k, q) => [cuts[q], edge[k][q], (k ? -1 : 1) * wide(edge[k][q])];
    const whole = flat(cuts[i + 1]);
    const col = whole ? c : (p, n) => scale3(fresh(p, n), 1 + 0.16 * nick(p[0] * 13, p[1] * 13, p[2] * 13));
    const up = [0.3, 1, 0];
    if (level > 0 || whole) { quadN(m, E(0, i), E(0, i + 1), E(1, i + 1), E(1, i), up, col); continue; }
    const M = (q) => { const y = (edge[0][q] + edge[1][q]) / 2; const loose = q === cuts.length - 1 || flat(cuts[q]); return [cuts[q] + (loose ? 0 : 0.03 * nick(q * 2.7, 1, 1)), y + (loose ? 0 : 0.045 * nick(q * 1.9, 5, 2)), 0.06 * nick(q * 3.3, 2, 7) * (loose ? 0 : 1)]; };
    for (const [k, f] of [[0, 1], [1, 0]]) quadN(m, E(k, i), E(k, i + 1), M(i + 1), M(i), up, (p, n) => scale3(col(p, n), f ? 1 : 0.94));
  }
  for (const [x, i] of [[-X, 0], [X, cuts.length - 1]]) {
    const h = edge[0][i];
    const ys = [...prof.map((p) => p[1]).filter((y) => y < h - 1e-6), h];
    for (let j = 0; j + 1 < ys.length; j++) quadN(m, [x, ys[j], wide(ys[j])], [x, ys[j + 1], wide(ys[j + 1])], [x, ys[j + 1], -wide(ys[j + 1])], [x, ys[j], -wide(ys[j])], [Math.sign(x), 0, 0], x > 0 ? fresh : c);
  }
  if (level === 0) for (const [x, y, z, dx, dy, dz] of g.bars) {
    const rust = hex(look.rust ?? '#6b4028');
    tube(m, [[x, y, z], [x + dx, y + dy, z + dz]], 0.012, 6, () => rust, { caps: true });
  }
});

// ---------------------------------------------------------------- stone

/**
 * A stout column, square with its corners cut off: a moulded foot, a shaft in drums that widens a little to its head, a moulded head. `g.foot`, `g.shaft`
 * [half width at the bottom, at the top], `g.cut` (of a half width), `g.boxes`. `look`: `stone`, `moss`.
 */
export const stoutColumnMesh = piece((m, seed, size, g, look, level) => {
  const [w, h] = size;
  const X = w / 2;
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: look.much ?? 0.4, reach: 0.9 });
  const ring = (a, y) => cutPlan(a, y, a * g.cut);
  const [s0, s1] = g.shaft;
  const R = (y) => lerp(s0, s1, (y - 0.64) / (h - 1.28));
  if (level === 2) return stacked(m, [ring(X, 0), ring(X, 0.52), ring(s0, 0.6), ring(s1, h - 0.6), ring(X, h - 0.5), ring(X, h)], c);
  if (level === 1) return stacked(m, [ring(X, 0), ring(X, 0.5), ring(s0 + 0.03, 0.63), ring(s1 + 0.03, h - 0.63), ring(X, h - 0.5), ring(X, h)], c);
  const rows = [[X, 0], [X, 0.15], [X - 0.02, 0.17], [X - 0.02, 0.34], [X, 0.36], [X, 0.47], [X - 0.03, 0.51], [X - 0.1, 0.56], [s0 + 0.1, 0.6], [s0 + 0.09, 0.64], [s0, 0.67]];
  const joints = [1.18, 1.72, 2.24];
  for (const y of joints) rows.push([R(y), y - 0.014], [R(y) - 0.012, y - 0.006], [R(y) - 0.012, y + 0.006], [R(y), y + 0.014]);
  rows.push([s1, h - 0.68], [s1 + 0.05, h - 0.66], [s1 + 0.05, h - 0.62], [s1 + 0.09, h - 0.58], [X - 0.05, h - 0.52], [X, h - 0.47], [X, h - 0.2], [X - 0.025, h - 0.18], [X - 0.025, h - 0.12], [X, h - 0.1], [X, h - 0.012], [X - 0.012, h]);
  const nick = noise3(seed + 31);
  stacked(m, rows.map(([a, y]) => ring(a, y)), (p, n) => scale3(c(p, n), joints.some((y) => Math.abs(p[1] - y) < 0.008) ? 0.5 : nick(p[0] * 6, p[1] * 3, p[2] * 6) > 0.42 ? 0.82 : 1));
  core(m, [ring(s0 - 0.08, 0.05), ring(s0 - 0.08, h - 0.05)], c, level);
});

/**
 * A stone altar: a moulded foot, a block with sunk panels under a slab, a cut-cornered post at each corner. `g.foot`, `g.body`, `g.slab`: [half width,
 * half depth, y0, y1]; `g.posts`: [x, z, half width at the foot, at the head]; `g.boxes`. `look`: `stone`, `moss`.
 */
export const stoneAltarMesh = piece((m, seed, size, g, look, level) => {
  const h = size[1];
  const c = stonework(seed, hex(look.stone), { moss: hex(look.moss), much: look.much ?? 0.35, reach: 0.5 });
  const foot = (x, z, y, k) => [[x, y, z - k], [x - k, y, z], [k - x, y, z], [-x, y, z - k], [-x, y, k - z], [k - x, y, -z], [x - k, y, -z], [x, y, k - z]];
  const [fx, fz, , fy] = g.foot;
  const k = g.foot[4];
  stacked(m, level === 0 ? [foot(fx, fz, 0, k), foot(fx, fz, fy - 0.075, k), foot(fx - 0.022, fz - 0.022, fy - 0.055, k), foot(fx - 0.022, fz - 0.022, fy - 0.015, k), foot(fx - 0.036, fz - 0.036, fy, k)] : [foot(fx, fz, 0, k), foot(fx, fz, fy, k)], c);
  const [bx, bz, y0, y1] = g.body;
  const [sx, sz, t0, t1] = g.slab;
  for (const [ux, uz, half, out] of [[1, 0, bx, bz], [-1, 0, bx, bz], [0, 1, bz, bx], [0, -1, bz, bx]]) {
    const N = ux ? [0, 0, ux] : [uz, 0, 0];
    const U = ux ? [1, 0, 0] : [0, 0, 1];
    const P = (u, y, d) => [0, y, 0].map((v, i) => v + U[i] * u + N[i] * (out - d));
    const face = (a, y, b, z, d, col = c) => quadN(m, P(a, y, d), P(b, y, d), P(b, z, d), P(a, z, d), N, (p) => col(p, N));
    if (level > 0) { face(-half, y0, half, y1, 0); continue; }
    // Sunk panels: three along its length, one at each end; 2 cm deep, a bevel round each.
    const count = ux ? 3 : 1;
    const [lo, hi] = [y0 + 0.075, y1 - 0.065];
    const free = half - g.free;
    const each = (2 * free) / count;
    const inside = [];
    for (let i = 0; i < count; i++) inside.push([-free + i * each + 0.035, -free + (i + 1) * each - 0.035]);
    face(-half, y0, half, lo, 0);
    face(-half, hi, half, y1, 0);
    let at = -half;
    for (const [a, b] of [...inside, [half, half]]) { face(at, lo, a, hi, 0); at = b; }
    for (const [a, b] of inside) {
      const d = 0.024;
      const [O, I] = [[P(a, lo, 0), P(b, lo, 0), P(b, hi, 0), P(a, hi, 0)], [P(a + d, lo + d, d), P(b - d, lo + d, d), P(b - d, hi - d, d), P(a + d, hi - d, d)]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const inward = [[0, 1, 0], U.map((v) => -v), [0, -1, 0], U][i]; quadN(m, O[i], O[j], I[j], I[i], [0, 1, 2].map((q) => N[q] + inward[q]), (p) => scale3(c(p, N), i === 2 ? 0.7 : i === 0 ? 1.05 : 0.88)); }
      quadN(m, ...I, N, (p) => scale3(c(p, N), 0.9));
    }
  }
  // The slab it carries, its edge rounded over, worn at the front.
  stacked(m, level === 0 ? [rect(sx - 0.035, sz - 0.035, t0), rect(sx - 0.01, sz - 0.01, t0 + 0.03), rect(sx, sz, t0 + 0.04), rect(sx, sz, t1 - 0.02), rect(sx - 0.02, sz - 0.02, t1)] : [rect(sx, sz, t0), rect(sx, sz, t1)], (p, n) => scale3(c(p, n), n[1] > 0.6 ? 1.07 : 1), { bottom: true });
  if (level === 0) core(m, [rect(bx - 0.06, bz - 0.06, 0.03), rect(bx - 0.06, bz - 0.06, t1 - 0.03)], c, level);
  const [px, pz, a0, a1] = g.posts;
  for (const [ix, iz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const ring = (a, y) => (level === 2 ? rect(a * 0.96, a * 0.96, y, ix * px, iz * pz) : cutPlan(a, y, a * 0.42).map((p) => [p[0] + ix * px, p[1], p[2] + iz * pz]));
    stacked(m, level === 0 ? [ring(a0, fy), ring(a0, fy + 0.09), ring(a0 - 0.022, fy + 0.11), ring(a1 - 0.036, h - 0.17), ring(a1 - 0.006, h - 0.145), ring(a1 - 0.006, h - 0.12), ring(a1, h - 0.1), ring(a1, h - 0.03), ring(a1 - 0.03, h)] : [ring(a0, fy), ring(a1, h)], c);
  }
});

// ---------------------------------------------------------------- moss

/**
 * Moss hanging from a beam or a ledge: strands of many lengths, three deep, out of a mat at its top. `g.hang`: [[x, how low it hangs], …] its outline;
 * `g.strands`: how many at each level. `look`: `moss`, `dark` (deep in it), `tip`.
 */
export const hangingMossMesh = piece((m, seed, size, g, look, level) => {
  const [w, h, d] = size;
  const [X, Z] = [w / 2, d / 2];
  const [moss, dark, tip] = [look.moss, look.dark, look.tip].map(hex);
  const low = (x) => { const q = g.hang; let i = 0; while (i < q.length - 2 && x > q[i + 1][0]) i++; return lerp(q[i][1], q[i + 1][1], clamp01((x - q[i][0]) / (q[i + 1][0] - q[i][0]))); };
  const count = g.strands[level];
  // (The mat's lumps stand out a little over the strands: farther off these reach as far.)
  const [W, top] = level === 0 ? [X, h] : [X * 1.08, h * 1.03];
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const deep = (i % 3) - 1;
    const half = (level === 0 ? r(0.027, 0.04) : level === 1 ? 0.052 : X / count) * (i === 0 || i === count - 1 ? 0.8 : 1);
    const x = lerp(-W + half, W - half, u);
    const z = deep * (Z - 0.021);
    const end = Math.max(0, low(x) + (level === 0 ? r(0, 0.16) * (i % 2 ? 1 : 0.2) + (deep ? 0.06 : 0) : 0));
    const tone = r(0.82, 1.16) * (deep < 0 ? 0.8 : 1);
    const colour = (p) => { const t = clamp01((h - p[1]) / (h - end + 1e-6)); return scale3(mix3(mix3(dark, moss, clamp01(t * 2.2 + 0.25)), tip, clamp01(t * 1.6 - 0.75)), tone); };
    if (level === 0) {
      const n = 4;
      const sway = r(-0.02, 0.02);
      const ph = r(0, 6);
      const path = Array.from({ length: n + 1 }, (_, q) => { const t = q / n; return [Math.min(X - 0.012, Math.max(0.012 - X, x + sway * t + 0.012 * Math.sin(ph + t * 7))), lerp(h, end, t), z * (1 - 0.25 * t)]; });
      const fat = [0.8, 1.15, 0.85, 0.8, 0.1];
      tube(m, path, fat.map((k) => [half * k, 0.019 * Math.min(1, k)]), 4, (p) => colour(p), { up: [0, 0, 1] });
    } else {
      // Farther off a strand is a leaf of two pieces, seen from both sides.
      const rows = level === 1 ? [[top, 1], [lerp(h, end, 0.6), 0.95], [end, 0.2]] : [[top, 1], [end, 0.45]];
      for (let q = 0; q + 1 < rows.length; q++) { const [[a, p], [b, s]] = [rows[q], rows[q + 1]]; for (const f of [1, -1]) quadN(m, [x - half * p, a, z], [x + half * p, a, z], [x + half * s, b, z], [x - half * s, b, z], [0, 0, f], colour); }
    }
  }
  // The mat it grows from: uneven lumps side by side.
  if (level === 0) for (let i = 0; i < 4; i++) {
    const own = rng(seed + 30 + i);
    lump(m, [lerp(-X, X, (i + 0.5) / 4), h - 0.035, 0], [X / 4 + 0.022, 0.035 + own(0, 0.03), Z], [0, own(-0.1, 0.1), own(-0.14, 0.14)], (p, n) => scale3(mix3(dark, moss, n[1] > 0.5 ? 0.85 : 0.5), 0.9), own, { rough: 0.25, chips: 3 });
  }
  if (level === 1) for (const f of [1, -1]) quadN(m, [-W, h - 0.09, f * Z], [W, h - 0.09, f * Z], [W, top, f * Z], [-W, top, f * Z], [0, 0, f], () => scale3(mix3(dark, moss, 0.55), 0.9));
});
