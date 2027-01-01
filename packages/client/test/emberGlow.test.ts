import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import '@babylonjs/core/Shaders/default.fragment';
import '@babylonjs/core/ShadersWGSL/default.fragment';
import { EmberPlugin, emberFar, emberSheet } from '../src/game/emberGlow.ts';
import { emberHeat, emberTexels } from '../src/game/fireSpread.ts';
import { splatShape } from '../src/game/splatShapes.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** The shader's sum (EmberPlugin), at a texel's middle. */
function shader(px: ArrayLike<number>, j: number, u: number, v: number, o: { age: number; spread: number; from: { u: number; v: number }; mix: number; dying: number }): number {
  const [r, g, b, a] = [0, 1, 2, 3].map((k) => px[j + k]! / 255) as [number, number, number, number];
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  const late = o.spread * Math.min(1, Math.hypot(u - o.from.u, v - o.from.v) / emberFar(o.from)) * (0.85 + 0.15 * b);
  const lit = clamp((o.age - late) * 4);
  let hot = (r * (1 - o.mix) + g * o.mix) * lit * lit * (3 - 2 * lit);
  if (o.dying > 0) hot *= clamp((a - o.dying) / 0.18);
  return hot;
}

describe('the ember glow worked out by the card', () => {
  it('is the painted one at every texel, as it catches, burns and goes out', () => {
    const size = 48;
    let worst = 0;
    let lit = 0;
    for (const variant of [0, 1, 2]) {
      const shape = splatShape('pool', variant);
      const heat = emberHeat(shape, size, 100 + variant);
      const thick = (i: number) => shape.thick[Math.min(shape.size - 1, Math.floor(((Math.floor(i / size) + 0.5) / size) * shape.size)) * shape.size + Math.min(shape.size - 1, Math.floor((((i % size) + 0.5) / size) * shape.size))]!;
      const sheet = emberSheet(heat, thick, size);
      const out = new Uint8Array(size * size * 4);
      for (const age of [0, 0.1, 0.25, 0.4, 0.7, 3])
        for (const dying of [0, 0.05, 0.3, 0.6, 0.95, 1])
          for (const mix of [0, 0.4, 1]) {
            const o = { age, spread: 0.5, from: { u: 0.2, v: 0.7 }, mix, dying };
            emberTexels(heat, thick, size, o, out);
            for (let j = 0; j < out.length; j += 4) {
              const i = j / 4;
              const now = shader(sheet, j, ((i % size) + 0.5) / size, (Math.floor(i / size) + 0.5) / size, o) * 255;
              worst = Math.max(worst, Math.abs(now - out[j]!));
              if (out[j]! > 40) lit++;
            }
          }
    }
    expect(lit).toBeGreaterThan(5000);
    // (Of 255: the picture's own numbers are bytes, a spot's moment of going out one in 46.)
    expect(worst).toBeLessThan(7);
  });

  it("finds Babylon's line it takes the place of, in both languages", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const plugin = new EmberPlugin(new StandardMaterial('m', new Scene(engine)));
    for (const [language, code] of [[ShaderLanguage.GLSL, ShaderStore.ShadersStore['defaultPixelShader']], [ShaderLanguage.WGSL, ShaderStore.ShadersStoreWGSL['defaultPixelShader']]] as const) {
      const [at] = Object.keys(plugin.getCustomCode('fragment', language)!);
      expect(at!.startsWith('!')).toBe(true);
      expect(code!.match(new RegExp(at!.slice(1), 'g')), String(language)).toHaveLength(1);
    }
  });
});
