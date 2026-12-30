// What goods are packed in (KIT-REFRESH wave 3, docs/coordination/2026-12-29-kit-refresh.md): a boarded crate (`boardcrate`), a crate in a steel frame
// (`steelcrate`), an open bin of planks between posts (`plankbin`) and a cardboard carton (`packcarton`). Each fills its bounds,
// [-w/2, w/2] × [0, h] × [-d/2, d/2], and collides as its box; its boards lie where the first versions' lay, so a shot finds the same cover.

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { woodTone } from './crate.mjs';
import { Mesh, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, standIn, triN } from './geom.mjs';
import { along, fill, sheet } from './vessel.mjs';

const lerp = (p, q, t) => p + (q - p) * t;
const unit = (k) => [0, 1, 2].map((i) => (i === k ? 1 : 0));

/** One face of the block `lo`–`hi`: `at(u, v, o)` is the point (u, v) of it, `o` deep in; `ua` and `va` are the axes u and v run along. */
function faceOf(lo, hi, k, s) {
  const [ua, va] = k === 0 ? [2, 1] : k === 1 ? [0, 2] : [0, 1];
  return { k, s, ua, va, n: unit(k).map((x) => x * s), at: (u, v, o = 0) => { const p = [0, 0, 0]; p[ua] = u; p[va] = v; p[k] = s > 0 ? hi[k] - o : lo[k] + o; return p; } };
}

/**
 * A board on a face, over `rect` [u0, v0, u1, v1], its front `o` deep with edges drawn in by `e`; `deep` how deep each of its four edges (at u0, u1, v0, v1)
 * reaches, null: not drawn. What lies deep is in shadow (`dark`).
 * `on`: how far each edge runs on past the rect, out of sight behind its neighbour; such an edge is a groove's wall, dark all through.
 */
function plate(m, F, [u0, v0, u1, v1], o, e, deep, col, dark = 0.45, on = [0, 0, 0, 0]) {
  const [a0, a1, b0, b1] = [u0 + (deep[0] === null ? 0 : e), u1 - (deep[1] === null ? 0 : e), v0 + (deep[2] === null ? 0 : e), v1 - (deep[3] === null ? 0 : e)];
  const fn = typeof col === 'function' ? col : () => col;
  quadN(m, F.at(a0, b0, o), F.at(a1, b0, o), F.at(a1, b1, o), F.at(a0, b1, o), F.n, fn);
  const edge = (p, q, P, Q, d, w, run) => {
    if (d === null) return;
    const [A, B] = [F.at(...p, o), F.at(...q, o)];
    const n = F.n.map((x, i) => x * 0.5 + (i === F.ua ? w[0] : i === F.va ? w[1] : 0));
    const shade = (x, nn) => { const c = fn(x, nn); return Math.abs(x[F.k] - A[F.k]) > 1e-5 ? scale3(c, run ? 0.06 : dark) : scale3(c, run ? 0.4 : 0.94); };
    quadN(m, A, B, F.at(...Q, d), F.at(...P, d), n, shade);
  };
  edge([a0, b0], [a0, b1], [u0 - on[0], v0], [u0 - on[0], v1], deep[0], [-1, 0], on[0]);
  edge([a1, b0], [a1, b1], [u1 + on[1], v0], [u1 + on[1], v1], deep[1], [1, 0], on[1]);
  edge([a0, b0], [a1, b0], [u0, v0 - on[2]], [u1, v0 - on[2]], deep[2], [0, -1], on[2]);
  edge([a0, b1], [a1, b1], [u0, v1 + on[3]], [u1, v1 + on[3]], deep[3], [0, 1], on[3]);
}

/** Boards side by side over `rect`, along u (or v with `up`), a groove between each two: nothing shows through. Returns where they meet.
 * (A groove's two walls run on past where they meet, behind the other board: the shadow map draws every face pulled inwards along its normal
 * (packages/client/src/game/sunSkirts.ts), and walls that only touch let a line of light through.) */
function boarding(m, F, rect, o, g, r, tone, { up = false, ends = null, wild = 0.16, n: count = 0 } = {}) {
  const [a, b] = up ? [rect[0], rect[2]] : [rect[1], rect[3]];
  const n = count || Math.max(2, Math.round((b - a) / g));
  const cuts = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? i / n : (i + r.jitter(wild)) / n));
  const groove = Math.min(0.02, (0.2 * (b - a)) / n);
  const [e, on] = [groove * 0.3, 0.016];
  const deep = o + groove * 0.15 * (1 + on / e);
  along(m, unit(up ? F.va : F.ua), () => {
    for (let i = 0; i < n; i++) {
      const [p, q] = [lerp(a, b, cuts[i]), lerp(a, b, cuts[i + 1])];
      const [d0, d1] = [i ? deep : ends, i < n - 1 ? deep : ends];
      const [r0, r1] = [i ? on : 0, i < n - 1 ? on : 0];
      plate(m, F, up ? [p, rect[1], q, rect[3]] : [rect[0], p, rect[2], q], o, e, up ? [d0, d1, ends, ends] : [ends, ends, d0, d1], tone(i), 0.6, up ? [r0, r1, 0, 0] : [0, 0, r0, r1]);
    }
  });
  return cuts.map((c) => lerp(a, b, c));
}

/** A small flat head (a nail, a bolt) on a face. */
const head = (m, F, u, v, o, q, col) => bare(m, () => quadN(m, F.at(u - q, v - q, o), F.at(u + q, v - q, o), F.at(u + q, v + q, o), F.at(u - q, v + q, o), F.n, col));

/** A board laid aslant on a face from (u0, v0) to (u1, v1), `w` wide, its ends cut upright. */
function aslant(m, F, [u0, v0, u1, v1], w, o, back, col) {
  const t = (w / 2) * Math.hypot(1, (v1 - v0) / (u1 - u0));
  const e = w * 0.05;
  along(m, unit(F.ua), () => {
    quadN(m, F.at(u0, v0 - t + e, o), F.at(u1, v1 - t + e, o), F.at(u1, v1 + t - e, o), F.at(u0, v0 + t - e, o), F.n, col);
    for (const s of [-1, 1]) quadN(m, F.at(u0, v0 + s * (t - e), o), F.at(u1, v1 + s * (t - e), o), F.at(u1, v1 + s * t, back), F.at(u0, v0 + s * t, back), F.n.map((x, i) => (i === F.va ? s : x * 0.5)), (p, n) => scale3(col(p, n), Math.abs(p[F.k] - F.at(0, 0, o)[F.k]) > 1e-5 ? 0.45 : 0.9));
  });
}

// ---------------------------------------------------------------- the boarded crate

/**
 * A crate of boards nailed to cleats at its corners, a lid of boards across it. Settings `g`: `batten` (a cleat's width, m), `thick` (a cleat's thickness),
 * `lid` (the lid's), `plank` (a side board's width), `rails` (cleats along the sides' feet and heads too), `brace` ('x' or none), `mid` (cleats between the corners of a long
 * side), `skids` (two runners under it, m high), `irons` (steel on its corners), `mark` (a stencilled block). `look`: crateMesh's (kit/crate.mjs), `iron`.
 */
export function boardCrateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const wood = hex(look.paint ?? look.wood);
  const batten = hex(look.paint ? (look.paintBatten ?? look.paint) : (look.batten ?? look.wood));
  if (level > 1) return standIn(size, scale3(mix3(batten, wood, 0.8), 0.95), mix3(batten, wood, 0.55));
  const r = rng(seed);
  const m = new Mesh();
  const fine = level === 0;
  const [X, Z, sk, t, b, T] = [w / 2, d / 2, g.skids ?? 0, g.thick, g.batten, g.lid ?? 0.022];
  const tone = (c, k, s = 1) => woodTone(scale3(c, s), r, look, seed + k);
  const long = d >= w;
  if (sk) for (const s of [-1, 1]) { // Runners along it, their ends cut under.
    const q = Math.min(b * 1.2, (long ? w : d) * 0.16);
    const mid = s * ((long ? X : Z) - q * 0.9);
    const col = tone(batten, 11 + s, 0.85);
    along(m, unit(long ? 2 : 0), () => box(m, long ? [mid - q / 2, 0, -Z] : [-X, 0, mid - q / 2], long ? [mid + q / 2, sk, Z] : [X, sk, mid + q / 2], col, ['py', 'ny']));
  }
  // (The lid stands a little out over the sides.)
  const out = fine ? 0.003 : 0;
  const [lo, hi] = [[-X + out, sk, -Z + out], [X - out, h - T, Z - out]];
  const iron = hex(look.iron ?? '#4a4d50');
  const steel = (p) => scale3(iron, groundShade(p[1], 0.3, 0.8));
  for (const [k, s] of [[2, 1], [2, -1], [0, 1], [0, -1]]) {
    const F = faceOf(lo, hi, k, s);
    const [u0, u1] = [lo[F.ua] + (k === 0 ? t : 0), hi[F.ua] - (k === 0 ? t : 0)];
    const [v0, v1] = [lo[1], hi[1]];
    const c0 = fine ? 0.0012 : 0;
    const wide = u1 - u0;
    const mids = Array.from({ length: wide > 1.4 ? (g.mid ?? 0) : 0 }, (_, i) => lerp(u0 + b, u1 - b, (i + 1) / ((g.mid ?? 0) + 1)));
    const cleats = [[u0, u0 + b], ...mids.map((u) => [u - b * 0.45, u + b * 0.45]), [u1 - b, u1]];
    if (!fine) {
      // Farther off: the same boards in one plane.
      const [pn, cl] = [tone(wood, 50 + k + s, 0.92), tone(batten, 60 + k + s)];
      const flat = (a, c, q, e, col) => quadN(m, F.at(a, c), F.at(q, c), F.at(q, e), F.at(a, e), F.n, col);
      const [f0, f1] = g.rails ? [v0 + b, v1 - b] : [v0, v1];
      if (g.rails) along(m, unit(F.ua), () => { flat(lo[F.ua], v0, hi[F.ua], f0, cl); flat(lo[F.ua], f1, hi[F.ua], v1, cl); });
      const ends = [[lo[F.ua], u0 + b], ...cleats.slice(1, -1), [u1 - b, hi[F.ua]]];
      along(m, [0, 1, 0], () => ends.forEach(([a, q]) => flat(a, f0, q, f1, cl)));
      along(m, unit(F.ua), () => ends.slice(1).forEach(([a], i) => flat(ends[i][1], f0, a, f1, pn)));
      continue;
    }
    const patch = look.patch ? r.int(1, 3) : -1;
    const cuts = boarding(m, F, [u0 + b * 0.5, v0, u1 - b * 0.5, v1], t, g.plank, r, (i) => tone(wood, 7 * i + 31 * k + s, i === patch && s > 0 ? 1.25 : 1));
    const [f0, f1] = g.rails ? [v0 + b, v1 - b] : [v0, v1];
    along(m, [0, 1, 0], () => cleats.forEach(([a, q], i) => plate(m, F, [a, v0, q, v1], c0, 0.004, [t, t, null, null], tone(batten, 101 + 9 * k + s + i), 0.55)));
    if (g.rails) along(m, unit(F.ua), () => { for (let i = 1; i < cleats.length; i++) for (const [a, c] of [[v0, f0], [f1, v1]]) plate(m, F, [cleats[i - 1][1], a, cleats[i][0], c], c0 + 0.0015, 0.004, [null, null, a === v0 ? null : t, c === v1 ? null : t], tone(batten, 131 + 9 * k + s + i + a), 0.5); });
    if (g.brace === 'x') for (let i = 1; i < cleats.length; i++) {
      const [a, q] = [cleats[i - 1][1], cleats[i][0]];
      const lap = b * 0.45 * Math.hypot(1, (f1 - f0) / (q - a));
      for (const [j, p, e] of [[0, f0 + lap, f1 - lap], [1, f1 - lap, f0 + lap]]) aslant(m, F, [a, p, q, e], b * 0.9, t * (0.32 - 0.12 * j), t, tone(batten, 160 + 3 * i + j + 7 * k + s));
    }
    // Nails: two a cleat, through a board near its head and its foot.
    if (g.nails !== false) for (const [a, q] of cleats) for (const y of [lerp(cuts[0], cuts[1], 0.5), lerp(cuts[cuts.length - 2], cuts[cuts.length - 1], 0.5)]) for (const x of cleats.length > 2 ? [0.5] : [0.3, 0.7]) head(m, F, lerp(a, q, x), y, c0 - 0.0008, 0.0045, scale3(iron, 0.55));
    // Steel over the corners.
    if (g.irons) for (const [a, e] of [[lo[F.ua], 1], [hi[F.ua], -1]]) for (const [y, f] of [[v0, 1], [v1, -1]]) {
      const [p, q, y2] = [a, a + e * b * 1.15, y + f * b * 0.62];
      bare(m, () => quadN(m, F.at(p, y), F.at(q, y), F.at(q, y2), F.at(p, y2), F.n, steel));
      head(m, F, a + e * b * 0.85, y + f * b * 0.31, -0.0012, 0.007, scale3(iron, 1.5));
    }
    if (g.mark && k === (long ? 0 : 2)) { // A stencilled block: three bars of paint, no words.
      const ink = hex(look.mark ?? '#b9b39a');
      const q = Math.min(0.09, (v1 - v0) * 0.1);
      const mu = (u0 + u1) / 2 + (mids.length % 2 ? b : 0) + 0.02;
      bare(m, () => [[0, 3.1, 0.55], [0.85, 1.9, 0.3], [1.35, 2.5, 0.3]].forEach(([y, l, hgt]) => quadN(m, F.at(mu, lerp(v0, v1, 0.62) - q * y, t - 0.0012), F.at(mu + q * l, lerp(v0, v1, 0.62) - q * y, t - 0.0012), F.at(mu + q * l, lerp(v0, v1, 0.62) - q * (y + hgt), t - 0.0012), F.at(mu, lerp(v0, v1, 0.62) - q * (y + hgt), t - 0.0012), F.n, ink)));
    }
  }
  // The lid: boards across it, their ends seen all round.
  const L = faceOf([-X, 0, -Z], [X, h, Z], 1, 1);
  if (fine) {
    boarding(m, L, [-X, -Z, X, Z], 0, g.plank * 1.25, r, (i) => tone(mix3(batten, wood, 0.8), 210 + 7 * i, 0.98), { up: !long, ends: T });
    along(m, [1, 0, 0], () => quadN(m, [-X, sk, -Z], [X, sk, -Z], [X, sk, Z], [-X, sk, Z], [0, -1, 0], scale3(batten, 0.45)));
    if (g.irons) for (const sx of [-1, 1]) for (const sz of [-1, 1]) bare(m, () => { const [a, c, q] = [sx * (X - 0.004), sz * (Z - 0.004), b * 1.15]; quadN(m, [a, h + 0.0008, c], [a - sx * q, h + 0.0008, c], [a - sx * q, h + 0.0008, c - sz * q], [a, h + 0.0008, c - sz * q], [0, 1, 0], steel); });
  } else {
    const [top, side] = [tone(mix3(batten, wood, 0.8), 210, 0.98), tone(batten, 211, 0.92)];
    along(m, unit(long ? 0 : 2), () => box(m, [-X, h - T, -Z], [X, h, Z], (p, n) => (n[1] > 0.5 ? top(p) : side(p)), ['ny']));
    quadN(m, [-X, sk, -Z], [X, sk, -Z], [X, sk, Z], [-X, sk, Z], [0, -1, 0], scale3(batten, 0.45));
  }
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- the steel-framed crate

/**
 * A crate of boards in a frame of painted steel. Settings `g`: `tube` (the frame's width), `inset` (how deep its boards lie), `plank`, `panel` ('boards',
 * 'upright', 'ply': sheets under a steel rail, 'cross': steel flats across the boards). `look`: `frame`, `wood`, `rust`, `rustColour`, `jitter`, `grime`.
 */
export function steelCrateMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [frame, wood] = [hex(look.frame), hex(look.wood)];
  if (level > 1) return standIn(size, mix3(frame, wood, 0.6), mix3(frame, wood, 0.55));
  const r = rng(seed);
  const m = new Mesh();
  const fine = level === 0;
  const [X, Z, tb, ins] = [w / 2, d / 2, g.tube, g.inset];
  const rustC = hex(look.rustColour ?? '#6b3a22');
  const rn = noise3(seed + 9);
  const steel = (k = 1) => (p, n) => scale3(mix3(frame, rustC, clamp01((rn(p[0] * 6, p[1] * 6, p[2] * 6) * 0.5 + 0.5 - (1 - (look.rust ?? 0.2))) * 3)), k * groundShade(p[1], 0.25, 0.8) * (0.93 + 0.1 * clamp01((n?.[1] ?? 0) + 0.3)));
  const [cut, back] = fine ? [0.012, 0.004] : [0, 0];
  const [lo, hi] = [[-X + back, back, -Z + back], [X - back, h - back, Z - back]];
  const paint = steel();
  const faces = [[2, 1], [2, -1], [0, 1], [0, -1], [1, 1]].map(([k, s]) => faceOf(lo, hi, k, s));
  faces.forEach((F) => {
    const [a0, a1, b0, b1] = [lo[F.ua] + cut, hi[F.ua] - cut, F.k === 1 ? lo[F.va] + cut : 0, hi[F.va] - cut];
    const [i0, i1, j0, j1] = [lo[F.ua] + tb, hi[F.ua] - tb, F.k === 1 ? lo[F.va] + tb : tb, hi[F.va] - tb];
    bare(m, () => {
      const q = (x0, y0, x1, y1, c = paint, o = 0) => quadN(m, F.at(x0, y0, o), F.at(x1, y0, o), F.at(x1, y1, o), F.at(x0, y1, o), F.n, c);
      q(a0, b0, a1, j0); q(a0, j1, a1, b1); q(a0, j0, i0, j1); q(i1, j0, a1, j1);
      if (!fine) return;
      // The frame's inner sides, down to the boards.
      const inner = steel(0.62);
      for (const [p, e, n] of [[[i0, j0], [i1, j0], [0, 1]], [[i0, j1], [i1, j1], [0, -1]], [[i0, j0], [i0, j1], [1, 0]], [[i1, j0], [i1, j1], [-1, 0]]]) quadN(m, F.at(...p), F.at(...e), F.at(...e, ins), F.at(...p, ins), [0, 1, 2].map((i) => (i === F.ua ? n[0] : i === F.va ? n[1] : 0)), inner);
      // A plate on each corner, a bolt in it.
      const c = tb * 1.45;
      for (const [x, sx] of [[lo[F.ua] - back + 0.002, 1], [hi[F.ua] + back - 0.002, -1]]) for (const [y, sy] of [[F.k === 1 ? lo[F.va] - back + 0.002 : 0, 1], [hi[F.va] + back - 0.002, -1]]) {
        sheet(m, [[0, 0], [c, 0], [c, tb * 0.8], [tb * 0.8, c], [0, c]].map(([u, v]) => F.at(x + sx * u, y + sy * v, -back)), F.n, steel(1.12));
        head(m, F, x + sx * tb * 0.55, y + sy * tb * 0.55, -back - 0.001, 0.014, scale3(frame, 0.45));
      }
    });
    const rect = [i0, j0, i1, j1];
    const tone = (i) => woodTone(wood, r, look, seed + 17 * i + 5 * F.k + F.s);
    if (!fine) { along(m, unit(g.panel === 'upright' && F.k !== 1 ? F.va : F.ua), () => quadN(m, F.at(i0, j0), F.at(i1, j0), F.at(i1, j1), F.at(i0, j1), F.n, tone(1))); return; }
    const upright = g.panel === 'upright' && F.k !== 1;
    boarding(m, F, rect.map((x, i) => x + (i < 2 ? -0.02 : 0.02)), ins, g.plank, r, tone, { up: upright, n: g.panel === 'ply' ? 2 : 0, wild: g.panel === 'ply' ? 0 : 0.14 });
    if (F.k === 1) return;
    bare(m, () => {
      if (g.panel === 'cross') for (const [j, p, e] of [[0, j0, j1], [1, j1, j0]]) {
        const t = tb * 0.3;
        const at = (u, v, o) => F.at(u, Math.max(j0, Math.min(j1, v)), o);
        const o = ins * (0.55 - 0.2 * j);
        quadN(m, at(i0, p - t, o), at(i1, e - t, o), at(i1, e + t, o), at(i0, p + t, o), F.n, steel(0.92 + 0.08 * j));
      }
      if (g.panel === 'ply' || g.panel === 'upright') {
        const mid = lerp(j0, j1, 0.5);
        plate(m, F, [i0, mid - tb * 0.36, i1, mid + tb * 0.36], ins * 0.35, 0.004, [null, null, ins, ins], steel(1), 0.5);
        for (const u of [0.08, 0.5, 0.92]) head(m, F, lerp(i0, i1, u), mid, ins * 0.35 - 0.001, 0.011, scale3(frame, 0.5));
      }
    });
  });
  if (fine) bare(m, () => {
    // The frame's edges, cut.
    const c = steel(1.1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [x, z] = [sx > 0 ? hi[0] : lo[0], sz > 0 ? hi[2] : lo[2]];
      const [p, q] = [[x - sx * cut, z], [x, z - sz * cut]];
      quadN(m, [p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], hi[1] - cut, q[1]], [p[0], hi[1] - cut, p[1]], [sx, 0, sz], c);
      triN(m, [p[0], hi[1] - cut, p[1]], [q[0], hi[1] - cut, q[1]], [x - sx * cut, hi[1], z - sz * cut], [sx, 1, sz], c);
    }
    for (const s of [-1, 1]) {
      const [x, z] = [s > 0 ? hi[0] : lo[0], s > 0 ? hi[2] : lo[2]];
      quadN(m, [lo[0] + cut, hi[1] - cut, z], [hi[0] - cut, hi[1] - cut, z], [hi[0] - cut, hi[1], z - s * cut], [lo[0] + cut, hi[1], z - s * cut], [0, 1, s], c);
      quadN(m, [x, hi[1] - cut, lo[2] + cut], [x, hi[1] - cut, hi[2] - cut], [x - s * cut, hi[1], hi[2] - cut], [x - s * cut, hi[1], lo[2] + cut], [s, 1, 0], c);
    }
  });
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- the open cargo bin

/**
 * An open bin: planks between four tall posts, a floor, iron bands (`bands`, shares of the walls' height) or stakes (`stakes` a side) outside. Settings `g`: `post`, `wall`
 * (the walls' height, a share), `wallThick`, `floor`, `plank`. `look`: `wood`, `post`, `band`, `cap` (hex: the boards on top of the walls), `jitter`, `grime`.
 */
export function plankBinMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [X, Z, pc, wt, wh, fy] = [w / 2, d / 2, g.post, g.wallThick, h * g.wall, g.floor];
  const [wood, post] = [hex(look.wood), hex(look.post ?? look.wood)];
  const r = rng(seed);
  const m = new Mesh();
  const fine = level === 0;
  const tone = (c, k, s = 1) => woodTone(scale3(c, s), r, look, seed + k);
  // The posts: their edges and heads cut.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) along(m, [0, 1, 0], () => {
    const [x0, x1, z0, z1] = [sx > 0 ? X - pc : -X, sx > 0 ? X : -X + pc, sz > 0 ? Z - pc : -Z, sz > 0 ? Z : -Z + pc];
    const col = tone(post, 3 * sx + sz);
    if (!fine) { box(m, [x0, level > 1 ? wh : 0, z0], [x1, h, z1], col, ['ny']); return; }
    const c = 0.014;
    const ring = (y, i) => [[x0 + c, z0 + i], [x1 - c, z0 + i], [x1 - i, z0 + c], [x1 - i, z1 - c], [x1 - c, z1 - i], [x0 + c, z1 - i], [x0 + i, z1 - c], [x0 + i, z0 + c]].map(([x, z]) => [x, y, z]);
    const [P, Q] = [ring(0, 0), ring(h - 0.012, 0)];
    const R = Q.map(([x, , z]) => [lerp(x, (x0 + x1) / 2, 0.2), h, lerp(z, (z0 + z1) / 2, 0.2)]);
    for (let k = 0; k < 8; k++) {
      const j = (k + 1) % 8;
      const n = [(P[k][0] + P[j][0]) / 2 - (x0 + x1) / 2, 0, (P[k][2] + P[j][2]) / 2 - (z0 + z1) / 2];
      quadN(m, P[k], P[j], Q[j], Q[k], n, col);
      if (k % 2 === 0) quadN(m, Q[k], Q[j], R[j], R[k], [n[0], pc, n[2]], (p, q) => scale3(col(p, q), 1.12));
      else triN(m, Q[k], Q[j], R[k], [n[0], pc, n[2]], (p, q) => scale3(col(p, q), 1.12));
      if (k % 2) triN(m, Q[j], R[j], R[k], [n[0], pc, n[2]], (p, q) => scale3(col(p, q), 1.12));
    }
    sheet(m, R, [0, 1, 0], (p, q) => scale3(col(p, q), 1.2));
  });
  const bt = 0.01;
  const inner = (c) => (p, n) => scale3(c(p, n), 0.5 + 0.38 * clamp01((p[1] - fy) / (wh - fy)));
  if (level > 1) {
    box(m, [-X, 0, -Z], [X, wh, Z], (p, n) => (n[1] > 0.5 ? scale3(wood, 0.5) : scale3(wood, groundShade(p[1]))), ['ny']);
    return m;
  }
  const iron = hex(look.band ?? '#3a3a38');
  const metal = (k = 1) => (p) => scale3(iron, k * groundShade(p[1], 0.3, 0.8));
  for (const [k, s] of [[2, 1], [2, -1], [0, 1], [0, -1]]) {
    const F = faceOf([-X, 0, -Z], [X, h, Z], k, s);
    const e = (k === 2 ? X : Z) - pc;
    const cap = 0.035;
    if (fine) boarding(m, F, [-e - 0.02, 0, e + 0.02, wh - cap], bt, g.plank, r, (i) => tone(wood, 19 * i + 3 * k + s));
    else along(m, unit(F.ua), () => quadN(m, F.at(-e, 0, bt), F.at(e, 0, bt), F.at(e, wh - cap, bt), F.at(-e, wh - cap, bt), F.n, tone(wood, 19 + 3 * k + s, 0.94)));
    // The board along the wall's top, and the wall inside.
    const cc = tone(look.cap ? hex(look.cap) : post, 70 + k + s);
    along(m, unit(F.ua), () => {
      const o = fine ? 0.002 : bt;
      quadN(m, F.at(-e, wh - cap, o), F.at(e, wh - cap, o), F.at(e, wh, o + (fine ? 0.004 : 0)), F.at(-e, wh, o + (fine ? 0.004 : 0)), F.n, cc);
      quadN(m, F.at(-e, wh, o + (fine ? 0.004 : 0)), F.at(e, wh, o + (fine ? 0.004 : 0)), F.at(e, wh, bt + wt), F.at(-e, wh, bt + wt), [0, 1, 0], cc);
      const n = fine ? 3 : 1;
      for (let i = 0; i < n; i++) quadN(m, F.at(-e, lerp(fy, wh, i / n), bt + wt), F.at(e, lerp(fy, wh, i / n), bt + wt), F.at(e, lerp(fy, wh, (i + 1) / n), bt + wt), F.at(-e, lerp(fy, wh, (i + 1) / n), bt + wt), F.n.map((x) => -x), inner(tone(wood, 90 + i + k)));
    });
    if (!fine) continue;
    bare(m, () => {
      for (const y of g.bands ?? []) { // A band of iron, bolted at its ends and its middle.
        const v = y * (wh - cap);
        plate(m, F, [-e, v - 0.028, e, v + 0.028], 0.0015, 0.003, [null, null, bt, bt], metal(), 0.5);
        for (const u of [-0.93, 0, 0.93]) head(m, F, u * e, v, 0, 0.012, scale3(iron, 1.7));
      }
    });
    for (let i = 0; i < (g.stakes ?? 0); i++) { // Or a stake up the wall.
      const u = lerp(-e, e, (i + 1) / (g.stakes + 1));
      along(m, [0, 1, 0], () => plate(m, F, [u - 0.055, 0, u + 0.055, wh - cap], 0.0015, 0.004, [bt, bt, null, null], tone(post, 110 + i + k + s), 0.5));
      for (const v of [0.12, 0.5, 0.88]) head(m, F, u, v * (wh - cap), 0, 0.008, scale3(iron, 0.8));
    }
  }
  const q = bt + wt;
  const floor = tone(wood, 130, 0.42);
  along(m, [1, 0, 0], () => quadN(m, [-X + q, fy, Z - q], [X - q, fy, Z - q], [X - q, fy, -Z + q], [-X + q, fy, -Z + q], [0, 1, 0], floor));
  return fill(apart(m, layerStep(size, level)), size);
}

// ---------------------------------------------------------------- the carton

/**
 * A cardboard carton that has been about: its corners soft, its sides swollen a little, two flaps that meet under tape. Settings `g`: `bow` (how far its sides swell, m), `soft`
 * (its corners), `fold` (the crease's distance from the top and bottom, m), `tape` (its width), `down` (how far it runs down the ends, m), `holes` (hands' holes in the ends), `dent`
 * (a corner pushed in). `look`: `board`, `tape`, `label` (a sticker), `ink` (arrows printed on the sides), `cross` (tape both ways), `jitter`, `grime`.
 */
export function packCartonMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  if (level > 1) return standIn(size, hex(look.board), hex(look.board));
  const r = rng(seed);
  const m = new Mesh();
  const fine = level === 0;
  const board = scale3(hex(look.board), 1 + r.jitter(look.jitter ?? 0.05));
  const n = noise3(seed);
  const grime = look.grime ?? 0.2;
  const tone = (c, k = 1) => (p, q) => scale3(c, k * groundShade(p[1], 0.15, 1 - grime) * (1 - 0.1 * clamp01(n(p[0] * 9, p[1] * 9, p[2] * 9))) * (q?.[1] > 0.5 ? 1.04 : 1));
  const [X, Z] = [w / 2, d / 2];
  if (!fine) {
    box(m, [-X, 0, -Z], [X, h, Z], tone(board), []);
    return m;
  }
  const f = g.fold;
  const e = g.soft;
  // How far a side stands in from the size, at (a −1…1 along it, y): it swells towards its middle.
  const swell = (a, y) => g.bow * (1 - (1 - a * a) * Math.sin(Math.PI * clamp01(y / h)) ** 0.7);
  const dent = (sx, sz, y) => (g.dent && sx > 0 && sz > 0 ? g.dent * clamp01(1 - Math.abs(y - h * 0.72) / (h * 0.3)) : 0);
  const onX = (s, z, y, o = 0) => [s * (X - swell(z / Z, y) + o), y, z];
  const onZ = (s, x, y, o = 0) => [x, y, s * (Z - swell(x / X, y) + o)];
  const rows = [0, f, h * 0.45, h * 0.72, h - f, h];
  const ring = (y) => {
    const c = (sx, sz) => { const k = e + dent(sx, sz, y); return [onX(sx, sz * (Z - k), y), onZ(sz, sx * (X - k), y)]; };
    const [a, b, p, q] = [c(1, 1), c(-1, 1), c(-1, -1), c(1, -1)];
    return [a[0], a[1], onZ(1, 0, y), b[1], b[0], onX(-1, 0, y), p[0], p[1], onZ(-1, 0, y), q[1], q[0], onX(1, 0, y)];
  };
  const P = rows.map(ring);
  const col = tone(board);
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 12; k++) {
    const j = (k + 1) % 12;
    const [a, b, c, q] = [P[i][k], P[i][j], P[i + 1][j], P[i + 1][k]];
    const corner = k % 3 === 0;
    quadN(m, a, b, c, q, [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2].map((x, t) => (t === 1 ? 0 : corner ? x : Math.abs(a[t] - b[t]) > 0.05 ? 0 : x)), corner ? tone(board, 0.9) : col);
  }
  sheet(m, P[0], [0, -1, 0], scale3(board, 0.4));
  // The creases of its flaps, printed dark by the light.
  const line = (y, k) => { for (let i = 0; i < 12; i++) { if (i % 3 === 0) continue; const j = (i + 1) % 12; const o = ([x, z]) => { const l = Math.hypot(x, z); return [x * (1 + 0.0012 / l), z * (1 + 0.0012 / l)]; }; const at = (q, yy) => { const [x, z] = o([q[0], q[2]]); return [x, yy, z]; }; quadN(m, at(P[k][i], y - 0.002), at(P[k][j], y - 0.002), at(P[k][j], y + 0.002), at(P[k][i], y + 0.002), [Math.abs(P[k][i][0] - P[k][j][0]) > 0.05 ? 0 : P[k][i][0], 0, Math.abs(P[k][i][2] - P[k][j][2]) > 0.05 ? 0 : P[k][i][2]], scale3(board, 0.7)); } };
  line(h - f, 4);
  // The top: two flaps, each a little lower at the slit between them.
  const R = P[5];
  const sag = 0.004;
  const slit = 0.0025;
  const flap = (s) => {
    const edge = s > 0 ? [R[0], R[1], R[2], R[3], R[4]] : [R[6], R[7], R[8], R[9], R[10]];
    const [x0, x1] = [Math.min(...edge.map((p) => p[0])), Math.max(...edge.map((p) => p[0]))];
    const c = tone(board, s > 0 ? 1.02 : 0.97);
    const [a, b] = [[x1, h - sag, s * slit], [x0, h - sag, s * slit]];
    const pts = s > 0 ? [a, ...edge, b] : [b, ...edge, a];
    for (let i = 1; i + 1 < pts.length; i++) triN(m, pts[0], pts[i], pts[i + 1], [0, 1, 0], c);
  };
  flap(1); flap(-1);
  quadN(m, [-X + g.bow, h - sag - 0.004, -slit], [X - g.bow, h - sag - 0.004, -slit], [X - g.bow, h - sag - 0.004, slit], [-X + g.bow, h - sag - 0.004, slit], [0, 1, 0], scale3(board, 0.25));
  // Tape over the slit and down both ends, torn off.
  const tape = hex(look.tape ?? '#c9a66b');
  const t = g.tape / 2;
  const o = 0.0014;
  const tc = tone(tape);
  const strip = (point, top, end, skew) => {
    for (const s of [-1, 1]) {
      quadN(m, top(s, -t), top(s, t), top(0, t), top(0, -t), [0, 1, 0], tc);
      const [y0, y1] = [h, h - end * (1 + 0.2 * s * skew)];
      const nn = point(s, 0, h * 0.5).map((x, i) => (i === 1 ? 0 : x));
      const ys = [y0, Math.min(h - 0.03, (y0 + y1) / 2), y1];
      for (let i = 0; i < 2; i++) quadN(m, point(s, -t, ys[i], o), point(s, t, ys[i], o), point(s, t, ys[i + 1] + (i ? 0.012 * skew : 0), o), point(s, -t, ys[i + 1], o), nn, tc);
    }
  };
  strip(onX, (s, z) => [s * (X - g.bow + o), h + o - (Math.abs(z) < 0.001 ? sag : sag * 0.6), z], g.down, 1);
  if (look.cross) strip((s, a, y, q) => onZ(s, a, y, q), (s, x) => [x, h + (s ? 0.0005 : -sag * 0.5) + o * 1.6, s * (Z - g.bow + o)], g.down * 0.8, -1);
  const decal = (at, nrm, pts, c) => sheet(m, pts.map(([a, y]) => at(a, y)), nrm, c);
  if (look.label) {
    const [cx, cy, a, b] = [-X * 0.18, h * 0.43, 0.058, 0.04];
    decal((x, y) => onZ(1, x, y, 0.0022), [0, 0, 1], [[cx - a, cy - b], [cx + a, cy - b + 0.004], [cx + a - 0.003, cy + b + 0.004], [cx - a - 0.003, cy + b]], hex(look.label));
    for (const [y, l] of [[0.45, 0.8], [0.05, 0.55], [-0.35, 0.68]]) decal((x, yy) => onZ(1, x, yy, 0.0034), [0, 0, 1], [[cx - a * 0.8, cy + b * (y - 0.1)], [cx - a * 0.8 + a * 2 * l, cy + b * (y - 0.1) + 0.003], [cx - a * 0.8 + a * 2 * l, cy + b * (y + 0.1) + 0.003], [cx - a * 0.8, cy + b * (y + 0.1)]], hex('#4a4744'));
  }
  if (look.ink) { // This side up: two arrows over a line.
    const ink = hex(look.ink);
    for (const s of [-1, 1]) {
      const at = (x, y) => onZ(s, x, y, 0.0022);
      const nn = [0, 0, s];
      const [bx, by, q] = [X * 0.52, h * 0.6, 0.02];
      for (const k of [-1, 1]) {
        const c = bx + k * q * 1.1;
        decal(at, nn, [[c - q * 0.8, by + q], [c + q * 0.8, by + q], [c, by + q * 2.4]], ink);
        decal(at, nn, [[c - q * 0.28, by - q], [c + q * 0.28, by - q], [c + q * 0.28, by + q], [c - q * 0.28, by + q]], ink);
      }
      decal(at, nn, [[bx - q * 2.1, by - q * 1.7], [bx + q * 2.1, by - q * 1.7], [bx + q * 2.1, by - q * 1.3], [bx - q * 2.1, by - q * 1.3]], ink);
    }
  }
  if (g.holes) for (const s of [-1, 1]) {
    const [cy, a, b] = [h - g.down - 0.075, 0.042, 0.014];
    decal((z, y) => onX(s, z, y, 0.0018), [s, 0, 0], [[-a, cy], [-a * 0.75, cy - b], [a * 0.75, cy - b], [a, cy], [a * 0.75, cy + b], [-a * 0.75, cy + b]], scale3(board, 0.22));
  }
  return fill(apart(m, layerStep(size, level)), size);
}
