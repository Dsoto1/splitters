import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { freshWorld } from './freshWorld.ts';
import { measureBody, type BodyCull, type BodyExtents } from './meshSelection.ts';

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
}

/** Give each camera the choice to leave `a` out, a dead body whose skeleton has this `pelvis`; false: it is drawn as ever. */
export function layFallen(cull: BodyCull, a: Fallen, pelvis: TransformNode | undefined): boolean {
  if (!pelvis || pelvis.isDisposed() || a.root.isDisposed() || !a.root.isEnabled()) return false;
  // Between its last standing pose and the one it is laid down in, it is in neither place for sure.
  if (a.ragdoll?.tier === 'posed' && !a.ragdoll.frozen) return false;
  a.cullExt ??= measureBody(a.root.getChildMeshes(false) as AbstractMesh[], a.root) ?? undefined;
  if (!a.cullExt) return false;
  freshWorld(pelvis);
  // (A clip moves on once more while the picture is drawn: from where it stood to where it lies, all of it.)
  cull.lay(a.root, pelvis.absolutePosition, a.cullExt, a.fall && !a.ragdoll ? a.root.position : undefined);
  return true;
}
