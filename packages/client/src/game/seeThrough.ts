import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { OwnedAssets } from '../content/ownedAssets.ts';

/** Blended copies of opaque materials, for bodies drawn see-through (a cloaked Shade, the Phantom power-up) and all they hold. */
const ghosts = new WeakMap<Material, Material>();
const solids = new WeakMap<Material, Material>();
type Worn = { material: Material | null };

/** `mat`'s blended copy, if one was made; and the material a blended copy was made from (any other: itself). */
export const ghostOf = (mat: Material): Material | undefined => ghosts.get(mat);
export const solidOf = (mat: Material): Material => solids.get(mat) ?? mat;

/** Put a mesh in or out of its material's blended copy (only for an opaque one: `transparencyMode` 0). */
export function seeThrough(m: Worn, on: boolean): void {
  const mat = m.material;
  if (!mat) return;
  if (!on) return void (solids.has(mat) && (m.material = solids.get(mat)!));
  if (solids.has(mat) || (mat as Material & { transparencyMode?: number | null }).transparencyMode !== 0) return;
  let g = ghosts.get(mat);
  if (!g) {
    // The copy and its own texture wrappers go with the material they were made from: a body that is thrown away frees
    // only what it was built with (OwnedAssets), and left them in the scene.
    const copies = new OwnedAssets(mat.getScene());
    g = copies.track(() => mat.clone(`${mat.name}_ghost`)) ?? undefined;
    if (!g) return;
    // A gun's drawn reflection (Low: weaponFinish.ts) is the scene's one for all guns: a copy of it is blank and never gets
    // ready, and nothing was drawn at all. (Its other pictures stay copies: a body's own may be changed for sharper ones.)
    if (g instanceof PBRMaterial && mat instanceof PBRMaterial && g.reflectionTexture !== mat.reflectionTexture) {
      const blank = g.reflectionTexture;
      g.reflectionTexture = mat.reflectionTexture;
      blank?.dispose();
    }
    mat.onDisposeObservable.addOnce(() => copies.dispose());
    (g as Material & { transparencyMode?: number | null }).transparencyMode = 2;
    ghosts.set(mat, g);
    solids.set(g, mat);
  }
  m.material = g;
}

/** Give a mesh another material of its own, see-through or not as it is now. */
export function wear(m: Worn, mat: Material): void {
  const ghost = !!m.material && solids.has(m.material);
  m.material = mat;
  if (ghost) seeThrough(m, true);
}
