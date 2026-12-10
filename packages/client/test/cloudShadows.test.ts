import { describe, expect, it } from 'vitest';
import { cloudSunCode } from '../src/game/cloudShadows.ts';

/** The light index each read in the code is guarded by, and the light it reads. */
function reads(code: string): { guard: number; light: number }[] {
  const out: { guard: number; light: number }[] = [];
  let guard = -1;
  for (const line of code.split('\n')) {
    const g = /^#(?:el)?if CLOUDSUN == (\d+) && defined\(LIGHT(\d+)\)$/.exec(line);
    if (g) {
      expect(g[1]).toBe(g[2]);
      guard = Number(g[2]);
      continue;
    }
    if (line === '#endif') guard = -1;
    const r = /(?:light(\d+)\.vLightData|vLightData(\d+))/.exec(line);
    if (r) out.push({ guard, light: Number(r[1] ?? r[2]) });
  }
  return out;
}

describe('cloud shadows: the sun direction in the shader (cloudShadows.ts cloudSunCode)', () => {
  it('without uniform buffers (Chrome on macOS and Android) reads the plain uniforms, never a light block', () => {
    const code = cloudSunCode(false, false);
    // `light1` is undeclared there: the ground's shader failed to compile and the ground drew as sky (2026-12-10).
    expect(code).not.toMatch(/light\d+\./);
    expect(code).toMatch(/cloudToSun = -vLightData1\.xyz;/);
  });

  it('with uniform buffers reads the light blocks', () => {
    expect(cloudSunCode(false, true)).toMatch(/cloudToSun = -light1\.vLightData\.xyz;/);
    expect(cloudSunCode(true, true)).toMatch(/cloudToSun = -light1\.vLightData\.xyz;/);
  });

  it('declares the direction whatever the lights, and reads a light only where its define says it is there', () => {
    // (A failed compile's fallbacks drop LIGHTn while CLOUDSUN stays: the read must go with it.)
    for (const [wgsl, ubo] of [
      [false, false],
      [false, true],
      [true, true],
    ] as const) {
      const code = cloudSunCode(wgsl, ubo);
      expect(code.split('\n')[0]).toMatch(/cloudToSun/);
      const r = reads(code);
      expect(r.length).toBeGreaterThan(1);
      for (const { guard, light } of r) expect(guard).toBe(light);
    }
  });
});
