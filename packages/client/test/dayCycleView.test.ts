import { describe, expect, it } from 'vitest';
import type { Scene } from '@babylonjs/core/scene';
import type { MapDocument, SkyDefinition } from '@tiletrigger/shared';
import { DayCycleView, dayCycleChange, GLIDE_SECONDS, NIGHT_SIGHT_LIFT, SWITCH_SECONDS } from '../src/game/dayCycleView.ts';
import { WORLD_GRADE } from '../src/game/graphicsSettings.ts';

/** A cycle over fake parts: what each was asked, frame by frame. */
function rig(start: number, minutes = 24, calm = true) {
  const log = { setTime: [] as [number, number][], turned: 0, glow: [] as number[] };
  const ip = { exposure: WORLD_GRADE.exposure, colorCurves: { globalHue: 0, globalDensity: 0 } };
  let reduce = calm;
  const view = new DayCycleView(
    {
      scene: { imageProcessingConfiguration: ip } as unknown as Scene,
      setTime: (look, sun) => (log.setTime.push([look, sun]), { id: 'clear' } as SkyDefinition),
      relight: () => undefined,
      sunTurned: () => void log.turned++,
      setGlow: (k) => void log.glow.push(k),
      calm: () => reduce,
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

describe('the day cycle in the view', () => {
  it('moves the sun once a step (one shadow redraw each), never between', () => {
    const { view, log, play } = rig(12);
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

  it('switches the lights at dusk, eased over SWITCH_SECONDS, and off again at dawn', () => {
    const { view, log, play } = rig(18.25);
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
    const { view, ip, play, setCalm } = rig(23);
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
    const day = rig(12);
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
    const { view, log, play } = rig(12);
    play(600, 20);
    expect(log.turned).toBe(5);
    expect(view.sunHours).toBeGreaterThan(22);
    const first = log.setTime[0]![1];
    expect(log.setTime[log.setTime.length - 1]![1]).toBeGreaterThan(first);
  });
});
