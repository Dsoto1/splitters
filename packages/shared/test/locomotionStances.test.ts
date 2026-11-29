import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CROUCH,
  BUTTON_DODGE,
  BUTTON_PRONE,
  BUTTON_SPRINT,
  DEFAULT_DEATHMATCH_RULES,
  PhysicsWorld,
  STANCES,
  buildMapGeometry,
  emptyInput,
  eyeHeightOf,
  initPhysics,
  locomotionOf,
  stanceFor,
  stepMovement,
  type Locomotion,
  type MoveState,
  type PlayerInput,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

// Owner, 2026-11-28: floaters (hover) can't crouch or go prone (nor slide); gliders (roll) can't crouch, only go prone.
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yardTiles = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return tiles;
};

function play(locomotion: Locomotion | undefined, inputs: Partial<PlayerInput>[], state?: MoveState): MoveState[] {
  const physics = new PhysicsWorld(buildMapGeometry(makeMap(yardTiles())));
  const collider = physics.createPlayerCollider();
  let s: MoveState = state ?? { pos: { x: 16, y: 0, z: 2 }, velY: 0, grounded: true };
  const out: MoveState[] = [];
  inputs.forEach((input, i) => {
    s = stepMovement(physics, collider, s, { ...emptyInput(i), ...input }, 1, undefined, 1, locomotion ? { locomotion } : {});
    out.push(s);
  });
  physics.removeCollider(collider);
  return out;
}
const repeat = (input: Partial<PlayerInput>, n: number) => Array.from({ length: n }, () => input);
const last = <T>(a: T[]) => a[a.length - 1]!;
const stance = (s: MoveState) => s.stance ?? 0;

describe('stances by how a body gets about', () => {
  it('stanceFor: walkers take any, floaters stay up, gliders go prone but never crouch', () => {
    expect([0, 1, 2].map((w) => stanceFor(undefined, w as 0 | 1 | 2))).toEqual([0, 1, 2]);
    expect([0, 1, 2].map((w) => stanceFor('hover', w as 0 | 1 | 2))).toEqual([0, 0, 0]);
    expect([0, 1, 2].map((w) => stanceFor('roll', w as 0 | 1 | 2))).toEqual([0, 0, 2]);
  });

  it('the roster: the hover looks are floaters, the rolling looks gliders, a walker neither', () => {
    expect(locomotionOf('core.facelessspirit')).toBe('hover'); // Mujina
    expect(locomotionOf('core.vanguard')).toBe('hover');
    expect(locomotionOf('core.rollerbot')).toBe('roll'); // Baseball Robot
    expect(locomotionOf('core.snowman')).toBe('roll'); // Chilly Flakesworth
    expect(locomotionOf('core.dale')).toBeUndefined();
    expect(locomotionOf(undefined)).toBeUndefined();
  });

  it('a floater: crouch and prone do nothing, the camera stays at standing height', () => {
    for (const buttons of [BUTTON_CROUCH, BUTTON_PRONE, BUTTON_CROUCH | BUTTON_PRONE]) {
      const s = last(play('hover', repeat({ buttons }, 20)));
      expect(stance(s)).toBe(0);
      expect(eyeHeightOf(s)).toBe(STANCES[0].eye);
    }
  });

  it('a floater: a crouch out of a sprint does not slide, and a dodge out of a sprint is a step, not a crouched roll', () => {
    const slid = play('hover', [...repeat({ forward: 1, buttons: BUTTON_SPRINT }, 20), ...repeat({ forward: 1, buttons: BUTTON_SPRINT | BUTTON_CROUCH }, 10)]);
    expect(slid.some((s) => s.slide)).toBe(false);
    expect(slid.every((s) => stance(s) === 0)).toBe(true);
    const dodged = play('hover', [...repeat({ forward: 1, buttons: BUTTON_SPRINT }, 20), { forward: 1, buttons: BUTTON_SPRINT | BUTTON_DODGE }, ...repeat({ forward: 1 }, 10)]);
    expect(dodged.some((s) => s.dodge)).toBe(true);
    expect(dodged.some((s) => s.roll)).toBe(false);
    expect(dodged.every((s) => stance(s) === 0)).toBe(true);
    // A walker in the same sprint does slide and roll (the moves are there, the floater just doesn't take them).
    expect(play(undefined, [...repeat({ forward: 1, buttons: BUTTON_SPRINT }, 20), ...repeat({ forward: 1, buttons: BUTTON_SPRINT | BUTTON_CROUCH }, 5)]).some((s) => s.slide)).toBe(true);
  });

  it('a glider: crouch does nothing (no slide either), prone works and it stands up from it', () => {
    expect(stance(last(play('roll', repeat({ buttons: BUTTON_CROUCH }, 20))))).toBe(0);
    expect(play('roll', [...repeat({ forward: 1, buttons: BUTTON_SPRINT }, 20), ...repeat({ forward: 1, buttons: BUTTON_SPRINT | BUTTON_CROUCH }, 10)]).some((s) => s.slide || stance(s) === 1)).toBe(false);
    const proned = play('roll', [...repeat({ buttons: BUTTON_PRONE }, 20), ...repeat({}, 20)]);
    expect(stance(proned[19]!)).toBe(2);
    expect(eyeHeightOf(proned[19]!)).toBe(STANCES[2].eye);
    // Up from prone straight to standing: never through a crouch.
    expect(proned.some((s) => stance(s) === 1)).toBe(false);
    expect(stance(last(proned))).toBe(0);
  });

  it('a walker keeps all three', () => {
    expect(stance(last(play(undefined, repeat({ buttons: BUTTON_CROUCH }, 10))))).toBe(1);
    expect(stance(last(play(undefined, repeat({ buttons: BUTTON_PRONE }, 10))))).toBe(2);
  });

  it('in a match: the host reads each player\'s look (a floater stays up, a glider goes prone, never crouched)', () => {
    const match = new Match(makeMap(yardTiles(), [[4, 0, 4], [12, 0, 4], [20, 0, 4]]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
    const floater = match.addHuman('f', 'core.facelessspirit')!;
    const glider = match.addHuman('g', 'core.rollerbot')!;
    const walker = match.addHuman('w', 'core.dale')!;
    let seq = 0;
    const press = (c: Combatant, buttons: number) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons }]);
    const run = (buttons: number) => {
      for (let k = 0; k < 20; k++) {
        for (const c of [floater, glider, walker]) press(c, buttons);
        match.step();
      }
    };
    run(BUTTON_CROUCH);
    expect([floater, glider, walker].map((c) => stance(c.move))).toEqual([0, 0, 1]);
    run(BUTTON_PRONE);
    expect([floater, glider, walker].map((c) => stance(c.move))).toEqual([0, 2, 2]);
  });
});
