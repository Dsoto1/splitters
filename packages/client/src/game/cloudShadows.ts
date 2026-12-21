import type { Scene } from '@babylonjs/core/scene';
import type { Nullable } from '@babylonjs/core/types';
import { Material } from '@babylonjs/core/Materials/material';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { Light } from '@babylonjs/core/Lights/light';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { MaterialPluginManager } from '@babylonjs/core/Materials/materialPluginManager';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import { CLOUD_SUN_MIN_Y, CLOUD_TILE_M } from '@tiletrigger/shared';
import { perfOn, type PerfSwitch } from './perfSwitches.ts';

/**
 * Cloud shadows on the ground, walls and props (Look pass 1, docs/LOOK.md "Moving clouds and cloud shadows"): every
 * lit Standard and PBR material in a match gets this plugin, which multiplies the sun's light by the shade picture
 * game/cloudLayer.ts redraws each frame (its red), and the sky's (hemispheric) light by its green, a lighter shade so
 * shaded ground keeps most of the sky's light; lamps and the environment light stay. The
 * picture covers one repeat of the clouds (CLOUD_TILE_M) and holds the shade at the ground under each point of the
 * layer as the sun sees it, so a material needs no per-frame values: it looks the shade up at its own point slid
 * along the sun to the ground (the sun's direction comes from the light's own uniform). Frozen materials
 * (game/meshSelection.ts) keep working: the picture's contents change, not their uniforms.
 *
 * The picture is a render target (clamped at its edges, no mip levels): the shader wraps the place itself (fract), and
 * a 9 m texel of soft shade needs no mips.
 *
 * The sun's and the sky's places among a mesh's lights are defines (CLOUDSUN, CLOUDSKY; -1 none), worked out per
 * mesh. No sun, or the plugin off (Low, a clear sky): the defines are off and the shader is as it was.
 */

/** The most light slots a material can have that the shade code covers. */
const MAX_LIGHTS = 16;

interface SceneState {
  sun: Light | null;
  sky: Light | null;
  shade: BaseTexture | null;
  on: boolean;
  added: Observer<Material> | null;
}

const states = new WeakMap<Scene, SceneState>();
const withPlugin = new WeakMap<Material, CloudShadowPlugin>();

function lightSlot(mesh: AbstractMesh, material: Material, light: Light | null): number {
  if (!light) return -1;
  const max = Math.min(MAX_LIGHTS, (material as { maxSimultaneousLights?: number }).maxSimultaneousLights ?? 4);
  const i = mesh.lightSources.indexOf(light);
  return i >= 0 && i < max ? i : -1;
}

/**
 * The direction toward the sun, from the sun light's own uniform. Its name depends on whether the engine uses uniform
 * buffers: `light1.vLightData` in a light's block, `vLightData1` as a plain uniform where Babylon turns them off (Chrome
 * on macOS, Chrome on Android: ThinEngine.ExceptionList; Babylon renames them only in its own includes, not in a
 * plugin's code). Each read is guarded by its light's define, since a failed compile's fallbacks drop lights while
 * CLOUDSUN stays: with the light gone the shade falls straight down (owner, 2026-12-10: `light1` undeclared on a Mac,
 * the ground's shader never compiled and the ground drew as sky). Exported for tests.
 */
export function cloudSunCode(wgsl: boolean, ubo: boolean): string {
  const read = (i: number) => (wgsl || ubo ? `light${i}.vLightData` : `vLightData${i}`);
  const decl = wgsl ? 'var cloudToSun: vec3f = vec3f(0.0, 1.0, 0.0);\n' : 'vec3 cloudToSun = vec3(0.0, 1.0, 0.0);\n';
  return decl + Array.from({ length: MAX_LIGHTS }, (_, i) => `#${i ? 'elif' : 'if'} CLOUDSUN == ${i} && defined(LIGHT${i})\ncloudToSun = -${read(i)}.xyz;\n`).join('') + '#endif\n';
}

const INV_TILE = (1 / CLOUD_TILE_M).toPrecision(8);
/** The slant clamp before 2026-12-10 (`?perfoff=cloudslide`, for measuring against; cloudLayer.ts's picture too). */
export const LEGACY_SUN_MIN_Y = 0.12;
/** The shaders' clamp, read once as the plugin's code is made. */
const minY = (): string => (perfOn('cloudslide' as PerfSwitch) ? CLOUD_SUN_MIN_Y : LEGACY_SUN_MIN_Y).toFixed(3);

class CloudShadowPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'CloudShadow', 300, { CLOUDSHADOW: false, CLOUDSUN: -1, CLOUDSKY: -1 });
    this._enable(true);
  }

  override getClassName(): string {
    return 'CloudShadowPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  private state(): SceneState | undefined {
    return states.get(this._material.getScene());
  }

  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    const s = this.state();
    const on = !!(s?.on && s.shade && sunLit(this._material));
    let slot = on ? lightSlot(mesh, this._material, s!.sun) : -1;
    // Only where the material lights that slot as a sun (its lights' defines are set before a plugin's).
    if (slot >= 0 && !defines[`DIRLIGHT${slot}`]) slot = -1;
    let sky = slot >= 0 ? lightSlot(mesh, this._material, s!.sky) : -1;
    if (sky >= 0 && !defines[`HEMILIGHT${sky}`]) sky = -1;
    defines['CLOUDSHADOW'] = slot >= 0;
    defines['CLOUDSUN'] = slot;
    defines['CLOUDSKY'] = sky;
  }

  override isReadyForSubMesh(): boolean {
    const s = this.state();
    return !s?.on || !s.shade || s.shade.isReady();
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('cloudShadowSampler');
  }

  override getActiveTextures(active: BaseTexture[]): void {
    const s = this.state();
    if (s?.on && s.shade) active.push(s.shade);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.state()?.shade;
  }

  override bindForSubMesh(ubo: UniformBuffer): void {
    const s = this.state();
    if (s?.on && s.shade) ubo.setTexture('cloudShadowSampler', s.shade);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    if (shaderType !== 'fragment') return null;
    if (shaderLanguage === ShaderLanguage.WGSL) {
      return {
        CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef CLOUDSHADOW\nvar cloudShadowSamplerSampler: sampler;\nvar cloudShadowSampler: texture_2d<f32>;\n#endif\n`,
        CUSTOM_FRAGMENT_BEFORE_LIGHTS: `#ifdef CLOUDSHADOW
${cloudSunCode(true, true)}let cloudSl = cloudToSun.xz / max(cloudToSun.y, ${minY()});
let cloudShadeV = textureSample(cloudShadowSampler, cloudShadowSamplerSampler, fract((fragmentInputs.vPositionW.xz - cloudSl * fragmentInputs.vPositionW.y) * ${INV_TILE})).rg;
#endif
`,
        '!#define CUSTOM_LIGHT(\\d+)_COLOR': `#if defined(CLOUDSHADOW) && CLOUDSUN == $1\ndiffuse$1 = vec4f(diffuse$1.rgb * cloudShadeV.x, diffuse$1.a);\n#elif defined(CLOUDSHADOW) && CLOUDSKY == $1\ndiffuse$1 = vec4f(diffuse$1.rgb * cloudShadeV.y, diffuse$1.a);\n#endif\n`,
      };
    }
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef CLOUDSHADOW\nuniform sampler2D cloudShadowSampler;\n#endif\n`,
      CUSTOM_FRAGMENT_BEFORE_LIGHTS: `#ifdef CLOUDSHADOW
${cloudSunCode(false, this._material.getScene().getEngine().supportsUniformBuffers)}vec2 cloudSl = cloudToSun.xz / max(cloudToSun.y, ${minY()});
vec2 cloudShadeV = texture2D(cloudShadowSampler, fract((vPositionW.xz - cloudSl * vPositionW.y) * ${INV_TILE})).rg;
#endif
`,
      '!#define CUSTOM_LIGHT(\\d+)_COLOR': `#if defined(CLOUDSHADOW) && CLOUDSUN == $1\ndiffuse$1.rgb *= cloudShadeV.x;\n#elif defined(CLOUDSHADOW) && CLOUDSKY == $1\ndiffuse$1.rgb *= cloudShadeV.y;\n#endif\n`,
    };
  }
}

// Cloning a material re-creates its plugins by class name (as envMaterials.ts's wind).
RegisterClass('BABYLON.CloudShadowPlugin', CloudShadowPlugin);

/** Whether a material is lit by the sun at all (unlit ones, the sky's, effects' and shader materials are left alone). */
function sunLit(material: Material): boolean {
  const kind = material.getClassName();
  if (kind === 'StandardMaterial') return !(material as { disableLighting?: boolean }).disableLighting;
  if (kind === 'PBRMaterial') return !(material as { unlit?: boolean }).unlit;
  return false;
}

/** A material kind the plugin can light (whatever its settings yet: a new one's are set after its constructor). */
function litKind(material: Material): boolean {
  const kind = material.getClassName();
  return kind === 'StandardMaterial' || kind === 'PBRMaterial';
}

/**
 * Every material of a kind the plugin can light takes it, lit or not, whenever it is made: one made in its constructor
 * (watchCreated) can't be told from an unlit one yet, and an unlit one made before the watch must carry it too, or its
 * programs differ from a later copy's (the muzzle star and its warm-up copy). The plugin turns itself off where the
 * material is unlit (prepareDefines asks sunLit each time).
 */
/**
 * Every plugin's main define kept on a manager that carries ours. Babylon's MaterialPluginManager._addPlugin keeps only the
 * newest plugin's (`MATERIALPLUGIN_n`), so a material given the plugin in its constructor (before StandardMaterial adds
 * its DetailMap) and one given it later (after) had different define names, and different programs for the same look:
 * the muzzle star and its warm-up copy (WARM-CLOUD; e2e warmvariants2).
 */
const steadied = new WeakSet<object>();
type Manager = { _plugins: { getClassName(): string }[]; _defineNamesFromPlugins?: Record<string, { type: string; default: unknown }>; _addPlugin(p: unknown): boolean };
function allMainDefines(manager: Manager): void {
  const names = manager._defineNamesFromPlugins;
  if (!names) return;
  const mains = (MaterialPluginManager as unknown as { _MaterialPluginClassToMainDefine: Record<string, string> })._MaterialPluginClassToMainDefine;
  for (const p of manager._plugins) {
    const main = mains[p.getClassName()];
    if (main && !names[main]) names[main] = { type: 'boolean', default: true };
  }
}
function steady(material: Material): void {
  const manager = (material as unknown as { pluginManager?: Manager }).pluginManager;
  if (!manager) return;
  allMainDefines(manager);
  if (steadied.has(manager)) return;
  steadied.add(manager);
  const add = manager._addPlugin.bind(manager);
  manager._addPlugin = (p) => {
    const added = add(p);
    allMainDefines(manager);
    return added;
  };
}

function attach(material: Material): void {
  if (withPlugin.has(material) || !litKind(material)) return;
  // A material cloned from one that has the plugin comes with its own copy (the terrain's soft paint borders are clones
  // of the ground's materials, made again whenever MapMaker repaints the ground): a second one would declare the
  // sampler twice, the shader would not compile and the borders drew hard-edged squares (owner, 2026-12-14).
  const had = (material as { pluginManager?: { getPlugin(name: string): unknown } }).pluginManager?.getPlugin('CloudShadow') as CloudShadowPlugin | null | undefined;
  withPlugin.set(material, had ?? new CloudShadowPlugin(material));
  steady(material);
  // Frozen materials (meshSelection.ts) skip their defines: thaw it once; meshSelection freezes it again when it settles.
  const f = material as { isFrozen?: boolean; unfreeze?: () => void };
  if (f.isFrozen) f.unfreeze?.();
}

function remark(scene: Scene): void {
  for (const m of scene.materials) {
    if (!withPlugin.has(m)) continue;
    const f = m as { isFrozen?: boolean; unfreeze?: () => void };
    if (f.isFrozen) f.unfreeze?.();
    m.markAsDirty(1 << 5); // Material.MiscDirtyFlag
  }
}

function stateOf(scene: Scene): SceneState {
  let s = states.get(scene);
  if (!s) states.set(scene, (s = { sun: null, sky: null, shade: null, on: false, added: null }));
  return s;
}

/**
 * Give every lit material of a scene the plugin from now on (off until enableCloudShadows), so a match's materials
 * compile once with it as they first draw, instead of again when the weather turns the clouds on. Called as the view
 * is made, before the level is built (Medium and High).
 */
/**
 * A material made in a watched scene takes the plugin in its constructor. Babylon announces a new material a task later
 * (Scene.addMaterial: TimingTools.SetImmediate), so one made and drawn in the same frame (a fight's first puff of a colour,
 * a splat) compiled once without the plugin and again with it: a program built mid-match (WARM-CLOUD; e2e warmvariants2).
 */
let created: Observer<Material> | null = null;
function watchCreated(): void {
  created ??= Material.OnEventObservable.add((m) => {
    if (states.get(m.getScene())?.added) attach(m);
  }, 1 /* MaterialPluginEvent.Created */);
}

export function watchCloudShadows(scene: Scene): void {
  const s = stateOf(scene);
  watchCreated();
  for (const m of scene.materials) attach(m);
  s.added ??= scene.onNewMaterialAddedObservable.add((m) => attach(m));
}

/**
 * Turn cloud shadows on for a scene: `shade` the picture cloudLayer.ts draws, `sun` the light they darken most, `sky`
 * the hemispheric light they darken a little (none: the sun's only). Every lit material there now and made later takes
 * the plugin.
 */
export function enableCloudShadows(scene: Scene, shade: BaseTexture, sun: Light, sky: Light | null = null): void {
  const s = stateOf(scene);
  // Already on with this picture and lights: nothing to rebuild (new materials take the plugin as they are made).
  if (s.on && s.shade === shade && s.sun === sun && s.sky === sky) return;
  s.sun = sun;
  s.sky = sky;
  s.shade = shade;
  s.on = true;
  watchCloudShadows(scene);
  remark(scene);
}

/** Turn them off (the materials keep the plugin, its define off: their shaders as they were). */
export function disableCloudShadows(scene: Scene): void {
  const s = states.get(scene);
  if (!s?.on) return;
  s.on = false;
  s.shade = null;
  remark(scene);
}

/** How many materials carry the plugin (perf readouts and the e2e check). */
export function cloudShadowMaterials(scene: Scene): number {
  let n = 0;
  for (const m of scene.materials) if (withPlugin.has(m)) n++;
  return n;
}
