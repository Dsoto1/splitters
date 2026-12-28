import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { freshWorld } from './freshWorld.ts';
import { BODY_MARGIN, measureBody, type BodyCull, type BodyExtents } from './meshSelection.ts';

/**
 * Fallen bodies left out of the views that can't see them (docs/perf/2026-12-28-fighter-draws; `?perfoff=corpsecull`), by the rule the
 * living go by (meshSelection.ts BodyCull). They were left out of it because their root stays where they died while physics carries the
 * bones away, so every camera drew every body lying about, up to 32: 26 to 29 draws a picture in a fight of 64 on St. Jasper's, 16 to
 * 19 of them of bodies nobody saw.
 *
 * So a fallen body goes by its pelvis, which is where physics (or the death's own clip) has it in this picture: ask after the physics
 * step and just before the picture is drawn.
 */

/** What of a body is asked here (the view's Avatar). */
export interface Fallen {
  root: TransformNode;
  /** Physics has its bones, or it was laid down (`posed`: takes its last pose over its first pictures, then lies `frozen`). */
  ragdoll?: { readonly tier: string; readonly frozen: boolean } | undefined;
  /** Dying by its clip, without physics: its root is with it. */
  fall?: object | undefined;
  cullExt?: BodyExtents | undefined;
  /** Where its pelvis was found, and the rest it was found in (layFallen; null: it may move on). */
  laid?: { x: number; y: number; z: number; rest: object | null } | undefined;
}

/** Give each camera the choice to leave `a` out, a dead body whose skeleton has this `pelvis`; false: it is drawn as ever. */
export function layFallen(cull: BodyCull, a: Fallen, pelvis: TransformNode | undefined): boolean {
  if (!pelvis || pelvis.isDisposed() || a.root.isDisposed() || !a.root.isEnabled()) return false;
  // Between its last standing pose and the one it is laid down in, it is in neither place for sure.
  if (a.ragdoll?.tier === 'posed' && !a.ragdoll.frozen) return false;
  a.cullExt ??= measureBody(a.root.getChildMeshes(false) as AbstractMesh[], a.root) ?? undefined;
  if (!a.cullExt) return false;
  // Come to rest, it stays where it is until physics takes it up again (with bones of its own then): looked for once.
  const rest = a.ragdoll?.frozen ? a.ragdoll : null;
  const laid = (a.laid ??= { x: 0, y: 0, z: 0, rest: null });
  if (!rest || laid.rest !== rest) {
    freshWorld(pelvis);
    const { x, y, z } = pelvis.absolutePosition;
    laid.x = x;
    laid.y = y;
    laid.z = z;
    laid.rest = rest;
  }
  // (A clip moves on once more while the picture is drawn: from where it stood to where it lies, all of it.)
  cull.lay(a.root, laid, a.cullExt, a.fall && !a.ragdoll ? a.root.position : undefined);
  return true;
}

/** How far a skinned thing's points are from its middle at the size it was made, with room for its steps (layThing). */
const reaches = new WeakMap<TransformNode, number>();
/** A walking model's legs and head go this much farther than its rest pose, at the most. */
const THING_STEPS = 1.25;

/**
 * The same choice for a skinned model that is no fighter: a sheep grenade, on its way or held out as a pickup (`?perfoff=sheepbounds`).
 * Its meshes skip the bounds test as a body's do, so each was drawn in every picture whichever way one looked, 9,243 triangles, up to
 * eight of them. `model`: the copy's root, which stands in its middle (ModelLibrary.instantiate).
 */
export function layThing(cull: BodyCull, model: TransformNode): boolean {
  if (model.isDisposed() || !model.isEnabled()) return false;
  freshWorld(model);
  const { x, y, z } = model.absoluteScaling;
  const size = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
  let reach = reaches.get(model);
  if (reach === undefined) {
    const e = size > 0 ? measureBody(model.getChildMeshes(false) as AbstractMesh[], model) : null;
    if (!e) return false;
    reaches.set(model, (reach = Math.hypot(Math.max(Math.abs(e.top), Math.abs(e.bottom)), e.reach) / size));
  }
  cull.around(model, model.absolutePosition, reach * size * THING_STEPS + BODY_MARGIN);
  return true;
}
