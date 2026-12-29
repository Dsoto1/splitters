// Stairs that are one kit piece: people of all three sizes walk up and down them without a jump, whichever way they are turned, and bots find the way
// both ways wherever on a map they stand. (Tiles' and parts' stairs have their own: stairTreads.test.ts, stairPresets.test.ts.)
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, PhysicsWorld, buildMapGeometry, emptyInput, getProp, initPhysics, stepMovement, type MoveState, type Vec3, type WorldBox } from '../src/index.ts';
import { NavWorld, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Kit stairs, their foot at −z, their head at +z. */
const STAIRS = ['kit.hull.stairs_wide'];

describe.each(STAIRS)('%s', (id) => {
  const prop = getProp(id)!;
  const [, high, deep] = prop.size;
  /** The stair at (x, z), turned, on a floor, with a landing of its height behind its head. `at(along)`: a place on its middle line, from its middle towards its head. */
  function set(x: number, z: number, yaw: number) {
    const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-2, 0, 0]]);
    map.entities = [{ id: 'stair', kind: 'prop', model: id, position: [x, 0, z], yaw, scale: 1, solid: true, tint: null }];
    const steps = buildMapGeometry(map).filter((b) => b.sourceId === 'stair');
    const at = (along: number, y = 0): Vec3 => ({ x: x + Math.sin(yaw) * along, y, z: z + Math.cos(yaw) * along });
    const slab = (min: [number, number, number], max: [number, number, number], sourceId: string): WorldBox => ({ min, max, kind: 'floor', sourceId }) as WorldBox;
    const c = at(deep / 2 + 2);
    return { steps, at, boxes: [...steps, slab([x - 9, -0.4, z - 9], [x + 9, 0, z + 9], 'floor'), slab([c.x - 2, high - 0.3, c.z - 2], [c.x + 2, high, c.z + 2], 'landing')] };
  }
  const TURNS = [0, 1, 2, 3].map((q) => (q * Math.PI) / 2);

  it('has treads at least 0.42 m deep and no rise over 0.3 m', () => {
    const steps = [...set(0, 0, 0).steps].sort((a, b) => a.max[1] - b.max[1]);
    expect(steps.length).toBeGreaterThan(5);
    steps.forEach((s, i) => {
      expect(s.max[1] - (steps[i - 1]?.max[1] ?? 0)).toBeLessThanOrEqual(0.3);
      expect((steps[i + 1]?.min[2] ?? deep / 2) - s.min[2]).toBeGreaterThanOrEqual(0.42);
    });
    expect(steps.at(-1)!.max[1]).toBeCloseTo(high, 2);
  });

  it.each(Object.entries(BODY_SIZES).map(([size, b]) => [size, b.scale] as const))('a %s body walks up and down it, in every turn', (_size, scale) => {
    for (const yaw of TURNS) {
      const { at, boxes } = set(0, 0, yaw);
      const physics = new PhysicsWorld(boxes);
      const c = physics.createPlayerCollider();
      const walk = (from: Vec3, face: number, to: Vec3) => {
        let s: MoveState = { pos: from, velY: 0, grounded: true };
        for (let t = 0; t < 300 && Math.hypot(to.x - s.pos.x, to.z - s.pos.z) > 0.2; t++) s = stepMovement(physics, c, s, { ...emptyInput(t), forward: 1, yaw: face }, 1, undefined, 1, { scale });
        return s.pos;
      };
      // (Five seconds for 6 m: whoever sticks at a step is still there.)
      const up = walk(at(-deep / 2 - 1), yaw, at(deep / 2 + 1));
      expect(up.y, `up, turned ${yaw}`).toBeGreaterThan(high - 0.05);
      const down = walk(at(deep / 2 + 0.8, high), yaw + Math.PI, at(-deep / 2 - 1));
      expect(down.y, `down, turned ${yaw}`).toBeLessThan(0.05);
      physics.removeCollider(c);
    }
  });

  it('bots find the way up and down, in every turn, wherever on a map it stands', { timeout: 60_000 }, () => {
    const missing: string[] = [];
    for (const yaw of TURNS) for (const [x, z] of [[0, 0], [3.07, -8.13], [-40.55, 12.31], [77.9, 60.02], [120.26, -90.7]] as const) {
      const { at, boxes } = set(x, z, yaw);
      const nav = NavWorld.build(boxes, null);
      const [foot, head] = [at(-deep / 2 - 1), at(deep / 2 + 1.5, high)];
      for (const [way, a, b] of [['up', foot, head], ['down', head, foot]] as const) {
        const end = nav.findPath(a, b)?.at(-1);
        if (!end || Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z) > 0.6) missing.push(`${way}, turned ${yaw.toFixed(2)}, at ${x}, ${z}`);
      }
      nav.destroy();
    }
    expect(missing).toEqual([]);
  });
});
