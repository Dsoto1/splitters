/**
 * MapMaker step 3.2, Dress (docs/MAPMAKER_DRESS.md sections 2 to 4): Change style and the style cards. A style is what
 * one structure wears (materials by role and the look of the parts that follow a style); the words are Theme (the
 * map), Style (a structure; "Look" before 3.2) and Paint (by hand). This is the tool's logic, with no DOM: which
 * copies a click changes, what the hover says, the command (one undo step, built on applyLookCommand, so a building
 * keeps its style with the building and a kit set piece on the copy, as 3.1 left them), "Clear its paint too", the
 * cards' three groups and the sample house each card's picture is drawn from. Change style never changes collision:
 * it changes the style only (posts aside, as the Posts row does: docs/MAPMAKER_DRESS.md section 4).
 */
import { SET_PIECE_ROLES, type MapDocument, type SetPieceDefinition, type SetPieceLookDef, type SetPiecePlacement } from '../map/schema.ts';
import { piecesFor, placementPack, withMapLooks, type SetPieceLibrary, type SetPieceRolePack } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { newMapDocument } from './operations.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { buildingsOn, dressBuildingCommand, heldByAddress, openingCommand, roomCommand, setRoofCommand } from './buildTool.ts';
import { applyLookCommand, applyStoreyStyleCommand, isMyLook } from './myLooks.ts';
import { mapLooksCommand } from './mapLooks.ts';
import { buildingPartDress } from './building.ts';
import { pieceAsItStands } from './buildingJoins.ts';
import { withoutOwnAt } from './ownChanges.ts';
import { dressCopyCommand } from './ownCopy.ts';
import { asOne, buildingId, inWhole, isOne, parted } from './parting.ts';

/**
 * Which copies a click changes. A building's style lives with the building, so every linked copy changes whatever the
 * scope; a kit set piece's is the copy's own: `copy` (that one) or `every` (every copy of that piece on the map).
 * (Step 3.3) `storey`: one storey of a building (the one the click lands on), stored with the building on that storey;
 * on a kit set piece, which has no storeys of its own, it is the copy.
 */
export type StyleScope = 'copy' | 'every' | 'storey';
export const STYLE_SCOPE_LABELS: Record<StyleScope, string> = { copy: 'This copy', every: 'Every copy of it on this map', storey: 'One storey of a building' };

/** A building storey's name in the words of the cards: the ground storey, storey 2, 3…, the basement (basement 2…). */
export function storeyName(z: number): string {
  if (z === 0) return 'ground storey';
  if (z > 0) return `storey ${z + 1}`;
  return z === -1 ? 'basement' : `basement ${-z}`;
}

/** (Step 3.3) The storey of a building a part of a copy (`index`: its number there) is on; null: not a building's part (or its parts are older than the rules). */
export function storeyOfPart(doc: MapDocument, placementId: string, index: number, library: SetPieceLibrary = builtInSetPieces()): number | null {
  const p = (doc.setPieces ?? []).find((x) => x.id === placementId);
  const def = p && pieceAsItStands(doc, piecesFor(doc, library), p);
  if (!def?.building) return null;
  const at = buildingPartDress(def, index)?.addresses[0];
  const z = at ? Number(at.slice(0, at.indexOf(':'))) : NaN;
  return Number.isInteger(z) ? inWhole(doc, placementId, library).storey(z) : null;
}

/** The words for a style id: '' is the map theme's. */
export function styleName(style: string, doc: Pick<MapDocument, 'classicStructure' | 'lookDefs'>, library: Pick<SetPieceLibrary, 'packs'>): string {
  if (!style) {
    const themed = placementPack({}, doc.classicStructure.theme, library);
    return themed ? `Map theme's (${themed.displayName})` : "Map theme's";
  }
  return library.packs.get(style)?.displayName ?? doc.lookDefs?.find((l) => l.id === style)?.displayName ?? style;
}

/** The style a copy wears as stored: its own (old data), else its building's ('' when it follows the map's theme). Alt-click picks this up. */
export function styleOf(doc: MapDocument, placementId: string, library: SetPieceLibrary = builtInSetPieces(), storey?: number): string | null {
  if (!isOne(doc)) return styleOf(asOne(doc, library), buildingId(doc, placementId, library), library, storey);
  const p = (doc.setPieces ?? []).find((x) => x.id === placementId);
  if (!p) return null;
  const b = piecesFor(doc, library).get(p.piece)?.building;
  // (Step 3.3) A storey in a style of its own: that one (a copy's own style, old data, is worn over it).
  const own = storey === undefined || p.pack ? undefined : b?.storeys.find((s) => s.z === storey)?.style;
  return own ?? p.pack ?? b?.style ?? '';
}

/** A style of your own the map names and hasn't got (maps lost them until 2026-12-22, mapLooks.ts): its pieces show the theme's until it is put on again. */
const lostStyle = (doc: Pick<MapDocument, 'lookDefs'>, style: string): boolean => isMyLook(style) && !doc.lookDefs?.some((l) => l.id === style);

/** (Step 3.3) A storey's own style as stored ('' when it wears the building's); null: not a building, or no such storey. */
function storeyStyleOf(doc: MapDocument, placementId: string, storey: number, library: SetPieceLibrary): string | null {
  const p = (doc.setPieces ?? []).find((x) => x.id === placementId);
  const st = p && piecesFor(doc, library).get(p.piece)?.building?.storeys.find((s) => s.z === storey);
  return st ? (st.style ?? '') : null;
}

/** The placements a click on `placementId` changes (itself first), and whether it is a building. Empty: not a set piece. */
export function changeStyleTargets(doc: MapDocument, placementId: string, scope: StyleScope, library: SetPieceLibrary = builtInSetPieces()): { ids: string[]; building: boolean; copies: number } {
  if (!isOne(doc)) return changeStyleTargets(asOne(doc, library), buildingId(doc, placementId, library), scope, library);
  const all = doc.setPieces ?? [];
  const p = all.find((x) => x.id === placementId);
  if (!p) return { ids: [], building: false, copies: 0 };
  const building = !!piecesFor(doc, library).get(p.piece)?.building;
  const same = all.filter((x) => x.piece === p.piece);
  // A building: one change, stored with it, worn by every copy. A kit piece: the copy, or every copy of it here.
  const ids = building || scope !== 'every' ? [p.id] : [p.id, ...same.filter((x) => x.id !== p.id).map((x) => x.id)];
  return { ids, building, copies: same.length };
}

/**
 * What a click does, for the hover line: "Change style: Barracks (3 copies) → Medieval Village", or with the scope on
 * One storey, "Change style: Barracks, storey 2 (3 copies) → Frontier Dust" (`storey`: the one under the pointer; the
 * map theme's card ('') puts a storey back in the building's style). `only`: one linked copy alone. Null: not a set piece.
 */
export function changeStyleHover(doc: MapDocument, placementId: string, style: string, scope: StyleScope, library: SetPieceLibrary = builtInSetPieces(), storey?: number, only = false): { text: string; same: boolean } | null {
  if (!isOne(doc)) return changeStyleHover(asOne(doc, library), buildingId(doc, placementId, library), style, scope, library, storey, only);
  const t = changeStyleTargets(doc, placementId, scope, library);
  if (!t.ids.length) return null;
  const p = (doc.setPieces ?? []).find((x) => x.id === placementId)!;
  const def = piecesFor(doc, library).get(p.piece);
  const lib = withMapLooks(doc, library);
  const name = def?.displayName ?? p.piece;
  const changed = t.building ? t.copies : t.ids.length;
  const copies = only && t.building ? ' (only this copy)' : changed > 1 ? ` (${changed} copies)` : t.building || t.copies === 1 || scope === 'every' ? '' : ' (this copy)';
  if (scope === 'storey' && t.building && storey !== undefined) {
    const own = storeyStyleOf(doc, placementId, storey, library);
    if (own === null) return null;
    const building = styleName(p.pack ?? def?.building?.style ?? '', doc, lib);
    const words = (s: string) => (s ? styleName(s, doc, lib) : `the building's (${building})`);
    const what = `${name}, ${storeyName(storey)}${copies}`;
    const same = own === style && !lostStyle(doc, style);
    return { text: same ? `${what} wears ${words(style)} already` : `Change style: ${what} → ${words(style)} ${own === style ? '(the map had lost it)' : `(now ${own ? styleName(own, doc, lib) : building})`}`, same };
  }
  const now = styleOf(doc, placementId, library) ?? '';
  const same = t.ids.every((id) => (styleOf(doc, id, library) ?? '') === style) && !lostStyle(doc, style);
  const to = styleName(style, doc, lib);
  return { text: same ? `${name}${copies} wears ${to} already` : `Change style: ${name}${copies} → ${to}${now !== style ? ` (now ${styleName(now, doc, lib)})` : lostStyle(doc, style) ? ' (the map had lost it)' : ''}`, same };
}

/**
 * Change style: the copies a click on `placementId` changes (changeStyleTargets) put in `style` ('' the map theme's;
 * `look`: a style of your own, which goes into the map with them). With the scope on One storey (`storey`: which), that
 * storey of the building ('' back to the building's style). `only`: one linked copy of a building alone (ownCopy.ts).
 * Hand paint and Materials stay on top (Clear its paint too is its own step). One undo step; an error when nothing would
 * change.
 */
export function changeStyleCommand(
  doc: MapDocument,
  placementId: string,
  style: string,
  opts: { scope?: StyleScope; storey?: number; look?: SetPieceLookDef; library?: SetPieceLibrary; only?: boolean } = {},
): { command: EditCommand; ids: string[] } | { error: string } {
  const library = opts.library ?? builtInSetPieces();
  if (!isOne(doc)) return parted(doc, library, (one) => changeStyleCommand(one, buildingId(doc, placementId, library), style, opts));
  const t = changeStyleTargets(doc, placementId, opts.scope ?? 'copy', library);
  if (!t.ids.length) return { error: 'Change style works on buildings, saved structures and set pieces: click one' };
  // (Worn already, but the map lost it: the look goes back in.)
  const back = opts.look && lostStyle(doc, style) ? mapLooksCommand(doc, doc, [opts.look]) : null;
  if (opts.scope === 'storey' && t.building) {
    const z = opts.storey ?? 0;
    const own = storeyStyleOf(doc, placementId, z, library);
    if (own === null) return { error: `it has no ${storeyName(z)}` };
    if (opts.only) {
      const r = dressCopyCommand(doc, placementId, { storeys: { [z]: style || null } }, library);
      return 'error' in r ? r : { command: r.command, ids: t.ids };
    }
    if (own === style && back) return 'error' in back ? back : { command: back, ids: t.ids };
    if (own === style) return { error: style ? `its ${storeyName(z)} wears ${styleName(style, doc, withMapLooks(doc, library))} already` : `its ${storeyName(z)} wears the building's style already` };
    const r = applyStoreyStyleCommand(doc, placementId, z, style, { look: opts.look, library });
    return 'error' in r ? r : { command: r, ids: t.ids };
  }
  const worn = t.ids.every((id) => (styleOf(doc, id, library) ?? '') === style);
  if (worn && back) return 'error' in back ? back : { command: back, ids: t.ids };
  if (worn) return { error: `it wears ${styleName(style, doc, withMapLooks(doc, library))} already` };
  const r = applyLookCommand(doc, t.ids, style, { look: opts.look, library, only: opts.only && t.building });
  return 'error' in r ? r : { command: r, ids: t.ids };
}

/** Whether any of these copies carries hand paint or Materials (its own, or its building's; `own`: its own only): Clear its paint too is offered then. */
export function hasPaint(doc: MapDocument, ids: readonly string[], library: SetPieceLibrary = builtInSetPieces(), own = false): boolean {
  if (!isOne(doc)) return hasPaint(asOne(doc, library), ids.map((id) => buildingId(doc, id, library)), library, own);
  const set = new Set(ids);
  const pieces = piecesFor(doc, library);
  return (doc.setPieces ?? []).some((p) => {
    if (!set.has(p.id)) return false;
    const b = own ? undefined : pieces.get(p.piece)?.building;
    return !!(p.overrides?.roles || p.overrides?.paint || b?.roles || b?.paint);
  });
}

/** Whether two copies hold the same look for the frames of their openings ("Keep current look" writes it on each). */
const sameFrames = (p: SetPiecePlacement, on: SetPiecePlacement): boolean => {
  const [a, b] = [p.overrides?.roles?.frames, on.overrides?.roles?.frames];
  return !!a && !!b && a.material === b.material && (a.tint ?? null) === (b.tint ?? null);
};

/** A copy without a look of its own for its frames; without the lists that leaves empty. */
function withoutFrames(p: SetPiecePlacement): SetPiecePlacement {
  const { frames: _f, ...roles } = p.overrides!.roles!;
  const { roles: _r, ...o } = p.overrides!;
  const { overrides: _o, ...bare } = p;
  void [_f, _r, _o];
  const overrides = { ...o, ...(Object.keys(roles).length ? { roles } : {}) };
  return Object.keys(overrides).length ? { ...bare, overrides } : bare;
}

/**
 * Clear its paint too: the paint and Materials on these copies go (a building's from the building, so every copy;
 * a copy's own from it, and what looks the same from its linked copies), so they show their style alone. Parts left out
 * stay left out (that is a shape, not paint). `own`: only what these copies hold of their own.
 * One undo step; an error when there is none.
 */
export function clearPaintCommand(doc: MapDocument, ids: readonly string[], library: SetPieceLibrary = builtInSetPieces(), own = false): EditCommand | { error: string } {
  if (!isOne(doc)) return parted(doc, library, (one) => clearPaintCommand(one, [...new Set(ids.map((id) => buildingId(doc, id, library)))], library, own));
  if (!hasPaint(doc, ids, library, own)) return { error: 'it has no paint of its own' };
  const commands: EditCommand[] = [];
  let cur = doc;
  const set = new Set(ids);
  const buildings = own ? [] : buildingsOn(doc, library).filter((b) => set.has(b.placement.id));
  const shared = new Set(buildings.map((b) => b.def.id));
  // What the copies hold of their own first (kit pieces; a building's copies: Only this copy, "Keep current look"). A linked
  // building's other copies lose what looks the same as the one cleared; paint one of them has otherwise stays its own.
  const pieces = piecesFor(doc, library);
  const painted = (doc.setPieces ?? []).filter((p) => ((p.overrides?.paint || p.overrides?.roles?.frames) && (set.has(p.id) || shared.has(p.piece))) || (p.overrides?.roles && set.has(p.id)));
  const places = { edges: new Map(), at: new Set(painted.flatMap((p) => Object.keys(heldByAddress(doc, pieces, p).overrides?.paint ?? {}))) };
  const [before, after]: [SetPiecePlacement[], SetPiecePlacement[]] = [[], []];
  for (const p of painted) {
    let q = heldByAddress(doc, pieces, p);
    if (set.has(p.id)) {
      const { roles: _r, paint: _p, ...o } = q.overrides!;
      void _r;
      void _p;
      const { overrides: _o, ...bare } = q;
      void _o;
      q = Object.keys(o).length ? { ...bare, overrides: o } : bare;
    } else {
      for (const on of painted) {
        if (!set.has(on.id) || on.piece !== p.piece) continue;
        q = withoutOwnAt(q, heldByAddress(doc, pieces, on), places);
        if (sameFrames(q, on)) q = withoutFrames(q);
      }
    }
    if (q === p) continue;
    before.push(p);
    after.push(q);
  }
  if (before.length) {
    commands.push({ kind: 'updateSetPieces', before, after });
    cur = applyCommand(cur, commands[0]!);
  }
  const done = new Set<string>();
  for (const b of buildings) {
    if (done.has(b.def.id)) continue;
    done.add(b.def.id);
    const theirs = b.def.building;
    if (!theirs.roles && !theirs.paint) continue;
    const r = dressBuildingCommand(cur, b.placement.id, {
      roles: Object.fromEntries(SET_PIECE_ROLES.map((k) => [k, null])),
      ...(theirs.paint ? { paint: [{ at: Object.keys(theirs.paint), style: null }] } : {}),
    }, library);
    if ('error' in r) continue;
    commands.push(r.command);
    cur = applyCommand(cur, r.command);
  }
  return commands.length === 1 ? commands[0]! : { kind: 'batch', commands };
}

/**
 * The style cards' three groups (section 2: This map's, My styles, All): the styles that go with the map's Structure
 * theme (its own, or one of its Style Packs'), yours (`my_…`: your library's and the map's own), then the rest.
 * `stylePacks`: the Style Packs that use the theme (the client's stylePacks.ts).
 */
export function styleGroups(theme: string, library: Pick<SetPieceLibrary, 'packs'>, stylePacks: ReadonlySet<string>): { themes: SetPieceRolePack[]; mine: SetPieceRolePack[]; all: SetPieceRolePack[] } {
  const list = [...library.packs.values()];
  const mine = list.filter((p) => isMyLook(p.id));
  const themes = list.filter((p) => !isMyLook(p.id) && (p.themes.includes(theme) || (!!p.stylePack && stylePacks.has(p.stylePack)) || stylePacks.has(p.id)));
  const all = list.filter((p) => !isMyLook(p.id) && !themes.includes(p));
  return { themes, mine, all };
}

/** The Styles tab's first line (section 2): "Map theme: Castle Keep · its style: Collegiate Gothic". */
export function mapStyleLine(themeName: string, theme: string, library: Pick<SetPieceLibrary, 'packs'>): string {
  const themed = placementPack({}, theme, library);
  return `Map theme: ${themeName} · its style: ${themed ? themed.displayName : 'none (the theme’s own materials)'}`;
}

let sample: { def: SetPieceDefinition; placement: SetPiecePlacement } | null = null;

/**
 * The house each style card's picture shows: 3 × 2 bays, two storeys, a door and windows, a gable roof, built with the
 * Build tool's own commands (so it shows what a style does to a building: its materials, its door, its posts, its
 * gable ends). The same every time; `pack` dresses the placement.
 */
export function styleSampleBuilding(pack?: string): { def: SetPieceDefinition; placement: SetPiecePlacement } {
  if (!sample) {
    const lib = builtInSetPieces();
    const base = newMapDocument('Style sample');
    let doc: MapDocument = { ...base, terrain: null, classicStructure: { ...base.classicStructure, tiles: [] } };
    const step = (r: { command: EditCommand } | { error: string }) => {
      if ('error' in r) throw new Error(`style sample: ${r.error}`);
      doc = applyCommand(doc, r.command);
    };
    step(roomCommand(doc, { x0: 0, y0: 0, x1: 2, y1: 1 }, 0, 'room', lib));
    step(roomCommand(doc, { x0: 0, y0: 0, x1: 2, y1: 1 }, 1, 'room', lib));
    step(openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'door', false, lib));
    step(openingCommand(doc, { bay: [0, 0], side: 'S' }, 0, 'window', false, lib));
    step(openingCommand(doc, { bay: [2, 0], side: 'S' }, 0, 'window', false, lib));
    for (const x of [0, 1, 2]) step(openingCommand(doc, { bay: [x, 0], side: 'S' }, 1, 'window', false, lib));
    step(openingCommand(doc, { bay: [2, 0], side: 'E' }, 0, 'window', false, lib));
    const b = buildingsOn(doc, lib)[0]!;
    step(setRoofCommand(doc, b.placement.id, 'gable', lib));
    const out = buildingsOn(doc, lib)[0]!;
    sample = { def: out.def, placement: { ...out.placement, id: 'style_sample', x: 0, y: 0, z: 0 } };
  }
  const { pack: _p, ...placement } = sample.placement;
  void _p;
  return { def: sample.def, placement: pack ? { ...placement, pack } : placement };
}
