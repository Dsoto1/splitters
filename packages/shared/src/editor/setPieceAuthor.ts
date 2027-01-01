/**
 * Edits to a map's own set piece definition (docs/BUILDING_KIT.md, "Edit the piece: every copy"): pure and
 * undoable like the rest of editor/operations.ts. They change the definition the map carries (`setPieceDefs`, a
 * `local.*` piece), so every copy follows; shipped pieces (content/setpieces/) are never edited, and neither is a
 * building (its parts are derived from it: the Build tool edits it).
 *
 * - "Use style role": parts that wear a literal material take a role (stone, trim, floor, …) instead, so the map's
 *   style (or the copy's own) paints them. Paint on one part of one copy (`overrides.paint`) still wins over it.
 * - "Make option from parts": the chosen parts go under a new named option, on by default, so each copy's inspector
 *   can switch them off together (removable ornament). A copy that says nothing keeps every part.
 * - "Replace": a prop the piece is made of becomes another one, as Replace all does it for the props on the map.
 * - "Use your library's version": the map's version replaced by the one in the player's library, where that is another
 *   one. Placing a copy never does it: the map's version is the one that is shown, checked and placed.
 *
 * - "Walls that wear the style's trim": upright blocks marked as walls, on the sides chosen (editor/wallTrim.ts).
 *
 * No map format change but for that mark: roles (v27), options and `when` (v42/v49) are fields a map could always carry.
 */
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { canonicalJson } from '../map/identity.ts';
import { SET_PIECE_MATERIAL_ROLES, SetPieceDefinition, type MapDocument, type SetPieceMaterialRole, type SetPieceOption, type SetPiecePart, type WallFace, type SetPiecePlacement } from '../map/schema.ts';
import { checkSetPieceDefinition } from '../map/setPieceCheck.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import type { SetPieceLibrary } from '../map/setPieces.ts';
import { isBuilding } from './building.ts';
import { wallMarkIdle } from './wallTrim.ts';
import { copyInPlace, structureCopies } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { checkLayout, levelName, propSwap, type ReplaceSize } from './operations.ts';

/** A material given as itself (not a role): a library material and its tint. */
export interface LiteralMaterial {
  material: string;
  tint: string | null;
}

/** A literal material a definition's parts wear, and those parts (by index). */
export interface DefinitionMaterial extends LiteralMaterial {
  parts: number[];
}

type TileSurfaces = NonNullable<Extract<SetPiecePart, { kind: 'tile' }>['surfaces']>;
const same = (a: LiteralMaterial, b: LiteralMaterial) => a.material === b.material && (a.tint ?? null) === (b.tint ?? null);
const key = (m: LiteralMaterial) => `${m.material}|${m.tint ?? ''}`;

/** The literal materials a part wears: a tile part's surfaces given as materials, a block's material. */
export function partLiteralMaterials(part: SetPiecePart): LiteralMaterial[] {
  const out: LiteralMaterial[] = [];
  const add = (m: LiteralMaterial) => {
    if (!out.some((x) => same(x, m))) out.push({ material: m.material, tint: m.tint ?? null });
  };
  if (part.kind === 'tile') {
    for (const v of Object.values(part.surfaces ?? {})) if (v && 'material' in v) add(v);
  } else if (part.kind === 'block' && typeof part.material === 'string') add({ material: part.material, tint: part.tint ?? null });
  return out;
}

/** Every literal material in a definition with the parts that wear it, most worn first (ties in the order met). */
export function definitionMaterials(def: Pick<SetPieceDefinition, 'parts'>): DefinitionMaterial[] {
  const out = new Map<string, DefinitionMaterial>();
  def.parts.forEach((part, i) => {
    for (const m of partLiteralMaterials(part)) {
      const k = key(m);
      const e = out.get(k) ?? { ...m, parts: [] };
      e.parts.push(i);
      out.set(k, e);
    }
  });
  return [...out.values()].sort((a, b) => b.parts.length - a.parts.length);
}

/**
 * Why a definition can't be edited here (shipped, a building, not carried by the map), or null when it can. The same
 * rule the inspector uses to offer these edits: a map's own (`local.*`) piece in its `setPieceDefs`, not a building.
 */
export function definitionEditRefusal(doc: Pick<MapDocument, 'setPieceDefs'>, defId: string): string | null {
  if (!defId.startsWith('local.')) return 'shipped set pieces are not edited: Save as set piece makes one of your own';
  const def = doc.setPieceDefs?.find((d) => d.id === defId);
  if (!def) return `the map carries no set piece ${defId}`;
  if (def.building || def.family === 'building') return 'a building is edited with the Build tool';
  return null;
}

/** The command that puts one changed definition in place of the map's copy (one undo step), checked first. */
function replaceDef(doc: MapDocument, def: SetPieceDefinition): EditCommand | { error: string } {
  const parsed = SetPieceDefinition.safeParse(def);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'the piece would not be valid' };
  const problems = checkSetPieceDefinition(parsed.data);
  if (problems.length) return { error: problems[0]! };
  const before = doc.setPieceDefs ?? null;
  return { kind: 'setSetPieceDefs', before, after: (before ?? []).map((d) => (d.id === def.id ? parsed.data : d)) };
}

/**
 * "Use style role": in the map's own piece `defId`, the literal material `from` (and its tint) becomes `role` on the
 * parts that wear it (only those of `parts`, when given): a tile part's surfaces in it, a block's material (its tint
 * left to the role). Every copy then takes that role from its style; paint on one part of one copy stays and wins.
 */
export function useStyleRoleCommand(doc: MapDocument, defId: string, from: LiteralMaterial, role: SetPieceMaterialRole, parts?: readonly number[]): EditCommand | { error: string } {
  const why = definitionEditRefusal(doc, defId);
  if (why) return { error: why };
  if (!(SET_PIECE_MATERIAL_ROLES as readonly string[]).includes(role)) return { error: `${role} is not a material role` };
  const def = doc.setPieceDefs!.find((d) => d.id === defId)!;
  const only = parts ? new Set(parts) : null;
  let changed = 0;
  const next = def.parts.map((part, i): SetPiecePart => {
    if (only && !only.has(i)) return part;
    if (part.kind === 'tile' && part.surfaces) {
      let hit = false;
      const surfaces: TileSurfaces = {};
      for (const [slot, v] of Object.entries(part.surfaces) as [keyof TileSurfaces, TileSurfaces[keyof TileSurfaces]][]) {
        if (v && 'material' in v && same(v, from)) {
          surfaces[slot] = { role };
          hit = true;
        } else if (v) surfaces[slot] = v;
      }
      if (!hit) return part;
      changed++;
      return { ...part, surfaces };
    }
    if (part.kind === 'block' && typeof part.material === 'string' && same({ material: part.material, tint: part.tint ?? null }, from)) {
      changed++;
      return { ...part, material: { role }, tint: null };
    }
    return part;
  });
  if (!changed) return { error: only ? 'none of the chosen parts wears that material' : 'no part wears that material' };
  return replaceDef(doc, { ...def, parts: next });
}

/** Which faces of a block are walls, as a mapmaker says it: by its long sides, whichever way it lies. */
export const WALL_SIDES = ['both', 'one', 'other', 'all'] as const;
export type WallSides = (typeof WALL_SIDES)[number];
export const WALL_SIDES_LABELS: Readonly<Record<WallSides, string>> = { both: 'Both long sides', one: 'One long side', other: 'The other long side', all: 'All round' };
/** Those faces of a block this size, in its own frame. */
export function wallFacesFor(size: readonly [number, number, number], sides: WallSides): WallFace[] {
  const [one, other]: [WallFace, WallFace] = size[0] >= size[2] ? ['front', 'back'] : ['right', 'left'];
  return sides === 'all' ? ['front', 'back', 'left', 'right'] : sides === 'both' ? [one, other] : [sides === 'one' ? one : other];
}

/** The sides the walls marked among these blocks have, where they all have the same (null: none marked, or not alike). */
export function wallSidesOf(blocks: readonly Pick<Extract<SetPiecePart, { kind: 'block' }>, 'size' | 'wall'>[]): WallSides | null {
  const marked = blocks.filter((b) => b.wall);
  const has = (s: WallSides) => marked.every((b) => [...wallFacesFor(b.size, s)].sort().join() === [...b.wall!.faces].sort().join());
  return marked.length ? (WALL_SIDES.find(has) ?? null) : null;
}

/**
 * (STYLE-TRIM F1) In the map's own piece `defId`, the blocks among `parts` (none given: every block that can be) marked as
 * walls on these sides, or the mark taken off (`sides` null): every copy's style then dresses them with its trim
 * (editor/wallTrim.ts), drawn only. Says how many, and why the chosen ones that can't be walls were left.
 */
export function markWallsCommand(doc: MapDocument, defId: string, sides: WallSides | null, parts?: readonly number[]): { command: EditCommand; marked: number; left: string[] } | { error: string } {
  const why = definitionEditRefusal(doc, defId);
  if (why) return { error: why };
  const def = doc.setPieceDefs!.find((d) => d.id === defId)!;
  const only = parts?.length ? new Set(parts) : null;
  const left: string[] = [];
  let marked = 0;
  const next = def.parts.map((part, i): SetPiecePart => {
    if (part.kind !== 'block' || (only && !only.has(i))) return part;
    const { wall, ...bare } = part;
    if (!sides) {
      if (wall) marked++;
      return wall ? bare : part;
    }
    const idle = wallMarkIdle(part);
    if (idle) {
      if (only) left.push(idle);
      return part;
    }
    const faces = wallFacesFor(part.size, sides);
    if (wall && wall.faces.length === faces.length && faces.every((f) => wall.faces.includes(f))) return part;
    marked++;
    return { ...part, wall: { faces } };
  });
  if (!marked) return { error: left.length ? `it can't be a wall: ${left[0]}` : sides ? 'no block here to mark that isn’t already' : 'nothing here is marked as a wall' };
  const command = replaceDef(doc, { ...def, parts: next });
  return 'error' in command ? command : { command, marked, left };
}

/** An option's name from its label: camelCase letters and digits ("Gold ornament" → goldOrnament), free in the piece. */
export function optionNameFor(label: string, taken: readonly string[]): string {
  const words = label
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  let base = words.map((w, i) => (i ? w[0]!.toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join('');
  base = base.replace(/^[0-9]+/, '');
  base = base.charAt(0).toLowerCase() + base.slice(1);
  if (!base) base = 'option';
  base = base.slice(0, 28);
  let name = base;
  for (let n = 2; taken.includes(name); n++) name = `${base}${n}`;
  return name;
}

/**
 * "Make option from parts": in the map's own piece `defId`, a new option labelled `label` (choices On, the default,
 * and Off), and `parts` in the piece only while it is On (their `when`). A copy that leaves the option unset keeps
 * every part as it was; its inspector's Options row switches the group off. Some part must stay out of the option.
 */
export function makeOptionCommand(doc: MapDocument, defId: string, parts: readonly number[], label: string): { command: EditCommand; option: SetPieceOption } | { error: string } {
  const why = definitionEditRefusal(doc, defId);
  if (why) return { error: why };
  const def = doc.setPieceDefs!.find((d) => d.id === defId)!;
  const text = label.trim().slice(0, 40);
  if (!text) return { error: 'name the option (for example Ornament)' };
  const pick = new Set(parts);
  if (!pick.size) return { error: 'choose the parts that go in the option' };
  for (const i of pick) if (!Number.isInteger(i) || i < 0 || i >= def.parts.length) return { error: `the piece has no part ${i}` };
  if (pick.size === def.parts.length) return { error: 'leave at least one part out of the option (switched off, a piece needs something left)' };
  if ((def.options?.length ?? 0) >= 8) return { error: 'a piece has at most 8 options' };
  const option: SetPieceOption = {
    name: optionNameFor(text, (def.options ?? []).map((o) => o.name)),
    label: text,
    choices: [
      { value: 'on', label: 'On' },
      { value: 'off', label: 'Off' },
    ],
  };
  const next = def.parts.map((part, i): SetPiecePart => (pick.has(i) ? ({ ...part, when: { ...(part.when ?? {}), [option.name]: 'on' } } as SetPiecePart) : part));
  const command = replaceDef(doc, { ...def, options: [...(def.options ?? []), option], parts: next });
  return 'error' in command ? command : { command, option };
}

/** The props a piece is made of: each model with its parts, the most parts first. */
export function definitionProps(def: Pick<SetPieceDefinition, 'parts'>): { model: string; parts: number[] }[] {
  const out = new Map<string, number[]>();
  def.parts.forEach((part, i) => part.kind === 'prop' && out.set(part.model, [...(out.get(part.model) ?? []), i]));
  return [...out].map(([model, parts]) => ({ model, parts })).sort((a, b) => b.parts.length - a.parts.length);
}

/**
 * "Replace all" for a prop inside the map's own piece `defId`: every part of model `from` (only those of `parts`, when
 * given) becomes `to`, where it stands, turned and sized by the rules of the map's own (operations.ts
 * replacePropsCommand). Every copy follows, and keeps what is its own: a part it leaves out stays left out.
 */
export function replacePiecePropsCommand(doc: MapDocument, defId: string, from: string, to: string, size: ReplaceSize = 'height', turn = 0, parts?: readonly number[]): EditCommand | { error: string } {
  const why = definitionEditRefusal(doc, defId);
  if (why) return { error: why };
  const swap = propSwap(from, to, size, turn);
  if (!swap) return { error: 'choose another prop to put in its place' };
  const def = doc.setPieceDefs!.find((d) => d.id === defId)!;
  const only = parts ? new Set(parts) : null;
  let changed = 0;
  const next = def.parts.map((part, i): SetPiecePart => {
    if (part.kind !== 'prop' || part.model !== from || (only && !only.has(i))) return part;
    changed++;
    return swap(part);
  });
  if (!changed) return { error: only ? 'none of the chosen parts is that prop' : 'the piece has no such prop' };
  return replaceDef(doc, { ...def, parts: next });
}

// ---------------------------------------------------------------- your library's version

/** A definition's content as text, whatever order its keys are in (once per definition: an edit makes a new one). */
const contents = new WeakMap<SetPieceDefinition, string>();
function contentOf(def: SetPieceDefinition): string {
  const text = contents.get(def) ?? canonicalJson(def);
  contents.set(def, text);
  return text;
}

/**
 * The map's own fixed pieces that `library` holds in another version: id → the library's. Which of the two is newer
 * nothing says: a fixed piece has no rev, as a building has (newerInLibrary).
 */
export function otherInLibrary(map: Pick<MapDocument, 'setPieceDefs'>, library: ReadonlyMap<string, SetPieceDefinition>): Map<string, SetPieceDefinition> {
  const out = new Map<string, SetPieceDefinition>();
  for (const def of map.setPieceDefs ?? []) {
    const own = library.get(def.id);
    if (own && own !== def && !isBuilding(own) && !isBuilding(def) && contentOf(own) !== contentOf(def)) out.set(def.id, own);
  }
  return out;
}

const cm = (v: number): number => Math.round(v * 100) / 100 + 0;
/** Where a part stands (its kind with it), and what stands there. */
const spotOf = (part: SetPiecePart): string => `${part.kind} ${(part.kind === 'tile' ? [part.x, part.y, part.z] : part.position).map(cm).join()}`;
const thingOf = (part: SetPiecePart): string => `${spotOf(part)} ${part.kind === 'tile' ? part.tile : part.kind === 'block' ? part.size.map(cm).join() : part.kind === 'prop' ? part.model : ''}`;

/** The number each part of one version has in another: the same thing's on the same spot, else that of what stands there now (none: undefined). */
function numbersIn(from: readonly SetPiecePart[], was: readonly SetPiecePart[]): (number | undefined)[] {
  const now: (number | undefined)[] = was.map(() => undefined);
  for (const key of [thingOf, spotOf]) {
    const taken = new Set(now);
    const there = new Map<string, number[]>();
    from.forEach((part, j) => taken.has(j) || there.set(key(part), [...(there.get(key(part)) ?? []), j]));
    was.forEach((part, i) => (now[i] ??= there.get(key(part))?.shift()));
  }
  return now;
}

/**
 * What a copy holds by part number (its paint, the parts left out) in another version of the piece, `now` the numbers
 * its parts have there (numbersIn): what was on a part that is gone goes with it, and so does an option's choice the
 * version hasn't got.
 */
function heldInVersion(p: SetPiecePlacement, now: readonly (number | undefined)[], def: SetPieceDefinition): SetPiecePlacement {
  if (!p.overrides) return p;
  const { overrides, ...rest } = p;
  const { hide: _hide, paint: _paint, options: _options, ...kept } = overrides;
  const hide = (overrides.hide ?? []).flatMap((i) => (typeof i === 'number' ? (now[i] ?? []) : [])).sort((a, b) => a - b);
  const paint = Object.entries(overrides.paint ?? {}).flatMap(([i, style]) => (now[Number(i)] === undefined ? [] : [[String(now[Number(i)]), style] as const]));
  const options = Object.entries(overrides.options ?? {}).filter(([name, value]) => def.options?.some((o) => o.name === name && o.choices.some((c) => c.value === value)));
  const next = { ...kept, ...(hide.length ? { hide } : {}), ...(paint.length ? { paint: Object.fromEntries(paint) } : {}), ...(options.length ? { options: Object.fromEntries(options) } : {}) };
  return Object.keys(next).length ? { ...rest, overrides: next } : rest;
}

/**
 * "Use your library's version": the map's own fixed piece replaced by `from`, the library's version of it, under every
 * copy, as one undo step. The copies stay where they stand (a mirrored one too, where the piece got wider or narrower)
 * and keep what is theirs (heldInVersion). Refused, naming the copy, where one wouldn't fit any more.
 */
export function useLibraryPieceCommand(doc: MapDocument, from: SetPieceDefinition, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces()): EditCommand | { error: string } {
  const before = doc.setPieceDefs ?? [];
  const was = before.find((d) => d.id === from.id);
  if (!was) return { error: `the map carries no set piece ${from.id}` };
  if (isBuilding(was) || isBuilding(from)) return { error: 'a building takes your library\'s version with Update to rev N' };
  const now = numbersIn(from.parts, was.parts);
  const copies = structureCopies(doc, from.id);
  const after = copies.map((p) => heldInVersion(copyInPlace(p, was, from), now, from));
  const command: EditCommand = {
    kind: 'batch',
    commands: [
      { kind: 'setSetPieceDefs', before, after: before.map((d) => (d === was ? from : d)) },
      { kind: 'updateSetPieces', before: copies, after },
    ],
  };
  const next = applyCommand(doc, command);
  const all = checkLayout(next, { setPieces: after }, [], catalog, library);
  if (all.ok) return command;
  for (const p of after) {
    const one = checkLayout(next, { setPieces: [p] }, [], catalog, library);
    if (!one.ok) return { error: `${after.length > 1 ? `the copy at ${p.x}, ${p.y} on ${levelName(p.z)}` : 'its copy'} wouldn't fit: ${one.reason}` };
  }
  return { error: all.reason };
}
