import { terrainHeightAt, type RibbonPlan, type TerrainData } from '@tiletrigger/shared';

/**
 * The triangles of a ribbon laid on the ground (a walk, a road, its paint): rows of points across it, each a hair over
 * the ground. Between its points a ribbon's triangle is flat, but the ground folds along its own grid (terrain.ts: each
 * cell is two triangles), and where it folded up between them it came through the ribbon: grass in the middle of a
 * walk. So a triangle the ground bends under by more than FOLD_BEND is cut along those folds, its new corners on the
 * ground too, and what lies beside it takes the same corners on the edge they share (no gap between them). Every other
 * triangle is as it was: on even ground the ribbon is the one it always was.
 */

/** Points across a ribbon, x, y, z for each from its left edge to its right, row by row, and how far along it each row is (pathTunnels.ts). */
export type RibbonRows = RibbonPlan;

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

/**
 * A place this near to a fold (in cells of the ground's grid) is on it: 2.5 µm on the usual grid, less than the
 * graphics card's own steps, so what it rounds off can't show (at 1 mm it left hair-wide seams by the ground's corners).
 */
const NEAR = 1e-6;

/** A new corner of a ribbon: its number among the corners, its place in cells, and how far (m) it lies over the ribbon's own height. */
interface Corner {
  id: number;
  x: number;
  z: number;
  up: number;
}

export function ribbonTriangles(road: RibbonRows, uv?: (col: number, s: number) => [number, number], keep?: (s: number) => boolean, ground?: RibbonGround | null): RibbonTriangles {
  const { rows, s, along, gaps, col } = road;
  const cols = (rows[0]?.length ?? 3) / 3 - 1;
  const out: RibbonTriangles = { positions: [], uvs: [], indices: [] };
  const kept = (r: number) => !gaps?.has(r) && (!keep || keep((s[r]! + s[r + 1]!) / 2));
  const folds = ground && rows.length > 1 ? new Folds(rows, cols, ground, kept, road.up) : null;
  for (let r = 0; r + 1 < rows.length; r++) {
    if (!kept(r)) continue;
    const base = out.positions.length / 3;
    for (const at of [r, r + 1]) {
      const row = rows[at]!;
      for (let c = 0; c <= cols; c++) {
        out.positions.push(row[c * 3]!, row[c * 3 + 1]!, row[c * 3 + 2]!);
        const far = along?.[at]![c] ?? s[at]!;
        const [u, v] = uv ? uv(col?.[at]![c] ?? c, far) : [c / cols, far / 4];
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
  private readonly made = new Map<number, Corner[]>();

  constructor(
    private readonly rows: readonly number[][],
    private readonly cols: number,
    private readonly ground: RibbonGround,
    kept: (r: number) => boolean,
    /** How far each row lies over the ribbon's own height. */
    private readonly ups?: readonly number[],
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
      this.on[p] = h !== null && Math.abs(h + lift + this.up(p) - row[i + 1]!) < 1e-6 ? 1 : 0;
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

  /** How many corners the ground's folds make on an edge (none when an end isn't on the ground); where, in `at`, from its first point on. */
  private crossings(e: number): number {
    const { x, z, at } = this;
    const p = (e / 3) | 0;
    const q = this.far(e);
    at.length = 0;
    if (!this.on[p] || !this.on[q]) return 0;
    const x0 = x[p]!;
    const z0 = z[p]!;
    const dx = x[q]! - x0;
    const dz = z[q]! - z0;
    for (let way = 0; way < 3; way++) {
      const a = side(way, x0, z0);
      const b = side(way, x[q]!, z[q]!);
      const end = a > b ? a : b;
      for (let k = Math.floor(a < b ? a : b) + 1; k < end; k++) {
        // (Through one of the ground's own corners all three ways cross at once: one corner does for them.)
        let had = false;
        for (const t of at) if (side(way, x0 + dx * t, z0 + dz * t) === k) had = true;
        if (!had) at.push((k - across(way, x0, z0)) / (across(way, x[q]!, z[q]!) - across(way, x0, z0)));
      }
    }
    if (at.length > 1) at.sort((a, b) => a - b);
    return at.length;
  }

  private up(p: number): number {
    return this.ups?.[(p / this.wide) | 0] ?? 0;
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
    // (Over the ground, not over its own height there.)
    const [y0, y1] = [this.y(p) - this.up(p), this.y(q) - this.up(q)];
    for (const t of this.at) if (Math.abs(this.height(x[p]! + (x[q]! - x[p]!) * t, z[p]! + (z[q]! - z[p]!) * t) - y0 - (y1 - y0) * t) > FOLD_BEND) return true;
    return false;
  }

  /** Whether one of the ground's own corners inside a triangle stands too far from its plane. */
  private peak(t: number): boolean {
    const { x, z } = this;
    const [p, q, o] = [this.corner(t, 0), this.corner(t, 1), this.corner(t, 2)];
    const [i0, i1] = [Math.ceil(Math.min(x[p]!, x[q]!, x[o]!)), Math.floor(Math.max(x[p]!, x[q]!, x[o]!))];
    const [j0, j1] = [Math.ceil(Math.min(z[p]!, z[q]!, z[o]!)), Math.floor(Math.max(z[p]!, z[q]!, z[o]!))];
    if (i0 > i1 || j0 > j1 || !this.area(t)) return false;
    const corners = [p, q, o].map((id): Corner => ({ id, x: x[id]!, z: z[id]!, up: this.up(id) }));
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const share = parts(corners, i, j);
        if (share.some((w) => w < 1e-6)) continue;
        if (Math.abs(this.height(i, j) - share.reduce((y, w, k) => y + w * (this.y(corners[k]!.id) - corners[k]!.up), 0)) > FOLD_BEND) return true;
      }
    return false;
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
      const corners = [0, 1, 2].map((k): Corner => {
        const p = this.corner(t, k);
        return { id: base + p - first, x: this.x[p]!, z: this.z[p]!, up: this.up(p) };
      });
      // The new corners on each edge, as this triangle goes round.
      const on = corners.map((from, k) => {
        const to = corners[(k + 1) % 3]!;
        const e = this.edge(t, k);
        if (!this.split[e]) return [];
        return this.back(t, k) ? this.mids(e, to, from, out).slice().reverse() : this.mids(e, from, to, out);
      });
      const at = on.findIndex((l) => l.length);
      if (at < 0) out.indices.push(corners[0]!.id, corners[1]!.id, corners[2]!.id);
      else if (!this.area(t)) continue;
      else if (this.cut[t]) this.pieces(corners, on, out);
      else {
        const line = [corners[at]!, ...on[at]!, corners[(at + 1) % 3]!];
        for (let i = 0; i + 1 < line.length; i++) out.indices.push(corners[(at + 2) % 3]!.id, line[i]!.id, line[i + 1]!.id);
      }
    }
  }

  /** The corners on a split edge, made once a row, from its first point (`from`) to its second. */
  private mids(e: number, from: Corner, to: Corner, out: RibbonTriangles): Corner[] {
    let list = this.made.get(e);
    if (list) return list;
    this.crossings(e);
    list = this.at.map((t) => this.point(out, from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, [from, to], [1 - t, t]));
    this.made.set(e, list);
    return list;
  }

  /** A new corner of the ribbon on the ground at a place given in cells, its texture place mixed from others' (`share` of each). */
  private point(out: RibbonTriangles, x: number, z: number, of: readonly Corner[], share: readonly number[]): Corner {
    const { terrain } = this.ground;
    const up = of.reduce((sum, c, i) => sum + c.up * share[i]!, 0);
    out.positions.push(terrain.origin[0] + x * terrain.spacing, this.height(x, z) + up, terrain.origin[1] + z * terrain.spacing);
    for (const d of [0, 1]) out.uvs.push(of.reduce((sum, c, i) => sum + out.uvs[c.id * 2 + d]! * share[i]!, 0));
    return { id: out.positions.length / 3 - 1, x, z, up };
  }

  /** A triangle cut along every fold that crosses it: its outline (its corners, and the new ones `on` its edges), cut in two by each fold's line. */
  private pieces(corners: readonly Corner[], on: readonly (readonly Corner[])[], out: RibbonTriangles): void {
    let shapes: Corner[][] = [corners.flatMap((c, k) => [c, ...on[k]!])];
    // Two folds meet inside it only at the ground's own corners (its edges have theirs).
    const inner: Corner[] = [];
    const meet = (x: number, z: number): Corner => {
      let c = inner.find((o) => o.x === x && o.z === z);
      if (!c) inner.push((c = this.point(out, x, z, corners, parts(corners, x, z))));
      return c;
    };
    for (let way = 0; way < 3; way++) {
      const next: Corner[][] = [];
      for (let rest of shapes) {
        const at = rest.map((c) => side(way, c.x, c.z));
        const end = Math.max(...at);
        for (let k = Math.floor(Math.min(...at)) + 1; k < end; k++) {
          const low: Corner[] = [];
          const over: Corner[] = [];
          rest.forEach((a, i) => {
            const b = rest[(i + 1) % rest.length]!;
            const da = side(way, a.x, a.z) - k;
            const db = side(way, b.x, b.z) - k;
            if (da <= 0) low.push(a);
            if (da >= 0) over.push(a);
            if (da * db < 0) {
              const c = meet(Math.round(a.x + ((b.x - a.x) * da) / (da - db)), Math.round(a.z + ((b.z - a.z) * da) / (da - db)));
              low.push(c);
              over.push(c);
            }
          });
          next.push(unspiked(low, way, k));
          rest = unspiked(over, way, k);
        }
        next.push(rest);
      }
      shapes = next;
    }
    for (const shape of shapes) fan(shape, out.indices);
  }
}

/** Twice a triangle's area seen from above, in cells. */
const twice = (a: Corner, b: Corner, c: Corner): number => (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);

/** How much of each corner a place in a triangle is made of. */
function parts(of: readonly Corner[], x: number, z: number): number[] {
  const [a, b, c] = of as [Corner, Corner, Corner];
  const at = { id: 0, x, z, up: 0 };
  const all = twice(a, b, c);
  return [twice(at, b, c) / all, twice(a, at, c) / all, twice(a, b, at) / all];
}

/**
 * A piece without the corners where its outline runs along fold `k` and back. (An edge almost along a fold can have two of
 * its corners on it: only the piece on their own side has both; the other starts at the nearer one.)
 */
function unspiked(shape: Corner[], way: number, k: number): Corner[] {
  const on = (c: Corner): boolean => side(way, c.x, c.z) === k;
  for (let i = 0; i < shape.length && shape.length > 3; ) {
    const [a, b, c] = [shape[(i + shape.length - 1) % shape.length]!, shape[i]!, shape[(i + 1) % shape.length]!];
    if (on(a) && on(b) && on(c) && (a.x - b.x) * (c.x - b.x) + (a.z - b.z) * (c.z - b.z) > 0) {
      shape.splice(i, 1);
      i = 0;
    } else i++;
  }
  return shape;
}

/** A piece's triangles, from the corner that leaves none of them a mere line (a line would part it from its neighbour by a hair). */
function fan(shape: readonly Corner[], indices: number[]): void {
  const n = shape.length;
  let best = 0;
  let most = -1;
  for (let s = 0; s < n && most < 1e-6; s++) {
    let least = Infinity;
    for (let i = 1; i + 1 < n; i++) least = Math.min(least, Math.abs(twice(shape[s]!, shape[(s + i) % n]!, shape[(s + i + 1) % n]!)));
    if (least > most) [best, most] = [s, least];
  }
  for (let i = 1; i + 1 < n; i++) indices.push(shape[best]!.id, shape[(best + i) % n]!.id, shape[(best + i + 1) % n]!.id);
}

/** Which fold a place is at or between, for each of the three ways they run: along Z, along X and across the cells. */
const across = (way: number, x: number, z: number): number => (way === 0 ? x : way === 1 ? z : x - z);

/** The same, a place a hair from a fold on it: what decides everywhere which side of a fold a corner is on. */
function side(way: number, x: number, z: number): number {
  const a = across(way, x, z);
  const k = Math.round(a);
  return Math.abs(a - k) < NEAR ? k : a;
}
