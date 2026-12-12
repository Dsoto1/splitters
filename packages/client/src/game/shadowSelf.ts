import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

/**
 * Your own body drawn into the shadow map only (docs/LOOK.md, "Your shadow in first person"): with Arms only, while a
 * shield is worn, for a character whose hat or cape fills the view, and seated, first person hides your body, and it
 * cast no shadow. Now it stays in the scene, animated with your movement as everyone's is, with every mesh under it on
 * layer mask 0: no camera draws it (the scene and every render target without its own list test the mask), and the
 * shadow map, which draws its own list of casters without the mask, still does. Full body's head ball
 * (firstPersonBody.ts) is the same idea on one mesh. A gun or shield put in its hands later is masked the frame it
 * appears (`shadowOnly` runs every frame). A body put away (you die, your look changes) gets its masks back before it
 * goes into the body pool (view.ts retireAvatar, disposeAvatar, keepBody): a bot that took it was drawn without it.
 */

/** Babylon's default layer mask (what a mesh has unless something set it). */
const DEFAULT_MASK = 0x0fffffff;

/** Each mesh's own mask while it is shadow-only, to give back. */
const kept = new WeakMap<AbstractMesh, number>();

/** Every mesh under `root` drawn into the shadow map only (from this frame). */
export function shadowOnly(root: TransformNode): void {
  for (const m of root.getChildMeshes(false)) {
    if (m.layerMask === 0) continue;
    kept.set(m, m.layerMask);
    m.layerMask = 0;
  }
}

/** Seen again: every mesh under `root` back on the mask it had. */
export function shadowOnlyEnd(root: TransformNode): void {
  for (const m of root.getChildMeshes(false)) {
    if (m.layerMask !== 0) continue;
    const was = kept.get(m);
    // (A mesh that was shadow-only before it came under the root, and never set here, keeps its 0.)
    if (was === undefined) continue;
    m.layerMask = was;
    kept.delete(m);
  }
}

/**
 * Whether your hidden body casts its shadow this frame: when the world has shadows at all (Low has none, and then the
 * body stays out of the scene and unanimated, as before) and the switch is on (`?perfoff=selfshadow` measures without).
 */
export function wantsShadowSelf(o: { shadows: boolean; switchOn: boolean }): boolean {
  return o.shadows && o.switchOn;
}
