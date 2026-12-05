/**
 * What a wrapped splat is projected onto (splatDecals.ts; docs/LOOK.md, "Splats"): the triangles of the drawn world
 * near it, gathered into one small mesh's worth so Babylon's mesh decal (CreateDecal, which walks every triangle of
 * the mesh it is given) clips a few hundred triangles, not a whole terrain or merged level of a hundred thousand.
 * Pure (plain arrays and a 4×4 matrix), so tests read it.
 *
 * A big mesh keeps a grid of its triangles by cell (built once, the first time a splat lands near it: the static
 * world doesn't move); a small one is walked whole.
 */

/** A world-space box (min and max corners). */
export interface Box3 {
  min: [number, number, number];
  max: [number, number, number];
}

/** Gathered triangles, world space: positions and normals (xyz per vertex), three indices per triangle. */
export interface Gathered {
  positions: number[];
  normals: number[];
  indices: number[];
}

/** Grid cell (m, in the mesh's own space) for a big mesh's triangle grid. */
export const GRID_CELL = 4;
/** A mesh with more triangles than this gets a grid. */
export const GRID_FROM = 2000;

/** A big mesh's triangles by cell over x and z of its own space: cell (i, j)'s triangles (first index of each) are
 * `tris[start[k] .. start[k + 1]]`, k = j * nx + i, cells counted from (x0, z0). */
export interface TriangleGrid {
  cell: number;
  x0: number;
  z0: number;
  nx: number;
  nz: number;
  start: Int32Array;
  tris: Int32Array;
}

/** The triangles of a mesh by grid cell (each listed in every cell its bounds touch): two passes into flat arrays. */
export function triangleGrid(positions: ArrayLike<number>, indices: ArrayLike<number>, cell = GRID_CELL): TriangleGrid {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, z = positions[i + 2]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  const nx = Math.max(1, Math.floor((x1 - x0) / cell) + 1);
  const nz = Math.max(1, Math.floor((z1 - z0) / cell) + 1);
  const count = new Int32Array(nx * nz + 1);
  const span = (t: number, out: Int32Array) => {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = indices[t + k]! * 3;
      const x = positions[v]!, z = positions[v + 2]!;
      if (x < a) a = x;
      if (x > c) c = x;
      if (z < b) b = z;
      if (z > d) d = z;
    }
    out[0] = Math.floor((a - x0) / cell);
    out[1] = Math.floor((b - z0) / cell);
    out[2] = Math.min(nx - 1, Math.floor((c - x0) / cell));
    out[3] = Math.min(nz - 1, Math.floor((d - z0) / cell));
  };
  const r = new Int32Array(4);
  for (let t = 0; t < indices.length; t += 3) {
    span(t, r);
    for (let j = r[1]!; j <= r[3]!; j++) for (let i = r[0]!; i <= r[2]!; i++) count[j * nx + i + 1]!++;
  }
  for (let k = 1; k < count.length; k++) count[k]! += count[k - 1]!;
  const start = count.slice();
  const fill = count.slice(0, nx * nz);
  const tris = new Int32Array(start[nx * nz]!);
  for (let t = 0; t < indices.length; t += 3) {
    span(t, r);
    for (let j = r[1]!; j <= r[3]!; j++) for (let i = r[0]!; i <= r[2]!; i++) tris[fill[j * nx + i]!++] = t;
  }
  return { cell, x0, z0, nx, nz, start, tris };
}

/** A column-major 4×4 (Babylon's `Matrix.m`) applied to a point. */
function apply(m: ArrayLike<number>, x: number, y: number, z: number, out: number[], at: number): void {
  out[at] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  out[at + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  out[at + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
}

/** The same matrix on a direction (no translation), normalised. */
function applyDir(m: ArrayLike<number>, x: number, y: number, z: number, out: number[], at: number): void {
  const a = m[0]! * x + m[4]! * y + m[8]! * z;
  const b = m[1]! * x + m[5]! * y + m[9]! * z;
  const c = m[2]! * x + m[6]! * y + m[10]! * z;
  const l = Math.hypot(a, b, c) || 1;
  out[at] = a / l;
  out[at + 1] = b / l;
  out[at + 2] = c / l;
}

/** A world box taken into a mesh's own space (the box round the 8 corners after `inverse`). */
export function boxInto(box: Box3, inverse: ArrayLike<number>): Box3 {
  const p: number[] = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 8; i++) {
    apply(inverse, i & 1 ? box.max[0] : box.min[0], i & 2 ? box.max[1] : box.min[1], i & 4 ? box.max[2] : box.min[2], p, 0);
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k]!, p[k]!);
      max[k] = Math.max(max[k]!, p[k]!);
    }
  }
  return { min, max };
}

/**
 * Add the triangles of one mesh (its own-space `positions`, `normals`, `indices`, placed by `world`) whose bounds meet
 * `local` (the splat's box in that mesh's space) to `into`, in world space. `grid`: the mesh's triangle grid, for a big
 * one. `limit`: stop past this many gathered triangles (a splat never needs more). `facing`: keep only triangles
 * facing within that of `n` (their face normal's dot with it at least `min`), so a pool doesn't smear down a wall it
 * touches and a drip doesn't spill over the floor (a wall a splash reaches gets its own decal). Returns how many it
 * added.
 */
export function gatherTriangles(
  into: Gathered,
  mesh: { positions: ArrayLike<number>; normals: ArrayLike<number> | null; indices: ArrayLike<number>; world: ArrayLike<number>; grid?: TriangleGrid | null },
  local: Box3,
  limit = 4000,
  facing: { n: readonly [number, number, number]; min: number } | null = null,
): number {
  const { positions, normals, indices, world, grid } = mesh;
  let candidates: Iterable<number>;
  if (grid) {
    const seen = new Set<number>();
    const i0 = Math.max(0, Math.floor((local.min[0] - grid.x0) / grid.cell));
    const i1 = Math.min(grid.nx - 1, Math.floor((local.max[0] - grid.x0) / grid.cell));
    const j0 = Math.max(0, Math.floor((local.min[2] - grid.z0) / grid.cell));
    const j1 = Math.min(grid.nz - 1, Math.floor((local.max[2] - grid.z0) / grid.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * grid.nx + i;
        for (let q = grid.start[k]!; q < grid.start[k + 1]!; q++) seen.add(grid.tris[q]!);
      }
    }
    candidates = seen;
  } else {
    candidates = (function* () {
      for (let t = 0; t < indices.length; t += 3) yield t;
    })();
  }
  let added = 0;
  for (const t of candidates) {
    if (into.indices.length / 3 >= limit) break;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = indices[t + k]! * 3;
      x0 = Math.min(x0, positions[v]!);
      x1 = Math.max(x1, positions[v]!);
      y0 = Math.min(y0, positions[v + 1]!);
      y1 = Math.max(y1, positions[v + 1]!);
      z0 = Math.min(z0, positions[v + 2]!);
      z1 = Math.max(z1, positions[v + 2]!);
    }
    if (x1 < local.min[0] || x0 > local.max[0] || y1 < local.min[1] || y0 > local.max[1] || z1 < local.min[2] || z0 > local.max[2]) continue;
    const base = into.positions.length / 3;
    for (let k = 0; k < 3; k++) {
      const v = indices[t + k]! * 3;
      const at = (base + k) * 3;
      apply(world, positions[v]!, positions[v + 1]!, positions[v + 2]!, into.positions, at);
      if (normals) applyDir(world, normals[v]!, normals[v + 1]!, normals[v + 2]!, into.normals, at);
    }
    // The face normal, from the corners as placed (the vertex normals' side: a mirrored placement turns the winding).
    const p = into.positions;
    const a = base * 3;
    const ux = p[a + 3]! - p[a]!, uy = p[a + 4]! - p[a + 1]!, uz = p[a + 5]! - p[a + 2]!;
    const vx = p[a + 6]! - p[a]!, vy = p[a + 7]! - p[a + 1]!, vz = p[a + 8]! - p[a + 2]!;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (normals) {
      const q = into.normals;
      if (nx * (q[a]! + q[a + 3]! + q[a + 6]!) + ny * (q[a + 1]! + q[a + 4]! + q[a + 7]!) + nz * (q[a + 2]! + q[a + 5]! + q[a + 8]!) < 0) {
        nx = -nx; ny = -ny; nz = -nz;
      }
    }
    if (facing && nx * facing.n[0] + ny * facing.n[1] + nz * facing.n[2] < facing.min) {
      p.length = a;
      into.normals.length = a;
      continue;
    }
    if (!normals) for (let k = 0; k < 3; k++) into.normals.push(nx, ny, nz);
    into.indices.push(base, base + 1, base + 2);
    added++;
  }
  return added;
}

/** Do two boxes meet? */
export function boxesMeet(a: Box3, b: Box3): boolean {
  return a.min[0] <= b.max[0] && b.min[0] <= a.max[0] && a.min[1] <= b.max[1] && b.min[1] <= a.max[1] && a.min[2] <= b.max[2] && b.min[2] <= a.max[2];
}

/** The box round a splat: `size` across its surface at `at`, `depth` into and out of it (along its normal), as an axis box. */
export function splatBox(at: { x: number; y: number; z: number }, size: number, depth: number): Box3 {
  const r = size * 0.75 + depth;
  return { min: [at.x - r, at.y - r, at.z - r], max: [at.x + r, at.y + r, at.z + r] };
}
