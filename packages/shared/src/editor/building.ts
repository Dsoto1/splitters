/**
 * Buildings made of parts (MapMaker phase 1, docs/MAPMAKER_BUILD_TOOL.md; map format v60): the 4 m bay grid and the
 * derive step. A building is a set piece whose definition carries `building` (schema BuildingData: per storey its floor
 * bays, the edges a player chose, its stairs; the roof kind). Everything else is derived here, per building, never per
 * map: the outline walls, the openings cut in them (edge styles, content/tiles/edges.json, as block doorways:
 * map/blockDoorways.ts), the doors hung in doorways, the floor slabs (stairwells left open), the flat roof with its
 * parapet, the stairs, and the piece's footprint and ports. `deriveBuilding` writes them as ordinary set-piece parts, so
 * expandSetPieces, geometry, collision, navigation and the server see blocks and doors as they always have, and a
 * reader that knows only `parts` plays a v60 map.
 *
 * Frames: a bay is half an 8 m cell. Bay (bx, by) of a building's own frame spans x 4·bx − 4 … 4·bx and z 4·by − 4 …
 * 4·by metres from its anchor cell's centre (so bays (0, 0) … (1, 1) are the anchor cell), on storey z (its floor at
 * 4·z m above the placement's level). North is +y (+z on the map), east +x, as for cells (SIDE_DIRS).
 *
 * Phase 1 draws plain corners (walls meet without overlapping: walls along z stop at walls along x), a flat roof with a
 * parapet (decision 4a; every other roof kind is drawn flat until phase 2), open stairwells and straight flights (L, U,
 * spiral and ramp drawn straight until phase 2's fitted stairs), and windows unglazed.
 */
import { EDGE_STYLE_LABELS, GLASS_EDGE_STYLES } from '../content/edgeStyles.generated.ts';
import { SET_PIECE_PACKS } from '../content/setPieces.generated.ts';
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { edgeSegments, edgeTrimBoxes, shapeOf } from '../map/edgeShapes.ts';
import { FLOOR_QUARTERS, type FloorQuarter } from '../map/schema.ts';
import { oneSize } from '../map/doorMakes.ts';
import type { AdaptRule, BuildingData, BuildingDoor, BuildingEdge, BuildingEdgeStyle, BuildingStorey, PostLook, SetPieceDefinition, SetPieceMaterialRole, SurfaceStyle, SetPiecePart, SetPiecePort } from '../map/schema.ts';
import { BAY, BUILD_SLAB, BUILD_WALL, STOREY, SUPPORT, block, blockLengths, r3, roofShape, slopeSlab, socketBays, stairApproach, stairExits, stairJoins, stairLayout, stairRail, stairTopBay, wellBays, wideExit, type BlockPart } from './buildingShapes.ts';

export { BAY, BUILD_SLAB, BUILD_WALL, STAIR, STOREY } from './buildingShapes.ts';
// ---------------------------------------------------------------- posts and capped wall tops (v63)

/** The most parts a set piece holds (schema SetPieceDefinition.parts). */
const MAX_PARTS = 1024;
/** Styles laid out on the whole side (no opening in them): a half wall, a railing, a fence, bars, a high wall. */
const WHOLE_SIDE: ReadonlySet<BuildingEdgeStyle> = new Set(['half', 'railing', 'high', 'tower', 'fence', 'bars']);
/** Low walls: a half wall and a railing (waist high; a room walled only by them is under the sky). */
const LOW_EDGES: ReadonlySet<string> = new Set(['half', 'railing']);
/** Their tops: a half wall's cap and a railing's top rail (content/tiles/edges.json): height band and how far it stands out. */
const CAPS: Partial<Record<BuildingEdgeStyle, { y: readonly [number, number]; proud: number }>> = { half: { y: [1.1, 1.18], proud: 0.04 }, railing: { y: [0.95, 1.08], proud: 0.05 } };
/** The flat roof's parapet coping: its height and how far it stands out from the parapet's faces. */
export const COPING = { height: 0.1, proud: 0.05 } as const;
/** How far a post stands over a low wall's top, or a full wall's open top (m). */
const POST_RISE = 0.14;
/** At most this many parts of posts in a building (a look of many pieces falls back to square posts past it). */
const POST_BUDGET = 320;
/** (LONG-BUILDING) The buildings of a map's sections in one piece (parting.ts): their posts come with the sections, no piece's budget on them. */
const inSections = new WeakSet<BuildingData>();
export const ofSections = (b: BuildingData): BuildingData => (inSections.add(b), b);
/** An edit's building, of sections where the one it was made from is. */
export const ofSectionsAs = (b: BuildingData, was: BuildingData): BuildingData => (inSections.has(was) ? ofSections(b) : b);

/** A wall end's run, as the joint and cap rules read it (a wall run or a parapet run). */
interface Band {
  o: 'h' | 'v';
  a: number;
  b: number;
  c0: number;
  c1: number;
}

/**
 * Where a run's top (a cap, a rail, a coping) ends at its two joints, metres along it: at a wall it stops against (its
 * end abutting that wall's face), shortened by the other top's `proud` where the other has one at that height, so
 * the two never overlap; where it passes through a corner and the other top stops against it (an L), lengthened by
 * that `proud`, so the outer corner is flush. `proudOf` gives a crossing run's top's proud (0: none to meet).
 */
function joinEnds<R extends Band>(r: R, runs: readonly R[], proudOf: (p: R) => number): [number, number] {
  let lo = r.a;
  let hi = r.b;
  const e = 1e-6;
  for (const p of runs) {
    if (p.o === r.o) continue;
    const pr = proudOf(p);
    if (!pr) continue;
    const across = p.a <= r.c0 + e && p.b >= r.c1 - e;
    const endsOnMe = Math.abs(p.a - r.c1) < 1e-4 || Math.abs(p.b - r.c0) < 1e-4;
    if (across && Math.abs(p.c1 - r.a) < 1e-4) lo = Math.max(lo, r.a + pr);
    if (across && Math.abs(p.c0 - r.b) < 1e-4) hi = Math.min(hi, r.b - pr);
    if (endsOnMe && Math.abs(p.c0 - r.a) < 1e-4) lo = Math.min(lo, r.a - pr);
    if (endsOnMe && Math.abs(p.c1 - r.b) < 1e-4) hi = Math.max(hi, r.b + pr);
  }
  return [lo, hi];
}

/** A whole-side style's cap ends at its joints (null: the block's own ends). */
function capEnds(r: Run, runs: readonly Run[]): [number, number] | null {
  const me = CAPS[r.style];
  if (!me) return null;
  const [lo, hi] = joinEnds(r, runs, (p) => {
    const o = CAPS[p.style];
    // (Tops at heights that meet: a half wall's cap and a railing's rail both; a full wall's face only stops it.)
    return o && o.y[0] < me.y[1] && o.y[1] > me.y[0] ? o.proud : 0;
  });
  return Math.abs(lo - r.a) < 1e-6 && Math.abs(hi - r.b) < 1e-6 ? null : [lo, hi];
}

/** A grid corner where a storey's walls meet, or a post stands: its key (the bay it is the south-west corner of). */
export interface Joint {
  key: string;
  X: number;
  Y: number;
  /** The walls running out of it (E: an h run starting here, W: one ending here, N, S: v runs). */
  arms: { dir: Side; r: Run }[];
  /** Whether a post comes here by itself: a free end, a T, an X, or an outside corner (an L with at most two of its four bays inside). */
  auto: boolean;
  /** Inside a two-bay opening's run (its middle): never a post. */
  inOpening: boolean;
  /** The corner's bays that are inside (floored or roofed). */
  inside: string[];
}

/** The four bays round a grid corner (X, Y): south-west, south-east, north-west, north-east. */
export const cornerBays = (X: number, Y: number): string[] => [bayKey(X - 1, Y - 1), bayKey(X, Y - 1), bayKey(X - 1, Y), bayKey(X, Y)];

/** A storey's joints, by corner key, from its wall runs (their grid ends). */
function storeyJoints(bays: ReadonlySet<string>, runs: readonly Run[], inside: (k: string) => boolean): Map<string, Joint> {
  const out = new Map<string, Joint>();
  const at = (X: number, Y: number): Joint => {
    const key = bayKey(X, Y);
    let j = out.get(key);
    if (!j) out.set(key, (j = { key, X, Y, arms: [], auto: false, inOpening: false, inside: cornerBays(X, Y).filter((q) => bays.has(q) && inside(q)) }));
    return j;
  };
  const idx = (m: number) => Math.round(m / BAY) + 1;
  for (const r of runs) {
    const L = idx(r.line);
    const [A, B] = [idx(r.ga), idx(r.gb)];
    if (r.o === 'h') {
      at(A, L).arms.push({ dir: 'E', r });
      at(B, L).arms.push({ dir: 'W', r });
      for (let k = A + 1; k < B; k++) at(k, L).inOpening = true;
    } else {
      at(L, A).arms.push({ dir: 'N', r });
      at(L, B).arms.push({ dir: 'S', r });
      for (let k = A + 1; k < B; k++) at(L, k).inOpening = true;
    }
  }
  for (const j of out.values()) {
    const dirs = new Set(j.arms.map((a) => a.dir));
    const h = dirs.has('E') || dirs.has('W');
    const v = dirs.has('N') || dirs.has('S');
    const n = dirs.size;
    j.auto = n === 1 || n >= 3 || (n === 2 && h && v && j.inside.length <= 2);
    if (!j.arms.length) out.delete(j.key);
  }
  return out;
}

const STYLE_POSTS: ReadonlyMap<string, PostLook> = new Map(SET_PIECE_PACKS.flatMap((p) => (p.building?.posts ? [[p.id, p.building.posts] as const] : [])));

/** The look of a building's automatic posts: its own choice, else its style's, else square. */
export function buildingPostLook(b: Pick<BuildingData, 'posts' | 'style'>): PostLook | 'none' {
  if (b.posts) return b.posts;
  // (v69) The style names its post look (content/styles/<id>.json `building.posts`): no more guessing from its name.
  return (b.style ? STYLE_POSTS.get(b.style) : undefined) ?? 'square';
}

/** A rectangle in plan (metres, the building's frame). */
interface Rect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * A post to build: its core in plan (the walls' meeting square), its bottom and height, its look, the walls it meets
 * (the direction each runs off in, and whether it is a full wall) and `fit`, which keeps a piece inside the storey's
 * bays (a post on the outline is flush with the outline's face: what collides stays in the piece's footprint).
 */
interface PostSpec {
  key: string;
  core: Rect;
  y: number;
  h: number;
  look: PostLook;
  arms: { dir: Side; full: boolean }[];
  fit: (r: Rect, base: Rect) => Rect;
}

/**
 * The largest of `r` cut back to the joint's grid lines (px, pz) that still holds `base` and stands only over the
 * storey's bays (each quarter round the corner it reaches into is one of its bays); else `base` as it is.
 */
function cornerFit(X: number, Y: number, has: (k: string) => boolean): (r: Rect, base: Rect) => Rect {
  const [px, pz] = [(X - 1) * BAY, (Y - 1) * BAY];
  const e = 1e-6;
  return (r, base) => {
    let best = base;
    let area = -1;
    for (let m = 0; m < 16; m++) {
      const q = { x0: m & 1 ? Math.max(r.x0, px) : r.x0, x1: m & 2 ? Math.min(r.x1, px) : r.x1, z0: m & 4 ? Math.max(r.z0, pz) : r.z0, z1: m & 8 ? Math.min(r.z1, pz) : r.z1 };
      if (q.x1 - q.x0 < 0.05 || q.z1 - q.z0 < 0.05) continue;
      if (q.x0 > base.x0 + e || q.x1 < base.x1 - e || q.z0 > base.z0 + e || q.z1 < base.z1 - e) continue;
      const cols = [...(q.x0 < px - e ? [X - 1] : []), ...(q.x1 > px + e ? [X] : [])];
      const rows = [...(q.z0 < pz - e ? [Y - 1] : []), ...(q.z1 > pz + e ? [Y] : [])];
      if (!cols.every((c) => rows.every((w) => has(bayKey(c, w))))) continue;
      const a = (q.x1 - q.x0) * (q.z1 - q.z0);
      if (a > area + e) {
        best = q;
        area = a;
      }
    }
    return best;
  };
}

/** Where a post stands at a joint: on the walls' meeting square (a free end: the wall's end; alone: the corner, inside the slab). */
function postSpec(j: Joint, look: PostLook, y0: number, slab: (k: string) => boolean, has: (k: string) => boolean, topY: number, older: boolean): PostSpec {
  const T = BUILD_WALL;
  const [px, pz] = [(j.X - 1) * BAY, (j.Y - 1) * BAY];
  const v = j.arms.filter((a) => a.dir === 'N' || a.dir === 'S');
  const h = j.arms.filter((a) => a.dir === 'E' || a.dir === 'W');
  const dirs = [...new Set(j.arms.map((a) => a.dir))];
  const hasDir = (d: Side) => dirs.includes(d);
  // Where no wall is, a post stands over the building's own bays, as walls stand inside its outline: in one bay's corner,
  // on an open side in line with the posts at its ends, in a crook away from the open bay; amid four bays in the middle.
  // (Two bays that meet at their corners only: in the first. `older`: until 2026-12-25 only in one bay's corner.)
  const round = j.arms.length ? [] : j.inside.map(parseBay);
  const apart = round.length === 2 && round[0]![0] !== round[1]![0] && round[0]![1] !== round[1]![1];
  const over = older && round.length > 1 ? [] : apart ? round.slice(0, 1) : round;
  const lone = (axis: 0 | 1, at: number, hiDir: Side, loDir: Side): [number, number] => {
    if (hasDir(hiDir) && !hasDir(loDir)) return [at, at + T];
    if (hasDir(loDir) && !hasDir(hiDir)) return [at - T, at];
    const hi = over.filter((q) => q[axis] === (axis === 0 ? j.X : j.Y)).length;
    const lo = over.length - hi;
    return hi > lo ? [at, at + T] : lo > hi ? [at - T, at] : [at - T / 2, at + T / 2];
  };
  const [x0, x1] = v.length ? [Math.min(...v.map((a) => a.r.c0)), Math.max(...v.map((a) => a.r.c1))] : lone(0, px, 'E', 'W');
  const [z0, z1] = h.length ? [Math.min(...h.map((a) => a.r.c0)), Math.max(...h.map((a) => a.r.c1))] : lone(1, pz, 'N', 'S');
  let height: number;
  if (!j.arms.length) height = cornerBays(j.X, j.Y).some(slab) ? STOREY - BUILD_SLAB : STOREY;
  else if (j.arms.some((a) => !LOW_EDGES.has(a.r.style) && a.r.h < STOREY)) height = STOREY - BUILD_SLAB;
  else if (j.arms.some((a) => !LOW_EDGES.has(a.r.style))) height = STOREY + POST_RISE;
  else height = Math.max(...j.arms.map((a) => CAPS[a.r.style]?.y[1] ?? 1)) + POST_RISE;
  // (Never over the piece's top level: a top storey with no roof keeps its posts to the walls' height.)
  height = Math.min(height, topY - y0);
  const arms = dirs.map((dir) => ({ dir, full: j.arms.some((a) => a.dir === dir && !LOW_EDGES.has(a.r.style)) }));
  return { key: j.key, core: { x0, x1, z0, z1 }, y: y0, h: height, look, arms, fit: cornerFit(j.X, j.Y, has) };
}

/** A post as built: its pieces, and how far it reaches along each wall it meets (the wall stops there). */
interface BuiltPost {
  pieces: BlockPart[];
  reach: Rect;
  /** Its plan, for openings to keep clear of. */
  plan: Rect;
}

/**
 * A post's pieces, by its look. Along the walls it meets every piece reaches as far (the walls stop there, so no two
 * faces share a plane); elsewhere each grows by its own amount, fitted inside the storey's bays. A round column needs
 * room all round: on the outline it is a square post. Quoins: the corner's stones, long along one wall then the other,
 * the wall's own stone between.
 */
function buildPost(p: PostSpec, lookOverride?: PostLook): BuiltPost {
  const look = lookOverride ?? p.look;
  const c = p.core;
  const armed = (d: Side) => p.arms.some((a) => a.dir === d);
  /** The core grown by `g` (`along`: by this much toward the walls it meets), fitted. */
  const grown = (g: number, along: number): Rect =>
    p.fit({ x0: c.x0 - (armed('W') ? along : g), x1: c.x1 + (armed('E') ? along : g), z0: c.z0 - (armed('S') ? along : g), z1: c.z1 + (armed('N') ? along : g) }, c);
  const box = (r: Rect, y0: number, y1: number, role: 'stone' | 'trim' | 'wood', extra: Partial<BlockPart> = {}) =>
    block((r.x0 + r.x1) / 2, y0, (r.z0 + r.z1) / 2, r.x1 - r.x0, y1 - y0, r.z1 - r.z0, role, extra);
  const top = p.y + p.h;
  const tall = p.h >= 2;
  const simple = (g: number, role: 'trim' | 'wood'): BuiltPost => {
    const r = grown(g, g);
    return { pieces: [box(r, p.y, top, role)], reach: r, plan: r };
  };
  switch (look) {
    case 'square':
      return simple(0.1, 'trim');
    case 'timber':
      return simple(0.06, 'wood');
    case 'pillar': {
      if (!tall) return buildPost(p, 'square');
      const shaft = grown(0.08, 0.2);
      const foot = grown(0.2, 0.2);
      return { pieces: [box(foot, p.y, p.y + 0.3, 'trim'), box(shaft, p.y + 0.3, top - 0.25, 'stone'), box(foot, top - 0.25, top, 'trim')], reach: foot, plan: foot };
    }
    case 'round': {
      const cx = (c.x0 + c.x1) / 2;
      const cz = (c.z0 + c.z1) / 2;
      const s = Math.max(c.x1 - c.x0, c.z1 - c.z0) + 0.1;
      const half = (s * Math.SQRT2) / 2 + (tall ? 0.04 : 0);
      const all = { x0: cx - half, x1: cx + half, z0: cz - half, z1: cz + half };
      const room = p.fit(all, c);
      if (room.x0 > all.x0 + 1e-6 || room.x1 < all.x1 - 1e-6 || room.z0 > all.z0 + 1e-6 || room.z1 < all.z1 - 1e-6) return buildPost(p, 'square');
      const foot = tall ? 0.3 : 0;
      const head = tall ? 0.25 : 0;
      const shaft = [0, 1, 2, 3].map((k) => block(cx, p.y + foot, cz, s, p.h - foot - head, s, 'stone', k ? { yaw: r3((k * Math.PI) / 8) } : {}));
      const core = { x0: cx - s / 2, x1: cx + s / 2, z0: cz - s / 2, z1: cz + s / 2 };
      if (!tall) return { pieces: shaft, reach: core, plan: all };
      return { pieces: [box(all, p.y, p.y + foot, 'trim'), ...shaft, box(all, top - head, top, 'trim')], reach: core, plan: all };
    }
    case 'quoin': {
      const g = 0.05;
      const L = 0.45;
      const core = grown(g, g);
      const pieces = [box(core, p.y, top, 'trim')];
      const reach = { ...core };
      const n = Math.max(2, Math.round(p.h / 0.5));
      const step = p.h / n;
      // Each full wall's stones beyond the corner: a quoin on alternate courses, the wall's stone on the others.
      p.arms.forEach((a, ai) => {
        if (!a.full) return;
        const band: Rect =
          a.dir === 'E' ? { x0: core.x1, x1: core.x1 + L, z0: c.z0, z1: c.z1 }
          : a.dir === 'W' ? { x0: core.x0 - L, x1: core.x0, z0: c.z0, z1: c.z1 }
          : a.dir === 'N' ? { x0: c.x0, x1: c.x1, z0: core.z1, z1: core.z1 + L }
          : { x0: c.x0, x1: c.x1, z0: core.z0 - L, z1: core.z0 };
        if (a.dir === 'E') reach.x1 = band.x1;
        if (a.dir === 'W') reach.x0 = band.x0;
        if (a.dir === 'N') reach.z1 = band.z1;
        if (a.dir === 'S') reach.z0 = band.z0;
        const across = a.dir === 'E' || a.dir === 'W' ? { ...band, z0: band.z0 - g, z1: band.z1 + g } : { ...band, x0: band.x0 - g, x1: band.x1 + g };
        const stone = p.fit(across, band);
        for (let i = 0; i < n; i++) {
          const y0 = p.y + i * step;
          const y1 = i === n - 1 ? top : y0 + step;
          pieces.push((i + ai) % 2 === 0 ? box(stone, y0, y1, 'trim') : box(band, y0, y1, 'stone'));
        }
      });
      return { pieces, reach, plan: reach };
    }
  }
}

/** A storey's posts as built, within `budget` parts: quoins and columns fall back to square posts, then posts stop. */
function buildPosts(specs: readonly PostSpec[], budget: number): BuiltPost[] {
  if (budget <= 0) return [];
  const full = specs.map((p) => buildPost(p));
  if (full.reduce((n, p) => n + p.pieces.length, 0) <= budget) return full;
  return specs.slice(0, budget).map((p) => buildPost(p, p.look === 'timber' ? 'timber' : 'square'));
}

/** The flat roof's parapet: its height over the roof and its thickness. */
export const PARAPET = { height: 1, thickness: 0.3 } as const;

export type Bay = readonly [number, number];
export const bayKey = (x: number, y: number): string => `${x},${y}`;
export const parseBay = (k: string): [number, number] => k.split(',').map(Number) as [number, number];
export const OPPOSITE: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };
const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];

// ---------------------------------------------------------------- the bay grid on the map

/** The map bay a point (metres) is in: bay B spans 4B − 4 … 4B (cell c is bays 2c and 2c + 1). */
export const mapBayAt = (x: number, z: number): [number, number] => [Math.floor(x / BAY) + 1, Math.floor(z / BAY) + 1];
/** A map bay's centre (metres). */
export const mapBayCentre = (bx: number, by: number): [number, number] => [bx * BAY - BAY / 2, by * BAY - BAY / 2];
/** The cell a map bay is in. */
export const bayCell = (bx: number, by: number): [number, number] => [Math.floor(bx / 2), Math.floor(by / 2)];

/** The nearest bay edge to a point (metres): the bay it is in and its side nearest the point. */
export function mapBayEdgeAt(x: number, z: number): { bay: [number, number]; side: Side; along: number } {
  const bay = mapBayAt(x, z);
  const [cx, cz] = mapBayCentre(bay[0], bay[1]);
  const dx = x - cx;
  const dz = z - cz;
  const side: Side = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'E' : 'W') : dz > 0 ? 'N' : 'S';
  // How far along the edge from its middle (−2 … 2), east or north positive.
  const along = side === 'N' || side === 'S' ? dx : dz;
  return { bay, side, along };
}

/** The nearest bay corner to a point (metres), as a map bay whose south-west corner it is. */
export const mapBayCornerAt = (x: number, z: number): [number, number] => [Math.round(x / BAY) + 1, Math.round(z / BAY) + 1];

// ---------------------------------------------------------------- edges

/**
 * A bay edge as a line on the grid, whichever bay names it: `h` runs east-west between bay rows y − 1 and y (the N side
 * of (x, y − 1), the S side of (x, y)); `v` runs north-south between bay columns x − 1 and x.
 */
export interface GridEdge {
  o: 'h' | 'v';
  x: number;
  y: number;
}
export const gridEdgeOf = (bx: number, by: number, side: Side): GridEdge =>
  side === 'N' ? { o: 'h', x: bx, y: by + 1 } : side === 'S' ? { o: 'h', x: bx, y: by } : side === 'E' ? { o: 'v', x: bx + 1, y: by } : { o: 'v', x: bx, y: by };
export const gridEdgeKey = (e: GridEdge): string => `${e.o}${e.x},${e.y}`;
/** A grid edge from its key (gridEdgeKey). */
export function parseGridEdgeKey(k: string): GridEdge {
  const [x, y] = k.slice(1).split(',').map(Number) as [number, number];
  return { o: k[0] as 'h' | 'v', x, y };
}
/** The two bays an edge is between: [the one whose N or E side it is, the one whose S or W side it is]. */
export const gridEdgeBays = (e: GridEdge): [[number, number, Side], [number, number, Side]] =>
  e.o === 'h' ? [[e.x, e.y - 1, 'N'], [e.x, e.y, 'S']] : [[e.x - 1, e.y, 'E'], [e.x, e.y, 'W']];

/** A stored edge key ("bx,by:S") as a grid edge. */
export function parseEdgeKey(k: string): GridEdge {
  const [b, s] = k.split(':') as [string, Side];
  const [x, y] = parseBay(b);
  return gridEdgeOf(x, y, s);
}

/**
 * The key a building stores an edge under, given its bays on that storey: the bay inside; between two of its bays, the
 * one whose N or E side it is. Null when neither bay is the building's.
 */
export function canonicalEdgeKey(bays: ReadonlySet<string>, e: GridEdge): string | null {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  if (inA) return `${bayKey(a[0], a[1])}:${a[2]}`;
  if (inB) return `${bayKey(b[0], b[1])}:${b[2]}`;
  return null;
}

/** An edge's style and anchor, whichever way it is stored. */
export const edgeStyleOf = (e: BuildingEdge): { style: BuildingEdgeStyle; corner: boolean } => (typeof e === 'string' ? { style: e, corner: false } : { style: e.style, corner: e.anchor === 'corner' });
/** (v66) The door set on an edge's card (its kind, lock, how it opens), if any. */
export const edgeDoorOf = (e: BuildingEdge | undefined): BuildingDoor | undefined => (e && typeof e === 'object' ? e.door : undefined);
/** What a new doorway's door is told: opened and shut by hand. (A doorway that says nothing opens as one walks up: all there were before 2026-12-30.) */
export const HAND_DOOR: BuildingDoor = { press: true };
/** Whether a doorway's door is just that: nothing chosen for it. */
export const isPlainDoor = (d: BuildingDoor | undefined): boolean => !!d && d.press === true && Object.keys(d).length === 1;
/** An edge's choice from its style, anchor and door: the plain style id when it has neither. */
export function edgeChoice(style: BuildingEdgeStyle, corner: boolean, door?: BuildingDoor): BuildingEdge {
  const d = door && Object.keys(door).length ? door : undefined;
  if (!corner && !d) return style;
  return { style, ...(corner ? { anchor: 'corner' as const } : {}), ...(d ? { door: d } : {}) };
}

/** The edges re-keyed for the storey's bays as they are now (after bays are added or taken out): edges no bay touches go. */
export function rekeyEdges(bays: ReadonlySet<string>, edges: Readonly<Record<string, BuildingEdge>> | undefined): Record<string, BuildingEdge> {
  const out: Record<string, BuildingEdge> = {};
  for (const [k, v] of Object.entries(edges ?? {})) {
    const key = canonicalEdgeKey(bays, parseEdgeKey(k));
    if (key) out[key] = v;
  }
  return sortRecord(out);
}

export function sortRecord<V>(r: Record<string, V>): Record<string, V> {
  return Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** Whether an edge is on the storey's outline (one side inside the building). */
export function isOutline(bays: ReadonlySet<string>, e: GridEdge): boolean {
  const [a, b] = gridEdgeBays(e);
  return bays.has(bayKey(a[0], a[1])) !== bays.has(bayKey(b[0], b[1]));
}

/**
 * What stands on an edge of a storey: its stored choice, else (derived) a wall on the outline and nothing between two
 * of the building's bays. `none`: no wall (open plan, or an outline edge left open).
 */
export function edgeAt(storey: Pick<BuildingStorey, 'edges'>, bays: ReadonlySet<string>, e: GridEdge): { style: BuildingEdgeStyle | 'none'; corner: boolean; stored: boolean; door?: BuildingDoor } {
  const key = canonicalEdgeKey(bays, e);
  if (!key) return { style: 'none', corner: false, stored: false };
  const v = storey.edges?.[key];
  if (v !== undefined) {
    const s = edgeStyleOf(v);
    const door = edgeDoorOf(v);
    return { style: s.style === 'open' ? 'none' : s.style, corner: s.corner, stored: true, ...(door ? { door } : {}) };
  }
  return { style: isOutline(bays, e) ? 'wall' : 'none', corner: false, stored: false };
}

/** The next edge along the same line (east for `h`, north for `v`): where a corner-anchored opening's other half is. */
export const nextAlong = (e: GridEdge): GridEdge => (e.o === 'h' ? { o: 'h', x: e.x + 1, y: e.y } : { o: 'v', x: e.x, y: e.y + 1 });
export const prevAlong = (e: GridEdge): GridEdge => (e.o === 'h' ? { o: 'h', x: e.x - 1, y: e.y } : { o: 'v', x: e.x, y: e.y - 1 });

/** Which side of a grid edge is inside: +1 (the N/E bay's side, i.e. toward −y/−x... the first bay), −1 the second, 0 both. */
export function insideOf(bays: ReadonlySet<string>, e: GridEdge): 1 | -1 | 0 {
  const [a, b] = gridEdgeBays(e);
  const inA = bays.has(bayKey(a[0], a[1]));
  const inB = bays.has(bayKey(b[0], b[1]));
  return inA && inB ? 0 : inA ? 1 : -1;
}

/** How wide an edge style's opening is laid out on a side `half` m each way: false when its fixed pieces don't fit. */
export function styleFits(style: BuildingEdgeStyle, half: number): boolean {
  if (style === 'open' || style === 'wall') return true;
  // Pieces laid out from a side's ends ("-half", "half") come out back to front when the opening is wider than the side.
  return edgeSegments(style, half, STOREY).every(([u0, u1]) => u1 - u0 > -1e-6);
}

/**
 * Why an opening can't go on an edge (null: it can): the edge must have a wall (an outline edge, or an inner wall);
 * corner-anchored, the next edge along must be a wall of the same kind; the style must fit the length it gets.
 */
export function openingRefusal(storey: BuildingStorey, e: GridEdge, style: BuildingEdgeStyle, corner: boolean, buildsWall = false, bays: ReadonlySet<string> = new Set(storey.bays)): string | null {
  const here = edgeAt(storey, bays, e);
  if (!canonicalEdgeKey(bays, e)) return 'Openings go in a building’s walls: draw a Room or Floor first';
  // (`buildsWall`: the Build tool's Opening asks, which builds the wall with it where an edge inside the building has none.)
  if (here.style === 'none' && !isOutline(bays, e) && !buildsWall) return 'No wall here: draw a Wall first, then the opening in it';
  if (corner) {
    const n = nextAlong(e);
    const there = edgeAt(storey, bays, n);
    if (!canonicalEdgeKey(bays, n) || insideOf(bays, n) !== insideOf(bays, e) || (there.style === 'none' && !isOutline(bays, n) && !buildsWall)) return 'At a bay corner an opening spans two bays of wall, and this wall stops here: point at the middle of the bay for a one-bay opening';
  }
  if (!styleFits(style, corner ? BAY : BAY / 2)) return corner ? 'Too wide for two bays of wall' : 'Too wide for one bay: put it at a bay corner (it then spans two bays)';
  // (MapMaker 2b, Dig basement) A basement's outer walls hold back the ground: no windows in them.
  if (storey.z < 0 && isOutline(bays, e) && (buildsWall ? isWindow(style) : WINDOWS_2B.has(style))) return 'A basement’s outer walls hold back the ground: no windows (a door or arch leads to a basement beside it)';
  return null;
}

/**
 * The edge whose opening one sees on this one: the edge before it along, where an opening on the bay corner between the two
 * spans both (it is drawn over whatever is stored here); else the edge itself.
 */
export function openingEdge(storey: BuildingStorey, bays: ReadonlySet<string>, e: GridEdge): GridEdge {
  const before = prevAlong(e);
  const { style, corner } = edgeAt(storey, bays, before);
  return corner && style !== 'none' && style !== 'wall' && !openingRefusal(storey, before, style, true) ? before : e;
}

/** Whether an edge style is a window: an opening with a sill (MapMaker 2b: none in a basement's outer walls). */
export const isWindow = (style: BuildingEdgeStyle): boolean => style !== 'open' && (shapeOf(style)?.openings ?? []).some(([, , sill]) => sill > 0);
/**
 * The windows 2b knew. Until 2026-12-25 the tool, too, went by this list and let the rest into a basement's outer walls
 * (BASEMENT-WINDOWS); a basement saved with one of them is drawn as it was.
 */
const WINDOWS_2B: ReadonlySet<BuildingEdgeStyle> = new Set(['window', 'window_arched', 'window_sash', 'windows', 'slit']);

/** Whether a body passes an edge of this style (MapMaker 2b's Walkable check): no wall, a doorway or an arch; not a wall, window, half wall or railing. */
export const passable = (style: BuildingEdgeStyle | 'none'): boolean => !!PORT_KIND[style] || style === 'open';

// ---------------------------------------------------------------- derive

/** A stair's bays on its bottom storey (its socket, buildingShapes.ts socketBays): the bottom bay first. */
export function stairBays(s: { kind: string; bay: string; dir: Side; turn?: 'left'; long?: true; wide?: true }): [number, number][] {
  return socketBays(s as Parameters<typeof socketBays>[0]);
}

/** Where a building's storey is open over a stair below it (the stairwell): bay keys per storey z. */
export function stairwells(b: Pick<BuildingData, 'storeys'>): Map<number, Set<string>> {
  const out = new Map<number, Set<string>>();
  for (const st of b.storeys)
    for (const s of st.stairs ?? [])
      for (let k = 1; k <= (s.storeys ?? 1); k++) {
        const set = out.get(st.z + k) ?? new Set<string>();
        for (const [x, y] of wellBays(s)) set.add(bayKey(x, y));
        out.set(st.z + k, set);
      }
  return out;
}

/** A ladder's hatch in a floor it passes: 1.6 m along the ladder's side, from the wall's face to 1.7 m out. */
export const LADDER_HATCH = { width: 1.6, near: BUILD_WALL / 2, far: 1.7 } as const;

/**
 * The floors a ladder of several storeys passes, where the storey's floor runs on past its bay (a floored bay beside
 * it, nothing on the edge between): the floor is laid over its bay too, but for a hatch round the ladder, with no
 * rails, so a jump off the ladder lands on that floor and walking into the hatch takes the ladder. Bay key → the
 * ladder's side, per storey z. (A ladder standing alone or up an outside wall has no floor to meet: none.)
 */
export function ladderHatches(b: Pick<BuildingData, 'storeys'>): Map<number, Map<string, Side>> {
  const out = new Map<number, Map<string, Side>>();
  const wells = stairwells(b);
  for (const st of b.storeys)
    for (const s of st.stairs ?? []) {
      if (s.kind !== 'ladder') continue;
      const [x, y] = parseBay(s.bay);
      for (let k = 1; k < (s.storeys ?? 1); k++) {
        const at = b.storeys.find((q) => q.z === st.z + k);
        if (!at?.bays.includes(s.bay)) continue;
        const bays = new Set(at.bays);
        const well = wells.get(at.z);
        const meets = SIDES.some((side) => flooredOn(at, well, bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1])) && edgeAt(at, bays, gridEdgeOf(x, y, side)).style === 'none');
        if (!meets) continue;
        const m = out.get(at.z) ?? new Map<string, Side>();
        m.set(s.bay, s.dir);
        out.set(at.z, m);
      }
    }
  return out;
}

/** Bays merged into rectangles, row by row (fewer slabs): [x0, y0, x1, y1] inclusive. */
export function bayRects(bays: Iterable<string>): [number, number, number, number][] {
  const left = new Set(bays);
  const sorted = [...left].map(parseBay).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const out: [number, number, number, number][] = [];
  for (const [x, y] of sorted) {
    if (!left.has(bayKey(x, y))) continue;
    let x1 = x;
    while (left.has(bayKey(x1 + 1, y))) x1++;
    let y1 = y;
    const rowFull = (yy: number) => {
      for (let xx = x; xx <= x1; xx++) if (!left.has(bayKey(xx, yy))) return false;
      return true;
    };
    while (rowFull(y1 + 1)) y1++;
    for (let yy = y; yy <= y1; yy++) for (let xx = x; xx <= x1; xx++) left.delete(bayKey(xx, yy));
    out.push([x, y, x1, y1]);
  }
  return out;
}

type DoorPart = Extract<SetPiecePart, { kind: 'door' }>;

/** A wall run in plan: along x (`h`) or z (`v`), from a to b along it, its thickness from c0 to c1 across it. */
/** How far an opening's trim stands out from its wall's faces, at most (m): a wall stopping that near is across it. */
const TRIM_PROUD = 0.2;

interface Run {
  /** (v69) The grid edge it stands on (its first): its parts' address. */
  gk: string;
  o: 'h' | 'v';
  a: number;
  b: number;
  c0: number;
  c1: number;
  /** Its opening (none: a plain wall): style, and its middle along the run. */
  opening?: { style: BuildingEdgeStyle; at: number; half: number; door?: BuildingDoor };
  /** Where its block is split (the opening's block between, plain blocks either side): its trim would run into a wall across. */
  split?: [number, number];
  /** Bottom and height (m, from the placement's level). */
  y: number;
  h: number;
  /** Its style (v63: joints and caps read it), and its ends on the grid before plain corners cut them (m). */
  style: BuildingEdgeStyle;
  ga: number;
  gb: number;
  /** The line it stands on (m, across). */
  line: number;
}

/** An opening's trim pieces along its run (frames, the ring as turned): each one's middle and reach either side of it, from the opening's middle. */
function trimReaches(style: BuildingEdgeStyle, half: number, h: number, wall: number): { mid: number; reach: number }[] {
  if (style === 'open') return [];
  // (The pieces as the wall's block draws them: map/blockDoorways.ts, its own thickness.)
  return edgeTrimBoxes(style, half, h, true, 'all', { wall, bare: true, frames: 'both' }).map((p) => {
    const t = p.tilt ?? 0;
    return { mid: (p.u0 + p.u1) / 2, reach: ((p.u1 - p.u0) / 2) * Math.abs(Math.cos(t)) + ((p.y1 - p.y0) / 2) * Math.abs(Math.sin(t)) };
  });
}

/** The stretches a style of several openings leaves between them (the wall between Twin windows), along the run from its middle. */
const piersOf = (style: BuildingEdgeStyle): [number, number][] => {
  const openings = style === 'open' ? [] : (shapeOf(style)?.openings ?? []);
  return openings.slice(1).map(([u0], i) => [openings[i]![1], u0]);
};
/** Whether a wall across has room between the windows of a style over two bays, with their frames either side of it. */
const roomForWall = (style: BuildingEdgeStyle): boolean => piersOf(style).some(([u0, u1]) => u1 - u0 >= BUILD_WALL + 2 * TRIM_PROUD);

/**
 * Where along the stretch a..b (between the faces of the walls across its run) an opening goes: where it is, or moved
 * just far enough for its trim to stay in the stretch; in the stretch's middle when the stretch is too short for it
 * (the run's block is then split where its trim meets those walls: below).
 */
function fitAlong(o: { style: BuildingEdgeStyle; at: number; half: number }, a: number, b: number, h: number, wall: number): number {
  if (o.style === 'open') return o.at;
  let reach = 0;
  for (const p of trimReaches(o.style, o.half, h, wall)) reach = Math.max(reach, Math.abs(p.mid) + p.reach);
  return 2 * reach <= b - a ? Math.min(Math.max(o.at, a + reach), b - reach) : (a + b) / 2;
}

/**
 * Edge styles whose opening is a doorway a door hangs in (a door part is added in it), and the door it has while no
 * kind is chosen on the wall's card ("From the building's look"): the arched doorway its Arched door, the one leaf that
 * fits it; the square one the door of the building's look (`{ role: 'door' }`: Collegiate's oak door, Military's blast
 * door, Frontier's saloon doors), given its kind as the piece is placed (map/setPieces.ts setPieceParts).
 * (A Room doorway is an opening without one, as it always was; where its edge has a `door`, one of its own size hangs in it.)
 */
const DOOR_LEAF: Partial<Record<BuildingEdgeStyle, NonNullable<DoorPart['style']>>> = { door: { role: 'door' }, door_arched: 'arched', door_gothic: 'chapel', door_round: 'chapel' };
/** The door of a Room doorway while no kind is chosen. */
export const ROOM_LEAF = 'oak' as const;
/** (v68) Porch steps under a raised ground floor: riser and tread (m), and how far the base and steps go into the ground. */
export const PLINTH_RISE = 0.25;
export const PLINTH_TREAD = 0.5;
const PLINTH_FOOT = 0.25;
/** The plinth heights the card offers (m). */
export const PLINTH_HEIGHTS = [0.25, 0.5, 0.75, 1, 1.25, 1.5] as const;

/** Openings a body passes through: the building's ports (`door` for doorways, `opening` for the rest). */
const PORT_KIND: Partial<Record<BuildingEdgeStyle | 'none', 'door' | 'opening'>> = {
  door: 'door',
  door_arched: 'door',
  door_gothic: 'door',
  door_round: 'door',
  door_room: 'door',
  wide: 'opening',
  arch: 'opening',
  arch_segmental: 'opening',
  arch_round: 'opening',
  arch_twin: 'opening',
  arch_grand: 'opening',
  gate_arch: 'opening',
  broken: 'opening',
  none: 'opening',
};

/**
 * (v69) The rules whose parts wear their storey's style (docs/MAPMAKER_DRESS.md section 4: its walls, floor and posts;
 * step 3.3: the parapet on the top storey's walls, and a pitched roof's walled gable ends, the roof's `stone` parts).
 */
const STOREY_STYLED: ReadonlySet<string> = new Set(['floor', 'wall', 'opening', 'corner', 'parapet']);
/** Whether a part of this rule in this role wears its storey's style (and so names its storey, above the ground). */
export const storeyStyled = (rule: PartRule, role: string): boolean => STOREY_STYLED.has(rule) || (rule === 'roof' && role === 'stone');

/** What deriveBuilding makes: the piece's parts, footprint and ports. */
export interface DerivedBuilding {
  parts: SetPiecePart[];
  footprint: SetPieceDefinition['footprint'];
  ports: SetPiecePort[];
  /** (v63) Every joint and post, per storey: its corner, the look it is drawn in (null: none), whether one comes there by itself. */
  posts: StoreyPost[];
  /** The posts under the storeys standing in the air (supportParts). */
  supports: SupportPost[];
  /** (MapMaker 2b) The rule that made each part, by its index in `parts` ("Why this shape?", the hover card). */
  rules: PartRule[];
  /**
   * (v69; docs/MAPMAKER_DRESS.md section 6) Each part's addresses, by its index in `parts`: what paint and hiding are
   * stored by (`building.paint`, `building.hide`), so they stay on their part through any edit. `<storey>:<what>:<where>`
   * (`1:wall:h3,2`: the wall on that bay side of storey 1), `#n` for the nth part made there (an opening's blocks). A
   * floor or ceiling slab answers to one address a bay it covers (painting it paints each); the first is its own.
   */
  addresses: string[][];
  /** (LONG-BUILDING) For one section of a building in several: which of the parts are its own; the others stand in the sections beside it. */
  mine?: boolean[];
}

/** The rules a building's parts come from (MapMaker 2b's "Why this shape?"): each derived part names one. */
export type PartRule = 'floor' | 'wall' | 'opening' | 'door' | 'corner' | 'ceiling' | 'roof' | 'parapet' | 'stair' | 'rail' | 'support' | 'thing';
/** Whether a building has an adapting rule on (v65: `off` lists the ones turned off). */
export const ruleOn = (b: Pick<BuildingData, 'off'>, rule: AdaptRule): boolean => !b.off?.includes(rule);

/** A storey's joint or post (DerivedBuilding.posts): `joint` where walls meet, `auto` where a post comes by itself. */
export interface StoreyPost {
  z: number;
  key: string;
  look: PostLook | null;
  auto: boolean;
  joint: boolean;
}

/** A post under a storey standing in the air (DerivedBuilding.supports): the storey it carries, its corner, and how high its foot stands (m over the datum). */
export interface SupportPost {
  z: number;
  key: string;
  foot: number;
}

/** The rules whose parts come out differently beside a wall left to a neighbour: the wall across it, the corner's post, the parapet over it. */
const BESIDE: ReadonlySet<PartRule> = new Set(['wall', 'opening', 'corner', 'parapet']);
const aloneCache = new WeakMap<BuildingData, Map<RulesAge, ReadonlyMap<string, readonly BlockPart[]>>>();
/** The blocks these rules (and a sloped roof's) make at each site in the structure standing alone, the ones left out by hand too: the nth is `site#n`. */
export function blocksAlone(b: BuildingData, age: RulesAge = 0): ReadonlyMap<string, readonly BlockPart[]> {
  const held = aloneCache.get(b) ?? new Map<RulesAge, ReadonlyMap<string, readonly BlockPart[]>>();
  const kept = held.get(age);
  if (kept) return kept;
  const { paint: _p, hide: _h, ...bare } = b;
  void _p;
  void _h;
  const d = deriveBuilding(bare, undefined, age);
  const sites = new Map<string, BlockPart[]>();
  d.parts.forEach((q, i) => {
    if (q.kind !== 'block' || !(BESIDE.has(d.rules[i]!) || d.rules[i] === 'roof')) return;
    const [site, number] = d.addresses[i]![0]!.split('#') as [string, string?];
    const n = Number(number ?? 0);
    const there = sites.get(site) ?? [];
    // (A parapet over 64 m is laid in several blocks under one number, blockLengths: one again here, as `add` numbers it.)
    there[n] = there[n] ? together(there[n]!, q) : q;
    sites.set(site, there);
  });
  aloneCache.set(b, held.set(age, sites));
  return sites;
}
type Room = { min: number[]; max: number[] };
const roomOf = ({ position: [x, y, z], size: [w, h, d] }: BlockPart): Room => ({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2] });
/** Two blocks laid end to end, as the one they were cut from. */
const together = (p: BlockPart, q: BlockPart): BlockPart => {
  const [a, b] = [roomOf(p), roomOf(q)];
  const [x0, y0, z0] = a.min.map((v, k) => Math.min(v, b.min[k]!)) as [number, number, number];
  const [x1, y1, z1] = a.max.map((v, k) => Math.max(v, b.max[k]!)) as [number, number, number];
  return { ...p, position: [(x0 + x1) / 2, y0, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0] };
};
const volume = (r: Room): number => r.min.reduce((v, lo, k) => v * Math.max(0, r.max[k]! - lo), 1);
/**
 * Which of a site's blocks in the structure standing alone (`there`) a block `q` of a copy that leaves walls stands
 * for: its number, so both answer to one address. The one it shares the most room with, an opening's block before a
 * plain one (two may stand for one: a parapet with a neighbour along its middle). Nothing there where it stands (the
 * post at a wall's end that is free only on this copy): it counts on from the last; `i`: how many were made here before it.
 */
function numberAlone(there: readonly BlockPart[], q: BlockPart, i: number): number {
  const a = roomOf(q);
  let best = there.length + i;
  let most = 0;
  there.forEach((w, n) => {
    const b = roomOf(w);
    const common = volume({ min: a.min.map((v, k) => Math.max(v, b.min[k]!)), max: a.max.map((v, k) => Math.min(v, b.max[k]!)) });
    if (common < Math.min(volume(a), volume(b)) / 2) return;
    const like = common / (volume(a) + volume(b) - common) + (!q.doorways === !w.doorways && (q.yaw ?? 0) === (w.yaw ?? 0) ? 1 : 0);
    if (like > most + 1e-9) [best, most] = [n, like];
  });
  return best;
}

/**
 * Derive a building's parts, footprint and ports from its stored choices (pure, deterministic, per building). Parts:
 * floor slabs (bays merged into rectangles; stairwells left open), walls on every edge that has one (a block each; an
 * opening is the block's doorway in that style), doors in doorways, the roof slab over every bay with no storey above
 * and its parapet, the stairs' treads (or a ladder). `age`: by the rules of then (deriveStored).
 */
export function deriveBuilding(b: BuildingData, leave?: ReadonlyMap<number, ReadonlySet<string>>, age: RulesAge = 0, part?: BuildingPart): DerivedBuilding {
  // (LONG-BUILDING) One section of a building in several: only its storeys are worked out, and under a floor of its
  // that hangs the slabs below it, which its supports stand on.
  const ownZs = part && new Set([...part.own].map((k) => Number(k.slice(0, k.indexOf('|')))));
  const mine: boolean[] = [];
  const storeyBays = new Map(b.storeys.map((s) => [s.z, new Set(s.bays)] as const));
  const parts: SetPiecePart[] = [];
  const rules: PartRule[] = [];
  const addresses: string[][] = [];
  // (v69) Paint and hiding by address. A part made at `site` is `site`, the next ones there `site#1`, `site#2`…; a
  // hidden one is not made, a painted block wears its paint (written into the part: a parts-only reader plays it).
  const made = new Map<string, number>();
  const hidden = new Set(b.hide ?? []);
  const paintAt = b.paint ?? {};
  const styledStoreys = new Set(b.storeys.filter((s) => s.style).map((s) => s.z));
  // On a copy that leaves walls to its neighbours a part keeps the number it has in the structure standing alone, so
  // paint and a part left out are on the same part of every copy.
  const alone = leave?.size ? blocksAlone(b, age) : null;
  // (Null: a number no part has.)
  const add = (rule: PartRule, site: string | readonly string[], ...ps: (SetPiecePart | null)[]) => {
    const [first, ...more] = typeof site === 'string' ? [site] : site;
    for (const q of ps) {
      const i = made.get(first!) ?? 0;
      made.set(first!, i + 1);
      if (!q) continue;
      const n = alone && q.kind === 'block' && BESIDE.has(rule) ? numberAlone(alone.get(first!) ?? [], q, i) : i;
      const at = n ? `${first}#${n}` : first!;
      if (hidden.has(at)) continue;
      const its = !part || partOwns(part.own, storeyBays, first!, q);
      const paint = paintAt[at];
      if (paint && q.kind === 'block' && !q.glass) {
        q.material = paint.material;
        q.tint = paint.tint ?? null;
      } else if (q.kind === 'block' && q.material && typeof q.material === 'object' && storeyStyled(rule, q.material.role)) {
        // (v69) A storey in a style of its own: its walls, floor and posts say which storey they are, so the game
        // gives them that style's roles (map/setPieces.ts) without knowing how the building was derived. (Step 3.3)
        // So do every storey's above the ground: a style's `upper` rule reaches them, whatever style it is.
        const z = Number(first!.slice(0, first!.indexOf(':')));
        if (styledStoreys.has(z) || z > 0) q.material = { role: q.material.role, storey: z };
      }
      // (A block too long for a map is laid in several: one part still, each of them answering to its addresses.)
      for (const piece of q.kind === 'block' ? blockLengths(q) : [q]) {
        parts.push(piece);
        rules.push(rule);
        addresses.push(n ? [at] : [at, ...more]);
        if (part) mine.push(its);
      }
    }
  };
  // (v69) Slabs are painted a bay at a time: bays with the same paint merge into rectangles, so a slab splits only
  // where its bays' paint differs, and a hidden bay's slab is left out.
  const slabGroups = (z: number, what: string, bays: readonly string[]): [number, number, number, number, string[]][] => {
    const groups = new Map<string, string[]>();
    for (const k of bays) {
      const at = `${z}:${what}:${k}`;
      if (hidden.has(at)) continue;
      // (A slab ends at a cut between two sections: each lays its own.)
      const g = (paintAt[at] ? JSON.stringify(paintAt[at]) : '') + (part && !part.own.has(`${z}|${k}`) ? '|' : '');
      groups.set(g, [...(groups.get(g) ?? []), k]);
    }
    const out: [number, number, number, number, string[]][] = [];
    for (const g of groups.values()) {
      for (const [x0, y0, x1, y1] of bayRects(g)) {
        const sites: string[] = [];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) sites.push(`${z}:${what}:${bayKey(x, y)}`);
        out.push([x0, y0, x1, y1, sites]);
      }
    }
    return out.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
  };
  const wells = stairwells(b);
  const hatches = ladderHatches(b);
  const byZ = new Map(b.storeys.map((s) => [s.z, s] as const));
  const baysOf = (z: number) => new Set(byZ.get(z)?.bays ?? []);
  const ports = new Map<string, SetPiecePort>();
  const T = BUILD_WALL;
  const postPieces: BlockPart[] = [];
  const postSites: string[] = [];
  const postList: StoreyPost[] = [];
  const zsAll = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
  // (The piece's top: posts never stand over it.)
  const topY = (Math.max(...zsAll, 0) + 1 + (b.roof === 'none' ? 0 : 1)) * STOREY;

  // (v68) A raised ground floor: the cells its steps reach out into join the footprint.
  const plinth = b.plinth ?? 0;
  const stepCells = new Map<string, [number, number]>();

  const hangs = part && ruleOn(b, 'supports') ? Math.max(-Infinity, ...[...ownZs!].filter((z) => hangingBays(b, z).some((k) => part.own.has(`${z}|${k}`)))) : -Infinity;
  for (const st of [...b.storeys].sort((p, q) => p.z - q.z)) {
    const bays = new Set(st.bays);
    if (!bays.size) continue;
    const other = !!ownZs && !ownZs.has(st.z);
    if (other && st.z >= hangs) continue;
    const left = leave?.get(st.z);
    const y0 = st.z * STOREY;
    const above = baysOf(st.z + 1);
    // (v62, free building) the storey above's bays with no floor: no slab of theirs over this storey there.
    const aboveBare = new Set(byZ.get(st.z + 1)?.noFloor ?? []);
    const aboveFloored = (k: string) => above.has(k) && !aboveBare.has(k);
    // Floors: every bay but the stairwells over a stair below and the bays whose floor is taken out (v62).
    const well = wells.get(st.z) ?? new Set<string>();
    const bare = new Set(st.noFloor ?? []);
    // (v76) Bays with a hole in part of their floor are laid by their quarters, below.
    const holed = new Map((st.holes ?? []).filter((q) => bays.has(q.bay) && !well.has(q.bay) && !bare.has(q.bay) && !hatches.get(st.z)?.has(q.bay)).map((q) => [q.bay, q.at] as const));
    for (const [x0, yy0, x1, yy1, sites] of slabGroups(st.z, 'floor', [...bays].filter((k) => !well.has(k) && !bare.has(k) && !holed.has(k)))) {
      const w = (x1 - x0 + 1) * BAY;
      const d = (yy1 - yy0 + 1) * BAY;
      add('floor', sites, block((x0 - 1) * BAY + w / 2, y0 - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, 'floor'));
      // (v68) The plinth: a solid base under the ground storey's floor, down to a little under the ground outside.
      if (plinth > BUILD_SLAB && st.z === 0) add('floor', `0:plinth:${bayKey(x0, yy0)}`, block((x0 - 1) * BAY + w / 2, -plinth - PLINTH_FOOT, (yy0 - 1) * BAY + d / 2, w, r3(plinth + PLINTH_FOOT - BUILD_SLAB), d, 'stone'));
    }
    // (v76) A floor with a hole: the bay's quarters left, two side by side as one slab.
    for (const [k, at] of holed) {
      const [bx, by] = parseBay(k);
      add('floor', `${st.z}:floor:${k}`, ...holeSlabs(at).map(([qx0, qz0, qx1, qz1]) => block((bx - 1) * BAY + (qx0 + qx1) / 2, y0 - BUILD_SLAB, (by - 1) * BAY + (qz0 + qz1) / 2, qx1 - qx0, BUILD_SLAB, qz1 - qz0, 'floor')));
    }
    // A tall ladder's hatch: the floor it passes, laid over its bay but for the hole round the ladder.
    for (const [k, dir] of hatches.get(st.z) ?? []) {
      const [bx, by] = parseBay(k);
      const [cx, cz] = [bx * BAY - BAY / 2, by * BAY - BAY / 2];
      const [dx, dz] = SIDE_DIRS[dir];
      const H = BAY / 2;
      const [u0, u1, hv] = [H - LADDER_HATCH.far, H - LADDER_HATCH.near, LADDER_HATCH.width / 2];
      // (Along the ladder's side u, across it v: the far part, the strip under the wall line, and one each side of the hole.)
      const slab = (ua: number, ub: number, va: number, vb: number): BlockPart => {
        const [uc, vc, ul, vl] = [(ua + ub) / 2, (va + vb) / 2, ub - ua, vb - va];
        return dx !== 0 ? block(r3(cx + dx * uc), y0 - BUILD_SLAB, r3(cz + vc), r3(ul), BUILD_SLAB, r3(vl), 'floor') : block(r3(cx + vc), y0 - BUILD_SLAB, r3(cz + dz * uc), r3(vl), BUILD_SLAB, r3(ul), 'floor');
      };
      add('floor', `${st.z}:floor:${k}`, slab(-H, u0, -H, H), slab(u1, H, -H, H), slab(u0, u1, -H, -hv), slab(u0, u1, hv, H));
    }
    // Walls stop under a slab (the storey above's floor, or the roof): never two faces on one plane.
    // Roofed: the bays of the rooms (bays joined with no wall between) that have a wall or opening round them; a
    // Floor's terrace, open all round, has none.
    // (v62) Ceilings per bay: a room's (its floored bays), the ones put there by hand, less the ones taken out.
    // (v65) Ceilings off: only the ones put there by hand.
    const covered = ceilingBays(st, bays, b.roof !== 'none' && ruleOn(b, 'ceilings'));
    const slabOver = (k: string) => (aboveFloored(k) ? !(wells.get(st.z + 1)?.has(k) ?? false) || !!hatches.get(st.z + 1)?.has(k) : covered.has(k));
    if (other) {
      for (const [x0, yy0, x1, yy1, sites] of slabGroups(st.z, 'ceiling', [...bays].filter((k) => !aboveFloored(k) && covered.has(k)))) {
        const [w, d] = [(x1 - x0 + 1) * BAY, (yy1 - yy0 + 1) * BAY];
        add('ceiling', sites, block((x0 - 1) * BAY + w / 2, y0 + STOREY - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, 'roof'));
      }
      for (const d of deckParts(b, st, bays, y0)) if (d.rule === 'floor') add(d.rule, d.site, d.part);
      continue;
    }
    // Every grid edge round or between this storey's bays, once.
    const edges = new Map<string, GridEdge>();
    for (const k of bays) {
      const [x, y] = parseBay(k);
      for (const s of SIDES) {
        const e = gridEdgeOf(x, y, s);
        edges.set(gridEdgeKey(e), e);
      }
    }
    /**
     * (v68) Porch steps from a way out of the raised ground floor down to the ground: along `s0..s1` of an edge on
     * `line`, running out on the side the building isn't (side 1: the building on the line's − side). Treads 0.5 m (what
     * a bot climbs), risers 0.25 m, one more at the ground's own height sunk in it (a new map's flat ground lies a
     * little under the level).
     */
    const porchSteps = (o: 'h' | 'v', line: number, side: 1 | -1 | 0, s0: number, s1: number, gk: string) => {
      const n = Math.round(plinth / PLINTH_RISE);
      for (let i = 1; i <= n; i++) {
        const [p0, p1] = side === 1 ? [line + (i - 1) * PLINTH_TREAD, line + i * PLINTH_TREAD] : [line - i * PLINTH_TREAD, line - (i - 1) * PLINTH_TREAD];
        const [cx, cz, w, d] = o === 'h' ? [(s0 + s1) / 2, (p0 + p1) / 2, s1 - s0, PLINTH_TREAD] : [(p0 + p1) / 2, (s0 + s1) / 2, PLINTH_TREAD, s1 - s0];
        add('stair', `0:steps:${gk}`, block(cx, -plinth - PLINTH_FOOT, cz, w, r3(plinth + PLINTH_FOOT - i * PLINTH_RISE), d, 'stone'));
      }
    };
    const runs: Run[] = [];
    const taken = new Set<string>();
    const sortedEdges = [...edges.values()].sort((p, q) => (p.o === q.o ? p.y - q.y || p.x - q.x : p.o === 'h' ? -1 : 1));
    for (const e of sortedEdges) {
      const gk = gridEdgeKey(e);
      if (taken.has(gk)) continue;
      const here = edgeAt(st, bays, e);
      if (here.style === 'none') {
        // (v68) An outline side left open: porch steps along the whole edge (its cell joins the footprint).
        const s = insideOf(bays, e);
        if (plinth > 0 && st.z === 0 && s !== 0) {
          const a0 = ((e.o === 'h' ? e.x : e.y) - 1) * BAY;
          porchSteps(e.o, (e.o === 'h' ? e.y : e.x) * BAY - BAY, s, a0, a0 + BAY, gk);
          const out = gridEdgeBays(e).find(([x, y]) => !bays.has(bayKey(x, y)));
          if (out) stepCells.set([Math.floor(out[0] / 2), Math.floor(out[1] / 2)].join(), [Math.floor(out[0] / 2), Math.floor(out[1] / 2)]);
        }
        continue;
      }
      // An outline wall another building draws on the same line (editor/buildingJoins.ts): drawn once, by that one.
      if (left?.has(gk)) continue;
      const side = insideOf(bays, e);
      let span = [e, e];
      let opening: Run['opening'];
      if (here.style !== 'wall') {
        // A corner-anchored opening takes the next edge along too (its other half), when that is a wall of the same kind.
        const half = here.corner ? BAY : BAY / 2;
        const n = nextAlong(e);
        const ok = here.corner ? !openingRefusal(st, e, here.style, true) : styleFits(here.style, half);
        if (ok && here.corner) {
          span = [e, n];
          taken.add(gridEdgeKey(n));
        }
        if (ok) opening = { style: here.style, at: 0, half, ...(here.door ? { door: here.door } : {}) };
      }
      taken.add(gk);
      const [first, last] = span as [GridEdge, GridEdge];
      // Along: metres of the run's ends; across: the line, the wall inside the outline (or centred between two bays).
      const line = (first.o === 'h' ? first.y : first.x) * BAY - BAY;
      const a = ((first.o === 'h' ? first.x : first.y) - 1) * BAY;
      const bEnd = (last.o === 'h' ? last.x : last.y) * BAY;
      // Inside is the first bay's side (toward −) when side = 1, the second's (toward +) when −1.
      const [c0, c1] = side === 1 ? [line - T, line] : side === -1 ? [line, line + T] : [line - T / 2, line + T / 2];
      if (opening) opening.at = (a + bEnd) / 2;
      // Its height: up to the slab over it (either bay's), else the full storey.
      const [ba, bb] = gridEdgeBays(first);
      const [ba2, bb2] = gridEdgeBays(last);
      const under = [ba, bb, ba2, bb2].filter(([x, y]) => bays.has(bayKey(x, y))).some(([x, y]) => slabOver(bayKey(x, y)));
      runs.push({ gk, o: first.o, a, b: bEnd, c0, c1, y: y0, h: under ? STOREY - BUILD_SLAB : STOREY, style: opening ? opening.style : 'wall', ga: a, gb: bEnd, line, ...(opening ? { opening } : {}) });
      // Ports: the outline's passable openings (and edges left open), at the cell and level they lead out of.
      if (side !== 0) {
        const kind = PORT_KIND[opening ? opening.style : here.style];
        if (kind) {
          // (v68) Porch steps: from this way out down to the ground, a plinth below the floor. A doorway or arch: 3 m
          // wide on its middle; an open side: the whole edge. Treads 0.5 m (what a bot climbs), risers 0.25 m.
          const steps = plinth > 0 && st.z === 0;
          if (steps) {
            const [s0, s1] = opening ? [Math.max(a, opening.at - 1.5), Math.min(bEnd, opening.at + 1.5)] : [a, bEnd];
            porchSteps(first.o, line, side, s0, s1, gk);
          }
          for (const g of span) {
            const [inBay0] = gridEdgeBays(g).filter(([x, y]) => bays.has(bayKey(x, y)));
            if (!inBay0 || (part && !part.own.has(`${st.z}|${bayKey(inBay0[0], inBay0[1])}`))) continue;
            // (With steps the way out is at their foot: the bay beyond the edge, whose cell joins the footprint.)
            const out = gridEdgeBays(g).find(([x, y]) => !bays.has(bayKey(x, y)));
            const inBay = steps && out ? ([out[0], out[1], inBay0[2]] as typeof inBay0) : inBay0;
            if (steps && out) stepCells.set([Math.floor(out[0] / 2), Math.floor(out[1] / 2)].join(), [Math.floor(out[0] / 2), Math.floor(out[1] / 2)]);
            const cell: [number, number] = [Math.floor(inBay[0] / 2), Math.floor(inBay[1] / 2)];
            // (A door onto the building's own roof, over a cell of its own, is no way out of it.)
            if (out && onOwnRoof(b, st.z, out, inBay[2], cell)) continue;
            const key = `${cell.join()},${st.z}:${inBay[2]}`;
            const prev = ports.get(key);
            if (!prev || (prev.kind === 'opening' && kind === 'door')) ports.set(key, { side: inBay[2], cell, level: st.z, kind });
          }
        }
      }
    }
    // Whether `p`, a wall across a run, meets it between its windows and clear of their frames (Twin windows at a bay
    // corner, one for the room on each side): there is room for it there.
    const between = (r: Run, p: Run): boolean => {
      if (age > 2 || !r.opening) return false;
      const { style, at } = r.opening;
      return piersOf(style).some(([u0, u1]) => p.c0 - TRIM_PROUD >= at + u0 && p.c1 + TRIM_PROUD <= at + u1);
    };
    // Plain corners: a wall along z stops where a wall along x is (its ends cut back to that wall's face).
    const hRuns = runs.filter((r) => r.o === 'h');
    // (Which ends were cut back: each now meets a wall across.)
    const cut = new Map<Run, { a: boolean; b: boolean }>();
    for (const r of runs) {
      if (r.o !== 'v') continue;
      const [a0, b0] = [r.a, r.b];
      for (const h of hRuns) {
        // In plan, the h run covers x a..b, z c0..c1; the v run covers x c0..c1, z a..b.
        if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
        // (v63) A half wall or railing never cuts a taller wall short (it left a hole over the corner): it stops at
        // the taller wall's face instead. So does a wall that meets one between its windows.
        if ((LOW_EDGES.has(h.style) && !LOW_EDGES.has(r.style)) || between(r, h)) {
          const [ha, hb] = [h.a, h.b];
          if (r.c0 <= h.a + 1e-6 && r.c1 > h.a + 1e-6 && r.a < h.c1 - 1e-6 && r.b > h.c0 + 1e-6) h.a = Math.max(h.a, r.c1);
          if (r.c1 >= h.b - 1e-6 && r.c0 < h.b - 1e-6 && r.a < h.c1 - 1e-6 && r.b > h.c0 + 1e-6) h.b = Math.min(h.b, r.c0);
          if (h.a > ha || h.b < hb) cut.set(h, { a: h.a > ha || !!cut.get(h)?.a, b: h.b < hb || !!cut.get(h)?.b });
          continue;
        }
        if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
        if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
      }
      if (r.a > a0 || r.b < b0) cut.set(r, { a: r.a > a0, b: r.b < b0 });
    }
    // (v63) Joints: where this storey's walls meet, the posts that stand there (docs/STRUCTURE_DESIGNER.md section 18).
    const joints = storeyJoints(bays, runs, (k) => !bare.has(k) || covered.has(k));
    const look = buildingPostLook(b);
    const specs: PostSpec[] = [];
    const has = (k: string) => bays.has(k);
    for (const j of joints.values()) {
      const chosen = st.posts?.[j.key] ?? (j.auto ? look : undefined);
      if (j.inOpening) continue;
      postList.push({ z: st.z, key: j.key, look: chosen && chosen !== 'none' ? chosen : null, auto: j.auto, joint: true });
      if (!chosen || chosen === 'none') continue;
      specs.push(postSpec(j, chosen, y0, (k) => slabOver(k), has, topY, age > 2));
    }
    // A post put on a corner where no walls meet (the Post part).
    for (const [k, v] of Object.entries(st.posts ?? {})) {
      if (v === 'none' || joints.has(k)) continue;
      const [X, Y] = parseBay(k);
      const quads = cornerBays(X, Y);
      if (!quads.some((q) => bays.has(q))) continue;
      postList.push({ z: st.z, key: k, look: v, auto: false, joint: false });
      specs.push(postSpec({ key: k, X, Y, arms: [], auto: false, inOpening: false, inside: quads.filter((q) => bays.has(q)) }, v, y0, (q) => bays.has(q) && slabOver(q), has, topY, age > 2));
    }
    const built = buildPosts(specs, part || inSections.has(b) ? Infinity : Math.min(POST_BUDGET - postPieces.length, MAX_PARTS - parts.length - (b.things?.length ?? 0) - 64));
    // The walls a post meets stop at it (its faces and theirs never on one plane).
    built.forEach((q, i) => {
      for (const a of joints.get(specs[i]!.key)?.arms ?? []) {
        const [a0, b0] = [a.r.a, a.r.b];
        if (a.dir === 'E') a.r.a = Math.max(a.r.a, q.reach.x1);
        if (a.dir === 'W') a.r.b = Math.min(a.r.b, q.reach.x0);
        if (a.dir === 'N') a.r.a = Math.max(a.r.a, q.reach.z1);
        if (a.dir === 'S') a.r.b = Math.min(a.r.b, q.reach.z0);
        // (Cut back as by a wall across, on every side of the building: a wall along x runs on through a corner, so its
        // door stood in the bay's middle with its frame in the post, and one along z clear of it. Until 2026-12-28.)
        if (age < 2 && (a.r.a > a0 || a.r.b < b0)) cut.set(a.r, { a: a.r.a > a0 || !!cut.get(a.r)?.a, b: a.r.b < b0 || !!cut.get(a.r)?.b });
      }
      postPieces.push(...q.pieces);
      for (let n = 0; n < q.pieces.length; n++) postSites.push(`${st.z}:post:${specs[i]!.key}`);
    });
    const posts = built.map((q) => q.plan);
    // An opening moves off any wall across its run, as little as it takes: centred on the bay edge, an arch as wide as
    // most of the bay ran into that wall (its jamb gone, its ring standing out over the crossing wall's face, the
    // crossing wall's door trim showing in the opening), and a door by an outline corner put its frame into the wall
    // round the corner. A wall across is one that meets the run's line (or stops at its face, where the opening's trim
    // stands out); the opening keeps to the stretch between those walls' faces: as far in as its own pieces reach
    // (frames, the ring as turned), else in the middle of that stretch. A wall between its windows is in no one's way.
    for (const r of runs) {
      // (A whole-side style, a half wall or a railing, runs the side's length: nothing to move.)
      if (!r.opening || WHOLE_SIDE.has(r.opening.style)) continue;
      let lo = r.a;
      let hi = r.b;
      for (const p of runs) {
        if (p.o === r.o || !(p.a < r.c1 + TRIM_PROUD && p.b > r.c0 - TRIM_PROUD) || between(r, p)) continue;
        if (!(p.c1 > lo + 1e-6 && p.c0 < hi - 1e-6)) continue;
        if (r.opening.at >= (p.c0 + p.c1) / 2) lo = Math.max(lo, p.c1);
        else hi = Math.min(hi, p.c0);
      }
      // (v63) A post at a joint stands out from the walls: the opening keeps clear of it as of a wall across.
      for (const q of posts) {
        const [u0, u1, v0, v1] = r.o === 'h' ? [q.x0, q.x1, q.z0, q.z1] : [q.z0, q.z1, q.x0, q.x1];
        if (!(v0 < r.c1 + TRIM_PROUD && v1 > r.c0 - TRIM_PROUD) || !(u1 > lo + 1e-6 && u0 < hi - 1e-6)) continue;
        if (r.opening.at >= (u0 + u1) / 2) lo = Math.max(lo, u1);
        else hi = Math.min(hi, u0);
      }
      if (cut.has(r) || lo > r.a || hi < r.b) {
        r.opening.at = r3(fitAlong(r.opening, lo, hi, r.h, r.c1 - r.c0));
      }
      // Where it still doesn't fit (an arch wider than the stretch between two walls across it), its block stops short
      // of the trim that would run into a wall across: the run is split there into plain blocks either side, and a
      // block draws only the trim whose middle is on it (map/blockDoorways.ts), so the ring ends at that wall's face
      // instead of standing out over it.
      const ends = cut.get(r);
      const atLo = lo > r.a || !!ends?.a;
      const atHi = hi < r.b || !!ends?.b;
      let cutLo = r.a;
      let cutHi = r.b;
      for (const p of trimReaches(r.opening.style, r.opening.half, r.h, r.c1 - r.c0)) {
        const m = r.opening.at + p.mid;
        if (atLo && m - p.reach < lo - 1e-3 && m < r.opening.at) cutLo = Math.max(cutLo, Math.min(m + 0.01, r.opening.at));
        if (atHi && m + p.reach > hi + 1e-3 && m > r.opening.at) cutHi = Math.min(cutHi, Math.max(m - 0.01, r.opening.at));
      }
      // Each of the blocks is 5 cm along at least, the least a map holds (map/schema.ts): a frame that only just ran into
      // a wall across left one of 6 mm, and the map could be neither drawn nor opened again. The plain block is widened
      // to that, not left out: what it keeps off that wall would be drawn there.
      if (cutLo > r.a) cutLo = Math.max(cutLo, r.a + 0.05);
      if (cutHi < r.b) cutHi = Math.min(cutHi, r.b - 0.05);
      // (On a 2 mm grid, so the blocks' middles and sizes come out whole millimetres and meet with no seam.)
      const split: [number, number] = [Math.ceil(cutLo * 500 - 1e-6) / 500, Math.floor(cutHi * 500 + 1e-6) / 500];
      if ((cutLo > r.a || cutHi < r.b) && split[1] - split[0] >= 0.05) r.split = split;
    }
    for (const r of runs) {
      const len = r.b - r.a;
      if (len <= 1e-6) continue;
      const mid = (r.a + r.b) / 2;
      const across = (r.c0 + r.c1) / 2;
      const thick = r.c1 - r.c0;
      const [px, pz, w, d] = r.o === 'h' ? [mid, across, len, thick] : [across, mid, thick, len];
      const opening = r.opening;
      const [s0, s1] = r.split ?? [r.a, r.b];
      const site = `${st.z}:wall:${r.gk}`;
      const piece = (u0: number, u1: number, extra: Partial<BlockPart> = {}) => {
        const m = (u0 + u1) / 2;
        const [x, z, bw, bd] = r.o === 'h' ? [m, across, u1 - u0, thick] : [across, m, thick, u1 - u0];
        add(r.opening ? 'opening' : 'wall', site, block(x, r.y, z, bw, r.h, bd, 'stone', extra));
        return m;
      };
      if (s0 > r.a + 1e-6) piece(r.a, s0);
      const m = r.split ? (s0 + s1) / 2 : mid;
      // A block's doorway is laid out along its long side from the block's middle (blockRun): + east for h, + north for v.
      // (v63) A whole-side style is laid out on the block's own length, its cap or rail capped at the joints (`ends`).
      const whole = opening && WHOLE_SIDE.has(opening.style);
      const ends = whole ? capEnds(r, runs) : null;
      const doorways = opening
        ? [whole ? { style: opening.style, at: 0, half: r3(Math.max(0.5, len / 2)), ...(ends ? { ends: [r3(ends[0] - m), r3(ends[1] - m)] as [number, number] } : {}) } : { style: opening.style, at: r3(opening.at - m), half: opening.half }]
        : undefined;
      if (r.split) piece(s0, s1, doorways ? { doorways } as Partial<BlockPart> : {});
      else add(r.opening ? 'opening' : 'wall', site, block(px, r.y, pz, w, r.h, d, 'stone', doorways ? { doorways } as Partial<BlockPart> : {}));
      if (s1 < r.b - 1e-6) piece(s1, r.b);
      const inRoom = opening?.style === 'door_room' && !!opening.door;
      if (opening && (inRoom || opening.style in DOOR_LEAF)) {
        const [dx, dz] = r.o === 'h' ? [opening.at, across] : [across, opening.at];
        // (v66) The door set on the wall's card: its kind, how it opens, its lock, its ref (its id in play).
        const o = opening.door;
        const style = o?.kind ?? (inRoom ? ROOM_LEAF : DOOR_LEAF[opening.style]);
        // (The doorway says which top a door made of parts has.)
        const parts = opening.style === 'door_gothic' ? { ...o?.parts, top: 'pointed' as const } : o?.parts;
        const door = {
          kind: 'door',
          position: [r3(dx), r3(r.y), r3(dz)],
          yaw: r.o === 'h' ? 0 : Math.PI / 2,
          startOpen: !!o?.startOpen,
          locked: !!o?.locked,
          auto: !o?.press,
          ...(o?.team ? { team: o.team } : {}),
          ...(style ? { style } : {}),
          ...(inRoom && !(typeof style === 'string' && oneSize(style)) ? { size: 'room' as const } : {}),
          ...(parts ? { parts } : {}),
          ...(o?.ref ? { ref: o.ref } : {}),
        } as DoorPart;
        add('door', `${st.z}:door:${r.gk}`, door);
      }
    }
    // The roof: a slab over every bay with no storey above, and (flat) its parapet round the storey's outline there.
    const roof = [...bays].filter((k) => !aboveFloored(k) && covered.has(k));
    if (roof.length) {
      const top = y0 + STOREY;
      const rects = bayRects(roof);
      for (const [x0, yy0, x1, yy1, sites] of slabGroups(st.z, 'ceiling', roof)) {
        const w = (x1 - x0 + 1) * BAY;
        const d = (yy1 - yy0 + 1) * BAY;
        add('ceiling', sites, block((x0 - 1) * BAY + w / 2, top - BUILD_SLAB, (yy0 - 1) * BAY + d / 2, w, BUILD_SLAB, d, 'roof'));
      }
      // (A ceiling put on a building whose roof is None is a plain slab: no parapet.) (MapMaker 2b) A pitched roof
      // stands on the slab, the solid wedge over each rectangle of the roofed bays (buildingShapes.ts); a dome keeps
      // the parapet round it, the others have none (their slopes run to the outline).
      const pitched = b.roof === 'gable' || b.roof === 'hip' || b.roof === 'lean_to' || b.roof === 'cone' ? b.roof : null;
      if (b.roof !== 'none' && (!pitched || pitched === 'cone')) add('parapet', `${st.z}:parapet:0`, ...parapets(roof, above, top, left));
      if (pitched) {
        for (const [x0, yy0, x1, yy1] of rects) add('roof', `${st.z}:roof:${bayKey(x0, yy0)}`, ...roofShape(pitched, { x0: (x0 - 1) * BAY, x1: x1 * BAY, z0: (yy0 - 1) * BAY, z1: yy1 * BAY }, top, age > (pitched === 'cone' ? 0 : pitched === 'hip' ? 2 : 3)));
      }
    }
    // Stairs from this storey (MapMaker 2b: fitted in their sockets, buildingShapes.ts).
    // (A stair over the stairwell of the one below, a tower's next flight: nothing of it reaches down into the well.)
    const wellHere = stairwells(b).get(st.z);
    // (Straight flights and ramps side by side, the same way up, join into one wide flight: stairJoins.)
    const joins = stairJoins(st.stairs ?? []);
    for (const s of st.stairs ?? []) add('stair', `${st.z}:stair:${s.bay}`, ...stairLayout(s, y0, !!wellHere && stairBays(s).some(([x, y]) => wellHere.has(bayKey(x, y))), joins.get(s.bay), age > 2).parts);
    // (MapMaker 2b) Rails round the stairwells on this storey's floor, but where the stair arrives.
    if (ruleOn(b, 'rails')) add('rail', `${st.z}:rail:0`, ...wellRails(b, st, bays, y0, (k) => slabOver(k)));
    // (v75) Decks and flights of steps: a slab at its height, its legs, its rails; a flight's treads.
    for (const d of deckParts(b, st, bays, y0)) add(d.rule, d.site, d.part);
  }
  // (v63) The posts, within what a piece may hold: a look of many pieces falls back to a square post, then posts stop.
  postPieces.forEach((q, i) => add('corner', postSites[i]!, q));
  // (MapMaker 2b) Supports under the storeys standing in the air, down to the floors and ceilings as they are laid here.
  const slabs = parts.filter((q, i): q is BlockPart => q.kind === 'block' && (rules[i] === 'floor' || rules[i] === 'ceiling'));
  const props = ruleOn(b, 'supports') ? supportParts(b, slabs, age > 4, part?.own) : { parts: [], posts: [], low: Infinity };
  add('support', '0:support:0', ...props.parts);
  // (v61) Its props and lights (docs/STRUCTURE_DESIGNER.md section 7): already in the parts' frame, y from the datum;
  // appended after the derived parts, so every copy has them and a parts-only reader plays them. (v80) Each at an
  // address of its own, by its number.
  const numbers = thingNumbers(b.things);
  (b.things ?? []).forEach((t, i) => {
    const { ref: _ref, ...part } = structuredClone(t);
    void _ref;
    add('thing', `0:thing:${numbers[i]}`, part as SetPiecePart);
  });
  const cells = new Map<string, [number, number]>();
  for (const st of b.storeys) for (const k of st.bays) {
    const [x, y] = parseBay(k);
    const c: [number, number] = [Math.floor(x / 2), Math.floor(y / 2)];
    cells.set(c.join(), c);
  }
  for (const [k, c] of stepCells) cells.set(k, c);
  const zs = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
  // (v68: the plinth and its steps stand below the datum, on the level under the ground storey.)
  if (plinth > 0) zs.push(-1);
  return {
    parts,
    // (The roof's parapet stands on the level above the top storey: the levels reach it. The cells claimed on the map
    // are the storeys' own, setPieceFootprint.)
    // (Supports reach down to the datum under a storey standing in the air: the levels they stand in too.)
    footprint: { cells: [...cells.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0]), levels: [Math.min(...zs, Math.floor(props.low / STOREY + 1e-6)), Math.max(...zs) + (b.roof === 'none' ? 0 : 1)] },
    ports: [...ports.values()].sort((p, q) => p.level - q.level || p.cell[1] - q.cell[1] || p.cell[0] - q.cell[0] || p.side.localeCompare(q.side)),
    posts: postList,
    supports: props.posts,
    rules,
    addresses,
    ...(part ? { mine } : {}),
  };
}

/** (LONG-BUILDING) What one section of a building in several has of it: its bays, as `<storey>|<bay>`. */
export interface BuildingPart {
  own: ReadonlySet<string>;
}
/** Whether a section has the part made at `site`: the one with its bay, its side's first bay, its corner's first bay, or the bay under its middle. */
function partOwns(own: ReadonlySet<string>, storeys: ReadonlyMap<number, ReadonlySet<string>>, site: string, q: SetPiecePart): boolean {
  const [, zs, what, side, where] = /^(-?\d+):([a-z]+):([hv]?)(.+)$/.exec(site)!;
  // (Its own things and supports are all a section is given: supportParts makes no other.)
  if (what === 'thing' || what === 'support') return true;
  const z = Number(zs);
  const has = (x: number, y: number) => own.has(`${z}|${bayKey(x, y)}`);
  if (!where!.includes(',')) {
    const [x, , d] = (q as BlockPart).position;
    return has(Math.floor(x / BAY) + 1, Math.floor(d / BAY) + 1);
  }
  const [x, y] = parseBay(where!);
  if (!side && what !== 'post') return has(x, y);
  const bays = storeys.get(z);
  const first = (side ? gridEdgeBays({ o: side as 'h' | 'v', x, y }).map(([bx, by]) => bayKey(bx, by)) : cornerBays(x, y)).find((k) => bays?.has(k));
  return !!first && own.has(`${z}|${first}`);
}

/**
 * (v80) The number each of a building's own props and lights goes by, in their order: its `ref`, else its place in the
 * list counted from 1 (every one in a map from before v80). Play names it by that on every copy (`sp_<copy>_t<number>`,
 * map/setPieces.ts), and its address ends in it (`0:thing:<number>`): neither moves when a wall comes or goes, or
 * another of them does. No two have the same (in a file made by hand the later one takes the next free number).
 */
export function thingNumbers(things: BuildingData['things']): number[] {
  const given = new Set((things ?? []).flatMap((t) => t.ref ?? []));
  let last = Math.max(things?.length ?? 0, ...given);
  const taken = new Set<number>();
  return (things ?? []).map((t, i) => {
    const own = t.ref ?? (given.has(i + 1) ? undefined : i + 1);
    const n = own === undefined || taken.has(own) ? ++last : own;
    taken.add(n);
    return n;
  });
}
/** (v80) Which of a building's stored parts are its own props and lights, by part index: the number each goes by. None in any other piece. */
export function thingParts(def: Pick<SetPieceDefinition, 'building' | 'parts'>): ReadonlyMap<number, number> {
  const things = def.building?.things;
  if (!things?.length) return NO_THINGS;
  const out = new Map<number, number>();
  const hidden = new Set(def.building!.hide ?? []);
  // (All else that a building is made of are blocks, doors and ladders; one left out is not among its parts.)
  const made = thingNumbers(things).filter((n) => !hidden.has(`0:thing:${n}`));
  let k = 0;
  def.parts.forEach((q, i) => {
    if ((q.kind === 'prop' || q.kind === 'light') && made[k] !== undefined) out.set(i, made[k++]!);
  });
  return out;
}
const NO_THINGS: ReadonlyMap<number, number> = new Map();

/** The parts whose address names no storey of theirs (`0:` in all of them): a building's supports, and its own props and lights. */
const WHOLE = /^0:(support|thing):/;
/** (v69) A part's address with its bay or bay side moved by whole bays and its storey by dz (a building re-based on a new origin). */
export function shiftAddress(at: string, dx: number, dy: number, dz = 0): string {
  if (WHOLE.test(at)) return at;
  const m = /^(-?\d+):([a-z]+):([hv]?)(-?\d+),(-?\d+)(#\d+)?$/.exec(at);
  if (!m) {
    const i = at.indexOf(':');
    return `${Number(at.slice(0, i)) + dz}${at.slice(i)}`;
  }
  return `${Number(m[1]) + dz}:${m[2]}:${m[3]}${Number(m[4]) + dx},${Number(m[5]) + dy}${m[6] ?? ''}`;
}

/** A building's bays, edges and stairs moved by whole bays (dx, dy) and storeys by dz. */
export function shiftBuilding(b: BuildingData, dx: number, dy: number, dz = 0): BuildingData {
  const bay = (k: string) => {
    const [x, y] = parseBay(k);
    return bayKey(x + dx, y + dy);
  };
  const storeys = b.storeys.map((s): BuildingStorey => {
    const edges: Record<string, BuildingEdge> = {};
    for (const [k, v] of Object.entries(s.edges ?? {})) {
      const [at, side] = k.split(':') as [string, string];
      edges[`${bay(at)}:${side}`] = v;
    }
    return {
      ...s,
      z: s.z + dz,
      bays: s.bays.map(bay),
      ...(s.edges ? { edges } : {}),
      ...(s.stairs ? { stairs: s.stairs.map((st) => ({ ...st, bay: bay(st.bay) })) } : {}),
      // (v62, free building) the bays with no floor, a ceiling by hand, a ceiling taken out.
      ...(s.noFloor ? { noFloor: s.noFloor.map(bay) } : {}),
      ...(s.ceiling ? { ceiling: s.ceiling.map(bay) } : {}),
      ...(s.noCeiling ? { noCeiling: s.noCeiling.map(bay) } : {}),
      ...(s.noSupports ? { noSupports: s.noSupports.map(bay) } : {}),
      // (v75) decks and steps.
      ...(s.decks ? { decks: s.decks.map((d) => ({ ...d, bay: bay(d.bay) })) } : {}),
      // (v76) floor holes.
      ...(s.holes ? { holes: s.holes.map((h) => ({ ...h, bay: bay(h.bay) })) } : {}),
      // (v63) posts by corner (a corner's key is the bay it is the south-west corner of).
      ...(s.posts ? { posts: Object.fromEntries(Object.entries(s.posts).map(([k, v]) => [bay(k), v])) } : {}),
    };
  });
  // (v69) Its paint and parts left out, by address: they move with their bays and storeys.
  const paint = b.paint ? Object.fromEntries(Object.entries(b.paint).map(([k, v]) => [shiftAddress(k, dx, dy, dz), v])) : undefined;
  const hide = b.hide?.map((k) => shiftAddress(k, dx, dy, dz));
  return { ...b, storeys, ...(paint ? { paint } : {}), ...(hide ? { hide } : {}) };
}

/** (v69) What a building part's look comes from: its addresses, the paint on it (by hand), and the role under that paint. */
export interface PartDress {
  addresses: string[];
  paint: SurfaceStyle | null;
  role: SetPieceMaterialRole | null;
}
/** The derivation behind a definition: the walls it was made without, what it made, and (once asked for) the same with no paint. */
interface Derivation {
  of: BuildingData;
  left?: ReadonlyMap<number, ReadonlySet<string>>;
  age: RulesAge;
  d: DerivedBuilding;
  bare: DerivedBuilding | null;
  /** (LONG-BUILDING) For a section of a building in several: the whole round it, and its parts with no paint. */
  section?: SectionDerivation;
}
/** What a section's parts were made from: the building round it (its storeys counted from the building's ground), all that was made there, and which of its parts is which there. */
export interface SectionDerivation {
  whole: BuildingData;
  d: DerivedBuilding;
  /** Each part's index in `d`, and `up`: how far the section's datum is over the building's ground. */
  index: readonly number[];
  up: number;
  /** How far the section's frame lies from the whole's (bays). */
  dx: number;
  dy: number;
  /** The building's lowest storey. */
  low: number;
  bare: () => DerivedBuilding;
}
/**
 * How old the rules are a building's stored parts were made by: 0 today's; 1 until 2026-12-31, its
 * domes heaps of stars (roofShape's `older`); 2 until 2026-12-28, an opening beside a
 * post staying in its bay's middle where nothing but the post cuts its wall short (a corner bay's on the north and
 * south); 3 until 2026-12-25, a pair of windows with a wall between the two moved off that wall, and cut in two, a hip
 * roof's strips standing out over the slope beside them (roofShape's `older`), and posts and straight stairs reaching
 * over the outline (postSpec's, stairLayout's); 4 until 2026-12-24, its gables and lean-tos open at their ends as well
 * (roofShape's); 5 until 2026-12-22, the posts under a hanging floor standing lower too (supportParts' `older`).
 */
export type RulesAge = 0 | 1 | 2 | 3 | 4 | 5;
const RULES_AGES: readonly RulesAge[] = [0, 1, 2, 3, 4, 5];
/** Where each opening's middle is, by style. */
const openingsAt = (parts: readonly SetPiecePart[]): string[] =>
  parts.flatMap((q) => {
    if (q.kind !== 'block' || !q.doorways) return [];
    const [x, y, z] = q.position;
    const along = q.size[0] >= q.size[2];
    return q.doorways.map((w) => `${w.style} ${r3(along ? x + w.at : x)} ${y} ${r3(along ? z : z + w.at)}`);
  });
/** Where the middle of each opening of several windows or arches is, whatever the length of the block it is cut in. */
const pairsAt = (parts: readonly SetPiecePart[]): string =>
  parts
    .flatMap((q) => {
      if (q.kind !== 'block') return [];
      const [x, y, z] = q.position;
      const along = q.size[0] >= q.size[2];
      return (q.doorways ?? []).flatMap((w) => ((shapeOf(w.style)?.openings?.length ?? 0) < 2 ? [] : [`${w.style} ${r3(along ? x + w.at : x)} ${y} ${r3(along ? z : z + w.at)}`]));
    })
    .sort()
    .join();
/**
 * A building derived as its stored `parts` were, so that what is held by their numbers finds them (`left`: the walls
 * they were made without). A map saved before one of those days and not edited since holds the parts as they were made
 * then: it is drawn and numbered with those until the building's next edit.
 */
export function deriveStored(parts: readonly SetPiecePart[], b: BuildingData, left?: ReadonlyMap<number, ReadonlySet<string>>): Pick<Derivation, 'age' | 'd'> {
  const at = (q: SetPiecePart | undefined): string => (q && 'position' in q ? q.position.join() : '');
  const solid = (q: SetPiecePart): string => (q.kind === 'block' ? `${at(q)} ${q.size.join()}` : '');
  const had = new Set(parts.map(solid));
  const pairs = pairsAt(parts);
  const holds = (d: DerivedBuilding): boolean => {
    if (pairsAt(d.parts) !== pairs) return false;
    // (The posts are a building's last parts but for its props and lights, whichever walls a copy leaves out.)
    const from = d.addresses.findIndex(([a]) => a?.startsWith('0:support:0'));
    return d.parts.every((q, i) => (d.rules[i] !== 'roof' || had.has(solid(q))) && (from < 0 || i < from || at(q) === at(parts[parts.length - d.parts.length + i])));
  };
  // (Openings, posts and stairs hold the same parts under the same numbers by the rules of 2026-12-25 and those since:
  // where they stand tells, and only if nothing else does.)
  const open = new Set(openingsAt(parts));
  const stand = (d: DerivedBuilding): boolean => d.parts.length !== parts.length || (d.parts.every((q, i) => (d.rules[i] !== 'corner' && d.rules[i] !== 'stair') || had.has(solid(q))) && openingsAt(d.parts).every((o) => open.has(o)));
  const held: { age: RulesAge; d: DerivedBuilding }[] = [];
  for (const age of RULES_AGES) {
    const d = deriveBuilding(b, left, age);
    if (!holds(d)) continue;
    if (stand(d)) return { age, d };
    held.push({ age, d });
  }
  return held[0] ?? { age: 0, d: deriveBuilding(b, left) };
}
type Numbered = Pick<SetPieceDefinition, 'building' | 'parts'>;
/** By the parts they were worked out for (a definition under another name holds the same ones). */
const derivations = new WeakMap<readonly SetPiecePart[], Derivation>();
function derivation(def: Numbered): Derivation | null {
  const b = def.building;
  if (!b) return null;
  let c = derivations.get(def.parts);
  if (c?.of !== b) derivations.set(def.parts, (c = { of: b, ...deriveStored(def.parts, b), bare: null }));
  return c;
}
/**
 * A building's definition made again as one copy has it (ownChanges.ts asks for it, and keeps it): from `building`, the
 * structure's choices with the copy's own, and without the outline walls it leaves to its neighbours (`left`).
 */
export function definitionWith<D extends SetPieceDefinition>(def: D, building: BuildingData, left?: ReadonlyMap<number, ReadonlySet<string>>): D {
  // (By the rules its own parts were made by, the walls it leaves here among them.)
  const { age } = derivation(def)!;
  const d = deriveBuilding(building, left, age);
  derivations.set(d.parts, { of: building, left, age, d, bare: null });
  return { ...def, parts: d.parts, ...(building === def.building ? {} : { building, ports: d.ports }) };
}

/** (LONG-BUILDING) A section of a building in several with these parts, made from the whole (buildingSections.ts), and the definition that holds them. */
export function definitionInWhole<D extends SetPieceDefinition>(def: D, building: BuildingData, d: DerivedBuilding, section: SectionDerivation, left?: ReadonlyMap<number, ReadonlySet<string>>): D {
  derivations.set(d.parts, { of: building, left, age: 0, d, bare: null, section });
  return { ...def, parts: d.parts, ports: d.ports, ...(building === def.building ? {} : { building }) };
}
/** The whole a section's parts were made from; null for a building in one piece. */
export const sectionOf = (def: Numbered): SectionDerivation | null => derivation(def)?.section ?? null;

export const derivationOf = (def: Numbered): DerivedBuilding | null => derivation(def)?.d ?? null;
/** By how old rules a building's stored parts were made, so what its parts' numbers mean (0: today's; and what is no building). */
export const rulesAgeOf = (def: Numbered): RulesAge => derivation(def)?.age ?? 0;
/**
 * (v69) A building piece's part `index` as paint sees it: the addresses its paint is stored by, its paint, and the
 * role it wears with no paint. `def` is the piece the number counts in: for a copy on a map, the piece as it stands.
 * Null: not a building, or its stored parts are not the ones derivation makes now (a map older than the rules, until
 * its next edit).
 */
export function buildingPartDress(def: Pick<SetPieceDefinition, 'parts' | 'building'>, index: number): PartDress | null {
  const b = def.building;
  const c = derivation(def);
  if (!b || !c) return null;
  const [q, w] = [c.d.parts[index], def.parts[index]];
  if (!q || !w || q.kind !== w.kind || JSON.stringify((q as BlockPart).position) !== JSON.stringify((w as BlockPart).position) || JSON.stringify((q as BlockPart).size ?? null) !== JSON.stringify((w as BlockPart).size ?? null)) return null;
  const addresses = c.d.addresses[index]!;
  const paint = b.paint?.[addresses[0]!] ?? null;
  let under: SetPiecePart | undefined = q;
  if (paint) {
    // The part as it is with no paint (a painted slab is then part of a wider one): the one that answers to its address.
    if (!c.bare) {
      const { paint: _p, ...rest } = b;
      void _p;
      c.bare = c.section ? c.section.bare() : deriveBuilding(rest, c.left, c.age);
    }
    under = c.bare.parts[c.bare.addresses.findIndex((a) => a.includes(addresses[0]!))];
  }
  const m = under?.kind === 'block' ? under.material : null;
  return { addresses, paint: paint ? { material: paint.material, tint: paint.tint ?? null } : null, role: m && typeof m === 'object' ? m.role : null };
}

/**
 * The bays with a ceiling over them on a storey (v62, free building; docs/STRUCTURE_DESIGNER.md section 16): a room's
 * bays as the roof rule covers them (`rooms`: the building's roof isn't None), except bays with no floor (a wall or a
 * ceiling standing on open ground); then the bays given a ceiling by hand, less the ones whose ceiling is taken out.
 * Under the storey above's floor the ceiling is that floor; elsewhere it is the roof slab.
 */
export function ceilingBays(st: Pick<BuildingStorey, 'edges' | 'noFloor' | 'ceiling' | 'noCeiling'>, bays: ReadonlySet<string>, rooms = true): Set<string> {
  const out = rooms ? enclosedBays(st, bays) : new Set<string>();
  for (const k of st.noFloor ?? []) out.delete(k);
  for (const k of st.ceiling ?? []) if (bays.has(k)) out.add(k);
  for (const k of st.noCeiling ?? []) out.delete(k);
  return out;
}

/**
 * The bays a roof covers on a storey: its rooms (bays joined across edges with no wall) that have at least one wall or
 * opening on their outline. A Floor (every outline edge left open) is a terrace, under the sky.
 */
function enclosedBays(st: Pick<BuildingStorey, 'edges'>, bays: ReadonlySet<string>): Set<string> {
  const out = new Set<string>();
  const seen = new Set<string>();
  for (const start of [...bays].sort()) {
    if (seen.has(start)) continue;
    const room: string[] = [];
    let walled = false;
    const todo = [start];
    seen.add(start);
    while (todo.length) {
      const k = todo.pop()!;
      room.push(k);
      const [x, y] = parseBay(k);
      for (const s of SIDES) {
        const e = gridEdgeOf(x, y, s);
        // (An edge left open reads as no wall.)
        const style = edgeAt(st, bays, e).style;
        if (isOutline(bays, e)) {
          // (v63) A half wall or railing round a terrace leaves it under the sky.
          if (style !== 'none' && !LOW_EDGES.has(style)) walled = true;
          continue;
        }
        if (style !== 'none') continue;
        const n = bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1]);
        if (!seen.has(n)) {
          seen.add(n);
          todo.push(n);
        }
      }
    }
    if (walled) for (const k of room) out.add(k);
  }
  return out;
}

/** The flat roof's parapet: round the roofed bays' outline, but not where the storey above goes on; runs merged, plain corners. */
function parapets(roof: readonly string[], above: ReadonlySet<string>, top: number, left?: ReadonlySet<string>): BlockPart[] {
  const t = PARAPET.thickness;
  const roofSet = new Set(roof);
  const bays = roofSet;
  // Edge pieces per line: h lines keyed by y and inside side, v lines by x.
  const segs: { o: 'h' | 'v'; line: number; side: 1 | -1; from: number }[] = [];
  for (const k of roofSet) {
    const [x, y] = parseBay(k);
    for (const s of SIDES) {
      const e = gridEdgeOf(x, y, s);
      if (!isOutline(bays, e) || above.has(bayKey(x + SIDE_DIRS[s][0], y + SIDE_DIRS[s][1])) || left?.has(gridEdgeKey(e))) continue;
      const side = insideOf(bays, e) as 1 | -1;
      segs.push({ o: e.o, line: e.o === 'h' ? e.y : e.x, side, from: e.o === 'h' ? e.x : e.y });
    }
  }
  const runs: { o: 'h' | 'v'; a: number; b: number; c0: number; c1: number; side: number }[] = [];
  const groups = new Map<string, number[]>();
  for (const s of segs) {
    const k = `${s.o}|${s.line}|${s.side}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(s.from);
  }
  for (const [k, froms] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const [o, lineS, sideS] = k.split('|') as ['h' | 'v', string, string];
    const line = Number(lineS) * BAY - BAY;
    const side = Number(sideS);
    const [c0, c1] = side === 1 ? [line - t, line] : [line, line + t];
    froms.sort((a, b) => a - b);
    let start = froms[0]!;
    let prev = start;
    const flush = () => runs.push({ o, a: (start - 1) * BAY, b: prev * BAY, c0, c1, side });
    for (const f of froms.slice(1)) {
      if (f === prev + 1) prev = f;
      else {
        flush();
        start = prev = f;
      }
    }
    flush();
  }
  const hRuns = runs.filter((r) => r.o === 'h');
  for (const r of runs) {
    if (r.o !== 'v') continue;
    for (const h of hRuns) {
      if (!(h.a < r.c1 - 1e-6 && h.b > r.c0 + 1e-6)) continue;
      if (h.c0 <= r.a + 1e-6 && h.c1 > r.a + 1e-6) r.a = Math.max(r.a, h.c1);
      if (h.c1 >= r.b - 1e-6 && h.c0 < r.b - 1e-6) r.b = Math.min(r.b, h.c0);
    }
  }
  const kept = runs.filter((r) => r.b - r.a > 1e-6);
  return kept.flatMap((r) => {
    const mid = (r.a + r.b) / 2;
    const across = (r.c0 + r.c1) / 2;
    // (v63) Its coping on top, standing out from the parapet's inner face (its outer face flush with the outline:
    // what collides stays in the piece's footprint), capped where parapets meet: the one stopped against another ends
    // at that one's coping; the one through the corner runs to the outline.
    const [lo0, hi0] = joinEnds(r, kept, () => COPING.proud);
    const [lo, hi] = [Math.max(lo0, r.a), Math.min(hi0, r.b)];
    const [k0, k1] = r.side === 1 ? [r.c0 - COPING.proud, r.c1] : [r.c0, r.c1 + COPING.proud];
    const cm = (lo + hi) / 2;
    const ca = (k0 + k1) / 2;
    const [ct, cl] = [k1 - k0, hi - lo];
    const yc = top + PARAPET.height;
    return r.o === 'h'
      ? [block(mid, top, across, r.b - r.a, PARAPET.height, r.c1 - r.c0, 'stone'), block(cm, yc, ca, cl, COPING.height, ct, 'trim')]
      : [block(across, top, mid, r.c1 - r.c0, PARAPET.height, r.b - r.a, 'stone'), block(ca, yc, cm, ct, COPING.height, cl, 'trim')];
  });
}

// ---------------------------------------------------------------- MapMaker 2b: rails and supports

/** Whether a bay of a storey has a floor to stand on (a bay of it, its floor not taken out, not a stairwell). */
function flooredOn(st: BuildingStorey | undefined, well: ReadonlySet<string> | undefined, k: string): boolean {
  return !!st && st.bays.includes(k) && !(st.noFloor ?? []).includes(k) && !(well?.has(k) ?? false);
}

/** Whether a way out of storey `z` over bay `out` leads onto the building itself: a storey below holds that bay, and the cell it faces is one of the building's. */
function onOwnRoof(b: Pick<BuildingData, 'storeys'>, z: number, out: readonly [number, number, ...unknown[]], side: Side, cell: readonly [number, number]): boolean {
  if (!b.storeys.some((q) => q.z < z && q.bays.includes(bayKey(out[0], out[1])))) return false;
  const [cx, cy] = [cell[0] + SIDE_DIRS[side][0], cell[1] + SIDE_DIRS[side][1]];
  return b.storeys.some((q) => q.bays.some((k) => { const [x, y] = parseBay(k); return Math.floor(x / 2) === cx && Math.floor(y / 2) === cy; }));
}

/**
 * The bay a stair arrives in on the storey above its top (frame): the first of its exits with a floor there, else (Roof
 * access) with the building's flat roof there; null: none.
 */
export function stairArrival(b: Pick<BuildingData, 'storeys'> & { roof?: BuildingData['roof'] }, from: number, s: NonNullable<BuildingStorey['stairs']>[number]): string | null {
  const top = from + (s.storeys ?? 1);
  const st = b.storeys.find((q) => q.z === top);
  const well = stairwells(b).get(top);
  for (const [x, y] of stairExits(s)) if (flooredOn(st, well, bayKey(x, y))) return bayKey(x, y);
  const under = b.storeys.find((q) => q.z === top - 1);
  if (b.roof !== 'flat' || !st || !under) return null;
  const roofed = ceilingBays(under, new Set(under.bays));
  for (const [x, y] of stairExits(s)) if (roofed.has(bayKey(x, y)) && !st.bays.includes(bayKey(x, y))) return bayKey(x, y);
  return null;
}

/**
 * Rails round the stairwells on a storey (MapMaker 2b, "the floor above cuts its own opening with rails"): along every
 * edge of a well bay with floor beyond it and no wall or opening on it, on the floor's side, but where the stair
 * arrives (its top step leads onto that floor). A railing's pieces (the edge style's), a little short of each end so two
 * rails round a corner never share a face.
 */
function wellRails(b: BuildingData, st: BuildingStorey, bays: ReadonlySet<string>, y0: number, slabOver: (k: string) => boolean): BlockPart[] {
  const out: BlockPart[] = [];
  const well = stairwells(b).get(st.z);
  if (!well?.size) return out;
  const bare = new Set(st.noFloor ?? []);
  const arrivals = new Set<string>();
  for (const s2 of b.storeys)
    for (const s of s2.stairs ?? []) {
      if (s2.z + (s.storeys ?? 1) !== st.z) continue;
      const a = stairArrival(b, s2.z, s);
      if (!a) continue;
      // The edge its top step leads over: from its top bay, else (a flight's side landing by its bottom) the socket bay beside the arrival.
      const [tx, ty] = stairTopBay(s);
      const from = [[tx, ty] as [number, number], ...stairBays(s)];
      for (const [x, y] of from) {
        const side = SIDES.find((q) => bayKey(x + SIDE_DIRS[q][0], y + SIDE_DIRS[q][1]) === a);
        if (!side) continue;
        arrivals.add(gridEdgeKey(gridEdgeOf(x, y, side)));
        break;
      }
      // (v67) Two bays wide: its right column's top leads onto the floor too (no rail across half its top).
      const w = wideExit(s);
      if (w) arrivals.add(gridEdgeKey(gridEdgeOf(w[0] - SIDE_DIRS[s.dir][0], w[1] - SIDE_DIRS[s.dir][1], s.dir)));
    }
  // Where a stair on this storey, standing over the well (a tower's next flight), is stepped onto: no rail across its first step.
  for (const s of st.stairs ?? []) {
    const w = stairApproach(s);
    const [x, y] = parseBay(s.bay);
    // (A spiral is stepped onto from the fourth bay of its socket, beside its own.)
    const side = w.side ?? SIDES.find((q) => x + SIDE_DIRS[q][0] === w.bay[0] && y + SIDE_DIRS[q][1] === w.bay[1]);
    if (side) arrivals.add(gridEdgeKey(gridEdgeOf(x, y, side)));
  }
  const seen = new Set<string>();
  // (A tall ladder's hatch has no rails: its floor is walked across and jumped onto.)
  const hatch = ladderHatches(b).get(st.z);
  for (const k of [...well].sort()) {
    if (hatch?.has(k)) continue;
    const [x, y] = parseBay(k);
    for (const side of SIDES) {
      const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
      if (!bays.has(n) || well.has(n) || bare.has(n)) continue;
      const e = gridEdgeOf(x, y, side);
      const gk = gridEdgeKey(e);
      if (seen.has(gk) || arrivals.has(gk)) continue;
      seen.add(gk);
      if (edgeAt(st, bays, e).style !== 'none') continue;
      const line = (e.o === 'h' ? e.y : e.x) * BAY - BAY;
      const a = ((e.o === 'h' ? e.x : e.y) - 1) * BAY;
      // (The floor's side: the edge's first bay is south or west of its line.)
      const [first] = gridEdgeBays(e);
      const side1: 1 | -1 = bayKey(first[0], first[1]) === n ? 1 : -1;
      out.push(stairRail(e.o, line, a + 0.1, a + BAY - 0.1, side1, y0, slabOver(n) ? STOREY - BUILD_SLAB : STOREY));
    }
  }
  return out;
}

/**
 * (v76) A row of seats: its riser, its depth, and the aisle stair's width beside it (m). (v77) A passage under the rows:
 * its width in the bay (two bays' passages together: 3.2 m, a Round arch's width) and its clear height.
 */
export const SEATS = { rise: 0.5, depth: 1, aisle: 1.2, passage: 1.6, clear: 3 } as const;

/** (v76) The floor left in a bay with these quarters cut out, as rectangles in the bay (m from its south-west corner): two quarters side by side are one. */
export function holeSlabs(cut: readonly FloorQuarter[]): [number, number, number, number][] {
  const H = BAY / 2;
  const left = new Set(FLOOR_QUARTERS.filter((q) => !cut.includes(q)));
  const out: [number, number, number, number][] = [];
  for (const [a, b] of [['SW', 'SE'], ['NW', 'NE'], ['SW', 'NW'], ['SE', 'NE']] as const) {
    if (!left.has(a) || !left.has(b)) continue;
    left.delete(a);
    left.delete(b);
    const [ax, az] = [a[1] === 'E' ? H : 0, a[0] === 'N' ? H : 0];
    out.push(a[0] === b[0] ? [0, az, BAY, az + H] : [ax, 0, ax + H, BAY]);
  }
  for (const q of left) {
    const [ax, az] = [q[1] === 'E' ? H : 0, q[0] === 'N' ? H : 0];
    out.push([ax, az, ax + H, az + H]);
  }
  return out;
}

/** (v75) A deck's slab thickness, its legs' width, and a flight's riser (m). */
export const DECK = { slab: 0.25, leg: 0.2, rise: 0.25, tread: 0.5, railFrom: 1, rail: 1.1 } as const;
/** (v75) The most a flight of steps climbs in its bay (m): 8 risers of 0.25 m on 0.5 m treads fill the bay. */
export const STEPS_MAX_RISE = 2;

/** (v75) A storey's decks by bay. */
export function decksOf(st: Pick<BuildingStorey, 'decks'>): Map<string, NonNullable<BuildingStorey['decks']>[number]> {
  return new Map((st.decks ?? []).map((d) => [d.bay, d] as const));
}

/**
 * (v75) Whether a walker passes between bay `k`'s deck top at `h` and its neighbour `n` on side `side` at the same
 * height: a deck there as high, a flight arriving here (it climbs toward this bay and tops out at `h`), or one leaving
 * (it starts at `h` on this side and climbs away).
 */
function deckMeets(decks: ReadonlyMap<string, NonNullable<BuildingStorey['decks']>[number]>, n: string, side: Side, h: number): boolean {
  const d = decks.get(n);
  if (!d) return false;
  if (!d.steps) return d.height === h;
  if (d.steps.dir === OPPOSITE_SIDE[side]) return d.height === h;
  return d.steps.dir === side && d.steps.from === h;
}
const OPPOSITE_SIDE: Record<Side, Side> = { N: 'S', S: 'N', E: 'W', W: 'E' };

/**
 * (v75) Decks and steps (schema BuildingDeck): a flat deck is a slab with its top `height` over the storey's floor
 * (bays of one height merged into rectangles), a thin leg under each corner of a rectangle (the Supports rule) and a
 * rail on every side nobody passes (the Rails rule; decks 1 m up or more): not toward a deck as high, a flight arriving
 * or leaving there, or a wall. A flight is risers of 0.25 m on treads of 0.5 m, ending on its bay's far side: solid to
 * the floor when it starts there, open treads when it starts higher (from a deck).
 */
function deckParts(b: BuildingData, st: BuildingStorey, bays: ReadonlySet<string>, y0: number): { rule: PartRule; site: string; part: BlockPart }[] {
  const out: { rule: PartRule; site: string; part: BlockPart }[] = [];
  if (!st.decks?.length) return out;
  const decks = decksOf(st);
  const timber = buildingPostLook(b) === 'timber';
  const flat = [...decks.values()].filter((d) => !d.steps && bays.has(d.bay));
  for (const h of [...new Set(flat.map((d) => d.height))].sort((p, q) => p - q)) {
    for (const [x0, yy0, x1, yy1] of bayRects(flat.filter((d) => d.height === h).map((d) => d.bay))) {
      const w = (x1 - x0 + 1) * BAY;
      const d = (yy1 - yy0 + 1) * BAY;
      const [ax, az] = [(x0 - 1) * BAY, (yy0 - 1) * BAY];
      const site = `${st.z}:deck:${bayKey(x0, yy0)}`;
      out.push({ rule: 'floor', site, part: block(ax + w / 2, y0 + h - DECK.slab, az + d / 2, w, DECK.slab, d, 'floor') });
      const drop = h - DECK.slab;
      if (drop >= 0.5 && ruleOn(b, 'supports')) {
        const g = DECK.leg / 2 + 0.05;
        for (const [px, pz] of [[ax + g, az + g], [ax + w - g, az + g], [ax + g, az + d - g], [ax + w - g, az + d - g]] as const)
          out.push({ rule: 'support', site: `${st.z}:deckleg:${bayKey(x0, yy0)}`, part: block(px, y0, pz, DECK.leg, r3(drop), DECK.leg, timber ? 'wood' : 'stone') });
      }
    }
  }
  if (ruleOn(b, 'rails')) {
    for (const d of flat) {
      if (d.height < DECK.railFrom) continue;
      const [x, y] = parseBay(d.bay);
      for (const side of SIDES) {
        const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
        if (deckMeets(decks, n, side, d.height)) continue;
        const e = gridEdgeOf(x, y, side);
        if (edgeAt(st, bays, e).style !== 'none') continue;
        const line = (e.o === 'h' ? e.y : e.x) * BAY - BAY;
        const a = ((e.o === 'h' ? e.x : e.y) - 1) * BAY;
        // (The deck's side of the line: the edge's first bay is south or west of it.)
        const [first] = gridEdgeBays(e);
        const side1: 1 | -1 = bayKey(first[0], first[1]) === d.bay ? 1 : -1;
        out.push({ rule: 'rail', site: `${st.z}:deckrail:${gridEdgeKey(e)}`, part: stairRail(e.o, line, a + 0.1, a + BAY - 0.1, side1, y0 + d.height, DECK.rail) });
      }
    }
  }
  for (const d of decks.values()) {
    if (!d.steps || !bays.has(d.bay)) continue;
    const [x, y] = parseBay(d.bay);
    const [dx, dy] = SIDE_DIRS[d.steps.dir];
    const n = Math.round((d.height - d.steps.from) / DECK.rise);
    if (n < 1) continue;
    const tread = Math.min(DECK.tread, BAY / n);
    const [cx, cz] = [x * BAY - BAY / 2, y * BAY - BAY / 2];
    if (d.steps.seats) {
      // (v76) Rows of seats, solid to the floor, along `u` (the climb) and across `v` (toward the climb's left); with an
      // aisle, a stair of the flight's own risers on that side.
      const site = `${st.z}:steps:${d.bay}`;
      const H = BAY / 2;
      const piece = (u: number, v0: number, v1: number, len: number, top: number): BlockPart => {
        const [vc, vl] = [(v0 + v1) / 2, v1 - v0];
        return dx !== 0 ? block(r3(cx + dx * u), y0, r3(cz + dx * vc), len, r3(top), r3(vl), 'stone') : block(r3(cx - dy * vc), y0, r3(cz + dy * u), r3(vl), r3(top), len, 'stone');
      };
      const seats = d.steps.seats;
      const from0 = d.steps.from;
      const rows = Math.round((d.height - d.steps.from) / SEATS.rise);
      const depth = Math.min(SEATS.depth, BAY / rows);
      const stairs = (a0: number, a1: number): void => {
        for (let i = 1; i <= n; i++) out.push({ rule: 'stair', site, part: piece(H - (n - i) * tread - tread / 2, a0, a1, tread, from0 + i * DECK.rise) });
      };
      if (seats === 'passage_left' || seats === 'passage_right') {
        // (v77) A passage on that side, open at the floor: only the rows whose underside clears it bridge it (a lintel
        // from the clear height up to the row's top); the rest of the bay is the aisle stair.
        const [p0, p1] = seats === 'passage_left' ? [H - SEATS.passage, H] : [-H, -H + SEATS.passage];
        for (let i = 1; i <= rows; i++) {
          const top = d.steps.from + i * SEATS.rise;
          if (top - SEATS.rise < SEATS.clear) continue;
          const [vc, vl, u] = [(p0 + p1) / 2, p1 - p0, H - (rows - i) * depth - depth / 2];
          const lintel = dx !== 0 ? block(r3(cx + dx * u), r3(y0 + SEATS.clear), r3(cz + dx * vc), depth, r3(top - SEATS.clear), r3(vl), 'stone') : block(r3(cx - dy * vc), r3(y0 + SEATS.clear), r3(cz + dy * u), r3(vl), r3(top - SEATS.clear), depth, 'stone');
          out.push({ rule: 'stair', site, part: lintel });
        }
        if (seats === 'passage_left') stairs(-H, H - SEATS.passage);
        else stairs(-H + SEATS.passage, H);
        continue;
      }
      const [s0, s1] = seats === 'left' ? [-H, H - SEATS.aisle] : seats === 'right' ? [-H + SEATS.aisle, H] : [-H, H];
      for (let i = 1; i <= rows; i++) out.push({ rule: 'stair', site, part: piece(H - (rows - i) * depth - depth / 2, s0, s1, depth, d.steps.from + i * SEATS.rise) });
      if (seats === 'left') stairs(H - SEATS.aisle, H);
      else if (seats === 'right') stairs(-H, -H + SEATS.aisle);
      continue;
    }
    for (let i = 1; i <= n; i++) {
      // Along the climb from the bay's middle: the top tread ends on the far side.
      const u = BAY / 2 - (n - i) * tread - tread / 2;
      const top = d.steps.from + i * DECK.rise;
      const [base, th] = d.steps.from === 0 ? [0, top] : [top - DECK.rise, DECK.rise];
      const part = dx !== 0 ? block(cx + dx * u, y0 + base, cz, tread, r3(th), BAY, 'stone') : block(cx, y0 + base, cz + dy * u, BAY, r3(th), tread, 'stone');
      out.push({ rule: 'stair', site: `${st.z}:steps:${d.bay}`, part });
    }
  }
  return out;
}

/**
 * A storey's hanging bays (building frame): floored, with no storey of the building under them, so Supports carries
 * them unless they are in the storey's `noSupports` (v70).
 */
export function hangingBays(b: BuildingData, z: number): string[] {
  const st = b.storeys.find((s) => s.z === z);
  if (!st || z < 1) return [];
  const below = new Set(b.storeys.find((s) => s.z === z - 1)?.bays ?? []);
  const wells = stairwells(b).get(z);
  return st.bays.filter((k) => !below.has(k) && flooredOn(st, wells, k));
}

/**
 * Supports (MapMaker 2b; 1d's open point (b): "a room standing in the air has no supports"): under every storey's floor
 * with no storey of the building under it (it hangs: a balcony, an overhang, a room drawn on Level 1 over open ground),
 * a post at each corner of the hanging floor's outline (every bay along it: 4 m), unless the storey below carries that
 * corner. It stands on the highest of the building's `slabs` under it, a floor or a room's ceiling (they are as laid: it
 * goes down through a stairwell, a hole, or a bay whose slab is taken out), else on the ground (its ground level, under
 * its plinth: the copy's ground step fits the ground there), on a footing; a beam under the outline's edges; knee braces
 * where the drop is over 3 m, never lower than 2.25 m over the post's foot (decision 5: braces stay out of walking
 * space). Thin, on the outer edge only, so the navmesh under the overhang stays open. Timber for a timber building, else
 * stone. `low`: the lowest foot (the footprint's levels reach it).
 *
 * Until 2026-12-22 a post stood on the highest floor in any bay round its corner, else on the datum: it went down through
 * the ceiling and the room under it, and ended in the air beside a house of several storeys or one on a plinth. Paint and
 * parts left out are held by the supports' numbers (`0:support:0#n`), so the numbers stay as they were: a footing or a
 * brace a post had then and hasn't now leaves its number free (null), and one it has only now comes after all the others.
 * `older`: the posts as then.
 */
function supportParts(b: BuildingData, slabs: readonly BlockPart[], older: boolean, own?: ReadonlySet<string>): { parts: (BlockPart | null)[]; posts: SupportPost[]; low: number } {
  const out: (BlockPart | null)[] = [];
  const late: BlockPart[] = [];
  const posts: SupportPost[] = [];
  let low = Infinity;
  // (v68: the ground outside, a plinth below the datum.)
  const ground = b.plinth ? -b.plinth : 0;
  const byZ = new Map(b.storeys.map((s) => [s.z, s] as const));
  const wells = stairwells(b);
  const timber = buildingPostLook(b) === 'timber';
  const role = timber ? 'wood' : 'stone';
  const P = timber ? SUPPORT.post : 0.45;
  const minZ = Math.min(...b.storeys.filter((s) => s.bays.length).map((s) => s.z));
  for (const st of [...b.storeys].sort((p, q) => p.z - q.z)) {
    if (st.z < 1 || !st.bays.length) continue;
    const below = new Set(byZ.get(st.z - 1)?.bays ?? []);
    // (v70) A bay whose supports are off is carried by nothing: the posts and beams follow the outline of the rest.
    const bare = new Set(st.noSupports ?? []);
    const hanging = new Set(st.bays.filter((k) => !bare.has(k) && !below.has(k) && flooredOn(st, wells.get(st.z), k)));
    if (!hanging.size) continue;
    // (LONG-BUILDING) One section's: the posts and beams of its own bays, along the outline of all that hangs.
    const its = (k: string | undefined) => !own || (k !== undefined && own.has(`${st.z}|${k}`));
    if (own && ![...hanging].some(its)) continue;
    const under = st.z * STOREY - BUILD_SLAB;
    const corners = new Map<string, [number, number]>();
    for (const k of hanging) {
      const [x, y] = parseBay(k);
      for (const X of [x, x + 1]) for (const Y of [y, y + 1]) corners.set(bayKey(X, Y), [X, Y]);
    }
    const hang = (X: number, Y: number) => hanging.has(bayKey(X, Y));
    for (const [X, Y] of [...corners.values()].sort((p, q) => p[1] - q[1] || p[0] - q[0])) {
      const quad = cornerBays(X, Y);
      const n = quad.filter((q) => hanging.has(q)).length;
      if (n === 4 || quad.some((q) => below.has(q)) || !its(quad.find((q) => hanging.has(q)))) continue;
      // Inside the hanging bays round the corner: flush with the outline.
      const east = hang(X, Y - 1) || hang(X, Y);
      const west = hang(X - 1, Y - 1) || hang(X - 1, Y);
      const north = hang(X - 1, Y) || hang(X, Y);
      const south = hang(X - 1, Y - 1) || hang(X, Y - 1);
      // (In from the outline by half a footing: post and footing inside the building's footprint.)
      const I = Math.max(P, SUPPORT.footing[0]);
      const px = (X - 1) * BAY + ((east && !west ? 1 : west && !east ? -1 : 0) * I) / 2;
      const pz = (Y - 1) * BAY + ((north && !south ? 1 : south && !north ? -1 : 0) * I) / 2;
      // Where it stood until 2026-12-22: on the highest floor of the building round the corner, else the datum.
      let had = 0;
      for (let z2 = st.z - 2; z2 >= Math.max(0, minZ); z2--) {
        if (quad.some((q) => flooredOn(byZ.get(z2), wells.get(z2), q))) {
          had = z2 * STOREY;
          break;
        }
      }
      // Its foot: on the highest floor or ceiling under the post itself, else the ground.
      const over = (q: BlockPart, k: 0 | 2, p: number) => Math.abs(q.position[k] - p) < (q.size[k] + P) / 2 - 1e-6;
      const foot = older ? had : Math.max(ground, ...slabs.filter((q) => over(q, 0, px) && over(q, 2, pz)).map((q) => r3(q.position[1] + q.size[1])).filter((top) => top < under));
      const drop = under - foot;
      if (drop < 0.3) continue;
      low = Math.min(low, foot);
      posts.push({ z: st.z, key: bayKey(X, Y), foot });
      const put = (then: boolean, now: boolean, part: () => BlockPart) => {
        if (then) out.push(now ? part() : null);
        else if (now) late.push(part());
      };
      out.push(block(px, foot, pz, P, drop, P, role));
      put(had === 0, foot <= 0, () => block(px, foot, pz, SUPPORT.footing[0], 0.15, SUPPORT.footing[0], 'stone'));
      // Knee braces along the outline's edges from this corner, where the post is tall enough to keep them high.
      const kneeLow = under - SUPPORT.beam[1] - SUPPORT.knee;
      const braced = (from: number) => under - from > SUPPORT.kneeDrop && kneeLow - from >= SUPPORT.braceClear;
      const arms: [number, number, boolean][] = [
        [1, 0, hang(X, Y - 1) !== hang(X, Y)],
        [-1, 0, hang(X - 1, Y - 1) !== hang(X - 1, Y)],
        [0, 1, hang(X - 1, Y) !== hang(X, Y)],
        [0, -1, hang(X - 1, Y - 1) !== hang(X, Y - 1)],
      ];
      for (const [ax, az, on] of arms) {
        if (!on) continue;
        const t = SUPPORT.brace;
        const a: [number, number, number] = [px + ax * (P / 2), kneeLow, pz + az * (P / 2)];
        const e: [number, number, number] = [px + ax * (P / 2 + SUPPORT.knee), under - SUPPORT.beam[1], pz + az * (P / 2 + SUPPORT.knee)];
        put(braced(had), braced(foot), () => slopeSlab(a, e, t, t, ax ? 'x' : 'z', role));
      }
    }
    // Beams under the hanging floor's outline, one per straight run, inside it.
    const runs = new Map<string, number[]>();
    for (const k of hanging) {
      const [x, y] = parseBay(k);
      for (const side of SIDES) {
        if (hang(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1])) continue;
        const e = gridEdgeOf(x, y, side);
        if (!its(k)) continue;
        const key = `${e.o}|${e.o === 'h' ? e.y : e.x}|${side}`;
        (runs.get(key) ?? runs.set(key, []).get(key)!).push(e.o === 'h' ? e.x : e.y);
      }
    }
    const [bw, bh] = [SUPPORT.beam[0], SUPPORT.beam[1]];
    for (const [key, froms] of [...runs].sort(([p], [q]) => (p < q ? -1 : 1))) {
      const [o, lineS, side] = key.split('|') as ['h' | 'v', string, Side];
      const line = Number(lineS) * BAY - BAY;
      // (Inside: the hanging bay is north of an S edge, south of an N edge, …; over the posts' line.)
      const inset = Math.max(P, SUPPORT.footing[0]) / 2;
      const c = side === 'N' || side === 'E' ? line - inset : line + inset;
      froms.sort((p, q) => p - q);
      let start = froms[0]!;
      let prev = start;
      const flush = () => {
        const [a, e] = [(start - 1) * BAY, prev * BAY];
        out.push(o === 'h' ? block((a + e) / 2, under - bh, c, e - a, bh, bw, role) : block(c, under - bh, (a + e) / 2, bw, bh, e - a, role));
      };
      for (const f of froms.slice(1)) {
        if (f === prev + 1) prev = f;
        else {
          flush();
          start = prev = f;
        }
      }
      flush();
    }
  }
  return { parts: [...out, ...late], posts, low };
}

// ---------------------------------------------------------------- a building as a set piece

/** A building's definition: its choices and what is derived from them. */
export function buildingDefinition(id: string, displayName: string, building: BuildingData): SetPieceDefinition {
  const d = deriveBuilding(building);
  return {
    id,
    displayName,
    family: 'building',
    category: 'My buildings',
    packs: [],
    footprint: d.footprint,
    mirror: 'free',
    ports: d.ports,
    parts: d.parts,
    building,
  };
}

type Held = Pick<SetPieceDefinition, 'footprint' | 'ports' | 'parts' | 'building'>;
const mostOnAStorey = (of: (s: BuildingStorey) => readonly unknown[] | undefined) => (d: Held) => Math.max(0, ...(d.building?.storeys ?? []).map((s) => of(s)?.length ?? 0));
/**
 * What a map holds of one building, and the words a bigger one is refused with. The numbers are the map format's
 * (map/schema.ts SetPieceDefinition), counted here by hand: this is asked as the pointer moves in a drag, and the
 * format's whole check takes about 5 ms on a building of 1,000 parts. longBuildings.test.ts holds the two together.
 */
export const BUILDING_LIMITS: readonly { most: number; count: (d: Held) => number; refused: string }[] = [
  { most: 32, count: (d) => Math.max(...d.footprint.cells.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))), refused: 'Too long: a building reaches at most 256 m from where it was started' },
  { most: 256, count: (d) => d.footprint.cells.length, refused: 'Too big: a building covers at most 256 cells (1,024 bays)' },
  { most: 8, count: (d) => Math.max(-d.footprint.levels[0], d.footprint.levels[1]), refused: 'Too tall: a building goes at most 8 levels up from where it was started, its roof counted, and 8 down' },
  { most: 16, count: (d) => d.building?.storeys.length ?? 0, refused: 'Too tall: a building has at most 16 storeys' },
  { most: 256, count: (d) => d.ports.length, refused: 'Too many ways in: a building has at most 256 doors and openings in its outer walls' },
  { most: MAX_PARTS, count: (d) => d.parts.length, refused: 'Too many parts: a building has at most 1,024 (every wall, floor, post and rail is one)' },
  { most: 32, count: mostOnAStorey((s) => s.stairs), refused: 'Too many stairs and ladders: a storey has at most 32' },
  { most: 256, count: mostOnAStorey((s) => s.decks), refused: 'Too many decks and steps: a storey has at most 256 bays of them' },
  { most: 256, count: mostOnAStorey((s) => s.holes), refused: 'Too many floor holes: a storey has at most 256' },
];
/**
 * Why a map can't hold a building, in plain words; null when it can. The Build tool and the Structure Designer refuse
 * such a one: it would be drawn, but the map could then be neither saved nor opened again.
 */
export const buildingRefusal = (d: Held): string | null => BUILDING_LIMITS.find((l) => l.count(d) > l.most)?.refused ?? null;

/** The windows over two bays that a wall across cut in two, by style: the block they stand in ends inside one. */
const cutWindows = ({ parts }: Pick<Held, 'parts'>): BuildingEdgeStyle[] =>
  parts.flatMap((q) => {
    if (q.kind !== 'block') return [];
    const end = Math.max(q.size[0], q.size[2]) / 2 + 1e-3;
    return (q.doorways ?? []).filter((w) => w.half === BAY && (GLASS_EDGE_STYLES as readonly string[]).includes(w.style) && shapeOf(w.style)?.openings?.some(([u0, u1]) => w.at + u0 < -end || w.at + u1 > end)).map((w) => w.style);
  });
/**
 * The walls of a building whose stored parts were made before 2026-12-25 where a pair of windows stands cut in two and
 * is whole by today's rules: the addresses of each one's parts (those left out by hand too), the windows' own first.
 */
export function pairsCut(def: Numbered): string[][] {
  const c = derivation(def);
  if (!c || c.age < 3) return [];
  return [...blocksAlone(c.of, c.age)].flatMap(([site, blocks]) => {
    const n = blocks.findIndex((q) => cutWindows({ parts: [q] }).some(roomForWall));
    const at = blocks.map((_, k) => (k ? `${site}#${k}` : site));
    return n < 0 ? [] : [[at[n]!, ...at.filter((_, k) => k !== n)]];
  });
}
/**
 * Why an edit can't go into a building made of these (`stood`: as they were before it), null when it can: a wall would
 * stand in the middle of windows that have no room for it between them (Classroom windows, a Shopfront), whichever of
 * the two comes second. Twin windows have the room. One that was cut before stays as it is.
 */
export function windowsRefusal(d: Held, stood: readonly Held[]): string | null {
  const now = cutWindows(d);
  const was = now.length ? stood.flatMap(cutWindows) : [];
  const count = (l: readonly BuildingEdgeStyle[], s: BuildingEdgeStyle): number => l.filter((q) => q === s).length;
  const cut = now.find((s) => count(now, s) > count(was, s));
  return cut ? `An inner wall would cut the ${EDGE_STYLE_LABELS[cut]} in two here: Twin windows leave room for it between them` : null;
}

/** Whether a set piece is a building made of parts. */
export const isBuilding = (def: Pick<SetPieceDefinition, 'building'> | undefined): def is SetPieceDefinition & { building: BuildingData } => !!def?.building;

/** How many bays a building has over all its storeys, and its storeys. */
export function buildingSize(b: BuildingData): { bays: number; storeys: number; width: number; depth: number } {
  const all = b.storeys.flatMap((s) => s.bays.map(parseBay));
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return { bays: all.length, storeys: b.storeys.filter((s) => s.bays.length).length, width: all.length ? Math.max(...xs) - Math.min(...xs) + 1 : 0, depth: all.length ? Math.max(...ys) - Math.min(...ys) + 1 : 0 };
}
