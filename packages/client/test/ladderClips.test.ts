import { describe, expect, it } from 'vitest';
import { CLIMB_SPEED } from '@tiletrigger/shared';
import { CLIMB_IDLE, CLIMB_REACH, FINISH_SECONDS, MAX_RATE, RUNG_OUT, START_SECONDS, climbStance, stepClimb, type ClimbClip, type ClimbClipInfo, type ClimbInput, type ClimbState } from '../src/game/ladderClips.ts';

// As built from the owner's download (content/clip-sets.lock.json).
const CLIPS: Record<ClimbClip, ClimbClipInfo> = {
  clip_climb_start: { seconds: 2, rise: 0.382 },
  clip_climb_loop: { seconds: 1.6, rise: 0.342 },
  clip_climb_slow: { seconds: 3, rise: 0.359 },
  clip_climb_fast: { seconds: 0.733, rise: 0.619 },
  clip_climb_finish: { seconds: 4, rise: 0.377 },
};
const DT = 1 / 60;
const on = (vy: number, feet: number, height = 4, sprinting = false): ClimbInput => ({ ladder: { vy, toTop: height - feet, toBottom: feet }, sprinting });

/** A whole climb, frame by frame: the clips it plays in order (each once), and the last state. */
function climb(frames: ClimbInput[], clips: Partial<Record<ClimbClip, ClimbClipInfo>> = CLIPS, scale = 1): { order: (ClimbClip | null)[]; states: ClimbState[] } {
  let s: ClimbState = { ...CLIMB_IDLE };
  const order: (ClimbClip | null)[] = [];
  const states: ClimbState[] = [];
  for (const f of frames) {
    s = stepClimb(s, f, DT, clips, scale);
    states.push(s);
    if (order[order.length - 1] !== s.clip) order.push(s.clip);
  }
  return { order, states };
}

/** Up a ladder at the sim's climbing speed from its foot, then stepping off the top (off the ladder for a while). */
function upTheLadder(height = 4, sprinting = false): ClimbInput[] {
  const frames: ClimbInput[] = [];
  for (let y = 0; y < height + 0.4; y += CLIMB_SPEED * DT) frames.push(on(CLIMB_SPEED, y, height, sprinting));
  for (let i = 0; i < 90; i++) frames.push({ ladder: null, sprinting: false });
  return frames;
}

describe('ladder clips', () => {
  it('get on at the foot, loop, and step off at the top, the finish playing out after the body has left the ladder', () => {
    const { order, states } = climb(upTheLadder());
    expect(order).toEqual(['clip_climb_start', 'clip_climb_loop', 'clip_climb_finish', null]);
    // The finish runs its whole length, past the last frame on the ladder.
    const firstOff = upTheLadder().findIndex((f) => !f.ladder);
    expect(states[firstOff]!.clip).toBe('clip_climb_finish');
    expect(states[firstOff + Math.ceil(FINISH_SECONDS / DT) + 2]!.clip).toBeNull();
    // Played forwards, the one-shots squeezed into their game length.
    const start = states.find((s) => s.clip === 'clip_climb_start')!;
    expect(start.rate).toBeCloseTo(CLIPS.clip_climb_start.seconds / START_SECONDS, 6);
    expect(states.find((s) => s.clip === 'clip_climb_finish')!.rate).toBeCloseTo(CLIPS.clip_climb_finish.seconds / FINISH_SECONDS, 6);
  });

  it('the loop keeps pace with the climb up to its fastest', () => {
    const { states } = climb(upTheLadder(8));
    const loop = states.find((s) => s.clip === 'clip_climb_loop')!;
    expect(loop.rate).toBe(Math.min(MAX_RATE, CLIMB_SPEED / CLIPS.clip_climb_loop.rise));
    expect(loop.rate).toBeGreaterThan(0);
  });

  it('sprinting climbs on the fast clip; slow climbing on the slow one', () => {
    expect(climb(upTheLadder(8, true)).order).toContain('clip_climb_fast');
    expect(climb(upTheLadder(8, true)).order).not.toContain('clip_climb_loop');
    const slow = climb([on(1, 0.2, 8), ...Array.from({ length: 120 }, (_, i) => on(1, 0.3 + i * 0.016, 8))]);
    expect(slow.order).toContain('clip_climb_slow');
    expect(slow.states.at(-1)!.rate).toBeCloseTo(1 / CLIPS.clip_climb_slow.rise, 6);
  });

  it('climbing down plays it backwards: the finish getting on at the top, the loop on the way, the start stepping off', () => {
    const frames: ClimbInput[] = [];
    for (let y = 4; y > 0.05; y -= CLIMB_SPEED * DT) frames.push(on(-CLIMB_SPEED, y, 4));
    for (let i = 0; i < 60; i++) frames.push({ ladder: null, sprinting: false });
    const { order, states } = climb(frames);
    expect(order).toEqual(['clip_climb_finish', 'clip_climb_loop', 'clip_climb_start', null]);
    for (const s of states) if (s.clip) expect(s.rate).toBeLessThan(0);
  });

  it('holding on keeps the clip still where it is', () => {
    const frames = [...upTheLadder(8).slice(0, 80), ...Array.from({ length: 30 }, () => on(0, 3, 8))];
    const last = climb(frames).states.at(-1)!;
    expect(last.clip).toBe('clip_climb_loop');
    expect(last.rate).toBe(0);
  });

  it('a set with only the loop climbs on the loop', () => {
    const { order } = climb(upTheLadder(), { clip_climb_loop: CLIPS.clip_climb_loop });
    expect(order).toEqual(['clip_climb_loop', null]);
  });

  it('a big body counts its distances and speeds at its own size', () => {
    // At twice the size, 1 m from the top is within its finish (0.9 m at a 1.8 m body is 1.8 m).
    let s = stepClimb(CLIMB_IDLE, on(CLIMB_SPEED, 0.2, 8), DT, CLIPS, 2);
    for (let i = 0; i < 60; i++) s = stepClimb(s, on(CLIMB_SPEED, 2 + i * 0.05, 8), DT, CLIPS, 2);
    expect(s.clip).toBe('clip_climb_loop');
    expect(s.rate).toBeCloseTo(Math.min(MAX_RATE, CLIMB_SPEED / 2 / CLIPS.clip_climb_loop.rise), 6);
    s = stepClimb(s, on(CLIMB_SPEED, 7, 8), DT, CLIPS, 2);
    expect(s.clip).toBe('clip_climb_finish');
  });

  it('stands the body off the rungs by its reach, facing the ladder, where it is along it', () => {
    const ladder = { pos: { x: 10, z: 5 }, yaw: Math.PI / 2 };
    // The ladder faces +x; a body at its side, 0.3 m along it.
    const at = climbStance(ladder, { x: 10.4, z: 5 - 0.3 }, CLIMB_REACH, 1);
    expect(at.x).toBeCloseTo(10 + RUNG_OUT + CLIMB_REACH, 6);
    expect(at.z).toBeCloseTo(4.7, 6);
    // Facing back into it (-x).
    expect(Math.sin(at.yaw)).toBeCloseTo(-1, 6);
    // A body twice the size reaches twice as far.
    expect(climbStance(ladder, { x: 10.4, z: 5 }, CLIMB_REACH, 2).x).toBeCloseTo(10 + RUNG_OUT + 2 * CLIMB_REACH, 6);
  });
});
