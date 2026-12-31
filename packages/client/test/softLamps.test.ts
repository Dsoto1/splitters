import { describe, expect, it } from 'vitest';
import { defaultPixelShader } from '@babylonjs/core/Shaders/default.fragment';
import { lightFragment } from '@babylonjs/core/Shaders/ShadersInclude/lightFragment';
import { LAMP_CODE, LAMP_KNEE, softLamp } from '../src/levelMerge.ts';

describe('lamps near a wall', () => {
  it("finds each of its places in Babylon's text", () => {
    const text = defaultPixelShader.shader + lightFragment.shader;
    const hits = Object.keys(LAMP_CODE).map((k) => [...text.matchAll(new RegExp(k.slice(1), 'g'))].length);
    // (The clustered call stands there twice: for PBR materials, never built for the level, and for ours.)
    expect(hits).toEqual([2, 1, 1]);
  });

  it('leaves dim lamps alone, never passes the room left, and keeps growing', () => {
    expect(softLamp(0.3, 0.8)).toBe(0.3);
    expect(softLamp(LAMP_KNEE * 0.8, 0.8)).toBeCloseTo(0.6);
    let last = 0;
    for (let lamp = 0.05; lamp < 2; lamp += 0.05) {
      const now = softLamp(lamp, 0.8);
      expect(now).toBeGreaterThan(last);
      expect(now).toBeLessThan(0.8);
      last = now;
    }
  });

  it('adds next to nothing where the day alone fills the light', () => {
    expect(softLamp(3, 0)).toBeLessThanOrEqual(1e-3);
  });
});
