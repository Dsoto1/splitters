// A section of large coolant pipe (kit-prop kind `coolantpipe`): along z, open through both ends, a flange at each end, a thin coolant line clamped along
// each side. It fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], its axis 0.7 m up, and collides as eight walls round its bore (a generator's
// `boxes`: tools/content/kitprops.mjs). The other big pipes are in kit/plantwork.mjs. Nothing here glows or blinks (CLAUDE.md, "Accessibility").
// Level 1 keeps the outline with far fewer triangles; level 2 is a stand-in of a few faces.

import { rng } from '../env/rng.mjs';
import { Mesh, annulus, box, cyl, hex, mix3, quadN, scale3 } from './geom.mjs';
import { lerp, onY, round, solid, tone } from './machines.mjs';

const DARK = '#17191b';

/** How far a regular polygon of `sides` sides (a corner on +u) reaches at angle `a`, for a corner radius of 1. */
const polyReach = (sides, a) => {
  const step = (Math.PI * 2) / sides;
  const t = ((a % step) + step) % step;
  return Math.cos(step / 2) / Math.cos(t - step / 2);
};

/**
 * A flat face across z at `z` between a round hole (radius `r0`, `seg` sides) and a many-sided outline (`sides`
 * sides, corner radius `r1`; `seg` a multiple of `sides`), round (0, `yc`), facing `dir` (±z).
 */
function polyFace(m, yc, z, r0, r1, seg, sides, dir, colour) {
  const P = (a, r) => [Math.cos(a) * r, yc + Math.sin(a) * r, z];
  for (let k = 0; k < seg; k++) {
    const a0 = (k / seg) * Math.PI * 2;
    const a1 = ((k + 1) / seg) * Math.PI * 2;
    quadN(m, P(a0, r0), P(a1, r0), P(a1, r1 * polyReach(sides, a1)), P(a0, r1 * polyReach(sides, a0)), [0, 0, dir], colour);
  }
}

/** The inside of a bore along z: dark, darker towards the middle of its length. */
const boreShade = (c, Z) => (p) => scale3(c, 0.3 + 0.14 * Math.abs(p[2]) / Z);

// ---------------------------------------------------------------- the coolant pipe

/**
 * A section of large pipe along z, open through both ends: a flange at each end, hoops round it, a thin coolant line
 * clamped along each side, a service panel on its top. Settings `g`: `flange` ('hex' or 'round'), `hoops` (0–3),
 * `panel` (0 or 1: the service panel), `band` (a painted band round the middle: its width, m; 0 for none), `bolts`
 * (a flange). `look`: `paint`, `flange`, `line` (the side lines), `band`, `panel`, `bolt`, `grime`.
 */
export function coolantPipeMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const X = w / 2;
  const Z = d / 2;
  const yc = h / 2;
  const R = h / 2;
  const rp = R - 0.05;
  const rb = 0.5;
  const lf = 0.11;
  const rl = 0.05;
  const paintC = hex(look.paint);
  const flangeC = hex(look.flange ?? look.paint);
  const lineC = hex(look.line ?? '#8b9094');
  const m = new Mesh();
  if (level >= 2) {
    box(m, [-0.6, 0.05, -Z], [0.6, h - 0.05, Z], (p, n) => (n[2] ? scale3(hex(DARK), 1.6) : scale3(paintC, 0.85)), ['ny']);
    return m;
  }
  // Solid: the pipe as eight walls round its bore (under, over, each side, the four corners), the coolant line along
  // each side. Open: the bore, end to end.
  m.boxes = [
    [-0.4, 0, -Z, 0.4, 0.22, Z],
    [-0.4, h - 0.22, -Z, 0.4, h, Z],
    [-R, 0.36, -Z, -0.48, h - 0.36, Z],
    [0.48, 0.36, -Z, R, h - 0.36, Z],
    [-0.62, 0.08, -Z, -0.34, 0.36, Z],
    [0.34, 0.08, -Z, 0.62, 0.36, Z],
    [-0.62, h - 0.36, -Z, -0.34, h - 0.08, Z],
    [0.34, h - 0.36, -Z, 0.62, h - 0.08, Z],
    [-X, yc - 0.2, -Z, -R, yc + 0.2, Z],
    [R, yc - 0.2, -Z, X, yc + 0.2, Z],
  ];
  const r = rng(seed);
  const fine = level === 0;
  const grime = look.grime ?? 0.25;
  const body = round(scale3(paintC, 1 + r.jitter(0.03)), grime);
  const line = round(lineC, grime * 0.6);
  const bore = boreShade(mix3(paintC, hex(DARK), 0.8), Z);
  if (!fine) {
    // The outline: eight sides the flange's size, the bore, the two end faces, a strip for each side line.
    cyl(m, 2, 0, yc, -Z, Z, R, 8, body);
    cyl(m, 2, 0, yc, -Z, Z, rb, 8, bore, { inside: true });
    for (const s of [-1, 1]) {
      annulus(m, 2, 0, yc, s * Z, rb, R, 8, s, body);
      box(m, [s > 0 ? R - 0.02 : -X, yc - rl, -Z], [s > 0 ? X : -R + 0.02, yc + rl, Z], line, [s > 0 ? 'nx' : 'px', 'nz', 'pz']);
    }
    return m;
  }
  const hexF = (g.flange ?? 'hex') === 'hex';
  const S = hexF ? 12 : 16;
  const flange = round(scale3(flangeC, 1 + r.jitter(0.03)), grime, 0.95);
  const steel = round(hex(look.bolt ?? '#8b9094'), grime);
  // A hexagon as tall as the pipe's bounds (a corner each side), or a round flange.
  const rf = hexF ? Math.min(X, R / Math.sin(Math.PI / 3)) : R;
  const sides = hexF ? 6 : S;
  cyl(m, 2, 0, yc, -Z + lf, Z - lf, rp, S, body);
  cyl(m, 2, 0, yc, -Z, Z, rb, S, bore, { inside: true });
  for (const s of [-1, 1]) {
    const [z0, z1] = s > 0 ? [Z - lf, Z] : [-Z, -Z + lf];
    cyl(m, 2, 0, yc, z0, z1, rf, sides, flange);
    polyFace(m, yc, s * Z, rb, rf, S, sides, s, flange);
    polyFace(m, yc, s * (Z - lf), rp, rf, S, sides, -s, flange);
    // Bolt heads on the flange's inner face, between the pipe and the flange's edge.
    const nb = Math.max(3, g.bolts ?? 6);
    for (let k = 0; k < nb; k++) {
      const a = ((k + 0.5) / nb) * Math.PI * 2;
      const [bx, by] = [Math.cos(a) * (rp + 0.024), yc + Math.sin(a) * (rp + 0.024)];
      box(m, [bx - 0.022, by - 0.022, s > 0 ? Z - lf - 0.03 : -Z + lf], [bx + 0.022, by + 0.022, s > 0 ? Z - lf : -Z + lf + 0.03], steel, [s > 0 ? 'pz' : 'nz']);
    }
  }
  // Hoops round the pipe, a painted band round its middle.
  const nh = Math.max(0, Math.min(3, g.hoops ?? 2));
  const hw = 0.04;
  for (let k = 0; k < nh; k++) {
    const z = nh === 1 ? 0 : lerp(-Z * 0.52, Z * 0.52, k / (nh - 1));
    cyl(m, 2, 0, yc, z - hw, z + hw, rp + 0.035, S, flange);
    for (const e of [-1, 1]) annulus(m, 2, 0, yc, z + e * hw, rp, rp + 0.035, S, e, flange);
  }
  const bw = Math.max(0, Math.min(0.5, g.band ?? 0));
  if (bw > 0) {
    // Between the hoops: with two hoops or none the middle is clear; with one or three the band sits beside it.
    const zb = nh % 2 ? Z * 0.26 : 0;
    cyl(m, 2, 0, yc, zb - bw / 2, zb + bw / 2, rp + 0.004, S, round(hex(look.band ?? '#c9a227'), grime * 0.5));
  }
  // The coolant line along each side, out to the bounds, in three clamps.
  for (const s of [-1, 1]) {
    cyl(m, 2, s * (X - rl), yc, -Z + 0.004, Z - 0.004, rl, 8, line, { caps: '01' }); // (Its ends lie behind the flanges' faces.)
    for (const t of [-0.62, 0, 0.62]) {
      const z = t * Z + (nh % 2 && t === 0 ? 0.14 : 0);
      box(m, [s > 0 ? rp - 0.02 : -X + 0.012, yc - 0.075, z - 0.035], [s > 0 ? X - 0.012 : -rp + 0.02, yc + 0.075, z + 0.035], tone(scale3(flangeC, 0.8), grime), [s > 0 ? 'nx' : 'px']);
    }
  }
  // The service panel: a dark plate on the top with a bright handle (paint).
  if ((g.panel ?? 1) > 0) {
    const zp = nh % 2 ? -Z * 0.26 : 0;
    const y = yc + Math.sqrt(rp * rp - 0.2 * 0.2) + 0.012;
    solid(m, [-0.2, y - 0.03, zp - 0.24, 0.2, y, zp + 0.24], tone(hex(look.panel ?? DARK), 0, 1.25), ['ny']);
    onY(m, -0.03, zp - 0.1, 0.03, zp + 0.1, y, scale3(hex(look.bolt ?? '#8b9094'), 0.9));
  }
  return m;
}
