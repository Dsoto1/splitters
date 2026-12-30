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
  const view = { scene } as unknown as GameView;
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
const NIGHT = WORLD_GRADE.saturation + gradeOf('night').saturation;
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
      expect(r.c.globalSaturation).toBeCloseTo(NIGHT, 6);
    });

    it(`low health takes colour off a running night too (${name})`, () => {
      const r = rig();
      r.day(0, 24, smooth);
      for (let i = 0; i < 60; i++) r.frame();
      r.share = LOW_HEALTH.worst;
      expect(steps(r.frame, 5 * 60)).toBeLessThan(3);
      expect(r.c.globalSaturation).toBeCloseTo(NIGHT - LOW_HEALTH.desaturate, 1);
      // Healed: the night's own colour again.
      r.share = 1;
      for (let i = 0; i < 5 * 60; i++) r.frame();
      expect(r.c.globalSaturation).toBeCloseTo(NIGHT, 1);
    });

    it(`dusk and dawn change it smoothly (${name})`, () => {
      const r = rig();
      r.day(17, 24, smooth);
      expect(steps(r.frame, 60 * 60 * 5)).toBeLessThan(0.6);
    });
  }

  it('a sky that stands still keeps its part, whatever the player\'s health does and in whichever order they come', () => {
    const r = rig();
    applySkyGrade(r.scene, gradeOf('storm'));
    const storm = WORLD_GRADE.saturation + gradeOf('storm').saturation;
    r.frame();
    expect(r.c.globalSaturation).toBe(storm);
    r.share = 0.05;
    for (let i = 0; i < 300; i++) r.frame();
    expect(r.c.globalSaturation).toBeCloseTo(storm - LOW_HEALTH.desaturate, 1);
    // The next map's sky, with the last match's grey still on: only the sky's part changes; a new life takes the grey off.
    applySkyGrade(r.scene, gradeOf('clear'));
    expect(r.c.globalSaturation).toBeCloseTo(WORLD_GRADE.saturation - LOW_HEALTH.desaturate, 1);
    r.alive = false;
    r.frame();
    expect(r.c.globalSaturation).toBe(WORLD_GRADE.saturation);
  });
});
