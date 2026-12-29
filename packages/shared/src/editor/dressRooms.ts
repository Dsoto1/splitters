/**
 * Dress room, as commands (docs/MAPMAKER_BLOCKS.md section 5, landing 7): a tile room as its card has always dressed it, and any other room by
 * what is built round it (map/roomRead.ts): a building's, a kit piece's, a rectangle drawn on a floor. What it puts down are ordinary
 * props, named after the room, so that dressing it again takes the last away and leaves what you put there yourself; and
 * one group, which says what furnished the room (`from`: docs/MAPMAKER_BLOCKS.md 3.2), so the room's card knows it for good.
 */
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { dressRoom, dressSpace, modelBudget, ROOM_TYPE_LABELS, ROOM_TYPES, roomCells, type DressDensity, type DressedProp, type DressRect, type DressSpace, type RoomType } from '../map/dressing.ts';
import { buildMapGeometry, type WorldBox } from '../map/geometry.ts';
import { builtRoomAt, floorBetweenWalls, readRoom, wallsOffTheLines, whyNoRoom } from '../map/roomRead.ts';
import { groupTree } from '../map/groupTree.ts';
import type { MapDocument, MapEntity, MapGroup, TilePlacement } from '../map/schema.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { expandSetPieces, type SetPieceLibrary } from '../map/setPieces.ts';
import { newId, type EditCommand } from './commands.ts';
import { groupsWith } from './groups.ts';

/** A floor to furnish, by the lines its walls stand on or near, and its height. */
export interface BuiltRoom {
  rects: DressRect[];
  y: number;
  /** Drawn by hand: its open sides are the rest of the floor, not ways in. */
  drawn?: true;
}
/** What Dress room dresses: one of the map's own tile rooms (a storey of it), or a room as it is built. */
export type AnyRoom = { tile: TilePlacement; level: number } | BuiltRoom;

/** The most props a map holds, and one room is given. */
const MAP_PROPS = 1500;
const ROOM_PROPS = 48;

/** Rooms you can dress: enclosed room, hall and building tiles (not open yards, streets or model buildings). */
export function dressable(def: { open?: boolean; model?: unknown; category: string } | undefined): boolean {
  return !!def && !def.open && !def.model && (def.category === 'Rooms' || def.category === 'Large' || def.category === 'Buildings');
}

const hashed = (of: string) => {
  let h = 2166136261;
  for (const ch of of) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
};
/** Prefix of the IDs of the props a room storey is dressed with (short and stable, from the placement's ID). */
export const dressTag = (placementId: string, level: number): string => `dr_${hashed(`${placementId}:${level}`)}`;
/** A room as it is built, by where it is. */
const placeOf = ({ rects, y }: BuiltRoom) => [Math.min(...rects.map((r) => r.x0)), Math.min(...rects.map((r) => r.z0)), Math.max(...rects.map((r) => r.x1)), Math.max(...rects.map((r) => r.z1)), y].map((v) => v.toFixed(1)).join(',');

/** "a kitchen", "an office". */
export function roomTypeWords(type: RoomType): string {
  const name = ROOM_TYPE_LABELS[type].toLowerCase();
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}`;
}

/** A room by a short name of its own, the same for as long as it stands there: what it was last dressed as is kept by it. */
export const roomKey = (room: AnyRoom): string => ('tile' in room ? dressTag(room.tile.id, room.level) : `dr_${hashed(placeOf(room))}`);

/** What Dress room put into a room: a tile room's by its name, any other's by where it stands. */
export function dressedIn(doc: MapDocument, room: AnyRoom): MapEntity[] {
  if ('tile' in room) return doc.entities.filter((e) => e.kind === 'prop' && e.id.startsWith(`${dressTag(room.tile.id, room.level)}_`));
  const on = ([x, y, z]: readonly [number, number, number]) => y > room.y - 0.5 && y < room.y + 3.5 && room.rects.some((r) => x > r.x0 - 0.1 && x < r.x1 + 0.1 && z > r.z0 - 0.1 && z < r.z1 + 0.1);
  return doc.entities.filter((e) => e.kind === 'prop' && /^dr_[0-9a-z]+_\d+$/.test(e.id) && on(e.position));
}

/** The room as Dress room sees it, on a map without its last dressing. */
export function spaceOf(doc: MapDocument, room: AnyRoom, library: SetPieceLibrary = builtInSetPieces(), catalog: TileCatalog = coreCatalog): DressSpace {
  if ('tile' in room) return dressSpace(doc, roomCells(doc, room.tile.x, room.tile.y, room.tile.z + room.level));
  return readRoom(expandSetPieces(doc, library, catalog).map, room.rects, room.y, undefined, room.drawn);
}

/**
 * The room at a place on a floor: one of the map's own tile rooms, else what is built there (a building's bays with no wall
 * between them). Null: no floor there. A kit piece's rooms, whose walls stand off the 4 m lines, are told by a rectangle drawn in one.
 * `view`: the map with its set pieces expanded, where one has it.
 */
export function anyRoomAt(doc: MapDocument, at: { x: number; y: number; z: number }, opts: { view?: MapDocument; geometry?: readonly WorldBox[]; library?: SetPieceLibrary; catalog?: TileCatalog } = {}): AnyRoom | { error: string } | null {
  const catalog = opts.catalog ?? coreCatalog;
  const { cellSize, levelHeight, tiles } = doc.classicStructure;
  const cell = [Math.round(at.x / cellSize), Math.round(at.z / cellSize), Math.round(at.y / levelHeight)] as const;
  const cells = roomCells(doc, ...cell);
  if (cells.length) {
    const tile = tiles.find((t) => {
      const def = catalog.get(t.tile);
      return dressable(def) && def!.cells.some((c) => t.z + c[2] === cell[2]) && roomCells(doc, t.x, t.y, cell[2]).some((c) => c[0] === cell[0] && c[1] === cell[1]);
    });
    if (tile) return { tile, level: cell[2] - tile.z };
  }
  const view = opts.view ?? expandSetPieces(doc, opts.library ?? builtInSetPieces(), catalog).map;
  const geometry = opts.geometry ?? buildMapGeometry(view);
  const room = builtRoomAt(view, at, geometry);
  return room && wallsOffTheLines(room.rects, room.y, geometry) ? { error: 'its walls stand off the 4 m lines: draw a rectangle inside the room' } : room;
}

/** A rectangle drawn on a floor as a room to dress, out to the walls it stops short of, or why it is none. `view`: the map with its set pieces expanded. */
export function drawnRoom(view: MapDocument, rect: DressRect, y: number, geometry: readonly WorldBox[] = buildMapGeometry(view)): BuiltRoom | { error: string } {
  const r: DressRect = { x0: Math.min(rect.x0, rect.x1), z0: Math.min(rect.z0, rect.z1), x1: Math.max(rect.x0, rect.x1), z1: Math.max(rect.z0, rect.z1) };
  const why = whyNoRoom(view, r, y, geometry);
  return why ? { error: why } : { rects: floorBetweenWalls([r], y, geometry), y, drawn: true };
}

/** What a room was dressed as, and which arrangement; `own`: something of it was changed by hand since. */
export interface DressedAs {
  type: RoomType;
  density: DressDensity;
  roll: number;
  own: boolean;
  group: MapGroup;
}

const rectsOf = (doc: MapDocument, room: AnyRoom): { rects: readonly DressRect[]; y: number } => {
  if (!('tile' in room)) return room;
  const { cellSize, levelHeight } = doc.classicStructure;
  const h = cellSize / 2;
  const cells = roomCells(doc, room.tile.x, room.tile.y, room.tile.z + room.level);
  return { rects: cells.map(([x, y]) => ({ x0: x * cellSize - h, z0: y * cellSize - h, x1: x * cellSize + h, z1: y * cellSize + h })), y: (room.tile.z + room.level) * levelHeight };
};
const round = (v: number) => Math.round(v * 1000) / 1000 + 0;
/** A floor's middle and size, all of its rectangles together. */
const spanOf = (rects: readonly DressRect[]) => {
  const [x0, x1] = [Math.min(...rects.map((r) => r.x0)), Math.max(...rects.map((r) => r.x1))];
  const [z0, z1] = [Math.min(...rects.map((r) => r.z0)), Math.max(...rects.map((r) => r.z1))];
  return { x: round((x0 + x1) / 2), z: round((z0 + z1) / 2), size: [round(x1 - x0), round(z1 - z0)] as [number, number] };
};

/** What Dress room last made of a room, as the map keeps it (a group's `from`), or null: of two there, the one whose room was most like this one. */
export function dressedAs(doc: MapDocument, room: AnyRoom): DressedAs | null {
  if (!doc.groups?.some((g) => g.from)) return null;
  const { rects, y } = rectsOf(doc, room);
  if (!rects.length) return null;
  const { size } = spanOf(rects);
  let best: DressedAs | null = null;
  let off = Infinity;
  for (const g of doc.groups) {
    const f = g.from;
    if (!f || !(ROOM_TYPES as readonly string[]).includes(f.room)) continue;
    if (Math.abs(f.at[1] - y) > 0.7 || !rects.some((r) => f.at[0] >= r.x0 && f.at[0] <= r.x1 && f.at[2] >= r.z0 && f.at[2] <= r.z1)) continue;
    const by = Math.abs(f.size[0] - size[0]) + Math.abs(f.size[1] - size[1]);
    if (by >= off) continue;
    off = by;
    best = { type: f.room as RoomType, density: f.density ?? 'normal', roll: f.roll ?? 0, own: !!g.own, group: g };
  }
  return best;
}

/** The group that what Dress room put down makes: named after the room type, saying what furnished the room. `was`: the one it takes the place of. */
export function dressedGroup(doc: MapDocument, room: AnyRoom, as: { type: RoomType; density: DressDensity; roll: number }, members: string[], was?: MapGroup): MapGroup {
  const { rects, y } = rectsOf(doc, room);
  const { x, z, size } = spanOf(rects);
  // (A name you gave it stays.)
  const named = was?.name !== undefined && !(Object.values(ROOM_TYPE_LABELS) as string[]).includes(was.name) ? was.name : ROOM_TYPE_LABELS[as.type];
  return {
    id: was?.id ?? newId('group'),
    name: named,
    members,
    ...(was?.in !== undefined ? { in: was.in } : {}),
    from: { room: as.type, ...(as.density !== 'normal' ? { density: as.density } : {}), ...(as.roll ? { roll: as.roll } : {}), at: [x, round(y), z], yaw: 0, size },
  };
}

export interface DressRoomOptions {
  density?: DressDensity;
  /** Which arrangement (Re-roll counts up). */
  roll?: number;
  library?: SetPieceLibrary;
  catalog?: TileCatalog;
}

/** Furnish a room as one of the room types, in place of what it was dressed with before: one undo step. */
export function dressBuiltRoomCommand(doc: MapDocument, room: AnyRoom, type: RoomType, opts: DressRoomOptions = {}): { command: EditCommand; count: number } | { error: string } {
  const old = dressedIn(doc, room);
  const gone = new Set(old);
  const bare: MapDocument = { ...doc, entities: doc.entities.filter((e) => !gone.has(e)) };
  const name = 'tile' in room ? `${room.tile.id}:${room.level}` : placeOf(room);
  const props: DressedProp[] = dressRoom(spaceOf(bare, room, opts.library, opts.catalog), type, {
    seed: `${name}:${opts.roll ?? 0}`,
    ...(opts.density ? { density: opts.density } : {}),
    models: modelBudget(bare),
    max: Math.max(0, Math.min(ROOM_PROPS, MAP_PROPS - bare.entities.filter((e) => e.kind === 'prop').length)),
  });
  if (!props.length) return { error: `nothing fits in this room as ${roomTypeWords(type)}` };
  // (A thing it put down that was carried off to another room keeps its name there: this room's get another.)
  const taken = new Set(bare.entities.map((e) => e.id));
  let tag = roomKey(room);
  for (let i = 1; props.some((_, k) => taken.has(`${tag}_${k}`)); i++) tag = `dr_${hashed(`${name}:${i}`)}`;
  const added = props.map((p, i) => ({ ...p, id: `${tag}_${i}` }) as MapEntity);
  const commands: EditCommand[] = [...(old.length ? [{ kind: 'removeEntities' as const, entities: old }] : []), { kind: 'addEntities', entities: added }];
  // One group of them all, in the place of the last one's; without it where the map holds no more groups.
  const tree = groupTree(doc.groups);
  const was = old.map((e) => tree.of.get(e.id)).find((g) => g?.from);
  const group = dressedGroup(doc, room, { type, density: opts.density ?? 'normal', roll: opts.roll ?? 0 }, added.map((e) => e.id), was);
  const groups = groupsWith(doc, group, new Set(old.map((e) => e.id)));
  if (groups) commands.push(groups);
  return { command: { kind: 'batch', commands }, count: added.length };
}

/** Take away what Dress room put into a room. */
export function clearDressingCommand(doc: MapDocument, room: AnyRoom): EditCommand | { error: string } {
  const old = dressedIn(doc, room);
  return old.length ? { kind: 'removeEntities', entities: old } : { error: 'nothing in this room was put there by Dress room' };
}
