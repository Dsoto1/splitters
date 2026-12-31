// Build-time pictures of a generated model: an orthographic, z-buffered software rasteriser that samples the
// shared pictures (bark, rock, leaves; leaf cards alpha-tested), lit by one sun and an ambient term. Used for the
// far-away stand-in (two crossed cards, each the model seen from one side) and for quick previews of the
// generator's output. No GPU, no browser.

import { Mesh } from './mesh.mjs';

const srgb = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)));
const lin = (c) => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};

/** A picture to sample: { data, width, height, channels } (sRGB bytes). Returns linear rgb and alpha at (u, v). */
function sampler(tex) {
  if (!tex) return () => [1, 1, 1, 1];
  const { data, width, height, channels } = tex;
  return (u, v) => {
    const x = ((Math.floor(u * width) % width) + width) % width;
    const y = ((Math.floor(v * height) % height) + height) % height;
    const i = (y * width + x) * channels;
    return [lin(data[i]), lin(data[i + 1]), lin(data[i + 2]), channels === 4 ? data[i + 3] / 255 : 1];
  };
}

/**
 * Draw `parts` ([{ mesh, texture, alphaTest }]) seen from `yaw` degrees round +Y (0: looking along -Z at the model's
 * front... i.e. from +Z) into width × height RGBA, fitted to `frame` [x0, y0, x1, y1] in view space (or the
 * meshes' bounds): at one scale, in the middle, or (`fill`) stretched each way to the picture's edges, for a card of the
 * frame's own shape. `background` fills empty pixels (else alpha 0).
 */
export function render(parts, { width, height, yaw = 0, pitch = 0, frame = null, fill = false, sun = [0.4, 0.8, 0.45], ambient = 0.5, light = 0.65, background = null }) {
  const cy = Math.cos((yaw * Math.PI) / 180);
  const sy = Math.sin((yaw * Math.PI) / 180);
  const cp = Math.cos((pitch * Math.PI) / 180);
  const sp = Math.sin((pitch * Math.PI) / 180);
  // The viewer stands at (sin yaw, 0, cos yaw) looking back at the model, as a Babylon (left-handed) camera sees it:
  // screen x runs along (-cos yaw, 0, sin yaw), so seen from +Z, +x is on the left.
  const view = (x, y, z) => {
    const x1 = -cy * x + sy * z;
    const z1 = sy * x + cy * z;
    return [x1, cp * y - sp * z1, sp * y + cp * z1];
  };
  if (!frame) {
    frame = [Infinity, Infinity, -Infinity, -Infinity];
    for (const { mesh } of parts)
      for (let i = 0; i < mesh.P.length; i += 3) {
        const v = view(mesh.P[i], mesh.P[i + 1], mesh.P[i + 2]);
        frame[0] = Math.min(frame[0], v[0]);
        frame[1] = Math.min(frame[1], v[1]);
        frame[2] = Math.max(frame[2], v[0]);
        frame[3] = Math.max(frame[3], v[1]);
      }
  }
  const [fx0, fy0, fx1, fy1] = frame;
  const fit = Math.min(width / (fx1 - fx0), height / (fy1 - fy0));
  const scaleX = fill ? width / (fx1 - fx0) : fit;
  const scaleY = fill ? height / (fy1 - fy0) : fit;
  const ox = (width - (fx1 - fx0) * scaleX) / 2;
  const oy = (height - (fy1 - fy0) * scaleY) / 2;
  const depth = new Float32Array(width * height).fill(-Infinity);
  const rgb = new Float32Array(width * height * 3);
  const sl = Math.hypot(...sun);
  const L = view(sun[0] / sl, sun[1] / sl, sun[2] / sl);
  for (const { mesh, texture, alphaTest } of parts) {
    const tex = sampler(texture);
    const V = [];
    const Nv = [];
    for (let i = 0; i < mesh.P.length; i += 3) {
      V.push(view(mesh.P[i], mesh.P[i + 1], mesh.P[i + 2]));
      Nv.push(view(mesh.N[i], mesh.N[i + 1], mesh.N[i + 2]));
    }
    for (let t = 0; t < mesh.I.length; t += 3) {
      const ids = [mesh.I[t], mesh.I[t + 1], mesh.I[t + 2]];
      const p = ids.map((k) => [ox + (V[k][0] - fx0) * scaleX, height - (oy + (V[k][1] - fy0) * scaleY), V[k][2]]);
      const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      const minX = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0])));
      const maxX = Math.min(width - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])));
      const minY = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1])));
      const maxY = Math.min(height - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
      for (let y = minY; y <= maxY; y++)
        for (let x = minX; x <= maxX; x++) {
          const px = x + 0.5;
          const py = y + 0.5;
          const w0 = ((p[1][0] - px) * (p[2][1] - py) - (p[2][0] - px) * (p[1][1] - py)) / area;
          const w1 = ((p[2][0] - px) * (p[0][1] - py) - (p[0][0] - px) * (p[2][1] - py)) / area;
          const w2 = 1 - w0 - w1;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const z = w0 * p[0][2] + w1 * p[1][2] + w2 * p[2][2];
          const i = y * width + x;
          if (z <= depth[i]) continue;
          const w = [w0, w1, w2];
          const at = (arr, k, n) => w.reduce((s, ww, j) => s + ww * arr[ids[j] * n + k], 0);
          const s = tex(at(mesh.UV, 0, 2), at(mesh.UV, 1, 2));
          if (alphaTest && s[3] < 0.5) continue;
          depth[i] = z;
          let nx = w.reduce((a, ww, j) => a + ww * Nv[ids[j]][0], 0);
          let ny = w.reduce((a, ww, j) => a + ww * Nv[ids[j]][1], 0);
          let nz = w.reduce((a, ww, j) => a + ww * Nv[ids[j]][2], 0);
          const nl = Math.hypot(nx, ny, nz) || 1;
          [nx, ny, nz] = [nx / nl, ny / nl, nz / nl];
          const shade = ambient + light * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
          for (let k = 0; k < 3; k++) rgb[i * 3 + k] = at(mesh.C, k, 3) * s[k] * shade;
        }
    }
  }
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const hit = depth[i] > -Infinity;
    for (let k = 0; k < 3; k++) data[i * 4 + k] = hit ? srgb(rgb[i * 3 + k]) : background ? background[k] : 0;
    data[i * 4 + 3] = hit || background ? 255 : 0;
  }
  return { data, frame };
}

/**
 * The far stand-in: two crossed upright cards (one along x, one along z), each a picture of the model from that
 * side, packed side by side into one RGBA picture. Returns { mesh (4 triangles, uv into the picture), picture:
 * { data, width, height } }. `size` is one card's picture height in pixels (width half that).
 */
export function crossedImpostor(parts, size, colour = [1, 1, 1]) {
  // One frame for both views (so the cards are the same size): the model's radius round its axis and height.
  let rad = 0;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const { mesh } of parts)
    for (let i = 0; i < mesh.P.length; i += 3) {
      rad = Math.max(rad, Math.abs(mesh.P[i]), Math.abs(mesh.P[i + 2]));
      y0 = Math.min(y0, mesh.P[i + 1]);
      y1 = Math.max(y1, mesh.P[i + 1]);
    }
  const half = rad;
  const w = Math.round(size * Math.min(1, (2 * half) / (y1 - y0)));
  const W = Math.max(8, w - (w % 4));
  const frame = [-half, y0, half, y1];
  // A model wider than it is tall: its picture is no wider than high, and the card stretches it, so it fills the picture
  // each way (drawn at one scale, a 1.5 m hedge came out as a 0.5 m band in the air: no cover from afar, though it stops
  // shots as ever).
  const fill = 2 * half > y1 - y0;
  const views = [0, 90].map((yaw) => render(parts, { width: W, height: size, yaw, frame, fill }).data);
  const pic = new Uint8Array(W * 2 * size * 4);
  for (let y = 0; y < size; y++)
    for (let v = 0; v < 2; v++)
      for (let x = 0; x < W; x++) {
        const s = (y * W + x) * 4;
        const d = (y * W * 2 + v * W + x) * 4;
        for (let k = 0; k < 4; k++) pic[d + k] = views[v][s + k];
      }
  const mesh = new Mesh();
  const n = [0, 1, 0];
  // Card A faces +Z (seen from yaw 0: from +Z), card B faces +X (yaw 90). glTF uv: v down from the top.
  const quad = (p0, p1, uv0, uv1) => {
    const a = mesh.vertex([p0[0], y0, p0[1]], n, [uv0, 1], colour, [0.3, 0]);
    const b = mesh.vertex([p1[0], y0, p1[1]], n, [uv1, 1], colour, [0.3, 0]);
    const c = mesh.vertex([p1[0], y1, p1[1]], n, [uv1, 0], colour, [0.3, 0]);
    const d = mesh.vertex([p0[0], y1, p0[1]], n, [uv0, 0], colour, [0.3, 0]);
    mesh.quad(a, b, c, d);
  };
  // Seen from +Z, +x is the picture's left; seen from +X, -z is.
  quad([half, 0], [-half, 0], 0, 0.5);
  quad([0, -half], [0, half], 0.5, 1);
  return { mesh, picture: { data: pic, width: W * 2, height: size } };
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
 * trunk: `radius` metres to each side, and up and down cos(pitch) · `half` + sin(pitch) · `radius`.
 */
export function viewAtlas(parts, { cell = 128, yaws = 8, pitches = [0, 30, 65], rim = 3, samples = 4 } = {}) {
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
  return { colour: { data: colour, width: W, height: H }, normal: { data: normal, width: W / 2, height: H / 2 }, box: { radius: round(radius), half: round(half), middle: round(middle) } };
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
