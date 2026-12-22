import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';

/**
 * What a scene does with a loaded model's materials before the model is drawn. A small module of its own so the model
 * library, which the menu loads too, doesn't carry the match's effects.
 *
 * WARM-GUN-CLOUD: the cloud-shadow plugin (game/cloudShadows.ts) heard of a loaded material only from Babylon, a task
 * after the model's first copy entered the scene, so that copy's first frame built programs without the plugin. A gun
 * new in a hand is drawn for a frame before the atmosphere marks it to catch shadows; the warm-up's copies had that same
 * frame, but without the plugin, so the program that frame needs was built in play.
 */
const takers = new WeakMap<Scene, (material: Material) => void>();

/** `take` gets every material of a model loaded into `scene` from now on, before the model's first copy. */
export function onLoadedMaterials(scene: Scene, take: (material: Material) => void): void {
  takers.set(scene, take);
}

/** A model is in: its materials, to whoever asked for the scene's. */
export function materialsLoaded(scene: Scene, materials: readonly Material[]): void {
  const take = takers.get(scene);
  if (take) for (const m of materials) take(m);
}
