import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { WeaponDefinition } from '@tiletrigger/shared';

// A weapon model's draw-time scale (view.modelScale in every view, view.modelScale3p on top of it everywhere but first
// person). Character Select loads it with the melee holds (shieldArm3p.ts), on demand: only melee weapons and shields
// have a scale (its test keeps it so), and the menu's first JS has no room (docs/LOADING.md).

/** The scale a weapon's model is drawn at (across, up, through), or null for its built size. */
export function weaponModelScale(def: Pick<WeaponDefinition, 'view'>, firstPerson: boolean): [number, number, number] | null {
  const a = def.view.modelScale;
  const b = firstPerson ? undefined : def.view.modelScale3p;
  if (!a && !b) return null;
  return [(a?.[0] ?? 1) * (b?.[0] ?? 1), (a?.[1] ?? 1) * (b?.[1] ?? 1), (a?.[2] ?? 1) * (b?.[2] ?? 1)];
}

/** Scale a weapon's model node as its weapon says (weaponModelScale), once per node. */
export function scaleWeaponModel(node: TransformNode, def: Pick<WeaponDefinition, 'view'>, firstPerson = false): void {
  const k = weaponModelScale(def, firstPerson);
  if (!k || node.metadata?.weaponScaled) return;
  node.scaling.multiplyInPlace(new Vector3(k[0], k[1], k[2]));
  node.metadata = { ...(node.metadata ?? {}), weaponScaled: true };
}
