import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { PLAYER } from '@tiletrigger/shared';
import { perfOn } from './perfSwitches.ts';

const shapes = new WeakMap<Scene, Mesh>();

/**
 * The capsule that stands in for a character until its body has loaded. Everybody who comes back into a fight gets one,
 * nearly always for a body that is there already, so its shape was worked out and sent to the graphics card for nothing at
 * every return (docs/perf/2026-12-28-stj-garbage). Now a match has one shape, kept hidden, and each capsule draws with it.
 * `?perfoff=onecapsule`: a shape of its own for each.
 */
export function bodyCapsule(name: string, scene: Scene): Mesh {
  if (!perfOn('onecapsule')) return build(name, scene);
  let shape = shapes.get(scene);
  if (!shape || shape.isDisposed()) {
    shape = build('avatarcap_shape', scene);
    shape.setEnabled(false);
    shape.isPickable = false;
    shapes.set(scene, shape);
  }
  const m = new Mesh(name, scene);
  shape.geometry!.applyToMesh(m);
  return m;
}

const build = (name: string, scene: Scene): Mesh => CreateCapsule(name, { height: PLAYER.height, radius: PLAYER.radius, tessellation: 12, subdivisions: 2 }, scene);
