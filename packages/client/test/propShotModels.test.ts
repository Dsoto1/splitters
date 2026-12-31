// The page reads bullets' shot shapes from the models it draws (game/propShotModels.ts), and leaves the same open flames
// out as a server reading the files does (shared flameMaterials): your shots' prediction and the host agree.
import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Scene } from '@babylonjs/core/scene';
import { CORE_PROPS, type ShotMesh } from '@tiletrigger/shared';
import { expect, it } from 'vitest';
import type { ModelLibrary } from '../src/content/models.ts';
import { watchPropMeshes } from '../src/game/propShotMeshes.ts';
import { tapPropModels } from '../src/game/propShotModels.ts';

it('a fire prop\'s flame is no part of its shot shape on the page; every other part is', async () => {
  const scene = new Scene(new NullEngine());
  const names = (file: string): string[] => {
    const b = readFileSync(new URL(`../public/${file}`, import.meta.url));
    return (JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { materials: { name: string }[] }).materials.map((m) => m.name);
  };
  // One box (12 triangles) for each material the real model has.
  const load = async (file: string): Promise<{ meshes: Mesh[] }> => ({
    meshes: names(file).map((n) => {
      const m = CreateBox(n, {}, scene);
      m.material = new StandardMaterial(n, scene);
      return m;
    }),
  });
  const models = { load } as unknown as ModelLibrary;
  tapPropModels(models);
  const got = new Map<string, ShotMesh>();
  const stop = watchPropMeshes((f, m) => got.set(f, m));
  const fires = CORE_PROPS.filter((p) => p.collision && p.flame?.hide?.length);
  const plain = CORE_PROPS.find((p) => p.id === 'prop.sd_brazier')!;
  for (const p of [...fires, plain]) await models.load(p.file);
  await Promise.resolve();
  stop();
  for (const p of fires) expect(got.get(p.file)!.indices.length / 36, p.id).toBe(names(p.file).length - p.flame!.hide!.length);
  expect(got.get(plain.file)!.indices.length / 36).toBe(names(plain.file).length);
});
