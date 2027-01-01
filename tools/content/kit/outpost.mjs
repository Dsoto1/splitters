// What a station and a camp stand on and leave behind, drawn again after the old packs' one-to-one copies (docs/coordination/2026-12-29-kit-refresh.md, wave 5):
// an open steel frame, a station column, a section of coolant pipe, a camp fire that has burned out, coins. Sizes and solids are the earlier drawings' own
// (`boxes` in the family's settings). The column's line of light glows steadily (`panes`: kit/lamps.mjs); nothing else shines and nothing blinks.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { cross, norm } from '../env/mesh.mjs';
import { pole } from './camp.mjs';
import { Mesh, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { lit } from './roads.mjs';
import { cutRing, face, pad, rise, strip } from './station.mjs';
import { finish, hooped, stud } from './stores.mjs';
import { paints } from './train.mjs';
import { fan, fill, ringAt, sheet, skin, tube } from './vessel.mjs';

// ---------------------------------------------------------------- the open frame

/**
 * A rolled bar: the outline `poly` ([u, v] …, in order round it, corners inwards allowed) from `t0` to `t1`; `at(u, v, t)` puts it in the piece. At a corner that
 * folds inwards both faces run on into the bar (as in `hooped`).
 */
function rolled(m, poly, t0, t1, at, colour) {
  const n = poly.length;
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const w = Math.sign(area);
  const bends = poly.map((p, i) => { const [a, b] = [poly[(i + n - 1) % n], poly[(i + 1) % n]]; return ((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) * w < -1e-9; });
  const zero = at(0, 0, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b] = [poly[i], poly[j]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const [p, q] = [bends[i] ? [a[0] - d[0] * 0.02, a[1] - d[1] * 0.02] : a, bends[j] ? [b[0] + d[0] * 0.02, b[1] + d[1] * 0.02] : b];
    const o = at(d[1] * w, -d[0] * w, 0);
    quadN(m, at(...p, t0), at(...q, t0), at(...q, t1), at(...p, t1), [o[0] - zero[0], o[1] - zero[1], o[2] - zero[2]], colour(i));
  }
}
/** The outline of an H: `a` and `b` half its width and depth, flanges `f` thick at both ends of the depth, its web `q` in from the edges. */
const aitch = (a, b, f, q) => [[a, -b], [a, -b + f], [a - q, -b + f + 0.015], [a - q, b - f - 0.015], [a, b - f], [a, b], [-a, b], [-a, b - f], [-a + q, b - f - 0.015], [-a + q, -b + f + 0.015], [-a, -b + f], [-a, -b]];

/**
 * An open steel frame one walks through: four rolled posts, rolled beams between them. Settings `g`: `post` (its width), `foot` [the pier's width, its height, 0 for none],
 * `beams` [[from, to, width, colour] …], `inset` (how far they stand in from the posts), `splice` [from, to] (bolted plates on the posts), `corners` (cast blocks where
 * posts and beams meet), `web` ('plates' | 'lattice' | 'slots': what the beams' sides carry), `boxes`. `look`: `paint`, `trim`, `iron`, `steel`.
 */
export function steelFrameMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const c = paints(seed, look);
  const near = level === 0;
  const pier = (k) => (p) => scale3(mix3(c.steel(1)(p), hex('#8a8a86'), 0.75), k);
  const [P, F, fh] = [g.post / 2, g.foot[0] / 2, g.foot[1]];
  const e = F - P;
  const H = [g.post * 0.17, g.post * 0.065]; // (a post's flanges, how deep its web lies)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [cx, cz] = [sx * (w / 2 - F), sz * (d / 2 - F)];
    const block = (r, y0, y1, colour, skip) => box(m, [cx - r, y0, cz - r], [cx + r, y1, cz + r], colour, skip);
    if (!near) {
      if (g.corners && level === 1) {
        // (Its cast corners, and the post between them.)
        block(P, 0, g.corners[0], c.iron(1.25), ['ny', 'py']); block(P, ...g.corners, c.paint(1), ['ny', 'py']); block(P, g.corners[1], h, c.iron(1.25), ['ny']);
        continue;
      }
      block(P, 0, h, c.paint(1), ['ny']);
      if (fh) block(F, 0, fh - 0.03, pier(1), ['ny']);
      if (fh && level === 1) for (const s of [-1, 1]) strip(m, face([cx - s * P, 0, cz + s * P], [s, 0, 0], [0, 1, 0]), 0.05, g.splice[0], 2 * P - 0.05, g.splice[1], 0.02, c.trim(1));
      continue;
    }
    const cap = 0.03;
    const [lo, hi] = g.corners ? [g.corners[0], g.corners[1]] : [fh - 0.06, h - cap];
    const Pr = g.corners ? P - 0.004 : P;
    rolled(m, aitch(Pr, Pr, ...H), lo - (g.corners ? 0.03 : 0), hi + (g.corners ? 0.03 : 0), (u, v, t) => [cx + u, t, cz + v], (i) => c.paint(i % 6 === 5 ? 1.03 : i % 3 === 2 ? 0.93 : 1));
    if (g.corners) {
      // Cast corners, a slotted hole in each outer side.
      for (const [y0, y1] of [[0, lo], [hi, h]]) {
        rise(m, [cutRing(P, P, 0.02, y0, [cx, cz]), cutRing(P, P, 0.02, y1 - 0.015, [cx, cz]), cutRing(P - 0.015, P - 0.015, 0.02, y1, [cx, cz])], c.iron(1.25), { foot: y0 > 0 });
        for (const Fc of [face([cx - sz * P, y0, cz + sz * P], [sz, 0, 0], [0, 1, 0]), face([cx + sx * P, y0, cz + sx * P], [0, 0, -sx], [0, 1, 0])]) {
          const [u, v] = [P, (y1 - y0) / 2];
          sheet(m, [[-0.05, -0.085], [0.05, -0.085], [0.078, -0.05], [0.078, 0.05], [0.05, 0.085], [-0.05, 0.085], [-0.078, 0.05], [-0.078, -0.05]].map(([a, b]) => Fc(u + a, v + b, 0.003)), Fc.n, c.iron(0.35));
        }
      }
      // Where the post is spliced: a bolted sleeve.
      const [y0, y1] = g.splice;
      rise(m, [cutRing(F, F, 0.03, y0, [cx, cz]), cutRing(F, F, 0.03, y1, [cx, cz])], c.steel(0.85), { foot: true });
      for (const Fc of [face([cx - sz * F, 0, cz + sz * F], [sz, 0, 0], [0, 1, 0]), face([cx + sx * F, 0, cz + sx * F], [0, 0, -sx], [0, 1, 0])]) for (const [a, y] of [[-1, y1 - 0.08], [1, y1 - 0.08], [-1, y0 + 0.08], [1, y0 + 0.08]]) stud(m, Fc, F + a * 0.12, y, 0.003, 0.012, c.iron(0.8));
      continue;
    }
    block(P, h - cap, h, c.paint(1.08), []);
    // A concrete pier with cut edges, the post's base plate on it.
    rise(m, [cutRing(F, F, 0.03, 0, [cx, cz]), cutRing(F, F, 0.03, fh - 0.06, [cx, cz]), cutRing(F - 0.03, F - 0.03, 0.03, fh - 0.03, [cx, cz])], pier(1));
    block(P + 0.02, fh - 0.035, fh, c.steel(0.8), ['ny']);
    // Splice plates on both flanges, four bolts each.
    const [y0, y1] = g.splice;
    for (const s of [-1, 1]) {
      const Fc = face([cx - s * P, 0, cz + s * P], [s, 0, 0], [0, 1, 0]);
      pad(m, Fc, 0.045, y0, 2 * P - 0.045, y1, 0.016, 0.008, c.trim(1), c.trim(0.75));
      for (const a of [-1, 1]) for (const y of [y0 + 0.08, y1 - 0.08]) stud(m, Fc, P + a * 0.1, y, 0.0185, 0.026, c.steel(0.8));
    }
  }
  const beam = (y0, y1, t, tone, k, s) => {
    // `k`: 0 runs along x, 1 along z; `s`: on which side.
    const [L, W] = k ? [d / 2 - e - g.post, w / 2 - e - g.inset - 0.008] : [w / 2 - e - g.post, d / 2 - e - g.inset - 0.008];
    const mid = s * (W - t / 2);
    const at = (u, v, x) => (k ? [mid + v, u, x] : [x, u, mid + v]);
    if (!near) {
      const [a, b] = [at(y0, -t / 2, -L - 0.01), at(y1, t / 2, L + 0.01)];
      box(m, a.map((x, i) => Math.min(x, b[i])), a.map((x, i) => Math.max(x, b[i])), c[tone](1), [...(k ? ['nz', 'pz'] : ['nx', 'px']), ...(y0 < 0.1 ? ['ny'] : [])]);
      if (level === 1 && fh) strip(m, k ? face([s * W, 0, s * L], [0, 0, -s], [0, 1, 0]) : face([-s * L, 0, s * W], [s, 0, 0], [0, 1, 0]), 0.02, y0 + 0.06, 2 * L - 0.02, y1 - 0.06, 0.012, c[tone](0.72));
      return;
    }
    const [half, q] = [(y1 - y0) / 2, t * 0.12];
    const f = 0.04;
    const poly = aitch(t / 2, half, f, q).map(([v, u]) => [u + (y0 + y1) / 2, v]);
    // (Its ends run into the posts, as far as their webs.)
    const into = k ? 0.035 : H[1] + 0.03;
    rolled(m, poly, -L - into, L + into, at, (i) => c[tone](i % 6 === 5 ? 1.08 : i % 3 === 2 ? 0.86 : 0.97));
    for (const o of [-1, 1]) {
      const outer = o === s;
      const Fc = k ? face([mid + o * (t / 2 - q), 0, o * L], [0, 0, -o], [0, 1, 0]) : face([-o * L, 0, mid + o * (t / 2 - q)], [o, 0, 0], [0, 1, 0]);
      const [lo, hi] = [y0 + f + 0.013, y1 - f - 0.013];
      const long = 2 * L;
      const fin = (u, wide) => { const z = q - 0.012; quadN(m, Fc(u - wide, lo, z), Fc(u + wide, lo, z), Fc(u + wide, hi, z), Fc(u - wide, hi, z), Fc.n, c[tone](1.02)); for (const a of [-1, 1]) { const n = Fc(a, 0, 0).map((x, i) => x - Fc(0, 0, 0)[i]); quadN(m, Fc(u + a * wide, lo, 0), Fc(u + a * wide, hi, 0), Fc(u + a * wide, hi, z), Fc(u + a * wide, lo, z), n, c[tone](0.8)); } };
      if (g.web === 'lattice') {
        // Flat bars to and fro between the flanges.
        const n = 6;
        if (outer) for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * long, ((i + 1) / n) * long]; const [u0, u1] = i % 2 ? [b, a] : [a, b]; const z = q * 0.55; const g0 = 0.035; sheet(m, [[u0 - g0, lo], [u0 + g0, lo], [u1 + g0, hi], [u1 - g0, hi]].map(([x, y]) => Fc(Math.min(long, Math.max(0, x)), y, z)), Fc.n, c[tone](1.1)); }
        if (outer) for (const u of [long / 3, (2 * long) / 3]) fin(u, 0.012);
      } else if (g.web === 'slots') {
        // Long holes with a pressed rim.
        const n = 3;
        for (let i = 0; i < n; i++) { const [u, y] = [((i + 0.5) / n) * long, (lo + hi) / 2]; const [a, b] = [long / n * 0.27, (hi - lo) * 0.27]; const O = (k) => [[-a - b * k, 0], [-a, -b * k], [a, -b * k], [a + b * k, 0], [a, b * k], [-a, b * k]]; if (outer) sheet(m, O(1.35).map(([x, z]) => Fc(u + x, y + z, 0.004)), Fc.n, c[tone](1.12)); sheet(m, O(1).map(([x, z]) => Fc(u + x, y + z, 0.008)), Fc.n, c.iron(0.4)); }
      } else for (const u of outer ? [0.2, 0.4, 0.6, 0.8] : []) fin(u * long, 0.012);
    }
  };
  for (const [y0, y1, t, tone] of g.beams) for (const k of [0, 1]) for (const s of [-1, 1]) beam(y0, y1, t, tone, k, s);
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the station column

/**
 * A round column in three cast parts: a base plate with a cone and gussets, two joints, a line of light round its waist, a service hatch. Settings `g`: `joint` ('flange':
 * two bolted rings with ribs between | 'hoops': rolled hoops | 'cone': flared castings), `boxes`. `look`: `paint`, `trim`, `iron`, `steel`, `ink`.
 */
export function shaftColumnMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = paints(seed, look);
  const h = size[1];
  const R = size[0] / 2;
  const ink = hex(look.ink);
  const by = { paint: c.paint(1), cast: c.paint(0.9), iron: c.iron(1.1), trim: c.trim(1), steel: c.steel(0.9) };
  const band = (n, a, y0, y1) => { const r = a / Math.cos(Math.PI / n); for (let k = 0; k < n; k++) { const [p, q] = [k - 0.5, k + 0.5].map((i) => (i / n) * Math.PI * 2); const t = (k / n) * Math.PI * 2; lit(m, [[Math.cos(p) * r, y0, Math.sin(p) * r], [Math.cos(q) * r, y0, Math.sin(q) * r], [Math.cos(q) * r, y1, Math.sin(q) * r], [Math.cos(p) * r, y1, Math.sin(p) * r]], [Math.cos(t), 0, Math.sin(t)], ink, 0.8); } };
  if (level === 2) {
    hooped(m, [[R, 0, 'iron'], [0.44, 0.34, 'iron'], [0.41, 3.22, 'paint'], [0.54, 3.8, 'trim'], [0.41, h, 'iron']], 4, by);
    band(4, 0.455, 1.9, 2.0);
    sheet(m, [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([x, z]) => [x * 0.41, h, z * 0.41]), [0, 1, 0], by.iron);
    return finish(m, size, g, level);
  }
  const near = level === 0;
  const S = 0.455; // the shaft, half its width
  const joint = (y0, y1, up) => {
    if (!near && g.joint === 'hoops') return [[S, y0, 'paint'], [0.6, y0 + 0.04, 'cast'], [0.6, (y0 + y1) / 2, up ? 'cast' : 'trim'], [0.6, y1 - 0.04, up ? 'trim' : 'cast'], [S, y1, 'cast']];
    if (!near && g.joint === 'flange') return [[S, y0, 'paint'], [0.605, y0 + 0.03, 'trim'], [0.53, y0 + 0.1, 'steel'], [0.605, y1 - 0.03, 'cast'], [S, y1, 'trim']];
    if (g.joint === 'hoops') return [[S, y0, 'paint'], ...[0, 1].flatMap((i) => { const [p, q] = [y0 + i * 0.3, y0 + i * 0.3 + 0.26]; const k = i === (up ? 1 : 0) ? 'trim' : 'cast'; return [[0.612, p + 0.03, k], [0.612, q - 0.03, k], [0.545, q, k], ...(i ? [] : [[0.545, q + 0.04, 'steel']])]; }), [S, y1, 'cast']];
    if (g.joint === 'cone') { const F = [[S, y0, 'paint'], [0.61, y0 + 0.008, 'trim', 1], [0.61, y0 + 0.09, 'trim'], [0.585, y0 + 0.1, 'cast', 1], [0.525, y1 - 0.04, 'cast'], [S, y1, 'cast']]; const at = (q) => (up ? F.map(([a, y], i) => [a, y0 + y1 - y, i]).reverse().map(([a, y, i]) => [a, y, i === 5 ? 'paint' : F[i + 1][2], F[i][3]]) : F); return at().filter((q) => near || !q[3]); }
    return [[S, y0, 'paint'], [0.612, y0 + 0.004, 'trim'], [0.612, y0 + 0.07, 'trim'], [0.51, y0 + 0.074, 'steel'], [0.51, y1 - 0.074, 'cast'], [0.612, y1 - 0.07, 'steel'], [0.612, y1 - 0.004, 'trim'], [S, y1, 'trim']];
  };
  const n = near ? 12 : 8;
  const foot = near ? [[R, 0, 'iron'], [R, 0.11, 'iron'], [0.68, 0.115, 'iron'], [0.56, 0.4, 'iron'], [S, 0.45, 'iron']] : [[R, 0, 'iron'], [0.6, 0.38, 'iron'], [S, 0.45, 'iron']];
  const rows = [...foot, ...joint(0.6, 1.16, false), [S, 1.86, 'paint'], ...(near ? [[S - 0.012, 1.866, 'iron'], [S - 0.012, 2.014, 'iron'], [S, 2.02, 'iron']] : [[S, 2.02, 'iron']]), ...joint(3.22, 3.8, true), ...(near ? [[S, 3.9, 'paint']] : []), [S, h, 'iron']];
  hooped(m, rows, n, by);
  band(n, near ? S - 0.002 : S + 0.014, 1.905, 1.975);
  sheet(m, ringAt(S / Math.cos(Math.PI / n), h, n, Math.PI / n), [0, 1, 0], by.iron);
  if (!near) return finish(m, size, g, level);
  // Plates that stand out from the shaft: gussets on the foot, ribs between the joints' rings.
  const plate = (t, P, colour) => {
    const [ca, sa] = [Math.cos(t), Math.sin(t)];
    const put = ([r, y], s) => [ca * r - sa * 0.014 * s, y, sa * r + ca * 0.014 * s];
    for (const s of [-1, 1]) sheet(m, P.map((q) => put(q, s)), [-sa * s, 0, ca * s], colour);
    const [a, b] = [P[1], P[2]]; // (its outer edge)
    quadN(m, put(a, -1), put(a, 1), put(b, 1), put(b, -1), [ca * (b[1] - a[1]), a[0] - b[0], sa * (b[1] - a[1])], colour);
  };
  for (let k = 0; k < 6; k++) {
    const t = (k / 6) * Math.PI * 2;
    plate(t, [[0.6, 0.1], [0.715, 0.1], [0.6, 0.41], [0.5, 0.41]], c.iron(1.25));
    if (g.joint === 'flange') for (const [y0, y1] of [[0.6, 1.16], [3.22, 3.8]]) plate(t, [[0.49, y0 + 0.065], [0.598, y0 + 0.065], [0.598, y1 - 0.065], [0.49, y1 - 0.065]], c.paint(0.98));
  }
  // The hatch to its cables.
  const Fh = face([-0.105, 1.3, S], [1, 0, 0], [0, 1, 0]);
  pad(m, Fh, 0, 0, 0.21, 0.44, 0.012, 0.01, c.steel(1.1), c.steel(0.7));
  for (let i = 0; i < 3; i++) strip(m, Fh, 0.04, 0.27 + i * 0.045, 0.17, 0.29 + i * 0.045, 0.0145, c.iron(0.6));
  strip(m, Fh, 0.04, 0.05, 0.17, 0.085, 0.0145, c.trim(1));
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the coolant pipe

/**
 * A section of large pipe along z, open from end to end: a flange or a clamped collar at both ends, rolled ribs, a thin line along each side in saddle clamps, a hatch on top.
 * Settings `g`: `end` ('bolted' | 'clamp'), `ribs` (their places along it, z), `band` [from, to] in the look's second colour or none, `hatch` (its middle, z) or none,
 * `boxes`. `look`: `paint`, `flange`, `line`, `band`, `panel`, `bolt`, `grime`.
 */
export function pipeSectionMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const [X, yc, Z] = [size[0] / 2, size[1] / 2, size[2] / 2];
  const L = { paint: look.paint, iron: look.panel ?? '#2a2d31', steel: look.bolt ?? '#8b9094', trim: look.band ?? look.line, brass: look.line, sill: look.flange, rust: look.grime * 0.35 };
  const c = paints(seed, L);
  const near = level === 0;
  const dark = mix3(hex(look.paint), hex('#17191b'), 0.8);
  const by = { bore: (p) => scale3(dark, 0.35 + 0.18 * Math.abs(p[2]) / Z), body: c.paint(1), rib: c.paint(0.92), end: c.sill(1), lip: c.steel(0.75), seat: c.sill(0.8), band: c.trim(1) };
  const o = [0, yc, 0];
  const line = near ? 7 : 4;
  if (!near) {
    // From afar: the flanges and the band in twelve sides; farther still, one eight-sided shell.
    const e = 0.1;
    const middle = g.band ? [[0.642, g.band[0], 'body'], [0.642, g.band[1], 'band']] : [];
    if (level === 1) hooped(m, [[0.5, Z, 'bore'], [0.5, -Z, 'bore'], [yc, -Z, 'end'], [yc, -Z + e, 'end'], [0.642, -Z + e + 0.03, 'end'], ...middle, [0.642, Z - e - 0.03, 'body'], [yc, Z - e, 'end'], [yc, Z, 'end'], [0.5, Z, 'end']], 12, by, 'z', o);
    else hooped(m, [[0.5, Z, 'bore'], [0.5, -Z, 'bore'], [0.69, -Z, 'end'], [0.69, Z, 'body'], [0.5, Z, 'end']], 8, by, 'z', o);
    if (level === 1 && g.hatch != null) box(m, [-0.17, yc + 0.58, g.hatch - 0.24], [0.17, yc + 0.664, g.hatch + 0.24], c.iron(1.2), ['ny']);
    for (const s of [-1, 1]) box(m, [s > 0 ? yc - 0.02 : -X, yc - 0.05, -Z], [s > 0 ? X : -yc + 0.02, yc + 0.05, Z], c.brass(1), [s > 0 ? 'nx' : 'px', 'nz', 'pz']);
    return finish(m, size, g, level);
  }
  const B = 0.642; // the body, half its width
  // One end from its face inwards, along +t from -Z.
  const end = g.end === 'clamp'
    ? [[0.5, 0], [0.55, 0, 'lip'], [0.68, 0, 'end'], [0.7, 0.02, 'end'], [0.7, 0.045, 'end'], [0.66, 0.06, 'end'], [0.66, 0.08, 'lip'], [0.7, 0.095, 'end'], [0.7, 0.12, 'end'], [B, 0.15, 'end']]
    : [[0.5, 0], [0.55, 0, 'lip'], [0.7, 0, 'end'], [0.7, 0.062, 'end'], [0.672, 0.066, 'seat'], [B, 0.17, 'end']];
  const rows = [[0.5, Z, 'bore'], ...end.map(([a, t, k]) => [a, -Z + t, k ?? 'bore'])];
  const stops = [...g.ribs.map((z) => ['rib', z]), ...(g.band ? [['band', ...g.band]] : [])].sort((a, b) => a[1] - b[1]);
  for (const [k, z, z1] of stops) rows.push(...(k === 'rib' ? [[B, z - 0.045, 'body'], [0.674, z - 0.028, 'rib'], [0.674, z + 0.028, 'rib'], [B, z + 0.045, 'rib']] : [[B, z, 'body'], [B, z1, 'band']]));
  const back = [...end].reverse();
  rows.push(...back.map(([a, t], i) => [a, Z - t, i ? back[i - 1][2] ?? 'end' : 'body']));
  hooped(m, rows, 16, by, 'z', o);
  if (g.end === 'bolted') for (const s of [-1, 1]) {
    const F = face([0, yc, s * Z], [s, 0, 0], [0, 1, 0]);
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      stud(m, F, Math.cos(a) * 0.625, Math.sin(a) * 0.625, 0.004, 0.024, c.steel(0.95));
      const [x, y] = [Math.cos(a) * 0.678, yc + Math.sin(a) * 0.678];
      box(m, [x - 0.02, y - 0.02, s > 0 ? Z - 0.09 : -Z + 0.055], [x + 0.02, y + 0.02, s > 0 ? Z - 0.055 : -Z + 0.09], c.steel(0.95), [s > 0 ? 'pz' : 'nz']);
    }
  } else for (const s of [-1, 1]) box(m, [-0.05, yc + 0.66, s * (Z - 0.07) - 0.036], [0.05, yc + 0.694, s * (Z - 0.07) + 0.036], c.steel(0.9), ['ny']); // (the clamps' latches)
  for (const s of [-1, 1]) {
    tube(m, [[s * (X - 0.05), yc, -Z + 0.004], [s * (X - 0.05), yc, Z - 0.004]], 0.05, line, c.brass(1), { caps: true, phase: 0 });
    for (const t of [-0.72, 0, 0.72]) {
      const z = t * Z * 0.86;
      // A saddle clamp: a foot on the pipe, a strap round the line.
      box(m, [s > 0 ? B - 0.02 : -X + 0.05, yc - 0.085, z - 0.03], [s > 0 ? X - 0.05 : -B + 0.02, yc + 0.085, z + 0.03], c.steel(0.75), [s > 0 ? 'nx' : 'px']);
box(m, [s > 0 ? X - 0.112 : -X + 0.002, yc - 0.056, z - 0.024], [s > 0 ? X - 0.002 : -X + 0.112, yc + 0.056, z + 0.024], c.steel(1.05), [s > 0 ? 'nx' : 'px']);
    }
  }
  if (g.hatch != null) {
    const [y, z] = [yc + B + 0.02, g.hatch];
    box(m, [-0.17, y - 0.06, z - 0.24], [0.17, y, z + 0.24], c.iron(1.2), ['ny']);
    const F = face([-0.17, y, z + 0.24], [1, 0, 0], [0, 0, -1]);
    pad(m, F, 0.025, 0.025, 0.315, 0.455, 0.008, 0.008, c.iron(1.5), c.iron(0.8));
    strip(m, F, 0.13, 0.1, 0.21, 0.38, 0.0105, c.steel(0.95));
  }
  return finish(m, size, g, level);
}

// ---------------------------------------------------------------- the camp fire, out

/**
 * A camp fire that has gone out: field stones of every size, sunk in the ground, soot on their inner sides, a bed of ash, burnt wood. No flame, no glow. Settings `g`: `stones`,
 * `wood` ('lean': split logs leant together, some fallen | 'crossed': logs laid crosswise, one leaning on them). `look`: `stone` (a list), `bark`, `split`, `ash`.
 */
export function hearthMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const n1 = noise3(seed + 3);
  const tones = look.stone.map(hex);
  const [bark, split, ash] = [look.bark, look.split, look.ash].map(hex);
  const coal = hex('#17130f');
  const R = Math.min(w, d) / 2;
  // The stones, the same at every level: how much of the ring each takes, how high, how deep, its colour.
  const wide = Array.from({ length: g.stones }, (_, i) => [1.25, 0.8, 1.05, 0.68, 1.15, 0.92][i % 6] * r.range(0.9, 1.1));
  const all = wide.reduce((a, b) => a + b, 0);
  let turn = r.range(0, 6);
  const stones = wide.map((k, i) => { const a = turn + ((k / 2) / all) * Math.PI * 2; turn += (k / all) * Math.PI * 2; const s = (k / all) * Math.PI * 2 * R * 0.8; return { a, s: s * 1.04, tall: Math.min(0.2, s * r.range(0.52, 0.66)), deep: Math.min(0.25, Math.max(0.13, s * r.range(0.72, 0.9))), tone: scale3(tones[(i * 3 + (i >> 1)) % tones.length], r.range(0.86, 1.08)), lean: r.jitter(0.25), knock: Array.from({ length: 8 }, () => r.range(0.88, 1.06)) }; });
  const colour = (t, a) => (p, n) => { const inward = clamp01(-(n[0] * Math.cos(a) + n[2] * Math.sin(a)) * 0.9 + (n[1] < 0 ? 0 : -0.15)); const grain = n1(p[0] * 9, p[1] * 9, p[2] * 9) * 0.13 + n1(p[0] * 31, p[1] * 31, p[2] * 31) * 0.07; return scale3(mix3(t, coal, 0.7 * inward), (1 + grain) * groundShade(p[1], 0.07, 0.62)); };
  const bedC = (p) => scale3(mix3(ash, coal, clamp01(0.75 - Math.hypot(p[0], p[2]) / (R * 0.55) + n1(p[0] * 13, 1, p[2] * 13) * 0.6)), 0.95 + 0.2 * n1(p[0] * 27, 2, p[2] * 27));
  if (level === 0) { const S = 12; skin(m, [ringAt(R * 0.76, 0.01, S), ringAt((a) => R * (0.42 + 0.06 * Math.sin(a * 3)), 0.035, S)].map((q) => q), bedC, { wrap: true }); fan(m, ringAt((a) => R * (0.42 + 0.06 * Math.sin(a * 3)), 0.035, S), [0, 1, 0], bedC, [0, 0.05, 0]); } else fan(m, ringAt(R * 0.74, 0.012, 8), [0, 1, 0], bedC, [0, 0.05, 0]);
  if (level < 2) for (const q of stones) {
    const k = R - q.deep / 2 - 0.004;
    const [ca, sa] = [Math.cos(q.a), Math.sin(q.a)];
    const put = (x, y, z) => [ca * (k + z * q.deep / 2) - sa * x * q.s / 2, y * q.tall, sa * (k + z * q.deep / 2) + ca * x * q.s / 2];
    const cols = level ? 4 : 7;
    // A rounded boulder: broadest a third of the way up, its crown to one side.
    const ring = (f, y, sh) => Array.from({ length: cols }, (_, i) => { const t = (-(i + (level ? 0.5 : 0)) / cols) * Math.PI * 2; const e = f * (level ? 1.12 : q.knock[i]); return put(Math.cos(t) * e + sh * q.lean, y * (level ? 1 : 1 + 0.12 * Math.sin(t * 2 + q.a * 5)), Math.sin(t) * e); });
    const col = colour(q.tone, q.a);
    // (The stone's grain runs round it evenly: read flat from the side it would smear where its faces bend over.)
    const lay = (row, i) => [q.a + (i / cols) * (q.s + q.deep) * 1.5, row * q.tall * 0.6];
    if (level) { const top = ring(0.72, 0.92, 1); skin(m, [ring(0.95, 0, 0), top], col, { wrap: true, lay }); sheet(m, top, [0, 1, 0], col); continue; }
    const P = [ring(0.86, 0, 0), ring(1, 0.36, 0.2), ring(0.74, 0.8, 0.7)];
    skin(m, P, col, { wrap: true, lay });
    // (Its crown, smooth with the rest.)
    const c0 = put(q.lean, 1, 0);
    const N = P[2].map((p) => norm([p[0] - c0[0], q.tall * 0.55, p[2] - c0[2]]));
    const mid = m.vertex(c0, [0, 1, 0], [0, 0], col(c0, [0, 1, 0]));
    const ids = P[2].map((p, i) => m.vertex(p, N[i], [0, 0], col(p, N[i])));
    [mid, ...ids].forEach((id, i) => { const p = i ? P[2][i - 1] : c0; m.laid.set(id, [p[0], p[2]]); });
    for (let i = 0; i < cols; i++) { const [a, b] = [ids[i], ids[(i + 1) % cols]]; const [p, s] = [P[2][i], P[2][(i + 1) % cols]]; if (cross([p[0] - c0[0], p[1] - c0[1], p[2] - c0[2]], [s[0] - c0[0], s[1] - c0[1], s[2] - c0[2]])[1] > 0) m.tri(mid, a, b); else m.tri(mid, b, a); }
  } else {
    const ring = (k, y) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * R * k, y, Math.sin(a) * R * k]; });
    skin(m, [ring(1, 0), ring(0.86, 0.13), ring(0.66, 0.004)], (p, n, b) => scale3(tones[0], b ? 0.4 : 0.85), { wrap: true, hard: [1] });
  }
  // The wood: [from, to, thickness, split or in its bark, how far it burned from its far end]. The first reaches the piece's height.
  const at = (a, k, y) => [Math.cos(a) * R * k, y, Math.sin(a) * R * k];
  const wood = g.wood === 'crossed'
    ? [[at(0.6, 0.62, 0.05), [-0.05, h - 0.004, -0.03], 0.034, 0, 0.75], [at(2.2, 0.55, 0.07), at(5.0, 0.55, 0.065), 0.042, 1, 0.55], [at(1.2, 0.52, 0.065), at(6.0, 0.5, 0.07), 0.038, 0, 0.6], [at(3.1, 0.5, 0.145), at(0.4, 0.52, 0.14), 0.04, 0, 0.6], [at(3.9, 0.52, 0.14), at(5.75, 0.5, 0.15), 0.036, 1, 0.7], [at(4.4, 0.6, 0.05), [0.03, h * 0.8, 0.04], 0.03, 1, 0.8]]
    : [[at(0.4, 0.6, 0.035), [-0.04, h - 0.004, 0], 0.038, 0, 0.7], [at(2.5, 0.58, 0.035), [0.05, h * 0.9, -0.03], 0.04, 1, 0.65], [at(4.5, 0.6, 0.035), [0.0, h * 0.84, 0.05], 0.034, 0, 0.75], [at(1.5, 0.6, 0.045), at(4.1, 0.12, 0.12), 0.04, 1, 0.7], [at(5.5, 0.62, 0.045), at(3.2, 0.2, 0.09), 0.036, 0, 0.7], [at(3.4, 0.6, 0.05), at(5.2, 0.3, 0.06), 0.032, 1, 0.8]];
  wood.slice(0, [6, 5, 3][level]).forEach(([a, b, k, halved, burn]) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const c = (p) => { const t = Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / long; const q = clamp01((t - 1 + burn) * 2.6 + 0.35 * n1(p[0] * 15, p[1] * 15, p[2] * 15)); return mix3(halved ? split : bark, q > 0.9 && n1(p[0] * 23, p[1] * 23, p[2] * 23) > 0.25 ? scale3(ash, 0.7) : coal, q); };
    pole(m, a, b, k, k * 0.68, level === 0 ? (halved ? 4 : 6) : 3, c, r, { steps: level === 0 ? 3 : 1, bend: 0.025, cut: (p) => mix3(split, coal, clamp01(Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]) / long * 1.4)), ends: level === 0 });
  });
  // Coals that fell.
  if (level === 0) for (let i = 0; i < 9; i++) { const [a, k, s] = [r.range(0, 6.28), r.range(0.1, 0.55), r.range(0.014, 0.026)]; const q = at(a, k, 0.04); const base = ringAt(s, 0, 4, a * 3).map((p) => [p[0] + q[0], q[1] - 0.012, p[2] + q[2]]); const tip = [q[0] + s * 0.3, q[1] + s * 1.1, q[2]]; const co = scale3(mix3(coal, ash, r.range(0, 0.4)), 1.2); for (let e = 0; e < 4; e++) { const f = (e + 1) % 4; const mid = [(base[e][0] + base[f][0]) / 2 - q[0], s * 0.8, (base[e][2] + base[f][2]) / 2 - q[2]]; triN(m, base[e], base[f], tip, mid, co); } }
  return fill(m, size);
}

// ---------------------------------------------------------------- coins

/**
 * Thin coins, stacked and spilled. Settings `g`: `coin` [radius, thickness], `stacks` [[x, z, how many, how far it leans] …], `spill` (loose ones round and against the stacks).
 * `look`: `metal`, `worn` (between them and in the dips), `mixed` (now and then one of these).
 */
export function coinPileMesh(seed, size, g, look, level) {
  const [w, , d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const n1 = noise3(seed + 9);
  const [R, T] = g.coin;
  const [metal, worn] = [hex(look.metal), hex(look.worn)];
  const other = look.mixed ? hex(look.mixed) : metal;
  const shine = (p, k, base) => scale3(mix3(worn, base, clamp01(0.74 + n1(p[0] * 23, p[1] * 23, p[2] * 23) * 0.5)), k * groundShade(p[1], 0.04, 0.78));
  const sides = [10, 8, 5][level];
  const off = (ring, x, z) => ring.map((p) => [p[0] + x, p[1], p[2] + z]);
  for (const [x, z, count, lean = 0] of g.stacks) {
    const top = count * T;
    const drift = (y) => lean * (y / top) ** 2;
    if (level) {
      const Y = level === 1 ? [0, top * 0.3, top * 0.55, top * 0.8, top] : [0, top];
      skin(m, Y.map((y) => off(ringAt(R, y, sides, x * 9), x + drift(y), z)), (p, n, b) => shine(p, b % 2 ? 0.88 : 0.76, metal), { wrap: true, hard: [1] });
      sheet(m, off(ringAt(R, top, sides, x * 9), x + drift(top), z), [0, 1, 0], (p) => shine(p, 1.1, metal));
      continue;
    }
    // Every coin is its edge alone, a little off the one below, the gap between two showing the dark core within.
    skin(m, [0, top - 0.004].map((y) => off(ringAt(R * 0.8, y, 6), x + drift(y), z)), () => scale3(worn, 0.28), { wrap: true });
    let [ox, oz] = [0, 0];
    let last = null;
    for (let k = 0; k < count; k++) {
      [ox, oz] = [ox * 0.7 + r.jitter(0.0032), oz * 0.7 + r.jitter(0.0032)];
      const [y0, y1] = [k * T + 0.0006, (k + 1) * T - 0.0006];
      const [base, tone, phase, s] = [r.chance(0.16) ? other : metal, r.range(0.78, 1), r.range(0, 1), r.range(0.965, 1)];
      const at = (y) => off(ringAt(R * s, y, sides, phase), x + ox + drift(y0), z + oz);
      skin(m, [at(y0), at(y1)], (p) => shine(p, tone * (p[1] > y0 + T * 0.4 ? 1.08 : 0.72), base), { wrap: true });
      last = [at(y1), base, x + ox + drift(y0), z + oz, y1, s, phase];
    }
    // The top one's face: a raised rim round a dished field.
    const [rim, base, cx, cz, y, s, phase] = last;
    const inner = (k, dy) => off(ringAt(R * s * k, y - dy, sides, phase), cx, cz);
    skin(m, [rim, inner(0.86, 0), inner(0.8, 0.002)], (p, n, b) => shine(p, b ? 0.7 : 1.22, base), { wrap: true, hard: [1] });
    sheet(m, inner(0.8, 0.002), [0, 1, 0], (p) => shine(p, 0.98, base));
  }
  // The spill: coins flat on the ground, on each other, a few leaning.
  const loose = g.spill.slice(0, [99, 6, 0][level]);
  for (const [x, z, y, tip, yaw] of loose) {
    const base = r.chance(0.25) ? other : metal;
    const N = norm([Math.sin(yaw) * Math.sin(tip), Math.cos(tip), Math.cos(yaw) * Math.sin(tip)]);
    const u = norm([N[1], -N[0], 0]);
    const v = cross(N, u);
    const q = level ? 5 : 9;
    const s = r.range(0.94, 1);
    const ring = (k, t) => Array.from({ length: q }, (_, i) => { const a = (-i / q) * Math.PI * 2; return [0, 1, 2].map((j) => [x, y, z][j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * R * s * k + N[j] * t); });
    if (!level) skin(m, [ring(1, 0), ring(1, T * 0.85)], (p) => shine(p, 0.82, base), { wrap: true });
    fan(m, ring(1, T * 0.85), N, (p, n, mid) => shine(p, mid ? 0.86 : 1.16, base));
  }
  if (level === 2) sheet(m, ringAt(1, 0.012, 6).map(([x, y, z]) => [x * w * 0.46, y, z * d * 0.46]), [0, 1, 0], (p) => shine(p, 0.7, metal));
  return level === 2 ? m : fill(m, size);
}
