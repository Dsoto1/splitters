import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import { getWeapon } from '@tiletrigger/shared';
import '../src/content/gltf.ts';
import { CreatureLibrary } from '../src/content/creatures.ts';
import { CreatureAnimator } from '../src/game/creatureAnimator.ts';

/**
 * DEATH-POSE: a player or bot in a creature's skin fell, and its gun stayed in the air at chest height over the body
 * (a character's gun has always gone with its death). Real creature files through the real library.
 */
describe("a creature's gun as it dies", () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CreatureLibrary;
  const ALIVE = { speed: 4, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false };
  const DEAD = { ...ALIVE, speed: 0, alive: false };
  const GRIP = getWeapon('core.rifle').view.hold ?? null;

  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CreatureLibrary(scene);
    vi.spyOn(lib as unknown as { load(kind: string): Promise<unknown> }, 'load').mockImplementation((kind) =>
      LoadAssetContainerAsync(`data:model/gltf-binary;base64,${readFileSync(new URL(`../public/creatures/${kind}.glb`, import.meta.url)).toString('base64')}`, scene, { pluginExtension: '.glb' }));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    scene.dispose();
    engine.dispose();
  });

  const made = async (kind: Parameters<CreatureLibrary['create']>[0]) => {
    const root = new TransformNode('avatar', scene);
    const ch = await lib.create(kind, 'a', { glows: true });
    ch.root.parent = root;
    return new CreatureAnimator(scene, ch, true);
  };

  for (const kind of ['cyclops', 'oculus', 'imp', 'zombie'] as const) {
    it(`${kind}: gone with the fall, back with the next life`, async () => {
      const anim = await made(kind);
      const gun = new TransformNode('held_2', scene);
      anim.hold(gun, GRIP);
      anim.update(0.016, ALIVE);
      expect(gun.isEnabled()).toBe(true);
      anim.update(0.016, DEAD);
      scene.onAfterAnimationsObservable.notifyObservers(scene);
      expect(gun.isEnabled()).toBe(false);
      anim.update(0.016, ALIVE);
      expect(gun.isEnabled()).toBe(true);
    });

    it(`${kind}: a gun whose file comes in after the death isn't drawn over the body`, async () => {
      const anim = await made(kind);
      anim.update(0.016, DEAD);
      const gun = new TransformNode('held_2', scene);
      anim.hold(gun, GRIP);
      expect(gun.isEnabled()).toBe(false);
      anim.update(0.016, ALIVE);
      expect(gun.isEnabled()).toBe(true);
    });
  }
});
