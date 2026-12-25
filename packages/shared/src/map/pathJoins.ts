import type { MapPath } from './schema.ts';
import { PATH_LOOKS, ROAD_MIN_WIDTH, pathDrawn, pathRoadTier } from './paths.ts';
import type { RibbonPlan } from './pathTunnels.ts';
import { racePath } from './racePath.ts';
import { pathGeometry, pathRing, type TrackSample } from './track.ts';
import { hypot } from '../math.ts';

/**
 * Where drawn paths run into one another, and where one bends tighter than it is wide (a trial:
 * docs/design/2026-12-24-path-junctions). All of it is worked out from the paths each time they change; nothing of it is
 * in a map's file, and a path that meets nothing and bends gently has the very ribbon it always had.
 *
 * A path that ends on another's side opens into it in a mouth: its ribbon comes level with the other's along that one's
 * edge and stops there (never out at its far side), its two corners are rounded, and the other's edge line goes round them
 * into its own. Where two cross one goes on and the other has a mouth on each side of it: the street goes on, else the
 * road, else the walk, and of a kind the later one in the map's list.
 */

/** An open end this near (m) to another path's ribbon, straight on from it or back, is joined to it; or half its own width, where that is more. */
export const JOIN_REACH = 1;
/**
 * Lines further apart in height (m) than this where they meet have nothing to do with one another: a road over a tunnel's
 * hill, the one in the tunnel (pathTunnels.ts has a line buried from there on). Less says nothing: a path lies on the ground
 * wherever its line runs, and the ground may have been moved since that was drawn.
 */
export const JOIN_STEP = 2;
/** Paths that meet at a finer angle than this run beside one another: the sine of 12° (written out: every browser reckons with the same number). */
const BESIDE = 0.20791169081775934;
/**
 * A joined ribbon goes down over its mouth to so much (m) under the other along that one's edge, more than two ribbons on the
 * same uneven ground may differ (ribbonTriangles.ts, FOLD_BEND); it runs on so far under it, and is this far down there.
 */
const EDGE_DIP = 0.015;
const UNDER = 0.2;
const UNDER_DIP = 0.03;
/** … and so much (m) deeper at the edge for each other path that comes in over it there: that one would lie at its very height. */
const CROWD_DIP = 0.012;
/** A rounded corner's pieces: so many, or one for so much (m) of it along the path, at most twice as many. */
const PIECES = 6;
const PIECE = 0.35;
/** Where a path bends tighter than it is wide, no two of its rows differ by more than 12°: the cosine of that. */
const TURN = 0.9781476007338057;
/** A road's line along its middle ends this far (m) before the other road's edge. */
const MIDDLE_STOP = 0.3;

interface Place {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
}

/** Where a place lies beside a path: how far along it, how far to its right, which way it runs there, whether past an open end, and by which piece of its line. */
interface Beside {
  s: number;
  off: number;
  dx: number;
  dz: number;
  past: boolean;
  i: number;
}

/** A path's line as its joins measure it: its points, and straight on past an open end. */
class Line {
  readonly pts: readonly TrackSample[];
  readonly long: number;
  readonly loop: boolean;
  readonly half: number;
  readonly box: readonly [number, number, number, number];
  private readonly xz: Float64Array;

  constructor(readonly path: MapPath) {
    const g = pathGeometry(path);
    this.pts = pathRing(g);
    this.xz = Float64Array.from(this.pts.flatMap((q) => [q.x, q.z]));
    this.long = g.length;
    this.loop = g.loop;
    this.half = path.width / 2;
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of this.pts) [x0, z0, x1, z1] = [Math.min(x0, q.x), Math.min(z0, q.z), Math.max(x1, q.x), Math.max(z1, q.z)];
    this.box = [x0 - this.half, z0 - this.half, x1 + this.half, z1 + this.half];
  }

  private bends?: number[];
  /** How far along it its ribbon would run back over itself: where it turns tighter than it is wide to its inside. */
  tight(): readonly number[] {
    const back = (a: TrackSample, b: TrackSample, off: number) => (b.x + b.dz * off - a.x - a.dz * off) * b.dx + (b.z - b.dx * off - a.z + a.dx * off) * b.dz < 0;
    return (this.bends ??= this.pts.flatMap((b, i) => (i && (back(this.pts[i - 1]!, b, -this.half) || back(this.pts[i - 1]!, b, this.half)) ? [b.s] : [])));
  }

  /** The last of its points at or before `s` along it (never its very last). */
  index(s: number): number {
    let [lo, hi] = [0, this.pts.length - 2];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.pts[mid]!.s <= s) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Its pieces within `by` of `s` along it (near). */
  about(s: number, by: number): [number, number] {
    const n = this.pts.length - 1;
    if (this.loop && 2 * by >= this.long) return [0, n];
    const [i, a, b] = [s, s - by, s + by].map((v) => this.index(this.loop ? ((v % this.long) + this.long) % this.long : v)) as [number, number, number];
    return [a > i ? a - n : a, b < i ? b + n : b];
  }

  /** A stretch along it, on a closed one the shorter way round. */
  round(by: number): number {
    return this.loop ? by - Math.round(by / this.long) * this.long : by;
  }

  /** The place `s` along it and `off` to its right. */
  at(s: number, off = 0): Place {
    if (this.loop) s = ((s % this.long) + this.long) % this.long;
    const i = this.index(s);
    const [a, b] = [this.pts[i]!, this.pts[i + 1]!];
    const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    let [dx, dz] = [a.dx + (b.dx - a.dx) * t, a.dz + (b.dz - a.dz) * t];
    const l = hypot(dx, dz) || 1;
    [dx, dz] = [dx / l, dz / l];
    const on = s < 0 ? s : Math.max(0, s - this.long);
    return { x: a.x + (b.x - a.x) * t + dx * on + dz * off, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t + dz * on - dx * off, dx, dz };
  }

  /** What lies nearest to a place, of its pieces `from` to `to` (a closed path's go on round past its last). */
  near(x: number, z: number, from = 0, to = this.pts.length - 2): Beside {
    const { pts, loop } = this;
    const n = pts.length - 1;
    if (!loop || to - from >= n) [from, to] = [Math.max(0, from), Math.min(n - 1, to)];
    // (Asked thousands of times for a map: plain numbers.)
    const xz = this.xz;
    let least = Infinity;
    let i = 0;
    let t = 0;
    for (let k = from; k <= to; k++) {
      const c = loop ? (k + n) % n : k;
      const ax = xz[c * 2]!;
      const az = xz[c * 2 + 1]!;
      const vx = xz[c * 2 + 2]! - ax;
      const vz = xz[c * 2 + 3]! - az;
      const f = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      const ex = x - ax - vx * f;
      const ez = z - az - vz * f;
      const d = ex * ex + ez * ez;
      if (d < least) {
        least = d;
        i = c;
        t = f;
      }
    }
    const [a, b] = [pts[i]!, pts[i + 1]!];
    const long = hypot(b.x - a.x, b.z - a.z) || 1e-9;
    const [dx, dz] = [(b.x - a.x) / long, (b.z - a.z) / long];
    const [px, pz] = [x - a.x, z - a.z];
    const along = px * dx + pz * dz;
    const right = px * dz - pz * dx;
    const past = !loop && ((i === 0 && along < 0) || (i === n - 1 && along > long));
    return { s: a.s + (past ? along : t * long), off: past ? right : Math.sign(right) * Math.sqrt(least), dx, dz, past, i };
  }
}
const lines = new WeakMap<MapPath, Line>();
function lineOf(p: MapPath): Line {
  let line = lines.get(p);
  if (!line) lines.set(p, (line = new Line(p)));
  return line;
}

const apart = (a: Line['box'], b: Line['box'], by: number): boolean => a[0] > b[2] + by || b[0] > a[2] + by || a[1] > b[3] + by || b[1] > a[3] + by;

/** A place on a path's line that lies within another's ribbon: how far along it, and the piece of the other's line nearest to it. */
interface Within {
  on: Line;
  s: number;
  i: number;
}

/** What an open end runs into the side of, its line run straight on or cut back a little: of several the street before the road before the walk, then the nearest. */
function endOn(a: Line, way: 1 | -1, lines: readonly Line[]): Within | null {
  const end = way > 0 ? a.long : 0;
  const e = a.at(end);
  const reach = Math.max(JOIN_REACH, a.half);
  let best: (Within & { tier: number; gap: number }) | null = null;
  for (const on of lines) {
    if (on === a || apart([e.x, e.z, e.x, e.z], on.box, reach)) continue;
    const least = on.near(e.x, e.z);
    if (Math.abs(least.off) > on.half + reach) continue;
    for (const gap of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.5, -1.5, 2, -2, 3, -3, 4, -4, 5, -5]) {
      if (Math.abs(gap) > reach) break;
      const s = end + way * gap;
      const p = a.at(s);
      const near = on.near(p.x, p.z, least.i - 20, least.i + 20);
      if (near.past || Math.abs(near.off) > on.half || Math.abs(p.y - on.at(near.s).y) > JOIN_STEP) continue;
      const fine = Math.abs(p.dx * near.dz - p.dz * near.dx);
      // (Beside it, or at its very end: two ends that make a corner, not a mouth.)
      const wide = a.half / Math.max(fine, 1e-6);
      if (fine < BESIDE || (!on.loop && (near.s < wide || on.long - near.s < wide))) break;
      const tier = pathRoadTier(on.path);
      if (!best || tier > best.tier || (tier === best.tier && Math.abs(gap) < best.gap)) best = { on, s, i: near.i, tier, gap: Math.abs(gap) };
      break;
    }
  }
  return best;
}

/** The squares (m) the lines' pieces are looked up by. */
const CELL = 4;

/** Where the paths' lines cross one another (not an end that runs a little past another's middle): how far along each. */
function crossings(lines: readonly Line[]): { a: Line; s: number; i: number; b: Line; t: number; k: number }[] {
  const out: ReturnType<typeof crossings> = [];
  const cells = new Map<number, [Line, number][]>();
  const cell = (v: number) => Math.floor(v / CELL);
  const inside = (l: Line, s: number, wide: number) => l.loop || (s > wide && l.long - s > wide);
  for (const b of lines)
    for (let k = 0; k + 1 < b.pts.length; k++) {
      const [p, q] = [b.pts[k]!, b.pts[k + 1]!];
      const [vx, vz] = [q.x - p.x, q.z - p.z];
      for (let x = cell(Math.min(p.x, q.x)); x <= cell(Math.max(p.x, q.x)); x++)
        for (let z = cell(Math.min(p.z, q.z)); z <= cell(Math.max(p.z, q.z)); z++) {
          const key = x * 65536 + z;
          const list = cells.get(key);
          if (!list) cells.set(key, [[b, k]]);
          for (const [a, i] of list ?? []) {
            if (a === b) continue;
            const [u, v] = [a.pts[i]!, a.pts[i + 1]!];
            const [wx, wz] = [v.x - u.x, v.z - u.z];
            const turn = wx * vz - wz * vx;
            if (Math.abs(turn) < 1e-9) continue;
            // (Once, where both lie in two squares: in the first of those.)
            if (Math.max(cell(Math.min(p.x, q.x)), cell(Math.min(u.x, v.x))) !== x || Math.max(cell(Math.min(p.z, q.z)), cell(Math.min(u.z, v.z))) !== z) continue;
            const f = ((p.x - u.x) * vz - (p.z - u.z) * vx) / turn;
            const g = ((p.x - u.x) * wz - (p.z - u.z) * wx) / turn;
            // (Each piece with its first point, not its last.)
            if (f < 0 || f >= 1 || g < 0 || g >= 1) continue;
            const [s, t] = [u.s + (v.s - u.s) * f, p.s + (q.s - p.s) * g];
            const fine = Math.abs(turn) / (hypot(wx, wz) * hypot(vx, vz));
            if (fine > BESIDE && inside(a, s, b.half / fine) && inside(b, t, a.half / fine) && Math.abs(a.at(s).y - b.at(t).y) <= JOIN_STEP) out.push({ a, s, i, b, t, k });
          }
          list?.push([b, k]);
        }
    }
  return out;
}

/** One of a mouth's corners: the rounded edge from where the path's own edge leaves its way to where it reaches the other's. */
interface Corner {
  /** Where along the path it begins, and where along the other it ends. */
  from: number;
  to: number;
  /** Its places from the path's edge (0) to the other's (1), `inset` (m) into the paving. */
  at(u: number, inset: number): { x: number; z: number };
  /** How much is left there of its way to the other's edge (1 at its beginning, 0 at its end), and how much it has made of its way out along that. */
  way(u: number): readonly [number, number];
}

/** A place where a path runs in under another's edge. */
interface Mouth {
  /** Which way along the path the other lies: 1 towards its last point. */
  way: 1 | -1;
  on: MapPath;
  /** The corners at its left edge and at its right. */
  corners: readonly [Corner, Corner];
  /** Where along the path its middle comes to the other's edge. */
  s: number;
  /** How far (m) back along the path from there the two are near one another. */
  beside: number;
  /** Where along the path its line `off` to its right comes to the other's edge. */
  meets(off: number): number;
  /** A place on the other's edge: `f` of the way from the left corner's end to the right one's. */
  edge(f: number): { x: number; z: number };
  /** The way in under the other from a place on its edge. */
  inward(x: number, z: number): { dx: number; dz: number };
  /** How many pieces its corners are drawn in. */
  pieces: number;
}

/** An opening in a road's edge line, on its left (-1) or its right (1), between the two corners of another road's mouth (`first`, `last` along it; `of`: that road's id). */
interface Opening {
  of: string;
  side: 1 | -1;
  first: Corner;
  last: Corner;
  pieces: number;
}

export interface PathJoins {
  /** Each path's mouths, by its id: one at an end that is joined to another path, two where it runs under one. */
  mouths: ReadonlyMap<string, readonly (readonly [Mouth] | readonly [Mouth, Mouth])[]>;
  /** Where a road's edge lines open for others' mouths, by its id. */
  opens: ReadonlyMap<string, readonly Opening[]>;
  /** The other paths (their ids) that come in at the same stretch of the same edge as a mouth. */
  crowds: ReadonlyMap<Mouth, readonly string[]>;
}

const NONE: PathJoins = { mouths: new Map(), opens: new Map(), crowds: new Map() };
const joinsOf = new WeakMap<readonly MapPath[], PathJoins>();

/** An asphalt road wide enough for its lines (pathMeshes.ts). */
const lined = (p: MapPath): boolean => PATH_LOOKS[p.style].lines && p.width >= ROAD_MIN_WIDTH;

/** The joins of a map's drawn paths, but for a race road's (kept for a list of paths; an edit makes a new one). */
export function pathJoins(paths: readonly MapPath[] | null | undefined): PathJoins {
  if (!paths?.length) return NONE;
  let joins = joinsOf.get(paths);
  if (!joins) joinsOf.set(paths, (joins = findJoins(paths)));
  return joins;
}

function findJoins(paths: readonly MapPath[]): PathJoins {
  const race = racePath({ paths });
  const lines = paths.filter((p) => p.points.length >= 2 && pathDrawn(p) && p !== race).map(lineOf);
  const mouths = new Map<string, (readonly [Mouth] | readonly [Mouth, Mouth])[]>();
  const opens = new Map<string, Opening[]>();
  const found: Join[] = [];
  for (const line of lines) {
    if (line.loop) continue;
    const ends = ([-1, 1] as const).map((way) => {
      const at = endOn(line, way, lines);
      const m = at && mouthOf(line, way, at);
      return m && { at, m };
    });
    // (A short way from one road to the next: its corners share what lies between the two.)
    const [a, b] = ends.map((e) => e && [-1, 0, 1].map((k) => e.m.mouth.meets(k * line.half)));
    if (a && b && Math.max(...ends[0]!.m.mouth.corners.map((c) => c.from)) >= Math.min(...ends[1]!.m.mouth.corners.map((c) => c.from))) {
      const room = (Math.min(...b) - Math.max(...a)) * 0.49;
      for (const [k, way] of [[0, -1], [1, 1]] as const) {
        const m = mouthOf(line, way, ends[k]!.at, room);
        ends[k] = m && { at: ends[k]!.at, m };
      }
    }
    for (const e of ends) if (e) found.push(joinOf(line, e.at.on, [e.m]));
  }
  // Two that cross: one opens into the other on both of its sides.
  for (const { a, s, i, b, t, k } of crossings(lines)) {
    const [low, at]: [Line, Within] = pathRoadTier(a.path) > pathRoadTier(b.path) ? [b, { on: a, s: t, i }] : [a, { on: b, s, i: k }];
    const [one, two] = [mouthOf(low, 1, at), mouthOf(low, -1, at)];
    if (!one || !two || one.open.side === two.open.side) continue;
    // (Not where a closed path has its first point in there: its ribbon begins and ends at it.)
    const j = joinOf(low, at.on, [one, two]);
    if (low.loop && (j.cut[0] < 2 || j.cut[1] > low.long - 2)) continue;
    // (Nor across a bend tighter than it is wide, which has only one side there.)
    if (!at.on.tight().some((t) => meet([t - at.on.half, t + at.on.half], j.side, at.on))) found.push(j);
  }
  // A path is cut only where the one it meets is whole, and once at a place: of joins in one another's way the greater
  // road's stands, else the first in the map's list, and the other two paths lie one over the other.
  const kept: Join[] = [];
  for (const j of found.sort((a, b) => pathRoadTier(b.line.path) - pathRoadTier(a.line.path))) {
    if (kept.some((k) => (k.line === j.line && meet(k.cut, j.cut, k.line)) || (k.line === j.on && meet(k.cut, j.side, k.line)) || (k.on === j.line && meet(k.side, j.cut, k.on)))) continue;
    kept.push(j);
    const { id } = j.line.path;
    mouths.set(id, [...(mouths.get(id) ?? []), j.made.map((m) => m.mouth) as unknown as readonly [Mouth]]);
    if (lined(j.line.path) && lined(j.on.path)) opens.set(j.on.path.id, [...(opens.get(j.on.path.id) ?? []), ...j.made.map((m) => m.open)]);
  }
  const crowds = new Map<Mouth, string[]>();
  const along = ({ on, open: { first, last } }: { on: Line; open: Opening }): Join['cut'] => [first.to, first.to + on.round(last.to - first.to)];
  for (const j of kept)
    for (const { mouth, open } of j.made) {
      const others = kept.filter((k) => k.on === j.on && k.line !== j.line && k.made.some((m) => m.open.side === open.side && meet(along({ on: j.on, open }), along({ on: j.on, open: m.open }), j.on)));
      if (others.length) crowds.set(mouth, others.map((k) => k.line.path.id));
    }
  return { mouths, opens, crowds };
}

/** Two paths joined: the stretch of the one that is taken out of it, and the stretch of the other's line it comes to. */
interface Join {
  line: Line;
  on: Line;
  made: readonly { mouth: Mouth; open: Opening }[];
  cut: readonly [number, number];
  side: readonly [number, number];
}
function joinOf(line: Line, on: Line, made: Join['made']): Join {
  const corners = made.flatMap((m) => [...m.mouth.corners]);
  const [from, to] = [corners.map((c) => c.from), corners.map((c) => c.to)];
  const { way } = made[0]!.mouth;
  // (On a closed path: about one of them, whichever way round.)
  const by = to.map((t) => to[0]! + on.round(t - to[0]!));
  return { line, on, made, cut: made.length > 1 ? [Math.min(...from), Math.max(...from)] : way > 0 ? [Math.min(...from), Infinity] : [-Infinity, Math.max(...from)], side: [Math.min(...by), Math.max(...by)] };
}
/** Whether two stretches of a path share something (on a closed one, round past its first point too). */
const meet = (a: Join['cut'], b: Join['cut'], on: Line): boolean => (on.loop ? [-on.long, 0, on.long] : [0]).some((by) => a[0] < b[1] + by && b[0] + by < a[1]);

/** The mouth of a path in another's side, back along its line from a place within that one's ribbon. Null where it has none: it lies all within the other, or comes out past its end. `most`: how long (m) its corners may be along it. */
function mouthOf(line: Line, way: 1 | -1, { on, s, i }: Within, most = Infinity): { mouth: Mouth; open: Opening } | null {
  // (A long path's far parts are no nearer.)
  const place = (x: number, z: number) => on.near(x, z, i - 45, i + 45);
  // Back along the path's line until it is out of the other's ribbon.
  const back = s;
  let n = place(line.at(s).x, line.at(s).z);
  while (Math.abs(n.off) <= on.half) {
    s -= way * 0.25;
    if (Math.abs(back - s) > 8 * on.half + 4 || (!line.loop && (way > 0 ? s < 0 : s > line.long))) return null;
    n = place(line.at(s).x, line.at(s).z);
  }
  const side: 1 | -1 = n.off > 0 ? 1 : -1;
  const out = (at: number, off: number) => {
    const p = line.at(at, off);
    return side * place(p.x, p.z).off - on.half;
  };
  const start = s;
  const m0 = line.at(start);
  const fine = Math.max(BESIDE, Math.abs(m0.dx * n.dz - m0.dz * n.dx));
  // (As far as it is to a straight edge at this angle, and half as much again.)
  const steps = Math.ceil(((1.5 * line.half * Math.sqrt(1 - fine * fine)) / fine + 2) / 0.25);
  const ends = new Map<number, number>();
  const meets = (off: number): number => {
    let s = ends.get(off);
    if (s === undefined) ends.set(off, (s = find(off)));
    return s;
  };
  const find = (off: number): number => {
    let a = start;
    const step = way * 0.25;
    let k = 0;
    if (out(a, off) > 0) for (; k < steps && out(a + step, off) > 0; k++) a += step;
    else for (; k < steps && out(a, off) <= 0; k++) a -= step;
    if (k === steps) return NaN;
    let b = a + step;
    for (let k = 0; k < 20; k++) {
      const mid = (a + b) / 2;
      if (out(mid, off) > 0) a = mid;
      else b = mid;
    }
    return b;
  };

  /** Whether the other's edge runs nearly straight from one place on it to another. */
  const straight = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(side * place((a.x + b.x) / 2, (a.z + b.z) / 2).off - on.half) < 0.15;
  // They come to the edge one after another along it: not some to one arm of a bend and some to the other, nor to its inside.
  const cols = Math.max(2, Math.ceil(2 * line.half));
  let was: { s: number; p: Place } | null = null;
  let along = 0;
  for (let c = 0; c <= cols; c++) {
    const off = 2 * line.half * (c / cols - 0.5);
    const t = meets(off);
    // (Nor far on past its own end: a wide path at a flat angle on a narrow one.)
    if (Number.isNaN(t) || (!line.loop && (way > 0 ? t - line.long : -t) > on.half + 2 * line.half)) return null;
    const p = line.at(t, off);
    const q = place(p.x, p.z);
    if (q.past) return null;
    if (was) {
      const by = on.round(q.s - was.s);
      if (by * along < 0 || Math.abs(by) > 3 * hypot(p.x - was.p.x, p.z - was.p.z) + 0.3 || !straight(p, was.p)) return null;
      along = Math.sign(by) || along;
    }
    was = { s: q.s, p };
  }
  // The rounding takes half the narrower path's width of each edge, whatever the angle (a sharp corner gets a narrow nose, a
  // flat one a long, gentle curve), as far as both paths go on.
  const corner = Math.min(line.half, on.half);
  const [left, right] = ([-1, 1] as const).map((j): Corner | null => {
    const sT = meets(j * line.half);
    const t = line.at(sT, j * line.half);
    const q = place(t.x, t.z);
    if (q.past) return null;
    // Along the other's edge away from the path, and the angle of the ground between the two edges (the sine of half of it).
    const e = (q.dx * t.dz - q.dz * t.dx) * j > 0 ? 1 : -1;
    const angle = Math.sqrt(Math.max(0, 1 + way * e * (t.dx * q.dx + t.dz * q.dz)) / 2);
    const room = Math.min((way > 0 ? sT : line.long - sT) / 2, on.loop ? Infinity : e > 0 ? on.long - q.s : q.s);
    // (Nothing of the path left on this side of the edge: a short end that comes out beside the other.)
    if (room < 0) return null;
    let long = Math.min(corner, room, most);
    // (Less where that would be round a sharp bend of either: no edge of theirs runs there.)
    const edges = (by: number) => {
      const [a, b] = [line.at(sT - way * by, j * line.half), on.at(q.s + e * by, side * on.half)];
      const i = line.index(sT - way * by);
      return Math.abs(line.near(a.x, a.z, i - 45, i + 45).off) > line.half - 0.03 && Math.abs(place(b.x, b.z).off) > on.half - 0.03 && straight(t, b);
    };
    while (long >= 0.2 && !edges(long)) long /= 2;
    if (long < 0.2) long = 0;
    const a = line.at(sT - way * long, j * line.half);
    // (Not rounded: right where the two edges meet, which at a bend isn't square to the other's line.)
    const b = { ...on.at(q.s + e * long, side * on.half), ...(long ? {} : { x: t.x, z: t.z }) };
    const bow = ((4 / 3) * angle) / (1 + angle);
    const h = bow * long;
    const [c, d] = [{ x: a.x + a.dx * way * h, z: a.z + a.dz * way * h }, { x: b.x - b.dx * e * h, z: b.z - b.dz * e * h }];
    const left = (u: number) => (1 - u) * (1 - u) * (1 - u + 3 * u * (1 - bow));
    return {
      from: sT - way * long,
      to: q.s + e * long,
      way: (u) => [left(u), left(1 - u)],
      at(u, inset) {
        const v = 1 - u;
        const mix = (k: 'x' | 'z') => v * v * v * a[k] + 3 * v * v * u * c[k] + 3 * v * u * u * d[k] + u * u * u * b[k];
        let [tx, tz] = [0, 0];
        for (const [p, r, w] of [[a, c, v * v], [c, d, 2 * v * u], [d, b, u * u]] as const) [tx, tz] = [tx + (r.x - p.x) * w, tz + (r.z - p.z) * w];
        if (hypot(tx, tz) < 1e-6) [tx, tz] = u < 0.5 ? [a.dx * way, a.dz * way] : [-b.dx * e, -b.dz * e];
        const l = hypot(tx, tz);
        // Into the paving: to the left of the right edge as it runs to the other path.
        const w = (way * j * inset) / l;
        return { x: mix('x') - tz * w, z: mix('z') + tx * w };
      },
    };
  });
  if (!left || !right) return null;
  // (Nor does it open where it bends that tightly itself.)
  const [first, last] = [Math.min(left.from, right.from, meets(-line.half), meets(line.half)) - 1, Math.max(left.from, right.from, meets(-line.half), meets(line.half)) + 1];
  if (line.tight().some((t) => t > first && t < last)) return null;
  const middle = meets(0);
  const m = line.at(middle);
  const e = place(m.x, m.z);
  const long = Math.max(Math.abs(left.from - meets(-line.half)), Math.abs(right.from - meets(line.half)));
  const pieces = Math.min(2 * PIECES, Math.max(PIECES, Math.ceil(long / PIECE)));
  const mouth: Mouth = {
    way,
    pieces,
    on: on.path,
    corners: [left, right],
    s: middle,
    beside: (line.half + on.half + 2 * corner + 1) / Math.max(BESIDE, Math.abs(m.dx * e.dz - m.dz * e.dx)) + 1,
    meets,
    edge: (f) => on.at(left.to + on.round(right.to - left.to) * f, side * on.half),
    inward: (x, z) => {
      const q = place(x, z);
      return { dx: -q.dz * side, dz: q.dx * side };
    },
  };
  const [one, two] = on.round(right.to - left.to) > 0 ? [left, right] : [right, left];
  return { mouth, open: { of: line.path.id, side, first: one, last: two, pieces } };
}

/** A path as far as it is drawn: places on it and how far (m) its ribbon reaches round each, in stretches with their bounds. */
interface LaidOut {
  box: Line['box'];
  mouths: readonly Mouth[];
  /** Whether nothing of it is drawn there: past its mouth. */
  hidden(s: number): boolean;
  runs: { box: Line['box']; pts: Spot[] }[];
}
interface Spot {
  x: number;
  z: number;
  s: number;
  half: number;
}
const RUN = 12;
const laidOuts = new WeakMap<PathJoins, Map<MapPath, LaidOut>>();

function boundsOf(pts: readonly Spot[]): Line['box'] {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of pts) [x0, z0, x1, z1] = [Math.min(x0, q.x - q.half), Math.min(z0, q.z - q.half), Math.max(x1, q.x + q.half), Math.max(z1, q.z + q.half)];
  return [x0, z0, x1, z1];
}

function laidOut(p: MapPath, joins: PathJoins): LaidOut {
  let of = laidOuts.get(joins);
  if (!of) laidOuts.set(joins, (of = new Map()));
  let out = of.get(p);
  if (!out) {
    const half = p.width / 2;
    const list = joins.mouths.get(p.id) ?? [];
    const mouths = list.flat();
    const hidden = (s: number) => list.some(([one, two]) => (two ? s > one.s && s < two.s : (s - one.s) * one.way > 0));
    const pts: Spot[] = pathGeometry(p).samples.filter((q) => !hidden(q.s)).map((q) => ({ x: q.x, z: q.z, s: q.s, half }));
    // The rounded corners reach out beside it.
    for (const m of mouths) for (const c of m.corners) for (const u of [0.5, 0.8, 1]) pts.push({ ...c.at(u, 0), s: m.s, half: 0 });
    const runs = Array.from({ length: Math.ceil(pts.length / RUN) }, (_, k) => pts.slice(k * RUN, (k + 1) * RUN)).map((run) => ({ box: boundsOf(run), pts: run }));
    of.set(p, (out = { box: boundsOf(pts), mouths, hidden, runs }));
  }
  return out;
}

/**
 * Whether two drawn paths' ribbons lie over one another (or so near that they might) anywhere but where one has its mouth
 * in the other's side: then one is drawn a step over the other all along (pathDrawLevels).
 */
export function pathsOverlap(a: MapPath, b: MapPath, joins: PathJoins): boolean {
  const [p, q] = [laidOut(a, joins), laidOut(b, joins)];
  if (apart(p.box, q.box, 0)) return false;
  // On its way to its mouth in the other's side a path only comes near it (unless it runs over another part of it there).
  const [mine, theirs] = [p.mouths.filter((m) => m.on === b), q.mouths.filter((m) => m.on === a)];
  const over = (low: MapPath, from: LaidOut, ways: readonly Mouth[], high: MapPath, to: LaidOut): boolean => {
    const [line, on] = [lineOf(low), lineOf(high)];
    return ways.some((m) =>
      [-0.9, 0, 0.9].some((f) => {
        const end = m.meets(f * line.half) - m.way * 0.3;
        return from.runs.some((r) =>
          r.pts.some((v) => {
            if (!v.half || Math.abs(v.s - m.s) >= m.beside || (end - v.s) * m.way < 0) return false;
            const at = line.at(v.s, f * line.half);
            const n = on.near(at.x, at.z);
            return !n.past && Math.abs(n.off) < on.half - 0.1 && !to.hidden(n.s);
          }),
        );
      }),
    );
  };
  if (over(a, p, mine, b, q) || over(b, q, theirs, a, p)) return true;
  const there = (v: Spot, ways: readonly Mouth[]) => ways.some((m) => Math.abs(v.s - m.s) < m.beside);
  for (const r of p.runs)
    for (const o of q.runs) {
      if (apart(r.box, o.box, 1)) continue;
      for (const v of r.pts) {
        if (there(v, mine)) continue;
        // Points are up to 2 m apart: a metre of slack so ribbons that just touch count.
        for (const w of o.pts) if ((v.x - w.x) ** 2 + (v.z - w.z) ** 2 < (v.half + w.half + 1) ** 2 && !there(w, theirs)) return true;
      }
    }
  return false;
}

/** What a ribbon is: the paving itself, an edge line, or the line along the middle. */
export type RibbonPart = 'paving' | 'edge' | 'middle';

interface Row {
  /** x and z of each point across it. */
  at: number[];
  s: number;
  y: number;
  along: number[];
  /** The column each point stands for (a rounded corner's lie beyond them). */
  col: number[];
  /** How far (m) it lies over the height its path is drawn at. */
  up: number;
  /** Only on the way from the path's own rows to the mouth: left out where another mouth of the path is as near. */
  way?: true;
}

/**
 * A ribbon between `from` and `to` (m to the right of its path's line) with its path's mouths and openings in it; `plan`:
 * as it is without them, a row for each point of the path's line (pathRing) or more of them where it bends (bentRows; `s`
 * and `y`: how far along that line each is, and its own height there); `lift`: how high over the ground each path is
 * drawn (pathDrawLevels), so that it comes level with the one it meets.
 */
export function joinedPlan(p: MapPath, joins: PathJoins, lift: (id: string) => number, plan: RibbonPlan, from: number, to: number, part: RibbonPart, y = pathRing(pathGeometry(p)).map((q) => q.y)): { plan: RibbonPlan; y: number[] } {
  const [mouths, opens] = [joins.mouths.get(p.id), part === 'edge' && joins.opens.get(p.id)?.filter((o) => o.side === Math.sign(from + to))];
  if (!mouths && !(opens && opens.length)) return { plan, y };
  const line = lineOf(p);
  const cols = plan.rows[0]!.length / 2 - 1;
  const own = lift(p.id);
  // Stretches along the path taken out of the ribbon, and the rows that come in their place before the gap and after it.
  const cuts: { from: number; to: number; before: Row[]; after: Row[]; open?: true }[] = [];
  for (const [one, two] of mouths ?? []) {
    const rise = lift(one.on.id) - own;
    const dip = (m: Mouth) => Math.min(UNDER_DIP, EDGE_DIP + CROWD_DIP * (joins.crowds.get(m) ?? []).filter((id) => lift(id) > own).length);
    const a = mouthRows(line, one, from, to, cols, part, rise, dip(one));
    const b = two && mouthRows(line, two, from, to, cols, part, rise, dip(two));
    if (b) cuts.push({ from: a.s, to: b.s, before: a.rows, after: b.rows.reverse() });
    else if (one.way > 0) cuts.push({ from: a.s, to: Infinity, before: a.rows, after: [] });
    else cuts.push({ from: -Infinity, to: a.s, before: [], after: a.rows.reverse() });
  }
  for (const o of opens || []) {
    // The line goes round both corners into the other road's own.
    const rise = lift(o.of) - own;
    const round = (corner: Corner): Row[] =>
      Array.from({ length: o.pieces }, (_, k) => {
        const u = k / o.pieces;
        const at = [from, to].flatMap((off) => Object.values(corner.at(u, line.half - Math.abs(off))));
        return { at, s: corner.to, y: line.at(corner.to).y, along: [0, 0], col: [0, 1], up: rise * (1 - eased(u)) };
      });
    const before = [straight(line, o.first.to, from, to, cols), ...round(o.first).reverse()];
    const after = [...round(o.last), straight(line, o.last.to, from, to, cols)];
    const [a, b] = [o.first.to, o.last.to].map((s) => (line.loop ? ((s % line.long) + line.long) % line.long : s)) as [number, number];
    if (a < b) cuts.push({ from: a, to: b, before, after, open: true });
    // (On a closed path, past its first point and round to its last.)
    else cuts.push({ from: a, to: Infinity, before, after: [], open: true }, { from: -Infinity, to: b, before: [], after, open: true });
  }

  const out = { rows: [] as number[][], s: [] as number[], along: [] as number[][], col: [] as number[][], up: [] as number[], gaps: new Set<number>() };
  const ys: number[] = [];
  const all = Array.from({ length: cols + 1 }, (_, c) => c);
  const put = (r: Row) => {
    out.rows.push(r.at);
    out.s.push(r.s);
    out.along.push(r.along);
    out.col.push(r.col);
    out.up.push(r.up);
    ys.push(r.y);
  };
  // Two mouths so near one another that none of the path's own rows lies between them (a short way from one road to the next).
  cuts.sort((a, b) => a.from - b.from);
  for (const [i, c] of cuts.entries()) {
    const was = cuts[i - 1];
    if (!was || c.open || was.open || c.from >= was.to) continue;
    [was.after, c.before] = [was.after, c.before].map((rows) => rows.filter((r) => !r.way)) as [Row[], Row[]];
    // (Between two of its rows.)
    was.to = c.from += 1e-4;
  }
  let next = 0;
  let done = -Infinity;
  for (const c of [...cuts, null]) {
    // (A line that would open where its own road has already ended.)
    if (c && c.from < done) continue;
    for (; next < plan.rows.length && (!c || plan.s[next]! <= c.from + 1e-9); next++) {
      if (plan.gaps?.has(next)) out.gaps.add(out.rows.length);
      put({ at: plan.rows[next]!, s: plan.s[next]!, y: y[next]!, along: plan.along?.[next] ?? all.map(() => plan.s[next]!), col: all, up: 0 });
    }
    if (!c) break;
    c.before.forEach(put);
    if (out.rows.length) out.gaps.add(out.rows.length - 1);
    c.after.forEach(put);
    while (next < plan.rows.length && plan.s[next]! < c.to - 1e-9) next++;
    done = c.to;
  }
  return { plan: out, y: ys };
}

const eased = (t: number): number => t * t * (3 - 2 * t);

/** A row straight across a ribbon. */
function straight(line: Line, s: number, from: number, to: number, cols: number): Row {
  const at: number[] = [];
  const col: number[] = [];
  for (let c = 0; c <= cols; c++) {
    const p = line.at(s, from + ((to - from) * c) / cols);
    at.push(p.x, p.z);
    col.push(c);
  }
  return { at, s, y: line.at(s).y, along: col.map(() => s), col, up: 0 };
}

/**
 * A ribbon's rows at a mouth, from the path's own last row before it (`s` along it, not among them) to the other path's
 * edge and, the paving, a little way on under it; `rise`: how much higher the other is drawn, `dip`: how far (m) under it
 * the paving comes to its edge.
 */
function mouthRows(line: Line, m: Mouth, from: number, to: number, cols: number, part: RibbonPart, rise: number, dip: number): { s: number; rows: Row[] } {
  const { way, pieces } = m;
  /** Where the path's last own row before `s` is. */
  const before = (s: number): number => line.pts[way > 0 ? line.index(s - 0.02) : line.index(s + 0.02) + 1]!.s;
  const [l, r] = m.corners;
  // (The other road's own edge line goes on from there: joinedPlan.)
  if (part === 'edge') {
    const s = (from + to > 0 ? r : l).from;
    return { s: before(s), rows: [straight(line, s, from, to, cols)] };
  }
  const offs = Array.from({ length: cols + 1 }, (_, c) => from + ((to - from) * c) / cols);
  // Where along the path each line ends, and where it comes level with the corners' beginnings (or ends before: at the outside of a bend).
  const first = way > 0 ? Math.min : Math.max;
  const edge = offs.map((off) => m.meets(off) - (part === 'middle' ? way * MIDDLE_STOP : 0));
  const level = offs.map((off, c) => first(edge[c]!, l.from + ((r.from - l.from) * (off + line.half)) / (2 * line.half)));
  const s0 = before(first(l.from, r.from, ...level));
  const rows: Row[] = [];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(l.from - s0), Math.abs(r.from - s0))));
  const middle = (s: readonly number[]) => (s[cols >> 1]! + s[(cols + 1) >> 1]!) / 2;
  for (let k = 1; k <= steps + pieces; k++) {
    const u = (k - steps) / pieces;
    // Each line between goes with the two corners, more with the nearer: so a row runs straight from one to the other.
    const [a, b] = [l.way(u), r.way(u)];
    const both = (off: number, i: 0 | 1) => a[i] + ((b[i] - a[i]) * (off + line.half)) / (2 * line.half);
    const along = offs.map((off, c) => (u <= 0 ? s0 + ((level[c]! - s0) * k) / steps : edge[c]! - (edge[c]! - level[c]!) * both(off, 0)));
    const at: number[] = [];
    const col = offs.map((_, c) => c);
    offs.forEach((off, c) => {
      const corner = c === 0 ? l : c === cols && r;
      const own = part === 'paving' && u > 0 && corner ? corner.from : along[c]!;
      const a = line.at(own, off);
      let [x, z] = [a.x, a.z];
      if (part === 'paving' && u > 0) {
        if (corner) ({ x, z } = corner.at(u, 0));
        else {
          // (And they fan out over the wider way in: the last row lies along the other's edge, also where that is round.)
          const [e, t, out] = [line.at(edge[c]!, off), m.edge(c / cols), both(off, 1)];
          [x, z] = [x + (t.x - e.x) * out, z + (t.z - e.z) * out];
        }
      }
      at.push(x, z);
      // Its paving goes on as on the path beside it.
      const [dx, dz] = [x - a.x, z - a.z];
      along[c] = own + dx * a.dx + dz * a.dz;
      col[c] = c + ((dx * a.dz - dz * a.dx) * cols) / (to - from);
    });
    const s = middle(along);
    const up = (u <= 0 ? 0 : rise * eased(u)) - (part === 'paving' ? (dip * k) / (steps + pieces) : 0);
    rows.push({ at, s, y: line.at(s).y, along, col, up, ...(k < steps ? { way: true } : {}) });
  }
  if (part === 'middle') return { s: s0, rows };
  // On under the other's edge.
  const last = rows.at(-1)!;
  const at: number[] = [];
  const [along, col] = [last.along.slice(), last.col.slice()];
  offs.forEach((off, c) => {
    const [x, z] = [last.at[c * 2]!, last.at[c * 2 + 1]!];
    const on = m.inward(x, z);
    at.push(x + on.dx * UNDER, z + on.dz * UNDER);
    const d = line.at(edge[c]!, off);
    along[c]! += (on.dx * d.dx + on.dz * d.dz) * UNDER;
    col[c]! += ((on.dx * d.dz - on.dz * d.dx) * UNDER * cols) / (to - from);
  });
  rows.push({ at, s: middle(along), y: last.y, along, col, up: rise - UNDER_DIP });
  return { s: s0, rows };
}

/**
 * The rows of a ribbon whose path somewhere turns tighter than it is wide to its inside (null: it doesn't, or its arms
 * run on so near to one another that their edges never cross). There the lines along its inside would run back over
 * themselves: each is cut where it crosses itself, so the two arms meet along the line between them and nothing is drawn
 * twice, and the outside goes round in enough rows to be round.
 */
export function bentRows(p: MapPath, from: number, to: number, cols: number): { rows: number[][]; s: number[]; y: number[] } | null {
  const line = lineOf(p);
  // (All of a path's ribbons one way, its lines as its paving.)
  let bend = bends.get(line);
  if (bend === undefined) {
    const s = bendRows(line);
    bends.set(line, (bend = s && [-line.half, line.half].every((off) => bentLine(line, s, off)) ? s : null));
  }
  if (!bend) return null;
  const s = bend;
  const across = Array.from({ length: cols + 1 }, (_, c) => bentLine(line, s, from + ((to - from) * c) / cols) ?? s.map((v) => line.at(v, from + ((to - from) * c) / cols)));
  return { rows: s.map((_, r) => across.flatMap((edge) => [edge[r]!.x, edge[r]!.z])), s, y: s.map((v) => line.at(v).y) };
}
const bends = new WeakMap<Line, number[] | null>();

/** How far (m) from a tight bend along its path the arms' edges may meet. */
const armsOf = (line: Line): number => 4 * line.half + 3;
const nearBend = (line: Line, s: number): boolean => line.tight().some((t) => Math.abs(line.round(t - s)) < armsOf(line));

/** How far along a path that bends too tightly each of its rows is: its line's points, and more of them round the bend (null: it doesn't bend so). */
function bendRows(line: Line): number[] | null {
  if (!line.tight().length) return null;
  const s: number[] = [];
  line.pts.forEach((b, i) => {
    const a = line.pts[i - 1];
    if (a && nearBend(line, b.s)) {
      const n = pieces(a.dx * b.dx + a.dz * b.dz);
      for (let k = 1; k < n; k++) s.push(a.s + ((b.s - a.s) * k) / n);
    }
    s.push(b.s);
  });
  return s;
}

/** In how many pieces of 12° at most a turn goes round, by its cosine. */
function pieces(turn: number): number {
  let [n, was, is] = [1, 1, TURN];
  while (is > turn && n < 15) [n, was, is] = [n + 1, is, 2 * TURN * is - was];
  return n;
}

/** A path's line `off` (m) to its right at each of its rows, cut where it crosses itself at a bend; null where it should and doesn't. */
function bentLine(line: Line, s: readonly number[], off: number): { x: number; z: number }[] | null {
  const edge: { x: number; z: number }[] = s.map((v) => line.at(v, off));
  if (Math.abs(off) < 1e-6) return edge;
  // Nearer to another part of the path than it should be to its own: within the bend.
  const lost = edge.map((q, r) => nearBend(line, s[r]!) && Math.abs(line.near(q.x, q.z, ...line.about(s[r]!, 2 * armsOf(line))).off) < Math.abs(off) * 0.98 - 0.005);
  // (A closed path's last row is its first: round past it, from one that isn't within a bend.)
  const n = line.loop ? s.length - 1 : s.length;
  const start = line.loop ? Math.max(0, lost.indexOf(false)) : 0;
  const row = (r: number) => (line.loop ? ((r % n) + n) % n : r);
  for (let a = start; a < start + n; a++) {
    if (!lost[row(a)]) continue;
    let b = a;
    while (b + 1 < start + n && lost[row(b + 1)]) b++;
    // (A bend at an open end of the path has only one arm.)
    const one = !line.loop && (!a || b + 1 === n) ? edge[a ? a - 1 : Math.min(b + 1, n - 1)]! : null;
    const cross = one ? { at: one, a, b } : crossing((r) => edge[row(r)], a, b);
    if (!cross) return null;
    // (One a hand's breadth past the crossing isn't lost by the measure above, but lies past it.)
    b = Math.max(b, cross.b);
    for (let r = Math.min(a, cross.a); r <= b; r++) edge[row(r)] = cross.at;
    a = b;
  }
  if (line.loop) edge[n] = edge[0]!;
  return edge;
}

/** Where a line crosses itself about its points `a` to `b`: a piece before them and one after (the nearest pair that does; null: none), and which of its points lie between. */
function crossing(line: (i: number) => { x: number; z: number } | undefined, a: number, b: number): { at: { x: number; z: number }; a: number; b: number } | null {
  const steps = [0, 1, -1, 2, -2];
  for (const i of steps)
    for (const j of steps) {
      const [p, q, u, v] = [line(a - 1 + i), line(a + i), line(b + j), line(b + 1 + j)];
      if (!p || !q || !u || !v || a + i >= b + 1 + j) continue;
      const [ax, az, bx, bz] = [q.x - p.x, q.z - p.z, v.x - u.x, v.z - u.z];
      const w = ax * bz - az * bx;
      if (Math.abs(w) < 1e-9) continue;
      const t = ((u.x - p.x) * bz - (u.z - p.z) * bx) / w;
      const f = ((u.x - p.x) * az - (u.z - p.z) * ax) / w;
      if (t >= 0 && t <= 1 && f >= 0 && f <= 1) return { at: { x: p.x + ax * t, z: p.z + az * t }, a: a + i, b: b + j };
    }
  return null;
}
