import type { Node } from '@babylonjs/core/node';

/**
 * Mark a node whose meshes are small and cast only within SMALL_CASTER_REACH of the camera (atmosphere.ts): pickups
 * and held guns, whose shadow is a speck past a few metres (a crowd's guns were a fifth of the shadow pass's draws).
 * Kept apart from Atmosphere so the pickups' and weapons' modules don't pull the shadow code in with them.
 */
export function castSmall(node: Node): void {
  node.metadata = { ...(node.metadata as object | null), smallCasters: true };
}

/** Thrown things as big as a crate: their shadow is more than a speck wherever it falls, so they cast as they are. */
const BIG_SHOTS: ReadonlySet<string> = new Set(['sheep', 'vortex']);

/**
 * The same for what flies or lies armed (`look`: its projectile look; `?perfoff=shotshadows`). Most are copies of one model, and a shadow
 * map draws all copies of a model or none: a rocket anywhere within 180 m was drawn into all three of High's maps, 45,000 to 72,000
 * triangles a picture in a fight of 64 (docs/perf/2026-12-28-fighter-draws). Past the reach of a gun's shadow the farthest map begins, with
 * a point 27 cm wide: a rocket as thick as an arm is less than one.
 */
export function castAsShot(node: Node, look: string): void {
  if (!BIG_SHOTS.has(look)) castSmall(node);
}

/** Whether a node or one above it was marked with castSmall. */
export function underSmall(n: Node | null): boolean {
  for (; n; n = n.parent) if ((n.metadata as { smallCasters?: boolean } | null)?.smallCasters) return true;
  return false;
}
