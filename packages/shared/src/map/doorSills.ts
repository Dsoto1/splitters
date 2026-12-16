import { PLAYER } from '../sim/constants.ts';
import { coreCatalog, type TileCatalog } from './catalog.ts';
import { buildOccupancy } from './geometry.ts';
import { mapGroundBores } from './groundBore.ts';
import { pathDrawLevels, pathDrawn, withPathsLaid } from './paths.ts';
import type { MapDocument, MapEntity, SetPieceDefinition } from './schema.ts';
import { SET_PIECE_GRID, type SetPieceExpansion } from './setPieces.ts';
import { plinthOf, structureDatum } from './structureGround.ts';
import { terrainHeightAt, type TerrainData } from './terrain.ts';
import { pathGeometry } from './track.ts';
import type { ValidationIssue } from './validate.ts';

/**
 * Doorway sills against the ground outside (feasibility review item 5, docs/reviews/2026-12-15-gpt-design-feasibility.md):
 * a building's door on its ground storey whose outside, as played (the structure pads worked in, then the paths laid,
 * plus a drawn path's lift where its ribbon covers the spot), stands over the way in (the sill, or the foot of a
 * plinth's porch steps) by more than SILL_OVER (a buried sill, a path proud of the floor), or under it by more than a
 * player's step (a door hanging over a drop: the pictures of 2026-12-16 showed a 15 cm lip onto a building's base
 * reads as meant). The doorway diagnostic (2026-12-16) found the usual cause: a
 * laid path sets the ground under it to its own height, an average along 24 m of it, after the pad, so a path coming
 * up or down a slope to a door meets the sill 10-16 cm off. A warning: nothing is changed by the check itself.
 */

/** A point `lx` across and `lz` through a door (its own frame, as sim/scenarioDefs.ts localToWorld). */
function localToWorld(o: { x: number; y: number; z: number }, yaw: number, lx: number, _ly: number, lz: number): { x: number; z: number } {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c };
}

/** How far (m) the outside may stand over the way in (a lone path's own lift leaves it 1 cm under a Fit pad's sill; an overlap 2 cm over). */
export const SILL_OVER = 0.05;
/** How far (m) under the way in the outside may lie: a step a player walks up. */
export const SILL_UNDER = PLAYER.maxStepHeight;
/** How far a reading is past what the doorway allows (0 within it). */
const past = (top: number, way: number) => Math.max(top - way - SILL_OVER, way - top - SILL_UNDER, 0);
/** Where the outside is read (m out from the door's face, and across its width). */
const OUT = 0.8;
const ACROSS = [-0.8, 0, 0.8];

export interface DoorSill {
  /** The door entity (as played) and the placement it belongs to. */
  door: string;
  placement: string;
  /** The way in (world y): the sill, less a plinth (its porch steps come down to the ground). */
  sill: number;
  /** The outside's top (world y): the ground as played, or a drawn path's ribbon on it. */
  top: number;
  /** The highest drawn path's id whose ribbon is the outside's top there, or null for bare ground. */
  path: string | null;
  /** Where the outside was read (world x, z). */
  at: [number, number];
}

/**
 * Every ground-storey door of the map's buildings whose outside is off its sill by more than SILL_OVER over or SILL_UNDER under.
 * `played`: the map as expanded (`ex.map`: its terrain with the structure pads in); `ex` its expansion.
 */
export function doorSills(doc: MapDocument, ex: Pick<SetPieceExpansion, 'map' | 'partOf' | 'footprints'>, pieces: ReadonlyMap<string, SetPieceDefinition>, catalog: TileCatalog = coreCatalog): DoorSill[] {
  const played = ex.map;
  if (!played.terrain || !doc.setPieces?.length) return [];
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const byId = new Map(doc.setPieces.map((p) => [p.id, p]));
  // Doors of buildings, at their copy's ground storey (not a balcony's, not a basement's).
  const doors: { e: Extract<MapEntity, { kind: 'door' }>; p: (typeof doc.setPieces)[number]; way: number }[] = [];
  for (const e of played.entities) {
    if (e.kind !== 'door') continue;
    const p = byId.get(ex.partOf.get(e.id) ?? '');
    const def = p && pieces.get(p.piece);
    if (!p || !def) continue;
    const datum = structureDatum(p);
    if (Math.abs(e.position[1] - datum) > 0.5) continue;
    doors.push({ e, p, way: e.position[1] - plinthOf(def as Parameters<typeof plinthOf>[0]) });
  }
  if (!doors.length) return [];
  // What is built round: every copy's cells (the set piece grid) and the map's own tiles (its grid).
  const pieceCells = new Set<string>();
  for (const cells of ex.footprints.values()) for (const [x, y, z] of cells) pieceCells.add(`${x},${y},${z}`);
  const tiles = buildOccupancy(doc, catalog).cells;
  const tileSize = doc.classicStructure.cellSize;
  const built = (x: number, z: number, level: number) =>
    pieceCells.has(`${Math.round(x / cellSize)},${Math.round(z / cellSize)},${level}`) || tiles.has(`${Math.round(x / tileSize)},${Math.round(z / tileSize)},${level}`);
  let ground: TerrainData | null = null;
  const levels = pathDrawLevels(played.paths);
  const drawn = (played.paths ?? []).filter((q) => pathDrawn(q) && q.points.length >= 2).map((q) => ({ id: q.id, half: q.width / 2, g: pathGeometry(q), lift: levels.get(q.id)?.lift ?? 0 }));
  const out: DoorSill[] = [];
  for (const { e, p, way } of doors) {
    const level = Math.round(e.position[1] / levelHeight);
    const o = { x: e.position[0], y: e.position[1], z: e.position[2] };
    // The door's two faces: the outside is the one with nothing built there (a door between two rooms has none).
    const sides = [OUT, -OUT].filter((d) => {
      const c = localToWorld(o, e.yaw, 0, 0, d);
      return !built(c.x, c.z, level);
    });
    if (sides.length !== 1) continue;
    ground ??= withPathsLaid(played, mapGroundBores(played, catalog).cuts).terrain!;
    // The worst of three readings across the door's width.
    let worst: { top: number; path: string | null; at: [number, number] } | null = null;
    for (const u of ACROSS) {
      const c = localToWorld(o, e.yaw, u, 0, sides[0]!);
      const g = terrainHeightAt(ground, c.x, c.z);
      if (g === null) continue;
      let top = g;
      let path: string | null = null;
      for (const d of drawn) {
        const near = d.g.nearest(c.x, c.z, d.half + 1);
        if (!near || Math.abs(near.lateral) > d.half || near.dist > d.half + 0.01) continue;
        if (g + d.lift > top) {
          top = g + d.lift;
          path = d.id;
        }
      }
      if (!worst || past(top, way) > past(worst.top, way)) worst = { top, path, at: [c.x, c.z] };
    }
    if (worst && past(worst.top, way) > 0) out.push({ door: e.id, placement: p.id, sill: way, top: worst.top, path: worst.path, at: worst.at });
  }
  return out;
}

/** The checks' warnings for doorSills: one per door, naming its building (MapMaker shows the outliner's name for the id). */
export function doorSillIssues(sills: readonly DoorSill[]): ValidationIssue[] {
  return sills.map((s) => {
    const cm = Math.round(Math.abs(s.top - s.sill) * 100);
    const over = s.top > s.sill;
    const what = s.path ? `the path ${s.path} outside it` : 'the ground outside it';
    const why = s.path ? ' (a laid path takes its own height, an average along it, not the building\'s)' : '';
    const fix = over ? 'Fit ground to it, or clear the earth from the doorway' : 'Fit ground to it, add steps, or lower it';
    return { severity: 'warning', code: 'structure.door_sill', message: `${s.placement}: a door is ${cm} cm ${over ? 'under' : 'over'} ${what}${why}: ${fix}`, targetId: s.placement };
  });
}
