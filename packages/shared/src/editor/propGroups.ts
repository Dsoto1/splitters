/**
 * Prop groups (docs/MAPMAKER_BLOCKS.md section 2): a few things saved together ("Sink row": two sinks, two mirrors) to be
 * put down again as ordinary things of the map, in a named group of its own (groups.ts). Saved as a set piece's definition in
 * the family `groups`, in the same library, and shipped in content/setpieces/groups.json; never placed as a set piece.
 * Its frame: its middle on the origin, its floor at 0, facing +Z, its back at −d/2.
 */
import { LEGACY_PACK_PROPS } from '../content/legacyPacks.generated.ts';
import { getProp } from '../content/props.ts';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { coreMaterials } from '../map/materials.ts';
import { envHalfSize, yawXZ, type WorldBox } from '../map/geometry.ts';
import { SetPieceDefinition, type MapDocument, type MapEntity, type MapGroup, type PropEntity } from '../map/schema.ts';
import { checkSetPieceDefinition } from '../map/setPieceCheck.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { SET_PIECE_GRID, expandSetPieces, setPieceParts, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { supportBoxes, supportUnder } from '../map/settle.ts';
import { newTerrain, terrainHeightAt } from '../map/terrain.ts';
import { doorHeight } from '../sim/scenarioDefs.ts';
import { addGroupsCommand, GROUPS_FULL, MAX_MAP_GROUPS, selectionIds } from './groups.ts';
import { newId, type EditCommand } from './commands.ts';
import { freshCopies } from './copyItems.ts';
import { putPastedDown, stoodOf, type Stood } from './moveThings.ts';
import { newMapDocument, type Selection } from './operations.ts';
import { standWhere, type StandFrame } from './wallStand.ts';

/** The family a saved group is in. */
export const PROP_GROUP_FAMILY = 'groups';
export const isPropGroup = (def: Pick<SetPieceDefinition, 'family'>): boolean => def.family === PROP_GROUP_FAMILY;
/** How far across a group may be (metres): what is larger is a set piece. */
const LARGEST = 32;

/** What a group holds; the rest of a map (spawns, pickups, movers…) goes by its own rules. */
const HOLDS: ReadonlySet<MapEntity['kind']> = new Set(['prop', 'block', 'door', 'ladder', 'light']);
const HELD = 'props, blocks, doors, ladders and lights';
const QUARTER = Math.PI / 2;

/** Why things of the two old asset packs go into no group, and none is put down with them (content/legacy-packs.json; null: none among them). */
function oldPackIn(things: readonly MapEntity[]): string | null {
  const old = [...new Set(things.flatMap((e) => (e.kind === 'prop' && LEGACY_PACK_PROPS.includes(e.model) ? [getProp(e.model)?.displayName ?? e.model] : [])))];
  return old.length ? `${old.join(', ')}: from an old asset pack we no longer build with. Take a piece of ours` : null;
}

const round4 = (v: number) => Math.round(v * 10000) / 10000 + 0;
const round3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
const yawOf = (yaw: number) => round4(Math.atan2(Math.sin(yaw), Math.cos(yaw)));

/** How large a thing is, unturned. */
function sizeOf(e: MapEntity): [number, number, number] {
  if (e.kind === 'prop') return (envHalfSize(e)?.map((v) => v * 2) ?? (getProp(e.model)?.size ?? [0.5, 0.5, 0.5]).map((v) => v * e.scale)) as [number, number, number];
  if (e.kind === 'block') return e.size;
  if (e.kind === 'door') return [2, doorHeight(e), 0.2];
  return e.kind === 'ladder' ? [e.width, e.height, 0.2] : [0, 0, 0];
}

/** What things cover, seen from above and turned back by `facing`: from where to where across and through. A lamp takes no room, unless there is nothing else. */
function extent(things: readonly MapEntity[], facing = 0): { x0: number; x1: number; z0: number; z1: number; top: number } {
  const out = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, top: 0 };
  const solid = things.filter((e) => e.kind !== 'light');
  for (const e of solid.length ? solid : things) {
    const [w, h, d] = sizeOf(e);
    const [x, z] = yawXZ(e.position[0], e.position[2], -facing);
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [ox, oz] = yawXZ((sx * w) / 2, (sz * d) / 2, ('yaw' in e ? e.yaw : 0) - facing);
      out.x0 = Math.min(out.x0, x + ox);
      out.x1 = Math.max(out.x1, x + ox);
      out.z0 = Math.min(out.z0, z + oz);
      out.z1 = Math.max(out.z1, z + oz);
    }
    out.top = Math.max(out.top, e.position[1] + h);
  }
  return out;
}

/** A prop's own frame, for Stand against walls. */
export function propFrame(e: Pick<PropEntity, 'model' | 'scale'> & { variant?: number }): StandFrame {
  const [w, , d] = sizeOf({ id: 'prop', kind: 'prop', position: [0, 0, 0], yaw: 0, solid: true, tint: null, ...e });
  return { w, d };
}

interface Kept {
  things: MapEntity[];
  frame: StandFrame;
  stood: Stood;
}
const kept = new WeakMap<SetPieceDefinition, Map<string, Kept>>();

/** A group's things as the map would hold them, about its middle, and how each stands there: on the floor, on or at another of them, or at its height. */
function made(def: SetPieceDefinition, doc: Pick<MapDocument, 'lookDefs' | 'classicStructure'>, library: SetPieceLibrary, catalog: TileCatalog): Kept {
  const { theme } = doc.classicStructure;
  const byTheme = kept.get(def) ?? new Map<string, Kept>();
  kept.set(def, byTheme);
  const known = byTheme.get(theme);
  if (known) return known;
  const { entities } = setPieceParts({ id: 'group', piece: def.id, x: 0, y: 0, z: 0, rotation: 0, mirror: false }, def, theme, withMapLooks(doc, library), catalog);
  const { x0, x1, z0, z1 } = extent(entities);
  const things = entities.map((e): MapEntity => ({ ...e, position: [e.position[0] - (x0 + x1) / 2, e.position[1], e.position[2] - (z0 + z1) / 2] }));
  // Level ground, 3 cm up (its heights are centimetres; settle.ts beds things that deep), so that what stands on the floor beds at 0.
  const level = newTerrain(128, 8);
  const flat = newMapDocument('', new Date(0));
  const floor: MapDocument = { ...flat, classicStructure: { ...flat.classicStructure, tiles: [] }, entities: things, terrain: { ...level, heights: level.heights.map(() => 3) } };
  const out = { things, frame: { w: round4(x1 - x0), d: round4(z1 - z0) }, stood: stoodOf(floor, { tiles: [], entities: things.map((e) => e.id) }, things, catalog, library) ?? {} };
  byTheme.set(theme, out);
  return out;
}

const NEUTRAL = newMapDocument('', new Date(0));

/** How wide and deep a group is. */
export const propGroupFrame = (def: SetPieceDefinition, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): StandFrame => made(def, NEUTRAL, library, catalog).frame;

/** A group's things about that point at the heights they were saved at, by ids of its own (placePropGroupCommand gives new ones). */
export function propGroupAt(doc: MapDocument, def: SetPieceDefinition, at: { position: readonly [number, number, number]; yaw: number }, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): MapEntity[] {
  return made(def, doc, library, catalog).things.map((e): MapEntity => {
    const [x, z] = yawXZ(e.position[0], e.position[2], at.yaw);
    const out = { ...e, position: [round3(at.position[0] + x), round3(at.position[1] + e.position[1]), round3(at.position[2] + z)] } as MapEntity;
    if ('yaw' in out) out.yaw = yawOf(out.yaw + at.yaw);
    return out;
  });
}

/**
 * A group's things as they come to stand at `at`: as propGroupAt, and on a map with ground what stands on the group's
 * floor stands on the ground or the floor under it there, what is on or at that goes along. `settle` off (on a table's
 * top): all at its height. `view`: the map with its set pieces expanded, where one has it.
 */
export function propGroupThere(
  doc: MapDocument,
  def: SetPieceDefinition,
  at: { position: readonly [number, number, number]; yaw: number },
  opts: { settle?: boolean; view?: MapDocument; library?: SetPieceLibrary; catalog?: TileCatalog } = {},
): MapEntity[] {
  const [library, catalog] = [opts.library ?? builtInSetPieces(), opts.catalog ?? coreCatalog];
  const there = propGroupAt(doc, def, at, library, catalog);
  if (!doc.terrain || opts.settle === false) return there;
  const { things, stood } = made(def, doc, library, catalog);
  return putPastedDown(opts.view ?? expandSetPieces(doc, library, catalog).map, things, there, stood, at.position[1], new Map(), catalog);
}

/** What a group holds that this version of the game doesn't have (a file from a newer one, or changed by hand), in words; null: nothing. */
export function propGroupUnknown(def: SetPieceDefinition): string | null {
  const unknown = def.parts.flatMap((p) => (p.kind === 'prop' && !getProp(p.model) ? [p.model] : p.kind === 'block' && typeof p.material === 'string' && !coreMaterials.get(p.material) ? [p.material] : []));
  return unknown.length ? `this version of the game doesn’t have ${[...new Set(unknown)].join(', ')}` : null;
}

/**
 * Put a group down (propGroupThere): its things, ordinary ones with ids of their own, and a group of its name round them,
 * in one undo step. `at`: its middle on the floor, and its turn (wallStand.ts standWhere).
 */
export function placePropGroupCommand(
  doc: MapDocument,
  def: SetPieceDefinition,
  at: { position: readonly [number, number, number]; yaw: number },
  opts: { settle?: boolean; view?: MapDocument; library?: SetPieceLibrary; catalog?: TileCatalog } = {},
): { command: EditCommand; selection: Selection; group: MapGroup } | { error: string } {
  if ((doc.groups?.length ?? 0) >= MAX_MAP_GROUPS) return { error: GROUPS_FULL };
  const unknown = propGroupUnknown(def);
  if (unknown) return { error: unknown };
  const there = propGroupThere(doc, def, at, opts);
  if (there.length < 2) return { error: `${def.displayName} holds fewer than two things` };
  const old = oldPackIn(there);
  if (old) return { error: old };
  const { entities } = freshCopies({ tiles: [], entities: there, setPieces: [] });
  const group: MapGroup = { id: newId('group'), name: def.displayName.slice(0, 40), members: entities.map((e) => e.id) };
  return {
    command: { kind: 'batch', commands: [{ kind: 'addEntities', entities }, addGroupsCommand(doc, [group])!] },
    selection: { tiles: [], entities: group.members },
    group,
  };
}

// ---------------------------------------------------------------- saving one

const heldIn = (doc: MapDocument, sel: Selection): MapEntity[] => {
  const ids = new Set(sel.entities);
  return doc.entities.filter((e) => ids.has(e.id) && HOLDS.has(e.kind));
};

/** What stands round a selection: the map's boxes without its own. */
function around(doc: MapDocument, sel: Selection, library: SetPieceLibrary, catalog: TileCatalog): WorldBox[] {
  const mine = new Set(selectionIds(sel));
  const { map, partOf } = expandSetPieces(doc, library, catalog);
  return supportBoxes(map).filter((b) => !mine.has(partOf.get(b.sourceId) ?? b.sourceId));
}

/**
 * Which way a selection faces, its back behind it: away from the wall it stands at, the one it has most of its length
 * at. In the open: the way most of its things face.
 */
export function propGroupBack(doc: MapDocument, sel: Selection, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): number {
  const things = heldIn(doc, sel);
  if (!things.length) return 0;
  const boxes = around(doc, sel, library, catalog);
  const floor = Math.min(...things.map((e) => e.position[1]));
  // The four ways: square to the turn most of its things share.
  const votes = new Map<number, number>();
  for (const e of things) if ('yaw' in e) {
    const off = round3((((e.yaw % QUARTER) + QUARTER) % QUARTER) % round3(QUARTER));
    votes.set(off, (votes.get(off) ?? 0) + 1);
  }
  const base = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  let best = { yaw: 0, score: -Infinity };
  for (let q = 0; q < 4; q++) {
    const yaw = yawOf(base + q * QUARTER);
    const { x0, x1, z0, z1 } = extent(things, yaw);
    // Asked at points along its back: is there a wall behind them?
    let walled = 0;
    for (let i = 0; i < 9; i++) {
      const [x, z] = yawXZ(x0 + ((x1 - x0) * (i + 0.5)) / 9, z0 + 0.01, yaw);
      const s = standWhere(boxes, [x, floor, z], { w: 0, d: 0 }, { turn: 0 });
      if (s.against.length && Math.cos(s.yaw - yaw) > 0.99) walled += (x1 - x0) / 9;
    }
    const faces = things.reduce((n, e) => n + ('yaw' in e && e.kind !== 'light' ? Math.cos(e.yaw - yaw) : 0), 0) / things.length;
    const score = walled * 1000 + faces - (z1 - z0) * 1e-3;
    if (score > best.score + 1e-9) best = { yaw, score };
  }
  return best.yaw;
}

/** A name as an id: lower case letters, digits and _ (at most 40). */
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'group';

/**
 * "Save as prop group": the selection's props, blocks, doors, ladders and lights in a frame of their own. `facing` (radians): which way it
 * faces, its back the other way (propGroupBack's answer when left out). Heights are over the floor each stands on.
 */
export function propGroupFromSelection(
  doc: MapDocument,
  sel: Selection,
  opts: { displayName: string; id?: string; category?: string; facing?: number; library?: SetPieceLibrary; catalog?: TileCatalog },
): { definition: SetPieceDefinition; facing: number; problems: string[] } | { error: string } {
  const [library, catalog] = [opts.library ?? builtInSetPieces(), opts.catalog ?? coreCatalog];
  const built = [sel.tiles.length ? 'tiles' : '', sel.setPieces?.length ? 'set pieces' : ''].filter(Boolean).join(' and ');
  if (built) return { error: `a prop group holds ${HELD}: with ${built} in it, save it as a set piece instead` };
  const ids = new Set(sel.entities);
  const others = [...new Set(doc.entities.filter((e) => ids.has(e.id) && !HOLDS.has(e.kind)).map((e) => e.kind))];
  if (others.length) return { error: `a prop group holds ${HELD}: leave out the ${others.join(', ')}` };
  const things = heldIn(doc, sel);
  if (things.length < 2) return { error: 'select two things or more to save them as a prop group' };
  const old = oldPackIn(things);
  if (old) return { error: old };

  const facing = opts.facing ?? propGroupBack(doc, sel, library, catalog);
  const { x0, x1, z0, z1 } = extent(things, facing);
  if (Math.max(x1 - x0, z1 - z0) > LARGEST) return { error: `a prop group is at most ${LARGEST} m across: this is ${Math.max(x1 - x0, z1 - z0).toFixed(1)} m` };
  const heights = heightsOf(doc, sel, things, library, catalog);
  const parts = things.map((e, i) => {
    const { id: _id, ...rest } = e;
    void _id;
    const [x, z] = yawXZ(e.position[0], e.position[2], -facing);
    return { ...rest, position: [round3(x - (x0 + x1) / 2), round3(heights[i]!), round3(z - (z0 + z1) / 2)], ...('yaw' in e ? { yaw: yawOf(e.yaw - facing) } : {}) };
  });
  const { cellSize, levelHeight } = SET_PIECE_GRID;
  const reach = (half: number) => Math.max(0, Math.ceil((half - cellSize / 2) / cellSize - 1e-6));
  const [rx, rz] = [reach((x1 - x0) / 2), reach((z1 - z0) / 2)];
  const cells: [number, number][] = [];
  for (let y = -rz; y <= rz; y++) for (let x = -rx; x <= rx; x++) cells.push([x, y]);
  const tops = things.map((e, i) => heights[i]! + sizeOf(e)[1]);
  const displayName = opts.displayName.trim().slice(0, 40) || 'My prop group';
  const parsed = SetPieceDefinition.safeParse({
    id: opts.id ?? `local.${slug(displayName)}`,
    displayName,
    family: PROP_GROUP_FAMILY,
    category: opts.category ?? 'My prop groups',
    footprint: { cells, levels: [Math.min(0, Math.floor((Math.min(...heights) + 1) / levelHeight)), Math.max(0, Math.ceil(Math.max(...tops) / levelHeight - 1e-6) - 1)] },
    mirror: 'none',
    parts,
  });
  if (!parsed.success) return { error: `the selection doesn't make a prop group: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).slice(0, 3).join('; ')}` };
  return { definition: parsed.data, facing, problems: checkSetPieceDefinition(parsed.data, { packs: library.packs, catalog }) };
}

/** How high each thing is over the floor it belongs to: on a slope over the ground where it stands (moveThings.ts stoodOf); else over the floor under the lowest. */
function heightsOf(doc: MapDocument, sel: Selection, things: readonly MapEntity[], library: SetPieceLibrary, catalog: TileCatalog): number[] {
  const stood = stoodOf(doc, sel, things, catalog, library) ?? {};
  // The floor: what the lowest of them stands on, or where none stands (lamps, pictures) the lowest under any of them.
  const boxes = around(doc, sel, library, catalog);
  const under = ({ position: [x, y, z] }: MapEntity) => Math.max(supportUnder(boxes, x, z, y, ''), (doc.terrain && terrainHeightAt(doc.terrain, x, z)) ?? -Infinity);
  const solid = things.filter((e) => e.kind !== 'light');
  const order = [...(solid.length ? solid : things)].sort((p, q) => p.position[1] - q.position[1]);
  const floors = order.map((e) => ({ y: e.position[1], floor: under(e) })).filter((f) => f.y - f.floor <= SET_PIECE_GRID.levelHeight && f.y - f.floor >= -0.5);
  const lowest = order[0]!.position[1];
  const floor = floors[0] && floors[0].y === lowest && lowest - floors[0].floor < 0.1 ? floors[0].floor : floors.length ? Math.min(...floors.map((f) => f.floor)) : lowest;
  const index = new Map(things.map((e, i) => [e.id, i]));
  const heights: number[] = [];
  const heightOf = (i: number, seen: number): number => {
    const e = things[i]!;
    const on = stood[e.id];
    if (typeof on === 'number') return e.position[1] - on;
    const by = on === undefined ? undefined : index.get(on);
    if (by === undefined || seen > things.length) return e.position[1] - floor;
    return heightOf(by, seen + 1) + e.position[1] - things[by]!.position[1];
  };
  for (let i = 0; i < things.length; i++) heights.push(heightOf(i, 0));
  return heights;
}
