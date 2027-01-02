import type { WorldBox } from './geometry.ts';

/**
 * (PLAYABLE-AREA, owner 2027-01-01; docs/design/2027-01-01-playable-area.md) The arithmetic of a drawn playable area: an
 * outline of straight sides round the ground in play, and closed-off areas inside it. Three things are made from them,
 * once, when the map is loaded or the line is edited: the unseen walls along the sides, the lids of closed areas, and a
 * grid that answers "is this place inside?" without going through the sides. A map stores it as `playArea` (format 84).
 */

/** A closed line's corners, world X and Z, in either direction; the last joins the first. */
export type PlayRing = readonly (readonly [number, number])[];

/**
 * What a line does to somebody walking up to it. `hard`: an unseen wall stops players, bots and vehicles. `soft`: nothing
 * does; whoever stands past it is told, then put back (the match's out-of-play watch), and bots plan their ways round it.
 */
export const PLAY_EDGES = ['hard', 'soft'] as const;
export type PlayEdge = (typeof PLAY_EDGES)[number];

/** An area inside the outline that is out of play from `from` up to `to` (world heights); the floors under and over it stay open. */
export interface ClosedArea {
  points: PlayRing;
  from: number;
  to: number;
  /** What the author calls it, for MapMaker's list. */
  name?: string;
  /** Absent: hard. */
  edge?: PlayEdge;
  /** `stop`: a hard edge stops shots, thrown things and sight too. Absent: they pass, as through the empty air it looks like. */
  shots?: 'stop';
}

/** A map's drawn playable area. Its `bounds` stay the outline's enclosing rectangle, which stops everything, as on any map. */
export interface PlayArea {
  outline: PlayRing;
  edge?: PlayEdge;
  shots?: 'stop';
  closed?: readonly ClosedArea[];
}

/** The least height of a closed area: a body's (m). */
export const PLAY_CLOSED_MIN = 2;
export const PLAY_CLOSED_MAX = 16;
/** How far past a soft outline the walls that stop everything stand (m). */
export const PLAY_SOFT_ROOM = 12;

export const PLAY_RING_POINTS = { min: 3, max: 64 } as const;
/** How thick an unseen wall is where there is room for it, as round a map's rectangle (m). */
export const PLAY_WALL_THICKNESS = 1;
/** The thinnest one, in the tip of a narrow notch. */
const THINNEST = 0.05;
/** A closed area's lid and floor. */
const LID = 0.2;
/** The shortest side that may be drawn. */
export const PLAY_SIDE_MIN = 0.5;
/** The smallest ring, as a square (m²): the rectangle's own least. */
export const PLAY_RING_AREA = 16;
const EPS = 1e-6;

/** Twice-halved cross sum: over 0 when the ring runs from +X towards +Z. */
export function ringArea(ring: PlayRing): number {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i]!;
    const [x1, z1] = ring[(i + 1) % ring.length]!;
    a += x0 * z1 - x1 * z0;
  }
  return a / 2;
}

/** The ring's enclosing rectangle: what a map's `bounds` stays. */
export function ringBounds(ring: PlayRing): { min: [number, number]; max: [number, number] } {
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  return { min: [Math.min(...xs), Math.min(...zs)], max: [Math.max(...xs), Math.max(...zs)] };
}

const cross = (a: readonly [number, number], b: readonly [number, number], p: readonly [number, number]) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

/** Whether two sides touch or cross. */
function sidesMeet(a: readonly [number, number], b: readonly [number, number], c: readonly [number, number], d: readonly [number, number]): boolean {
  const [s1, s2, s3, s4] = [cross(a, b, c), cross(a, b, d), cross(c, d, a), cross(c, d, b)];
  if (((s1 > EPS && s2 < -EPS) || (s1 < -EPS && s2 > EPS)) && ((s3 > EPS && s4 < -EPS) || (s3 < -EPS && s4 > EPS))) return true;
  const on = (p: readonly [number, number], q: readonly [number, number], r: readonly [number, number], s: number) =>
    Math.abs(s) <= EPS && r[0] >= Math.min(p[0], q[0]) - EPS && r[0] <= Math.max(p[0], q[0]) + EPS && r[1] >= Math.min(p[1], q[1]) - EPS && r[1] <= Math.max(p[1], q[1]) + EPS;
  return on(a, b, c, s1) || on(a, b, d, s2) || on(c, d, a, s3) || on(c, d, b, s4);
}

export type RingProblem =
  | { why: 'points'; count: number }
  /** Side `side` (from that corner to the next) is shorter than PLAY_SIDE_MIN. */
  | { why: 'short'; side: number }
  /** Two sides cross, or touch where they aren't neighbours. */
  | { why: 'crossing'; side: number; other: number }
  | { why: 'small' };

/** What is wrong with a ring, for the editor and the map check; empty: it can be used. */
export function ringProblems(ring: PlayRing): RingProblem[] {
  const n = ring.length;
  if (n < PLAY_RING_POINTS.min || n > PLAY_RING_POINTS.max) return [{ why: 'points', count: n }];
  const out: RingProblem[] = [];
  const at = (i: number) => ring[i % n]!;
  for (let i = 0; i < n; i++) if (Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]) < PLAY_SIDE_MIN) out.push({ why: 'short', side: i });
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const next = j === i + 1;
      const last = i === 0 && j === n - 1;
      if (next || last) {
        // Neighbours share a corner: only wrong where one folds back along the other.
        const [a, b, c] = next ? [at(i), at(i + 1), at(j + 1)] : [at(1), at(0), at(j)];
        const back = (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]) > 0;
        if (back && Math.abs(cross(a, b, c)) <= EPS) out.push({ why: 'crossing', side: i, other: j });
      } else if (sidesMeet(at(i), at(i + 1), at(j), at(j + 1))) out.push({ why: 'crossing', side: i, other: j });
    }
  }
  if (!out.length && Math.abs(ringArea(ring)) < PLAY_RING_AREA) out.push({ why: 'small' });
  return out;
}

/** The ring from +X towards +Z, so that its inside is always on the same hand. */
const turned = (ring: PlayRing): PlayRing => (ringArea(ring) < 0 ? [...ring].reverse() : ring);

/**
 * The unseen walls along a ring's sides, from `y0` to `y1`, their inner faces exactly on the line. They stand outside the
 * outline (`side` 'out') or inside a closed area ('in'): never on ground in play. A wall is as thick as it may be without
 * reaching over another side; towards the tip of a narrow notch it goes on in shorter, thinner pieces.
 */
export function ringWalls(ring: PlayRing, side: 'out' | 'in', y0: number, y1: number, sourceId: string): WorldBox[] {
  const pts = turned(ring);
  const n = pts.length;
  const boxes: WorldBox[] = [];
  const s = side === 'out' ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % n]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    const yaw = Math.atan2(-uz, ux);
    // The other sides as this one sees them: along it, and off it on the wall's side.
    const others: [number, number, number, number][] = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const [p, q] = [pts[j]!, pts[(j + 1) % n]!];
      const to = (r: readonly [number, number]): [number, number] => {
        const [dx, dz] = [r[0] - a[0], r[1] - a[1]];
        return [dx * ux + dz * uz, (-dx * uz + dz * ux) * s];
      };
      others.push([...to(p), ...to(q)]);
    }
    const free = (from: number, to: number, t: number) => !others.some((o) => reaches(o, from, to, t));
    const add = (from: number, to: number): void => {
      if (free(from, to, PLAY_WALL_THICKNESS)) return void put(from, to, PLAY_WALL_THICKNESS);
      if (to - from > 2 * PLAY_SIDE_MIN) {
        const mid = (from + to) / 2;
        add(from, mid);
        add(mid, to);
        return;
      }
      let t = PLAY_WALL_THICKNESS / 2;
      while (t > THINNEST && !free(from, to, t)) t /= 2;
      put(from, to, Math.max(t, THINNEST));
    };
    const put = (from: number, to: number, t: number): void => {
      const along = (from + to) / 2;
      const cx = a[0] + ux * along - uz * s * (t / 2);
      const cz = a[1] + uz * along + ux * s * (t / 2);
      const box: WorldBox = { min: [cx - (to - from) / 2, y0, cz - t / 2], max: [cx + (to - from) / 2, y1, cz + t / 2], kind: 'barrier', sourceId };
      if (yaw) box.yaw = yaw;
      boxes.push(box);
    };
    add(0, len);
  }
  return boxes;
}

/** Whether a side, seen as [along, off, along, off], comes into the strip `from`..`to` along, 0..`t` off (touching its edge doesn't count). */
function reaches(o: readonly [number, number, number, number], from: number, to: number, t: number): boolean {
  let lo = 0;
  let hi = 1;
  for (const [p, d, a, b] of [
    [o[0], o[2] - o[0], from + EPS, to - EPS],
    [o[1], o[3] - o[1], EPS, t - EPS],
  ] as const) {
    if (Math.abs(d) < 1e-12) {
      if (p <= a || p >= b) return false;
      continue;
    }
    const [u, v] = [(a - p) / d, (b - p) / d];
    lo = Math.max(lo, Math.min(u, v));
    hi = Math.min(hi, Math.max(u, v));
  }
  return lo < hi;
}

/**
 * A closed area's lid or floor: flat boxes across it between two heights, in strips along its longest side. A rectangle,
 * turned or not, is one box. Along slanting sides they stay inside the line, by less than the walls there are thick.
 */
export function ringLid(ring: PlayRing, y0: number, y1: number, sourceId: string): WorldBox[] {
  const n = ring.length;
  let best = 0;
  let long = -1;
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(ring[(i + 1) % n]![0] - ring[i]![0], ring[(i + 1) % n]![1] - ring[i]![1]);
    if (l > long + EPS) [long, best] = [l, i];
  }
  const a = ring[best]!;
  const b = ring[(best + 1) % n]!;
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const yaw = Math.atan2(-uz, ux);
  const pts = ring.map(([x, z]): [number, number] => [(x - a[0]) * ux + (z - a[1]) * uz, -(x - a[0]) * uz + (z - a[1]) * ux]);
  // (Where a strip begins and ends: every corner, and no wider than half a wall between them.)
  const rows = [...new Set(pts.map((p) => Math.round(p[1] * 1e6) / 1e6))].sort((p, q) => p - q);
  const boxes: WorldBox[] = [];
  for (let r = 0; r + 1 < rows.length; r++) {
    const [lo, hi] = [rows[r]!, rows[r + 1]!];
    if (hi - lo < EPS) continue;
    const mid = (lo + hi) / 2;
    // The sides that run through this row, left to right; two by two they hold the inside.
    const through: { at: (v: number) => number; mid: number; slant: boolean }[] = [];
    for (let i = 0; i < n; i++) {
      const [p, q] = [pts[i]!, pts[(i + 1) % n]!];
      if (p[1] >= mid === q[1] >= mid) continue;
      const at = (v: number) => p[0] + ((v - p[1]) / (q[1] - p[1])) * (q[0] - p[0]);
      through.push({ at, mid: at(mid), slant: Math.abs(at(hi) - at(lo)) > 1e-4 });
    }
    through.sort((p, q) => p.mid - q.mid);
    for (let k = 0; k + 1 < through.length; k += 2) {
      const [l, m] = [through[k]!, through[k + 1]!];
      const slope = Math.max(Math.abs(l.at(hi) - l.at(lo)), Math.abs(m.at(hi) - m.at(lo)));
      const parts = l.slant || m.slant ? Math.max(1, Math.ceil(Math.max(slope, hi - lo) / (PLAY_WALL_THICKNESS / 2))) : 1;
      for (let j = 0; j < parts; j++) {
        const v0 = lo + ((hi - lo) * j) / parts;
        const v1 = lo + ((hi - lo) * (j + 1)) / parts;
        const u0 = Math.max(l.at(v0), l.at(v1));
        const u1 = Math.min(m.at(v0), m.at(v1));
        if (u1 - u0 < EPS) continue;
        const [u, v] = [(u0 + u1) / 2, (v0 + v1) / 2];
        const cx = a[0] + ux * u - uz * v;
        const cz = a[1] + uz * u + ux * v;
        const box: WorldBox = { min: [cx - (u1 - u0) / 2, y0, cz - (v1 - v0) / 2], max: [cx + (u1 - u0) / 2, y1, cz + (v1 - v0) / 2], kind: 'barrier', sourceId };
        if (yaw) box.yaw = yaw;
        boxes.push(box);
      }
    }
  }
  return boxes;
}

/** How far a lid or floor keeps behind the line: flush with the walls' faces, its edge is a step a falling body catches. */
const LID_BACK = 0.2;

/** The ring with every side moved `back` metres inwards, or less far where it is too narrow for that. */
function movedIn(ring: PlayRing, back: number): PlayRing {
  const pts = turned(ring);
  const n = pts.length;
  const way = (i: number): [number, number] => {
    const [a, b] = [pts[(i + n) % n]!, pts[(i + 1) % n]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  };
  for (let d = back; d > back / 8; d /= 2) {
    const out = pts.map(([x, z], i): [number, number] => {
      const [[px, pz], [qx, qz]] = [way(i - 1), way(i)];
      // (Where the two moved sides meet; at a sharp tip, not further off than four times as far.)
      const k = d / Math.max(0.25, 1 + px * qx + pz * qz);
      return [x - (pz + qz) * k, z + (px + qx) * k];
    });
    const fits = out.every(([x, z], i) => {
      const [nx, nz] = out[(i + 1) % n]!;
      const [wx, wz] = way(i);
      return ringHolds(pts, x, z) && (nx - x) * wx + (nz - z) * wz > 0;
    });
    if (fits) return out;
  }
  return pts;
}

/** A closed area with hard sides: its walls, and a little behind their faces its lid and its floor. */
export function closedAreaBoxes(area: ClosedArea, sourceId: string): WorldBox[] {
  const lid = Math.min(LID, (area.to - area.from) / 2);
  const behind = movedIn(area.points, LID_BACK);
  return [...ringWalls(area.points, 'in', area.from, area.to, sourceId), ...ringLid(behind, area.to - lid, area.to, sourceId), ...ringLid(behind, area.from, area.from + lid, sourceId)];
}

/** The unseen boxes of an area's own lines: walls for bodies, or with soft edges only for the bots' ways. */
export function playAreaWalls(area: PlayArea, y0: number, y1: number, sourceId: string): WorldBox[] {
  const as = (boxes: WorldBox[], edge: PlayEdge | undefined, shots: 'stop' | undefined): WorldBox[] => {
    for (const b of boxes) {
      if (edge === 'soft') b.routesOnly = true;
      else if (!shots) b.bodyOnly = true;
    }
    return boxes;
  };
  return [...as(ringWalls(area.outline, 'out', y0, y1, sourceId), area.edge, area.shots), ...(area.closed ?? []).flatMap((c) => as(closedAreaBoxes(c, sourceId), c.edge, c.shots))];
}

/** How far past a side a place may still be asked as inside it (RingGrid.inside's `give`). */
export const RING_GIVE_MAX = 1;
const CELL = 2;
/** At most this many cells across: a big map takes bigger ones. */
const CELLS = 256;

/**
 * "Is this place inside the ring?", prepared once. Squares wholly inside or outside answer at once; a square near the line
 * keeps the few sides close to it and whether its own centre is inside, and only those sides are looked at.
 */
export class RingGrid {
  private readonly x0: number;
  private readonly z0: number;
  private readonly cell: number;
  private readonly nx: number;
  private readonly nz: number;
  /** Per square: 0 outside, 1 inside, 2 + i: near the line, `near[i]`. */
  private readonly cells: Uint16Array;
  private readonly near: { cx: number; cz: number; inside: boolean; sides: Float64Array }[] = [];

  constructor(ring: PlayRing) {
    const { min, max } = ringBounds(ring);
    this.x0 = min[0] - RING_GIVE_MAX;
    this.z0 = min[1] - RING_GIVE_MAX;
    const wx = max[0] - min[0] + 2 * RING_GIVE_MAX;
    const wz = max[1] - min[1] + 2 * RING_GIVE_MAX;
    this.cell = Math.max(CELL, Math.max(wx, wz) / CELLS);
    this.nx = Math.ceil(wx / this.cell);
    this.nz = Math.ceil(wz / this.cell);
    this.cells = new Uint16Array(this.nx * this.nz);
    const n = ring.length;
    const half = this.cell / 2;
    const close = half * Math.SQRT2 + RING_GIVE_MAX;
    for (let k = 0; k < this.nz; k++) {
      for (let i = 0; i < this.nx; i++) {
        let cx = this.x0 + (i + 0.5) * this.cell;
        let cz = this.z0 + (k + 0.5) * this.cell;
        const sides: number[] = [];
        for (let e = 0; e < n; e++) {
          const [a, b] = [ring[e]!, ring[(e + 1) % n]!];
          if (toSide(cx, cz, a[0], a[1], b[0], b[1]) <= close * close) sides.push(a[0], a[1], b[0], b[1]);
        }
        // (A centre on the line says nothing about its sides: another point of the square is asked from.)
        for (let t = 1; t < 8 && sides.length && onLine(sides, cx, cz); t++) {
          cx = this.x0 + (i + 0.5 + 0.037 * t) * this.cell;
          cz = this.z0 + (k + 0.5 + 0.023 * t * (t % 2 ? 1 : -1)) * this.cell;
        }
        const inside = ringHolds(ring, cx, cz);
        if (!sides.length) this.cells[k * this.nx + i] = inside ? 1 : 0;
        else this.cells[k * this.nx + i] = 2 + this.near.push({ cx, cz, inside, sides: Float64Array.from(sides) }) - 1;
      }
    }
  }

  /** Inside the line, or less than `give` metres past it (at most RING_GIVE_MAX). `give` under 0: that far within it. */
  inside(x: number, z: number, give = 0): boolean {
    const i = Math.floor((x - this.x0) / this.cell);
    const k = Math.floor((z - this.z0) / this.cell);
    if (!(i >= 0 && k >= 0 && i < this.nx && k < this.nz)) return false;
    const c = this.cells[k * this.nx + i]!;
    if (c < 2) return c === 1;
    const { cx, cz, inside, sides } = this.near[c - 2]!;
    const g = give * give;
    let on = inside;
    let close = false;
    const [dx, dz] = [x - cx, z - cz];
    for (let s = 0; s < sides.length; s += 4) {
      const [ax, az, bx, bz] = [sides[s]!, sides[s + 1]!, sides[s + 2]!, sides[s + 3]!];
      if (give !== 0 && toSide(x, z, ax, az, bx, bz) <= g) close = true;
      // From the square's centre to the place: each side between them changes inside to outside.
      const pa = dx * (az - cz) - dz * (ax - cx) >= 0;
      const pb = dx * (bz - cz) - dz * (bx - cx) >= 0;
      if (pa === pb) continue;
      const qc = (bx - ax) * (cz - az) - (bz - az) * (cx - ax) > 0;
      const qp = (bx - ax) * (z - az) - (bz - az) * (x - ax) > 0;
      if (qc !== qp) on = !on;
    }
    return give < 0 ? on && !close : on || close;
  }
}

function onLine(sides: readonly number[], x: number, z: number): boolean {
  for (let s = 0; s < sides.length; s += 4) if (toSide(x, z, sides[s]!, sides[s + 1]!, sides[s + 2]!, sides[s + 3]!) < 1e-8) return true;
  return false;
}

/** The square of the distance from a place to a side. */
function toSide(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [dx, dz] = [bx - ax, bz - az];
  const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  const [ox, oz] = [x - ax - u * dx, z - az - u * dz];
  return ox * ox + oz * oz;
}

/** The plain count over every side: for the grid's making, and single questions of the editor. */
export function ringHolds(ring: PlayRing, x: number, z: number): boolean {
  let on = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, az], [bx, bz]] = [ring[i]!, ring[j]!];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on;
  }
  return on;
}

/** The whole area as a match asks it: inside the outline, and in none of the closed areas. */
export class PlayAreaIndex {
  private readonly out: RingGrid;
  private readonly closed: { from: number; to: number; grid: RingGrid }[];

  constructor(area: PlayArea) {
    this.out = new RingGrid(area.outline);
    this.closed = (area.closed ?? []).map((c) => ({ from: c.from, to: c.to, grid: new RingGrid(c.points) }));
  }

  /** Whether feet at (x, y, z) are in play; `give`: how far past a line a body against it still is. */
  inside(x: number, y: number, z: number, give = 0): boolean {
    if (!this.out.inside(x, z, give)) return false;
    for (const c of this.closed) if (y >= c.from && y < c.to && c.grid.inside(x, z, -give)) return false;
    return true;
  }
}
