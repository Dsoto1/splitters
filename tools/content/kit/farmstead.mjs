// A farm's hay cart and its water wheel (kit-prop type `camp`, docs/CONTENT_PIPELINE.md, "Kit props"; docs/coordination/2026-12-29-ruins-3.md). The cart
// goes on the hand cart's wheels (camp.mjs). Each has the size and the collision boxes of the old piece it can stand in for. Nothing moves.
import { rng } from '../env/rng.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, bar, bare, box, clamp01, groundShade, hex, mix3, quadN, scale3, triN } from './geom.mjs';
import { along, fan, fill, sheet, skin, tube } from './vessel.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { farmWheel } from './camp.mjs';
import { turned } from './train.mjs';
import { prism } from './depot.mjs';

const TAU = Math.PI * 2;

/** Wood, iron and what they share: `timber(tone, k)`, `metal(k)`, seeded. */
function stuffs(seed, look, reach = 0.35) {
  const [wood, dark, iron] = [look.wood, look.dark, look.iron].map(hex);
  const [n1, n2] = [noise3(seed + 3), noise3(seed + 23)];
  const moss = look.moss ? hex(look.moss) : null;
  return {
    r: rng(seed),
    timber: (t, k = 1) => (p) => {
      const c = mix3(wood, dark, clamp01(t + 0.3 * n1(p[0] * 8, p[1] * 8, p[2] * 5)));
      return scale3(moss ? mix3(c, moss, clamp01((n2(p[0] * 3, p[1] * 3, p[2] * 3) - 0.1) * 1.6) * 0.75) : c, k * groundShade(p[1], reach, 0.72));
    },
    metal: (k = 1) => (p) => scale3(mix3(iron, [0.17, 0.065, 0.025], clamp01(look.rust * (0.55 + 0.9 * n2(p[0] * 9, p[1] * 9, p[2] * 9)))), k * groundShade(p[1], reach, 0.72)),
  };
}

/** A round heap of hay on a bed at height `y`: `[x, z, r, its middle's height]`, its skin uneven (inwards only), straws on it near by. */
function heap(m, [x, z, rad, cy], y, look, seed, level, r) {
  const [hay, dark] = [look.hay, look.haydark].map(hex);
  const n = noise3(seed + 7);
  const col = (p) => mix3(hay, dark, clamp01(0.28 + 0.5 * n(p[0] * 9, p[1] * 13, p[2] * 9) + 0.3 * n(p[0] * 2.5, p[1] * 3, p[2] * 2.5)));
  const [seg, rows] = [[14, 5], [8, 3], [6, 2]][level];
  const low = Math.asin((y - cy) / rad);
  // (Below its middle it goes straight down, only a little inwards: hay that has settled.)
  const at = (a, e0, up = 0) => { const e = Math.max(e0, e0 * 0.45); const k = rad * (level === 0 ? 1 - 0.05 * clamp01(0.5 + n(Math.cos(a) * 2.4 + x * 7, e * 3, Math.sin(a) * 2.4 + z * 7)) : 0.98) + up; const sink = e0 < 0 ? cy + Math.sin(e0) * rad : cy + Math.sin(e0) * k; return [x + Math.cos(a) * Math.cos(e) * k, Math.max(y, sink), z + Math.sin(a) * Math.cos(e) * k]; };
  const top = [x, cy + rad, z];
  const P = Array.from({ length: rows }, (_, i) => Array.from({ length: seg }, (_, c) => at((c / seg) * TAU + (i % 2) * 0.2, low + (i / rows) * (Math.PI / 2 - low))));
  bare(m, () => {
    skin(m, P, (p) => scale3(col(p), 0.72 + 0.28 * clamp01((p[1] - y) / 0.3)), { wrap: true });
    // (The crown: a cone, smooth with what is under it.)
    const crown = P[rows - 1];
    for (let c = 0; c < seg; c++) { const [a, b] = [crown[c], crown[(c + 1) % seg]]; triN(m, a, b, top, [(a[0] + b[0]) / 2 - x, rad * 0.9, (a[2] + b[2]) / 2 - z], scale3(col(top), 1.04)); }
    if (level) return;
    // Tufts that hang over one another like thatch, each its own shade.
    for (let i = 0; i < 5; i++) {
      const [e0, e1] = [low + ((i + 1.35) / 5.6) * (1.45 - low), low + ((i - 0.1) / 5.6) * (1.45 - low)];
      const N = [17, 17, 15, 12, 8][i];
      for (let k = 0; k < N; k++) {
        const a = ((k + (i % 2) / 2 + r.jitter(0.18)) / N) * TAU;
        const w = (0.62 / N) * TAU;
        const out = r.range(0.012, 0.03);
        const [p, q, v] = [at(a - w, e0, -0.012), at(a + w, e0, -0.012), at(a + r.jitter(0.09), Math.max(e1 + r.jitter(0.09), low + 0.02), out)];
        const n = [Math.cos(a) * Math.cos(e0), Math.sin(e0) + 0.15, Math.sin(a) * Math.cos(e0)];
        const shade = scale3(mix3(hay, dark, clamp01(r.range(-0.1, 0.75))), r.range(0.85, 1.2));
        triN(m, p, q, v, n, (o) => scale3(shade, o[1] < v[1] + 1e-6 ? 1.12 : 0.8));
      }
    }
    for (let i = 0; i < 46; i++) {
      const [a, e] = [r.range(0, TAU), r.range(Math.max(low, 0) + 0.08, 1.25)];
      const o = at(a, e, 0.012);
      const out = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
      const t = r.range(0, TAU);
      const [u, v] = [[-Math.sin(a), 0, Math.cos(a)], [-Math.cos(a) * Math.sin(e), Math.cos(e), -Math.sin(a) * Math.sin(e)]];
      const d = [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t));
      const f = [0, 1, 2].map((k) => v[k] * Math.cos(t) - u[k] * Math.sin(t));
      const L = r.range(0.05, 0.12);
      // (Each starts in the hay and comes out of it by its tip.)
      const q = (s, w, h) => [0, 1, 2].map((k) => o[k] + d[k] * s + f[k] * w + out[k] * h);
      const c = r.range(0, 1) > 0.4 ? scale3(hay, r.range(1.05, 1.35)) : scale3(dark, 0.85);
      const h = r.range(0.012, 0.035);
      triN(m, q(-L, -0.007, -0.01), q(-L, 0.007, -0.01), q(L, 0, h), out, c);
      triN(m, q(-L, 0.007, -0.01), q(-L, -0.007, -0.01), q(L, 0, h), [-out[0], -out[1], -out[2]], scale3(c, 0.7));
    }
  });
}

/**
 * A two-wheeled hay cart, its shafts towards −z on two legs: a low bed with rails, two hoops over it joined by two long poles, open between them, three heaps
 * of hay. Settings `g`: `bed` [half wide, z0, z1, underside, floor, top of its rim], `under` [half wide, z0, z1, underside], `hoop` { z: [two], out, in, y (where
 * the bows begin), half (half as long as it is thick along z) }, `poles` [x, y, half, z0, z1], `rails` [x, y, half], `shaft` [x, y, half, z], `legs` [x, z, half],
 * `cross` height of the bar between the legs, `wheel` { cy, cz, half, tyre, felloe, spokes, turn, stout }, `heaps` [[x, z, radius, middle's height], …], `boxes`.
 * `look`: `wood`, `dark`, `iron`, `rust` 0–1, `hay`, `haydark`, `paint` (the bed's rim, if it was ever painted).
 */
export function hoopCartMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const c = stuffs(seed, look);
  const { timber, metal, r } = c;
  const near = level === 0;
  const n2 = noise3(seed + 31);
  const paint = look.paint ? hex(look.paint) : null;
  const rim = (t) => (p) => { const w = timber(t)(p); return paint ? mix3(scale3(paint, groundShade(p[1], 0.35, 0.7)), w, clamp01(0.3 + 1.5 * n2(p[0] * 4, p[1] * 7, p[2] * 4))) : w; };
  const [X, z0, z1, y0, floor, top] = g.bed;

  // The frame under the bed, the floor's planks, the rim round it.
  const [ux, uz0, uz1, uy] = g.under;
  if (near) {
    for (const s of [-1, 1]) along(m, [0, 0, 1], () => box(m, [s > 0 ? ux - 0.12 : -ux, uy, uz0], [s > 0 ? ux : 0.12 - ux, y0, uz1], timber(0.5), ['py']));
    for (const [a, b] of [[uz0 + 0.004, uz0 + 0.12], [uz1 - 0.12, uz1 - 0.004], [-0.02, 0.1], [0.66, 0.78]]) along(m, [1, 0, 0], () => box(m, [0.12 - ux, uy + 0.004, a], [ux - 0.12, y0, b], timber(0.6), ['px', 'nx', 'py']));
    quadN(m, [-ux + 0.12, uy + 0.06, uz0 + 0.12], [ux - 0.12, uy + 0.06, uz0 + 0.12], [ux - 0.12, uy + 0.06, uz1 - 0.12], [-ux + 0.12, uy + 0.06, uz1 - 0.12], [0, -1, 0], timber(0.8, 0.55));
  } else box(m, [-ux, uy, uz0], [ux, y0, uz1], timber(0.55), ['py']);
  const t = 0.045;
  if (level === 2) box(m, [-X, y0, z0], [X, top, z1], (p, n) => (n[1] > 0.5 ? timber(0.45, 0.8)(p) : rim(0.35)(p)));
  else {
    quadN(m, [-X, y0, z0], [X, y0, z0], [X, y0, z1], [-X, y0, z1], [0, -1, 0], timber(0.7, 0.5));
    for (const s of [-1, 1]) along(m, [0, 0, 1], () => box(m, [s > 0 ? X - t : -X, y0, z0], [s > 0 ? X : t - X, top, z1], rim(0.3), ['ny']));
    for (const [a, b] of [[z0 + 0.003, z0 + t], [z1 - t, z1 - 0.003]]) along(m, [1, 0, 0], () => box(m, [t - X, y0, a], [X - t, top - 0.004, b], rim(0.45), ['ny', 'px', 'nx']));
    const planks = near ? 6 : 1;
    const W = 2 * (X - t);
    for (let i = 0; i < planks; i++) along(m, [0, 0, 1], () => { const [a, b] = [i, i + 1].map((k) => t - X + (W * k) / planks); quadN(m, [a, floor, z0 + t], [b - (near ? 0.012 : 0), floor, z0 + t], [b - (near ? 0.012 : 0), floor, z1 - t], [a, floor, z1 - t], [0, 1, 0], timber(near ? r.range(0.1, 0.6) : 0.4)); });
    if (near) quadN(m, [t - X, floor - 0.012, z0 + t], [X - t, floor - 0.012, z0 + t], [X - t, floor - 0.012, z1 - t], [t - X, floor - 0.012, z1 - t], [0, 1, 0], scale3(hex(look.dark), 0.25)); // (the dark between two planks)
  }

  // The two hoops: posts at the bed's corners, a bow over them.
  const H = g.hoop;
  const steps = [12, 6, 4][level];
  const bow = (rad) => [[-rad, floor], ...Array.from({ length: steps + 1 }, (_, i) => { const a = Math.PI - (i / steps) * Math.PI; return [Math.cos(a) * rad, H.y + Math.sin(a) * rad]; }), [rad, floor]];
  const [over, under] = [bow(H.out), bow(H.in)];
  for (const z of H.z) {
    const tone = r.range(0.15, 0.4);
    for (let i = 0; i + 1 < over.length; i++) {
      const [a, b, e, f] = [over[i], over[i + 1], under[i], under[i + 1]];
      const d = [b[0] - a[0], b[1] - a[1], 0];
      const n = [-d[1], d[0], 0];
      along(m, d, () => {
        quadN(m, [...a, z - H.half], [...b, z - H.half], [...b, z + H.half], [...a, z + H.half], n, timber(tone));
        quadN(m, [...e, z - H.half], [...f, z - H.half], [...f, z + H.half], [...e, z + H.half], [-n[0], -n[1], 0], timber(tone, 0.7));
        for (const k of [-1, 1]) quadN(m, [...e, z + k * H.half], [...f, z + k * H.half], [...b, z + k * H.half], [...a, z + k * H.half], [0, 0, k], timber(tone + 0.12, 0.92));
      });
    }
    // An iron strap where the bow is let into its post.
    if (near) for (const s of [-1, 1]) { const o = 0.006; box(m, [s > 0 ? H.in - o : -H.out - 0.0025, H.y - 0.09, z - H.half - o], [s > 0 ? H.out + 0.0025 : o - H.in, H.y - 0.03, z + H.half + o], metal(1), []); }
  }
  // The long poles over them, the rails along the sides and one across the front.
  const [px, py, ph, pz0, pz1] = g.poles;
  const [rx, ry, rh] = g.rails;
  for (const s of [-1, 1]) {
    along(m, [0, 0, 1], () => box(m, [s * px - ph, py - ph, pz0], [s * px + ph, py + ph, pz1], timber(0.25)));
    if (level < 2) along(m, [0, 0, 1], () => box(m, [s * rx - rh, ry - rh, H.z[0] + H.half], [s * rx + rh, ry + rh, H.z[1] - H.half], timber(0.35), ['nz', 'pz']));
    else quadN(m, [s * rx, ry - rh, H.z[0]], [s * rx, ry - rh, H.z[1]], [s * rx, ry + rh, H.z[1]], [s * rx, ry + rh, H.z[0]], [s, 0, 0], timber(0.35));
    if (near) {
      // Two stakes to a side, and rope where a pole lies on a hoop.
      for (const z of [0.02, 0.74]) along(m, [0, 1, 0], () => box(m, [s * rx - 0.024, top - 0.03, z - 0.03], [s * rx + 0.024, ry + rh + 0.03, z + 0.03], timber(0.45), ['ny']));
      for (const z of H.z) box(m, [s * px - ph - 0.012, py - ph - 0.012, z - 0.045], [s * px + ph + 0.012, py + ph + 0.012, z + 0.045], (p, n) => scale3(hex('#a08a5c'), n[1] > 0.5 ? 1 : 0.8), []);
    }
  }
  if (level < 2) along(m, [1, 0, 0], () => box(m, [-H.in, ry - rh, H.z[0] - rh], [H.in, ry + rh, H.z[0] + rh], timber(0.4), ['px', 'nx']));

  // The shafts, their legs, the bar between them.
  const [sx, sy, sh, sz] = g.shaft;
  const [lx, lz, lh] = g.legs;
  for (const s of [-1, 1]) {
    if (near) tube(m, [[s * sx, sy + 0.02, sz], [s * sx, sy + 0.02, sz + 0.28], [s * sx, sy, sz + 0.42], [s * sx, sy, z0 + 0.02]], [0.036, 0.042, sh, sh].map((k) => k * Math.SQRT2), 4, timber(0.4), { caps: true, phase: Math.PI / 4, flat: true });
    else bar(m, [s * sx, sy, sz], [s * sx, sy, z0 + 0.02], sh * 1.85, timber(0.4), { ends: level === 1 });
    along(m, [0, 1, 0], () => box(m, [s * lx - lh, 0, lz - lh], [s * lx + lh, sy - sh * 0.5, lz + lh], timber(0.55), near ? ['py'] : ['py', 'ny']));
  }
  if (level < 2) along(m, [1, 0, 0], () => box(m, [-lx, g.cross - 0.04, lz - lh * 0.8], [lx, g.cross + 0.04, lz + lh * 0.8], timber(0.5), ['px', 'nx']));

  // The axle and the wheels.
  const { cy, cz, half, tyre } = g.wheel;
  if (level < 2) {
    box(m, [-half + 0.2, cy - 0.09, cz - 0.07], [half - 0.2, cy + 0.06, cz + 0.07], timber(0.65), ['nx', 'px', 'py']);
    for (const s of [-1, 1]) farmWheel(m, s, g.wheel, { timber, metal, r }, near);
  } else for (const s of [-1, 1]) {
    const [a, b] = [half - 0.045 - 2 * tyre, half].map((k) => k * s);
    const ring = (x) => Array.from({ length: 8 }, (_, k) => [x, cy + Math.sin((k / 8) * TAU) * cy, cz + Math.cos((k / 8) * TAU) * cy]);
    const [A, B] = [ring(a), ring(b)];
    for (let k = 0; k < 8; k++) { const j = (k + 1) % 8; const h = ((k + 0.5) / 8) * TAU; quadN(m, A[k], B[k], B[j], A[j], [0, Math.sin(h), Math.cos(h)], metal(0.9)); }
    for (const [P, f] of [[B, s], [A, -s]]) fan(m, P, [f, 0, 0], (p, n, mid) => timber(0.45, mid ? 0.5 : 0.85)(p));
  }
  for (const [i, h] of g.heaps.entries()) heap(m, h, floor, look, seed + i, level, r);
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/**
 * A mill's water wheel on its axle (along x), stood on its lowest bucket: two rims, eight arms to each, eight buckets between them. Settings `g`: `y` the
 * axle's height, `rim` [x0, x1, x2, inner radius, outer radius from x0 to x1, outer radius from x1 to x2], `arm` [x0, x1, width, reach], `hub` [[x, radius], …]
 * outwards, `axle` its radius between the rims, `bucket` [[z, y], …] the outline of the topmost seen along the axle, y from the axle, `boxes`. `look`: `wood`,
 * `dark`, `iron`, `rust` 0–1, `moss` (if any).
 */
export function waterWheelMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const { timber, metal, r } = stuffs(seed, look, 0.9);
  const near = level === 0;
  const seg = near ? 16 : 8;
  // (Radii are an eight-sided rim's; one with sixteen sides covers as much a little nearer in.)
  const k16 = near ? 0.961 : 1;
  const at = (x, rad, a) => [x, g.y + Math.cos(a) * rad, Math.sin(a) * rad];
  const [x0, x1, x2, ri, ro, rm] = g.rim;
  const list = level === 2 ? [[x0, ri], [x0, ro], [x1, ro], [x2, rm], [x2, ri], [x0, ri]] : [[x0, ri], [x0, ro], [x1, ro], [x1, rm], [x2, rm], [x2, ri], [x0, ri]];
  for (const s of [-1, 1]) {
    for (let k = 0; k < seg; k++) {
      const [a, b] = [k, k + 1].map((q) => (q / seg) * TAU);
      const mid = (a + b) / 2;
      const [tone, tone2] = [r.range(0.1, 0.55), r.range(0.1, 0.55)];
      const dir = [0, -Math.sin(mid), Math.cos(mid)];
      along(m, dir, () => {
        for (let i = 0; i + 1 < list.length; i++) {
          const [[xa, ra], [xb, rb]] = [list[i], list[i + 1]];
          const n = xa === xb ? [s * (i === 0 ? -1 : 1), 0, 0] : [s * (rb < ra ? 1 : 0) * 0.6, ...[Math.cos(mid), Math.sin(mid)].map((q) => q * (i === list.length - 2 ? -1 : 1))];
          const inner = i === list.length - 2;
          quadN(m, at(s * xa, ra * k16, a), at(s * xb, rb * k16, a), at(s * xb, rb * k16, b), at(s * xa, ra * k16, b), n, timber(i > 2 ? tone2 : tone, inner ? 0.6 : i === 0 ? 0.75 : 1));
        }
      });
      // An iron plate over every other joint of the rim, on its face, with two bolts.
      if (near && k % 2 === 1) {
        const o = [s * x2, g.y + Math.cos(a) * ((ri + rm) / 2) * k16, Math.sin(a) * ((ri + rm) / 2) * k16];
        const [u, v] = [[0, -Math.sin(a), Math.cos(a)], [0, Math.cos(a), Math.sin(a)]];
        const q = (h, p, w) => [o[0] + s * h, o[1] + u[1] * p + v[1] * w, o[2] + u[2] * p + v[2] * w];
        const plate = (h, L, w, c0) => { const C = [[-L, -w], [L, -w], [L, w], [-L, w]]; sheet(m, C.map(([p, e]) => q(h, p, e)), [s, 0, 0], c0(1)); C.forEach((p, i) => { const e = C[(i + 1) % 4]; quadN(m, q(-0.01, ...p), q(-0.01, ...e), q(h, ...e), q(h, ...p), [0, 1, 2].map((j) => u[j] * (p[0] + e[0]) / L + v[j] * (p[1] + e[1]) / w), c0(0.7)); }); };
        plate(0.012, 0.2, 0.05, metal);
        for (const p of [-0.13, 0.13]) turned(m, 'x', q(0, p, 0), s > 0 ? [[0.022, 0.01], [0.022, 0.028], [0, 0.028]] : [[0, -0.028], [0.022, -0.028], [0.022, -0.01]], 6, metal(1.3));
      }
    }
    // The arms, from the hub into the rim.
    const [ax0, ax1, aw, reach] = g.arm;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      const [u, v] = [[0, -Math.sin(a), Math.cos(a)], [0, Math.cos(a), Math.sin(a)]];
      const tone = timber(r.range(0.15, 0.5));
      const q = (x, rad, w) => [s * x, g.y + v[1] * rad + u[1] * w, v[2] * rad + u[2] * w];
      const [r0, r1, h] = [0.3, level === 2 ? ri + 0.05 : reach, aw / 2];
      along(m, v, () => {
        for (const [x, f] of [[ax0, -s], [ax1, s]]) quadN(m, q(x, r0, -h), q(x, r0, h), q(x, r1, h), q(x, r1, -h), [f, 0, 0], tone);
        for (const w of [-h, h]) quadN(m, q(ax0, r0, w), q(ax1, r0, w), q(ax1, r1, w), q(ax0, r1, w), u.map((e) => e * w), tone);
      });
    }
    // The hub: a drum of wood with an iron band, the axle's end.
    const H = near ? g.hub : [g.hub[0], ...g.hub.slice(1).filter((_, i, all) => level === 1 || i > all.length - 5)];
    const rows = H.map(([x, rad]) => [rad, x]);
    const line = s > 0 ? [[0, H[0][0]], ...rows, [0, H[H.length - 1][0]]].map(([rad, x]) => [rad, x]) : [[0, H[0][0]], ...rows, [0, H[H.length - 1][0]]].map(([rad, x]) => [rad, -x]).reverse();
    const flip = (i) => (s > 0 ? i : line.length - 2 - i);
    turned(m, 'x', [0, g.y, 0], line, near ? 16 : 8, (p, n, i) => (g.irons.includes(flip(i)) && near ? metal(1) : timber(0.45, Math.abs(n[0]) > 0.7 ? 0.9 : 1))(p));
  }
  // The axle between the rims, the buckets.
  if (g.axle) turned(m, 'x', [0, g.y, 0], [[g.axle, -x0], [g.axle, x0]], [12, 8, 6][level], timber(0.5, 0.8));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const tone = r.range(0.2, 0.6);
    const outline = g.bucket.map(([z, y]) => [z * c + y * s, g.y + y * c - z * s]);
    // (Its boards' ends, seen past the rims; the outline has an inner corner, so they are drawn in two.)
    prism(m, 0, outline, -x0, x0, timber(tone, 0.95), { ends: false });
    for (const q of [-1, 1]) for (const part of [[0, 1, 2, 3], [3, 4, 5, 6], [3, 6, 0]]) sheet(m, part.map((i) => [q * x0, outline[i][1], outline[i][0]]), [q, 0, 0], timber(tone, 0.8));
    // A cleat that holds it on each rim.
    if (near) for (const q of [-1, 1]) {
      const at3 = (x, rad, w) => [q * x, g.y + c * rad - s * w, s * rad + c * w];
      const [xa, xb, r0, r1, w] = [x0 + 0.02, x1 - 0.03, ro * 0.93, ro - 0.006, 0.15];
      const wood = timber(tone + 0.15);
      along(m, [0, -s, c], () => {
        quadN(m, at3(xa, r1, -w), at3(xb, r1, -w), at3(xb, r1, w), at3(xa, r1, w), [0, c, s], wood);
        for (const [x, f] of [[xa, -q], [xb, q]]) quadN(m, at3(x, r0, -w), at3(x, r0, w), at3(x, r1, w), at3(x, r1, -w), [f, 0, 0], wood);
        for (const e of [-w, w]) quadN(m, at3(xa, r0, e), at3(xb, r0, e), at3(xb, r1, e), at3(xa, r1, e), [0, -s * e, c * e], wood);
      });
    }
  }
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}
