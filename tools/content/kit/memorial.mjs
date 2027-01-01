// A school's memorial (kit-prop type `campus`; docs/coordination/2026-12-29-heritage-court.md): a ceremonial field gun, a
// bronze barrel on a timber carriage with a long trail and two tall spoked wheels, and the low stone pad with posts and
// chains it stands on. Nobody fires it: it stands still. No marks, no text.
//
// Game space, metres: the gun's muzzle looks towards +z, its trail lies on the ground at -z.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { Mesh, bar, box, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { prism } from './depot.mjs';
import { turned } from './train.mjs';
import { along, fill, tube } from './vessel.mjs';

const lerp = (a, b, t) => a + (b - a) * t;

/** What `draw` puts on `m`, moved afterwards: `to(p)` for its points, `turn(n)` for its normals. */
function moved(m, draw, to, turn) {
  const from = m.vertexCount * 3;
  draw();
  for (let i = from; i < m.P.length; i += 3) for (const [q, f] of [[m.P, to], [m.N, turn]]) f([q[i], q[i + 1], q[i + 2]]).forEach((x, k) => { q[i + k] = x; });
}

/**
 * The gun. `g`: `wheel` [axle height = radius, z, the tyre's middle from the piece's middle, half its width], `spokes`,
 * `barrel` [height and z of its trunnions, rise per metre], `boxes`. `look`: `bronze`, `patina`, `green` (how much of the
 * patina), `wood`, `dark`, `iron`, `rust`.
 */
export function fieldGunMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const near = level === 0;
  // (The wood's grain is not for the bronze and the iron: their corners all read one point of the detail picture.)
  const bald = (c) => Object.assign(c, { bald: true });
  m.vertex = (p, n, uv, col, w) => { const v = Mesh.prototype.vertex.call(m, p, n, uv, col, w); if (col.bald) (m.laid ??= new Map()).set(v, [0.5, 0.5]); return v; };
  const [bronze, patina, wood, dark, iron] = ['bronze', 'patina', 'wood', 'dark', 'iron'].map((k) => hex(look[k]));
  const [n1, n2] = [noise3(seed + 3), noise3(seed + 23)];
  const timber = (t, k = 1) => (p) => scale3(mix3(wood, dark, clamp01(t + 0.3 * n1(p[0] * 8, p[1] * 8, p[2] * 5))), k * groundShade(p[1], 0.3, 0.72));
  const metal = (k = 1) => (p) => bald(scale3(mix3(iron, [0.17, 0.065, 0.025], clamp01(look.rust * (0.5 + 0.9 * n2(p[0] * 9, p[1] * 9, p[2] * 9)))), k * groundShade(p[1], 0.25, 0.75)));
  // (Green where the rain stands and runs: on top, and in streaks.)
  const cast = (k = 1) => (p, n) => bald(scale3(mix3(bronze, patina, clamp01(look.green * (0.35 + 0.35 * n[1] + 1.1 * n2(p[0] * 7, p[1] * 5, p[2] * 3)))), k * (0.88 + 0.12 * n[1])));

  // The barrel, turned about its own axis and then tilted. Every ring of it stands on one outline.
  const [ty, tz, rise] = g.barrel;
  const [c, s] = [1 / Math.hypot(1, rise), rise / Math.hypot(1, rise)];
  const lift = ([x, y, z]) => [x, ty + y * c + z * s, tz + z * c - y * s];
  const tilt = ([x, y, z]) => [x, y * c + z * s, z * c - y * s];
  const [zb, zm] = [-0.8, size[2] / 2 - tz + 0.005];
  const lines = [
    [[0, zb], [0.03, zb + 0.008], [0.042, zb + 0.04], [0.03, zb + 0.072], [0.026, zb + 0.09], [0.1, zb + 0.13], [0.137, zb + 0.15], [0.137, zb + 0.19], [0.124, zb + 0.2], [0.118, -0.14], [0.127, -0.13], [0.127, -0.095], [0.114, -0.085], [0.106, 0.3], [0.114, 0.31], [0.114, 0.34], [0.099, 0.35], [0.079, zm - 0.16], [0.09, zm - 0.15], [0.09, zm - 0.125], [0.08, zm - 0.115], [0.104, zm - 0.03], [0.104, zm], [0.056, zm], [0.052, zm - 0.09], [0, zm - 0.09]],
    [[0, zb], [0.04, zb + 0.04], [0.03, zb + 0.09], [0.137, zb + 0.15], [0.12, zb + 0.2], [0.108, 0.3], [0.08, zm - 0.12], [0.104, zm - 0.02], [0.104, zm], [0.055, zm], [0, zm - 0.05]],
    [[0, zb + 0.05], [0.13, zb + 0.15], [0.085, zm - 0.12], [0.1, zm], [0, zm]],
  ];
  const line = lines[level];
  const sides = [14, 8, 6][level];
  moved(m, () => turned(m, 'z', [0, 0, 0], line, sides, (p, n, row) => (level < 2 && row >= line.length - 2 ? scale3(dark, 0.12) : level === 2 && row === line.length - 2 ? scale3(bronze, 0.4) : cast(near && [6, 7, 10, 11, 14, 15, 18, 19, 22].includes(row) ? 1.12 : 1)(p, n))), lift, tilt);

  // The cheeks carry it on its trunnions; between them the trail starts and runs back to the ground.
  const D = size[2] / 2;
  const [cy, cz, xw, tyre] = g.wheel;
  const cheek = [[tz + 0.3, 0.6], [tz + 0.24, 0.78], [tz + 0.09, ty + 0.012], [tz - 0.12, ty + 0.012], [tz - 0.62, 0.66], [tz - 0.62, 0.42], [tz + 0.2, 0.44]];
  if (level < 2) for (const k of [-1, 1]) along(m, [0, 0, 1], () => prism(m, 0, cheek, Math.min(k * 0.142, k * 0.212), Math.max(k * 0.142, k * 0.212), timber(0.3)));
  else prism(m, 0, cheek, -0.21, 0.21, timber(0.35));
  const trail = [[tz + 0.08, 0.6], [-D + 0.09, 0.19], [-D + 0.004, 0.14], [-D + 0.004, 0.03], [-D + 0.05, 0], [-D + 0.24, 0], [tz + 0.08, 0.42]];
  const topAt = (z) => lerp(0.19, 0.6, (z + D - 0.09) / (tz + D - 0.01));
  const lowAt = (z) => lerp(0, 0.42, (z + D - 0.24) / (tz + D - 0.16));
  along(m, [0, 0, 1], () => prism(m, 0, trail, -0.1, 0.1, timber(0.45)));
  if (near) {
    // Its iron: two bands, the shoe, the ring one hitches it by, two handles, the caps over the trunnions, the screw under the breech.
    for (const z of [-0.62, -0.95]) prism(m, 0, [[z - 0.03, lowAt(z - 0.03) - 0.008], [z + 0.03, lowAt(z + 0.03) - 0.008], [z + 0.03, topAt(z + 0.03) + 0.008], [z - 0.03, topAt(z - 0.03) + 0.008]], -0.108, 0.108, metal(1));
    for (const k of [-1, 1]) {
      tube(m, [[0.1, 0.0, -0.86], [0.15, 0.0, -0.85], [0.15, 0.0, -0.71], [0.1, 0.0, -0.7]].map(([x, , z]) => [k * x, (topAt(z) + lowAt(z)) / 2, z]), 0.012, 5, metal(1.05));
      turned(m, 'x', [0, ty + 0.002, tz], k > 0 ? [[0.056, 0.1], [0.056, 0.232], [0, 0.232]] : [[0, -0.232], [0.056, -0.232], [0.056, -0.1]], 10, (p, n) => cast(1)(p, n));
      prism(m, 0, [[tz - 0.105, ty + 0.013], [tz + 0.075, ty + 0.013], [tz + 0.05, ty + 0.066], [tz - 0.05, ty + 0.066]], k > 0 ? 0.148 : -0.206, k > 0 ? 0.206 : -0.148, metal(1));
      for (const [z, y] of [[tz + 0.18, 0.6], [tz - 0.24, 0.6], [tz - 0.5, 0.54]]) turned(m, 'x', [0, y, z], k > 0 ? [[0.026, 0.2], [0.02, 0.222], [0, 0.222]] : [[0, -0.222], [0.02, -0.222], [0.026, -0.2]], 6, metal(1.1));
    }
    turned(m, 'y', [0, 0, tz - 0.5], [[0.022, 0.5], [0.022, 0.72]], 6, metal(1.05));
    box(m, [-0.145, 0.56, tz - 0.55], [0.145, 0.625, tz - 0.45], timber(0.5), ['nx', 'px']);
    turned(m, 'y', [0, 0, -D + 0.17], [[0.055, 0.14], [0.055, 0.235], [0.03, 0.235], [0.03, 0.14]], 8, metal(1));
  }
  if (level < 2) box(m, [-0.107, 0.004, -D], [0.107, 0.118, -D + 0.075], metal(0.95));

  // The axle under it, and a flat chest on either side of the barrel.
  box(m, [-xw + 0.03, cy - 0.075, cz - 0.07], [xw - 0.03, cy + 0.065, cz + 0.07], timber(0.55), ['nx', 'px']);
  const chest = [0.236, 0.585, 0.4, 0.87, cz - 0.34, cz + 0.34];
  for (const k of [-1, 1]) {
    const X = (a, b) => [Math.min(k * a, k * b), Math.max(k * a, k * b)];
    const [x0, x1] = X(chest[0], chest[1]);
    along(m, [1, 0, 0], () => box(m, [x0, chest[2], chest[4]], [x1, chest[3] - 0.03, chest[5]], timber(0.25), near ? ['py'] : ['py', 'ny']));
    along(m, [1, 0, 0], () => box(m, [x0 - 0.008, chest[3] - 0.03, chest[4] - 0.012], [x1 + 0.008, chest[3], chest[5] + 0.012], timber(0.12, 1.06), near ? [] : ['ny']));
    if (near) for (const q of [0.31, 0.48]) {
      const [a, b] = X(q - 0.018, q + 0.018);
      box(m, [a, chest[2] + 0.004, chest[4] - 0.018], [b, chest[3] + 0.007, chest[5] + 0.018], metal(1), ['ny']);
    }
  }

  // A wheel: the tyre, the felloe inside it, spokes that lean out from it to the nave. The other one is it turned half round.
  const ri = cy - 0.11;
  const seg = [20, 12, 8][level];
  const [a0, a1] = [xw - tyre, xw + tyre];
  const wheel = () => {
    const rim = level < 2 ? [[cy, a0], [cy, a1], [cy - 0.022, a1], [ri, a1], [ri, a0], [cy - 0.022, a0], [cy, a0]] : [[cy, a0], [cy, a1], [ri - 0.01, a1], [ri - 0.01, a0], [cy, a0]];
    turned(m, 'x', [0, cy, cz], rim, seg, (p, n, row) => (row === 0 || (level < 2 && (row === 1 || row === 5)) ? metal(row ? 1.1 : 0.9)(p) : timber(0.3, row === (level < 2 ? 3 : 2) ? 0.65 : 1)(p)), { phase: Math.PI / seg });
    const nave = near ? [[0, a0 - 0.03], [0.065, a0 - 0.03], [0.088, xw - 0.03], [0.088, xw + 0.045], [0.06, a1 + 0.03], [0.05, size[0] / 2], [0, size[0] / 2]] : [[0.08, a0], [0.06, size[0] / 2], [0, size[0] / 2]];
    turned(m, 'x', [0, cy, cz], nave, near ? 10 : 6, (p, n, row) => (near && row !== 2 ? metal(row > 4 ? 0.8 : 1)(p) : timber(0.5)(p)));
    const count = level < 2 ? g.spokes : g.spokes / 2;
    for (let k = 0; k < count; k++) {
      const a = ((k + 0.5) / count) * Math.PI * 2;
      const at = (r, x) => [x, cy + Math.cos(a) * r, cz + Math.sin(a) * r];
      if (level === 2) { const side = [0, -Math.sin(a) * 0.03, Math.cos(a) * 0.03]; const q = [at(0.05, xw), at(ri, xw)]; for (const f of [-1, 1]) quadN(m, ...[[q[0], -1], [q[0], 1], [q[1], 1], [q[1], -1]].map(([p, u]) => p.map((v, i) => v + side[i] * u)), [f, 0, 0], timber(0.35)); continue; }
      tube(m, [at(0.07, xw + 0.014), at(ri + 0.005, xw)], [[0.024, 0.042], [0.018, 0.033]].map((q) => q.map((v) => v * (near ? 1 : 1.12))), near ? 4 : 3, timber(0.2 + 0.25 * ((k * 5) % 3) / 2, 0.95), { up: [1, 0, 0], phase: Math.PI / 4 });
    }
  };
  wheel();
  moved(m, wheel, ([x, y, z]) => [-x, y, 2 * cz - z], ([x, y, z]) => [-x, y, -z]);
  if (level) apart(m, layerStep(size, level));
  delete m.vertex;
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/**
 * The pad: a kerb of dressed stones round six flags, an iron post with a ball on its cap at every corner and one black
 * chain a side, hung between them. `size` goes to the balls' tops. `g`: `slab` (its height), `kerb` (its width), `post`
 * (radius), `inset` (a post's middle from the edge), `sag`, `boxes` (the slab alone: posts and chains stop nobody, as the
 * walk's edging). `look`: `stone`, `iron`, `jitter`.
 */
export function chainPadMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const m = new Mesh();
  const r = rng(seed);
  const near = level === 0;
  const [stone, iron] = [look.stone, look.iron].map(hex);
  const n1 = noise3(seed + 3);
  const top = g.slab;
  const [W, D] = [w / 2, d / 2];
  const tone = (k) => (p) => scale3(stone, k * (0.93 + 0.12 * n1(p[0] * 2.3, p[1] * 6, p[2] * 2.3)) * (p[1] < 0.03 ? 0.72 : 1));
  const black = (k = 1) => (p, n) => scale3(iron, k * (0.85 + 0.3 * n[1]));
  const [kx, kz] = [W - g.kerb, D - g.kerb];
  if (near) {
    // Every stone has a softened edge, and there is dark mortar between them.
    const e = 0.014;
    const gap = 0.005;
    const put = (x0, x1, z0, z1, y, open) => {
      const c = tone(1 + r.range(-1, 1) * look.jitter);
      const [a0, a1, b0, b1] = [x0 + (open.nx ? 0 : gap), x1 - (open.px ? 0 : gap), z0 + (open.nz ? 0 : gap), z1 - (open.pz ? 0 : gap)];
      const [lo, hi] = [[[a0, b0], [a1, b0], [a1, b1], [a0, b1]], [[a0 + e, b0 + e], [a1 - e, b0 + e], [a1 - e, b1 - e], [a0 + e, b1 - e]]];
      quadN(m, ...hi.map(([x, z]) => [x, y, z]), [0, 1, 0], c);
      ['nz', 'px', 'pz', 'nx'].forEach((side, k) => {
        const q = (k + 1) % 4;
        const n = { nz: [0, 0, -1], px: [1, 0, 0], pz: [0, 0, 1], nx: [-1, 0, 0] }[side];
        quadN(m, [lo[k][0], y - e, lo[k][1]], [lo[q][0], y - e, lo[q][1]], [hi[q][0], y, hi[q][1]], [hi[k][0], y, hi[k][1]], [n[0], 1, n[2]], c);
        quadN(m, [lo[k][0], open[side] ? 0 : y - 0.03, lo[k][1]], [lo[q][0], open[side] ? 0 : y - 0.03, lo[q][1]], [lo[q][0], y - e, lo[q][1]], [lo[k][0], y - e, lo[k][1]], n, c);
      });
    };
    quadN(m, [-W + 0.02, top - 0.026, -D + 0.02], [W - 0.02, top - 0.026, -D + 0.02], [W - 0.02, top - 0.026, D - 0.02], [-W + 0.02, top - 0.026, D - 0.02], [0, 1, 0], scale3(stone, 0.4));
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) { const [a, b] = [lerp(-W, W, k / 3), lerp(-W, W, (k + 1) / 3)]; put(a, b, s < 0 ? -D : kz, s < 0 ? -kz : D, top, { nz: s < 0, pz: s > 0, nx: k === 0, px: k === 2 }); }
      for (let k = 0; k < 3; k++) { const [a, b] = [lerp(-kz, kz, k / 3), lerp(-kz, kz, (k + 1) / 3)]; put(s < 0 ? -W : kx, s < 0 ? -kx : W, a, b, top, { nx: s < 0, px: s > 0 }); }
    }
    for (const i of [0, 1]) for (let k = 0; k < 3; k++) put(lerp(-kx, kx, i / 2), lerp(-kx, kx, (i + 1) / 2), lerp(-kz, kz, k / 3), lerp(-kz, kz, (k + 1) / 3), top - 0.008, {});
  } else {
    // (Side by side in one plane, so nothing lies on anything.)
    box(m, [-W, 0, -D], [W, top, D], tone(1), ['ny', 'py']);
    const flat = (x0, x1, z0, z1, k) => quadN(m, [x0, top, z0], [x1, top, z0], [x1, top, z1], [x0, top, z1], [0, 1, 0], tone(k));
    for (const s of [-1, 1]) { flat(-W, W, s < 0 ? -D : kz, s < 0 ? -kz : D, 1.04); flat(s < 0 ? -W : kx, s < 0 ? -kx : W, -kz, kz, 1.04); }
    flat(-kx, kx, -kz, kz, 0.92);
  }
  // The posts: a foot, a collar the chains hang from, a ball.
  const [px, pz] = [W - g.inset, D - g.inset];
  const ball = 0.052;
  const q = g.post;
  const hang = h - 2 * ball - 0.045;
  const outline = near
    ? [[q * 1.75, top - 0.012], [q * 1.75, top + 0.025], [q, top + 0.05], [q * 0.88, hang - 0.03], [q * 1.3, hang - 0.02], [q * 1.3, hang + 0.02], [q * 0.8, hang + 0.035], [0.026, h - 2 * ball - 0.004], ...[[0.866, -0.5], [1, 0], [0.866, 0.5], [0.5, 0.866], [0, 1]].map(([a, b]) => [a * ball, h - ball + b * ball])]
    : level === 1 ? [[q * 1.2, top - 0.004], [q * 0.95, hang], [0.03, h - 2 * ball], [ball, h - ball], [0, h]] : [[q * 1.1, top - 0.004], [q * 1.1, h - 0.02], [0, h]];
  for (const x of [-px, px]) for (const z of [-pz, pz]) turned(m, 'y', [x, 0, z], outline, [10, 6, 4][level], black(1));
  // The chains: near, links laid flat and on edge by turns; then a black rope; from afar a strip seen from both sides.
  for (const [ax, L, off] of [[0, px, pz], [2, pz, px]]) for (const s of [-1, 1]) {
    const from = -L + q * (near ? 1.2 : 0.7);
    const at = (u) => { const t = lerp(from, -from, u); const y = hang - g.sag * 4 * u * (1 - u); return ax === 0 ? [t, y, s * off] : [s * off, y, t]; };
    if (near) {
      const links = Math.round((-2 * from) / 0.1);
      for (let k = 0; k < links; k++) {
        const [a, b] = [at(Math.max(0, (k - 0.14) / links)), at(Math.min(1, (k + 1.14) / links))];
        // (A link is broad in its middle and thin where it goes through the next.)
        const wide = (q) => (k % 2 ? [q, 0.009] : [0.009, q]);
        tube(m, [a, [0, 1, 2].map((i) => (a[i] + b[i]) / 2), b], [wide(0.008), wide(0.025), wide(0.008)], 4, black(k % 2 ? 1.2 : 0.9), { phase: 0 });
      }
    } else {
      const n = level === 1 ? 6 : 3;
      for (let k = 0; k < n; k++) {
        const [a, b] = [at(k / n), at((k + 1) / n)];
        if (level === 1) bar(m, a, b, 0.032, black(1));
        else for (const f of [-1, 1]) quadN(m, ...[[a, -1], [b, -1], [b, 1], [a, 1]].map(([p, u]) => [p[0], p[1] + u * 0.02, p[2]]), ax === 0 ? [0, 0, f] : [f, 0, 0], black(1));
      }
    }
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}
