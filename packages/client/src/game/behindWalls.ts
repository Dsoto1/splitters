/**
 * What stands behind the level's walls (docs/perf/2027-01-01-stj-crowded; `?perfoff=behindwalls`; first tried in
 * docs/perf/2026-12-28-stj-frames).
 *
 * A match draws whatever a camera's view reaches, also what a hall hides: in a fight at St. Jasper's two draws of three
 * have nothing to show. This works out, for one camera and one picture, which places the level hides: its flat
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

import type { FlatPiece, Square } from './oneWall.ts';

/** The depth picture's size (points). */
export const HIDING_WIDTH = 128;
export const HIDING_HEIGHT = 64;
/** At most this many pieces are drawn a picture, those that look largest first. */
export const MOST_FACES = 300;
/** A piece must look at least this large (points, about). */
const LEAST_POINTS = 1;
/** Nearer than this to the camera's plane (m) nothing is worked out. */
const NEAR = 0.1;
/** The steps (m) by which a place on a piece finds its row and column. */
const STEP = 0.25;

/** The points' shift in eight pictures, in parts of the space between two. */
const SHIFTS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [((i * 5) % 8) / 8 - 0.4375, ((i * 3) % 8) / 8 - 0.4375] as const);
/** After this many pictures the points stand where they stood. */
export const SHIFT_ROUND = SHIFTS.length;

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
    private readonly squares: readonly Square[],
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
}
