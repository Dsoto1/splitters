/**
 * Where a body of water really is, for asking whether a box stands in it or within a step of its edge (waterVisuals.ts, the
 * scene depth): its surface's triangles laid on a grid, less where the ground stands higher (a sea is one sheet under the
 * whole map), and summed up, so that a box of any size is answered by four numbers.
 */
export interface WetGround {
  /** Whether any water lies within the rectangle. */
  touches(x0: number, z0: number, x1: number, z1: number): boolean;
}

/** A rectangle on the ground: its least x and z, then its greatest. */
export type Rect = readonly [number, number, number, number];

/** Cells along the longer side at most, and a cell's side at least (m). */
const CELLS = 256;
const CELL = 1;

/**
 * `positions` (world, x y z each) and `indices`: the surface. `land`: whether the ground stands over the water at a place.
 * `open`: where the ground is cut away or a floor lies lower than the water, which may show there though land lies over it.
 * `beside`: how far round the water still counts (m). Never says dry of a wet place: a cell is wet if a triangle's
 * bounds touch it and any corner of it or of its neighbours is not land.
 */
export function wetGround(positions: ArrayLike<number>, indices: ArrayLike<number>, beside: number, land?: (x: number, z: number) => boolean, open: readonly Rect[] = []): WetGround {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < indices.length; i++) {
    const x = positions[indices[i]! * 3]!;
    const z = positions[indices[i]! * 3 + 2]!;
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    z0 = Math.min(z0, z);
    z1 = Math.max(z1, z);
  }
  if (!(x1 >= x0)) return { touches: () => false };
  const cell = Math.max(CELL, (x1 - x0) / CELLS, (z1 - z0) / CELLS);
  const nx = Math.floor((x1 - x0) / cell) + 1;
  const nz = Math.floor((z1 - z0) / cell) + 1;
  const wet = new Uint8Array(nx * nz);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i]! * 3;
    const b = indices[i + 1]! * 3;
    const c = indices[i + 2]! * 3;
    const i0 = Math.floor((Math.min(positions[a]!, positions[b]!, positions[c]!) - x0) / cell);
    const i1 = Math.floor((Math.max(positions[a]!, positions[b]!, positions[c]!) - x0) / cell);
    const k0 = Math.floor((Math.min(positions[a + 2]!, positions[b + 2]!, positions[c + 2]!) - z0) / cell);
    const k1 = Math.floor((Math.max(positions[a + 2]!, positions[b + 2]!, positions[c + 2]!) - z0) / cell);
    for (let k = k0; k <= k1; k++) wet.fill(1, k * nx + i0, k * nx + i1 + 1);
  }
  if (land) {
    // Each corner asked once, one row and column further out: a hollow between two corners of a cell shows in a neighbour's.
    const cx = nx + 3;
    const dry = new Uint8Array(cx * (nz + 3));
    for (let k = 0; k < nz + 3; k++) for (let i = 0; i < cx; i++) dry[k * cx + i] = land(x0 + (i - 1) * cell, z0 + (k - 1) * cell) ? 1 : 0;
    for (const r of open) {
      const i0 = Math.max(0, Math.floor((r[0] - x0) / cell) + 1);
      const i1 = Math.min(cx - 1, Math.ceil((r[2] - x0) / cell) + 1);
      const k0 = Math.max(0, Math.floor((r[1] - z0) / cell) + 1);
      const k1 = Math.min(nz + 2, Math.ceil((r[3] - z0) / cell) + 1);
      for (let k = k0; k <= k1; k++) if (i1 >= i0) dry.fill(0, k * cx + i0, k * cx + i1 + 1);
    }
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        if (!wet[k * nx + i]) continue;
        let all = 1;
        for (let q = 0; q < 4 && all; q++) for (let p = 0; p < 4 && all; p++) all = dry[(k + q) * cx + i + p]!;
        if (all) wet[k * nx + i] = 0;
      }
    }
  }
  // Summed from the corner: `sum[(k, i)]` holds the wet cells of the rows before k and columns before i.
  const sx = nx + 1;
  const sum = new Uint32Array(sx * (nz + 1));
  for (let k = 0; k < nz; k++) {
    let row = 0;
    for (let i = 0; i < nx; i++) {
      row += wet[k * nx + i]!;
      sum[(k + 1) * sx + i + 1] = sum[k * sx + i + 1]! + row;
    }
  }
  const at = (v: number, n: number) => Math.min(n, Math.max(0, v));
  return {
    touches(ax, az, bx, bz) {
      const i0 = at(Math.floor((ax - beside - x0) / cell), nx);
      const i1 = at(Math.floor((bx + beside - x0) / cell) + 1, nx);
      const k0 = at(Math.floor((az - beside - z0) / cell), nz);
      const k1 = at(Math.floor((bz + beside - z0) / cell) + 1, nz);
      if (i1 <= i0 || k1 <= k0) return false;
      return sum[k1 * sx + i1]! - sum[k0 * sx + i1]! - sum[k1 * sx + i0]! + sum[k0 * sx + i0]! > 0;
    },
  };
}
