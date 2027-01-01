import { PLAYER } from '../sim/constants.ts';
import { MODEL_FACADES, SIDES, SIDE_DIRS, TILE_DIMENSIONS, coreCatalog, floorInsertBoxes, footprintSize, roomLayoutBoxes, seededRandom, vault, type Corner, type EdgeArch, type EdgeStyle, type Facade, type FacadeStone, type LocalBox, type Side, type TileCatalog, type TileDefinition } from './catalog.ts';
import type { MapDocument, MapEntity, TilePlacement } from './schema.ts';
import { dressingOf, type SurfaceSlot } from './materials.ts';
import { BREAK_WALL_HEALTH } from './mapKeys.ts';
import { logicTargets } from './logic.ts';
import { getProp } from '../content/props.ts';
import { getKitFamily, isKitModel } from '../content/kitProps.ts';
import { envCanBreak, envVariant, getEnvSpecies, isEnvModel } from '../content/environment.ts';
import { terrainBoundary, terrainLowest, terrainTriangles } from './terrain.ts';
import { mapGroundBores, terrainTrianglesCut } from './groundBore.ts';
import { resolveBackdrop } from './backdrop.ts';
import { borderBoxes, borderFloor, electricFenceBoxes, hasBorder } from './border.ts';
import { PLAY_SOFT_ROOM, playAreaWalls, ringBounds, type PlayArea } from './playArea.ts';
import { pathsExtent } from './paths.ts';
import { CORNER_EDGE_STYLES, EDGE_SHAPES, FACADE_EDGE_STYLES, GLASS_EDGE_STYLES, STREET_EDGE_STYLES } from '../content/edgeStyles.generated.ts';
import { archTrim, edgeArches, edgeLattice, edgePaint, edgeSegments, edgeTrimBoxes, shapeOf, type ResolvedEdge, type SideTrim } from './edgeShapes.ts';
import { blockDoorwayPieces, blockTakesDoorways, runPieceBox } from './blockDoorways.ts';
import { doorTrim } from './doorTrim.ts';
import { crownKey, endKey, headKey, parapetsOf, type Crown, type CrownHead, type Parapets, type RoofWalls, type Span } from './parapets.ts';
export { edgePaint, edgeSegments, edgeTrimBoxes, type ResolvedEdge, type SideTrim } from './edgeShapes.ts';

/**
 * `trim` boxes are visual only (baseboards, cornices, frames): never in physics
 * or navigation. `prop` boxes are the collision of placed props: physics and
 * navigation only, the prop's model is drawn instead. `barrier` boxes are
 * invisible walls (round terrain): physics and navigation only.
 */
export type BoxKind = 'floor' | 'wall' | 'solid' | 'trim' | 'prop' | 'barrier';

/** World-space axis-aligned box. Shared by physics, navigation and rendering. */
export interface WorldBox {
  min: [number, number, number];
  max: [number, number, number];
  kind: BoxKind;
  /** Placement that produced this box, for editor focus and debugging. */
  sourceId: string;
  /**
   * Turn about the vertical axis through the box centre (radians; see
   * `yawXZ`). min/max then give the box's size and centre before turning.
   * Curved walls, arches and balconies are built from turned boxes.
   */
  yaw?: number;
  /**
   * Tilt of pitched free blocks (v20), applied before the yaw: pitch about the
   * box's own X axis (+Z end rises), roll about its own Z axis (+X end rises).
   */
  pitch?: number;
  roll?: number;
  /** A tilted strip's place along the curve it is one of, for its texture (LocalBox.tex). */
  tex?: number;
  /**
   * (ART02-G2) Where its texture starts (a point of the box before any turn), in place of the world's origin: a Trim
   * band (the frieze) lays a pattern one band high from its own foot and start, whole repeats wherever it stands
   * (map/faces.ts flatOf). Drawn trim only; a client without it draws the band with the world's texture origin.
   */
  texOrigin?: [number, number, number];
  /**
   * (DYERS-TOOLS C) With a texOrigin: how much its texture is stretched (over 1) or squeezed along the box, so that whole
   * repeats fit between its ends (map/setPieces.ts bandFit). Drawn trim only; a client without it cuts the last repeat.
   */
  texStretch?: number;
  /**
   * (DAMP-FOOT-DOTS) The way out of the wall this thin trim box lies on (damp, salt): its top and underside take the
   * light as if they faced that way too. A ledge 12 mm deep is thinner than a pixel from a few metres, so lit as a floor
   * it came out as a row of dots, bright at noon and dark at evening. Drawn trim only; a client without it draws the dots.
   */
  lit?: [number, number, number];
  /** Material for every face (free blocks), instead of the theme's. */
  surface?: { material: string; tint: string | null };
  /** A room's roof slab (room option Ceiling): its top is painted as the tile's `roof` surface. */
  roof?: true;
  /**
   * A trim box drawn in the walls' paint (LocalBox.paint: a plain arch's spandrels), or in that of the roof it goes on
   * from (map/parapets.ts); `metal`: a bar or barred gate (EdgeShape.paint).
   */
  paint?: SurfaceSlot;
  /** A bar, post or rail of a see-through edge (edgeLattice): it stops bodies and shots, never sight lines. */
  lattice?: true;
  /**
   * Stops bodies and shots but is left out of the bots' navmesh (nav/index.ts NavWorld.build): an open door's leaf
   * (a kit family with a `passage`), which the navmesh's 0.8 m keep-off would otherwise grow until the room it opens
   * into has no navmesh left. Bots walk past it with their real 0.4 m, on the passage's link through the doorway.
   */
  navThrough?: true;
  /** A step of a stair flight (LocalBox.step): MapMaker's headroom check walks these (map/headroom.ts). */
  step?: true;
  /**
   * Stops bodies only (players, bots, vehicles), like a force field: shots, thrown things and sight lines pass. Behind a
   * see-through edge with nothing built beyond it (boundaryLatticeBox), so nobody crawls out between its posts and rails.
   */
  bodyOnly?: true;
  /**
   * A soft edge of the drawn playable area (map/playArea.ts): a wall to the bots' navmesh only. Nothing collides with it
   * (PhysicsWorld leaves it out); the match's out-of-play watch brings back whoever walks past it.
   */
  routesOnly?: true;
  /** The face closing a buried passage's open end (buriedOpenEnds): gone once a portal, a Dead End or another piece is put there. */
  endCap?: true;
  /**
   * Part of breakable wall section k (breakWallEdges; sim/breakWalls.ts): a wall box, or a trim box on that side. Play
   * collides with it through the scenario (it goes when the wall breaks) and draws it apart from the level; the navmesh,
   * MapMaker and every check keep it as a wall.
   */
  breakWall?: number;
  /**
   * With `breakWall`: part of the front (facade) before that wall: its cladding (`face`), or what stands on it (`piece`:
   * a plinth, a buttress, a string course). The wall's hole is cut through it too (sim/breakWalls.ts); without it, trim
   * is gone with the wall.
   */
  front?: 'face' | 'piece';
  /**
   * A front's parapet (map/parapets.ts), whose model is thin sheets: a round goes through it as through a wall at least
   * this thick (m; sim/match.ts), and it is no roof over what stands under it (map/indoors.ts).
   */
  thick?: number;
}

/**
 * (MapMaker 3b) A map as played may carry its buildings' trim (map/setPieces.ts setPieceTrim: string courses, plinths, damp and salt, friezes,
 * skirting, sills, lintels, cornices, pilasters), worked out as its set pieces expand and never stored in a map file. It
 * is drawn with the other trim (buildMapDecor) and never collides. A joining player's welcome brings it with the map
 * (map/validate.ts reads it back), as it brings the structures' ground cuts.
 */
export interface PlayedTrim {
  setPieceTrim?: WorldBox[];
}

/**
 * The rooms whose Collegiate facade has another wall stone (by tile id), where an option of their set piece gives one: worked out as the set pieces
 * expand and never stored in a map file, as the trim is. Drawn only: the stones are of one bullet class, and the shapes are the same.
 */
export interface PlayedStones {
  facadeStones?: Record<string, FacadeStone>;
}

/** The most breakable wall sections a map plays (sim/breakWalls.ts): walls marked past it stay solid (a validator warning). */
export const MAX_BREAK_WALLS = 64;

/** A breakable wall section: the cell sides it is (one, or the two faces of a wall between two pieces), its health and whether shots break it. */
export interface BreakWallEdge {
  k: number;
  /** "gx,gy,gz:S" or ":W" of the wall's line (its south or west cell side). */
  edge: string;
  health: number;
  shots: boolean;
  /** The marked placement that gave it its settings. */
  sourceId: string;
  /** Glass pane ids in it (sim/glass.ts windowPanes ids, without a `:n` suffix): they break with it. */
  glassIds: string[];
}

/** A marked wall that stays solid: a front drawn from models stands before it (MODEL_FACADES), which can't break yet. */
export interface HeldWall {
  /** The placement that marks it. */
  sourceId: string;
  facade: Facade;
}

const facadeOf = (occ: CellOccupant | undefined): Facade | undefined => (occ?.placement.options?.facade === 'none' ? undefined : occ?.placement.options?.facade);

/** The wall a cell itself builds on a side: none (no boxes), or see-through (never breaks). */
function wallOn(map: MapDocument, cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side): 'none' | 'lattice' | 'wall' {
  const { cellSize, levelHeight } = map.classicStructure;
  const style = resolveEdge(cells, x, y, z, side);
  const segs = edgeSegments(style, cellSize / 2, levelHeight);
  if (!segs.length) return 'none';
  return segs.some((seg) => edgeLattice(style, seg)) ? 'lattice' : 'wall';
}

/**
 * The wall on the line between a cell and the one beyond `side` as one upright box, its openings filled (a click on a
 * window means the wall it is in); null where neither builds one.
 */
export function wallSlab(map: MapDocument, cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side): WorldBox | null {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const [dx, dy] = SIDE_DIRS[side];
  const of = (cx: number, cy: number, s: Side): WorldBox | null => {
    const occ = cells.get(cellKey(cx, cy, z));
    const high = occ ? Math.max(0, ...edgeSegments(resolveEdge(cells, cx, cy, z, s), half, levelHeight).map((g) => g[3])) : 0;
    return high ? sideBox(s, cx * cellSize, cy * cellSize, half, -half, half, z * levelHeight, z * levelHeight + high, 0, TILE_DIMENSIONS.wallThickness, occ!.placement.id, 'wall') : null;
  };
  const [a, b] = [of(x, y, side), of(x + dx, y + dy, OPPOSITE[side])];
  if (!a || !b) return a ?? b;
  const at = (k: 0 | 1 | 2) => [Math.min(a.min[k], b.min[k]), Math.max(a.max[k], b.max[k])] as const;
  const [ex, ey, ez] = [at(0), at(1), at(2)];
  return { ...a, min: [ex[0], ey[0], ez[0]], max: [ex[1], ey[1], ez[1]] };
}

/**
 * What stands on the line between a cell and the one beyond `side`, as breakable walls go: a wall that can break, `none`,
 * a see-through side (`lattice`), or a wall behind a front drawn from models (`front`: its facade), which can't yet.
 */
export function breakableSide(map: MapDocument, cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side): { is: 'wall' | 'none' | 'lattice' } | { is: 'front'; facade: Facade } {
  const [dx, dy] = SIDE_DIRS[side];
  const [here, there] = [cells.get(cellKey(x, y, z)), cells.get(cellKey(x + dx, y + dy, z))];
  const a = here ? wallOn(map, cells, x, y, z, side) : 'none';
  const b = there ? wallOn(map, cells, x + dx, y + dy, z, OPPOSITE[side]) : 'none';
  if (a === 'lattice' || b === 'lattice') return { is: 'lattice' };
  if (a === 'none' && b === 'none') return { is: 'none' };
  /** The front drawn from models on a side of a piece, if it wears one there (as frontsOn has it). */
  const modelled = (occ: CellOccupant | undefined, beyond: CellOccupant | undefined, cx: number, cy: number, s: Side): Facade | undefined => {
    const facade = facadeOf(occ);
    return facade && MODEL_FACADES.has(facade) && (!beyond || beyond.def.open) && FACADE_WALLS.has(resolveEdge(cells, cx, cy, z, s)) ? facade : undefined;
  };
  const facade = modelled(here, there, x, y, side) ?? modelled(there, here, x + dx, y + dy, OPPOSITE[side]);
  return facade ? { is: 'front', facade } : { is: 'wall' };
}

/**
 * Which cell sides are breakable walls, as section numbers: a side of a piece with `breakWalls` (its `sides`, or all),
 * and the facing side of the piece beyond it (a wall between two pieces is one wall). Not one behind a front drawn from
 * models (`held`), not a see-through side (bars, fences), not a side with no wall. In the cells' order, at most
 * MAX_BREAK_WALLS: first the walls between pieces without a facade, then those of pieces with one. (A section is known
 * between a page and its host by its place in this list, and builds before these broke only the first kind: theirs keep
 * their places.) Keys: "gx,gy,gz:<world side>".
 */
export function breakWallEdges(map: MapDocument, cells: Map<string, CellOccupant>): { bySide: Map<string, number>; sections: BreakWallEdge[]; over: number; held: HeldWall[] } {
  const bySide = new Map<string, number>();
  const sections: BreakWallEdge[] = [];
  const held = new Map<string, HeldWall>();
  let over = 0;
  if (!map.classicStructure.tiles.some((t) => t.breakWalls)) return { bySide, sections, over, held: [] };
  const marks = (occ: CellOccupant | undefined, side: Side) => {
    const bw = occ?.placement.breakWalls;
    if (!bw) return false;
    return !bw.sides || bw.sides.includes(edgeKey(occ.local, localSide(side, occ.placement.rotation)));
  };
  for (const fronted of [false, true]) for (const [key, occ] of cells) {
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    for (const side of SIDES) {
      const [dx, dy] = SIDE_DIRS[side];
      const there = cells.get(cellKey(gx + dx, gy + dy, gz));
      if (fronted !== !!(facadeOf(occ) || facadeOf(there))) continue;
      const here = `${key}:${side}`;
      if (bySide.has(here)) continue;
      const mine = marks(occ, side);
      if (!mine && !marks(there, OPPOSITE[side])) continue;
      const wall = breakableSide(map, cells, gx, gy, gz, side);
      if (wall.is === 'lattice' || wall.is === 'none') continue;
      const giver = mine ? occ : there!;
      if (wall.is === 'front') {
        held.set(`${giver.placement.id}:${wall.facade}`, { sourceId: giver.placement.id, facade: wall.facade });
        continue;
      }
      if (sections.length >= MAX_BREAK_WALLS) {
        over++;
        continue;
      }
      const k = sections.length;
      const bw = giver.placement.breakWalls!;
      const glassIds: string[] = [];
      const glassOf = (o: CellOccupant | undefined, s: Side) => {
        const ek = o && edgeKey(o.local, localSide(s, o.placement.rotation));
        if (o && ek && o.placement.glass?.[ek]) glassIds.push(`${o.placement.id}:${ek}`);
      };
      const lineX = side === 'N' ? gx : side === 'E' ? gx + 1 : gx;
      const lineY = side === 'N' ? gy + 1 : gy;
      const edge = `${lineX},${lineY},${gz}:${side === 'N' || side === 'S' ? 'S' : 'W'}`;
      if (wallOn(map, cells, gx, gy, gz, side) !== 'none') {
        bySide.set(here, k);
        glassOf(occ, side);
      }
      if (there && wallOn(map, cells, gx + dx, gy + dy, gz, OPPOSITE[side]) !== 'none') {
        bySide.set(`${cellKey(gx + dx, gy + dy, gz)}:${OPPOSITE[side]}`, k);
        glassOf(there, OPPOSITE[side]);
      }
      sections.push({ k, edge, health: bw.health ?? BREAK_WALL_HEALTH.default, shots: !!bw.shots, sourceId: giver.placement.id, glassIds });
    }
  }
  return { bySide, sections, over, held: [...held.values()] };
}

/** Turn an (x, z) offset by `yaw` about +Y (right-handed, the same as physics and the renderer). */
export function yawXZ(x: number, z: number, yaw: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x * c + z * s, -x * s + z * c];
}

export interface Rot {
  x: number;
  y: number;
  z: number;
  w: number;
}

/** Rotation of a turned and tilted box: yaw (about +Y) after pitch (about X) after roll (about Z). Same in physics and rendering. */
export function boxQuat(yaw = 0, pitch = 0, roll = 0): Rot {
  const sy = Math.sin(yaw / 2);
  const cy = Math.cos(yaw / 2);
  // Positive pitch lifts the +Z end (a standard turn about +X would lower it).
  const sp = Math.sin(-pitch / 2);
  const cp = Math.cos(pitch / 2);
  const sr = Math.sin(roll / 2);
  const cr = Math.cos(roll / 2);
  // qY * qX
  const a = { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp };
  // (qY * qX) * qZ
  return { x: a.x * cr + a.y * sr, y: a.y * cr - a.x * sr, z: a.w * sr + a.z * cr, w: a.w * cr - a.z * sr };
}

export function quatMul(a: Rot, b: Rot): Rot {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** Rotate the vector (x, y, z) by a unit quaternion. */
export function quatRotate(q: Rot, x: number, y: number, z: number): [number, number, number] {
  // t = 2 * cross(q.xyz, v); v' = v + w * t + cross(q.xyz, t)
  const tx = 2 * (q.y * z - q.z * y);
  const ty = 2 * (q.z * x - q.x * z);
  const tz = 2 * (q.x * y - q.y * x);
  return [x + q.w * tx + (q.y * tz - q.z * ty), y + q.w * ty + (q.z * tx - q.x * tz), z + q.w * tz + (q.x * ty - q.y * tx)];
}

/** Whether a box is tilted (pitched or rolled), not just turned. */
export const isTilted = (b: Pick<WorldBox, 'pitch' | 'roll'>): boolean => !!(b.pitch || b.roll);

/** A box's 8 corners in world space; corner i has bit0 → max x, bit1 → max y, bit2 → max z (in the box's own frame). */
export function boxCorners(b: Pick<WorldBox, 'min' | 'max' | 'yaw' | 'pitch' | 'roll'>): [number, number, number][] {
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  const out: [number, number, number][] = [];
  if (isTilted(b)) {
    const cy = (b.min[1] + b.max[1]) / 2;
    const q = boxQuat(b.yaw, b.pitch, b.roll);
    for (let i = 0; i < 8; i++) {
      const [x, y, z] = quatRotate(q, (i & 1 ? b.max[0] : b.min[0]) - cx, (i & 2 ? b.max[1] : b.min[1]) - cy, (i & 4 ? b.max[2] : b.min[2]) - cz);
      out.push([cx + x, cy + y, cz + z]);
    }
    return out;
  }
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? b.max[0] : b.min[0];
    const y = i & 2 ? b.max[1] : b.min[1];
    const z = i & 4 ? b.max[2] : b.min[2];
    if (!b.yaw) out.push([x, y, z]);
    else {
      const [rx, rz] = yawXZ(x - cx, z - cz, b.yaw);
      out.push([cx + rx, y, cz + rz]);
    }
  }
  return out;
}

/** A box's outline seen from above, as four (x, z) corners in order round the edge. */
export function boxFootprint(b: Pick<WorldBox, 'min' | 'max' | 'yaw' | 'pitch' | 'roll'>): [number, number][] {
  const c = boxCorners(b);
  return [c[0]!, c[1]!, c[5]!, c[4]!].map((p) => [p[0], p[2]] as [number, number]);
}

/** A turned or tilted box's bounds, worked out once a box (boxes are never changed in place). */
const turnedBounds = new WeakMap<object, { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] }>();

/**
 * A box's bounds in the world, not to be changed: an upright box is its own; a turned or tilted one's are worked out
 * once and kept with the box (MapMaker goes over every box's bounds after each edit).
 */
export function worldBoxBounds(b: WorldBox): { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] } {
  if (!b.yaw && !b.pitch && !b.roll) return b;
  let r = turnedBounds.get(b);
  if (!r) turnedBounds.set(b, (r = boxBounds(b)));
  return r;
}

/** World-axis bounds of a (possibly turned) box. */
export function boxBounds(b: Pick<WorldBox, 'min' | 'max' | 'yaw' | 'pitch' | 'roll'>): { min: [number, number, number]; max: [number, number, number] } {
  if (isTilted(b)) {
    const c = boxCorners(b);
    const axis = (k: 0 | 1 | 2) => c.map((p) => p[k]);
    return { min: [Math.min(...axis(0)), Math.min(...axis(1)), Math.min(...axis(2))], max: [Math.max(...axis(0)), Math.max(...axis(1)), Math.max(...axis(2))] };
  }
  if (!b.yaw) return { min: [...b.min], max: [...b.max] };
  // The footprint's four corners as boxCorners turns them (the same sums, without the corner lists: MapMaker takes
  // the bounds of every box after each edit).
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = 0; i < 4; i++) {
    const [rx, rz] = yawXZ((i === 1 || i === 2 ? b.max[0] : b.min[0]) - cx, (i >= 2 ? b.max[2] : b.min[2]) - cz, b.yaw);
    const x = cx + rx;
    const z = cz + rz;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  return { min: [x0, b.min[1], z0], max: [x1, b.max[1], z1] };
}

type XYZ = { x: number; y: number; z: number };

/** World-axis bounds of each box of a list (min xyz, max xyz), worked out once per list. */
const boundsOf = new WeakMap<readonly WorldBox[], Float64Array>();
function listBounds(boxes: readonly WorldBox[]): Float64Array {
  let out = boundsOf.get(boxes);
  if (out) return out;
  out = new Float64Array(boxes.length * 6);
  boxes.forEach((b, i) => {
    const { min, max } = b.yaw || b.pitch || b.roll ? boxBounds(b) : b;
    out!.set([min[0], min[1], min[2], max[0], max[1], max[2]], i * 6);
  });
  boundsOf.set(boxes, out);
  return out;
}

/**
 * Distance along a normalised ray to the first of `boxes` it enters from outside (a turned or tilted box counts as
 * its world-axis bounds), or null within maxDist. For solids a PhysicsWorld doesn't hold when the navmesh is built:
 * the scenario's breakable props and moving or breaking blocks (the navigation audit's falls and drop links, jump
 * pads' landings).
 */
export function boxesRay(boxes: readonly WorldBox[], o: XYZ, d: XYZ, maxDist: number): number | null {
  if (!boxes.length) return null;
  const bb = listBounds(boxes);
  let best: number | null = null;
  for (let i = 0; i < boxes.length; i++) {
    let t0 = 0;
    let t1 = best ?? maxDist;
    let hit = true;
    for (let a = 0; a < 3 && hit; a++) {
      const oa = a === 0 ? o.x : a === 1 ? o.y : o.z;
      const da = a === 0 ? d.x : a === 1 ? d.y : d.z;
      const lo = bb[i * 6 + a]!;
      const hi = bb[i * 6 + 3 + a]!;
      if (Math.abs(da) < 1e-9) {
        if (oa < lo || oa > hi) hit = false;
        continue;
      }
      let ta = (lo - oa) / da;
      let tb = (hi - oa) / da;
      if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta);
      t1 = Math.min(t1, tb);
      if (t0 > t1) hit = false;
    }
    if (hit && (best === null || t0 < best)) best = t0;
  }
  return best;
}

/** Whether any of `boxes` (a turned or tilted one as its world-axis bounds) overlaps the upright box at `c` with half-size `half`. */
export function boxesOverlap(boxes: readonly WorldBox[], c: XYZ, half: XYZ): boolean {
  if (!boxes.length) return false;
  const bb = listBounds(boxes);
  for (let i = 0; i < boxes.length; i++) {
    const k = i * 6;
    if (c.x + half.x > bb[k]! && c.x - half.x < bb[k + 3]! && c.y + half.y > bb[k + 1]! && c.y - half.y < bb[k + 4]! && c.z + half.z > bb[k + 2]! && c.z - half.z < bb[k + 5]!) return true;
  }
  return false;
}

export interface CellOccupant {
  placement: TilePlacement;
  def: TileDefinition;
  /** Local dz of the tile cell occupying this grid cell. */
  level: number;
  /** The tile cell (local [dx, dy, dz]) occupying this grid cell. */
  local: readonly [number, number, number];
}

export const cellKey = (x: number, y: number, z: number): string => `${x},${y},${z}`;

export function rotateSide(side: Side, rotation: number): Side {
  return SIDES[(SIDES.indexOf(side) + rotation) % 4]!;
}

/** Rotate a local (x, z) offset clockwise by `rotation` quarter turns. */
export function rotateXZ(x: number, z: number, rotation: number): [number, number] {
  let rx = x;
  let rz = z;
  for (let i = 0; i < rotation % 4; i++) [rx, rz] = [rz, -rx];
  // Normalise -0 so cell keys stay stable.
  return [rx + 0, rz + 0];
}

const OPPOSITE: Record<Side, Side> = { N: 'S', E: 'W', S: 'N', W: 'E' };

/** Build the grid occupancy map. Overlapping cells are returned separately for validation. */
export function buildOccupancy(
  map: MapDocument,
  catalog: TileCatalog = coreCatalog,
): { cells: Map<string, CellOccupant>; overlaps: { key: string; ids: [string, string] }[]; unknownTiles: TilePlacement[] } {
  const cells = new Map<string, CellOccupant>();
  const overlaps: { key: string; ids: [string, string] }[] = [];
  const unknownTiles: TilePlacement[] = [];
  for (const placement of map.classicStructure.tiles) {
    const def = catalog.get(placement.tile);
    if (!def) {
      unknownTiles.push(placement);
      continue;
    }
    for (const [dx, dy, dz] of def.cells) {
      const [rx, ry] = rotateXZ(dx, dy, placement.rotation);
      const key = cellKey(placement.x + rx, placement.y + ry, placement.z + dz);
      const existing = cells.get(key);
      if (existing) {
        overlaps.push({ key, ids: [existing.placement.id, placement.id] });
        continue;
      }
      cells.set(key, { placement, def, level: dz, local: [dx, dy, dz] });
    }
  }
  return { cells, overlaps, unknownTiles };
}

function hasPort(occ: CellOccupant, worldSide: Side): boolean {
  const [cx, cy] = occ.local;
  return occ.def.ports.some((p) => p.level === occ.level && (p.cell?.[0] ?? 0) === cx && (p.cell?.[1] ?? 0) === cy && rotateSide(p.side, occ.placement.rotation) === worldSide);
}

/** Key of one side of one tile cell in a placement's `edges`, in the tile's own (unrotated) frame. */
export const edgeKey = (local: readonly [number, number, number], localSide: Side): string => `${local[0]},${local[1]},${local[2]}:${localSide}`;

/** The tile-local side that faces `worldSide` after the placement's rotation. */
export const localSide = (worldSide: Side, rotation: number): Side => SIDES[(SIDES.indexOf(worldSide) - (rotation % 4) + 4) % 4]!;

/** A cell's four sides as [tile-local edge key, world side]. */
export const cellSides = (occ: CellOccupant): [string, Side][] => SIDES.map((side) => [edgeKey(occ.local, localSide(side, occ.placement.rotation)), side]);

/** A tile cell's key in the piece's own frame ("dx,dy,dz"), as `upperFloors` stores it. */
export const localCellKey = (local: readonly number[]): string => `${local[0]},${local[1]},${local[2]}`;

/**
 * Whether a piece can take a floor of its own in one of its cells (MapMaker's "Floor on Level N", `upperFloors`):
 * an upper storey the piece leaves without a full floor. Not the bottom storey (pits, bridges and sunken rooms are
 * floorless on purpose), not stairs, ramps, towers or lifts (their upper storey is the way up), and not buildings
 * drawn from a model (their storeys are in the model).
 */
export function canAddFloor(def: TileDefinition, local: readonly number[]): boolean {
  if (def.model || def.category === 'Vertical') return false;
  const bottom = Math.min(...def.cells.map((c) => c[2]));
  return local[2]! > bottom && !def.floors.includes(local[2]!) && def.cells.some((c) => c[0] === local[0] && c[1] === local[1] && c[2] === local[2]);
}

/** Whether a cell gets a full floor slab: one its piece came with, or one added in MapMaker. */
export function cellSlab(occ: CellOccupant): boolean {
  if (occ.def.floors.includes(occ.level)) return true;
  const added = occ.placement.upperFloors;
  return !!added?.length && added.includes(localCellKey(occ.local)) && canAddFloor(occ.def, occ.local);
}

/** Whether a cell has walkable floor of its own (a full slab or partial floors). */
export function cellHasFloor(occ: CellOccupant): boolean {
  return cellSlab(occ) || !!occ.def.extraFloors?.length;
}

/** How many storeys an edge style reaches into on a level `height` high: 1 for most, 2 for the Grand arch and the High wall, 3 for the Gate arch (its battlements stand over the storey above), 4 for the Towering wall. */
export function edgeStoreys(style: ResolvedEdge, half: number, height: number): number {
  if (style === 'none' || height <= 0) return 1;
  const top = Math.max(0, ...edgeSegments(style, half, height).map((s) => s[3]));
  return Math.max(1, Math.ceil(top / height - 0.01));
}

/** What a tall style would pass through: the level whose floor (or the roof under it) is over the side. */
export interface TallEdgeBlock {
  /** The level (z) it would reach into. */
  level: number;
  /** A floor or room there, or the roof (a Ceiling) of the room it stands in. */
  what: 'floor' | 'roof';
}

/**
 * Whether a style taller than one storey (`edgeStoreys` > 1) on side `side` of cell (x, y, z) would rise through
 * something built over that side: the floor of a storey above where that storey has pieces on both sides of the wall
 * (its upper part would stand inside their room; a tall piece's own storey with no floor of its own there is the room
 * it is for, and doesn't count), or a roof (a Ceiling) on both sides, where its top would stick out of the middle of
 * the roof. Null when it stands clear: an outside wall may rise past the storey above's own wall or above
 * a roof (a high perimeter wall, a parapet), and the lower storey of a two-storey space is what the tall styles are
 * for (the Grand Gallery). Owner, 2026-11-16: a Grand arch on an inside edge on Level 2 went through Level 3 and the roof.
 */
export function tallEdgeBlock(cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side, style: ResolvedEdge, cellSize: number, levelHeight: number): TallEdgeBlock | null {
  const n = edgeStoreys(style, cellSize / 2, levelHeight);
  if (n <= 1) return null;
  const [dx, dy] = SIDE_DIRS[side];
  const sides = [[x, y], [x + dx, y + dy]] as const;
  for (let k = 1; k < n; k++) {
    const below = sides.map(([cx, cy]) => cells.get(cellKey(cx, cy, z + k - 1)));
    const above = sides.map(([cx, cy], i) => {
      const occ = cells.get(cellKey(cx, cy, z + k));
      const under = below[i];
      return occ && !(under && occ.placement === under.placement && !cellHasFloor(occ)) ? occ : undefined;
    });
    if (above[0] && above[1]) return { level: z + k, what: 'floor' };
    if (above[0] || above[1]) continue;
    const roofed = (o: CellOccupant | undefined) => !!o?.placement.options?.ceiling && o.placement.options.ceiling !== 'open';
    if (roofed(below[0]) && roofed(below[1])) return { level: z + k, what: 'roof' };
  }
  return null;
}

/**
 * Resolve a cell side: the cell's own choice for that side, else the
 * neighbour's choice for the shared side, else the classic rule (doorway where
 * ports meet, nothing between open tiles, otherwise the tile's default edge).
 */
export function resolveEdge(cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side): ResolvedEdge {
  const here = cells.get(cellKey(x, y, z));
  if (!here) return 'none';
  const [dx, dy] = SIDE_DIRS[side];
  const there = cells.get(cellKey(x + dx, y + dy, z));
  if (there && there.placement === here.placement) return 'none';
  // Nothing is built against a whole city building (a solid model with no doorways).
  if (here.def.model && !here.def.ports.length) return 'none';
  if (there?.def.model && !there.def.ports.length) return 'none';
  const choice = (occ: CellOccupant | undefined, s: Side) => occ?.placement.edges?.[edgeKey(occ.local, localSide(s, occ.placement.rotation))];
  const picked = choice(here, side) ?? choice(there, OPPOSITE[side]);
  const fallback = here.def.edgeDefaults?.[edgeKey(here.local, localSide(side, here.placement.rotation))] ?? here.def.edgeDefault ?? 'wall';
  const openish = fallback === 'open' || !!(fallback !== 'auto' && EDGE_SHAPES[fallback]?.openDefault);
  let style: EdgeStyle = picked ?? 'auto';
  if (style === 'auto') {
    // Ports meeting: nothing between open ground, no frame of its own on a platform or bridge, else a doorway.
    if (isOpenEdge(cells, x, y, z, side)) style = (here.def.open && there?.def.open) || openish ? 'open' : 'door';
    else style = fallback;
  }
  return style === 'open' || style === 'auto' ? 'none' : style;
}


/**
 * Visual trim for an edge on its inner face: [u0, u1, y0, y1, depth] standing off the wall face, and a sixth number,
 * the turn in the wall's plane, for the tilted pieces (an arch's voussoirs). edgeTrimBoxes has every piece.
 */
export function edgeTrim(style: ResolvedEdge, half: number, height: number): ([number, number, number, number, number] | [number, number, number, number, number, number])[] {
  return edgeTrimBoxes(style, half, height)
    .filter((p) => p.depth !== undefined)
    .map((p) => (p.tilt ? [p.u0, p.u1, p.y0, p.y1, p.depth!, p.tilt] : [p.u0, p.u1, p.y0, p.y1, p.depth!]));
}

/** True when both cells on either side of this edge expose a port toward each other. */
export function isOpenEdge(cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side): boolean {
  const here = cells.get(cellKey(x, y, z));
  const [dx, dy] = SIDE_DIRS[side];
  const there = cells.get(cellKey(x + dx, y + dy, z));
  return !!here && !!there && hasPort(here, side) && hasPort(there, OPPOSITE[side]);
}

/** Whether a side of a cell has been closed with a wall style (a dead end the map maker made): a wall across the passage's middle, a metre up. */
export function walledUpSide(cells: Map<string, CellOccupant>, x: number, y: number, z: number, side: Side, cellSize: number, levelHeight: number): boolean {
  return edgeSegments(resolveEdge(cells, x, y, z, side), cellSize / 2, levelHeight).some(([u0, u1, y0, y1]) => u0 < 0 && u1 > 0 && y0 < 1 && y1 > 1);
}

/** A buried passage: a piece with a bore the hill stays on top of (`cover`), not a mouth, not steps open to the sky. */
export const isBuriedPassage = (def: TileDefinition): boolean => !!def.bore?.cover?.length && !def.bore.open && !def.bore.sky && !def.open;

/** An end of a buried passage that joins nothing: its cell, the side, and the piece. */
export interface BuriedOpenEnd {
  occ: CellOccupant;
  x: number;
  y: number;
  z: number;
  side: Side;
}

/** The measures of "a body can pass" at a passage's end (tunnelJoins), metres. */
export const TUNNEL_JOIN = {
  /** Half the width of the way that must be clear, on the passage's centre line. */
  half: 0.4,
  /** The clear way's height over the passage's floor: from what a body steps over to its head. */
  low: 0.35,
  high: 1.85,
  /** How far past the end the way must be clear (a wall on the cell's line and what stands just inside it). */
  out: 0.6,
  /** How far above or below the passage's floor the floor beyond may be. */
  step: 0.3,
} as const;

/** An end's name: its cell and side. */
export const tunnelEndKey = (e: { x: number; y: number; z: number; side: Side }): string => `${e.x},${e.y},${e.z}:${e.side}`;

/**
 * The passage ends that join something built of blocks (owner, 2026-12-13: "a tunnel joins a building on any level"):
 * a building from the Build tool, a structure, free blocks laid by hand, on whatever level the passage is. An end
 * joins when, just past it, there is a floor at the passage's own height (TUNNEL_JOIN.step) and nothing stands in a
 * body's way on the passage's centre line (an opening or an open side there; a door's leaf is no block). Such an end
 * is no open end: it gets no closing face, no warning, and no portal or Dead End from the tunnel tools. The map is the
 * map as played (set pieces expanded: their blocks are the map's).
 */
export function tunnelJoins(map: MapDocument, ends: readonly { x: number; y: number; z: number; side: Side }[]): Set<string> {
  const out = new Set<string>();
  for (const [key, what] of tunnelEndsFace(map, ends)) if (what === 'joined') out.add(key);
  return out;
}

/**
 * What each passage end faces in the map's blocks: `joined` (tunnelJoins), or `wall` (blocks stand in a body's way
 * there: a building's wall, a door off the passage's centre line); ends facing no block are left out.
 */
export function tunnelEndsFace(map: MapDocument, ends: readonly { x: number; y: number; z: number; side: Side }[]): Map<string, 'joined' | 'wall'> {
  const out = new Map<string, 'joined' | 'wall'>();
  if (!ends.length) return out;
  const { cellSize, levelHeight } = map.classicStructure;
  let blocks: ReturnType<typeof worldBoxBounds>[] | null = null;
  for (const e of ends) {
    blocks ??= blockBoxes(map).map(worldBoxBounds);
    if (!blocks.length) break;
    const [dx, dy] = SIDE_DIRS[e.side];
    // The middle of the end's line, and the clear way from just inside it to TUNNEL_JOIN.out past it.
    const mx = (e.x + dx * 0.5) * cellSize;
    const mz = (e.y + dy * 0.5) * cellSize;
    const floor = e.z * levelHeight;
    const along = (m: number, d: number): [number, number] => (d ? [Math.min(m - d * 0.05, m + d * TUNNEL_JOIN.out), Math.max(m - d * 0.05, m + d * TUNNEL_JOIN.out)] : [m - TUNNEL_JOIN.half, m + TUNNEL_JOIN.half]);
    const [x0, x1] = along(mx, dx);
    const [z0, z1] = along(mz, dy);
    // Where a foot lands past the end.
    const fx = mx + dx * (TUNNEL_JOIN.out - 0.15);
    const fz = mz + dy * (TUNNEL_JOIN.out - 0.15);
    let stood = false;
    let blocked = false;
    for (const b of blocks) {
      if (b.max[0] <= x0 + 1e-6 || b.min[0] >= x1 - 1e-6 || b.max[2] <= z0 + 1e-6 || b.min[2] >= z1 - 1e-6) continue;
      if (b.max[1] > floor + TUNNEL_JOIN.low && b.min[1] < floor + TUNNEL_JOIN.high) {
        blocked = true;
        break;
      }
      if (Math.abs(b.max[1] - floor) <= TUNNEL_JOIN.step && b.min[0] <= fx && b.max[0] >= fx && b.min[2] <= fz && b.max[2] >= fz) stood = true;
    }
    if (blocked) out.set(tunnelEndKey(e), 'wall');
    else if (stood) out.set(tunnelEndKey(e), 'joined');
  }
  return out;
}

/**
 * The ends of buried passages (isBuriedPassage) that lead to nothing built and aren't walled up: without a portal or a
 * Dead End there, the passage would look out into the ground's underside (owner, 2026-11-18). Each is closed with a
 * plain face of the piece's own lining (buriedEndCaps) and validation warns about it (tunnel.mouth_buried). Given the
 * map as played, the ends that join something built of blocks (tunnelJoins) are left out.
 */
export function buriedOpenEnds(cells: Map<string, CellOccupant>, cellSize: number, levelHeight: number, played?: MapDocument): BuriedOpenEnd[] {
  const all = allBuriedOpenEnds(cells, cellSize, levelHeight);
  if (!played || !all.length) return all;
  const joined = tunnelJoins(played, all);
  return joined.size ? all.filter((e) => !joined.has(tunnelEndKey(e))) : all;
}

function allBuriedOpenEnds(cells: Map<string, CellOccupant>, cellSize: number, levelHeight: number): BuriedOpenEnd[] {
  const out: BuriedOpenEnd[] = [];
  for (const [key, occ] of cells) {
    if (!isBuriedPassage(occ.def)) continue;
    const [x, y, z] = key.split(',').map(Number) as [number, number, number];
    for (const side of SIDES) {
      if (!hasPort(occ, side)) continue;
      const [dx, dy] = SIDE_DIRS[side];
      if (cells.has(cellKey(x + dx, y + dy, z)) || walledUpSide(cells, x, y, z, side, cellSize, levelHeight)) continue;
      out.push({ occ, x, y, z, side });
    }
  }
  return out;
}

/** How thick the face closing an open end is (inside the piece's own cell, so nothing past it changes). */
export const END_CAP_THICKNESS = 0.3;

/**
 * The faces closing buried passages' open ends (buriedOpenEnds): a wall across the whole side, from under the floor to
 * the top of the piece's bore, in the piece's own lining (its family's rock, brick or concrete), solid in play.
 */
function buriedEndCaps(cells: Map<string, CellOccupant>, cellSize: number, levelHeight: number, catalog: TileCatalog): { boxes: WorldBox[]; ends: BuriedOpenEnd[] } {
  const half = cellSize / 2;
  const out: WorldBox[] = [];
  const ends = allBuriedOpenEnds(cells, cellSize, levelHeight);
  for (const { occ, x, y, z, side } of ends) {
    const drawn = catalog.drawn(occ.placement) ?? occ.def;
    const lining = drawn.solids?.find((b) => b.kind === 'wall' && b.surface)?.surface;
    // The bore's top at this storey of the piece (its cut boxes are in the piece's frame, from its own level).
    const cutTop = Math.max(...(occ.def.bore?.cut ?? []).map((c) => c[4] ?? 0), 0) - occ.level * levelHeight;
    const top = Math.min(levelHeight, Math.max(2.5, cutTop));
    const b = sideBox(side, x * cellSize, y * cellSize, half, -half, half, z * levelHeight - TILE_DIMENSIONS.floorThickness, z * levelHeight + top, 0, END_CAP_THICKNESS, occ.placement.id, 'wall');
    out.push({ ...b, endCap: true, ...(lining ? { surface: { material: lining.material, tint: lining.tint ?? null } } : {}) });
  }
  return { boxes: out, ends };
}

/**
 * Convert the Classic Grid layout into world boxes. Unconnected ports become
 * solid walls (auto-cap) unless the tile or the creator says otherwise, so
 * ordinary layouts stay enclosed and bots cannot walk off into the void.
 */
export function buildMapGeometry(map: MapDocument, catalog: TileCatalog = coreCatalog): WorldBox[] {
  return buildBoxes(map, catalog, false);
}

/** Visual-only trim (baseboards, cornices, door and window frames, railing posts) for the renderer. */
export function buildMapDecor(map: MapDocument, catalog: TileCatalog = coreCatalog): WorldBox[] {
  return buildBoxes(map, catalog, true);
}

/**
 * A solid prop that can be shot apart: its catalogue entry has health, or the placement its own; with `everything`
 * (the map's `metadata.destruction`) any solid prop but a natural rock. Never one marked `unbreakable`.
 * The generated environment (`env.*`) stays whatever the map says, but for a fallen log (content/environment.ts
 * `envCanBreak`) the map maker gave its own health: solid cover unless toggled.
 */
export function isBreakableProp(e: MapEntity, everything = false): boolean {
  if (e.kind !== 'prop' || !e.solid || e.unbreakable) return false;
  if (isEnvModel(e.model)) return (e.health ?? 0) > 0 && envCanBreak(e.model);
  const def = getProp(e.model);
  if (!def?.collision) return false;
  return !!def.breakable || e.health !== undefined || (everything && !isRock(def));
}

/** Collision of solid props: the prop's box, scaled and turned (as its axis-aligned bounds). */
/** Natural rocks and boulders (not logs or stumps), which collide as rounded tiers. */
const isRock = (def: { id: string; category: string }): boolean => def.category === 'Rocks & Wood' && /rock|boulder|stone|cliff/.test(def.id);

/** The bounds of an environment placement as it lies: half sizes of its variant's built size, scaled (turned by its yaw). */
export function envHalfSize(e: Extract<MapEntity, { kind: 'prop' }>): [number, number, number] | null {
  const species = getEnvSpecies(e.model);
  if (!species) return null;
  return envVariant(species, e.variant).size.map((v) => (v * e.scale) / 2) as [number, number, number];
}

/**
 * Kit prop generators whose pieces are bars or mesh with gaps (tools/content/kitprops.mjs KINDS): the Iron Fence,
 * the chain-link fences, the Volleyball Net and the Tennis Court Fence and Net. Their collision box is a lattice to sight (WorldBox.lattice): bots see you through them, as
 * you see them; the box still stops bodies, and rounds as the surface does (sheet metal: rifles go through).
 */
const LATTICE_KIT_KINDS: ReadonlySet<string> = new Set(['railing', 'chainlink', 'volleynet', 'tenniscourt']);

/** Each solid prop's boxes and whether it is breakable, kept with the prop (entities are never changed in place) for the map's `destruction` they were worked out under. */
const propBoxCache = new WeakMap<MapEntity, { everything: boolean; breakable: boolean; boxes: readonly WorldBox[] }>();

export function propBoxes(map: MapDocument, breakable = false): WorldBox[] {
  const out: WorldBox[] = [];
  // Props riding a mover are drawn only (its blocks collide).
  let carried: Set<string> | null = null;
  for (const e of map.entities) if (e.kind === 'mover' && e.props?.length) for (const id of e.props) (carried ??= new Set()).add(id);
  const everything = !!map.metadata?.destruction;
  for (const e of map.entities) {
    if (e.kind !== 'prop' || !e.solid || carried?.has(e.id)) continue;
    let kept = propBoxCache.get(e);
    if (!kept || kept.everything !== everything) {
      const own = isBreakableProp(e, everything);
      propBoxCache.set(e, (kept = { everything, breakable: own, boxes: onePropBoxes(e, own, []) }));
    }
    // Breakable props are not static: the scenario runtime owns their colliders (ask for them with `breakable`).
    if (kept.breakable === breakable) for (const b of kept.boxes) out.push(b);
  }
  return out;
}

/** One solid prop's boxes, into `out` (`breakable`: the scenario's, where an environment log is its bounds). */
function onePropBoxes(e: Extract<MapEntity, { kind: 'prop' }>, breakable: boolean, out: WorldBox[]): WorldBox[] {
  if (isEnvModel(e.model)) {
    // The environment's shapes collide (map/environment.ts); a breakable log is the scenario's, here as its bounds.
    const half = breakable ? envHalfSize(e) : null;
    if (half) out.push({ min: [e.position[0] - half[0], e.position[1], e.position[2] - half[2]], max: [e.position[0] + half[0], e.position[1] + half[1] * 2, e.position[2] + half[2]], kind: 'prop', sourceId: e.id, ...(e.yaw ? { yaw: e.yaw } : {}) });
    return out;
  }
  const def = getProp(e.model);
  if (!def?.collision) return out;
  const [x, y, z] = e.position;
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  // Boxes turn with the prop (yaw like a mesh's rotation.y: local +Z goes to (sin, cos)), so a prop
  // turned at an angle collides with its own shape, not the much bigger square round it.
  const family = isKitModel(e.model) ? getKitFamily(e.model) : undefined;
  const lattice = { ...(LATTICE_KIT_KINDS.has(family?.kind ?? '') ? ({ lattice: true } as const) : {}), ...(family?.passage ? ({ navThrough: true } as const) : {}) };
  const turned = (px: number, pz: number, hw: number, hd: number, y0: number, y1: number): WorldBox =>
    e.yaw ? { min: [px - hw, y0, pz - hd], max: [px + hw, y1, pz + hd], kind: 'prop', sourceId: e.id, yaw: e.yaw, ...lattice } : { min: [px - hw, y0, pz - hd], max: [px + hw, y1, pz + hd], kind: 'prop', sourceId: e.id, ...lattice };
  if (def.boxes) {
    for (const [x0, y0, z0, x1, y1, z1, own] of def.boxes) {
      const cx = ((x0 + x1) / 2) * e.scale;
      const cz = ((z0 + z1) / 2) * e.scale;
      const b = turned(x + cx * c + cz * s, z - cx * s + cz * c, ((x1 - x0) / 2) * e.scale, ((z1 - z0) / 2) * e.scale, y + y0 * e.scale, y + y1 * e.scale);
      // A part turned in the prop (an ajar door's leaf): its own turn on the prop's, and left out of the navmesh.
      out.push(own ? { ...b, yaw: (e.yaw ?? 0) + own, navThrough: true } : b);
    }
    return out;
  }
  const [w, h, d] = def.collision.map((v) => v * e.scale) as [number, number, number];
  if (isRock(def) && h > PLAYER.maxStepHeight) {
    // Rocks are round, not crates: a wide low tier you can hop onto and a narrower top,
    // so big rocks can be climbed over and their corners don't snag you.
    const low = Math.min(h * 0.5, 0.7);
    out.push(turned(x, z, (w / 2) * 0.85, (d / 2) * 0.85, y, y + low));
    out.push(turned(x, z, (w / 2) * 0.55, (d / 2) * 0.55, y + low, y + h * 0.92));
    return out;
  }
  if (isRock(def)) return out; // pebbles: walk straight over them
  out.push(turned(x, z, w / 2, d / 2, y, y + h));
  return out;
}

/**
 * Blocks the scenario runtime owns (v20): breakable, crumbling and trapdoor
 * blocks, plus solid blocks that logic targets, that start hidden or that a
 * mover carries, force fields (they stop movement only, so they are
 * never level geometry) and glass blocks (sim/glass.ts). Everything else is static level geometry.
 */
export function dynamicBlockIds(map: MapDocument): Set<string> {
  const out = new Set<string>();
  const targets = logicTargets(map.logic);
  const carried = new Set(map.entities.flatMap((e) => (e.kind === 'mover' ? e.blocks : [])));
  for (const e of map.entities) {
    if (e.kind !== 'block') continue;
    if (e.behaviour !== 'solid' || e.startHidden || e.field || e.glass || targets.has(e.id) || carried.has(e.id)) out.add(e.id);
  }
  return out;
}

/**
 * Free blocks as world boxes. Static solid blocks are level geometry; the
 * dynamic ones (see dynamicBlockIds) belong to the scenario runtime, which
 * moves them and turns their colliders on and off (ask for them with
 * `dynamic`: you get them in their idle state, as navigation and the
 * validator see them: present unless they start hidden, movers' blocks at
 * their first point).
 */
const staticBlockBoxes = new WeakMap<MapEntity, readonly WorldBox[]>();
const doorwayTrimBoxes = new WeakMap<MapEntity, readonly WorldBox[]>();

export function blockBoxes(map: MapDocument, dynamic = false): WorldBox[] {
  const out: WorldBox[] = [];
  const dyn = dynamicBlockIds(map);
  const starts = dynamic ? moverStarts(map) : null;
  for (const e of map.entities) {
    if (e.kind !== 'block' || dyn.has(e.id) !== dynamic) continue;
    if (dynamic && e.startHidden) continue;
    const start = starts?.get(e.id);
    if (dynamic) {
      out.push(start ? carriedBox(e, start) : blockBox(e));
      continue;
    }
    // (A static block's boxes are kept with it: entities are never changed in place.)
    let own = staticBlockBoxes.get(e);
    if (!own) staticBlockBoxes.set(e, (own = e.doorways?.length && blockTakesDoorways(e) ? blockDoorwayBoxes(e) : [blockBox(e)]));
    for (const b of own) out.push(b);
  }
  return out;
}

/** What a style whose surround is stone whatever the wall names for it (content/tiles/edges.json, the arched window). */
const PLAIN_DRESSED_STONE = 'core.stone_trim';

/** A static block with doorways (v52), as the pieces round its openings (map/blockDoorways.ts), each in its material. */
function blockDoorwayBoxes(e: Extract<MapEntity, { kind: 'block' }>): WorldBox[] {
  const surface = e.material ? { surface: { material: e.material, tint: e.tint } } : {};
  return blockDoorwayPieces(e).solids.map((p) => ({ ...runPieceBox(e, p), kind: 'floor' as const, sourceId: e.id, ...surface }));
}

/**
 * The frames, voussoirs and soffits of static blocks' doorways (drawn, never collide): in what the wall's own finish is
 * dressed with (materials.ts dressingOf), else in what the wall keeps for them (`frames`), else the theme's trim, as a
 * tile's are. A style's surround of the plain dressed
 * stone (the arched window's) is cut from the wall's dressing too; an oak frame or a painted bar stays what it is.
 */
function blockDoorwayTrim(map: MapDocument): WorldBox[] {
  const out: WorldBox[] = [];
  let dyn: Set<string> | null = null;
  for (const e of map.entities) {
    if (e.kind !== 'block' || !e.doorways?.length || !blockTakesDoorways(e)) continue;
    if ((dyn ??= dynamicBlockIds(map)).has(e.id)) continue;
    let own = doorwayTrimBoxes.get(e);
    if (!own) {
      const dressed = dressingOf(e.material);
      own = blockDoorwayPieces(e).trim.map((p) => {
        const surface = dressed && (!p.surface || (p.surface.material === PLAIN_DRESSED_STONE && !p.surface.tint)) ? dressed : (p.surface ?? e.frames);
        return { ...runPieceBox(e, p), kind: 'trim' as const, sourceId: e.id, ...(surface ? { surface } : {}) };
      });
      doorwayTrimBoxes.set(e, own);
    }
    for (const b of own) out.push(b);
  }
  return out;
}

interface MoverStart {
  pivot: [number, number, number];
  offset: [number, number, number];
  angle: number;
  yaw: number;
}

/** Where each mover-carried block starts: its mover's first point and angle. */
function moverStarts(map: MapDocument): Map<string, MoverStart> {
  const out = new Map<string, MoverStart>();
  for (const m of map.entities) {
    if (m.kind !== 'mover') continue;
    const start = { pivot: m.position, offset: m.points[0]!, angle: m.angles?.[0] ?? 0, yaw: m.yaw };
    for (const id of m.blocks) if (!out.has(id)) out.set(id, start);
  }
  return out;
}

/** A carried block's box at one of its mover's points (the hinge turn tilts it when it faces the mover's way). */
export function carriedBox(e: Extract<MapEntity, { kind: 'block' }>, s: MoverStart): WorldBox {
  const b = blockBox(e);
  const h = e.size[1] / 2;
  let c: [number, number, number] = [e.position[0] - s.pivot[0], e.position[1] + h - s.pivot[1], e.position[2] - s.pivot[2]];
  let pitch = e.pitch ?? 0;
  if (s.angle) {
    const turn = boxQuat(s.yaw);
    const back = { x: -turn.x, y: -turn.y, z: -turn.z, w: turn.w };
    const hinge = quatMul(quatMul(turn, boxQuat(0, s.angle)), back);
    c = quatRotate(hinge, c[0], c[1], c[2]);
    const dy = Math.atan2(Math.sin(e.yaw - s.yaw), Math.cos(e.yaw - s.yaw));
    if (Math.abs(dy) < 1e-6 && !e.roll) pitch += s.angle;
  }
  const cx = s.pivot[0] + s.offset[0] + c[0];
  const cy = s.pivot[1] + s.offset[1] + c[1];
  const cz = s.pivot[2] + s.offset[2] + c[2];
  const [w, , d] = e.size;
  const { pitch: _p, ...rest } = b;
  void _p;
  return { ...rest, min: [cx - w / 2, cy - h, cz - d / 2], max: [cx + w / 2, cy + h, cz + d / 2], ...(pitch ? { pitch } : {}) };
}

export function blockBox(e: Extract<MapEntity, { kind: 'block' }>): WorldBox {
  const [x, y, z] = e.position;
  const [w, h, d] = e.size;
  return {
    min: [x - w / 2, y, z - d / 2],
    max: [x + w / 2, y + h, z + d / 2],
    // Cover (v74 `paint`): a solid box in the theme's cover paint, as a tile's own crates are.
    kind: e.paint === 'solids' && !e.material ? 'solid' : 'floor',
    sourceId: e.id,
    ...(e.yaw ? { yaw: e.yaw } : {}),
    ...(e.pitch ? { pitch: e.pitch } : {}),
    ...(e.roll ? { roll: e.roll } : {}),
    ...(e.material ? { surface: { material: e.material, tint: e.tint } } : {}),
  };
}

/** The terrain's collision mesh, if the map has terrain. */
export function mapTerrainMesh(map: MapDocument, catalog: TileCatalog = coreCatalog): { positions: Float32Array; indices: Uint32Array } | null {
  if (!map.terrain) return null;
  // Tunnels buried in the ground cut their bores out of its surface (groundBore.ts).
  const { cuts } = mapGroundBores(map, catalog);
  return cuts.length ? terrainTrianglesCut(map.terrain, cuts) : terrainTriangles(map.terrain);
}

/** Lowest point anyone can stand on, minus a margin: falling past it kills. */
export function mapKillY(boxes: readonly WorldBox[], map?: MapDocument): number {
  let low = Infinity;
  for (const b of boxes) if (b.kind === 'floor') low = Math.min(low, b.max[1]);
  if (map?.terrain) low = Math.min(low, terrainLowest(map.terrain));
  return Number.isFinite(low) ? low - 14 : -40;
}

/** Edge styles with window openings glass can fill (sim/glass.ts GLASS_EDGES). */
const GLASS_STYLES: ReadonlySet<string> = new Set<string>(GLASS_EDGE_STYLES);

/**
 * What a map's tiles alone make (their cells' walls, slabs and trim, room options, facades, buried ends, the tiles'
 * own solids), in the order buildBoxes lays them. It depends only on the tiles, the grid, whether there is terrain
 * (a sunken floor) and the catalog, so it is kept for the last few tile lists seen (MapMaker phase 1 step 2: an edit
 * to set pieces, blocks or props leaves the tiles as the same objects, and MapMaker asks for the whole map and the
 * levels shown, with and without trim, after every edit).
 */
interface TilePart {
  /** The rooms' options and the cells' walls, slabs and side trim. */
  lead: WorldBox[];
  /** Trim: facades' frames, pack facades, curved pieces' trim. Collision: buried ends, facade cover, tiles' solids. */
  a: WorldBox[];
  b: WorldBox[];
  c: WorldBox[];
  /** Collision: the passage end each of `a`'s closing faces is on (the map's blocks decide which stay: tunnelJoins). */
  ends?: BuriedOpenEnd[];
  /** Collision: the parapets of fronts drawn from models, whole (the map's blocks, ladders and movers open them: roofWalls). */
  roof?: RoofWalls;
}

interface TilePartEntry {
  tiles: readonly TilePlacement[];
  cellSize: number;
  levelHeight: number;
  terrain: boolean;
  catalog: TileCatalog;
  decor: boolean;
  part: TilePart;
}

/** The last tile parts made, newest last (a map, and the levels MapMaker shows of it, with and without trim). */
const tileParts: TilePartEntry[] = [];
const TILE_PARTS_KEPT = 6;

function tilePart(map: MapDocument, catalog: TileCatalog, decor: boolean): TilePart {
  const { tiles, cellSize, levelHeight } = map.classicStructure;
  const terrain = !!map.terrain;
  for (let i = tileParts.length - 1; i >= 0; i--) {
    const e = tileParts[i]!;
    if (e.decor !== decor || e.catalog !== catalog || e.cellSize !== cellSize || e.levelHeight !== levelHeight || e.terrain !== terrain || e.tiles.length !== tiles.length) continue;
    let same = true;
    for (let k = 0; k < tiles.length && same; k++) same = e.tiles[k] === tiles[k];
    if (!same) continue;
    if (i !== tileParts.length - 1) tileParts.push(...tileParts.splice(i, 1));
    return e.part;
  }
  const part = makeTilePart(map, catalog, decor);
  tileParts.push({ tiles: [...tiles], cellSize, levelHeight, terrain, catalog, decor, part });
  if (tileParts.length > TILE_PARTS_KEPT) tileParts.shift();
  return part;
}

function makeTilePart(map: MapDocument, catalog: TileCatalog, decor: boolean): TilePart {
  const { cellSize, levelHeight } = map.classicStructure;
  const { floorThickness } = TILE_DIMENSIONS;
  const { cells } = buildOccupancy(map, catalog);
  const boxes: WorldBox[] = [];
  const half = cellSize / 2;
  const rooms = roomOptionBoxes(map, catalog, cells, decor);
  boxes.push(...rooms.boxes);
  // Breakable walls (sim/breakWalls.ts): their sides' boxes carry their section.
  const breakAt = breakWallEdges(map, cells).bySide;

  for (const [key, occ] of cells) {
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    const cx = gx * cellSize;
    const cz = gy * cellSize;
    const baseY = gz * levelHeight;
    const id = occ.placement.id;

    if (!decor && cellSlab(occ) && !(occ.level === 0 && rooms.noSlabs.has(id))) {
      boxes.push({ min: [cx - half, baseY - floorThickness, cz - half], max: [cx + half, baseY, cz + half], kind: 'floor', sourceId: id });
    }

    // (The walls on this bay's sides, worked out once asked for.)
    const standing: Partial<Record<Side, WorldBox[]>> = {};
    const wallsAt = (s: Side): WorldBox[] =>
      (standing[s] ??= edgeSegments(resolveEdge(cells, gx, gy, gz, s), half, levelHeight).map(([u0, u1, y0, y1, t]) => sideBox(s, cx, cz, half, u0, u1, baseY + y0, baseY + y1, 0, t, id, 'wall')));
    for (const side of SIDES) {
      const style = resolveEdge(cells, gx, gy, gz, side);
      const bw = breakAt.size ? breakAt.get(`${key}:${side}`) : undefined;
      const tag = bw === undefined ? {} : { breakWall: bw };
      if (decor) {
        // Trim marked `outside` dresses the wall's outer face too where nothing is built beyond (an arch from the street).
        const [dx, dy] = SIDE_DIRS[side];
        const outer = !cells.has(cellKey(gx + dx, gy + dy, gz));
        const metal = edgePaint(style);
        // Glass in this window: its sash bars are the pane's (drawn with it, gone when it breaks: sim/glass.ts).
        const glazed = !!occ.placement.glass?.[edgeKey(occ.local, localSide(side, occ.placement.rotation))] && GLASS_STYLES.has(style);
        // A facade frames the openings outside itself (facadeFrames): no second door frame under it.
        const facade = occ.placement.options?.facade;
        const bare = !facade || facade === 'none';
        // (Nor an arch's stones under its cladding: they stand on the facade's face, facadeFrames.)
        for (const p of edgeTrimBoxes(style, half, levelHeight, outer && (bare || !FACADE_WALLS.has(style) || !edgeArches(style).length), glazed ? 'without' : 'all', { frames: bare })) {
          const b = { ...stopAtWalls(sideTrimBox(side, cx, cz, half, baseY, p, id), p, dx ? 2 : 0, () => (dx ? [...wallsAt('S'), ...wallsAt('N')] : [...wallsAt('W'), ...wallsAt('E')])), ...tag };
          boxes.push(metal && !b.surface ? { ...b, paint: metal } : b);
        }
      } else {
        const metal = edgePaint(style);
        const segs = edgeSegments(style, half, levelHeight);
        for (const seg of segs) {
          const [u0, u1, y0, y1, t] = seg;
          const b = sideBox(side, cx, cz, half, u0, u1, baseY + y0, baseY + y1, 0, t, id, 'wall');
          boxes.push({ ...b, ...(metal ? { paint: metal } : {}), ...(edgeLattice(style, seg) ? { lattice: true as const } : {}), ...tag });
        }
        const [dx, dy] = SIDE_DIRS[side];
        if (!cells.has(cellKey(gx + dx, gy + dy, gz))) {
          const shut = boundaryLatticeBox(style, segs, side, cx, cz, half, baseY, id);
          if (shut) boxes.push(shut);
        }
      }
    }
  }

  if (decor) {
    const curved: WorldBox[] = [];
    // Trim on curved pieces (it never collides).
    for (const placement of map.classicStructure.tiles) {
      const def = catalog.drawn(placement);
      for (const solid of def?.solids ?? []) {
        if (solid.kind === 'trim') curved.push(rotateLocalBox(solid, placement.rotation, placement.x * cellSize, placement.z * levelHeight, placement.y * cellSize, placement.id, 'trim'));
      }
    }
    return { lead: boxes, a: facadeFrames(map, cells, breakAt), b: packFacadeBoxes(map, cells, breakAt), c: curved };
  }
  // Facade pieces deep enough to stand against collide (their boxes drawn as decor).
  const cover: WorldBox[] = [];
  packFacadeBoxes(map, cells, breakAt, cover);
  const solids: WorldBox[] = [];
  for (const placement of map.classicStructure.tiles) {
    const def = catalog.drawn(placement);
    if (!def) continue;
    const cx = placement.x * cellSize;
    const cz = placement.y * cellSize;
    const baseY = placement.z * levelHeight;
    for (const f of def.extraFloors ?? []) solids.push(rotateLocalBox(f, placement.rotation, cx, baseY, cz, placement.id, 'floor'));
    if (rooms.ownLayout.has(placement.id)) continue;
    for (const solid of def.solids ?? []) if (solid.kind !== 'trim') solids.push(rotateLocalBox(solid, placement.rotation, cx, baseY, cz, placement.id, solid.kind ?? 'solid'));
  }
  // Buried passages' ends that join nothing are closed (no looking out into the ground's underside).
  const caps = buriedEndCaps(cells, cellSize, levelHeight, catalog);
  return { lead: boxes, a: caps.boxes, b: cover, c: solids, ends: caps.ends, roof: { ...crownsOf(map, cells), tiles: [boxes, cover, solids] } };
}

/** A map's parapets on fronts drawn from models (map/parapets.ts): what is solid of them and where a way opens them. `props` and `blocks`: its static boxes, where they are at hand. */
const roofWalls = (map: MapDocument, catalog: TileCatalog, props?: readonly WorldBox[], blocks?: readonly WorldBox[]): Parapets => parapetsOf(tilePart(map, catalog, false).roof!, map, props, blocks);

function buildBoxes(map: MapDocument, catalog: TileCatalog, decor: boolean): WorldBox[] {
  const part = tilePart(map, catalog, decor);
  const boxes: WorldBox[] = [...part.lead];
  if (decor) {
    boxes.push(...part.a);
    boxes.push(...blockDoorwayTrim(map));
    boxes.push(...doorTrim(map));
    for (const b of (map as MapDocument & PlayedTrim).setPieceTrim ?? []) boxes.push(b);
    boxes.push(...part.b);
    boxes.push(...part.c);
    boxes.push(...roofWalls(map, catalog).trim);
    return boxes;
  }
  // (An end that joins a building or other blocks is left open: tunnelJoins.)
  const joined = part.ends?.length ? tunnelJoins(map, part.ends) : null;
  if (joined?.size) part.a.forEach((cap, i) => joined.has(tunnelEndKey(part.ends![i]!)) || boxes.push(cap));
  else boxes.push(...part.a);
  const props = propBoxes(map);
  const blocks = blockBoxes(map);
  boxes.push(...props);
  boxes.push(...blocks);
  boxes.push(...part.b);
  if (map.terrain) boxes.push(...terrainBoundary(map.terrain));
  const limits = map.bounds ?? (map.playArea ? { ...ringBounds(map.playArea.outline), style: 'invisible' as const, height: 8 } : null);
  if (limits) {
    let floorY = Infinity;
    for (const b of boxes) if (b.kind === 'floor') floorY = Math.min(floorY, b.max[1]);
    if (map.terrain) floorY = Math.min(floorY, terrainLowest(map.terrain));
    const floor = Number.isFinite(floorY) ? floorY : 0;
    boxes.push(...(map.playArea ? playAreaBoxes(limits, map.playArea, floor) : boundaryBoxes(limits, floor)));
  }
  // Borders (cliffs, city blocks, fences…) are solid, and so are placed electric fences.
  if (hasBorder(map)) boxes.push(...borderBoxes(map, borderFloor(map, boxes)));
  boxes.push(...electricFenceBoxes(map));
  boxes.push(...part.c);
  boxes.push(...groundBoxes(map, boxes));
  boxes.push(...roofWalls(map, catalog, props, blocks).solid);
  return boxes;
}

/** Wall styles a corner piece can stand against (solid enough at the corner itself). */
const CORNER_WALLS = new Set<ResolvedEdge>(CORNER_EDGE_STYLES);

/** The two sides meeting at each corner of a cell, and which way that corner lies from the centre. */
const CELL_CORNERS: [Side, Side, number, number][] = [
  ['N', 'E', 1, 1],
  ['E', 'S', 1, -1],
  ['S', 'W', -1, -1],
  ['W', 'N', -1, 1],
];

/**
 * What room options (layout, floor insert, ceiling, corners) add to the map,
 * which placements' floor slabs a sunken centre replaces, and which placements'
 * own furniture a chosen layout replaces.
 */
function roomOptionBoxes(map: MapDocument, catalog: TileCatalog, cells: Map<string, CellOccupant>, decor: boolean): { boxes: WorldBox[]; noSlabs: Set<string>; ownLayout: Set<string> } {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const t = TILE_DIMENSIONS.wallThickness;
  const out: WorldBox[] = [];
  const noSlabs = new Set<string>();
  const ownLayout = new Set<string>();
  let cellsOf: Map<TilePlacement, [number, number, number][]> | null = null;
  for (const placement of map.classicStructure.tiles) {
    const o = placement.options;
    const def = catalog.get(placement.tile);
    if (!o || !def) continue;
    // Ceiling takes on every tile (MapMaker phase 0, Add ceiling: corridors, pack pieces, stairs' tops); layout, floor
    // insert and corners on the configurable rooms alone. A cell whose piece has its own ceiling at the top keeps it.
    const room = !!def.configurable;
    if (!room && (!o.ceiling || o.ceiling === 'open')) continue;
    const [w, d] = footprintSize(def);
    const px = placement.x * cellSize;
    const pz = placement.y * cellSize;
    const baseY = placement.z * levelHeight;
    const local = (b: LocalBox, kind: BoxKind = b.kind ?? 'solid') => out.push(rotateLocalBox(b, placement.rotation, px, baseY, pz, placement.id, kind));
    // (Every placement's cells, gathered once: going through all cells for each room was a pass over the map per room.)
    if (!cellsOf) {
      cellsOf = new Map();
      for (const [key, occ] of cells) {
        const l = cellsOf.get(occ.placement);
        const at = key.split(',').map(Number) as [number, number, number];
        if (l) l.push(at);
        else cellsOf.set(occ.placement, [at]);
      }
    }
    const mine = cellsOf.get(placement) ?? [];

    let area: ReturnType<typeof floorInsertBoxes>['area'];
    if (room && o.floor && o.floor !== 'standard') {
      const ground = mine.filter(([, , z]) => z === placement.z);
      // A pit needs room under it: nothing built below, and no terrain to fill it.
      const sinkable = o.floor !== 'sunken' || (ground.every(([x, y, z]) => !cells.has(cellKey(x, y, z - 1))) && !(map.terrain && placement.z <= 0));
      if (sinkable) {
        const insert = floorInsertBoxes(o.floor, w, d);
        area = insert.area;
        if (insert.replacesSlabs) noSlabs.add(placement.id);
        if (!decor) for (const b of insert.boxes) local(b);
      }
    }
    if (room && o.layout) {
      ownLayout.add(placement.id);
      if (!decor) {
        for (const b of roomLayoutBoxes(o.layout, w, d, placement.id, levelHeight)) {
          // Pieces standing in a raised or sunken centre stand on its floor (tall ones still reach the ceiling).
          const mx = (b.min[0] + b.max[0]) / 2;
          const mz = (b.min[2] + b.max[2]) / 2;
          const inArea = area && mx > area.x0 && mx < area.x1 && mz > area.z0 && mz < area.z1;
          const dy = inArea ? area!.dy : 0;
          const full = b.max[1] >= levelHeight - 1e-6;
          local(dy ? { ...b, min: [b.min[0], b.min[1] + dy, b.min[2]], max: [b.max[0], full ? b.max[1] : b.max[1] + dy, b.max[2]] } : b);
        }
      }
    }
    for (const [x, y, z] of mine) {
      const cx = x * cellSize;
      const cz = y * cellSize;
      const top = z * levelHeight + levelHeight;
      const roofHere = o.ceiling && o.ceiling !== 'open' && !cells.has(cellKey(x, y, z + 1)) && (room || !ownCeiling(def, cells.get(cellKey(x, y, z))!.local, cellSize, levelHeight));
      if (roofHere) {
        const roof = (x0: number, z0: number, x1: number, z1: number) => out.push({ min: [cx + x0, top - TILE_DIMENSIONS.floorThickness, cz + z0], max: [cx + x1, top, cz + z1], kind: 'floor', sourceId: placement.id, roof: true });
        if (decor) {
          if (o.ceiling === 'beams') {
            // Three beams under the roof, across the room's short way in its own frame.
            const alongX = placement.rotation % 2 === 0;
            for (const u of [-half / 2, 0, half / 2]) {
              const y0 = top - TILE_DIMENSIONS.floorThickness - 0.45;
              const y1 = top - TILE_DIMENSIONS.floorThickness;
              out.push(alongX ? { min: [cx - half, y0, cz + u - 0.18], max: [cx + half, y1, cz + u + 0.18], kind: 'trim', sourceId: placement.id } : { min: [cx + u - 0.18, y0, cz - half], max: [cx + u + 0.18, y1, cz + half], kind: 'trim', sourceId: placement.id });
            }
          }
        } else if (o.ceiling === 'skylight') {
          const h = 1.5;
          roof(-half, -half, half, -h);
          roof(-half, h, half, half);
          roof(-half, -h, -h, h);
          roof(h, -h, half, h);
        } else roof(-half, -half, half, half);
      }
      if (o.ceiling === 'vault' && (room || roofHere)) out.push(...(decor ? vaultRibs : vaultBoxes)(cells, x, y, z, def, placement, cellSize, levelHeight));
      if (room && o.corners && o.corners !== 'square') {
        const y0 = z * levelHeight;
        for (const [a, b, sx, sz] of CELL_CORNERS) {
          if (!CORNER_WALLS.has(resolveEdge(cells, x, y, z, a)) || !CORNER_WALLS.has(resolveEdge(cells, x, y, z, b))) continue;
          // The inside corner where the two wall faces meet.
          const ix = cx + sx * (half - t);
          const iz = cz + sz * (half - t);
          out.push(...cornerPiece(o.corners, ix, iz, sx, sz, y0, y0 + levelHeight, placement.id, decor));
        }
      }
    }
  }
  return { boxes: out, noSlabs, ownLayout };
}

/**
 * Whether a piece builds its own ceiling at the top of this cell (local cell `local`): a floor or solid of its own
 * reaching the top 0.6 m of the storey and covering the cell's middle (a pack piece's timber ceiling, a tunnel's
 * crown). Add ceiling leaves such a cell as it is (no second roof fighting the first).
 */
function ownCeiling(def: TileDefinition, local: readonly [number, number, number], cellSize: number, levelHeight: number): boolean {
  const x = local[0] * cellSize;
  const z = local[1] * cellSize;
  const top = (local[2] + 1) * levelHeight;
  const quarter = cellSize / 4;
  for (const b of [...(def.extraFloors ?? []), ...(def.solids ?? [])]) {
    if (b.pitch || b.roll || b.kind === 'trim') continue;
    if (b.max[1] < top - 0.6 || b.min[1] > top) continue;
    if (b.min[0] <= x - quarter && b.max[0] >= x + quarter && b.min[2] <= z - quarter && b.max[2] >= z + quarter) return true;
  }
  return false;
}

/** A vaulted ceiling's strips: 0.2 m thick, their tops at the underside of the floor or roof above. */
const VAULT_T = 0.2;
/**
 * Where a vault springs from its side walls: just over a doorway's head (3 m), so the doors and windows in those walls
 * stay whole (shots and players pass their whole opening; packages/shared/test/setPiecePlay.test.ts).
 */
const VAULT_SPRING = 3.02;

/** Where one cell's vault runs (vaultBoxes): along world z or x, across `span` and along `along`, springing and crown heights. */
function vaultFrame(cells: Map<string, CellOccupant>, gx: number, gy: number, gz: number, def: TileDefinition, placement: TilePlacement, cellSize: number, levelHeight: number) {
  const half = cellSize / 2;
  const t = TILE_DIMENSIONS.wallThickness;
  const [w, d] = footprintSize(def);
  // Along the room's long way, in the world: local y is world z unless the room is turned a quarter (or three).
  const alongZ = (d >= w) === (placement.rotation % 2 === 0);
  const sides: [Side, Side, Side, Side] = alongZ ? ['W', 'E', 'S', 'N'] : ['S', 'N', 'W', 'E'];
  const segs = (side: Side) => edgeSegments(resolveEdge(cells, gx, gy, gz, side), half, levelHeight);
  const inset = (side: Side) => Math.max(0, ...segs(side).map((g) => g[4]));
  const top = levelHeight - TILE_DIMENSIONS.floorThickness;
  const crown = top - VAULT_T - 0.01;
  const spring = Math.min(VAULT_SPRING, crown - 0.1);
  // Across the vault (x for a vault along z), and along it between the walls at its ends.
  const [a0, a1] = alongZ ? [gx * cellSize, gy * cellSize] : [gy * cellSize, gx * cellSize];
  const span: [number, number] = [a0 - half + t, a0 + half - t];
  const along: [number, number] = [a1 - half + inset(sides[2]), a1 + half - inset(sides[3])];
  return { half, t, alongZ, sides, segs, top, crown, spring, a0, a1, span, along, baseY: gz * levelHeight };
}

/** A vault's local boxes (map/catalog.ts vault) as one placement's world boxes. */
const vaultWorld = (boxes: readonly LocalBox[], kind: BoxKind, sourceId: string): WorldBox[] =>
  boxes.map((b) => ({ min: [...b.min], max: [...b.max], kind, sourceId, ...(b.pitch ? { pitch: b.pitch } : {}), ...(b.roll ? { roll: b.roll } : {}), ...(b.tex !== undefined ? { tex: b.tex } : {}) }));

/**
 * The vaulted ceiling (room option `vault`) of one cell of a room: a shallow segmental barrel vault along the room's
 * long way (local y when it is at least as deep as wide), springing 0.5 m in from each side just over the doorways'
 * heads (3.02 m) and rising to 3.29 m on a 4 m level, its strips' tops just under the floor or roof above. It stops at the walls across its ends
 * and runs on through a side with none (into the next vaulted cell). A side that can't carry its springing (no wall,
 * or one lower or thinner than a standard wall: railings, half walls, fences, bars) gets a beam under it, 0.5 m wide
 * and 0.45 m deep; two vaulted cells side by side share theirs. Its ribs are trim (vaultRibs).
 */
function vaultBoxes(cells: Map<string, CellOccupant>, gx: number, gy: number, gz: number, def: TileDefinition, placement: TilePlacement, cellSize: number, levelHeight: number): WorldBox[] {
  const f = vaultFrame(cells, gx, gy, gz, def, placement, cellSize, levelHeight);
  const { half, t, alongZ, a0, along, baseY } = f;
  const id = placement.id;
  const out = vaultWorld(vault(alongZ ? 'z' : 'x', f.span, along, baseY + f.spring, baseY + f.crown, 12, VAULT_T, 'wall'), 'wall', id);
  for (const [side, sign] of [[f.sides[0], -1], [f.sides[1], 1]] as const) {
    // Carried by a standard wall at least as high as the springing (a doorway's piers and lintel count).
    if (f.segs(side).some((g) => g[4] >= t - 0.05 && g[3] >= f.spring)) continue;
    const across: [number, number] = sign < 0 ? [a0 - half, a0 - half + t] : [a0 + half - t, a0 + half];
    const y0 = baseY + f.spring - 0.45;
    const y1 = baseY + f.top;
    out.push(alongZ ? { min: [across[0], y0, along[0]], max: [across[1], y1, along[1]], kind: 'wall', sourceId: id } : { min: [along[0], y0, across[0]], max: [along[1], y1, across[1]], kind: 'wall', sourceId: id });
  }
  return out;
}

/** A vault rib: how wide (along the vault), how deep under it, and how far it sinks into it (no face shared with it). */
const VAULT_RIB = { width: 0.3, depth: 0.1, sink: 0.02 } as const;

/**
 * The ribs under one cell's vaulted ceiling (trim: drawn, never colliding): two arches of dressed stone across the vault
 * at the cell's quarter points, following its curve from side to side, so the shallow vault reads as one from any
 * angle. Each is the vault's own curve lowered by its depth, sunk a little into the vault (no two faces in one plane).
 */
function vaultRibs(cells: Map<string, CellOccupant>, gx: number, gy: number, gz: number, def: TileDefinition, placement: TilePlacement, cellSize: number, levelHeight: number): WorldBox[] {
  const f = vaultFrame(cells, gx, gy, gz, def, placement, cellSize, levelHeight);
  const { width, depth, sink } = VAULT_RIB;
  const out: WorldBox[] = [];
  for (const at of [f.a1 - f.half / 2, f.a1 + f.half / 2]) {
    if (at - width / 2 < f.along[0] || at + width / 2 > f.along[1]) continue;
    out.push(...vaultWorld(vault(f.alongZ ? 'z' : 'x', f.span, [at - width / 2, at + width / 2], f.baseY + f.spring - depth, f.baseY + f.crown - depth, 12, depth + sink, 'trim'), 'trim', placement.id));
  }
  return out;
}

/** One corner treatment at an inside corner (ix, iz), the room lying toward (-sx, -sz). */
function cornerPiece(style: Corner, ix: number, iz: number, sx: number, sz: number, y0: number, y1: number, sourceId: string, decor: boolean): WorldBox[] {
  const sq = (s: number, a: number, b: number, kind: BoxKind): WorldBox => ({ min: [Math.min(ix, ix - sx * s), a, Math.min(iz, iz - sz * s)], max: [Math.max(ix, ix - sx * s), b, Math.max(iz, iz - sz * s)], kind, sourceId });
  const diagonal = (dist: number, len: number, thick: number, kind: BoxKind): WorldBox => {
    // A box across the corner at 45°, its centre `dist` in from the corner along the diagonal.
    const mx = ix - sx * dist;
    const mz = iz - sz * dist;
    return { min: [mx - len / 2, y0, mz - thick / 2], max: [mx + len / 2, y1, mz + thick / 2], yaw: sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4, kind, sourceId };
  };
  switch (style) {
    case 'square':
      return [];
    case 'posts':
      return decor ? [] : [sq(0.7, y0, y1, 'wall')];
    case 'columns':
      return decor ? [sq(0.8, y0, y0 + 0.3, 'trim'), sq(0.8, y1 - 0.35, y1, 'trim')] : [sq(0.6, y0, y1, 'wall')];
    case 'chamfered':
      return decor ? [] : [diagonal(0.45, 1.8, 0.6, 'wall')];
    case 'rounded': {
      if (decor) return [];
      // Three short faces round the corner, like a fillet of radius ~1.4 m.
      const out: WorldBox[] = [];
      const r = 1.4;
      const ox = ix - sx * r;
      const oz = iz - sz * r;
      for (let i = 0; i < 3; i++) {
        const a = ((i + 0.5) / 3) * (Math.PI / 2);
        const px = ox + sx * Math.cos(a) * (r + 0.25);
        const pz = oz + sz * Math.sin(a) * (r + 0.25);
        const len = 2 * (r + 0.25) * Math.sin(Math.PI / 12) + 0.06;
        // Face perpendicular to the radius.
        const ang = Math.atan2(sz * Math.sin(a), sx * Math.cos(a));
        out.push({ min: [px - len / 2, y0, pz - 0.25], max: [px + len / 2, y1, pz + 0.25], yaw: -(ang + Math.PI / 2), kind: 'wall', sourceId });
      }
      return [...out, sq(0.45, y0, y1, 'wall')];
    }
  }
}

/** How far the walkable ground runs past the map's footprint. */
const GROUND_MARGIN = 12;

/**
 * Ground you can stand on under and round a built map (no terrain) whose
 * backdrop draws land there: a slab at the same height the ground is drawn
 * (just under the lowest floor), reaching GROUND_MARGIN past the footprint,
 * fenced in by invisible walls so nobody walks off its edge into the void.
 * Collision only (barrier boxes), so it changes nothing on screen. Maps over
 * water, in space or with terrain get none.
 */
export function groundBoxes(map: MapDocument, boxes: readonly WorldBox[]): WorldBox[] {
  if (map.terrain) return [];
  const ground = resolveBackdrop(map).ground;
  if (ground === 'none' || ground === 'water') return [];
  let [x0, z0, x1, z1, floor] = [Infinity, Infinity, -Infinity, -Infinity, Infinity];
  for (const b of boxes) {
    if (b.kind === 'barrier') continue;
    const bb = boxBounds(b);
    x0 = Math.min(x0, bb.min[0]);
    z0 = Math.min(z0, bb.min[2]);
    x1 = Math.max(x1, bb.max[0]);
    z1 = Math.max(z1, bb.max[2]);
    // The same lowest-floor rule the backdrop draws its ground with.
    floor = Math.min(floor, bb.max[1] < 0.5 ? bb.max[1] : bb.min[1]);
  }
  if (!Number.isFinite(floor)) return [];
  if (map.bounds) {
    x0 = Math.min(x0, map.bounds.min[0]);
    z0 = Math.min(z0, map.bounds.min[1]);
    x1 = Math.max(x1, map.bounds.max[0]);
    z1 = Math.max(z1, map.bounds.max[1]);
  }
  // Roads and trails drawn past the buildings have ground under them too (the backdrop draws it level there).
  const roads = pathsExtent(map.paths);
  if (roads) {
    x0 = Math.min(x0, roads.min[0]);
    z0 = Math.min(z0, roads.min[1]);
    x1 = Math.max(x1, roads.max[0]);
    z1 = Math.max(z1, roads.max[1]);
  }
  [x0, z0, x1, z1] = [x0 - GROUND_MARGIN, z0 - GROUND_MARGIN, x1 + GROUND_MARGIN, z1 + GROUND_MARGIN];
  const top = Math.round(floor * 100) / 100 - 0.05;
  const wall = (min: [number, number, number], max: [number, number, number]): WorldBox => ({ min, max, kind: 'barrier', sourceId: 'ground' });
  return [
    wall([x0, top - 2, z0], [x1, top, z1]),
    wall([x0 - 1, top - 2, z0 - 1], [x0, top + 60, z1 + 1]),
    wall([x1, top - 2, z0 - 1], [x1 + 1, top + 60, z1 + 1]),
    wall([x0, top - 2, z0 - 1], [x1, top + 60, z0]),
    wall([x0, top - 2, z1], [x1, top + 60, z1 + 1]),
  ];
}

/**
 * Walls round the map boundary. Visible walls and fences stand just inside the
 * rectangle; above them (and for invisible boundaries, all the way) an
 * invisible barrier reaches 60 m up so nothing is thrown or jumped out.
 */
export function boundaryBoxes(bounds: NonNullable<MapDocument['bounds']>, floorY = 0): WorldBox[] {
  const [x0, z0] = bounds.min;
  const [x1, z1] = bounds.max;
  const out: WorldBox[] = [];
  const id = '__bounds';
  const t = TILE_DIMENSIONS.wallThickness;
  const visible = bounds.style === 'invisible' ? 0 : bounds.height;
  const y0 = floorY - 20;
  // Invisible barrier outside the line, from deep below to high above.
  out.push(
    { min: [x0 - 1, y0, z0 - 1], max: [x0, floorY + 60, z1 + 1], kind: 'barrier', sourceId: id },
    { min: [x1, y0, z0 - 1], max: [x1 + 1, floorY + 60, z1 + 1], kind: 'barrier', sourceId: id },
    { min: [x0, y0, z0 - 1], max: [x1, floorY + 60, z0], kind: 'barrier', sourceId: id },
    { min: [x0, y0, z1], max: [x1, floorY + 60, z1 + 1], kind: 'barrier', sourceId: id },
  );
  if (!visible) return out;
  const top = floorY + visible;
  if (bounds.style === 'wall') {
    out.push(
      { min: [x0, floorY - 2, z0], max: [x0 + t, top, z1], kind: 'wall', sourceId: id },
      { min: [x1 - t, floorY - 2, z0], max: [x1, top, z1], kind: 'wall', sourceId: id },
      { min: [x0 + t, floorY - 2, z0], max: [x1 - t, top, z0 + t], kind: 'wall', sourceId: id },
      { min: [x0 + t, floorY - 2, z1 - t], max: [x1 - t, top, z1], kind: 'wall', sourceId: id },
    );
    return out;
  }
  // Fence: posts every 2 m and three rails along each side.
  const sides: [number, number, number, number][] = [
    [x0, z0, x1, z0],
    [x0, z1, x1, z1],
    [x0, z0, x0, z1],
    [x1, z0, x1, z1],
  ];
  for (const [ax, az, bx, bz] of sides) {
    const alongX = az === bz;
    const len = alongX ? bx - ax : bz - az;
    const n = Math.max(1, Math.round(len / 2));
    for (let i = 0; i <= n; i++) {
      const u = (alongX ? ax : az) + (len * i) / n;
      out.push(alongX ? { min: [u - 0.08, floorY - 0.5, az - 0.08], max: [u + 0.08, top, az + 0.08], kind: 'wall', sourceId: id } : { min: [ax - 0.08, floorY - 0.5, u - 0.08], max: [ax + 0.08, top, u + 0.08], kind: 'wall', sourceId: id });
    }
    for (const y of [0.15, visible / 2, visible - 0.15]) {
      out.push(alongX ? { min: [ax, floorY + y - 0.07, az - 0.05], max: [bx, floorY + y + 0.07, az + 0.05], kind: 'wall', sourceId: id } : { min: [ax - 0.05, floorY + y - 0.07, az], max: [ax + 0.05, floorY + y + 0.07, bz], kind: 'wall', sourceId: id });
    }
  }
  return out;
}

/** A wall along a drawn outline stands with its middle on the line; a post a little thicker and higher ends it at every corner. */
const LINE_POST = { half: 0.34, over: 0.1 } as const;

/**
 * What a drawn playable area (map/playArea.ts) is made of: the unseen walls of its own lines; the rectangle round it, as
 * on any map (boundaryBoxes, further out round a soft outline), so nothing ever leaves the map; and with a visible style
 * the wall or fence, along the outline instead of the rectangle.
 */
export function playAreaBoxes(bounds: NonNullable<MapDocument['bounds']>, area: PlayArea, floorY = 0): WorldBox[] {
  const id = '__bounds';
  const room = area.edge === 'soft' ? PLAY_SOFT_ROOM : 0;
  const out = boundaryBoxes({ min: [bounds.min[0] - room, bounds.min[1] - room], max: [bounds.max[0] + room, bounds.max[1] + room], style: 'invisible', height: bounds.height }, floorY);
  out.push(...playAreaWalls(area, floorY - 20, floorY + 60, id));
  if (bounds.style === 'invisible') return out;
  const top = floorY + bounds.height;
  const n = area.outline.length;
  const turned = (cx: number, cz: number, hx: number, hz: number, y0: number, y1: number, yaw: number): WorldBox => {
    const box: WorldBox = { min: [cx - hx, y0, cz - hz], max: [cx + hx, y1, cz + hz], kind: 'wall', sourceId: id };
    if (yaw) box.yaw = yaw;
    return box;
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [area.outline[i]!, area.outline[(i + 1) % n]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    const at = (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    if (bounds.style === 'wall') {
      out.push(turned(...a, LINE_POST.half, LINE_POST.half, floorY - 2, top + LINE_POST.over, yaw));
      // (Neighbours lie in each other at a sharp corner: their tops a finger apart, or they'd flicker.)
      const lower = (i === n - 1 && n % 2 ? 2 : i % 2) * 0.01;
      out.push(turned(...at(0.5), len / 2, TILE_DIMENSIONS.wallThickness / 2, floorY - 2, top - lower, yaw));
      continue;
    }
    const posts = Math.max(1, Math.round(len / 2));
    for (let k = 0; k < posts; k++) out.push(turned(...at(k / posts), 0.08, 0.08, floorY - 0.5, top, yaw));
    for (const y of [0.15, bounds.height / 2, bounds.height - 0.15]) out.push(turned(...at(0.5), len / 2, 0.05, floorY + y - 0.07, floorY + y + 0.07, yaw));
  }
  return out;
}

/** A rectangle round everything built (tiles, entities and terrain), `margin` metres out: the "fit to map" boundary. */
export function fitBounds(map: MapDocument, margin = 4, catalog: TileCatalog = coreCatalog): { min: [number, number]; max: [number, number] } | null {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  const grow = (x: number, z: number) => {
    x0 = Math.min(x0, x);
    z0 = Math.min(z0, z);
    x1 = Math.max(x1, x);
    z1 = Math.max(z1, z);
  };
  for (const b of buildBoxes({ ...map, bounds: null, playArea: undefined }, catalog, false)) {
    if (b.kind === 'barrier') continue;
    const { min, max } = boxBounds(b);
    grow(min[0], min[2]);
    grow(max[0], max[2]);
  }
  for (const e of map.entities) grow(e.position[0], e.position[2]);
  if (map.terrain) {
    const t = map.terrain;
    grow(t.origin[0], t.origin[1]);
    grow(t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing);
  }
  if (!Number.isFinite(x0)) return null;
  const snap = (v: number) => Math.round(v * 2) / 2;
  return { min: [snap(x0 - margin), snap(z0 - margin)], max: [snap(x1 + margin), snap(z1 + margin)] };
}

/**
 * A box along one side of a cell: u runs along the side, v is the distance in
 * from the cell boundary (wall slabs span v 0..thickness; trim stands off the
 * inner face).
 */
function sideBox(side: Side, cx: number, cz: number, half: number, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, sourceId: string, kind: BoxKind): WorldBox {
  switch (side) {
    case 'N':
      return { min: [cx + u0, y0, cz + half - v1], max: [cx + u1, y1, cz + half - v0], kind, sourceId };
    case 'S':
      return { min: [cx + u0, y0, cz - half + v0], max: [cx + u1, y1, cz - half + v1], kind, sourceId };
    case 'E':
      return { min: [cx + half - v1, y0, cz + u0], max: [cx + half - v0, y1, cz + u1], kind, sourceId };
    case 'W':
      return { min: [cx - half + v0, y0, cz + u0], max: [cx - half + v1, y1, cz + u1], kind, sourceId };
  }
}

/**
 * A see-through edge (a fence, bars) with nothing built beyond it is where the map's built area ends: its gaps let a
 * crouched or prone body (a small character most of all) out between the posts and under the rails, onto ground nothing
 * routes back from (Atomic Court, 2026-11-19: a team spawning on a player who had crawled out). One body-only box
 * (WorldBox.bodyOnly) closes it from the floor to its top: shots, thrown things and sight still pass between the slats.
 * Not for an edge with a doorway in it (a gate is a way through). Null for any other edge.
 */
export function boundaryLatticeBox(style: ResolvedEdge, segs: readonly (readonly [number, number, number, number, number])[], side: Side, cx: number, cz: number, half: number, baseY: number, sourceId: string): WorldBox | null {
  const shape = shapeOf(style);
  if (!shape || shape.openings?.length || !segs.some((seg) => edgeLattice(style, seg))) return null;
  let top = 0;
  let t = 0;
  for (const seg of segs) {
    top = Math.max(top, seg[3]);
    t = Math.max(t, seg[4]);
  }
  if (top <= 0) return null;
  return { ...sideBox(side, cx, cz, half, -half, half, baseY, baseY + top, 0, t || 0.1, sourceId, 'barrier'), bodyOnly: true };
}

/** A trim box on one side of a cell (edgeTrimBoxes): tilted in the wall's plane, it is rolled on a north or south side (u runs along x) and pitched on an east or west one (u along z). */
function sideTrimBox(side: Side, cx: number, cz: number, half: number, baseY: number, p: SideTrim, sourceId: string): WorldBox {
  const b: WorldBox = { ...sideBox(side, cx, cz, half, p.u0, p.u1, baseY + p.y0, baseY + p.y1, p.v0, p.v1, sourceId, 'trim'), ...(p.surface ? { surface: p.surface } : {}) };
  if (!p.tilt) return b;
  return side === 'N' || side === 'S' ? { ...b, roll: p.tilt } : { ...b, pitch: p.tilt };
}

/**
 * A board that stands on its wall's face (skirting, the one under the ceiling) runs as wide as its bay. Where the bay's next
 * side has a wall it ends at that wall's face: on through it, its end showed in the wall's outer face, a dark tick at every
 * outside corner (TRIM-THROUGH). Only where that wall holds the whole end. `u`: the axis the board runs along; `walls`: those
 * of the sides round the corner.
 */
function stopAtWalls(b: WorldBox, p: SideTrim, u: 0 | 2, walls: () => readonly WorldBox[]): WorldBox {
  if (p.depth === undefined || p.tilt) return b;
  const v = u ? 0 : 2;
  const [min, max] = [[...b.min], [...b.max]] as [WorldBox['min'], WorldBox['max']];
  for (const w of walls()) {
    if (w.min[1] > b.min[1] + 1e-6 || w.max[1] < b.max[1] - 1e-6 || w.min[v] > b.min[v] + 1e-6 || w.max[v] < b.max[v] - 1e-6) continue;
    if (w.min[u] < min[u] + 1e-6 && w.max[u] > min[u] && w.max[u] < max[u]) min[u] = w.max[u];
    if (w.max[u] > max[u] - 1e-6 && w.min[u] < max[u] && w.min[u] > min[u]) max[u] = w.min[u];
  }
  return { ...b, min, max };
}

function rotateLocalBox(box: LocalBox, rotation: number, cx: number, baseY: number, cz: number, sourceId: string, kind: BoxKind): WorldBox {
  // Style Pack pieces keep their own material in any theme.
  const surface = { ...(box.surface ? { surface: { material: box.surface.material, tint: box.surface.tint ?? null } } : {}), ...(box.paint ? { paint: box.paint } : {}), ...(box.lattice ? { lattice: true as const } : {}), ...(box.step ? { step: true as const } : {}) };
  if (box.yaw || box.pitch || box.roll) {
    // Turned (and tilted) boxes keep their size; the centre turns with the tile and the yaw adds the tile's quarter turns.
    const hx = (box.max[0] - box.min[0]) / 2;
    const hz = (box.max[2] - box.min[2]) / 2;
    const [mx, mz] = rotateXZ((box.min[0] + box.max[0]) / 2, (box.min[2] + box.max[2]) / 2, rotation);
    const yaw = (box.yaw ?? 0) + (rotation % 4) * (Math.PI / 2);
    return { min: [cx + mx - hx, baseY + box.min[1], cz + mz - hz], max: [cx + mx + hx, baseY + box.max[1], cz + mz + hz], kind, sourceId, ...(yaw ? { yaw } : {}), ...(box.pitch ? { pitch: box.pitch } : {}), ...(box.roll ? { roll: box.roll } : {}), ...(box.tex !== undefined ? { tex: box.tex } : {}), ...surface };
  }
  const [ax, az] = rotateXZ(box.min[0], box.min[2], rotation);
  const [bx, bz] = rotateXZ(box.max[0], box.max[2], rotation);
  return {
    min: [cx + Math.min(ax, bx), baseY + box.min[1], cz + Math.min(az, bz)],
    max: [cx + Math.max(ax, bx), baseY + box.max[1], cz + Math.max(az, bz)],
    kind,
    sourceId,
    ...surface,
  };
}

/** Triangulate boxes into an indexed mesh (for navmesh generation). */
export function boxesToTriangles(boxes: readonly WorldBox[]): { positions: Float32Array; indices: Uint32Array } {
  const positions = new Float32Array(boxes.length * 8 * 3);
  const indices = new Uint32Array(boxes.length * 36);
  // Corner i has bit0 -> max x, bit1 -> max y, bit2 -> max z.
  // Faces wound counter-clockwise when viewed from outside (Recast expects CCW-up floors).
  const faces = [
    [0, 4, 6, 2], // -x
    [1, 3, 7, 5], // +x
    [0, 1, 5, 4], // -y
    [2, 6, 7, 3], // +y
    [0, 2, 3, 1], // -z
    [4, 5, 7, 6], // +z
  ];
  boxes.forEach((b, i) => {
    boxCorners(b).forEach((p, c) => positions.set(p, (i * 8 + c) * 3));
    faces.forEach((f, fi) => {
      const o = i * 36 + fi * 6;
      const base = i * 8;
      indices.set([base + f[0]!, base + f[1]!, base + f[2]!, base + f[0]!, base + f[2]!, base + f[3]!], o);
    });
  });
  return { positions, indices };
}

// ---------------------------------------------------------------- city facades and tile models

/** One facade piece (a node in city/facades.glb): its bottom centre on the street face, turned to face out, stretched by sx / sy. */
export interface FacadePiece {
  piece: string;
  /** The GLB holding the piece (a node of that name). */
  file: string;
  at: [number, number, number];
  yaw: number;
  sx: number;
  sy: number;
}

/** Facade kit pieces at 4/3 scale: every wall piece is 2.667 m wide and 4 m (bands and cornices 1.333 m) tall. */
const BAY = 8 / 3;
const BAND = 4 / 3;
/** Facades stand this far out from our walls: the kit's windows sit up to 0.3 m back from their face. */
const FACADE_OUT = 0.32;
/**
 * Frames round the openings of walls that wear a facade (trim, never collides): the reveal between the facade and our
 * wall. An arch's frame goes up to its springing; over that the facade is dressed as our wall is, on the arch's own curve
 * (its collision climbs along it in steps): the underside goes on through it, and the stones stand on its face.
 * `breakAt`: breakWallEdges' sides (the frames of a breakable wall go with it, as the trim inside does).
 */
function facadeFrames(map: MapDocument, cells: Map<string, CellOccupant>, breakAt: ReadonlyMap<string, number>): WorldBox[] {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const out: WorldBox[] = [];
  const f = 0.15;
  for (const [key, occ] of cells) {
    const facade = occ.placement.options?.facade;
    if (!facade || facade === 'none') continue;
    const depth = MODEL_FACADES.has(facade) ? FACADE_OUT : PACK_FACADES[facade as PackFacade].depth;
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    for (const side of SIDES) {
      const style = resolveEdge(cells, gx, gy, gz, side);
      const [dx, dy] = SIDE_DIRS[side];
      const there = cells.get(cellKey(gx + dx, gy + dy, gz));
      if (there && !there.def.open) continue;
      // Open ground next door builds its own wall on this side: the facade stands outside that one.
      const base = there && resolveEdge(cells, gx + dx, gy + dy, gz, OPPOSITE[side]) !== 'none' ? TILE_DIMENSIONS.wallThickness : 0;
      const arches = edgeArches(style);
      // (An arch no facade clads shows its own stones, on our wall.)
      if (arches.length && !FACADE_WALLS.has(style)) continue;
      const bw = breakAt.size ? breakAt.get(`${key}:${side}`) : undefined;
      const frame = (b: WorldBox) => out.push(bw === undefined ? b : { ...b, breakWall: bw });
      // The style's openings (doorways, windows: content/tiles/edges.json).
      for (const [u0, u1, y0, y1] of shapeOf(style)?.openings ?? []) {
        const arch = arches.find((a) => a.u[0] === u0);
        const top = arch ? arch.y[0] : Math.min(y1, levelHeight);
        const pieces: [number, number, number, number][] = arch ? [[u0 - f, u0, y0, top], [u1, u1 + f, y0, top]] : [[u0 - f, u0, y0, top + f], [u1, u1 + f, y0, top + f], [u0, u1, top, top + f]];
        if (y0 > 0) pieces.push([u0, u1, y0 - f, y0]);
        for (const [a, b, c, d] of pieces) frame(sideBox(side, gx * cellSize, gy * cellSize, half, a, b, gz * levelHeight + c, gz * levelHeight + d, -base - depth - 0.02, -base, occ.placement.id, 'trim'));
        // The arch's stones, no taller than the storey leaves room for over its crown.
        const room = arch ? levelHeight - arch.y[1] : 0;
        if (!arch || room < 0.05) continue;
        const cut = ARCH_STONES[facade];
        const stone = (y0 > 0 && cut?.window) || cut?.door;
        const [band, key, proud] = [stone?.band ?? arch.band, arch.key ?? 0, stone?.proud ?? arch.depth ?? 0.06];
        const fit = Math.min(1, room / (band + key));
        const cutFrom = (s?: { material: string; tint: string | null }) => (s ? { surface: { material: s.material, tint: s.tint } } : {});
        const put = (p: SideTrim) => frame(sideTrimBox(side, gx * cellSize, gy * cellSize, half, gz * levelHeight, { ...p, v0: p.v0 - base - depth, v1: p.v1 - base - depth }, occ.placement.id));
        for (const p of archTrim({ ...arch, band: band * fit, key: key * fit, depth: proud }, 0, true, depth, {}, { closed: stone?.closed })) put({ ...p, ...cutFrom(p.tilt || p.v1 > 0 ? stone : (stone?.key ?? stone)) });
        // The blocks a doorway's arch springs from.
        if (y0 <= 0) for (const [a, b] of [[u0 - band * fit, u0], [u1, u1 + band * fit]] as const) put({ u0: a, u1: b, y0: top - 0.15, y1: top, v0: -proud - 0.02, v1: 0, ...cutFrom(stone) });
      }
    }
  }
  return out;
}
const CITY_FACADE_FILE = 'city/facades.glb';
/**
 * What shuts the end of a facade whose panels are skins (the city kit's; the packs' own panels are boxes with sides):
 * a plain piece and how tall it is, for the ground floor and the storeys above, and over the roof line a piece as tall
 * as the cornice, with how far the cornice reaches behind its face and in front of it (the plaster one has its own ends).
 */
interface FacadeEnd {
  ground: readonly [piece: string, tall: number];
  upper: readonly [piece: string, tall: number];
  cornice?: readonly [piece: string, behind: number, before: number];
  /** How far its shop windows on the ground floor lie behind its face at their sides (what goes on beside them needs a side there). */
  back?: number;
}
/** Facades drawn from models (the city kit, and the Orbital and Neon packs' own pieces); the box-built Style Pack facades are packFacadeBoxes. */
const FACADE_SETS: Partial<Record<Facade, { ground: string[]; upper: string[]; band: string; cornice: string; crown: number; column: string; cap?: string; end?: FacadeEnd; file: string }>> = {
  brick: { ground: ['Brick_Window_Trim_Single', 'Brick_BottomTrim'], upper: ['Brick_Window_Trim_Single', 'Brick_Plain_3'], band: 'Brick_Plain_1', cornice: 'Cornice_Brick_Center', crown: BAND, column: 'Trim_Column_Center', end: { ground: ['Brick_Plain_3', 4], upper: ['Brick_Plain_3', 4], cornice: ['Brick_Plain_1', 0.533, 0] }, file: CITY_FACADE_FILE },
  storefront: { ground: ['Metal_FullWindow', 'Metal_FirstFloor_Window'], upper: ['Brick_Window_Square_Single', 'Brick_Plain_3'], band: 'Metal_Plain_1', cornice: 'Cornice_Metal_Center', crown: BAND, column: 'Metal_Column_Center', cap: 'Trim_Column_Center', end: { ground: ['Metal_Plain_1', BAND], upper: ['Brick_Plain_3', 4], cornice: ['Metal_Plain_1', 0.133, 0.133] }, file: CITY_FACADE_FILE },
  plaster: { ground: ['Trim_FirstFloor_Window_001', 'Trim_FirstFloor_Wall'], upper: ['Trim_Window', 'Trim_Plain_3'], band: 'Brick_Plain_1', cornice: 'Cornice_Trim_Center', crown: BAND, column: 'Trim_Column_Center', end: { ground: ['Trim_Plain_3', 4], upper: ['Trim_Plain_3', 4], back: 0.12 }, file: CITY_FACADE_FILE },
  // Style Packs: our own pieces (tools/content/prepare-packs.mjs), on the same 8/3 m bays and 4 m storeys.
  hull: { ground: ['Hull_Viewport', 'Hull_Panel'], upper: ['Hull_Viewport', 'Hull_Panel'], band: 'Hull_Band', cornice: 'Hull_Cornice', crown: 0.45, column: 'Hull_Column', file: 'packs/facades_orbital.glb' },
  glass: { ground: ['Glass_Lobby', 'Glass_Pane'], upper: ['Glass_Lit', 'Glass_Pane'], band: 'Glass_Band', cornice: 'Glass_Cornice', crown: 0.6, column: 'Glass_Column', file: 'packs/facades_neon.glb' },
  neon: { ground: ['Neon_Shop', 'Neon_ShopWall'], upper: ['Neon_Window', 'Neon_Wall'], band: 'Neon_Band', cornice: 'Neon_Cornice', crown: 0.7, column: 'Neon_Column', file: 'packs/facades_neon.glb' },
};
type FacadeSet = NonNullable<(typeof FACADE_SETS)[Facade]>;
const piecesOf = (f: FacadeSet) => [...f.ground, ...f.upper, f.band, f.cornice, f.column];
/** Every facade piece name in each facade file (a GLB holding a node per piece). */
export const FACADE_FILES: Readonly<Record<string, readonly string[]>> = (Object.values(FACADE_SETS) as FacadeSet[]).reduce<Record<string, string[]>>((acc, f) => {
  acc[f.file] = [...new Set([...(acc[f.file] ?? []), ...piecesOf(f)])];
  return acc;
}, {});
/** Every city facade piece name (city/facades.glb holds exactly these). */
export const FACADE_PIECES: readonly string[] = FACADE_FILES[CITY_FACADE_FILE]!;

/** Edges that get a facade on their outside (solid enough to dress). */
const FACADE_WALLS = new Set<ResolvedEdge>(FACADE_EDGE_STYLES);

/** Which sides of a map's cells wear a front drawn from models, and how: buildFacades draws them, crownsOf takes their parapets. */
function frontsOn(map: MapDocument, cells: Map<string, CellOccupant>) {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const exterior = (gx: number, gy: number, gz: number, side: Side) => {
    const [dx, dy] = SIDE_DIRS[side];
    const there = cells.get(`${gx + dx},${gy + dy},${gz}`);
    return !there || !!there.def.open;
  };
  /** How far out from the cell edge the facade's face stands: past the neighbour's own wall, if open ground next door builds one. */
  const standOff = (gx: number, gy: number, gz: number, side: Side) => {
    const [dx, dy] = SIDE_DIRS[side];
    const walled = cells.has(`${gx + dx},${gy + dy},${gz}`) && resolveEdge(cells, gx + dx, gy + dy, gz, OPPOSITE[side]) !== 'none';
    return (walled ? TILE_DIMENSIONS.wallThickness : 0) + FACADE_OUT;
  };
  /** The model facade on one side of a cell, if it wears one there. */
  const skin = (gx: number, gy: number, gz: number, side: Side) => {
    const facade = cells.get(cellKey(gx, gy, gz))?.placement.options?.facade;
    const set = facade && FACADE_SETS[facade];
    const style = resolveEdge(cells, gx, gy, gz, side);
    return set && FACADE_WALLS.has(style) && exterior(gx, gy, gz, side) ? { set, style, off: standOff(gx, gy, gz, side) } : undefined;
  };
  /** How high a style's wall stands at its corners, alike at both (0: a railing, bars, nothing). */
  const rise = (style: ResolvedEdge) => Math.max(0, ...edgeSegments(style, half, levelHeight).filter(([u0, , , , t]) => u0 <= 1e-6 - half && t >= 0.3).map((g) => g[3]));
  /** The facade on one side of a cell with a cornice on it: nothing is built above, and the wall reaches the roof line. */
  const crowned = (gx: number, gy: number, gz: number, side: Side) => {
    const on = skin(gx, gy, gz, side);
    return on && rise(on.style) >= levelHeight - 1e-6 && !cells.has(cellKey(gx, gy, gz + 1)) ? on : undefined;
  };
  /** How high the end toward `to` of a facade on `side`, `off` out, is shut in a storey: the facade goes on there, or a wall stands across. */
  const shut = (gx: number, gy: number, gz: number, side: Side, to: Side, off: number) => {
    const [sx, sy] = SIDE_DIRS[side];
    const [ax, ay] = SIDE_DIRS[to];
    const on = skin(gx + ax, gy + ay, gz, side);
    return Math.max(on && on.off > off - 1e-6 ? rise(on.style) : 0, rise(resolveEdge(cells, gx + sx, gy + sy, gz, to)), rise(resolveEdge(cells, gx + sx + ax, gy + sy + ay, gz, OPPOSITE[to])));
  };
  return { exterior, standOff, skin, rise, crowned, shut };
}

/** Whether a piece of a side's wall reaches the roof line there (a full wall, or the band over an opening): the front crowns it. */
const reachesRoof = (y0: number, y1: number, levelHeight: number): boolean => y1 >= levelHeight - 1e-6 && (y0 > 0 || y1 - y0 >= levelHeight - 1e-6);

/** Every stretch of parapet buildFacades draws where no way opens it, and every corner column over a roof line (map/parapets.ts). */
function crownsOf(map: MapDocument, cells: Map<string, CellOccupant>): Pick<RoofWalls, 'crowns' | 'heads'> {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const crowns: Crown[] = [];
  const heads: CrownHead[] = [];
  let on: ReturnType<typeof frontsOn> | null = null;
  for (const [key, occ] of cells) {
    const front = occ.placement.options?.facade;
    const set = front && FACADE_SETS[front];
    if (!set) continue;
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    if (cells.has(cellKey(gx, gy, gz + 1))) continue;
    const id = occ.placement.id;
    const { skin, standOff, rise, crowned } = (on ??= frontsOn(map, cells));
    const [cx, cz, baseY] = [gx * cellSize, gy * cellSize, gz * levelHeight];
    // A stretch on one side of the cell, from u0 to u1 along it.
    const stretch = (side: Side, u0: number, u1: number, y: number): Crown => {
      const [dx, dy] = SIDE_DIRS[side];
      const along = dx ? cz : cx;
      return { id, front, side, face: (dx ? cx : cz) + (dx + dy) * (half + standOff(gx, gy, gz, side)), y: baseY + y, a: along + u0, b: along + u1 };
    };
    const sides = new Map<Side, ResolvedEdge>();
    for (const side of SIDES) {
      const style = skin(gx, gy, gz, side)?.style;
      if (!style) continue;
      sides.set(side, style);
      for (const [u0, u1, y0, y1, t] of edgeSegments(style, half, levelHeight)) if (t >= 0.3 && reachesRoof(y0, y1, levelHeight)) crowns.push(stretch(side, u0, u1, y1));
    }
    for (const [a, b, sx, sz] of CELL_CORNERS) {
      if (!sides.has(a) || !sides.has(b)) continue;
      const top = Math.max(...[a, b].flatMap((s) => edgeSegments(sides.get(s)!, half, levelHeight).map((g) => g[3])));
      const ends = ([[a, b], [b, a]] as const).map(([side, to]) => {
        const way = (to === 'N' || to === 'E' ? 1 : -1) as 1 | -1;
        // (Where open ground builds its own wall on the other side, this side's goes on over it to the column.)
        const past = set.end && crowned(gx, gy, gz, side) ? standOff(gx, gy, gz, to) - FACADE_OUT : 0;
        if (past > 1e-6) crowns.push({ ...(way > 0 ? stretch(side, half, half + past, rise(sides.get(side)!)) : stretch(side, -half - past, -half, rise(sides.get(side)!))), past: true });
        return { side, face: stretch(side, 0, 0, 0).face, at: (side === 'N' || side === 'S' ? cx : cz) + way * (half + past), way };
      });
      if (top > levelHeight - 1e-6) heads.push({ id, front, x: cx + sx * (half + standOff(gx, gy, gz, sx > 0 ? 'E' : 'W') - FACADE_OUT / 2), z: cz + sz * (half + standOff(gx, gy, gz, sz > 0 ? 'N' : 'S') - FACADE_OUT / 2), y: baseY + top, ends });
    }
  }
  return { crowns, heads };
}

/**
 * The city facade pieces for every room with a `facade` option: each outside
 * wall (nothing beyond it, or open ground) is split into bays: windows and
 * plain wall in turn on the upper floors, a shopfront or base on the ground
 * floor, bands over doorways and under windows, a cornice along the top where
 * nothing is built above, a column on each outer corner (outside open ground's
 * own wall if there is one: the facade goes on to it), and a plain panel
 * across its end where the dressed wall stops without one. Openings are left
 * as they are, so what you see matches what you can walk and shoot through.
 */
export function buildFacades(map: MapDocument, catalog: TileCatalog = coreCatalog): FacadePiece[] {
  const { cellSize, levelHeight } = map.classicStructure;
  const { cells } = buildOccupancy(map, catalog);
  const half = cellSize / 2;
  const out: FacadePiece[] = [];
  const outward: Record<Side, [number, number, number]> = { N: [0, 1, 0], S: [0, -1, Math.PI], E: [1, 0, Math.PI / 2], W: [-1, 0, -Math.PI / 2] };
  const { exterior, standOff, rise, crowned, shut } = frontsOn(map, cells);
  /** Where a facade's face stands: world x on an east or west side, z on a north or south one. */
  const faceOf = (side: Side, cx: number, cz: number, off: number) => (outward[side][0] !== 0 ? cx + outward[side][0] * (half + off) : cz + outward[side][1] * (half + off));
  // Where a way onto the roof opens a parapet (map/parapets.ts), what is left standing of it is drawn, and no more.
  const roof = roofWalls(map, catalog);
  const standing = (set: FacadeSet, side: Side, face: number, y: number, left: readonly Span[]) => {
    for (const [a, b] of left) {
      const n = Math.max(1, Math.round((b - a) / BAY));
      for (let i = 0; i < n; i++) {
        const u = a + ((b - a) * (i + 0.5)) / n;
        out.push({ piece: set.cornice, file: set.file, at: outward[side][0] !== 0 ? [face, y, u] : [u, y, face], yaw: outward[side][2], sx: (b - a) / n / BAY, sy: 1 });
      }
    }
  };
  for (const [key, occ] of cells) {
    const facade = occ.placement.options?.facade;
    if (!facade || facade === 'none') continue;
    const set = FACADE_SETS[facade];
    // Style Pack facades are boxes drawn with the level (packFacadeBoxes), not kit models.
    if (!set) continue;
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    const cx = gx * cellSize;
    const cz = gy * cellSize;
    const baseY = gz * levelHeight;
    const ground = !cells.has(`${gx},${gy},${gz - 1}`);
    const roofed = cells.has(`${gx},${gy},${gz + 1}`);
    const sides = new Map<Side, ResolvedEdge>();
    for (const side of SIDES) {
      const style = resolveEdge(cells, gx, gy, gz, side);
      if (!FACADE_WALLS.has(style) || !exterior(gx, gy, gz, side)) continue;
      sides.set(side, style);
      const [ox, oz, yaw] = outward[side];
      const off = standOff(gx, gy, gz, side);
      const at = (u: number, y: number): [number, number, number] => (ox !== 0 ? [cx + ox * (half + off), y, cz + u] : [cx + u, y, cz + oz * (half + off)]);
      for (const [u0, u1, y0, y1, t] of edgeSegments(style, half, levelHeight)) {
        if (t < 0.3) continue;
        const n = Math.max(1, Math.round((u1 - u0) / BAY));
        const w = (u1 - u0) / n;
        const crown = !roofed && reachesRoof(y0, y1, levelHeight);
        const left = crown ? roof.parts.get(crownKey({ side, face: faceOf(side, cx, cz, off), y: baseY + y1, a: (ox !== 0 ? cz : cx) + u0 })) : undefined;
        for (let i = 0; i < n; i++) {
          const u = u0 + w * (i + 0.5);
          if (y0 === 0 && y1 - y0 >= levelHeight - 1e-6) {
            // Full-height bays, a storey (4 m) at a time (high walls stack).
            for (let y = 0; y < y1 - 1e-6; y += levelHeight) {
              const first = ground && y === 0;
              const kinds = first ? set.ground : set.upper;
              // Windows on alternate bays of a full wall, and on a pier beside an opening when it is wide enough.
              const piece = (n >= 3 ? i % 2 === 0 : n === 1 && w >= 2.2) ? kinds[0]! : kinds[kinds.length - 1]!;
              out.push({ piece, file: set.file, at: at(u, baseY + y), yaw, sx: w / BAY, sy: Math.min(levelHeight, y1 - y) / 4 });
            }
          } else {
            out.push({ piece: set.band, file: set.file, at: at(u, baseY + y0), yaw, sx: w / BAY, sy: (y1 - y0) / BAND });
          }
          if (crown && !left) out.push({ piece: set.cornice, file: set.file, at: at(u, baseY + y1), yaw, sx: w / BAY, sy: 1 });
        }
        if (left) standing(set, side, faceOf(side, cx, cz, off), baseY + y1, left);
      }
    }
    // Ends: a skin that stops with nothing round it is looked into from the side (its 32 cm, a window's inside behind it).
    for (const [side, style] of set.end ? sides : []) {
      const [ox, oz, face] = outward[side];
      const off = standOff(gx, gy, gz, side);
      const top = rise(style);
      for (const to of (ox !== 0 ? ['N', 'S'] : ['E', 'W']) as Side[]) {
        const [ax, az, yaw] = outward[to];
        // A plain panel across the end, a hair askew: its outer edge meets the facade's, its inner one stands 1 cm past the
        // line between the cells (the ends of the trim on our wall, behind it, lie in that line).
        const reach = half + 0.005;
        const across = (piece: string, tall: number, y: number, height: number, from: number, wide: number) => {
          const askew = Math.asin(0.01 / wide) * Math.sign(Math.cos(yaw) * ox - Math.sin(yaw) * oz);
          out.push({ piece, file: set.file, at: [cx + ax * reach + ox * (half + from), baseY + y, cz + az * reach + oz * (half + from)], yaw: yaw + askew, sx: wide / BAY, sy: height / tall });
        };
        // Its own next side dressed too: a column stands on the corner. Where open ground builds its own wall on that
        // side, the facade there stands outside it and the column with it: this one goes on to it.
        if (sides.has(to)) {
          const past = standOff(gx, gy, gz, to) - FACADE_OUT;
          if (past < 1e-6) continue;
          const on = (piece: string, y: number, sy: number) =>
            out.push({ piece, file: set.file, at: [cx + ax * (half + past / 2) + ox * (half + off), baseY + y, cz + az * (half + past / 2) + oz * (half + off)], yaw: face, sx: past / BAY, sy });
          for (let y = 0; y < top - 1e-6; y += levelHeight) {
            const first = ground && y === 0;
            const [piece, tall] = first ? set.end!.ground : set.end!.upper;
            const height = Math.min(levelHeight, top - y);
            on(piece, y, height / tall);
            if (first && set.end!.back) across(piece, tall, y, height, off - set.end!.back / 2, set.end!.back);
          }
          if (!crowned(gx, gy, gz, side)) continue;
          const at = { side, face: faceOf(side, cx, cz, off), y: baseY + top };
          const left = roof.parts.get(crownKey({ ...at, a: ox !== 0 ? cz + (az > 0 ? half : -half - past) : cx + (ax > 0 ? half : -half - past) }));
          if (left) standing(set, side, at.face, at.y, left);
          else on(set.cornice, top, 1);
          continue;
        }
        if (shut(gx, gy, gz, side, to, off) < top - 1e-6) {
          for (let y = 0; y < top - 1e-6; y += levelHeight) across(...(ground && y === 0 ? set.end!.ground : set.end!.upper), y, Math.min(levelHeight, top - y), off - FACADE_OUT / 2, FACADE_OUT);
        }
        // Its cornice's end, unless the next one goes on from it, one turns off at an inner corner, the next storey stands
        // there, or a way onto the roof leaves nothing of it at that end.
        if (!set.end!.cornice || !crowned(gx, gy, gz, side)) continue;
        if (roof.gone.has(endKey({ side, face: faceOf(side, cx, cz, off), y: baseY + top }, ox !== 0 ? cz + az * half : cx + ax * half))) continue;
        const next = crowned(gx + ax, gy + az, gz, side);
        const turn = crowned(gx + ax + ox, gy + az + oz, gz, OPPOSITE[to]);
        if (next?.set === set && Math.abs(next.off - off) < 1e-6 && rise(next.style) === top) continue;
        if ((turn && rise(turn.style) === top) || shut(gx, gy, gz + Math.round(top / levelHeight), side, to, off) >= BAND) continue;
        const [piece, behind, before] = set.end!.cornice;
        across(piece, BAND, top, BAND, off + (before - behind) / 2, behind + before);
      }
    }
    // Columns on outer corners (both sides dressed and solid at the corner).
    for (const [a, b, sx, sz] of [['N', 'E', 1, 1], ['E', 'S', 1, -1], ['S', 'W', -1, -1], ['W', 'N', -1, 1]] as const) {
      if (!sides.has(a) || !sides.has(b)) continue;
      const top = Math.max(...[sides.get(a)!, sides.get(b)!].map((st) => Math.max(...edgeSegments(st, half, levelHeight).map((g) => g[3]))));
      const ca = standOff(gx, gy, gz, sx > 0 ? 'E' : 'W') - FACADE_OUT / 2;
      const cb = standOff(gx, gy, gz, sz > 0 ? 'N' : 'S') - FACADE_OUT / 2;
      const [x, z] = [cx + sx * (half + ca), cz + sz * (half + cb)];
      const pillar = (piece: string, y: number, tall: number) => out.push({ piece, file: set.file, at: [x, baseY + y, z], yaw: 0, sx: 1, sy: tall / 4 });
      // Over the roof line the two cornices stop at our wall's corner: the last storey's column goes on, a little past them,
      // round their ends (unless a way comes in at that corner). The others reach 1 mm into the next one, whose foot is a
      // hair wider than their head.
      const open = !roofed && top > levelHeight - 1e-6 && !roof.low.has(headKey({ x, y: baseY + top, z }));
      const into = 0.001;
      const on = open ? set.crown + 0.12 : roofed ? into : 0;
      for (let y = 0; y < top - 1e-6; y += levelHeight) pillar(set.column, y, y + levelHeight < top - 1e-6 ? levelHeight + into : top - y + on);
      if (open && set.cap) pillar(set.cap, top + set.crown + 0.06, 0.12);
    }
  }
  return out;
}

// ---------------------------------------------------------------- Style Pack facades

type PackFacade = 'concrete' | 'corrugated' | 'false_front' | 'adobe' | 'gothic_stone' | 'collegiate_stone' | 'collegiate_red' | 'collegiate_fieldstone' | 'manor_brick' | 'temple' | 'overgrown' | 'clapboard' | 'suburban_brick' | 'roman' | 'egyptian' | 'timber_frame' | 'village_plaster' | 'prefab' | 'snow_bunker' | 'desert_ashlar' | 'desert_plaster' | 'harbour_render' | 'tarred_timber';
/**
 * Style Pack facades, built from boxes in library materials: the cladding
 * (`skin`) on every outside wall, `depth` proud of it, and what each adds:
 * a plinth and cap (concrete), flashing (corrugated), a plank false front
 * over the street door with an awning and boardwalk (false front), or roof
 * beams poking through a rounded parapet (adobe).
 */
const PACK_FACADES: Record<PackFacade, { skin: string; tint: string | null; depth: number }> = {
  concrete: { skin: 'core.pbr_bunker_panels', tint: null, depth: 0.12 },
  corrugated: { skin: 'core.pbr_grey_corrugated', tint: null, depth: 0.08 },
  false_front: { skin: 'core.pbr_weathered_siding', tint: null, depth: 0.08 },
  adobe: { skin: 'core.pbr_adobe', tint: null, depth: 0.16 },
  // 05 Gothic Estate, 06 Jungle Ruins, 08 Suburban Chaos.
  gothic_stone: { skin: 'core.pbr_castle_stone', tint: '#9a9aa4', depth: 0.14 },
  // Collegiate Gothic (the set pieces' look for St. Jasper's): lannonstone laid as rubble, dressed limestone trim.
  // Roman Rubblework's photo laid round corners in its own warm buff, a shade darker than the trim.
  collegiate_stone: { skin: 'core.pbr_collegiate_rubble', tint: '#fffaed', depth: 0.14 },
  // The same rubble with its dressing (plinth, string course, hood moulds, pinnacle caps) in red sandstone (St. Jasper's
  // Harlan Pryce / Ravelstone: PLAN_2026-11-12.md, "red trim").
  collegiate_red: { skin: 'core.pbr_collegiate_rubble', tint: '#fffaed', depth: 0.14 },
  // The same rubble a little browner, brown and buff field stones (St. Jasper's Brennock: the 1902 fieldstone hall,
  // PLAN_2026-11-12.md Q13), with dressed limestone trim.
  collegiate_fieldstone: { skin: 'core.pbr_collegiate_rubble', tint: '#fff5e0', depth: 0.14 },
  manor_brick: { skin: 'core.pbr_brick_red', tint: '#a07c70', depth: 0.1 },
  temple: { skin: 'core.pbr_castle_stone', tint: '#d8d8b8', depth: 0.16 },
  overgrown: { skin: 'core.pbr_jungle_rock', tint: null, depth: 0.16 },
  clapboard: { skin: 'core.pbr_clapboard', tint: null, depth: 0.08 },
  suburban_brick: { skin: 'core.pbr_brick_red', tint: null, depth: 0.1 },
  roman: { skin: 'core.pbr_limestone', tint: null, depth: 0.1 },
  egyptian: { skin: 'core.pbr_sandstone_blocks', tint: null, depth: 0.12 },
  // 10 Medieval Village.
  timber_frame: { skin: 'core.timber_frame', tint: null, depth: 0.1 },
  village_plaster: { skin: 'core.whitewash', tint: null, depth: 0.1 },
  // 12 Snow Outpost.
  prefab: { skin: 'core.prefab_red', tint: null, depth: 0.08 },
  snow_bunker: { skin: 'core.snowy_concrete', tint: null, depth: 0.15 },
  // 11 Coastal Harbor.
  harbour_render: { skin: 'core.harbour_render', tint: null, depth: 0.1 },
  tarred_timber: { skin: 'core.tarred_boards', tint: null, depth: 0.08 },
  // 09 Desert City.
  desert_ashlar: { skin: 'core.ashlar', tint: null, depth: 0.1 },
  desert_plaster: { skin: 'core.stucco', tint: null, depth: 0.08 },
};
/**
 * The wall stones a Collegiate facade can have in place of its own (`facadeStone`). `buff`: squared blocks of warm buff limestone (St. Jasper's
 * Aldergrove Hall: owner, 30 December 2026).
 */
export const FACADE_STONE_SKINS: Record<FacadeStone, { skin: string; tint: string | null }> = { buff: { skin: 'core.pbr_limestone_buff', tint: '#f4f0ea' } };
const STONE_FACADES: ReadonlySet<Facade> = new Set(['collegiate_stone', 'collegiate_red', 'collegiate_fieldstone']);
/** Red brick for window surrounds on Collegiate stone (St. Jasper's 7c). */
const BRICK_RED = 'core.pbr_brick_red';
const BRICK_TINT = '#b8705c';

/**
 * What an arch's stones are cut from on a facade, and how far they stand out of its face; a brick ring: how deep it is
 * along the wall (else as the arch has it), laid without joints (`closed`), and the stone of its keystone.
 */
interface ArchStone {
  material: string;
  tint: string | null;
  proud: number;
  band?: number;
  closed?: boolean;
  key?: { material: string; tint: string | null };
}
/** The facades that dress their openings in a stone of their own (packFacadeBoxes: hoods, lintels, brick heads) lay an arch's in it too; on any other they are of the tile's trim, as the frames are. */
const ARCH_STONES: Partial<Record<Facade, { door: ArchStone; window?: ArchStone }>> = (() => {
  const of = (material: string, tint: string | null, proud: number) => ({ material, tint, proud });
  const brick = (key: ArchStone): ArchStone => ({ ...of(BRICK_RED, BRICK_TINT, 0.05), band: 0.24, closed: true, key });
  const [limestone, sandstone, desert, white] = [of('core.collegiate_trim', '#e0dbcc', 0.12), of('core.collegiate_trim', '#b4644f', 0.12), of('core.ashlar', '#b89868', 0.1), of('core.paint_matte', '#f2f0ea', 0.05)];
  return {
    gothic_stone: { door: of('core.pbr_flagstone', '#a0a0a8', 0.12) },
    collegiate_stone: { door: limestone, window: brick(limestone) },
    collegiate_red: { door: sandstone, window: brick(sandstone) },
    collegiate_fieldstone: { door: limestone },
    manor_brick: { door: of('core.pbr_concrete', '#c8c0b4', 0.06) },
    clapboard: { door: white },
    suburban_brick: { door: white },
    timber_frame: { door: of('core.oak_beam', null, 0.08) },
    village_plaster: { door: of('core.oak_beam', null, 0.08) },
    prefab: { door: of('core.pbr_steel', '#a8b0b8', 0.12) },
    snow_bunker: { door: of('core.pbr_steel', '#a8b0b8', 0.12) },
    harbour_render: { door: of('core.harbour_paint', null, 0.08) },
    tarred_timber: { door: of('core.paint_matte', null, 0.08) },
    desert_ashlar: { door: desert },
    desert_plaster: { door: desert },
  };
})();

/**
 * A buttress's weathered set-off (St. Jasper's 7c): a dressed slab `rise` m tall sloping down and out across a wall's
 * side from v1 (the upper stage's face) to v0 (the lower stage's), standing on `y` (world). Built straight across, then
 * tilted about its middle so its outer edge is the lower: a pitch on a north or south side (v runs along z), a roll on
 * an east or west one (v along x). Drawn only.
 */
function weathering(side: Side, cx: number, cz: number, half: number, u0: number, u1: number, y: number, v0: number, v1: number, rise: number, sourceId: string, material: string, tint: string | null): WorldBox {
  const run = v1 - v0;
  const tilt = Math.atan2(rise, run);
  const long = Math.hypot(run, rise);
  const vm = (v0 + v1) / 2;
  const t = 0.07;
  const b = sideBox(side, cx, cz, half, u0, u1, y + rise / 2 - t / 2, y + rise / 2 + t / 2, vm - long / 2, vm + long / 2, sourceId, 'trim');
  // Outward is less v: +z on the north side, -z on the south, +x on the east, -x on the west; that end goes down.
  const turn = side === 'N' ? { pitch: -tilt } : side === 'S' ? { pitch: tilt } : side === 'E' ? { roll: -tilt } : { roll: tilt };
  return { ...b, ...turn, surface: { material, tint } };
}

/** An opening in a dressed wall: its sides go up from `sill` (0 for a doorway) to `jamb`, and `top` is its head's underside, or its arch's crown over the springing at `jamb`. */
interface FacadeOpening {
  u0: number;
  u1: number;
  sill: number;
  jamb: number;
  top: number;
  arch?: EdgeArch;
}
/** The openings of a dressed wall, from its segments: what stands over one is its lintel. An arch is one opening, though its collision climbs along the curve in steps. */
function facadeOpenings(style: ResolvedEdge, segs: readonly [number, number, number, number, number][]): FacadeOpening[] {
  const out: FacadeOpening[] = [];
  const add = (u0: number, u1: number, jamb: number, top: number, arch?: EdgeArch) => {
    const sill = segs.find((g) => Math.abs(g[0] - u0) < 1e-6 && Math.abs(g[1] - u1) < 1e-6 && g[2] <= 0.01 && g[3] < jamb);
    out.push({ u0, u1, sill: sill ? sill[3] : 0, jamb, top, ...(arch ? { arch } : {}) });
  };
  const arches = edgeArches(style);
  for (const [u0, u1, y0] of segs) if (y0 > 0.01 && !arches.some((a) => u0 > a.u[0] - 1e-6 && u1 < a.u[1] + 1e-6)) add(u0, u1, y0, y0);
  for (const arch of arches) add(arch.u[0], arch.u[1], arch.y[0], arch.y[1], arch);
  return out;
}
/** Whether a piece `u0` to `u1` along a dressed wall, from `y0` up, would hang into an arch or stand in its stones. */
const meetsArch = (openings: readonly FacadeOpening[], u0: number, u1: number, y0: number): boolean =>
  openings.some(({ arch: a }) => {
    if (!a) return false;
    const [c, rise] = [(a.u[1] - a.u[0]) / 2, a.y[1] - a.y[0]];
    const r = (c * c + rise * rise) / (2 * rise);
    const off = Math.max(0, u0 - (a.u[0] + c), a.u[0] + c - u1);
    return off < r + a.band && y0 < a.y[1] - r + Math.sqrt((r + a.band) ** 2 - off ** 2);
  });
/** The stretches of a wall that stand on the floor (its segments from the floor up, joined): a doorway breaks them. */
function floorRuns(segs: readonly [number, number, number, number, number][]): [number, number][] {
  const runs: [number, number][] = [];
  for (const [u0, u1] of segs.filter((g) => g[2] <= 0.01).sort((a, b) => a[0] - b[0])) {
    const last = runs.at(-1);
    if (last && u0 <= last[1] + 1e-6) last[1] = Math.max(last[1], u1);
    else runs.push([u0, u1]);
  }
  return runs;
}
/** Walls whose street face gets a frontier false front, awning and boardwalk. */
const STREET_FACES = new Set<ResolvedEdge>(STREET_EDGE_STYLES);

/**
 * How far a Style Pack facade's piece must stand proud of the cladding, and how tall it must be, to collide
 * (FACADE_COVER_*): a buttress, pilaster, plinth, talud, cornice or pinnacle you can stand against or hide behind
 * (owner, 2026-11-19: "same with some of the building trim"); thin dressing (courses, hood moulds, sills, corner boards,
 * the cladding itself) stays drawn only. What stands over the roofline (a parapet's coping, merlons and pinnacles, a
 * cornice capping the wall) collides when it is FACADE_COVER_HEIGHT tall, however far it stands out (owner, 2026-11-23:
 * a prone player on a roof walked and saw through the coping and merlons, and rounds passed through them).
 */
export const FACADE_COVER_PROUD = 0.1;
export const FACADE_COVER_HEIGHT = 0.25;
/** Whether a piece of a dressed wall belongs to one of its openings (its jambs, sill, head, shutters): it goes with the window when the wall breaks. */
const dressesOpening = (openings: readonly FacadeOpening[], u0: number, u1: number, y0: number, y1: number): boolean =>
  openings.some((o) => u0 >= o.u0 - 0.65 && u1 <= o.u1 + 0.65 && y0 >= o.sill - 0.15 && y1 <= o.top + 0.35);
/** A front's piece no taller than this lies on the ground (a boardwalk): a wall that breaks leaves it. */
const FRONT_ON_GROUND = 0.1;
/** A piece counts as roofline when it starts no more than this far under the storey's top and ends over it. */
const FACADE_ROOFLINE_FROM = 0.12;

/**
 * The boxes of every Style Pack facade (trim with its own material, drawn with the level's decor). With `cover`, the
 * pieces deep and tall enough to collide (FACADE_COVER_PROUD) are also put there as collision only (kind `prop`: never
 * drawn, as a prop's own box; the piece's material for the rounds that strike it). `breakAt`: breakWallEdges' sides. What
 * stands before a breakable wall carries its section, and goes with it; what stands over the roof line, lies on the
 * ground (a boardwalk) or fills a corner stays: the wall left at the hole's ends and over it holds that.
 */
function packFacadeBoxes(map: MapDocument, cells: Map<string, CellOccupant>, breakAt: ReadonlyMap<string, number>, cover?: WorldBox[]): WorldBox[] {
  const { cellSize, levelHeight } = map.classicStructure;
  const half = cellSize / 2;
  const stones = (map as MapDocument & PlayedStones).facadeStones;
  const out: WorldBox[] = [];
  for (const [key, occ] of cells) {
    const facade = occ.placement.options?.facade;
    if (!facade || facade === 'none' || MODEL_FACADES.has(facade)) continue;
    const stone = STONE_FACADES.has(facade) ? stones?.[occ.placement.id] : undefined;
    const look = { ...PACK_FACADES[facade as PackFacade], ...(stone ? FACADE_STONE_SKINS[stone] : {}) };
    const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
    const cx = gx * cellSize;
    const cz = gy * cellSize;
    const baseY = gz * levelHeight;
    const ground = !cells.has(`${gx},${gy},${gz - 1}`);
    const roofed = cells.has(`${gx},${gy},${gz + 1}`);
    const id = occ.placement.id;
    // (`proud`: how far the piece stands out past the cladding's face, set once the cladding's depth is known.)
    let face = 0;
    let skin = false;
    let breaks: number | undefined;
    let head = levelHeight;
    let around: readonly FacadeOpening[] = [];
    const add = (side: Side, u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, material: string, tint: string | null = null) => {
      const b: WorldBox = { ...sideBox(side, cx, cz, half, u0, u1, baseY + y0, baseY + y1, v0, v1, id, 'trim'), surface: { material, tint } };
      if (breaks !== undefined && y1 <= head + 1e-6 && y1 > FRONT_ON_GROUND) {
        b.breakWall = breaks;
        if (skin) b.front = 'face';
        else if (!dressesOpening(around, u0, u1, y0, y1)) b.front = 'piece';
      }
      out.push(b);
      if (!cover || skin || y1 - y0 < FACADE_COVER_HEIGHT - 1e-6) return;
      // Over the roofline (the parapet's coping, merlons and pinnacles, a cornice capping the wall) any piece that stands
      // 25 cm tall collides, proud or not: it is what a prone player hides behind and what stops a round on the roof's edge.
      const roofline = y1 > levelHeight + 1e-6 && y0 >= levelHeight - FACADE_ROOFLINE_FROM;
      if (roofline || (face - v0 >= FACADE_COVER_PROUD - 1e-6 && y1 <= levelHeight + 1e-6)) cover.push({ ...b, kind: 'prop' });
    };
    const dressed = new Set<Side>();
    for (const side of SIDES) {
      const style = resolveEdge(cells, gx, gy, gz, side);
      if (!FACADE_WALLS.has(style)) continue;
      const [dx, dy] = SIDE_DIRS[side];
      const there = cells.get(`${gx + dx},${gy + dy},${gz}`);
      if (there && !there.def.open) continue;
      dressed.add(side);
      breaks = breakAt.size ? breakAt.get(`${key}:${side}`) : undefined;
      const base = there && resolveEdge(cells, gx + dx, gy + dy, gz, OPPOSITE[side]) !== 'none' ? TILE_DIMENSIONS.wallThickness : 0;
      const out0 = -base - look.depth;
      const segs = edgeSegments(style, half, levelHeight).filter((g) => g[4] >= 0.3);
      const top = Math.max(0, ...segs.map((g) => g[3]));
      head = Math.max(levelHeight, top);
      face = out0;
      skin = true;
      for (const [u0, u1, y0, y1] of segs) add(side, u0, u1, y0, y1, out0, -base, look.skin, look.tint);
      skin = false;
      const full = top >= levelHeight - 1e-6;
      // (No hood or lintel over an arch: its stones go round it, facadeFrames.)
      const openings = facadeOpenings(style, segs);
      around = openings;
      /**
       * A belt along the whole wall. An arch that reaches up into it breaks it: there it goes as far as the wall does, behind
       * the arch's stones. One that lies as low as doors and windows (`low`) stops at those too.
       */
      const belt = (y0: number, y1: number, proud: number, material: string, tint: string | null = null, low = false) => {
        if (!openings.some((o) => (low || o.arch) && o.top > y0)) add(side, -half, half, y0, y1, out0 - proud, out0, material, tint);
        else for (const [u0, u1, from, to] of segs) if (Math.min(to, y1) > Math.max(from, y0)) add(side, u0, u1, Math.max(from, y0), Math.min(to, y1), out0 - proud, out0, material, tint);
      };
      switch (facade) {
        case 'concrete':
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.45, out0 - 0.08, -base, 'core.pbr_concrete_dark');
          if (!roofed && full) add(side, -half, half, top, top + 0.3, out0 - 0.12, TILE_DIMENSIONS.wallThickness, 'core.pbr_concrete');
          break;
        case 'corrugated':
          if (!roofed && full) add(side, -half, half, top - 0.05, top + 0.15, out0 - 0.06, TILE_DIMENSIONS.wallThickness, 'core.pbr_steel');
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.2, out0 - 0.03, -base, 'core.pbr_concrete');
          break;
        case 'false_front':
          if (STREET_FACES.has(style)) {
            // A tall plank front over the roofline, stepped up in the middle.
            if (!roofed && full) {
              add(side, -half, half, top, top + 1.4, out0 - 0.02, -base + 0.1, 'core.pbr_weathered_planks');
              add(side, -half / 2, half / 2, top + 1.4, top + 2.0, out0 - 0.02, -base + 0.1, 'core.pbr_weathered_planks');
              add(side, -half - 0.05, half + 0.05, top + 1.4, top + 1.52, out0 - 0.1, -base + 0.1, 'core.pbr_charred_wood');
              add(side, -half / 2 - 0.05, half / 2 + 0.05, top + 2.0, top + 2.12, out0 - 0.1, -base + 0.1, 'core.pbr_charred_wood');
            }
            if (ground) {
              // An awning over the street and a boardwalk under it.
              add(side, -half, half, 3.05, 3.17, out0 - 1.8, out0, 'core.pbr_weathered_planks', '#b8a080');
              for (const u of [-half + 0.2, half - 0.2]) add(side, u - 0.06, u + 0.06, 2.5, 3.05, out0 - 0.6, out0, 'core.pbr_charred_wood');
              add(side, -half, half, 0, 0.06, out0 - 1.8, out0, 'core.pbr_weathered_planks');
            }
          } else if (!roofed && full) add(side, -half, half, top, top + 0.2, out0 - 0.06, TILE_DIMENSIONS.wallThickness, 'core.pbr_charred_wood');
          break;
        case 'gothic_stone':
        case 'collegiate_stone':
        case 'collegiate_red':
        case 'collegiate_fieldstone': {
          // A stone plinth, buttresses at the ends of each wall, a string course, hood moulds over the openings and a
          // battlemented parapet with pinnacles over the buttresses: dark flagstone dressing on Gothic stone, dressed
          // limestone on Collegiate stone.
          const [dressing, plinthTint, courseTint] = facade === 'collegiate_stone' || facade === 'collegiate_fieldstone' ? ['core.collegiate_trim', '#ccc7b8', '#e0dbcc'] : facade === 'collegiate_red' ? ['core.collegiate_trim', '#9a5446', '#b4644f'] : ['core.pbr_flagstone', '#8a8a90', '#a0a0a8'];
          // The plinth runs under the wall and stops at a doorway (where no wall stands on the floor): a skybridge's
          // door ends, a hall's doors.
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.6, out0 - 0.1, -base, dressing, plinthTint);
          if (full) for (const u of [-half + 0.45, half - 0.45]) {
            const setOff = levelHeight * 0.6;
            add(side, u - 0.32, u + 0.32, 0, setOff, out0 - 0.55, out0, look.skin, look.tint);
            add(side, u - 0.26, u + 0.26, setOff, levelHeight, out0 - 0.3, out0, look.skin, look.tint);
            // The set-off weathered (St. Jasper's 7c, the owner's photo 1: the buttresses' offsets slope): a dressed slab
            // sloping down and out from the upper stage's face to the lower stage's, over a course that fills under it.
            if (facade !== 'gothic_stone') {
              add(side, u - 0.32, u + 0.32, setOff, setOff + 0.08, out0 - 0.55, out0 - 0.3, dressing, courseTint);
              out.push({ ...weathering(side, cx, cz, half, u - 0.33, u + 0.33, baseY + setOff, out0 - 0.56, out0 - 0.3, 0.26, id, dressing, courseTint), ...(breaks === undefined ? {} : { breakWall: breaks, front: 'piece' as const }) });
            }
          }
          if (full) belt(levelHeight - 0.62, levelHeight - 0.5, 0.1, dressing, courseTint);
          // Collegiate stone (St. Jasper's 7c, the owner's photo 1: "every window has a red brick surround with brick
          // quoins"): a window gets red brick jambs with quoins standing out on every other course, a brick head and a
          // stone sill in place of the hood mould; doorways keep the hood. The fieldstone halls and Gothic stone keep the hood.
          // (Over an arched window the brick is a ring: ARCH_STONES.)
          const brick = facade === 'collegiate_stone' || facade === 'collegiate_red';
          for (const o of openings) {
            if (brick && o.sill > 0.3) {
              const course = 0.42;
              for (const [a, b, sgn] of [[o.u0 - 0.24, o.u0, -1], [o.u1, o.u1 + 0.24, 1]] as const) {
                add(side, a, b, o.sill, o.jamb, out0 - 0.04, out0, BRICK_RED, BRICK_TINT);
                for (let y = o.sill, i = 0; y < o.jamb - 0.1; y += course, i++) if (i % 2 === 0) {
                  const [qa, qb] = sgn < 0 ? [a - 0.14, a] : [b, b + 0.14];
                  add(side, qa, qb, y, Math.min(o.jamb, y + course), out0 - 0.04, out0, BRICK_RED, BRICK_TINT);
                }
              }
              if (!o.arch) add(side, o.u0 - 0.38, o.u1 + 0.38, o.top, o.top + 0.3, out0 - 0.05, out0, BRICK_RED, BRICK_TINT);
              add(side, o.u0 - 0.14, o.u1 + 0.14, o.sill - 0.1, o.sill, out0 - 0.1, out0, dressing, courseTint);
            } else if (!o.arch && o.top < levelHeight - 0.4) add(side, o.u0 - 0.2, o.u1 + 0.2, o.top, o.top + 0.16, out0 - 0.12, out0, dressing, courseTint);
          }
          if (!roofed && full) {
            add(side, -half, half, top, top + 0.3, out0 - 0.08, TILE_DIMENSIONS.wallThickness, look.skin, look.tint);
            for (let u = -half + 1.2; u < half - 0.9; u += 1.2) add(side, u - 0.3, u + 0.3, top + 0.3, top + 0.75, out0 - 0.08, 0, look.skin, look.tint);
            for (const u of [-half + 0.45, half - 0.45]) {
              add(side, u - 0.22, u + 0.22, top, top + 1.3, out0 - 0.3, out0, look.skin, look.tint);
              add(side, u - 0.12, u + 0.12, top + 1.3, top + 1.7, out0 - 0.2, out0 - 0.1, dressing, courseTint);
            }
          }
          break;
        }
        case 'manor_brick': {
          // Victorian brick: a stone plinth, stone quoins up the corners, stone sills and lintels, a bracketed cornice.
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.5, out0 - 0.08, -base, 'core.pbr_concrete', '#b8b0a4');
          if (full) for (let y = 0.5, i = 0; y < levelHeight - 0.1; y += 0.35, i++) for (const sgn of [-1, 1]) {
            const w = i % 2 ? 0.35 : 0.55;
            const u = sgn * half;
            add(side, sgn < 0 ? u : u - w, sgn < 0 ? u + w : u, y, y + 0.3, out0 - 0.05, out0, 'core.pbr_concrete', '#c8c0b4');
          }
          for (const o of openings) {
            if (!o.arch && o.top < levelHeight - 0.3) add(side, o.u0 - 0.12, o.u1 + 0.12, o.top, o.top + 0.24, out0 - 0.06, out0, 'core.pbr_concrete', '#c8c0b4');
            if (o.sill > 0.3) add(side, o.u0 - 0.1, o.u1 + 0.1, o.sill - 0.08, o.sill, out0 - 0.12, out0, 'core.pbr_concrete', '#c8c0b4');
          }
          if (!roofed && full) {
            add(side, -half, half, top - 0.1, top + 0.25, out0 - 0.35, TILE_DIMENSIONS.wallThickness, 'core.dark_wood');
            for (let u = -half + 0.5; u < half - 0.3; u += 1) add(side, u - 0.07, u + 0.07, top - 0.4, top - 0.1, out0 - 0.28, out0, 'core.dark_wood');
          }
          break;
        }
        case 'temple': {
          // A stepped base (talud), a carved frieze of glyph blocks and stepped merlons along the top.
          if (ground) {
            add(side, -half, half, 0, 0.5, out0 - 0.5, -base, look.skin, '#b8b8a0');
            add(side, -half, half, 0.5, 0.9, out0 - 0.25, -base, look.skin, '#b8b8a0');
          }
          if (full) {
            add(side, -half, half, levelHeight - 0.9, levelHeight - 0.25, out0 - 0.12, out0, 'core.pbr_travertine', '#a8b090');
            for (let u = -half + 0.5; u < half - 0.2; u += 1) add(side, u - 0.22, u + 0.22, levelHeight - 0.8, levelHeight - 0.35, out0 - 0.2, out0 - 0.12, 'core.pbr_jungle_rock');
          }
          if (!roofed && full) for (let u = -half + 0.5; u < half - 0.2; u += 1.33) {
            add(side, u - 0.4, u + 0.4, top, top + 0.35, out0 - 0.06, 0, look.skin, look.tint);
            add(side, u - 0.22, u + 0.22, top + 0.35, top + 0.7, out0 - 0.06, -0.1, look.skin, look.tint);
          }
          break;
        }
        case 'overgrown': {
          // Old rock walls swallowed by the jungle: moss along the foot and the top, vines hanging down the face.
          const rnd = seededRandom(`${id}:${key}:${side}`);
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.35, out0 - 0.25, -base, 'core.pbr_moss');
          if (!roofed && full) add(side, -half, half, top - 0.25, top + 0.2, out0 - 0.2, TILE_DIMENSIONS.wallThickness, 'core.pbr_moss');
          for (let i = 0; i < 6; i++) {
            const u = -half + 0.4 + rnd() * (2 * half - 0.8);
            const hang = 0.8 + rnd() * (levelHeight - 1.2);
            // Keep vines out of doorways and windows.
            if (openings.some((o) => u > o.u0 - 0.2 && u < o.u1 + 0.2 && levelHeight - hang < o.top)) continue;
            add(side, u - 0.06 - rnd() * 0.1, u + 0.06 + rnd() * 0.1, levelHeight - hang, levelHeight, out0 - 0.05, out0, 'core.pbr_moss', '#6a8a40');
          }
          break;
        }
        case 'clapboard':
        case 'suburban_brick': {
          // Painted trim: corner boards, a block or brick plinth, window shutters and sills, a fascia under the roof.
          const white = 'core.paint_matte';
          const trimTint = '#f2f0ea';
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.45, out0 - 0.05, -base, facade === 'clapboard' ? 'core.pbr_brick_red' : 'core.pbr_concrete', facade === 'clapboard' ? '#b08070' : '#c8c4bc');
          if (facade === 'clapboard' && full) for (const u of [-half, half - 0.22]) add(side, u, u + 0.22, 0, levelHeight, out0 - 0.04, out0, white, trimTint);
          const shutter = facade === 'clapboard' ? '#2e4a6a' : '#3a5a3a';
          for (const o of openings) {
            if (o.sill > 0.3) {
              for (const [a, b] of [[o.u0 - 0.6, o.u0 - 0.08], [o.u1 + 0.08, o.u1 + 0.6]] as const) if (a > -half + 0.2 && b < half - 0.2) add(side, a, b, o.sill, o.jamb, out0 - 0.06, out0, 'core.paint_matte', shutter);
              add(side, o.u0 - 0.1, o.u1 + 0.1, o.sill - 0.06, o.sill, out0 - 0.1, out0, white, trimTint);
            }
            if (!o.arch && o.top < levelHeight - 0.2) add(side, o.u0 - 0.1, o.u1 + 0.1, o.top, o.top + 0.14, out0 - 0.05, out0, white, trimTint);
          }
          if (!roofed && full) add(side, -half, half, top - 0.3, top, out0 - 0.08, out0, white, trimTint);
          break;
        }
        case 'roman':
          // A plinth, pilasters at the ends of each wall, a marble cornice along the top.
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.5, out0 - 0.1, -base, 'core.pbr_travertine');
          for (const u of [-half + 0.35, half - 0.35]) add(side, u - 0.3, u + 0.3, ground ? 0.5 : 0, Math.min(top, levelHeight), out0 - 0.14, out0, 'core.pbr_white_marble');
          if (!roofed && full) add(side, -half, half, top - 0.1, top + 0.35, out0 - 0.2, TILE_DIMENSIONS.wallThickness, 'core.pbr_white_marble');
          break;
        case 'egyptian':
          // A painted band of hieroglyphs under a gilded roll and a cavetto cornice; a sandstone plinth.
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.4, out0 - 0.08, -base, 'core.pbr_rough_sandstone');
          if (full) belt(levelHeight - 1.5, levelHeight - 0.45, 0.01, 'core.hieroglyphs_painted', null, true);
          if (!roofed && full) {
            add(side, -half, half, top - 0.45, top - 0.3, out0 - 0.08, out0, 'core.gold_leaf');
            add(side, -half, half, top - 0.3, top + 0.45, out0 - 0.35, TILE_DIMENSIONS.wallThickness, 'core.pbr_sandstone_blocks');
          }
          break;
        case 'timber_frame':
        case 'village_plaster': {
          // Medieval Village: a stone ground storey under the half-timbering (or whitewash), a jetty beam
          // at each floor, oak corner posts, shutters beside the windows and an oak eaves board.
          const oakBeam = 'core.oak_beam';
          if (ground && facade === 'timber_frame') {
            // (A second cladding over the first: what the wall looks broken in.)
            skin = true;
            belt(0, Math.min(top, levelHeight), 0.04, 'core.pbr_castle_stone', '#c8c2b0', true);
            skin = false;
          } else if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.45, out0 - 0.08, -base, 'core.pbr_castle_stone', '#a8a090');
          if (full) add(side, -half, half, levelHeight - 0.2, levelHeight + 0.05, out0 - 0.14, out0, oakBeam);
          if (facade === 'village_plaster' && full) for (const u of [-half, half - 0.25]) add(side, u, u + 0.25, 0, levelHeight, out0 - 0.06, out0, oakBeam);
          for (const o of openings) {
            if (o.sill > 0.3) {
              for (const [a, b] of [[o.u0 - 0.55, o.u0 - 0.05], [o.u1 + 0.05, o.u1 + 0.55]] as const) if (a > -half + 0.2 && b < half - 0.2) add(side, a, b, o.sill, o.jamb, out0 - 0.06, out0, 'core.oak_beam', '#6a4a30');
              add(side, o.u0 - 0.1, o.u1 + 0.1, o.sill - 0.08, o.sill, out0 - 0.12, out0, oakBeam);
            }
            if (!o.arch && o.top < levelHeight - 0.3) add(side, o.u0 - 0.15, o.u1 + 0.15, o.top, o.top + 0.18, out0 - 0.08, out0, oakBeam);
          }
          if (!roofed && full) add(side, -half, half, top - 0.05, top + 0.3, out0 - 0.3, TILE_DIMENSIONS.wallThickness, 'core.roof_tiles_red');
          break;
        }
        case 'prefab':
        case 'snow_bunker': {
          // Snow Outpost: white corner posts and a steel plinth (prefab), or a snow berm (bunker); steel hoods over
          // the openings with snow on them; a snow cap along the top.
          const snow = 'core.drift_snow';
          if (facade === 'prefab') {
            if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.35, out0 - 0.06, -base, 'core.pbr_steel', '#8a9098');
            if (full) for (const u of [-half, half - 0.2]) add(side, u, u + 0.2, 0, levelHeight, out0 - 0.04, out0, 'core.prefab_white');
          } else if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.6, out0 - 0.3, -base, snow);
          for (const o of openings) {
            if (o.arch) continue;
            add(side, o.u0 - 0.15, o.u1 + 0.15, o.top, o.top + 0.12, out0 - 0.25, out0, 'core.pbr_steel', '#a8b0b8');
            add(side, o.u0 - 0.15, o.u1 + 0.15, o.top + 0.12, o.top + 0.2, out0 - 0.25, out0, snow);
          }
          if (!roofed && full) add(side, -half, half, top - 0.05, top + 0.2, out0 - 0.15, TILE_DIMENSIONS.wallThickness, snow);
          break;
        }
        case 'harbour_render':
        case 'tarred_timber': {
          // Coastal Harbor: a granite plinth, frames and sills round the windows (harbour blue on the render,
          // white on the tarred boards) and a slate drip course under the eaves.
          const frame = facade === 'harbour_render' ? 'core.harbour_paint' : 'core.paint_matte';
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.5, out0 - 0.08, -base, 'core.quay_granite');
          for (const o of openings) {
            if (o.sill > 0.3) add(side, o.u0 - 0.1, o.u1 + 0.1, o.sill - 0.1, o.sill, out0 - 0.12, out0, frame);
            if (!o.arch && o.top < levelHeight - 0.3) add(side, o.u0 - 0.1, o.u1 + 0.1, o.top, o.top + 0.14, out0 - 0.08, out0, frame);
            for (const u of [o.u0 - 0.1, o.u1]) add(side, u, u + 0.1, o.sill, o.jamb, out0 - 0.06, out0, frame);
          }
          if (!roofed && full) add(side, -half, half, top - 0.05, top + 0.2, out0 - 0.25, TILE_DIMENSIONS.wallThickness, 'core.pbr_slate_roof');
          break;
        }
        // (Every facade's plinth stops at a doorway, like the collegiate one's: it ran the wall's whole width, so it
        // crossed the doorway as a step-high bar drawn on the floor of the entrance. The owner, 2026-11-12, on Sandgate.)
        case 'desert_ashlar':
        case 'desert_plaster': {
          // Desert City: a sandstone plinth, a carved band (or stone quoins on plaster), lattice screens
          // and cedar lintels at the windows, a stepped parapet over a cornice (cedar beam ends on plaster).
          const stone = 'core.ashlar';
          if (ground) for (const [u0, u1] of floorRuns(segs)) add(side, u0, u1, 0, 0.5, out0 - 0.08, -base, stone, '#c8a878');
          if (facade === 'desert_ashlar' && full) belt(levelHeight - 0.75, levelHeight - 0.45, 0.06, 'core.zellige');
          if (facade === 'desert_plaster' && full) for (const u of [-half, half - 0.5]) for (let y = 0; y < levelHeight - 0.2; y += 0.8) add(side, u + (y % 1.6 ? 0.1 : 0), u + 0.5, y, y + 0.4, out0 - 0.04, out0, stone);
          for (const o of openings) {
            if (o.sill > 0.3) {
              add(side, o.u0, o.u1, o.sill, o.top, out0 + 0.02, out0 + 0.06, 'core.mashrabiya');
              add(side, o.u0 - 0.1, o.u1 + 0.1, o.sill - 0.1, o.sill, out0 - 0.12, out0, stone, '#b89868');
            }
            if (!o.arch && o.top < levelHeight - 0.3) add(side, o.u0 - 0.2, o.u1 + 0.2, o.top, o.top + 0.2, out0 - 0.1, out0, 'core.cedar');
          }
          if (!roofed && full) {
            add(side, -half, half, top - 0.1, top + 0.15, out0 - 0.2, TILE_DIMENSIONS.wallThickness, stone, '#c0a070');
            add(side, -half, half, top + 0.15, top + 0.6, out0 - 0.05, TILE_DIMENSIONS.wallThickness, look.skin, look.tint);
            for (let u = -half + 0.7; u < half - 0.6; u += 1.4) add(side, u - 0.3, u + 0.3, top + 0.6, top + 0.95, out0 - 0.05, 0.1, look.skin, look.tint);
            if (facade === 'desert_plaster') for (let u = -half + 0.9; u < half - 0.5; u += 1.8) if (!meetsArch(openings, u - 0.1, u + 0.1, top - 0.6)) add(side, u - 0.1, u + 0.1, top - 0.6, top - 0.4, out0 - 0.45, out0, 'core.cedar');
          }
          break;
        }
        case 'adobe':
          if (!roofed && full) {
            add(side, -half, half, top, top + 0.4, out0, TILE_DIMENSIONS.wallThickness, look.skin);
            // Vigas: roof beams poking out below the parapet.
            for (let u = -half + 0.8; u < half - 0.4; u += 1.6) if (!meetsArch(openings, u - 0.11, u + 0.11, top - 0.75)) add(side, u - 0.11, u + 0.11, top - 0.75, top - 0.53, out0 - 0.55, out0, 'core.pbr_walnut', '#8a6a4a');
          }
          break;
      }
    }
    // Fill the outer corners where two dressed sides meet.
    for (const [a, c, sx, sz] of CELL_CORNERS) {
      if (!dressed.has(a) || !dressed.has(c)) continue;
      const d = look.depth;
      const x0 = sx > 0 ? cx + half : cx - half - d;
      const z0 = sz > 0 ? cz + half : cz - half - d;
      out.push({ min: [x0, baseY, z0], max: [x0 + d, baseY + levelHeight, z0 + d], kind: 'trim', sourceId: id, surface: { material: look.skin, tint: look.tint } });
    }
  }
  return out;
}

/** Tiles drawn with a model (city buildings and streets): the model, where its centre goes and how it is turned. */
export function tileModels(map: MapDocument, catalog: TileCatalog = coreCatalog): { id: string; file: string; at: [number, number, number]; yaw: number }[] {
  const { cellSize, levelHeight } = map.classicStructure;
  const out: { id: string; file: string; at: [number, number, number]; yaw: number }[] = [];
  for (const placement of map.classicStructure.tiles) {
    const def = catalog.get(placement.tile);
    if (!def?.model) continue;
    const [w, d] = footprintSize(def);
    const [mx, mz] = rotateXZ(((w - 1) * cellSize) / 2, ((d - 1) * cellSize) / 2, placement.rotation);
    out.push({ id: placement.id, file: def.model.file, at: [placement.x * cellSize + mx, placement.z * levelHeight + (def.model.lift ?? 0), placement.y * cellSize + mz], yaw: (placement.rotation % 4) * (Math.PI / 2) });
  }
  return out;
}
