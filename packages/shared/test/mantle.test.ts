import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_SPRINT, MANTLE, PhysicsWorld, buildMapGeometry, emptyInput, initPhysics, stepMovement, type MoveState, type PlayerInput, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

/** An open yard with a block in front of the start (facing +z): `h` high, `d` deep, its near face 1.5 m ahead. */
const yard = (h: number, d = 4) => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const block: WorldBox = { min: [12, 0, 9.5], max: [20, h, 9.5 + d], kind: 'wall', sourceId: 'block' };
  return new PhysicsWorld([...buildMapGeometry(makeMap(tiles)), block]);
};

function play(physics: PhysicsWorld, state: MoveState, inputs: Partial<PlayerInput>[]): MoveState {
  const collider = physics.createPlayerCollider();
  let s = state;
  inputs.forEach((input, i) => (s = stepMovement(physics, collider, s, { ...emptyInput(i), ...input })));
  physics.removeCollider(collider);
  return s;
}
const repeat = (input: Partial<PlayerInput>, n: number) => Array.from({ length: n }, () => input);
const start = (): MoveState => ({ pos: { x: 16, y: 0, z: 8 }, velY: 0, grounded: true });
const settled = (p: PhysicsWorld) => play(p, start(), repeat({}, 10));
const run = { forward: 1, yaw: 0 };
const runJump = { forward: 1, yaw: 0, buttons: BUTTON_JUMP };

/** Mantle and vault (sim/moves.ts MANTLE): jump into a wall with a top in reach climbs onto it; low cover at a run is vaulted. */
describe('mantle and vault', () => {
  it('a 1.9 m wall: a plain jump does not get you up; jump into it climbs onto the top', () => {
    const p = yard(1.9);
    // Walk up to it, then jump (held) into it.
    const at = play(p, settled(p), repeat(run, 20));
    expect(at.pos.z).toBeLessThan(9.5);
    const up = play(p, at, [...repeat(runJump, 30), ...repeat({}, 30)]);
    expect(up.pos.y).toBeGreaterThan(1.85);
    expect(up.pos.z).toBeGreaterThan(9.5);
    expect(up.grounded).toBe(true);
  });

  it('too high a wall (3 m) stays out of reach', () => {
    const p = yard(3);
    const at = play(p, settled(p), repeat(run, 20));
    const up = play(p, at, [...repeat(runJump, 40), ...repeat(run, 30)]);
    expect(up.pos.y).toBeLessThan(0.1);
  });

  it('a jump with no wall ahead is a plain jump', () => {
    const p = yard(1.9);
    const s = play(p, settled(p), [{ yaw: Math.PI, forward: 1, buttons: BUTTON_JUMP }]);
    expect(s.velY).toBeCloseTo(7 - 20 / 60, 1);
  });

  it('low cover (0.9 m, 0.4 m deep) at a run: vaulted over, landing beyond it, still moving', () => {
    const p = yard(0.9, 0.4);
    const at = play(p, settled(p), repeat({ ...run, buttons: BUTTON_SPRINT }, 12));
    const over = play(p, at, [{ ...runJump, buttons: BUTTON_JUMP | BUTTON_SPRINT }, ...repeat({ ...run, buttons: BUTTON_SPRINT }, 50)]);
    expect(over.pos.z).toBeGreaterThan(10.5);
    expect(over.pos.y).toBeLessThan(0.1);
  });

  it('steps the same every time (the host and prediction agree)', () => {
    const p = yard(1.9);
    const inputs = [...repeat(run, 20), ...repeat(runJump, 30), ...repeat(run, 20)];
    const a = play(p, settled(p), inputs);
    const b = play(p, settled(p), inputs);
    expect(b).toEqual(a);
    expect(MANTLE.reachGround).toBeGreaterThan(1.9);
  });
});
