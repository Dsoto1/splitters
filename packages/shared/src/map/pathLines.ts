import type { MapPath } from './schema.ts';
import { pathRoadTier } from './paths.ts';
import type { RibbonPlan } from './pathTunnels.ts';
import { pathGeometry, pathRing, type TrackSample } from './track.ts';
import { hypot } from '../math.ts';

/**
 * The lines of a map's drawn paths as their ribbons are made from them (pathJoins.ts). Where two paths' ends lie by one
 * another they are drawn as one path that bends there: each path's line leaves its own a little before its end, goes round
 * and on into the other's, and each ribbon goes as far as the middle of that bend. Where a line bends tighter than it is wide its
 * two arms meet along the line between them. A path that does neither has the very line and ribbon it always had.
 */

/** An open end this near (m) to another path's ribbon, straight on from it or back, is joined to it; or half its own width, where that is more. */
export const JOIN_REACH = 1;
/**
 * Lines further apart in height (m) than this where they meet have nothing to do with one another: a road over a tunnel's
 * hill, the one in the tunnel (pathTunnels.ts has a line buried from there on). Less says nothing: a path lies on the ground
 * wherever its line runs, and the ground may have been moved since that was drawn.
 */
export const JOIN_STEP = 2;
/** A joined ribbon runs on so far (m) under the other. */
export const UNDER = 0.2;
/** Where a path bends tighter than it is wide, no two of its rows differ by more than 12°: the cosine of that. */
const TURN = 0.9781476007338057;
/** Two ends that turn back into one another by more than this stay two: the cosine of 150°. */
const HAIRPIN = -0.8660254037844386;
/** Of two unlike paths the lesser runs on into the greater's end where they turn by less than this, else it ends on its side: the cosine of 45°. */
const STRAIGHT_ON = 0.7071067811865476;
/** Paths of a tier (pathRoadTier) bend into one another as long as neither is more than so many times as wide as the other. */
const ALIKE = 1.5;

export interface Place {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
}

/** A point of a path's line; `half`: how far its ribbon reaches there to either side, where that isn't half the path's width. */
export interface LinePoint extends TrackSample {
  half?: number;
}

/**
 * Where a place lies beside a path: how far along it, how far to its right (its edges at half its width, however wide
 * it is there), how far from its middle, which way it runs there, whether past an open end, and by which piece of its
 * line.
 */
export interface Beside {
  s: number;
  off: number;
  by: number;
  dx: number;
  dz: number;
  past: boolean;
  i: number;
}

/** Where a path's line goes on into another's at one of its ends (`way` 1: its last), the middle of the bend between them. */
export interface Seam {
  way: 1 | -1;
  /** How far along the path that is, and how far along the other; `turn`: whether the other runs on the same way (1) or comes towards it (-1). */
  s: number;
  with: MapPath;
  at: number;
  turn: 1 | -1;
  /** Whether this one goes under the other's edge there, where both are drawn at one height. */
  under: boolean;
  /** The two ends that make it. */
  key: string;
  /** How far (m) back along both from there they are near one another. */
  beside: number;
}

/**
 * How far out a place `off` from the middle of a ribbon lies where that is `wide` to either side instead of `half`: as
 * far from its edge as it was, and what lies along its middle where it was.
 */
function spread(off: number, half: number, wide: number): number {
  const by = Math.abs(off);
  const share = Math.min(1, half > 1 && wide > 1 ? Math.max(0, by - 0.1) / (half - 0.6) : by / half);
  return off + Math.sign(off) * (wide - half) * share;
}
/** The way back from there. */
function unspread(off: number, half: number, wide: number): number {
  const [by, way, more] = [Math.abs(off), Math.sign(off), wide - half];
  const fixed = half > 1 && wide > 1;
  if (by >= wide - (fixed ? 0.5 : 0)) return way * (by - more);
  return fixed ? (by <= 0.1 ? off : way * (0.1 + ((by - 0.1) * (half - 0.6)) / (wide - 0.6))) : (off * half) / wide;
}

/**
 * A path's line as its joins measure it: its points, and straight on past an open end. Where it goes on into another
 * path's (`seams`) that one's points follow; its own go from `from` to `to`.
 */
export class Line {
  readonly long: number;
  readonly half: number;
  readonly box: readonly [number, number, number, number];
  readonly first: number;
  readonly last: number;
  readonly from: number;
  readonly to: number;
  /** Its own pieces, the first and the last. */
  readonly own: readonly [number, number];
  /** Whether its ribbon is wider in one place than in another. */
  readonly uneven: boolean;
  private readonly xz: Float64Array;

  constructor(readonly path: MapPath, readonly pts: readonly LinePoint[], readonly loop: boolean, readonly seams: readonly Seam[] = []) {
    this.xz = Float64Array.from(this.pts.flatMap((q) => [q.x, q.z]));
    [this.first, this.last] = [pts[0]!.s, pts.at(-1)!.s];
    this.long = this.last;
    this.half = path.width / 2;
    this.uneven = pts.some((q) => q.half !== undefined && q.half !== this.half);
    [this.from, this.to] = [seams.find((m) => m.way < 0)?.s ?? this.first, seams.find((m) => m.way > 0)?.s ?? this.last];
    this.own = seams.length ? [this.index(this.from), this.index(this.to - 1e-9)] : [0, pts.length - 2];
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const q of this.pts) [x0, z0, x1, z1] = [Math.min(x0, q.x), Math.min(z0, q.z), Math.max(x1, q.x), Math.max(z1, q.z)];
    const half = Math.max(this.half, ...seams.map((m) => m.with.width / 2));
    this.box = [x0 - half, z0 - half, x1 + half, z1 + half];
  }

  private bends?: number[];
  /** How far along it its ribbon would run back over itself: where it turns tighter than it is wide to its inside. */
  tight(): readonly number[] {
    const back = (a: LinePoint, b: LinePoint, way: 1 | -1) => {
      const [p, q] = [way * (a.half ?? this.half), way * (b.half ?? this.half)];
      return (b.x + b.dz * q - a.x - a.dz * p) * b.dx + (b.z - b.dx * q - a.z + a.dx * p) * b.dz < 0;
    };
    return (this.bends ??= this.pts.flatMap((b, i) => (i && (back(this.pts[i - 1]!, b, -1) || back(this.pts[i - 1]!, b, 1)) ? [b.s] : [])));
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

  /** How far from its middle a place `off` to its right lies between its points `i` and `i + 1` (`t` of the way). */
  private out(off: number, i: number, t: number): number {
    if (!this.uneven || !off) return off;
    const [a, b] = [this.pts[i]!.half ?? this.half, this.pts[i + 1]!.half ?? this.half];
    return spread(off, this.half, a + (b - a) * t);
  }

  /** The place `s` along it and `off` to its right (its edges at half its width, however wide it is there); `by`: how far from its middle that is. */
  at(s: number, off = 0): Place & { by: number } {
    if (this.loop) s = ((s % this.long) + this.long) % this.long;
    const i = this.index(s);
    const [a, b] = [this.pts[i]!, this.pts[i + 1]!];
    const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
    let [dx, dz] = [a.dx + (b.dx - a.dx) * t, a.dz + (b.dz - a.dz) * t];
    const l = hypot(dx, dz) || 1;
    [dx, dz] = [dx / l, dz / l];
    const on = s < this.first ? s - this.first : Math.max(0, s - this.last);
    off = this.out(off, i, t);
    return { x: a.x + (b.x - a.x) * t + dx * on + dz * off, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t + dz * on - dx * off, dx, dz, by: Math.abs(off) };
  }

  /** What lies nearest to a place, of its pieces `from` to `to` (a closed path's go on round past its last). */
  near(x: number, z: number, from = this.own[0], to = this.own[1]): Beside {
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
    let off = past ? right : Math.sign(right) * Math.sqrt(least);
    const by = Math.abs(off);
    if (this.uneven) {
      const [p, q] = [a.half ?? this.half, b.half ?? this.half];
      off = unspread(off, this.half, p + (q - p) * t);
    }
    return { s: a.s + (past ? along : t * long), off, by, dx, dz, past, i };
  }
}
const lines = new WeakMap<MapPath, Line>();
/** A path's line by itself. */
export function lineOf(p: MapPath): Line {
  let line = lines.get(p);
  if (!line) {
    const g = pathGeometry(p);
    lines.set(p, (line = new Line(p, pathRing(g), g.loop)));
  }
  return line;
}

/**
 * The line a path was last drawn along with others: the very same one again as long as it comes out the same, so what
 * was made from it is kept from one edit of a map to the next (pathJoins.ts).
 */
const lastLines = new WeakMap<MapPath, Line>();
function lineAgain(path: MapPath, pts: readonly LinePoint[], seams: readonly Seam[]): Line {
  const was = lastLines.get(path);
  const like = <T extends object>(a: readonly T[], b: readonly T[], keys: readonly (keyof T)[]) => a.length === b.length && a.every((q, i) => keys.every((k) => q[k] === b[i]![k]));
  if (was && like(was.pts, pts, ['s', 'x', 'z', 'half', 'y', 'dx', 'dz']) && like(was.seams, seams, ['way', 's', 'with', 'at', 'turn', 'under', 'key', 'beside'])) return was;
  const line = new Line(path, pts, false, seams);
  lastLines.set(path, line);
  return line;
}

/** How far along a line that goes on into another's its ribbon ends: a hand's breadth on under that one's end (at the outside of a bend; along its middle that is less). */
function endOver(line: Line, m: Seam): number {
  const wide = Math.max(...[-line.half, line.half].map((off) => {
    const [p, q] = [line.at(m.s, off), line.at(m.s + m.way * UNDER, off)];
    return hypot(q.x - p.x, q.z - p.z);
  }));
  return m.s + (m.way * UNDER * UNDER) / Math.max(UNDER, wide);
}

/** The points of a line as far as its ribbon goes: its own, and where it goes on into another's one more, a little on under that one's end. */
export function drawnPoints(line: Line): readonly LinePoint[] {
  if (!line.seams.length) return line.pts;
  let pts = drawn.get(line);
  if (!pts) {
    const under = (way: 1 | -1) =>
      line.seams.filter((m) => m.way === way).map((m): LinePoint => {
        const s = endOver(line, m);
        return { ...line.at(s), s, half: line.at(s, line.half).by };
      });
    drawn.set(line, (pts = [...under(-1), ...line.pts.slice(line.own[0], line.own[1] + 2), ...under(1)]));
  }
  return pts;
}
const drawn = new WeakMap<Line, readonly LinePoint[]>();

/** An open end of a path: where it is, and the way out of the path there. */
interface End extends Place {
  line: Line;
  way: 1 | -1;
  tier: number;
  /** How near (m) another path's ribbon has to be for this end to be joined to it. */
  reach: number;
}
export const endKey = (p: MapPath, way: 1 | -1): string => `${way > 0 ? '+' : '-'}${p.id}`;
const placeOut = (line: Line, way: 1 | -1, s: number): Place => {
  const q = line.at(s);
  return { x: q.x, y: q.y, z: q.z, dx: q.dx * way, dz: q.dz * way };
};
const endOf = (line: Line, way: 1 | -1): End => ({ ...placeOut(line, way, way > 0 ? line.last : line.first), line, way, tier: pathRoadTier(line.path), reach: Math.max(JOIN_REACH, line.half) });

/** Two ends drawn as one path that bends there: the points of the bend from the one path's line to the other's, and how far along each path's own line it leaves that. */
interface Bend {
  ends: readonly [End, End];
  cuts: readonly [number, number];
  /** An odd number: the ribbons meet at the middle one. */
  pts: readonly Place[];
  /** How far along the bend each is. */
  s: readonly number[];
  beside: number;
}

/**
 * The bend two ends make: round where their lines cross, or, all but straight on, from the one line over to the other
 * (null: their paths are too short for one, or bend away themselves).
 */
function bendOf(a: End, b: End): Bend | null {
  // (Cosine of the turn, tangent and secant of half of it.)
  const cos = -(a.dx * b.dx + a.dz * b.dz);
  const [tan, sec] = [Math.sqrt(Math.max(0, (1 - cos) / (1 + cos))), Math.sqrt(2 / (1 + cos))];
  const half = Math.max(a.line.half, b.line.half);
  // As wide a bend as still has the corner the two lines make on its paving (but not all but as tight as its inside: that
  // comes to no clean point).
  let round = Math.min(1.5 * half, half / Math.max(sec - 1, 1e-9));
  if (round < 1.05 * half) round = Math.min(round, 0.8 * half);
  let long = Math.max(0.5, round * tan);
  const [x, z] = [b.x - a.x, b.z - a.z];
  const cross = a.dx * b.dz - a.dz * b.dx;
  // How far each end lies beside the other's line, and how far on from it its own line meets that.
  const [u0, v0] = [x * b.dz - z * b.dx, x * a.dz - z * a.dx];
  let [p, q] = [u0 / cross, v0 / cross];
  const beside = Math.max(Math.abs(u0), Math.abs(v0));
  if (!(Math.max(Math.abs(p), Math.abs(q)) <= 2 * half + 1) || (cos > 0.8 && beside > half / 2)) {
    // (From the one line over to the other in so long an S that it doesn't bend much tighter than that either.)
    [p, q] = [(x * a.dx + z * a.dz) / 2, -(x * b.dx + z * b.dz) / 2];
    long += 1.5 * Math.sqrt(half * beside);
  }
  // (A path that bends itself by its end isn't where that went: longer, until it goes round no tighter than it should.)
  let best = bendFrom(a, b, long, p, q);
  for (let k = 0; k < 6 && best.round < 0.9 * round; k++) {
    long *= 1.3;
    const next = bendFrom(a, b, long, p, q);
    if (next.round > best.round) best = next;
  }
  return best.round < round / 2 ? null : { ends: [a, b], ...best, beside: nearFor(a, b, cos) };
}

/** The curve from `long` (m) before the place their lines meet on the one's (`p` on from its end) to as far after it on the other's (`q`), and its least radius. */
function bendFrom(a: End, b: End, long: number, p: number, q: number): Pick<Bend, 'cuts' | 'pts' | 's'> & { round: number } {
  const cuts = [[a, p] as const, [b, q] as const].map(([e, on]) => (e.way > 0 ? e.line.last : e.line.first) - e.way * Math.min(long - on, 0.45 * e.line.long)) as [number, number];
  const [u, v] = [placeOut(a.line, a.way, cuts[0]), placeOut(b.line, b.way, cuts[1])];
  const cos = -(u.dx * v.dx + u.dz * v.dz);
  const chord = hypot(v.x - u.x, v.z - u.z);
  // (As near to a circle's arc as one such curve comes.)
  const h = ((2 / 3) * chord) / (1 + Math.sqrt(Math.max(0, (1 + cos) / 2)));
  const n = 2 * Math.min(12, Math.max(2 + Math.ceil(4 * (1 - cos)), Math.ceil(chord)));
  const pts: Place[] = [];
  const s: number[] = [];
  let round = Infinity;
  const mix = (t: number, k: 'x' | 'z', d: 'dx' | 'dz') => {
    const r = 1 - t;
    return [r * r * r * u[k] + 3 * r * r * t * (u[k] + u[d] * h) + 3 * r * t * t * (v[k] + v[d] * h) + t * t * t * v[k], r * r * u[d] * h + 2 * r * t * (v[k] + v[d] * h - u[k] - u[d] * h) - t * t * v[d] * h] as const;
  };
  for (let i = 0; i <= n; i++) {
    const [[px, dx], [pz, dz]] = [mix(i / n, 'x', 'dx'), mix(i / n, 'z', 'dz')];
    const l = hypot(dx, dz) || 1;
    const was = pts[i - 1];
    pts.push({ x: px, y: u.y + ((v.y - u.y) * i) / n, z: pz, dx: dx / l, dz: dz / l });
    const step = was ? hypot(px - was.x, pz - was.z) : 0;
    if (was) round = Math.min(round, step / Math.max(1e-9, Math.abs(was.dx * (dz / l) - was.dz * (dx / l))));
    s.push(was ? s[i - 1]! + step : 0);
  }
  return { cuts, pts, s, round };
}

/** How far (m) back along both from where they meet two paths are near one another. */
const nearFor = (a: End, b: End, cos: number): number => (2 * Math.max(a.line.half, b.line.half) + 1) / Math.sqrt(2 * (1 + cos)) + 1;

const pairKey = (a: End, b: End): string => `${endKey(a.line.path, a.way)} ${endKey(b.line.path, b.way)}`;

/** How far (m) an end is from another path's ribbon, by that one's end. */
function gap(a: End, { line, way }: End): number {
  const by = a.line.half + line.half + a.reach + 2;
  const n = line.near(a.x, a.z, ...(way > 0 ? ([line.index(line.last - by), line.own[1]] as const) : ([0, line.index(line.first + by)] as const)));
  return hypot(Math.max(0, n.by - line.half), n.past ? Math.max(line.first - n.s, n.s - line.last) : 0);
}

/** How far (m) a path has to run straight on for all of another that ends by its end to come in at its side. */
function runOn(to: End, e: End): number {
  // (How far on from the end, and how far to its right: the other's middle, its way out, and its two edges.)
  const [on, right] = [(e.x - to.x) * to.dx + (e.z - to.z) * to.dz, (e.x - to.x) * to.dz - (e.z - to.z) * to.dx];
  const [a, r] = [e.dx * to.dx + e.dz * to.dz, e.dx * to.dz - e.dz * to.dx];
  const edges = [-1, 1].map((j) => on - r * j * e.line.half + ((-Math.sign(r) * to.line.half - right - a * j * e.line.half) / r) * a);
  return Math.max(0, ...edges) + 0.05;
}

/** The lines of a map's paths where they are drawn otherwise than each by itself, and where the ends by those may be joined to them. */
export interface Together {
  lines: Line[];
  /** For an end (endKey) that comes to such a line: the paths it may end on, and from how far (m). */
  onto: ReadonlyMap<string, { on: ReadonlySet<MapPath>; reach: number }>;
  /** Which ends those are, two and two; `less`: the one that ends on the other's side. */
  pairs: readonly { key: string; less?: { line: Line; way: 1 | -1 } }[];
}

/**
 * Which ends lie by one another, and the lines they make. Paths of a kind bend into one another, the greater two first, of a
 * kind those that go most nearly straight on; so does an unlike one that runs straight on from the greater's end. Any other end there comes to their
 * side: for one that comes to the very end of a greater path, that runs on as far as this one is wide.
 * `held`: the path on whose side an end stops already; it stays there, but for a greater one's end. `but`: pairs of ends that stay as they are.
 */
export function endsTogether(lines: readonly Line[], held: (line: Line, way: 1 | -1) => MapPath | null, but: ReadonlySet<string>): Together | null {
  const ends = lines.flatMap((line) => (line.loop ? [] : [endOf(line, -1), endOf(line, 1)]));
  const pairs: { a: End; b: End; cos: number; on: boolean }[] = [];
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      const far = Math.max(a.line.half + b.line.half, a.reach, b.reach);
      if (Math.abs(a.x - b.x) > far || Math.abs(a.z - b.z) > far || hypot(a.x - b.x, a.z - b.z) > far || Math.abs(a.y - b.y) > JOIN_STEP) continue;
      const cos = -(a.dx * b.dx + a.dz * b.dz);
      if (cos < HAIRPIN || but.has(pairKey(a, b)) || !(gap(a, b) <= a.reach || gap(b, a) <= b.reach)) continue;
      // (A path's own two ends: not those of a short one. Nor one that turns back beside the other and ends before they part.)
      if (a.line === b.line ? a.line.long < 12 * a.line.half + 6 : cos < 0 && Math.min(a.line.long, b.line.long) < nearFor(a, b, cos)) continue;
      const [x, y] = [held(a.line, a.way), held(b.line, b.way)];
      if (x === b.line.path || y === a.line.path || (x && pathRoadTier(x) >= b.tier) || (y && pathRoadTier(y) >= a.tier)) continue;
      pairs.push({ a, b, cos, on: cos > STRAIGHT_ON || (a.tier === b.tier && Math.max(a.line.half, b.line.half) <= ALIKE * Math.min(a.line.half, b.line.half)) });
    }
  });
  if (!pairs.length) return null;
  pairs.sort((p, q) => Math.max(q.a.tier, q.b.tier) - Math.max(p.a.tier, p.b.tier) || Math.min(q.a.tier, q.b.tier) - Math.min(p.a.tier, p.b.tier) || q.cos - p.cos);
  const bends = new Map<End, { bend: Bend; k: 0 | 1; key: string }>();
  const comes = new Map<End, End>();
  const made: { key: string; less?: End }[] = [];
  for (const { a, b, on } of pairs) {
    if (bends.has(a) || bends.has(b) || comes.has(a) || comes.has(b)) continue;
    if (on) {
      const [bend, key] = [bendOf(a, b), pairKey(a, b)];
      if (!bend) continue;
      bends.set(a, { bend, k: 0, key });
      bends.set(b, { bend, k: 1, key });
      made.push({ key });
      // Every other end there comes to the side of the two that are one.
      for (const p of pairs) for (const [e, to] of [[p.a, p.b], [p.b, p.a]] as const) if ((to === a || to === b) && !bends.has(e) && !comes.has(e)) comes.set(e, to);
    } else {
      const [less, more] = a.tier < b.tier || (a.tier === b.tier && a.line.half < b.line.half) ? [a, b] : [b, a];
      comes.set(less, more);
      made.push({ key: pairKey(a, b), less });
    }
  }
  const first = new Map<Line, End>();
  const last = new Map<Line, End>();
  for (const e of ends) (e.way > 0 ? last : first).set(e.line, e);
  const endAt = (line: Line, way: 1 | -1) => (way > 0 ? last : first).get(line)!;
  const bendAt = (line: Line, way: 1 | -1) => bends.get(endAt(line, way));
  /** How far along the bend, from the place it leaves this end's path, its middle is; how far along that path; and where that is. */
  const middle = ({ bend, k }: { bend: Bend; k: 0 | 1 }): number => {
    const m = (bend.pts.length - 1) / 2;
    return k ? bend.s.at(-1)! - bend.s[m]! : bend.s[m]!;
  };
  const seamOf = (e: End): number => {
    const at = bends.get(e)!;
    return at.bend.cuts[at.k]! + e.way * middle(at);
  };
  /** How far a path's ribbon reaches to either side: over its last metres before a bend it comes to the wider one's width, and goes round as wide as that. */
  const halfAt = (line: Line, s: number): number => {
    let half = line.half;
    for (const way of [-1, 1] as const) {
      const at = bendAt(line, way);
      const more = at ? Math.max(...at.bend.ends.map((o) => o.line.half)) - line.half : 0;
      if (more <= 0) continue;
      const t = Math.min(1, Math.max(0, 1 - (Math.abs(s - seamOf(endAt(line, way))) - middle(at!)) / Math.min(Math.max(2, 4 * more), 0.4 * line.long)));
      half = Math.max(half, line.half + more * t * t * (3 - 2 * t));
    }
    return half;
  };
  // How far a greater path runs on past its end for those that end on its side there.
  const runs = new Map<End, number>();
  for (const [e, to] of comes) if (!bends.has(to)) runs.set(to, Math.max(runs.get(to) ?? 0, runOn(to, e)));
  /** A path's own points between its bends, and straight on to where a bend begins past its end or as far as it runs on. */
  const cores = new Map<Line, LinePoint[]>();
  const coreOf = (line: Line): LinePoint[] => {
    let pts = cores.get(line);
    if (pts) return pts;
    const [a, b] = ([-1, 1] as const).map((way) => {
      const [end, at, run] = [way > 0 ? line.last : line.first, bendAt(line, way), runs.get(endAt(line, way))];
      const to = at ? at.bend.cuts[at.k]! : end + way * (run ?? 0);
      const long = (to - end) * way;
      const n = Math.ceil(long);
      const on = Array.from({ length: Math.max(0, at ? n - 1 : n) }, (_, k): LinePoint => {
        const s = end + (way * long * (k + 1)) / n;
        return { ...line.at(s), s };
      });
      return { to: at ? to - way * 0.05 : way * Infinity, on };
    }) as [{ to: number; on: LinePoint[] }, { to: number; on: LinePoint[] }];
    pts = [...a.on.reverse(), ...line.pts.filter((q) => q.s > a.to && q.s < b.to), ...b.on].map((q) => ({ x: q.x, y: q.y, z: q.z, dx: q.dx, dz: q.dz, s: q.s, half: halfAt(line, q.s) }));
    cores.set(line, pts);
    return pts;
  };
  /**
   * What a path's line goes on into at one of its ends, for so far (m): the bend, the other path, and on where that
   * bends into a third; each point with how far it is from where the path leaves its own line, and the way on from
   * there.
   */
  const beyond = (line: Line, way: 1 | -1, far: number): LinePoint[] => {
    const out: LinePoint[] = [];
    let d = 0;
    for (let at = bendAt(line, way); at && d < far; ) {
      const { bend, k } = at;
      const [e, o] = [bend.ends[k]!, bend.ends[1 - k]!];
      const [n, all, mid] = [bend.pts.length - 1, bend.s[bend.pts.length - 1]!, middle(at)];
      for (let i = 0; i <= n; i++) {
        const q = bend.pts[k ? n - i : i]!;
        const r = k ? all - bend.s[n - i]! : bend.s[i]!;
        out.push({ ...q, ...(k ? { dx: -q.dx, dz: -q.dz } : {}), s: d + r, half: r <= mid ? halfAt(e.line, seamOf(e) - e.way * (mid - r)) : halfAt(o.line, seamOf(o) - o.way * (r - mid)) });
      }
      d += all;
      const [core, cut] = [coreOf(o.line), bend.cuts[1 - k]!];
      for (const q of o.way > 0 ? core.slice().reverse() : core) out.push({ ...q, dx: -o.way * q.dx, dz: -o.way * q.dz, s: d + Math.abs(q.s - cut) });
      at = bendAt(o.line, -o.way as 1 | -1);
      if (at) d += Math.abs(at.bend.cuts[at.k]! - cut);
    }
    return out;
  };
  const drawnAs = (line: Line): Line => {
    if (line.loop) return line;
    const [a, b] = [endAt(line, -1), endAt(line, 1)];
    if (![a, b].some((e) => bends.has(e) || runs.has(e))) return line;
    const seams = [a, b].flatMap((e): Seam[] => {
      const at = bends.get(e);
      if (!at) return [];
      const o = at.bend.ends[1 - at.k]!;
      const before = o.line === e.line ? e.way < 0 : lines.indexOf(e.line) < lines.indexOf(o.line);
      return [{ way: e.way, s: seamOf(e), with: o.line.path, at: seamOf(o), turn: (-e.way * o.way) as 1 | -1, under: e.tier < o.tier || (e.tier === o.tier && before), beside: at.bend.beside, key: at.key }];
    });
    // (As far as a sharp bend's arms may still lie by one another: bentRows.)
    const far = 10 * Math.max(line.half, ...seams.map((m) => m.with.width / 2)) + 12;
    const [p, q] = [bends.get(a), bends.get(b)];
    const before = p ? beyond(line, -1, far).reverse().map((v) => ({ ...v, dx: -v.dx, dz: -v.dz, s: p.bend.cuts[p.k]! - v.s })) : [];
    const after = q ? beyond(line, 1, far).map((v) => ({ ...v, s: q.bend.cuts[q.k]! + v.s })) : [];
    return lineAgain(line.path, [...before, ...coreOf(line), ...after], seams);
  };
  const onto = new Map([...comes].map(([e, to]) => {
    const at = bends.get(to);
    return [endKey(e.line.path, e.way), { on: new Set(at ? at.bend.ends.map((o) => o.line.path) : [to.line.path]), reach: Math.max(e.reach, to.reach) + (at ? Math.max(...at.bend.ends.map((o) => o.line.half)) : 0) }] as const;
  }));
  return { lines: lines.map(drawnAs), onto, pairs: made };
}

/** Rows of points across a ribbon between `from` and `to` (m to the right of its path's line), without its path's joins: `y`: how high its line is there. */
export type RibbonRowsOf = RibbonPlan & { y: number[] };

/** Which of a ribbon's columns each point across it stands for where it is wider than its path: its paving isn't stretched. */
const columns = (outs: readonly number[], from: number, to: number): number[] => outs.map((out, c) => c + ((out - (from + ((to - from) * c) / (outs.length - 1))) * (outs.length - 1)) / (to - from));

/** A row for each point of a path's line, each line along it held at its last point where it would run back (a bend in a tunnel). */
export function heldRows(line: Line, from: number, to: number, cols: number): RibbonRowsOf {
  const pts = drawnPoints(line);
  const last: ([number, number] | null)[] = Array.from({ length: cols + 1 }, () => null);
  const outs = pts.map(({ half = line.half }) =>
    last.map((_, c) => {
      const off = from + ((to - from) * c) / cols;
      return half === line.half ? off : spread(off, line.half, half);
    }),
  );
  const rows = pts.map((q, r) =>
    last.flatMap((prev, c) => {
      const off = outs[r]![c]!;
      let x = q.x + q.dz * off;
      let z = q.z - q.dx * off;
      if (prev && (x - prev[0]) * q.dx + (z - prev[1]) * q.dz < 0) [x, z] = prev;
      last[c] = [x, z];
      return [x, z];
    }),
  );
  return { rows, s: pts.map((q) => q.s), y: pts.map((q) => q.y), ...(line.uneven ? { col: outs.map((o) => columns(o, from, to)) } : {}) };
}

/**
 * The rows of a ribbon whose path somewhere turns tighter than it is wide to its inside (null: it doesn't, or its arms
 * run on so near to one another that their edges never cross). There the lines along its inside would run back over
 * themselves: each is cut where it crosses itself, so the two arms meet along the line between them and nothing is drawn
 * twice, and the outside goes round in enough rows to be round.
 */
export function bentRows(line: Line, from: number, to: number, cols: number): RibbonRowsOf | null {
  // (All of a path's ribbons one way, its lines as its paving.)
  let s = tightRows.get(line);
  if (s === undefined) {
    const all = bendRows(line);
    tightRows.set(line, (s = all && [-line.half, line.half].every((off) => bentLine(line, all, off)) ? all : null));
  }
  if (!s) return null;
  const offs = Array.from({ length: cols + 1 }, (_, c) => from + ((to - from) * c) / cols);
  const at = s;
  const across = offs.map((off) => bentLine(line, at, off) ?? at.map((v) => line.at(v, off)));
  // (Where it goes on into another path, as far as drawnPoints goes.)
  const rows = at.map((_, r) => r).filter((r) => line.seams.every((m) => (at[r]! - endOver(line, m)) * m.way < 1e-9));
  return {
    rows: rows.map((r) => across.flatMap((edge) => [edge[r]!.x, edge[r]!.z])),
    s: rows.map((r) => at[r]!),
    y: rows.map((r) => line.at(at[r]!).y),
    ...(line.uneven ? { col: rows.map((r) => columns(offs.map((off) => Math.sign(off) * line.at(at[r]!, off).by), from, to)) } : {}),
  };
}
const tightRows = new WeakMap<Line, number[] | null>();

/** How far (m) from a tight bend along its path the arms' edges may meet. */
const armsOf = (line: Line): number => 4 * Math.max(line.half, ...line.seams.map((m) => m.with.width / 2)) + 3;
const nearBend = (line: Line, s: number): boolean => line.tight().some((t) => Math.abs(line.round(t - s)) < armsOf(line));

/** How far along a path that bends too tightly each of its rows is: its line's points, and more of them round the bend (null: it doesn't bend so). */
function bendRows(line: Line): number[] | null {
  if (!line.tight().length) return null;
  let s: number[] = [];
  line.pts.forEach((b, i) => {
    const a = line.pts[i - 1];
    if (a && nearBend(line, b.s)) {
      const n = pieces(a.dx * b.dx + a.dz * b.dz);
      for (let k = 1; k < n; k++) s.push(a.s + ((b.s - a.s) * k) / n);
    }
    s.push(b.s);
  });
  // (Where it goes on into another path, one row a little on under that one's end.)
  for (const m of line.seams) {
    const end = endOver(line, m);
    s = [...s.filter((v) => (v - m.s) * m.way <= 0 || (v - end) * m.way > 1e-6), end].sort((p, q) => p - q);
  }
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
  const at = s.map((v) => line.at(v, off));
  const edge: { x: number; z: number }[] = at;
  if (Math.abs(off) < 1e-6) return edge;
  // Nearer to another part of the path than it should be to its own, and on its paving: within the bend.
  const lost = at.map((q, r) => {
    if (!nearBend(line, s[r]!)) return false;
    const n = line.near(q.x, q.z, ...line.about(s[r]!, 2 * armsOf(line)));
    return n.by < q.by * 0.98 - 0.005 && Math.abs(n.off) < Math.abs(off) * 0.98 - 0.005;
  });
  // (Where the one arm is wider some between those may not be: one bend all the same.)
  if (line.uneven) for (let a = lost.indexOf(true), b = a; a >= 0 && (b = lost.indexOf(true, a + 1)) > 0; a = b) if (s[b]! - s[a]! < line.half) lost.fill(true, a, b);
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
    // (Where one arm is wider than the other they cross a few rows off.)
    const cross = one ? { at: one, a, b } : crossing((r) => edge[row(r)], a, b, line.uneven ? 8 : 2);
    if (!cross) return null;
    // (One a hand's breadth past the crossing isn't lost by the measure above, but lies past it.)
    b = Math.max(b, cross.b);
    for (let r = Math.min(a, cross.a); r <= b; r++) edge[row(r)] = cross.at;
    a = b;
  }
  if (line.loop) edge[n] = edge[0]!;
  return edge;
}

/**
 * Where a line crosses itself about its points `a` to `b`: a piece before them and one after (the nearest pair that
 * does, at most `most` off; null: none), and which of its points lie between.
 */
function crossing(line: (i: number) => { x: number; z: number } | undefined, a: number, b: number, most: number): { at: { x: number; z: number }; a: number; b: number } | null {
  const steps = Array.from({ length: 2 * most + 1 }, (_, k) => (k % 2 ? (k + 1) / 2 : -k / 2));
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
