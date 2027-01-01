import { describe, expect, it } from 'vitest';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ssao2PixelShader } from '@babylonjs/core/Shaders/ssao2.fragment';
import { ThinSSAO2BlurPostProcess } from '@babylonjs/core/PostProcesses/thinSSAO2BlurPostProcess';
import { ThinSSAO2CombinePostProcess } from '@babylonjs/core/PostProcesses/thinSSAO2CombinePostProcess';
import { HALF_COMBINE_SHADER, halfShader, registerShading } from '../src/game/halfShading.ts';
import { COMBINE_SHADER } from '../src/game/shadingVeil.ts';

/** High's corner shading denoised at half size: our text in the engine's passes (a new engine version may change its own). */

describe('corner shading at half size', () => {
  const ours = halfShader(ssao2PixelShader.shader)!;

  it("finds every place it changes in the engine's text", () => {
    expect(ours).not.toBeNull();
    // Worked out for one pixel of the picture, not for a mix of four, and its depth goes along.
    expect(ours).not.toContain('textureLod(depthSampler,vUV');
    expect(ours).not.toContain('textureLod(normalSampler,vUV');
    expect(ours).toContain('gl_FragColor=vec4(result,ttPack(depth))');
    // (Its samples still go by the smoothed depth round it, as before.)
    expect(ours).toContain('textureLod(depthSampler,offset.xy,0.0)');
  });

  it('denoises with one read a step, fifteen a pass', () => {
    const blur = ours.slice(ours.indexOf('#ifdef BLUR\n'));
    // Its own, two each side for the slope, and those further out: 1 + 4 + 2 x 5.
    expect(blur.match(/texelFetch\(/g)).toHaveLength(2);
    expect(blur.match(/=ttAt\(-?[12]\)/g)).toHaveLength(4);
    expect(blur.match(/=ttAt\(-?i\)/g)).toHaveLength(2);
    expect(blur).toContain('i=3; i<=7');
    expect(blur).not.toContain('depthSampler');
    expect((blur.match(/#if/g) ?? []).length).toBe((blur.match(/#endif/g) ?? []).length);
    expect((ours.match(/#if/g) ?? []).length).toBe((ours.match(/#endif/g) ?? []).length);
  });

  it("leaves a text it doesn't know alone", () => {
    expect(halfShader(ssao2PixelShader.shader.replace('float depth=', 'float d='))).toBeNull();
    expect(halfShader('void main() {}')).toBeNull();
  });

  it('stands in the engine’s place before the pipeline is made, and gives it back when off', () => {
    expect(registerShading(true)).toBe(0.5);
    expect(ShaderStore.ShadersStore[ThinSSAO2BlurPostProcess.FragmentUrl + 'PixelShader']).toBe(ours);
    expect(ShaderStore.ShadersStore[ThinSSAO2CombinePostProcess.FragmentUrl + 'PixelShader']).toBe(HALF_COMBINE_SHADER);
    expect(registerShading(true)).toBe(0.5);
    expect(ThinSSAO2CombinePostProcess.Samplers).toEqual(['originalColor', 'depthSampler']);
    expect(registerShading(false)).toBe(1);
    expect(ShaderStore.ShadersStore.ssao2PixelShader).toBe(ssao2PixelShader.shader);
    expect(ShaderStore.ShadersStore.ssaoCombinePixelShader).toBe(COMBINE_SHADER);
  });

  it('keeps smoke free of shading as the full-size one does (the picture’s alpha)', () => {
    expect(HALF_COMBINE_SHADER).toContain('mix(1.0, shading, clamp(scene.a, 0.0, 1.0))');
  });
});

/** The depth packed in three bytes, as the graphics card stores them. */
describe('the depth beside the shading', () => {
  const fract = (x: number) => x - Math.floor(x);
  const stored = (x: number) => Math.round(Math.min(1, Math.max(0, x)) * 255) / 255;
  const pack = (z: number) => {
    const v = Math.min(0.999999, Math.max(0, z / 128));
    const p = [fract(v), fract(v * 255), fract(v * 65025)] as const;
    return [p[0] - p[1] / 255, p[1] - p[2] / 255, p[2]].map(stored);
  };
  const depth = (s: number[]) => (s[0]! + s[1]! / 255 + s[2]! / 65025) * 128;
  it('is right to a hundredth of a millimetre up to 128 m', () => {
    for (let z = 0; z < 127.9; z += 0.0137) expect(Math.abs(depth(pack(z)) - z)).toBeLessThan(1e-5);
    expect(depth(pack(5000))).toBeGreaterThan(127.9);
  });
});

/** What a denoising pass gives one pixel of a row: the shader's own functions, run here. */
describe('the surface a pixel is denoised along', () => {
  const blur = halfShader(ssao2PixelShader.shader)!;
  const far = blur.lastIndexOf('float ttFar(');
  const text = blur.slice(far, blur.indexOf('ivec2 along;')).replaceAll('TT_RANGE', '128');
  type Fns = { ttFar: (n: number) => number; ttSlope: (...n: number[]) => number; ttWeight: (...n: number[]) => number };
  const js = text.replace(/float (\w+)\(([^)]*)\) \{/g, (_, name: string, args: string) => `function ${name}(${args.replace(/float /g, '')}) {`).replace(/float (\w+)=/g, 'let $1=');
  const { ttFar, ttSlope, ttWeight } = new Function('abs', 'min', 'clamp', `${js}; return { ttFar, ttSlope, ttWeight };`)(Math.abs, Math.min, (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))) as Fns;
  /** The share of a pixel's shading that comes from each step -7..7, by the row's depths. */
  const shares = (row: number[], at: number): number[] => {
    const z = (i: number) => ttFar(row[at + i]!);
    const slope = ttSlope(1 / z(-2), 1 / z(-1), 1 / z(0), 1 / z(1), 1 / z(2), z(0));
    const w = Array.from({ length: 15 }, (_, k) => ttWeight(z(0), 1 / z(0) + slope * (k - 7), z(k - 7)));
    const all = w.reduce((a, b) => a + b, 0);
    return w.map((v) => v / all);
  };
  const row = (f: (i: number) => number) => Array.from({ length: 41 }, (_, i) => f(i));
  /** A wall seen at a slant from 4 m to 12 m: 1/depth runs straight. */
  const slant = (i: number) => 1 / (1 / 4 + (i * (1 / 12 - 1 / 4)) / 40);

  it('a wall at a slant is taken in all along, as one straight on is', () => {
    for (const f of [slant, () => 5]) for (const s of shares(row(f), 20)) expect(s).toBeCloseTo(1 / 15, 3);
  });

  it('no wall before or behind an edge is taken in, at a slant or straight on', () => {
    for (const near of [2, 1]) for (const wall of [slant, () => 5]) {
      // The near thing covers steps up to 20: its last pixel, and the wall's first.
      const r = row((i) => (i <= 20 ? near : wall(i)));
      expect(shares(r, 20).slice(8).reduce((a, b) => a + b)).toBeLessThan(0.02);
      expect(shares(r, 21).slice(0, 7).reduce((a, b) => a + b)).toBeLessThan(0.02);
      expect(shares(r, 21)[8]).toBeGreaterThan(0.1);
    }
  });

  it('a rail one or two pixels wide keeps its own shading, whatever stands behind it', () => {
    for (const wide of [1, 2]) for (const wall of [slant, () => 5, () => 127.99]) for (const before of [0.1, 0.5, 2]) {
      const r = row((i) => (i >= 20 && i < 20 + wide ? wall(20) - before : wall(i)));
      const own = shares(r, 20).slice(7, 7 + wide).reduce((a, b) => a + b);
      expect(own).toBeGreaterThan(before < 0.2 ? 0.6 : 0.85);
    }
  });

  it('a gap of sky between leaves keeps its own, and a leaf before the sky too (the sky has no depth: 0)', () => {
    for (const wide of [1, 2, 3]) {
      const gap = row((i) => (i >= 20 && i < 20 + wide ? 0 : 40 + (i % 3) * 0.2));
      const leaf = row((i) => (i >= 20 && i < 20 + wide ? 40 : 0));
      for (const r of [gap, leaf]) expect(shares(r, 20).slice(7, 7 + wide).reduce((a, b) => a + b)).toBeGreaterThan(0.99);
    }
  });

  it('the last step takes the sky as far as it is packed: a leaf before it is not as near to it as the sky itself', () => {
    expect(HALF_COMBINE_SHADER).toContain('float z = ttFar(abs(texelFetch(depthSampler, p, 0).r));');
    expect(HALF_COMBINE_SHADER).toContain('abs(z - ttFar(ttDepth(s)))');
    expect([ttFar(0), ttFar(60), ttFar(9000)]).toEqual([128, 60, 128]);
  });
});
