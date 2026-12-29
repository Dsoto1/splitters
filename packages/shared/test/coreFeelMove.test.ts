/**
 * Movement feel (docs/core-feel review 2026-12-11, section 3): each fix measured with the sim stepped at 60 ticks/s on
 * a flat yard. The numbers in the comments are before → after.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_DODGE, BUTTON_JUMP, BUTTON_PRONE, BUTTON_SPRINT, DODGE, JUMP_FEEL, ROLL, MANTLE, MOVE_CARRY, PLAYER, PhysicsWorld, SLIDE, SPRINT, TICK_RATE, buildMapGeometry, emptyInput, initPhysics, ladderAt, localMoveOf, mapLadders, stepMovement, withLocalMove, type MoveEnv, type MoveState, type PlayerInput, type WorldBox } from '../src/index.ts';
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

describe('M5: a ladder takes you from the ground only when you walk into it facing it', () => {
  // A wall along x at z 13, a 5 m ladder on it at x 20 facing -z (out from the wall).
  const world = () => yard([{ min: [12, 0, 13], max: [40, 6, 14], kind: 'wall', sourceId: 'w' } as WorldBox]);
  const env: MoveEnv = { ladders: mapLadders([{ kind: 'ladder', position: [20, 0, 13], yaw: Math.PI, height: 5, width: 0.9 }]) };
  /** Walks 200 ticks from (`x`, 13 - `off`): how high it got, ticks on the ladder, ticks until x passed 24. */
  const walk = (physics: PhysicsWorld, x: number, off: number, input: In) => {
    let top = 0;
    let climbed = 0;
    let past = -1;
    const end = sim(physics, { pos: { x, y: 0, z: 13 - off }, velY: 0, grounded: true }, (t) => (t < 200 ? input : null), (s, t) => {
      top = Math.max(top, s.pos.y);
      if (s.climb) climbed++;
      if (past < 0 && s.pos.x > 24) past = t;
    }, env);
    return { top, climbed, past, end };
  };

  it('walking along the wall past it, or strafing or backing across it, is plain walking (it lifted you 1.8 m and cost 15 ticks)', () => {
    const physics = world();
    const free = walk(physics, 16, 2, { forward: 1, yaw: Math.PI / 2 }).past;
    for (const off of [0.45, 0.6, 0.8]) {
      for (const input of [{ forward: 1, yaw: Math.PI / 2 }, { forward: 1, yaw: Math.PI / 2 - 0.4 }, { right: 1, yaw: 0 }, { forward: -1, yaw: -Math.PI / 2 }, { forward: 1, yaw: Math.PI / 2, buttons: BUTTON_SPRINT }] as In[]) {
        const w = walk(physics, 16, off, input);
        expect(w.climbed, JSON.stringify(input)).toBe(0);
        expect(w.top).toBeLessThan(0.1);
        // It gets past; walking straight along the wall, in the time the same walk takes well clear of it (a sprint: less).
        expect(w.past).toBeGreaterThan(0);
        if (input.yaw === Math.PI / 2) expect(w.past).toBeLessThanOrEqual(free + 2);
      }
    }
  });

  it('walking into it facing it climbs, straight on or up to 60° off; at its foot without moving you stand', () => {
    const physics = world();
    expect(walk(physics, 20, 2.5, { forward: 1, yaw: 0 }).top).toBeGreaterThan(4.9);
    for (const yaw of [0.3, -0.3, 0.9, -0.9]) expect(walk(physics, 20 - Math.sin(yaw) * 0.6, 0.6, { forward: 1, yaw }).top, `yaw ${yaw}`).toBeGreaterThan(1.5);
    const still = walk(physics, 20, 0.5, { yaw: 0 });
    expect(still.climbed).toBe(0);
    expect(still.end.grounded).toBe(true);
    // Looking well down at its foot: no climb (as before: that is the way down).
    expect(walk(physics, 20, 0.5, { forward: 1, yaw: 0, pitch: -0.9 }).top).toBeLessThan(0.1);
  });

  it('on the rungs nothing changed: looking aside still climbs, backing off climbs down, jump lets go', () => {
    const physics = world();
    const on = sim(physics, { pos: { x: 20, y: 0, z: 12.5 }, velY: 0, grounded: true }, (t) => (t < 30 ? { forward: 1, yaw: 0 } : null), undefined, env);
    expect(on.climb).toBe(true);
    expect(on.pos.y).toBeGreaterThan(1.2);
    // Looking 80° aside on the rungs: still going up.
    const aside = sim(physics, on, (t) => (t < 20 ? { forward: 1, yaw: 1.4 } : null), undefined, env);
    expect(aside.pos.y).toBeGreaterThan(on.pos.y + 0.5);
    const down = sim(physics, on, (t) => (t < 20 ? { forward: -1, yaw: 0 } : null), undefined, env);
    expect(down.pos.y).toBeLessThan(on.pos.y - 0.5);
    const off = sim(physics, on, (t) => (t < 4 ? { buttons: BUTTON_JUMP, yaw: 0 } : null), undefined, env);
    expect(off.climb).toBeUndefined();
    expect(off.pos.z).toBeLessThan(on.pos.z);
  });

  it('down at its foot you are off it by walking on: along the wall is walking again, not a climb back up', () => {
    const physics = world();
    const on = sim(physics, { pos: { x: 20, y: 0, z: 12.5 }, velY: 0, grounded: true }, (t) => (t < 30 ? { forward: 1, yaw: 0 } : null), undefined, env);
    const down = sim(physics, on, (t) => (t < 60 ? { forward: -1, yaw: 0 } : null), undefined, env);
    expect(down.grounded).toBe(true);
    expect(down.pos.y).toBeLessThan(0.05);
    let top = 0;
    const along = sim(physics, down, (t) => (t < 60 ? { forward: 1, yaw: Math.PI / 2 } : null), (s) => (top = Math.max(top, s.pos.y)), env);
    expect(top).toBeLessThan(0.1);
    expect(along.pos.x).toBeGreaterThan(down.pos.x + 4.5);
    expect(along.climb).toBeUndefined();
  });

  it('on the rungs it holds a little further out than it takes you from: no dropping off and catching again at the edge of its reach', () => {
    const physics = world();
    // On it at the very edge of its reach (0.75 m out), drifting sideways along the rungs and back.
    const on = sim(physics, { pos: { x: 20, y: 0, z: 12.26 }, velY: 0, grounded: true }, (t) => (t < 20 ? { forward: 1, yaw: 0 } : null), undefined, env);
    expect(on.climb).toBe(true);
    let off = 0;
    sim(physics, { ...on, pos: { ...on.pos, z: 12.2 } }, (t) => (t < 40 ? { forward: 1, right: t < 20 ? 0.6 : -0.6, yaw: 0 } : null), (s) => (off += s.climb ? 0 : 1), env);
    expect(off).toBe(0);
    // From the ground it still takes you only within its own reach.
    expect(sim(physics, { pos: { x: 20, y: 0, z: 12.2 }, velY: 0, grounded: true }, (t) => (t < 1 ? { forward: 0.31, yaw: 0 } : null), undefined, env).climb).toBeUndefined();
  });

  it('from the top, walking off backwards (or forwards) takes the rungs down as before', () => {
    // A ledge behind the wall's top: stand on the wall (6 m; the ladder tops out at 5 m, so use a 5 m wall).
    const physics = yard([{ min: [12, 0, 13], max: [40, 5, 16], kind: 'wall', sourceId: 'w' } as WorldBox]);
    const start = { pos: { x: 20, y: 5, z: 13.8 }, velY: 0, grounded: true };
    let onRungs = 0;
    let fastest = 0;
    const end = sim(physics, start, (t) => (t < 200 ? { forward: -1, yaw: 0 } : null), (s) => {
      if (s.climb) onRungs++;
      fastest = Math.min(fastest, s.velY);
    }, env);
    expect(onRungs).toBeGreaterThan(40);
    expect(end.pos.y).toBeLessThan(0.1);
    // Climbed down, not fallen.
    expect(fastest).toBeGreaterThan(-4);
  });
});

/**
 * LADDER-FOOT-HIGH: a ladder hung with its foot over the ground (a slope under it, a map maker's guess) didn't take who walked into it: feet more
 * than 0.2 m under the foot weren't on it, and only a jump got one up. Now it reaches 0.75 m down (LADDER_FOOT), for a body that goes into it facing it.
 */
describe('a ladder whose foot is over the ground', () => {
  // A wall along x at z 13, a ladder on it at x 20 facing -z, its foot `foot` over the yard.
  const world = () => yard([{ min: [12, 0, 13], max: [40, 6, 14], kind: 'wall', sourceId: 'w' } as WorldBox]);
  const hung = (foot: number, scale = 1): MoveEnv => ({ scale, ladders: mapLadders([{ kind: 'ladder', position: [20, foot, 13], yaw: Math.PI, height: 5 - foot, width: 0.9 }]) });
  const walk = (physics: PhysicsWorld, env: MoveEnv, from: MoveState, input: In, ticks = 200) => {
    let top = 0;
    let climbed = 0;
    const end = sim(physics, from, (t) => (t < ticks ? input : null), (s) => {
      top = Math.max(top, s.pos.y);
      if (s.climb) climbed++;
    }, env);
    return { top, climbed, end };
  };
  const ground = (x: number, off: number): MoveState => ({ pos: { x, y: 0, z: 13 - off }, velY: 0, grounded: true });

  it('up to 0.75 m over it, walking into it facing it climbs, in all sizes (over 0.2 m nobody did); higher it takes a jump', () => {
    const physics = world();
    for (const scale of [0.78, 1, 1.18]) {
      for (const foot of [0.25, 0.5, 0.7]) expect(walk(physics, hung(foot, scale), ground(20, 2.5), { forward: 1, yaw: 0 }).top, `foot ${foot}, size ${scale}`).toBeGreaterThan(4.5);
      expect(walk(physics, hung(0.9, scale), ground(20, 2.5), { forward: 1, yaw: 0 }).climbed, `size ${scale}`).toBe(0);
    }
    expect(walk(physics, hung(0.7), ground(19.4, 0.6), { forward: 1, yaw: 0.9 }).top).toBeGreaterThan(1.5);
  });

  it('walking past it, backing or strafing across it, or standing under it is as without it, on the ground and off it for a moment (a bump, a kerb)', () => {
    const physics = world();
    const env = hung(0.6);
    for (const off of [0.45, 0.6, 0.72]) {
      for (const input of [{ forward: 1, yaw: Math.PI / 2 }, { forward: 1, yaw: Math.PI / 2 - 0.4 }, { right: 1, yaw: 0 }, { forward: -1, yaw: -Math.PI / 2 }, { yaw: 0 }] as In[]) {
        // From beside it on the ground, and a hand over the ground within its width (a step down): the same path to the millimetre.
        for (const from of [ground(18.5, off), { pos: { x: 19.7, y: 0.12, z: 13 - off }, velY: 0, grounded: false } as MoveState]) {
          const w = walk(physics, env, from, input, 60);
          expect(w.climbed, `${off} ${JSON.stringify(input)}`).toBe(0);
          expect(w.end.pos).toEqual(walk(physics, {}, from, input, 60).end.pos);
        }
      }
    }
  });

  it('one ladder over another (a shaft, storey by storey): the one you are at counts, not the foot of the next overhead', () => {
    const physics = yard([{ min: [12, 0, 13], max: [40, 3, 16], kind: 'wall', sourceId: 'w' } as WorldBox, { min: [12, 3, 15], max: [40, 9, 16], kind: 'wall', sourceId: 'w2' } as WorldBox]);
    const at = (y: number, height: number) => ({ kind: 'ladder', position: [20, y, 13] as [number, number, number], yaw: Math.PI, height, width: 0.9 });
    const [lower, upper] = [at(0, 3), at(3, 5)];
    // The upper one listed first, as a map may have them.
    for (const y of [2.3, 2.5, 2.7]) expect(ladderAt(mapLadders([upper!, lower!]), { x: 20, y, z: 12.5 })?.pos.y, `feet at ${y}`).toBe(0);
    expect(ladderAt(mapLadders([upper!]), { x: 20, y: 2.3, z: 12.5 })?.pos.y).toBe(3);
    // Falling by the lower one's top, looking aside: its rungs catch one as they did.
    const caught = (ladders: ReturnType<typeof at>[]) => walk(physics, { ladders: mapLadders(ladders) }, { pos: { x: 20, y: 2.6, z: 12.5 }, velY: 0, grounded: false }, { yaw: Math.PI / 2 }, 5);
    expect(caught([upper!, lower!]).climbed).toBe(5);
    expect(caught([upper!, lower!]).end).toEqual(caught([lower!]).end);
  });

  it('down it one climbs to the ground, no drop from its foot', () => {
    const physics = world();
    const env = hung(0.7);
    const on = walk(physics, env, ground(20, 0.5), { forward: 1, yaw: 0 }, 45).end;
    expect(on.climb).toBe(true);
    let fastest = 0;
    const down = sim(physics, on, (t) => (t < 90 ? { forward: -1, yaw: 0 } : null), (s) => (fastest = Math.min(fastest, s.velY)), env);
    expect(down.grounded).toBe(true);
    expect(down.pos.y).toBeLessThan(0.05);
    expect(fastest).toBeGreaterThan(-3.3);
  });
});

describe('M6: jump forgiveness (a buffer before landing, grace off a ledge, no hop after a mantle)', () => {
  const JUMP_HEIGHT = (PLAYER.jumpSpeed * PLAYER.jumpSpeed) / (2 * PLAYER.gravity);
  /** Take-offs (leaving the ground going up) over a run. */
  const takeoffs = (physics: PhysicsWorld, from: MoveState, input: (t: number, s: MoveState) => In | null, env: MoveEnv = {}) => {
    let n = 0;
    let top = -Infinity;
    const end = sim(physics, from, input, (s, _t, prev) => {
      if (prev.grounded && !s.grounded && s.velY > 3) n++;
      top = Math.max(top, s.pos.y);
    }, env);
    return { n, top, end };
  };

  describe('grace off a ledge', () => {
    // A 1 m deck that ends at z 9.5.
    const world = () => yard([{ min: [12, 0, 0], max: [20, 1, 9.5], kind: 'wall', sourceId: 'deck' } as WorldBox]);
    const from = (): MoveState => ({ pos: { x: 16, y: 1, z: 6 }, velY: 0, grounded: true });
    /** The first tick that starts in the air, walking off the deck. */
    const leaves = (physics: PhysicsWorld, input: In) => {
      let at = -1;
      sim(physics, from(), (t) => (t < 80 ? input : null), (s, t) => {
        if (at < 0 && !s.grounded) at = t + 1;
      });
      return at;
    };

    it('jump within 5 ticks of walking off still jumps as from the ground (it did nothing from the first tick in the air)', () => {
      const physics = world();
      for (const walk of [{ forward: 1 }, SPRINTING] as In[]) {
        const air = leaves(physics, walk);
        expect(air).toBeGreaterThan(10);
        for (let k = 0; k < 9; k++) {
          const { n, top } = takeoffs(physics, from(), (t) => (t < 100 ? { ...walk, buttons: (walk.buttons ?? 0) | (t === air + k ? BUTTON_JUMP : 0) } : null));
          if (k < JUMP_FEEL.coyote) {
            // A full jump, less the few centimetres fallen meanwhile.
            expect(top, `press ${k} ticks into the air`).toBeGreaterThan(1 + JUMP_HEIGHT - 0.45);
          } else {
            expect(top, `press ${k} ticks into the air`).toBeLessThan(1.05);
            expect(n).toBe(0);
          }
        }
      }
    });

    it('is one jump: nothing more from the air after it, and none after a jump from the ground', () => {
      const physics = world();
      const air = leaves(physics, { forward: 1 });
      // Off the ledge, a press in the grace, then presses every 4 ticks: one jump's height.
      const again = takeoffs(physics, from(), (t) => (t < 100 ? { forward: 1, buttons: t === air + 2 || (t > air + 4 && t % 4 === 0) ? BUTTON_JUMP : 0 } : null));
      expect(again.top).toBeLessThan(1 + JUMP_HEIGHT + 0.01);
      // A jump from the deck, then a press 2 ticks later: no second kick.
      const flat = yard();
      const one = takeoffs(flat, start(), (t) => (t < 60 ? { buttons: t === 5 ? BUTTON_JUMP : 0 } : null));
      const two = takeoffs(flat, start(), (t) => (t < 60 ? { buttons: t === 5 || t === 7 || t === 9 ? BUTTON_JUMP : 0 } : null));
      expect(two.top).toBeCloseTo(one.top, 5);
      expect(one.top).toBeCloseTo(JUMP_HEIGHT, 0);
    });

    it('a jump pad\'s launch and a ladder leave no grace', () => {
      const physics = yard();
      // (A pad is applied after the move: the state it leaves is in the air, going up.)
      const launched: MoveState = { ...start(), velY: 12, grounded: true };
      const up = sim(physics, launched, (t) => (t < 1 ? {} : null));
      expect(up.grounded).toBe(false);
      expect(up.coy).toBeUndefined();
      const wall = yard([{ min: [12, 0, 13], max: [40, 6, 14], kind: 'wall', sourceId: 'w' } as WorldBox]);
      const env: MoveEnv = { ladders: mapLadders([{ kind: 'ladder', position: [20, 0, 13], yaw: Math.PI, height: 5, width: 0.9 }]) };
      sim(wall, { pos: { x: 20, y: 0, z: 12.5 }, velY: 0, grounded: true }, (t) => (t < 40 ? { forward: 1 } : null), (s) => expect(s.coy).toBeUndefined(), env);
    });
  });

  describe('a press just before landing', () => {
    it('within 6 ticks of landing jumps as you land (it was lost); earlier it is still lost', () => {
      const physics = yard();
      let landed = -1;
      let flying = false;
      sim(physics, start(), (t) => (t < 80 ? { forward: 1, buttons: t === 5 ? BUTTON_JUMP : 0 } : null), (s, t) => {
        if (!s.grounded) flying = true;
        if (flying && s.grounded && landed < 0) landed = t;
      });
      expect(landed).toBeGreaterThan(40);
      for (let k = 0; k < 10; k++) {
        const { n } = takeoffs(physics, start(), (t) => (t < 120 ? { forward: 1, buttons: t === 5 || t === landed - k ? BUTTON_JUMP : 0 } : null));
        expect(n, `tap ${k} ticks before the landing tick`).toBe(k < JUMP_FEEL.buffer ? 2 : 1);
      }
      // The buffered jump leaves the ground the tick after landing.
      let second = -1;
      sim(physics, start(), (t) => (t < 120 ? { forward: 1, buttons: t === 5 || t === landed - 3 ? BUTTON_JUMP : 0 } : null), (s, t, prev) => {
        if (t > 10 && prev.grounded && !s.grounded && second < 0) second = t;
      });
      expect(second).toBe(landed + 1);
    });

    it('holding jump on flat ground is as it was: a hop each landing (5 take-offs in 3 s)', () => {
      const physics = yard();
      expect(takeoffs(physics, start(), (t) => (t < 180 ? { forward: 1, buttons: BUTTON_JUMP } : null)).n).toBe(5);
    });

    it('a buffered press never hops out of a crouch landing, a double jump or a jetpack', () => {
      const physics = yard();
      const air = sim(physics, start(), (t) => (t < 30 ? { buttons: t === 0 ? BUTTON_JUMP : 0 } : null));
      expect(air.grounded).toBe(false);
      // A double jump takes the press: nothing is kept for the landing.
      const dbl = sim(physics, air, (t) => (t < 1 ? { buttons: BUTTON_JUMP } : null), undefined, { airJumps: 1 });
      expect(dbl.velY).toBeGreaterThan(5);
      expect(dbl.jb).toBeUndefined();
      // A jetpack's thrust likewise.
      expect(sim(physics, air, (t) => (t < 1 ? { buttons: BUTTON_JUMP } : null), undefined, { jet: true, jetpack: true }).jb).toBeUndefined();
      // Landing crouched (legs tucked): the buffered press is dropped, not turned into a hop.
      const tucked = takeoffs(physics, air, (t) => (t < 40 ? { buttons: BUTTON_CROUCH | (t === 8 ? BUTTON_JUMP : 0) } : null));
      expect(tucked.n).toBe(0);
    });
  });

  describe('a jump held through a mantle', () => {
    const wall = (h: number) => yard([{ min: [12, 0, 9.5], max: [20, h, 30], kind: 'wall', sourceId: 'ledge' } as WorldBox]);
    const at = (): MoveState => ({ pos: { x: 16, y: 0, z: 8.9 }, velY: 0, grounded: true });

    it('gets you up and does not hop again on top (it hopped three more times in 2.5 s); let go and pressed again, it jumps', () => {
      for (const h of [1.6, 2.0]) {
        const physics = wall(h);
        const held = takeoffs(physics, at(), (t) => (t < 150 ? { forward: 1, buttons: BUTTON_JUMP } : null));
        expect(held.end.pos.y).toBeCloseTo(h, 1);
        expect(held.end.grounded).toBe(true);
        expect(held.n, `wall ${h}`).toBe(1);
        // No higher than the mantle's own lift over the lip.
        expect(held.top).toBeLessThan(h + MANTLE.clear + 0.2);
        expect(held.end.mh).toBe(true);
        // Let go for a tick, press again: a jump.
        const again = takeoffs(physics, held.end, (t) => (t < 30 ? { forward: 1, buttons: t === 0 ? 0 : BUTTON_JUMP } : null));
        expect(again.n).toBeGreaterThanOrEqual(1);
        expect(again.top).toBeGreaterThan(h + 1);
      }
    });

    it('still climbs the next ledge with jump held: a mantle is not a hop', () => {
      // Two 1.6 m steps, the second 3 m on.
      const physics = yard([
        { min: [12, 0, 9.5], max: [20, 1.6, 30], kind: 'wall', sourceId: 'a' } as WorldBox,
        { min: [12, 1.6, 12.5], max: [20, 3.2, 30], kind: 'wall', sourceId: 'b' } as WorldBox,
      ]);
      const { end, n } = takeoffs(physics, at(), (t, s) => (s.pos.y < 3.1 || !s.grounded ? { forward: 1, buttons: BUTTON_JUMP } : null));
      expect(end.pos.y).toBeGreaterThan(3.1);
      expect(end.pos.y).toBeLessThan(3.2 + MANTLE.clear);
      expect(end.grounded).toBe(true);
      expect(n).toBe(2);
    });
  });

  it('replays the same from any tick, and its state is the client\'s to keep (not in the snapshot)', () => {
    const physics = yard([{ min: [12, 0, 9.5], max: [20, 1.6, 14], kind: 'wall', sourceId: 'ledge' } as WorldBox]);
    // Up the ledge with jump held, across it, off the far side with a press in the grace, a tap before landing.
    const input = (t: number): In | null => (t < 70 ? { forward: 1, buttons: BUTTON_JUMP } : t < 400 ? { forward: 1, buttons: t % 37 === 0 || t % 53 === 0 ? BUTTON_JUMP : 0 } : null);
    const states: MoveState[] = [];
    const full = sim(physics, { pos: { x: 16, y: 0, z: 8.9 }, velY: 0, grounded: true }, input, (s) => states.push(s));
    const seen = new Set<string>();
    for (const s of states) for (const k of Object.keys(localMoveOf(s) ?? {})) seen.add(k);
    expect([...seen].sort()).toEqual(['coy', 'jb', 'jd', 'mh']);
    for (let from = 0; from < states.length - 1; from += 7) {
      // As the client does at a snapshot: the wire's fields, and its own local ones put back.
      const s = states[from]!;
      const { jd: _jd, jb: _jb, coy: _coy, mh: _mh, up: _up, climb: _climb, ...wire } = s;
      expect(sim(physics, withLocalMove(wire, localMoveOf(s)), (t) => input(t + from + 1))).toEqual(full);
    }
  });
});

describe('M7: sprint lasts about 8 s and running dry costs half a second', () => {
  it('8.3 s of sprint from a full bar (4.15 s), then 0.5 s out of breath (1.6 s); the bar refills at 0.3/s as before', () => {
    const physics = yard();
    let dry = -1;
    let back = -1;
    let full = -1;
    sim(physics, start(), (t) => (dry < 0 ? { ...SPRINTING, yaw: t % 600 < 300 ? 0 : Math.PI } : full < 0 ? {} : null), (s, t) => {
      if (dry < 0 && s.winded) dry = t + 1;
      else if (dry >= 0 && back < 0 && !s.winded) back = t + 1;
      if (dry >= 0 && full < 0 && s.stamina === undefined) full = t + 1;
    });
    expect(dry / TICK_RATE).toBeGreaterThan(7.5);
    expect(dry / TICK_RATE).toBeLessThan(8.5);
    expect((back - dry) / TICK_RATE).toBeGreaterThan(0.4);
    expect((back - dry) / TICK_RATE).toBeLessThan(0.6);
    expect((full - dry) / TICK_RATE).toBeGreaterThan(SPRINT.rest + 1 / SPRINT.regen - 0.1);
    expect((full - dry) / TICK_RATE).toBeLessThan(SPRINT.rest + 1 / SPRINT.regen + 0.1);
  });

  it('out of breath you walk; sprint held, it comes back by itself', () => {
    const physics = yard();
    const speeds: number[] = [];
    const end = sim(physics, { ...start(), stamina: 0.02 }, (t) => (t < 120 ? SPRINTING : null), (s, _t, prev) => speeds.push(speed(prev, s)));
    // Runs dry in the first few ticks, walks about half a second, sprints again.
    expect(Math.max(...speeds.slice(15, 35))).toBeLessThan(PLAYER.runSpeed + 0.05);
    expect(Math.max(...speeds.slice(50, 70))).toBeCloseTo(SPRINT_SPEED, 1);
    expect(end.stamina).toBeLessThan(0.2);
  });

  it('the stamina moves cost what they did: slide 0.2, dodge-step 0.15, roll 0.3 of the bar', () => {
    expect([SLIDE.cost, DODGE.cost, ROLL.cost]).toEqual([0.2, 0.15, 0.3]);
    const physics = yard();
    const ran = sim(physics, start(), (t) => (t < 30 ? SPRINTING : null));
    expect(1 - ran.stamina!).toBeCloseTo(SPRINT.drain * 0.5, 2);
    const slid = sim(physics, ran, (t) => (t < 1 ? SLIDING : null));
    expect(ran.stamina! - slid.stamina!).toBeCloseTo(SLIDE.cost, 2);
    const rolled = sim(physics, ran, (t) => (t < 1 ? { forward: 1, buttons: BUTTON_SPRINT | BUTTON_DODGE } : null));
    expect(rolled.roll).toBe(true);
    expect(ran.stamina! - rolled.stamina!).toBeCloseTo(ROLL.cost + SPRINT.drain / TICK_RATE, 2);
  });
});

describe('M8: a roll out of a sprint is worth using', () => {
  /** Sprint 30 ticks, then `input(t)` for `ticks`: the ground covered while `during(state)` holds, and for how many ticks. */
  const cover = (physics: PhysicsWorld, input: (t: number) => In, ticks: number, during: (s: MoveState) => boolean) => {
    let from = 0;
    let dist = 0;
    let n = 0;
    const speeds: number[] = [];
    const end = sim(physics, start(), (t) => (t < 30 ? SPRINTING : t < 30 + ticks ? input(t - 30) : null), (s, t, prev) => {
      if (t === 30) from = prev.pos.z;
      if (t >= 30) speeds.push(speed(prev, s));
      if (t >= 30 && during(s)) {
        n++;
        dist = s.pos.z - from;
      }
    });
    return { dist, n, end, speeds };
  };
  const ROLLING = (t: number): In => ({ forward: 1, buttons: BUTTON_SPRINT | (t === 0 ? BUTTON_DODGE : 0) });

  it('lasts ROLL.seconds, as the spec says (0.55 s then, 0.4 s now; the review\'s 0.4 s was its 24-tick measuring window)', () => {
    const physics = yard();
    const { n } = cover(physics, ROLLING, 60, (s) => !!s.dodge);
    // (The tick it ends on has already cleared `dodge`.)
    expect(n + 1).toBe(Math.round(ROLL.seconds * TICK_RATE));
    expect(ROLL.seconds).toBe(0.4);
  });

  it('covers more ground than sprinting on over its time (it lost a metre: 3.4 m against 4.3 m; now 3.3 m against 3.1 m)', () => {
    const physics = yard();
    const ticks = Math.round(ROLL.seconds * TICK_RATE);
    const rolled = cover(physics, ROLLING, ticks, () => true);
    const sprinted = cover(physics, () => SPRINTING, ticks, () => true);
    expect(rolled.end.dodge).toBeUndefined();
    expect(rolled.dist).toBeGreaterThan(sprinted.dist + 0.1);
    expect(rolled.dist).toBeLessThan(sprinted.dist * 1.15);
    expect(rolled.dist).toBeGreaterThan(3.1);
    expect(rolled.dist).toBeLessThan(3.6);
  });

  it('comes out at the sprint\'s speed with sprint held: no lurch, no dip', () => {
    const physics = yard();
    const { speeds, end } = cover(physics, ROLLING, 60, () => true);
    const ticks = Math.round(ROLL.seconds * TICK_RATE);
    const after = speeds.slice(ticks + 1);
    expect(Math.max(...after)).toBeLessThan(SPRINT_SPEED + 0.05);
    expect(after.filter((v) => v > SPRINT_SPEED - 0.05).length).toBeGreaterThan(after.length * 0.9);
    expect(end.sprint).toBe(true);
    expect(end.stance).toBeUndefined();
  });

  it('costs and cools down as before: 0.3 of the bar, 0.6 s', () => {
    expect(ROLL.cost).toBe(0.3);
    expect(ROLL.cooldown).toBe(0.6);
  });
});
