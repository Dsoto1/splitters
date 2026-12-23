import type { WorldBox } from '../map/geometry.ts';
import { mapGroundBores } from '../map/groundBore.ts';
import type { MapDocument } from '../map/schema.ts';
import { supportUnder } from '../map/settle.ts';
import { terrainHeightAt } from '../map/terrain.ts';
import { groundCutAt } from '../map/terrainCuts.ts';
import type { ValidationIssue } from '../map/validate.ts';

/** This little under the ground is no fault (m): a slope's, or the ground's own unevenness between two of its points. */
const SLACK = 0.05;
/** A floor at most this far under a thing carries it (m): it stands in a room below the ground, not in the earth. */
const CARRIED = 1;

/**
 * MapMaker's warning for a pickup or a player start that lies in the ground (campus request 35): moved down, or the
 * ground raised over it since. `map` as played (its set pieces expanded, on the ground as shown) and its `boxes`.
 * What stands in a tunnel or a cellar isn't in the ground: that is cut away there, or a floor carries it.
 */
export function buriedIssues(map: MapDocument, boxes: readonly WorldBox[]): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  if (!map.terrain) return out;
  const { cuts } = mapGroundBores(map);
  for (const e of map.entities) {
    if (e.kind !== 'pickup' && e.kind !== 'spawn') continue;
    const [x, y, z] = e.position;
    const deep = (terrainHeightAt(map.terrain, x, z) ?? -Infinity) - y;
    if (deep <= SLACK || groundCutAt(cuts, x, y + SLACK, z) || supportUnder(boxes, x, z, y - SLACK, '') > y - CARRIED) continue;
    out.push({ severity: 'warning', code: `${e.kind}.buried`, message: `${e.kind} ${e.id} lies ${deep < 1 ? `${Math.round(deep * 100)} cm` : `${deep.toFixed(1)} m`} under the ground`, targetId: e.id });
  }
  return out;
}
