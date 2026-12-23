/** The Barrier Foam Cannon's wall as a page has it: as big as the host's, nobody's to take, broken when it goes. */
import { beforeAll, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PhysicsWorld, getWeapon, initPhysics, weaponCode, type CoverSnapshot } from '@tiletrigger/shared';
import { CoverState, coverShape } from '../src/game/coverState.ts';

beforeAll(() => initPhysics());

const foam = () => weaponCode(getWeapon('core.barrier_foam'));

describe('a foam wall on the page', () => {
  it('is the box the host has: the size of its weapon\'s cover', () => {
    const half = getWeapon('core.barrier_foam').projectile!.cover!.half;
    const shape = coverShape(foam());
    expect(shape.half).toEqual(half);
    expect(shape.boxes).toEqual([{ half, at: [0, 0] }]);
  });

  it('stops a walk, is never offered with Use, and breaks when it goes', () => {
    const scene = new Scene(new NullEngine());
    const physics = new PhysicsWorld([{ min: { x: -20, y: -1, z: -20 }, max: { x: 20, y: 0, z: 20 } }] as never);
    const broke: { y: number }[] = [];
    const covers = new CoverState(scene, physics, (at) => broke.push(at));
    const row: CoverSnapshot = [1, 0, 0, 5, 0, 100, foam()];
    covers.apply([row]);
    const ray = () => physics.raycastWorld({ x: 0.97, y: 0.5, z: 0 }, { x: 0, y: 0, z: 1 }, 10);
    expect(ray()).toBeCloseTo(4.7, 2);
    for (let slot = -1; slot < 4; slot++) expect(covers.mineInReach(slot, { x: 0, y: 0, z: 4 })).toBeNull();
    covers.apply([]);
    expect(ray()).toBeNull();
    expect(broke).toHaveLength(1);
    covers.dispose();
  });
});
