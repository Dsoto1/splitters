import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { cloudReady } from './cloudShadows.ts';

/** A vehicle's blast: the shockwave, a flat ring racing out along the ground (GameView.vehicleExplosion). */
export function createBoomRing(scene: Scene): { ring: Mesh; grow: (f: number, radius: number, strength: number) => void } {
  const ring = CreateTorus('boomRing', { diameter: 1, thickness: 0.06, tessellation: 40 }, scene);
  const mat = new StandardMaterial('boomRingMat', scene);
  mat.diffuseColor = Color3.FromHexString('#fff1d6');
  mat.emissiveColor = Color3.FromHexString('#fff1d6');
  mat.specularColor = new Color3(0.1, 0.1, 0.1);
  cloudReady(mat);
  ring.material = mat;
  ring.isPickable = false;
  // From its first frame, not a frame later (the atmosphere's sweep of new meshes): one program, not two.
  ring.receiveShadows = true;
  return {
    ring,
    grow: (f, radius, strength) => {
      const r = radius * 0.5 + radius * 3 * Math.sqrt(f);
      ring.scaling.set(r, 1 + 6 * (1 - f), r);
      mat.alpha = 0.7 * strength * (1 - f);
    },
  };
}

/**
 * The loading gate's warm-up (GameView.warmBatches): the ring as play stretches it, wider than it is tall. Scaled
 * unevenly it draws with a program of its own, which the first vehicle to blow up built in the middle of the fight.
 * A speck on `stage`, near invisible, until the returned end.
 */
export function warmBoomRing(scene: Scene, stage: TransformNode): () => void {
  const { ring } = createBoomRing(scene);
  ring.parent = stage;
  ring.scaling.set(0.002, 0.001, 0.002);
  ring.material!.alpha = 0.001;
  ring.alwaysSelectAsActiveMesh = true;
  return () => {
    ring.material?.dispose();
    ring.dispose();
  };
}
