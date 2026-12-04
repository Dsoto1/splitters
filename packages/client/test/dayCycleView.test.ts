import { describe, expect, it } from 'vitest';
import type { Scene } from '@babylonjs/core/scene';
import type { MapDocument, SkyDefinition } from '@tiletrigger/shared';
import { DAY_SHADOW_STEP_SECONDS } from '@tiletrigger/shared';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { DayCycleView, dayCycleChange, GLIDE_SECONDS, JUMP_SECONDS, NIGHT_SIGHT_LIFT, SWITCH_SECONDS, setExposureQuietly } from '../src/game/dayCycleView.ts';
import { WORLD_GRADE } from '../src/game/graphicsSettings.ts';

/** A cycle over fake parts: what each was asked, frame by frame. */
function rig(start: number, minutes = 24, calm = true, smooth = true, ip: { exposure: number; colorCurves: unknown } = { exposure: WORLD_GRADE.exposure, colorCurves: { globalHue: 0, globalDensity: 0 } }) {
  const log = { setTime: [] as [number, number][], turned: 0, glow: [] as number[], held: [] as boolean[] };
  let reduce = calm;
  const view = new DayCycleView(
    {
      scene: { imageProcessingConfiguration: ip } as unknown as Scene,
      setTime: (look, sun) => (log.setTime.push([look, sun]), { id: 'clear' } as SkyDefinition),
      relight: () => undefined,
      sunTurned: () => void log.turned++,
      setGlow: (k) => void log.glow.push(k),
      calm: () => reduce,
      holdShadows: (on) => void log.held.push(on),
      smooth,
    },
    start,
    minutes,
    {} as MapDocument,
  );
  let now = 1000;
  /** Play `seconds` of match at 60 frames a second from match time `from`. */
  const play = (from: number, seconds: number) => {
    for (let f = 0; f <= seconds * 60; f++) {
      now += 1000 / 60;
      view.update(from + f / 60, now);
    }
  };
  return { view, log, ip, play, setCalm: (c: boolean) => (reduce = c) };
}

describe('the day cycle in the view, Medium and High (owner, 2026-12-02: the 5 s steps "stutter in chunks")', () => {
  it('moves the light every frame, smoothly; the static shadows follow once a second (DAY_SHADOW_STEP_SECONDS)', () => {
    const { view, log, play } = rig(12);
    expect(view.smooth).toBe(true);
    expect(log.held).toEqual([true]);
    play(0, 30);
    // A frame, a new light: every frame's sun a little further than the last (1/60 s of a 24 min day).
    expect(log.setTime.length).toBe(30 * 60 + 1);
    const perFrame = 24 / (24 * 60) / 60;
    for (let i = 1; i < log.setTime.length; i++) {
      const [look, sun] = log.setTime[i]!;
      expect(look).toBe(sun);
      expect(sun - log.setTime[i - 1]![1]).toBeCloseTo(perFrame, 9);
    }
    // 0, 1, …, 30 s: the shadows took the light 31 times, one a second.
    expect(DAY_SHADOW_STEP_SECONDS).toBe(1);
    expect(log.turned).toBe(31);
    expect(view.stats.steps).toBe(31);
    expect(view.stats.shadowRedraws).toBe(31);
    expect(view.sunHours).toBeCloseTo(12.5, 9);
    expect(view.stats.frameMs.length).toBe(20);
    view.dispose();
    expect(log.held).toEqual([true, false]);
  });

  it('a clock that jumps (a tab that slept, a test offset) glides there over GLIDE_SECONDS; a small hitch is just followed', () => {
    const { view, log, play } = rig(12);
    play(0, 1);
    const turned = log.turned;
    // Under JUMP_SECONDS: followed at once, no glide, no extra shadow step.
    view.offsetSeconds = JUMP_SECONDS / 4;
    expect(JUMP_SECONDS / 4).toBeLessThan(DAY_SHADOW_STEP_SECONDS);
    play(1.02, 0);
    expect(view.lookHours).toBe(view.sunHours);
    expect(log.turned).toBe(turned);
    // Three game hours on: the shadows take the new light at once, the look glides (no frame more than a step of it).
    view.offsetSeconds += 3 * 60;
    const before = log.setTime.length;
    play(1.04, GLIDE_SECONDS + 0.1);
    // (The jump's, then the clock's two seconds: 181.5 s to 183.1 s.)
    expect(log.turned).toBe(turned + 3);
    const glide = log.setTime.slice(before).map(([look]) => look);
    for (let i = 1; i < glide.length; i++) expect(Math.abs(glide[i]! - glide[i - 1]!)).toBeLessThan(3 / 30);
    expect(view.lookHours).toBe(view.sunHours);
  });
});

describe('the day cycle in the view, Low (5 s steps)', () => {
  it('moves the sun once a step (one shadow redraw each), never between', () => {
    const { view, log, play } = rig(12, 24, true, false);
    expect(view.smooth).toBe(false);
    play(0, 30);
    // 0, 5, …, 30 s: seven steps, seven turns of the light.
    expect(view.stats.steps).toBe(7);
    expect(log.turned).toBe(7);
    expect(view.stats.shadowRedraws).toBe(7);
    expect(view.sunHours).toBeCloseTo(12.5, 9);
    // The sun stands at a step's time between steps.
    expect(new Set(log.setTime.map(([, sun]) => sun.toFixed(6))).size).toBe(7);
  });

  it('the look glides to each step over GLIDE_SECONDS (no jump in the light)', () => {
    const { view, log, play } = rig(12);
    play(0, 4);
    const before = log.setTime.length;
    play(5, GLIDE_SECONDS + 0.2);
    const glide = log.setTime.slice(before).map(([look]) => look);
    expect(glide.length).toBeGreaterThan(30);
    for (let i = 1; i < glide.length; i++) expect(glide[i]! - glide[i - 1]!).toBeLessThan(5 / 60 / 30);
    expect(view.lookHours).toBeCloseTo(view.sunHours, 9);
  });

});

describe.each([true, false])('the day cycle in the view (smooth %s)', (smooth) => {
  it('switches the lights at dusk, eased over SWITCH_SECONDS, and off again at dawn', () => {
    const { view, log, play } = rig(18.25, 24, true, smooth);
    expect(view.lights).toBe(false);
    // 18:25 is a few steps on (12 game minutes: 12 real seconds at 24 min).
    play(0, 13);
    expect(view.lights).toBe(true);
    const seen = log.glow.filter((k) => k > 0 && k < 1);
    expect(seen.length).toBeGreaterThan(0);
    for (let i = 1; i < log.glow.length; i++) expect(Math.abs(log.glow[i]! - log.glow[i - 1]!)).toBeLessThanOrEqual(1 / SWITCH_SECONDS / 60 + 1e-9);
    play(13, SWITCH_SECONDS);
    expect(view.glow).toBe(1);
    // Dawn: a match clock 12 hours on (a tab that slept): the lights know at once, the look glides there.
    view.offsetSeconds = 12 * 60;
    play(19, 0.5);
    expect(view.lights).toBe(false);
    expect(view.glow).toBeGreaterThan(0);
    expect(Math.abs(view.lookHours - view.sunHours)).toBeGreaterThan(0.5);
    play(19.5, SWITCH_SECONDS);
    expect(view.glow).toBe(0);
    // (Within the last step's glide.)
    expect(Math.abs(view.lookHours - view.sunHours)).toBeLessThan(0.1);
    // A snap (tests, the pictures) shows the next step at once.
    view.snapNext = true;
    view.offsetSeconds += 12 * 60;
    play(26, 0.1);
    expect(view.lights).toBe(true);
    expect(view.glow).toBe(1);
    expect(view.lookHours).toBe(view.sunHours);
  });

  it('night sight: only for a character that sees in the dark, eased in, capped; gone by day', () => {
    const { view, ip, play, setCalm } = rig(23, 24, true, smooth);
    play(0, 2);
    expect(ip.exposure).toBe(WORLD_GRADE.exposure);
    view.seesInDark = true;
    play(2, 1);
    const half = ip.exposure;
    expect(half).toBeGreaterThan(WORLD_GRADE.exposure);
    expect(half).toBeLessThan(WORLD_GRADE.exposure * (1 + NIGHT_SIGHT_LIFT.calm));
    play(3, 4);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * (1 + NIGHT_SIGHT_LIFT.calm), 6);
    setCalm(false);
    play(7, 3);
    expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * (1 + NIGHT_SIGHT_LIFT.full), 6);
    // Off again (another character): eased out.
    view.seesInDark = false;
    play(10, 0.5);
    expect(ip.exposure).toBeGreaterThan(WORLD_GRADE.exposure);
    play(10.5, 3);
    expect(ip.exposure).toBe(WORLD_GRADE.exposure);
    // By day nothing, even for a robot.
    const day = rig(12, 24, true, smooth);
    day.view.seesInDark = true;
    day.play(0, 5);
    expect(day.ip.exposure).toBe(WORLD_GRADE.exposure);
  });
});

describe('a day cycle the host changes on the same map (owner, 2026-12-01: "set the map to 24 min day cycle and nothing seemed to move")', () => {
  it('a restart or the next round with a new cycle starts, changes or stops the sun on the view already built', () => {
    // Host tab → Day cycle 24 → restart on a map that loaded with none: the sun starts moving (no new welcome comes).
    expect(dayCycleChange(null, { start: 12, minutes: 24 })).toBe('start');
    expect(dayCycleChange(null, null)).toBe('none');
    expect(dayCycleChange(null, { start: 12, minutes: 0 })).toBe('none');
    expect(dayCycleChange({ start: 12, minutes: 24 }, { start: 12, minutes: 24 })).toBe('none');
    expect(dayCycleChange({ start: 12, minutes: 24 }, { start: 12, minutes: 48 })).toBe('replace');
    expect(dayCycleChange({ start: 12, minutes: 24 }, null)).toBe('off');
  });

  it('a cycle started later runs on the same match clock: the sun moves a step at a time from there', () => {
    const { view, log, play } = rig(12, 24, true, false);
    play(600, 20);
    expect(log.turned).toBe(5);
    // Medium and High: the light every frame, the shadows once a second.
    const smooth = rig(12);
    smooth.play(600, 20);
    expect(smooth.log.turned).toBe(21);
    expect(smooth.view.sunHours).toBeCloseTo(22 + 20 / 60, 6);
    expect(view.sunHours).toBeGreaterThan(22);
    const first = log.setTime[0]![1];
    expect(log.setTime[log.setTime.length - 1]![1]).toBeGreaterThan(first);
  });
});

describe("night sight doesn't mark every material dirty (fix of 2026-12-04: the owner's St. Jasper's lag, ~300 ms a frame at dusk)", () => {
  /** Babylon's own image processing, counting the notices that make every material walk every mesh. */
  function realConfig() {
    const ip = new ImageProcessingConfiguration();
    ip.exposure = WORLD_GRADE.exposure;
    ip.colorCurves = new ColorCurves();
    ip.colorCurvesEnabled = true;
    const notices = { n: 0 };
    ip.onUpdateParameters.add(() => void notices.n++);
    return { ip, notices };
  }

  it('setExposureQuietly changes the value the materials bind, without a notice, unless the EXPOSURE define would flip', () => {
    const { ip, notices } = realConfig();
    setExposureQuietly(ip, 1.4);
    expect(ip.exposure).toBe(1.4);
    expect(notices.n).toBe(0);
    // The shaders' EXPOSURE define is `exposure !== 1`: to or from 1 the materials must hear of it.
    setExposureQuietly(ip, 1);
    expect(ip.exposure).toBe(1);
    expect(notices.n).toBe(1);
    setExposureQuietly(ip, 1.2);
    expect(notices.n).toBe(2);
    setExposureQuietly(ip, 1.2);
    expect(notices.n).toBe(2);
  });

  it('a whole dusk and dawn for a character that sees in the dark: night sight lifts the view, no material is told', () => {
    for (const smooth of [true, false]) {
      const { ip, notices } = realConfig();
      // 18:00 to 21:30 and then 04:00 to 06:30 at 24 min a day: every frame of both ramps (darkAt moves on each).
      const { view, play } = rig(18, 24, false, smooth, ip);
      view.seesInDark = true;
      play(0, 3.5 * 60);
      expect(view.nightSight).toBeGreaterThan(0.999);
      expect(ip.exposure).toBeCloseTo(WORLD_GRADE.exposure * (1 + NIGHT_SIGHT_LIFT.full), 3);
      view.offsetSeconds = (4 - 21.5) * 60 + 24 * 60;
      play(3.5 * 60, 2.5 * 60);
      expect(view.nightSight).toBe(0);
      expect(ip.exposure).toBe(WORLD_GRADE.exposure);
      expect(notices.n).toBe(0);
      view.dispose();
    }
  });
});
