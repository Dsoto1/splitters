import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ARSENAL_LOOKS, createArsenalProjectile } from '../src/game/arsenalVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const newScene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};
/** The EMP's orb is built by empFx.ts; bubbles and goo are instances of a shape of their own. */
const looks = [...ARSENAL_LOOKS].filter((l) => !['pulse', 'pulseWide', 'bubble', 'goo'].includes(l));
const parts = (node: ReturnType<typeof createArsenalProjectile>) => node.getChildMeshes(false) as Mesh[];
const drawn = (m: Mesh) => {
  m.computeWorldMatrix(true);
  const b = m.getBoundingInfo().boundingBox;
  return { at: [...m.getWorldMatrix().asArray()], points: [...m.getVerticesData('position')!], normals: [...m.getVerticesData('normal')!], order: [...m.getIndices()!], box: [...b.minimumWorld.asArray(), ...b.maximumWorld.asArray()], look: m.material!.name, parts: m.subMeshes.length, on: m.isEnabled() };
};

describe("a shot's shapes (arsenalVisuals.ts)", () => {
  it('are made once: the next shot of a look draws with the same ones, and makes none', () => {
    const scene = newScene();
    for (const look of looks) {
      const first = createArsenalProjectile(scene, 1, look);
      const made = scene.geometries.length;
      const second = createArsenalProjectile(scene, 2, look);
      expect(scene.geometries.length, look).toBe(made);
      expect(parts(second).map(drawn), look).toEqual(parts(first).map(drawn));
      // Its own meshes: a part turned or stretched in one shot leaves the other alone.
      expect(new Set([...parts(first), ...parts(second)]).size).toBe(parts(first).length * 2);
    }
  });

  it('stay when a shot goes, the last of its look too', () => {
    const scene = newScene();
    for (const look of looks) {
      const was = createArsenalProjectile(scene, 1, look);
      const want = parts(was).map(drawn);
      was.dispose();
      const made = scene.geometries.length;
      const next = createArsenalProjectile(scene, 1, look);
      expect(scene.geometries.length, look).toBe(made);
      expect(parts(next).map(drawn), look).toEqual(want);
    }
  });

  it('are no more however many shots are fired, are never drawn by themselves, and end with the match', () => {
    const scene = newScene();
    const fire = () => {
      for (const look of looks) createArsenalProjectile(scene, 1, look).dispose();
    };
    fire();
    const kept = scene.meshes.length;
    expect(kept).toBeGreaterThan(0);
    for (let i = 0; i < 20; i++) fire();
    expect(scene.meshes.length).toBe(kept);
    expect(scene.meshes.some((m) => m.isEnabled())).toBe(false);
    scene.dispose();
    // Another match makes its own.
    expect(parts(createArsenalProjectile(newScene(), 1, 'nail'))[0]!.isDisposed()).toBe(false);
  });
});
