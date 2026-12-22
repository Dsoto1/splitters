import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';

/**
 * What a scene does with a loaded model's materials before a copy of the model is made. A small module of its own so the
 * model library, which the menu loads too, doesn't carry the match's effects.
 *
 * WARM-GUN-CLOUD: the cloud-shadow plugin (game/cloudShadows.ts) heard of a loaded material only from Babylon, a task
 * after the model's first copy entered the scene, so that copy's first frame built programs without the plugin. A gun
 * new in a hand is drawn for a frame before the atmosphere marks it to catch shadows; the warm-up's copies had that same
 * frame, but without the plugin, so the program that frame needs was built in play.
 */
const takers = new WeakMap<Scene, (material: Material) => void>();

/** `take` gets the materials of every model copied into `scene` from now on, before the copy (again for each copy). */
export function onEnteringMaterials(scene: Scene, take: (material: Material) => void): void {
  takers.set(scene, take);
}

/** A copy of a loaded model is about to enter the scene: its materials, their own setup done, to whoever asked. */
export function enterMaterials(scene: Scene, materials: readonly Material[]): void {
  const take = takers.get(scene);
  if (take) for (const m of materials) take(m);
}
