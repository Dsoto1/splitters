import {
  sectionsWith,
  applyCommand,
  bayName,
  copyOnEdge,
  deleteCommand,
  eraseOnCopy,
  erasePartsCommand,
  buildingPartAt,
  edgeStyleAt,
  eraseCommand,
  levelName,
  mapBayCornerAt,
  mapBayEdgeAt,
  partRuleOf,
  partTargetName,
  slabPartAt,
  stairOn,
  type EditCommand,
  type EraseTarget,
  type MapDocument,
  type Selection,
  type SetPieceLibrary,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, h2, small, text } from './editorDom.ts';

/** The hover card's and inspector's line on a building with Select. */
export const PART_PICK_HINT = 'Alt-click: pick one part (floor, ceiling, wall, stair); again for the part under it';
/** The inspector's hint under a picked part. */
export const PART_PICK_HELP = 'Alt-click (Option-click on a Mac) picks one part, Alt-click again on the same spot the part under it; click selects the whole building.';
/** How far (screen pixels) the pointer may be from the last Alt-click for an Alt-click to step to the next part there. */
export const PART_AGAIN_PX = 6;

/**
 * One part of a building picked with Alt-click (Select): the building's placement, the part (an Erase target, so
 * Delete takes out just that through eraseCommand, one undo step) and the level it is on.
 */
export interface PartPick {
  placement: string;
  target: EraseTarget;
  level: number;
  /** What stands on a picked edge ('wall' or an opening's style). */
  style: string | null;
  /** The inspector's line on what Alt-click again picks ("Alt-click again: North wall"); none with one part there. */
  again?: string | null;
}

/** What a face the pointer's ray hit is part of, from what drew it (the building's part rule) and which way it faces. */
export interface FaceHit {
  point: readonly [number, number, number];
  normal: readonly [number, number, number];
  rule: string | null;
}

/**
 * The part of a building a face hit names (no face: the part at `fallback` on `level`, as the Build tool's Erase finds it).
 * A slab (a face looking up or down) is the floor of its level, or the ceiling under it where that level has no floor
 * there; a stair's step or rail is its stair; a wall, opening or door its bay edge; a corner its post; else the part
 * nearest the point (editor/partPick.ts in shared).
 */
export function partFromHit(doc: MapDocument, placement: string, face: FaceHit | null, fallback: { x: number; z: number } | null, level: number, library: SetPieceLibrary): PartPick | null {
  const h = doc.classicStructure.levelHeight;
  const pick = (target: EraseTarget, at: number): PartPick => ({ placement, target, level: at, style: target.kind === 'edge' ? edgeStyleAt(doc, target.edge, at, library) : null });
  if (!face) return fallback ? pick(buildingPartAt(doc, fallback.x, fallback.z, level, library), level) : null;
  const [px, py, pz] = face.point;
  // A little into what was hit (walls stand inside the outline; a step's side is inside its bay).
  const [qx, qz] = [px - face.normal[0] * 0.1, pz - face.normal[2] * 0.1];
  const flat = Math.abs(face.normal[1]) > 0.5;
  // The level the hit is on (a face at a level's top belongs to the level under it).
  const on = Math.floor((py - (flat && face.normal[1] > 0 ? 0.05 : -0.01)) / h);
  if (face.rule === 'stair' || face.rule === 'rail') {
    const [bx, by] = mapBayEdgeAt(qx, qz).bay;
    for (const at of [on, on - 1]) if (stairOn(doc, bx, by, at, library)) return pick({ kind: 'stair', bay: [bx, by] }, at);
  }
  if (face.rule === 'wall' || face.rule === 'opening' || face.rule === 'door') {
    const e = mapBayEdgeAt(qx, qz);
    return pick({ kind: 'edge', edge: { bay: e.bay, side: e.side } }, Math.floor((py + 0.01) / h));
  }
  if (face.rule === 'corner') return pick({ kind: 'post', corner: mapBayCornerAt(qx, qz) }, Math.floor((py + 0.01) / h));
  // A roof's parapet (the rim along its edge, as an angled view meets it first): the slab it stands on.
  if (face.rule === 'parapet') {
    const s = slabPartAt(doc, qx, Math.floor((py + 0.01) / h) * h, qz, library);
    return pick(s.target, s.level);
  }
  if (flat) {
    const s = slabPartAt(doc, px, py, pz, library);
    return pick(s.target, s.level);
  }
  // A slab's edge (its side, as an angled view meets a ceiling over a wall): that slab, as from above or below.
  if ((face.rule === 'floor' || face.rule === 'ceiling' || face.rule === 'roof') && Math.abs(py - Math.round(py / h) * h) < 0.5) {
    const s = slabPartAt(doc, qx, py, qz, library);
    return pick(s.target, s.level);
  }
  const at = Math.floor((py + 0.01) / h);
  return pick(buildingPartAt(doc, qx, qz, at, library), at);
}

/** A key for a part (what it is and the level it is on), for leaving out the same part twice. */
export function partKey(p: Pick<PartPick, 'target' | 'level'>): string {
  const t = p.target;
  const at = t.kind === 'post' || t.kind === 'support' ? t.corner.join(',') : t.kind === 'edge' ? `${t.edge.bay.join(',')},${t.edge.side}` : t.bay.join(',');
  return `${t.kind}:${p.level}:${at}`;
}

/**
 * Every part of a building the pointer's ray passes through, nearest first (Alt-click, then Alt-click again on the same
 * spot): the part each face hit names, in ray order, and after the first hit the part the Build tool's Erase rule gives
 * at that point on its level where that is a wall, an opening or a post (a wall just under a ceiling's edge, though the
 * ray never touches its face). Each part once. No face (the plan view): the part at `fallback`, as now.
 */
export function partsFromHits(doc: MapDocument, placement: string, faces: readonly FaceHit[], fallback: { x: number; z: number } | null, level: number, library: SetPieceLibrary): PartPick[] {
  const out: PartPick[] = [];
  const seen = new Set<string>();
  const add = (p: PartPick | null) => {
    if (!p || seen.has(partKey(p))) return;
    seen.add(partKey(p));
    out.push(p);
  };
  if (!faces.length) {
    add(partFromHit(doc, placement, null, fallback, level, library));
    return out;
  }
  faces.forEach((face, i) => {
    const p = partFromHit(doc, placement, face, null, level, library);
    add(p);
    if (i > 0 || !p) return;
    const t = buildingPartAt(doc, face.point[0], face.point[2], p.level, library);
    if (t.kind === 'edge' || t.kind === 'post') add({ placement, target: t, level: p.level, style: t.kind === 'edge' ? edgeStyleAt(doc, t.edge, p.level, library) : null });
  });
  return out;
}

/** The faces of a building (its placement) the pointer's ray passes into, nearest first. */
function facesUnderPointer(app: EditorApp, placement: string): FaceHit[] {
  const ray = app.ray;
  if (!ray) return [];
  return app.hover.pieceFaces(placement).map((hit) => ({
    point: [ray.origin.x + ray.dir.x * hit.distance, ray.origin.y + ray.dir.y * hit.distance, ray.origin.z + ray.dir.z * hit.distance] as const,
    normal: hit.normal as [number, number, number],
    rule: partRuleOf(app.doc, hit.box.sourceId ?? '', app.placeLib)?.rule ?? null,
  }));
}

/** The parts of a building (its placement) under the pointer, nearest first (partsFromHits). */
export function partsUnderPointer(app: EditorApp, placement: string): PartPick[] {
  return partsFromHits(app.doc, placement, facesUnderPointer(app, placement), app.hoverPoint, app.level, app.placeLib);
}

/** The part of a building (its placement) under the pointer: what the pointer's ray hits first of its drawn parts. */
export function partUnderPointer(app: EditorApp, placement: string): PartPick | null {
  return partsUnderPointer(app, placement)[0] ?? null;
}

/**
 * Alt-click again (owner, 2026-12-11): the last Alt-click's spot on the screen, the building, the parts under the
 * pointer there (nearest first) and the one picked.
 */
export interface PartCycle {
  x: number;
  y: number;
  placement: string;
  parts: readonly PartPick[];
  index: number;
}

/**
 * An Alt-click at a screen spot on a building: at (about) the spot of the last one, on the same building, with what it
 * picked still picked (any other click or an edit lets it go), the next part there, wrapping round; else the parts
 * there afresh (`fresh`), the first picked. Null when there is no part there.
 */
export function stepPartCycle(prev: PartCycle | null, picked: PartPick | null, at: { x: number; y: number; placement: string }, fresh: () => PartPick[]): PartCycle | null {
  const current = prev?.parts[prev.index];
  if (prev && current && picked && prev.placement === at.placement && Math.hypot(prev.x - at.x, prev.y - at.y) <= PART_AGAIN_PX && partKey(current) === partKey(picked) && current.placement === picked.placement) {
    return { ...prev, index: (prev.index + 1) % prev.parts.length };
  }
  const parts = fresh();
  return parts.length ? { x: at.x, y: at.y, placement: at.placement, parts, index: 0 } : null;
}

/** The inspector's line on what Alt-click again picks: "Alt-click again: North wall" ("… back to Ceiling" round); none with one part. */
export function partAgainLine(c: PartCycle): string | null {
  if (c.parts.length < 2) return null;
  const n = (c.index + 1) % c.parts.length;
  const next = c.parts[n]!;
  const name = partTargetName(next.target, next.style);
  return n === 0 ? `Alt-click again: back to ${name}` : `Alt-click again: ${name}`;
}

/** The part a cycle picks, with its "Alt-click again" line. */
export function cyclePick(c: PartCycle): PartPick {
  return { ...c.parts[c.index]!, again: partAgainLine(c) };
}

/** A picked part's name: "Floor · Level 1 · bay R25 of House". */
export function partTitle(doc: MapDocument, p: PartPick, building: string): string {
  const t = p.target;
  const where =
    t.kind === 'post' || t.kind === 'support' ? `corner ${t.corner[0]}, ${t.corner[1]}`
    : t.kind === 'edge' ? `bay ${bayName(doc, t.edge.bay[0], t.edge.bay[1]) ?? t.edge.bay.join(', ')}`
    : `bay ${bayName(doc, t.bay[0], t.bay[1]) ?? t.bay.join(', ')}`;
  return `${partTargetName(t, p.style)} · ${levelName(p.level)} · ${where} of ${building}`;
}

/** What Delete does to a picked part: its command, or why not (eraseCommand's refusal). */
export function partDeleteResult(doc: MapDocument, p: PartPick, library: SetPieceLibrary): ReturnType<typeof eraseCommand> {
  return eraseCommand(doc, p.target, p.level, library);
}

/** Delete (the key, the tool bar, the inspector and the right-click menu) with a part picked: just that part, one undo step. */
export function deletePickedPart(app: EditorApp): void {
  const p = app.partPick;
  if (!p) return;
  const name = partTargetName(p.target, p.style).toLowerCase();
  const r = partDeleteResult(app.doc, p, app.placeLib);
  if ('error' in r) return app.toast(`Can't delete the ${name}: ${r.error}`, true);
  const { doc } = app;
  const copy = copyOfPart(app, p);
  app.copyScope.change(copy, {
    label: `Delete ${name}`,
    all: (d) => (d === doc ? r : partDeleteResult(d, p, app.placeLib)),
    one: (d) => eraseOnCopy(d, copy, p.target, p.level, app.placeLib),
    ...(p.target.kind === 'edge' ? { wall: { edges: [p.target.edge], level: p.level } } : {}),
    done: () => {
      app.toast(`Deleted the ${name} · Ctrl+Z brings it back`);
      // Nothing stays selected: a second Delete must not take the whole building. (Whom the change was for stays answered.)
      app.setPartPick(null);
      app.copyScope.keeping(() => app.setSelection({ tiles: [], entities: [] }));
    },
  });
}

/** The building a picked part is a part of, for a change to it: the one picked, or on a wall another building draws there, that one. */
function copyOfPart(app: EditorApp, p: PartPick): string {
  const seen = p.target.kind === 'edge' ? copyOnEdge(app.doc, p.target.edge, p.level, app.placeLib) : null;
  return seen && app.placementOf(seen)?.piece !== app.placementOf(p.placement)?.piece ? seen : p.placement;
}

/** The inspector's section for a picked part: what it is, Delete (or why it can't be), and how picking works. */
export function partSection(app: EditorApp, p: PartPick): HTMLElement {
  const el = document.createElement('div');
  el.id = 'ed-part-pick';
  el.className = 'ed-part-pick';
  const placement = app.placementOf(p.placement);
  const def = placement && app.pieceDef(placement.piece);
  el.append(h2(partTitle(app.doc, p, def?.displayName ?? 'the building')));
  // (Alt-click again on the same spot: the part under this one.)
  if (p.again) {
    // (A line of its own, under the name.)
    const again = document.createElement('div');
    again.id = 'ed-part-again';
    again.append(small(p.again));
    el.append(again);
  }
  const r = partDeleteResult(app.doc, p, app.placeLib);
  if ('error' in r) {
    const why = text(`✗ ${r.error}`);
    why.className = 'bad';
    el.append(why);
  } else el.append(text(p.target.kind === 'edge' && p.style && p.style !== 'wall' ? 'Delete puts the wall back in place of the opening.' : p.target.kind === 'edge' ? 'Delete takes this wall out (an outer wall is left open).' : 'Delete takes out just this part; the rest of the building stays.'));
  const del = button('Delete', () => deletePickedPart(app));
  del.id = 'ed-part-delete';
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  buttons.append(del);
  const says = 'error' in r ? '' : app.copyScope.says(copyOfPart(app, p));
  if (says) el.append(small(`⛓ ${says[0]!.toUpperCase()}${says.slice(1)}.`));
  el.append(buttons, small(PART_PICK_HELP));
  return el;
}

/** The line under a box's parts in the inspector and the help (owner, 2026-12-14). */
export const BOX_PARTS_HELP = 'Ctrl+drag (⌘+drag on a Mac) draws a selection box anywhere with Select, over tiles and floors too: a building only partly in the box gives the floors in it, for Delete to take out together; Shift adds.';

/** "4 floors of House" (several buildings: "6 floors of 2 buildings"). */
export function boxPartsTitle(app: EditorApp, parts: readonly PartPick[]): string {
  const buildings = [...new Set(parts.map((p) => p.placement))];
  const n = `${parts.length} floor${parts.length === 1 ? '' : 's'}`;
  if (buildings.length > 1) return `${n} of ${buildings.length} buildings · ${levelName(parts[0]!.level)}`;
  const placement = app.placementOf(buildings[0] ?? '');
  const def = placement && app.pieceDef(placement.piece);
  return `${n} of ${def?.displayName ?? 'the building'} · ${levelName(parts[0]?.level ?? app.level)}`;
}

/**
 * Delete with a box's parts picked: the parts taken out (each through eraseCommand, with the ceiling under a floor, so
 * the slab opens) and the rest of the selection
 * deleted, all one undo step; the buildings the parts are of stay. What can't go is said (the first reason).
 */
export function boxDeleteCommand(doc: MapDocument, parts: readonly PartPick[], sel: Selection, library: SetPieceLibrary): { command: EditCommand; done: number; refused: number; why: string | null } | { error: string } {
  const r = erasePartsCommand(doc, parts, library, { opening: true });
  // The rest: what the box picked whole (tiles, things, buildings wholly inside), not the buildings the parts are of.
  const of = new Set(parts.flatMap((p) => sectionsWith(doc, p.placement, library)));
  const rest: Selection = { tiles: sel.tiles, entities: sel.entities, ...(sel.setPieces?.some((id) => !of.has(id)) ? { setPieces: sel.setPieces.filter((id) => !of.has(id)) } : {}) };
  const anyRest = rest.tiles.length + rest.entities.length + (rest.setPieces?.length ?? 0) > 0;
  if ('error' in r && !anyRest) return r;
  const commands: EditCommand[] = [];
  let now = doc;
  if (!('error' in r)) {
    commands.push(r.command);
    now = applyCommand(doc, r.command);
  }
  if (anyRest) commands.push(deleteCommand(now, rest));
  const refused = 'error' in r ? parts.length : r.refused.length;
  const why = 'error' in r ? r.error : (r.refused[0]?.error ?? null);
  return { command: commands.length === 1 ? commands[0]! : { kind: 'batch', commands }, done: 'error' in r ? 0 : r.done, refused, why };
}

/** Delete (the key, the tool bar, the inspector, the right-click menu) with a box's parts picked: one undo step. */
export function deleteBoxParts(app: EditorApp): void {
  const parts = app.boxParts;
  if (!parts.length) return;
  const r = boxDeleteCommand(app.doc, parts, app.selection, app.placeLib);
  if ('error' in r) return app.toast(`Can't delete the floors: ${r.error}`, true);
  const label = `Delete ${r.done} floor${r.done === 1 ? '' : 's'}`;
  const { doc } = app;
  // (Floors of one linked copy: asked whom it is for. A box over several buildings changes all their copies, as it says.)
  const of = [...new Set(parts.map((p) => p.placement))];
  app.copyScope.change(of.length === 1 ? of[0] : null, {
    label,
    all: (d) => (d === doc ? r : boxDeleteCommand(d, parts, app.selection, app.placeLib)),
    done: () => {
      app.toast(`${label}${r.refused ? ` (${r.refused} left: ${r.why})` : ''} · Ctrl+Z brings them back`, r.refused > 0);
      app.copyScope.keeping(() => app.setSelection({ tiles: [], entities: [] }));
    },
  });
}

/** The inspector's section for a box's parts: how many, of what, Delete, and how the box picks. */
export function boxPartsSection(app: EditorApp, parts: readonly PartPick[]): HTMLElement {
  const el = document.createElement('div');
  el.id = 'ed-box-parts';
  el.className = 'ed-part-pick';
  el.append(h2(boxPartsTitle(app, parts)));
  el.append(text('Delete takes out these floors, and the ceiling under them, so the level below opens up; the rest of the building stays (its edge, its walls, the level under it).'));
  const del = button('Delete', () => app.edits.deleteSelection());
  del.id = 'ed-box-parts-delete';
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  buttons.append(del);
  if (new Set(parts.map((p) => p.placement)).size > 1 && parts.some((p) => app.copyScope.copies(p.placement))) el.append(small('⛓ A linked building among them changes on all its copies.'));
  el.append(buttons, small(BOX_PARTS_HELP));
  return el;
}
