/**
 * One part of a building at a point (MapMaker: Alt-click with Select, and the Build tool's Erase): the post at a bay
 * corner, the wall or opening on a bay edge, the stair on a bay, or the bay's floor or ceiling. The answer is an
 * EraseTarget, so `eraseCommand` takes out just that part (one undo step).
 */
import type { SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { MapDocument } from '../map/schema.ts';
import { BAY, bayKey, ceilingBays, edgeAt, gridEdgeOf, mapBayAt, mapBayCentre, mapBayCornerAt, mapBayEdgeAt, stairBays, stairwells } from './building.ts';
import { buildingAt, postAt, sideToFrame, type EraseTarget, type MapEdge, type PlacedBuilding } from './buildTool.ts';

/** How near a bay's edge (metres) the point is on its wall; near two edges, on its corner's post. */
export const PART_EDGE_REACH = 0.9;

/** What stands on a bay edge of a level (a building's): 'wall', an opening's style, or null (nothing, or no building). */
export function edgeStyleAt(doc: MapDocument, edge: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): string | null {
  const [dx, dy] = edge.side === 'N' ? [0, 1] : edge.side === 'S' ? [0, -1] : edge.side === 'E' ? [1, 0] : [-1, 0];
  const opposite = { N: 'S', S: 'N', E: 'W', W: 'E' } as const;
  for (const [x, y, s] of [
    [edge.bay[0], edge.bay[1], edge.side],
    [edge.bay[0] + dx, edge.bay[1] + dy, opposite[edge.side]],
  ] as const) {
    const hit = buildingAt(doc, x, y, level, library);
    if (!hit) continue;
    const g = gridEdgeOf(hit.bay[0], hit.bay[1], sideToFrame(hit.b.placement, s));
    const style = edgeAt(hit.storey, new Set(hit.storey.bays), g).style;
    return style === 'none' ? null : style;
  }
  return null;
}

/**
 * The part of a building at a point (metres) on a level. `inner` is what the middle of a bay gives: 'bay' (the Build
 * tool's Erase: the bay, its stair first), or 'floor' / 'ceiling' (Alt-click: the slab the pointer is on; a stair on the
 * bay comes first). `anyEdge`: near a bay edge is that edge whether a wall stands there or not (Erase says why not);
 * else only an edge with a wall or opening on it, the bay's floor or ceiling otherwise.
 */
export function buildingPartAt(
  doc: MapDocument,
  x: number,
  z: number,
  level: number,
  library: SetPieceLibrary = builtInSetPieces(),
  opts: { inner?: 'bay' | 'floor' | 'ceiling'; anyEdge?: boolean } = {},
): EraseTarget {
  const inner = opts.inner ?? 'floor';
  const bay = mapBayAt(x, z);
  const [cx, cz] = mapBayCentre(bay[0], bay[1]);
  const reach = BAY / 2 - PART_EDGE_REACH;
  // Near a bay corner with a post (or a joint's post): the post.
  if (Math.abs(x - cx) > reach && Math.abs(z - cz) > reach) {
    const corner = mapBayCornerAt(x, z);
    if (postAt(doc, corner[0], corner[1], level, library)?.look) return { kind: 'post', corner };
  }
  if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) > reach) {
    const e = mapBayEdgeAt(x, z);
    const edge: MapEdge = { bay: e.bay, side: e.side };
    if (opts.anyEdge || edgeStyleAt(doc, edge, level, library)) return { kind: 'edge', edge };
  }
  if (inner === 'bay') return { kind: 'bay', bay };
  if (stairOn(doc, bay[0], bay[1], level, library)) return { kind: 'stair', bay };
  const hit = buildingAt(doc, bay[0], bay[1], level, library);
  // No floor here (taken out, or a stairwell): the ceiling over it.
  if (hit && inner === 'floor' && !hasFloor(hit, bayKey(hit.bay[0], hit.bay[1]))) {
    if (ceilingBays(hit.storey, new Set(hit.storey.bays), hit.b.def.building.roof !== 'none').has(bayKey(hit.bay[0], hit.bay[1]))) return { kind: 'ceiling', bay };
  }
  return { kind: inner, bay };
}

/** Whether a building's bay (its frame key) has a floor on its storey (not taken out, not a stairwell). */
function hasFloor(hit: { b: PlacedBuilding; storey: { z: number; noFloor?: readonly string[] } }, k: string): boolean {
  if (hit.storey.noFloor?.includes(k)) return false;
  return !stairwells(hit.b.def.building).get(hit.storey.z)?.has(k);
}

/**
 * The slab a ray hit on a building at a point (metres; `y` its height), as a part. One slab stands at each level's
 * height: the floor of the level it is on where that level has a floor on the bay (from below, it is the ceiling of the
 * level under it too), else the ceiling (or roof) of the level under it.
 */
export function slabPartAt(doc: MapDocument, x: number, y: number, z: number, library: SetPieceLibrary = builtInSetPieces()): { target: EraseTarget; level: number } {
  const L = Math.round(y / doc.classicStructure.levelHeight);
  const bay = mapBayAt(x, z);
  const here = buildingAt(doc, bay[0], bay[1], L, library);
  if (here && hasFloor(here, bayKey(here.bay[0], here.bay[1]))) return { target: { kind: 'floor', bay }, level: L };
  if (buildingAt(doc, bay[0], bay[1], L - 1, library)) return { target: { kind: 'ceiling', bay }, level: L - 1 };
  return { target: { kind: 'floor', bay }, level: L };
}

/** Whether a stair of a building stands on a map bay of a level (any bay of its run). */
export function stairOn(doc: MapDocument, bx: number, by: number, level: number, library: SetPieceLibrary = builtInSetPieces()): boolean {
  const hit = buildingAt(doc, bx, by, level, library);
  if (!hit) return false;
  const k = bayKey(hit.bay[0], hit.bay[1]);
  return (hit.storey.stairs ?? []).some((s) => stairBays(s).some(([sx, sy]) => bayKey(sx, sy) === k));
}

const SIDE_WORDS = { N: 'North', E: 'East', S: 'South', W: 'West' } as const;

/** A part's name for MapMaker ("Floor", "North wall", "Stair", …); `style` names an opening ("Window"). */
export function partTargetName(t: EraseTarget, style?: string | null): string {
  switch (t.kind) {
    case 'edge':
      return style && style !== 'wall' ? `${SIDE_WORDS[t.edge.side]} opening (${style.replace(/_/g, ' ')})` : `${SIDE_WORDS[t.edge.side]} wall`;
    case 'stair':
      return 'Stair';
    case 'floor':
      return 'Floor';
    case 'ceiling':
      return 'Ceiling';
    case 'post':
      return 'Post';
    case 'support':
      return 'Support post';
    case 'bay':
      return 'Bay';
  }
}
