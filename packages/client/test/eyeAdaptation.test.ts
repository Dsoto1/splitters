import { describe, expect, it } from 'vitest';
import { EYE, EyeAdaptation, adaptLevel, eyeLift, viewLevel } from '../src/game/eyeAdaptation.ts';
import { WORLD_GRADE } from '../src/game/graphicsSettings.ts';
import { setWorldExposure } from '../src/game/dayCycleView.ts';

/** The eye's level after `seconds` at 60 frames a second toward `target`. */
function run(level: number, target: number, seconds: number, calm: boolean): number {
  for (let i = 0; i < Math.round(seconds * 60); i++) level = adaptLevel(level, target, 1 / 60, calm);
  return level;
}

const room = Math.log2(EYE.indoor);

describe('eye adaptation: the curve', () => {
  it('a dark room opens up over about a second (most of the way in 2 s), slower with Reduce flashing on', () => {
    const full1 = run(0, room, 1, false);
    const calm1 = run(0, room, 1, true);
    // A second in: more than half way there with the setting off, less with it on.
    expect(full1 / room).toBeGreaterThan(0.5);
    expect(calm1 / room).toBeLessThan(full1 / room);
    expect(run(0, room, 3, false) / room).toBeGreaterThan(0.9);
    expect(run(0, room, 6, true) / room).toBeGreaterThan(0.9);
  });

  it('stepping out settles over about a second, slower with the setting on', () => {
    const full = run(room, 0, 1, false);
    const calm = run(room, 0, 1, true);
    expect(full).toBeGreaterThan(room * 0.45);
    expect(calm).toBeLessThan(full);
    expect(run(room, 0, 3, false)).toBeGreaterThan(room * 0.05);
  });

  it('never moves faster than its cap, even over a long frame', () => {
    expect(Math.abs(adaptLevel(0, -3, 0.25, false))).toBeLessThanOrEqual(EYE.maxStops.full * 0.25 + 1e-9);
    expect(Math.abs(adaptLevel(0, -3, 0.25, true))).toBeLessThanOrEqual(EYE.maxStops.calm * 0.25 + 1e-9);
    expect(adaptLevel(-1, 0, 0, false)).toBe(-1);
  });

  it('the lift: none in the open, up to its cap in the dark, the cap lower with the setting on', () => {
    expect(eyeLift(0, 0, false)).toBe(1);
    expect(eyeLift(0, 0, true)).toBe(1);
    const dark = eyeLift(room, room, false);
    expect(dark).toBeGreaterThan(1.3);
    expect(dark).toBeLessThanOrEqual(EYE.lift.full);
    expect(eyeLift(-10, -10, false)).toBeLessThanOrEqual(EYE.lift.full);
    expect(eyeLift(-10, -10, true)).toBeLessThanOrEqual(EYE.lift.calm);
    expect(EYE.lift.calm).toBeLessThan(EYE.lift.full);
  });

  it('stepping out: bright for a moment with the setting off; never above normal with it on', () => {
    // Adapted to the room, the view now daylight.
    expect(eyeLift(room, 0, false)).toBeGreaterThan(1.3);
    expect(eyeLift(room, 0, true)).toBe(1);
    // Half the view daylight: at most that view's own lift.
    const half = Math.log2((1 + EYE.indoor) / 2);
    expect(eyeLift(room, half, true)).toBeCloseTo(Math.pow(2, -EYE.compensation * half), 6);
  });

  it("the view's level from the rays", () => {
    expect(viewLevel([])).toBe(0);
    expect(viewLevel([1, 1, 1])).toBe(0);
    expect(viewLevel([EYE.indoor, EYE.indoor])).toBeCloseTo(room, 6);
    expect(viewLevel([0, 0])).toBe(EYE.floor);
  });
});

describe('eye adaptation: in a view', () => {
  /** A camera at the origin looking along +z (Babylon's world matrix: identity). */
  const camera = { globalPosition: { x: 0, y: 1.6, z: 0 }, getWorldMatrix: () => ({ m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }), computeWorldMatrix: () => {} } as never;
  function eye(indoors: () => boolean, calm = false) {
    const ip = { exposure: WORLD_GRADE.exposure };
    const e = new EyeAdaptation(ip, { raycast: (_f, dir) => (indoors() || dir.y > 0.9 ? (indoors() ? { dist: 3 } : null) : { dist: 10 }), dark: () => 0, calm: () => calm });
    return { e, ip };
  }

  it('adapts to a room, lifts the exposure, then settles after stepping out (every frame eased)', () => {
    let inside = true;
    const { e, ip } = eye(() => inside);
    let t = 1000;
    for (let i = 0; i < 300; i++) e.update((t += 1000 / 60), camera);
    expect(e.lift).toBeGreaterThan(1.3);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * e.lift, 6);
    inside = false;
    let prev = e.lift;
    let maxStep = 0;
    const seen: number[] = [];
    for (let i = 0; i < 240; i++) {
      e.update((t += 1000 / 60), camera);
      maxStep = Math.max(maxStep, Math.abs(Math.log2(e.lift) - Math.log2(prev)));
      prev = e.lift;
      seen.push(e.lift);
    }
    // Bright for a moment (still lifted half a second out), back to normal by 4 s; never a step over 1/30 stop a frame.
    expect(seen[29]!).toBeGreaterThan(1.1);
    expect(e.lift).toBeLessThan(1.02);
    expect(maxStep).toBeLessThan(1 / 30);
  });

  it('with Reduce flashing on, stepping out is never brighter than normal once the daylight fills the view', () => {
    let inside = true;
    const { e } = eye(() => inside, true);
    let t = 1000;
    for (let i = 0; i < 600; i++) e.update((t += 1000 / 60), camera);
    expect(e.lift).toBeGreaterThan(1.1);
    expect(e.lift).toBeLessThanOrEqual(EYE.lift.calm);
    inside = false;
    for (let i = 0; i < 60; i++) e.update((t += 1000 / 60), camera);
    expect(e.lift).toBeLessThan(1.03);
  });

  it('with Reduce flashing on, a jump out of a dark room (a respawn) is never brighter than normal, from its first frame', () => {
    let inside = true;
    const { e } = eye(() => inside, true);
    const cam = { globalPosition: { x: 0, y: 1.6, z: 0 }, getWorldMatrix: () => ({ m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }), computeWorldMatrix: () => {} };
    let t = 1000;
    for (let i = 0; i < 600; i++) e.update((t += 1000 / 60), cam as never);
    expect(e.lift).toBeGreaterThan(1.1);
    inside = false;
    cam.globalPosition = { x: 30, y: 1.6, z: 0 };
    e.update((t += 1000 / 60), cam as never);
    expect(e.lift).toBe(1);
  });

  it('off: the exposure is the grade’s own', () => {
    const { e, ip } = eye(() => true);
    e.settle(camera);
    expect(e.lift).toBeGreaterThan(1.3);
    e.enabled = false;
    e.update(5000, camera);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure, 9);
  });

  it('night sight and the eye multiply, each kept when the other changes', () => {
    const ip = { exposure: WORLD_GRADE.exposure };
    setWorldExposure(ip, 'night', 1.5);
    setWorldExposure(ip, 'eye', 1.2);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * 1.8, 9);
    setWorldExposure(ip, 'night', 1);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * 1.2, 9);
  });
});

describe('eye adaptation: split screen, an eye per view', () => {
  const camera = { globalPosition: { x: 0, y: 1.6, z: 0 }, getWorldMatrix: () => ({ m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }), computeWorldMatrix: () => {} } as never;
  const world = (inside: boolean) => ({ raycast: (_f: unknown, dir: { y: number }) => (inside ? { dist: 3 } : dir.y > 0.9 ? null : { dist: 10 }), dark: () => 0, calm: () => false });

  it("a seat's eye in a room works out its own lift without touching the exposure; each view wears its own", () => {
    const ip = { exposure: WORLD_GRADE.exposure };
    const first = new EyeAdaptation(ip, world(false));
    const second = new EyeAdaptation(ip, world(true));
    second.apply = false;
    let t = 1000;
    for (let i = 0; i < 300; i++) {
      t += 1000 / 60;
      first.update(t, camera);
      second.update(t, camera);
    }
    // The first player outside: no lift, and the world's exposure is theirs.
    expect(first.lift).toBe(1);
    expect(second.lift).toBeGreaterThan(1.3);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure, 6);
    // The second player's view drawn: their room's lift on; the first's again after.
    second.wear();
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * second.lift, 6);
    first.wear();
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure, 6);
  });
});
