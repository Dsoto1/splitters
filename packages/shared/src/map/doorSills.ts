import { PLAYER } from '../sim/constants.ts';
import { coreCatalog, type TileCatalog } from './catalog.ts';
import { buildMapGeometry, buildOccupancy, isTilted, worldBoxBounds, type WorldBox } from './geometry.ts';
import { mapGroundBores } from './groundBore.ts';
import { pathDrawLevels, pathDrawn, withPathsLaid } from './paths.ts';
import type { MapDocument, SetPieceDefinition, SetPiecePlacement } from './schema.ts';
import { SET_PIECE_GRID, placePoint, placeYaw, type SetPieceExpansion } from './setPieces.ts';
import { supportBoxes, supportUnder, terrainUnderFloors } from './settle.ts';
import { SIDES } from './tileOptions.ts';
import { plinthOf, structureDatum, structureFootprint } from './structureGround.ts';
import { terrainHeightAt, type TerrainData } from './terrain.ts';
import { pathGeometry } from './track.ts';
import type { ValidationIssue } from './validate.ts';
import { edgeAt, gridEdgeKey, gridEdgeOf, insideOf, isBuilding, parseBay, passable } from '../editor/building.ts';
import { BAY, STOREY } from '../editor/buildingShapes.ts';
import { standsAt } from '../editor/groundFloor.ts';
import { ownBuilding } from '../editor/ownChanges.ts';

/**
 * Doorway sills against the ground outside (feasibility review item 5, docs/reviews/2026-12-15-gpt-design-feasibility.md):
 * a building's door on its ground storey whose outside
 * - stands over the way in (the sill, or the foot of a plinth's porch steps) by more than SILL_OVER: a buried sill, a path
 *   proud of the floor. Read on the laid ground (the structure pads worked in, then the paths laid; a drawn path's lift
 *   shown but not tested: planks on flat ground stand 7 cm proud by design). The doorway diagnostic (2026-12-16) found
 *   the usual cause: a laid path sets the ground under it to its own height, an average along 24 m of it, after the pad,
 *   so a path coming up or down a slope to a door meets the sill 10-16 cm off;
 * - or lies so far under it that nobody gets in: the step up from what one stands on right before the door, or up the
 *   steps there, is more than SILL_UNDER. Read on the ground as played (settle.ts withGroundAsPlayed), for that is what
 *   one stands on: a cellar's walls draw the lawn along the house down by some 40 cm, which the laid ground doesn't show.
 *   (Until 2026-12-27 this was the laid ground 0.8 m out, over 30 cm down: silent about those doors, and naming one on a
 *   bank that people and bots walk in at.) An opening with no door in it (an arch, a wide one) and a door of another
 *   storey (one upstairs that opens on to a hill) are read for this too, but named only where the floors draw the ground
 *   down: a ledge or a balcony over a drop is meant.
 * A warning: nothing is changed by the check itself.
 */

/** A point `lx` across and `lz` through a door (its own frame, as sim/scenarioDefs.ts localToWorld). */
function localToWorld(o: { x: number; y: number; z: number }, yaw: number, lx: number, _ly: number, lz: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c };
}

/** How far (m) the laid ground outside may stand over the way in. A path's own lift isn't counted: planks stand 7 cm proud of flat ground by design (shown, not tested). */
export const SILL_OVER = 0.05;
/** The highest step up (m) that still lets a body in at a door: it gets up 0.41 m there and is stopped at 0.42 (tried in the game's simulation: doorSills.test.ts). */
export const SILL_UNDER = 0.41;
/** Where the laid ground is read (m out from the door's face), and across a door's width. */
const OUT = 0.8;
const ACROSS = [-0.8, 0, 0.8];
/** Where a body is stopped by an edge too high for it: its middle this far (m) out from that edge. */
const STANDS_OFF = PLAYER.radius + 0.02;
/** Where along the way (m, from its middle) such a body may touch the ground. */
const LEANS = [-0.35, -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.35];
/** A floor, or a step before the door, that goes on this much further out (m) is a landing: one may come along it, and its far edge says nothing about the door. */
const LANDING = 0.6;
/** Something tilted over the way this far out (m) is a ramp up to the door. */
const RAMP_AT = [0.3, 0.6, 0.9, 1.2];

/** A way out of a door: where it begins (world x, z, under the door) and its direction out. */
interface WayOut {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

/** The boxes that come within `r` metres of any of these places. */
function boxesNear(boxes: readonly WorldBox[], places: readonly { x: number; z: number }[], r: number): WorldBox[] {
  return boxes.filter((b) => {
    const { min, max } = worldBoxBounds(b);
    for (const p of places) if (p.x > min[0] - r && p.x < max[0] + r && p.z > min[2] - r && p.z < max[2] + r) return true;
    return false;
  });
}

/** From where to where along a way out (m) a box lies, or null where the way misses it. */
function along(b: WorldBox, w: WayOut): [number, number] | null {
  const c = Math.cos(-(b.yaw ?? 0));
  const s = Math.sin(-(b.yaw ?? 0));
  const turned = (x: number, z: number): [number, number] => [x * c + z * s, z * c - x * s];
  const from = turned(w.x - (b.min[0] + b.max[0]) / 2, w.z - (b.min[2] + b.max[2]) / 2);
  const dir = turned(w.dx, w.dz);
  let [a, e] = [-Infinity, Infinity];
  for (const i of [0, 1] as const) {
    const half = (b.max[i * 2]! - b.min[i * 2]!) / 2;
    if (Math.abs(dir[i]) < 1e-6) {
      if (Math.abs(from[i]) > half) return null;
      continue;
    }
    const [p, q] = [(-half - from[i]) / dir[i], (half - from[i]) / dir[i]];
    a = Math.max(a, Math.min(p, q));
    e = Math.min(e, Math.max(p, q));
  }
  return a < e ? [a, e] : null;
}

/** How far out (m) the floor at height `y` goes on without a gap from `from`: its edge. */
function edgeOut(boxes: readonly WorldBox[], w: WayOut, y: number, from: number): number {
  let edge = from;
  for (let on = true; on; ) {
    on = false;
    for (const b of boxes) {
      if (b.kind === 'barrier' || isTilted(b) || Math.abs(b.max[1] - y) > 0.03) continue;
      const r = along(b, w);
      if (!r || r[0] > edge + 0.02 || r[1] <= edge + 1e-6) continue;
      edge = r[1];
      on = true;
    }
  }
  return edge;
}

/** The highest step up (m) on the way in, where one stands before it (world y, and x, z), and how far out the floor's own edge is. */
interface StepUp {
  up: number;
  y: number;
  at: [number, number];
  edge: number;
}

/**
 * What a body steps up on the way in: from the ground as played, over the steps before the door, to its floor at `sill`.
 * Null where that can't be told: off the terrain, onto a landing, or with something tilted (a ramp) there.
 */
function stepUp(boxes: readonly WorldBox[], ground: TerrainData, w: WayOut, sill: number, door: string): StepUp | null {
  const place = (out: number): [number, number] => [w.x + w.dx * out, w.z + w.dz * out];
  const ramp = boxes.some((b) => {
    if (!isTilted(b) || b.kind === 'trim' || b.kind === 'barrier') return false;
    const { min, max } = worldBoxBounds(b);
    return min[1] < sill + 0.5 && RAMP_AT.some((out) => {
      const [x, z] = place(out);
      return x > min[0] && x < max[0] && z > min[2] && z < max[2];
    });
  });
  if (ramp) return null;
  let most: StepUp | null = null;
  let own: number | null = null;
  let y = sill;
  let out = 0;
  for (let steps = 0; steps < 16; steps++) {
    const edge = edgeOut(boxes, w, y, out);
    if (edge - out > LANDING) return most;
    own ??= edge;
    const at = place(edge + STANDS_OFF);
    // Up from the ground there (a body's foot is round: on a bank it leans on the ground a little further up) ...
    let foot = -Infinity;
    for (const d of LEANS) {
      const g = terrainHeightAt(ground, ...place(edge + STANDS_OFF + d));
      if (g === null) return null;
      foot = Math.max(foot, g - PLAYER.radius + Math.sqrt(PLAYER.radius ** 2 - d * d));
    }
    // ... or from what is built there: a step, however narrow.
    let next: number | null = null;
    for (const d of [STANDS_OFF, 0.3, 0.15]) {
      const on = supportUnder(boxes, ...place(edge + d), y + 0.3, door);
      if (on <= foot + 0.01) continue;
      foot = on;
      next = edge + d;
    }
    if (!most || y - foot > most.up) most = { up: y - foot, y: foot, at, edge: own };
    if (next === null) return most;
    y = foot;
    out = next;
  }
  return most;
}

export interface DoorSill {
  /** The door entity (as played), or a building's opening (its placement and edge), and the placement it belongs to. */
  door: string;
  placement: string;
  /** The way in (world y): the sill, less a plinth (its porch steps come down to the ground). For a step too high: what it leads up to. */
  sill: number;
  /** The laid ground outside (world y): the pads in, then the paths laid. For a step too high: what one stands on before it, as played. */
  top: number;
  /** The highest drawn path whose ribbon covers the spot, and how far it stands over the ground (m), or null for bare ground. */
  path: string | null;
  lift: number;
  /** Where the outside was read (world x, z). */
  at: [number, number];
  /** Set where nobody gets in for the step up. */
  step?: {
    /** How high it is (m). */
    up: number;
    /** The floor inside (world y), the way out from under the door, and how far out that floor's edge is (m). */
    floor: number;
    out: WayOut;
    edge: number;
    /** Only the ground right along the wall is so low: the floors draw it down (`cellar`: the building's cellar). Raising the ground doesn't mend that, a step before the door does. */
    dip: boolean;
    cellar: boolean;
    /** An opening with no door in it. */
    opening: boolean;
  };
}

/** A way into a building: a door, or an opening with none. */
interface WayIn {
  id: string;
  p: SetPiecePlacement;
  /** The middle of it on its floor (world), and its yaw. */
  o: { x: number; y: number; z: number };
  yaw: number;
  /** How high the way in begins: the floor, less a plinth. */
  way: number;
  cellar: boolean;
  opening: boolean;
  /** Not a door of its ground floor: named only where the floors draw the ground down. */
  aside: boolean;
}

/** Its ground floor, by the ground as made (editor/groundFloor.ts), and whether that is over a cellar; null for one on posts. */
interface GroundFloor {
  storey: number;
  cellar: boolean;
}
function groundFloor(doc: MapDocument, p: SetPiecePlacement, def: SetPieceDefinition): GroundFloor | null {
  if (!isBuilding(def)) return { storey: 0, cellar: false };
  const { storey } = standsAt(doc.terrain, p, def);
  return storey === null ? null : { storey, cellar: def.building.storeys.some((q) => q.z < storey && q.bays.length > 0) };
}

/** The openings with no door in them on a building's ground floor (not its sides left open: those are ledges as often as ways in). */
function openings(p: SetPiecePlacement, def: SetPieceDefinition, on: GroundFloor): WayIn[] {
  // (With the openings this copy has of its own.)
  const st = def.building && ownBuilding(def.building, p).storeys.find((q) => q.z === on.storey);
  if (!st) return [];
  const bays = new Set(st.bays);
  const out = new Map<string, WayIn>();
  for (const k of bays) {
    for (const side of SIDES) {
      const e = gridEdgeOf(...parseBay(k), side);
      const inside = insideOf(bays, e);
      const { style, corner, door } = edgeAt(st, bays, e);
      if (!inside || door || style === 'none' || style === 'door' || style === 'door_arched' || style === 'door_gothic' || style === 'door_round' || !passable(style)) continue;
      const across = ((e.o === 'h' ? e.y : e.x) - 1) * BAY - inside * 0.1;
      const along = ((e.o === 'h' ? e.x : e.y) - (corner ? 0 : 0.5)) * BAY;
      const up = on.storey * STOREY;
      const [x, y, z] = placePoint(p, def, e.o === 'h' ? [along, up, across] : [across, up, along]);
      out.set(gridEdgeKey(e), { id: `${p.id}:${gridEdgeKey(e)}`, p, o: { x, y, z }, yaw: placeYaw(p, e.o === 'h' ? 0 : Math.PI / 2), way: y - plinthOf(def as Parameters<typeof plinthOf>[0]), cellar: on.cellar, opening: true, aside: true });
    }
  }
  return [...out.values()];
}

/**
 * Every door of the map's buildings whose outside is off its sill: by more than SILL_OVER over it (the ground storey's), or a step up of more than SILL_UNDER.
 * `played`: the map as expanded (`ex.map`: its terrain with the structure pads in); `ex` its expansion.
 */
export function doorSills(doc: MapDocument, ex: Pick<SetPieceExpansion, 'map' | 'partOf' | 'footprints'>, pieces: ReadonlyMap<string, SetPieceDefinition>, catalog: TileCatalog = coreCatalog): DoorSill[] {
  const played = ex.map;
  if (!played.terrain || !doc.setPieces?.length) return [];
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const byId = new Map(doc.setPieces.map((p) => [p.id, p]));
  const floors = new Map<string, GroundFloor | null>();
  const groundFloorOf = (p: SetPiecePlacement, def: SetPieceDefinition): GroundFloor | null => {
    let on = floors.get(p.id);
    if (on === undefined) floors.set(p.id, (on = groundFloor(doc, p, def)));
    return on;
  };
  // The buildings' doors.
  const found: WayIn[] = [];
  for (const e of played.entities) {
    if (e.kind !== 'door') continue;
    const p = byId.get(ex.partOf.get(e.id) ?? '');
    const def = p && pieces.get(p.piece);
    if (!p || !def) continue;
    const on = groundFloorOf(p, def);
    const own = !!on && Math.abs(e.position[1] - structureDatum(p) - on.storey * levelHeight) <= 0.5;
    found.push({ id: e.id, p, o: { x: e.position[0], y: e.position[1], z: e.position[2] }, yaw: e.yaw, way: e.position[1] - (own ? plinthOf(def as Parameters<typeof plinthOf>[0]) : 0), cellar: own && on.cellar, opening: false, aside: !own });
  }
  for (const p of doc.setPieces) {
    const def = pieces.get(p.piece);
    const on = def?.building ? groundFloorOf(p, def) : null;
    if (def && on) found.push(...openings(p, def, on));
  }
  if (!found.length) return [];
  // What is built round: every copy's cells (the set piece grid), the map's own tiles (its grid), and a building's own
  // bays: they are half a cell, so its cells reach past its walls (with an odd number of bays a door in the far wall was
  // taken for one between two rooms, and never read).
  const pieceCells = new Set<string>();
  const kitCells = new Set<string>();
  for (const [id, cells] of ex.footprints) {
    const drawn = !!pieces.get(byId.get(id)?.piece ?? '')?.building;
    for (const c of cells) {
      pieceCells.add(String(c));
      if (!drawn) kitCells.add(String(c));
    }
  }
  const rooms = doc.setPieces.flatMap((p) => {
    const def = pieces.get(p.piece);
    if (!def?.building) return [];
    const { ground, basements, rooms: above } = structureFootprint(p, def as Parameters<typeof structureFootprint>[1]);
    return [{ z: 0, rects: ground }, ...basements, ...above].map((q) => ({ level: p.z + q.z, rects: q.rects }));
  });
  const tiles = buildOccupancy(doc, catalog).cells;
  const tileSize = doc.classicStructure.cellSize;
  const built = (x: number, z: number, level: number) =>
    kitCells.has(`${Math.round(x / cellSize)},${Math.round(z / cellSize)},${level}`) ||
    tiles.has(`${Math.round(x / tileSize)},${Math.round(z / tileSize)},${level}`) ||
    rooms.some((q) => q.level === level && q.rects.some(([x0, z0, x1, z1]) => x > x0 && x < x1 && z > z0 && z < z1));
  // A copy placed on an upper level, with something else built under it: where the ground lies most of a storey down, its
  // doors are an upper floor's, no sill.
  const overBuilt = (id: string) => {
    const own = ex.footprints.get(id) ?? [];
    const mine = new Set(own.map(String));
    return own.some(([x, y, z]) => Array.from({ length: Math.max(z, 0) }, (_, k) => `${x},${y},${k}`).some((k) => !mine.has(k) && (pieceCells.has(k) || tiles.has(k))));
  };
  // The door's two faces: the outside is the one with nothing built there (a door between two rooms has none).
  const ways = found.flatMap((w) => {
    const level = Math.round(w.o.y / levelHeight);
    const sides = [OUT, -OUT].filter((side) => {
      const c = localToWorld(w.o, w.yaw, 0, 0, side);
      return !built(c.x, c.z, level);
    });
    return sides.length === 1 ? [{ ...w, side: sides[0]! }] : [];
  });
  if (!ways.length) return [];
  const levels = pathDrawLevels(played.paths);
  const drawn = (played.paths ?? []).filter((q) => pathDrawn(q) && q.points.length >= 2).map((q) => ({ id: q.id, half: q.width / 2, g: pathGeometry(q), lift: levels.get(q.id)?.lift ?? 0 }));
  const laid = withPathsLaid(played, mapGroundBores(played, catalog).cuts);
  const ground = laid.terrain!;
  // The ground as played round these doors: kept under the floors near them (settle.ts terrainUnderFloors; no other moves it there).
  const spots = ways.map((w) => w.o);
  const play = terrainUnderFloors(laid, boxesNear(buildMapGeometry(played, catalog), spots, 3 * ground.spacing + 2), catalog)!;
  const stands = boxesNear(supportBoxes(played), spots, 3);
  const out: DoorSill[] = [];
  for (const { id, p, o, yaw, way, cellar, opening, aside, side } of ways) {
    // The highest of three readings of the laid ground across the door's width.
    let high: { top: number; path: string | null; lift: number; at: [number, number] } | null = null;
    for (const u of ACROSS) {
      const c = localToWorld(o, yaw, u, 0, side);
      const g = terrainHeightAt(ground, c.x, c.z);
      if (g === null) continue;
      let path: string | null = null;
      let lift = 0;
      for (const d of drawn) {
        const near = d.g.nearest(c.x, c.z, d.half + 1);
        if (!near || Math.abs(near.lateral) > d.half || near.dist > d.half + 0.01) continue;
        if (d.lift > lift) {
          lift = d.lift;
          path = d.id;
        }
      }
      if (!high || g > high.top) high = { top: g, path, lift, at: [c.x, c.z] };
    }
    if (!high) continue;
    if (high.top - way > SILL_OVER) {
      if (!aside) out.push({ door: id, placement: p.id, sill: way, top: high.top, path: high.path, lift: high.lift, at: high.at });
      continue;
    }
    // The step up to the door across its width: too high all along, or it isn't named.
    const boxes = boxesNear(stands, [o], 3);
    const { x: dx, z: dz } = localToWorld({ x: 0, y: 0, z: 0 }, yaw, 0, 0, Math.sign(side));
    const tries = ACROSS.map((u) => {
      const { x, z } = localToWorld(o, yaw, u, 0, 0);
      return stepUp(boxes, play, { x, z, dx, dz }, o.y, id);
    });
    if (tries.some((t) => !t || t.up <= SILL_UNDER + 0.005)) continue;
    const least = tries.reduce((a, b) => (b!.up < a!.up ? b : a))!;
    // The ground as made reaches up there: it's the floors that draw it down along the wall.
    const to = least.y + least.up;
    const made = terrainHeightAt(ground, ...least.at);
    const dip = made !== null && to - made <= SILL_UNDER + 0.005;
    if ((aside && !dip) || (way - high.top > levelHeight - 1 && overBuilt(p.id))) continue;
    out.push({ door: id, placement: p.id, sill: to, top: least.y, path: high.path, lift: high.lift, at: least.at, step: { up: least.up, floor: o.y, out: { x: o.x, z: o.z, dx, dz }, edge: least.edge, dip, cellar, opening } });
  }
  return out;
}

/** What the check's words end with where a step before the door is what helps (editor/issueFixes.ts goes by it). */
export const STEP_THERE = 'put a step there';
/** Up to so high a step up (m) one step in between mends it, its top 20 cm under the floor. */
const ONE_STEP = 0.6;

/** The checks' warnings for doorSills: one per door, naming its building (MapMaker shows the outliner's name for the id). */
export function doorSillIssues(sills: readonly DoorSill[]): ValidationIssue[] {
  return sills.map((s) => {
    // A laid path takes its own height there (an average of the ground along it), not the building's.
    const why = s.path ? ` (under the path ${s.path}, laid to its own height; its surface stands ${Math.round(s.lift * 100)} cm over that)` : '';
    const issue = (says: string): ValidationIssue => ({ severity: 'warning', code: 'structure.door_sill', message: `${s.placement}: ${says}`, targetId: s.placement });
    if (!s.step) return issue(`a door is ${Math.round((s.top - s.sill) * 100)} cm under the ground outside it${why}: Fit ground to it, or clear the earth from the doorway`);
    const high = `${s.step.opening ? 'an opening' : 'a door'} can't be walked through: the step up to it is ${Math.round(s.step.up * 100)} cm, and without a jump a player gets up ${Math.round(SILL_UNDER * 100)} cm at most`;
    if (!s.step.dip) return issue(`${high}${why}: Fit ground to it, add steps, or lower it`);
    return issue(`${high}. ${s.step.cellar ? 'The cellar draws the ground down along the wall' : 'The ground dips along the wall'}: ${s.step.up <= ONE_STEP ? STEP_THERE : 'add steps'}`);
  });
}
