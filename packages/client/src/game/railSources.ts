import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { V3 } from './railLightPlan.ts';

/**
 * How the Rail Light is drawn (`?rail=`, for tests and pictures): `sheet`, as the flat pieces everywhere; `off`, not at all;
 * `cone`, the pale see-through cone it was before, that lights nothing (the two side by side on a real phone). railLight.ts.
 */
export type RailLook = 'light' | 'sheet' | 'off' | 'cone';
export function railLook(): RailLook {
  const q = typeof window === 'undefined' ? null : new URLSearchParams(window.location?.search ?? '').get('rail');
  return q === 'sheet' || q === 'off' || q === 'cone' ? q : 'light';
}

/** Whose gun a light is on. */
export interface RailOwner {
  /** Their slot in the match (-1: nobody's yet). */
  slot(): number;
  /** Whether they stand (a fallen fighter's light is out). */
  lit?(): boolean;
  /** Where the light is and which way it looks while its gun isn't drawn (their eye at a scope, a body left out of the picture in a crowd); null: it is out. */
  stand?(): { at: V3; way: V3 } | null;
}

/** A gun's light as built on it (attachments.ts): a node at its front, looking along +z. */
export interface RailSource {
  node: TransformNode;
  /** On a first-person gun. */
  own: boolean;
  owner: RailOwner;
  /** Its lens: whether it is lit, when it last came on (s), how far it has come up (0 to 1). */
  on: boolean;
  came: number;
  glow: number;
}
export const railSources = new Set<RailSource>();

/** A light at the front of `holder` (its attachment), `z` m along it in the holder's own scale. */
export function railLightAt(holder: TransformNode, z: number, own: boolean, owner: RailOwner): void {
  const node = new TransformNode('rail_light', holder.getScene());
  node.parent = holder;
  node.position.z = z;
  const source: RailSource = { node, own, owner, on: false, came: -Infinity, glow: 0 };
  railSources.add(source);
  node.onDisposeObservable.add(() => railSources.delete(source));
}
