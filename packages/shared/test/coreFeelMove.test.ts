/**
 * Movement feel (docs/core-feel review 2026-12-11, section 3): each fix measured with the sim stepped at 60 ticks/s on
 * a flat yard. The numbers in the comments are before → after.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_DODGE, BUTTON_JUMP, BUTTON_SPRINT, MOVE_CARRY, PLAYER, PhysicsWorld, SPRINT, TICK_RATE, buildMapGeometry, emptyInput, initPhysics, stepMovement, type MoveEnv, type MoveState, type PlayerInput, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => initPhysics());

/** An open yard, 48 × 96 m, with any extra boxes. */
const yard = (extra: WorldBox[] = []) => {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 12; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return new PhysicsWorld([...buildMapGeometry(makeMap(tiles)), ...extra]);
};
type In = Partial<PlayerInput>;
/** Steps `input(t, state)` until it returns null; `each` sees every state with the one before it. */
function sim(physics: PhysicsWorld, state: MoveState, input: (t: number, s: MoveState) => In | null, each?: (s: MoveState, t: number, prev: MoveState) => void, env: MoveEnv = {}): MoveState {
  const collider = physics.createPlayerCollider();
  let s = state;
  for (let t = 0; t < 3000; t++) {
    const i = input(t, s);
    if (!i) break;
    const prev = s;
    s = stepMovement(physics, collider, s, { ...emptyInput(t), ...i }, 1, undefined, 1, env);
    each?.(s, t, prev);
  }
  physics.removeCollider(collider);
  return s;
}
const speed = (a: MoveState, b: MoveState) => Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) * TICK_RATE;
const start = (): MoveState => ({ pos: { x: 16, y: 0, z: 2 }, velY: 0, grounded: true });
const SPRINTING: In = { forward: 1, buttons: BUTTON_SPRINT };
const SLIDING: In = { forward: 1, buttons: BUTTON_SPRINT | BUTTON_CROUCH };
const SPRINT_SPEED = PLAYER.runSpeed * SPRINT.speed;

describe('M1: a slide or dodge-step into a jump is a small bonus, not a second sprint', () => {
  /** Sprint 30 ticks, `lead(t)` for `n` ticks, jump (held 4 ticks), sprint on: the speed in the air and the ground covered from the lead to landing. */
  const hop = (physics: PhysicsWorld, n: number, lead: (t: number) => In, pre: In = SPRINTING, post: In = SPRINTING) => {
    let from = 0;
    let landed = 0;
    let ticks = 0;
    let air = 0;
    let peak = 0;
    sim(physics, start(), (t) => (t < 30 ? pre : t < 30 + n ? lead(t - 30) : t < 34 + n ? { ...post, buttons: (post.buttons ?? 0) | BUTTON_JUMP } : t < 150 ? post : null), (s, t, prev) => {
      if (t === 30) from = prev.pos.z;
      if (t >= 30) peak = Math.max(peak, speed(prev, s));
      if (!s.grounded && !air && t > 30 + n) air = speed(prev, s);
      if (air && s.grounded && !landed) {
        landed = s.pos.z;
        ticks = t - 29;
      }
    });
    return { air, peak, dist: landed - from, avg: (landed - from) / (ticks / TICK_RATE) };
  };

  it('slide then jump takes off at no more than 1.15 x a sprint (14.4 → 8.8 m/s; 10.2 m → 6.7 m)', () => {
    const physics = yard();
    const plain = hop(physics, 0, () => SPRINTING);
    expect(plain.air).toBeCloseTo(SPRINT_SPEED, 1);
    expect(plain.dist).toBeGreaterThan(5.2);
    expect(plain.dist).toBeLessThan(5.5);
    const cap = SPRINT_SPEED * MOVE_CARRY;
    for (const n of [1, 2, 3, 6, 12, 20, 40]) {
      const h = hop(physics, n, () => SLIDING);
      // Never over the cap in the air; never over the slide's own starting speed at any point.
      expect(h.air, `slide ${n} ticks`).toBeLessThanOrEqual(cap + 0.01);
      expect(h.peak, `slide ${n} ticks`).toBeLessThan(SPRINT_SPEED * 1.2);
      expect(h.avg, `slide ${n} ticks`).toBeLessThanOrEqual(cap);
      // It still jumps at least as far as the sprint jump (the slide's own ground on top).
      expect(h.dist, `slide ${n} ticks`).toBeGreaterThan(plain.dist);
    }
    // The bonus is there for an early jump (a tenth of a second into the slide) and gone later.
    const early = hop(physics, 3, () => SLIDING);
    expect(early.air).toBeGreaterThan(SPRINT_SPEED + 0.5);
    expect(early.dist).toBeLessThan(7);
    expect(hop(physics, 20, () => SLIDING).air).toBeCloseTo(SPRINT_SPEED, 1);
  });

  it('letting go of crouch mid-slide runs on at the slide\'s speed fading to the sprint, not faster than the slide', () => {
    const physics = yard();
    const speeds: number[] = [];
    sim(physics, start(), (t) => (t < 30 ? SPRINTING : t < 36 ? SLIDING : t < 60 ? SPRINTING : null), (s, t, prev) => speeds.push(speed(prev, s)));
    for (let t = 36; t < 60; t++) expect(speeds[t]!).toBeLessThanOrEqual(speeds[35]! + 0.01);
    expect(speeds[36]!).toBeGreaterThanOrEqual(SPRINT_SPEED - 0.01);
    // (The best of the last ticks: a tick now and then settles short on flat ground, review M4.)
    expect(Math.abs(Math.max(...speeds.slice(54)) - SPRINT_SPEED)).toBeLessThan(0.3);
  });

  it('dodge-step then jump, walking or with sprint pressed, stays under the cap (11.8 and 14.4 → 7.4 and 7.8 m/s)', () => {
    const physics = yard();
    const cap = SPRINT_SPEED * MOVE_CARRY;
    for (const post of [{ forward: 1 }, SPRINTING] as In[]) {
      // Jump the tick the burst ends (9 ticks), and mid-burst.
      for (const n of [9, 4]) {
        const h = hop(physics, n, (t) => ({ ...post, buttons: (post.buttons ?? 0) | (t === 0 ? BUTTON_DODGE : 0) }), { forward: 1 }, post);
        expect(h.air, `jump after ${n} ticks`).toBeLessThanOrEqual(cap + 0.01);
        expect(h.avg, `jump after ${n} ticks`).toBeLessThanOrEqual(cap);
      }
    }
  });

  it('a dodge-step or a roll that ends at a run hands over to the legs without a lurch past its own speed', () => {
    const physics = yard();
    // Walking forward, a dodge-step forward: 9.4 m/s for the burst, then 11.9 m/s the tick after (now: down from there).
    const step: number[] = [];
    sim(physics, start(), (t) => (t < 30 ? { forward: 1 } : t < 60 ? { forward: 1, buttons: t === 30 ? BUTTON_DODGE : 0 } : null), (s, t, prev) => step.push(speed(prev, s)));
    const burst = Math.max(...step.slice(30, 39));
    for (let t = 39; t < 60; t++) expect(step[t]!).toBeLessThanOrEqual(burst + 0.01);
    expect(Math.abs(Math.max(...step.slice(54)) - PLAYER.runSpeed)).toBeLessThan(0.3);
    // A roll out of a sprint, sprint held: back to the sprint's speed (it came out at 10.8 m/s).
    const roll: number[] = [];
    sim(physics, start(), (t) => (t < 30 ? SPRINTING : t < 90 ? { forward: 1, buttons: BUTTON_SPRINT | (t === 30 ? BUTTON_DODGE : 0) } : null), (s, t, prev) => roll.push(speed(prev, s)));
    const rolled = Math.max(...roll.slice(30, 45));
    for (let t = 45; t < 90; t++) expect(roll[t]!).toBeLessThanOrEqual(Math.max(rolled, SPRINT_SPEED) + 0.01);
  });

  it('chained slide-jumps for 5 s average no more than about 9 m/s (9.25 with three slides → under a sprint)', () => {
    const physics = yard();
    let from = 0;
    let phase = 0;
    let n = 0;
    let slides = 0;
    const end = sim(
      physics,
      start(),
      (t, s) => {
        if (t >= 330) return null;
        if (t < 30) return SPRINTING;
        if (s.grounded && !s.slide && !phase && s.sprint && !s.moveCd) {
          phase = 1;
          n = 0;
          return SLIDING;
        }
        if (phase) {
          n++;
          if (n < 3) return SLIDING;
          if (n < 6) return { forward: 1, buttons: BUTTON_SPRINT | BUTTON_JUMP };
          phase = 0;
        }
        return SPRINTING;
      },
      (s, t, prev) => {
        if (t === 30) from = prev.pos.z;
        if (s.slide === 1) slides++;
      },
    );
    expect(slides).toBeGreaterThanOrEqual(2);
    expect((end.pos.z - from) / 5).toBeLessThanOrEqual(SPRINT_SPEED * MOVE_CARRY);
  });
});
