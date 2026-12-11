/**
 * Movement feel (docs/core-feel review 2026-12-11, section 3): each fix measured with the sim stepped at 60 ticks/s on
 * a flat yard. The numbers in the comments are before → after.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_DODGE, BUTTON_JUMP, BUTTON_PRONE, BUTTON_SPRINT, MOVE_CARRY, PLAYER, PhysicsWorld, SLIDE, SPRINT, TICK_RATE, buildMapGeometry, emptyInput, initPhysics, localMoveOf, stepMovement, withLocalMove, type MoveEnv, type MoveState, type PlayerInput, type WorldBox } from '../src/index.ts';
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

  it('slide then jump takes off at no more than 1.15 x a sprint (14.4 → 8.8 m/s; 10.2 m → 6.9 m)', () => {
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
    expect(hop(physics, 6, () => SLIDING).dist).toBeLessThan(7);
    // (With M2's gentler slide the bonus lasts most of the slide, less the later the jump.)
    expect(hop(physics, 40, () => SLIDING).air).toBeLessThan(early.air - 0.5);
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

describe('M2: a slide ends up and sprinting with sprint held, and covers a sprint\'s ground', () => {
  const run = (physics: PhysicsWorld, after: In, ticks = 120) => {
    const speeds: number[] = [];
    let from = 0;
    let slid = 0;
    let to = 0;
    const end = sim(physics, start(), (t) => (t < 30 ? SPRINTING : t < 32 ? SLIDING : t < ticks ? after : null), (s, t, prev) => {
      speeds.push(speed(prev, s));
      if (t === 30) from = prev.pos.z;
      if (t >= 30 && (prev.slide || s.slide)) {
        slid++;
        to = s.pos.z;
      }
    });
    return { end, speeds, slid, dist: to - from };
  };

  it('sprint, crouch and forward held through the slide: it ends standing at a sprint, not in a crouch walk (2.5 m/s → 7.8 m/s)', () => {
    const physics = yard();
    const { end, speeds, slid } = run(physics, SLIDING);
    expect(slid).toBe(Math.round(SLIDE.maxSeconds * TICK_RATE));
    expect(end.slide).toBeUndefined();
    expect(end.stance).toBeUndefined();
    expect(end.sprint).toBe(true);
    // Every tick after it at the sprint's speed (bar the odd short tick on flat ground, M4): no crouch-walk trap.
    const after = speeds.slice(30 + slid + 1);
    expect(after.filter((v) => v > SPRINT_SPEED - 0.05).length).toBeGreaterThan(after.length * 0.9);
    expect(Math.max(...after)).toBeLessThan(SPRINT_SPEED + 0.05);
    // No lurch at the hand-over either way: the slide ends a little under the sprint's speed.
    expect(speeds[30 + slid - 1]!).toBeGreaterThan(SPRINT_SPEED - 1.2);
    expect(speeds[30 + slid - 1]!).toBeLessThan(SPRINT_SPEED);
  });

  it('the spent crouch counts for nothing until it is let go; then crouch crouches (or slides) again', () => {
    const physics = yard();
    const { end } = run(physics, SLIDING);
    expect(end.up).toBe(true);
    // Sprint let go, crouch still on (the keyboard's toggle): still standing.
    const walking = sim(physics, end, (t) => (t < 20 ? { forward: 1, buttons: BUTTON_CROUCH } : null));
    expect(walking.stance).toBeUndefined();
    expect(walking.up).toBe(true);
    // Crouch let go: the flag is gone; pressed again, it crouches.
    const released = sim(physics, walking, (t) => (t < 2 ? { forward: 1 } : null));
    expect(released.up).toBeUndefined();
    expect(sim(physics, released, (t) => (t < 3 ? { forward: 1, buttons: BUTTON_CROUCH } : null)).stance).toBe(1);
    // And from the sprint after the slide: let go and press again once the cooldown is over, and it slides again.
    const again = sim(physics, end, (t) => (t < 40 ? SPRINTING : t < 43 ? SLIDING : null));
    expect(again.slide).toBeGreaterThan(0);
    // Prone is never held back by it.
    expect(sim(physics, end, (t) => (t < 3 ? { buttons: BUTTON_PRONE } : null)).stance).toBe(2);
  });

  it('without sprint (or without forward) it ends in a crouch as before, with no lurch', () => {
    const physics = yard();
    for (const after of [{ forward: 1, buttons: BUTTON_CROUCH }, { forward: 0, buttons: BUTTON_SPRINT | BUTTON_CROUCH }] as In[]) {
      const { end, speeds, slid } = run(physics, after);
      expect(end.stance).toBe(1);
      expect(end.up).toBeUndefined();
      for (let t = 30 + slid; t < 30 + slid + 20; t++) expect(speeds[t]!).toBeLessThanOrEqual(speeds[30 + slid - 1]! + 0.01);
    }
  });

  it('under something too low to stand under it stays crouched, and stands once clear', () => {
    // A beam 1.3 m over the floor from where the slide ends, 3 m deep.
    const physics = yard([{ min: [12, 1.3, 11.5], max: [20, 1.8, 14.5], kind: 'wall', sourceId: 'beam' } as WorldBox]);
    let under = 0;
    const end = sim(physics, start(), (t) => (t < 30 ? SPRINTING : t < 200 ? SLIDING : null), (s) => {
      if (s.pos.z > 12 && s.pos.z < 14) {
        under++;
        expect(s.stance).toBe(1);
      }
    });
    expect(under).toBeGreaterThan(5);
    expect(end.pos.z).toBeGreaterThan(15);
    expect(end.stance).toBeUndefined();
  });

  it('covers at least a sprint\'s ground over its time (4.6 m → 6.0 m in 0.75 s; a sprint: 5.85 m)', () => {
    const physics = yard();
    const { slid, dist } = run(physics, SLIDING);
    const sprinted = SPRINT_SPEED * (slid / TICK_RATE);
    expect(dist).toBeGreaterThanOrEqual(sprinted);
    expect(dist).toBeLessThan(sprinted * 1.1);
  });

  it('replays the same from any tick, the spent crouch included (prediction)', () => {
    const physics = yard();
    const inputs = (t: number): In | null => (t < 30 ? SPRINTING : t < 100 ? SLIDING : t < 110 ? { forward: 1, buttons: BUTTON_CROUCH } : t < 120 ? { forward: 1 } : null);
    const states: MoveState[] = [];
    const full = sim(physics, start(), inputs, (s) => states.push(s));
    for (const from of [40, 74, 75, 76, 90, 105]) expect(sim(physics, states[from]!, (t) => inputs(t + from + 1))).toEqual(full);
    // The local fields round-trip (what client prediction does at a snapshot: localMoveOf, withLocalMove).
    const s = states[90]!;
    expect(localMoveOf(s)).toEqual({ up: true });
    const { up: _up, ...wire } = s;
    expect(withLocalMove(wire, localMoveOf(s))).toEqual(s);
    expect(localMoveOf(states[10]!)).toBeUndefined();
  });
});
