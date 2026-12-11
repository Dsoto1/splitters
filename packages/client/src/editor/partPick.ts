import {
  bayName,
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
  type EraseTarget,
  type MapDocument,
  type SetPieceLibrary,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { button, h2, small, text } from './editorDom.ts';

/** The hover card's and inspector's line on a building with Select. */
export const PART_PICK_HINT = 'Alt-click: pick one part (floor, ceiling, wall, stair)';
/** The inspector's hint under a picked part. */
export const PART_PICK_HELP = 'Alt-click (Option-click on a Mac) picks one part; click selects the whole building.';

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
  if (flat && face.rule !== 'parapet') {
    const s = slabPartAt(doc, px, py, pz, library);
    return pick(s.target, s.level);
  }
  const at = Math.floor((py + 0.01) / h);
  return pick(buildingPartAt(doc, qx, qz, at, library), at);
}

/** The part of a building (its placement) under the pointer: what the pointer's ray hits first of its drawn parts. */
export function partUnderPointer(app: EditorApp, placement: string): PartPick | null {
  const ray = app.ray;
  const hit = app.hover.pieceFace(placement);
  const face: FaceHit | null =
    hit && ray
      ? {
          point: [ray.origin.x + ray.dir.x * hit.distance, ray.origin.y + ray.dir.y * hit.distance, ray.origin.z + ray.dir.z * hit.distance],
          normal: hit.normal as [number, number, number],
          rule: partRuleOf(app.doc, hit.box.sourceId ?? '', app.placeLib)?.rule ?? null,
        }
      : null;
  return partFromHit(app.doc, placement, face, app.hoverPoint, app.level, app.placeLib);
}

/** A picked part's name: "Floor · Level 1 · bay R25 of House". */
export function partTitle(doc: MapDocument, p: PartPick, building: string): string {
  const t = p.target;
  const where =
    t.kind === 'post' ? `corner ${t.corner[0]}, ${t.corner[1]}`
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
  if (app.run(`Delete ${name}`, r.command)) {
    app.toast(`Deleted the ${name} · Ctrl+Z brings it back`);
    // Nothing stays selected: a second Delete must not take the whole building.
    app.setPartPick(null);
    app.setSelection({ tiles: [], entities: [] });
  }
}

/** The inspector's section for a picked part: what it is, Delete (or why it can't be), and how picking works. */
export function partSection(app: EditorApp, p: PartPick): HTMLElement {
  const el = document.createElement('div');
  el.id = 'ed-part-pick';
  el.className = 'ed-part-pick';
  const placement = app.placementOf(p.placement);
  const def = placement && app.pieceDef(placement.piece);
  el.append(h2(partTitle(app.doc, p, def?.displayName ?? 'the building')));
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
  el.append(buttons, small(PART_PICK_HELP));
  return el;
}
