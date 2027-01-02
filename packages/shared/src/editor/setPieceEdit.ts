/**
 * MapMaker's set-piece edits (docs/SET_PIECES_PLAN.md, "MapMaker"), pure and undoable like the rest of
 * editor/operations.ts: place a piece as one, move, turn, mirror, re-theme and delete it, explode it into its parts
 * (ordinary, editable tiles and entities, one undo step), and save a selection as a new piece. The generic
 * move/turn/duplicate/delete commands take set pieces in a Selection too (`Selection.setPieces`).
 */
import { SIDE_DIRS, coreCatalog, type Side, type TileCatalog } from '../map/catalog.ts';
import { boxQuat, isTilted, quatRotate, rotateSide, rotateXZ, yawXZ, type WorldBox } from '../map/geometry.ts';
import { SetPieceDefinition, type MapDocument, type MapEntity, type Rotation, type SetPieceMaterialRole, type SetPiecePart, type SetPiecePlacement, type SurfaceStyle, type TilePlacement, type WallFace } from '../map/schema.ts';
import { checkSetPieceDefinition } from '../map/setPieceCheck.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { TILE_ALIASES, placementsForTiles } from '../map/setPieceAliases.ts';
import { DOORS_OPEN, ROLE_THEME_SLOT, SET_PIECE_GRID, piecesFor, placementPack, setPieceMirrorProblem, setPieceParts, setPiecePorts, tileMirrorAxis, withMapLooks, placedWallFaces, setPieceDoorId, setPiecePartId, trimLost, withStorableFront, type SetPieceLibrary, type SetPieceRolePack } from '../map/setPieces.ts';
import { parseGridEdgeKey } from './building.ts';
import { edgesLeftToNeighbours, pieceAsItStands } from './buildingJoins.ts';
import { applyCommand, newId, type EditCommand } from './commands.ts';
import { leftStanding } from './ownCopy.ts';
import { checkLayout, unusedDefsCommand, unusedLooksCommand, type PlacementCheck, type Selection } from './operations.ts';
import { asOne, buildingId, isOne, parted, sectionsWith } from './parting.ts';

/** Whether set pieces fit where they would go (their footprints against tiles, other set pieces and the build limit). */
export function checkSetPiecePlacement(doc: MapDocument, placements: readonly SetPiecePlacement[], ignoreIds: readonly string[] = [], catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): PlacementCheck {
  return checkLayout(doc, { setPieces: placements }, ignoreIds, catalog, library);
}

/** A prop group (propGroups.ts) is no set piece, though it is kept as one is. */
const asThings = (def: Pick<SetPieceDefinition, 'displayName'>) => `${def.displayName} is a prop group: its things go on the map themselves, not as a set piece`;

/** Place a set piece as one: anchored at cell (x, y) on level z, turned, mirrored, themed by a role pack (or the map's theme). */
export function placeSetPieceCommand(
  doc: MapDocument,
  piece: string,
  x: number,
  y: number,
  z: number,
  rotation: Rotation = 0,
  opts: { mirror?: boolean; pack?: string; overrides?: SetPiecePlacement['overrides']; catalog?: TileCatalog; library?: SetPieceLibrary } = {},
): { command: EditCommand; placement: SetPiecePlacement } | { error: string } {
  if (!isOne(doc)) return parted(doc, opts.library ?? builtInSetPieces(), (one) => placeSetPieceCommand(one, piece, x, y, z, rotation, opts));
  const def = piecesFor(doc, opts.library ?? builtInSetPieces()).get(piece);
  if (def?.family === 'groups') return { error: asThings(def) };
  // (A new copy's doors are opened by hand, unless whoever places it says how: owner, 2026-12-30.)
  const byHand = !opts.overrides?.options?.[DOORS_OPEN] && def?.options?.some((o) => o.name === DOORS_OPEN);
  const overrides = byHand ? { ...opts.overrides, options: { ...opts.overrides?.options, [DOORS_OPEN]: 'hand' } } : opts.overrides;
  const placement: SetPiecePlacement = { id: newId('setpiece'), piece, x, y, z, rotation, mirror: !!opts.mirror, ...(opts.pack ? { pack: opts.pack } : {}), ...(overrides ? { overrides } : {}) };
  const check = checkSetPiecePlacement(doc, [placement], [], opts.catalog, opts.library);
  if (!check.ok) return { error: check.reason };
  return { command: { kind: 'addSetPieces', setPieces: [placement] }, placement };
}

/** Change one placement (its anchor, turn, mirror, pack or overrides) if it still fits. */
export function updateSetPieceCommand(doc: MapDocument, before: SetPiecePlacement, after: SetPiecePlacement, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  // (A building in sections, as the editor has it: one placement.)
  if (!isOne(doc) && asOne(doc, library).setPieces?.includes(before)) return parted(doc, library, (one) => updateSetPieceCommand(one, before, after, catalog, library));
  const check = checkSetPiecePlacement(doc, [after], [before.id], catalog, library);
  if (!check.ok) return { error: check.reason };
  return { kind: 'updateSetPieces', before: [before], after: [after] };
}

/**
 * A placement with one option chosen (the set piece inspector's Options): the first choice is the default, left unset
 * as on every placement made before the option. The same placement when nothing changes.
 */
export function placementWithOption(p: SetPiecePlacement, def: Pick<SetPieceDefinition, 'options'>, name: string, value: string): SetPiecePlacement {
  const o = def.options?.find((x) => x.name === name);
  if (!o) throw new Error(`the piece has no option ${name}`);
  if (!o.choices.some((c) => c.value === value)) throw new Error(`${o.label} has no choice ${value}`);
  const options: Record<string, string> = { ...(p.overrides?.options ?? {}) };
  if (value === o.choices[0]!.value) delete options[name];
  else options[name] = value;
  if (JSON.stringify(options) === JSON.stringify(p.overrides?.options ?? {})) return p;
  const overrides: NonNullable<SetPiecePlacement['overrides']> = { ...(p.overrides ?? {}) };
  if (Object.keys(options).length) overrides.options = options;
  else delete overrides.options;
  const { overrides: _old, ...rest } = p;
  void _old;
  return Object.keys(overrides).length ? { ...rest, overrides } : rest;
}

/** The parts a copy leaves out in the order they are stored: by number, then (v80, a building's) by address. */
export const sortedHide = (hide: Iterable<number | string>): (number | string)[] =>
  [...new Set(hide)].sort((a, b) => (typeof a === 'number' ? (typeof b === 'number' ? a - b : -1) : typeof b === 'number' ? 1 : a < b ? -1 : a > b ? 1 : 0));

/** A placement with part `i` shown or left out (the set piece inspector's Parts ticks: this piece only). */
export function placementWithPart(p: SetPiecePlacement, i: number, shown: boolean): SetPiecePlacement {
  const hide = new Set(p.overrides?.hide ?? []);
  if (shown) hide.delete(i);
  else hide.add(i);
  const overrides: NonNullable<SetPiecePlacement['overrides']> = { ...(p.overrides ?? {}), hide: sortedHide(hide) };
  if (!overrides.hide!.length) delete overrides.hide;
  const { overrides: _old, ...rest } = p;
  void _old;
  return Object.keys(overrides).length ? { ...rest, overrides } : rest;
}

const placementOf = (doc: MapDocument, id: string): SetPiecePlacement | undefined => doc.setPieces?.find((p) => p.id === id);

/** Move a placement by whole cells and levels. */
export function moveSetPieceCommand(doc: MapDocument, id: string, dx: number, dy: number, dz: number, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => moveSetPieceCommand(one, buildingId(doc, id, library), dx, dy, dz, catalog, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no set piece ${id}` };
  return updateSetPieceCommand(doc, p, { ...p, x: p.x + dx, y: p.y + dy, z: p.z + dz }, catalog, library);
}

/** Turn a placement clockwise by quarter turns about its anchor cell (R in MapMaker, as for a tile). */
export function rotateSetPieceCommand(doc: MapDocument, id: string, quarters = 1, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => rotateSetPieceCommand(one, buildingId(doc, id, library), quarters, catalog, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no set piece ${id}` };
  return updateSetPieceCommand(doc, p, { ...p, rotation: ((((p.rotation + quarters) % 4) + 4) % 4) as Rotation }, catalog, library);
}

/** Mirror a placement (east and west swapped, in place over the same footprint), or unmirror it (M in MapMaker). */
export function mirrorSetPieceCommand(doc: MapDocument, id: string, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => mirrorSetPieceCommand(one, buildingId(doc, id, library), catalog, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no set piece ${id}` };
  return updateSetPieceCommand(doc, p, { ...p, mirror: !p.mirror }, catalog, library);
}

/** Delete placements (and the map's own definitions and looks nothing uses any more). */
export function deleteSetPieceCommand(doc: MapDocument, ids: readonly string[]): EditCommand {
  const set = new Set(ids.flatMap((id) => sectionsWith(doc, id)));
  const remove: EditCommand = { kind: 'removeSetPieces', setPieces: (doc.setPieces ?? []).filter((p) => set.has(p.id)) };
  const tidy = [unusedDefsCommand(doc, set), unusedLooksCommand(doc, set)].filter((c): c is EditCommand => !!c);
  return tidy.length ? { kind: 'batch', commands: [remove, ...tidy] } : remove;
}


/**
 * "Explode to tiles": the placement replaced by its parts as ordinary, editable tiles and entities, keeping their ids
 * (map/setPieces.ts setPieceParts, so logic that named a part still finds it): the parts it draws where it stands, so without a
 * wall it leaves to the building beside it. A wall it drew for the building beside it as well stands on among its parts:
 * that building leaves the side open now (v80), or it would draw its own wall there too. One undo step puts it all back.
 */
export function explodeSetPieceCommand(doc: MapDocument, id: string, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; selection: Selection; note?: string } | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => explodeSetPieceCommand(one, buildingId(doc, id, library), catalog, library));
  const p = placementOf(doc, id);
  if (!p) return { error: `no set piece ${id}` };
  const pieces = piecesFor(doc, library);
  const def = pieceAsItStands(doc, pieces, p);
  if (!def) return { error: `unknown set piece ${p.piece}` };
  const { placement, note: front } = withStorableFront(p, def);
  const looks = withMapLooks(doc, library);
  const note = [front, trimLost(p, def, doc.classicStructure.theme, looks)].filter(Boolean).join('. ');
  const { tiles, entities } = setPieceParts(placement, def, doc.classicStructure.theme, looks, catalog);
  const taken = new Set([...doc.classicStructure.tiles.map((t) => t.id), ...doc.entities.map((e) => e.id)]);
  const clash = [...tiles, ...entities].find((x) => taken.has(x.id));
  if (clash) return { error: `can't explode ${def.displayName}: the map already has a piece called ${clash.id}` };
  const commands: EditCommand[] = [{ kind: 'removeSetPieces', setPieces: [p] }, { kind: 'addTiles', tiles }, { kind: 'addEntities', entities }, ...[unusedDefsCommand(doc, new Set([p.id])), unusedLooksCommand(doc, new Set([p.id]))].filter((c): c is EditCommand => !!c)];
  if (def.building) {
    const [with_, without] = [doc.setPieces!, doc.setPieces!.filter((q) => q !== p)].map((all) => edgesLeftToNeighbours(all, pieces));
    const sides = [...with_!].flatMap(([neighbour, storeys]) => (neighbour === id ? [] : [...storeys].flatMap(([z, keys]) => [...keys].filter((k) => !without!.get(neighbour)?.get(z)?.has(k)).map((k) => ({ neighbour, z, edge: parseGridEdgeKey(k) })))));
    if (sides.length) commands.push(...leftStanding(doc, applyCommand(doc, { kind: 'batch', commands }), sides, library));
  }
  return { command: { kind: 'batch', commands }, selection: { tiles: tiles.map((t) => t.id), entities: entities.map((e) => e.id) }, ...(note ? { note } : {}) };
}

/**
 * "Replace all": every placement of tile `tile` becomes a placement of set piece `piece` at the same cell, level and
 * turn (the alias table's piece for a retired tile when `piece` is left out), as one undo step. The piece must cover
 * the tile's cells and levels; each one is checked where it goes, against everything else that stays.
 */
export function replaceTilesWithSetPieceCommand(doc: MapDocument, tile: string, piece?: string, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): { command: EditCommand; placements: SetPiecePlacement[] } | { error: string } {
  const to = piece ?? TILE_ALIASES.get(tile);
  if (!to) return { error: `${tile} has no set piece to replace it` };
  const def = piecesFor(doc, library).get(to);
  if (!def) return { error: `unknown set piece ${to}` };
  const old = doc.classicStructure.tiles.filter((t) => t.tile === tile);
  if (!old.length) return { error: `the map places no ${catalog.get(tile)?.displayName ?? tile}` };
  const placements = placementsForTiles(doc, old, to);
  const check = checkSetPiecePlacement(doc, placements, old.map((t) => t.id), catalog, library);
  if (!check.ok) return { error: check.reason };
  return { command: { kind: 'batch', commands: [{ kind: 'removeTiles', tiles: old }, { kind: 'addSetPieces', setPieces: placements }] }, placements };
}

/** Put a set piece of the map's own (one saved from a selection) into the map, so placements of it play anywhere. */
export function addSetPieceDefCommand(doc: MapDocument, def: SetPieceDefinition): EditCommand | { error: string } {
  if (!def.id.startsWith('local.')) return { error: `a map's own set piece is named local.<name> (not ${def.id})` };
  if (def.family === 'groups') return { error: asThings(def) };
  const before = doc.setPieceDefs ?? null;
  const rest = (before ?? []).filter((d) => d.id !== def.id);
  return { kind: 'setSetPieceDefs', before, after: [...rest, def] };
}

// ---------------------------------------------------------------- save selection as set piece

/** The kinds of entity a set piece can hold. */
const PART_KINDS = new Set(['block', 'prop', 'door', 'ladder', 'light']);
/** Edge styles that make a way through (a port), not a wall. */
const OPENING_EDGES = new Set(['auto', 'open', 'door', 'wide', 'arch', 'arch_segmental', 'broken', 'shutter']);
const DOORISH_EDGES = new Set(['auto', 'door', 'shutter']);
const round6 = (v: number) => Math.round(v * 1e6) / 1e6 + 0;

/** A name as an id: lower case letters, digits and _ (at most 40). */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'piece';

/** The role pack whose materials, facades, door styles and glass the selection uses most (ties: the map theme's). */
function bestPack(library: SetPieceLibrary, theme: string, tiles: readonly TilePlacement[], entities: readonly MapEntity[]): SetPieceRolePack | null {
  const themed = placementPack({}, theme, library);
  let best: SetPieceRolePack | null = null;
  let most = 0;
  for (const pack of library.packs.values()) {
    const mats = Object.values(pack.roles).filter((v): v is SurfaceStyle => !!v && typeof v === 'object');
    const has = (m: string, tint: string | null) => mats.some((v) => v.material === m && (v.tint ?? null) === tint);
    let n = 0;
    for (const t of tiles) {
      for (const s of Object.values(t.surfaces ?? {})) if (s && has(s.material, s.tint)) n++;
      if (t.options?.facade && t.options.facade === pack.roles.facade) n++;
    }
    for (const e of entities) {
      if (e.kind === 'block' && e.material && has(e.material, e.tint)) n++;
      if (e.kind === 'door' && e.style && e.style === pack.roles.door) n++;
    }
    if (n > most || (n === most && n > 0 && pack === themed)) [best, most] = [pack, n];
  }
  return best;
}

/** The role a material stands for in a pack, preferring the one that paints the given theme slot. */
function roleFor(pack: SetPieceRolePack | null, s: SurfaceStyle, slot?: string): SetPieceMaterialRole | undefined {
  if (!pack) return undefined;
  const roles = (Object.keys(ROLE_THEME_SLOT) as SetPieceMaterialRole[]).filter((r) => {
    const v = pack.roles[r];
    return v && v.material === s.material && (v.tint ?? null) === (s.tint ?? null);
  });
  return roles.find((r) => ROLE_THEME_SLOT[r] === slot) ?? roles[0];
}

/**
 * "Save selection as set piece": a definition made of the selected tiles, blocks, props, doors, ladders and lights
 * (set pieces in it count as their parts), in the frame of `anchor` (a grid cell and level): its footprint the cells
 * and levels they cover, its ports the tiles' ports facing out of it, mirror `free` when every tile in it is its own
 * mirror image, and materials, facades, door styles and glass turned into roles where the role pack the selection
 * matches best gives them (that pack comes back too: a placement of the new piece takes it).
 */
export function setPieceFromSelection(
  doc: MapDocument,
  sel: Selection,
  anchor: readonly [number, number, number],
  opts: { id?: string; displayName?: string; category?: string; catalog?: TileCatalog; library?: SetPieceLibrary } = {},
): { definition: SetPieceDefinition; pack: string | null; problems: string[] } | { error: string } {
  const catalog = opts.catalog ?? coreCatalog;
  const library = opts.library ?? builtInSetPieces();
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  if (doc.classicStructure.cellSize !== cellSize || doc.classicStructure.levelHeight !== levelHeight) return { error: 'set pieces need the standard grid (8 m cells, 4 m levels)' };
  const tileIds = new Set(sel.tiles);
  const entityIds = new Set(sel.entities);
  const pieceIds = new Set(sel.setPieces ?? []);
  const tiles: TilePlacement[] = doc.classicStructure.tiles.filter((t) => tileIds.has(t.id));
  const entities: MapEntity[] = doc.entities.filter((e) => entityIds.has(e.id));
  // Set pieces in the selection count as what they are made of (buildings side by side in it have one wall between them;
  // one whose neighbour stays behind has all its own).
  const pieces = piecesFor(doc, library);
  const notes = new Set<string>();
  // The walls among them marked to wear their style's trim (STYLE-TRIM F1), as each stands: the mark is no part of a block on the map.
  const marked = new Map<string, WallFace[]>();
  // The doors among them that are their style's (a role), and that neither the copy nor its building has otherwise: any other door is the kind its maker chose, and stays it.
  const themed = new Set<string>();
  const looks = withMapLooks(doc, library);
  const among = { setPieces: (doc.setPieces ?? []).filter((p) => pieceIds.has(p.id)) };
  for (const p of among.setPieces) {
    const def = pieceAsItStands(among, pieces, p);
    if (!def) return { error: `unknown set piece ${p.piece}` };
    const { placement, note } = withStorableFront(p, def);
    const trim = def.building && trimLost(p, def, doc.classicStructure.theme, looks);
    for (const n of [note, trim]) if (n) notes.add(`${def.displayName}: ${n}`);
    const parts = setPieceParts(placement, def, doc.classicStructure.theme, looks, catalog);
    const at = new Map(def.parts.flatMap((q, i) => (q.kind === 'block' && q.wall ? [[setPiecePartId(p.id, i), q] as const] : [])));
    if (!p.overrides?.roles?.door && !def.building?.roles?.door) def.parts.forEach((q, i) => q.kind === 'door' && typeof q.style === 'object' && themed.add(q.ref ? setPieceDoorId(p.id, q.ref) : setPiecePartId(p.id, i)));
    for (const e of parts.entities) if (e.kind === 'block' && at.has(e.id)) marked.set(e.id, placedWallFaces(p, def, at.get(e.id)!, e.yaw));
    tiles.push(...parts.tiles);
    entities.push(...parts.entities);
  }
  if (!tiles.length && !entities.length) return { error: 'nothing selected: select tiles, blocks, props, doors, ladders or lights' };
  const others = [...new Set(entities.filter((e) => !PART_KINDS.has(e.kind)).map((e) => e.kind))];
  if (others.length) return { error: `a set piece is made of tiles, blocks, props, doors, ladders and lights: leave out the ${others.join(', ')}` };

  const pack = bestPack(library, doc.classicStructure.theme, tiles, entities);
  const [ax, ay, az] = anchor;
  const surface = (s: SurfaceStyle, slot: string) => {
    const role = roleFor(pack, s, slot);
    return role ? { role } : s;
  };
  const parts: SetPiecePart[] = [];
  const cells = new Set<string>();
  let [lo, hi] = [Infinity, -Infinity];
  const claim = (x: number, y: number, z: number) => {
    cells.add(`${x},${y}`);
    lo = Math.min(lo, z);
    hi = Math.max(hi, z);
  };
  const ports: SetPieceDefinition['ports'] = [];
  const portCandidates: { cell: [number, number]; side: Side; level: number; kind: 'door' | 'opening' }[] = [];
  let mirror: 'free' | 'none' = 'free';
  for (const t of tiles) {
    const def = catalog.get(t.tile);
    if (!def) return { error: `unknown tile ${t.tile}` };
    if (tileMirrorAxis(def) === null) mirror = 'none';
    const x = t.x - ax;
    const y = t.y - ay;
    const z = t.z - az;
    for (const [dx, dy, dz] of def.cells) {
      const [rx, ry] = rotateXZ(dx, dy, t.rotation);
      claim(x + rx, y + ry, z + dz);
    }
    for (const port of def.ports) {
      const [cx, cy] = port.cell ?? [0, 0];
      const choice = t.edges?.[`${cx},${cy},${port.level}:${port.side}`] ?? 'auto';
      if (!OPENING_EDGES.has(choice)) continue;
      const [rx, ry] = rotateXZ(cx, cy, t.rotation);
      portCandidates.push({ cell: [x + rx, y + ry], side: rotateSide(port.side, t.rotation), level: z + port.level, kind: def.open || !DOORISH_EDGES.has(choice) ? 'opening' : 'door' });
    }
    const { id: _id, surfaces, glass, options, ...rest } = t;
    void _id;
    const part: Extract<SetPiecePart, { kind: 'tile' }> = { ...rest, kind: 'tile', x, y, z };
    if (surfaces) part.surfaces = Object.fromEntries(Object.entries(surfaces).flatMap(([slot, s]) => (s ? [[slot, surface(s, slot)]] : [])));
    if (glass) part.glass = Object.fromEntries(Object.entries(glass).map(([k, v]) => [k, pack?.roles.glass === v ? { role: 'glass' as const } : v]));
    if (options) part.options = { ...options, ...(options.facade && pack?.roles.facade === options.facade ? { facade: { role: 'facade' as const } } : {}) };
    parts.push(part);
  }
  const tileCells = new Set(cells);
  for (const e of entities) {
    const position: [number, number, number] = [round6(e.position[0] - ax * cellSize), round6(e.position[1] - az * levelHeight), round6(e.position[2] - ay * cellSize)];
    // A point on the line between two cells (a door in a doorway) belongs to the one the tiles hold, if either.
    const cellOf = (px: number, py: number, pz: number) => {
      const near = (v: number) => [...new Set([Math.floor((v + cellSize / 2 + 1e-6) / cellSize), Math.floor((v + cellSize / 2 - 1e-6) / cellSize)])];
      const choices = near(px).flatMap((x) => near(pz).map((y) => [x, y] as const));
      const [x, y] = choices.find(([cx, cy]) => tileCells.has(`${cx},${cy}`)) ?? choices[0]!;
      claim(x, y, Math.floor((py + 0.01) / levelHeight));
    };
    const { id: _id, ...rest } = e;
    void _id;
    if (e.kind === 'block') {
      const [w, h, d] = e.size;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const [ox, oz] = yawXZ((sx * w) / 2, (sz * d) / 2, e.yaw);
        cellOf(position[0] + ox * 0.999, position[1], position[2] + oz * 0.999);
        cellOf(position[0] + ox * 0.999, position[1] + h - 0.02, position[2] + oz * 0.999);
      }
      const role = e.material ? roleFor(pack, { material: e.material, tint: e.tint }) : undefined;
      const glassRole = e.glass && pack?.roles.glass === e.glass;
      const faces = marked.get(e.id);
      parts.push({ ...(rest as Omit<Extract<MapEntity, { kind: 'block' }>, 'id'>), position, ...(role ? { material: { role }, tint: null } : {}), ...(glassRole ? { glass: { role: 'glass' as const } } : {}), ...(faces ? { wall: { faces } } : {}) });
    } else {
      cellOf(position[0], position[1], position[2]);
      if (e.kind === 'door' && e.style && pack?.roles.door === e.style && themed.has(e.id)) parts.push({ ...(rest as Omit<Extract<MapEntity, { kind: 'door' }>, 'id'>), position, style: { role: 'door' } });
      else parts.push({ ...rest, position } as SetPiecePart);
    }
  }
  const has = (x: number, y: number, z: number) => cells.has(`${x},${y}`) && z >= lo && z <= hi;
  const seen = new Set<string>();
  for (const c of portCandidates) {
    const [dx, dy] = ({ N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] } as const)[c.side];
    const key = `${c.cell[0]},${c.cell[1]},${c.level}:${c.side}`;
    if (has(c.cell[0] + dx, c.cell[1] + dy, c.level) || seen.has(key)) continue;
    seen.add(key);
    ports.push(c);
  }
  const displayName = (opts.displayName ?? 'My set piece').slice(0, 60);
  const raw = {
    id: opts.id ?? `local.${slug(displayName)}`,
    displayName,
    family: 'custom',
    category: opts.category ?? 'My pieces',
    packs: pack ? [pack.id] : [],
    footprint: { cells: [...cells].map((k) => k.split(',').map(Number) as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]), levels: [lo, hi] as [number, number] },
    mirror,
    ports,
    parts,
  };
  const parsed = SetPieceDefinition.safeParse(raw);
  if (!parsed.success) return { error: `the selection doesn't make a set piece: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 3).join('; ')}` };
  return { definition: parsed.data, pack: pack?.id ?? null, problems: [...notes, ...checkSetPieceDefinition(parsed.data, { packs: library.packs, catalog })] };
}

// ---------------------------------------------------------------- mirror and ports, as MapMaker shows them

/**
 * Why a piece can't be placed mirrored (MapMaker greys out M and says this), or null when it can: a tile in it that
 * isn't its own mirror image (setPieceMirrorProblem), or the piece saying so (`mirror: "none"`).
 */
export function setPieceMirrorRefusal(def: SetPieceDefinition, catalog: TileCatalog = coreCatalog): string | null {
  const tile = setPieceMirrorProblem(def, catalog);
  if (def.mirror !== 'none') return tile && `${def.displayName} can't be mirrored: ${tile}. Turn it (R) instead`;
  return `${def.displayName} can't be mirrored: ${tile ?? "its parts aren't a mirror image of themselves (the piece says mirror: none)"}. Turn it (R) instead`;
}

/**
 * A port of a placement on the map: `closed` when the piece's own wall shuts it as built (a side left to the automatic
 * wall, with nothing built against it that meets it), else `blockedBy`, what is built in its way just outside it (that
 * box's source id), or null when the way through is clear.
 */
export interface SetPiecePortState {
  x: number;
  y: number;
  z: number;
  side: Side;
  kind: 'door' | 'opening';
  closed: boolean;
  blockedBy: string | null;
}

/**
 * Where MapMaker looks for a wall in a port: 0.25 m beyond the port's side (inside a wall built against it: walls are
 * 0.5 m thick, from a cell's edge in), across its middle and 0.45 m either side, at 0.5, 1 and 1.5 m above its floor
 * (a window's sill, a half wall or a raised floor there blocks the way; a stair's first step, 0.25 m, and a doorway's
 * lintel don't).
 */
const PORT_PROBE = { out: 0.25, across: [-0.45, 0, 0.45], heights: [0.5, 1, 1.5] } as const;

/** Whether a point is inside a box (turned and tilted boxes too). */
function insideBox(b: WorldBox, x: number, y: number, z: number): boolean {
  const cx = (b.min[0] + b.max[0]) / 2;
  const cy = (b.min[1] + b.max[1]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  let lx = x - cx;
  let ly = y - cy;
  let lz = z - cz;
  if (isTilted(b)) {
    const q = boxQuat(b.yaw, b.pitch, b.roll);
    [lx, ly, lz] = quatRotate({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, lx, ly, lz);
  } else if (b.yaw) [lx, lz] = yawXZ(lx, lz, -b.yaw);
  return Math.abs(lx) <= (b.max[0] - b.min[0]) / 2 && Math.abs(ly) <= (b.max[1] - b.min[1]) / 2 && Math.abs(lz) <= (b.max[2] - b.min[2]) / 2;
}

/**
 * Each port of a placement (setPiecePorts) and whether it faces a wall: something solid built just outside it (a
 * tile's wall or window, a free block, a raised floor), which MapMaker warns about on the ghost and the selected piece.
 * A port the piece's own wall shuts (`closed`: a side left to the automatic wall, built as a wall because nothing
 * meets it) is no way through, so nothing outside it is in the way. `boxes`: the map's collision as played
 * (buildMapGeometry of the map with its set pieces expanded), this placement's own parts among them (they tell whether
 * a port is closed; without them every port counts as open); trim, props and the map's edge barriers don't count.
 */
/** Boxes by the 8 m squares within their reach (a big one, reaching past 32 m, in a list of its own): what is near a point. */
interface WallIndex {
  squares: Map<number, number[]>;
  big: number[];
}

/** The ports' boxes index, once per box list (MapMaker checks every placement's ports after each edit: 121 on St. Jasper's). */
const wallIndexes = new WeakMap<readonly WorldBox[], WallIndex>();
const SQUARE = 8;
const squareKey = (i: number, j: number) => i * 65536 + j;

function wallIndex(boxes: readonly WorldBox[]): WallIndex {
  let ix = wallIndexes.get(boxes);
  if (ix) return ix;
  ix = { squares: new Map(), big: [] };
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  boxes.forEach((b, n) => {
    if (b.kind === 'trim' || b.kind === 'barrier' || b.kind === 'prop') return;
    // In every square within its reach of its centre (the reach of `close` below: its half diagonal, a cell and a
    // level), so the one square a port's middle is in holds every box that can be near it.
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const r = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2 + cellSize + levelHeight;
    if (r > 4 * SQUARE) {
      ix.big.push(n);
      return;
    }
    for (let i = Math.floor((cx - r) / SQUARE); i <= Math.floor((cx + r) / SQUARE); i++) {
      for (let j = Math.floor((cz - r) / SQUARE); j <= Math.floor((cz + r) / SQUARE); j++) {
        const k = squareKey(i, j);
        const l = ix.squares.get(k);
        if (l) l.push(n);
        else ix.squares.set(k, [n]);
      }
    }
  });
  wallIndexes.set(boxes, ix);
  return ix;
}

/** The walls that can reach (x, z) (`close` decides), in the list's order. */
function wallsNear(ix: WallIndex, boxes: readonly WorldBox[], x: number, z: number): WorldBox[] {
  const here = ix.squares.get(squareKey(Math.floor(x / SQUARE), Math.floor(z / SQUARE))) ?? [];
  // (Each list is in the box list's order already: merged.)
  const out: WorldBox[] = [];
  let i = 0;
  let j = 0;
  const big = ix.big;
  while (i < big.length || j < here.length) out.push(boxes[j >= here.length || (i < big.length && big[i]! < here[j]!) ? big[i++]! : here[j++]!]!);
  return out;
}

export function setPiecePortStates(
  p: Pick<SetPiecePlacement, 'id' | 'x' | 'y' | 'z' | 'rotation' | 'mirror'>,
  def: Pick<SetPieceDefinition, 'footprint' | 'ports'>,
  boxes: readonly WorldBox[],
): SetPiecePortState[] {
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const own = `sp_${p.id}_`;
  const isOwn = (id: string) => id.startsWith(own) && /^[dt]?\d+$/.test(id.slice(own.length));
  const ix = wallIndex(boxes);
  return setPiecePorts(p, def).map((port) => {
    const [dx, dy] = SIDE_DIRS[port.side];
    const floor = port.z * levelHeight;
    // Only what stands within a cell of the port can be in it (a big map has thousands of boxes; every probe point
    // went through them all, after every edit).
    const mx = port.x * cellSize + (dx * cellSize) / 2;
    const mz = port.y * cellSize + (dy * cellSize) / 2;
    const close = (b: WorldBox) => {
      const r = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2 + cellSize + levelHeight;
      return Math.abs((b.min[0] + b.max[0]) / 2 - mx) <= r && Math.abs((b.min[2] + b.max[2]) / 2 - mz) <= r && Math.abs((b.min[1] + b.max[1]) / 2 - floor) <= r;
    };
    // (In the list's order: a probe takes the first box it is in.)
    const near = wallsNear(ix, boxes, mx, mz).filter(close);
    const mineHere = near.filter((b) => isOwn(b.sourceId));
    const othersHere = near.filter((b) => !isOwn(b.sourceId));
    /** What stands in the port `v` metres out from the side (in: negative), across its middle at waist to chest height. */
    const probe = (v: number, list: readonly WorldBox[]): string | null => {
      const out = cellSize / 2 + v;
      for (const u of PORT_PROBE.across) {
        // Across the side: east-west for a north or south side, north-south for an east or west one.
        const x = port.x * cellSize + dx * out + (dy ? u : 0);
        const z = port.y * cellSize + dy * out + (dx ? u : 0);
        for (const h of PORT_PROBE.heights) {
          const hit = list.find((b) => insideBox(b, x, floor + h, z));
          if (hit) return hit.sourceId;
        }
      }
      return null;
    };
    const closed = !!probe(-PORT_PROBE.out, mineHere);
    return { ...port, closed, blockedBy: closed ? null : probe(PORT_PROBE.out, othersHere) };
  });
}
