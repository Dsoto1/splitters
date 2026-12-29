import { blockBox, blockBoxes, boxCorners, boxFootprint, carriedBox, dynamicBlockIds, propBoxes, worldBoxBounds, type WorldBox } from './geometry.ts';
import { isDrawnBox, outranks } from './faces.ts';
import type { MapDocument, MapEntity } from './schema.ts';
import { faceSlot } from './surfaces.ts';
import { SIDE_DIRS, type Facade, type Side } from './tileOptions.ts';

/**
 * The wall that a front drawn from models puts over its roof line (a parapet: FACADE_SETS' `cornice` in geometry.ts), as
 * solid as it looks: rounds and a body lying flat stop at it (owner, 2026-12-23, PARAPET-SOLID: they went through, on
 * 145 roofs of 13 maps). It is open where there is a way onto the roof, in the picture and for everyone who walks
 * alike: where a floor, a block or a prop ends at the roof line, a stair or a ramp comes up to it, a mover stops at it, or a
 * ladder's top stands there. Where nothing arrives a front looks as it always did.
 *
 * The box-built Style Pack fronts have parapets of their own (packFacadeBoxes).
 */

/** A stretch along a wall, from one end to the other (m). */
export type Span = readonly [from: number, to: number];

/** A straight stretch of parapet as the front has it: over one wall of a cell (or one side of a doorway in it). */
export interface Crown {
  /** The placement that wears the front. */
  id: string;
  front: Facade;
  side: Side;
  /** Where the front's face stands: world z on a north or south side, x on an east or west one. */
  face: number;
  /** The roof line's height. */
  y: number;
  /** Its ends along the wall: world x on a north or south side, z on an east or west one. */
  a: number;
  b: number;
  /** The end of a parapet that goes on over a yard's own wall as far as the corner column: no roof lies behind it. */
  past?: true;
}

/** A corner column that goes on over the roof line, round the ends of the two parapets that meet there. */
export interface CrownHead {
  id: string;
  front: Facade;
  x: number;
  z: number;
  y: number;
  /** The two parapets: their side, where their face stands, and which end of theirs is the corner (`way`: toward it). */
  ends: readonly { side: Side; face: number; at: number; way: 1 | -1 }[];
}

/** The parapets as a map's tiles have them, whole (geometry.ts crownsOf), and the tiles' own boxes: the same object as long as no tile changes. */
export interface RoofWalls {
  readonly crowns: readonly Crown[];
  readonly heads: readonly CrownHead[];
  readonly tiles: readonly (readonly WorldBox[])[];
}

export interface Parapets {
  /** What a way leaves of a stretch (crownKey), to be drawn. A stretch that isn't in here is whole. */
  parts: ReadonlyMap<string, readonly Span[]>;
  /** Ends of stretches where nothing is left standing (endKey). */
  gone: ReadonlySet<string>;
  /** Corner columns that stop at the roof line: a way comes in at the corner (headKey). */
  low: ReadonlySet<string>;
  /** What is solid over the roof lines: for physics and navigation, never drawn. */
  solid: readonly WorldBox[];
  /** What is drawn with them: the roof as far as the front, a post at each end that a way cuts. */
  trim: readonly WorldBox[];
}

/** A box of a parapet seen from the side: out from the front's face (behind it below 0) and up from the roof line (m). */
type Section = readonly [v0: number, v1: number, y0: number, y1: number];

interface ParapetShape {
  /** Its model from the side (public/city/facades.glb, public/packs/facades_*.glb: test/parapets.test.ts holds them together). */
  solid: readonly Section[];
  /**
   * The city kit's are skins: a round takes them for a wall this thick (WorldBox.thick), which stops a rifle's and a light
   * machine gun's as the stone parapets do. The packs' are closed: as thick as they are.
   */
  thick: number;
  /** What it is made of, for rounds, their marks and footsteps. */
  surface: NonNullable<WorldBox['surface']>;
  /** One whose ends are open gets a post beside an opening: its section and material. */
  post?: { section: Section; surface: NonNullable<WorldBox['surface']> };
  /** A skin that closes its own ends: the part of its end that `solid` leaves hollow. */
  end?: Section;
  /** The corner column over the roof line, and its cap: how far out from its middle, from and to what height. */
  head: readonly { out: number; from: number; to: number; surface: NonNullable<WorldBox['surface']> }[];
}

const paint = (material: string, tint: string | null = null): NonNullable<WorldBox['surface']> => ({ material, tint });
// (Tinted to the models' own colours: what is drawn beside them, a post or a plate, and the marks of rounds.)
const STONE = paint('core.stone_trim', '#c6c3a3');
const SHOP_METAL = paint('core.pbr_grey_corrugated', '#7f7266');
const HULL = paint('core.pbr_grey_corrugated');
const GLASS_FRAME = paint('core.pbr_grey_corrugated', '#535e6e');
const NEON_CONCRETE = paint('core.pbr_concrete_dark', '#9897bd');

const SHAPES: Partial<Record<Facade, ParapetShape>> = {
  brick: {
    solid: [[-0.04, 0, 0, 1.067], [-0.533, 0, 1.067, 1.333]],
    thick: 0.32,
    surface: paint('core.pbr_brick_red'),
    post: { section: [-0.56, 0.04, -0.02, 1.4], surface: STONE },
    head: [{ out: 0.448, from: 0, to: 1.453, surface: STONE }],
  },
  storefront: {
    solid: [[0.02, 0.133, 0, 0.11], [0.02, 0.067, 0.11, 0.8], [-0.133, 0.067, 0.8, 1.22], [-0.133, 0.133, 1.22, 1.333]],
    thick: 0.36,
    surface: SHOP_METAL,
    post: { section: [-0.16, 0.16, -0.02, 1.4], surface: paint('core.pbr_steel', '#93857b') },
    head: [{ out: 0.332, from: 0, to: 1.393, surface: SHOP_METAL }, { out: 0.448, from: 1.393, to: 1.513, surface: STONE }],
  },
  plaster: {
    solid: [[0.04, 0.09, 0, 0.6], [0.04, 0.2, 0.6, 0.8], [-0.133, 0.42, 0.8, 0.97], [-0.133, 0.667, 0.97, 1.331]],
    thick: 0.27,
    surface: STONE,
    end: [-0.133, 0.09, 0, 0.8],
    head: [{ out: 0.448, from: 0, to: 1.453, surface: STONE }],
  },
  hull: { solid: [[-0.4, 0.08, 0, 0.45]], thick: 0.48, surface: HULL, head: [{ out: 0.36, from: 0, to: 0.57, surface: HULL }] },
  glass: { solid: [[-0.4, 0.06, 0, 0.6]], thick: 0.46, surface: GLASS_FRAME, head: [{ out: 0.34, from: 0, to: 0.72, surface: GLASS_FRAME }] },
  neon: { solid: [[-0.4, 0.06, 0, 0.7]], thick: 0.46, surface: NEON_CONCRETE, head: [{ out: 0.34, from: 0, to: 0.82, surface: NEON_CONCRETE }] },
};

/** A way in is at least this wide: a large body is 0.94 m. */
const WAY = 0.9;
/** An opening at a corner: room to turn off the last step. */
const ROOM = 1.3;
/** A ladder's opening goes this far past each of its stiles, about a large body's radius: whoever hangs on it comes up between the ends of the wall. */
const BESIDE = 0.45;
/** Less than this left standing of a stretch goes too. */
const REST = 0.35;
/** A way's floor is looked for this far out from the front (one may end a little before it: people walk over such a gap), no more than a step off the roof line... */
const NEAR = [0.15, 0.42] as const;
const STEP = 0.3;
/** ...and again this far out, where a stair or a ramp has gone down (or up) some more. */
const FAR = 0.55;
const FLIGHT = 0.7;
/** What stands in a way: a rail, a post, a wall between these heights over the roof line, this near to the front (behind it, before it). */
const RAIL = 0.75;
const HEAD = 1.7;
const BEHIND = 0.45;
const BEFORE = 0.6;
/** An opening is this much wider at each end than its way, so that no post or wall end lies in one plane with a rail. */
const PAST = 0.015;
const POST = 0.2;
const SHEET_END = 0.05;
/** A front stands this far out from the wall behind it (geometry.ts FACADE_OUT). */
const GAP = 0.32;
/** The squares of ground the lines are looked up by. */
const SQUARE = 8;
/** The corners of a box's top, in order round its edge (geometry.ts boxCorners). */
const TOP = [2, 3, 7, 6] as const;
/** Steeper than this no top of a box is walked on (cosine; sim PLAYER.maxSlopeDegrees). */
const LEVEL = Math.cos((50 * Math.PI) / 180);

const round = (n: number): number => Math.round(n * 1000);
const lineKey = (c: Pick<Crown, 'side' | 'face' | 'y'>): string => `${c.side} ${round(c.face)} ${round(c.y)}`;
export const crownKey = (c: Pick<Crown, 'side' | 'face' | 'y' | 'a'>): string => `${lineKey(c)} ${round(c.a)}`;
export const endKey = (c: Pick<Crown, 'side' | 'face' | 'y'>, at: number): string => `${lineKey(c)} ${round(at)}`;
export const headKey = (h: Pick<CrownHead, 'x' | 'y' | 'z'>): string => `${round(h.x)} ${round(h.y)} ${round(h.z)}`;

// ---------------------------------------------------------------- Stretches

/** Stretches in order, those that touch (or lie within `gap`) made one. */
function join(spans: readonly Span[], gap = 1e-3): Span[] {
  const out: [number, number][] = [];
  for (const [a, b] of [...spans].sort((p, q) => p[0] - q[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + gap) last[1] = Math.max(last[1], b);
    else if (b > a) out.push([a, b]);
  }
  return out;
}

/** What lies in both. */
function meet(p: readonly Span[], q: readonly Span[]): Span[] {
  const out: Span[] = [];
  for (const [a, b] of p) for (const [c, d] of q) if (Math.min(b, d) > Math.max(a, c)) out.push([Math.max(a, c), Math.min(b, d)]);
  return join(out);
}

/** What `off` leaves of `spans`. */
function less(spans: readonly Span[], off: readonly Span[]): Span[] {
  let out: Span[] = [...spans];
  for (const [c, d] of off) out = out.flatMap(([a, b]): Span[] => (d <= a || c >= b ? [[a, b]] : [...(c > a ? [[a, c] as Span] : []), ...(d < b ? [[d, b] as Span] : [])]));
  return out;
}

const long = (w: number) => ([a, b]: Span): boolean => b - a >= w - 1e-6;

// ---------------------------------------------------------------- Ways onto a roof

/** One line of parapets: the same face at the same height, however many cells and doorways it runs over. */
interface Line extends Pick<Crown, 'side' | 'face' | 'y'> {
  crowns: Crown[];
  /** Its parapets, joined; and those with the house's own roof behind them. */
  runs: Span[];
  roofs: Span[];
}

/** A point of the world as a line sees it: along its wall, out from its face, up from its roof line. */
const seen = (l: Line, x: number, y: number, z: number): readonly [number, number, number] => {
  const [dx, dz] = SIDE_DIRS[l.side];
  return dx ? [z, dx * (x - l.face), y - l.y] : [x, dz * (z - l.face), y - l.y];
};

/** Whether a box is anywhere near a line's ways. */
function beside(l: Line, b: WorldBox): boolean {
  const { min, max } = worldBoxBounds(b);
  if (max[1] < l.y - FLIGHT || min[1] > l.y + HEAD) return false;
  const [dx, dz] = SIDE_DIRS[l.side];
  const [out, along] = dx ? [0, 2] : [2, 0];
  const [near, far] = dx + dz > 0 ? [min[out]! - l.face, max[out]! - l.face] : [l.face - max[out]!, l.face - min[out]!];
  return far > -BEHIND && near < BEFORE && max[along]! > l.runs[0]![0] - ROOM && min[along]! < l.runs[l.runs.length - 1]![1] + ROOM;
}

/** A map's lines, and the squares of the ground beside them: whatever opens or shuts a way lies in one. */
interface Lines {
  readonly by: ReadonlyMap<string, Line>;
  readonly squares: ReadonlyMap<number, readonly Line[]>;
}

function linesOf(crowns: readonly Crown[]): Lines {
  const by = new Map<string, Line>();
  for (const c of crowns) {
    const key = lineKey(c);
    const l = by.get(key);
    if (l) l.crowns.push(c);
    else by.set(key, { side: c.side, face: c.face, y: c.y, crowns: [c], runs: [], roofs: [] });
  }
  const squares = new Map<number, Line[]>();
  for (const l of by.values()) {
    l.runs = join(l.crowns.map((c): Span => [c.a, c.b]));
    l.roofs = join(l.crowns.filter((c) => !c.past).map((c): Span => [c.a, c.b]));
    const [from, to] = [l.runs[0]![0] - ROOM, l.runs[l.runs.length - 1]![1] + ROOM];
    const [near, far] = [l.face - Math.max(BEHIND, BEFORE), l.face + Math.max(BEHIND, BEFORE)];
    const enter = (square: number) => void (squares.get(square) ?? squares.set(square, []).get(square)!).push(l);
    if (SIDE_DIRS[l.side][0]) eachSquare(near, from, far, to, enter);
    else eachSquare(from, near, to, far, enter);
  }
  return { by, squares };
}

function eachSquare(x0: number, z0: number, x1: number, z1: number, see: (square: number) => void): void {
  for (let i = Math.floor(x0 / SQUARE); i <= Math.floor(x1 / SQUARE); i++) for (let k = Math.floor(z0 / SQUARE); k <= Math.floor(z1 / SQUARE); k++) see(i * 1e5 + k);
}

/** The boxes beside each line. (A map has thousands of boxes and a hundred lines or more: each box asks only the lines of the squares it lies in.) */
function besideLines({ by, squares }: Lines, boxes: readonly WorldBox[]): Map<Line, WorldBox[]> {
  const found = new Map<Line, WorldBox[]>([...by.values()].map((l) => [l, []]));
  for (const b of boxes) {
    const { min, max } = worldBoxBounds(b);
    eachSquare(min[0], min[2], max[0], max[2], (square) => {
      for (const l of squares.get(square) ?? []) {
        const own = found.get(l)!;
        if (own[own.length - 1] !== b && beside(l, b)) own.push(b);
      }
    });
  }
  return found;
}

/** Whether a box is beside any of them. */
function besideAny({ squares }: Lines, b: WorldBox): boolean {
  const { min, max } = worldBoxBounds(b);
  let any = false;
  eachSquare(min[0], min[2], max[0], max[2], (square) => {
    any ||= !!squares.get(square)?.some((l) => beside(l, b));
  });
  return any;
}

/** Where the top of a box lies `out` metres before the front, no more than `reach` off the roof line. */
function top(l: Line, b: WorldBox, out: number, reach: number): Span[] {
  const corners = boxCorners(b);
  const edge = TOP.map((i) => seen(l, ...corners[i]!));
  const cut: (readonly [number, number])[] = [];
  for (let i = 0; i < 4; i++) {
    const p = edge[i]!;
    const q = edge[(i + 1) % 4]!;
    if ((p[1] < out) === (q[1] < out)) continue;
    const t = (out - p[1]) / (q[1] - p[1]);
    cut.push([p[0] + (q[0] - p[0]) * t, p[2] + (q[2] - p[2]) * t]);
  }
  if (cut.length < 2) return [];
  const [p, q] = cut[0]![0] < cut[1]![0] ? [cut[0]!, cut[1]!] : [cut[1]!, cut[0]!];
  if (q[0] - p[0] < 1e-6) return [];
  const rise = (q[1] - p[1]) / (q[0] - p[0]);
  // (A top that slopes along the wall: as far as it lies within reach.)
  if (Math.abs(rise) > 1e-6) {
    const [c, d] = [p[0] + (-reach - p[1]) / rise, p[0] + (reach - p[1]) / rise];
    return meet([[p[0], q[0]]], [[Math.min(c, d), Math.max(c, d)]]);
  }
  return Math.abs(p[1]) <= reach + 1e-6 ? [[p[0], q[0]]] : [];
}

/**
 * Where somebody can stand on it. (A tile's own walls end level with the roofs beside them: their half-metre tops are no
 * floor, or a yard's wall would open the parapet of the house behind it.)
 */
function footing(l: Line, b: WorldBox, out: number, reach: number): Span[] {
  if (b.kind === 'wall' || b.kind === 'trim' || b.kind === 'barrier' || b.bodyOnly) return [];
  if ((b.pitch || b.roll) && Math.cos(b.pitch ?? 0) * Math.cos(b.roll ?? 0) < LEVEL) return [];
  return top(l, b, out, reach);
}

type Look = Pick<WorldBox, 'paint' | 'surface'> & Partial<Pick<WorldBox, 'sourceId'>>;

/**
 * What the roof looks like right behind a line's fronts, stretch by stretch: the top that shows there, in its own paint
 * (first the one that shows where several end at one height). Where a yard's wall stands between house and front it is
 * that.
 */
function beds(l: Line, still: readonly WorldBox[]): { span: Span; look: Look }[] {
  return still
    .flatMap((b, i) => (isDrawnBox(b) ? top(l, b, -GAP - 0.05, 0.02).map((span) => ({ b, i, span })) : []))
    .sort((p, q) => (outranks(still, p.i, q.i, true) ? -1 : 1))
    .map(({ b, span }) => ({ span, look: { sourceId: b.sourceId, paint: faceSlot(b, [0, 1, 0]), ...(b.surface ? { surface: b.surface } : {}) } }));
}

/** Where a floor goes on over the whole slit behind a line's fronts, level with the roof (a bridge's deck). */
function decks(l: Line, still: readonly WorldBox[]): Span[] {
  const level = (b: WorldBox, out: number) => top(l, b, out, 0.005);
  return join(still.flatMap((b) => (isDrawnBox(b) ? meet(level(b, -GAP + 0.01), level(b, -0.01)) : [])), 1e-6);
}

/** Where a box stands in the way of whoever walks in over the line. */
function across(l: Line, b: WorldBox): Span[] {
  const { min, max } = worldBoxBounds(b);
  if (b.kind === 'trim' || max[1] <= l.y + RAIL || min[1] >= l.y + HEAD) return [];
  // (A tilted box counts as its bounds, a turned one as its outline.)
  const outline: (readonly [number, number])[] = b.pitch || b.roll || !b.yaw ? [[min[0], min[2]], [max[0], min[2]], [max[0], max[2]], [min[0], max[2]]] : boxFootprint(b);
  const edge = outline.map(([x, z]) => seen(l, x, 0, z));
  let a = Infinity;
  let e = -Infinity;
  const take = (u: number) => {
    a = Math.min(a, u);
    e = Math.max(e, u);
  };
  for (let i = 0; i < 4; i++) {
    const p = edge[i]!;
    const q = edge[(i + 1) % 4]!;
    if (p[1] > -BEHIND && p[1] < BEFORE) take(p[0]);
    for (const v of [-BEHIND, BEFORE]) if ((p[1] < v) !== (q[1] < v)) take(p[0] + ((q[0] - p[0]) * (v - p[1])) / (q[1] - p[1]));
  }
  return e > a ? [[a, e]] : [];
}

/** Everything a way can be made of but what stands still (floors, walls, blocks and solid props). */
interface Level {
  /** Blocks that come, break or fall (map/geometry.ts dynamicBlockIds): a floor while they are there, never in the way. */
  loose: readonly WorldBox[];
  /** Each mover's blocks at each of its stops. */
  stops: readonly (readonly WorldBox[])[];
  ladders: readonly { x: number; y: number; z: number; fx: number; fz: number; top: number; width: number }[];
}

function levelOf(moving: readonly MapEntity[]): Level {
  const blocks = new Map(moving.flatMap((e) => (e.kind === 'block' ? [[e.id, e] as const] : [])));
  const carried = new Set<string>();
  const stops: WorldBox[][] = [];
  const ladders: Level['ladders'][number][] = [];
  for (const e of moving) {
    if (e.kind === 'ladder') ladders.push({ x: e.position[0], y: e.position[1], z: e.position[2], fx: Math.sin(e.yaw), fz: Math.cos(e.yaw), top: e.position[1] + e.height, width: e.width });
    if (e.kind !== 'mover') continue;
    const rides = e.blocks.flatMap((id) => blocks.get(id) ?? []);
    for (const b of rides) carried.add(b.id);
    e.points.forEach((offset, i) => stops.push(rides.map((b) => carriedBox(b, { pivot: e.position, offset, angle: e.angles?.[i] ?? 0, yaw: e.yaw }))));
  }
  const loose = [...blocks.values()].filter((b) => !carried.has(b.id)).map(blockBox);
  return { loose, stops, ladders };
}

/**
 * The ways in over a line; which of them a ladder comes up (`shafts`); and what must stay clear of a corner column whatever
 * it costs (a ladder's top). `still`: what stands beside the line.
 */
function waysIn(l: Line, still: readonly WorldBox[], level: Level): { ways: Span[]; shafts: Span[]; clear: Span[] } {
  const loose = level.loose.filter((b) => beside(l, b));
  const nearTops = (boxes: readonly WorldBox[]) => boxes.flatMap((b) => NEAR.flatMap((out) => footing(l, b, out, STEP)));
  const farTops = (boxes: readonly WorldBox[]) => boxes.flatMap((b) => footing(l, b, FAR, FLIGHT));
  const inTheWay = still.flatMap((b) => across(l, b));
  const far = farTops([...still, ...loose]);
  const ways = less(meet(join(nearTops([...still, ...loose])), join(far)), inTheWay).filter(long(WAY));
  for (const stop of level.stops) {
    const here = stop.filter((b) => beside(l, b));
    const near = nearTops(here);
    if (near.length) ways.push(...less(meet(join(near), join([...farTops(here), ...far])), [...inTheWay, ...here.flatMap((b) => across(l, b))]).filter(long(WAY)));
  }
  const shafts: Span[] = [];
  const clear: Span[] = [];
  const [dx, dz] = SIDE_DIRS[l.side];
  for (const r of level.ladders) {
    // Up the front itself: against its face (or the wall behind it), to the roof or on past it.
    if (r.fx * dx + r.fz * dz < 0.7) continue;
    const [u, v, foot] = seen(l, r.x, r.y, r.z);
    if (v < -GAP - 0.05 || v > 0.45 || foot > -0.5 || r.top < l.y - STEP) continue;
    const half = r.width / 2 + BESIDE;
    const room = less([[u - half, u + half]], inTheWay).filter(([a, b]) => a < u && b > u).filter(long(WAY));
    ways.push(...room);
    shafts.push(...room.map(([a, b]): Span => [a - PAST, b + PAST]));
    clear.push(...room.map((): Span => [u - 0.5, u + 0.5]));
  }
  return { ways: join(ways.map(([a, b]): Span => [a - PAST, b + PAST]), REST), shafts, clear };
}

/** A skin stands clear of the wall behind it; a closed parapet covers the gap itself. */
const skin = (s: ParapetShape): boolean => s.solid.every(([v0, , y0]) => y0 > 0 || v0 > -GAP);

// ---------------------------------------------------------------- The parapets

const NONE: Parapets = { parts: new Map(), gone: new Set(), low: new Set(), solid: [], trim: [] };

/** What of a map stands beside the lines but its tiles. */
interface Things {
  /** Static blocks and solid props. */
  still: readonly WorldBox[];
  /** Ladders, blocks that come, break or fall, and every mover with the blocks it carries, wherever they rest. */
  moving: readonly MapEntity[];
}

function thingsBeside(on: Lines, map: MapDocument, props: readonly WorldBox[] = propBoxes(map), blocks: readonly WorldBox[] = blockBoxes(map)): Things {
  const dynamic = dynamicBlockIds(map);
  const carried = new Set(map.entities.flatMap((e) => (e.kind === 'mover' ? e.blocks : [])));
  const near = (e: MapEntity): boolean => {
    if (e.kind === 'mover') return true;
    if (e.kind === 'block') return carried.has(e.id) || (dynamic.has(e.id) && !e.field && besideAny(on, blockBox(e)));
    if (e.kind !== 'ladder') return false;
    const reach = e.width / 2 + BESIDE + PAST;
    let any = false;
    eachSquare(e.position[0] - reach, e.position[2] - reach, e.position[0] + reach, e.position[2] + reach, (square) => (any ||= on.squares.has(square)));
    return any;
  };
  return { still: [...props, ...blocks].filter((b) => besideAny(on, b)), moving: map.entities.filter(near) };
}

/**
 * Whether a map's things differ from these only in what stands beside none of the lines. (An edit changes things that lie
 * together in the list, one set piece's or the last ones put down: only what is between the two lists' common beginning
 * and their common end is looked at.)
 */
function sameBeside(on: Lines, map: MapDocument, was: readonly MapEntity[]): boolean {
  const now = map.entities;
  const both = Math.min(was.length, now.length);
  let first = 0;
  while (first < both && was[first] === now[first]) first++;
  let last = 0;
  while (last < both - first && was[was.length - 1 - last] === now[now.length - 1 - last]) last++;
  const changed = [was.slice(first, was.length - last), now.slice(first, now.length - last)];
  if (changed[0]!.length + changed[1]!.length > now.length) return false;
  // (A block that a mover carries counts wherever it rests; the movers are the same, or among the changed.)
  const carried = new Set<string>();
  for (const e of now) if (e.kind === 'mover') for (const id of e.blocks) carried.add(id);
  return changed.every((entities) => {
    if (!entities.length) return true;
    const { still, moving } = thingsBeside(on, { ...map, entities });
    return !still.length && !moving.length && !entities.some((e) => carried.has(e.id));
  });
}

/** Whether two things are made alike, value by value (stretches, corner columns, boxes: small plain objects). */
function alike(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v, i) => alike(v, b[i]));
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && alike((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Parapets as they were last, and all they went by. */
interface Kept {
  roof: RoofWalls;
  on: Lines;
  /** The tiles' own boxes beside the lines, and what else is there. */
  walls: readonly WorldBox[];
  things: Things;
  /** What the things were taken from. */
  entities: readonly MapEntity[];
  logic: MapDocument['logic'];
  destruction: boolean;
  made: Parapets;
}

/** The last ones worked out, newest first (a map, and the levels MapMaker shows of it; the picture asks as well as the level). */
const kept: Kept[] = [];
const KEPT = 6;

/**
 * A map's model-drawn parapets: what is solid of them, and where a way opens them. `props` and `blocks`: its static boxes,
 * where they are at hand.
 *
 * They are kept from one edit to the next by what stands beside them: MapMaker asks after every edit, nearly every edit
 * is nowhere near a roof, and then they stay the very objects they were. (Worked out anew from every box of the map they
 * took a fifth of an opening's redraw on St. Jasper's.)
 */
export function parapetsOf(roof: RoofWalls, map: MapDocument, props?: readonly WorldBox[], blocks?: readonly WorldBox[]): Parapets {
  if (!roof.crowns.length) return NONE;
  const { entities, logic } = map;
  const destruction = !!map.metadata?.destruction;
  const same = kept.find((k) => k.roof === roof);
  // (A tile changed: every tile's fronts and boxes are other objects, nearly all of them made as they were.)
  const last = same ?? kept.find((k) => alike(k.roof.crowns, roof.crowns) && alike(k.roof.heads, roof.heads));
  const on = last?.on ?? linesOf(roof.crowns);
  const walls = same?.walls ?? roof.tiles.flatMap((boxes) => boxes.filter((b) => besideAny(on, b)));
  // (Logic decides which blocks stand still, `destruction` which props.)
  const things = last && last.logic === logic && last.destruction === destruction && sameBeside(on, map, last.entities) ? last.things : thingsBeside(on, map, props, blocks);
  const made = last && alike(walls, last.walls) && alike(things.still, last.things.still) && things.moving.length === last.things.moving.length && things.moving.every((e, i) => e === last.things.moving[i]) ? last.made : workOut(on, roof.heads, walls, things);
  if (same) kept.splice(kept.indexOf(same), 1);
  kept.unshift({ roof, on, walls, things, entities: [...entities], logic, destruction, made });
  if (kept.length > KEPT) kept.pop();
  return made;
}

/** The parapets on these lines and corner columns, by all that stands beside them. */
function workOut(on: Lines, heads: readonly CrownHead[], walls: readonly WorldBox[], things: Things): Parapets {
  const lines = on.by;
  const level = levelOf(things.moving);
  const boxes = besideLines(on, [...walls, ...things.still]);
  const open = new Map<string, Span[]>();
  const shafts = new Map<string, Span[]>();
  const clear = new Map<string, Span[]>();
  for (const [key, l] of lines) {
    const found = waysIn(l, boxes.get(l)!, level);
    // (A house at the corner of this one, with a yard between them, touches only the end that goes on over the yard's wall.)
    const ways = meet(found.ways.filter((way) => meet([way], l.roofs).some(long(REST / 2))), l.runs).filter(long(REST / 2));
    if (!ways.length) continue;
    open.set(key, ways);
    shafts.set(key, meet(found.shafts, ways));
    clear.set(key, found.clear);
  }

  // A corner column beside a way stays, and the opening ends at it; where that would leave no way (or it stands at a
  // ladder's top) it stops at the roof line, and the corner is open on both its sides.
  const low = new Set<string>();
  const atLadder = new Set<string>();
  const corners: [string, Span][] = [];
  const taken = (h: CrownHead, side: Side): Span => {
    const r = Math.max(...SHAPES[h.front]!.head.map((p) => p.out));
    const at = SIDE_DIRS[side][0] ? h.z : h.x;
    return [at - r, at + r];
  };
  for (const h of open.size ? heads : []) {
    for (const { side, face } of h.ends) {
      const key = lineKey({ side, face, y: h.y });
      const mine = taken(h, side);
      for (const way of open.get(key) ?? []) {
        if (!meet([way], [mine]).some(long(0.01))) continue;
        if (meet(clear.get(key)!, [mine]).length) atLadder.add(headKey(h));
        if (atLadder.has(headKey(h)) || !less([way], [mine]).some(long(WAY))) low.add(headKey(h));
      }
    }
    if (low.has(headKey(h))) for (const { side, face, at, way } of h.ends) corners.push([lineKey({ side, face, y: h.y }), way > 0 ? [at - ROOM, at] : [at, at + ROOM]]);
  }
  for (const [key, span] of corners) open.set(key, join([...(open.get(key) ?? []), ...meet([span], lines.get(key)?.runs ?? [])], REST));
  for (const h of heads) {
    if (low.has(headKey(h))) continue;
    for (const { side, face } of h.ends) {
      const key = lineKey({ side, face, y: h.y });
      const ways = open.get(key);
      if (ways) open.set(key, less(ways, [taken(h, side)]));
    }
  }

  const parts = new Map<string, Span[]>();
  const gone = new Set<string>();
  const solid: WorldBox[] = [];
  const trim: WorldBox[] = [];
  for (const [key, l] of lines) {
    const ways = open.get(key) ?? [];
    // (What is left of a stretch and too short to stand goes with the opening.)
    const gaps = ways.length ? join([...ways, ...l.crowns.flatMap((c) => less([[c.a, c.b]], ways).filter((s) => !long(REST)(s) && s[1] - s[0] < c.b - c.a - 1e-6))], 1e-6) : ways;
    const cut = (at: number, end: 0 | 1) => gaps.some((g) => Math.abs(g[end] - at) < 1e-6);
    const box = (c: Crown, [a, b]: Span, [v0, v1, y0, y1]: Section, rest: Pick<WorldBox, 'kind' | 'thick'> & Look): WorldBox => {
      const [dx, dz] = SIDE_DIRS[l.side];
      const [lo, hi] = dx + dz > 0 ? [l.face + v0, l.face + v1] : [l.face - v1, l.face - v0];
      return { min: dx ? [lo, l.y + y0, a] : [a, l.y + y0, lo], max: dx ? [hi, l.y + y1, b] : [b, l.y + y1, hi], sourceId: c.id, ...rest };
    };
    const bed = beds(l, boxes.get(l)!);
    const deck = gaps.length ? meet(gaps, decks(l, boxes.get(l)!)) : [];
    for (const c of l.crowns) {
      const shape = SHAPES[c.front]!;
      const left = gaps.length ? less([[c.a, c.b]], gaps) : [[c.a, c.b] as Span];
      const whole = left.length === 1 && left[0]![0] === c.a && left[0]![1] === c.b;
      for (const [a, b] of left) for (const s of shape.solid) solid.push(box(c, [a, b], s, { kind: 'prop', surface: shape.surface, thick: shape.thick }));
      // The roof goes on as far as the front, behind a skin and in every opening: nobody steps, and nothing dropped falls,
      // down behind the front. (1 cm under the roof line: a plank may lie across it. But over a deck that ends level with
      // the roof: the front's own walls end in that very plane, and models are drawn before the level's surfaces there
      // (LEVEL_DEPTH_BIAS), so a dark bar would lie across the way. 2 cm keep it covered as far off as it could be seen.)
      // Only drawn where a ladder comes up: whoever hangs on it right at the wall, behind the front's face (one keeps the
      // distance one took hold at), would come up under it.
      for (const s of skin(shape) ? [[c.a, c.b] as Span] : meet(gaps, [[c.a, c.b]])) {
        for (const p of less([s], shafts.get(key) ?? [])) solid.push(box(c, p, [-GAP, 0, -0.06, 0], { kind: 'prop', surface: shape.surface, thick: shape.thick }));
        const lay = (at: Span, look: Look) => {
          for (const p of meet([at], deck)) trim.push(box(c, p, [-GAP, -0.005, -0.06, 0.02], { kind: 'trim', ...look }));
          for (const p of deck.length ? less([at], deck) : [at]) trim.push(box(c, p, [-GAP, -0.005, -0.06, -0.01], { kind: 'trim', ...look }));
        };
        let bare: Span[] = [s];
        for (const { span, look } of bed) {
          for (const at of meet(bare, [span])) lay(at, look);
          bare = less(bare, [span]);
        }
        for (const at of bare) lay(at, { paint: 'roof' });
      }
      if (whole && !cut(c.a, 1) && !cut(c.b, 0)) continue;
      parts.set(
        crownKey(c),
        left.map(([a, b]): Span => {
          const { post, end } = shape;
          const [from, to] = [cut(a, 1), cut(b, 0)];
          if (end) for (const at of [...(from ? [a] : []), ...(to ? [b - SHEET_END] : [])]) solid.push(box(c, [at, at + SHEET_END], end, { kind: 'prop', surface: shape.surface, thick: shape.thick }));
          if (!post) return [a, b];
          for (const at of [...(from ? [a] : []), ...(to ? [b - POST] : [])]) {
            solid.push(box(c, [at, at + POST], post.section, { kind: 'prop', surface: post.surface }));
            trim.push(box(c, [at, at + POST], post.section, { kind: 'trim', surface: post.surface }));
          }
          return [a + (from ? POST / 2 : 0), b - (to ? POST / 2 : 0)];
        }),
      );
      for (const at of [c.a, c.b]) if (!left.some(([a, b]) => a === at || b === at)) gone.add(endKey(c, at));
    }
  }
  for (const h of heads) {
    const at = (out: number, from: number, to: number): Pick<WorldBox, 'min' | 'max' | 'sourceId'> => ({ min: [h.x - out, h.y + from, h.z - out], max: [h.x + out, h.y + to, h.z + out], sourceId: h.id });
    const head = SHAPES[h.front]!.head;
    if (!low.has(headKey(h))) for (const p of head) solid.push({ ...at(p.out, p.from, p.to), kind: 'prop', surface: p.surface });
    else {
      // (A column cut at the roof line is open at its top: a plate, only drawn at a ladder's top.)
      if (!atLadder.has(headKey(h))) solid.push({ ...at(head[0]!.out, -0.06, 0), kind: 'prop', surface: head[0]!.surface });
      trim.push({ ...at(head[0]!.out + 0.01, -0.06, -0.005), kind: 'trim', surface: head[0]!.surface });
    }
  }
  return { parts, gone, low, solid, trim };
}
