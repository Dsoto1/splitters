import type { GraphicsQuality } from './graphicsSettings.ts';

/**
 * RAIL-LIGHT (owner, 2026-12-25; docs/LOOK.md, "The Rail Light"): what a weapon's Rail Light lights, and what stops it,
 * apart from Babylon (game/railLight.ts draws it).
 *
 * A light without a shadow map shines through walls. So each frame a coarse net of rays goes out from the gun over the
 * beam, against what blocks sight (walls, closed doors, floors, furniture; not glass or bars). What a ray meets is kept as
 * 1 / how far out it is: across a flat thing that runs in a straight line, and the surface's own direction, which comes
 * with the ray, says how. So of every two neighbouring rays it is known whether they are on one thing, on two that meet
 * between them (a floor and a wall), or on two apart; there a few more rays find where the edge lies. Each square between
 * four rays keeps its surfaces and what parts them, so a doorway's light has straight sides. The net's directions stay
 * where they are in the world and only its part round the beam moves on, so turning the gun moves no shadow. The lamps'
 * shader reads it from the lamps' own table (no texture, no draw and no shadow pass more), and `seenAt` is the same sum in
 * TypeScript for the tests.
 */
export const RAIL = {
  /** Beams that light the world at once, by graphics tier; the page's own come first. */
  pool: { low: 2, medium: 2, high: 4 } as Record<GraphicsQuality, number>,
  /** Frames between a beam's rays: while its gun moves or turns, and while it is still (a door may open in front of it). */
  waits: { moving: 2, still: 6 },
  /** The flat pieces: how far (radians) a beam turns on from where its rays went out; a fast turn leaves it that much behind for a frame. */
  lead: 0.045,
  /** Beams whose rays go out anew in one frame (each about 300 rays): with more lit they take turns. */
  casts: { low: 1, medium: 1, high: 2 } as Record<GraphicsQuality, number>,
  /** A shared screen: at most this many in all. */
  shared: 4,
  /** No light for a gun further than this from every player on the page (m). */
  range: 60,
  /** Half the beam's angle: its middle is bright, it is out at the edge. */
  half: (26 * Math.PI) / 180,
  /** Rays a side of the grid, and how far the light reaches (m). */
  grid: 12,
  /** The most rays a beam spends on finding edges between them. */
  edges: 300,
  reach: 26,
  color: '#fff3dc',
  intensity: 2,
  /** Across: a bright middle (`core`, how tight) in a wide soft round (`spill`, full to `from` of the way to the edge). */
  across: { core: 0.6, tight: 7, spill: 0.4, from: 0.4 },
  /** Along: at this many metres it is down to half. */
  fade: 12,
  /** By day it is this much weaker: a lamp shows little in the sun. */
  day: 0.5,
  /**
   * The sheet: how many times over the beam at its brightest outshines what is there already on a wall, at night and in
   * full sun, under a roof and in the open (so that it comes up as bright as in High's real light); and what part of that on
   * furniture, whose shader takes more of the sky's light and less of a lamp's.
   */
  strong: { roof: [6.5, 4.6], open: [3.9, 1.9] } as { roof: [night: number, noon: number]; open: [night: number, noon: number] },
  prop: 0.15,
  /** On a phone at Low rooms get more of the sky's light for their lamps' (indoorFill.ts): the sheet outshines it to this power less, at night and at noon, so that a wall comes out as bright as on High, not brighter by as much again. */
  sky: [2.2, 1] as [night: number, noon: number],
  /** Seconds for a beam to come up or go out when it is switched or gets or loses its place, and the least from one coming on to the next. */
  ease: 0.25,
  hold: 0.68,
  /** Reduce flashing: how bright, how slowly it follows the gun and the wall it falls on, and the same two times. */
  calm: { gain: 0.6, turn: 0.14, near: 0.35, ease: 0.5, hold: 1 },
  /**
   * A light shaken at a wall flashes there, for whoever stands beside it. One that turns back on itself (by at least `turn`
   * radians) twice `within` so many seconds, or that sweeps (`sweep` radians a second) while the view of somebody who looks
   * on is shaken, goes down to `floor` of its strength (shared by all that are shaken), too little for a flash on a white
   * wall, in `down` seconds; it comes back over `up` seconds once it has been steady for `rest`. (Yours in your own view only
   * while another is shaken too: railLight.ts.)
   */
  sway: { turn: 0.04, within: 0.45, sweep: 1.5, rest: 0.6, floor: 0.1, down: 0.06, up: 0.5 },
  /** Other people's lenses drawn, the nearest, and how far off (m). */
  lens: { most: 8, range: 90 },
  /** How fast the light follows somebody else's gun (s). */
  turn: 0.05,
  /** Facing a wall this near it turns itself down to `dim`; from `far` on it is at full strength (m). */
  near: { from: 1, to: 8, dim: 0.4 },
};

export const RAIL_TAN = Math.tan(RAIL.half);
const N = RAIL.grid;
export const RAIL_CELLS = N * N;
/**
 * What the sheet needs beside the grid (castGrid's `grid`), for each ray or square: what the ray met, whether furniture;
 * where the far side of an edge begins (LATER, 3), what lies between (STRIP, twice 4); a hole in a wall (HOLE, 5); which of
 * its three surfaces are furniture's (KINDS, a bit each).
 */
export const RAIL_MET = RAIL_CELLS * 19;
const LATER = RAIL_CELLS * 2;
const STRIP = RAIL_CELLS * 5;
const HOLE = RAIL_CELLS * 13;
const KINDS = RAIL_CELLS * 18;
/** Texels a square of the grid takes, four numbers each: a pixel reads one, where two things meet or part in it all three. */
export const RAIL_TEXELS = 3;
/** Texels and numbers a beam takes: its squares, and one for its net. */
export const RAIL_BLOCK = RAIL_CELLS * RAIL_TEXELS + 1;
export const RAIL_NUMBERS = RAIL_BLOCK * 4;
/** The most beams the table has room for. */
export const RAIL_BEAMS = 4;
/** Rows of the lamps' table (five texels wide) the beams' grids take. */
export const RAIL_ROWS = Math.ceil((RAIL_BLOCK * RAIL_BEAMS) / 5);

export interface V3 {
  x: number;
  y: number;
  z: number;
}

/** Where a beam starts and looks: `d` its way, `r` and `u` the two across it. */
export interface BeamFrame {
  o: V3;
  d: V3;
  r: V3;
  u: V3;
}

/** The two ways across a beam, the same in the shader. */
export function beamFrame(o: V3, d: V3): BeamFrame {
  const l = Math.hypot(d.x, d.y, d.z) || 1;
  const f = { x: d.x / l, y: d.y / l, z: d.z / l };
  // cross(up, f): up is +y, or +x when the beam looks straight up or down.
  let r = Math.abs(f.y) > 0.99 ? { x: 0, y: -f.z, z: f.y } : { x: f.z, y: 0, z: -f.x };
  const rl = Math.hypot(r.x, r.y, r.z) || 1;
  r = { x: r.x / rl, y: r.y / rl, z: r.z / rl };
  return { o: { x: o.x, y: o.y, z: o.z }, d: f, r, u: { x: f.y * r.z - f.z * r.y, y: f.z * r.x - f.x * r.z, z: f.x * r.y - f.y * r.x } };
}

/** How far a ray from `o` along `d` (unit) gets, or null within `max`; `normal` takes the direction the surface it meets faces, and whether it is furniture's. */
export type RailCast = (o: V3, d: V3, max: number, normal?: V3 & { prop?: boolean }) => number | null;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** What a ray that meets nothing counts as: a little beyond the light's reach. */
const NONE = 1 / (RAIL.reach * 1.5);
/** Halvings that find an edge between two rays. */
const HALVE = 6;
/** Half the width of a shadow's soft edge, in squares of the grid. */
export const SOFT = 0.12;
/**
 * Things (and gaps) narrower than this part of a square throw no shadow (let no light through), and all of it from 1 on:
 * rays that far apart miss a thin post one moment and meet it the next, and its shadow would come and go as you walk by.
 */
const THIN = 0.75;
/** Two rays are on one thing if each lies on the other's surface but for this part of its number; and the sheet's ray between them, which goes by the surface's own bend. */
const SAME = 0.012;
const ON = 0.002;
/** A step this small (a door's in its frame) is no edge where it ends inside a square. */
const SMALL = 0.15;
/** No edge between a ray and the next. (An edge lies 0 to 1 of the way, a vanishing one a little outside.) */
const NO = -9;
/**
 * What a square's first number says when it is below nought: an edge (EDGE, less by 1 to 4 where a third surface meets the
 * first side's, the nearer or the further one seen, or the other side's); things that meet, the nearer one seen (NEARER) or
 * the further one (FURTHER); more than one edge, each ray for itself (CORNERS). ROUND: an edge that goes round a corner.
 */
export const EDGE = -1;
export const NEARER = -6;
export const FURTHER = -7;
export const CORNERS = -9;
export const ROUND = 1e4;
/** Two rays this far apart on a wall may have missed a doorway between them (m); the parts of the way between them whose middles are looked through for one. */
const WIDE = 0.9;
const LOOKS = [[0, 1], [0, 0.5], [0.5, 1]] as const;
const HEIGHTS = [0.5, 0.9];
/** In a square with more than one thing in it, only if one of its rays gets this far (m). */
const NEAR = 6;

const pair = (n = RAIL_CELLS): [Float32Array, Float32Array] => [new Float32Array(n), new Float32Array(n)];
// What each ray's surface does a step across (0) and up (1): how its number changes. Between a ray and the next one: where the
// edge lies, how large the step is, and how the two surfaces run up to it if they fall away more than their planes say (a ray
// on a door frame's narrow side, say, with the wall behind it for the rest). One beam at a time.
const runs = pair(RAIL_CELLS + 1);
const edges = pair();
const steps = pair();
const before = pair();
const after = pair();
/** The sheet's: where between two rays the further surface begins, if not at the edge: behind a window's edge comes its reveal; and that one's surface (its number at the first ray, its runs across and up, whether furniture). */
const begins = pair();
const strips = pair(RAIL_CELLS * 4);
const way: V3 = { x: 0, y: 0, z: 0 };
const normal: V3 & { prop?: boolean } = { x: 0, y: 0, z: 0 };

/**
 * Which ways a beam's rays go. The net: headings round the world's up axis `turn` apart, and rises (metres up for each
 * metre out) `climb` apart, the same ones whichever way the gun looks; `yaw` and `rise` are the middle of the part the beam
 * needs. Looking steeply up or down the net goes with the gun instead (`yaw` GUN: across and up the beam, -1 to 1).
 */
export interface RailNet {
  yaw: number;
  rise: number;
  turn: number;
  climb: number;
}
export const GUN = 100;
/** Nets, by how far up or down the gun looks at most. */
const NETS = [
  { steep: Math.sin((12.5 * Math.PI) / 180), turn: (2 * Math.PI) / Math.round(6.67 * N), climb: (2 * RAIL_TAN) / (N - 1) },
  { steep: Math.sin((25 * Math.PI) / 180), turn: (2 * Math.PI) / (6 * N), climb: (2.57 * RAIL_TAN) / (N - 1) },
];
/** The middle of the net, in rays from its first. */
const MID = (N - 1) / 2;
export function netFor(f: BeamFrame): RailNet {
  const kind = NETS.find((n) => Math.abs(f.d.y) < n.steep);
  if (!kind) return { yaw: GUN, rise: 0, turn: 2 / N, climb: 2 / N };
  const { turn, climb } = kind;
  const on = (x: number): number => Math.round(x - MID) + MID;
  return { yaw: on(Math.atan2(f.d.x, f.d.z) / turn) * turn, rise: on(f.d.y / Math.hypot(f.d.x, f.d.z) / climb) * climb, turn, climb };
}

/** The least a ray looks along the beam: a square and a bit outside its edge. */
const RIM = 1 / Math.hypot(1, RAIL_TAN * (1 + 2 / N));

/**
 * What a ray meets that goes out at `x`, `y` in the net (in rays from its first): 1 / how far out that is; null for one
 * outside the round beam. `k`: a ray of the net itself, whose surface's own run is kept too.
 */
function shoot(f: BeamFrame, net: RailNet, cast: RailCast, x: number, y: number, k = -1): number | null {
  const gun = net.yaw === GUN;
  const a = gun ? (x - MID) * net.turn * RAIL_TAN : net.yaw + (x - MID) * net.turn;
  const b = gun ? (y - MID) * net.climb * RAIL_TAN : net.rise + (y - MID) * net.climb;
  const len = gun ? Math.sqrt(1 + a * a + b * b) : Math.sqrt(1 + b * b);
  way.x = gun ? (f.d.x + a * f.r.x + b * f.u.x) / len : Math.sin(a) / len;
  way.y = gun ? (f.d.y + a * f.r.y + b * f.u.y) / len : b / len;
  way.z = gun ? (f.d.z + a * f.r.z + b * f.u.z) / len : Math.cos(a) / len;
  if (way.x * f.d.x + way.y * f.d.y + way.z * f.d.z < RIM) return null;
  const hit = k < 0 ? cast(f.o, way, RAIL.reach * len) : cast(f.o, way, RAIL.reach * len, normal);
  if (k >= 0) runs[0][k] = runs[1][k] = 0;
  if (hit === null) return NONE;
  // A plane's 1 / distance along a way v is (n . v) / (n . a point on it), so a step across the net changes it by its own part of v.
  const n = normal;
  const on = (n.x * way.x + n.y * way.y + n.z * way.z) * hit;
  if (k >= 0 && Math.abs(on) > 1e-3 * hit) {
    const tx = net.turn * (gun ? RAIL_TAN : 1);
    const ty = net.climb * (gun ? RAIL_TAN : 1);
    runs[0][k] = (gun ? n.x * f.r.x + n.y * f.r.y + n.z * f.r.z : n.x * Math.cos(a) - n.z * Math.sin(a)) * (tx / on);
    runs[1][k] = (gun ? n.x * f.u.x + n.y * f.u.y + n.z * f.u.z : n.y) * (ty / on);
  }
  return len / Math.max(0.02, hit);
}

/**
 * A beam's rays, and the grid as the shader reads it from `cells` on: three texels a square between four rays, then its net.
 * Returns the rays cast. `grid`: what the rays met (1 / how far out), a number each, and more for the sheet (RAIL_MET).
 * `exact`: the surfaces as they are (the sheet), a small step not smoothed over (the shader's).
 */
export function castGrid(f: BeamFrame, cast: RailCast, grid: Float32Array, cells: Float32Array, at = 0, exact = false): number {
  const net = netFor(f);
  let rays = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      normal.prop = false;
      const w = shoot(f, net, cast, x, y, k);
      grid[k] = w ?? -1;
      grid[RAIL_CELLS + k] = normal.prop ? 1 : 0;
      if (w !== null) rays++;
    }
  // Outside the round beam no ray goes out: as if what is beside it ran on there.
  for (let y = 0; y < N; y++)
    for (let i = N; i < 2 * N; i++) {
      // (From the middle out: right, left, right …)
      const by = i & 1 ? 1 : -1;
      const k = y * N + (by > 0 ? (i - 1) >> 1 : N - 1 - (i >> 1));
      if (grid[k]! >= 0) continue;
      const j = k - by;
      grid[k] = Math.max(1e-4, grid[j]! + by * runs[0][j]!);
      grid[RAIL_CELLS + k] = grid[RAIL_CELLS + j]!;
      runs[0][k] = runs[0][j]!;
      runs[1][k] = runs[1][j]!;
    }
  const most = rays + RAIL.edges;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (x < N - 1) rays += between(f, net, cast, grid, y * N + x, 0, rays < most, exact);
      if (y < N - 1) rays += between(f, net, cast, grid, y * N + x, 1, rays < most, exact);
    }
  thin(grid, 1, 0);
  thin(grid, N, 1);
  for (let y = 0; y < N - 1; y++)
    for (let x = 0; x < N - 1; x++) {
      const o = at + (y * N + x) * RAIL_TEXELS * 4;
      rays += square(f, net, cast, grid, x, y, cells, o, exact);
      if (exact) rays += hole(f, net, cast, x, y, cells, o, grid, HOLE + (y * N + x) * 5);
    }
  cells.set([net.yaw, net.rise, net.turn, net.climb], at + RAIL_CELLS * RAIL_TEXELS * 4);
  return rays;
}

/**
 * Ray `k` and the next one across or up: on one thing; on two that meet between them (two rays make sure of it, or a window's
 * sill would seem to reach the wall behind it); or on two apart: then the edge is looked for, halved a few times, each
 * ray going with the surface it is nearer to (`exact`: with the further one unless it is on the nearer; and if those next
 * to the edge are on neither, where the further one begins is looked for too). Returns the rays cast (none if not `more`).
 */
function between(f: BeamFrame, net: RailNet, cast: RailCast, g: Float32Array, k: number, axis: 0 | 1, more: boolean, exact: boolean): number {
  const n = k + (axis ? N : 1);
  const run = runs[axis];
  const a = g[k]!;
  const b = g[n]!;
  const x = k % N;
  const y = Math.floor(k / N);
  edges[axis][k] = NO;
  begins[axis][k] = NO;
  steps[axis][k] = Math.abs(b - a);
  // This one's surface over the next one's, at this ray and at the next.
  const here = a - (b - run[n]!);
  const there = a + run[k]! - b;
  const same = SAME * Math.max(a, b);
  if (Math.abs(here) < same || Math.abs(there) < same) return 0;
  let rays = 0;
  if (here * there < 0) {
    const meet = here / (here - there);
    if (!more || Math.max(Math.abs(here), Math.abs(there)) < 4 * same) return 0;
    // This one's must go on as far as there, and the next one's come from there.
    const m = meet * 0.85;
    const q = meet + (1 - meet) * 0.15;
    const w = shoot(f, net, cast, x + (axis ? 0 : m), y + (axis ? m : 0));
    const v = shoot(f, net, cast, x + (axis ? 0 : q), y + (axis ? q : 0));
    if (w === null || v === null) return 2;
    if (Math.abs(w - (a + run[k]! * m)) < 2 * same && Math.abs(v - (b - run[n]! * (1 - q))) < 2 * same) return 2;
    rays = 2;
  }
  /** A flat thing's number `m` of the way on from a ray that met it with `w` (the headings go round: not quite a straight line). */
  const bend = axis || net.yaw === GUN ? 0 : net.turn ** 2 / 2;
  const ahead = (w: number, by: number, m: number): number => w * (1 - bend * m * m) + by * m;
  let lo = 0;
  let hi = 1;
  before[axis][k] = run[k]!;
  after[axis][k] = run[n]!;
  /** The further one's ray; how far on from there it was met last, and the first of the rays between that and the edge, all stopped before it (a window's reveal). */
  const end = b < a ? 1 : 0;
  let met: number = end;
  let short = -1;
  if (more)
    for (let i = 0; i < HALVE; i++) {
      const m = (lo + hi) / 2;
      // (Out beyond the beam's rim nobody sees where it is.)
      const w = shoot(f, net, cast, x + (axis ? 0 : m), y + (axis ? m : 0));
      if (w === null) break;
      rays++;
      const [mine, next] = exact ? [ahead(a, run[k]!, m), ahead(b, -run[n]!, 1 - m)] : [a + run[k]! * m, b - run[n]! * (1 - m)];
      // (The sheet's pieces are seen from everywhere: what isn't on the nearer one's own plane goes with the further one, or a
      // wall's face would hang on into the opening beside it.)
      const first = exact ? Math.abs(w / Math.max(mine, next) - 1) < ON === mine >= next : Math.abs(w - mine) < Math.abs(w - next);
      if (exact && first === (end === 0)) {
        if (Math.abs(w / Math.min(mine, next) - 1) < ON) [met, short] = [m, -1];
        else if (short < 0) short = m;
      }
      if (first) {
        lo = m;
        if (w < mine - same) before[axis][k] = Math.min(before[axis][k]!, (w - a) / m);
      } else {
        hi = m;
        if (w < next - same) after[axis][k] = Math.max(after[axis][k]!, (b - w) / (1 - m));
      }
    }
  edges[axis][k] = (lo + hi) / 2;
  if (short < 0) return rays;
  for (let i = 0; i < HALVE - 2; i++) {
    const m = (met + short) / 2;
    const w = shoot(f, net, cast, x + (axis ? 0 : m), y + (axis ? m : 0));
    rays++;
    if (w !== null && Math.abs(w / (end ? ahead(b, -run[n]!, 1 - m) : ahead(a, run[k]!, m)) - 1) > ON) short = m;
    else met = m;
  }
  begins[axis][k] = (met + short) / 2;
  const m = (begins[axis][k]! + edges[axis][k]!) / 2;
  normal.prop = false;
  const w = shoot(f, net, cast, x + (axis ? 0 : m), y + (axis ? m : 0), RAIL_CELLS);
  strips[axis].set(w === null ? [0, 0, 0, 0] : [w - runs[axis][RAIL_CELLS]! * m, runs[0][RAIL_CELLS]!, runs[1][RAIL_CELLS]!, normal.prop ? 1 : 0], k * 4);
  return rays + 1;
}
/** The surface found between two rays on side `i` of square `k` (SIDES), into `g` from `to`: as the square has them, from its first ray. (0: none; `i` below 0 as well.) */
function strip(k: number, i: number, g: Float32Array, to: number): void {
  g[to] = 0;
  if (i < 0) return;
  const at = i === 1 ? k + N : i === 3 ? k + 1 : k;
  if (begins[i < 2 ? 0 : 1][at] === NO) return;
  const s = strips[i < 2 ? 0 : 1];
  for (let j = 0; j < 4; j++) g[to + j] = s[at * 4 + j]!;
  if (g[to]) g[to] = g[to]! - (i === 1 ? g[to + 2]! : i === 3 ? g[to + 1]! : 0);
}

/** How far apart (m) two points are that lie 1 / `p` and 1 / `q` m out, `turn` from each other. */
function metres(p: number, q: number, turn: number): number {
  const [a, b] = [1 / Math.max(1e-4, p), 1 / Math.max(1e-4, q)];
  return Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(turn));
}

/** A thing or a gap only one ray wide: its two edges drawn together, the narrower the more, to nothing. */
function thin(g: Float32Array, step: number, axis: 0 | 1): void {
  const e = edges[axis];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = axis ? y : x;
      const k = y * N + x;
      if (i === 0 || i === N - 1 || e[k - step] === NO || e[k] === NO) continue;
      const one = g[k]! - g[k - step]!;
      const two = g[k]! - g[k + step]!;
      // (Off both, and by as much: not the wall behind a window's edge with a door frame in it.)
      if (one * two <= 0 || Math.min(Math.abs(one), Math.abs(two)) < 0.25 * Math.max(Math.abs(one), Math.abs(two))) continue;
      const s = Math.min(1, Math.max(0, (1 - e[k - step]! + e[k]! - THIN) / (1 - THIN))) ** 3;
      e[k - step] = 1 + SOFT - (1 + SOFT - e[k - step]!) * s;
      e[k] = (e[k]! + SOFT) * s - SOFT;
    }
}

// The square at hand: its four rays' numbers (lower left, lower right, upper left, upper right) and how their surfaces run;
// its four sides (between its lower rays, its upper ones, its left ones and its right ones): the edge there and the step.
const w4 = new Float32Array(4);
const x4 = new Float32Array(4);
const y4 = new Float32Array(4);
const edge4 = new Float32Array(4);
const step4 = new Float32Array(4);
const begin4 = new Float32Array(4);
/** What a step across takes off a flat thing's number beyond its run: the headings go round, so it isn't a straight line there. */
const bend4 = new Float32Array(4);
const SIDES = [[0, 1], [2, 3], [0, 2], [1, 3]] as const;

/** Corner `c`'s surface at corner `at`. */
const level = (c: number, at: number): number => w4[c]! + x4[c]! * ((at & 1) - (c & 1)) + y4[c]! * ((at >> 1) - (c >> 1)) - ((at ^ c) & 1 ? bend4[c]! : 0);
/** How it runs across from the square's left side to its right. */
const across = (c: number): number => x4[c]! + (c & 1 ? bend4[c]! : -bend4[c]!);
/** Corner `c`'s surface into three numbers from `o`: what it is at the first corner, and how it runs across and up. */
function surface(out: Float32Array, o: number, c: number): void {
  out[o] = level(c, 0);
  out[o + 1] = across(c);
  out[o + 2] = y4[c]!;
}
/** Each set of corners (a bit each): the corners in it, the pairs of them and the threes. */
const SETS = Array.from({ length: 16 }, (_, set) => {
  const of = [0, 1, 2, 3].filter((c) => (set >> c) & 1);
  const pairs = of.flatMap((p, i) => of.slice(i + 1).map((q) => [p, q, q] as const));
  const threes = of.length === 4 ? of.map((c) => of.filter((q) => q !== c) as unknown as readonly [number, number, number]) : [];
  return { of, one: of.map((c) => [c, c, c] as const), more: [...pairs, ...threes] };
});
/** What `pick` found: up to three corners whose surfaces make up what a set of rays met (one of them may stand there twice), the nearer of them seen (1) or the further (-1), and whether they do. */
const got = { use: SETS[1]!.one[0]! as readonly [number, number, number], way: 1 as 1 | -1, whole: true };
/** How far off what the rays at corners `of` met the surfaces of `use` are at the worst (a part of it). */
function off(of: readonly number[], use: readonly [number, number, number], way: 1 | -1): number {
  let worst = 0;
  for (let i = 0; i < of.length; i++) {
    const c = of[i]!;
    const [p, q, r] = [level(use[0], c), level(use[1], c), level(use[2], c)];
    const made = way > 0 ? Math.max(p, q, r) : Math.min(p, q, r);
    worst = Math.max(worst, Math.abs(made - w4[c]!) / w4[c]!);
  }
  return worst;
}
/** The surfaces that make up what the rays of a set of corners met: one, or as few that meet as it takes (three only of all four); else the one that comes nearest to it. */
function pick(set: number): void {
  const { of, one, more } = SETS[set]!;
  let least = Infinity;
  for (let i = 0; i < one.length; i++) {
    const e = off(of, one[i]!, 1);
    if (e < least) {
      least = e;
      got.use = one[i]!;
    }
  }
  got.way = 1;
  got.whole = least < 2 * SAME;
  if (got.whole) return;
  for (let i = 0; i < more.length; i++)
    for (let way: 1 | -1 = 1; ; way = -1) {
      if (off(of, more[i]!, way) < 2 * SAME) {
        got.use = more[i]!;
        got.way = way;
        got.whole = true;
        return;
      }
      if (way < 0) break;
    }
}
/** The four rays' numbers as they are: one thing all over the square. */
function numbers(out: Float32Array, o: number): number {
  for (let c = 0; c < 4; c++) out[o + c] = w4[c]!;
  return 0;
}

/**
 * One square between four rays, into its three texels. One thing all over it: the four rays' numbers, all above nought. Else
 * the first is a mark (EDGE and the others), then the edge if there is one, a line (its angle, and how far on this side of
 * it the first ray is) or a corner standing by itself (ROUND), and three surfaces: the first ray's side, the other side, and
 * a third that meets one of them (a ceiling over the wall behind a window) or both. Returns the rays it cast.
 */
function square(f: BeamFrame, net: RailNet, cast: RailCast, g: Float32Array, x: number, y: number, out: Float32Array, o: number, exact: boolean): number {
  const k = y * N + x;
  let count = 0;
  let least = -1;
  if (exact) g[LATER + k * 3] = 0;
  for (let c = 0; c < 4; c++) {
    const at = k + (c & 1) + (c >> 1) * N;
    w4[c] = g[at]!;
    x4[c] = runs[0][at]!;
    y4[c] = runs[1][at]!;
    // (The sheet's pieces have to meet to the centimetre: an overlap is a bright line. The shader's own slack is wider.)
    bend4[c] = exact && net.yaw !== GUN ? (1 - Math.cos(net.turn)) * (w4[c]! - (y4[c]! / net.climb) * (net.rise + (y + (c >> 1) - MID) * net.climb)) : 0;
  }
  for (let i = 0; i < 4; i++) {
    const axis = i < 2 ? 0 : 1;
    const side = i === 1 ? k + N : i === 3 ? k + 1 : k;
    edge4[i] = edges[axis][side]!;
    step4[i] = steps[axis][side]!;
    if (edge4[i] === NO) continue;
    if (!exact) {
      // (The sheet's pieces lie on the things themselves: tilted back to a lintel's far side the wall's would sink into it.)
      const [p, q] = SIDES[i]!;
      const run = axis ? y4 : x4;
      run[p] = before[axis][side]!;
      run[q] = after[axis][side]!;
    }
    count++;
    if (least < 0 || step4[i]! < step4[least]!) least = i;
  }
  // An edge that goes in and doesn't come out: a small step beside the real one is none.
  if (count % 2 === 1 && step4[least]! < SMALL * Math.max(w4[0]!, w4[1]!, w4[2]!, w4[3]!)) {
    edge4[least] = NO;
    count--;
  }
  /** Whose surfaces the square's three are (the corners of the rays that met them), for the sheet. */
  const kinds = (...of: [number, number, number]): void => {
    if (exact) g[KINDS + k] = of.reduce((bits, c, i) => bits | (g[RAIL_CELLS + k + (c & 1) + (c >> 1) * N] ? 1 << i : 0), 0);
  };
  if (count === 0) pick(15);
  // (`exact`: more than three things that meet in one square, a cupboard's foot in a room's corner, each ray for itself: one
  // piece from ray to ray would stand in the air before them.)
  if (count === 0 && (got.whole || !exact)) {
    if (!got.whole && least >= 0 && !exact) {
      // (The nearer side of that small step goes by the further one's: no dark line.)
      const [p, q] = SIDES[least]!;
      w4[p] = w4[q] = Math.min(w4[p]!, w4[q]!);
    }
    const [p, q, r] = got.use;
    if (p === q) numbers(out, o);
    else {
      out[o] = got.way > 0 ? NEARER : FURTHER;
      third(out, o, r);
      surface(out, o + 4, p);
      surface(out, o + 8, q);
      kinds(p, q, r);
    }
    return 0;
  }
  if (count !== 2) {
    out[o] = CORNERS;
    out[o + 1] = w4[1]!;
    out[o + 2] = w4[2]!;
    out[o + 3] = w4[3]!;
    out[o + 4] = w4[0]!;
    // (How the first three run, and the last one across: for the sheet.)
    out.set([x4[0]!, y4[0]!, x4[1]!, y4[1]!, x4[2]!, y4[2]!, x4[3]!], o + 5);
    return 0;
  }
  const low = edge4[0] !== NO;
  const up = edge4[1] !== NO;
  const left = edge4[2] !== NO;
  // Which of the other three rays are on the first one's side.
  const s1 = !low;
  const s2 = !left;
  const s3 = up !== s2;
  const mine = 1 | (s1 ? 2 : 0) | (s2 ? 4 : 0) | (s3 ? 8 : 0);
  pick(mine);
  const one = got.use;
  const oneWay = got.way;
  pick(15 - mine);
  const two = got.use;
  const twoWay = got.way;
  surface(out, o + 4, one[0]);
  surface(out, o + 8, two[0]);
  // (Room for one more surface: where the further of two is seen one can't do without it.)
  const first = one[0] !== one[1] && (two[0] === two[1] || oneWay < 0 || twoWay > 0);
  const more = first ? one : two;
  out[o] = EDGE - (more[0] === more[1] ? 0 : (first ? 1 : 3) + ((first ? oneWay : twoWay) > 0 ? 0 : 1));
  third(out, o, more[1]);
  kinds(one[0], two[0], more[1]);
  /** Which side begins further on than at the edge (1 the first ray's, 2 the other), and its own four places. */
  let late = 0;
  if (exact)
    for (let i = 0; i < 4; i++) {
      const at = begins[i < 2 ? 0 : 1][i === 1 ? k + N : i === 3 ? k + 1 : k]!;
      begin4[i] = edge4[i]!;
      if (edge4[i] === NO || at === NO) continue;
      const [p, q] = SIDES[i]!;
      const side = (mine >> (w4[q]! < w4[p]! ? q : p)) & 1 ? 1 : 2;
      if (late && side !== late) continue;
      late = side;
      begin4[i] = at;
    }
  const later = LATER + k * 3;
  if (late) g[later] = late;
  // Straight across, from the lower side to the upper or from the left to the right.
  if (low === up) {
    straight(edge4, low, out, o + 1);
    if (!late) return 0;
    straight(begin4, low, g, later + 1);
    strip(k, low ? 0 : 2, g, STRIP + k * 8);
    strip(k, low ? 1 : 3, g, STRIP + k * 8 + 4);
    return 0;
  }
  // One ray by itself on its side of the edge: does that go round a corner there (a doorway's, a box's) or slant across?
  const alone = low ? (left ? 0 : 1) : left ? 2 : 3;
  const ex = alone & 1;
  const ey = alone >> 1;
  const sx = low ? edge4[0]! : edge4[1]!;
  const sy = left ? edge4[2]! : edge4[3]!;
  const px = Math.abs(sx - ex);
  const py = Math.abs(sy - ey);
  let round = sx <= 0 || sx >= 1 || sy <= 0 || sy >= 1 || px * py < 0.02;
  let ray = 0;
  if (!round) {
    // (Where that one's own surface is: the sheet's may begin further on than at the edge.)
    const own = late === (alone ? 2 : 1) ? begin4 : edge4;
    const tx = ex + (own[low ? 0 : 1]! - ex) * 0.72;
    const ty = ey + (own[left ? 2 : 3]! - ey) * 0.72;
    const w = shoot(f, net, cast, x + tx, y + ty);
    ray = 1;
    /** Ray `c`'s surface there. */
    const at = (c: number): number => w4[c]! + x4[c]! * (tx - (c & 1)) + y4[c]! * (ty - (c >> 1));
    // (`exact`: as the edges were looked for, what isn't on the nearer surface goes with the further one.)
    round = w === null || (exact && at(alone ^ 1) > at(alone) ? w < at(alone ^ 1) * (1 - SAME) : Math.abs(w - at(alone)) < 2 * SAME * w);
  }
  corner(sx, sy, alone, round, out, o + 1);
  if (!late) return ray;
  const [p, q] = [low ? 0 : 1, left ? 2 : 3];
  corner(begin4[p]!, begin4[q]!, alone, round, g, later + 1);
  // (Round a corner what stands beside the opening and what is over or under it; at a slant the wider one of the two.)
  const wider = Math.abs(begin4[p]! - edge4[p]!) > Math.abs(begin4[q]! - edge4[q]!) ? p : q;
  strip(k, round ? p : wider, g, STRIP + k * 8);
  strip(k, round ? q : -1, g, STRIP + k * 8 + 4);
  return ray;
}

/** The line through two sides' places across from each other (the lower and the upper one's if `low`, else the left and the right one's): its angle, and how far on this side of it the first ray is. */
function straight(at: Float32Array, low: boolean, out: Float32Array, o: number): void {
  const from = low ? at[0]! : at[2]!;
  const lean = (low ? at[1]! : at[3]!) - from;
  out[o] = low ? Math.atan2(lean, -1) : Math.atan2(-1, lean);
  out[o + 1] = from / Math.hypot(1, lean);
}
/** The same round a square's corner `alone`, from `sx` on its lower or upper side to `sy` on its left or right one: with a corner of its own (ROUND), or slanting. */
function corner(sx: number, sy: number, alone: number, round: boolean, out: Float32Array, o: number): void {
  const ex = alone & 1;
  const ey = alone >> 1;
  if (round) {
    out[o] = (ex ? 1 : -1) * (sx + 2);
    out[o + 1] = (ey ? 1 : -1) * (sy + 2) * ROUND;
    return;
  }
  const px = Math.abs(sx - ex);
  const py = Math.abs(sy - ey);
  // (Towards the first ray: away from the one by itself, unless that is the first.)
  const l = (Math.hypot(px, py) || 1) * (alone === 0 ? 1 : -1);
  const nx = ((ex ? 1 : -1) * py) / l;
  const ny = ((ey ? 1 : -1) * px) / l;
  out[o] = Math.atan2(ny, nx);
  out[o + 1] = -(nx * sx + ny * ey);
}

/** Surface `i` of a square's three at `fx`, `fy` of it (its record from `o` on). */
const surfaceAt = (c: Float32Array, o: number, i: number, fx: number, fy: number): number => (i < 2 ? c[o + 4 + i * 4]! + c[o + 5 + i * 4]! * fx + c[o + 6 + i * 4]! * fy : c[o + 3]! + c[o + 7]! * fx + c[o + 11]! * fy);
/** Which of a square's surfaces a ray through it at `fx`, `fy` meets, by its record (not one thing all over, nor CORNERS). */
function seenThere(c: Float32Array, o: number, fx: number, fy: number): 0 | 1 | 2 {
  const mark = c[o]!;
  let i: 0 | 1 | 2 = 0;
  let way = 0;
  if (mark === NEARER || mark === FURTHER) {
    way = mark === NEARER ? 1 : -1;
    if ((surfaceAt(c, o, 1, fx, fy) - surfaceAt(c, o, 0, fx, fy)) * way > 1e-6) i = 1;
  } else {
    i = onFirst(c[o + 1]!, c[o + 2]!, fx, fy) >= 0 ? 0 : 1;
    const more = EDGE - mark;
    if (more && more > 2 === (i === 1)) way = more % 2 ? 1 : -1;
  }
  // (Of two that meet the nearer or the further one; the first if they are one.)
  return way && (surfaceAt(c, o, 2, fx, fy) - surfaceAt(c, o, i, fx, fy)) * way > 1e-6 ? 2 : i;
}
/** How far a point of a square is on the first ray's side of its edge (its record's second and third number), below nought on the other. */
function onFirst(p: number, q: number, fx: number, fy: number): number {
  if (Math.abs(q) < ROUND) return Math.cos(p) * fx + Math.sin(p) * fy + q;
  const by = Math.min(Math.sign(p) * (fx - Math.abs(p) + 2), Math.sign(q) * (fy - Math.abs(q) / ROUND + 2));
  return p < 0 && q < 0 ? by : -by;
}

/**
 * The sheet's squares with a wide wall in them (far off, or along it): a doorway or a window the net's rays missed would
 * hold a pane of light. A ray through the middle looks, and one through the middle of each half that is as wide itself; if
 * one goes on there, a few more find the opening's two sides, its head and its foot. Into `g` from `to`: whose wall of the
 * square's three it is in (1 to 3; 0: no hole), from and to where across, and its head and foot (m over the gun; none:
 * FAR). Returns the rays cast.
 */
function hole(f: BeamFrame, net: RailNet, cast: RailCast, x: number, y: number, cells: Float32Array, o: number, g: Float32Array, to: number): number {
  g[to] = 0;
  const one = cells[o]! >= 0;
  if (net.yaw === GUN || cells[o] === CORNERS || Math.max(w4[0]!, w4[1]!) < 1 / RAIL.reach) return 0;
  if (one ? metres(w4[0]!, w4[1]!, net.turn) < WIDE || Math.abs(cells[o + 2]! - cells[o]!) > 2 * SAME * cells[o]! : Math.min(w4[0]!, w4[1]!, w4[2]!, w4[3]!) > 1 / NEAR) return 0;
  let rays = 0;
  // The wall: its number where the look goes through is `w`, a step across changes it by `wx` (in the net it is as far off at any height, a floor isn't).
  let [w, wx, at] = [0, 0, 0];
  const wall = (m: number): number => w + wx * (m - at);
  const gone = (m: number, up: number): boolean => {
    const met = shoot(f, net, cast, x + m, y + up);
    rays++;
    return met !== null && met < wall(m) * (1 - SAME / 2);
  };
  for (const [p, q] of LOOKS) {
    at = (p + q) / 2;
    // (At half its height, or higher up where a wall stands behind a sill or a floor.)
    let up = 0;
    let i = 0;
    for (const high of HEIGHTS) {
      if (one) [w, wx] = [cells[o]! * (1 - at) + cells[o + 1]! * at, cells[o + 1]! - cells[o]!];
      else {
        i = seenThere(cells, o, at, high);
        w = surfaceAt(cells, o, i, at, high);
        if (Math.abs(cells[o + (i < 2 ? 6 + i * 4 : 11)]!) > 2 * SAME * w) continue;
        wx = cells[o + (i < 2 ? 5 + i * 4 : 7)]!;
      }
      if (metres(wall(p), wall(q), net.turn * (q - p)) < WIDE) continue;
      up = high;
      break;
    }
    if (!up || !gone(at, up)) continue;
    g[to] = i + 1;
    for (const side of [0, 1]) {
      let [shut, open] = [side, at];
      for (let n = 0; n < HALVE - 1; n++) {
        const m = (shut + open) / 2;
        if (gone(m, up)) open = m;
        else shut = m;
      }
      g[to + 1 + side] = shut;
    }
    const mid = (g[to + 1]! + g[to + 2]!) / 2;
    for (const end of [1, 0]) {
      let [shut, open] = [end, up];
      const none = gone(mid, end);
      for (let n = 0; !none && n < HALVE - 1; n++) {
        const m = (shut + open) / 2;
        if (gone(mid, m)) open = m;
        else shut = m;
      }
      g[to + 4 - end] = none ? (end ? FAR : -FAR) : (net.rise + (y + shut - MID) * net.climb) / wall(mid);
    }
    break;
  }
  return rays;
}
/** No head or foot in this square (m). */
const FAR = 1e6;

/** The third surface, in what the others leave free. */
function third(out: Float32Array, o: number, c: number): void {
  out[o + 3] = level(c, 0);
  out[o + 7] = across(c);
  out[o + 11] = y4[c]!;
}

/** How bright the beam is `r` of the way from its middle to its edge: a bright middle in a wide soft round. */
export const beamAcross = (r: number): number => (r >= 1 ? 0 : RAIL.across.core * Math.exp(-r * r * RAIL.across.tight) + RAIL.across.spill * (1 - smooth(RAIL.across.from, 1, r)));
/** How bright it is `z` metres on: held back right at the gun, weaker with distance, out at its reach. */
export const beamAlong = (z: number): number => {
  const w = Math.max(0, 1 - (z / RAIL.reach) ** 4);
  return (smooth(0.15, 0.7, z) * w * w) / (1 + (z / RAIL.fade) ** 2);
};

/**
 * How much of the beam's light gets to `p` (0 to 1): what the lamps' shader works out for each pixel (railLight.ts).
 * `cells`: castGrid's. `beyond`: 1 where `p` is seen from beyond it, looking towards the light (FAR_SLACK).
 */
export function seenAt(f: BeamFrame, cells: Float32Array, p: V3, at = 0, beyond = 0): number {
  const n = N;
  const x = p.x - f.o.x;
  const y = p.y - f.o.y;
  const z = p.z - f.o.z;
  const depth = x * f.d.x + y * f.d.y + z * f.d.z;
  if (depth < 0.05) return 0;
  const gx = (x * f.r.x + y * f.r.y + z * f.r.z) / (depth * RAIL_TAN);
  const gy = (x * f.u.x + y * f.u.y + z * f.u.z) / (depth * RAIL_TAN);
  if (gx * gx + gy * gy >= 1) return 0;
  const [yaw, rise, turn, climb] = cells.subarray(at + RAIL_CELLS * RAIL_TEXELS * 4) as unknown as [number, number, number, number];
  const flat = Math.hypot(x, z);
  const here = 1 / (yaw === GUN ? depth : flat);
  const inNet = (v: number): number => Math.min(n - 1.001, Math.max(0, v + MID));
  const cx = inNet((yaw === GUN ? gx : Math.atan2(x * Math.cos(yaw) - z * Math.sin(yaw), x * Math.sin(yaw) + z * Math.cos(yaw))) / turn);
  const cy = inNet((yaw === GUN ? gy : y / flat - rise) / climb);
  const ix = Math.floor(cx);
  const iy = Math.floor(cy);
  const fx = cx - ix;
  const fy = cy - iy;
  const k = at + (iy * n + ix) * RAIL_TEXELS * 4;
  const by = (i: number): number => cells[k + i]!;
  if (by(0) >= 0) return behind(by(0) * (1 - fx) * (1 - fy) + by(1) * fx * (1 - fy) + by(2) * (1 - fx) * fy + by(3) * fx * fy, here, beyond);
  const mark = by(0);
  if (mark === CORNERS) {
    const w = [by(4), by(1), by(2), by(3)];
    const m = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    const slack = EDGE_SLACK[0] + (EDGE_SLACK[1] - EDGE_SLACK[0]) * beyond;
    return w.reduce((s, v, i) => s + (here >= v * slack ? m[i]! : 0), 0);
  }
  let one = by(4) + by(5) * fx + by(6) * fy;
  let two = by(8) + by(9) * fx + by(10) * fy;
  const more = by(3) + by(7) * fx + by(11) * fy;
  if (mark === NEARER) return behind(Math.max(one, two, more), here, beyond);
  if (mark === FURTHER) return behind(Math.min(one, two, more), here, beyond);
  if (mark === EDGE - 1) one = Math.max(one, more);
  if (mark === EDGE - 2) one = Math.min(one, more);
  if (mark === EDGE - 3) two = Math.max(two, more);
  if (mark === EDGE - 4) two = Math.min(two, more);
  const s = smooth(-SOFT, SOFT, onFirst(by(1), by(2), fx, fy));
  return s * behind(one, here, beyond) + (1 - s) * behind(two, here, beyond);
}

/** Whether something at 1 / depth `here` is what the rays met there (`w`) or in front of it (1), or behind it (0). */
function behind(w: number, here: number, beyond: number): number {
  const whole = Math.max(1e-4, w);
  const full = SLACK[0] + SLACK[1] * whole;
  const slack = full + (Math.max(FAR_SLACK[0], FAR_SLACK[1] * full) - full) * beyond;
  return smooth(whole * (1 - 2 * slack), whole * (1 - slack), here);
}

/**
 * How far behind what the rays met still counts as it (a prop is drawn a little smaller than the box the match has for
 * it): a part of the depth, and a part of a metre; each ray for itself, a seventh. Seen from beyond it, looking towards
 * the light, much less (at least, and what part of that): what shows there is a thing's far side, and through the hair's
 * breadth between a shut door's two wings the inside of them, which would be a line of light in a dark room.
 */
export const SLACK = [0.015, 0.08] as const;
export const FAR_SLACK = [0.012, 0.4] as const;
export const EDGE_SLACK = [0.86, 0.95] as const;

/** Points the sheet has room for. */
export const SHEET_POINTS = (N - 1) * (N - 1) * 14;
/** A flat outline in a square: x, y, x, y … (`count` corners). */
interface Outline {
  at: Float32Array;
  count: number;
}
const outline = (): Outline => ({ at: new Float32Array(24), count: 0 });
const shapes = Array.from({ length: 7 }, outline);
const pts = Array.from({ length: 12 }, (): V3 => ({ x: 0, y: 0, z: 0 }));

/** `from` where `a x + b y + d` is above nought, into `to`. */
function clip(from: Outline, a: number, b: number, d: number, to: Outline): Outline {
  let n = 0;
  for (let i = 0; i < from.count && n < 11; i++) {
    const j = (i + 1) % from.count;
    const [x0, y0, x1, y1] = [from.at[i * 2]!, from.at[i * 2 + 1]!, from.at[j * 2]!, from.at[j * 2 + 1]!];
    const d0 = a * x0 + b * y0 + d;
    const d1 = a * x1 + b * y1 + d;
    if (d0 >= 0) {
      to.at[n * 2] = x0;
      to.at[n++ * 2 + 1] = y0;
    }
    if (d0 >= 0 !== d1 >= 0) {
      const t = d0 / (d0 - d1);
      to.at[n * 2] = x0 + (x1 - x0) * t;
      to.at[n++ * 2 + 1] = y0 + (y1 - y0) * t;
    }
  }
  to.count = n;
  return to;
}
function rect(x0: number, y0: number, x1: number, y1: number, to: Outline): Outline {
  to.count = x1 - x0 < 1e-3 || y1 - y0 < 1e-3 ? 0 : 4;
  to.at.set([x0, y0, x1, y0, x1, y1, x0, y1]);
  return to;
}

/** How far (m) its pieces lie before what they lie on. */
const LIFT = 0.015;
/** Times a beam's sheet is drawn: one draw can at most double what is there. */
export const SHEET_TIMES = 3;
/** A wall's shader adds its lights up as screen colours and makes light of the sum at the end: to this power. */
const WALL = 2.2;
/** Light twice as strong comes out on the screen this many times twice as bright, in the dark parts of the picture. */
const SCREEN = 0.77;
/**
 * What the sheet adds each time (of what is there) where `lit` of the light falls and at its full strength outshines what is
 * there `strong` times. `linear`: drawn before the picture is made for the screen (High), else after (Low and Medium; no more
 * than the same again can be added at a time there).
 */
export const sheetShade = (lit: number, strong: number, linear = false): number => (linear ? (1 + strong * lit) ** (WALL / SHEET_TIMES) - 1 : Math.min(1, (1 + strong * lit) ** ((WALL * SCREEN) / SHEET_TIMES) - 1));

/**
 * What a beam falls on as flat pieces, for the sheet (Low without lamps): each square's surface or, at an edge, the two on
 * either side of it up to the line between them. Writes points, their colour (how bright: across, along and by the
 * surface's own angle, times `level`, `strong` times what is there: sheetShade) and triangles. Returns the indices used; those after them are left as they were.
 * `grid`: what the rays met (castGrid's), so that pieces that share a ray share that corner to the hair: a gap or an overlap
 * is a line of dots. By the same rays a piece is known to lie on furniture (RAIL.prop). `under`: the beams laid before it
 * in this frame, and how strong: where they shine it adds as much less, or two would multiply each other.
 */
export function sheetOf(f: BeamFrame, cells: Float32Array, at: number, level: number, strong: number, pos: Float32Array, col: Float32Array, index: Uint16Array, grid: Float32Array, linear = false, under: readonly Laid[] = []): number {
  const [yaw, rise, turn, climb] = cells.subarray(at + RAIL_CELLS * RAIL_TEXELS * 4) as unknown as [number, number, number, number];
  let p = 0;
  let c = 0;
  /** The part of a square inside `o`, on the surface `w0 + wx x + wy y + wxy x y`; `props`: far above nought for furniture, far below for a wall (else its rays say). */
  const piece = (o: Outline, x: number, y: number, w0: number, wx: number, wy: number, wxy = 0, props = 0): void => {
    const count = o.count;
    if (count < 3 || p + count > SHEET_POINTS) return;
    let any = false;
    for (let i = 0; i < count; i++) {
      const fx = o.at[i * 2]!;
      const fy = o.at[i * 2 + 1]!;
      let w = Math.max(1e-4, w0 + wx * fx + wy * fy + wxy * fx * fy);
      if ((fx === 0 || fx === 1) && (fy === 0 || fy === 1)) {
        const ray = grid[(y + fy) * N + x + fx]!;
        if (Math.abs(ray - w) < 0.01 * w) {
          w = ray;
          props += grid[RAIL_CELLS + (y + fy) * N + x + fx] ? 1 : -1;
        }
      }
      const away = 1 / w;
      const a = yaw === GUN ? (x + fx - MID) * turn * RAIL_TAN : yaw + (x + fx - MID) * turn;
      const b = yaw === GUN ? (y + fy - MID) * climb * RAIL_TAN : rise + (y + fy - MID) * climb;
      const q = pts[i]!;
      q.x = (yaw === GUN ? f.d.x + a * f.r.x + b * f.u.x : Math.sin(a)) * away;
      q.y = (yaw === GUN ? f.d.y + a * f.r.y + b * f.u.y : b) * away;
      q.z = (yaw === GUN ? f.d.z + a * f.r.z + b * f.u.z : Math.cos(a)) * away;
    }
    // (Which way it faces, by its whole outline: two of its corners may lie on each other.)
    const n = { x: 0, y: 0, z: 0 };
    const a0 = pts[0]!;
    for (let i = 2; i < count; i++) {
      const [q, r] = [pts[i - 1]!, pts[i]!];
      n.x += (q.y - a0.y) * (r.z - a0.z) - (q.z - a0.z) * (r.y - a0.y);
      n.y += (q.z - a0.z) * (r.x - a0.x) - (q.x - a0.x) * (r.z - a0.z);
      n.z += (q.x - a0.x) * (r.y - a0.y) - (q.y - a0.y) * (r.x - a0.x);
    }
    const nl = Math.hypot(n.x, n.y, n.z);
    if (nl < 1e-9) return;
    const by = props > 0 ? strong * RAIL.prop : strong;
    for (let i = 0; i < count; i++) {
      const q = pts[i]!;
      const z = q.x * f.d.x + q.y * f.d.y + q.z * f.d.z;
      const l = Math.hypot(q.x, q.y, q.z);
      const facing = Math.abs(n.x * q.x + n.y * q.y + n.z * q.z) / (nl * l);
      // (A little this side of the surface: behind it by a hair it would be a hole in the light. No more than it takes, or
      // from beside an opening's edge a line of light would stand out into it.)
      const near = 1 - Math.min(0.01, LIFT / (Math.max(0.05, facing) * l));
      const r = z > 0.05 ? Math.sqrt(Math.max(0, l * l - z * z)) / (z * RAIL_TAN) : 1;
      const bright = z >= RAIL.reach ? 0 : level * facing * beamAcross(r) * beamAlong(z);
      let there = 1;
      if (bright > 0)
        for (const o of under) {
          const at = { x: f.o.x + q.x * near, y: f.o.y + q.y * near, z: f.o.z + q.z * near };
          const [x, y, z] = [at.x - o.f.o.x, at.y - o.f.o.y, at.z - o.f.o.z];
          there += (o.strong * (by / strong) * beamAt(o.f, cells, at, o.at) * Math.abs(n.x * x + n.y * y + n.z * z)) / (nl * Math.hypot(x, y, z));
        }
      const lit = sheetShade(bright, by / there, linear);
      if (lit > 0) any = true;
      pos[(p + i) * 3] = f.o.x + q.x * near;
      pos[(p + i) * 3 + 1] = f.o.y + q.y * near;
      pos[(p + i) * 3 + 2] = f.o.z + q.z * near;
      col[(p + i) * 4] = col[(p + i) * 4 + 1] = col[(p + i) * 4 + 2] = lit;
    }
    if (!any) return;
    // (Turned to the gun: from behind it isn't drawn, or it would show at the edge of an opening as a line of light.)
    const turned = n.x * a0.x + n.y * a0.y + n.z * a0.z < 0 ? 1 : 0;
    for (let i = 2; i < count; i++) {
      index[c++] = p;
      index[c++] = p + i - 1 + turned;
      index[c++] = p + i - turned;
    }
    p += count;
  };
  for (let y = 0; y < N - 1; y++)
    for (let x = 0; x < N - 1; x++) {
      const k = at + (y * N + x) * RAIL_TEXELS * 4;
      const by = (i: number): number => cells[k + i]!;
      const [whole, one, two, three] = [rect(0, 0, 1, 1, shapes[0]!), shapes[1]!, shapes[2]!, shapes[3]!];
      const h = HOLE + (y * N + x) * 5;
      /** The part inside `o` of the square's surface `i`, round the hole in it if it has one. */
      const lay = (o: Outline, i: number, w0: number, wx: number, wy: number, wxy = 0): void => {
        // (One thing all over it: its four rays say. Else none of the surface's own may be left in the piece.)
        const props = by(0) >= 0 ? 0 : (grid[KINDS + y * N + x]! >> i) & 1 ? 9 : -9;
        if (grid[h] !== i + 1) return piece(o, x, y, w0, wx, wy, wxy, props);
        const [a, b, c] = [shapes[4]!, shapes[5]!, shapes[6]!];
        const [from, to, head, foot] = [grid[h + 1]!, grid[h + 2]!, grid[h + 3]!, grid[h + 4]!];
        piece(clip(o, -1, 0, from, a), x, y, w0, wx, wy, wxy, props);
        piece(clip(o, 1, 0, -to, a), x, y, w0, wx, wy, wxy, props);
        clip(clip(o, 1, 0, -from, a), -1, 0, to, b);
        // (Something `m` metres over the gun is seen on the wall's number times that many rises up.)
        const row = rise + (y - MID) * climb;
        if (head < FAR) piece(clip(b, (-head * wx) / climb, 1, (row - head * w0) / climb, c), x, y, w0, wx, wy, wxy, props);
        if (foot > -FAR) piece(clip(b, (foot * wx) / climb, -1, (foot * w0 - row) / climb, c), x, y, w0, wx, wy, wxy, props);
      };
      if (by(0) >= 0) {
        lay(whole, 0, by(0), by(1) - by(0), by(2) - by(0), by(0) - by(1) - by(2) + by(3));
        continue;
      }
      const mark = by(0);
      // More than one edge in a square: each ray's surface over its own quarter.
      if (mark === CORNERS) {
        for (let q = 0; q < 4; q++) {
          const [ex, ey] = [q & 1, q >> 1];
          const w = by(q ? q : 4);
          const rx = by(q === 3 ? 11 : 5 + q * 2);
          // (Its run up isn't kept for the last one: that of the ray beside it that met what is most like it.)
          const ry = by(q < 3 ? 6 + q * 2 : Math.abs(by(1) - by(3)) < Math.abs(by(2) - by(3)) ? 8 : 10);
          piece(rect(ex / 2, ey / 2, (ex + 1) / 2, (ey + 1) / 2, one), x, y, w - rx * ex - ry * ey, rx, ry);
        }
        continue;
      }
      // The three surfaces: where their three numbers are.
      const at3 = [[4, 5, 6], [8, 9, 10], [3, 7, 11]] as const;
      /** `o` where surface `i` is seen beside surface `j`: the nearer (`way` 1) or the further of them (-1). */
      const over = (o: Outline, i: number, j: number, way: 1 | -1, to: Outline): Outline => {
        const [p, q] = [at3[i]!, at3[j]!];
        return clip(o, (by(p[1]) - by(q[1])) * way, (by(p[2]) - by(q[2])) * way, (by(p[0]) - by(q[0])) * way, to);
      };
      const on = (o: Outline, i: number): void => lay(o, i, by(at3[i]![0]), by(at3[i]![1]), by(at3[i]![2]));
      if (mark === NEARER || mark === FURTHER) {
        const way = mark === NEARER ? 1 : -1;
        const only = at3[1].every((n, i) => by(n) === by(at3[2][i]!));
        for (const [i, j, l] of only ? [[0, 1, 1], [1, 0, 0]] : [[0, 1, 2], [1, 0, 2], [2, 0, 1]]) on(over(over(whole, i!, j!, way, one), i!, l!, way, two), i!);
        continue;
      }
      /** One side of the edge (surface `i`), and the third one where it meets that. */
      const side = (o: Outline, i: 0 | 1): void => {
        const way = mark === EDGE - 1 - i * 2 ? 1 : mark === EDGE - 2 - i * 2 ? -1 : 0;
        if (!way) return on(o, i);
        on(over(o, i, 2, way, three), i);
        on(over(o, 2, i, way, three), 2);
      };
      /** The edge's two numbers for side `i`, whose surface may begin further on (castGrid). */
      const l = LATER + (y * N + x) * 3;
      const place = (i: 0 | 1, n: 1 | 2): number => (grid[l] === i + 1 ? grid[l + n]! : by(n));
      /** What stands between the edge and where the far side begins (`strip`), the part of it inside `o`. */
      const between = (o: Outline, n: 0 | 1): void => {
        const at = STRIP + (y * N + x) * 8 + n * 4;
        if (grid[at]) piece(o, x, y, grid[at]!, grid[at + 1]!, grid[at + 2]!, 0, grid[at + 3]);
      };
      const late = grid[l];
      if (Math.abs(by(2)) < ROUND) {
        for (const i of [0, 1] as const) {
          const way = i ? -1 : 1;
          side(clip(whole, Math.cos(place(i, 1)) * way, Math.sin(place(i, 1)) * way, place(i, 2) * way, one), i);
        }
        if (!late) continue;
        const way = late === 1 ? 1 : -1;
        const [a, b] = [grid[l + 1]!, grid[l + 2]!];
        const gap = clip(clip(whole, Math.cos(by(1)) * way, Math.sin(by(1)) * way, by(2) * way, one), -Math.cos(a) * way, -Math.sin(a) * way, -b * way, two);
        // (Each of its ends has its own: to the middle.)
        const s = STRIP + (y * N + x) * 8;
        const up = Math.abs(Math.cos(by(1))) >= Math.abs(Math.sin(by(1)));
        if (!grid[s] || !grid[s + 4]) between(gap, grid[s] ? 0 : 1);
        else for (const n of [0, 1] as const) between(clip(gap, up ? 0 : n * 2 - 1, up ? n * 2 - 1 : 0, 0.5 - n, one), n);
        continue;
      }
      // One corner by itself: its rectangle, and the rest in two.
      const right = by(1) > 0;
      const top = by(2) > 0;
      const alone = !right && !top ? 0 : 1;
      const from = (i: 0 | 1): [number, number] => [Math.min(1, Math.max(0, Math.abs(place(i, 1)) - 2)), Math.min(1, Math.max(0, Math.abs(place(i, 2)) / ROUND - 2))];
      const [cx, cy] = from(alone);
      side(rect(right ? cx : 0, top ? cy : 0, right ? 1 : cx, top ? 1 : cy, one), alone);
      const [sx, sy] = from(alone ? 0 : 1);
      if (late) {
        // (Beside the opening, up or down to the square's end, and over or under it from there on.)
        const oy = top ? Math.min(cy, sy) : Math.max(cy, sy);
        const ix = right ? Math.max(cx, sx) : Math.min(cx, sx);
        between(rect(Math.min(cx, sx), top ? oy : 0, Math.max(cx, sx), top ? 1 : oy, one), 0);
        between(rect(right ? ix : 0, Math.min(cy, sy), right ? 1 : ix, Math.max(cy, sy), one), 1);
      }
      if (mark === EDGE && sx > 1e-3 && sx < 1 - 1e-3 && sy > 1e-3 && sy < 1 - 1e-3) {
        // (In one piece from the corner inwards: its points are its neighbours'.)
        const [u, v] = [right ? 1 : 0, top ? 1 : 0];
        two.at.set([sx, sy, sx, v, 1 - u, v, 1 - u, 1 - v, u, 1 - v, u, sy]);
        two.count = 6;
        on(two, alone ? 0 : 1);
        continue;
      }
      side(rect(0, top ? 0 : sy, 1, top ? sy : 1, one), alone ? 0 : 1);
      side(rect(right ? 0 : sx, top ? sy : 0, right ? sx : 1, top ? 1 : sy, one), alone ? 0 : 1);
    }
  return c;
}

/** A beam as laid in flat pieces: its record from `at` on, and how many times over it outshines what is there. */
export interface Laid {
  f: BeamFrame;
  at: number;
  strong: number;
}
/** The light at `p` before the surface's own angle: seen, across and along. */
export function beamAt(f: BeamFrame, cells: Float32Array, p: V3, at = 0): number {
  const x = p.x - f.o.x;
  const y = p.y - f.o.y;
  const z = p.z - f.o.z;
  const depth = x * f.d.x + y * f.d.y + z * f.d.z;
  if (depth < 0.05) return 0;
  const gx = (x * f.r.x + y * f.r.y + z * f.r.z) / (depth * RAIL_TAN);
  const gy = (x * f.u.x + y * f.u.y + z * f.u.z) / (depth * RAIL_TAN);
  return seenAt(f, cells, p, at) * beamAcross(Math.hypot(gx, gy)) * beamAlong(depth);
}

/** A gun's light that asks for a place this frame. */
export interface RailAsk {
  key: unknown;
  /** A player's on this page. */
  own: boolean;
  /** How far from the nearest player on this page (m). */
  distance: number;
}

/** A place: whose light it is, whether it is coming up or going out, and how far it has come up (0 to 1). */
export interface RailPlace {
  key: unknown;
  on: boolean;
  level: number;
}

/**
 * Which guns' lights get the page's few places: its own players' first, then the nearest. One that has a place keeps it
 * until another is clearly nearer, and a place changes hands only once its old light has gone out, so no light jumps.
 * Off is off at once. But however often lights are switched, put away or swapped, all of a page's together come on at most
 * once in `hold` seconds (what is asked for meanwhile waits for the next time, all of it at once): a switch pressed as fast
 * as one can doesn't flash.
 */
export class RailPlaces {
  readonly places: RailPlace[] = [];
  /** How long ago one last came on (s). */
  private since = Infinity;

  update(asks: readonly RailAsk[], count: number, dt: number, ease = RAIL.ease, hold = RAIL.hold): void {
    while (this.places.length < count) this.places.push({ key: null, on: false, level: 0 });
    const held = new Set(this.places.map((p) => p.key));
    const near = (a: RailAsk) => (a.own ? -1000 : 0) + a.distance * (held.has(a.key) ? 0.8 : 1);
    const wanted = asks.filter((a) => a.own || a.distance <= RAIL.range).sort((a, b) => near(a) - near(b)).slice(0, count);
    const want = new Set(wanted.map((a) => a.key));
    this.since += dt;
    const may = this.since >= hold;
    let came = false;
    this.places.forEach((p, i) => {
      const on = p.key !== null && want.has(p.key) && i < count;
      if (p.on !== on && (!on || may)) {
        p.on = on;
        came ||= on;
      }
      p.level = p.on ? Math.min(1, p.level + dt / ease) : Math.max(0, p.level - dt / ease);
      if (!p.on && p.level === 0) p.key = null;
    });
    if (may)
      for (const a of wanted) {
        if (this.places.some((p) => p.key === a.key)) continue;
        const free = this.places.find((p, i) => p.key === null && i < count);
        if (!free) continue;
        free.key = a.key;
        free.on = came = true;
      }
    if (came) this.since = 0;
  }
}

const apart = (a: V3, b: V3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** When a light (its way, or its carrier's steps from side to side) or the view of somebody who looks has turned back on itself lately. */
export class RailTurns {
  /** The last few times (s). */
  readonly times: number[] = [];
  /** Where it is now, where it turned back last, and the furthest it has been from there. */
  private readonly from: V3 = { x: 0, y: 0, z: 0 };
  private readonly far: V3 = { x: 0, y: 0, z: 0 };
  private begun = false;

  /** Its way now (as a point one metre out), at `now` seconds. */
  look(at: V3, now: number): void {
    const { from, far, times } = this;
    if (!this.begun) {
      this.begun = true;
      Object.assign(from, at);
      Object.assign(far, at);
    }
    const gone = apart(far, from);
    if (apart(at, from) >= gone) Object.assign(far, at);
    else if (gone >= RAIL.sway.turn && apart(at, far) >= RAIL.sway.turn) {
      Object.assign(from, far);
      Object.assign(far, at);
      times.push(now);
      if (times.length > 3) times.shift();
    }
  }

  /** How often in the last `within` seconds. */
  lately(now: number): number {
    return this.times.reduce((n, t) => n + (now - t < RAIL.sway.within ? 1 : 0), 0);
  }
}

/** Whether a light is shaken, and how much of its strength it keeps meanwhile (RAIL.sway). */
export class RailSway {
  /** 1 steady, `floor` shaken. */
  gain = 1;
  shaken = false;
  readonly turns = new RailTurns();
  private held = -Infinity;
  /** When it last moved as fast as `sweep`. */
  private swept = -Infinity;
  private begun = false;
  private readonly at: V3 = { x: 0, y: 0, z: 0 };

  /** One frame of `f`, `now` in seconds. `views`: of those who look; `many`: how many lights are shaken now, which share what is left; `free`: it may be shaken as it likes. */
  step(f: BeamFrame, now: number, dt: number, views: readonly RailTurns[] = [], many = 1, free = false): number {
    const { sway } = RAIL;
    // (A step aside of 30 cm moves the light on a wall 3 m off as a tenth of a radian does.)
    const [x, y, z] = [f.d.x + f.o.x / 3, f.d.y + f.o.y / 3, f.d.z + f.o.z / 3];
    if (this.begun && Math.hypot(x - this.at.x, y - this.at.y, z - this.at.z) > sway.sweep * dt) this.swept = now;
    this.begun = true;
    Object.assign(this.at, { x, y, z });
    this.turns.look(this.at, now);
    // (A light that is swung stands still for a moment at each end: it sweeps there too.)
    if (this.turns.lately(now) > 1 || (now - this.swept < sway.within && views.some((v) => v.lately(now) > 1))) this.held = now;
    this.shaken = now - this.held < sway.rest;
    const all = 1 - sway.floor;
    this.gain = this.shaken && !free ? Math.max(sway.floor / Math.max(1, many), this.gain - (all * dt) / sway.down) : Math.min(1, this.gain + (all * dt) / sway.up);
    return this.gain;
  }
}

/** How strong a beam is that falls on something `distance` metres off in its middle: it turns itself down at a wall. */
export function nearGain(distance: number, calm: boolean): number {
  const dim = calm ? RAIL.calm.near : RAIL.near.dim;
  return dim + (1 - dim) * smooth(RAIL.near.from, RAIL.near.to, distance);
}
