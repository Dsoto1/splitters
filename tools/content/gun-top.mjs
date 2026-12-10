// A gun's top and bottom seen from above, measured from its model (owner, 2026-12-10, "many sights are way too large or
// not properly aligned or attached properly"; docs/ATTACHMENTS_FIT.md). Used by the optics tool to size and seat a sight
// on the gun (optics.mjs fitMount, seatMount) and by the attachment audit (attach-audit.mjs) to measure them.

/** Heightmap cell (m). */
export const CELL = 0.001;

/**
 * Per (x, z) cell of `CELL` the highest and lowest point of the model there. Triangles are filled cell by cell (their
 * plane's height at the cell's middle) and their edges sampled (so walls seen edge-on count too).
 * Returns { at(x, z) (top, -Infinity off the gun), under(x, z) (bottom, Infinity off it), x0, x1, z0, z1 }.
 */
export function heightmap(tris) {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const t of tris) {
    for (const p of t) {
      x0 = Math.min(x0, p[0]);
      x1 = Math.max(x1, p[0]);
      z0 = Math.min(z0, p[2]);
      z1 = Math.max(z1, p[2]);
    }
  }
  const nx = Math.ceil((x1 - x0) / CELL) + 1;
  const nz = Math.ceil((z1 - z0) / CELL) + 1;
  const top = new Float32Array(nx * nz).fill(-Infinity);
  const bot = new Float32Array(nx * nz).fill(Infinity);
  const put = (x, y, z) => {
    const i = Math.round((x - x0) / CELL);
    const k = Math.round((z - z0) / CELL);
    if (i < 0 || k < 0 || i >= nx || k >= nz) return;
    const c = k * nx + i;
    if (y > top[c]) top[c] = y;
    if (y < bot[c]) bot[c] = y;
  };
  for (const [A, B, C] of tris) {
    for (const [P, Q] of [[A, B], [B, C], [C, A]]) {
      const n = Math.min(2000, Math.max(1, Math.ceil(Math.hypot(Q[0] - P[0], Q[2] - P[2]) / (CELL / 2))));
      for (let s = 0; s <= n; s++) put(P[0] + ((Q[0] - P[0]) * s) / n, P[1] + ((Q[1] - P[1]) * s) / n, P[2] + ((Q[2] - P[2]) * s) / n);
    }
    const det = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]);
    if (Math.abs(det) < 1e-12) continue;
    const i0 = Math.max(0, Math.floor((Math.min(A[0], B[0], C[0]) - x0) / CELL));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(A[0], B[0], C[0]) - x0) / CELL));
    const k0 = Math.max(0, Math.floor((Math.min(A[2], B[2], C[2]) - z0) / CELL));
    const k1 = Math.min(nz - 1, Math.ceil((Math.max(A[2], B[2], C[2]) - z0) / CELL));
    for (let k = k0; k <= k1; k++) {
      const z = z0 + k * CELL;
      for (let i = i0; i <= i1; i++) {
        const x = x0 + i * CELL;
        const u = ((x - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (z - A[2])) / det;
        const v = ((B[0] - A[0]) * (z - A[2]) - (x - A[0]) * (B[2] - A[2])) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
        const y = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v;
        const c = k * nx + i;
        if (y > top[c]) top[c] = y;
        if (y < bot[c]) bot[c] = y;
      }
    }
  }
  const cell = (x, z) => {
    const i = Math.round((x - x0) / CELL);
    const k = Math.round((z - z0) / CELL);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i;
  };
  return {
    at: (x, z) => {
      const c = cell(x, z);
      return c < 0 ? -Infinity : top[c];
    },
    under: (x, z) => {
      const c = cell(x, z);
      return c < 0 ? Infinity : bot[c];
    },
    x0,
    x1,
    z0,
    z1,
  };
}

/** How far down from its highest point the gun's top still counts as its top (a rail's or a receiver's flat, m). */
export const TOP_DROP = 0.008;

/**
 * The gun's top across the barrel at z: from near `cx` out each way while the top stays within `drop` of the highest
 * point within 3 mm of `cx`. Returns { lo, hi, y } (its x extent and that height), or null off the gun.
 */
export function topAcross(hm, z, cx = 0, drop = TOP_DROP) {
  let y = -Infinity;
  for (let x = cx - 0.003; x <= cx + 0.003 + 1e-9; x += CELL) y = Math.max(y, hm.at(x, z));
  if (y === -Infinity) return null;
  let lo = cx;
  let hi = cx;
  while (lo - CELL >= hm.x0 - 1e-9 && hm.at(lo - CELL, z) >= y - drop) lo -= CELL;
  while (hi + CELL <= hm.x1 + 1e-9 && hm.at(hi + CELL, z) >= y - drop) hi += CELL;
  return { lo, hi, y };
}

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};

/** The gun's top over a stretch [z - half, z + half]: its width and its middle (medians), or null where it isn't there. */
export function topOver(hm, z, half, cx = 0) {
  const w = [];
  const c = [];
  for (let s = z - half; s <= z + half + 1e-9; s += 0.002) {
    const a = topAcross(hm, s, cx);
    if (!a) continue;
    // (Cells' middles: the top is one cell wider than the span between its outermost ones.)
    w.push(a.hi - a.lo + CELL);
    c.push((a.hi + a.lo) / 2);
  }
  if (w.length < 3) return null;
  return { width: median(w), mid: median(c) };
}

/**
 * A foot `w` wide and `l` long laid on the gun's top, its middle at (x, z): it rests on the highest point under it
 * (`y`: nothing of the gun stands up through it), `seated` the share of it within `near` of the gun, `air` the share
 * with no gun within 1.5 cm under it (hanging off the top).
 */
export function seatAt(hm, x, z, w, l, near = 0.003) {
  const hs = [];
  for (let s = z - l / 2; s <= z + l / 2 + 1e-9; s += CELL * 2) for (let t = x - w / 2; t <= x + w / 2 + 1e-9; t += CELL) hs.push(hm.at(t, s));
  const y = Math.max(...hs);
  if (y === -Infinity) return null;
  return { y, seated: hs.filter((h) => y - h <= near).length / hs.length, air: hs.filter((h) => y - h > 0.015).length / hs.length };
}

/** The lowest point of the gun across the barrel at z (Infinity off the gun). */
export function bottomAt(hm, z) {
  let lo = Infinity;
  for (let x = hm.x0; x <= hm.x1 + 1e-9; x += CELL) lo = Math.min(lo, hm.under(x, z));
  return lo;
}

/**
 * The gun's own magazine, where it can be cut out cleanly (owner, 2026-12-10: the extended magazine drawn as the gun's
 * own magazine made longer, "where the model's magazine is its own mesh part or can be cut out cleanly"). From the top of
 * its well `at` (hand-set, content/attachments.json) down: the highest level `y` (from `at`'s height down LOWEST under
 * it) under which the gun, across its whole width, is only one column round `at` with clear gaps (nothing within GAP of `y`
 * or under it) in front of it and behind it: then everything under `y` between `from` and `to` is the magazine alone, and stretching it
 * down moves nothing else. `bottom`: its lowest point. Null when no level up to LOWEST under the well parts it from the
 * trigger guard, the grip or a handguard (it cannot be cut out cleanly).
 */
export const LOWEST = 0.05;
export const GAP = 0.002;
export function magazineCut(hm, at, grip) {
  const step = 0.002;
  const prof = [];
  for (let z = hm.z0; z <= hm.z1 + 1e-9; z += step) prof.push([z, bottomAt(hm, z)]);
  const near = prof.reduce((b, p, i) => (Math.abs(p[0] - at[2]) < Math.abs(prof[b][0] - at[2]) ? i : b), 0);
  for (let y = at[1]; y >= at[1] - LOWEST - 1e-9; y -= 0.001) {
    if (!(prof[near][1] < y - 0.01)) continue;
    let a = near;
    let b = near;
    while (a > 0 && prof[a - 1][1] < y) a--;
    while (b < prof.length - 1 && prof[b + 1][1] < y) b++;
    // A clear gap on both sides (the gun goes on above the cut there), and not the grip.
    if (a === 0 || b === prof.length - 1) continue;
    if (prof[a - 1][1] === Infinity || prof[b + 1][1] === Infinity) continue;
    // The gaps stand clear of the cut by GAP, so no part beside the magazine dips under it.
    if (prof[a - 1][1] < y + GAP || prof[b + 1][1] < y + GAP) continue;
    if (grip && prof[a][0] <= grip[2] && prof[b][0] >= grip[2]) continue;
    if (prof[b][0] - prof[a][0] > 0.2) continue;
    // (from and to reach into the gaps, up to the samples known clear: a magazine's edge between samples is in.)
    let bottom = Infinity;
    for (let i = a; i <= b; i++) bottom = Math.min(bottom, prof[i][1]);
    return { y: Math.round(y * 1e4) / 1e4, from: Math.round((prof[a - 1][0] + 0.0005) * 1e4) / 1e4, to: Math.round((prof[b + 1][0] - 0.0005) * 1e4) / 1e4, bottom: Math.round(bottom * 1e4) / 1e4 };
  }
  return null;
}

/**
 * The barrel at the muzzle: the model's surface in the last `depth` before the muzzle (from `back` behind its z), on
 * a 1 mm grid across the barrel within 4 cm of the muzzle point, split into pieces (touching cells), and of those the
 * one round the muzzle point or nearest it: { w, h, cx, cy } (its outline's size and middle; a front sight or a
 * gas block standing apart from the barrel is another piece).
 */
export function barrelAt(tris, muzzle, back = 0.002, depth = 0.012) {
  const [za, zb] = [muzzle[2] - back - depth, muzzle[2] - back];
  // Points over the model's surface within the slab, on a 1 mm grid across the barrel.
  const G = 0.001;
  const R = 40;
  const grid = new Uint8Array((2 * R + 1) ** 2);
  const put = (x, y) => {
    const i = Math.round((x - muzzle[0]) / G) + R;
    const j = Math.round((y - muzzle[1]) / G) + R;
    if (i >= 0 && j >= 0 && i <= 2 * R && j <= 2 * R) grid[j * (2 * R + 1) + i] = 1;
  };
  for (const [A, B, C] of tris) {
    if (Math.max(A[2], B[2], C[2]) < za || Math.min(A[2], B[2], C[2]) > zb) continue;
    const L = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]));
    const n = Math.min(300, Math.max(1, Math.ceil(L / (G / 2))));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const [u, v] = [i / n, j / n];
      const z = A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * v;
      if (z < za || z > zb) continue;
      put(A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v, A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v);
    }
  }
  // Pieces (8-connected cells); the barrel is the piece nearest the muzzle point.
  const N = 2 * R + 1;
  const seen = new Uint8Array(grid.length);
  let best = null;
  for (let s = 0; s < grid.length; s++) {
    if (!grid[s] || seen[s]) continue;
    seen[s] = 1;
    const stack = [s];
    let [i0, i1, j0, j1] = [Infinity, -Infinity, Infinity, -Infinity];
    while (stack.length) {
      const c = stack.pop();
      const [i, j] = [c % N, Math.floor(c / N)];
      i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const [a2, b2] = [i + di, j + dj];
        if (a2 < 0 || b2 < 0 || a2 >= N || b2 >= N) continue;
        const k = b2 * N + a2;
        if (grid[k] && !seen[k]) {
          seen[k] = 1;
          stack.push(k);
        }
      }
    }
    const piece = { w: (i1 - i0 + 1) * G, h: (j1 - j0 + 1) * G, cx: muzzle[0] + ((i0 + i1) / 2 - R) * G, cy: muzzle[1] + ((j0 + j1) / 2 - R) * G };
    if (piece.w < 0.003 && piece.h < 0.003) continue;
    // Inside its outline counts as no distance.
    const dx = Math.max(0, Math.abs(piece.cx - muzzle[0]) - piece.w / 2);
    const dy = Math.max(0, Math.abs(piece.cy - muzzle[1]) - piece.h / 2);
    const d = Math.hypot(dx, dy) + 1e-3 * Math.hypot(piece.cx - muzzle[0], piece.cy - muzzle[1]);
    if (!best || d < best.d) best = { ...piece, d };
  }
  return best;
}

/**
 * Where a muzzle device's rear end goes (tools/content/attachments.mjs): the barrel's middle at the muzzle, measured
 * (barrelAt). Across, always (a model whose barrel isn't on x = 0); up and down only where the measured piece is round
 * (its width and height within ROUND of each other: a barrel or its own flash hider, not a pistol's slide face, whose
 * bore sits low in it), else the weapon's `muzzleAt` height. Returns [x, y, z] and the piece.
 */
export const ROUND = 0.15;
export function muzzleCentre(tris, muzzle) {
  const b = barrelAt(tris, muzzle);
  if (!b) return { at: [...muzzle], barrel: null };
  const round = Math.abs(b.w - b.h) <= ROUND * Math.max(b.w, b.h);
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  return { at: [r4(b.cx), r4(round ? b.cy : muzzle[1]), muzzle[2]], barrel: b, round };
}
