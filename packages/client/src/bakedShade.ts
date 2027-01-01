import { boxQuat, terrainHeightAt, type TerrainData, type WorldBox } from '@tiletrigger/shared';

/**
 * STJ-LOOKS, baked shade (`?perfoff=stjlooks`: off; looks.ts): corners, wall feet and door sills darker, worked out once as the level is
 * merged and carried by its vertices. How shut in a point is comes from how near the level's boxes are to points straight out from
 * it: cheap enough for a whole campus at the load, where rays aren't. Faces are cut finer only where the shade bends.
 */
/** How far out from a face the nearer look goes, in metres, and what each takes from the light. */
const NEAR = 0.35;
const NEAR_TAKES = 0.32;
const REACH = 1.1;
const FAR_TAKES = 0.28;
const CELL = 2.5;
/** Deeper in a box than this (m) is inside it. */
const SKIN = 0.02;
/**
 * A line across a face goes where the shade is off without it by no more than this much of the light (of the full shade). Floors are
 * seen whole, and a false band shows there; so does a step where a wall goes on in another face (`seam`). In the open air (`sky`) the shade is
 * lost in the stone and the sun.
 */
export const CUT = { off: 0.36, floor: 0.08, seam: 0.1, sky: 0.5 };
/** A box thinner than this two ways (m) is left out. */
const THIN = 0.5;

interface Solid {
  /** Its middle and half its size. */
  x: number;
  y: number;
  z: number;
  a: number;
  b: number;
  c: number;
  /** World to box, by rows; null: square to the world. */
  r: number[] | null;
}

/** The boxes of a level, found by place. */
export class Solids {
  private readonly cells = new Map<number, Solid[]>();

  constructor(
    boxes: readonly ShadeTask['boxes'][number][],
    private readonly ground: ((x: number, z: number) => number | null) | null = null,
    /** The height of the highest ground. */
    private readonly top = Infinity,
    /** How much of the shade is laid on: less where the game darkens corners itself (High and Medium's ambient occlusion). */
    readonly strength = 1,
  ) {
    for (const b of boxes) {
      const h: [number, number, number] = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2];
      // Bars, mouldings and rails shut nothing in, and there are tens of thousands of them.
      if ([...h].sort((p, q) => p - q)[1]! < THIN / 2) continue;
      const mid = [b.min[0] + h[0], b.min[1] + h[1], b.min[2] + h[2]];
      const s: Solid = { x: mid[0]!, y: mid[1]!, z: mid[2]!, a: h[0], b: h[1], c: h[2], r: null };
      let e = h;
      if (b.yaw || b.pitch || b.roll) {
        s.r = turn(b.yaw ?? 0, b.pitch ?? 0, b.roll ?? 0);
        const r = s.r;
        e = [0, 1, 2].map((k) => Math.abs(r[k]!) * h[0] + Math.abs(r[3 + k]!) * h[1] + Math.abs(r[6 + k]!) * h[2]) as [number, number, number];
      }
      const lo = [0, 1, 2].map((k) => Math.floor((mid[k]! - e[k]! - REACH) / CELL));
      const hi = [0, 1, 2].map((k) => Math.floor((mid[k]! + e[k]! + REACH) / CELL));
      for (let x = lo[0]!; x <= hi[0]!; x++)
        for (let y = lo[1]!; y <= hi[1]!; y++)
          for (let z = lo[2]!; z <= hi[2]!; z++) {
            const key = cell(x, y, z);
            const at = this.cells.get(key);
            if (at) at.push(s);
            else this.cells.set(key, [s]);
          }
    }
  }

  /** How far the nearest box (or the ground) is from a point, `most` at the most; 0 inside one. */
  away(x: number, y: number, z: number, most: number): number {
    let best = most;
    // (Most of a campus is built above its highest ground, where there is no need to ask.)
    if (this.ground && y < this.top + most) {
      const g = this.ground(x, z);
      if (g !== null) best = Math.min(best, Math.max(0, y - g));
    }
    const near = this.cells.get(cell(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL)));
    if (!near || best <= 0) return best;
    let b2 = best * best;
    for (let i = 0; i < near.length; i++) {
      const d2 = gap2(near[i]!, x, y, z);
      if (d2 < b2) b2 = d2;
    }
    return Math.sqrt(b2);
  }

  /** Whether anything is straight overhead within 20 m. */
  roofed(x: number, y: number, z: number): boolean {
    const [i, k] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const from = Math.floor(y / CELL);
    for (let c = from; c < from + 8; c++) {
      const near = this.cells.get(cell(i, c, k));
      for (const s of near ?? []) {
        if (!s.r) {
          if (s.y + s.b > y && Math.abs(x - s.x) <= s.a && Math.abs(z - s.z) <= s.c) return true;
        } else for (let up = 0; up < CELL; up += 0.25) if (c * CELL + up > y && gap2(s, x, c * CELL + up, z) === 0) return true;
      }
    }
    return false;
  }

  /** Whether a point is well inside a box. */
  private inside(x: number, y: number, z: number): boolean {
    for (const s of this.cells.get(cell(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL))) ?? []) if (gap2(s, x, y, z, -SKIN) === 0) return true;
    return false;
  }

  /** The share of the light a point of a face keeps: 1 in the open; BURIED inside another box. */
  light(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    // (The far look's ball holds the nearer one's: nothing in it, nothing in that.)
    const far = this.away(x + nx * REACH, y + ny * REACH, z + nz * REACH, REACH);
    if (far >= REACH) return 1;
    const near = this.away(x + nx * NEAR, y + ny * NEAR, z + nz * NEAR, NEAR);
    if (near === 0 && this.inside(x + nx * SKIN * 2, y + ny * SKIN * 2, z + nz * SKIN * 2)) return BURIED;
    return 1 - (FAR_TAKES * (1 - far / REACH) + NEAR_TAKES * (1 - near / NEAR)) * this.strength;
  }
}

/** How far a point is from a box made `more` bigger all round, squared. */
function gap2(s: Solid, x: number, y: number, z: number, more = 0): number {
  let dx = x - s.x;
  let dy = y - s.y;
  let dz = z - s.z;
  const r = s.r;
  if (r) {
    const a = r[0]! * dx + r[1]! * dy + r[2]! * dz;
    const b = r[3]! * dx + r[4]! * dy + r[5]! * dz;
    dz = r[6]! * dx + r[7]! * dy + r[8]! * dz;
    dx = a;
    dy = b;
  }
  dx = Math.abs(dx) - s.a - more;
  dy = Math.abs(dy) - s.b - more;
  dz = Math.abs(dz) - s.c - more;
  return (dx > 0 ? dx * dx : 0) + (dy > 0 ? dy * dy : 0) + (dz > 0 ? dz * dz : 0);
}

const cell = (x: number, y: number, z: number): number => (x + 4096) * 67108864 + (y + 4096) * 8192 + (z + 4096);

/** World to box of a box tilted and turned (geometry.ts boxQuat): its own three axes, one a row. */
function turn(yaw: number, pitch: number, roll: number): number[] {
  const { x, y, z, w } = boxQuat(yaw, pitch, roll);
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y),
    2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x),
    2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y),
  ];
}

export interface Shaded {
  positions: ArrayLike<number>;
  normals: ArrayLike<number>;
  uvs: ArrayLike<number>;
  indices: ArrayLike<number>;
  /** The light each vertex keeps. */
  light: ArrayLike<number>;
}

/** Where a side this long may be cut, as shares of it: close by its ends, where faces meet others, and every three metres between. */
function places(length: number): number[] {
  const at = [0, 1];
  // (The nearer one on short sides too: over an arch a wall is pieces of half a metre beside whole ones, and must bend where they do.)
  for (const d of [NEAR, REACH]) if (length > d * (d === NEAR ? 1.3 : 2.5)) at.push(d / length, 1 - d / length);
  const between = length - 2 * REACH;
  const n = Math.floor(between / 3);
  for (let k = 1; k <= n; k++) at.push((REACH + (between * k) / (n + 1)) / length);
  return at.sort((a, b) => a - b);
}

/** The lines of a grid of light that are needed: one goes if the light along it is as good from the lines beside it. */
function needed(at: readonly number[], across: number, light: (i: number, k: number) => number, off: number, seam: number, joined: (i: number, k: number) => boolean): number[] {
  const keep = at.map((_, i) => i);
  /** How far off the light is without a kept line, against what is allowed: over 1, it stays. */
  const without = (n: number): number => {
    const [a, c] = [keep[n - 1]!, keep[n + 1]!];
    let worst = 0;
    // (Every line between the two that stay, gone ones too, so that small steps don't add up.)
    for (let b = a + 1; b < c; b++) {
      const w = (at[b]! - at[a]!) / (at[c]! - at[a]!);
      for (let k = 0; k < across; k++) {
        const wrong = Math.abs(light(b, k) - light(a, k) * (1 - w) - light(c, k) * w);
        if (wrong > off) return 2;
        worst = Math.max(worst, wrong / off);
        // (Where the wall goes on in another face, that one is cut elsewhere: both must be right there, or the seam is seen.)
        if (wrong > seam && (k === 0 || k === across - 1) && joined(b, k)) return 2;
      }
    }
    return worst;
  };
  // (The least needed first: of two lines close together, the one that matters stays. Taking one out touches only the two beside it.)
  const costs = keep.map((_, n) => (n > 0 && n < keep.length - 1 ? without(n) : 2));
  for (;;) {
    let which = 0;
    for (let n = keep.length - 2; n > 0; n--) if (costs[n]! <= 1 && (!which || costs[n]! < costs[which]!)) which = n;
    if (!which) break;
    keep.splice(which, 1);
    costs.splice(which, 1);
    if (which > 1) costs[which - 1] = without(which - 1);
    if (which < keep.length - 1) costs[which] = without(which);
  }
  return keep;
}

/** The rectangles of a mesh, found by place: whether a face goes on in another one of the same plane. */
class Faces {
  private cells: Map<number, number[]> | null = null;
  constructor(private readonly g: Omit<Shaded, 'light'>) {}

  private build(): Map<number, number[]> {
    const { positions: P, indices: ix } = this.g;
    const cells = new Map<number, number[]>();
    for (let i = 0; i + 5 < ix.length; i += 3) {
      if (ix[i + 3] !== ix[i] || ix[i + 5] !== ix[i + 1]) continue;
      const lo = [0, 0, 0];
      const hi = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const of = [ix[i]!, ix[i + 1]!, ix[i + 2]!, ix[i + 4]!].map((v) => P[v * 3 + k]!);
        lo[k] = Math.floor((Math.min(...of) - 0.05) / CELL);
        hi[k] = Math.floor((Math.max(...of) + 0.05) / CELL);
      }
      for (let x = lo[0]!; x <= hi[0]!; x++)
        for (let y = lo[1]!; y <= hi[1]!; y++)
          for (let z = lo[2]!; z <= hi[2]!; z++) {
            const key = cell(x, y, z);
            const at = cells.get(key);
            if (at) at.push(i);
            else cells.set(key, [i]);
          }
      i += 3;
    }
    return cells;
  }

  /** Whether one of them has the point on it, facing this way. */
  has(x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
    this.cells ??= this.build();
    const { positions: P, normals: N, indices: ix } = this.g;
    for (const i of this.cells.get(cell(Math.floor(x / CELL), Math.floor(y / CELL), Math.floor(z / CELL))) ?? []) {
      const a = ix[i]! * 3;
      if (N[a]! * nx + N[a + 1]! * ny + N[a + 2]! * nz < 0.999) continue;
      const [px, py, pz] = [x - P[a]!, y - P[a + 1]!, z - P[a + 2]!];
      if (Math.abs(px * nx + py * ny + pz * nz) > 0.005) continue;
      const on = (v: number): boolean => {
        const [sx, sy, sz] = [P[v]! - P[a]!, P[v + 1]! - P[a + 1]!, P[v + 2]! - P[a + 2]!];
        const s = (px * sx + py * sy + pz * sz) / (sx * sx + sy * sy + sz * sz);
        return s >= 0 && s <= 1;
      };
      if (on(ix[i + 2]! * 3) && on(ix[i + 4]! * 3)) return true;
    }
    return false;
  }
}

/** A face narrower than this (m) is a strip: a light for each end of it. */
const STRIP = 0.15;
/** The light of a point that lies inside another box, where nobody sees it. */
const BURIED = -1;

/**
 * Points buried in other boxes take the light of the last point in sight on the way to them, up or down their column, else along
 * their row: their dark mustn't spread to what is seen.
 */
function unbury(grid: Float32Array, sa: readonly number[], ta: readonly number[], at: (s: number, t: number) => number): void {
  if (!grid.includes(BURIED)) return;
  const wide = sa.length;
  const was = grid.slice();
  for (let y = 0; y < ta.length; y++)
    for (let x = 0; x < wide; x++) {
      const i = y * wide + x;
      if (was[i] !== BURIED) continue;
      let from = -1;
      for (let k = 1; from < 0 && k < Math.max(wide, ta.length); k++) {
        if (y >= k && was[i - k * wide] !== BURIED) from = i - k * wide;
        else if (y + k < ta.length && was[i + k * wide] !== BURIED) from = i + k * wide;
        else if (x >= k && was[i - k] !== BURIED) from = i - k;
        else if (x + k < wide && was[i + k] !== BURIED) from = i + k;
      }
      let light = from < 0 ? 1 : was[from]!;
      if (from >= 0) {
        let [s, t] = [sa[from % wide]!, ta[Math.floor(from / wide)]!];
        let [ds, dt] = [sa[x]! - s, ta[y]! - t];
        for (let n = 0; n < 4; n++) {
          ds /= 2;
          dt /= 2;
          const l = at(s + ds, t + dt);
          if (l === BURIED) continue;
          light = l;
          s += ds;
          t += dt;
        }
      }
      grid[i] = light;
    }
}

/** Numbers in a typed array that grows: the campus has a million points, and plain arrays pushed to one by one took as long as the shade. */
class Column<T extends Float32Array | Uint32Array> {
  length = 0;
  constructor(private of: T) {}
  add(v: number): void {
    if (this.length === this.of.length) {
      const more = new (this.of.constructor as new (n: number) => T)(Math.ceil(this.length * 1.5) + 64);
      more.set(this.of);
      this.of = more;
    }
    this.of[this.length++] = v;
  }
  done(): T {
    return this.of.subarray(0, this.length) as T;
  }
}

/** A mesh with its shade: each of its rectangles cut on a grid, finer where the shade bends; what is no rectangle stays as it is. */
export function shade(g: Omit<Shaded, 'light'>, solids: Solids): Shaded {
  const { positions: P, normals: N, uvs: U, indices: ix } = g;
  const size = P.length / 3;
  const positions = new Column(new Float32Array(size * 3));
  const normals = new Column(new Float32Array(size * 3));
  const uvs = new Column(new Float32Array(size * 2));
  const lights = new Column(new Float32Array(size));
  const indices = new Column(new Uint32Array(ix.length));
  const same = new Map<number, number>();
  const faces = new Faces(g);
  const corner = (v: number): number => {
    const had = same.get(v);
    if (had !== undefined) return had;
    const made = lights.length;
    for (let k = 0; k < 3; k++) {
      positions.add(P[v * 3 + k]!);
      normals.add(N[v * 3 + k]!);
    }
    uvs.add(U[v * 2]!);
    uvs.add(U[v * 2 + 1]!);
    lights.add(Math.abs(solids.light(P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!, N[v * 3]!, N[v * 3 + 1]!, N[v * 3 + 2]!)));
    same.set(v, made);
    return made;
  };
  for (let i = 0; i + 2 < ix.length; i += 3) {
    // (levelDrawing.ts faceArrays: a fan from a face's first corner, each triangle its far corner first.)
    const a = ix[i]!;
    const c = ix[i + 1]!;
    const b = ix[i + 2]!;
    // Two triangles, a c b and a d c, that make a parallelogram.
    const d = i + 5 < ix.length && ix[i + 3] === a && ix[i + 5] === c ? ix[i + 4]! : -1;
    let flat = d >= 0;
    for (let k = 0; k < 3 && flat; k++) flat = Math.abs(P[d * 3 + k]! - P[a * 3 + k]! - P[c * 3 + k]! + P[b * 3 + k]!) < 1e-3;
    if (!flat) {
      indices.add(corner(a));
      indices.add(corner(c));
      indices.add(corner(b));
      continue;
    }
    i += 3;
    const ax = P[a * 3]!;
    const ay = P[a * 3 + 1]!;
    const az = P[a * 3 + 2]!;
    const sx = P[b * 3]! - ax;
    const sy = P[b * 3 + 1]! - ay;
    const sz = P[b * 3 + 2]! - az;
    const tx = P[d * 3]! - ax;
    const ty = P[d * 3 + 1]! - ay;
    const tz = P[d * 3 + 2]! - az;
    const nx = N[a * 3]!;
    const ny = N[a * 3 + 1]!;
    const nz = N[a * 3 + 2]!;
    const wide = Math.sqrt(sx * sx + sy * sy + sz * sz);
    const high = Math.sqrt(tx * tx + ty * ty + tz * tz);
    const at = (s: number, t: number): number => solids.light(ax + sx * s + tx * t, ay + sy * s + ty * t, az + sz * s + tz * t, nx, ny, nz);
    let sa = ENDS;
    let ta = ENDS;
    let xs = BOTH;
    let ys = BOTH;
    let grid: ArrayLike<number>;
    if (Math.min(wide, high) < STRIP) {
      const [l = 1, m = 1] = (Math.max(wide, high) < 1 ? [at(0.5, 0.5)] : wide > high ? [at(0.05, 0.5), at(0.95, 0.5)] : [at(0.5, 0.05), at(0.5, 0.95)]).map(Math.abs);
      const far = Math.max(wide, high) < 1 ? l : m;
      grid = wide > high ? [l, far, l, far] : [l, l, far, far];
    } else {
      sa = places(wide);
      ta = places(high);
      const made = new Float32Array(sa.length * ta.length);
      for (let y = 0; y < ta.length; y++) for (let x = 0; x < sa.length; x++) made[y * sa.length + x] = at(sa[x]!, ta[y]!);
      unbury(made, sa, ta, at);
      const open = made.every((l) => l === 1);
      const roofed = open || solids.roofed(ax + (sx + tx) / 2 + nx * 0.6, ay + (sy + ty) / 2 + Math.max(ny, 0) * 0.6, az + (sz + tz) / 2 + nz * 0.6);
      const off = (!roofed ? CUT.sky : ny > 0.9 ? CUT.floor : CUT.off) * solids.strength;
      const seam = (roofed ? CUT.seam : CUT.sky) * solids.strength;
      // (Two centimetres past the edge.)
      const past = (s: number, t: number): boolean => faces.has(ax + sx * s + tx * t, ay + sy * s + ty * t, az + sz * s + tz * t, nx, ny, nz);
      xs = open ? [0, sa.length - 1] : needed(sa, ta.length, (x, y) => made[y * sa.length + x]!, off, seam, (x, y) => past(sa[x]!, y ? 1 + 0.02 / high : -0.02 / high));
      ys = open ? [0, ta.length - 1] : needed(ta, sa.length, (y, x) => made[y * sa.length + x]!, off, seam, (y, x) => past(x ? 1 + 0.02 / wide : -0.02 / wide, ta[y]!));
      grid = made;
    }
    const first = lights.length;
    for (const y of ys)
      for (const x of xs) {
        const s = sa[x]!;
        const t = ta[y]!;
        positions.add(ax + sx * s + tx * t);
        positions.add(ay + sy * s + ty * t);
        positions.add(az + sz * s + tz * t);
        normals.add(nx);
        normals.add(ny);
        normals.add(nz);
        for (let k = 0; k < 2; k++) uvs.add(U[a * 2 + k]! + (U[b * 2 + k]! - U[a * 2 + k]!) * s + (U[d * 2 + k]! - U[a * 2 + k]!) * t);
        lights.add(grid[y * sa.length + x]!);
      }
    for (let y = 0; y + 1 < ys.length; y++)
      for (let x = 0; x + 1 < xs.length; x++) {
        const q = first + y * xs.length + x;
        const r = q + xs.length;
        indices.add(q);
        indices.add(r + 1);
        indices.add(q + 1);
        indices.add(q);
        indices.add(r);
        indices.add(r + 1);
      }
  }
  return { positions: positions.done(), normals: normals.done(), uvs: uvs.done(), indices: indices.done(), light: lights.done() };
}
const ENDS: number[] = [0, 1];
const BOTH: number[] = [0, 1];

/** What a level's shade is worked out from, as it goes to the worker. */
export interface ShadeTask {
  boxes: Pick<WorldBox, 'min' | 'max' | 'yaw' | 'pitch' | 'roll'>[];
  terrain: TerrainData | null;
  strength: number;
  meshes: Omit<Shaded, 'light'>[];
}

export function shadeAll(task: ShadeTask): Shaded[] {
  const t = task.terrain;
  const top = t ? t.baseY + t.heights.reduce((a, h) => Math.max(a, h), -Infinity) / 100 : -Infinity;
  const solids = new Solids(task.boxes, t && ((x, z) => terrainHeightAt(t, x, z)), top, task.strength);
  return task.meshes.map((m) => shade(m, solids));
}

/** The meshes shared out between workers, each about as many triangles: by their numbers in the list, the biggest first. */
export function shares(meshes: ShadeTask['meshes'], workers: number): number[][] {
  const out = Array.from({ length: Math.max(1, Math.min(workers, meshes.length)) }, () => ({ of: [] as number[], size: 0 }));
  const order = meshes.map((m, i) => [i, m.indices.length] as const).sort((a, b) => b[1] - a[1]);
  for (const [i, size] of order) {
    const least = out.reduce((a, b) => (b.size < a.size ? b : a));
    least.of.push(i);
    least.size += size;
  }
  return out.map((o) => o.of);
}

function inWorker(task: ShadeTask): Promise<Shaded[]> {
  return new Promise<Shaded[]>((done, failed) => {
    const worker = new Worker(new URL('./bakedShadeWorker.ts', import.meta.url), { type: 'module', name: 'shade' });
    worker.onmessage = (e: MessageEvent<Shaded[]>) => (worker.terminate(), done(e.data));
    worker.onerror = (e) => (worker.terminate(), failed(new Error(e.message)));
    worker.postMessage(task);
  });
}

/** The same beside this thread, in two workers, while the level's pictures load; on it where there is no worker to be had. */
export async function shadeAside(task: ShadeTask): Promise<Shaded[]> {
  const parts = shares(task.meshes, 2);
  try {
    const made = await Promise.all(parts.map((of) => inWorker({ ...task, meshes: of.map((i) => task.meshes[i]!) })));
    const out: Shaded[] = [];
    parts.forEach((of, p) => of.forEach((i, k) => (out[i] = made[p]![k]!)));
    return out;
  } catch {
    return shadeAll(task);
  }
}
