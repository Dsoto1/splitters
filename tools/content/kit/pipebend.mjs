// Large pipe (kit-prop kind `pipebend`): a quarter bend, a straight length and the valve stand beside it. Smooth, a bolted flange at each end, for the big pipe valve's bore and flange
// (kit.pipe.valve: pipe 0.64, bore 0.5, flange 0.8 out and 0.16 thick), so the two stand end to end without a step.
//
// A prop turns about the upright only, so the one bend comes in the three ways it can lie (`g.way`), a family each, and so do its companions:
//   floor   stands on its flange, comes up and leaves level towards +x
//   rise    comes in level from −x, on the valve's axis (0.8 m), and leaves upwards
//   level   lies on the valve's axis, from −x round to +z
//   straight  a straight length of the same pipe along x (as long as its size), lying on its flanges like `rise`
//   stand   the hand-wheel valve on its pedestal that stands beside such a pipe (`valveStandMesh`), the wheel towards +z
// It fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2]. Solid for bodies (nobody fits its bore); rounds strike what is drawn. It doesn't explode.
// Nothing here glows or moves (CLAUDE.md, "Accessibility").

import { cross } from '../env/mesh.mjs';
import { rng } from '../env/rng.mjs';
import { around } from './boxes.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, box, groundShade, hex, scale3 } from './geom.mjs';
import { spun } from './house.mjs';
import { fill, skin, tube } from './vessel.mjs';

const TAU = Math.PI * 2;
/** Round and cast parts: lit from above, darker below and towards the ground. */
const round = (c, grime, k = 1) => (p, n = [0, 0, 0]) => scale3(c, k * (0.86 + 0.2 * n[1]) * groundShade(p[1], 0.3, 1 - grime * 0.5));

/**
 * Settings `g`: `way` (above), `pipe` (outer radius, m), `bore` (its bore's radius), `flange` (how thick), `reach` (the flange's radius), `bend` (radius of the
 * pipe's middle line), `bolts` (nuts a flange), `seams` (raised weld rings between the flanges: 0–3). `look`: `pipe`, `flange`, `bolt`, `grime`.
 */
export function pipeBendMesh(seed, size, g, look, level) {
  if (g.way === 'stand') return valveStandMesh(seed, size, g, look, level);
  const straight = g.way === 'straight';
  const [rp, rb, t, R, Rc] = [g.pipe ?? 0.64, g.bore ?? 0.5, g.flange ?? 0.16, g.reach ?? 0.8, g.bend ?? 0.95];
  const stub = t + 0.09;
  const L = stub + Rc;
  // The pipe's middle line in its own plane (u, v): from (0, 0) along +v, round, out along +u at v = L. Then into the piece's frame.
  const mid = (L - R) / 2;
  const far = (L + R) / 2;
  const place = { floor: (u, v, w) => [u - mid, v, w], rise: (u, v, w) => [v - far, u + R, w], level: (u, v, w) => [v - far, w + R, u - mid], straight: (u, v, w) => [v - size[0] / 2, u + R, w] }[g.way];
  if (!place) throw new Error(`pipebend: way ${g.way}`);
  const turn = (u, v, w) => { const [a, b] = [place(0, 0, 0), place(u, v, w)]; return b.map((x, i) => x - a[i]); };
  const arc = straight ? size[0] - 2 * stub : (Math.PI / 2) * Rc;
  const whole = 2 * stub + arc;
  /** `s` metres along the middle line: where, which way, and a direction across. */
  const along = (s) => {
    if (straight) return { o: place(0, s, 0), d: turn(0, 1, 0), n: turn(-1, 0, 0) };
    const a = s <= stub ? 0 : s >= stub + arc ? Math.PI / 2 : (s - stub) / Rc;
    const rest = s <= stub ? s - stub : Math.max(0, s - stub - arc);
    const [cu, cv] = [Rc - Math.cos(a) * Rc + (a > 0 ? rest : 0), stub + Math.sin(a) * Rc + (a > 0 ? 0 : rest)];
    return { o: place(cu, cv, 0), d: turn(Math.sin(a), Math.cos(a), 0), n: turn(-Math.cos(a), Math.sin(a), 0) };
  };
  const ring = (r, s, seg) => {
    const { o, d, n } = along(s);
    const v = cross(d, n);
    return Array.from({ length: seg }, (_, k) => { const a = (k / seg) * TAU; return [0, 1, 2].map((i) => o[i] + (n[i] * Math.cos(a) + v[i] * Math.sin(a)) * r); }).reverse();
  };
  const grime = look.grime ?? 0.25;
  const r = rng(seed);
  const paint = (c, k = 1) => round(scale3(hex(c), 1 + r.jitter(0.03)), grime, k);
  const [pipe, flange, steel] = [paint(look.pipe), paint(look.flange ?? look.pipe, 0.94), paint(look.bolt ?? '#8b9094')];
  const m = new Mesh();
  const S = [20, 12, 8][level];
  const steps = straight ? 1 : [9, 4, 2][level];
  const fine = level === 0;
  const seams = fine ? Math.max(0, Math.min(3, g.seams ?? 1)) : 0;
  // Its outside in one turned outline that follows the bend: flange, neck, pipe, weld rings, and the same again.
  const half = fine ? [[rb, 0], [R - 0.014, 0], [R, 0.014], [R, t], [0.7, t], [rp, stub]] : level === 1 ? [[rb, 0], [R, 0], [R, t], [rp, t]] : [[0, 0], [R, 0], [R, t], [rp, t]];
  const body = Array.from({ length: steps + 1 }, (_, k) => [rp, stub + (arc * k) / steps]).filter(([, s], k) => (fine ? k > 0 && k < steps : true) && s > 0);
  for (let k = 0; k < seams; k++) {
    const s = stub + (arc * (k + 1)) / (seams + 1);
    const near = body.findIndex((q) => q[1] >= s - 0.075);
    const gone = body.filter((q) => Math.abs(q[1] - s) < 0.075).length;
    body.splice(near < 0 ? body.length : near, gone, [rp, s - 0.03], [rp + 0.014, s - 0.018], [rp + 0.014, s + 0.018], [rp, s + 0.03]);
  }
  const rows = [...half, ...body, ...half.map(([q, s]) => [q, whole - s]).reverse()];
  const last = rows.length - 2;
  const edge = half.length - 2;
  const hard = (fine ? [1, 2, 3, 4] : [1, 2, 3]).flatMap((k) => [k, rows.length - 1 - k]);
  const dark = (p) => scale3(hex(look.pipe), 0.16 + 0.1 * Math.min(1, Math.abs(p[0]) / (size[0] / 2)));
  skin(m, rows.map(([q, s]) => ring(q, s, S)), (p, n, row) => (level > 1 && (row === 0 || row === last) ? dark(p) : Math.min(row, last - row) <= edge ? flange(p, n) : pipe(p, n)), { wrap: true, hard });
  if (level < 2) skin(m, Array.from({ length: steps + 3 }, (_, k) => (k === 0 ? whole : k === steps + 2 ? 0 : stub + (arc * (steps + 1 - k)) / steps)).map((s) => ring(rb, s, S)), dark, { wrap: true });
  // Nuts on the flanges' inner faces, and a saddle under a flange that stands upright.
  for (const [s, k] of [[t, 1], [whole - t, -1]]) {
    const { o, d, n } = along(s);
    const v = cross(d, n);
    const count = Math.max(4, g.bolts ?? 8);
    if (fine) for (let j = 0; j < count; j++) {
      const a = ((j + 0.5) / count) * TAU;
      spun(m, [0, 1, 2].map((i) => o[i] + (n[i] * Math.cos(a) + v[i] * Math.sin(a)) * 0.752), d.map((x) => x * k), [[0.034, 0], [0.034, 0.029], [0, 0.034]], 6, steel, { hard: [1] });
    }
    if (level < 2 && Math.abs(d[1]) < 0.5 && Math.abs(o[1] - R) < 0.01) {
      const c = along(k > 0 ? 0.1 : whole - 0.1).o;
      const [hx, hz] = Math.abs(d[0]) > 0.5 ? [0.09, 0.28] : [0.28, 0.09];
      box(m, [c[0] - hx, 0, c[2] - hz], [c[0] + hx, 0.13, c[2] + hz], (p, q) => scale3(hex('#26282b'), q[1] > 0.5 ? 1.2 : 1), ['ny']);
    }
  }
  if (level === 0) m.boxes = solid(g.way, { rp, R, Rc, t, stub, L, place, whole });
  return fill(apart(m, layerStep(size, level)), size);
}

/** What it collides as: the flanges and the bent pipe, in layers across the bend's plane. */
function solid(way, { rp, R, Rc, t, stub, L, place, whole }) {
  const out = [];
  const put = (u0, v0, w0, u1, v1, w1) => { const [a, b] = [place(u0, v0, w0), place(u1, v1, w1)]; out.push([0, 1, 2].map((i) => Math.min(a[i], b[i])).concat([0, 1, 2].map((i) => Math.max(a[i], b[i])))); };
  // A flange across its own axis: layers that hold its circle.
  const cuts = [[0, 0.36], [0.36, 0.62], [0.62, 0.8]].map(([a, b]) => [a * (R / 0.8), b * (R / 0.8)]);
  const bands = cuts.flatMap(([a, b], i) => (i ? [[a, b, a], [-b, -a, a]] : [[-b, b, a]]));
  const disc = (r, inner) => Math.sqrt(Math.max(0, r * r - inner * inner));
  const layers = [[0, 0.3], [0.3, 0.5], [0.5, 0.655]].map(([a, b]) => [a * (rp / 0.64), b * (rp / 0.64)]).flatMap(([a, b], i) => (i ? [[a, b, a], [-b, -a, a]] : [[-b, b, a]]));
  if (way === 'straight') {
    for (const [a, b, inner] of bands) for (const v of [0, whole - t]) put(-disc(R, inner), v, a, disc(R, inner), v + t, b);
    for (const [a, b, inner] of layers) put(-disc(rp + 0.014, inner), t, a, disc(rp + 0.014, inner), whole - t, b);
    return out;
  }
  if (way === 'floor') out.push(...around(R, 0, t, 20, { cx: place(0, 0, 0)[0] }));
  else for (const [a, b, inner] of bands) put(-disc(R, inner), 0, a, disc(R, inner), t, b);
  if (way === 'rise') out.push(...around(R, place(L, L, 0)[1] - t, place(L, L, 0)[1], 20, { cx: place(L, L, 0)[0] }));
  else for (const [a, b, inner] of bands) put(L - t, L - disc(R, inner), a, L, L + disc(R, inner), b);
  for (const [a, b, inner] of layers) {
    const q = disc(rp + 0.014, inner);
    if (way === 'level') {
      // Lying down, a box can be turned to follow the bend.
      put(-q, t, a, q, stub, b);
      put(L - stub, L - q, a, L - t, L + q, b);
      const n = 4;
      for (let k = 0; k < n; k++) {
        const c = ((k + 0.5) / n) * (Math.PI / 2);
        const [cu, cv] = [Rc - Math.cos(c) * Rc, stub + Math.sin(c) * Rc];
        const long = Math.tan(Math.PI / 4 / n) * (Rc + q * 0.6);
        const p = place(cu, cv, 0);
        out.push([p[0] - long, R + a, p[2] - q, p[0] + long, R + b, p[2] + q, -c]);
      }
      continue;
    }
    // Standing up it can't: columns, each from the pipe's under side there to its upper side.
    put(-q, t, a, q, stub, b);
    const [lo, hi] = [Math.max(0, Rc - q), Rc + q];
    const n = 5;
    for (let k = 0; k < n; k++) {
      const [c0, c1] = [((k / n) * Math.PI) / 2, (((k + 1) / n) * Math.PI) / 2];
      // Between the two angles: rows up the outer circle, each in to the inner one.
      const [v0, v1] = [stub + Math.sin(c0) * hi, stub + Math.sin(c1) * hi];
      const outer = Rc - Math.cos((c0 + c1) / 2) * hi;
      const innerV = (v0 + v1) / 2 - stub;
      const inU = innerV < lo ? Rc - Math.sqrt(lo * lo - innerV * innerV) : L - t;
      put(outer, v0, a, Math.min(L - t, inU), v1, b);
    }
  }
  return out;
}

/** The hand-wheel valve on its pedestal: a flange on the floor, a post, the valve's body with its stem, and the wheel on a short shaft towards +z. `wheel`: its radius. */
export function valveStandMesh(seed, size, g, look, level) {
  const [H, W] = [size[1], (g.wheel ?? size[0] / 2) - 0.024];
  const grime = look.grime ?? 0.25;
  const r = rng(seed);
  const paint = (c, k = 1) => round(scale3(hex(c), 1 + r.jitter(0.03)), grime, k);
  const [body, dark, steel] = [paint(look.flange ?? look.pipe), paint(look.pipe), paint(look.bolt ?? '#8b9094')];
  const m = new Mesh();
  const [z0, zw, yw] = [-size[2] / 2 + 0.28, size[2] / 2 - 0.024, H - 0.12 - W];
  const S = [16, 10, 6][level];
  const foot = [[0.28, 0], [0.28, 0.05]];
  const top = [[0.036, H - 0.02], [0.03, H], [0, H]];
  const rows = [
    [...foot, [0.13, 0.07], [0.1, 0.13], [0.095, yw - 0.24], [0.16, yw - 0.2], [0.18, yw - 0.14], [0.18, yw + 0.12], [0.14, yw + 0.2], [0.14, yw + 0.25], [0.036, yw + 0.25], ...top],
    [...foot, [0.1, 0.1], [0.095, yw - 0.22], [0.18, yw - 0.16], [0.18, yw + 0.14], [0.14, yw + 0.25], [0.036, yw + 0.25], [0.03, H]],
    [[0.28, 0], [0.12, 0.06], [0.17, yw], [0.1, yw + 0.25], [0.03, H]],
  ][level];
  spun(m, [0, 0, z0], [0, 1, 0], rows, S, (p, n) => (p[1] > yw + 0.26 ? steel(p, n) : body(p, n)), { hard: level === 0 ? [1, 5, 8, 9, 10, 11] : level === 1 ? [1, 6] : [] });
  // The shaft and the wheel: a rim, spokes and a hub.
  if (level < 2) spun(m, [0, yw, z0 + 0.12], [0, 0, 1], [[0.045, 0], [0.045, zw - z0 - 0.16], [0.07, zw - z0 - 0.15], [0.07, zw - z0 - 0.1], [0, zw - z0 - 0.098]], [10, 6][level], dark, { hard: [1, 2, 3] });
  const n = [20, 12, 8][level];
  tube(m, Array.from({ length: n }, (_, k) => { const a = (k / n) * TAU; return [Math.cos(a) * W, yw + Math.sin(a) * W, zw]; }), 0.024, [6, 4, 3][level], dark, { closed: true, up: [0, 0, 1] });
  const spokes = [5, 5, 3][level];
  for (let k = 0; k < spokes; k++) { const a = Math.PI / 2 + (k / spokes) * TAU; tube(m, [[0, yw, zw - 0.01], [Math.cos(a) * W, yw + Math.sin(a) * W, zw]], 0.017, [5, 4, 3][level], dark, { up: [0, 0, 1] }); }
  if (level === 0) {
    for (let k = 0; k < 6; k++) { const a = ((k + 0.5) / 6) * TAU; spun(m, [Math.cos(a) * 0.21, 0.05, z0 + Math.sin(a) * 0.21], [0, 1, 0], [[0.026, 0], [0.026, 0.022], [0, 0.026]], 6, steel, { hard: [1] }); }
    // The wheel in layers up its circle, then foot, post, body and stem.
    const wide = (y) => Math.sqrt(Math.max(0, size[0] * size[0] / 4 - y * y));
    const c = [0, 0.14, 0.25, 0.33, size[0] / 2];
    m.boxes = [
      ...c.slice(1).flatMap((y1, i) => (i ? [[c[i], y1], [-y1, -c[i]]] : [[-y1, y1]]).map(([a, b]) => [-wide(c[i]), yw + a, zw - 0.045, wide(c[i]), yw + b, size[2] / 2])),
      ...around(0.28, 0, 0.076, 16, { cz: z0 }),
      ...around(0.13, 0.076, yw - 0.24, 8, { cz: z0 }),
      ...around(0.196, yw - 0.24, yw + 0.25, 8, { cz: z0 }),
      [-0.04, yw + 0.25, z0 - 0.04, 0.04, H, z0 + 0.04],
      [-0.07, yw - 0.07, z0 + 0.15, 0.07, yw + 0.07, zw - 0.045],
    ];
  }
  return fill(apart(m, layerStep(size, level)), size);
}
