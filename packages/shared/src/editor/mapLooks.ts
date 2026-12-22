/**
 * A map's own looks ("My styles" in MapMaker; `lookDefs`, format v47) go where the pieces that wear them go, so a map
 * plays anywhere. A kit set piece names its look on the copy (`pack`); a building names its style and its storeys' in
 * its definition (v69, docs/MAPMAKER_DRESS.md section 6), so every copy wears them. Everything that deletes, copies,
 * places, updates or saves pieces asks here which looks they wear. (Until 2026-12-22 most of it read the copy's only:
 * deleting any set piece took the look off every building that wore it.)
 */
import { MAX_MAP_LOOK_DEFS, type MapDocument, type SetPieceDefinition, type SetPieceLookDef, type SetPiecePlacement } from '../map/schema.ts';
import type { EditCommand } from './commands.ts';

type Wears = Pick<SetPieceDefinition, 'building'>;

/** (v69) The styles a building's definition names: its own and its storeys'. */
export const buildingStyles = (d: Wears): string[] => (d.building ? [d.building.style, ...d.building.storeys.map((s) => s.style)].filter((x): x is string => !!x) : []);

/** The ids of the looks these pieces wear: each copy's own, and those the definitions name. */
export function looksWorn(placements: readonly Pick<SetPiecePlacement, 'pack'>[], defs: readonly Wears[]): Set<string> {
  return new Set([...placements.map((p) => p.pack).filter((x): x is string => !!x), ...defs.flatMap(buildingStyles)]);
}

/** Of `looks` (a map's, your library's), those a definition names: what goes with it. */
export function looksOf(def: Wears, looks: Iterable<SetPieceLookDef>): SetPieceLookDef[] {
  const named = new Set(buildingStyles(def));
  return [...looks].filter((l) => named.has(l.id));
}

const TOO_MANY = { error: `a map holds at most ${MAX_MAP_LOOK_DEFS} looks of its own` };

/**
 * The command that makes a map's looks fit the pieces and definitions it holds after a change (`then`): each of `put`
 * that one of them names goes in (in the place of the map's look of the same id), and a look none of them names leaves.
 * Null: nothing changes.
 */
export function mapLooksCommand(doc: Pick<MapDocument, 'lookDefs'>, then: Pick<MapDocument, 'setPieces' | 'setPieceDefs'>, put: readonly SetPieceLookDef[] = []): EditCommand | { error: string } | null {
  const before = doc.lookDefs ?? null;
  const used = looksWorn(then.setPieces ?? [], then.setPieceDefs ?? []);
  const next = new Map([...(before ?? []), ...put].map((l) => [l.id, l]));
  const list = [...next.values()].filter((l) => used.has(l.id));
  if (list.length > MAX_MAP_LOOK_DEFS) return TOO_MANY;
  const after = list.length ? list : null;
  return JSON.stringify(after) === JSON.stringify(before) ? null : { kind: 'setLookDefs', before, after };
}

/** Looks that come into a map with pieces (pasted, placed). The map's own look of the same id stays as it is: other pieces may wear it. Null: it has them all. */
export function addLooksCommand(doc: Pick<MapDocument, 'lookDefs'>, looks: readonly SetPieceLookDef[]): EditCommand | { error: string } | null {
  const before = doc.lookDefs ?? null;
  const put = looks.filter((l) => !before?.some((x) => x.id === l.id));
  if (!put.length) return null;
  const after = [...(before ?? []), ...put];
  return after.length > MAX_MAP_LOOK_DEFS ? TOO_MANY : { kind: 'setLookDefs', before, after };
}

/** The looks a structure names, brought into the map with it from `library` where the map hasn't got them. */
export const bringLooksCommand = (doc: Pick<MapDocument, 'lookDefs'>, def: Wears, library: Iterable<SetPieceLookDef>): EditCommand | { error: string } | null => addLooksCommand(doc, looksOf(def, library));
