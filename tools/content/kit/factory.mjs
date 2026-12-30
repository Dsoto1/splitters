// The belt conveyor of the factory floor (kit-prop family of part 8; docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6): `conveyor`, side frames on legs over a
// panelled base, a dark belt round its end drums, low guide rails, sometimes cartons riding it. It fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2],
// and collides as its box. (The big crates are in kit/casework.mjs, the signs in kit/signs.mjs.)

import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, box, clamp01, groundShade, hex, mix3, quadN, scale3, standIn } from './geom.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

// ---------------------------------------------------------------- the belt conveyor

/** A band of a cylinder along z through (`cx`, `cy`), radius `rad`, from angle `a0` to `a1` in `seg` flat sides, facing out. */
function arcZ(m, cx, cy, rad, z0, z1, a0, a1, seg, colour) {
  for (let k = 0; k < seg; k++) {
    const t0 = lerp(a0, a1, k / seg);
    const t1 = lerp(a0, a1, (k + 1) / seg);
    const mid = (t0 + t1) / 2;
    const p0 = [cx + Math.cos(t0) * rad, cy + Math.sin(t0) * rad];
    const p1 = [cx + Math.cos(t1) * rad, cy + Math.sin(t1) * rad];
    quadN(m, [p0[0], p0[1], z0], [p0[0], p0[1], z1], [p1[0], p1[1], z1], [p1[0], p1[1], z0], [Math.cos(mid), Math.sin(mid), 0], colour);
  }
}

/** An upright box turned by `yaw` about its centre (`cx`, `cz`): its four sides and its top. */
function turnedBox(m, cx, cz, hx, hz, y0, y1, yaw, colour) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (u, v, y) => [cx + u * c - v * s, y, cz + u * s + v * c];
  const ring = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  for (let k = 0; k < 4; k++) {
    const [u0, v0] = ring[k];
    const [u1, v1] = ring[(k + 1) % 4];
    const mid = at((u0 + u1) / 2, (v0 + v1) / 2, 0);
    quadN(m, at(u0, v0, y0), at(u1, v1, y0), at(u1, v1, y1), at(u0, v0, y1), [mid[0] - cx, 0, mid[2] - cz], colour);
  }
  quadN(m, at(-hx, -hz, y1), at(hx, -hz, y1), at(hx, hz, y1), at(-hx, hz, y1), [0, 1, 0], colour);
}

/**
 * A belt conveyor section, the belt running along x. Settings `g`: `belt` (the belt's height, m), `drum` (the end
 * drums' radius), `frame` (the side frames' width), `legs` (pairs of legs), `guides` ('both' or 'back': the low guide
 * rails), `cartons` (how many ride the belt), `idlers` (spacing of the roller bearings along the frames). `look`:
 * `paint` (the frames), `leg`, `skirt` (the base's panels), `belt`, `guide`, `box` (the control box), `carton` (hex),
 * `scuff` (0–1: how worn the belt's middle is), `rust` (0–1), `grime`.
 */
export function conveyorMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const paint = hex(look.paint);
  const beltC = hex(look.belt ?? '#1c1d20');
  if (level >= 2) return standIn(size, scale3(beltC, 1.3), scale3(paint, 0.8));
  const r = rng(seed);
  const m = new Mesh();
  const fine = level === 0;
  const grime = look.grime ?? 0.3;
  const rust = look.rust ?? 0;
  const rustC = hex('#6b3d22');
  const blot = noise3(seed);
  // Paint: darker towards the floor and on the sides, rust where the seeded noise puts it.
  const painted = (c, k = 1) => {
    const b0 = scale3(c, k * (1 + r.jitter(0.025)));
    return (p, n) => {
      const q = rust > 0 ? mix3(b0, rustC, rust * clamp01(blot(p[0] * 1.7, p[1] * 4.3, p[2] * 1.7) * 1.4 + 0.1)) : b0;
      return scale3(q, groundShade(p[1], 0.3, 1 - grime * 0.5) * (n[1] > 0.5 ? 1.08 : n[1] < -0.5 ? 0.6 : Math.abs(n[0]) > 0.5 ? 0.85 : 1));
    };
  };
  const by = g.belt ?? 0.78;
  const rd = g.drum ?? 0.09;
  const fw = g.frame ?? 0.08;
  const zf = d / 2 - 0.03;
  const zi = zf - fw;
  const zs = zf - 0.04;
  const yb = by - rd * 2;
  const y0 = yb - 0.04;
  const y1 = by + 0.05;
  const xe = w / 2 - rd;
  const legC = hex(look.leg ?? look.paint);
  const skirtC = hex(look.skirt ?? '#3a3d42');
  const guideC = hex(look.guide ?? '#8b8d8f');

  // The base: panels between the legs, set back behind them.
  const panels = fine ? Math.max(2, (g.legs ?? 3) + 1) : 1;
  box(m, [-xe, 0.06, -zs], [xe, yb, zs], painted(skirtC, 0.85), ['ny', 'py']);
  if (fine) {
    for (const s of [-1, 1])
      for (let i = 0; i < panels; i++) {
        const xa = lerp(-xe, xe, i / panels) + 0.05;
        const xb2 = lerp(-xe, xe, (i + 1) / panels) - 0.05;
        box(m, [xa, 0.1, s > 0 ? zs : -zs - 0.008], [xb2, yb - 0.08, s > 0 ? zs + 0.008 : -zs], painted(skirtC, 1 + r.jitter(0.05)), [s > 0 ? 'nz' : 'pz']);
      }
  }
  // The side frames, the full length.
  for (const s of [-1, 1]) box(m, [-w / 2, y0, s > 0 ? zi : -zf], [w / 2, y1, s > 0 ? zf : -zi], painted(paint), ['ny']);
  // The belt: its top in three strips (the middle one scuffed), round the end drums.
  const scuff = look.scuff ?? 0;
  const beltAt = (k) => {
    const c = scale3(beltC, k);
    return (p, n) => scale3(c, n[1] > 0.5 ? 1 : 0.55 + 0.45 * clamp01(n[1] + 0.6));
  };
  const strips = fine ? [[-zi, -zi * 0.55, 1], [-zi * 0.55, zi * 0.55, 1 + scuff * 0.9], [zi * 0.55, zi, 1]] : [[-zi, zi, 1 + scuff * 0.5]];
  for (const [za, zb2, k] of strips) quadN(m, [-xe, by, za], [xe, by, za], [xe, by, zb2], [-xe, by, zb2], [0, 1, 0], beltAt(k));
  const seg = fine ? 6 : 2;
  arcZ(m, xe, by - rd, rd, -zi, zi, -Math.PI / 2, Math.PI / 2, seg, beltAt(1));
  arcZ(m, -xe, by - rd, rd, -zi, zi, Math.PI / 2, Math.PI * 1.5, seg, beltAt(1));
  if (fine) {
    // Belt lacing: a joint across it, a little off the middle.
    const xj = lerp(-xe, xe, 0.3 + r.next() * 0.4);
    quadN(m, [xj - 0.02, by + 0.002, -zi], [xj + 0.02, by + 0.002, -zi], [xj + 0.02, by + 0.002, zi], [xj - 0.02, by + 0.002, zi], [0, 1, 0], scale3(beltC, 2.2));
  }
  // Legs under the frames, on foot plates that reach the edge.
  const legs = Math.max(2, g.legs ?? 3);
  const lw = 0.05;
  for (let i = 0; i < legs; i++) {
    const x = lerp(-w / 2 + 0.3, w / 2 - 0.3, i / (legs - 1));
    for (const s of [-1, 1]) {
      const za = s > 0 ? zf - lw * 2 : -zf;
      const zb2 = s > 0 ? zf : -zf + lw * 2;
      box(m, [x - lw, fine ? 0.012 : 0, za], [x + lw, y0, zb2], painted(legC, 0.9), ['ny', 'py', s > 0 ? 'nz' : 'pz']);
      if (fine) box(m, [x - lw * 1.9, 0, s > 0 ? zf - lw * 2.6 : -d / 2], [x + lw * 1.9, 0.012, s > 0 ? d / 2 : -zf + lw * 2.6], painted(legC, 0.7), ['ny']);
    }
  }
  // Guide rails over the frames: posts and a rail, its top the piece's top.
  const sides = (g.guides ?? 'both') === 'back' ? [-1] : [-1, 1];
  const gz = zf - fw / 2;
  const gt = 0.02;
  for (const s of sides) {
    const gc = painted(guideC);
    box(m, [-w / 2 + 0.08, h - 0.04, s * gz - gt], [w / 2 - 0.08, h, s * gz + gt], gc, fine ? [] : ['ny', 'px', 'nx']);
    const posts = Math.max(2, Math.round((w - 0.4) / (g.posts ?? 0.8)) + 1);
    for (let i = 0; i < posts; i++) {
      const x = lerp(-w / 2 + 0.2, w / 2 - 0.2, i / (posts - 1));
      if (fine) box(m, [x - 0.015, y1, s * gz - 0.015], [x + 0.015, h - 0.04, s * gz + 0.015], gc, ['ny', 'py']);
      else for (const f of [-1, 1]) quadN(m, [x - 0.015, y1, s * gz + f * 0.015], [x + 0.015, y1, s * gz + f * 0.015], [x + 0.015, h - 0.04, s * gz + f * 0.015], [x - 0.015, h - 0.04, s * gz + f * 0.015], [0, 0, f], gc);
    }
  }
  // The control box on the front, by the drive end; a stop button on it (paint, not a lamp).
  const boxC = hex(look.box ?? '#c9a227');
  const xc = xe - 0.75;
  box(m, [xc, 0.2, zs], [xc + 0.4, yb - 0.06, d / 2 - 0.008], painted(boxC), ['nz', ...(fine ? [] : ['ny'])]);
  if (fine) {
    box(m, [xc + 0.15, 0.34, d / 2 - 0.008], [xc + 0.25, 0.44, d / 2], scale3(hex('#8f2a22'), 1), ['nz']);
    // Roller bearings along the frames, and the drums' bearing housings at the ends, which reach the edge.
    const n = Math.max(2, Math.round((xe * 2 - 0.5) / (g.idlers ?? 0.42)));
    const steel = painted(hex('#8b8d8f'), 0.8);
    for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const x = lerp(-xe + 0.25, xe - 0.25, i / (n - 1));
        box(m, [x - 0.028, by - 0.085, s > 0 ? zf : -zf - 0.014], [x + 0.028, by - 0.03, s > 0 ? zf + 0.014 : -zf], steel, [s > 0 ? 'nz' : 'pz']);
      }
      for (const e of [-1, 1]) box(m, [e * xe - 0.07, by - rd - 0.07, s > 0 ? zf : -d / 2], [e * xe + 0.07, by - rd + 0.07, s > 0 ? d / 2 : -zf], painted(legC, 0.75), [s > 0 ? 'nz' : 'pz']);
    }
  }
  // Cartons riding the belt, each inside the guides and under the piece's top.
  const cartons = g.cartons ?? 0;
  if (cartons > 0) {
    const cr = rng(seed + 31);
    const cc = hex(look.carton ?? '#b08a5e');
    for (let i = 0; i < cartons; i++) {
      const hx = cr.range(0.2, 0.32);
      const hz = cr.range(0.16, 0.26);
      const reach = Math.hypot(hx, hz);
      const x = lerp(-xe + reach + 0.1, xe - reach - 0.1, (i + 0.5 + cr.jitter(0.15)) / cartons);
      const z = cr.jitter(Math.max(0, gz - gt - reach - 0.05));
      const top = Math.min(h - 0.006, by + cr.range(0.13, 0.21));
      const tone = scale3(cc, 1 + cr.jitter(0.12));
      const yaw = cr.jitter(0.5);
      turnedBox(m, x, z, hx, hz, by, top, yaw, (p, n) => scale3(tone, n[1] > 0.5 ? 1.08 : 0.8 + 0.12 * Math.abs(n[2])));
      // A strip of tape over the top.
      if (fine) turnedBox(m, x, z, hx + 0.001, hz * 0.14, top - 0.03, top + 0.002, yaw, scale3(cc, 0.62));
    }
  }
  return m;
}
