import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { SKIES, presetDirection, sunAt, type RenderFace } from '@tiletrigger/shared';
import { shadowProxyMaterial } from './shadowProxy.ts';

/**
 * TRIM-SUN-SLIT: the lines of sun that came in through solid walls on High and Medium.
 *
 * The shadow map draws every face pulled inwards along its normal (atmosphere.ts normalBias, so a face doesn't shade
 * itself). The level's faces are cut where boxes meet (map/faces.ts), so at an inside corner, a ledge's top against a
 * wall, the two faces end on the same line, each is pulled away from it, and the sun shines through the gap between them
 * into the room behind.
 *
 * A skirt is a strip of each such face carried on past the line, inside the other box, where nothing draws: with both, the
 * pulled faces still cross (it begins a little inside its face, LAP). Only the shadow map gets them (merged into shadowProxy.ts' meshes); what the camera draws
 * and the pull itself are as they were. Only where two faces meet in an inside corner: never past a box's own outer edge,
 * where a strip would stick out and cast. And only where the sun or moon lights both faces at one and the same hour: a
 * face it never reaches isn't in the shadow map, and beside one the light would have to come through the other box first
 * (it always comes from the southern half of the sky, which spares a third of the strips).
 */

/** How far a skirt runs on (m): past the most a face is pulled (atmosphere.ts SHADOW_NORMAL_BIAS), with a little over. */
export const SKIRT = 0.02;
/**
 * And how far it laps back over its face (m), in the same plane. One strip lies along several faces, their corners don't
 * meet its own, and edges that only touch leave hair cracks a point of the shadow map falls through: dots of sun indoors.
 */
export const LAP = 0.005;
/**
 * Two edges this near (m) are the same line. A cut face reaches half a millimetre past its cut (map/faces.ts SEAM), and
 * 0.4 mm more where the surface goes on (its JOIN): 0.9 mm each, away from each other, so up to 1.8 mm apart.
 */
const NEAR = 1.9e-3;
/** Edges that share a strip lie in one cell of this size (m): an odd one, so that round measures don't lie on the cells' edges. */
const GRID = 0.01171;
/**
 * Lines that may meet are looked for by wider cells, half a cell off: an edge along an axis passes the origin at exactly 0
 * there, so with a cell's border at 0 nearly every edge would have to look in the cell beside its own as well.
 */
const WIDE = 8 * GRID;
/** Meetings shorter than this (m) are left: the line that comes through is a speck. */
const SHORT = 0.1;
/** Edges are kept by stretches of this length (m) along their line, and what lies under a corner by squares of it. */
const REACH = 8;

type V = readonly [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Every way the light travels in a match: each half hour of the day, and each sky's own when a map has no hour. */
export function sunDirections(): V[] {
  const out: V[] = [];
  for (let h = 0; h < 24; h += 0.5) out.push(sunAt(h, 'clear').direction);
  for (const sky of SKIES.values()) out.push(presetDirection(sky));
  return out;
}

export interface Skirts {
  positions: number[];
  normals: number[];
  indices: number[];
}

type Face = Pick<RenderFace, 'corners' | 'normal'>;

// A match waits for its skirts as it starts, and a town has 170,000 faces with 300,000 edges to look at. So the edges are
// plain numbers in long rows, not an object each; each step is a small function, which the browser has compiled after a few
// calls; and what runs for every edge sets its values one by one (`const [a, b] = [x, y]` goes through an iterator until then:
// a seventh of the whole time). docs/perf/2026-12-24-sun-strips.md

/** One number after another into a mix of them all: lines and cells are found by it. */
const mix = (h: number, v: number): number => Math.imul(h ^ (v | 0), 0x9e3779b1) ^ (h >>> 15);
/** A line's way in such a mix. */
const wayKey = (x: number, y: number, z: number): number => mix(mix(mix(17, Math.round(x * 50)), Math.round(y * 50)), Math.round(z * 50));

/** The axis a unit vector runs along: 0 and 1 for x and back, 2 and 3 for y, 4 and 5 for z (so ^ 1 turns it round); -1: none. */
const axisOf = (x: number, y: number, z: number): number => (x === 1 ? 0 : x === -1 ? 1 : y === 1 ? 2 : y === -1 ? 3 : z === 1 ? 4 : z === -1 ? 5 : -1);

/** Which way round a, b and c go, seen along the normal n (its sign). */
const turn = (n: V, a: V, b: V, c: V): number => dot(n, [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])]);

/**
 * How low the lowest thing to see is round a place, in its square of the ground and the ones beside it: the sun comes in
 * downwards, so a corner with nothing under it (a wall's foot on the ground) lights nothing.
 */
function lowest(faces: readonly Face[], ground: Iterable<V>): (x: number, z: number) => number {
  // (Set off by an odd bit: tiles meet on whole metres, and a hair's breadth there must not change the square.)
  const sq = (v: number) => Math.floor((v + 0.37) / REACH);
  const ROW = 0x4000;
  const square = (x: number, z: number) => (x + ROW / 2) * ROW + z + ROW / 2;
  const lower = (m: Map<number, number>, k: number, y: number) => void (y < (m.get(k) ?? Infinity) && m.set(k, y));
  const own = new Map<number, number>();
  const add = ({ corners, normal }: Face) => {
    // (An underside shows nothing of the sun, and a wall is lit down to the floor it stands on.)
    if (normal[1] < 0.01) return;
    let [x0, x1, z0, z1, y0] = [Infinity, -Infinity, Infinity, -Infinity, Infinity];
    for (const p of corners) (x0 = Math.min(x0, p[0])), (x1 = Math.max(x1, p[0])), (z0 = Math.min(z0, p[2])), (z1 = Math.max(z1, p[2])), (y0 = Math.min(y0, p[1]));
    for (let x = sq(x0); x <= sq(x1); x++) for (let z = sq(z0); z <= sq(z1); z++) lower(own, square(x, z), y0);
  };
  for (const p of ground) lower(own, square(sq(p[0]), sq(p[2])), p[1]);
  for (const f of faces) add(f);
  const low = new Map<number, number>();
  for (const [k, y] of own) for (let x = -ROW; x <= ROW; x += ROW) for (let z = -1; z <= 1; z++) lower(low, k + x + z, y);
  let [at, y] = [NaN, Infinity];
  return (x, z) => {
    const k = square(sq(x), sq(z));
    if (k !== at) (at = k), (y = low.get(k) ?? Infinity);
    return y;
  };
}

/** The faces' normals (few), and which of the light's ways reach each. */
class Sides {
  /** Each face's normal by its number; -1: a ceiling, or a wall to the north, that never catches the sun. */
  readonly of: Int32Array;
  /** How many corners the faces have that do. */
  corners = 0;
  private readonly ways = sunDirections();
  /** A bit for each way, 30 to a number: so many numbers to each normal. */
  private readonly words = Math.ceil(this.ways.length / 30);
  private readonly lit: number[] = [];
  private readonly known = new Map<number, number>();

  constructor(faces: readonly Face[]) {
    this.of = new Int32Array(faces.length);
    for (let f = 0; f < faces.length; f++) if ((this.of[f] = this.side(faces[f]!.normal)) >= 0) this.corners += faces[f]!.corners.length;
  }

  private side(n: V): number {
    const id = ((Math.round(n[0] * 1e3) + 1000) * 2001 + Math.round(n[1] * 1e3) + 1000) * 2001 + Math.round(n[2] * 1e3) + 1000;
    return this.known.get(id) ?? this.add(id, n);
  }

  private add(id: number, n: V): number {
    const bits = new Array<number>(this.words).fill(0);
    this.ways.forEach((d, i) => dot(n, d) < -1e-3 && (bits[Math.floor(i / 30)]! |= 1 << i % 30));
    const side = bits.some((b) => b !== 0) ? this.lit.length / this.words : -1;
    if (side >= 0) this.lit.push(...bits);
    this.known.set(id, side);
    return side;
  }

  /** Whether the light ever reaches both at once. */
  together(a: number, b: number): boolean {
    for (let w = 0; w < this.words; w++) if (this.lit[a * this.words + w]! & this.lit[b * this.words + w]!) return true;
    return false;
  }
}

/** An edge's numbers in the long row of them, and where each begins. */
const EDGE = 11;
/** Its ends along its line; where the line passes nearest the origin; the line's way (its sign made one way); in the face's plane, away from it. */
const [T0, T1, FOOT, DIR, OUT] = [0, 1, 2, 5, 8] as const;

/** The edges of the faces the sun reaches, and where two of them meet in an inside corner. */
class Edges {
  count = 0;
  readonly row: Float64Array;
  /** The face each belongs to. */
  readonly face: Int32Array;
  /** Where other faces meet an edge, along its line: the last of its meetings (-1: none), and for each meeting its two ends and the one before it. */
  readonly met: Int32Array;
  readonly from: number[] = [];
  readonly to: number[] = [];
  readonly before: number[] = [];
  /**
   * The edges by a mix of the line and the stretch of it (two lines on one number are told apart when they are compared): the
   * last entry on each number, and four numbers an entry: the whole mix, the edge, its quarter (`find`), the entry before it.
   */
  private readonly last: Int32Array;
  private entries: Int32Array;
  private filed = 0;

  constructor(
    private readonly faces: readonly Face[],
    private readonly sides: Sides,
    private readonly low: (x: number, z: number) => number,
  ) {
    const most = sides.corners;
    this.row = new Float64Array(most * EDGE);
    this.face = new Int32Array(most);
    this.met = new Int32Array(most).fill(-1);
    this.last = new Int32Array(2 ** Math.ceil(Math.log2(most + 2))).fill(-1);
    this.entries = new Int32Array(most * 4 + 64);
    for (let f = 0; f < faces.length; f++) if (sides.of[f]! >= 0) this.addFace(f);
  }

  private addFace(f: number): void {
    const { corners, normal } = this.faces[f]!;
    const n = corners.length;
    let x = 0;
    let y = 0;
    let z = 0;
    for (const p of corners) (x += p[0]), (y += p[1]), (z += p[2]);
    for (let i = 0; i < n; i++) if (this.add(f, corners[i]!, corners[i + 1 < n ? i + 1 : 0]!, normal, x / n, y / n, z / n)) this.find(this.count++);
  }

  /** The edge from p to q as the next in the row, unless it is too short or has nothing under it. `m`: its face's normal; (x, y, z): the face's middle. */
  private add(f: number, p: V, q: V, m: V, x: number, y: number, z: number): boolean {
    let dx = q[0] - p[0];
    let dy = q[1] - p[1];
    let dz = q[2] - p[2];
    // (Most run along an axis: those need no root.)
    const len = dx === 0 && dy === 0 ? Math.abs(dz) : dy === 0 && dz === 0 ? Math.abs(dx) : dx === 0 && dz === 0 ? Math.abs(dy) : Math.hypot(dx, dy, dz);
    if (len < SHORT || Math.max(p[1], q[1]) - 0.05 < this.low((p[0] + q[0]) / 2, (p[2] + q[2]) / 2)) return false;
    dx /= len;
    dy /= len;
    dz /= len;
    if ((Math.abs(dx) > 1e-3 ? dx : Math.abs(dy) > 1e-3 ? dy : dz) < 0) (dx = -dx), (dy = -dy), (dz = -dz);
    const a = p[0] * dx + p[1] * dy + p[2] * dz;
    const b = q[0] * dx + q[1] * dy + q[2] * dz;
    let ox = dy * m[2] - dz * m[1];
    let oy = dz * m[0] - dx * m[2];
    let oz = dx * m[1] - dy * m[0];
    if (ox * (x - p[0]) + oy * (y - p[1]) + oz * (z - p[2]) > 0) (ox = -ox), (oy = -oy), (oz = -oz);
    const { row } = this;
    const at = this.count * EDGE;
    this.face[this.count] = f;
    row[at + T0] = Math.min(a, b);
    row[at + T1] = Math.max(a, b);
    row[at + FOOT] = p[0] - dx * a;
    row[at + FOOT + 1] = p[1] - dy * a;
    row[at + FOOT + 2] = p[2] - dz * a;
    row[at + DIR] = dx;
    row[at + DIR + 1] = dy;
    row[at + DIR + 2] = dz;
    row[at + OUT] = ox;
    row[at + OUT + 1] = oy;
    row[at + OUT + 2] = oz;
    return true;
  }

  /** Compares an edge with those on its line so far, and files it for those to come. */
  private find(e: number): void {
    const { row } = this;
    const at = e * EDGE;
    // The quarter round its line that the face looks into, as the axes of its normal and of `out`. Across an inside corner at a
    // right angle the other face has the two the other way about, and turned round: most edges on a line are other quarters.
    const m = this.faces[this.face[e]!]!.normal;
    const n = axisOf(m[0], m[1], m[2]);
    const o = axisOf(row[at + OUT]!, row[at + OUT + 1]!, row[at + OUT + 2]!);
    const quarter = n < 0 || o < 0 ? -1 : n * 6 + o;
    const facing = quarter < 0 ? -1 : (o ^ 1) * 6 + (n ^ 1);
    // The cells its line may match in: its own, and on each axis the next one when that is within NEAR (0: none).
    const fx = row[at + FOOT]! + WIDE / 2;
    const fy = row[at + FOOT + 1]! + WIDE / 2;
    const fz = row[at + FOOT + 2]! + WIDE / 2;
    const x = Math.floor(fx / WIDE);
    const y = Math.floor(fy / WIDE);
    const z = Math.floor(fz / WIDE);
    const nx = beside(fx - x * WIDE);
    const ny = beside(fy - y * WIDE);
    const nz = beside(fz - z * WIDE);
    const way = wayKey(row[at + DIR]!, row[at + DIR + 1]!, row[at + DIR + 2]!);
    const first = Math.floor(row[at + T0]! / REACH);
    for (let t = first; t <= Math.floor(row[at + T1]! / REACH); t++) {
      for (let w = 0; w < 8; w++) {
        if ((w & 1 && !nx) || (w & 2 && !ny) || (w & 4 && !nz)) continue;
        this.look(mix(mix(mix(mix(way, w & 1 ? x + nx : x), w & 2 ? y + ny : y), w & 4 ? z + nz : z), t), e, facing, t > first ? t * REACH : -Infinity);
      }
      this.file(mix(mix(mix(mix(way, x), y), z), t), e, quarter);
    }
  }

  private file(key: number, e: number, quarter: number): void {
    if (this.filed + 4 > this.entries.length) {
      const more = new Int32Array(this.entries.length * 2);
      more.set(this.entries);
      this.entries = more;
    }
    const { entries, filed } = this;
    const k = (key ^ (key >>> 16)) & (this.last.length - 1);
    entries[filed] = key;
    entries[filed + 1] = e;
    entries[filed + 2] = quarter;
    entries[filed + 3] = this.last[k]!;
    this.last[k] = filed;
    this.filed += 4;
  }

  /** Compares an edge with those filed on one number. `since`: one that began before it was compared on the stretch before. */
  private look(key: number, e: number, facing: number, since: number): void {
    const { entries } = this;
    for (let k = this.last[(key ^ (key >>> 16)) & (this.last.length - 1)]!; k >= 0; k = entries[k + 3]!) {
      if (entries[k] !== key) continue;
      const quarter = entries[k + 2]!;
      if (quarter >= 0 && facing >= 0 && quarter !== facing) continue;
      const o = entries[k + 1]!;
      if (this.row[o * EDGE + T0]! >= since) this.compare(e, o);
    }
  }

  /** Two edges that may lie on one line: if their faces meet there in an inside corner, both note from where to where. */
  private compare(e: number, o: number): void {
    const { row } = this;
    const a = e * EDGE;
    const b = o * EDGE;
    const from = Math.max(row[a + T0]!, row[b + T0]!);
    const to = Math.min(row[a + T1]!, row[b + T1]!);
    const f = this.face[e]!;
    const g = this.face[o]!;
    if (to - from < SHORT || f === g || !this.sides.together(this.sides.of[f]!, this.sides.of[g]!)) return;
    // An inside corner: each face stands in front of the other.
    if (-this.dot(b + OUT, this.faces[f]!.normal) < 0.05 || -this.dot(a + OUT, this.faces[g]!.normal) < 0.05) return;
    if (Math.hypot(row[b + FOOT]! - row[a + FOOT]!, row[b + FOOT + 1]! - row[a + FOOT + 1]!, row[b + FOOT + 2]! - row[a + FOOT + 2]!) > NEAR) return;
    if (row[b + DIR]! * row[a + DIR]! + row[b + DIR + 1]! * row[a + DIR + 1]! + row[b + DIR + 2]! * row[a + DIR + 2]! < 0.99999) return;
    this.meet(e, from, to);
    this.meet(o, from, to);
  }

  private meet(e: number, from: number, to: number): void {
    this.from.push(from);
    this.to.push(to);
    this.before.push(this.met[e]!);
    this.met[e] = this.before.length - 1;
  }

  /** The vector at this place in the row, along another. */
  private dot(at: number, v: V): number {
    return this.row[at]! * v[0] + this.row[at + 1]! * v[1] + this.row[at + 2]! * v[2];
  }

  /** The edges that others meet, in runs: faces side by side on one line, facing one way (a long wall is cut into many), share a strip. */
  runs(): number[][] {
    const runs: number[][] = [];
    const lines = new Map<number, number[][]>();
    for (let e = 0; e < this.count; e++) {
      if (this.met[e]! < 0) continue;
      const line = this.line(e);
      const on = lines.get(line);
      const run = on?.find((r) => this.alike(r[0]!, e));
      if (run) {
        run.push(e);
        continue;
      }
      const made = [e];
      runs.push(made);
      if (on) on.push(made);
      else lines.set(line, [made]);
    }
    return runs;
  }

  private line(e: number): number {
    const { row } = this;
    const d = e * EDGE + DIR;
    const p = e * EDGE + FOOT;
    return mix(mix(mix(wayKey(row[d]!, row[d + 1]!, row[d + 2]!), Math.floor(row[p]! / GRID)), Math.floor(row[p + 1]! / GRID)), Math.floor(row[p + 2]! / GRID));
  }

  private alike(e: number, o: number): boolean {
    const a = e * EDGE;
    const b = o * EDGE;
    const m = this.faces[this.face[e]!]!.normal;
    const n = this.faces[this.face[o]!]!.normal;
    return near(m, 0, n, 0, 1e-4) && near(this.row, a + DIR, this.row, b + DIR, 1e-4) && near(this.row, a + OUT, this.row, b + OUT, 1e-4) && near(this.row, a + FOOT, this.row, b + FOOT, NEAR);
  }
}

/** Which cell beside its own an edge has to look in as well, `r` into its own. */
const beside = (r: number): number => (r < NEAR ? -1 : r > WIDE - NEAR ? 1 : 0);
const near = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, k: number, by: number): boolean => Math.abs(a[i]! - b[k]!) < by && Math.abs(a[i + 1]! - b[k + 1]!) < by && Math.abs(a[i + 2]! - b[k + 2]!) < by;

/** The strips themselves, a run of edges after the other. */
class Strips {
  readonly made: Skirts = { positions: [], normals: [], indices: [] };
  /** Where other faces meet the run, by where that begins. */
  private readonly begins: number[] = [];
  private readonly ends: number[] = [];
  private spans = 0;
  /**
   * The run's faces in the strip's own measures. Of each corner: how far along the line, and how far across it (below 0: over
   * the face). Of each face: its first corner, from where to where it reaches along the line, and how far across to its other edge.
   */
  private readonly along: number[] = [];
  private readonly across: number[] = [];
  private readonly first: number[] = [0];
  private readonly lo: number[] = [];
  private readonly hi: number[] = [];
  private readonly deep: number[] = [];
  private on = 0;

  constructor(
    private readonly faces: readonly Face[],
    private readonly edges: Edges,
  ) {
    for (const run of edges.runs()) this.lay(run);
  }

  private lay(run: readonly number[]): void {
    const { row, face, met, before, from, to } = this.edges;
    const at = run[0]! * EDGE;
    const foot: V = [row[at + FOOT]!, row[at + FOOT + 1]!, row[at + FOOT + 2]!];
    const dir: V = [row[at + DIR]!, row[at + DIR + 1]!, row[at + DIR + 2]!];
    const out: V = [row[at + OUT]!, row[at + OUT + 1]!, row[at + OUT + 2]!];
    this.spans = this.on = 0;
    for (const e of run) {
      for (let k = met[e]!; k >= 0; k = before[k]!) this.span(from[k]!, to[k]!);
      this.measure(this.faces[face[e]!]!.corners, foot, dir, out);
    }
    // Wound as the level's meshes wind the face (mapMeshes.ts FaceBuffer: against its corners' order), so the shadow map
    // culls it alike.
    const { corners, normal } = this.faces[face[run[0]!]!]!;
    const way = turn(normal, corners[0]!, corners[1]!, corners[2]!) > 0;
    const put = (t: number, w: number): V => [foot[0] + dir[0] * t + out[0] * w, foot[1] + dir[1] * t + out[1] * w, foot[2] + dir[2] * t + out[2] * w];
    for (let i = 0; i < this.spans; ) {
      const a = this.begins[i]!;
      let b = this.ends[i++]!;
      for (; i < this.spans && this.begins[i]! <= b + NEAR; i++) b = Math.max(b, this.ends[i]!);
      const lap = this.lap(a, b);
      this.quad(put(lap.from, -lap.back), put(lap.to, -lap.back), put(b, SKIRT), put(a, SKIRT), normal, way);
    }
  }

  /** One more meeting, into its place by where it begins. */
  private span(a: number, b: number): void {
    const { begins, ends } = this;
    let i = this.spans++;
    for (; i > 0 && begins[i - 1]! > a; i--) (begins[i] = begins[i - 1]!), (ends[i] = ends[i - 1]!);
    begins[i] = a;
    ends[i] = b;
  }

  private measure(corners: readonly V[], foot: V, dir: V, out: V): void {
    let lo = Infinity;
    let hi = -Infinity;
    let back = Infinity;
    let i = this.first[this.on]!;
    for (const p of corners) {
      const u = dot(p, dir);
      const v = (p[0] - foot[0]) * out[0] + (p[1] - foot[1]) * out[1] + (p[2] - foot[2]) * out[2];
      this.along[i] = u;
      this.across[i++] = v;
      lo = Math.min(lo, u);
      hi = Math.max(hi, u);
      back = Math.min(back, v);
    }
    this.lo[this.on] = lo;
    this.hi[this.on] = hi;
    this.deep[this.on] = -back;
    this.first[++this.on] = i;
  }

  /**
   * How far a strip from `a` to `b` can lap back over the faces it lies on, and from where to where: never out over the other
   * edge of a narrow face, nor past a slanted end (it would cast a line into the open).
   */
  private lap(a: number, b: number): { back: number; from: number; to: number } {
    const { lo, hi, deep, first, along, across } = this;
    let back = LAP;
    for (let k = 0; k < this.on; k++) if (hi[k]! > a && lo[k]! < b) back = Math.min(back, deep[k]!);
    let from = Infinity;
    let to = -Infinity;
    for (let k = 0; k < this.on && back > 0; k++) {
      if (hi[k]! <= a || lo[k]! >= b) continue;
      for (let i = first[k]!, end = first[k + 1]!; i < end; i++) {
        const j = i + 1 < end ? i + 1 : first[k]!;
        const u = across[i]! + back;
        const v = across[j]! + back;
        if (u * v > 0) continue;
        for (const t of u === v ? [along[i]!, along[j]!] : [along[i]! + ((along[j]! - along[i]!) * u) / (u - v)]) (from = Math.min(from, t)), (to = Math.max(to, t));
      }
    }
    from = Math.max(from, a);
    to = Math.min(to, b);
    return from < to ? { back, from, to } : { back: 0, from: a, to: b };
  }

  private quad(a: V, b: V, c: V, d: V, n: V, way: boolean): void {
    const { positions, normals, indices } = this.made;
    const i = positions.length / 3;
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    normals.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    if (turn(n, a, b, c) > 0 === way) indices.push(i, i + 2, i + 1, i, i + 3, i + 2);
    else indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
}

/** The skirts of a level's faces (`corners` clockwise from outside), in world space. `ground`: the terrain's vertices. */
export function sunSkirts(faces: readonly Face[], ground: Iterable<V> = []): Skirts {
  return new Strips(faces, new Edges(faces, new Sides(faces), lowest(faces, ground))).made;
}

/** The skirts as a mesh only the shadow map draws (atmosphere.ts sorts it in with the level); null when there are none. `like`: a level mesh, for which winding is its front. */
export function sunSkirtMesh(scene: Scene, faces: readonly RenderFace[], name: string, like: Mesh, ground: Iterable<V> = []): Mesh | null {
  const t = performance.now();
  const s = sunSkirts(faces, ground);
  if (!s.indices.length) return null;
  const mesh = new Mesh(name, scene);
  const vd = new VertexData();
  vd.positions = s.positions;
  vd.normals = s.normals;
  vd.indices = s.positions.length / 3 > 65535 ? new Uint32Array(s.indices) : s.indices;
  vd.applyToMesh(mesh);
  const front = (like.material as { _getEffectiveOrientation?: (mesh: Mesh) => number } | null)?._getEffectiveOrientation?.(like) ?? 0;
  mesh.material = shadowProxyMaterial(scene, 'cull', front);
  mesh.isPickable = false;
  mesh.layerMask = 0;
  mesh.freezeWorldMatrix();
  // (`ms`: how long they took to find, for the perf tools.)
  mesh.metadata = { shadowOnly: true, ms: performance.now() - t };
  return mesh;
}
