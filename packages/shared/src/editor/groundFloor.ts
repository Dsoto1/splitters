/**
 * Which storey of a building stands on the ground, by the ground as made. A building counts its storeys from where it was
 * drawn first: one drawn cellar first counts from the cellar, one drawn on a hill, on an upper level, from Ground, with
 * its posts going down there inside the hill. So its first storey isn't always its ground floor. For what goes by that:
 * Fit ground and Settle (groundFit.ts), the Plinth (buildTool.ts), the door check (map/doorSills.ts).
 */
import type { BuildingStorey, SetPieceDefinition, SetPiecePlacement } from '../map/schema.ts';
import { placePoint } from '../map/setPieces.ts';
import { hasBasement, plinthOf, structureDatum } from '../map/structureGround.ts';
import { terrainHeightAt, type TerrainData } from '../map/terrain.ts';
import { parseBay } from './building.ts';
import { BAY, STOREY } from './buildingShapes.ts';
import type { BayRect } from './buildTool.ts';

type Built = SetPieceDefinition & { building: NonNullable<SetPieceDefinition['building']> };

/** The height of the ground outside that a copy's first storey counts from (world y): its datum, less its plinth. */
const groundLevel = (p: SetPiecePlacement, def: Built): number => structureDatum(p) - plinthOf(def);

/** The ground as made under the middle of each bay (world y), null off the terrain. */
const groundAt = (t: TerrainData, p: SetPiecePlacement, def: Built, bays: readonly string[]): (number | null)[] =>
  bays.map((k) => {
    const [x, y] = parseBay(k);
    const [wx, , wz] = placePoint(p, def, [x * BAY - BAY / 2, 0, y * BAY - BAY / 2]);
    return terrainHeightAt(t, wx, wz);
  });

/**
 * Whether a storey is a room in the earth: the ground stands over half its height at every bay. Not in a copy on a pad
 * of its own (Fit, Cut), nor with a bay in the open, on lower ground or half in a slope.
 */
export function inTheEarth(t: TerrainData | null, p: SetPiecePlacement, def: Built, st: Pick<BuildingStorey, 'z' | 'bays'>): boolean {
  if (!t || !st.bays.length || p.ground === 'fit' || p.ground === 'cut') return false;
  const over = groundLevel(p, def) + (st.z + 0.5) * STOREY;
  return groundAt(t, p, def, st.bays).every((h) => h !== null && h > over);
}

/**
 * Where a building stands on the ground: the storey that is its ground floor (null: none, it is on posts), and the height
 * the ground meets it at (world y).
 * - With a basement: the storey over it, storey 0.
 * - One whose first storeys are rooms in the earth: the first that isn't. A cellar alone is what it is.
 * - One with nothing on its first storey, on posts: the level nearest the ground under it, no higher than its lowest floor.
 */
export function standsAt(t: TerrainData | null, p: SetPiecePlacement, def: Built): { storey: number | null; y: number } {
  const y = groundLevel(p, def);
  const storeys = def.building.storeys.filter((s) => s.bays.length).sort((a, b) => a.z - b.z);
  const own = p.ground === 'fit' || p.ground === 'cut' || hasBasement(def);
  const first = own ? undefined : storeys.find((s) => !inTheEarth(t, p, def, s));
  if (!first?.z) return { storey: 0, y };
  if (first !== storeys[0]) return { storey: first.z, y: y + first.z * STOREY };
  const under = t ? groundAt(t, p, def, first.bays).filter((h) => h !== null) : [];
  const up = under.length ? Math.max(0, Math.min(first.z, Math.round((under.reduce((a, b) => a + b, 0) / under.length - y) / STOREY))) : 0;
  return { storey: up === first.z ? up : null, y: y + up * STOREY };
}

/** Whether a level of the map is earth under all of a rectangle of map bays: what is drawn there on the level above stands on the ground. */
export function levelInTheEarth(t: TerrainData | null, r: BayRect, level: number): boolean {
  if (!t) return false;
  for (let x = Math.min(r.x0, r.x1); x <= Math.max(r.x0, r.x1); x++)
    for (let y = Math.min(r.y0, r.y1); y <= Math.max(r.y0, r.y1); y++) {
      const h = terrainHeightAt(t, x * BAY - BAY / 2, y * BAY - BAY / 2);
      if (h === null || h <= (level + 0.5) * STOREY) return false;
    }
  return true;
}
