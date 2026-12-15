// Split screen's render scale step (game/floorScale.ts; docs/SPLIT_SCREEN.md section 8) and the cap it puts on the
// player's render scale (graphicsSettings.ts renderRatio / setRenderRatioCap).
import { afterEach, describe, expect, it } from 'vitest';
import { FLOOR_RATIO, FloorWatch } from '../src/game/floorScale.ts';
import { effectiveRenderRatio, setRenderRatioCap } from '../src/game/graphicsSettings.ts';

/** `seconds` of frames `ms` apart with the governor at `level`; the frame it stepped on (ms), or -1. */
function run(w: FloorWatch, ms: number, seconds: number, level = 1, from = 0): number {
  for (let t = from + ms; t <= from + seconds * 1000; t += ms) if (w.frame(t, ms, level)) return t;
  return -1;
}

describe('the render scale step (three or four views)', () => {
  afterEach(() => setRenderRatioCap(null));

  it('steps once frames miss 30 a second for two windows with the governor at its most', () => {
    const w = new FloorWatch(4);
    const at = run(w, 45, 5);
    expect(at).toBeGreaterThan(1900);
    expect(at).toBeLessThan(2200);
    expect(w.stepped).toBe(true);
    // Once: it never steps again, whatever comes.
    expect(run(w, 45, 5, 1, 5000)).toBe(-1);
  });

  it('never steps while the governor still has cuts to make, or with frames at the floor', () => {
    const w = new FloorWatch(4);
    expect(run(w, 45, 10, 0.75)).toBe(-1);
    expect(run(w, 33, 10, 1, 10000)).toBe(-1);
    expect(w.stepped).toBe(false);
  });

  it('starts counting again when the governor steps back', () => {
    const w = new FloorWatch(3);
    expect(run(w, 45, 1.5)).toBe(-1);
    expect(run(w, 45, 1, 0.5, 1500)).toBe(-1);
    // Two whole windows again from here.
    expect(run(w, 45, 1.5, 1, 2500)).toBe(-1);
    expect(run(w, 45, 2, 1, 4000)).toBeGreaterThan(0);
  });

  it('never steps with one or two views, and leaves out long frames (a hidden tab, a load)', () => {
    expect(run(new FloorWatch(2), 60, 10)).toBe(-1);
    expect(run(new FloorWatch(1), 60, 10)).toBe(-1);
    expect(run(new FloorWatch(4), 400, 20)).toBe(-1);
  });

  it('caps the player\'s render scale, never raises it', () => {
    setRenderRatioCap(FLOOR_RATIO);
    expect(effectiveRenderRatio('native', 2)).toBe(0.75);
    expect(effectiveRenderRatio('auto', 2)).toBe(0.75);
    expect(effectiveRenderRatio('performance', 2)).toBe(0.75);
    setRenderRatioCap(null);
    expect(effectiveRenderRatio('auto', 2)).toBe(1.25);
    expect(effectiveRenderRatio('native', 2)).toBe(2);
  });
});
