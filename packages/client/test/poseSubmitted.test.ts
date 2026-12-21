import { describe, expect, it } from 'vitest';
import { HOLD_FRAMES, POSE_REPORTS_PER_MATCH, POSE_REPORTS_STARTUP, PoseWatch, STARTUP_MS, palettePlausible, rigidAlike, type PoseSample } from '../src/game/poseCheck.ts';

/**
 * GPT audit A02 (docs/audits/gpt/PERFORMANCE-CALIBRATION.md at 189b3adc9): the pose check counted a hold in scene
 * frames, whether or not the body was drawn. A body masked from the camera (drawn in 0 of 41 frames) still made a
 * 30-frame bind report, and eight masked bodies took all eight report slots. GPT's schedule: a look every 10 frames,
 * 25 ms a frame, 41 frames; play starts after STARTUP_MS here so the play budget is what is tested.
 */
const sample = (key: object, o: Partial<PoseSample> = {}): PoseSample => ({ key, visible: true, alive: true, bind: true, poses: 0, details: () => ({}), ...o });

/** Looks at frames 0, 10, … 40 after `t0` ms (25 ms a frame); `drawn(frame)`: whether the body was drawn that frame. */
function looks(watch: PoseWatch, keys: object[], drawn: (frame: number) => boolean, t0: number, f0 = 0, o: Partial<PoseSample> = {}) {
  const out = [];
  for (let frame = 0; frame <= 40; frame += 10) {
    // Frames drawn since the last look (the look at frame 0 has none before it).
    let submitted = 0;
    for (let f = frame - 9; f <= frame; f++) if (f >= 0 && f > frame - 10 && (frame === 0 ? f === 0 : true) && drawn(f)) submitted++;
    out.push(...watch.observe(t0 + frame * 25, keys.map((k) => sample(k, { submitted, ...o })), f0 + frame));
  }
  return out;
}
/** A watch past its first moments (its first look long before), so reports use the play budget. */
function inPlay(): PoseWatch {
  const w = new PoseWatch();
  w.observe(0, [], 0);
  return w;
}
const T = STARTUP_MS + 1000;

describe('the pose check counts only frames a body was drawn (GPT audit A02)', () => {
  it('reproduces the old report: counted by scene frames, a masked body is "held in its bind pose"', () => {
    const w = inPlay();
    // (No `submitted`: the old way, every scene frame counts.)
    const key = {};
    const out = [];
    for (let frame = 0; frame <= 40; frame += 10) out.push(...w.observe(T + frame * 25, [sample(key)], 1000 + frame));
    expect(out.map((r) => r.reason)).toEqual(['bind']);
  });

  it('a body masked from the camera (drawn in 0 of 41 frames) is not reported', () => {
    expect(looks(inPlay(), [{}], () => false, T, 1000)).toEqual([]);
  });

  it('nor one drawn only on the frames the check looks at (5 of 41)', () => {
    expect(looks(inPlay(), [{}], (f) => f % 10 === 0, T, 1000)).toEqual([]);
  });

  it('a body drawn every frame in its bind pose is reported, with the frames it was drawn', () => {
    const out = looks(inPlay(), [{}], () => true, T, 1000);
    expect(out).toHaveLength(1);
    expect(out[0]!.reason).toBe('bind');
    expect(out[0]!.phase).toBe('play');
    expect(out[0]!.drawnFrames as number).toBeGreaterThanOrEqual(HOLD_FRAMES);
  });

  it('eight masked bodies leave the report slots to a body that is really drawn', () => {
    const w = inPlay();
    const masked = Array.from({ length: POSE_REPORTS_PER_MATCH }, () => ({}));
    expect(looks(w, masked, () => false, T, 1000)).toEqual([]);
    const fresh = {};
    expect(looks(w, [fresh], () => true, T + 2000, 2000).map((r) => r.reason)).toEqual(['bind']);
  });

  it('a palette that is not a pose (zero or not-a-number matrices) is reported as invalid, apart from the play budget', () => {
    const w = inPlay();
    const bad = looks(w, [{}], () => true, T, 1000, { invalid: true, bind: null });
    expect(bad.map((r) => r.reason)).toEqual(['invalid']);
    // Play's eight slots are all still there.
    const many = Array.from({ length: POSE_REPORTS_PER_MATCH }, () => ({}));
    expect(looks(w, many, () => true, T + 2000, 2000)).toHaveLength(POSE_REPORTS_PER_MATCH);
  });

  it("the match's first moments have their own budget: startup reports don't use play's slots", () => {
    const w = new PoseWatch();
    const early = Array.from({ length: 6 }, () => ({}));
    const first = looks(w, early, () => true, 0, 0);
    expect(first).toHaveLength(POSE_REPORTS_STARTUP);
    expect(first.every((r) => r.phase === 'startup')).toBe(true);
    const late = Array.from({ length: POSE_REPORTS_PER_MATCH }, () => ({}));
    expect(looks(w, late, () => true, T, 1000)).toHaveLength(POSE_REPORTS_PER_MATCH);
  });

  it('tells a zero or not-a-number palette from a pose; the bind comparison alone called both rigid', () => {
    const id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const zero = new Float32Array(48);
    const nan = new Float32Array([...id, ...id, ...id]);
    nan[16] = Number.NaN;
    const rest = new Float32Array([...id, ...id, ...id]);
    expect(rigidAlike(zero, [0, 1, 2])).toBe(true);
    expect(palettePlausible(zero, [0, 1, 2])).toBe(false);
    expect(palettePlausible(nan, [0, 1, 2])).toBe(false);
    expect(palettePlausible(rest, [0, 1, 2])).toBe(true);
  });
});
