// DIAGONAL-STOP: a run exactly along a floor's corner-to-corner line kept stopping dead on open, flat floor. Rapier's
// controller, snapping down, misses the box's face on that line and answers with a move that ends in the floor;
// PhysicsWorld.moveCharacter refused it and put the player back, and the same keys gave the same answer every tick.
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, initPhysics } from '../src/index.ts';
import { PhysicsWorld, type GroundHeight } from '../src/sim/physics.ts';
import { quantize } from '../src/sim/constants.ts';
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

/** The most ticks in a row that a run along that line makes no headway, each place kept to the millimetre, as the game does. */
function longestStop(physics: PhysicsWorld, body: ReturnType<PhysicsWorld['createPlayerCollider']>, from: { x: number; y: number; z: number }, step: number, ticks: number, height: number = PLAYER.height, radius: number = PLAYER.radius): number {
  let feet = from;
  let still = 0;
  let longest = 0;
  for (let t = 0; t < ticks; t++) {
    const to = physics.moveCharacter(body, feet, { x: step, y: -PLAYER.gravity / 3600, z: step }, height, radius).feet;
    const kept = { x: quantize(to.x), y: quantize(to.y), z: quantize(to.z) };
    still = Math.hypot(kept.x - feet.x, kept.z - feet.z) < 1e-4 ? still + 1 : 0;
    longest = Math.max(longest, still);
    feet = kept;
  }
  return longest;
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

  // The game keeps a place to the millimetre (movement.ts), the runs above don't: rounded, a body the controller had let
  // sink 2.96 cm into the floor stood 3 cm in it, a hair too deep for the guard's question, and stopped there.
  it('nor does it with every place kept to the millimetre, on floors of 8 m', () => {
    const physics = new PhysicsWorld([floor]);
    const body = physics.createPlayerCollider();
    const stood: string[] = [];
    for (const speed of [0.35, 0.5, 1, 1.5]) for (const way of [1, -1]) for (let i = 0; i < 200; i++) {
      const from = { x: quantize(16 - way * 3 * (1 - i / 200)), y: 0.02, z: quantize(-24 - way * 3 * (1 - i / 200)) };
      const still = longestStop(physics, body, from, (way * PLAYER.runSpeed * speed * Math.SQRT1_2) / 60, 40);
      if (still > 2) stood.push(`${speed} × ${way} from ${from.x}: ${still} ticks`);
    }
    expect(stood).toEqual([]);
  });

  // Ten that stood still for up to a second, of 17,280 such runs over floors of 2 to 32 m anywhere on a map (all on 32 m ones).
  const STOOD: [string, number, number, number, 1 | -1, [number, number, number], [number, number, number]][] = [
    ['crouched, small', 0.78, 1.2, 0.5, 1, [-30.115, 3.02, -114.115], [-4, 3, -88]],
    ['running', 1, 1.8, 1, 1, [-15.393, 3.02, -99.393], [-4, 3, -88]],
    ['crawling', 1, 0.8, 0.35, 1, [-92.202, 7.52, -144.202], [-72, 7.5, -124]],
    ['crawling, large', 1.18, 0.8, 0.35, -1, [-121.034, 3.02, -33.034], [-128, 3, -40]],
    ['crawling, large, elsewhere', 1.18, 0.8, 0.35, 1, [50.886, -1.48, 118.886], [76, -1.5, 144]],
    ['crawling, small', 0.78, 0.8, 0.35, -1, [-108.468, -1.48, 135.532], [-124, -1.5, 120]],
    ['sprinting, large', 1.18, 1.8, 1.5, 1, [-147.398, -1.48, 96.602], [-124, -1.5, 120]],
    ['running, small', 0.78, 1.8, 1, 1, [-40.986, 1.52, 79.014], [-28, 1.5, 92]],
    ['crawling, small, elsewhere', 0.78, 0.8, 0.35, 1, [37.558, 3.02, -62.442], [56, 3, -44]],
    ['crawling, large, a third time', 1.18, 0.8, 0.35, 1, [-16.348, 7.52, -52.348], [8, 7.5, -28]],
  ];
  it.each(STOOD)('nor over a floor of 32 m: %s', (_, size, tall, speed, way, [x, y, z], [cx, top, cz]) => {
    const boxes = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => ({ min: [cx + i * 32 - 16, top - 0.5, cz + k * 32 - 16], max: [cx + i * 32 + 16, top, cz + k * 32 + 16], kind: 'floor' }))) as unknown as WorldBox[];
    const physics = new PhysicsWorld(boxes);
    expect(longestStop(physics, physics.createPlayerCollider(), { x, y, z }, (way * PLAYER.runSpeed * speed * Math.SQRT1_2) / 60, 60, tall * size, PLAYER.radius * size)).toBeLessThanOrEqual(2);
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
