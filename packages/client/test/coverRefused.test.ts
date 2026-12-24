/**
 * Cover whose model can't be fetched (a lost connection): the box stops shots, so something must be seen there. The
 * rows of bags are drawn in code then, and no error is left that nobody catches (it offered a crash report).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { CORE_WEAPONS, PhysicsWorld, initPhysics, weaponCode, type CoverSnapshot } from '@tiletrigger/shared';
import { CoverState } from '../src/game/coverState.ts';
import type { ModelLibrary } from '../src/content/models.ts';

const unhandled: unknown[] = [];
const onUnhandled = (e: unknown) => void unhandled.push(e);
beforeAll(() => {
  process.on('unhandledRejection', onUnhandled);
  return initPhysics();
});
afterAll(() => void process.off('unhandledRejection', onUnhandled));

const shield = Object.values(CORE_WEAPONS).find((w) => w.deploy)!;
const settle = async () => {
  for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0));
};

describe('cover whose model is refused', () => {
  for (const [name, row] of [
    ['a sandbag wall', [1, 0, 0, 5, 0, 100]],
    ['a planted shield', [1, 0, 0, 5, 0, 100, weaponCode(shield), 0]],
  ] as [string, CoverSnapshot][])
    it(`${name}: bags drawn in code, gone with it, no error left over`, async () => {
      const scene = new Scene(new NullEngine());
      const physics = new PhysicsWorld([{ min: [-20, -1, -20], max: [20, 0, 20] }] as never);
      const models = { instantiate: async (file: string): Promise<TransformNode> => Promise.reject(new Error(`Unable to load from ${file}`)) } as unknown as ModelLibrary;
      const covers = new CoverState(scene, physics, () => {}, models);
      const bags = () => scene.meshes.filter((m) => m.name === 'bag_1').length;
      covers.apply([row]);
      await settle();
      expect(bags()).toBe(11);
      expect(unhandled).toEqual([]);
      covers.apply([]);
      expect(bags()).toBe(0);
      // Gone before the answer came: nothing is drawn after it.
      covers.apply([row]);
      covers.apply([]);
      await settle();
      expect(bags()).toBe(0);
      expect(unhandled).toEqual([]);
      covers.dispose();
    });
});
