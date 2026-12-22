import { terrainHeightAt, type TerrainData } from '@tiletrigger/shared';

/**
 * The triangles of a ribbon laid on the ground (a walk, a road, its paint): rows of points across it, each a hair over
 * the ground. Between its points a ribbon's triangle is flat, but the ground folds along its own grid (terrain.ts: each
 * cell is two triangles), and where it folded up between them it came through the ribbon: grass in the middle of a
 * walk. So a triangle the ground bends under by more than FOLD_BEND is cut along those folds, its new corners on the
 * ground too, and what lies beside it takes the same corners on the edge they share (no gap between them). Every other
 * triangle is as it was: on even ground the ribbon is the one it always was.
 */

/** Points across a ribbon, x, y, z for each from its left edge to its right, row by row, and how far along it each row is. */
export interface RibbonRows {
  rows: number[][];
  s: number[];
}

/** The ground a ribbon lies on, and how far over it. */
export interface RibbonGround {
  terrain: TerrainData;
  lift: number;
}

export interface RibbonTriangles {
  positions: number[];
  uvs: number[];
  indices: number[];
}

/** The ground may bend this far (m) under a ribbon's triangle before the triangle is cut: well under the lowest ribbon's lift. */
export const FOLD_BEND = 0.01;

/** Points nearer than this (in cells of the ground's grid) are one point. */
const NEAR = 1e-4;

export function ribbonTriangles(road: RibbonRows, uv?: (col: number, s: number) => [number, number], keep?: (s: number) => boolean, ground?: RibbonGround | null): RibbonTriangles {
  const { rows, s } = road;
  const cols = (rows[0]?.length ?? 3) / 3 - 1;
  const out: RibbonTriangles = { positions: [], uvs: [], indices: [] };
  const kept = (r: number) => !keep || keep((s[r]! + s[r + 1]!) / 2);
  const folds = ground && rows.length > 1 ? new Folds(rows, cols, ground, kept) : null;
  for (let r = 0; r + 1 < rows.length; r++) {
    if (!kept(r)) continue;
    const base = out.positions.length / 3;
    for (const at of [r, r + 1]) {
      const row = rows[at]!;
      for (let c = 0; c <= cols; c++) {
        out.positions.push(row[c * 3]!, row[c * 3 + 1]!, row[c * 3 + 2]!);
        const [u, v] = uv ? uv(c, s[at]!) : [c / cols, s[at]! / 4];
        out.uvs.push(u, v);
      }
    }
    for (let c = 0; c < cols; c++) {
      const a = base + c;
      const b = a + 1;
      const d = base + cols + 1 + c;
      const e = d + 1;
      if (folds?.under(r, c)) folds.square(r, c, base, out);
      else out.indices.push(a, b, e, a, e, d);
    }
    folds?.rowDone();
  }
  return out;
}

/**
 * The ground's folds under a ribbon. Its points are numbered row by row; an edge is its first point and which way it
 * goes (0 across the ribbon, 1 along it, 2 the square's diagonal); a square has two triangles, the diagonal between them.
 */
class Folds {
  private readonly wide: number;
  /** Each point's place in cells of the ground's grid, and whether it lies on the ground (not past its edge, nor in a tunnel). */
  private readonly x: Float64Array;
  private readonly z: Float64Array;
  private readonly on: Uint8Array;
  /** Edges with corners of their own where folds cross them; triangles cut along the folds. */
  private readonly split: Uint8Array;
  private readonly cut: Uint8Array;
  /** Whether any triangle is cut at all. */
  private any = false;
  /** A closed ribbon's last row is its first: the same edges. */
  private readonly ring: boolean;
  /** Where folds cross the edge last asked about, along it (0 to 1). */
  private readonly at: number[] = [];
  /** The corners made on the edges of the row being built, by edge. */
  private readonly made = new Map<number, number[]>();

  constructor(
    private readonly rows: readonly number[][],
    private readonly cols: number,
    private readonly ground: RibbonGround,
    kept: (r: number) => boolean,
  ) {
    const { terrain, lift } = ground;
    const w = (this.wide = cols + 1);
    const n = rows.length * w;
    this.x = new Float64Array(n);
    this.z = new Float64Array(n);
    this.on = new Uint8Array(n);
    this.split = new Uint8Array(n * 3);
    this.cut = new Uint8Array(n * 2);
    for (let p = 0; p < n; p++) {
      const row = rows[(p / w) | 0]!;
      const i = (p % w) * 3;
      const h = terrainHeightAt(terrain, row[i]!, row[i + 2]!);
      this.x[p] = (row[i]! - terrain.origin[0]) / terrain.spacing;
      this.z[p] = (row[i + 2]! - terrain.origin[1]) / terrain.spacing;
      this.on[p] = h !== null && Math.abs(h + lift - row[i + 1]!) < 1e-6 ? 1 : 0;
    }
    const first = rows[0]!;
    this.ring = rows.length > 2 && rows[rows.length - 1]!.every((v, i) => v === first[i]);
    this.choose(kept);
  }

  /** Which triangles are cut, and so which edges have corners of their own. */
  private choose(kept: (r: number) => boolean): void {
    const { rows, cols, wide: w, split, cut, on } = this;
    // Whether the ground bends too far under each edge, asked once: 0 not yet, 1 no, 2 yes.
    const bends = new Uint8Array(split.length);
    const all: number[] = [];
    for (let r = 0; r + 1 < rows.length; r++) {
      if (!kept(r)) continue;
      for (let t = r * w * 2; t < (r * w + cols) * 2; t++) {
        all.push(t);
        if (!on[this.corner(t, 0)] || !on[this.corner(t, 1)] || !on[this.corner(t, 2)]) continue;
        let too = false;
        for (let k = 0; k < 3; k++) {
          const e = this.edge(t, k);
          if (!bends[e]) bends[e] = this.bends(e) ? 2 : 1;
          if (bends[e] === 2) too = true;
        }
        if (too || this.peak(t)) this.any = this.cutThis(t);
      }
    }
    // One with new corners on two of its edges is cut too; one with them on a single edge is fanned out from its far corner.
    for (let more = this.any; more; ) {
      more = false;
      for (const t of all) {
        if (cut[t]) continue;
        const n = split[this.edge(t, 0)]! + split[this.edge(t, 1)]! + split[this.edge(t, 2)]!;
        if (n > 1 || (n && !this.area(t))) more = this.cutThis(t);
      }
      all.reverse();
    }
  }

  private cutThis(t: number): true {
    this.cut[t] = 1;
    for (let k = 0; k < 3; k++) if (this.crossings(this.edge(t, k))) this.split[this.edge(t, k)] = 1;
    return true;
  }

  /** A triangle's points: a square's first is its first corner, the next across and the one across and along; its second goes on from there. */
  private corner(t: number, k: number): number {
    const p = t >> 1;
    if (!k) return p;
    return t & 1 ? (k === 1 ? p + this.wide + 1 : p + this.wide) : k === 1 ? p + 1 : p + this.wide + 1;
  }

  /** Its edges: between its first point and its second, its second and third, its third and first. */
  private edge(t: number, k: number): number {
    const p = t >> 1;
    if (!(t & 1)) return k === 0 ? p * 3 : k === 1 ? (p + 1) * 3 + 1 : p * 3 + 2;
    if (k !== 1) return k ? p * 3 + 1 : p * 3 + 2;
    const last = (this.rows.length - 1) * this.wide;
    const next = p + this.wide;
    return (this.ring && next >= last ? next - last : next) * 3;
  }

  /** Whether an edge runs back as its triangle goes round (it goes from its lower-numbered point). */
  private back(t: number, k: number): boolean {
    return k === 2 || (k === 1 && !!(t & 1));
  }

  private far(e: number): number {
    const way = e % 3;
    return (e - way) / 3 + (way === 0 ? 1 : way === 1 ? this.wide : this.wide + 1);
  }

  /** Twice its area seen from above, in cells (0: a line or a point, where a bend's inside holds its points). */
  private area(t: number): number {
    const { x, z } = this;
    const [p, q, o] = [this.corner(t, 0), this.corner(t, 1), this.corner(t, 2)];
    const a = (x[q]! - x[p]!) * (z[o]! - z[p]!) - (x[o]! - x[p]!) * (z[q]! - z[p]!);
    return Math.abs(a) < 1e-7 ? 0 : a;
  }

  /** How many of the ground's folds cross an edge (none when an end isn't on the ground); where, in `at`, from its first point on. */
  private crossings(e: number): number {
    const { x, z, at } = this;
    const p = (e / 3) | 0;
    const q = this.far(e);
    at.length = 0;
    if (!this.on[p] || !this.on[q]) return 0;
    const [x0, z0, x1, z1] = [x[p]!, z[p]!, x[q]!, z[q]!];
    for (let way = 0; way < 3; way++) {
      const a = across(way, x0, z0);
      const b = across(way, x1, z1);
      const end = (a > b ? a : b) - NEAR;
      for (let k = Math.floor((a < b ? a : b) + NEAR) + 1; k < end; k++) {
        const t = (k - a) / (b - a);
        // (Through one of the ground's own corners all three ways cross at once.)
        let had = false;
        for (const o of at) if (Math.abs(o - t) * (Math.abs(x1 - x0) + Math.abs(z1 - z0)) < NEAR) had = true;
        if (!had) at.push(t);
      }
    }
    if (at.length > 1) at.sort((a, b) => a - b);
    return at.length;
  }

  private y(p: number): number {
    return this.rows[(p / this.wide) | 0]![(p % this.wide) * 3 + 1]!;
  }

  /** The ribbon's height at a place given in cells. */
  private height(x: number, z: number): number {
    const { terrain, lift } = this.ground;
    const at = terrainHeightAt(terrain, terrain.origin[0] + Math.min(terrain.cols - 1, Math.max(0, x)) * terrain.spacing, terrain.origin[1] + Math.min(terrain.rows - 1, Math.max(0, z)) * terrain.spacing);
    return (at ?? 0) + lift;
  }

  /** Whether the ground bends too far from an edge's straight line. */
  private bends(e: number): boolean {
    if (!this.crossings(e)) return false;
    const { x, z } = this;
    const p = (e / 3) | 0;
    const q = this.far(e);
    const [y0, y1] = [this.y(p), this.y(q)];
    for (const t of this.at) if (Math.abs(this.height(x[p]! + (x[q]! - x[p]!) * t, z[p]! + (z[q]! - z[p]!) * t) - y0 - (y1 - y0) * t) > FOLD_BEND) return true;
    return false;
  }

  /** Whether one of the ground's own corners inside a triangle stands too far from its plane. */
  private peak(t: number): boolean {
    const { x, z } = this;
    const [p, q, o] = [this.corner(t, 0), this.corner(t, 1), this.corner(t, 2)];
    const last = Math.floor(Math.max(x[p]!, x[q]!, x[o]!));
    const end = Math.floor(Math.max(z[p]!, z[q]!, z[o]!));
    for (let i = Math.ceil(Math.min(x[p]!, x[q]!, x[o]!)); i <= last; i++)
      for (let j = Math.ceil(Math.min(z[p]!, z[q]!, z[o]!)); j <= end; j++) {
        const part = this.parts(p, q, o, i, j);
        if (!part || part[0] < 1e-6 || part[1] < 1e-6 || part[2] < 1e-6) continue;
        if (Math.abs(this.height(i, j) - part[0] * this.y(p) - part[1] * this.y(q) - part[2] * this.y(o)) > FOLD_BEND) return true;
      }
    return false;
  }

  /** How much of each corner a place in a triangle's plane is made of. */
  private parts(p: number, q: number, o: number, x: number, z: number): [number, number, number] | null {
    const d = (this.x[q]! - this.x[p]!) * (this.z[o]! - this.z[p]!) - (this.x[o]! - this.x[p]!) * (this.z[q]! - this.z[p]!);
    if (Math.abs(d) < 1e-7) return null;
    const b = ((x - this.x[p]!) * (this.z[o]! - this.z[p]!) - (this.x[o]! - this.x[p]!) * (z - this.z[p]!)) / d;
    const c = ((this.x[q]! - this.x[p]!) * (z - this.z[p]!) - (x - this.x[p]!) * (this.z[q]! - this.z[p]!)) / d;
    return [1 - b - c, b, c];
  }

  /** Whether anything in this square of the ribbon isn't its two plain triangles. */
  under(r: number, c: number): boolean {
    if (!this.any) return false;
    const { split, cut } = this;
    const t = (r * this.wide + c) * 2;
    if (cut[t] || cut[t + 1]) return true;
    for (let k = 0; k < 3; k++) if (split[this.edge(t, k)] || split[this.edge(t + 1, k)]) return true;
    return false;
  }

  /** The next row of squares makes its corners anew (every row has its points twice, shaded by itself). */
  rowDone(): void {
    if (this.made.size) this.made.clear();
  }

  /** The two triangles of a square, cut or fanned; `base` is the number its row's first corner has in `out`. */
  square(r: number, c: number, base: number, out: RibbonTriangles): void {
    const first = r * this.wide;
    for (const t of [(first + c) * 2, (first + c) * 2 + 1]) {
      const ids = [0, 1, 2].map((k) => base + this.corner(t, k) - first);
      // The new corners on each edge, from its first point to its second as this triangle goes round.
      const on = ids.map((id, k) => {
        const e = this.edge(t, k);
        if (!this.split[e]) return NONE;
        const next = ids[(k + 1) % 3]!;
        return this.back(t, k) ? this.mids(e, next, id, out).slice().reverse() : this.mids(e, id, next, out);
      });
      const plain = !on.some((l) => l.length);
      if (!this.area(t)) {
        if (plain) out.indices.push(...ids);
      } else if (this.cut[t]) this.pieces(t, ids, on, out);
      else if (plain) out.indices.push(...ids);
      else {
        const k = on.findIndex((l) => l.length);
        const far = ids[(k + 2) % 3]!;
        const line = [ids[k]!, ...on[k]!, ids[(k + 1) % 3]!];
        for (let i = 0; i + 1 < line.length; i++) out.indices.push(far, line[i]!, line[i + 1]!);
      }
    }
  }

  /** The corners on a split edge, made once a row; `from` and `to` are its ends' numbers in `out`. */
  private mids(e: number, from: number, to: number, out: RibbonTriangles): number[] {
    let ids = this.made.get(e);
    if (ids) return ids;
    const { x, z } = this;
    const p = (e / 3) | 0;
    const q = this.far(e);
    this.crossings(e);
    ids = this.at.map((t) => this.point(out, x[p]! + (x[q]! - x[p]!) * t, z[p]! + (z[q]! - z[p]!) * t, [[from, 1 - t], [to, t]]));
    this.made.set(e, ids);
    return ids;
  }

  /** A new corner of the ribbon at a place given in cells, its texture place mixed from others'. */
  private point(out: RibbonTriangles, x: number, z: number, of: readonly (readonly [number, number])[]): number {
    const { terrain } = this.ground;
    out.positions.push(terrain.origin[0] + x * terrain.spacing, this.height(x, z), terrain.origin[1] + z * terrain.spacing);
    out.uvs.push(of.reduce((s, [i, w]) => s + out.uvs[i * 2]! * w, 0), of.reduce((s, [i, w]) => s + out.uvs[i * 2 + 1]! * w, 0));
    return out.positions.length / 3 - 1;
  }

  /** A triangle cut along every fold that crosses it. */
  private pieces(t: number, ids: readonly number[], on: readonly (readonly number[])[], out: RibbonTriangles): void {
    const { terrain } = this.ground;
    const points = [this.corner(t, 0), this.corner(t, 1), this.corner(t, 2)] as const;
    // Its outline, corners and new corners in turn; then each fold's line cuts what there is in two.
    const id: number[] = [];
    const x: number[] = [];
    const z: number[] = [];
    const add = (i: number, ax: number, az: number): number => (id.push(i), x.push(ax), z.push(az), id.length - 1);
    let shapes: number[][] = [[]];
    points.forEach((p, k) => {
      shapes[0]!.push(add(ids[k]!, this.x[p]!, this.z[p]!));
      for (const m of on[k]!) shapes[0]!.push(add(m, (out.positions[m * 3]! - terrain.origin[0]) / terrain.spacing, (out.positions[m * 3 + 2]! - terrain.origin[1]) / terrain.spacing));
    });
    const outline = id.length;
    // Folds cross inside it only at the ground's own corners.
    const inside = (ax: number, az: number): number => {
      const [i, j] = Math.abs(ax - Math.round(ax)) < 0.01 && Math.abs(az - Math.round(az)) < 0.01 ? [Math.round(ax), Math.round(az)] : [ax, az];
      for (let k = outline; k < id.length; k++) if (Math.abs(x[k]! - i) < NEAR && Math.abs(z[k]! - j) < NEAR) return k;
      const part = this.parts(...points, i, j)!;
      return add(this.point(out, i, j, part.map((w, k) => [ids[k]!, w] as const)), i, j);
    };
    for (let way = 0; way < 3; way++) {
      const next: number[][] = [];
      for (let rest of shapes) {
        const at = rest.map((v) => across(way, x[v]!, z[v]!));
        const high = Math.max(...at);
        for (let k = Math.floor(Math.min(...at) + NEAR * 2) + 1; k < high - NEAR * 2; k++) {
          const low: number[] = [];
          const over: number[] = [];
          rest.forEach((a, i) => {
            const b = rest[(i + 1) % rest.length]!;
            const da = across(way, x[a]!, z[a]!) - k;
            const db = across(way, x[b]!, z[b]!) - k;
            if (da <= NEAR * 2) low.push(a);
            if (da >= -NEAR * 2) over.push(a);
            if (Math.min(da, db) < -NEAR * 2 && Math.max(da, db) > NEAR * 2) {
              const t = da / (da - db);
              const m = inside(x[a]! + (x[b]! - x[a]!) * t, z[a]! + (z[b]! - z[a]!) * t);
              low.push(m);
              over.push(m);
            }
          });
          if (low.length > 2) next.push(low);
          rest = over;
        }
        if (rest.length > 2) next.push(rest);
      }
      shapes = next;
    }
    for (const shape of shapes)
      for (let i = 1; i + 1 < shape.length; i++) {
        const [a, b, c] = [shape[0]!, shape[i]!, shape[i + 1]!];
        if (Math.abs((x[b]! - x[a]!) * (z[c]! - z[a]!) - (x[c]! - x[a]!) * (z[b]! - z[a]!)) > 1e-9) out.indices.push(id[a]!, id[b]!, id[c]!);
      }
  }
}

const NONE: number[] = [];

/** Which fold a place is at or between, for each of the three ways they run: along Z, along X and across the cells. */
const across = (way: number, x: number, z: number): number => (way === 0 ? x : way === 1 ? z : x - z);
