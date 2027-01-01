import type { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Nullable } from '@babylonjs/core/types';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Material } from '@babylonjs/core/Materials/material';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { versioned } from '../assetUrl.ts';
import { ENV_TEXTURES } from '../content/environment.generated.ts';
import { loadGraphicsQuality } from '../game/graphicsSettings.ts';
import { reduceFlashing } from '../game/reduceFlashing.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { cloudReady } from '../game/cloudShadows.ts';
import { BEND, BEND_TIERS, grassBendFor, type BendTier, type GrassBend } from './grassBend.ts';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';

/**
 * The environment's materials (docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §9.3): one per kind of surface for the whole
 * scene, drawn with the shared pictures (bark, rock, the leaves atlas, tools/content/env/textures.mjs) times each
 * vertex's colour, which carries the species and season. Leaves are alpha-tested, never blended. Wind is a vertex
 * shader plugin (GLSL and WGSL) reading each vertex's sway and flutter weights (the `envWind` attribute, from the
 * GLB's second uv set) and each copy's position for its phase; it moves only what is drawn, never a collider.
 */

/** Graphics tier settings the environment reads (game/graphicsSettings.ts quality). */
export interface EnvTier {
  /** Level of detail distances are multiplied by this. */
  lodScale: number;
  /** 0 = still, 1 = full sway and leaf flutter. */
  wind: number;
  /** Normal maps on bark and rock. */
  normals: boolean;
  /** The bend field round the camera (grassBend.ts): its size, and whether players and wheels tread (Low: blasts only). */
  bend: BendTier;
}

export const ENV_TIERS: Record<string, EnvTier> = {
  low: { lodScale: 0.6, wind: 0, normals: false, bend: BEND_TIERS.low! },
  medium: { lodScale: 0.8, wind: 0.6, normals: true, bend: BEND_TIERS.medium! },
  high: { lodScale: 1, wind: 1, normals: true, bend: BEND_TIERS.high! },
};

/** Rock tri-planar: the picture repeats every 2.6 m, its tone sample every 13.8 m; normal map strength. */
const ENV_ROCK_SCALE: [number, number, number] = [1 / 2.6, 1 / 13.8, 1.4];
/**
 * A big rock's picture is drawn larger, or its spots show as a pattern (2.6 m on a rock of 10): from `from` metres tall
 * growing to `grow` times the size at `to`. A rock's height is its kind's (`height` for the boulders and outcrops,
 * `tall` for the spires; rockMaterial) times its copy's scale.
 */
export const ENV_ROCK_BIG = { from: 4, to: 8, grow: 2, height: 1.9, tall: 7.9 } as const;
/** The rock material of a kind that is tall at its own size. */
export const ENV_ROCK_TALL = 'env.rock|tall';

/** The material a part is drawn with: its GLB's own, but the tall kinds of rock have theirs (ENV_ROCK_BIG). */
export function rockMaterial(name: string, positions: ArrayLike<number> | null | undefined): string {
  if (name !== 'env.rock' || !positions) return name;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 1; i < positions.length; i += 3) {
    lo = Math.min(lo, positions[i]!);
    hi = Math.max(hi, positions[i]!);
  }
  return hi - lo > ENV_ROCK_BIG.from ? ENV_ROCK_TALL : name;
}
/** The rock picture is a detail layer round mid grey: this brings its linear mean (about 0.22) back to about 1, so the vertex colour sets the tone. */
const ROCK_GAIN = 3.1;

/**
 * How much of the sun's and the sky's light our plants take (bark, leaves, grass and the far stand-ins). They are
 * physical materials (PBR), and the engine divides the light on those by pi; walls and ground are plain ones and take it
 * whole, up to their own colour. So plants had about a third of the light of the lawn they stood on. Twice as much brings
 * them level with it, by day and by night, on every graphics setting; more, and they outshine it. (Not `environmentIntensity`:
 * that is the sky's reflection alone, and Low has none.) docs/LOOK.md, "The light on trees".
 */
export const PLANT_LIGHT = 2;

/**
 * Grass's share of the light, by how much of it its lawn takes: the sky's (`sky`) and the sun's (`sun`) at the sun's height
 * (`up`, 0 on the horizon to 1). Whole (PLANT_LIGHT) by day; less as it fades, because the picture's dark end takes more off
 * a dark lawn than off lighter blades: tufts stood pale on a near black lawn at dusk and night (docs/LOOK.md, "Grass at dusk").
 */
export function grassLight(sky: number, sun: number, up: number): number {
  const lawn = sky + sun * Math.max(0, up);
  return Math.min(PLANT_LIGHT, Math.max(0.8, 0.8 + 2.6 * (lawn - 0.59)));
}

/** A trampled plant leans over by up to this much (radians) about its base. */
const TREAD_LEAN = 1.15;

/** The sun as the back-light sees it (EnvMaterials keeps it): toward the sun, its colour times its intensity, the glow's gain and cap. */
interface EnvSun {
  dir: [number, number, number];
  color: [number, number, number];
  gain: number;
  cap: number;
}
/**
 * Light through leaves: how strong the glow is (times the sun's colour and intensity, looking straight at the sun) and
 * the most it adds to a pixel (linear, before tone mapping); `calm` with Reduce flashing on. Eased over EASE s when
 * the setting changes, so it never steps.
 */
export const BACK_LIGHT = { gain: 1.1, cap: 0.5, calm: { gain: 0.7, cap: 0.32 }, ease: 1 } as const;

/** The back-light's gain and cap now, eased toward the setting's (dt s since the last). Exported for tests. */
export function easeBackLight(now: { gain: number; cap: number }, calm: boolean, dt: number): { gain: number; cap: number } {
  const want = calm ? BACK_LIGHT.calm : BACK_LIGHT;
  // A straight ramp: the whole way between the two settings in BACK_LIGHT.ease s.
  const step = (from: number, to: number, span: number) => from + Math.sign(to - from) * Math.min(Math.abs(to - from), (span * dt) / BACK_LIGHT.ease);
  return { gain: step(now.gain, want.gain, BACK_LIGHT.gain - BACK_LIGHT.calm.gain), cap: step(now.cap, want.cap, BACK_LIGHT.cap - BACK_LIGHT.calm.cap) };
}

/** The vertex attribute carrying wind weights (x: sway, 0 at the ground to 1 at branch tips; y: leaf flutter). */
export const ENV_WIND_KIND = 'envWind';

/** The instance value naming a copy's look, and (with 1, 2, 3 after it) the vertex attributes of the looks past the first (EnvLooksPlugin). */
export const ENV_LOOK_KIND = 'envLook';

class EnvWindPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    // A copy Babylon makes (material.clone, e.g. MapMaker's see-through ghost) comes without the shared wind: it stands still.
    private readonly params: { time: number; strength: number } = { time: 0, strength: 0 },
    /** The scene's bend field (grassBend.ts: players, bots, wheels and blasts); none on a copy Babylon makes. */
    private readonly bend: GrassBend | null = null,
  ) {
    super(material, 'EnvWind', 200, { ENVWIND: false, ENVBEND: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvWindPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVWIND'] = true;
    defines['ENVBEND'] = !!this.bend;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(ENV_WIND_KIND);
  }

  override getSamplers(samplers: string[]): void {
    if (this.bend) samplers.push('envBendSampler');
  }

  override getActiveTextures(activeTextures: BaseTexture[]): void {
    if (this.bend) activeTextures.push(this.bend.texture);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.bend?.texture;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string } {
    return {
      ubo: [
        { name: 'envWindParams', size: 4, type: 'vec4' },
        { name: 'envBendParams', size: 4, type: 'vec4' },
      ],
      vertex: '#ifdef ENVWIND\nuniform vec4 envWindParams;\nuniform vec4 envBendParams;\n#endif\n',
    };
  }

  override bindForSubMesh(ubo: UniformBuffer, _scene: Scene, _engine: AbstractEngine, _subMesh: SubMesh): void {
    ubo.updateFloat4('envWindParams', this.params.time, this.params.strength, 0, 0);
    const b = this.bend;
    if (b) {
      ubo.updateFloat4('envBendParams', b.params[0], b.params[1], b.params[2], b.params[3]);
      ubo.setTexture('envBendSampler', b.texture);
    } else ubo.updateFloat4('envBendParams', 0, 0, 1, 0);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    if (shaderType !== 'vertex') return null;
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        CUSTOM_VERTEX_DEFINITIONS: 'attribute envWind: vec2f;\n#ifdef ENVBEND\nvar envBendSamplerSampler: sampler;\nvar envBendSampler: texture_2d<f32>;\n#endif\n',
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  let envW = vertexInputs.envWind;
  let envP = uniforms.envWindParams;
  let envBase = finalWorld[3].xyz;
  let envPh = dot(envBase.xz, vec2f(0.13, 0.17));
  let envS = (sin(envP.x * 1.1 + envPh) * 0.6 + sin(envP.x * 2.3 + envPh * 1.7) * 0.25) * envP.y * envW.x;
  worldPos = vec4f(worldPos.xyz + vec3f(0.94, 0.0, 0.33) * envS * 0.35 + vec3f(0.0, -abs(envS) * 0.05, 0.0)
    + envW.y * envP.y * 0.035 * vec3f(sin(envP.x * 7.0 + worldPos.y * 3.0 + envPh), sin(envP.x * 6.0 + worldPos.x * 2.0), cos(envP.x * 7.5 + worldPos.z * 3.0)), worldPos.w);
#ifdef ENVBEND
  // Bends (grassBend.ts): trampled low plants lean over about their base; a blast pushes everything that sways.
  let envG = uniforms.envBendParams;
  let envU = (envBase.xz - envG.xy) * envG.z;
  if (envG.w > 0.0 && all(envU > vec2f(0.0)) && all(envU < vec2f(1.0))) {
    let envT = (textureSampleLevel(envBendSampler, envBendSamplerSampler, envU, 0.0) * 255.0 - 128.0) / 127.0;
    let envO = worldPos.xyz - envBase;
    let envA = length(envT.xy);
    if (envA > 0.004) {
      let envDir = envT.xy / envA;
      let envTh = envA * ${TREAD_LEAN.toFixed(2)} * smoothstep(0.0, 0.3, envW.x) * (1.0 - smoothstep(1.2, 2.4, envO.y));
      let envPar = dot(envO.xz, envDir);
      let envC = cos(envTh);
      let envSn = sin(envTh);
      let envNy = envO.y * envC - envPar * envSn;
      let envNp = envPar * envC + envO.y * envSn;
      worldPos = vec4f(worldPos.x + envDir.x * (envNp - envPar), envBase.y + envNy, worldPos.z + envDir.y * (envNp - envPar), worldPos.w);
    }
    worldPos = vec4f(worldPos.xyz + vec3f(envT.z, -0.3 * length(envT.zw), envT.w) * (${BEND.blastMax.toFixed(2)} * envW.x), worldPos.w);
  }
#endif
}
`,
      };
    }
    return {
      CUSTOM_VERTEX_DEFINITIONS: 'attribute vec2 envWind;\n#ifdef ENVBEND\nuniform sampler2D envBendSampler;\n#endif\n',
      CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  vec3 envBase = finalWorld[3].xyz;
  float envPh = dot(envBase.xz, vec2(0.13, 0.17));
  float envS = (sin(envWindParams.x * 1.1 + envPh) * 0.6 + sin(envWindParams.x * 2.3 + envPh * 1.7) * 0.25) * envWindParams.y * envWind.x;
  worldPos.xyz += vec3(0.94, 0.0, 0.33) * envS * 0.35 + vec3(0.0, -abs(envS) * 0.05, 0.0);
  worldPos.xyz += envWind.y * envWindParams.y * 0.035 * vec3(sin(envWindParams.x * 7.0 + worldPos.y * 3.0 + envPh), sin(envWindParams.x * 6.0 + worldPos.x * 2.0), cos(envWindParams.x * 7.5 + worldPos.z * 3.0));
#ifdef ENVBEND
  // Bends (grassBend.ts): trampled low plants lean over about their base, away from what pressed them; a blast
  // (EnvMaterials.blast) pushes everything that sways away from it as its front rolls past. Both spring back.
  vec2 envU = (envBase.xz - envBendParams.xy) * envBendParams.z;
  if (envBendParams.w > 0.0 && envU.x > 0.0 && envU.y > 0.0 && envU.x < 1.0 && envU.y < 1.0) {
    vec4 envT = (texture2D(envBendSampler, envU) * 255.0 - 128.0) / 127.0;
    vec3 envO = worldPos.xyz - envBase;
    float envA = length(envT.xy);
    if (envA > 0.004) {
      vec2 envDir = envT.xy / envA;
      // Only what is low and sways (grass, flowers, ferns, a bush's lower leaves): not a trunk, not a canopy.
      float envTh = envA * ${TREAD_LEAN.toFixed(2)} * smoothstep(0.0, 0.3, envWind.x) * (1.0 - smoothstep(1.2, 2.4, envO.y));
      float envPar = dot(envO.xz, envDir);
      float envC = cos(envTh);
      float envSn = sin(envTh);
      float envNp = envPar * envC + envO.y * envSn;
      worldPos.y = envBase.y + envO.y * envC - envPar * envSn;
      worldPos.xz += envDir * (envNp - envPar);
    }
    worldPos.xyz += vec3(envT.z, -0.3 * length(envT.zw), envT.w) * (${BEND.blastMax.toFixed(2)} * envWind.x);
  }
#endif
}
`,
    };
  }
}

/** The instance value of a ground plant drawn with a fade (foliage.ts): its rank in its chunk, its range (m), the share kept near and at the range. */
export const ENV_FADE_KIND = 'envFade';
/**
 * Plants fading at their range (docs/LOOK.md, "Grass that fades"): the share of a chunk's plants kept at a distance
 * (FULL_NEAR of the range: all of the tier's density; then fewer, to the tier's far share at the range; none past it),
 * and how wide (in rank) a plant's dissolve is. foliage.ts draws the first ones of each chunk by the same rule.
 */
export const FADE = { fullNear: 0.35, edge: 0.85, band: 0.08 } as const;

/**
 * The share of plants kept `dist` m away (see FADE), for a range, density and far share: the density near, less toward
 * the range, and over the range's last 15 % down to minus FADE.band (so at the range every plant has dissolved).
 * Exported for foliage.ts and tests.
 */
export function fadeKeep(dist: number, range: number, density: number, far: number): number {
  const r = dist / range;
  const t = Math.max(0, Math.min(1, (r - FADE.fullNear) / (1 - FADE.fullNear)));
  const e = Math.max(0, Math.min(1, (r - FADE.edge) / (1 - FADE.edge)));
  const s = e * e * (3 - 2 * e);
  return density * (1 - t * (1 - far)) * (1 - s) - FADE.band * s;
}

/**
 * How visible a plant of `rank` is where `keep` of its chunk are kept: 1 while its rank is under the share kept,
 * dissolving as the share falls past it (over FADE.band), 0 below that. A plant ranked at or past the tier's density is
 * never drawn (the setting's thinning, as before), so no plant near you is ever half dissolved.
 */
export function fadeVisible(rank: number, keep: number, density: number): number {
  if (rank >= density) return 0;
  return Math.max(0, Math.min(1, (keep - rank) / FADE.band + 1));
}

/**
 * Ground plants fading out at the edge of their range one by one (docs/LOOK.md, "Grass that fades"), instead of whole
 * 32 m chunks thinning in steps: each copy carries its rank in its chunk (`envFade`, from foliage.ts); once the share
 * kept at its distance (fadeKeep) falls past its rank it shrinks toward its base and dissolves in a fixed screen-space
 * dither (no noise that changes from frame to frame, so it doesn't sparkle), then is gone (collapsed: no pixels). GLSL
 * and WGSL.
 */
class EnvFadePlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'EnvFade', 190, { ENVFADE: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvFadePlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVFADE'] = true;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(ENV_FADE_KIND);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    const n = (x: number) => x.toFixed(3);
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === 'vertex') {
      if (wgsl) {
        return {
          CUSTOM_VERTEX_DEFINITIONS: `attribute ${ENV_FADE_KIND}: vec4f;\nvarying vEnvFade: f32;\n`,
          CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  let envQ = vertexInputs.${ENV_FADE_KIND};
  let envFb = finalWorld[3].xyz;
  let envFr = length(envFb.xz - scene.vEyePosition.xz) / max(envQ.y, 0.001);
  let envFt = clamp((envFr - ${n(FADE.fullNear)}) / ${n(1 - FADE.fullNear)}, 0.0, 1.0);
  let envFs = smoothstep(${n(FADE.edge)}, 1.0, envFr);
  let envKeep = envQ.z * (1.0 - envFt * (1.0 - envQ.w)) * (1.0 - envFs) - ${n(FADE.band)} * envFs;
  let envVis = select(0.0, clamp((envKeep - envQ.x) / ${n(FADE.band)} + 1.0, 0.0, 1.0), envQ.x < envQ.z);
  vertexOutputs.vEnvFade = envVis;
  worldPos = vec4f(envFb + (worldPos.xyz - envFb) * select(0.0, 0.4 + 0.6 * envVis, envVis > 0.001), worldPos.w);
}
`,
        };
      }
      return {
        CUSTOM_VERTEX_DEFINITIONS: `attribute vec4 ${ENV_FADE_KIND};\nvarying float vEnvFade;\n`,
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  // How far into its range this plant stands, the share of its chunk kept there (fadeKeep; foliage.ts draws the same),
  // and so how visible this one is by its rank (fadeVisible): shrunk toward its base and dithered as it goes,
  // collapsed once gone.
  vec3 envFb = finalWorld[3].xyz;
  float envFr = length(envFb.xz - vEyePosition.xz) / max(${ENV_FADE_KIND}.y, 0.001);
  float envFt = clamp((envFr - ${n(FADE.fullNear)}) / ${n(1 - FADE.fullNear)}, 0.0, 1.0);
  float envFs = smoothstep(${n(FADE.edge)}, 1.0, envFr);
  float envKeep = ${ENV_FADE_KIND}.z * (1.0 - envFt * (1.0 - ${ENV_FADE_KIND}.w)) * (1.0 - envFs) - ${n(FADE.band)} * envFs;
  vEnvFade = ${ENV_FADE_KIND}.x < ${ENV_FADE_KIND}.z ? clamp((envKeep - ${ENV_FADE_KIND}.x) / ${n(FADE.band)} + 1.0, 0.0, 1.0) : 0.0;
  worldPos.xyz = envFb + (worldPos.xyz - envFb) * (vEnvFade > 0.001 ? 0.4 + 0.6 * vEnvFade : 0.0);
}
`,
      };
    }
    if (shaderType !== 'fragment') return null;
    // Interleaved gradient noise on the pixel's place on screen: fixed per pixel, so a plant at rest doesn't sparkle.
    if (wgsl) {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: 'varying vEnvFade: f32;\n',
        CUSTOM_FRAGMENT_MAIN_BEGIN: `
if (fragmentInputs.vEnvFade < 0.999) {
  let envN = fract(52.9829189 * fract(dot(fragmentInputs.position.xy, vec2f(0.06711056, 0.00583715))));
  if (fragmentInputs.vEnvFade <= envN) { discard; }
}
`,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: 'varying float vEnvFade;\n',
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
if (vEnvFade < 0.999) {
  float envN = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vEnvFade <= envN) discard;
}
`,
    };
  }
}

RegisterClass('BABYLON.EnvFadePlugin', EnvFadePlugin);

/**
 * Light through leaves (docs/LOOK.md, "Light through leaves"): leaves, grass and the far stand-ins glow softly when
 * the sun is behind them, as thin leaves let light through. The glow is the leaf's own colour (warmed toward yellow
 * green) times the sun's: a broad part when the sun is on the far side of the leaf as seen from above (weaker the
 * higher the sun, and none right under the eye), and a tight part looking straight toward the sun; only where the sun
 * reaches (its shadow: a leaf in shade doesn't glow). It reads only the leaf's resting place (before
 * the wind moves it), the eye and the sun, never the leaf's normal, so fluttering leaves don't flicker it: a steady,
 * capped glow (Reduce flashing: weaker and capped lower, eased when switched). GLSL and WGSL.
 */
class EnvBackLightPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    // A copy Babylon makes (material.clone) comes without the shared sun: it doesn't glow.
    private readonly sun: EnvSun = { dir: [0, 1, 0], color: [0, 0, 0], gain: 0, cap: 0 },
  ) {
    super(material, 'EnvBackLight', 220, { ENVBACKLIGHT: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvBackLightPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVBACKLIGHT'] = true;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return {
      ubo: [
        { name: 'envSunDir', size: 4, type: 'vec4' },
        { name: 'envSunColor', size: 4, type: 'vec4' },
      ],
      fragment: '#ifdef ENVBACKLIGHT\nuniform vec4 envSunDir;\nuniform vec4 envSunColor;\n#endif\n',
    };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const s = this.sun;
    ubo.updateFloat4('envSunDir', s.dir[0], s.dir[1], s.dir[2], s.gain);
    ubo.updateFloat4('envSunColor', s.color[0], s.color[1], s.color[2], s.cap);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    if (shaderType !== 'fragment') return null;
    // The sun's own shadow: the darkest of the lights' shadows (lamps cast none), next to Babylon's average of them.
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        '!var aggShadow: f32=0\\.;': 'var envSunShadow: f32=1.0;var aggShadow: f32=0.;',
        '!aggShadow\\+=shadow;': 'envSunShadow=min(envSunShadow,shadow);aggShadow+=shadow;',
        CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef ENVBACKLIGHT
{
  let envD = fragmentInputs.vPositionW - scene.vEyePosition.xyz;
  let envS = uniforms.envSunDir.xyz;
  let envB = clamp(dot(normalize(envD), envS), 0.0, 1.0);
  let envB2 = envB * envB;
  let envH = length(envD.xz);
  let envA = clamp(dot(envD.xz / max(envH, 0.0001), envS.xz / max(length(envS.xz), 0.0001)), 0.0, 1.0) * (1.0 - 0.6 * max(envS.y, 0.0)) * smoothstep(0.5, 2.5, envH);
  let envT = 0.45 * envA * envA + 0.55 * envB2 * envB2 * envB2;
  let envG = surfaceAlbedo.rgb * vec3f(1.0, 1.1, 0.7) * uniforms.envSunColor.rgb * (uniforms.envSunDir.w * envT * envSunShadow);
  finalDiffuse = finalDiffuse + min(envG, vec3f(uniforms.envSunColor.w));
}
#endif
`,
      };
    }
    return {
      '!float aggShadow=0\\.;': 'float envSunShadow=1.0;float aggShadow=0.;',
      '!aggShadow\\+=shadow;': 'envSunShadow=min(envSunShadow,shadow);aggShadow+=shadow;',
      CUSTOM_FRAGMENT_BEFORE_FINALCOLORCOMPOSITION: `
#ifdef ENVBACKLIGHT
{
  vec3 envD = vPositionW - vEyePosition.xyz;
  vec3 envS = envSunDir.xyz;
  float envB = clamp(dot(normalize(envD), envS), 0.0, 1.0);
  float envB2 = envB * envB;
  float envH = length(envD.xz);
  float envA = clamp(dot(envD.xz / max(envH, 0.0001), envS.xz / max(length(envS.xz), 0.0001)), 0.0, 1.0) * (1.0 - 0.6 * max(envS.y, 0.0)) * smoothstep(0.5, 2.5, envH);
  float envT = 0.45 * envA * envA + 0.55 * envB2 * envB2 * envB2;
  vec3 envG = surfaceAlbedo.rgb * vec3(1.0, 1.1, 0.7) * envSunColor.rgb * (envSunDir.w * envT * envSunShadow);
  finalDiffuse += min(envG, vec3(envSunColor.w));
}
#endif
`,
    };
  }
}

RegisterClass('BABYLON.EnvBackLightPlugin', EnvBackLightPlugin);

// Cloning a material re-creates its plugins by class name (Tools.Instantiate): without this, cloning a species'
// material (MapMaker's ghost of a tree in hand) threw "reading 'EnvWindPlugin'".
RegisterClass('BABYLON.EnvWindPlugin', EnvWindPlugin);

/**
 * Shared looks (environment/envLooks.ts): a mesh drawing several looks of one species carries each look's vertex
 * colours past the first as `envLook1`… and each copy its look as `envLook` (0 = the mesh's own colours); this picks
 * that copy's colours in the vertex shader. Only the looks materials (`EnvMaterials.get(name, own, looks)`) have it,
 * so every mesh drawn with them has the attributes. GLSL and WGSL.
 */
class EnvLooksPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    /** How many looks past the first the meshes carry (1–3). */
    private readonly extra: number = 1,
  ) {
    super(material, 'EnvLooks', 210, { ENVLOOKS: 0 });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvLooksPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVLOOKS'] = this.extra;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push(ENV_LOOK_KIND);
    for (let i = 1; i <= this.extra; i++) attributes.push(`${ENV_LOOK_KIND}${i}`);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    if (shaderType !== 'vertex') return null;
    const n = this.extra;
    const ids = Array.from({ length: n }, (_, i) => i + 1);
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        CUSTOM_VERTEX_DEFINITIONS: `attribute ${ENV_LOOK_KIND}: f32;\n${ids.map((i) => `attribute ${ENV_LOOK_KIND}${i}: vec4f;\n`).join('')}`,
        CUSTOM_VERTEX_MAIN_END: `
#ifdef VERTEXCOLOR
{
  var envLc = vertexInputs.color;
${ids.map((i) => `  if (vertexInputs.${ENV_LOOK_KIND} > ${i - 0.5}) { envLc = vertexInputs.${ENV_LOOK_KIND}${i}; }\n`).join('')}
#ifdef VERTEXALPHA
  vertexOutputs.vColor = envLc;
#else
  vertexOutputs.vColor = vec4f(envLc.rgb, vertexOutputs.vColor.a);
#endif
}
#endif
`,
      };
    }
    return {
      CUSTOM_VERTEX_DEFINITIONS: `attribute float ${ENV_LOOK_KIND};\n${ids.map((i) => `attribute vec4 ${ENV_LOOK_KIND}${i};\n`).join('')}`,
      CUSTOM_VERTEX_MAIN_END: `
#ifdef VERTEXCOLOR
{
  vec4 envLc = color;
${ids.map((i) => `  if (${ENV_LOOK_KIND} > ${i - 0.5}) envLc = ${ENV_LOOK_KIND}${i};\n`).join('')}
#ifdef VERTEXALPHA
  vColor = envLc;
#else
  vColor.rgb = envLc.rgb;
#endif
}
#endif
`,
    };
  }
}

RegisterClass('BABYLON.EnvLooksPlugin', EnvLooksPlugin);

/**
 * Rock drawn tri-planar in world space (medium and high): the rock picture (albedo, roughness in its alpha) and its
 * normal map are sampled along the three world axes and blended by the surface's direction, so there are no uv seams
 * or stretched faces, and no two boulders (or cliff panels) show the same patch of picture. A second, 5.3 times larger
 * sample of the same picture varies the tone over metres and a third over tens of metres (warm and cool patches),
 * which breaks up the repeat; the vertex colour (strata, wear, moss, cavities from the generator) multiplies on top.
 * Normals: the three tangent-space samples whiteout-blended onto the surface normal. Roughness: the picture's, made
 * rougher where the vertex colour is mossy (green over red). GLSL and WGSL.
 */
class EnvRockPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    private readonly albedo: Texture,
    private readonly normal: Texture,
    /** [world scale (1/m), macro scale, normal strength]. */
    private readonly params: [number, number, number],
    /** The kind's height at scale 1 (ENV_ROCK_BIG). */
    private readonly height: number,
  ) {
    super(material, 'EnvRock', 150, { ENVROCK: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvRockPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override isReadyForSubMesh(): boolean {
    return this.albedo.isReady() && this.normal.isReady();
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVROCK'] = true;
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('envRockAlbedoSampler', 'envRockNormalSampler');
  }

  override getActiveTextures(activeTextures: BaseTexture[]): void {
    activeTextures.push(this.albedo, this.normal);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.albedo || texture === this.normal;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; fragment: string } {
    return { ubo: [{ name: 'envRockParams', size: 4, type: 'vec4' }], fragment: '#ifdef ENVROCK\nuniform vec4 envRockParams;\n#endif\n' };
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    ubo.updateFloat4('envRockParams', this.params[0], this.params[1], this.params[2], this.height);
    ubo.setTexture('envRockAlbedoSampler', this.albedo);
    ubo.setTexture('envRockNormalSampler', this.normal);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === 'vertex') {
      // The copy's scale, for its size (ENV_ROCK_BIG).
      return wgsl
        ? { CUSTOM_VERTEX_DEFINITIONS: 'varying vEnvRockScale: f32;\n', CUSTOM_VERTEX_UPDATE_WORLDPOS: '\nvertexOutputs.vEnvRockScale = length(finalWorld[1].xyz);\n' }
        : { CUSTOM_VERTEX_DEFINITIONS: 'varying float vEnvRockScale;\n', CUSTOM_VERTEX_UPDATE_WORLDPOS: '\nvEnvRockScale = length(finalWorld[1].xyz);\n' };
    }
    if (shaderType !== 'fragment') return null;
    const big = `${(ENV_ROCK_BIG.grow - 1).toFixed(3)} * smoothstep(${ENV_ROCK_BIG.from.toFixed(3)}, ${ENV_ROCK_BIG.to.toFixed(3)}`;
    if (wgsl) {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: `
varying vEnvRockScale: f32;
var envRockAlbedoSamplerSampler: sampler;
var envRockAlbedoSampler: texture_2d<f32>;
var envRockNormalSamplerSampler: sampler;
var envRockNormalSampler: texture_2d<f32>;
`,
        CUSTOM_FRAGMENT_UPDATE_ALPHA: `
var envRough: f32 = uniforms.vReflectivityColor.y;
{
  let envPar = uniforms.envRockParams;
  let envN = normalize(fragmentInputs.vNormalW);
  var envW = pow(abs(envN), vec3f(4.0));
  envW = envW / (envW.x + envW.y + envW.z);
  let envP = fragmentInputs.vPositionW * envPar.x / (1.0 + ${big}, envPar.w * fragmentInputs.vEnvRockScale));
  let envCx = textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envP.zy);
  let envCy = textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envP.xz);
  let envCz = textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envP.xy);
  let envC = envCx * envW.x + envCy * envW.y + envCz * envW.z;
  let envQ = fragmentInputs.vPositionW * envPar.y;
  let envM = textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envQ.zy + vec2f(0.37, 0.11)).g * envW.x
    + textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envQ.xz + vec2f(0.61, 0.29)).g * envW.y
    + textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, envQ.xy + vec2f(0.13, 0.71)).g * envW.z;
  let envF = textureSample(envRockAlbedoSampler, envRockAlbedoSamplerSampler, fragmentInputs.vPositionW.xz * 0.023 + vec2f(0.5, 0.5)).g;
  let envWarm = mix(vec3f(0.93, 0.95, 1.0), vec3f(1.06, 1.0, 0.92), smoothstep(0.35, 0.65, envF));
  surfaceAlbedo = surfaceAlbedo * toLinearSpaceVec3(envC.rgb) * ${ROCK_GAIN.toFixed(2)} * (0.78 + 0.42 * envM) * envWarm;
  envRough = envC.a;
#ifdef VERTEXCOLOR
  envRough = mix(envRough, 0.97, clamp((fragmentInputs.vColor.g - fragmentInputs.vColor.r) * 9.0, 0.0, 1.0));
#endif
  let envS = sign(envN);
  var envTx = textureSample(envRockNormalSampler, envRockNormalSamplerSampler, envP.zy).xyz * 2.0 - 1.0;
  var envTy = textureSample(envRockNormalSampler, envRockNormalSamplerSampler, envP.xz).xyz * 2.0 - 1.0;
  var envTz = textureSample(envRockNormalSampler, envRockNormalSamplerSampler, envP.xy).xyz * 2.0 - 1.0;
  envTx = vec3f(envTx.xy * envPar.z * vec2f(envS.x, 1.0) + envN.zy, abs(envTx.z) * envN.x);
  envTy = vec3f(envTy.xy * envPar.z * vec2f(envS.y, 1.0) + envN.xz, abs(envTy.z) * envN.y);
  envTz = vec3f(envTz.xy * envPar.z * vec2f(-envS.z, 1.0) + envN.xy, abs(envTz.z) * envN.z);
  normalW = normalize(envTx.zyx * envW.x + envTy.xzy * envW.y + envTz.xyz * envW.z);
}
`,
        '!reflectivityBlock\\(\\s*uniforms\\.vReflectivityColor': 'reflectivityBlock(vec4f(uniforms.vReflectivityColor.x, envRough, uniforms.vReflectivityColor.z, uniforms.vReflectivityColor.w)',
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `
varying float vEnvRockScale;
#ifdef ENVROCK
uniform sampler2D envRockAlbedoSampler;
uniform sampler2D envRockNormalSampler;
#endif
`,
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
float envRough = vReflectivityColor.y;
#ifdef ENVROCK
{
  vec3 envN = normalize(vNormalW);
  vec3 envW = pow(abs(envN), vec3(4.0));
  envW /= envW.x + envW.y + envW.z;
  vec3 envP = vPositionW * envRockParams.x / (1.0 + ${big}, envRockParams.w * vEnvRockScale));
  vec4 envC = texture2D(envRockAlbedoSampler, envP.zy) * envW.x + texture2D(envRockAlbedoSampler, envP.xz) * envW.y + texture2D(envRockAlbedoSampler, envP.xy) * envW.z;
  vec3 envQ = vPositionW * envRockParams.y;
  float envM = texture2D(envRockAlbedoSampler, envQ.zy + vec2(0.37, 0.11)).g * envW.x + texture2D(envRockAlbedoSampler, envQ.xz + vec2(0.61, 0.29)).g * envW.y + texture2D(envRockAlbedoSampler, envQ.xy + vec2(0.13, 0.71)).g * envW.z;
  float envF = texture2D(envRockAlbedoSampler, vPositionW.xz * 0.023 + vec2(0.5)).g;
  vec3 envWarm = mix(vec3(0.93, 0.95, 1.0), vec3(1.06, 1.0, 0.92), smoothstep(0.35, 0.65, envF));
  surfaceAlbedo *= toLinearSpace(envC.rgb) * ${ROCK_GAIN.toFixed(2)} * (0.78 + 0.42 * envM) * envWarm;
  envRough = envC.a;
#ifdef VERTEXCOLOR
  envRough = mix(envRough, 0.97, clamp((vColor.g - vColor.r) * 9.0, 0.0, 1.0));
#endif
  vec3 envS = sign(envN);
  vec3 envTx = texture2D(envRockNormalSampler, envP.zy).xyz * 2.0 - 1.0;
  vec3 envTy = texture2D(envRockNormalSampler, envP.xz).xyz * 2.0 - 1.0;
  vec3 envTz = texture2D(envRockNormalSampler, envP.xy).xyz * 2.0 - 1.0;
  envTx = vec3(envTx.xy * envRockParams.z * vec2(envS.x, 1.0) + envN.zy, abs(envTx.z) * envN.x);
  envTy = vec3(envTy.xy * envRockParams.z * vec2(envS.y, 1.0) + envN.xz, abs(envTy.z) * envN.y);
  envTz = vec3(envTz.xy * envRockParams.z * vec2(-envS.z, 1.0) + envN.xy, abs(envTz.z) * envN.z);
  normalW = normalize(envTx.zyx * envW.x + envTy.xzy * envW.y + envTz.xyz * envW.z);
}
#endif
`,
      '!reflectivityBlock\\(\\s*vReflectivityColor': 'reflectivityBlock(vec4(vReflectivityColor.x, envRough, vReflectivityColor.zw)',
    };
  }
}

/**
 * How thick the haze (the scene's fog density) may be for a plant to take it as the land does: wholly up to `full` (a
 * map's own haze, mist and weather together stay under it), not at all from `none` (inside smoke, under water), eased
 * between, so stepping into smoke doesn't step the picture.
 */
export const LAND_HAZE = { full: 0.022, none: 0.06 } as const;

/** Put in the place of the engine's power of the haze's share: a comment, as the engine leaves a line alone that is replaced by nothing. */
const SHARE_KEPT = '// (the share of the haze as it is)';

/**
 * Far trees in their hill's haze (docs/LOOK.md). Babylon mixes the haze into land and walls (its plain material) as
 * display values, and into every model (its physical material) in linear light with the share put to the power 2.2
 * first: a dark tree 300 m off took on 36 % of the haze's colour where its hill took on 5 %. Here trees, bushes, rocks
 * and grass take it as the land does, mixed as square roots (all but display values, a power fewer than before). People,
 * vehicles and every other model keep the engine's own, and so does everything inside smoke and under water, where
 * nobody may be seen further. It replaces the engine's two lines (landHaze.test.ts fails if an update moves them). GLSL
 * and WGSL.
 */
class EnvLandHazePlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'EnvLandHaze', 230, { ENVLANDHAZE: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvLandHazePlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVLANDHAZE'] = true;
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    if (shaderType !== 'fragment') return null;
    // (The engine's own mixing, with its power, is only worked out where the haze is thicker than any map's.)
    const [full, none] = [LAND_HAZE.full.toFixed(3), LAND_HAZE.none.toFixed(3)];
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        '!fog=toLinearSpace\\(fog\\);': SHARE_KEPT,
        '!finalColor= *vec4f\\(mix\\(uniforms\\.vFogColor,finalColor\\.rgb,fog\\),finalColor\\.a\\);': `
var envHaze: vec3f = mix(sqrt(uniforms.vFogColor), sqrt(max(finalColor.rgb, vec3f(0.0))), fog);
envHaze *= envHaze;
if (uniforms.vFogInfos.w > ${full}) { envHaze = mix(envHaze, mix(uniforms.vFogColor, finalColor.rgb, toLinearSpace(fog)), smoothstep(${full}, ${none}, uniforms.vFogInfos.w)); }
finalColor = vec4f(envHaze,finalColor.a);
`,
      };
    }
    return {
      '!fog=toLinearSpace\\(fog\\);': SHARE_KEPT,
      '!finalColor\\.rgb=mix\\(vFogColor,finalColor\\.rgb,fog\\);': `
vec3 envHaze = mix(sqrt(vFogColor), sqrt(max(finalColor.rgb, vec3(0.0))), fog);
envHaze *= envHaze;
if (vFogInfos.w > ${full}) { envHaze = mix(envHaze, mix(vFogColor, finalColor.rgb, toLinearSpace(fog)), smoothstep(${full}, ${none}, vFogInfos.w)); }
finalColor.rgb = envHaze;
`,
    };
  }
}

RegisterClass('BABYLON.EnvLandHazePlugin', EnvLandHazePlugin);

const perScene = new WeakMap<Scene, EnvMaterials>();

/** The scene's environment materials (made on first use, at the chosen graphics tier). */
export function envMaterialsFor(scene: Scene, quality: string): EnvMaterials {
  let m = perScene.get(scene);
  if (!m) perScene.set(scene, (m = new EnvMaterials(scene, ENV_TIERS[quality] ?? ENV_TIERS.medium!)));
  return m;
}

/**
 * An environment model loaded as an ordinary prop (ModelLibrary): its placeholder materials (env.bark, env.leaf,
 * env.rock, env.grass, env.impostor.*) swapped for the scene's environment materials, and its wind weights (the
 * second uv set) named for the wind plugin.
 */
export function applyEnvMaterials(container: AssetContainer, scene: Scene): void {
  const mats = envMaterialsFor(scene, loadGraphicsQuality());
  for (const mesh of container.meshes) {
    const own = mesh.material;
    if (!own?.name.startsWith('env.')) continue;
    mesh.material = mats.get(rockMaterial(own.name, mesh.getVerticesData(VertexBuffer.PositionKind)), (own as { albedoTexture?: BaseTexture | null }).albedoTexture ?? null);
    const uv2 = mesh.getVerticesData(VertexBuffer.UV2Kind);
    if (uv2 && mesh instanceof Mesh) mesh.setVerticesData(ENV_WIND_KIND, Float32Array.from(uv2), false, 2);
  }
}

/** The environment's shared materials for one scene. */
export class EnvMaterials {
  private readonly wind = { time: 0, strength: 1 };
  /** The scene's bend field (grassBend.ts), shared by every environment material of the scene. */
  readonly bend: GrassBend;
  /** The sun for the back-light (light through leaves), read from the scene's `sun` each frame. */
  private readonly sun: EnvSun = { dir: [0, 1, 0], color: [0, 0, 0], gain: reduceFlashing() ? BACK_LIGHT.calm.gain : BACK_LIGHT.gain, cap: reduceFlashing() ? BACK_LIGHT.calm.cap : BACK_LIGHT.cap };
  private readonly cache = new Map<string, PBRMaterial>();
  private readonly textures = new Map<string, Texture>();
  private wireframe = false;
  /** Lets go of the scene: the wind's tick and the handle on the scene's end. */
  private readonly letGo: () => void;

  constructor(
    private readonly scene: Scene,
    private tier: EnvTier,
  ) {
    this.wind.strength = tier.wind;
    this.bend = grassBendFor(scene, tier.bend);
    // (`?perfoff=grassbend`: players and wheels don't tread, as before; blasts still bend.)
    if (!perfOn('grassbend')) this.bend.treads = false;
    const tick = scene.onBeforeRenderObservable.add(() => {
      const dt = Math.min(0.1, scene.getEngine().getDeltaTime() / 1000);
      this.wind.time += dt;
      this.readSun(dt);
    });
    const end = scene.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(tick));
    this.letGo = () => {
      scene.onBeforeRenderObservable.remove(tick);
      scene.onDisposeObservable.remove(end);
    };
  }

  /**
   * A blast at (x, z): plants within `reach` m bend away from it as its front rolls out (BEND.blastFront m/s), up to
   * `strength` m at their tips, and spring back. Through the scene's bend field (grassBend.ts), so it reaches the
   * ground's grass as well as the map's plants, and several blasts add up; nothing on the CPU per plant.
   */
  blast(x: number, z: number, reach: number, strength: number): void {
    this.bend.blast(x, z, reach, strength);
  }

  /** The grass's materials: their share of the light goes with the hour (grassLight). */
  private readonly grasses: PBRMaterial[] = [];

  /** The scene's sun (a directional light named `sun`: the match's, MapMaker's, the envlab's) for the back-light. */
  private readSun(dt: number): void {
    const s = this.sun;
    Object.assign(s, easeBackLight(s, reduceFlashing(), dt));
    const light = this.scene.getLightByName('sun') as DirectionalLight | null;
    if (!light?.isEnabled() || !light.direction) {
      s.color[0] = s.color[1] = s.color[2] = 0;
      return;
    }
    const d = light.direction;
    const n = Math.hypot(d.x, d.y, d.z) || 1;
    s.dir[0] = -d.x / n;
    s.dir[1] = -d.y / n;
    s.dir[2] = -d.z / n;
    s.color[0] = light.diffuse.r * light.intensity;
    s.color[1] = light.diffuse.g * light.intensity;
    s.color[2] = light.diffuse.b * light.intensity;
    // (`hemi`: the scene's sky light, by the name the match's, MapMaker's and the envlab's have. In steps of half a percent: a new
    // value has the engine look the material over.)
    const sky = this.scene.getLightByName('hemi');
    if (!sky || !perfOn('plantlight')) return;
    const share = Math.round(grassLight(sky.intensity, light.intensity, s.dir[1]) * 100) / 100;
    for (const m of this.grasses) if (m.directIntensity !== share) m.specularIntensity = 1 / (m.directIntensity = share);
  }

  /** Wind strength, 0–1 (the tier's by default; the envlab's toggle sets it). */
  setWind(strength: number): void {
    this.wind.strength = strength;
  }

  setWireframe(on: boolean): void {
    this.wireframe = on;
    for (const m of this.cache.values()) m.wireframe = on;
  }

  private texture(url: string, normal = false): Texture {
    let t = this.textures.get(url);
    if (!t) {
      t = new Texture(versioned(`${import.meta.env.BASE_URL}${url}`), this.scene, false, false);
      if (normal) t.gammaSpace = false;
      this.textures.set(url, t);
    }
    return t;
  }

  /**
   * The material for a GLB material name: env.bark, env.leaf, env.rock, env.grass, or env.impostor.* (whose
   * picture is the GLB's own, passed as `own`). `looks` > 0: its twin for meshes carrying that many more looks.
   * `fade`: its twin for the ground's plants (foliage.ts), each copy fading out at its range (EnvFadePlugin; the
   * meshes carry `envFade`).
   */
  get(name: string, own?: BaseTexture | null, looks = 0, fade = false): PBRMaterial {
    // (Low draws no picture by place, so nothing to size: its tall rocks share the one rock material.)
    if (name === ENV_ROCK_TALL && !this.tier.normals) name = 'env.rock';
    const key = `${looks > 0 ? `${name}|looks${looks}` : name}${fade ? '|fade' : ''}`;
    let m = this.cache.get(key);
    if (m) return m;
    m = new PBRMaterial(`${looks > 0 ? `env_${name}_looks${looks}` : `env_${name}`}${fade ? '_fade' : ''}`, this.scene);
    m.metallic = 0;
    m.roughness = 0.9;
    m.albedoColor = Color3.White();
    m.environmentIntensity = 0.6;
    m.maxSimultaneousLights = 4;
    m.wireframe = this.wireframe;
    const leafy = name === 'env.leaf' || name.startsWith('env.impostor');
    if (name === 'env.bark') {
      m.albedoTexture = this.texture(ENV_TEXTURES.bark);
      if (this.tier.normals) m.bumpTexture = this.texture(ENV_TEXTURES.barkNormal, true);
      m.roughness = 0.92;
    } else if (name === 'env.rock' || name === ENV_ROCK_TALL) {
      m.roughness = 0.86;
      // Medium and high: tri-planar in world space (EnvRockPlugin). Low: the model's box-projected uv, no normals.
      if (this.tier.normals) new EnvRockPlugin(m, this.texture(ENV_TEXTURES.rock), this.texture(ENV_TEXTURES.rockNormal, true), ENV_ROCK_SCALE, name === ENV_ROCK_TALL ? ENV_ROCK_BIG.tall : ENV_ROCK_BIG.height);
      else {
        m.albedoTexture = this.texture(ENV_TEXTURES.rock);
        m.albedoColor = new Color3(ROCK_GAIN, ROCK_GAIN, ROCK_GAIN);
      }
    } else if (name === 'env.grass') {
      m.backFaceCulling = false;
      m.roughness = 0.85;
      // Ground cover (thousands of blades, stems and leaves in view): the sun and one more light, as the old lambert plants had.
      m.maxSimultaneousLights = 2;
      this.grasses.push(m);
    } else if (leafy) {
      const tex = name === 'env.leaf' ? this.texture(ENV_TEXTURES.leaves) : (own as Texture | null);
      if (tex) {
        tex.hasAlpha = true;
        // A far tree's card shows its picture once, to its very edges. Repeating (as the model's file says), its top row took
        // in the trunk's foot at the bottom: thin dark strokes in the sky above every far tree.
        if (name !== 'env.leaf') tex.wrapU = tex.wrapV = Texture.CLAMP_ADDRESSMODE;
        m.albedoTexture = tex;
      }
      // Cut-outs: alpha-tested, never blended (no sorting, no blended overdraw).
      m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHATEST;
      m.alphaCutOff = 0.5;
      m.useAlphaFromAlbedoTexture = true;
      m.backFaceCulling = false;
      m.roughness = 0.8;
    }
    if (name !== 'env.rock' && name !== ENV_ROCK_TALL) {
      // As light as what they stand on (`?perfoff=plantlight`: as the engine lights them). Their sheen stays as it was.
      if (perfOn('plantlight')) {
        m.directIntensity = PLANT_LIGHT;
        m.specularIntensity = 1 / PLANT_LIGHT;
      }
      // Everything sways but rock.
      new EnvWindPlugin(m, this.wind, this.bend);
    }
    // Leaves, grass and the far stand-ins let the sun through (`?perfoff=leaflight`: they don't).
    if ((leafy || name === 'env.grass') && perfOn('leaflight')) new EnvBackLightPlugin(m, this.sun);
    // Several looks in one mesh (environment/envLooks.ts): the copy's own colours.
    if (looks > 0) new EnvLooksPlugin(m, looks);
    if (fade) new EnvFadePlugin(m);
    // The haze as the land behind takes it (`?perfoff=landhaze`: as every other model does).
    if (perfOn('landhaze')) new EnvLandHazePlugin(m);
    // (A forest border's trees are made anew with every stroke on the edge: with the clouds' shade in their first picture.)
    cloudReady(m);
    this.cache.set(key, m);
    return m;
  }

  /** (MapMaker's scene never ends, and a border's or a backdrop's plants go with every redraw: nothing may stay on it.) */
  dispose(): void {
    this.letGo();
    for (const m of this.cache.values()) m.dispose();
    for (const t of this.textures.values()) t.dispose();
    this.cache.clear();
    this.grasses.length = 0;
    this.textures.clear();
  }
}
