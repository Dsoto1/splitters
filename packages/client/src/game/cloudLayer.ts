import type { Scene } from '@babylonjs/core/scene';
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Effect } from '@babylonjs/core/Materials/effect';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { ProceduralTexture } from '@babylonjs/core/Materials/Textures/Procedurals/proceduralTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import {
  CLOUD_DETAIL_SCALE,
  CLOUD_DETAIL_SHARE,
  CLOUD_EDGE,
  CLOUD_EDGE_CALM,
  CLOUD_HEIGHT_M,
  CLOUD_SHADOW,
  CLOUD_SHADOW_CALM,
  CLOUD_SKY_SHADOW,
  CLOUD_SKY_SHADOW_CALM,
  CLOUD_TEXTURE_SIZE,
  CLOUD_TILE_M,
  cloudAmount,
  cloudDrift,
  cloudNoise,
  CLOUD_SUN_SLIDE,
  CLOUD_SUN_SLIDE_CALM,
  cloudShadowFade,
  cloudSunSlant,
  cloudThreshold,
  followSunOffset,
  type MapWeather,
} from '@tiletrigger/shared';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { reduceFlashing } from './reduceFlashing.ts';
import { testMode } from '../testMode.ts';
import { perfOn, type PerfSwitch } from './perfSwitches.ts';
import { cloudShadowMaterials, disableCloudShadows, enableCloudShadows, LEGACY_SUN_MIN_Y, watchCloudShadows } from './cloudShadows.ts';

/**
 * Moving clouds and their shadows (Look pass 1, docs/LOOK.md "Moving clouds and cloud shadows"; shared map/clouds.ts
 * holds the maths and the tests). Two pieces, both driven by one noise picture and the match's clock:
 *
 * - **the layer**: a wide disc high over the camera (drawn at 250 m, its picture placed as a layer at CLOUD_HEIGHT_M,
 *   so it slides past slowly as you move, like real clouds), cloud where the noise is over the amount's threshold,
 *   lit by the sun's and the sky's colour (dusk clouds go warm, night clouds dark), fading out towards the horizon so
 *   the photo sky's own horizon shows under it. One draw, every graphics setting;
 * - **the shadows** (Medium and High): a 256² picture of the shade on the ground under one repeat of the layer, as the
 *   sun sees it, redrawn on the GPU as the clouds drift (every frame on High, every other on Medium), read by every
 *   lit material through game/cloudShadows.ts (red: what multiplies the sun's light, green: the sky's).
 *
 * Slow and soft (Reduce flashing, CLAUDE.md "Accessibility"): edges tens of metres wide moving at 1-5 m/s; with the
 * setting on the edges are wider and the shadows lighter. In test mode (`?test=1`) the clouds stand still, so
 * pictures compare.
 */

/** The disc's radius and height over the camera (m): inside the sky (backdrop.ts SKY_RADIUS). */
const DISC_RADIUS = 860;
const DISC_HEIGHT = 250;
/** Its rings from the middle to the rim (shares of the radius), about 10 degrees apart as the camera sees them. */
const DISC_RINGS = [0.05, 0.105, 0.17, 0.245, 0.345, 0.5, 0.68, 1];
/** The shade picture's side. */
const SHADE_SIZE = 256;
/** Most of the sky a full overcast covers (a little of the photo sky's light shows through). */
const LAYER_ALPHA = 0.94;

const NOISE_SAMPLE = `
uniform sampler2D noiseSampler;
uniform vec2 driftA;
uniform vec2 driftB;
float cloudField(vec2 q) {
  return texture2D(noiseSampler, q + driftA).r * ${(1 - CLOUD_DETAIL_SHARE).toFixed(3)} + texture2D(noiseSampler, q * ${CLOUD_DETAIL_SCALE.toFixed(1)} + driftB).r * ${CLOUD_DETAIL_SHARE.toFixed(3)};
}`;

Effect.ShadersStore.ttCloudShadeFragmentShader = `
precision highp float;
varying vec2 vUV;
${NOISE_SAMPLE}
// x threshold, y edge, z what a full cloud takes off the sun's light (red), w off the sky's (green).
uniform vec4 shape;
// Where a ground point's line to the sun meets the layer, in repeats (the sun's slant times the layer's height).
uniform vec2 sunOff;
void main(void) {
  float c = smoothstep(shape.x - shape.y, shape.x + shape.y, cloudField(vUV + sunOff));
  gl_FragColor = vec4(1.0 - shape.z * c, 1.0 - shape.w * c, 1.0, 1.0);
}`;

Effect.ShadersStore.ttCloudLayerVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
// The camera over the layer (repeats, wrapped) and repeats per metre of the disc.
uniform vec3 camQ;
varying vec2 vQ;
varying float vR;
void main(void) {
  gl_Position = viewProjection * (world * vec4(position, 1.0));
  vQ = camQ.xy + position.xz * camQ.z;
  vR = length(position.xz) / ${DISC_RADIUS.toFixed(1)};
}`;

Effect.ShadersStore.ttCloudLayerFragmentShader = `
precision highp float;
varying vec2 vQ;
varying float vR;
${NOISE_SAMPLE}
// x threshold, y edge, z most alpha.
uniform vec3 shape;
uniform vec3 litColor;
uniform vec3 baseColor;
void main(void) {
  float n = cloudField(vQ);
  float c = smoothstep(shape.x - shape.y, shape.x + shape.y, n);
  // Thicker cloud shows a darker underside.
  vec3 col = mix(litColor, baseColor, smoothstep(shape.x, shape.x + 0.28, n));
  float a = c * shape.z * (1.0 - smoothstep(0.5, 1.0, vR));
  if (a < 0.003) discard;
  gl_FragColor = vec4(col, a);
}`;

/**
 * A flat disc in the xz plane: a middle and rings of `n` points out to the rim (the fragment shader works out the fade).
 * The rings are the rim made smaller, so what the corners carry (the place in the layer, the distance out) runs on evenly
 * across them: the picture is the one a plain fan of `n` triangles gives. A fan has its middle straight over the camera,
 * exactly beside the picture at every level look, and a software renderer then left the clouds out (docs/LOOK.md, "The
 * sky's shape").
 */
function disc(scene: Scene, n: number): Mesh {
  const positions = [0, 0, 0];
  const indices: number[] = [];
  const at = (ring: number, i: number) => (ring < 0 ? 0 : 1 + ring * n + (i % n));
  DISC_RINGS.forEach((share, ring) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      positions.push(Math.cos(a) * DISC_RADIUS * share, 0, Math.sin(a) * DISC_RADIUS * share);
      indices.push(at(ring - 1, i), at(ring, i), at(ring, i + 1));
      if (ring) indices.push(at(ring - 1, i), at(ring, i + 1), at(ring - 1, i + 1));
    }
  });
  const mesh = new Mesh('cloud_layer', scene);
  const vd = new VertexData();
  vd.positions = positions;
  vd.indices = indices;
  vd.applyToMesh(mesh, false);
  mesh.position.y = DISC_HEIGHT;
  mesh.infiniteDistance = true;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.doNotSyncBoundingInfo = true;
  mesh.metadata = { effect: true };
  return mesh;
}

export interface CloudStats {
  /** How much of the sky is cloud (0: no clouds drawn). */
  amount: number;
  /** Whether the shadows are on (Medium and High). */
  shadows: boolean;
  /** Materials that take the shadows. */
  materials: number;
  /** Draws added (the layer; the shade picture is a render pass of one quad). */
  draws: number;
  /** The share of the shadows' strength shown now (cloudShadowFade; 1 before it is first drawn). */
  fade?: number;
  /** The fastest the sun's moving has slid the shade picture (m/s over the ground) since it was last cleared (tests). */
  slide?: number;
}

const fr = (v: number) => v - Math.floor(v);

function legacySlant(toSun: readonly [number, number, number]): [number, number] {
  const y = Math.max(LEGACY_SUN_MIN_Y, toSun[1]);
  return [toSun[0] / y, toSun[2] / y];
}

export class CloudLayer {
  private noise: RawTexture | null = null;
  private noiseData: Uint8Array | null = null;
  private shade: ProceduralTexture | null = null;
  private mesh: Mesh | null = null;
  private mat: ShaderMaterial | null = null;
  private observer: Observer<Scene> | null = null;
  private threshold = 2;
  private wind = 0;
  private readonly start = performance.now();
  /** Seconds to show instead of the clock (pictures); null: the clock (test mode: 0). */
  clock: number | null = null;
  /** The flicker check: the clock this many times as fast, from when it is set, test mode or not (null: off). */
  fastForward: number | null = null;
  private fastFrom = 0;
  /** The seconds the clouds were last drawn at. */
  shownSeconds = 0;
  /** The shade picture's sun offset (repeats) as last drawn: it follows the sun at most CLOUD_SUN_SLIDE m/s (null: snap). */
  private sunOff: [number, number] | null = null;
  private sunOffAt = 0;
  readonly stats: CloudStats = { amount: 0, shadows: false, materials: 0, draws: 0 };

  constructor(
    private readonly scene: Scene,
    private quality: GraphicsQuality,
  ) {
    // Medium and High: the materials take the shadows' plugin as they are made (off until clouds come).
    if (quality !== 'low' && perfOn('clouds' as PerfSwitch)) watchCloudShadows(scene);
  }

  /** Show the clouds a weather has (its own `clouds`, else from the weather: cloudAmount). */
  set(weather: MapWeather, quality: GraphicsQuality = this.quality): void {
    const amount = cloudAmount(weather);
    // `?perfoff=clouds`: no clouds, for measuring against (a switch of its own, not in perfSwitches.ts' list: that file is
    // shared with the reflections' branch).
    const on = amount > 0.005 && perfOn('clouds' as PerfSwitch);
    const sun = on && quality !== 'low' ? this.scene.getLightByName('sun') : null;
    // Shadows that stay on keep their picture and the materials' plugin as it is: turning them off and on again would
    // rebuild every lit material's shader (MapMaker sets the weather again as the sky is redrawn, the Structure Designer
    // as it opens and closes: docs/LOOK.md "Moving clouds and cloud shadows", tools/perf/mapmaker-times.mjs).
    this.layerOff(!sun);
    this.quality = quality;
    if (!on) return;
    this.wind = weather.wind;
    this.noiseData ??= cloudNoise();
    this.threshold = cloudThreshold(this.noiseData, amount);
    let noise = this.noise;
    if (!noise) {
      noise = RawTexture.CreateRTexture(this.noiseData, CLOUD_TEXTURE_SIZE, CLOUD_TEXTURE_SIZE, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
      noise.wrapU = noise.wrapV = Texture.WRAP_ADDRESSMODE;
      noise.name = 'cloud_noise';
      this.noise = noise;
    }
    const mat = new ShaderMaterial('cloud_layerMat', this.scene, { vertex: 'ttCloudLayer', fragment: 'ttCloudLayer' }, {
      attributes: ['position'],
      uniforms: ['world', 'viewProjection', 'camQ', 'driftA', 'driftB', 'shape', 'litColor', 'baseColor'],
      samplers: ['noiseSampler'],
      needAlphaBlending: true,
    });
    mat.setTexture('noiseSampler', noise);
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.alphaMode = Constants.ALPHA_COMBINE;
    this.mat = mat;
    this.mesh = disc(this.scene, 64);
    this.mesh.material = mat;
    if (sun) {
      let shade = this.shade;
      if (!shade) {
        shade = new ProceduralTexture('cloud_shade', SHADE_SIZE, 'ttCloudShade', this.scene, null, false);
        shade.wrapU = shade.wrapV = Texture.WRAP_ADDRESSMODE;
        // Read plainly: the materials look it up at fract(…) (cloudShadows.ts), which jumps by the whole picture where the
        // picture repeats, and sharpened (anisotropic) reading spreads its samples over that jump: the sky's average, a
        // dark dotted line over every floor along x = 0 and z = 0. The picture is smooth: nothing is lost.
        shade.anisotropicFilteringLevel = 1;
        shade.setTexture('noiseSampler', noise);
        this.shade = shade;
      }
      shade.refreshRate = quality === 'high' ? 1 : 2;
      enableCloudShadows(this.scene, shade, sun, this.scene.getLightByName('hemi'));
    }
    Object.assign(this.stats, { amount, shadows: !!this.shade, materials: this.shade ? cloudShadowMaterials(this.scene) : 0, draws: 1 });
    this.frame();
    this.observer = this.scene.onBeforeRenderObservable.add(() => this.frame());
  }

  private seconds(): number {
    if (this.clock !== null) return this.clock;
    if (this.fastForward !== null) {
      if (!this.fastFrom) this.fastFrom = performance.now();
      return ((performance.now() - this.fastFrom) / 1000) * this.fastForward;
    }
    this.fastFrom = 0;
    return testMode() ? 0 : (performance.now() - this.start) / 1000;
  }

  /** Split screen, before each view is drawn: the layer over the camera being drawn (weatherVisuals.ts placeForView). */
  placeForView(): void {
    if (this.observer) this.frame();
  }

  private frame(): void {
    const cam = this.scene.activeCamera;
    const mat = this.mat;
    if (!cam || !mat) return;
    const calm = reduceFlashing();
    const edge = calm ? CLOUD_EDGE_CALM : CLOUD_EDGE;
    this.shownSeconds = this.seconds();
    const [a1, b1, a2, b2] = cloudDrift(this.shownSeconds, this.wind);
    const driftA = new Vector2(a1, b1);
    const driftB = new Vector2(a2, b2);
    const eye = cam.globalPosition;
    // The disc stands in for the layer at CLOUD_HEIGHT_M: a metre of disc is this many metres of layer.
    const over = Math.max(300, CLOUD_HEIGHT_M - eye.y);
    mat.setVector3('camQ', new Vector3(fr(eye.x / CLOUD_TILE_M), fr(eye.z / CLOUD_TILE_M), over / DISC_HEIGHT / CLOUD_TILE_M));
    mat.setVector2('driftA', driftA);
    mat.setVector2('driftB', driftB);
    mat.setVector3('shape', new Vector3(this.threshold, edge, LAYER_ALPHA));
    // Lit by the sky and the sun as they are now (the day cycle moves them): white-grey by day, warm at dusk, dark at night.
    const sun = this.scene.getLightByName('sun') as DirectionalLight | null;
    const hemi = this.scene.getLightByName('hemi') as HemisphericLight | null;
    const sky = hemi ? hemi.diffuse.scale(Math.min(1.4, hemi.intensity)) : new Color3(0.8, 0.8, 0.8);
    const sunLight = sun ? sun.diffuse.scale(Math.min(1.6, sun.intensity)) : new Color3(0.5, 0.5, 0.5);
    const lit = sky.scale(0.62).add(sunLight.scale(0.42));
    const clamp = (c: Color3) => new Color3(Math.min(0.97, c.r), Math.min(0.97, c.g), Math.min(0.97, c.b));
    mat.setColor3('litColor', clamp(lit));
    mat.setColor3('baseColor', clamp(lit.scale(0.62).add(sky.scale(0.08))));
    if (this.shade && sun) {
      const d = sun.direction;
      const len = d.length() || 1;
      const toSun: [number, number, number] = [-d.x / len, -d.y / len, -d.z / len];
      // (`?perfoff=cloudslide`: the shadows as they were before 2026-12-10, for measuring against: the picture following
      // the sun exactly, its slant clamped at 0.12, no fade.)
      const legacy = !perfOn('cloudslide' as PerfSwitch);
      const [sx, sz] = legacy ? legacySlant(toSun) : cloudSunSlant(toSun);
      // Faint by night and with the sun low (cloudShadowFade).
      const fade = legacy ? 1 : cloudShadowFade(toSun[1], sun.intensity);
      this.stats.fade = fade;
      this.shade.setVector2('driftA', driftA);
      this.shade.setVector2('driftB', driftB);
      this.shade.setVector4(
        'shape',
        new Vector4(this.threshold, edge, (calm ? CLOUD_SHADOW_CALM : CLOUD_SHADOW) * fade, (calm ? CLOUD_SKY_SHADOW_CALM : CLOUD_SKY_SHADOW) * fade),
      );
      // Slid toward where the sun puts it, no faster than CLOUD_SUN_SLIDE over the ground (the day cycle moves the sun
      // 60 times as fast as the real one: followed exactly, the shadows raced past at up to 240 m/s near the horizon).
      const now = performance.now();
      const dt = Math.min(0.25, Math.max(0, (now - this.sunOffAt) / 1000));
      this.sunOffAt = now;
      const target: [number, number] = [(sx * CLOUD_HEIGHT_M) / CLOUD_TILE_M, (sz * CLOUD_HEIGHT_M) / CLOUD_TILE_M];
      const was = this.sunOff;
      this.sunOff = followSunOffset(legacy ? null : this.sunOff, target, ((calm ? CLOUD_SUN_SLIDE_CALM : CLOUD_SUN_SLIDE) * dt) / CLOUD_TILE_M);
      if (was && dt > 0) {
        const near = (v: number) => v - Math.round(v);
        this.stats.slide = Math.max(this.stats.slide ?? 0, (Math.hypot(near(this.sunOff[0] - was[0]), near(this.sunOff[1] - was[1])) * CLOUD_TILE_M) / dt);
      }
      this.shade.setVector2('sunOff', new Vector2(this.sunOff[0], this.sunOff[1]));
    }
  }

  /** The layer taken down (its draw and its clock); `shadowsToo`: the shadows, their picture and the noise as well. */
  private layerOff(shadowsToo: boolean): void {
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    this.observer = null;
    this.mesh?.dispose();
    this.mesh = null;
    this.mat?.dispose();
    this.mat = null;
    if (shadowsToo) {
      if (this.shade) disableCloudShadows(this.scene);
      // Its render target first: Babylon's ProceduralTexture lets go of its picture only, and the engine, which outlives
      // every match, kept the target with the picture on it.
      (this.shade as unknown as { _rtWrapper: RenderTargetWrapper | null } | null)?._rtWrapper?.dispose(true);
      this.shade?.dispose();
      this.shade = null;
      this.sunOff = null;
      this.noise?.dispose();
      this.noise = null;
    }
    Object.assign(this.stats, { amount: 0, shadows: false, materials: 0, draws: 0 });
  }

  /** Take the clouds away (and their shadows). */
  clear(): void {
    this.layerOff(true);
  }

  dispose(): void {
    this.clear();
  }
}
