import { describe, expect, it } from 'vitest';
import { BACK_LIGHT, easeBackLight } from '../src/environment/envMaterials.ts';

describe('light through leaves (envMaterials EnvBackLightPlugin)', () => {
  it('holds steady once at the setting: the same gain and cap frame after frame', () => {
    let s: { gain: number; cap: number } = { gain: BACK_LIGHT.gain, cap: BACK_LIGHT.cap };
    for (let i = 0; i < 120; i++) {
      const n = easeBackLight(s, false, 1 / 60);
      expect(n.gain).toBeCloseTo(s.gain, 12);
      expect(n.cap).toBeCloseTo(s.cap, 12);
      s = n;
    }
  });

  it('is weaker and capped lower with Reduce flashing on', () => {
    expect(BACK_LIGHT.calm.gain).toBeLessThan(BACK_LIGHT.gain);
    expect(BACK_LIGHT.calm.cap).toBeLessThan(BACK_LIGHT.cap);
    // A capped glow: never more than half the sun's colour added to a pixel.
    expect(BACK_LIGHT.cap).toBeLessThanOrEqual(0.5);
  });

  it('eases between the two when the setting changes, never stepping or overshooting', () => {
    let s: { gain: number; cap: number } = { gain: BACK_LIGHT.gain, cap: BACK_LIGHT.cap };
    let biggest = 0;
    for (let i = 0; i < 120; i++) {
      const n = easeBackLight(s, true, 1 / 60);
      biggest = Math.max(biggest, s.gain - n.gain);
      expect(n.gain).toBeGreaterThanOrEqual(BACK_LIGHT.calm.gain - 1e-9);
      expect(n.gain).toBeLessThanOrEqual(s.gain + 1e-9);
      s = n;
    }
    // A sixtieth of the way at most each frame (eased over BACK_LIGHT.ease s), and there after 2 s.
    expect(biggest).toBeLessThanOrEqual((BACK_LIGHT.gain - BACK_LIGHT.calm.gain) / 60 + 1e-9);
    expect(s.gain).toBeCloseTo(BACK_LIGHT.calm.gain, 2);
    expect(s.cap).toBeCloseTo(BACK_LIGHT.calm.cap, 2);
  });

  it('a long frame (a stall) lands on the setting rather than past it', () => {
    const n = easeBackLight({ gain: BACK_LIGHT.gain, cap: BACK_LIGHT.cap }, true, 5);
    expect(n).toEqual({ gain: BACK_LIGHT.calm.gain, cap: BACK_LIGHT.calm.cap });
  });
});
