import { describe, expect, it } from 'vitest';
import { lightsFragmentFunctions } from '@babylonjs/core/Shaders/ShadersInclude/lightsFragmentFunctions';
import { RELIEF_CODE, RELIEF_MOST, reliefForgotten } from '../src/levelMerge.ts';

/** Babylon's own way with a plugin's `!` pieces (materialPluginManager: every match, `$1` filled in). */
function patched(code: string): { code: string; hits: number[] } {
  const hits: number[] = [];
  for (const [key, to] of Object.entries(RELIEF_CODE)) {
    let n = 0;
    code = code.replace(new RegExp(key.slice(1), 'g'), (...m) => (n++, to.replace('$1', String(m[1]))));
    hits.push(n);
  }
  return { code, hits };
}

describe('relief under lamps', () => {
  const { code, hits } = patched(lightsFragmentFunctions.shader);

  it("finds each of its places in Babylon's light sums once", () => {
    expect(hits).toEqual([1, 1, 1]);
    expect(code.indexOf('float lampNdl(')).toBeLessThan(code.indexOf('lightingInfo computeLighting('));
  });

  it("leaves the sun's light as it is", () => {
    expect(code).toContain('float ndl=lightData.w==0. ? lampNdl(vNormal,lightVectorW) : max(0.,dot(vNormal,lightVectorW));');
  });

  it('keeps all of it near and straight on, and drops it at a slant under a flat lamp', () => {
    expect(reliefForgotten(0.18, 0.05)).toBe(0); // A metre off, whatever the lamp.
    expect(reliefForgotten(1, 0.6)).toBeLessThan(0.05); // Three metres, a ceiling lamp over the wall.
    expect(reliefForgotten(2, 1)).toBeLessThan(0.2); // Six metres, the lamp straight before the wall.
    expect(reliefForgotten(3, 0.3)).toBe(RELIEF_MOST); // A corridor's ceiling beside its lamp.
    expect(reliefForgotten(1.4, 0.3)).toBeGreaterThan(0.2);
  });
});
