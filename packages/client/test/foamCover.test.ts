/** The Barrier Foam Cannon's wall as a page has it: as big as the host's, nobody's to take, broken when it goes. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PhysicsWorld, getWeapon, initPhysics, weaponCode, type CoverSnapshot } from '@tiletrigger/shared';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { showCharges } from '../src/game/foamPucks.ts';
import { CoverState, coverShape } from '../src/game/coverState.ts';
import { SKIN_SECONDS, SWELL_SECONDS, crazeOrder, smoothCells, swell } from '../src/game/foamWall.ts';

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
    const physics = new PhysicsWorld([{ min: [-20, -1, -20], max: [20, 0, 20] }] as never);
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

  it('counts its health in eight smooth cells, one less for every 15 damage, one left to the last', () => {
    const seen = (health: number) => smoothCells(Math.ceil((health / 120) * 100));
    expect([120, 106, 105, 91, 90, 60, 45, 30, 16, 15, 1].map(seen)).toEqual([8, 8, 7, 7, 6, 4, 3, 2, 2, 1, 1]);
    expect([...crazeOrder(7)].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(crazeOrder(7)).toEqual(crazeOrder(7));
    expect(crazeOrder(7)).not.toEqual(crazeOrder(8));
  });

  it('the gauge on the gun shows the charges: a spent one sinks into its hole, a new one rises', () => {
    const scene = new Scene(new NullEngine());
    const gun = new TransformNode('gun', scene);
    let now = 1000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    const out = () => scene.meshes.filter((m) => m.name.startsWith('foamPuck_') && m.isEnabled()).length;
    showCharges(gun, 4);
    showCharges(gun, 4);
    expect(out()).toBe(4);
    showCharges(gun, 3);
    now += 300;
    showCharges(gun, 3);
    expect(out()).toBe(3);
    now += 100;
    showCharges(gun, 4);
    expect(out()).toBe(4);
    clock.mockRestore();
    gun.dispose();
    expect(out()).toBe(0);
  });

  it('is seen at once, at its full face after 0.15 s, fat after 0.4 s', () => {
    for (const k of swell(0)) expect(k).toBeGreaterThan(0.3);
    expect(swell(SKIN_SECONDS).slice(0, 2)).toEqual([1, 1]);
    expect(swell(SWELL_SECONDS)).toEqual([1, 1, 1]);
  });

  const page = () => {
    const scene = new Scene(new NullEngine());
    const physics = new PhysicsWorld([{ min: [-20, -1, -20], max: [20, 0, 20] }] as never);
    const broke: string[] = [];
    const covers = new CoverState(scene, physics, (_at, what) => broke.push(what));
    const cells = (id: number, source: string) => scene.meshes.filter((m) => m.name === `foamcell_${id}` && (m as unknown as { sourceMesh: { name: string } }).sourceMesh.name === source).length;
    return { scene, covers, broke, smooth: (id: number) => cells(id, 'foamSmooth'), crazed: (id: number) => cells(id, 'foamCrazed') };
  };
  const wall = (id: number, percent: number, x = 0): CoverSnapshot => [id, x, 0, 5, 0, percent, foam()];

  it('crazes a cell at a time, with crumbs, and never has one less', () => {
    const { covers, broke, smooth, crazed } = page();
    covers.apply([]);
    covers.apply([wall(1, 100)]);
    expect([smooth(1), crazed(1)]).toEqual([8, 0]);
    covers.apply([wall(1, 75)]);
    expect([smooth(1), crazed(1)]).toEqual([6, 2]);
    expect(broke).toEqual(['crumbs', 'crumbs']);
    covers.apply([wall(1, 1)]);
    expect([smooth(1), crazed(1)]).toEqual([1, 7]);
    covers.apply([]);
    expect([smooth(1), crazed(1)]).toEqual([0, 0]);
    expect(broke.at(-1)).toBe('foam');
  });

  it('shows the damage it had when you came in, without crumbs or swelling', () => {
    const { scene, covers, broke, smooth } = page();
    covers.apply([wall(1, 50)]);
    expect(smooth(1)).toBe(4);
    expect(broke).toEqual([]);
    expect(scene.getTransformNodeByName('cover_1')!.scaling.x).toBe(1);
  });

  it('an oldest that makes room sinks and breaks nothing; one shot down in the same moment as nothing else breaks', () => {
    const { scene, covers, broke } = page();
    covers.apply([]);
    covers.apply([wall(1, 100), wall(2, 100, 4)]);
    covers.apply([wall(2, 100, 4), wall(3, 100, 8)]);
    expect(broke).toEqual([]);
    expect(scene.getTransformNodeByName('cover_1')).not.toBeNull();
    covers.apply([wall(3, 100, 8)]);
    expect(broke).toEqual(['foam']);
    expect(scene.getTransformNodeByName('cover_2')).toBeNull();
  });
});
