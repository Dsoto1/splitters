// Far trees seen from many sides (docs/verify/2026-12-31-far-trees; `?fartrees=1`): their pictures, made here ahead of time and packed as
// KTX2 (tools/content/ktx2.mjs: a byte a pixel on the graphics card instead of four). Baking takes seconds a look and the packer is a
// tool of its own, so a look is baked only when what it is made from changed (farKeys); CI only compares the keys.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ktxBin } from '../ktx2.mjs';

const srgb = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
const lin = (c) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};

/** How the pictures are packed: the colours with their cut-out, and the directions. */
const PACK = {
  colour: ['--encode', 'basis-lz', '--clevel', '4', '--qlevel', '96', '--assign-tf', 'srgb', '--format', 'R8G8B8A8_SRGB'],
  normal: ['--encode', 'basis-lz', '--clevel', '4', '--qlevel', '96', '--assign-tf', 'linear', '--format', 'R8G8B8_UNORM'],
};

/** A picture ({ data, width, height }) as KTX2, with its smaller copies; the same picture always makes the same bytes. */
export async function packFar({ data, width, height }, kind) {
  const dir = mkdtempSync(join(tmpdir(), 'far-'));
  try {
    const [src, out] = [join(dir, 'in.png'), join(dir, 'out.ktx2')];
    await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: data.length / width / height } }).png({ compressionLevel: 1 }).toFile(src);
    execFileSync(ktxBin(), ['create', '--testrun', '--generate-mipmap', ...PACK[kind], src, out], { stdio: ['ignore', 'ignore', 'inherit'] });
    return readFileSync(out);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const HOW = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex');
const pictures = new WeakMap();
const pictureKey = (t) => {
  if (!t) return '';
  if (!pictures.has(t)) pictures.set(t, createHash('sha256').update(t.data).digest('hex'));
  return pictures.get(t);
};

/** What a look's pictures are made from, as two keys: its shape (one direction picture for every look of that shape) and the whole of it. */
export function farKeys(parts, views) {
  const shape = createHash('sha256').update(HOW).update(JSON.stringify(views));
  for (const { mesh, texture, alphaTest } of parts) for (const a of [mesh.P, mesh.N, mesh.UV, mesh.I]) shape.update(Float32Array.from(a)).update(`${pictureKey(texture)}${alphaTest}`);
  const s = shape.digest('hex').slice(0, 16);
  const look = createHash('sha256').update(s);
  for (const { mesh } of parts) look.update(Float32Array.from(mesh.C));
  return { shape: s, look: look.digest('hex').slice(0, 16) };
}

/** Each byte of a picture's colour, linear. */
const LINEAR = Float64Array.from({ length: 256 }, (_, c) => lin(c));

/**
 * What one sees of `parts` from `yaw` and `pitch`, unlit, in `size` × `size` pixels stretched over `frame` (as render): each pixel's
 * linear colour, the normal there in the model's own space, and whether anything is there. The far trees are drawn from
 * dozens of sides, so this one is written for speed.
 */
function seen(parts, size, yaw, pitch, frame, wantColours = true) {
  const cy = Math.cos((yaw * Math.PI) / 180);
  const sy = Math.sin((yaw * Math.PI) / 180);
  const cp = Math.cos((pitch * Math.PI) / 180);
  const sp = Math.sin((pitch * Math.PI) / 180);
  const [fx0, fy0, fx1, fy1] = frame;
  const scaleX = size / (fx1 - fx0);
  const scaleY = size / (fy1 - fy0);
  const depth = new Float32Array(size * size).fill(-Infinity);
  const rgb = new Float32Array(wantColours ? size * size * 3 : 0);
  const normal = new Float32Array(wantColours ? size * size * 3 : 0);
  const hit = new Uint8Array(size * size);
  for (const { mesh, texture, alphaTest } of parts) {
    const { P, N, C, UV, I } = mesh;
    const n = P.length / 3;
    const X = new Float64Array(n);
    const Y = new Float64Array(n);
    const Z = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = P[i * 3];
      const z1 = sy * x + cy * P[i * 3 + 2];
      X[i] = (-cy * x + sy * P[i * 3 + 2] - fx0) * scaleX;
      Y[i] = size - (cp * P[i * 3 + 1] - sp * z1 - fy0) * scaleY;
      Z[i] = sp * P[i * 3 + 1] + cp * z1;
    }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t];
      const b = I[t + 1];
      const c = I[t + 2];
      const area = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(X[a], X[b], X[c])));
      const maxX = Math.min(size - 1, Math.ceil(Math.max(X[a], X[b], X[c])));
      const minY = Math.max(0, Math.floor(Math.min(Y[a], Y[b], Y[c])));
      const maxY = Math.min(size - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c])));
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((X[b] - px) * (Y[c] - py) - (X[c] - px) * (Y[b] - py)) / area;
          if (w0 < 0) continue;
          const w1 = ((X[c] - px) * (Y[a] - py) - (X[a] - px) * (Y[c] - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w1 < 0 || w2 < 0) continue;
          const z = w0 * Z[a] + w1 * Z[b] + w2 * Z[c];
          const i = y * size + x;
          if (z <= depth[i]) continue;
          let k = -1;
          if (texture) {
            const { width: w, height: h, channels } = texture;
            const u = (((Math.floor((w0 * UV[a * 2] + w1 * UV[b * 2] + w2 * UV[c * 2]) * w) % w) + w) % w);
            const v = (((Math.floor((w0 * UV[a * 2 + 1] + w1 * UV[b * 2 + 1] + w2 * UV[c * 2 + 1]) * h) % h) + h) % h);
            k = (v * w + u) * channels;
            if (alphaTest && channels === 4 && texture.data[k + 3] < 127.5) continue;
          }
          depth[i] = z;
          hit[i] = 1;
          if (!wantColours) continue;
          for (let j = 0; j < 3; j++) {
            rgb[i * 3 + j] = (w0 * C[a * 3 + j] + w1 * C[b * 3 + j] + w2 * C[c * 3 + j]) * (k < 0 ? 1 : LINEAR[texture.data[k + j]]);
            normal[i * 3 + j] = w0 * N[a * 3 + j] + w1 * N[b * 3 + j] + w2 * N[c * 3 + j];
          }
        }
    }
  }
  return { rgb, normal, hit };
}

/**
 * A far tree seen from many sides (docs/verify/2026-12-31-far-trees): `yaws` views round it at each of `pitches` (degrees up from level),
 * one row of the atlas a pitch, in two pictures of the same layout: `colour` (its own colours, unlit, sRGB; alpha is how much of
 * the pixel the tree fills) and `normal` (its surface's direction in the model's own space, 0–255 for -1 to 1, half as wide and high).
 * `cell` is a view's side in pixels, `rim` of them left empty round it. Colours and directions run on past the outline, so the
 * smaller copies of the pictures take in no black. `box`: what a view shows, about the point `middle` metres up the
 * trunk: `radius` metres to each side, and up and down cos(pitch) · `half` + sin(pitch) · `radius`; `facing`: how the tree faces on the whole.
 */
export function viewAtlas(parts, { cell, yaws, pitches, rim, samples = 4 }) {
  // How far the tree reaches, by what one sees of it: a leaf card's empty corners don't count (they made the box a third too wide).
  let reach = 0;
  let top = 0;
  for (const { mesh } of parts)
    for (let i = 0; i < mesh.P.length; i += 3) {
      reach = Math.max(reach, Math.hypot(mesh.P[i], mesh.P[i + 2]));
      top = Math.max(top, mesh.P[i + 1]);
    }
  let radius = 0;
  let y1 = 0;
  const probe = 512;
  for (let col = 0; col < yaws; col++) {
    const { hit } = seen(parts, probe, (360 * col) / yaws, 0, [-reach, 0, reach, top], false);
    for (let i = 0; i < hit.length; i++) {
      if (!hit[i]) continue;
      const x = i % probe;
      radius = Math.max(radius, reach * Math.max(1 - (2 * x) / probe, (2 * (x + 1)) / probe - 1));
      y1 = Math.max(y1, top * (1 - Math.floor(i / probe) / probe));
    }
  }
  // From a little under the ground: a picture that ends at it stood a pixel or two over it.
  const y0 = -0.3;
  const half = (y1 - y0) / 2;
  const middle = (y1 + y0) / 2;
  const inner = cell - 2 * rim;
  const W = cell * yaws;
  const H = cell * pitches.length;
  const colour = new Uint8Array(W * H * 4);
  const normal = new Uint8Array((W / 2) * (H / 2) * 3);
  for (const [row, pitch] of pitches.entries()) {
    const c = Math.cos((pitch * Math.PI) / 180);
    const s = Math.sin((pitch * Math.PI) / 180);
    const up = c * half + s * radius;
    for (let col = 0; col < yaws; col++) {
      const big = inner * samples;
      const pic = seen(parts, big, (360 * col) / yaws, pitch, [-radius, c * middle - up, radius, c * middle + up]);
      const cells = [cell, cell / 2].map((size) => {
        // One pixel of the cell: the samples lying in it.
        const sum = new Float32Array(size * size * 7);
        const k = cell / size;
        for (let y = 0; y < big; y++)
          for (let x = 0; x < big; x++) {
            const i = y * big + x;
            if (!pic.hit[i]) continue;
            const d = (Math.floor((y / samples + rim) / k) * size + Math.floor((x / samples + rim) / k)) * 7;
            for (let n = 0; n < 3; n++) {
              sum[d + n] += pic.rgb[i * 3 + n];
              sum[d + 3 + n] += pic.normal[i * 3 + n];
            }
            sum[d + 6]++;
          }
        return { full: (samples * k) ** 2, sum, spread: spread(sum, size) };
      });
      for (let y = 0; y < cell; y++)
        for (let x = 0; x < cell; x++) {
          const d = ((row * cell + y) * W + col * cell + x) * 4;
          const i = y * cell + x;
          for (let n = 0; n < 3; n++) colour[d + n] = srgb(cells[0].spread[i * 6 + n]);
          // (Never quite 0: the picture's packing throws away the colour of a pixel nobody sees.)
          colour[d + 3] = Math.max(1, Math.round((255 * cells[0].sum[i * 7 + 6]) / cells[0].full));
        }
      const h = cell / 2;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < h; x++) {
          const d = ((row * h + y) * (W / 2) + col * h + x) * 3;
          const v = [3, 4, 5].map((n) => cells[1].spread[(y * h + x) * 6 + n]);
          const l = Math.hypot(...v) || 1;
          for (let n = 0; n < 3; n++) normal[d + n] = Math.round(127.5 + (127.5 * v[n]) / l);
        }
    }
  }
  const round = (v) => Math.round(v * 1000) / 1000;
  // How the tree faces on the whole, for lighting it without the pictures of its directions: seen from level, how much toward the eye,
  // how much outward at the card's sides, and how much up (in the middle, and more so toward the top): the nearest straight lines.
  let n = 0;
  const m = { to: 0, xo: 0, xx: 0, u: 0, y: 0, yy: 0, uy: 0 };
  for (let col = 0; col < yaws; col++) {
    const size = 96;
    const a = (2 * Math.PI * col) / yaws;
    const pic = seen(parts, size, (360 * col) / yaws, 0, [-radius, y0, radius, y1]);
    for (let i = 0; i < size * size; i++) {
      if (!pic.hit[i]) continue;
      const x = (2 * ((i % size) + 0.5)) / size - 1;
      const y = 1 - (2 * (Math.floor(i / size) + 0.5)) / size;
      const l = Math.hypot(pic.normal[i * 3], pic.normal[i * 3 + 1], pic.normal[i * 3 + 2]) || 1;
      const [nx, ny, nz] = [pic.normal[i * 3] / l, pic.normal[i * 3 + 1] / l, pic.normal[i * 3 + 2] / l];
      n++;
      m.to += nx * Math.sin(a) + nz * Math.cos(a);
      m.xo += x * (-nx * Math.cos(a) + nz * Math.sin(a));
      m.xx += x * x;
      m.u += ny;
      m.y += y;
      m.yy += y * y;
      m.uy += ny * y;
    }
  }
  const rise = (n * m.uy - m.u * m.y) / (n * m.yy - m.y * m.y);
  const facing = [m.to / n, m.xo / m.xx, (m.u - rise * m.y) / n, rise].map(round);
  return { colour: { data: colour, width: W, height: H }, normal: { data: normal, width: W / 2, height: H / 2 }, box: { radius: round(radius), half: round(half), middle: round(middle), facing } };
}

/** A cell's mean colours and directions ([r, g, b, x, y, z] a pixel), carried outward from the outline until it is full. */
function spread(sum, size) {
  const out = new Float32Array(size * size * 6);
  let have = new Uint8Array(size * size);
  for (let i = 0; i < size * size; i++)
    if (sum[i * 7 + 6]) {
      have[i] = 1;
      for (let n = 0; n < 6; n++) out[i * 6 + n] = sum[i * 7 + n] / sum[i * 7 + 6];
    }
  for (let round = 0; round < size && have.includes(0); round++) {
    const next = have.slice();
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        if (have[i]) continue;
        let n = 0;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const [a, b] = [x + dx, y + dy];
          if (a < 0 || b < 0 || a >= size || b >= size || !have[b * size + a]) continue;
          n++;
          for (let k = 0; k < 6; k++) out[i * 6 + k] += out[(b * size + a) * 6 + k];
        }
        if (!n) continue;
        next[i] = 1;
        for (let k = 0; k < 6; k++) out[i * 6 + k] /= n;
      }
    have = next;
  }
  return out;
}
