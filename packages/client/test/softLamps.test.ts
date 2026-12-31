import { describe, expect, it } from 'vitest';
import { defaultPixelShader } from '@babylonjs/core/Shaders/default.fragment';
import { lightFragment } from '@babylonjs/core/Shaders/ShadersInclude/lightFragment';
import { LAMP_CODE, LAMP_KNEE, softLight } from '../src/levelMerge.ts';

describe('lamps near a wall', () => {
  it("finds each of its places in Babylon's text", () => {
    const text = defaultPixelShader.shader + lightFragment.shader;
    const hits = Object.keys(LAMP_CODE).map((k) => [...text.matchAll(new RegExp(k.slice(1), 'g'))].length);
    // (The clustered call stands there twice: for PBR materials, never built for the level, and for ours.)
    expect(hits).toEqual([2, 1, 1]);
  });

  it('leaves dim light alone, never passes full light, and keeps growing', () => {
    expect(softLight(0.3)).toBe(0.3);
    expect(softLight(LAMP_KNEE)).toBe(LAMP_KNEE);
    let last = 0;
    for (let most = 0.05; most < 4; most += 0.05) {
      const now = softLight(most);
      expect(now).toBeGreaterThan(last);
      expect(now).toBeLessThan(1);
      last = now;
    }
  });
});
