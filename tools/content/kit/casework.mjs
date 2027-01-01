// Export cases (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): boarded cases in a frame of battens for the factory floor (`exportcase`: the big
// one under a lifting saddle, the long low one). Each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and keeps the solid of its first version: the
// long one its box, the big one its body and its saddle. (The plain crates of the halls stay in kit/crate.mjs, whose far shapes these share.)

import { rng } from '../env/rng.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, bare, board, box, hex, quadN, scale3, standIn } from './geom.mjs';
import { crateMesh, woodTone } from './crate.mjs';
import { DARK, faceX, faceY, faceZ, lerp, nut, patch, round, tone } from './plantwork.mjs';
import { slab } from './roomseats.mjs';
import { along, fill, sheet } from './vessel.mjs';

/** Which way out of its plane a `place` faces. */
const outOf = (place) => { const [a, b] = [place(0, 0, 0), place(0, 0, 1)]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };
const dirOf = (place, k) => { const [a, b] = [place(0, 0, 0), place(k === 'u' ? 1 : 0, k === 'v' ? 1 : 0, 0)]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; };

/** A board lying on a plane, `t` thick, its edges taken off by `e` (but for the sides in `flush`: 'u0' 'u1' 'v0' 'v1'), its grain along `run`. */
function lath(m, place, [u0, v0, u1, v1], t, colour, { e = 0.008, flush = [], run = 'u' } = {}) {
  const k = (s) => (flush.includes(s) ? 0 : e);
  const [a, b] = [[[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [[u0 + k('u0'), v0 + k('v0')], [u1 - k('u1'), v0 + k('v0')], [u1 - k('u1'), v1 - k('v1')], [u0 + k('u0'), v1 - k('v1')]]];
  const [U, V, O] = [dirOf(place, 'u'), dirOf(place, 'v'), outOf(place)];
  along(m, run === 'u' ? U : V, () => {
    quadN(m, ...b.map(([u, v]) => place(u, v, t)), O, colour);
    [['v0', V, -1], ['u1', U, 1], ['v1', V, 1], ['u0', U, -1]].forEach(([, d, s], i) => { const j = (i + 1) % 4; quadN(m, place(...a[i], 0), place(...a[j], 0), place(...b[j], t), place(...b[i], t), d.map((x) => x * s), colour); });
  });
}

/** Boards side by side over a rectangle, a groove between each two: they run along `run`. */
function boarding(m, r, place, [u0, v0, u1, v1], width, colour, { run = 'u', deep = 0.009 } = {}) {
  const [a, b] = run === 'u' ? [v0, v1] : [u0, u1];
  const n = Math.max(2, Math.round((b - a) / width));
  const cuts = Array.from({ length: n + 1 }, (_, i) => lerp(a, b, (i + (i && i < n ? r.jitter(0.13) : 0)) / n));
  const at = (p, q, o) => (run === 'u' ? place(p, q, o) : place(q, p, o));
  const [p0, p1] = run === 'u' ? [u0, u1] : [v0, v1];
  const O = outOf(place);
  const side = dirOf(place, run === 'u' ? 'v' : 'u');
  along(m, dirOf(place, run), () => {
    for (let i = 0; i < n; i++) {
      const [q0, q1] = [cuts[i], cuts[i + 1]];
      const c = colour(i);
      const [e0, e1] = [i ? 0.008 : 0, i < n - 1 ? 0.008 : 0];
      quadN(m, at(p0, q0 + e0, 0), at(p1, q0 + e0, 0), at(p1, q1 - e1, 0), at(p0, q1 - e1, 0), O, c);
      const dark = (p, nn) => scale3(c(p, nn), 0.42);
      if (e0) quadN(m, at(p0, q0, -deep), at(p1, q0, -deep), at(p1, q0 + e0, 0), at(p0, q0 + e0, 0), O.map((x, j) => x - side[j] * 0.8), dark);
      if (e1) quadN(m, at(p0, q1 - e1, 0), at(p1, q1 - e1, 0), at(p1, q1, -deep), at(p0, q1, -deep), O.map((x, j) => x + side[j] * 0.8), dark);
    }
  });
}

/** A side's braces: from corner to corner of each bay, the next bay's the other way. `x`: both ways. */
function braces(m, place, bays, [v0, v1], w, t, kind, colour) {
  const [U, V, O] = [dirOf(place, 'u'), dirOf(place, 'v'), outOf(place)];
  bays.forEach(([a, b], k) => {
    const L = Math.hypot(b - a, v1 - v0);
    (kind === 'x' ? [1, -1] : [k % 2 ? -1 : 1]).forEach((dir, j) => {
      const [p, q] = [place(a, dir > 0 ? v0 : v1, j * 0.003), place(b, dir > 0 ? v1 : v0, j * 0.003)];
      const [du, dv] = [(b - a) / L, (dir * (v1 - v0)) / L];
      const side = U.map((x, i) => -dv * x + du * V[i]);
      along(m, U.map((x, i) => du * x + dv * V[i]), () => board(m, p, q, side, O, w, t, colour(k * 2 + j), { ends: false }));
    });
  });
}

/**
 * An export case. Settings `g`: `batten` (the frame boards' width, m), `thick` (their thickness), `plank` (a board's width), `brace` ('diagonal', 'x' or
 * 'none': an upright more on the long sides instead), `skids` (two runners under it, their height), `yoke` ([how far the saddle stands out of each side,
 * how far over the top, the height its cheeks start at, its half width]; none: no saddle), `irons` (bent plates on the corners), `mark` (a shipping
 * label with two arrows). `look`: `wood`, `batten`, `paint`, `paintBatten`, `yoke` (hex), `yokeSteel` (true: painted steel, not timber), `iron`, `jitter`,
 * `grime`.
 */
export function exportCaseMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const [out, up, from, half] = g.yoke ?? [0, 0, 0, 0];
  const [xb, yb, Z] = [w / 2 - out, h - up, d / 2];
  const boxes = g.yoke ? [[-xb, 0, -Z, xb, yb, Z], [-w / 2, from, -half, w / 2, h, half]] : null;
  const woodC = hex(look.paint ?? look.wood);
  const battenC = hex(look.paint ? (look.paintBatten ?? look.paint) : (look.batten ?? look.wood));
  const yokeC = hex(look.yoke ?? look.batten ?? look.wood);
  const steelT = (c) => tone(c, 0.2);
  if (level > 1) {
    if (!g.yoke) return standIn(size, battenC, woodC);
    const m = new Mesh();
    slab(m, [-xb, -Z, xb, Z, 0], [-xb, -Z, xb, Z, yb], (p, n) => scale3(n[1] > 0.5 ? battenC : woodC, 0.92), []);
    slab(m, [-w / 2, -half, w / 2, half, from], [-w / 2, -half, w / 2, half, h], scale3(yokeC, 0.92));
    return m;
  }
  if (level === 1) {
    // (The body stands in by the step that keeps what lies on it apart.)
    const q = layerStep(size, 1);
    const [xq, Zq] = [xb - (g.brace !== 'none' || xb * 2 < d ? q : 0), Z - q];
    const m = crateMesh(seed, [xq * 2, yb, Zq * 2], { ...g, brace: 'none' }, look, 1);
    // The uprights and braces between, as paint on the boards.
    const c1 = woodTone(scale3(battenC, 0.97), rng(seed), look, seed + 503);
    const [b1, s0] = [g.batten, g.skids ?? 0];
    [[faceZ(Zq, 1), xq], [faceZ(-Zq, -1), xq], [faceX(xq, 1), Zq], [faceX(-xq, -1), Zq]].forEach(([place, hu]) => {
      const n = 2 * hu > 1.4 ? (g.brace === 'none' ? 3 : 2) : 1;
      const [v0, v1] = [s0 + b1, yb - b1];
      for (let i = 1; i < n; i++) { const u = lerp(-hu + b1 / 2, hu - b1 / 2, i / n); patch(m, place, u - b1 / 2, v0, u + b1 / 2, v1, c1, 0.004); }
      if (g.brace !== 'none') for (let i = 0; i < n; i++) for (const dir of g.brace === 'x' ? [1, -1] : [i % 2 ? -1 : 1]) {
        const [a, e] = [lerp(-hu + b1, hu - b1, i / n), lerp(-hu + b1, hu - b1, (i + 1) / n)];
        const k = b1 * 0.55;
        const [p, q] = dir > 0 ? [v0, v1] : [v1, v0];
        quadN(m, place(a, p + dir * k, 0.004), place(a + k, p, 0.004), place(e, q - dir * k, 0.004), place(e - k, q, 0.004), outOf(place), c1);
      }
    });
    if (!g.yoke) return done(m, size, level);
    // (A steel saddle without the wood's grain.)
    (look.yokeSteel ? bare : (_, f) => f())(m, () => {
    // The saddle's top and long sides; each cheek's outer face and its two edges.
    const c = steelT(scale3(yokeC, 0.97));
    box(m, [-w / 2, yb, -half], [w / 2, h, half], c, ['ny', 'px', 'nx']);
    for (const s of [-1, 1]) {
      quadN(m, [(s * w) / 2, from, -half], [(s * w) / 2, from, half], [(s * w) / 2, h, half], [(s * w) / 2, h, -half], [s, 0, 0], c);
      for (const z of [-half, half]) quadN(m, [s * xq, from, z], [(s * w) / 2, from, z], [(s * w) / 2, yb, z], [s * xq, yb, z], [0, 0, z], c);
    }
    });
    m.boxes = boxes;
    return done(m, size, level);
  }
  const r = rng(seed);
  const m = new Mesh();
  if (boxes) m.boxes = boxes;
  const [t, b, sk] = [g.thick, g.batten, g.skids ?? 0];
  const plank = (k) => (i) => woodTone(woodC, r, look, seed + 31 * k + 7 * i);
  const batten = (k, f = 1) => woodTone(scale3(battenC, f), r, look, seed + 503 + k);
  const e = 0.007;
  // Runners under a case that has them, the case's floor between.
  if (sk > 0) {
    const longZ = d >= w;
    const sw = Math.min(b * 1.2, (longZ ? w : d) * 0.16);
    for (const s of [-1, 1]) {
      const at = s * ((longZ ? w : d) / 2 - sw * 0.9);
      along(m, longZ ? [0, 0, 1] : [1, 0, 0], () => (longZ ? box(m, [at - sw / 2, 0, -Z], [at + sw / 2, sk, Z], batten(s, 0.8), ['py', 'ny']) : box(m, [-xb, 0, at - sw / 2], [xb, sk, at + sw / 2], batten(s, 0.8), ['py', 'ny'])));
    }
  }
  sheet(m, [[-xb, sk, -Z], [xb, sk, -Z], [xb, sk, Z], [-xb, sk, Z]], [0, -1, 0], scale3(battenC, 0.4));
  // The four sides: boards, a rail along the foot and the top, uprights at the corners and between, braces. (The sides along z sit inside the others.)
  const sides = [[faceZ(Z - t, 1), xb], [faceZ(-Z + t, -1), xb], [faceX(xb - t, 1), Z - t], [faceX(-xb + t, -1), Z - t]];
  sides.forEach(([place, hu], k) => {
    const inner = k > 1 ? ['u0', 'u1'] : [];
    const [v0, v1] = [sk + b, yb - b];
    const n = 2 * hu > 1.4 ? (g.brace === 'none' ? 3 : 2) : 1;
    boarding(m, r, place, [-hu + b * 0.8, sk + b * 0.8, hu - b * 0.8, yb - b * 0.8], g.plank, plank(k));
    if (g.brace !== 'none') braces(m, place, Array.from({ length: n }, (_, i) => [lerp(-hu + b, hu - b, i / n), lerp(-hu + b, hu - b, (i + 1) / n)]), [v0, v1], b * 0.8, t * 0.72, g.brace, (i) => batten(40 + k * 9 + i, 0.97));
    lath(m, place, [-hu, sk, hu, sk + b], t, batten(k * 9, 0.97), { e, flush: inner });
    lath(m, place, [-hu, yb - b, hu, yb], t, batten(k * 9 + 1), { e, flush: inner });
    for (let i = 0; i <= n; i++) {
      const u = lerp(-hu + b / 2, hu - b / 2, i / n);
      lath(m, place, [u - b / 2, v0, u + b / 2, v1], t * (i % n ? 0.94 : 1), batten(k * 9 + 2 + i, 1.02), { e, flush: ['v0', 'v1', ...(i === 0 && inner.length ? ['u0'] : []), ...(i === n && inner.length ? ['u1'] : [])], run: 'v' });
    }
  });
  // The lid inside the sides' upper edge: boards across it, a frame of battens, one more across the middle.
  const lid = faceY(yb - t);
  const [lx, lz] = [xb - t, Z - t];
  const acrossX = xb < Z;
  boarding(m, r, lid, [-lx + b * 0.8, -lz + b * 0.8, lx - b * 0.8, lz - b * 0.8], g.plank * 1.1, plank(5), { run: acrossX ? 'u' : 'v' });
  for (const s of [-1, 1]) lath(m, lid, [-lx, s > 0 ? lz - b : -lz, lx, s > 0 ? lz : -lz + b], t - 0.0015, batten(90 + s), { e, flush: ['u0', 'u1', s > 0 ? 'v1' : 'v0'] });
  for (const s of [-1, 1]) lath(m, lid, [s > 0 ? lx - b : -lx, -lz + b, s > 0 ? lx : -lx + b, lz - b], t - 0.0015, batten(93 + s), { e, flush: ['v0', 'v1', s > 0 ? 'u1' : 'u0'], run: 'v' });
  if (!g.yoke) { const cross = acrossX ? [-lx + b, -b / 2, lx - b, b / 2] : [-b / 2, -lz + b, b / 2, lz - b]; lath(m, lid, cross, t * 0.9, batten(96), { e, flush: acrossX ? ['u0', 'u1'] : ['v0', 'v1'], run: acrossX ? 'u' : 'v' }); }
  // Bent plates over the corners, a screw's head in each face of them.
  if (g.irons) bare(m, () => {
    const ironC = hex(look.iron ?? '#4a4e53');
    const [q, o, c] = [b * 1.25, 0.003, steelT(ironC)];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const top of [0, 1]) {
      const [x0, x1] = sx > 0 ? [xb - q, xb + o] : [-xb - o, -xb + q];
      const [z0, z1] = sz > 0 ? [Z - q, Z + o] : [-Z - o, -Z + q];
      box(m, [x0, top ? yb - q : sk, z0], [x1, top ? yb + o : sk + q, z1], c, [sx > 0 ? 'nx' : 'px', sz > 0 ? 'nz' : 'pz', 'ny', ...(top ? [] : ['py'])]);
      const y = top ? yb - q * 0.55 : sk + q * 0.55;
      for (const [f, u] of [[faceZ(sz * (Z + o), sz), sx * (xb - q * 0.45)], [faceX(sx * (xb + o), sx), sz * (Z - q * 0.45)]]) patch(m, f, u - 0.011, y - 0.011, u + 0.011, y + 0.011, scale3(ironC, 0.45), 0.0015);
    }
  });
  // A shipping label on two sides: this way up.
  if (g.mark) bare(m, () => { for (const s of [-1, 1]) {
    const place = faceZ(s * (Z - t), s);
    // (Between the braces: in the outer bay, over the one brace or in the X's upper corner.)
    const k = Math.min(1, yb - sk) * (g.brace === 'x' ? 0.72 : 0.95);
    const [cu, cv] = [s * (g.brace === 'none' ? lerp(xb / 3, xb, 0.42) : g.brace === 'x' ? xb / 2 : xb - b - 0.17 * k), g.brace === 'x' ? yb - b - 0.115 * k : lerp(sk + b, yb - b, 0.72)];
    const [paper, ink] = [scale3(hex('#cfc8b4'), 0.95), scale3(hex(DARK), 1.4)];
    patch(m, place, cu - 0.13 * k, cv - 0.1 * k, cu + 0.13 * k, cv + 0.1 * k, paper, 0.003);
    for (const u of [cu - 0.055 * k, cu + 0.055 * k]) {
      const o = 0.0055;
      sheet(m, [place(u - 0.035 * k, cv + 0.015 * k, o), place(u + 0.035 * k, cv + 0.015 * k, o), place(u, cv + 0.075 * k, o)], [0, 0, s], ink);
      patch(m, place, u - 0.012 * k, cv - 0.045 * k, u + 0.012 * k, cv + 0.015 * k, ink, o);
    }
    patch(m, place, cu - 0.1 * k, cv - 0.072 * k, cu + 0.1 * k, cv - 0.06 * k, ink, 0.0055);
  } });
  if (!g.yoke) return done(m, size, level);
  // The saddle: over the top and down both sides.
  const over = faceY(yb);
  if (look.yokeSteel) bare(m, () => {
    // A channel of steel plate: its edges folded up, two lifting eyes lying in it, bolts down the cheeks.
    const c = steelT(yokeC);
    const f = 0.045;
    slab(m, [-w / 2, -half, w / 2, half, yb], [-w / 2, -half, w / 2, half, h - 0.035], c, ['nz', 'pz']);
    for (const s of [-1, 1]) {
      const [z0, z1] = s > 0 ? [half - f, half] : [-half, -half + f];
      box(m, [-w / 2, yb, z0], [w / 2, h, z1], c, ['ny']);
      const cheek = faceX(s * (w / 2 - 0.035), s);
      const [x0, x1] = s > 0 ? [xb, w / 2 - 0.035] : [-w / 2 + 0.035, -xb];
      box(m, [x0, from, -half], [x1, yb, half], c, [s > 0 ? 'nx' : 'px', 'py']);
      for (const q of [-1, 1]) { const [a, z] = q > 0 ? [half - f, half] : [-half, -half + f]; box(m, [s > 0 ? w / 2 - 0.036 : -w / 2, from, a], [s > 0 ? w / 2 : -w / 2 + 0.036, yb, z], c, [s > 0 ? 'nx' : 'px', 'py']); }
      for (const y of [from + 0.09, lerp(from, yb, 0.5), yb - 0.09]) for (const z of [-half * 0.5, half * 0.5]) nut(m, cheek(z, y, 0), [s, 0, 0], 0.024, 0.024, round(hex('#8b9094'), 0.1));
      // (An eye: a plate with a dark slot in it.)
      const u = s * xb * 0.55;
      lath(m, faceY(h - 0.035), [u - 0.12, -0.075, u + 0.12, 0.075], 0.024, steelT(scale3(yokeC, 0.8)), { e: 0.012 });
      patch(m, faceY(h - 0.011), u - 0.06, -0.026, u + 0.06, 0.026, scale3(hex(DARK), 1), 0.002);
    }
  });
  else {
    const yoke = (k, f = 1) => woodTone(scale3(yokeC, f), r, look, seed + 700 + k);
    // Three beams side by side; under each end two uprights with a board between, bolted through.
    for (let i = 0; i < 3; i++) lath(m, over, [-w / 2, lerp(-half, half, i / 3), w / 2, lerp(-half, half, (i + 1) / 3)], up * (i === 1 ? 0.95 : 1), yoke(i, i === 1 ? 0.95 : 1), { e: 0.012 });
    const bw = Math.min(half * 0.36, 0.14);
    for (const s of [-1, 1]) {
      const cheek = faceX(s * xb, s);
      const end = { e: 0.01, flush: ['v1'], run: 'v' };
      for (const q of [-1, 1]) {
        const z = q * (half - bw / 2);
        lath(m, cheek, [z - bw / 2, from, z + bw / 2, yb], out, yoke(20 + s * 2 + q, 1.03), end);
        for (const y of [from + 0.1, yb - 0.1]) nut(m, cheek(z, y, out - 0.002), [s, 0, 0], 0.026, 0.02 - 0.018, round(hex('#6a6e72'), 0.1));
      }
      lath(m, cheek, [-half + bw - 0.004, from + 0.04, half - bw + 0.004, yb], out * 0.55, yoke(30 + s, 0.9), { ...end, flush: ['v1', 'u0', 'u1'] });
    }
  }
  return done(m, size, level);
}
const done = (m, size, level) => fill(apart(m, layerStep(size, level)), size);
