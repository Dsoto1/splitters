import { describe, expect, it } from 'vitest';
import type { Scene } from '@babylonjs/core/scene';
import { ColorCurves } from '@babylonjs/core/Materials/colorCurves';
import { gradeAt, gradeOf } from '../../shared/src/map/skyGrade.ts';
import { applySkyGrade } from '../src/skyGradeView.ts';
import { GameView } from '../src/game/view.ts';
import { DayCycleView, type DayCycleParts } from '../src/game/dayCycleView.ts';
import { LOW_HEALTH, LowHealthWarning } from '../src/game/lowHealth.ts';
import { WORLD_GRADE } from '../src/game/graphicsSettings.ts';

/** A scene's colour setting, with the sky and the player's health writing it in a match's own order: the frame's health, then the day's light, then the picture. */
function rig(share = 1) {
  const c = new ColorCurves();
  c.globalSaturation = WORLD_GRADE.saturation;
  const scene = { imageProcessingConfiguration: { colorCurves: c, colorCurvesEnabled: true, exposure: WORLD_GRADE.exposure } } as unknown as Scene;
  const view = { scene, get dayCycle() { return o.cycle; } } as unknown as GameView;
  const warning = new LowHealthWarning();
  const o = { c, scene, share, alive: true, now: 1000, cycle: null as DayCycleView | null };
  const frame = (ms = 1000 / 60): number => {
    o.now += ms;
    GameView.prototype.setGradeSaturation.call(view, warning.update(o.now, o.share, o.alive, true).saturation);
    o.cycle?.update((o.now - 1000) / 1000, o.now);
    return c.globalSaturation;
  };
  const day = (start: number, minutes: number, smooth: boolean): void => {
    const parts = {
      scene, smooth, calm: () => true, relight: () => {}, sunTurned: () => {}, setGlow: () => {},
      setTime: (look: number) => (applySkyGrade(scene, gradeAt(look, 'clear')), { id: 'night' }),
    } as unknown as DayCycleParts;
    o.cycle = new DayCycleView(parts, start, minutes, {} as never);
  };
  return Object.assign(o, { frame, day });
}
/** A running night's colour: with the sky's part where the day runs smoothly, without it on Low (as Low mostly showed it). */
const nightOf = (smooth: boolean): number => WORLD_GRADE.saturation + (smooth ? gradeOf('night').saturation : 0);
/** The biggest change from one picture to the next over `n` frames. */
function steps(frame: () => number, n: number): number {
  let last = frame();
  let most = 0;
  for (let i = 0; i < n; i++) {
    const v = frame();
    most = Math.max(most, Math.abs(v - last));
    last = v;
  }
  return most;
}

describe("the picture's colour: the sky's part and the player's own", () => {
  for (const [name, smooth] of [['Low', false], ['Medium and High', true]] as const) {
    it(`a running night never jumps in colour (${name})`, () => {
      const r = rig();
      r.day(0, 24, smooth);
      expect(steps(r.frame, 30 * 60)).toBeLessThan(0.6);
      expect(r.c.globalSaturation).toBeCloseTo(nightOf(smooth), 6);
    });

    it(`low health takes colour off a running night too (${name})`, () => {
      const r = rig();
      r.day(0, 24, smooth);
      for (let i = 0; i < 60; i++) r.frame();
      r.share = LOW_HEALTH.worst;
      expect(steps(r.frame, 5 * 60)).toBeLessThan(3);
      expect(r.c.globalSaturation).toBeCloseTo(nightOf(smooth) - LOW_HEALTH.desaturate, 1);
      // Healed: the night's own colour again.
      r.share = 1;
      for (let i = 0; i < 5 * 60; i++) r.frame();
      expect(r.c.globalSaturation).toBeCloseTo(nightOf(smooth), 1);
    });

    it(`dusk and dawn change it smoothly (${name})`, () => {
      const r = rig();
      r.day(17, 24, smooth);
      expect(steps(r.frame, 60 * 60 * 5)).toBeLessThan(0.6);
    });
  }

  it('a match under a sky that stands still is drawn without the sky\'s part, whatever the player\'s health does', () => {
    const r = rig();
    applySkyGrade(r.scene, gradeOf('storm'));
    r.frame();
    expect(r.c.globalSaturation).toBe(WORLD_GRADE.saturation);
    r.share = LOW_HEALTH.worst;
    for (let i = 0; i < 300; i++) r.frame();
    expect(r.c.globalSaturation).toBeCloseTo(WORLD_GRADE.saturation - LOW_HEALTH.desaturate, 1);
    // The next map's sky with the last match's grey still on, then a new life: the grey goes, and nothing else changes.
    applySkyGrade(r.scene, gradeOf('night'));
    expect(r.c.globalSaturation).toBeCloseTo(WORLD_GRADE.saturation - LOW_HEALTH.desaturate, 1);
    r.alive = false;
    expect(r.frame()).toBe(WORLD_GRADE.saturation);
  });

  it('a day switched on or off for the next match: the sky\'s part comes and goes with it', () => {
    const r = rig();
    applySkyGrade(r.scene, gradeOf('night'));
    expect(r.frame()).toBe(nightOf(false));
    r.day(0, 24, true);
    r.frame();
    expect(r.frame()).toBeCloseTo(nightOf(true), 6);
    r.cycle = null;
    expect(r.frame()).toBe(nightOf(false));
  });

  it('MapMaker, which has no player, shows the sky\'s part at once', () => {
    const r = rig();
    applySkyGrade(r.scene, gradeOf('storm'));
    expect(r.c.globalSaturation).toBe(WORLD_GRADE.saturation + gradeOf('storm').saturation);
  });
});
