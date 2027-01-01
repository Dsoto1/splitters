import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Splats } from '../src/game/splatDecals.ts';

/**
 * A mark spreads over its first quarter second: new texture coordinates in every picture, for the same shader. Its buffer
 * takes them; nothing about the mesh is marked as other than it was (`?perfoff=markspread`: as before).
 */
const engines: NullEngine[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  for (const e of engines.splice(0)) e.dispose();
});

async function spreading(uvOnly: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  scene.activeCamera = new FreeCamera('eye', new Vector3(0, 2, -4), scene);
  const told = new Promise((r) => scene.onNewMeshAddedObservable.addOnce(r));
  const floor = CreateBox('floor', { width: 6, height: 0.2, depth: 6 }, scene);
  floor.position.y = -0.1;
  floor.material = new StandardMaterial('floor', scene);
  floor.computeWorldMatrix(true);
  await told;
  vi.spyOn(Math, 'random').mockReturnValue(0.3);
  let now = 10_000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  const splats = new Splats(scene, () => null);
  splats.uvOnly = uvOnly;
  expect(splats.land('blood', { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 2)).toBeGreaterThan(0);
  splats.update();
  const mark = scene.meshes.find((m) => m.name === 'splat_blood') as Mesh;
  const marked = vi.spyOn(mark, '_markSubMeshesAsAttributesDirty');
  const buffer = mark.getVertexBuffer(VertexBuffer.UVKind)!;
  const seen: number[][] = [];
  for (let i = 0; i < 20; i++) {
    now += 16;
    splats.update();
    seen.push([...(mark.getVerticesData(VertexBuffer.UVKind) ?? [])]);
  }
  return { seen, marked: marked.mock.calls.length, same: mark.getVertexBuffer(VertexBuffer.UVKind) === buffer };
}

describe('a mark that spreads', () => {
  it('has the same coordinates in every picture as before, and is not looked at again as a mesh with other attributes', async () => {
    const before = await spreading(false);
    const after = await spreading(true);
    expect(before.marked).toBeGreaterThan(5);
    expect(after.marked).toBe(0);
    expect(after.same).toBe(true);
    expect(new Set(after.seen.map((s) => s.join())).size).toBeGreaterThan(5);
    expect(after.seen).toEqual(before.seen);
  });
});
