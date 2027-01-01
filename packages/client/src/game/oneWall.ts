/**
 * Whether one wall of the level hides a whole player from a camera (docs/perf/2026-12-28-bodies-behind-walls;
 * `?perfoff=bodywalls`): that player's body needs neither its pose for this picture nor its draw.
 *
 * Nobody may come late round a corner, so nothing here goes by points or by what showed a moment ago. It is worked out: the
 * outline of the room a body can take up (meshSelection.ts BodyCull), seen from the camera, falls whole onto one flat wall (or
 * floor, or roof) without a hole there. Two walls that hide someone only together don't count, nor what can open, break or move
 * (doors, glass, lifts and breakable walls are drawn apart from the level).
 *
 * Only the walls the line from the camera to the body goes through are asked, and somebody whom none of them hides is asked
 * about again only SHOWN_REST pictures later: that costs a draw at most. Whoever is hidden is asked about every picture.
 */

/** A mesh of the level, in world space: its corners and triangles, all of them opaque; a face is a fan of triangles. */
export interface LevelFaces {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/** Walls smaller than this (m²) are left out: they hide a player only from close by. */
export const LEAST_WALL = 0.5;
/** Nearer than this to the camera's plane (m) nothing is worked out. */
const NEAR = 0.1;
/** Faces of a plane go into one piece if they lie in the same square of this size (m). */
const SQUARE = 24;
/** Pictures for which somebody no wall hides goes on being drawn before a wall is looked for again. */
export const SHOWN_REST = 6;
/** The steps (m) by which a place on a piece finds its row and column. */
export const STEP = 0.25;

/** The level's faces of one plane, in one square of the map. */
export interface FlatPiece {
  /** Its plane, n · p = d; it is drawn from the side n points to. */
  nx: number;
  ny: number;
  nz: number;
  d: number;
  /** Where its own two directions a and b lie in the world. */
  a: readonly [number, number, number];
  b: readonly [number, number, number];
  /** What it covers: rows and columns between these places along a and b, and for each field whether a face fills it. */
  as: Float32Array;
  bs: Float32Array;
  on: Uint8Array;
  /** The column (row) that the place STEP · i from the first one falls into, or the one before it. */
  col: Uint16Array;
  row: Uint16Array;
  /** The sphere that holds it, and its size (m²). */
  x: number;
  y: number;
  z: number;
  r: number;
  area: number;
}

type Way = [number, number, number];
interface Plane {
  n: Way;
  d: number;
  a: Way;
  b: Way;
  /** Each face: how many corners, then their places along a and b. */
  faces: number[][];
}

const dot = (u: Way, x: number, y: number, z: number) => u[0] * x + u[1] * y + u[2] * z;
const mm = (v: number) => Math.round(v * 1000) / 1000;

/** The level's flat pieces; worked out a step at a time (each `next` is a fraction of a millisecond). */
export function* findPieces(level: readonly LevelFaces[], least = LEAST_WALL): Generator<void, FlatPiece[]> {
  const planes = new Map<number, Plane>();
  for (const { positions: p, indices: ix } of level) {
    let read = 0;
    for (let t = 0; t + 2 < ix.length; ) {
      if (++read % 1000 === 0) yield;
      // A face: its first corner, then the others in turn (mapMeshes.ts FaceBuffer, levelDrawing.ts).
      const first = ix[t]!;
      const corners = [first, ix[t + 2]!, ix[t + 1]!];
      t += 3;
      while (t + 2 < ix.length && ix[t] === first && ix[t + 2] === corners[corners.length - 1]) corners.push(ix[t + 1]!), (t += 3);
      let nx = 0;
      let ny = 0;
      let nz = 0;
      const ax = p[3 * first]!;
      const ay = p[3 * first + 1]!;
      const az = p[3 * first + 2]!;
      for (let k = 1; k + 1 < corners.length; k++) {
        const b = 3 * corners[k]!;
        const c = 3 * corners[k + 1]!;
        const ux = p[b]! - ax;
        const uy = p[b + 1]! - ay;
        const uz = p[b + 2]! - az;
        const vx = p[c]! - ax;
        const vy = p[c + 1]! - ay;
        const vz = p[c + 2]! - az;
        nx += uy * vz - uz * vy;
        ny += uz * vx - ux * vz;
        nz += ux * vy - uy * vx;
      }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      if (l < 1e-5) continue;
      nx /= l;
      ny /= l;
      nz /= l;
      const d = nx * ax + ny * ay + nz * az;
      const sx = Math.floor(ax / SQUARE) & 63;
      const sz = Math.floor(az / SQUARE) & 63;
      const k = ((((Math.round(nx * 250) + 250) * 501 + Math.round(ny * 250) + 250) * 501 + Math.round(nz * 250) + 250) * 2 ** 14 + (Math.round(d * 50) & 16383)) * 4096 + sx * 64 + sz;
      let plane = planes.get(k);
      if (!plane) {
        // Its own two directions: level (or along x on a floor), and up the face; a turned floor or roof along its first side.
        const up = Math.abs(ny) > 0.999;
        let a: Way;
        if (!up) {
          const h = Math.sqrt(nx * nx + nz * nz);
          a = [nz / h, 0, -nx / h];
        } else {
          const c = 3 * corners[1]!;
          const x = p[c]! - ax;
          const z = p[c + 2]! - az;
          const h = Math.sqrt(x * x + z * z) || 1;
          a = Math.abs(x) < 1e-3 || Math.abs(z) < 1e-3 ? [1, 0, 0] : [x / h, 0, z / h];
        }
        planes.set(k, (plane = { n: [nx, ny, nz], d, a, b: [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]], faces: [] }));
      }
      const face: number[] = [];
      for (const c of corners) face.push(mm(dot(plane.a, p[3 * c]!, p[3 * c + 1]!, p[3 * c + 2]!)), mm(dot(plane.b, p[3 * c]!, p[3 * c + 1]!, p[3 * c + 2]!)));
      plane.faces.push(face);
    }
  }
  const out: FlatPiece[] = [];
  let work = 0;
  for (const plane of planes.values()) {
    if ((work += plane.faces.length) > 100) {
      work = 0;
      yield;
    }
    const piece = makePiece(plane, least);
    if (piece) out.push(piece);
  }
  return out;
}

function makePiece({ n, d, a, b, faces }: Plane, least: number): FlatPiece | null {
  const rects: number[] = [];
  let area = 0;
  let a0 = Infinity;
  let b0 = Infinity;
  let a1 = -Infinity;
  let b1 = -Infinity;
  for (const f of faces) {
    let size = 0;
    let fa0 = Infinity;
    let fb0 = Infinity;
    let fa1 = -Infinity;
    let fb1 = -Infinity;
    for (let i = 0; i < f.length; i += 2) {
      const j = i + 2 === f.length ? 0 : i + 2;
      size += f[i]! * f[j + 1]! - f[j]! * f[i + 1]!;
      fa0 = Math.min(fa0, f[i]!);
      fa1 = Math.max(fa1, f[i]!);
      fb0 = Math.min(fb0, f[i + 1]!);
      fb1 = Math.max(fb1, f[i + 1]!);
    }
    size = Math.abs(size) / 2;
    // Only level rectangles, what walls, floors and roofs are made of. (As large as the rectangle round it: it is that one.)
    if (size <= (fa1 - fa0) * (fb1 - fb0) - 0.002 * (fa1 - fa0 + fb1 - fb0)) continue;
    rects.push(fa0, fb0, fa1, fb1);
    area += size;
    a0 = Math.min(a0, fa0);
    a1 = Math.max(a1, fa1);
    b0 = Math.min(b0, fb0);
    b1 = Math.max(b1, fb1);
  }
  if (area < least) return null;
  const tidy = (at: 0 | 1) => {
    const v = new Set<number>();
    for (let i = at; i < rects.length; i += 2) v.add(rects[i]!);
    return [...v].sort((x, y) => x - y);
  };
  const as = tidy(0);
  const bs = tidy(1);
  const w = Math.max(0, as.length - 1);
  const h = Math.max(0, bs.length - 1);
  const on = new Uint8Array(w * h);
  const colOf = new Map(as.map((v, i) => [v, i]));
  const rowOf = new Map(bs.map((v, i) => [v, i]));
  for (let i = 0; i < rects.length; i += 4) {
    const x0 = colOf.get(rects[i]!)!;
    const x1 = colOf.get(rects[i + 2]!)!;
    for (let y = rowOf.get(rects[i + 1]!)!, y1 = rowOf.get(rects[i + 3]!)!; y < y1; y++) on.fill(1, y * w + x0, y * w + x1);
  }
  const steps = (v: number[]) => {
    const out = new Uint16Array(v.length ? Math.ceil((v[v.length - 1]! - v[0]!) / STEP) + 1 : 0);
    for (let i = 0, k = 0; i < out.length; i++) {
      while (k + 2 < v.length && v[k + 1]! <= v[0]! + i * STEP) k++;
      out[i] = k;
    }
    return out;
  };
  const ma = (a0 + a1) / 2;
  const mb = (b0 + b1) / 2;
  const at = (k: 0 | 1 | 2) => a[k] * ma + b[k] * mb + n[k] * d;
  return {
    nx: n[0],
    ny: n[1],
    nz: n[2],
    d,
    a,
    b,
    as: Float32Array.from(as),
    bs: Float32Array.from(bs),
    on,
    col: steps(as),
    row: steps(bs),
    x: at(0),
    y: at(1),
    z: at(2),
    r: Math.hypot(a1 - a0, b1 - b0) / 2,
    area,
  };
}

/** The pieces of one square of the map, and the sphere that holds them. */
export interface Square {
  pieces: FlatPiece[];
  x: number;
  y: number;
  z: number;
  r: number;
}

/** The pieces by the square of the map they lie in. */
export function squaresOf(pieces: readonly FlatPiece[]): Square[] {
  const at = new Map<string, FlatPiece[]>();
  for (const p of pieces) {
    const k = `${Math.floor(p.x / SQUARE)},${Math.floor(p.z / SQUARE)}`;
    const list = at.get(k);
    if (list) list.push(p);
    else at.set(k, [p]);
  }
  return [...at.values()].map((list) => {
    // (Large ones hide more often.)
    list.sort((p, q) => q.area - p.area);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of list) [p.x, p.y, p.z].forEach((v, i) => ((lo[i] = Math.min(lo[i]!, v - p.r)), (hi[i] = Math.max(hi[i]!, v + p.r))));
    return { pieces: list, x: (lo[0]! + hi[0]!) / 2, y: (lo[1]! + hi[1]!) / 2, z: (lo[2]! + hi[2]!) / 2, r: Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 };
  });
}

/** The room a body can take up: `half` round its middle, `down` below and `up` above its place. */
export interface Room {
  x: number;
  y: number;
  z: number;
  half: number;
  up: number;
  down: number;
}

interface Found {
  wall: FlatPiece | null;
  rest: number;
}

/** The level's walls: gathered a little at a time after a load, then asked whether one of them hides a body from a camera. */
export class OneWall {
  private work: Generator<void, FlatPiece[]> | null;
  /** The walls as gathered (behindWalls.ts draws them too). */
  squares: readonly Square[] = [];
  /** What a camera last found for each body: the wall that hides it, or for how many more pictures none is looked for. */
  private readonly last = new WeakMap<object, WeakMap<object, Found>>();
  private found: WeakMap<object, Found> | null = null;
  /** So that not all of them are asked about in the same picture. */
  private turn = 0;
  private readonly box = new Float64Array(6);
  private readonly m = new Float64Array(16);
  private x = 0;
  private y = 0;
  private z = 0;
  private near = NEAR;

  /** `faces`: the level's walls, floors and roofs, opaque and never changing (MapStyler.wallFaces). */
  constructor(faces: readonly LevelFaces[]) {
    this.work = findPieces(faces);
  }

  /** The walls are gathered (nobody is hidden before). */
  get ready(): boolean {
    return !this.work;
  }

  /** Go on gathering the walls for about `ms`. */
  gather(ms: number, now: () => number = () => performance.now()): void {
    const end = now() + ms;
    while (this.work && now() < end) {
      const step = this.work.next();
      if (!step.done) continue;
      this.squares = squaresOf(step.value);
      this.work = null;
    }
  }

  /** The camera asked for from now on, by its view and projection (Babylon's transform matrix). False: not a camera with a place. */
  look(camera: { minZ: number }, transform: ArrayLike<number>): boolean {
    const { m } = this;
    for (let i = 0; i < 16; i++) m[i] = transform[i]!;
    // The camera's place: the one point that the matrix's columns for across, up and along the view all make 0.
    const [a, b, c, d, e, f, g, h, i] = [m[0]!, m[4]!, m[8]!, m[1]!, m[5]!, m[9]!, m[3]!, m[7]!, m[11]!];
    const [x, y, w] = [m[12]!, m[13]!, m[15]!];
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (!(Math.abs(det) > 1e-12)) return false;
    this.x = -(x * (e * i - f * h) + y * (c * h - b * i) + w * (b * f - c * e)) / det;
    this.y = -(x * (f * g - d * i) + y * (a * i - c * g) + w * (c * d - a * f)) / det;
    this.z = -(x * (d * h - e * g) + y * (b * g - a * h) + w * (a * e - b * d)) / det;
    this.near = Math.max(NEAR, camera.minZ);
    let found = this.last.get(camera);
    if (!found) this.last.set(camera, (found = new WeakMap()));
    this.found = found;
    return true;
  }

  /** Whether one wall hides all the room of `body` from the camera that looked last. */
  hides(body: object, room: Room): boolean {
    const before = this.found?.get(body);
    if (before && !before.wall && before.rest-- > 0) return false;
    const { box } = this;
    box[0] = room.x - room.half;
    box[1] = room.y - room.down;
    box[2] = room.z - room.half;
    box[3] = room.x + room.half;
    box[4] = room.y + room.up;
    box[5] = room.z + room.half;
    if (before?.wall && this.covers(before.wall, box)) return true;
    const was: Found = before ?? { wall: null, rest: 0 };
    if (!before) this.found?.set(body, was);
    was.wall = this.find(box);
    if (!was.wall) was.rest = SHOWN_REST - 1 - (this.turn++ % 3);
    return was.wall !== null;
  }

  /** A wall that hides the box alone. The line to the box's middle goes through it, so only the walls along that line are asked. */
  private find(b: Float64Array): FlatPiece | null {
    const { x: ex, y: ey, z: ez } = this;
    const dx = (b[0]! + b[3]!) / 2 - ex;
    const dy = (b[1]! + b[4]!) / 2 - ey;
    const dz = (b[2]! + b[5]!) / 2 - ez;
    const l2 = dx * dx + dy * dy + dz * dz;
    if (l2 < 1e-6) return null;
    for (const s of this.squares) {
      const t = Math.max(0, Math.min(1, ((s.x - ex) * dx + (s.y - ey) * dy + (s.z - ez) * dz) / l2));
      const sx = ex + dx * t - s.x;
      const sy = ey + dy * t - s.y;
      const sz = ez + dz * t - s.z;
      if (sx * sx + sy * sy + sz * sz > s.r * s.r) continue;
      for (const p of s.pieces) {
        // Only from the side it is drawn from, and on to its other side.
        const before = p.nx * ex + p.ny * ey + p.nz * ez - p.d;
        if (before < 0.01) continue;
        const along = p.nx * dx + p.ny * dy + p.nz * dz;
        if (before + along >= 0) continue;
        const u = -before / along;
        const qx = ex + dx * u - p.x;
        const qy = ey + dy * u - p.y;
        const qz = ez + dz * u - p.z;
        if (qx * qx + qy * qy + qz * qz <= p.r * p.r && this.covers(p, b)) return p;
      }
    }
    return null;
  }

  /** Whether every line from the camera to the box goes through a filled field of `p`. */
  private covers(p: FlatPiece, b: ArrayLike<number>): boolean {
    const w = p.as.length - 1;
    const h = p.bs.length - 1;
    if (w < 1 || h < 1) return false;
    const { m, near } = this;
    const { nx, ny, nz, d, a, b: up, as, bs, on, col, row } = p;
    const ex = this.x;
    const ey = this.y;
    const ez = this.z;
    const before = nx * ex + ny * ey + nz * ez - d;
    if (before < 0.01) return false;
    const ea = a[0] * ex + a[1] * ey + a[2] * ez;
    const eb = up[0] * ex + up[1] * ey + up[2] * ez;
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (let c = 0; c < 8; c++) {
      const x = b[c & 1 ? 3 : 0]!;
      const y = b[c & 2 ? 4 : 1]!;
      const z = b[c & 4 ? 5 : 2]!;
      const behind = d - (nx * x + ny * y + nz * z);
      if (behind <= 0) return false;
      // Where the line from the eye to this corner goes through the wall: so far along it.
      const t = before / (before + behind);
      // (Not where the camera's near plane cuts the wall away.)
      if ((x * m[3]! + y * m[7]! + z * m[11]! + m[15]!) * t < near) return false;
      const pa = ea + (a[0] * x + a[1] * y + a[2] * z - ea) * t;
      const pb = eb + (up[0] * x + up[1] * y + up[2] * z - eb) * t;
      if (pa < a0) a0 = pa;
      if (pa > a1) a1 = pa;
      if (pb < b0) b0 = pb;
      if (pb > b1) b1 = pb;
      if (a0 < as[0]! || a1 > as[w]! || b0 < bs[0]! || b1 > bs[h]!) return false;
    }
    let c0 = col[((a0 - as[0]!) / STEP) | 0]!;
    while (c0 + 1 < w && as[c0 + 1]! <= a0) c0++;
    let r0 = row[((b0 - bs[0]!) / STEP) | 0]!;
    while (r0 + 1 < h && bs[r0 + 1]! <= b0) r0++;
    for (let r = r0; r < h && bs[r]! < b1; r++) for (let c = c0; c < w && as[c]! < a1; c++) if (!on[r * w + c]) return false;
    return true;
  }
}
