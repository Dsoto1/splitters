import { readFileSync } from 'node:fs';
import { afterEach, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import { PLAYER } from '@tiletrigger/shared';
import { bodyCapsule } from '../src/game/bodyCapsule.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const shape = (m: Mesh) => {
  m.computeWorldMatrix(true);
  const b = m.getBoundingInfo().boundingBox;
  return { points: [...m.getVerticesData('position')!], normals: [...m.getVerticesData('normal')!], order: [...m.getIndices()!], box: [...b.minimumWorld.asArray(), ...b.maximumWorld.asArray()], parts: m.subMeshes.length, on: m.isEnabled() };
};

it('the capsule that stands in for a body: one shape a match, the same capsule as before, there after any of them goes', () => {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const want = shape(CreateCapsule('before', { height: PLAYER.height, radius: PLAYER.radius, tessellation: 12, subdivisions: 2 }, scene));
  const first = bodyCapsule('avatarcap_1', scene);
  const made = scene.geometries.length;
  for (let i = 0; i < 20; i++) {
    const c = bodyCapsule(`avatarcap_${i}`, scene);
    expect(shape(c)).toEqual(want);
    c.dispose();
  }
  first.dispose();
  expect(shape(bodyCapsule('avatarcap_9', scene))).toEqual(want);
  expect(scene.geometries.length).toBe(made);
  // Everybody's capsule is this one (view.ts).
  expect(readFileSync(new URL('../src/game/view.ts', import.meta.url), 'utf8')).not.toContain('CreateCapsule(');
});
