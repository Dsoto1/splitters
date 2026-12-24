import type { GraphicsQuality } from './graphicsSettings.ts';

/**
 * RAIL-LIGHT, a prototype (owner, 2026-12-24: an isolated visual prototype; nothing lands before they have seen it): what
 * a weapon's Rail Light lights, and what stops it, apart from Babylon (game/railLight.ts draws it).
 *
 * A light without a shadow map shines through walls. So each frame a coarse net of rays goes out from the gun over the
 * beam, against what blocks sight (walls, closed doors, floors, furniture; not glass or bars), and what each ray meets is
 * kept as 1 / how far out it is: across a flat wall that runs in a straight line, so four neighbours give the wall's own
 * distance at any point between them. Where two neighbours meet different things a few more rays find where between them
 * the edge lies: the square keeps the two surfaces and the line between them, so a doorway's light has straight sides. The
 * net's directions stay where they are in the world and only its part round the beam moves on, so turning the gun moves no
 * shadow. The lamps' shader reads it from the lamps' own table (no texture, no draw and no shadow pass more), and `seenAt`
 * is the same sum in TypeScript for the tests.
 */
const LOOK = {
  /** Beams that light the world at once, by graphics tier; the page's own come first. */
  pool: { low: 2, medium: 2, high: 4 } as Record<GraphicsQuality, number>,
  /** Beams whose rays go out anew in one frame (each about 200 to 260 rays): with more lit they take turns. */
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
   * The phones' sheet: how strong the light is beside what is there already, at night and in full sun, under a roof and in
   * the open (fitted so that the same walls come up as bright on the screen as in High's real light).
   */
  strong: { roof: [47, 3.5], open: [22, 1.5] } as { roof: [number, number]; open: [number, number] },
  /** Seconds for a beam to come up or go out when it gets or loses its place. */
  ease: 0.25,
  /** Reduce flashing: how bright, and how slowly it follows the gun and the wall it falls on. */
  calm: { gain: 0.6, turn: 0.14, near: 0.35 },
  /** How fast the light follows somebody else's gun (s), and its own on your screen. */
  turn: 0.05,
  /** Facing a wall this near it turns itself down to `dim`; from `far` on it is at full strength (m). */
  near: { from: 1, to: 8, dim: 0.4 },
};
/** The prototype's numbers; `?railtune={"intensity":3}` tries others without a build. */
export const RAIL = (() => {
  try {
    const q = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get('railtune');
    return q ? { ...LOOK, ...(JSON.parse(q) as Partial<typeof LOOK>) } : LOOK;
  } catch {
    return LOOK;
  }
})();

export const RAIL_TAN = Math.tan(RAIL.half);
const N = RAIL.grid;
export const RAIL_CELLS = N * N;
/** Texels a square of the grid takes, four numbers each: a pixel reads one, at an edge both. */
export const RAIL_TEXELS = 2;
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

/** How far a ray from `o` along `d` (unit) gets, or null within `max`. */
export type RailCast = (o: V3, d: V3, max: number) => number | null;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** What a ray that meets nothing counts as: a little beyond the light's reach. */
const NONE = 1 / (RAIL.reach * 1.5);
/** Halvings that find an edge between two rays. */
const HALVE = 5;
/** Half the width of a shadow's soft edge, in squares of the grid. */
export const SOFT = 0.12;
/**
 * Things (and gaps) narrower than this part of a square throw no shadow (let no light through), and all of it from 1 on:
 * rays that far apart miss a thin post one moment and meet it the next, and its shadow would come and go as the gun turns.
 */
const THIN = 0.75;
/** No edge between a ray and the next. (An edge lies 0 to 1 of the way, a vanishing one a little outside.) */
const NO = -9;
/** Marks in a square's last number: its edge goes round a corner; it has more than one edge (each ray for itself). */
export const ROUND = 1e4;
export const CORNERS = 1e9;

// Between a ray and the next one across (0) and up (1): where the edge lies, how large the step is, and
// how far a straight line between them stands off a crease (a floor and a wall meeting there). One beam at a time.
const pair = (): [Float32Array, Float32Array] => [new Float32Array(RAIL_CELLS), new Float32Array(RAIL_CELLS)];
const edges = pair();
const steps = pair();
const cuts = pair();
const way: V3 = { x: 0, y: 0, z: 0 };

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

/** What a ray meets that goes out at `x`, `y` in the net (in rays from its first): 1 / how far out that is. `only`: null for one outside the round beam. */
function shoot(f: BeamFrame, net: RailNet, cast: RailCast, x: number, y: number, only = false): number | null {
  const a = net.yaw === GUN ? (x - MID) * net.turn * RAIL_TAN : net.yaw + (x - MID) * net.turn;
  const b = net.yaw === GUN ? (y - MID) * net.climb * RAIL_TAN : net.rise + (y - MID) * net.climb;
  const len = net.yaw === GUN ? Math.sqrt(1 + a * a + b * b) : Math.sqrt(1 + b * b);
  way.x = net.yaw === GUN ? (f.d.x + a * f.r.x + b * f.u.x) / len : Math.sin(a) / len;
  way.y = net.yaw === GUN ? (f.d.y + a * f.r.y + b * f.u.y) / len : b / len;
  way.z = net.yaw === GUN ? (f.d.z + a * f.r.z + b * f.u.z) / len : Math.cos(a) / len;
  if (only && way.x * f.d.x + way.y * f.d.y + way.z * f.d.z < RIM) return null;
  const hit = cast(f.o, way, RAIL.reach * len);
  return hit === null ? NONE : len / Math.max(0.02, hit);
}
/** The least a ray looks along the beam: a square and a bit outside its edge. */
const RIM = 1 / Math.hypot(1, RAIL_TAN * (1 + 2 / N));

/**
 * A beam's rays, and the grid as the shader reads it from `cells` on: two texels a square between four rays, then its net.
 * Returns the rays cast. `grid`: what the rays met (1 / how far out), a number each. `exact`: the surfaces as they are
 * (the sheet), not taken down at a crease (the shader's).
 */
export function castGrid(f: BeamFrame, cast: RailCast, grid: Float32Array, cells: Float32Array, at = 0, exact = false): number {
  const net = netFor(f);
  let rays = 0;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const w = shoot(f, net, cast, x, y, true);
      grid[y * N + x] = w ?? -1;
      if (w !== null) rays++;
    }
  // Outside the round beam no ray goes out: as if what is beside it ran on there.
  for (let y = 0; y < N; y++)
    for (let i = N / 2; i < N; i++)
      for (const [x, in1, in2] of [[i, i - 1, i - 2], [N - 1 - i, N - i, N + 1 - i]] as const) if (grid[y * N + x]! < 0) grid[y * N + x] = Math.max(1e-4, 2 * grid[y * N + in1]! - grid[y * N + in2]!);
  const most = rays + RAIL.edges;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = y * N + x;
      if (x < N - 1 && judge(grid, k, 1, x, 0) && rays < most) rays += find(f, net, cast, grid, k, 0);
      if (y < N - 1 && judge(grid, k, N, y, 1) && rays < most) rays += find(f, net, cast, grid, k, 1);
    }
  if (exact) for (const c of cuts) c.fill(0);
  thin(grid, 1, 0);
  thin(grid, N, 1);
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) rays += square(f, net, cast, grid, x, y, cells, at + (y * N + x) * RAIL_TEXELS * 4, exact);
  cells.set([net.yaw, net.rise, net.turn, net.climb], at + RAIL_CELLS * RAIL_TEXELS * 4);
  return rays;
}

/**
 * Whether ray `k` and the next one meet different things, judged by the rays on either side: 1 / depth runs straight on
 * across a flat thing; where two meet (a floor and a wall) its slope changes, and stays between the slopes on both sides;
 * at an edge it jumps.
 */
function judge(g: Float32Array, k: number, step: number, i: number, axis: 0 | 1): boolean {
  const b = g[k]!;
  const c = g[k + step]!;
  const j = c - b;
  // (No ray beyond the net's rim: level there.)
  const s1 = i > 0 ? b - g[k - step]! : 0;
  const s2 = i + 2 < N ? g[k + 2 * step]! - c : 0;
  const slack = 0.035 * Math.max(b, c) + 0.2 * Math.max(Math.abs(s1), Math.abs(s2));
  const is = j < Math.min(s1, s2) - slack || j > Math.max(s1, s2) + slack;
  // Where between them the slope changes from the one side's to the other's, and how far the straight line stands off it there.
  const t = Math.abs(s1 - s2) < 1e-9 ? 0 : Math.min(1, Math.max(0, (j - s2) / (s1 - s2)));
  edges[axis][k] = is ? 0.5 : NO;
  steps[axis][k] = Math.abs(j);
  cuts[axis][k] = is ? 0 : Math.abs(s1 - s2) * t * (1 - t);
  return is;
}

/** Where between ray `k` and the next one the edge lies: halved a few times, each ray going with the one it is more like. */
function find(f: BeamFrame, net: RailNet, cast: RailCast, g: Float32Array, k: number, axis: 0 | 1): number {
  const x = k % N;
  const y = Math.floor(k / N);
  const next = g[k + (axis ? N : 1)]!;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < HALVE; i++) {
    const m = (lo + hi) / 2;
    // (Out beyond the beam's rim nobody sees where it is.)
    const w = shoot(f, net, cast, x + (axis ? 0 : m), y + (axis ? m : 0), true);
    if (w === null) return i;
    if (Math.abs(w - g[k]!) < Math.abs(w - next)) lo = m;
    else hi = m;
  }
  edges[axis][k] = (lo + hi) / 2;
  return HALVE;
}

/** A thing or a gap only one ray wide: its two edges drawn together, the narrower the more, to nothing. */
function thin(g: Float32Array, step: number, axis: 0 | 1): void {
  const e = edges[axis];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = axis ? y : x;
      const k = y * N + x;
      if (i === 0 || i === N - 1 || e[k - step] === NO || e[k] === NO || g[k]! > g[k - step]! !== g[k]! > g[k + step]!) continue;
      const s = Math.min(1, Math.max(0, (1 - e[k - step]! + e[k]! - THIN) / (1 - THIN))) ** 3;
      e[k - step] = 1 + SOFT - (1 + SOFT - e[k - step]!) * s;
      e[k] = (e[k]! + SOFT) * s - SOFT;
    }
}

/** How a surface at ray `k` runs on: from the ray before it (`back`) or after it, if that one is on the same thing. */
function slope(g: Float32Array, axis: 0 | 1, k: number, i: number, back: boolean): number {
  const step = axis ? N : 1;
  if (back) return i > 0 && edges[axis][k - step] === NO ? g[k]! - g[k - step]! : 0;
  return i < N - 1 && edges[axis][k] === NO ? g[k + step]! - g[k]! : 0;
}

// A square's four sides: between its lower rays (0, 1), its upper ones (2, 3), its left ones (0, 2) and its right ones (1, 3).
const edge4 = new Float32Array(4);
const step4 = new Float32Array(4);
const less4 = new Float32Array(4);

/**
 * One square between four rays, into its two texels. Without an edge: the four rays' numbers, taken down by as much as a
 * straight line between two rays can cut a crease off (or a dark line ran along it); the second texel is not read. With
 * one: the first ray's surface (its number there, negative as the mark of an edge, and how it runs across and up), the
 * other side's surface the same way, and the edge between them: a line (its angle, and how far on this side of it the first
 * ray is) or a corner standing by itself (ROUND). Returns the rays it cast to tell those two apart.
 */
function square(f: BeamFrame, net: RailNet, cast: RailCast, g: Float32Array, x: number, y: number, out: Float32Array, o: number, exact: boolean): number {
  const k = y * N + x;
  const w0 = g[k]!;
  const w1 = g[k + 1]!;
  const w2 = g[k + N]!;
  const w3 = g[k + N + 1]!;
  let count = 0;
  let least = -1;
  for (let i = 0; i < 4; i++) {
    const axis = i < 2 ? 0 : 1;
    const at = i === 1 ? k + N : i === 3 ? k + 1 : k;
    edge4[i] = edges[axis][at]!;
    step4[i] = steps[axis][at]!;
    less4[i] = cuts[axis][at]!;
    if (edge4[i] === NO) continue;
    count++;
    if (least < 0 || step4[i]! < step4[least]!) least = i;
  }
  // An edge that goes in and doesn't come out: a small step (a door frame's own depth) beside the real one is no edge.
  if (count % 2 === 1 && step4[least]! < 0.15 * Math.max(w0, w1, w2, w3)) {
    less4[least] = exact ? 0 : step4[least]!;
    edge4[least] = NO;
    count--;
  }
  if (count === 0) {
    const less = Math.max(less4[0]!, less4[1]!, less4[2]!, less4[3]!);
    out[o] = Math.max(1e-4, w0 - less);
    out[o + 1] = Math.max(1e-4, w1 - less);
    out[o + 2] = Math.max(1e-4, w2 - less);
    out[o + 3] = Math.max(1e-4, w3 - less);
    return 0;
  }
  if (count !== 2) {
    out[o] = -w0;
    out[o + 1] = w1;
    out[o + 2] = w2;
    out[o + 3] = w3;
    out[o + 7] = CORNERS;
    return 0;
  }
  const low = edge4[0] !== NO;
  const up = edge4[1] !== NO;
  const left = edge4[2] !== NO;
  // Which of the other three rays are on the first one's side.
  const s1 = !low;
  const s2 = !left;
  const s3 = up !== s2;
  // How each side's surface runs across the square: between its own rays here, or as it comes from the ray beside.
  const ax = s1 ? w1 - w0 : s2 && s3 ? w3 - w2 : slope(g, 0, k, x, true);
  const ay = s2 ? w2 - w0 : s1 && s3 ? w3 - w1 : slope(g, 1, k, y, true);
  out[o] = -Math.max(1e-4, w0 - Math.max(s1 ? less4[0]! : 0, s2 && s3 ? less4[1]! : 0, s2 ? less4[2]! : 0, s1 && s3 ? less4[3]! : 0));
  out[o + 1] = ax;
  out[o + 2] = ay;
  // (The other side's own ray: the one opposite where it has three.)
  const other = low ? (left ? 3 : 1) : up && !left ? 3 : 2;
  const ox = other & 1;
  const oy = other >> 1;
  const ko = k + ox + oy * N;
  const bx = !s2 && !s3 ? w3 - w2 : slope(g, 0, ko, x + ox, ox === 0);
  const by = !s1 && !s3 ? w3 - w1 : slope(g, 1, ko, y + oy, oy === 0);
  out[o + 4] = g[ko]! - bx * ox - by * oy - Math.max(!s2 && !s3 ? less4[1]! : 0, !s1 && !s3 ? less4[3]! : 0);
  out[o + 5] = bx;
  out[o + 6] = by;
  // Straight across, from the lower side to the upper or from the left to the right.
  if (low === up) {
    const from = low ? edge4[0]! : edge4[2]!;
    const lean = (low ? edge4[1]! : edge4[3]!) - from;
    const l = Math.hypot(1, lean);
    out[o + 3] = low ? Math.atan2(lean, -1) : Math.atan2(-1, lean);
    out[o + 7] = from / l;
    return 0;
  }
  // One ray by itself on its side of the edge: does that go round a corner there (a doorway's, a box's) or slant across?
  const ex = low === left ? (low ? 0 : 1) : low ? 1 : 0;
  const ey = low ? 0 : 1;
  const sx = low ? edge4[0]! : edge4[1]!;
  const sy = left ? edge4[2]! : edge4[3]!;
  const px = Math.abs(sx - ex);
  const py = Math.abs(sy - ey);
  let round = sx <= 0 || sx >= 1 || sy <= 0 || sy >= 1 || px * py < 0.02;
  let ray = 0;
  if (!round) {
    const tx = ex + (sx - ex) * 0.72;
    const ty = ey + (sy - ey) * 0.72;
    const w = shoot(f, net, cast, x + tx, y + ty)!;
    ray = 1;
    const first = Math.abs(w - (w0 + ax * tx + ay * ty)) < Math.abs(w - (g[ko]! + bx * (tx - ox) + by * (ty - oy)));
    round = first === (ex + ey === 0);
  }
  if (round) {
    out[o + 3] = (ex ? 1 : -1) * (sx + 2);
    out[o + 7] = (ey ? 1 : -1) * (sy + 2) * ROUND;
    return ray;
  }
  // (Towards the first ray: away from the one by itself, unless that is the first.)
  const way = ex + ey === 0 ? 1 : -1;
  const l = Math.hypot(px, py) * way;
  const nx = ((ex ? 1 : -1) * py) / l;
  const ny = ((ey ? 1 : -1) * px) / l;
  out[o + 3] = Math.atan2(ny, nx);
  out[o + 7] = -(nx * sx + ny * ey);
  return ray;
}

/** How bright the beam is `r` of the way from its middle to its edge: a bright middle in a wide soft round. */
export const beamAcross = (r: number): number => (r >= 1 ? 0 : RAIL.across.core * Math.exp(-r * r * RAIL.across.tight) + RAIL.across.spill * (1 - smooth(RAIL.across.from, 1, r)));
/** How bright it is `z` metres on: held back right at the gun, weaker with distance, out at its reach. */
export const beamAlong = (z: number): number => {
  const w = Math.max(0, 1 - (z / RAIL.reach) ** 4);
  return (smooth(0.15, 0.7, z) * w * w) / (1 + (z / RAIL.fade) ** 2);
};

/** How much of the beam's light gets to `p` (0 to 1): what the lamps' shader works out for each pixel (railLight.ts). `cells`: castGrid's. */
export function seenAt(f: BeamFrame, cells: Float32Array, p: V3, at = 0): number {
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
  if (by(0) >= 0) return behind(by(0) * (1 - fx) * (1 - fy) + by(1) * fx * (1 - fy) + by(2) * (1 - fx) * fy + by(3) * fx * fy, here);
  if (by(7) >= CORNERS) {
    const w = [-by(0), by(1), by(2), by(3)];
    const m = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
    return w.reduce((s, v, i) => s + (here >= v * EDGE_SLACK ? m[i]! : 0), 0);
  }
  let side: number;
  if (Math.abs(by(7)) >= ROUND) {
    const q = Math.min(Math.sign(by(3)) * (fx - Math.abs(by(3)) + 2), Math.sign(by(7)) * (fy - Math.abs(by(7)) / ROUND + 2));
    side = by(3) < 0 && by(7) < 0 ? q : -q;
  } else side = Math.cos(by(3)) * fx + Math.sin(by(3)) * fy + by(7);
  const s = smooth(-SOFT, SOFT, side);
  return s * behind(-by(0) + by(1) * fx + by(2) * fy, here) + (1 - s) * behind(by(4) + by(5) * fx + by(6) * fy, here);
}

/** Whether something at 1 / depth `here` is what the rays met there (`w`) or in front of it (1), or behind it (0). */
function behind(w: number, here: number): number {
  const whole = Math.max(1e-4, w);
  const slack = SLACK[0] + SLACK[1] * whole;
  return smooth(whole * (1 - 2 * slack), whole * (1 - slack), here);
}

/** How far behind what the rays met still counts as it: a part of the depth, and a part of a metre; each ray for itself, a seventh. */
export const SLACK = [0.015, 0.08] as const;
export const EDGE_SLACK = 0.86;

/** Points the sheet has room for: two pieces a square, six corners the most. */
export const SHEET_POINTS = (N - 1) * (N - 1) * 10;
const flat = new Float32Array(16);
const v3 = (): V3 => ({ x: 0, y: 0, z: 0 });
const pts = Array.from({ length: 8 }, v3);

/** Times the sheet brightens the picture in its one draw. */
export const SHEET_TIMES = 3;
/** What the sheet adds each time (of what is there) where `lit` of the light falls: the picture is brighter by (1 + strong x lit), as a screen shows it. */
export const sheetShade = (lit: number, strong: number): number => Math.min(1, (1 + strong * lit) ** (0.6 / SHEET_TIMES) - 1);

/**
 * What a beam falls on as flat pieces, for the sheet (Low without lamps): each square's surface or, at an edge, the two on
 * either side of it up to the line between them. Writes points, their colour (how bright: across, along and by the
 * surface's own angle, times `level`, `strong` times what is there: sheetShade) and triangles. Returns the indices used; those after them are left as they were.
 */
export function sheetOf(f: BeamFrame, cells: Float32Array, at: number, level: number, strong: number, pos: Float32Array, col: Float32Array, index: Uint16Array): number {
  const [yaw, rise, turn, climb] = cells.subarray(at + RAIL_CELLS * RAIL_TEXELS * 4) as unknown as [number, number, number, number];
  let p = 0;
  let c = 0;
  /** A piece with its corners in `flat` (x, y in the square), `w0`, `wx`, `wy`, `wxy` its surface. */
  const piece = (count: number, x: number, y: number, w0: number, wx: number, wy: number, wxy: number): void => {
    if (count < 3 || p + count > SHEET_POINTS) return;
    let any = false;
    for (let i = 0; i < count; i++) {
      const fx = flat[i * 2]!;
      const fy = flat[i * 2 + 1]!;
      // (Just this side of the surface.)
      const away = 0.997 / Math.max(1e-4, w0 + wx * fx + wy * fy + wxy * fx * fy);
      const a = yaw === GUN ? (x + fx - MID) * turn * RAIL_TAN : yaw + (x + fx - MID) * turn;
      const b = yaw === GUN ? (y + fy - MID) * climb * RAIL_TAN : rise + (y + fy - MID) * climb;
      const q = pts[i]!;
      q.x = (yaw === GUN ? f.d.x + a * f.r.x + b * f.u.x : Math.sin(a)) * away;
      q.y = (yaw === GUN ? f.d.y + a * f.r.y + b * f.u.y : b) * away;
      q.z = (yaw === GUN ? f.d.z + a * f.r.z + b * f.u.z : Math.cos(a)) * away;
    }
    const [i0, i1, i2] = [pts[0]!, pts[1]!, pts[2]!];
    const u = { x: i1.x - i0.x, y: i1.y - i0.y, z: i1.z - i0.z };
    const v = { x: i2.x - i0.x, y: i2.y - i0.y, z: i2.z - i0.z };
    const n = { x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x };
    const nl = Math.hypot(n.x, n.y, n.z);
    if (nl < 1e-9) return;
    for (let i = 0; i < count; i++) {
      const q = pts[i]!;
      const z = q.x * f.d.x + q.y * f.d.y + q.z * f.d.z;
      const l = Math.hypot(q.x, q.y, q.z);
      const facing = Math.abs(n.x * q.x + n.y * q.y + n.z * q.z) / (nl * l);
      const r = z > 0.05 ? Math.sqrt(Math.max(0, l * l - z * z)) / (z * RAIL_TAN) : 1;
      const lit = z >= RAIL.reach ? 0 : sheetShade(level * facing * beamAcross(r) * beamAlong(z), strong);
      if (lit > 0) any = true;
      pos[(p + i) * 3] = f.o.x + q.x;
      pos[(p + i) * 3 + 1] = f.o.y + q.y;
      pos[(p + i) * 3 + 2] = f.o.z + q.z;
      col[(p + i) * 4] = col[(p + i) * 4 + 1] = col[(p + i) * 4 + 2] = lit;
    }
    if (!any) return;
    for (let i = 2; i < count; i++) {
      index[c++] = p;
      index[c++] = p + i - 1;
      index[c++] = p + i;
    }
    p += count;
  };
  /** The square cut along `a x + b y + d = 0`: the part where that is above nought (`way` 1) or below (-1). Returns its corners. */
  const cut = (a: number, b: number, d: number, way: 1 | -1): number => {
    let count = 0;
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = SQUARE[i]!;
      const [x1, y1] = SQUARE[(i + 1) % 4]!;
      const d0 = (a * x0 + b * y0 + d) * way;
      const d1 = (a * x1 + b * y1 + d) * way;
      if (d0 >= 0) {
        flat[count * 2] = x0;
        flat[count++ * 2 + 1] = y0;
      }
      if (d0 >= 0 !== d1 >= 0) {
        const t = d0 / (d0 - d1);
        flat[count * 2] = x0 + (x1 - x0) * t;
        flat[count++ * 2 + 1] = y0 + (y1 - y0) * t;
      }
    }
    return count;
  };
  const rect = (x0: number, y0: number, x1: number, y1: number): number => {
    if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return 0;
    flat.set([x0, y0, x1, y0, x1, y1, x0, y1]);
    return 4;
  };
  for (let y = 0; y < N - 1; y++)
    for (let x = 0; x < N - 1; x++) {
      const k = at + (y * N + x) * RAIL_TEXELS * 4;
      const by = (i: number): number => cells[k + i]!;
      if (by(0) >= 0) {
        piece(rect(0, 0, 1, 1), x, y, by(0), by(1) - by(0), by(2) - by(0), by(0) - by(1) - by(2) + by(3));
        continue;
      }
      // (More than one edge in a square: nothing there.)
      if (by(7) >= CORNERS) continue;
      const first = (n: number) => piece(n, x, y, -by(0), by(1), by(2), 0);
      const other = (n: number) => piece(n, x, y, by(4), by(5), by(6), 0);
      if (Math.abs(by(7)) < ROUND) {
        first(cut(Math.cos(by(3)), Math.sin(by(3)), by(7), 1));
        other(cut(Math.cos(by(3)), Math.sin(by(3)), by(7), -1));
        continue;
      }
      // One corner by itself: its rectangle, and the rest in two.
      const sx = Math.min(1, Math.max(0, Math.abs(by(3)) - 2));
      const sy = Math.min(1, Math.max(0, Math.abs(by(7)) / ROUND - 2));
      const right = by(3) > 0;
      const top = by(7) > 0;
      const [alone, rest] = !right && !top ? [first, other] : [other, first];
      alone(rect(right ? sx : 0, top ? sy : 0, right ? 1 : sx, top ? 1 : sy));
      rest(rect(0, top ? 0 : sy, 1, top ? sy : 1));
      rest(rect(right ? 0 : sx, top ? sy : 0, right ? sx : 1, top ? 1 : sy));
    }
  return c;
}
const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;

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

/** A place: whose light it is, and how far it has come up (0 to 1). */
export interface RailPlace {
  key: unknown;
  level: number;
}

/**
 * Which guns' lights get the page's few places: its own players' first, then the nearest. One that has a place keeps it
 * until another is clearly nearer, and a place changes hands only once its old light has gone out, so no light jumps.
 */
export class RailPlaces {
  readonly places: RailPlace[] = [];

  update(asks: readonly RailAsk[], count: number, dt: number): void {
    while (this.places.length < count) this.places.push({ key: null, level: 0 });
    const held = new Set(this.places.map((p) => p.key));
    const near = (a: RailAsk) => (a.own ? -1000 : 0) + a.distance * (held.has(a.key) ? 0.8 : 1);
    const wanted = asks.filter((a) => a.own || a.distance <= RAIL.range).sort((a, b) => near(a) - near(b)).slice(0, count);
    const want = new Set(wanted.map((a) => a.key));
    const step = dt / RAIL.ease;
    this.places.forEach((p, i) => {
      if (p.key !== null && want.has(p.key) && i < count) {
        p.level = Math.min(1, p.level + step);
        return;
      }
      p.level = Math.max(0, p.level - step);
      if (p.level === 0) p.key = null;
    });
    for (const a of wanted) {
      if (this.places.some((p) => p.key === a.key)) continue;
      const free = this.places.find((p, i) => p.key === null && i < count);
      if (free) free.key = a.key;
    }
  }
}

/** How strong a beam is that falls on something `distance` metres off in its middle: it turns itself down at a wall. */
export function nearGain(distance: number, calm: boolean): number {
  const dim = calm ? RAIL.calm.near : RAIL.near.dim;
  return dim + (1 - dim) * smooth(RAIL.near.from, RAIL.near.to, distance);
}
