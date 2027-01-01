// WEDGE-STICKS: a body pressed slantwise into the wedge between the floor and a sloped ceiling (under a flight of stairs, a
// fallen slab, a pitched roof's eave) stood still, though the push had a part along the slope's foot and the way there was
// free. The controller takes each step a little deeper under the slope than the guard at its end lets it, or gives up between
// the two; the whole step was refused. What is left of the push along the slope now carries the body on, as along a wall.
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, BUTTON_CROUCH, BUTTON_PRONE, PLAYER, STANCES, emptyInput, initPhysics } from '../src/index.ts';
import { PhysicsWorld } from '../src/sim/physics.ts';
import { stepMovement, type MoveState } from '../src/sim/movement.ts';
import type { WorldBox } from '../src/map/geometry.ts';
import type { Vec3 } from '../src/math.ts';

beforeAll(() => initPhysics());

const box = (min: number[], max: number[], turned: { pitch?: number; yaw?: number } = {}): WorldBox => ({ min, max, kind: 'solid', ...turned }) as unknown as WorldBox;
const STANCE = [['standing', 0, 0], ['crouched', 1, BUTTON_CROUCH], ['lying', 2, BUTTON_PRONE]] as const;

/** A yard 80 m long with a slope over it, its low end in the floor along z = -2: one block, or a row of them `part` m long. */
function yard(deg: number, part: number): PhysicsWorld {
  const pitch = (deg * Math.PI) / 180;
  const y = Math.sin(pitch) * 2;
  const row = Array.from({ length: Math.round(40 / part) }, (_, i) => box([-20 + i * part, y - 0.4, -2], [-20 + (i + 1) * part, y, 2], { pitch }));
  return new PhysicsWorld([box([-40, -0.5, -20], [40, 0, 20]), ...row]);
}

/** Holding forward at `yaw` for `ticks` from `from`: every place it came to. */
function walk(physics: PhysicsWorld, from: Vec3, yaw: number, [, stance, buttons]: (typeof STANCE)[number], scale: number, ticks: number): Vec3[] {
  const body = physics.createPlayerCollider();
  let q: MoveState = { pos: from, velY: 0, grounded: true, ...(stance ? { stance } : {}) };
  const way: Vec3[] = [];
  for (let t = 0; t < ticks; t++) way.push((q = stepMovement(physics, body, q, { ...emptyInput(t), forward: 1, yaw, buttons }, 1, undefined, 1, { scale })).pos);
  physics.removeCollider(body);
  return way;
}

/** As far under the slope at `x` as a body `h` tall fits, and 0.3 m back from there. */
function before(physics: PhysicsWorld, x: number, h: number, r: number): Vec3 {
  let z = 3;
  while (physics.headroom({ x, y: 0.02, z: z - 0.05 }, h, r)) z -= 0.05;
  return { x, y: 0.02, z: z + 0.3 };
}

describe('a body pressed slantwise under a slope', () => {
  it.each([[25, 40], [35, 40], [45, 40], [25, 5], [35, 5], [45, 5]])('of %d°, in blocks of %d m, goes on along it', (deg, part) => {
    const physics = yard(deg, part);
    const open = new PhysicsWorld([box([-40, -0.5, -20], [40, 0, 20])]);
    const stuck: string[] = [];
    for (const [size, { scale }] of Object.entries(BODY_SIZES)) for (const st of STANCE) {
      const [h, r] = [STANCES[st[1]].height * scale, PLAYER.radius * scale];
      const from = before(physics, -14, h, r);
      for (const aside of [30, 60, 80, 90]) {
        const yaw = Math.PI - (aside * Math.PI) / 180;
        const free = walk(open, from, yaw, st, scale, 120);
        const way = walk(physics, from, yaw, st, scale, 120);
        // The second half: the first goes on coming up to the slope.
        const along = (p: Vec3[]) => p[119]!.x - p[59]!.x;
        const kept = along(way) / along(free);
        if (kept < 0.85) stuck.push(`${size}, ${st[0]}, ${aside}° aside: keeps ${Math.round(kept * 100)} %`);
        if (kept > 1.05) stuck.push(`${size}, ${st[0]}, ${aside}° aside: faster than on open floor, ${Math.round(kept * 100)} %`);
        // It never lies in the slope, never leaves the floor by more than a step's lift, and can always back out.
        if (way.some((p) => !physics.headroom(p, h, r))) stuck.push(`${size}, ${st[0]}, ${aside}° aside: in the slope`);
        const [low, high] = [Math.min(...way.slice(60).map((p) => p.y)), Math.max(...way.slice(60).map((p) => p.y))];
        if (low < -0.031 || high > 0.06) stuck.push(`${size}, ${st[0]}, ${aside}° aside: feet from ${low.toFixed(3)} to ${high.toFixed(3)} m`);
        const back = walk(physics, way[119]!, 0, st, scale, 60);
        if (back[59]!.z - way[119]!.z < 0.9 * (walk(open, way[119]!, 0, st, scale, 60)[59]!.z - way[119]!.z)) stuck.push(`${size}, ${st[0]}, ${aside}° aside: does not get out again`);
      }
    }
    expect(stuck).toEqual([]);
  });

  it('straight into the wedge it stands, and goes neither way', () => {
    const physics = yard(35, 40);
    for (const { scale } of Object.values(BODY_SIZES)) for (const st of STANCE) {
      const way = walk(physics, before(physics, 0, STANCES[st[1]].height * scale, PLAYER.radius * scale), Math.PI, st, scale, 180);
      expect(Math.abs(way[179]!.x)).toBeLessThan(0.02);
      expect(way[179]!.z).toBeCloseTo(way[120]!.z, 2);
    }
  });
});
