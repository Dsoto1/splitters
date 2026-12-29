import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { outAt, type emberHeat } from './fireSpread.ts';

/**
 * A burning patch's ember glow worked out by the card (docs/perf/2026-12-29-effects-left; `?perfoff=embershader`: painted
 * by the processor, as fireSpread.ts emberTexels does). What a patch is made of (its two patterns of cracks, its noise, how
 * thick it lies) is one small picture painted once as it catches; where the front has got to, how far it has gone out and
 * its colour are a few numbers a picture. The formula is emberTexels' own, at every pixel instead of every texel.
 */

/** What changes from picture to picture. */
export interface Embers {
  /** Seconds since it caught, and how long the front takes over the patch. */
  age: number;
  spread: number;
  /** Where it caught (texture space), and the front's longest way from there. */
  from: { u: number; v: number };
  far: number;
  /** 0..1 between its two patterns. */
  mix: number;
  /** 0 burning .. 1 out. */
  dying: number;
  color: readonly [number, number, number];
}

/** The front's longest way over a patch lit at `from` (as emberTexels has it). */
export function emberFar(from: { u: number; v: number }): number {
  const { u, v } = from;
  return Math.max(Math.hypot(u, v), Math.hypot(1 - u, v), Math.hypot(u, 1 - v), Math.hypot(1 - u, 1 - v)) * 0.75;
}

/** A patch's picture (RGBA bytes, rows from the bottom): the two patterns, the noise, and how late in the dying each spot goes out. */
export function emberSheet(heat: ReturnType<typeof emberHeat>, thick: (i: number) => number, size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4);
  const byte = (x: number) => Math.round(Math.max(0, Math.min(1, x)) * 255);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = row * size + col;
      const j = ((size - 1 - row) * size + col) * 4;
      out[j] = byte(heat.a[i]!);
      out[j + 1] = byte(heat.b[i]!);
      out[j + 2] = byte(heat.noise[i]!);
      out[j + 3] = byte(outAt(thick(i), heat.noise[i]!));
    }
  }
  return out;
}

/** Puts it in place of a glow material's emissive texture, which carries the patch's picture. */
export class EmberPlugin extends MaterialPluginBase {
  /** The patch's numbers now (Splats.burn hands them on). */
  embers: Embers | null = null;

  constructor(material: Material) {
    super(material, 'Ember', 190, { EMBER: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EmberPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['EMBER'] = true;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [
        { name: 'emberWhen', size: 4, type: 'vec4' },
        { name: 'emberFrom', size: 4, type: 'vec4' },
        { name: 'emberColor', size: 4, type: 'vec4' },
      ],
      fragment: '#ifdef EMBER\nuniform vec4 emberWhen;\nuniform vec4 emberFrom;\nuniform vec4 emberColor;\n#endif\n',
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const e = this.embers;
    if (!e) {
      ubo.updateFloat4('emberWhen', 0, 0, -1, 0);
      ubo.updateFloat4('emberFrom', 0, 0, 1, 0);
      ubo.updateFloat4('emberColor', 0, 0, 0, 0);
      return;
    }
    ubo.updateFloat4('emberWhen', e.mix, e.spread, e.age, e.dying);
    ubo.updateFloat4('emberFrom', e.from.u, e.from.v, 1 / e.far, 0);
    ubo.updateFloat4('emberColor', e.color[0], e.color[1], e.color[2], 0);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): { [pointName: string]: string } | null {
    if (shaderType !== 'fragment') return null;
    // (catchLevel's rise is 0.25 s, a spot goes out over 0.18 of the dying: fireSpread.ts emberTexels.)
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        '!emissiveColor\\+=TEXRD\\(emissiveSampler,emissiveSamplerSampler,fragmentInputs\\.vEmissiveUV\\+uvOffset\\)\\.rgb\\*uniforms\\.vEmissiveInfos\\.y;': `
{
  let emberAt = fragmentInputs.vEmissiveUV + uvOffset;
  let emberIs = textureSample(emissiveSampler, emissiveSamplerSampler, emberAt);
  let emberLate = uniforms.emberWhen.y * min(1.0, distance(emberAt, uniforms.emberFrom.xy) * uniforms.emberFrom.z) * (0.85 + 0.15 * emberIs.b);
  let emberLit = clamp((uniforms.emberWhen.z - emberLate) * 4.0, 0.0, 1.0);
  var emberHot = mix(emberIs.r, emberIs.g, uniforms.emberWhen.x) * emberLit * emberLit * (3.0 - 2.0 * emberLit);
  if (uniforms.emberWhen.w > 0.0) { emberHot = emberHot * clamp((emberIs.a - uniforms.emberWhen.w) / 0.18, 0.0, 1.0); }
  emissiveColor += emberHot * uniforms.emberColor.rgb * uniforms.vEmissiveInfos.y;
}
`,
      };
    }
    return {
      '!emissiveColor\\+=TEXRD\\(emissiveSampler,vEmissiveUV\\+uvOffset\\)\\.rgb\\*vEmissiveInfos\\.y;': `
{
  vec2 emberAt = vEmissiveUV + uvOffset;
  vec4 emberIs = texture2D(emissiveSampler, emberAt);
  float emberLate = emberWhen.y * min(1.0, distance(emberAt, emberFrom.xy) * emberFrom.z) * (0.85 + 0.15 * emberIs.b);
  float emberLit = clamp((emberWhen.z - emberLate) * 4.0, 0.0, 1.0);
  float emberHot = mix(emberIs.r, emberIs.g, emberWhen.x) * emberLit * emberLit * (3.0 - 2.0 * emberLit);
  if (emberWhen.w > 0.0) emberHot *= clamp((emberIs.a - emberWhen.w) / 0.18, 0.0, 1.0);
  emissiveColor += emberHot * emberColor.rgb * vEmissiveInfos.y;
}
`,
    };
  }
}
RegisterClass('BABYLON.EmberPlugin', EmberPlugin);
