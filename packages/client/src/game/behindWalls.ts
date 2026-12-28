/**
 * What stands behind the level's walls (docs/perf/2026-12-28-stj-frames, "Behind walls"; `?perfoff=behindwalls`).
 *
 * A match draws whatever a camera's view reaches, also what a hall hides: at St. Jasper's more than half of the batches in a
 * still picture have nothing to see. This works out, for one camera and one picture, which places the level hides: its flat
 * faces (walls, floors, roofs: gathered once, when the level is built) are drawn into a small depth picture on the page's side,
 * and a box is hidden if every point it could cover, and one more all round, holds a face nearer than the box's nearest corner.
 *
 * The picture is one of points, so a gap narrower than the space between two points (a few pixels) can fall between them. The
 * points move a little every picture, so over eight pictures no gap of a pixel is missed, and whoever asks keeps drawing what
 * was seen a moment ago (HOLD): nothing flickers. What comes out from behind a corner is told of before it shows (the point all
 * round).
 *
 * The level's faces never change in a match: walls that can break, doors, glass and lifts are drawn apart and hide nothing here.
 * A face hides only from the side it is drawn from.
 */

/** A mesh of the level, in world space: its corners and triangles, all of them opaque; a face is a fan of triangles. */
export interface LevelFaces {
  positions: ArrayLike<number>;
  indices: ArrayLike<number>;
}

/** The depth picture's size (points). */
export const HIDING_WIDTH = 256;
export const HIDING_HEIGHT = 128;
/** Pieces smaller than this (m²) are left out. */
export const LEAST_FACE = 0.3;
/** At most this many pieces are drawn a picture, those that look largest first. */
export const MOST_FACES = 800;
/** A piece must look at least this large (points, about). */
const LEAST_POINTS = 1;
/** Nearer than this to the camera's plane (m) nothing is worked out. */
const NEAR = 0.1;
/** Faces of a plane go into one piece if they lie in the same square of this size (m). */
const SQUARE = 24;
/** The steps (m) by which a place on a piece finds its row and column. */
const STEP = 0.25;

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
  /** Faces that aren't level rectangles: their corners along a and b, each list closed by its count at the front. */
  others: Float32Array[];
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
export function* findPieces(level: readonly LevelFaces[], least = LEAST_FACE): Generator<void, FlatPiece[]> {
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
  const others: Float32Array[] = [];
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
    area += size;
    a0 = Math.min(a0, fa0);
    a1 = Math.max(a1, fa1);
    b0 = Math.min(b0, fb0);
    b1 = Math.max(b1, fb1);
    // (As large as the rectangle round it: it is that rectangle.)
    if (size > (fa1 - fa0) * (fb1 - fb0) - 0.002 * (fa1 - fa0 + fb1 - fb0)) rects.push(fa0, fb0, fa1, fb1);
    else if (size > least / 4) others.push(Float32Array.from(f));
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
    others,
    x: at(0),
    y: at(1),
    z: at(2),
    r: Math.hypot(a1 - a0, b1 - b0) / 2,
    area,
  };
}

/** All of findPieces at once. */
export function flatPieces(level: readonly LevelFaces[], least = LEAST_FACE): FlatPiece[] {
  const work = findPieces(level, least);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** The points' shift in eight pictures, in parts of the space between two. */
const SHIFTS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [((i * 5) % 8) / 8 - 0.4375, ((i * 3) % 8) / 8 - 0.4375] as const);
/** After this many pictures the points stand where they stood. */
export const SHIFT_ROUND = SHIFTS.length;

/** The pieces of one square of the map, largest first, and the sphere that holds them. */
export interface WallSquare {
  pieces: FlatPiece[];
  x: number;
  y: number;
  z: number;
  r: number;
}

/** The pieces by the square of the map they lie in. */
export function wallSquares(pieces: readonly FlatPiece[]): WallSquare[] {
  const squares = new Map<string, FlatPiece[]>();
  for (const p of pieces) {
    const k = `${Math.floor(p.x / SQUARE)},${Math.floor(p.z / SQUARE)}`;
    const at = squares.get(k);
    if (at) at.push(p);
    else squares.set(k, [p]);
  }
  return [...squares.values()].map((list) => {
    list.sort((p, q) => q.area - p.area);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of list) [p.x, p.y, p.z].forEach((v, i) => ((lo[i] = Math.min(lo[i]!, v - p.r)), (hi[i] = Math.max(hi[i]!, v + p.r))));
    return { pieces: list, x: (lo[0]! + hi[0]!) / 2, y: (lo[1]! + hi[1]!) / 2, z: (lo[2]! + hi[2]!) / 2, r: Math.hypot(hi[0]! - lo[0]!, hi[1]! - lo[1]!, hi[2]! - lo[2]!) / 2 };
  });
}

/** BehindWalls.sees: something of it can show; it lies beside the view; the level hides it. */
export const SHOWS = 0;
export const BESIDE = 1;
export const BEHIND = 2;

/** The depth picture of one camera: `look` draws it, `sees` asks it. */
export class BehindWalls {
  /** 1 / distance along the view of the nearest face at each point (0: none). */
  readonly depth: Float32Array;
  /** The least of that over squares of 8 points. */
  private readonly blocks: Float32Array;
  private readonly m = new Float64Array(16);
  /** The camera's place; the way (1 m along the view) to the picture's first point, and from one point to the next. */
  private readonly eye = new Float64Array(3);
  private readonly ray = new Float64Array(9);
  private readonly picked: FlatPiece[] = [];
  /** Each picked piece's distance (its near side, about) and how large it looks. */
  private readonly far: Float32Array;
  private readonly score: Float32Array;
  private readonly order: number[] = [];
  private readonly poly = new Float64Array(64);
  private readonly cut = new Float64Array(72);
  private readonly from: Int32Array;
  private readonly to: Int32Array;
  private y0 = 0;
  private y1 = -1;
  private turn = 0;
  /** Faces nearer than this along the view aren't drawn (the camera's near plane). */
  private near = NEAR;
  private shiftX = 0;
  private shiftY = 0;

  constructor(
    private readonly squares: readonly WallSquare[],
    readonly width = HIDING_WIDTH,
    readonly height = HIDING_HEIGHT,
    private readonly most = MOST_FACES,
  ) {
    this.depth = new Float32Array(width * height);
    this.blocks = new Float32Array((width >> 3) * (height >> 3));
    this.from = new Int32Array(height);
    this.to = new Int32Array(height);
    const count = squares.reduce((n, q) => n + q.pieces.length, 0);
    this.far = new Float32Array(count);
    this.score = new Float32Array(count);
  }

  /** Pieces drawn into the last picture. */
  get drawn(): number {
    return this.order.length;
  }

  /** Work out the picture for a camera's view and projection (Babylon's transform matrix, any perspective one). `near`: its near plane. */
  look(transform: ArrayLike<number>, near = NEAR): void {
    this.near = Math.max(NEAR, near);
    const { m, eye, ray, width: W, height: H } = this;
    for (let i = 0; i < 16; i++) m[i] = transform[i]!;
    this.depth.fill(0);
    this.order.length = 0;
    const shift = SHIFTS[this.turn++ % SHIFTS.length]!;
    this.shiftX = shift[0];
    this.shiftY = shift[1];
    // The way w to a place (X, Y) of the picture: w·x' = X, w·y' = Y, w·w' = 1 with x', y', w' the matrix's columns.
    const [a, b, c, d, e, f, g, h, i] = [m[0]!, m[4]!, m[8]!, m[1]!, m[5]!, m[9]!, m[3]!, m[7]!, m[11]!];
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (Math.abs(det) > 1e-12) {
      const x0 = (1 + 2 * this.shiftX) / W - 1;
      const y0 = (1 + 2 * this.shiftY) / H - 1;
      const way = (r: number, ix: number, iy: number, iw: number) => {
        eye[r] = -(ix * m[12]! + iy * m[13]! + iw * m[15]!) / det;
        ray[r] = (iw + ix * x0 + iy * y0) / det;
        ray[3 + r] = (ix * 2) / W / det;
        ray[6 + r] = (iy * 2) / H / det;
      };
      way(0, e * i - f * h, c * h - b * i, b * f - c * e);
      way(1, f * g - d * i, a * i - c * g, c * d - a * f);
      way(2, d * h - e * g, b * g - a * h, a * e - b * d);
      this.pick();
      for (const k of this.order) this.draw(this.picked[k]!);
    }
    this.sum();
  }

  /** The pieces that look largest from here, near ones first. */
  private pick(): void {
    const { m, picked, far, score, order } = this;
    const [ex, ey, ez] = [this.eye[0]!, this.eye[1]!, this.eye[2]!];
    const [m0, m1, m3, m4, m5, m7, m8, m9, m11, m12, m13, m15] = [m[0]!, m[1]!, m[3]!, m[4]!, m[5]!, m[7]!, m[8]!, m[9]!, m[11]!, m[12]!, m[13]!, m[15]!];
    const scale = (Math.hypot(m0, m4, m8) * Math.hypot(m1, m5, m9) * this.width * this.height) / 4;
    const lx = Math.hypot(m0 + m3, m4 + m7, m8 + m11);
    const rx = Math.hypot(m0 - m3, m4 - m7, m8 - m11);
    const ly = Math.hypot(m1 + m3, m5 + m7, m9 + m11);
    const ry = Math.hypot(m1 - m3, m5 - m7, m9 - m11);
    let n = 0;
    for (const s of this.squares) {
      const away = Math.hypot(s.x - ex, s.y - ey, s.z - ez) - s.r;
      {
        const { x: px, y: py, z: pz, r } = s;
        const w = px * m3 + py * m7 + pz * m11 + m15;
        const x = px * m0 + py * m4 + pz * m8 + m12;
        const y = px * m1 + py * m5 + pz * m9 + m13;
        if (w < NEAR - r || x + w < -lx * r || w - x < -rx * r || y + w < -ly * r || w - y < -ry * r) continue;
      }
      // (Largest first: once one can't look large enough from the square's near side, none after it can.)
      const need = away > 0 ? (LEAST_POINTS * away * away) / scale : 0;
      for (const p of s.pieces) {
        if (p.area < need) break;
        // Only from the side it is drawn from.
        const before = p.nx * ex + p.ny * ey + p.nz * ez - p.d;
        if (before < 0.01) continue;
        const { x: px, y: py, z: pz, r } = p;
        const w = px * m3 + py * m7 + pz * m11 + m15;
        if (w < NEAR - r) continue;
        const x = px * m0 + py * m4 + pz * m8 + m12;
        const y = px * m1 + py * m5 + pz * m9 + m13;
        if (x + w < -lx * r || w - x < -rx * r || y + w < -ly * r || w - y < -ry * r) continue;
        const dx = px - ex;
        const dy = py - ey;
        const dz = pz - ez;
        const l = Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 0.5);
        const looks = l < r ? 1e6 / l : (p.area * scale * before) / (l * l * l);
        if (looks < LEAST_POINTS) continue;
        picked[n] = p;
        far[n] = l - r / 2;
        score[n] = looks;
        order.push(n++);
      }
    }
    if (n > this.most) {
      order.sort((i, j) => score[j]! - score[i]!);
      order.length = this.most;
    }
    order.sort((i, j) => far[i]! - far[j]!);
  }

  private draw(p: FlatPiece): void {
    const { eye, ray, depth, poly, from, to, width: W } = this;
    const { nx, ny, nz, as, bs, on, col, row } = p;
    // Over the picture 1 / distance grows evenly on a plane, and so do a and b (less the camera's) times it.
    const off = p.d - (nx * eye[0]! + ny * eye[1]! + nz * eye[2]!);
    const i0 = (nx * ray[0]! + ny * ray[1]! + nz * ray[2]!) / off;
    const ix = (nx * ray[3]! + ny * ray[4]! + nz * ray[5]!) / off;
    const iy = (nx * ray[6]! + ny * ray[7]! + nz * ray[8]!) / off;
    const w = as.length - 1;
    const h = bs.length - 1;
    if (w > 0 && h > 0) {
      const a0 = as[0]!;
      const b0 = bs[0]!;
      poly[0] = poly[6] = a0;
      poly[1] = poly[3] = b0;
      poly[2] = poly[4] = as[w]!;
      poly[5] = poly[7] = bs[h]!;
      this.outline(p, 4);
      if (w === 1 && h === 1) this.whole(i0, ix, iy);
      else {
        const { a, b } = p;
        const ea = a[0] * eye[0]! + a[1] * eye[1]! + a[2] * eye[2]! - a0;
        const eb = b[0] * eye[0]! + b[1] * eye[1]! + b[2] * eye[2]! - b0;
        const u0 = a[0] * ray[0]! + a[1] * ray[1]! + a[2] * ray[2]!;
        const ux = a[0] * ray[3]! + a[1] * ray[4]! + a[2] * ray[5]!;
        const uy = a[0] * ray[6]! + a[1] * ray[7]! + a[2] * ray[8]!;
        const v0 = b[0] * ray[0]! + b[1] * ray[1]! + b[2] * ray[2]!;
        const vx = b[0] * ray[3]! + b[1] * ray[4]! + b[2] * ray[5]!;
        const vy = b[0] * ray[6]! + b[1] * ray[7]! + b[2] * ray[8]!;
        const lastCol = col.length - 1;
        const lastRow = row.length - 1;
        for (let y = this.y0; y <= this.y1; y++) {
          const i = i0 + iy * y;
          const u = u0 + uy * y;
          const v = v0 + vy * y;
          for (let x = from[y]!, x1 = to[y]!, o = y * W + x; x <= x1; x++, o++) {
            const near = i + ix * x;
            if (near <= depth[o]!) continue;
            const s = 1 / near;
            const pa = ea + (u + ux * x) * s;
            const pb = eb + (v + vx * x) * s;
            let k = (pa / STEP) | 0;
            let c = col[k < 0 ? 0 : k > lastCol ? lastCol : k]!;
            while (c + 1 < w && as[c + 1]! - a0 <= pa) c++;
            k = (pb / STEP) | 0;
            let r = row[k < 0 ? 0 : k > lastRow ? lastRow : k]!;
            while (r + 1 < h && bs[r + 1]! - b0 <= pb) r++;
            if (on[r * w + c]) depth[o] = near;
          }
        }
      }
    }
    for (const f of p.others) {
      poly.set(f);
      this.outline(p, f.length / 2);
      this.whole(i0, ix, iy);
    }
  }

  /** Draw all points of the outline just worked out. */
  private whole(i0: number, ix: number, iy: number): void {
    const { depth, from, to, width: W } = this;
    for (let y = this.y0; y <= this.y1; y++) {
      const i = i0 + iy * y;
      for (let x = from[y]!, x1 = to[y]!, o = y * W + x; x <= x1; x++, o++) {
        const near = i + ix * x;
        if (near > depth[o]!) depth[o] = near;
      }
    }
  }

  /** The points inside a face (`count` corners along a and b in `poly`): rows y0 to y1, in each `from` to `to`. */
  private outline(p: FlatPiece, count: number): void {
    const { m, poly, cut, from, to, width: W, height: H } = this;
    const { a, b } = p;
    this.y0 = 0;
    this.y1 = -1;
    const ox = p.nx * p.d;
    const oy = p.ny * p.d;
    const oz = p.nz * p.d;
    // On the picture a point's place is its number: the first at 0.
    const px = W / 2 - 0.5 - this.shiftX;
    const py = H / 2 - 0.5 - this.shiftY;
    const m3 = m[3]!;
    const m7 = m[7]!;
    const m11 = m[11]!;
    const mx = (m[0]! * W) / 2 + m3 * px;
    const my = (m[4]! * W) / 2 + m7 * px;
    const mz = (m[8]! * W) / 2 + m11 * px;
    const nx = (m[1]! * H) / 2 + m3 * py;
    const ny = (m[5]! * H) / 2 + m7 * py;
    const nz = (m[9]! * H) / 2 + m11 * py;
    const wo = ox * m3 + oy * m7 + oz * m11 + m[15]!;
    const wa = a[0] * m3 + a[1] * m7 + a[2] * m11;
    const wb = b[0] * m3 + b[1] * m7 + b[2] * m11;
    const xo = ox * mx + oy * my + oz * mz + (m[12]! * W) / 2 + m[15]! * px;
    const xa = a[0] * mx + a[1] * my + a[2] * mz;
    const xb = b[0] * mx + b[1] * my + b[2] * mz;
    const yo = ox * nx + oy * ny + oz * nz + (m[13]! * H) / 2 + m[15]! * py;
    const ya = a[0] * nx + a[1] * ny + a[2] * nz;
    const yb = b[0] * nx + b[1] * ny + b[2] * nz;
    // The corners on the picture, cut off at the camera's near plane.
    const least = this.near;
    let n = 0;
    let low = Infinity;
    let top = -Infinity;
    let pa = poly[2 * count - 2]!;
    let pb = poly[2 * count - 1]!;
    let pw = wo + wa * pa + wb * pb;
    for (let k = 0; k < count; k++) {
      const qa = poly[2 * k]!;
      const qb = poly[2 * k + 1]!;
      const qw = wo + wa * qa + wb * qb;
      if (pw < least !== qw < least) {
        const t = (least - pw) / (qw - pw);
        const ca = pa + (qa - pa) * t;
        const cb = pb + (qb - pb) * t;
        const y = (yo + ya * ca + yb * cb) / least;
        cut[2 * n] = (xo + xa * ca + xb * cb) / least;
        cut[2 * n++ + 1] = y;
        if (y < low) low = y;
        if (y > top) top = y;
      }
      if (qw >= least) {
        const y = (yo + ya * qa + yb * qb) / qw;
        cut[2 * n] = (xo + xa * qa + xb * qb) / qw;
        cut[2 * n++ + 1] = y;
        if (y < low) low = y;
        if (y > top) top = y;
      }
      pa = qa;
      pb = qb;
      pw = qw;
    }
    if (n < 3) return;
    this.y0 = Math.max(0, Math.ceil(low));
    this.y1 = Math.min(H - 1, Math.floor(top));
    for (let y = this.y0; y <= this.y1; y++) {
      let left = Infinity;
      let right = -Infinity;
      for (let k = 0, j = n - 1; k < n; j = k++) {
        const v0 = cut[2 * j + 1]!;
        const v1 = cut[2 * k + 1]!;
        if (v0 <= y === v1 <= y) continue;
        const x = cut[2 * j]! + ((cut[2 * k]! - cut[2 * j]!) * (y - v0)) / (v1 - v0);
        if (x < left) left = x;
        if (x > right) right = x;
      }
      from[y] = left > 0 ? (left < W ? Math.ceil(left) : W) : 0;
      to[y] = right < W - 1 ? (right > -1 ? Math.floor(right) : -1) : W - 1;
    }
  }

  private sum(): void {
    const { depth, blocks, width: W } = this;
    const across = W >> 3;
    for (let b = 0; b < blocks.length; b++) {
      const first = Math.floor(b / across) * 8 * W + (b % across) * 8;
      let least = Infinity;
      for (let y = 0; y < 8 && least > 0; y++) for (let x = 0, o = first + y * W; x < 8; x++, o++) if (depth[o]! < least) least = depth[o]!;
      blocks[b] = least;
    }
  }

  /**
   * Whether anything of the box `b[i]`..`b[i + 5]` (its least corner, then its greatest) can show in the camera's picture: it can
   * (SHOWS), it lies beside the view or behind the camera (BESIDE), or the level stands before all of it (BEHIND). `round`: how
   * many points further out all round are asked too.
   */
  sees(b: ArrayLike<number>, i = 0, round = 1): 0 | 1 | 2 {
    const { m, depth, blocks, width: W, height: H } = this;
    let left = Infinity;
    let right = -Infinity;
    let low = Infinity;
    let top = -Infinity;
    let near = Infinity;
    let far = -Infinity;
    for (let c = 0; c < 8; c++) {
      const x = b[i + (c & 1 ? 3 : 0)]!;
      const y = b[i + (c & 2 ? 4 : 1)]!;
      const z = b[i + (c & 4 ? 5 : 2)]!;
      const w = x * m[3]! + y * m[7]! + z * m[11]! + m[15]!;
      if (w < near) near = w;
      if (w > far) far = w;
      if (w < NEAR) continue;
      const px = (x * m[0]! + y * m[4]! + z * m[8]! + m[12]!) / w;
      const py = (x * m[1]! + y * m[5]! + z * m[9]! + m[13]!) / w;
      if (px < left) left = px;
      if (px > right) right = px;
      if (py < low) low = py;
      if (py > top) top = py;
    }
    if (far <= 0) return BESIDE;
    if (!(near >= NEAR)) return SHOWS;
    if (left > 1 || right < -1 || low > 1 || top < -1) return BESIDE;
    const px = W / 2 - 0.5 - this.shiftX;
    const py = H / 2 - 0.5 - this.shiftY;
    const x0 = Math.max(0, Math.min(W - 1, Math.ceil((left * W) / 2 + px) - round));
    const x1 = Math.max(0, Math.min(W - 1, Math.floor((right * W) / 2 + px) + round));
    const y0 = Math.max(0, Math.min(H - 1, Math.ceil((low * H) / 2 + py) - round));
    const y1 = Math.max(0, Math.min(H - 1, Math.floor((top * H) / 2 + py) + round));
    const need = 1 / near;
    for (let by = y0 >> 3; by <= y1 >> 3; by++) {
      for (let bx = x0 >> 3; bx <= x1 >> 3; bx++) {
        if (blocks[by * (W >> 3) + bx]! > need) continue;
        const ye = Math.min(y1, 8 * by + 7);
        const xe = Math.min(x1, 8 * bx + 7);
        for (let y = Math.max(y0, 8 * by); y <= ye; y++) for (let x = Math.max(x0, 8 * bx); x <= xe; x++) if (!(depth[y * W + x]! > need)) return SHOWS;
      }
    }
    return BEHIND;
  }

  /**
   * A wall that hides the whole box on its own (`last`: the one that did a moment ago, asked first), or null. Not by points but
   * worked out: the box's outline, seen from the camera, falls onto filled fields of that wall alone, so no slit, however
   * narrow, can show any of it. For whoever must never come late: a player.
   */
  covering(b: ArrayLike<number>, i = 0, last: FlatPiece | null = null): FlatPiece | null {
    if (last && this.covers(last, b, i)) return last;
    for (const k of this.order) {
      const p = this.picked[k]!;
      if (p !== last && this.covers(p, b, i)) return p;
    }
    return null;
  }

  private covers(p: FlatPiece, b: ArrayLike<number>, i: number): boolean {
    const w = p.as.length - 1;
    const h = p.bs.length - 1;
    if (w < 1 || h < 1) return false;
    const { eye, m, near } = this;
    const { nx, ny, nz, d, a, b: up, as, bs, on, col, row } = p;
    const ex = eye[0]!;
    const ey = eye[1]!;
    const ez = eye[2]!;
    const before = nx * ex + ny * ey + nz * ez - d;
    if (before < 0.01) return false;
    const ea = a[0] * ex + a[1] * ey + a[2] * ez;
    const eb = up[0] * ex + up[1] * ey + up[2] * ez;
    let a0 = Infinity;
    let a1 = -Infinity;
    let b0 = Infinity;
    let b1 = -Infinity;
    for (let c = 0; c < 8; c++) {
      const x = b[i + (c & 1 ? 3 : 0)]!;
      const y = b[i + (c & 2 ? 4 : 1)]!;
      const z = b[i + (c & 4 ? 5 : 2)]!;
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
