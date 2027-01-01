import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { FINISH_GUNS } from '@tiletrigger/shared/gunPieceSeats';
import { attachPieces } from '../src/game/gunPieces.ts';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc') as () => void;

/** A match left behind is let go: the finishes' shared pattern held the last one that had a painted gun (some 80 MB) until the next. */
async function match(finish?: string): Promise<WeakRef<Scene>> {
  const engine = new NullEngine();
  const scene = new Scene(engine);
  const root = new TransformNode('gun', scene);
  const mesh = CreateBox('body', { size: 1 }, scene);
  mesh.parent = root;
  const plain = new PBRMaterial('gun', scene);
  mesh.material = plain;
  await plain.forceCompilationAsync(mesh);
  if (finish) {
    await attachPieces(root, Object.keys(FINISH_GUNS)[0]!, true, { finish }, () => Promise.reject(new Error('no model needed')));
    expect(mesh.material.name).toBe(`gun_${finish}`);
  }
  scene.dispose();
  engine.dispose();
  return new WeakRef(scene);
}

it.each([['no finish', undefined], ['a finish', 'forest']])('a match with %s is let go once it is left', async (_name, finish) => {
  const left = await match(finish);
  // (Babylon itself remembers the last scene made and the last shader compiled: a plain match takes both places.)
  await match();
  for (let i = 0; i < 20 && left.deref(); i++) {
    await new Promise((r) => setTimeout(r, 20));
    gc();
  }
  expect(left.deref() === undefined).toBe(true);
});
