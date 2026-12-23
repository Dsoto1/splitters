import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CORE_WEAPONS } from '@tiletrigger/shared';

/**
 * What play draws scaled unevenly, for the loading gate's warm-up (GameView.prewarm): a mesh scaled so draws with a
 * program of its own, which the first planted shield and the first rocket of a match built in the middle of the fight
 * (WARM-COVER-WALL). A vehicle's blast ring is the third of the kind (boomRing.ts).
 */

/** A rocket's flame, twice as long as it is wide. */
export function createRocketFlame(scene: Scene, name: string, material: StandardMaterial): Mesh {
  const flame = CreateSphere(name, { diameter: 0.28, segments: 6 }, scene);
  flame.scaling.z = 2;
  flame.material = material;
  return flame;
}

/** The flame as a speck on `stage`, until the returned end; its material is the one play's rockets wear. */
export function warmRocketFlame(scene: Scene, stage: TransformNode, material: StandardMaterial): () => void {
  const flame = createRocketFlame(scene, 'prewarm_rocketFlame', material);
  flame.scaling.scaleInPlace(0.002);
  flame.isPickable = false;
  flame.parent = stage;
  flame.alwaysSelectAsActiveMesh = true;
  return () => flame.dispose(false, false);
}

/** Is this the model of a shield you can plant? Planted, its twin is stretched to fill its boxes (coverState.ts fitToBox). */
export const plants = (model: string): boolean => Object.values(CORE_WEAPONS).some((w) => w.deploy && w.view.model === model);

/**
 * A copy of a held shield stretched as the planted one is: the two models wear the same materials (their body and their
 * glass, stretchedWarm.test.ts), so this one, on the card already, builds the planted one's programs without its file.
 */
export function stretchAsPlanted(node: TransformNode): void {
  node.scaling.x *= 1.1;
}
