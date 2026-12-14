// The kit's shared weathering material (owner, 2026-12-14): one tiling rust-and-grime picture, generated here in code,
// that every weathered kit prop shares (the containers first; crates and barriers can take it the same way). Where it
// shows is not geometry but two masks a vertex (the first texture coordinates, TEXCOORD_0) that a generator writes:
//
// - `u`, rust: how likely the steel is rusted there (0 clean, 1 all rust). A generator raises it at the bottom rail,
//   the seams, the corner posts, the door edges and hinges, the corrugation ridges, by the paint's own `rusty`;
// - `v`, streaks: how strongly rust runs down there (from the top rail and the hinges, fading downward).
//
// The picture (public/kit/weathering.webp, data not colour, `SIZE` px a side, one repeat every `TILE` m) holds two
// fields (blue is left empty; lossless, 8 bits each):
//
// - R, the rust field: a blotchy, ragged noise made uniform (every value as common as any other), so a point rusts
//   where its mask is above the field there, and a mask of 0.2 rusts 20 % of what it covers; how far the mask stands
//   above the field is how deep the rust is (an orange-brown halo at the edge, a dark core in the middle);
// - G, the streak field: thin vertical runs (uniform the same way); a streak shows where the streak mask is above it.
//
// The rust field read `MACRO` times larger gives the soft grime that mottles everything (and varies the rust mask over
// metres: more rust where it is grimier); read at half the scale it varies the rust's colour from spot to spot.
//
// The client draws it (packages/client/src/content/kitWear.ts) in world space, projected along the axis each face looks
// most, so no two containers show the same patch; the macro samples vary the masks over metres and shift the fine
// one, which hides the repeat. Far off (where the picture's texels get smaller than a pixel) the
// spots give way to their average: the paint tinted toward rust as much as the mask says.
//
// `rustAt` and `coverage` below are the same sums in JavaScript: a generator calibrates its masks with them so each
// paint shows the share of rust it asks for (content/kitprops/*.json `look.rusty`; docs/CONTENT_PIPELINE.md, "The kit's
// weathering").

import sharp from 'sharp';
import { rng } from '../env/rng.mjs';
import { tileFbm2, tileWorley2 } from '../env/noise.mjs';

/** Pixels a side. */
export const SIZE = 384;
/** Metres per repeat. */
export const TILE = 1.7;
/** The macro sample's scale against the fine one (a repeat every TILE / MACRO m). */
export const MACRO = 0.137;
/** Where the picture ships (under packages/client/public). */
export const FILE = 'kit/weathering.webp';
/** Rust's colours (sRGB): the halo at a spot's edge, its middle, its dark core; and a streak's stain. */
export const RUST = { halo: '#9a5a2e', mid: '#6b3a20', core: '#3a2216', streak: '#7a4a2a' };
/** How wide the spot's edge is in the field's units (soft enough not to alias, crisp at 1 m). */
export const EDGE = 0.02;

// Rank every value: the field made uniform on [0, 1).
function equalize(f) {
  const order = Array.from(f.keys()).sort((a, b) => f[a] - f[b] || a - b);
  const out = new Float32Array(f.length);
  order.forEach((i, k) => (out[i] = (k + 0.5) / f.length));
  return out;
}

let cached = null;
/** The two fields (Float32Array each, row-major, SIZE × SIZE, v down the rows), as the picture stores them. */
export function weatheringField() {
  if (cached) return cached;
  const N = SIZE;
  const r = rng(0x7ea7);
  const seed = () => Math.floor(r.next() * 1e9);
  // Rust: a broad blotch noise, clusters round cell points (spots gathering), and fine raggedness at the edges.
  const broad = tileFbm2(seed(), 4, 4, 5, 0.55);
  const cells = tileWorley2(seed(), 7, 7);
  const ragged = tileFbm2(seed(), 28, 28, 3, 0.6);
  // Streaks: narrow across, long down (the picture's v runs with height on a wall), and where along they break off.
  const runs = tileFbm2(seed(), 48, 1, 2, 0.45);
  const breaks = tileFbm2(seed(), 6, 3, 2, 0.5);
  const R = new Float32Array(N * N);
  const G = new Float32Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const v = j / N;
      const k = j * N + i;
      const [f1] = cells(u, v);
      R[k] = broad(u, v) * 0.75 + Math.min(1, f1 * 1.6) * 0.45 + ragged(u, v) * 0.22;
      G[k] = runs(u, v) + breaks(u, v) * 0.3;
    }
  cached = { size: N, R: equalize(R), G: equalize(G) };
  return cached;
}

/** The shipped picture: the fields as 8-bit red and green, lossless WebP. */
export async function weatheringTexture() {
  const f = weatheringField();
  const N = f.size;
  const px = Buffer.alloc(N * N * 3);
  for (let k = 0; k < N * N; k++) {
    px[k * 3] = Math.round(f.R[k] * 255);
    px[k * 3 + 1] = Math.round(f.G[k] * 255);
  }
  return sharp(px, { raw: { width: N, height: N, channels: 3 } }).webp({ lossless: true, effort: 6 }).toBuffer();
}

/** One field at (s, t) in repeats, bilinear and wrapping, as the GPU reads it. */
export function sampleField(field, s, t) {
  const N = SIZE;
  const x = s * N - 0.5;
  const y = t * N - 0.5;
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const fx = x - X;
  const fy = y - Y;
  const at = (i, j) => field[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  return (at(X, Y) * (1 - fx) + at(X + 1, Y) * fx) * (1 - fy) + (at(X, Y + 1) * (1 - fx) + at(X + 1, Y + 1) * fx) * fy;
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * How rusted a point is (0–1), as the client draws it up close: its rust mask at a point projected to (a, b) metres on
 * its face (the macro sample scaling the mask, then the fine field's threshold).
 */
export function rustAt(f, mask, a, b) {
  const s = a / TILE;
  const t = b / TILE;
  const macro = sampleField(f.R, s * MACRO + 0.37, t * MACRO + 0.61);
  const m = mask * (0.45 + 1.1 * macro);
  const warp = (sampleField(f.R, s * MACRO + 0.13, t * MACRO + 0.71) - 0.5) * 0.12;
  const field = sampleField(f.R, s + warp, t - warp);
  return smooth(field - EDGE, field + EDGE, m);
}

/** A face's two projected coordinates (metres), along the axis its normal looks most (as the client projects). */
export function project(p, n) {
  const [ax, ay, az] = n.map(Math.abs);
  return ay > Math.max(ax, az) ? [p[0], p[2]] : ax > az ? [p[2], p[1]] : [p[0], p[1]];
}

/**
 * The share of a mesh's surface that shows rust (area-weighted), for the triangles `keep(t)` takes: sampled on a fine
 * fixed grid over each triangle (about one sample per `cm2` square centimetres), its masks interpolated as the GPU
 * does. `at` shifts the projection (a container's place in the world varies it).
 */
export function coverage(mesh, keep = () => true, { cm2 = 25, at = [0, 0, 0] } = {}) {
  const f = weatheringField();
  let area = 0;
  let rust = 0;
  const P = mesh.P;
  const pt = (i) => [P[i * 3] + at[0], P[i * 3 + 1] + at[1], P[i * 3 + 2] + at[2]];
  for (let t = 0; t < mesh.I.length; t += 3) {
    if (!keep(t / 3)) continue;
    const [i0, i1, i2] = [mesh.I[t], mesh.I[t + 1], mesh.I[t + 2]];
    const a = pt(i0);
    const b = pt(i1);
    const c = pt(i2);
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const ar = Math.hypot(...cr) / 2;
    if (!(ar > 0)) continue;
    const n = cr.map((x) => x / (2 * ar));
    const k = Math.max(1, Math.min(60, Math.round(Math.sqrt((ar * 1e4) / cm2))));
    const mu = [mesh.UV[i0 * 2], mesh.UV[i1 * 2], mesh.UV[i2 * 2]];
    let sum = 0;
    let cnt = 0;
    for (let x = 0; x < k; x++)
      for (let y = 0; y < k - x; y++) {
        // Points inside the triangle on a regular grid (barycentric, cell centres).
        const wa = (x + 1 / 3) / k;
        const wb = (y + 1 / 3) / k;
        const wc = 1 - wa - wb;
        const p = [a[0] * wc + b[0] * wa + c[0] * wb, a[1] * wc + b[1] * wa + c[1] * wb, a[2] * wc + b[2] * wa + c[2] * wb];
        const [s, tt] = project(p, n);
        sum += rustAt(f, mu[0] * wc + mu[1] * wa + mu[2] * wb, s, tt);
        cnt++;
      }
    area += ar;
    rust += (sum / cnt) * ar;
  }
  return area ? rust / area : 0;
}
