/**
 * "Only this copy" (map format v80; docs/MAPMAKER_BLOCKS.md 1.2): a change to one linked copy of a structure that leaves the
 * others as they are. The copy holds what it has otherwise (`overrides.edges`, `paint`, `hide`, `roles`, `pack`:
 * ownChanges.ts); the structure doesn't change. One copy may have walls and openings of its own on the bays it has, paint
 * and left-out parts, a style and Materials. Its shape (bays, storeys, stairs, roof, plinth) is the structure's, and so
 * are its doors (their numbers in play must be nobody else's): Make unique is for those.
 *
 * Commands, one undo step each, no DOM: the same for MapMaker and for a step list (`"only": true`).
 */
import { piecesFor, placementPack, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { MAX_HELD_ADDRESSES, MAX_OWN_EDGES, type BuildingData, type MapDocument, type SetPieceDefinition, type SetPiecePlacement, type SetPieceRole } from '../map/schema.ts';
import { canonicalJson } from '../map/identity.ts';
import { OPPOSITE, bayKey, canonicalEdgeKey, definitionWith, derivationOf, edgeAt, edgeChoice, gridEdgeBays, gridEdgeKey, gridEdgeOf, isBuilding, nextAlong, openingEdge, parseEdgeKey, type GridEdge } from './building.ts';
import { edgeKind, pieceAsItStands } from './buildingJoins.ts';
import { buildingAt, cloneBuilding, cornerToFrame, dressBuildingCommand, edgeBetween, edgeDrawn, eraseCommand, heldByAddress, mirroredWords, ownLookOff, sideToFrame, sideToMap, storeyFor, storeyHere, structureCopies, tidiedBuilding, toMap, writeBuilding, type BuildingDress, type EraseTarget, type MapEdge, type Result } from './buildTool.ts';
import { SIDE_DIRS } from '../map/catalog.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { edgesApart, holding, isAddress, ownBuilding, ownEdgesLost, pieceWith, placesChanged, putEdge, withoutSame, type OwnEdges } from './ownChanges.ts';
import { buildingId, isOne, parted } from './parting.ts';

/** "all 4 copies"; of two, "both copies". */
export const allCopies = (n: number): string => (n === 2 ? 'both copies' : `all ${n} copies`);
const sentence = (words: string): string => `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
/** Why one copy alone can't take a change (`copies`: how many there are). */
export const shapeWords = (copies: number): string => `This changes its shape: change ${allCopies(copies)}, or Make unique`;
export const DOOR_WORDS = 'One copy can’t have a door of its own: Make unique first (an opening without a door, or a wall, it can have)';
const HAS_IT: { error: string; note: true } = { error: 'This copy has it that way already', note: true };
/** Whether a refusal says that one copy alone can't have it, but all of them can, and so can a copy made unique (it names that way out). */
export const needsAll = (refusal: string): boolean => refusal.includes('Make unique');

/** The structure's stand-in while one copy is edited by itself. */
const ALONE = 'local.only_this_copy';

interface Copy {
  p: SetPiecePlacement;
  def: SetPieceDefinition & { building: BuildingData };
  pieces: ReadonlyMap<string, SetPieceDefinition>;
  copies: number;
}
function copyOf(doc: MapDocument, id: string, library: SetPieceLibrary): Copy | { error: string } {
  const pieces = piecesFor(doc, library);
  const p = doc.setPieces?.find((q) => q.id === id);
  const def = p && pieces.get(p.piece);
  if (!p || !isBuilding(def)) return { error: 'Only a copy of a building can have changes of its own' };
  return { p, def, pieces, copies: structureCopies(doc, def.id).length };
}

/** A building's choices without what one copy may have otherwise: its walls and openings. */
const shapeOf = (b: BuildingData): string => {
  const t = tidiedBuilding(b);
  return canonicalJson({ ...t, storeys: t.storeys.map(({ edges: _e, ...st }) => st) });
};

/** Sides of a building on a level of the map. */
export interface LevelEdges {
  edges: readonly MapEdge[];
  level: number;
}

/**
 * The openings one sees in `p`'s walls on these sides that are the building's beside it (two that touch have one wall there:
 * buildTool.ts edgeDrawn), put in `p`'s own choices: an edit of that wall is made on what stands there. Their places.
 */
function takeSeen(doc: MapDocument, p: SetPiecePlacement, building: BuildingData, at: LevelEdges, library: SetPieceLibrary): { z: number; key: string }[] {
  const out: { z: number; key: string }[] = [];
  for (const edge of at.edges) {
    const hit = edgeDrawn(doc, edge, at.level, library);
    const st = building.storeys.find((s) => s.z === at.level - p.z);
    if (!hit || !st || hit.b.placement.id === p.id) continue;
    const theirs = storeyHere(hit);
    const bays = new Set(theirs.bays);
    let g = gridEdgeOf(hit.bay[0], hit.bay[1], hit.side);
    if (edgeKind(theirs, g) !== 'opening') continue;
    g = openingEdge(theirs, bays, g);
    const { style, corner } = edgeAt(theirs, bays, g);
    if (style === 'none' || style === 'wall') continue;
    // (One on a bay corner is anchored on the side of the two that comes first, in `p`'s own frame.)
    let e = edgeBetween(hit.b.placement, p, g);
    const half = corner ? edgeBetween(hit.b.placement, p, nextAlong(g)) : null;
    if (half && gridEdgeKey(nextAlong(e)) !== gridEdgeKey(half)) e = half;
    const mine = new Set(st.bays);
    const key = canonicalEdgeKey(mine, e);
    if (!key || (half && !canonicalEdgeKey(mine, nextAlong(e)))) continue;
    const edges = { ...(st.edges ?? {}) };
    putEdge(edges, mine, e, edgeChoice(style, corner));
    st.edges = edges;
    out.push({ z: st.z, key });
  }
  return out;
}

/**
 * A Build tool command on the walls and openings of one copy (openingCommand, wallCommand, eraseCommand on an edge, a
 * repeat along its wall), for that copy alone: `edit` gets the map with nothing built on it but this copy, standing by
 * itself, and what it changes is held by the copy. A wall it shares with the building beside it is one wall to the map
 * maker (`at`: the sides the edit is about), so the neighbour's side is made to go with it. Refused where the edit changes
 * anything a copy can't have of its own. On the only copy of a structure it is the plain edit.
 */
export function onlyThisCopy(doc: MapDocument, id: string, edit: (map: MapDocument) => { command: EditCommand } | { error: string }, library: SetPieceLibrary = builtInSetPieces(), at?: LevelEdges): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => onlyThisCopy(one, buildingId(doc, id, library), edit, library, at));
  const c = copyOf(doc, id, library);
  if ('error' in c) return c;
  const { p, def, pieces, copies } = c;
  if (copies < 2) {
    const r = edit(doc);
    return 'error' in r ? r : { command: r.command, placement: id };
  }
  if (p.mirror) return { error: mirroredWords(doc, def.displayName) };
  const held = heldByAddress(doc, pieces, p);
  const own = ownBuilding(def.building, held);
  const mine = at ? cloneBuilding(own) : own;
  const seen = at ? takeSeen(doc, p, mine, at, library) : [];
  const { overrides: _o, ...bare } = p;
  void _o;
  const alone = seen.length ? definitionWith(def, mine) : pieceWith(def, held);
  const map: MapDocument = { ...doc, setPieceDefs: [...(doc.setPieceDefs ?? []), { ...alone, id: ALONE }], setPieces: [{ ...bare, piece: ALONE }] };
  const r = edit(map);
  if ('error' in r) return r;
  const after = applyCommand(map, r.command);
  const made = after.setPieceDefs?.find((d) => d.id === ALONE)?.building;
  const now = made && (seen.length ? cloneBuilding(made) : made);
  const [q, ...more] = after.setPieces ?? [];
  if (!now || q?.id !== id || more.length || after.entities !== doc.entities || after.logic !== doc.logic || after.classicStructure !== doc.classicStructure || after.terrain !== doc.terrain) return { error: shapeWords(copies) };
  if (canonicalJson({ ...q, piece: '' }) !== canonicalJson({ ...bare, piece: '' }) || shapeOf(now) !== shapeOf(mine)) return { error: shapeWords(copies) };
  const changed = placesChanged(mine, now).edges;
  // (What one sees of the neighbour's and the edit left as it is stays the neighbour's.)
  for (const { z, key } of seen) {
    if (changed.get(z)?.has(key)) continue;
    const [st, was] = [now, own].map((b) => b.storeys.find((s) => s.z === z)!);
    const edges = { ...(st!.edges ?? {}) };
    delete edges[key];
    if (was!.edges?.[key] !== undefined) edges[key] = was!.edges[key]!;
    st!.edges = edges;
  }
  const { edges, door } = edgesApart(tidiedBuilding(def.building), now);
  if (door) return { error: DOOR_WORDS };
  // (A change whose wall is gone stays, as it was.)
  for (const { z, key } of ownEdgesLost(def.building, held)) edges[z] = { ...edges[z], [key]: held.overrides!.edges![z]![key]! };
  if (Object.values(edges).reduce((n, own) => n + Object.keys(own).length, 0) > MAX_OWN_EDGES) return { error: `One copy holds at most ${MAX_OWN_EDGES} walls and openings of its own: Make unique` };
  const next = holding(held, { edges });
  const steps: EditCommand[] = next === p ? [] : [{ kind: 'updateSetPieces', before: [p], after: [next] }];
  steps.push(...besideToo(steps.length ? applyCommand(doc, steps[0]!) : doc, next, def, changed, library));
  // (Nothing to do, no refusal: buildTool.ts isBuildNote.)
  if (!steps.length) return HAS_IT;
  return { command: steps.length === 1 ? steps[0]! : { kind: 'batch', commands: steps }, placement: id };
}

/**
 * Erase for one linked copy alone: a wall or an opening as the Build tool takes it out (onlyThisCopy), a post left out of
 * this copy by its address. A floor, a ceiling, a stair or a deck is the structure's shape. On the only copy of a structure
 * it is the plain Erase.
 */
export function eraseOnCopy(doc: MapDocument, id: string, target: EraseTarget, level: number, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => eraseOnCopy(one, buildingId(doc, id, library), target, level, library));
  if (target.kind === 'edge') return onlyThisCopy(doc, id, (map) => eraseCommand(map, target, level, library), library, { edges: [target.edge], level });
  const c = copyOf(doc, id, library);
  if ('error' in c) return c;
  if (c.copies < 2) return eraseCommand(doc, target, level, library);
  if (target.kind !== 'post') return { error: shapeWords(c.copies) };
  const site = `${level - c.p.z}:post:${bayKey(...cornerToFrame(c.p, target.corner[0], target.corner[1]))}`;
  const at = derivationOf(pieceWith(c.def, c.p))!.addresses.flat().filter((a) => a === site || a.startsWith(`${site}#`));
  return at.length ? dressCopyCommand(doc, id, { hide: [{ at, hidden: true }] }, library) : { error: 'This copy has no post here' };
}

/**
 * The buildings beside `p` made to go with its walls on these sides (its storey → bay sides): two that touch draw one wall
 * between them, the one with an opening, else the first placed, and a side left open leaves it to the other
 * (buildingJoins.ts). So where `p` has a wall or an opening now, the neighbour has no opening; where it is open now, the
 * neighbour is open too. On a linked copy that is a change of its own, on a building by itself the building's.
 */
function besideToo(doc: MapDocument, p: SetPiecePlacement, def: Copy['def'], sides: ReadonlyMap<number, ReadonlySet<string>>, library: SetPieceLibrary): EditCommand[] {
  const out: EditCommand[] = [];
  let cur = doc;
  for (const [z, keys] of sides) {
    const st = ownBuilding(def.building, p).storeys.find((s) => s.z === z);
    if (!st) continue;
    for (const key of keys) {
      const e = parseEdgeKey(key);
      const side = gridEdgeBays(e).find(([x, y]) => st.bays.includes(bayKey(x, y)))!;
      const [bay, dir] = [toMap(p, side[0], side[1]), sideToMap(p, side[2])];
      const to = edgeKind(st, e) === 'none' ? ('open' as const) : ('wall' as const);
      const r = setBeside(cur, { bay: [bay[0] + SIDE_DIRS[dir][0], bay[1] + SIDE_DIRS[dir][1]], side: OPPOSITE[dir] }, p.z + z, to, p.id, library);
      if (!r) continue;
      out.push(r);
      cur = applyCommand(cur, r);
    }
  }
  return out;
}

/** The side `e` of a building's bay (not `but`'s) made plain wall where it has an opening, or left open; null where none stands there, or it goes already. */
function setBeside(doc: MapDocument, e: MapEdge, level: number, to: 'wall' | 'open', but: string, library: SetPieceLibrary): EditCommand | null {
  const hit = buildingAt(doc, e.bay[0], e.bay[1], level, library);
  if (!hit || hit.b.placement.id === but) return null;
  const st = storeyHere({ b: hit.b, st: hit.storey });
  const g = gridEdgeOf(hit.bay[0], hit.bay[1], sideToFrame(hit.b.placement, e.side));
  const kind = edgeKind(st, g);
  if (kind === 'none' || (to === 'wall' && kind === 'wall')) return null;
  // (The far half of an opening on a bay corner: that opening goes.)
  const bays = new Set(st.bays);
  const anchor: GridEdge = kind === 'opening' ? openingEdge(st, bays, g) : g;
  const put = (building: BuildingData): BuildingData => {
    const s = storeyFor(building, st.z);
    const edges = { ...(s.edges ?? {}) };
    if (kind === 'opening') putEdge(edges, bays, anchor, 'wall');
    putEdge(edges, bays, g, to);
    s.edges = edges;
    return building;
  };
  const { placement: n, def } = hit.b;
  if (structureCopies(doc, def.id).length < 2) {
    const r = writeBuilding(doc, hit.b, put(cloneBuilding(def.building)), library);
    return 'error' in r ? null : r.command;
  }
  const pieces = piecesFor(doc, library);
  const held = heldByAddress(doc, pieces, n);
  const { edges } = edgesApart(tidiedBuilding(def.building), tidiedBuilding(put(cloneBuilding(ownBuilding(def.building, held)))));
  for (const { z, key } of ownEdgesLost(def.building, held)) edges[z] = { ...edges[z], [key]: held.overrides!.edges![z]![key]! };
  return { kind: 'updateSetPieces', before: [n], after: [holding(held, { edges })] };
}

/**
 * The buildings beside a copy that has gone from the map with its parts left standing (Explode; `was`: the map with it,
 * `sides`: the walls it drew for them too). Each leaves that side open now, or it would draw its own wall beside the one
 * that stands there. What only an open side has (a parapet on the roof over it, steps down from a plinth) is left out
 * as well: each building stays exactly as it was.
 */
export function leftStanding(was: MapDocument, doc: MapDocument, sides: readonly { neighbour: string; z: number; edge: GridEdge }[], library: SetPieceLibrary = builtInSetPieces()): EditCommand[] {
  const out: EditCommand[] = [];
  let cur = doc;
  const take = (r: EditCommand | null) => {
    if (!r) return;
    out.push(r);
    cur = applyCommand(cur, r);
  };
  for (const { neighbour, z, edge } of sides) {
    const n = cur.setPieces?.find((q) => q.id === neighbour);
    const st = n && piecesFor(cur, library).get(n.piece)?.building?.storeys.find((s) => s.z === z);
    const side = st && gridEdgeBays(edge).find(([x, y]) => st.bays.includes(bayKey(x, y)));
    if (n && side) take(setBeside(cur, { bay: toMap(n, side[0], side[1]), side: sideToMap(n, side[2]) }, n.z + z, 'open', '', library));
  }
  const spot = (q: SetPieceDefinition['parts'][number]): string => JSON.stringify([q.kind, 'position' in q ? q.position : null, 'size' in q ? q.size : null]);
  const standing = (d: MapDocument, id: string) => pieceAsItStands(d, piecesFor(d, library), d.setPieces!.find((q) => q.id === id)!)!;
  for (const id of new Set(sides.map((s) => s.neighbour))) {
    const [before, now] = [new Set(standing(was, id).parts.map(spot)), standing(cur, id)];
    const at = derivationOf(now)?.addresses.filter((_, i) => !before.has(spot(now.parts[i]!))) ?? [];
    if (!at.length) continue;
    const r = dressCopyCommand(cur, id, { hide: at.map((a) => ({ at: a, hidden: true })) }, library);
    if (!('error' in r)) take(r.command);
  }
  return out;
}

/**
 * dressBuildingCommand for one linked copy alone: its style (on all its storeys), Materials, paint and left-out parts,
 * held by the copy over the structure's. What comes to the same as the structure has is no change of its own. `style`
 * null is the map theme's. On the only copy of a structure it is the plain command.
 */
export function dressCopyCommand(doc: MapDocument, id: string, change: BuildingDress, library: SetPieceLibrary = builtInSetPieces()): Result {
  if (!isOne(doc)) return parted(doc, library, (one) => dressCopyCommand(one, buildingId(doc, id, library), change, library));
  const c = copyOf(doc, id, library);
  if ('error' in c) return c;
  const { p, def, pieces, copies } = c;
  if (copies < 2) return dressBuildingCommand(doc, id, change, library);
  if (change.storeys) return { error: `One copy wears one style on all its storeys: change that storey for ${allCopies(copies)}, or Make unique` };
  const b = def.building;
  let next = heldByAddress(doc, pieces, p);
  if (change.style !== undefined) {
    const style = change.style ?? (b.style ? placementPack({}, doc.classicStructure.theme, withMapLooks(doc, library))?.id : '');
    if (style === undefined) return { error: 'The map’s theme has no style of its own to give one copy: Make unique' };
    next = ownLookOff(next, true, []);
    // (A copy's style covers a storey's own.)
    if (style && (style !== b.style || b.storeys.some((s) => s.style))) next = { ...next, pack: style };
  }
  if (change.roles) {
    const roles: Record<string, unknown> = { ...(next.overrides?.roles ?? {}) };
    const style = placementPack(next, doc.classicStructure.theme, withMapLooks(doc, library), def)?.roles;
    for (const [role, v] of Object.entries(change.roles) as [SetPieceRole, unknown][]) {
      const theirs = b.roles?.[role];
      // (Back to the style's where all copies have a Material of the structure's: the copy holds what its style gives.)
      const value = v ?? (theirs === undefined ? null : (style?.[role] ?? def.roles?.[role] ?? null));
      if (value === null && theirs !== undefined) return { error: `${sentence(allCopies(copies))} have a Material there, and this copy’s style gives none: change it for all of them, or Make unique` };
      if (value === null || canonicalJson(value) === canonicalJson(theirs ?? null)) delete roles[role];
      else roles[role] = value;
    }
    const { roles: _r, ...rest } = next.overrides ?? {};
    void _r;
    const { overrides: _o, ...bare } = next;
    void _o;
    const overrides = { ...rest, ...(Object.keys(roles).length ? { roles } : {}) } as NonNullable<SetPiecePlacement['overrides']>;
    next = Object.keys(overrides).length ? { ...bare, overrides } : bare;
  }
  const paint = { ...(next.overrides?.paint ?? {}) };
  for (const { at, style } of change.paint ?? []) {
    for (const a of at) {
      if (style) paint[a] = { material: style.material, tint: style.tint ?? null };
      else delete paint[a];
    }
  }
  const hide = new Set(next.overrides?.hide ?? []);
  for (const { at, hidden } of change.hide ?? []) {
    if (!hidden && at.some((a) => b.hide?.includes(a) && !hide.has(a))) return { error: `${sentence(allCopies(copies))} leave this part out: put it back for all of them, or Make unique` };
    for (const a of at) (hidden ? hide.add(a) : hide.delete(a));
  }
  if (hide.size > MAX_HELD_ADDRESSES || Object.keys(paint).length > MAX_HELD_ADDRESSES) return { error: 'One copy can’t hold more paint and left-out parts of its own: Make unique' };
  next = withoutSame(holding(next, { paint, hide: [...hide] }), b);
  if (canonicalJson(next) === canonicalJson(p)) return { error: 'It is dressed that way already' };
  return { command: { kind: 'updateSetPieces', before: [p], after: [next] }, placement: id };
}

/** Whether a copy holds a change of its own by a part's address or on a wall (for what lists them). */
export const ownKeys = (p: Pick<SetPiecePlacement, 'overrides'>): { edges: OwnEdges; paint: string[]; hide: string[] } => ({
  edges: p.overrides?.edges ?? {},
  paint: Object.keys(p.overrides?.paint ?? {}).filter(isAddress),
  hide: (p.overrides?.hide ?? []).filter(isAddress),
});
