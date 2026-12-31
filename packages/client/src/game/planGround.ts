import { terrainHeightAt, type MapDocument, type WorldBox } from '@tiletrigger/shared';

type PlanBox = Pick<WorldBox, 'kind' | 'sourceId' | 'min' | 'max'>;

/** How far over the ground a piece may lie or start and still belong to the ground floor (metres). */
const STEP = 1;
/** How far from its own floor's top a wall may start and still stand on it (metres). */
const ON_FLOOR = 0.3;

/**
 * Whether the minimap's plan shows a piece: it draws the ground floor, and that is what lies or starts within a metre of
 * the ground. The ground is the map's zero, and where the terrain under the piece's middle is higher, that terrain too: a
 * house on a hill has its walls on the plan like one on the flat. There a piece also has to show above the terrain (a
 * cellar in the hill stays off it), and an upper floor, a gallery or a bridge stays off as it does over flat ground. A
 * wall on its own room's floor goes with that floor, so a room jutting out from a slope is there whole or not at all.
 *
 * Terrain under zero changes nothing: it is dug out below cellars and decks whose ground floor is at zero.
 */
export function onGroundFloor(map: Pick<MapDocument, 'terrain'>, boxes: readonly PlanBox[]): (b: PlanBox) => boolean {
  const t = map.terrain;
  if (!t) return (b) => (b.kind === 'floor' ? b.max[1] : b.min[1]) < STEP;
  const onTerrain = (b: PlanBox, y: number, below: number) => {
    const ground = terrainHeightAt(t, (b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2);
    return ground !== null && y < ground + STEP && b.max[1] > ground - below;
  };
  // The floors over the map's own ground floor, by the placement they came with.
  const floors = new Map<string, PlanBox[]>();
  for (const b of boxes) {
    if (b.kind !== 'floor' || b.max[1] < STEP) continue;
    const own = floors.get(b.sourceId);
    if (own) own.push(b);
    else floors.set(b.sourceId, [b]);
  }
  return (b) => {
    if (b.kind === 'floor') return b.max[1] < STEP || onTerrain(b, b.max[1], STEP);
    const y = b.min[1];
    if (y < STEP) return true;
    const under = floors.get(b.sourceId)?.filter((f) => Math.abs(f.max[1] - y) <= ON_FLOOR);
    return under?.length ? under.some((f) => onTerrain(f, f.max[1], STEP)) : onTerrain(b, y, 0);
  };
}
