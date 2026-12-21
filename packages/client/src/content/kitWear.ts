import type { Scene } from '@babylonjs/core/scene';
import type { Nullable } from '@babylonjs/core/types';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { versioned } from '../assetUrl.ts';

/**
 * The kit's shared weathering material (tools/content/kit/weathering.mjs; docs/CONTENT_PIPELINE.md, "The kit's
 * weathering"): rust spots, halos, runs and grime drawn from one tiling picture (public/kit/weathering.webp: red the
 * rust field, green the streak field) where a model's masks say (its first texture coordinates: x rust, y streaks).
 *
 * The picture is projected in world space along the axis each face looks most, so every copy of a model shows its own
 * patch; a second sample, `macro` times larger, varies the rust mask over metres (and the grime with it) and shifts the
 * fine sample, which hides the repeat. A point is rusted where its mask, so varied, is above the rust field; how far
 * above is how deep (an orange-brown halo, a brown middle, a dark core), and rust is rough. Where the picture's texels
 * grow smaller than a pixel (far off) the spots give way to what they average to: the paint tinted toward rust as far
 * as the mask says, so nothing shimmers or tiles. Streaks stain the paint where the streak mask is above the streak
 * field. A level with no masks (the far levels, baked in the rust's colours) takes only the grime. GLSL and WGSL.
 * Static: no flashing (CLAUDE.md, "Accessibility").
 */
export interface WearExtras {
  /** The picture, under public/. */
  map: string;
  /** Metres per repeat. */
  tile: number;
  /** The macro sample's scale against the fine one. */
  macro: number;
}

// The rust's colours (sRGB; tools/content/kit/weathering.mjs RUST): halo, middle, core; the streaks' stain.
const RUST = { halo: [0x9a, 0x5a, 0x2e], mid: [0x6b, 0x3a, 0x20], core: [0x3a, 0x22, 0x16], streak: [0x7a, 0x4a, 0x2a] };
const v3 = (c: number[], wgsl: boolean) => `${wgsl ? 'vec3f' : 'vec3'}(${c.map((x) => (x / 255).toFixed(4)).join(', ')})`;
/** The picture's width in texels (tools/content/kit/weathering.mjs SIZE). */
const TEXELS = 384;

const textures = new WeakMap<Scene, Map<string, Texture>>();
function wearTexture(scene: Scene, file: string): Texture {
  let byFile = textures.get(scene);
  if (!byFile) textures.set(scene, (byFile = new Map()));
  let tex = byFile.get(file);
  if (!tex) {
    tex = new Texture(versioned(`${import.meta.env.BASE_URL}${file}`), scene, false, false);
    // Data, not colour.
    tex.gammaSpace = false;
    tex.anisotropicFilteringLevel = 8;
    byFile.set(file, tex);
  }
  return tex;
}

// One sum for both languages: `T(uv)` samples the picture, `P`/`N` are the world position and normal, `W` the masks.
function fragment(wgsl: boolean): string {
  const f = wgsl ? 'f32' : 'float';
  const v2 = wgsl ? 'vec2f' : 'vec2';
  const v4 = wgsl ? 'vec4f' : 'vec4';
  const vec3t = wgsl ? 'vec3f' : 'vec3';
  const T = (uv: string) => (wgsl ? `textureSample(kitWearSampler, kitWearSamplerSampler, ${uv})` : `texture2D(kitWearSampler, ${uv})`);
  const par = wgsl ? 'uniforms.kitWearParams' : 'kitWearParams';
  const P = wgsl ? 'fragmentInputs.vPositionW' : 'vPositionW';
  const N = wgsl ? 'fragmentInputs.vNormalW' : 'vNormalW';
  const W = wgsl ? 'fragmentInputs.vKitWear' : 'vKitWear';
  const lin = wgsl ? 'toLinearSpaceVec3' : 'toLinearSpace';
  const decl = (name: string, type: string, value: string) => (wgsl ? `let ${name}: ${type} = ${value};` : `${type} ${name} = ${value};`);
  const sel = (a: string, b: string, cond: string) => (wgsl ? `select(${b}, ${a}, ${cond})` : `(${cond} ? ${a} : ${b})`);
  return `
${wgsl ? 'var' : 'float'} kwRough${wgsl ? ': f32' : ''} = ${wgsl ? 'uniforms.vReflectivityColor.y' : 'vReflectivityColor.y'};
{
  ${decl('kwA', vec3t, `abs(normalize(${N}))`)}
  ${decl('kwP', v2, `${sel(`${P}.xz`, sel(`${P}.zy`, `${P}.xy`, 'kwA.x > kwA.z'), 'kwA.y > max(kwA.x, kwA.z)')} * ${par}.x`)}
  ${decl('kwM', v4, T(`kwP * ${par}.y + ${v2}(0.37, 0.61)`))}
  ${decl('kwWarp', f, `(${T(`kwP * ${par}.y + ${v2}(0.13, 0.71)`)}.r - 0.5) * 0.12`)}
  ${decl('kwT', v4, T(`kwP + ${v2}(kwWarp, -kwWarp)`))}
  ${decl('kwTone', f, `${T(`kwP * 0.5 + ${v2}(0.71, 0.29)`)}.r`)}
  // Texels a pixel: past about one, the spots give way to their average.
  ${decl('kwPix', f, `length(fwidth(kwP)) * ${par}.z`)}
  ${decl('kwFar', f, 'smoothstep(0.7, 2.5, kwPix)')}
  ${decl('kwMask', f, `${W}.x * (0.45 + 1.1 * kwM.r)`)}
  ${decl('kwE', f, 'max(0.02, kwPix * 0.03)')}
  ${decl('kwRust', f, `mix(smoothstep(kwT.r - kwE, kwT.r + kwE, kwMask), clamp(kwMask, 0.0, 1.0), kwFar)`)}
  ${decl('kwDeep', f, `mix(clamp((kwMask - kwT.r) * 6.0, 0.0, 1.0), 0.45, kwFar)`)}
  ${decl('kwCol', vec3t, `${lin}(mix(mix(${v3(RUST.halo, wgsl)}, ${v3(RUST.mid, wgsl)}, clamp(kwDeep * 2.0, 0.0, 1.0)), ${v3(RUST.core, wgsl)}, clamp(kwDeep * 2.0 - 1.0, 0.0, 1.0)) * (0.8 + 0.4 * kwTone))`)}
  // Paint stained just round a spot (it lifts and browns before it goes), then the runs.
  ${decl('kwRing', f, `(1.0 - smoothstep(0.0, 0.14, kwT.r - kwMask)) * (1.0 - kwFar) * step(0.001, ${W}.x)`)}
  // (Streaks unwarped: straight down.)
  ${decl('kwG', f, `${T('kwP')}.g`)}
  ${decl('kwS', f, `sqrt(${W}.y) * mix(smoothstep(kwG - 0.03, kwG + 0.03, ${W}.y * 0.6), ${W}.y * 0.6, kwFar)`)}
  ${decl('kwStain', vec3t, `${lin}(${v3(RUST.streak, wgsl)}) * (0.75 + 0.5 * kwTone)`)}
  // Soft grime over everything, darker where the rust gathers.
  surfaceAlbedo = surfaceAlbedo * (1.15 - 0.34 * kwM.r);
  surfaceAlbedo = mix(surfaceAlbedo, kwStain, clamp(kwS * 0.9 + kwRing * 0.3, 0.0, 1.0));
  surfaceAlbedo = mix(surfaceAlbedo, kwCol, kwRust);
  kwRough = mix(kwRough, 0.95, kwRust * 0.9);
}
`;
}

class KitWearPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    private readonly map: Texture,
    /** [1 / tile (per metre), macro scale]. */
    private readonly params: [number, number],
  ) {
    super(material, 'KitWear', 160, { KITWEAR: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'KitWearPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override isReadyForSubMesh(): boolean {
    return this.map.isReady();
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['KITWEAR'] = true;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('kitWearSampler');
  }

  override getActiveTextures(activeTextures: BaseTexture[]): void {
    activeTextures.push(this.map);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.map;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: 'kitWearParams', size: 4, type: 'vec4' }], fragment: '#ifdef KITWEAR\nuniform vec4 kitWearParams;\n#endif\n' };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('kitWearParams', this.params[0], this.params[1], TEXELS, 0);
    ubo.setTexture('kitWearSampler', this.map);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === 'vertex') {
      // The masks ride the first texture coordinates (present on the levels that have them: UV1).
      return wgsl
        ? {
            CUSTOM_VERTEX_DEFINITIONS: '#ifdef KITWEAR\nvarying vKitWear: vec2f;\n#endif\n',
            CUSTOM_VERTEX_MAIN_END: '#ifdef KITWEAR\n#ifdef UV1\nvertexOutputs.vKitWear = vertexInputs.uv;\n#else\nvertexOutputs.vKitWear = vec2f(0.0);\n#endif\n#endif\n',
          }
        : {
            CUSTOM_VERTEX_DEFINITIONS: '#ifdef KITWEAR\nvarying vec2 vKitWear;\n#endif\n',
            CUSTOM_VERTEX_MAIN_END: '#ifdef KITWEAR\n#ifdef UV1\nvKitWear = uv;\n#else\nvKitWear = vec2(0.0);\n#endif\n#endif\n',
          };
    }
    if (wgsl) {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: '#ifdef KITWEAR\nvarying vKitWear: vec2f;\nvar kitWearSamplerSampler: sampler;\nvar kitWearSampler: texture_2d<f32>;\n#endif\n',
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `#ifdef KITWEAR\n${fragment(true)}#endif\n`,
        '!reflectivityBlock\\(\\s*uniforms\\.vReflectivityColor': 'reflectivityBlock(vec4f(uniforms.vReflectivityColor.x, kwRough, uniforms.vReflectivityColor.z, uniforms.vReflectivityColor.w)',
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: '#ifdef KITWEAR\nvarying vec2 vKitWear;\nuniform sampler2D kitWearSampler;\n#endif\n',
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `#ifdef KITWEAR\n${fragment(false)}#endif\n`,
      '!reflectivityBlock\\(\\s*vReflectivityColor': 'reflectivityBlock(vec4(vReflectivityColor.x, kwRough, vReflectivityColor.zw)',
    };
  }
}

RegisterClass('BABYLON.KitWearPlugin', KitWearPlugin);

/** Give a kit material its weathering (once; the picture shared by every material in the scene). */
export function applyKitWear(mat: Material, scene: Scene, wear: WearExtras): void {
  if (mat.pluginManager?.getPlugin('KitWear')) return;
  new KitWearPlugin(mat, wearTexture(scene, wear.map), [1 / wear.tile, wear.macro]);
}
