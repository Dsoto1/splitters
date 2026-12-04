import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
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

/** The name ending of the node a turned-round shield's parts hang from (faceFlipModel). */
export const FACE_FLIP_NODE = 'faceFlip';

/**
 * A shield drawn turned half round (`view.faceFlip`: the Zulu Shield, owner 2026-12-04): its parts hang from a node
 * turned π about the upright inside the model's own node, so everything that works from that node (where the hand
 * grips, the first-person place, the third-person hold, the wear marks, a pickup's turn) sees a shield whose face (+z)
 * is the side it was not built facing. Once per node; nothing for other weapons.
 */
export function faceFlipModel(node: TransformNode, def: Pick<WeaponDefinition, 'view'>): void {
  if (!def.view.faceFlip || node.metadata?.faceFlipped) return;
  const turn = new TransformNode(`${node.name}_${FACE_FLIP_NODE}`, node.getScene());
  turn.parent = node;
  turn.rotation.y = Math.PI;
  for (const c of node.getChildren().slice()) if (c !== turn) c.parent = turn;
  node.metadata = { ...(node.metadata ?? {}), faceFlipped: true };
}

/**
 * Scale a weapon's model node as its weapon says (weaponModelScale), once per node, and turn a shield drawn turned
 * round (faceFlipModel): every view draws a weapon's model through here.
 */
export function scaleWeaponModel(node: TransformNode, def: Pick<WeaponDefinition, 'view'>, firstPerson = false): void {
  faceFlipModel(node, def);
  const k = weaponModelScale(def, firstPerson);
  if (!k || node.metadata?.weaponScaled) return;
  node.scaling.multiplyInPlace(new Vector3(k[0], k[1], k[2]));
  node.metadata = { ...(node.metadata ?? {}), weaponScaled: true };
}
