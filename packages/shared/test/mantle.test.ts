import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_JUMP, BUTTON_SPRINT, MANTLE, PLAYER, PhysicsWorld, buildMapGeometry, emptyInput, initPhysics, stepMovement, type MoveState, type PlayerInput, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

/** An open yard with a block in front of the start (facing +z): `h` high, `d` deep, its near face 1.5 m ahead; `lean`: degrees it leans out over
 * the climber; `roof`: a ceiling this high. */
const yard = (h: number, d = 4, lean = 0, roof?: number) => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const block: WorldBox = { min: [12, 0, 9.5], max: [20, h, 9.5 + d], kind: 'wall', sourceId: 'block', ...(lean ? { pitch: (lean * Math.PI) / 180 } : {}) };
  const over: WorldBox[] = roof ? [{ min: [12, roof, 6], max: [20, roof + 0.3, 16], kind: 'wall', sourceId: 'roof' }] : [];
  return new PhysicsWorld([...buildMapGeometry(makeMap(tiles)), block, ...over]);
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

  // CLIMB-BY-A-HAIR: along a leaning face the body rises a little short of its step, which was taken for a ceiling.
  it('a wall that leans out a little is climbed like an upright one, from wherever you stand at it', () => {
    const missed: string[] = [];
    for (const lean of [0, 0.5, 1, 3, 8])
      for (const h of [1.7, 1.9]) {
        const p = yard(h, 0.4, lean);
        for (let z = 8.2; z < 9; z += 0.07) {
          let top = 0;
          let s = play(p, { ...start(), pos: { x: 16, y: 0, z } }, repeat({}, 5));
          for (let i = 0; i < 40; i++) top = Math.max(top, (s = play(p, s, [runJump])).pos.y);
          if (top < h) missed.push(`leaning ${lean}, ${h} m, from ${z.toFixed(2)}`);
        }
        p.free();
      }
    expect(missed).toEqual([]);
  });

  it('a ceiling over the wall still ends the climb: a head at it rises no further', () => {
    for (const lean of [0, 3])
      for (const gap of [0.1, 0.15, 0.2]) {
        const roof = 1.7 + PLAYER.height + gap;
        const p = yard(1.7, 4, lean, roof);
        let s = play(p, { ...start(), pos: { x: 16, y: 0, z: 8.9 } }, repeat({}, 5));
        for (let i = 0; i < 40 && s.pos.y + PLAYER.height < roof - 0.045; i++) s = play(p, s, [runJump]);
        expect(s.pos.y + PLAYER.height, `leaning ${lean}, ${gap} m`).toBeGreaterThan(roof - 0.045);
        expect(s.velY).toBeGreaterThan(1);
        s = play(p, s, repeat(runJump, 2));
        expect(s.velY, `leaning ${lean}, ${gap} m`).toBeLessThanOrEqual(0);
        expect(s.pos.y + PLAYER.height).toBeLessThan(roof);
        p.free();
      }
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
