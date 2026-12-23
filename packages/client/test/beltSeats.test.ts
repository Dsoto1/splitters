import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/meshLODLevel';
import { BackdropVisuals } from '../src/backdrop.ts';
import type { ModelLibrary } from '../src/content/models.ts';
import type { PropBatches } from '../src/game/propBatches.ts';
import type { MapStyler } from '../src/mapMeshes.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A prop of the belt 300 m from every player, in the backdrop's own batches, and its level of detail after a frame. */
async function belt(views: number) {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const eyes = Array.from({ length: views }, (_, i) => new FreeCamera(`eye${i}`, new Vector3(0, 2, 0), s));
  s.activeCamera = eyes[0]!;
  s.activeCameras = views > 1 ? eyes : [];
  const near = CreateBox('log', { size: 1 }, s);
  near.material = new StandardMaterial('log_m', s);
  const far = CreateBox('log_low', { size: 1 }, s);
  far.material = near.material;
  for (const m of [near, far]) m.position.y = -10000;
  near.addLODLevel(30, far);
  const models = { staticSources: async () => [near] } as unknown as ModelLibrary;
  const batches = (new BackdropVisuals(s, {} as MapStyler, models) as unknown as { beltBatches(m: ModelLibrary): PropBatches }).beltBatches(models);
  const root = new TransformNode('r', s);
  root.position.set(300, 0, 0);
  // (More copies than are merged into one mesh: a merged one has no levels.)
  expect(await batches.add('log', root, false, null, false, false, 99)).toBe(true);
  return {
    eyes,
    level: () => {
      for (const e of eyes) e.getViewMatrix(true);
      s.onBeforeRenderObservable.notifyObservers(s);
      return batches.copyState(root)!.level;
    },
  };
}

describe('the props past the border in split screen', () => {
  it('are drawn in full for a second player who stands by them', async () => {
    const b = await belt(2);
    expect(b.level()).toBe(1);
    b.eyes[1]!.position.set(300, 2, 5);
    expect(b.level()).toBe(0);
    b.eyes[1]!.position.set(0, 2, 0);
    expect(b.level()).toBe(1);
  });

  it('follow the one player there is', async () => {
    const b = await belt(1);
    expect(b.level()).toBe(1);
    b.eyes[0]!.position.set(300, 2, 5);
    expect(b.level()).toBe(0);
  });
});
