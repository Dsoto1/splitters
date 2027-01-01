import { describe, expect, it } from 'vitest';
import { BODY_SIZES, CLIMB_SPEED } from '@tiletrigger/shared';
import { CLIMB_CLIPS, CLIMB_IDLE, CLIMB_ROUND, OFF_SECONDS, RUNGS_OVER, RUNG_EVERY, RUNG_THICK, climbReach, limbAt, stepClimb, type ClimbClip, type ClimbInput, type ClimbState, type Limb } from '../src/game/ladderClips.ts';

const DT = 1 / 60;
const LIMBS: Limb[] = ['hand_r', 'hand_l', 'foot_r', 'foot_l'];
const SIZES = Object.entries(BODY_SIZES).map(([name, s]) => [name, s.scale] as const);
const all = () => true;
/** A body of ordinary build this size (the middle of the 187 that walk). */
const build = (k: number) => climbReach({ shoulder: 1.41 * k, arm: 0.58 * k, hip: 0.93 * k, leg: 0.82 * k, ankle: 0.09 * k }, 0.3);
const REACH = build(1);
const on = (height: number, vy: number, tall = 6, sprinting = false): ClimbInput => ({ height, tall, vy, sprinting });

/** A whole climb, frame by frame: the clips in order (each once), and every state. */
function climb(frames: (ClimbInput | null)[], has: (c: ClimbClip) => boolean = all, scale = 1): { order: (ClimbClip | null)[]; states: ClimbState[] } {
  let s: ClimbState = { ...CLIMB_IDLE };
  const states = frames.map((f) => (s = stepClimb(s, f, DT, has, build(scale), scale)));
  return { order: states.map((x) => x.clip).filter((c, i, l) => c !== l[i - 1]), states };
}
const up = (tall = 6, sprinting = false) => Array.from({ length: Math.ceil((tall + 0.1) / (CLIMB_SPEED * DT)) }, (_, i) => on(i * CLIMB_SPEED * DT, CLIMB_SPEED, tall, sprinting));
const down = (tall = 6) => Array.from({ length: Math.ceil(tall / (CLIMB_SPEED * DT)) }, (_, i) => on(tall - i * CLIMB_SPEED * DT, -CLIMB_SPEED, tall));
const off = (seconds: number) => Array.from({ length: Math.ceil(seconds / DT) }, () => null);

describe('which ladder clip a body is in', () => {
  it('up: on at the foot, the loop, off at the top; the step onto the floor plays out after it has left the ladder', () => {
    const { order, states } = climb([...up(), ...off(1)]);
    expect(order).toEqual(['clip_climb_start', 'clip_climb_loop', 'clip_climb_finish', null]);
    const last = states.map((s) => s.clip).lastIndexOf('clip_climb_finish');
    expect((last - up().length + 1) * DT).toBeCloseTo(OFF_SECONDS, 1);
    // Never back a step on the way through it.
    const finish = states.filter((s) => s.clip === 'clip_climb_finish').map((s) => s.at);
    for (let i = 1; i < finish.length; i++) expect(finish[i]!).toBeGreaterThanOrEqual(finish[i - 1]!);
  });

  it('sprinting it is the fast one, down the slow one backwards', () => {
    expect(climb(up(6, true)).order).toEqual(['clip_climb_start', 'clip_climb_fast', 'clip_climb_finish']);
    const { order, states } = climb([...down(), ...off(0.5)]);
    expect(order).toEqual(['clip_climb_finish', 'clip_climb_slow', 'clip_climb_start', null]);
    // (Backwards but where the round begins again.)
    const slow = states.filter((s) => s.clip === 'clip_climb_slow').map((s) => s.at);
    expect(slow.filter((v, i) => i && v > slow[i - 1]!).length).toBeLessThanOrEqual(Math.ceil(6 / CLIMB_ROUND));
  });

  it('holding on is still, and goes on from there either way', () => {
    const at = 3;
    let s = climb([...up().filter((f) => f.height < at)]).states.at(-1)!;
    const held = [0, 1, 2].map(() => (s = stepClimb(s, on(at, 0), DT, all, REACH)));
    expect(new Set(held.map((h) => `${h.clip} ${h.at.toFixed(6)}`)).size).toBe(1);
    expect(stepClimb(s, on(at + 0.01, CLIMB_SPEED), DT, all, REACH).at - s.at).toBeCloseTo(0.01 / CLIMB_ROUND, 3);
    expect(stepClimb(s, on(at, -CLIMB_SPEED), DT, all, REACH)).toMatchObject({ clip: 'clip_climb_slow', dir: -1 });
  });

  it('the same place is the same pose at any frame rate', () => {
    const at = (dt: number) => {
      let s: ClimbState = { ...CLIMB_IDLE };
      for (let h = 0; h < 2.5; h += CLIMB_SPEED * dt) s = stepClimb(s, on(h, CLIMB_SPEED), dt, all, REACH);
      return stepClimb(s, on(2.5, CLIMB_SPEED), dt, all, REACH);
    };
    expect(at(1 / 144)).toEqual(at(1 / 20));
  });

  it('jumped off, or down on the floor, it is over at once; a set without a clip climbs on the loop, without any on none', () => {
    expect(climb([...up().slice(0, 60), null]).order.at(-1)).toBeNull();
    expect(climb([...down(), null]).order.at(-1)).toBeNull();
    expect(climb(up(6, true), (c) => c === 'clip_climb_loop').order).toEqual(['clip_climb_loop']);
    expect(climb(up(), () => false).order).toEqual([null]);
  });

  it('a short ladder is shared between getting on and stepping off', () => {
    for (const tall of [0.5, 1, 1.4]) {
      const { order, states } = climb(up(tall));
      expect(order[0], `${tall} m`).toBe('clip_climb_start');
      expect(order.at(-1)).toBe('clip_climb_finish');
      for (const s of states) expect(s.at).toBeGreaterThanOrEqual(0);
    }
    for (const s of climb(up(3)).states) expect(CLIMB_CLIPS).toContain(s.clip);
  });
});

describe.each(SIZES)('the rungs a %s body holds', (_, scale) => {
  const tall = 6;
  const steps = Array.from({ length: 1300 }, (_, i) => i * 0.005);

  it('a hand or foot on a rung stays on it while the body goes by, and it is a rung that is there', () => {
    for (const limb of LIMBS) {
      let last = limbAt(limb, 0, tall, build(scale), scale);
      for (const h of steps) {
        const now = limbAt(limb, h, tall, build(scale), scale);
        if (now.holds) {
          const rung = limb.startsWith('foot') ? (now.y ? now.y - RUNG_THICK / 2 : 0) : now.y;
          expect(Math.abs(rung / RUNG_EVERY - Math.round(rung / RUNG_EVERY)), `${limb} at ${h}`).toBeLessThan(1e-6);
          expect(rung).toBeLessThan(tall + RUNGS_OVER);
          expect(now.away).toBe(0);
          if (last.holds) expect(now.y, `${limb} at ${h}`).toBe(last.y);
        }
        // No jump: half a centimetre up moves no limb more than a few.
        expect(Math.abs(now.y - last.y), `${limb} at ${h}`).toBeLessThan(0.03);
        expect(Math.abs(now.away - last.away)).toBeLessThan(0.01);
        last = now;
      }
    }
  });

  it('there is always a hand on the ladder and all but always a foot, and each is within the body’s reach', () => {
    let hops = 0;
    for (const h of steps) {
      const at = Object.fromEntries(LIMBS.map((l) => [l, limbAt(l, h, tall, build(scale), scale)])) as Record<Limb, ReturnType<typeof limbAt>>;
      expect(at.hand_r.holds || at.hand_l.holds, `hands at ${h}`).toBe(true);
      if (!at.foot_r.holds && !at.foot_l.holds) hops++;
      // (Under the top, where the rungs end over the hands; past the first rungs, where the floor is.)
      if (h > 0.7 && h < tall - 1) {
        for (const l of ['hand_r', 'hand_l'] as const) {
          expect((at[l].y - h) / scale, `${l} at ${h}`).toBeGreaterThan(0.95);
          expect((at[l].y - h) / scale, `${l} at ${h}`).toBeLessThan(1.92);
        }
        for (const l of ['foot_r', 'foot_l'] as const) {
          expect((at[l].y - h) / scale, `${l} at ${h}`).toBeGreaterThan(-0.1);
          expect((at[l].y - h) / scale, `${l} at ${h}`).toBeLessThan(0.9);
        }
      }
    }
    // (A small body goes up four rungs a round as a big one does: it hops now and then.)
    expect(hops / steps.length).toBeLessThan(scale < 1 ? 0.15 : 0.02);
  });
});
