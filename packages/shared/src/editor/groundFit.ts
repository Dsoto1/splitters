import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { boxFootprint, buildMapGeometry, type WorldBox } from '../map/geometry.ts';
import { expandSetPieces, piecesFor, setPiecePartId, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { MapDocument, MapEntity, MapPath, SetPieceDefinition, SetPiecePlacement } from '../map/schema.ts';
import { terrainHeightAt, type TerrainData } from '../map/terrain.ts';
import { pathGeometry, pathUses, trackPointAt } from '../map/track.ts';
import { bedsOn, carriedOn, FLOAT_TOLERANCE, supportBoxes } from '../map/settle.ts';
import { hasBasement, structureDatum } from '../map/structureGround.ts';
import { isBuilding, parseBay } from './building.ts';
import { bayOnMap, inTheEarth } from './buildTool.ts';
import type { EditCommand } from './commands.ts';
import { moveEntitiesCommand } from './moveThings.ts';
import { moveCommand, type Selection } from './operations.ts';
import { BAY, STOREY } from './buildingShapes.ts';
import { PLAYER } from '../sim/constants.ts';
import { VEHICLE_CLIMB_DEGREES, vehiclesStoppedBy } from '../sim/mountSlopes.ts';

/**
 * Fit the ground to a build, and the reverse (MapMaker's selection menu and Paths pane; docs/BUILDING_KIT.md "Ground
 * and floors"). Owner, 2026-11-12: foundations hung over slopes, and raising the ground to them by brush was slow.
 *
 * Fit: the ground as made (the stored heights; what a tunnel or a floor does to the ground as played is worked out
 * from them, not stored) is brought to the build's base under its footprint and a cell round it, and from there eased
 * back into the ground about over `blend` metres (further where the ground is far above or below, so the bank stays
 * walkable). It raises and lowers. Props standing on the ground it moved are re-bedded by the settle rule (each on the
 * lowest ground under it), in the same undo step; the ground's paint stays (owner, 2026-11-13).
 * Settle: the build is moved down or up onto the ground instead; the ground stays.
 */

/** How far from the footprint the ground is eased back into the ground about (m), unless told otherwise. */
export const GROUND_FIT_BLEND = 6;
export const GROUND_FIT_BLEND_RANGE = { min: 0, max: 40 } as const;
/** The bank left where the ground is far from the build's height: this many metres out for every metre up or down. */
const BANK = 2;
/**
 * A floor box this thin is a slab. A foundation slab (walls, blocks, tiles or a set piece standing on its top) has the
 * ground brought flush with its top; a lone platform (nothing built on it; props do not count) stands on the ground
 * with its underside, as anything taller does (owner, 2026-11-13).
 */
const SLAB = 1;
/** What counts as built on a slab's top: its bottom no lower than the slab's and at most this far over its top (m), rising at least STANDS above it. */
const ON_TOP = 0.15;
const STANDS = 0.25;
/** Parts of a build this far above its base (m) are not what stands on the ground (upper floors, roofs, overhangs). */
const GROUNDED = 1;

/** Where the ground should be at a point: `d` metres outside what it is fitted to (0: under it), and the height there. */
type Want = (x: number, z: number) => { d: number; y: number } | null;

const smooth = (u: number) => u * u * (3 - 2 * u);

/** Distance from a point to a convex outline (0 inside). */
function outlineDistance(corners: readonly (readonly [number, number])[], x: number, z: number): number {
  let inside = true;
  let sign = 0;
  let best = Infinity;
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % corners.length]!;
    const ex = b[0] - a[0];
    const ez = b[1] - a[1];
    const px = x - a[0];
    const pz = z - a[1];
    const cross = ex * pz - ez * px;
    if (Math.abs(cross) > 1e-9) {
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) inside = false;
    }
    const l2 = ex * ex + ez * ez;
    const u = l2 > 1e-12 ? Math.max(0, Math.min(1, (px * ex + pz * ez) / l2)) : 0;
    best = Math.min(best, Math.hypot(px - ex * u, pz - ez * u));
  }
  return inside ? 0 : best;
}

/**
 * The stored heights with the ground brought to `want` and eased out over `blend` metres. Under the thing and for a
 * cell round it (`grow`, so every cell it touches lies wholly at its height) the ground is at the height wanted.
 */
export function fitGround(t: TerrainData, want: Want, blend: number, bounds: { min: [number, number]; max: [number, number] }): { heights: number[]; raised: number; lowered: number; most: number } | null {
  const s = t.spacing;
  const grow = s;
  const reach = grow + (blend > 0 ? GROUND_FIT_BLEND_RANGE.max : 0);
  const c0 = Math.max(0, Math.floor((bounds.min[0] - reach - t.origin[0]) / s));
  const c1 = Math.min(t.cols - 1, Math.ceil((bounds.max[0] + reach - t.origin[0]) / s));
  const r0 = Math.max(0, Math.floor((bounds.min[1] - reach - t.origin[1]) / s));
  const r1 = Math.min(t.rows - 1, Math.ceil((bounds.max[1] + reach - t.origin[1]) / s));
  let heights: number[] | null = null;
  let raised = 0;
  let lowered = 0;
  let most = 0;
  let under = 0;
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const w = want(t.origin[0] + c * s, t.origin[1] + r * s);
      if (!w) continue;
      const out = Math.max(0, w.d - grow);
      if (out > 0 && blend <= 0) continue;
      const i = r * t.cols + c;
      const h = t.heights[i]!;
      // Eased over the blend distance, or further where the ground is far above or below the build: the bank it
      // leaves stays walkable (two metres out for every metre of height, about 35° at its steepest).
      const over = Math.min(GROUND_FIT_BLEND_RANGE.max, Math.max(blend, BANK * Math.abs(w.y - t.baseY - h / 100)));
      if (out > over) continue;
      const k = out <= 0 ? 1 : smooth(1 - out / over);
      const to = Math.max(-5000, Math.min(20000, Math.round(h + ((w.y - t.baseY) * 100 - h) * k)));
      if (to === h) continue;
      heights ??= [...t.heights];
      heights[i] = to;
      if (out <= 0) under++;
      if (to > h) raised++;
      else lowered++;
      most = Math.max(most, Math.abs(to - h) / 100);
    }
  }
  // Nothing moved under it or in the cell round it: the ground meets it already (the easing alone, done again, would
  // only creep further out each time).
  return heights && under ? { heights, raised, lowered, most: Math.round(most * 100) / 100 } : null;
}

/** Whether anything is built on a thin slab's top: a wall, block, tile or set piece part (not a prop) standing on it. */
function builtOn(slab: WorldBox, geo: readonly WorldBox[]): boolean {
  const top = slab.max[1];
  const outline = boxFootprint(slab);
  return geo.some((b) => {
    if (b === slab || b.kind === 'prop' || b.kind === 'barrier' || b.kind === 'trim') return false;
    if (b.min[1] > top + ON_TOP || b.min[1] < slab.min[1] - 0.05 || b.max[1] < top + STANDS) return false;
    return outlineDistance(outline, (b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2) <= 0.3;
  });
}

/**
 * The height a building stands on the ground with, where that isn't its lowest part (null: it is).
 * - With a cellar: its ground floor. One drawn cellar first, or with a basement dug under it on a hill, counts its
 *   storeys from the cellar: there it is the first storey that isn't a room in the earth (inTheEarth).
 * - Drawn on a hill, on an upper level: it counts from Ground, and its posts go down there inside the hill. The level
 *   nearest the ground under it, then, no higher than its lowest floor.
 */
function standsOn(doc: MapDocument, p: SetPiecePlacement, def: SetPieceDefinition | undefined): number | null {
  if (!isBuilding(def)) return null;
  const b = { placement: p, def };
  const datum = structureDatum(p) - (def.building.plinth ?? 0);
  if (hasBasement(def)) return datum;
  // (One on a pad of its own, Fit or Cut, has the ground brought to its Ground there.)
  if (p.ground === 'fit' || p.ground === 'cut') return null;
  const storeys = def.building.storeys.filter((s) => s.bays.length).sort((s, t) => s.z - t.z);
  const first = storeys.find((s) => !inTheEarth(doc, b, s));
  if (!first?.z) return null;
  if (first !== storeys[0]) return datum + first.z * STOREY;
  const under = first.bays.flatMap((k) => {
    const [X, Y] = bayOnMap(b, ...parseBay(k));
    const h = doc.terrain && terrainHeightAt(doc.terrain, X * BAY - BAY / 2, Y * BAY - BAY / 2);
    return h === null ? [] : [h];
  });
  const up = under.length ? Math.min(first.z, Math.round((under.reduce((sum, h) => sum + h, 0) / under.length - datum) / STOREY)) : 0;
  return up > 0 ? datum + up * STOREY : null;
}

/**
 * What of a selection stands on the ground: its boxes near its base, and the base (the lowest bottom; a thin slab's
 * top instead where it is a foundation, and for Settle every thin slab's top). `lone`: a slab with nothing built on it
 * goes by its underside (Fit). A building goes by what it stands on the ground with (standsOn): its cellar, and the
 * posts that go down inside the hill under it, are in the ground, not on it. (By the lowest of them, Fit dug the lawn
 * 4 m deep round a house with a cellar and the hill away under one drawn on it, and Settle set both a level up.)
 */
function groundedBoxes(doc: MapDocument, sel: Selection, catalog: TileCatalog, library: SetPieceLibrary, lone = false): { boxes: WorldBox[]; base: number } | { error: string } {
  const ids = new Set([...sel.tiles, ...sel.entities]);
  const pieces = sel.setPieces ?? [];
  if (!ids.size && !pieces.length) return { error: 'nothing selected' };
  const partOf = (piece: string, id: string) => id.startsWith(setPiecePartId(piece, 0).slice(0, -1));
  const mine = (id: string) => ids.has(id) || pieces.some((p) => partOf(p, id));
  const defs = piecesFor(doc, library);
  const stands = (doc.setPieces ?? []).flatMap((p) => {
    const at = pieces.includes(p.id) ? standsOn(doc, p, defs.get(p.piece)) : null;
    return at === null ? [] : [{ id: p.id, at }];
  });
  const at = (b: WorldBox) => (stands.length ? stands.find((s) => partOf(s.id, b.sourceId))?.at : undefined) ?? -Infinity;
  // (What lies under that height, but for a post that goes on up past it.)
  const inEarth = (b: WorldBox) => (b.min[1] + b.max[1]) / 2 < at(b) - SLAB / 2 - 1e-6 && b.max[1] < at(b) + SLAB / 2;
  const geo = buildMapGeometry(expandSetPieces(doc, library, catalog).map, catalog);
  const all = geo.filter((b) => b.kind !== 'barrier' && b.kind !== 'trim' && mine(b.sourceId) && !inEarth(b));
  if (!all.length) return { error: 'the selection has nothing that stands on the ground (select tiles, a set piece, blocks or props)' };
  // (That post meets the ground there.)
  const baseOf = (b: WorldBox) => (b.min[1] < at(b) - SLAB / 2 - 1e-6 ? at(b) : b.kind === 'floor' && b.max[1] - b.min[1] <= SLAB && (!lone || builtOn(b, geo)) ? b.max[1] : b.min[1]);
  const base = Math.min(...all.map(baseOf));
  return { boxes: all.filter((b) => baseOf(b) <= base + GROUNDED), base };
}

/**
 * Props standing on the ground a fit moved, put back on it by the settle rule (settle.ts bedsOn, before and after). A prop
 * counts as standing on the ground when it was within the settle tolerance of it before (or a little sunk) and nothing
 * else holds it up; `skip`: what was fitted to. With none, the terrain command as it is; else one batch, one undo step.
 */
function rebedProps(doc: MapDocument, terrainCmd: EditCommand & { kind: 'setTerrain' }, skip: ReadonlySet<string>, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; rebedded: number } {
  const view = expandSetPieces(doc, library, catalog).map;
  const was = bedsOn(view, catalog);
  const now = bedsOn(expandSetPieces({ ...doc, terrain: terrainCmd.after }, library, catalog).map, catalog);
  const moved: { e: MapEntity; from: number; to: number }[] = [];
  for (const e of doc.entities) {
    if (e.kind !== 'prop' || skip.has(e.id)) continue;
    const from = was(e);
    const to = now(e);
    if (from === null || to === null || Math.abs(to - from) < 0.01) continue;
    const above = e.position[1] - from;
    if (above > FLOAT_TOLERANCE + 0.05 || above < -1.5) continue;
    moved.push({ e, from, to });
  }
  if (!moved.length) return { command: terrainCmd, rebedded: 0 };
  const boxes = supportBoxes(view);
  const before: MapEntity[] = [];
  const after: MapEntity[] = [];
  for (const { e, from, to } of moved) {
    // Held up by a floor (a set piece's too), block or another prop above the ground: it stays where it stands.
    if (carriedOn(boxes, e, from) !== null) continue;
    before.push(e);
    after.push({ ...e, position: [e.position[0], to, e.position[2]] } as MapEntity);
  }
  if (!after.length) return { command: terrainCmd, rebedded: 0 };
  return { command: { kind: 'batch', commands: [terrainCmd, { kind: 'updateEntities', before, after }] }, rebedded: after.length };
}

function outlineBounds(outlines: readonly (readonly (readonly [number, number])[])[]): { min: [number, number]; max: [number, number] } {
  const xs = outlines.flatMap((o) => o.map((p) => p[0]));
  const zs = outlines.flatMap((o) => o.map((p) => p[1]));
  return { min: [Math.min(...xs), Math.min(...zs)], max: [Math.max(...xs), Math.max(...zs)] };
}

export interface GroundFitResult {
  command: EditCommand;
  /** Terrain points raised and lowered, and the most any moved (m). */
  raised: number;
  lowered: number;
  most: number;
  /** Props standing on the moved ground, re-bedded on it in the same step. */
  rebedded: number;
}

/** Fit the ground to the selection: tiles, set pieces, blocks and props (their parts that stand on the ground). */
export function fitGroundToSelectionCommand(doc: MapDocument, sel: Selection, blend = GROUND_FIT_BLEND, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): GroundFitResult | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const g = groundedBoxes(doc, sel, catalog, library, true);
  if ('error' in g) return g;
  const outlines = g.boxes.map((b) => boxFootprint(b));
  const want: Want = (x, z) => {
    let d = Infinity;
    for (const o of outlines) {
      d = Math.min(d, outlineDistance(o, x, z));
      if (d === 0) break;
    }
    return { d, y: g.base };
  };
  const fit = fitGround(t, want, blend, outlineBounds(outlines));
  if (!fit) return { error: 'the ground already meets it (for another blend: undo, then fit again)' };
  const r = rebedProps(doc, { kind: 'setTerrain', before: t, after: { ...t, heights: fit.heights } }, new Set(sel.entities), catalog, library);
  return { ...r, raised: fit.raised, lowered: fit.lowered, most: fit.most };
}

/**
 * Settle the selection onto the ground as made: blocks, props and other free things go straight down (or up) until
 * their base is on the lowest ground under them, so nothing hangs; a selection with tiles or set pieces moves by whole
 * levels to the level nearest the ground under it. The ground stays as it is (Fit ground then closes what is left).
 */
export function settleSelectionOnGroundCommand(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; by: number } | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const g = groundedBoxes(doc, sel, catalog, library);
  if ('error' in g) return g;
  // The ground under it: at its corners, and at every terrain point and a grid of its own under its footprint.
  const ground: number[] = [];
  const gridded = sel.tiles.length > 0 || (sel.setPieces ?? []).length > 0;
  // (Free things land on the pads buildings level round them too; a building goes by the ground without its own.)
  const under = gridded ? t : expandSetPieces(doc, library, catalog).map.terrain!;
  const at = (x: number, z: number) => {
    const h = terrainHeightAt(under, x, z);
    if (h !== null) ground.push(h);
  };
  for (const b of g.boxes) {
    const o = boxFootprint(b);
    for (const p of o) at(p[0], p[1]);
    const n = 4;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const u = i / n;
      const v = j / n;
      at((o[0]![0] * (1 - u) + o[1]![0] * u) * (1 - v) + (o[3]![0] * (1 - u) + o[2]![0] * u) * v, (o[0]![1] * (1 - u) + o[1]![1] * u) * (1 - v) + (o[3]![1] * (1 - u) + o[2]![1] * u) * v);
    }
  }
  if (!ground.length) return { error: 'it is not over the terrain' };
  const { levelHeight } = doc.classicStructure;
  if (gridded) {
    const mean = ground.reduce((a, b) => a + b, 0) / ground.length;
    const levels = Math.round((mean - g.base) / levelHeight);
    if (!levels) return { error: `it is on the level nearest the ground already (tiles and set pieces move by whole levels of ${levelHeight} m): Fit ground brings the ground to it` };
    const cmd = moveCommand(doc, sel, 0, 0, levels, catalog, library);
    if ('error' in cmd) return cmd;
    return { command: cmd, by: levels * levelHeight };
  }
  const by = Math.round((Math.min(...ground) - g.base) * 100) / 100;
  if (Math.abs(by) < 0.01) return { error: 'it is on the ground already' };
  return { command: moveEntitiesCommand(doc, sel.entities, 0, by, 0), by };
}

/** Fit the ground to a path: to its line's height across its width, eased out over `blend` metres either side and past its ends. */
export function fitGroundToPathCommand(doc: MapDocument, pathId: string, blend = GROUND_FIT_BLEND): GroundFitResult | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const path = (doc.paths ?? []).find((p) => p.id === pathId);
  if (!path || path.points.length < 2) return { error: 'no such path' };
  const geo = pathGeometry(path);
  const half = pathUses(path, 'road') ? path.width / 2 : 1;
  const reach = half + t.spacing + (blend > 0 ? GROUND_FIT_BLEND_RANGE.max : 0) + 1;
  const want: Want = (x, z) => {
    const near = geo.nearest(x, z, reach);
    if (!near) return null;
    // Past an open path's end the distance is to the end itself, not to the line carried on.
    return { d: Math.max(0, Math.hypot(x - near.sample.x, z - near.sample.z) - half), y: near.sample.y };
  };
  const xs = path.points.map((p) => p[0]);
  const zs = path.points.map((p) => p[2]);
  // (A curve may swing a little outside its points.)
  const pad = half + 4;
  const fit = fitGround(t, want, blend, { min: [Math.min(...xs) - pad, Math.min(...zs) - pad], max: [Math.max(...xs) + pad, Math.max(...zs) + pad] });
  if (!fit) return { error: 'the ground already meets it (for another blend: undo, then fit again)' };
  const r = rebedProps(doc, { kind: 'setTerrain', before: t, after: { ...t, heights: fit.heights } }, new Set());
  return { ...r, raised: fit.raised, lowered: fit.lowered, most: fit.most };
}

/** Settle a path onto the ground as made: each of its points at the ground's height there. */
export function settlePathOnGroundCommand(doc: MapDocument, pathId: string): { command: EditCommand; moved: number; most: number } | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const paths = doc.paths ?? [];
  const path = paths.find((p) => p.id === pathId);
  if (!path) return { error: 'no such path' };
  let moved = 0;
  let most = 0;
  const points = path.points.map((p): [number, number, number] => {
    const q = trackPointAt(t, p[0], p[1], p[2]);
    if (Math.abs(q[1] - p[1]) >= 0.01) {
      moved++;
      most = Math.max(most, Math.abs(q[1] - p[1]));
    }
    return [p[0], q[1], p[2]];
  });
  if (!moved) return { error: 'its points are on the ground already' };
  const after: MapPath[] = paths.map((p) => (p.id === pathId ? { ...p, points } : p));
  return { command: { kind: 'setPaths', before: paths, after }, moved, most: Math.round(most * 100) / 100 };
}

// ---------------------------------------------------------------- ramps and plateaus (MapMaker terrain T2)

/**
 * A ramp on the ground (MapMaker's Terrain tab, docs/MAPMAKER_TERRAIN.md T2): a straight grade from the foot to the
 * top, `width` metres wide, banked into the ground about by Fit ground's rule.
 */
export interface RampSpec {
  /** The foot and the top (x, z). */
  from: readonly [number, number];
  to: readonly [number, number];
  /** How wide the graded strip is (m). */
  width: number;
  /** The heights at the foot and the top (m). Absent: the ground's own height there. */
  fromY?: number;
  toY?: number;
  /** How far its sides are eased into the ground (m). Absent: Fit ground's. */
  blend?: number;
}

/**
 * The steepest ground bots are sure to find a way up (degrees). Measured on their navmesh (groundShapes.test.ts): it
 * takes no place where the ground rises more than a step (30 cm) over two of its cells (40 cm), 36.9° straight along the
 * ground's grid and up to 46° across it, less than the 50° a player's body walks.
 */
export const BOT_SLOPE_DEGREES = 36;

/**
 * A ramp's numbers, and who can take it: players walk up to PLAYER.maxSlopeDegrees, bots find their way up to
 * BOT_SLOPE_DEGREES; vehicles drive up to their measured limits (sim/mountSlopes.ts).
 */
export interface RampInfo {
  fromY: number;
  toY: number;
  /** Along the ground, foot to top (m). */
  length: number;
  rise: number;
  slopeDegrees: number;
  /** Players can walk it. */
  walkable: boolean;
  /** Bots are sure to find their way up it. */
  bots: boolean;
  /** The ground vehicles it is too steep to drive up (their names; none: every one drives it), and whether that is all of them (sim/mountSlopes.ts). */
  vehiclesStopped: string[];
  noVehicles: boolean;
}

/** The narrowest and widest ramp (m). */
export const RAMP_WIDTH_RANGE = { min: 2, max: 40 } as const;

/** A ramp's numbers on this ground (null: no terrain under an end, or the two ends less than a cell apart). */
export function rampInfo(t: TerrainData, spec: RampSpec): RampInfo | null {
  const length = Math.hypot(spec.to[0] - spec.from[0], spec.to[1] - spec.from[1]);
  const fromY = spec.fromY ?? terrainHeightAt(t, spec.from[0], spec.from[1]);
  const toY = spec.toY ?? terrainHeightAt(t, spec.to[0], spec.to[1]);
  if (fromY === null || toY === null || length < t.spacing) return null;
  const rise = Math.round((toY - fromY) * 100) / 100;
  const slopeDegrees = Math.round(((Math.atan(Math.abs(rise) / length) * 180) / Math.PI) * 10) / 10;
  const stopped = vehiclesStoppedBy(slopeDegrees);
  return { fromY, toY, length: Math.round(length * 100) / 100, rise, slopeDegrees, walkable: slopeDegrees <= PLAYER.maxSlopeDegrees, bots: slopeDegrees <= BOT_SLOPE_DEGREES, vehiclesStopped: stopped.names, noVehicles: stopped.all };
}

/** A ramp's verdict for who walks, in words: for MapMaker's line. */
export function rampWalkVerdict(i: Pick<RampInfo, 'walkable' | 'bots'>): string {
  if (i.bots) return 'players and bots can walk it';
  if (i.walkable) return `players can walk it, bots may find no way up (over ${BOT_SLOPE_DEGREES}°): make it longer`;
  return `too steep to walk (over ${PLAYER.maxSlopeDegrees}°): make it longer`;
}

/** A ramp's verdict for vehicles, in words: for MapMaker's line and the `ramp` step's log. */
export function rampVehicleVerdict(i: Pick<RampInfo, 'vehiclesStopped' | 'noVehicles'>): string {
  if (!i.vehiclesStopped.length) return 'vehicles can drive it';
  if (i.noVehicles) return `too steep for vehicles (over ${VEHICLE_CLIMB_DEGREES.other}°)`;
  return `too steep for the ${i.vehiclesStopped.join(', ')} (over ${VEHICLE_CLIMB_DEGREES.rigid}°), other vehicles can drive it`;
}

/** What a ramp or plateau made, with the props standing on the moved ground re-bedded in the same step. */
export type GroundShapeResult<I> = GroundFitResult & { info: I };

/** Lay a ramp into the ground: one undo step. */
export function rampCommand(doc: MapDocument, spec: RampSpec): GroundShapeResult<RampInfo> | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const info = rampInfo(t, spec);
  if (!info) return { error: 'a ramp needs its foot and its top on the terrain, at least a cell apart' };
  const half = Math.max(RAMP_WIDTH_RANGE.min, Math.min(RAMP_WIDTH_RANGE.max, spec.width)) / 2;
  const [ax, az] = spec.from;
  const L = Math.hypot(spec.to[0] - ax, spec.to[1] - az);
  const ux = (spec.to[0] - ax) / L;
  const uz = (spec.to[1] - az) / L;
  // Along the ramp its grade; past an end, that end's height (a landing the width of the ramp).
  const want: Want = (x, z) => {
    const along = (x - ax) * ux + (z - az) * uz;
    const across = Math.abs((x - ax) * uz - (z - az) * ux);
    const d = Math.hypot(Math.max(0, -along, along - L), Math.max(0, across - half));
    return { d, y: info.fromY + (info.toY - info.fromY) * Math.max(0, Math.min(1, along / L)) };
  };
  const xs = [ax, spec.to[0]];
  const zs = [az, spec.to[1]];
  const fit = fitGround(t, want, spec.blend ?? GROUND_FIT_BLEND, { min: [Math.min(...xs) - half, Math.min(...zs) - half], max: [Math.max(...xs) + half, Math.max(...zs) + half] });
  if (!fit) return { error: 'the ground is that ramp already' };
  const r = rebedProps(doc, { kind: 'setTerrain', before: t, after: { ...t, heights: fit.heights } }, new Set());
  return { ...r, raised: fit.raised, lowered: fit.lowered, most: fit.most, info };
}

/** A plateau: a level pad, its sides on bay lines and its top on a storey level unless told otherwise. */
export interface PlateauSpec {
  /** Two opposite corners (x, z). */
  from: readonly [number, number];
  to: readonly [number, number];
  /** Its height (m). Absent: the storey level nearest the ground at its first corner. */
  y?: number;
  /** false: the corners and the height as given (no snapping to bays and storeys). */
  snap?: boolean;
  blend?: number;
}

export interface PlateauInfo {
  min: [number, number];
  max: [number, number];
  y: number;
  /** Its level: storeys above the ground level (y / STOREY), when it is on one. */
  level: number | null;
}

/** The pad a plateau makes: its corners out to the bay lines round them (at least a bay each way), its height on a storey level. */
export function plateauInfo(t: TerrainData, spec: PlateauSpec): PlateauInfo | null {
  const snap = spec.snap !== false;
  const lo = (a: number, b: number) => (snap ? Math.floor(Math.min(a, b) / BAY + 1e-9) * BAY : Math.min(a, b));
  const hi = (a: number, b: number, min: number) => (snap ? Math.max(min + BAY, Math.ceil(Math.max(a, b) / BAY - 1e-9) * BAY) : Math.max(a, b));
  const min: [number, number] = [lo(spec.from[0], spec.to[0]), lo(spec.from[1], spec.to[1])];
  const max: [number, number] = [hi(spec.from[0], spec.to[0], min[0]), hi(spec.from[1], spec.to[1], min[1])];
  const ground = terrainHeightAt(t, spec.from[0], spec.from[1]);
  const raw = spec.y ?? ground;
  if (raw === null || !(max[0] > min[0]) || !(max[1] > min[1])) return null;
  const y = snap && spec.y === undefined ? Math.round(raw / STOREY) * STOREY : Math.round(raw * 100) / 100;
  const level = y / STOREY;
  return { min, max, y, level: Number.isInteger(level) ? level : null };
}

/** Make a plateau: the ground level at its height over the pad, banked out as Fit ground banks. One undo step. */
export function plateauCommand(doc: MapDocument, spec: PlateauSpec): GroundShapeResult<PlateauInfo> | { error: string } {
  const t = doc.terrain;
  if (!t) return { error: 'this map has no terrain' };
  const info = plateauInfo(t, spec);
  if (!info) return { error: 'a plateau needs its first corner on the terrain' };
  const want: Want = (x, z) => ({ d: Math.hypot(Math.max(0, info.min[0] - x, x - info.max[0]), Math.max(0, info.min[1] - z, z - info.max[1])), y: info.y });
  const fit = fitGround(t, want, spec.blend ?? GROUND_FIT_BLEND, { min: info.min, max: info.max });
  if (!fit) return { error: 'the ground is level at that height there already' };
  const r = rebedProps(doc, { kind: 'setTerrain', before: t, after: { ...t, heights: fit.heights } }, new Set());
  return { ...r, raised: fit.raised, lowered: fit.lowered, most: fit.most, info };
}
