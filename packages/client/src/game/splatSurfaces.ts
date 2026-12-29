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

/** Triangles gathered for a mark (world space), in arrays that grow and are used again. */
export class Soup {
  p = new Float64Array(9 * 256);
  n = new Float64Array(9 * 256);
  /** Triangles in it. */
  count = 0;

  /** One more: its corners and their normals (nine numbers each). */
  add(p: ArrayLike<number>, n: ArrayLike<number>): void {
    const at = this.count++ * 9;
    if (at + 9 > this.p.length) {
      const [a, b] = [new Float64Array(this.p.length * 2), new Float64Array(this.p.length * 2)];
      a.set(this.p);
      b.set(this.n);
      this.p = a;
      this.n = b;
    }
    for (let k = 0; k < 9; k++) {
      this.p[at + k] = p[k]!;
      this.n[at + k] = n[k]!;
    }
  }

  /** What it holds, as plain arrays (tests). */
  get positions(): number[] {
    return Array.from(this.p.subarray(0, this.count * 9));
  }

  get normals(): number[] {
    return Array.from(this.n.subarray(0, this.count * 9));
  }

  get indices(): number[] {
    return Array.from({ length: this.count * 3 }, (_, i) => i);
  }
}

/** Grid cell (m, in the mesh's own space) for a big mesh's triangle grid. */
export const GRID_CELL = 4;
/**
 * A mesh with more triangles than this gets a grid (docs/perf/2026-12-07-big-battles.md, "Splats": a mesh walked whole
 * for every splat near it was most of a splat's cost on a map of mid-sized merged props; a grid is built once).
 */
export const GRID_FROM = 256;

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
  /** Which gathering last took each triangle (a triangle lies in several cells: taken once), by `stamp`. */
  seen: Int32Array;
  stamp: number;
}

/** The triangles of a mesh by grid cell (each listed in every cell its bounds touch): two passes into flat arrays. */
export function triangleGrid(positions: ArrayLike<number>, indices: ArrayLike<number>, cell = GRID_CELL): TriangleGrid {
  const steps = triangleGridSteps(positions, indices, cell);
  for (;;) {
    const s = steps.next();
    if (s.done) return s.value;
  }
}

/** Triangles a step of triangleGridSteps looks at (a fraction of a millisecond). */
export const GRID_STEP = 2048;

/** triangleGrid a little at a time, so that a big mesh's can be made in play between frames. */
export function* triangleGridSteps(positions: ArrayLike<number>, indices: ArrayLike<number>, cell = GRID_CELL): Generator<void, TriangleGrid, void> {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]!, z = positions[i + 2]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
    if (i % (GRID_STEP * 9) === 0) yield;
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
    if (t % (GRID_STEP * 3) === 0) yield;
    span(t, r);
    for (let j = r[1]!; j <= r[3]!; j++) for (let i = r[0]!; i <= r[2]!; i++) count[j * nx + i + 1]!++;
  }
  for (let k = 1; k < count.length; k++) count[k]! += count[k - 1]!;
  const start = count.slice();
  const fill = count.slice(0, nx * nz);
  const tris = new Int32Array(start[nx * nz]!);
  for (let t = 0; t < indices.length; t += 3) {
    if (t % (GRID_STEP * 3) === 0) yield;
    span(t, r);
    for (let j = r[1]!; j <= r[3]!; j++) for (let i = r[0]!; i <= r[2]!; i++) tris[fill[j * nx + i]!++] = t;
  }
  return { cell, x0, z0, nx, nz, start, tris, seen: new Int32Array(indices.length / 3), stamp: 0 };
}

/** A triangle's corners and normals placed, before it is kept (gatherTriangles). */
const takeP = new Float64Array(9);
const takeN = new Float64Array(9);
const turn = new Float64Array(9);

/** A column-major 4×4 (Babylon's `Matrix.m`) applied to a point. */
function apply(m: ArrayLike<number>, x: number, y: number, z: number, out: number[] | Float64Array, at: number): void {
  out[at] = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  out[at + 1] = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  out[at + 2] = m[2]! * x + m[6]! * y + m[10]! * z + m[14]!;
}

/** The same matrix on a direction (no translation), normalised. */
function applyDir(m: ArrayLike<number>, x: number, y: number, z: number, out: number[] | Float64Array, at: number): void {
  const a = m[0]! * x + m[4]! * y + m[8]! * z;
  const b = m[1]! * x + m[5]! * y + m[9]! * z;
  const c = m[2]! * x + m[6]! * y + m[10]! * z;
  const l = Math.sqrt(a * a + b * b + c * c) || 1;
  out[at] = a / l;
  out[at + 1] = b / l;
  out[at + 2] = c / l;
}

const corner = new Float64Array(3);
/** A world box taken into a mesh's own space (the box round the 8 corners after `inverse`). */
export function boxInto(box: Box3, inverse: ArrayLike<number>): Box3 {
  const p = corner;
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
 * Which copies of a batch meet `box`: `matrices` places them (sixteen numbers each, `count` of them; `world` their mesh's
 * own placement after that, null for none), each a ball round `c`, `r` wide in the copy's own space. Their numbers into
 * `out`, in order. Plain sums and nothing made for a copy: a map's merged batches hold hundreds, and every mark laid looks
 * at all of those near it (SPLAT-SEARCH: they took three matrices and two vectors each, most of a mark's cost).
 */
export function copiesNear(matrices: ArrayLike<number>, count: number, world: ArrayLike<number> | null, c: readonly [number, number, number], r: number, box: Box3, out: number[]): number[] {
  out.length = 0;
  for (let i = 0; i < count; i++) if (copyMeets(matrices, i, world, c, r, box)) out.push(i);
  return out;
}

/** One copy's ball: its middle and how far it reaches. */
const ball = new Float64Array(4);
function ballOf(matrices: ArrayLike<number>, i: number, world: ArrayLike<number> | null, c: readonly [number, number, number], r: number): void {
  const m = i * 16;
  // How far the ball reaches: by the longest of the copy's three axes, as its mesh stands.
  let most = 0;
  for (let k = 0; k < 12; k += 4) {
    const x = matrices[m + k]!;
    const y = matrices[m + k + 1]!;
    const z = matrices[m + k + 2]!;
    const a = world ? x * world[0]! + y * world[4]! + z * world[8]! : x;
    const b = world ? x * world[1]! + y * world[5]! + z * world[9]! : y;
    const d = world ? x * world[2]! + y * world[6]! + z * world[10]! : z;
    most = Math.max(most, a * a + b * b + d * d);
  }
  ball[3] = r * Math.sqrt(most);
  // Its middle.
  const px = matrices[m]! * c[0] + matrices[m + 4]! * c[1] + matrices[m + 8]! * c[2] + matrices[m + 12]!;
  const py = matrices[m + 1]! * c[0] + matrices[m + 5]! * c[1] + matrices[m + 9]! * c[2] + matrices[m + 13]!;
  const pz = matrices[m + 2]! * c[0] + matrices[m + 6]! * c[1] + matrices[m + 10]! * c[2] + matrices[m + 14]!;
  ball[0] = world ? px * world[0]! + py * world[4]! + pz * world[8]! + world[12]! : px;
  ball[1] = world ? px * world[1]! + py * world[5]! + pz * world[9]! + world[13]! : py;
  ball[2] = world ? px * world[2]! + py * world[6]! + pz * world[10]! + world[14]! : pz;
}

function copyMeets(matrices: ArrayLike<number>, i: number, world: ArrayLike<number> | null, c: readonly [number, number, number], r: number, box: Box3): boolean {
  ballOf(matrices, i, world, c, r);
  const far = ball[3]!;
  for (let k = 0; k < 3; k++) if (ball[k]! + far < box.min[k]! || ball[k]! - far > box.max[k]!) return false;
  return true;
}

/** Square of the ground a batch's copies are listed by (m), and the fewest copies worth a list. */
const COPY_CELL = 8;
export const COPIES_FROM = 48;

/**
 * A batch's copies by the squares of ground they reach (as TriangleGrid has a mesh's triangles), for one that stays as
 * it is: the maker of the list makes it anew once the batch's matrices are written again.
 */
export class CopyCells {
  private readonly cells = new Map<number, number[]>();
  private readonly seen: Int32Array;
  private stamp = 0;

  constructor(
    private readonly matrices: ArrayLike<number>,
    private readonly count: number,
    private readonly world: ArrayLike<number> | null,
    private readonly c: readonly [number, number, number],
    private readonly r: number,
  ) {
    this.seen = new Int32Array(count);
    for (let i = 0; i < count; i++) {
      ballOf(matrices, i, world, c, r);
      const [x, z, far] = [ball[0]!, ball[2]!, ball[3]!];
      for (let b = Math.floor((z - far) / COPY_CELL); b <= Math.floor((z + far) / COPY_CELL); b++) {
        for (let a = Math.floor((x - far) / COPY_CELL); a <= Math.floor((x + far) / COPY_CELL); a++) {
          const k = cellKey(a, b);
          const list = this.cells.get(k);
          if (list) list.push(i);
          else this.cells.set(k, [i]);
        }
      }
    }
  }

  /** What `copiesNear` finds, in the same order. */
  near(box: Box3, out: number[]): number[] {
    out.length = 0;
    const stamp = ++this.stamp;
    const [a0, a1] = [Math.floor(box.min[0] / COPY_CELL), Math.floor(box.max[0] / COPY_CELL)];
    const [b0, b1] = [Math.floor(box.min[2] / COPY_CELL), Math.floor(box.max[2] / COPY_CELL)];
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const list = this.cells.get(cellKey(a, b));
        if (!list) continue;
        for (let q = 0; q < list.length; q++) {
          const i = list[q]!;
          if (this.seen[i] === stamp) continue;
          this.seen[i] = stamp;
          if (copyMeets(this.matrices, i, this.world, this.c, this.r, box)) out.push(i);
        }
      }
    }
    return out.length > 1 ? out.sort((x, y) => x - y) : out;
  }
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
  into: Soup,
  mesh: { positions: ArrayLike<number>; normals: ArrayLike<number> | null; indices: ArrayLike<number>; world: ArrayLike<number>; grid?: TriangleGrid | null },
  local: Box3,
  limit = 4000,
  facing: { n: readonly [number, number, number]; min: number } | null = null,
): number {
  const { positions, normals, indices, world, grid } = mesh;
  let added = 0;
  // What placing does to a face's normal (its cofactors, three rows): which way a triangle faces is known from its own
  // corners, before any of them is placed.
  const across = facing !== null && facing.min > 0;
  if (across) {
    for (let k = 0; k < 3; k++) {
      const b = 4 * ((k + 1) % 3);
      const c = 4 * ((k + 2) % 3);
      turn[k * 3] = world[b + 1]! * world[c + 2]! - world[b + 2]! * world[c + 1]!;
      turn[k * 3 + 1] = world[b + 2]! * world[c]! - world[b]! * world[c + 2]!;
      turn[k * 3 + 2] = world[b]! * world[c + 1]! - world[b + 1]! * world[c]!;
    }
  }
  // One triangle (its first index `t`): taken when its bounds meet the box and it faces the way asked.
  const take = (t: number): void => {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = 0; k < 3; k++) {
      const v = indices[t + k]! * 3;
      const x = positions[v]!, y = positions[v + 1]!, z = positions[v + 2]!;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
    if (x1 < local.min[0] || x0 > local.max[0] || y1 < local.min[1] || y0 > local.max[1] || z1 < local.min[2] || z0 > local.max[2]) return;
    if (across) {
      // One that lies across it (a wall by a floor's mark, a crate's side) is passed over: five in six are, on a furnished map.
      const i = indices[t]! * 3, j = indices[t + 1]! * 3, k = indices[t + 2]! * 3;
      const ax = positions[j]! - positions[i]!, ay = positions[j + 1]! - positions[i + 1]!, az = positions[j + 2]! - positions[i + 2]!;
      const bx = positions[k]! - positions[i]!, by = positions[k + 1]! - positions[i + 1]!, bz = positions[k + 2]! - positions[i + 2]!;
      const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      const x = cx * turn[0]! + cy * turn[3]! + cz * turn[6]!;
      const y = cx * turn[1]! + cy * turn[4]! + cz * turn[7]!;
      const z = cx * turn[2]! + cy * turn[5]! + cz * turn[8]!;
      const d = x * facing.n[0] + y * facing.n[1] + z * facing.n[2];
      if (d * d < facing.min * facing.min * (x * x + y * y + z * z)) return;
    }
    // The corners placed into scratch first and added only once the triangle is kept (it used to be written into
    // `into` and cut off again when it faced away: the arrays trimmed and regrown, megabytes of garbage a splat in a
    // fight; big battles step 4). The same triangles in the same order (lengths by Math.sqrt, not Math.hypot, which
    // allocates on every call here; they differ at most in the last bit).
    const p = takeP;
    const q = takeN;
    for (let k = 0; k < 3; k++) {
      const v = indices[t + k]! * 3;
      apply(world, positions[v]!, positions[v + 1]!, positions[v + 2]!, p, k * 3);
      if (normals) applyDir(world, normals[v]!, normals[v + 1]!, normals[v + 2]!, q, k * 3);
    }
    // The face normal, from the corners as placed (the vertex normals' side: a mirrored placement turns the winding).
    const ux = p[3]! - p[0]!, uy = p[4]! - p[1]!, uz = p[5]! - p[2]!;
    const vx = p[6]! - p[0]!, vy = p[7]! - p[1]!, vz = p[8]! - p[2]!;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= l; ny /= l; nz /= l;
    if (normals) {
      if (nx * (q[0]! + q[3]! + q[6]!) + ny * (q[1]! + q[4]! + q[7]!) + nz * (q[2]! + q[5]! + q[8]!) < 0) {
        nx = -nx; ny = -ny; nz = -nz;
      }
    }
    if (facing && nx * facing.n[0] + ny * facing.n[1] + nz * facing.n[2] < facing.min) return;
    if (!normals) for (let k = 0; k < 9; k += 3) {
      q[k] = nx;
      q[k + 1] = ny;
      q[k + 2] = nz;
    }
    into.add(p, q);
    added++;
  };
  if (grid) {
    // The cells the box covers; a triangle in several of them is taken once (its stamp), in cell order.
    if (++grid.stamp >= 0x7fffffff) {
      grid.seen.fill(0);
      grid.stamp = 1;
    }
    const stamp = grid.stamp;
    const i0 = Math.max(0, Math.floor((local.min[0] - grid.x0) / grid.cell));
    const i1 = Math.min(grid.nx - 1, Math.floor((local.max[0] - grid.x0) / grid.cell));
    const j0 = Math.max(0, Math.floor((local.min[2] - grid.z0) / grid.cell));
    const j1 = Math.min(grid.nz - 1, Math.floor((local.max[2] - grid.z0) / grid.cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * grid.nx + i;
        for (let q = grid.start[k]!; q < grid.start[k + 1]!; q++) {
          if (into.count >= limit) return added;
          const t = grid.tris[q]!;
          if (grid.seen[t / 3] === stamp) continue;
          grid.seen[t / 3] = stamp;
          take(t);
        }
      }
    }
  } else {
    for (let t = 0; t < indices.length; t += 3) {
      if (into.count >= limit) break;
      take(t);
    }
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

/** Half a mark's diagonal for each metre of its size: a pool is drawn up to 1.15 across, a drip 1 by 1.25 (splatDecals.ts `build`). */
const MARK_HALF = 0.82;

/**
 * The axis box round the very block a mark is cut from: `size` across its surface whichever way it is turned, `depth` through
 * it in all (half to each side). What lies outside can't be in the mark. (splatBox reaches as far up and down as sideways: on
 * St. Jasper's a blast's mark of 6 m gathered 620 triangles to keep 40.)
 */
export function markBox(at: { x: number; y: number; z: number }, normal: { x: number; y: number; z: number }, size: number, depth: number): Box3 {
  const across = size * MARK_HALF;
  const reach = (n: number) => across * Math.sqrt(Math.max(0, 1 - n * n)) + (depth / 2) * Math.abs(n) + 0.01;
  const x = reach(normal.x), y = reach(normal.y), z = reach(normal.z);
  return { min: [at.x - x, at.y - y, at.z - z], max: [at.x + x, at.y + y, at.z + z] };
}

/** Cell (m) of the receivers' index over x and z. */
export const RECEIVER_CELL = 16;
/** A receiver wider than this (m, either way) stays in the index's list: it would fill too many cells. */
const RECEIVER_SPAN = 128;

/**
 * The meshes a splat could lie on, for finding the few near a splat (splatDecals.ts): the still ones (whose world
 * box doesn't move) by the cells of RECEIVER_CELL their box touches, every other one (moving, very big, added since)
 * in a list looked at whole. Generic over the item, so tests use plain boxes.
 */
export class ReceiverIndex<T> {
  private readonly cells = new Map<number, T[]>();
  private readonly loose: T[] = [];
  private readonly picked = new Set<T>();
  private readonly out: T[] = [];
  /** What stands for good (FixedBoxes). */
  readonly fixed = new FixedBoxes<T>();

  /** Make it from `items`, each still (with its world box) or not. */
  constructor(items: Iterable<{ item: T; still: Box3 | null }>) {
    for (const { item, still } of items) this.put(item, still);
  }

  /** One more, still (with its world box) or not. */
  put(item: T, still: Box3 | null): void {
    // (An empty batch's box is turned inside out: it stands in no square, and is looked at whole too.)
    if (!still || !(still.max[0] >= still.min[0]) || !(still.max[0] - still.min[0] <= RECEIVER_SPAN) || !(still.max[2] - still.min[2] <= RECEIVER_SPAN)) {
      this.loose.push(item);
      return;
    }
    const [i0, i1, j0, j1] = cellSpan(still);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = cellKey(i, j);
        let list = this.cells.get(k);
        if (!list) this.cells.set(k, (list = []));
        list.push(item);
      }
    }
  }

  /** One more, looked at whole (a mesh added since the index was made). */
  add(item: T): void {
    this.loose.push(item);
  }

  /** The items that may meet `box`: the still ones in its cells (each once) and every loose one. Reused: copy to keep. */
  near(box: Box3): readonly T[] {
    const out = this.out;
    out.length = 0;
    this.picked.clear();
    const [i0, i1, j0, j1] = cellSpan(box);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const list = this.cells.get(cellKey(i, j));
        if (!list) continue;
        for (const m of list) {
          if (this.picked.has(m)) continue;
          this.picked.add(m);
          out.push(m);
        }
      }
    }
    this.fixed.near(box, out);
    for (const m of this.loose) out.push(m);
    return out;
  }

  /** How many are in its cells and its list (tests, tools). */
  get size(): { still: number; loose: number } {
    const still = new Set<T>();
    for (const list of this.cells.values()) for (const m of list) still.add(m);
    return { still: still.size, loose: this.loose.length };
  }
}

/**
 * What stands for good (a frozen world matrix: the level, props), its world boxes side by side in one array: a mark's
 * box is held against numbers, and only what it meets is asked anything. Asking hundreds of meshes scattered over
 * memory for their boxes was a third of what a mark cost to lay (docs/perf/2026-12-29-under-a-mark).
 */
export class FixedBoxes<T> {
  private readonly items: T[] = [];
  private boxes = new Float64Array(6 * 256);
  private seen = new Int32Array(256);
  private stamp = 0;
  private readonly cells = new Map<number, number[]>();
  /** Those too wide for cells. */
  private readonly wide: number[] = [];
  private readonly at = new Map<T, number>();

  put(item: T, b: Box3): void {
    const n = this.items.length;
    if (n * 6 >= this.boxes.length) {
      const [boxes, seen] = [new Float64Array(this.boxes.length * 2), new Int32Array(this.seen.length * 2)];
      boxes.set(this.boxes);
      seen.set(this.seen);
      this.boxes = boxes;
      this.seen = seen;
    }
    this.items.push(item);
    this.at.set(item, n);
    this.boxes.set(b.min, n * 6);
    this.boxes.set(b.max, n * 6 + 3);
    if (!(b.max[0] - b.min[0] <= RECEIVER_SPAN) || !(b.max[2] - b.min[2] <= RECEIVER_SPAN)) {
      this.wide.push(n);
      return;
    }
    const [i0, i1, j0, j1] = cellSpan(b);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = cellKey(i, j);
        const list = this.cells.get(k);
        if (list) list.push(n);
        else this.cells.set(k, [n]);
      }
    }
  }

  /** It moves after all: no longer found here. False when it wasn't (any more). */
  drop(item: T): boolean {
    const n = this.at.get(item);
    if (n === undefined) return false;
    this.at.delete(item);
    this.boxes.fill(NaN, n * 6, n * 6 + 6);
    return true;
  }

  private meets(n: number, box: Box3): boolean {
    const b = this.boxes;
    const k = n * 6;
    return b[k]! <= box.max[0] && b[k + 3]! >= box.min[0] && b[k + 1]! <= box.max[1] && b[k + 4]! >= box.min[1] && b[k + 2]! <= box.max[2] && b[k + 5]! >= box.min[2];
  }

  /** Those whose boxes meet `box`, each once, added to `out`. */
  near(box: Box3, out: T[]): void {
    const stamp = ++this.stamp;
    const [i0, i1, j0, j1] = cellSpan(box);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const list = this.cells.get(cellKey(i, j));
        if (!list) continue;
        for (let q = 0; q < list.length; q++) {
          const n = list[q]!;
          if (this.seen[n] === stamp) continue;
          this.seen[n] = stamp;
          if (this.meets(n, box)) out.push(this.items[n]!);
        }
      }
    }
    for (let q = 0; q < this.wide.length; q++) if (this.meets(this.wide[q]!, box)) out.push(this.items[this.wide[q]!]!);
  }

  get size(): number {
    return this.at.size;
  }
}

function cellSpan(b: Box3): [number, number, number, number] {
  return [Math.floor(b.min[0] / RECEIVER_CELL), Math.floor(b.max[0] / RECEIVER_CELL), Math.floor(b.min[2] / RECEIVER_CELL), Math.floor(b.max[2] / RECEIVER_CELL)];
}

/** One number for a cell (maps stay within ±16,000 cells of the middle each way). */
function cellKey(i: number, j: number): number {
  return (i + 32768) * 65536 + (j + 32768);
}
