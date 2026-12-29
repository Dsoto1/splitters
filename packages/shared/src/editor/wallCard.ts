/**
 * The wall's card (MapMaker 2c, "Openings on the wall": docs/MAPMAKER_SHELL.md "MapMaker 2c"; docs/EXPERIENCE_REVIEW.md
 * 7.1 and answer 7a). A wall picked with Select (a building's bay edge or a tile's cell side) shows its openings on the
 * selection's card; a doorway's door is the opening's option there: its kind, its lock, how it opens and what opens it.
 * The pure halves the card needs: the door standing in a tile's side, the button whose rule opens a door, that rule
 * written or taken out (one undo step), and the doors of buildings logic can name.
 */

import type { EditCommand } from './commands.ts';
import { newId } from './ids.ts';
import { SIDE_DIRS, coreCatalog, type Side, type TileCatalog } from '../map/catalog.ts';
import { buildOccupancy, resolveEdge } from '../map/geometry.ts';
import { expandSetPieces, piecesFor, setPiecePartOf, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { MapDocument, MapEntity } from '../map/schema.ts';
import { OPENING_BITS } from '../sim/constants.ts';
import type { LogicRule, ScenarioLogic } from '../map/logic.ts';
import type { EdgeTarget } from './operations.ts';
import { bayName } from './bayNames.ts';
import { mapBayAt, mapBayEdgeAt } from './building.ts';
import { STOREY } from './buildingShapes.ts';
import { buildingAt } from './buildTool.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;

/** The buttons on the wall's card: what each quick button puts in the wall (a building's edge style; Gap leaves it open). */
export const WALL_CARD_OPENINGS = [
  { id: 'door', label: 'Door', style: 'door' },
  { id: 'double', label: 'Double door', style: 'door_arched' },
  { id: 'window', label: 'Window', style: 'window' },
  { id: 'arch', label: 'Arch', style: 'arch' },
  { id: 'slit', label: 'Firing slit', style: 'slit' },
  { id: 'gap', label: 'Gap', style: 'open' },
] as const;

/** How a door opens, as the card's "Opened by" says it. */
export type DoorOpener = { kind: 'near' } | { kind: 'press' } | { kind: 'locked' } | { kind: 'button'; button: string };

/** The rule the card writes for "Opened by: a button" is named so (and found again by its shape). */
export const OPENER_RULE_NAME = 'Opens the door';

/** Whether a rule is one the card made for "Opened by": WHEN a button is pressed, DO toggle this door, nothing else. */
const isOpenerRule = (r: LogicRule, doorId: string): boolean =>
  r.when.event === 'button_pressed' && !!r.when.target && r.if.length === 0 && r.do.length === 1 && r.do[0]!.type === 'door_toggle' && r.do[0]!.target === doorId;

/** The button whose rule opens this door (the card's "Opened by: a button"), or null. */
export function doorButton(logic: ScenarioLogic, doorId: string): string | null {
  return logic.rules.find((r) => isOpenerRule(r, doorId))?.when.target ?? null;
}

/** How a door opens, from its fields and the map's rules. */
export function doorOpener(logic: ScenarioLogic, doorId: string | null, door: { auto: boolean; locked: boolean }): DoorOpener {
  const button = doorId ? doorButton(logic, doorId) : null;
  if (button) return { kind: 'button', button };
  if (door.locked) return { kind: 'locked' };
  return door.auto ? { kind: 'near' } : { kind: 'press' };
}

/** The door's fields for an opener: a button's door is locked (only its rule opens it), the rest as they say. */
export function openerFields(o: DoorOpener): { auto: boolean; locked: boolean } {
  if (o.kind === 'near') return { auto: true, locked: false };
  if (o.kind === 'press') return { auto: false, locked: false };
  return { auto: false, locked: true };
}

/**
 * The map's logic with the door's opener rule set: any rule the card made for it goes, and for a button a new one
 * (WHEN the button is pressed, DO toggle the door). Null when nothing changes.
 */
export function openerLogicCommand(doc: MapDocument, doorId: string, button: string | null, name = OPENER_RULE_NAME): EditCommand | null {
  const before = doc.logic;
  const rules = before.rules.filter((r) => !isOpenerRule(r, doorId));
  if (button) rules.push({ id: newId('rule'), name, enabled: true, once: false, when: { event: 'button_pressed', target: button }, if: [], do: [{ type: 'door_toggle', target: doorId, value: 0, text: '', state: '' }] } as LogicRule);
  if (rules.length === before.rules.length && rules.every((r, i) => r === before.rules[i])) return null;
  return { kind: 'setLogic', before, after: { ...before, rules } };
}

/** The tile cell side a door entity stands in: the side's middle at its level, the door across it. */
export function tileSideMiddle(doc: MapDocument, t: EdgeTarget): { x: number; y: number; z: number; yaw: number } {
  const { cellSize, levelHeight } = doc.classicStructure;
  const [dx, dy] = SIDE_DIRS[t.side];
  return { x: t.cell[0] * cellSize + (dx * cellSize) / 2, y: t.cell[2] * levelHeight, z: t.cell[1] * cellSize + (dy * cellSize) / 2, yaw: dx ? Math.PI / 2 : 0 };
}

/** The door entity standing in a tile's side (doors that fit themselves hang in its middle), or null. */
export function tileSideDoor(doc: MapDocument, t: EdgeTarget): Door | null {
  const m = tileSideMiddle(doc, t);
  const across = (yaw: number) => Math.abs(Math.sin(yaw)) > 0.7;
  for (const e of doc.entities) {
    if (e.kind !== 'door') continue;
    if (Math.abs(e.position[1] - m.y) > 0.05 || across(e.yaw) !== across(m.yaw)) continue;
    if (Math.hypot(e.position[0] - m.x, e.position[2] - m.z) <= 0.6) return e;
  }
  return null;
}

/** What a tile's side is built as (its own choice, else the tile's: the resolved edge), `none` where nothing stands. */
export function tileSideStyle(doc: MapDocument, t: EdgeTarget, catalog: TileCatalog = coreCatalog): string {
  const { cells } = buildOccupancy(doc, catalog);
  return resolveEdge(cells, t.cell[0], t.cell[1], t.cell[2], t.side);
}

/** Tile doorway styles a door entity hangs in. */
export const TILE_DOORWAYS: ReadonlySet<string> = new Set(['door', 'door_arched', 'door_room', 'door_gothic', 'door_round']);

/**
 * Whether the bots' routes can keep out of a door while it is shut: they tell so many openings of a map apart (sim/scenario.ts
 * openings, OPENING_BITS), the first doors in it. One past those they take for an open way, and walk up to it in vain
 * while it is locked. `played`: the map with its set pieces expanded; a door that isn't in it counts as known.
 */
export function routesKnowDoor(played: Pick<MapDocument, 'entities'>, id: string): boolean {
  return played.entities.filter((e) => e.kind === 'door').findIndex((e) => e.id === id) < OPENING_BITS;
}

/** A side's name in words: "north side of C4" (the bay its middle faces), else of the cell. */
export function sideWords(doc: MapDocument, x: number, z: number, side: Side): string {
  const SIDE = { N: 'north', E: 'east', S: 'south', W: 'west' } as const;
  const e = mapBayEdgeAt(x, z);
  return `${SIDE[side]} side of ${bayName(doc, e.bay[0], e.bay[1]) ?? `bay ${e.bay[0]},${e.bay[1]}`}`;
}

/**
 * The doors of buildings that logic can name (v66: a door set on the wall's card has a ref, so its id in play stays
 * `sp_<placement>_d<ref>`): their ids and labels ("Door in Gatehouse (north side of C4)"), for the rules' target lists.
 */
export function buildingDoorTargets(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): { id: string; label: string }[] {
  if (!doc.setPieces?.length) return [];
  const out: { id: string; label: string }[] = [];
  const names = new Map((doc.setPieces ?? []).map((p) => [p.id, p.piece] as const));
  const defs = piecesFor(doc, library);
  for (const e of expandSetPieces(doc, library).map.entities) {
    if (e.kind !== 'door') continue;
    const of = setPiecePartOf(e.id);
    if (!of?.ref) continue;
    const yaw = Math.abs(Math.sin(e.yaw)) > 0.7;
    // The door stands on the line between two bays: name it by the bay on its south or west and that bay's side.
    // (Where only the bay on the other side is the building's, by that one: the wall's card names the same wall by
    // the building's own bay, and one wall has one name. The house walkthrough, 2026-12-12.)
    let side: Side = yaw ? 'E' : 'N';
    let [x, z] = yaw ? [e.position[0] - 0.5, e.position[2]] : [e.position[0], e.position[2] - 0.5];
    const level = Math.round(e.position[1] / STOREY);
    const own = (px: number, pz: number) => !!buildingAt(doc, ...mapBayAt(px, pz), level, library);
    const [ox, oz] = yaw ? [e.position[0] + 0.5, e.position[2]] : [e.position[0], e.position[2] + 0.5];
    if (!own(x, z) && own(ox, oz)) {
      side = yaw ? 'W' : 'S';
      [x, z] = [ox, oz];
    }
    out.push({ id: e.id, label: `Door in ${defs.get(names.get(of.placement) ?? '')?.displayName ?? 'a building'} (${sideWords(doc, x, z, side)})` });
  }
  return out;
}
