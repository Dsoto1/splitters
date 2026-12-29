/**
 * One part of a building at a point (MapMaker: Alt-click with Select, and the Build tool's Erase): the post at a bay
 * corner, the wall or opening on a bay edge, the stair on a bay, or the bay's floor or ceiling. The answer is an
 * EraseTarget, so `eraseCommand` takes out just that part (one undo step).
 */
import type { SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { MapDocument } from '../map/schema.ts';
import { BAY, bayKey, ceilingBays, edgeAt, gridEdgeOf, mapBayAt, mapBayCentre, mapBayCornerAt, mapBayEdgeAt, openingEdge, parseBay, stairBays, stairwells } from './building.ts';
import { buildingAt, buildingsOn, edgeDrawn, eraseCommand, mirroredAt, postAt, sideToFrame, storeyHere, toMap, type EraseTarget, type MapEdge, type PlacedBuilding } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';

/** How near a bay's edge (metres) the point is on its wall; near two edges, on its corner's post. */
export const PART_EDGE_REACH = 0.9;

/** What stands on a bay edge of a level (a building's, a mirrored one's too): 'wall', an opening's style, or null (nothing, or no building). */
export function edgeStyleAt(doc: MapDocument, edge: MapEdge, level: number, library: SetPieceLibrary = builtInSetPieces()): string | null {
  const [dx, dy] = edge.side === 'N' ? [0, 1] : edge.side === 'S' ? [0, -1] : edge.side === 'E' ? [1, 0] : [-1, 0];
  const opposite = { N: 'S', S: 'N', E: 'W', W: 'E' } as const;
  for (const [x, y, s] of [
    [edge.bay[0], edge.bay[1], edge.side],
    [edge.bay[0] + dx, edge.bay[1] + dy, opposite[edge.side]],
  ] as const) {
    const plain = buildingAt(doc, x, y, level, library);
    const hit = plain ?? mirroredAt(doc, [[x, y]], level, library);
    if (!hit) continue;
    // (Two that stand side by side: the one whose wall one sees.)
    const drawn = plain && edgeDrawn(doc, edge, level, library);
    const own = sideToFrame(hit.b.placement, s);
    const g = drawn ? gridEdgeOf(drawn.bay[0], drawn.bay[1], drawn.side) : gridEdgeOf(hit.bay[0], hit.bay[1], own === 'E' || own === 'W' ? opposite[own] : own);
    const st = storeyHere(drawn ?? { b: hit.b, st: hit.storey });
    const bays = new Set(st.bays);
    const style = edgeAt(st, bays, openingEdge(st, bays, g)).style;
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
  // (v75) A deck or a flight of steps on the bay.
  if (hit?.storey.decks?.some((d) => d.bay === bayKey(hit.bay[0], hit.bay[1]))) return { kind: 'deck', bay };
  // No floor here (taken out, or a stairwell): the ceiling over it.
  if (hit && inner === 'floor' && !hasFloor(hit, bayKey(hit.bay[0], hit.bay[1]))) {
    if (ceilingBays(storeyHere({ b: hit.b, st: hit.storey }), new Set(hit.storey.bays), hit.b.def.building.roof !== 'none').has(bayKey(hit.bay[0], hit.bay[1]))) return { kind: 'ceiling', bay };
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
    case 'deck':
      return 'Deck';
    case 'hole':
      return 'Floor hole';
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

/** A part of a building a selection box picked (Ctrl/Cmd+drag with Select): the building, the part, its level. */
export interface BoxedPart {
  placement: string;
  target: EraseTarget;
  level: number;
}

/**
 * Box select over a building (MapMaker, Ctrl/Cmd+drag with Select; owner, 2026-12-14: a second floor's middle taken out,
 * its edge kept, in one go): the floors of the building's bays on `level` whose middle (map metres) `inside` keeps, each
 * a part for Delete. A bay with no floor (taken out, a stairwell) or a stair on it is left out. `all`: every bay of the
 * building on that level is in the box (the box then picks the building whole, as before). Null: the building has no
 * storey on that level (or is a mirrored copy, which the Build tool leaves alone).
 */
export function floorsInBox(
  doc: MapDocument,
  placementId: string,
  level: number,
  inside: (x: number, z: number) => boolean,
  library: SetPieceLibrary = builtInSetPieces(),
): { parts: BoxedPart[]; all: boolean } | null {
  const b = buildingsOn(doc, library).find((x) => x.placement.id === placementId);
  if (!b || b.placement.mirror) return null;
  const st = b.def.building.storeys.find((s) => s.z === level - b.placement.z);
  if (!st?.bays.length) return null;
  const stairs = new Set((st.stairs ?? []).flatMap((s) => stairBays(s).map(([x, y]) => bayKey(x, y))));
  const parts: BoxedPart[] = [];
  let all = true;
  for (const k of st.bays) {
    const [mx, my] = toMap(b.placement, ...parseBay(k));
    if (!inside(...mapBayCentre(mx, my))) {
      all = false;
      continue;
    }
    if (stairs.has(k) || !hasFloor({ b, storey: st }, k)) continue;
    parts.push({ placement: b.placement.id, target: { kind: 'floor', bay: [mx, my] }, level });
  }
  return { parts, all };
}

/**
 * Delete with several parts picked (a selection box over buildings): each taken out through eraseCommand, worked out on
 * the map as the ones before leave it, all as one undo step. A part Delete can't take out is left, with its reason;
 * an error only when none could go. `opening`: a floor taken out takes the ceiling under it too where there is one (the
 * level below's room would otherwise get its own ceiling there, at the same height, and nothing would look gone), so
 * the slab opens (a box's floors: owner, 2026-12-14, a second floor's middle out, its edge kept).
 */
export function erasePartsCommand(
  doc: MapDocument,
  parts: readonly Pick<BoxedPart, 'target' | 'level'>[],
  library: SetPieceLibrary = builtInSetPieces(),
  opts: { opening?: boolean } = {},
): { command: EditCommand; done: number; refused: { part: Pick<BoxedPart, 'target' | 'level'>; error: string }[] } | { error: string } {
  const commands: EditCommand[] = [];
  const refused: { part: Pick<BoxedPart, 'target' | 'level'>; error: string }[] = [];
  let now = doc;
  let done = 0;
  for (const part of parts) {
    const r = eraseCommand(now, part.target, part.level, library);
    if ('error' in r) {
      refused.push({ part, error: r.error });
      continue;
    }
    commands.push(r.command);
    now = applyCommand(now, r.command);
    done++;
    if (!opts.opening || part.target.kind !== 'floor') continue;
    // (Where the level below has no ceiling here, or one that can't go, the floor alone.)
    const under = eraseCommand(now, { kind: 'ceiling', bay: part.target.bay }, part.level - 1, library);
    if ('error' in under) continue;
    commands.push(under.command);
    now = applyCommand(now, under.command);
  }
  if (!commands.length) return { error: refused[0]?.error ?? 'Nothing to delete' };
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, done, refused };
}
