/**
 * Looks of your own (docs/MAPMAKER_PAINTING_PLAN.md, Phase 5, "Saved looks"; map format v47): a set piece's look as
 * it shows, saved under a name ("Save as my look…"), kept in your browser library and, once a placement uses it, in
 * the map's `lookDefs`, so the map plays anywhere. A look is roles (question 7a) and a building's trim, so it fits any set piece; paint
 * on single parts stays with its placement. The layers stay as they were: the base theme, then the look, then your
 * paint. A role no layer gives is left out of a saved look, so it keeps following the theme: saving and switching to
 * the look never changes how the piece looks (no silent swaps). A building in a style that gives more than roles is
 * the exception: the dialog says so before it saves (lookLossNote).
 */
import { SET_PIECE_ROLES, type MapDocument, type SetPieceDefinition, type SetPieceLookDef, type SetPiecePlacement, type SetPieceRoleValues } from '../map/schema.ts';
import { piecesFor, placementPack, setPieceParts, setPieceTrim, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { buildingPostLook, derivationOf } from './building.ts';
import { dressBuildingCommand, POST_LOOK_LABELS, setPostsCommand, structureCopies } from './buildTool.ts';
import { buildingStyles, mapLooksCommand } from './mapLooks.ts';
import { dressCopyCommand } from './ownCopy.ts';
import { asOne, buildingId, isOne, parted } from './parting.ts';

/** Your own looks' ids start with this (shipped role packs never do). */
export const MY_LOOK_PREFIX = 'my_';
export const isMyLook = (id: string | undefined): boolean => !!id?.startsWith(MY_LOOK_PREFIX);

/** `my_<name>` for a display name, free by `taken` (a name taken gets _2, _3…). */
export function lookIdFor(name: string, taken: (id: string) => boolean): string {
  const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 29) || 'look';
  const id = `${MY_LOOK_PREFIX}${slug}`;
  if (!taken(id)) return id;
  for (let i = 2; ; i++) {
    const next = `${MY_LOOK_PREFIX}${slug.slice(0, 29 - String(i).length - 1)}_${i}`;
    if (!taken(next)) return next;
  }
}

/** A display name tidied: trimmed, single spaces, at most 48 characters (empty: null). */
export function lookName(name: string): string | null {
  const n = name.replace(/\s+/g, ' ').trim().slice(0, 48);
  return n || null;
}

/**
 * What a placement's look is now, as roles: each role's value from your paint across the piece, else its look, else
 * the piece's own. A role none of them gives is left out (it follows the theme), so a placement switched to the saved
 * look shows exactly what it showed.
 */
export function placementLookRoles(doc: MapDocument, p: SetPiecePlacement, def: SetPieceDefinition, library: SetPieceLibrary): SetPieceRoleValues {
  const pack = placementPack(p, doc.classicStructure.theme, withMapLooks(doc, library), def);
  const out: Record<string, unknown> = {};
  for (const role of SET_PIECE_ROLES) {
    const v = p.overrides?.roles?.[role] ?? def.building?.roles?.[role] ?? pack?.roles[role] ?? def.roles?.[role];
    if (v !== undefined) out[role] = v;
  }
  return out as SetPieceRoleValues;
}

/** How many of the map's placements wear a look. */
export const lookUses = (doc: Pick<MapDocument, 'setPieces' | 'setPieceDefs'>, id: string): number => {
  const styled = new Set((doc.setPieceDefs ?? []).filter((d) => buildingStyles(d).includes(id)).map((d) => d.id));
  return (doc.setPieces ?? []).filter((p) => p.pack === id || (!p.pack && styled.has(p.piece))).length;
};

/**
 * The commands that make the map's placements `after` (replacing those with the same ids) and its looks fit them, with
 * `look` put in (replacing a copy of the same id): only the looks something in the map names stay.
 */
function placementsAndLooks(doc: MapDocument, before: SetPiecePlacement[], after: SetPiecePlacement[], look?: SetPieceLookDef): EditCommand | { error: string } {
  const byId = new Map(after.map((p) => [p.id, p]));
  const all = (doc.setPieces ?? []).map((p) => byId.get(p.id) ?? p);
  const looks = mapLooksCommand(doc, { setPieces: all, setPieceDefs: doc.setPieceDefs }, look ? [look] : []);
  if (looks && 'error' in looks) return looks;
  const commands: EditCommand[] = looks ? [looks] : [];
  if (before.length) commands.push({ kind: 'updateSetPieces', before, after });
  return { kind: 'batch', commands };
}

/**
 * Put placements in a look (`pack`: a shipped role pack, one of your own, or '' for the map theme's). A look of your
 * own goes into the map with them (`look`: its definition; it replaces the map's copy of the same id, so the map's
 * copy matches your library's), and looks nothing wears any more leave the map. Your paint on them stays (it sits
 * above the look). `only`: on a linked copy of a building, that copy alone (ownCopy.ts). One undo step.
 */
export function applyLookCommand(doc: MapDocument, ids: readonly string[], pack: string, opts: { look?: SetPieceLookDef; library: SetPieceLibrary; only?: boolean }): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, opts.library, (one) => applyLookCommand(one, [...new Set(ids.map((id) => buildingId(doc, id, opts.library)))], pack, opts));
  const set = new Set(ids);
  const before = (doc.setPieces ?? []).filter((p) => set.has(p.id));
  if (!before.length) return { error: 'select one or more set pieces first' };
  if (isMyLook(pack) && !opts.look && !doc.lookDefs?.some((l) => l.id === pack)) return { error: `the look ${pack} is not in your library or this map` };
  if (pack && !isMyLook(pack) && !opts.library.packs.has(pack)) return { error: `unknown look ${pack}` };
  // (v69) A building takes the look as its style: stored with the building, so every copy wears it and a saved
  // structure keeps it. Kit set pieces keep it on the copy, as before.
  const pieces = piecesFor(doc, opts.library);
  const commands: EditCommand[] = [];
  let cur = doc;
  for (const p of before) {
    if (!pieces.get(p.piece)?.building) continue;
    const r = (opts.only ? dressCopyCommand : dressBuildingCommand)(cur, p.id, { style: pack || null }, opts.library);
    if ('error' in r && opts.only) return r;
    if ('error' in r) continue;
    commands.push(r.command);
    cur = applyCommand(cur, r.command);
  }
  const kits = (cur.setPieces ?? []).filter((p) => set.has(p.id) && !piecesFor(cur, opts.library).get(p.piece)?.building);
  const after = kits.map((p) => {
    const { pack: _old, ...rest } = p;
    void _old;
    return pack ? { ...rest, pack } : rest;
  });
  const rest = placementsAndLooks(cur, kits, after, opts.look?.id === pack ? opts.look : undefined);
  if ('error' in rest) return rest;
  return commands.length ? { kind: 'batch', commands: [...commands, rest] } : rest;
}

/**
 * (MapMaker 3.3) Put one storey of a building in a style (`style`: a shipped one, one of your own, or '' for the
 * building's own style again). Stored with the building on that storey, so every linked copy wears it; a style of your
 * own goes into the map with it (`look`), and looks nothing wears any more leave. Paint stays on top. One undo step.
 */
export function applyStoreyStyleCommand(doc: MapDocument, id: string, storey: number, style: string, opts: { look?: SetPieceLookDef; library: SetPieceLibrary }): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, opts.library, (one) => applyStoreyStyleCommand(one, buildingId(doc, id, opts.library), storey, style, opts));
  if (isMyLook(style) && !opts.look && !doc.lookDefs?.some((l) => l.id === style)) return { error: `the style ${style} is not in your library or this map` };
  if (style && !isMyLook(style) && !opts.library.packs.has(style)) return { error: `unknown style ${style}` };
  const r = dressBuildingCommand(doc, id, { storeys: { [storey]: style || null } }, opts.library);
  if ('error' in r) return r;
  const cur = applyCommand(doc, r.command);
  const looks = placementsAndLooks(cur, [], [], opts.look?.id === style ? opts.look : undefined);
  if ('error' in looks) return looks;
  const rest = looks.kind === 'batch' ? looks.commands : [looks];
  return rest.length ? { kind: 'batch', commands: [r.command, ...rest] } : r.command;
}

/**
 * Save as my look: placement `id`'s look as it shows (placementLookRoles) under `name`, as look `lookId` (a new one, or
 * one of yours to update: every placement wearing it changes with it). The placement then wears it, its paint across
 * the piece folded into the look (so it shows the same); paint on single parts stays. Returns the look (for your
 * library) and the command (one undo step).
 */
export function saveLookCommand(
  doc: MapDocument,
  id: string,
  name: string,
  lookId: string,
  library: SetPieceLibrary,
): { look: SetPieceLookDef; command: EditCommand } | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => saveLookCommand(one, buildingId(doc, id, library), name, lookId, library));
  const p = (doc.setPieces ?? []).find((x) => x.id === id);
  if (!p) return { error: `no set piece ${id}` };
  const def = piecesFor(doc, library).get(p.piece);
  if (!def) return { error: `unknown set piece ${p.piece}` };
  const displayName = lookName(name);
  if (!displayName) return { error: 'give the look a name' };
  if (!isMyLook(lookId) || lookId.length > 32 || !/^my_[a-z0-9_]+$/.test(lookId)) return { error: `a look of your own is named my_<name> (not ${lookId})` };
  // (STYLE-TRIM F2a) What the style worn gives a building besides: its trim. (A kit piece wears none; no field then, so older
  // builds go on reading the style.)
  const gives = def.building && placementPack(p, doc.classicStructure.theme, withMapLooks(doc, library), def)?.building;
  const trim = gives?.trim;
  // (Its upstairs materials too, but where Materials of the building's own covered them: those go into the style for every storey.)
  const covered = { ...def.building?.roles, ...p.overrides?.roles };
  const upper = Object.fromEntries(Object.entries(gives?.upper ?? {}).filter(([role]) => !(role in covered)));
  const look: SetPieceLookDef = { id: lookId, displayName, roles: placementLookRoles(doc, p, def, library), ...(Object.keys(trim ?? {}).length || Object.keys(upper).length ? { building: { ...(Object.keys(trim ?? {}).length ? { trim: structuredClone(trim) } : {}), ...(Object.keys(upper).length ? { upper: structuredClone(upper) } : {}) } } : {}) } as SetPieceLookDef;
  if (def.building) {
    // (v69) A building: the look becomes its style, its Materials folded into it (so it shows the same).
    // (v80) A linked copy in a look of its own: that copy alone wears the saved one, the others stay as they are. (Its own
    // Material stays where the structure has one: that would show through.)
    const own = Object.keys(p.overrides?.roles ?? {}).filter((k) => def.building!.roles?.[k as keyof SetPieceRoleValues] === undefined);
    const alone = (!!p.pack || !!p.overrides?.roles) && structureCopies(doc, p.piece).length > 1;
    const r = alone ? dressCopyCommand(doc, p.id, { style: lookId, roles: Object.fromEntries(own.map((k) => [k, null])) }, library) : dressBuildingCommand(doc, p.id, { style: lookId, roles: Object.fromEntries(SET_PIECE_ROLES.map((k) => [k, null])) }, library);
    if ('error' in r) return r;
    const commands = [r.command];
    let cur = applyCommand(doc, r.command);
    // The posts stay as they stand (they come from the style's file, which a style of your own hasn't got): the building's own.
    const posts = buildingPostLook(def.building);
    const now = piecesFor(cur, library).get(p.piece)?.building;
    if (now && buildingPostLook(now) !== posts) {
      const kept = setPostsCommand(cur, id, posts, library);
      if ('error' in kept) return kept;
      commands.push(kept.command);
      cur = applyCommand(cur, kept.command);
    }
    const looks = placementsAndLooks(cur, [], [], look);
    return 'error' in looks ? looks : { look, command: { kind: 'batch', commands: [...commands, looks] } };
  }
  const { roles: _r, ...overrides } = p.overrides ?? {};
  void _r;
  const { overrides: _o, pack: _p, ...rest } = p;
  void _o;
  void _p;
  const after: SetPiecePlacement = { ...rest, pack: lookId, ...(Object.keys(overrides).length ? { overrides } : {}) };
  const command = placementsAndLooks(doc, [p], [after], look);
  return 'error' in command ? command : { look, command };
}

/**
 * What building `id` loses as its look is saved (`saved`: saveLookCommand's answer), as "Save as my style…" says it
 * before it saves; null: nothing. A look of your own holds materials and trim (STYLE-TRIM), not what else a shipped style gives a
 * building (its `building` section: the posts' look, which the building then keeps itself, and the upper storeys' own
 * materials; docs/MAPMAKER_DRESS.md), and the
 * building and its linked copies wear the saved look at once. Read off the building before and after, so there is
 * nothing to say for a kit piece, for a style that gives none of them, for a storey in a style of its own (it keeps
 * that), or once a look holds them.
 */
export function lookLossNote(doc: MapDocument, id: string, saved: { look: SetPieceLookDef; command: EditCommand }, library: SetPieceLibrary): string | null {
  const shows = (map: MapDocument) => {
    const d = asOne(map, library);
    const p = d.setPieces!.find((x) => x.id === buildingId(map, id, library))!;
    const def = piecesFor(d, library).get(p.piece)!;
    const b = def.building;
    if (!b) return null;
    const looks = withMapLooks(d, library);
    const theme = d.classicStructure.theme;
    // The trim of the storeys in the building's style (one in a style of its own is asked for in a style nobody has).
    const storeys = b.storeys.map((s) => (s.style ? { ...s, style: '-' } : s));
    const trim = setPieceTrim(p, { ...def, building: { ...b, storeys } }, theme, looks).length > 0;
    const { addresses } = derivationOf(def)!;
    const post = (i: number) => /:(post|support|deckleg):/.test(addresses[i]?.[0] ?? '');
    const posts = def.parts.some((_, i) => post(i)) ? buildingPostLook(b) : 'none';
    // What the parts but the posts that take a role for a storey above the ground are drawn in (paint stays theirs).
    const upper = new Set<string>();
    for (const e of setPieceParts(p, def, theme, looks).entities) {
      const i = Number(e.id.slice(e.id.lastIndexOf('_') + 1));
      const part = def.parts[i];
      const role = part?.kind === 'block' && !post(i) ? part.material : null;
      if (e.kind === 'block' && role && typeof role === 'object' && (role.storey ?? 0) > 0) upper.add(`${e.material} ${e.tint}`);
    }
    return { name: def.displayName, trim, posts, upper };
  };
  const after = applyCommand(doc, saved.command);
  const [was, now] = [shows(doc), shows(after)];
  if (!was || !now) return null;
  const lost = [
    ...(was.trim && !now.trim ? ['its trim (ledges, sills, skirting and such)'] : []),
    ...(was.posts !== now.posts && was.posts !== 'none' ? [`its posts' look (${POST_LOOK_LABELS[was.posts].toLowerCase()})`] : []),
    ...([...was.upper].some((m) => !now.upper.has(m)) ? ["the upper storeys' own materials"] : []),
  ];
  if (!lost.length) return null;
  const copies = lookUses(after, saved.look.id);
  const it = lost.length > 1 ? 'them' : 'it';
  return `Not kept in a style of your own: ${[lost.slice(0, -1).join(', '), lost.at(-1)].filter(Boolean).join(' and ')}. ${was.name}${copies > 1 ? ` (${copies} copies)` : ''} loses ${it} when you save; Undo brings ${it} back.`;
}

/** Rename a look of your own in this map (its id stays, so placements keep wearing it); null when the map hasn't got it or the name is the same. */
export function renameLookCommand(doc: MapDocument, id: string, name: string): EditCommand | null {
  const displayName = lookName(name);
  const before = doc.lookDefs ?? null;
  if (!displayName || !before?.some((l) => l.id === id && l.displayName !== displayName)) return null;
  return { kind: 'setLookDefs', before, after: before.map((l) => (l.id === id ? { ...l, displayName } : l)) };
}
