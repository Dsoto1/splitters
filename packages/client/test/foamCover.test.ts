/** The Barrier Foam Cannon's wall as a page has it: as big as the host's, nobody's to take, broken when it goes. */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { PhysicsWorld, getWeapon, initPhysics, weaponCode, type CoverSnapshot } from '@tiletrigger/shared';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { showCharges } from '../src/game/foamPucks.ts';
import { CoverState, coverShape } from '../src/game/coverState.ts';
import { CORE_IN, foamKit, SWELL_SECONDS, crazeOrder, smoothCells, swell } from '../src/game/foamWall.ts';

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

  it('no dent reaches the dark core: a crazed cell never looks open', () => {
    const scene = new Scene(new NullEngine());
    const kit = foamKit(scene);
    for (const m of [kit.smooth, kit.crazed]) {
      const p = m.getVerticesData('position')!;
      // The front's points well inside its rim.
      let least = 1;
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]!) < 0.35 && Math.abs(p[i + 1]!) < 0.35) least = Math.min(least, Math.abs(p[i + 2]!));
      expect(least).toBeGreaterThan(0.5 - CORE_IN + 0.02);
    }
  });

  it('every face of a cell is seen from outside: its corners run the way its light does', () => {
    const kit = foamKit(new Scene(new NullEngine()));
    for (const m of [kit.smooth, kit.crazed]) {
      const p = m.getVerticesData('position')!;
      const idx = m.getIndices()!;
      const box = kit.core.getVerticesData('position')!;
      const boxIdx = kit.core.getIndices()!;
      // Which way round a triangle runs, seen from the middle: the box built by Babylon says which is right.
      const turn = (q: ArrayLike<number>, at: ArrayLike<number>, i: number) => {
        const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((d) => q[at[i + k]! * 3 + d]!)) as [number[], number[], number[]];
        const e = b.map((x, d) => x - a[d]!);
        const f = c.map((x, d) => x - a[d]!);
        const n = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!];
        return Math.sign(n[0]! * (a[0]! + b[0]! + c[0]!) + n[1]! * (a[1]! + b[1]! + c[1]!) + n[2]! * (a[2]! + b[2]! + c[2]!));
      };
      const right = turn(box, boxIdx, 0);
      let wrong = 0;
      for (let i = 0; i < idx.length; i += 3) if (turn(p, idx, i) !== right) wrong++;
      expect(wrong).toBe(0);
    }
  });

  it('has its whole face from the first frame, only its depth grows', () => {
    for (let t = 0; t <= SWELL_SECONDS; t += 1 / 60) expect(swell(t).slice(0, 2)).toEqual([1, 1]);
    const depth = [0, 0.1, 0.2, 0.3, SWELL_SECONDS].map((t) => swell(t)[2]);
    expect(depth[0]).toBeGreaterThan(0.3);
    for (let i = 1; i < depth.length; i++) expect(depth[i]!).toBeGreaterThan(depth[i - 1]!);
    expect(depth.at(-1)).toBe(1);
  });

  const page = () => {
    const scene = new Scene(new NullEngine());
    const physics = new PhysicsWorld([{ min: [-20, -1, -20], max: [20, 0, 20] }] as never);
    const broke: string[] = [];
    const covers = new CoverState(scene, physics, (_at, what) => what !== 'set' && broke.push(what));
    const cells = (id: number, source: string) => scene.meshes.filter((m) => m.name === `foamcell_${id}` && (m as unknown as { sourceMesh: { name: string } }).sourceMesh.name === source).length;
    return { scene, covers, broke, smooth: (id: number) => cells(id, 'foamSmooth'), crazed: (id: number) => cells(id, 'foamCrazed') };
  };
  const wall = (id: number, percent: number, x = 0): CoverSnapshot => [id, x, 0, 5, 0, percent, foam()];

  it('a shot near its edge in the first 150 ms is stopped only where foam is drawn', () => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    try {
      const { scene, covers } = page();
      covers.apply([]);
      covers.apply([wall(1, 100)]);
      const [hx, hy] = coverShape(foam()).half;
      // 4 cm inside each end and the top, clear of the rounded corners.
      const shots = [...[0.25, 0.4].flatMap((y) => [[-hx + 0.04, y], [hx - 0.04, y]]), ...[-0.75, -0.25, 0.25, 0.75].map((x) => [x, hy * 2 - 0.04])] as [number, number][];
      const physics = (covers as unknown as { physics: PhysicsWorld }).physics;
      for (const ms of [0, 17, 50, 100, 149, 400]) {
        clock.mockReturnValue(1000 + ms);
        scene.onBeforeRenderObservable.notifyObservers(scene);
        for (const [x, y] of shots) {
          expect(physics.raycastWorld({ x, y, z: 0 }, { x: 0, y: 0, z: 1 }, 10), `the box at ${x}, ${y}`).toBeLessThan(5);
          const seen = scene.pickWithRay(new Ray(new Vector3(x, y, 0), new Vector3(0, 0, 1), 10), (m) => /^foam(cell|core)_1$/.test(m.name));
          expect(seen?.hit, `drawn at ${x}, ${y} after ${ms} ms`).toBe(true);
        }
      }
    } finally {
      clock.mockRestore();
    }
  });

  it('nowhere on its face does the box stop a shot more than 5 cm from drawn foam, whole or crazed', () => {
    const { scene, covers } = page();
    covers.apply([wall(1, 100), wall(2, 1, 6)]);
    const [hx, hy] = coverShape(foam()).half;
    const STEP = 0.01;
    for (const [id, at] of [[1, 0], [2, 6]] as const) {
      const drawn: [number, number][] = [];
      const bare: [number, number][] = [];
      // The outer 10 cm all round: inside it the dark core lies behind every gap.
      for (let x = -hx + STEP / 2; x < hx; x += STEP) for (let y = STEP / 2; y < hy * 2; y += STEP) {
        if (Math.min(hx - Math.abs(x), y, hy * 2 - y) > 0.1) continue;
        const hit = scene.pickWithRay(new Ray(new Vector3(at + x, y, 0), new Vector3(0, 0, 1), 10), (m) => m.name === `foamcell_${id}` || m.name === `foamcore_${id}`)?.hit;
        (hit ? drawn : bare).push([x, y]);
      }
      const gap = Math.max(0, ...bare.map(([x, y]) => Math.min(...drawn.map(([a, b]) => Math.hypot(a - x, b - y)))));
      expect(bare.length, 'the rounding is seen').toBeGreaterThan(0);
      expect(gap).toBeLessThan(0.05);
    }
  });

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
