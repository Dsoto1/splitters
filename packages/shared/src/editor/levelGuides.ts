/**
 * Designing a floor (MapMaker 1d, docs/MAPMAKER_BUILD_TOOL.md section 12): what MapMaker draws on the level being
 * edited so the storeys line up. Going up a level (PgUp), each stair from below shows where it arrives (its stairwell
 * outlined, its top step) over a faint trace of the level below's walls; going down (PgDn), each stair shows the
 * opening it needs in the floor above. Pure: worked out from the map's buildings and the boxes as drawn, nothing stored.
 */
import type { Side } from '../map/catalog.ts';
import type { WorldBox } from '../map/geometry.ts';
import type { SetPieceLibrary } from '../map/setPieces.ts';
import type { BuildingStair, MapDocument } from '../map/schema.ts';
import { SIDE_DIRS } from '../map/tileOptions.ts';
import { BAY, BUILD_WALL, STAIR, STOREY, bayKey, parseBay, stairBays } from './building.ts';
import { buildingsOn, sideToMap, toMap } from './buildTool.ts';

/** A rectangle on the map, in metres (x east, z north). */
export interface PlanRect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** A building's stair, as the levels it joins see it. */
export interface StairLink {
  /** The building's placement id. */
  placement: string;
  /** The building's name (the hover card says whose stair it is). */
  building: string;
  kind: BuildingStair['kind'];
  /** The level its bottom stands on, and the level it arrives at. */
  from: number;
  to: number;
  /** The map side it climbs toward. */
  dir: Side;
  /** Its bays on the map (the bottom bay first). */
  bays: [number, number][];
  /** The stairwell: the bays it rises through, the opening in every floor from `from + 1` to `to`. */
  well: PlanRect;
  /** Its top step (a ladder: its top, against its wall), a box in metres: what you step off onto `to`'s floor from. */
  top: { min: [number, number, number]; max: [number, number, number] };
}

/** Every stair of the map's buildings (mirrored placements left out, as the Build tool leaves them). */
export function stairLinks(doc: MapDocument, library?: SetPieceLibrary): StairLink[] {
  const out: StairLink[] = [];
  for (const b of buildingsOn(doc, library)) {
    if (b.placement.mirror) continue;
    for (const st of b.def.building.storeys) {
      for (const s of st.stairs ?? []) {
        const from = b.placement.z + st.z;
        const to = from + (s.storeys ?? 1);
        const dir = sideToMap(b.placement, s.dir);
        // (The bottom bay first: a straight flight's second bay is the next one toward `dir`, on the map as in the frame.)
        const [x, y] = parseBay(s.bay);
        const bottom = toMap(b.placement, x, y);
        const bays = stairBays({ kind: s.kind, bay: bayKey(bottom[0], bottom[1]), dir });
        const xs = bays.map(([bx]) => bx);
        const ys = bays.map(([, by]) => by);
        const well: PlanRect = { x0: (Math.min(...xs) - 1) * BAY, z0: (Math.min(...ys) - 1) * BAY, x1: Math.max(...xs) * BAY, z1: Math.max(...ys) * BAY };
        out.push({ placement: b.placement.id, building: b.def.displayName, kind: s.kind, from, to, dir, bays, well, top: topStep(s.kind, bottom, dir, to * STOREY) });
      }
    }
  }
  return out;
}

/** The top step of a stair whose bottom bay is `bay` (map), climbing toward `dir`, its top at height `y` (as building.ts's stairParts lays it out). */
function topStep(kind: BuildingStair['kind'], bay: readonly [number, number], dir: Side, y: number): StairLink['top'] {
  const [dx, dz] = SIDE_DIRS[dir];
  const [cx, cz] = [bay[0] * BAY - BAY / 2, bay[1] * BAY - BAY / 2];
  if (kind === 'ladder') {
    // The ladder's top, against the bay's far side.
    const reach = BAY / 2 - 0.35;
    const [px, pz] = [cx + dx * reach, cz + dz * reach];
    const [hw, hd] = dx !== 0 ? [0.15, 0.45] : [0.45, 0.15];
    return { min: [r3(px - hw), r3(y - 0.25), r3(pz - hd)], max: [r3(px + hw), r3(y), r3(pz + hd)] };
  }
  // A straight flight: from the inside face of the bottom bay's back wall, 16 treads over two bays less the wall.
  const run = 2 * BAY - BUILD_WALL;
  const tread = run / STAIR.steps;
  const along = run - tread / 2;
  const [px, pz] = [cx - dx * (BAY / 2 - BUILD_WALL) + dx * along, cz - dz * (BAY / 2 - BUILD_WALL) + dz * along];
  const [hw, hd] = dx !== 0 ? [tread / 2, STAIR.width / 2] : [STAIR.width / 2, tread / 2];
  return { min: [r3(px - hw), r3(y - STOREY / STAIR.steps), r3(pz - hd)], max: [r3(px + hw), r3(y), r3(pz + hd)] };
}

/** The stairs arriving at a level (PgUp onto it: their stairwells and top steps). */
export const stairsArriving = (links: readonly StairLink[], level: number): StairLink[] => links.filter((l) => l.to === level);
/** The stairs leaving a level (PgDn onto it: the openings they need in the floor above). */
export const stairsLeaving = (links: readonly StairLink[], level: number): StairLink[] => links.filter((l) => l.from === level);

/** Whether a map bay is in a stairwell on a level: the stair rising through it (the Build tool's hover card says so). */
export function wellAt(links: readonly StairLink[], bx: number, by: number, level: number): StairLink | null {
  return links.find((l) => level > l.from && level <= l.to && l.bays.some(([x, y]) => x === bx && y === by)) ?? null;
}

/**
 * The level below's walls, as a plan: each wall's footprint (boxes standing on `level`, at least 1.5 m tall and at
 * most a metre thick: walls, pillars, the jambs of an opening; not floors, lintels or the treads of a flight), drawn
 * faintly on the level being edited so its walls can go over them. `skip`: plan rects to leave out (the stairwells).
 */
export function wallTraces(boxes: readonly WorldBox[], level: number, levelHeight: number, skip: readonly PlanRect[] = []): PlanRect[] {
  const lo = level * levelHeight;
  const hi = lo + levelHeight;
  const out: PlanRect[] = [];
  for (const b of boxes) {
    if (b.kind === 'barrier' || b.kind === 'prop') continue;
    const h = b.max[1] - b.min[1];
    if (h < 1.5) continue;
    const mid = (b.min[1] + b.max[1]) / 2;
    if (mid < lo || mid >= hi) continue;
    // (A turned box: its bounds stand in; a wall is a thin box either way round.)
    const [w, d] = [b.max[0] - b.min[0], b.max[2] - b.min[2]];
    if (Math.min(w, d) > 1 || Math.max(w, d) < 0.2) continue;
    const r: PlanRect = { x0: b.min[0], z0: b.min[2], x1: b.max[0], z1: b.max[2] };
    if (skip.some((s) => r.x0 >= s.x0 - 1e-3 && r.x1 <= s.x1 + 1e-3 && r.z0 >= s.z0 - 1e-3 && r.z1 <= s.z1 + 1e-3)) continue;
    out.push(r);
  }
  return out;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
