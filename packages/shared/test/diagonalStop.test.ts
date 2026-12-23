// DIAGONAL-STOP: a run exactly along a floor's corner-to-corner line kept stopping dead on open, flat floor. Rapier's
// controller, snapping down, misses the box's face on that line and answers with a move that ends in the floor;
// PhysicsWorld.moveCharacter refused it and put the player back, and the same keys gave the same answer every tick.
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, initPhysics } from '../src/index.ts';
import { PhysicsWorld, type GroundHeight } from '../src/sim/physics.ts';
import type { WorldBox } from '../src/map/geometry.ts';

beforeAll(() => initPhysics());

/** One 8 x 8 m floor away from the map's middle (in the middle, rounding hides it), its top at 0. */
const floor = { min: [12, -0.5, -28], max: [20, 0, -20], kind: 'floor' } as unknown as WorldBox;

/** Runs of 40 ticks from 200 places on the floor's line: how many end standing still, the longest stop, the lowest and highest feet. */
function runs(speed: number, height: number, back = false, ground?: GroundHeight) {
  const physics = new PhysicsWorld([floor]);
  const body = physics.createPlayerCollider();
  const step = ((back ? -1 : 1) * speed * Math.SQRT1_2) / 60;
  let stuck = 0;
  let longest = 0;
  let low = Infinity;
  let high = -Infinity;
  let air = 0;
  for (let i = 0; i < 200; i++) {
    const s = (back ? 3 : -3) * (1 - i / 200);
    let feet = { x: 16 + s, y: 0.02, z: -24 + s };
    let still = 0;
    for (let t = 0; t < 40; t++) {
      const r = physics.moveCharacter(body, feet, { x: step, y: -PLAYER.gravity / 3600, z: step }, height, PLAYER.radius, ground);
      still = Math.hypot(r.feet.x - feet.x, r.feet.z - feet.z) < 1e-4 ? still + 1 : 0;
      longest = Math.max(longest, still);
      low = Math.min(low, r.feet.y);
      high = Math.max(high, r.feet.y);
      if (!r.grounded) air++;
      feet = r.feet;
    }
    if (still > 2) stuck++;
  }
  return { stuck, longest, low, high, air };
}

describe("a run along a floor tile's corner-to-corner line", () => {
  const cases: [string, number, number, boolean, GroundHeight | undefined][] = [
    ['running', PLAYER.runSpeed, PLAYER.height, false, undefined],
    ['running the other way', PLAYER.runSpeed, PLAYER.height, true, undefined],
    ['sprinting', PLAYER.runSpeed * 1.5, PLAYER.height, false, undefined],
    ['crouched', PLAYER.runSpeed * 0.5, 1.2, false, undefined],
    ['a coarse bot move', PLAYER.runSpeed, PLAYER.height, false, () => -5],
  ];
  it.each(cases)('%s never stands still, and stays on the floor', (_, speed, height, back, ground) => {
    const r = runs(speed, height, back, ground);
    expect(r.stuck).toBe(0);
    // (A single tick, seldom two, may still pass without headway: the controller starts a hair inside its skin.)
    expect(r.longest).toBeLessThanOrEqual(2);
    expect(r.low).toBeGreaterThan(-0.03);
    expect(r.high).toBeLessThan(0.05);
    expect(r.air).toBe(0);
  });

  it('nor does a run with the body\'s middle exactly over a low step\'s edge (Cedar Lane, spawn_126)', () => {
    const boxes = [
      { min: [-12, -0.5, -4], max: [-4, 0, 4], kind: 'floor' },
      { min: [-12, -0.5, -12], max: [-4, 0, -4], kind: 'floor' },
      { min: [-12, 0, -4], max: [-4, 0.15, -2.6], kind: 'solid' },
    ] as unknown as WorldBox[];
    const physics = new PhysicsWorld(boxes);
    const body = physics.createPlayerCollider();
    const short: number[] = [];
    for (let x = -11.5; x <= -7.5; x += 0.25) {
      let feet = { x, y: 0.02, z: -4 };
      for (let t = 0; t < 30; t++) feet = physics.moveCharacter(body, feet, { x: PLAYER.runSpeed / 60, y: -PLAYER.gravity / 3600, z: 0 }).feet;
      if (feet.x - x < 2) short.push(x);
    }
    expect(short).toEqual([]);
  });

  it('a wall on the line still stops the run', () => {
    const wall = { min: [16.5, 0, -28], max: [16.7, 3, -20], kind: 'wall' } as unknown as WorldBox;
    const physics = new PhysicsWorld([floor, wall]);
    const body = physics.createPlayerCollider();
    const step = (PLAYER.runSpeed * Math.SQRT1_2) / 60;
    for (let i = 0; i < 100; i++) {
      let feet = { x: 13 + i * 0.02, y: 0.02, z: -27 + i * 0.02 };
      // (Along the wall it slides on; stop before the wall's end.)
      for (let t = 0; t < 90 && feet.z < -21; t++) feet = physics.moveCharacter(body, feet, { x: step, y: -PLAYER.gravity / 3600, z: step }).feet;
      expect(feet.x).toBeLessThan(16.5 - PLAYER.radius);
    }
  });
});
