import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { VolumetricLightScatteringPostProcess } from '@babylonjs/core/PostProcesses/volumetricLightScatteringPostProcess';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import '@babylonjs/core/Rendering/depthRendererSceneComponent';
import type { Backdrop, MapDocument, SkyDefinition } from '@tiletrigger/shared';
import type { GraphicsQuality } from './atmosphere.ts';
import { markWholeSceneDepth } from './sceneDepth.ts';
import { perfOn } from './perfSwitches.ts';
import { mistClearPools } from './mistClear.ts';
import { copiesOf } from './sideCopies.ts';
import { registerShafts, sunReach } from './shaftReach.ts';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';

/**
 * Height fog: haze along each view ray that is thickest at the ground and thins
 * with height (an exact integral of density e^(-k·height) along the ray), so
 * mist pools in valleys and ditches and hilltops stand clear of it. A screen
 * pass over the camera-space depth, so it works on every material.
 */
Effect.ShadersStore.heightFogFragmentShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform sampler2D depthSampler;
uniform mat4 invViewProj;
uniform vec3 camPos;
uniform vec3 camForward;
uniform vec3 fogColor;
uniform float density;
uniform float baseY;
uniform float falloff;
uniform float maxFog;
// Glowing pools (lava, acid; mistClear.ts): their surfaces stay nearly clear of mist (heat burns it off).
uniform vec4 glowRect[8];
uniform float glowTop[8];
uniform float glowCount;
void main(void) {
  vec4 color = texture2D(textureSampler, vUV);
  float viewZ = texture2D(depthSampler, vUV).r;
  vec4 far = invViewProj * vec4(vUV * 2.0 - 1.0, 1.0, 1.0);
  vec3 dir = normalize(far.xyz / far.w - camPos);
  // Nothing drawn here (the sky): fog it as if the ground went on a long way, so the horizon blends.
  float dist = viewZ > 5000.0 || viewZ <= 0.0 ? 600.0 : viewZ / max(dot(dir, camForward), 0.05);
  float dy = dir.y * dist;
  float k = falloff * dy;
  float along = abs(k) > 1e-4 ? (1.0 - exp(-k)) / k : 1.0;
  float amount = density * exp(-falloff * (camPos.y - baseY)) * dist * along;
  float f = clamp(1.0 - exp(-amount), 0.0, maxFog);
  // The pool's surface is found along the ray, not from the depth: High's depth comes from the pre-pass, which a
  // liquid's own shader doesn't write, so a pool read as nothing drawn (fogged as the far horizon). A pool counts when
  // the ray meets its surface inside its outline and nothing drawn stands nearer.
  if (glowCount > 0.5 && abs(dir.y) > 1e-4) {
    bool none = viewZ > 5000.0 || viewZ <= 0.0;
    for (int i = 0; i < 8; i++) {
      if (float(i) >= glowCount) break;
      vec4 r = glowRect[i];
      float t = (glowTop[i] - camPos.y) / dir.y;
      vec3 p = camPos + dir * t;
      if (t > 0.0 && p.x >= r.x && p.x <= r.z && p.z >= r.y && p.z <= r.w && (none || t <= dist + 0.6)) {
        f *= 0.15;
        break;
      }
    }
  }
  gl_FragColor = vec4(mix(color.rgb, fogColor, f), color.a);
}`;

/** Babylon's pre-pass texture of camera-space depth (Constants.PREPASS_DEPTH_TEXTURE_TYPE: view z, as the fog wants). */
const PREPASS_DEPTH = 5;

interface PrePass {
  enabled: boolean;
  getIndex(type: number): number;
  getRenderTarget(): { textures?: BaseTexture[] } | null;
}

/** The scene's pre-pass renderer (SSAO2 on high turns it on), or null. */
function prePass(scene: Scene): PrePass | null {
  return (scene as unknown as { prePassRenderer?: PrePass | null }).prePassRenderer ?? null;
}

/** The pre-pass's camera-space depth texture this frame, or null when it writes none. */
export function prePassDepth(scene: Scene): BaseTexture | null {
  const pp = prePass(scene);
  if (!pp?.enabled) return null;
  const i = pp.getIndex(PREPASS_DEPTH);
  return i >= 0 ? (pp.getRenderTarget()?.textures?.[i] ?? null) : null;
}

/** Skies the sun shines through brightly enough for shafts of light. */
const SUNNY = new Set(['clear', 'cloudy', 'sunrise', 'sunset', 'dusk', 'misty', 'snowy']);

/**
 * Ground mist (a map's backdrop `mist`: height fog on high graphics, thicker distance fog on medium) and light
 * shafts from the sun through gaps and foliage (high graphics, sunny skies).
 */
/** Things at least this big (bounding radius, m) block the sun's shafts. */
const OCCLUDER_RADIUS = 2;
/** How often the shafts' occluders are gathered again (ms). */
const OCCLUDER_REFRESH_MS = 2000;
/** The sun's disc: its size and how far out along the way to the sun it rides (m). */
const SUN_DIAMETER = 36;
const SUN_DISTANCE = 900;
/**
 * Half-angle (radians) of the cone from the camera to the sun inside which an occluder can hide the disc: the disc's
 * own (its radius over its distance, about 1.1 degrees) twice over, and the half-size pass's pixels (a few
 * thousandths): generous, as a false "covers" only costs a draw.
 */
const SUN_CONE = (2 * (SUN_DIAMETER / 2)) / SUN_DISTANCE + 0.01;
const SUN_CONE_TAN = Math.tan(SUN_CONE);
const SUN_CONE_COS = Math.cos(SUN_CONE);

/**
 * Whether a mesh's bounds reach the cone from `eye` along `toSun` (unit), SUN_CONE wide: its bounding sphere first, then
 * its world box. The box matters for flat and wide things, whose sphere reaches the cone from far below it: a path, the
 * ground's squares, a sector of grass or flowers were each a draw of the pass in most frames (St. Jasper's: about a
 * third of its 85-99) though none of them can stand between the eye and the sun.
 */
export function coversSun(m: AbstractMesh, eye: Vector3, toSun: Vector3): boolean {
  const info = m.getBoundingInfo();
  const b = info.boundingSphere;
  const c = b.centerWorld;
  const r = b.radiusWorld;
  const vx = c.x - eye.x;
  const vy = c.y - eye.y;
  const vz = c.z - eye.z;
  const t = vx * toSun.x + vy * toSun.y + vz * toSun.z;
  if (t < -r) return false;
  const off = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - t * t));
  if (off > Math.max(t, 0) * SUN_CONE_TAN + r / SUN_CONE_COS) return false;
  const lo = info.boundingBox.minimumWorld;
  const hi = info.boundingBox.maximumWorld;
  return coneMeetsBox(eye, toSun, lo.x, lo.y, lo.z, hi.x, hi.y, hi.z, t + r, SUN_CONE_TAN, SUN_BOX_MARGIN);
}

/**
 * Whether the cone from `eye` along `dir` (unit), `tan` wide, meets the box: the box grown by the cone's width where the
 * line leaves it: first with the width at the box's far end (`far` or less along the line: the most it can be), then with
 * the width at the exit that gave, which is never smaller than the true one. `margin`: added to the width (m).
 */
function coneMeetsBox(eye: Vector3, dir: Vector3, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, far: number, tan: number, margin: number): boolean {
  let grow = Math.max(far, 0) * tan + margin;
  for (let pass = 0; pass < 2; pass++) {
    const exit = lineLeavesBox(eye, dir, x0, y0, z0, x1, y1, z1, grow);
    if (exit < 0) return false;
    grow = Math.min(grow, exit * tan + margin);
  }
  return true;
}

/**
 * An answer about a batch's copies holds while the eye stays within EYE_SLACK (m) of where it was given and the sun within
 * SUN_SLACK (radians) of where it stood: the cone is asked that much wider, so meanwhile it can only say yes too often.
 */
const EYE_SLACK = 1;
const SUN_SLACK = 0.004;

/** Which batches have a copy that covers the sun (coversSun, copy by copy), each asked again only when it, the eye or the sun changed. */
export class SunCopies {
  private readonly told = new WeakMap<AbstractMesh, { version: number; round: number; yes: boolean }>();
  private readonly eye = new Vector3(Infinity, 0, 0);
  private readonly sun = new Vector3();
  /** Counts the places answers were given for. */
  private round = 0;
  /** Batches gone through (tests). */
  asked = 0;

  /** The frame's eye and sun: far enough from the last ones, every batch is asked anew. */
  from(eye: Vector3, toSun: Vector3): void {
    if (Vector3.DistanceSquared(eye, this.eye) <= EYE_SLACK * EYE_SLACK && Vector3.DistanceSquared(toSun, this.sun) <= SUN_SLACK * SUN_SLACK) return;
    this.eye.copyFrom(eye);
    this.sun.copyFrom(toSun);
    this.round++;
  }

  /** Whether a copy `m` draws now covers the sun; true for a mesh that isn't known to draw copies (its bounds decide). */
  covers(m: AbstractMesh): boolean {
    const c = copiesOf(m);
    if (!c) return true;
    let a = this.told.get(m);
    if (a && a.version === c.version && a.round === this.round) return a.yes;
    if (!a) this.told.set(m, (a = { version: 0, round: 0, yes: true }));
    a.version = c.version;
    a.round = this.round;
    a.yes = this.any(c.now);
    this.asked++;
    return a.yes;
  }

  private any(b: Float32Array): boolean {
    const { eye, sun } = this;
    const tan = SUN_CONE_TAN + SUN_SLACK * 1.01;
    for (let i = 0; i < b.length; i += 6) {
      const x0 = b[i]!, y0 = b[i + 1]!, z0 = b[i + 2]!, x1 = b[i + 3]!, y1 = b[i + 4]!, z1 = b[i + 5]!;
      // How far along the sun's line its furthest corner lies.
      const far = Math.max((x0 - eye.x) * sun.x, (x1 - eye.x) * sun.x) + Math.max((y0 - eye.y) * sun.y, (y1 - eye.y) * sun.y) + Math.max((z0 - eye.z) * sun.z, (z1 - eye.z) * sun.z);
      if (far < -EYE_SLACK) continue;
      if (coneMeetsBox(eye, sun, x0, y0, z0, x1, y1, z1, far + EYE_SLACK, tan, SUN_BOX_MARGIN + EYE_SLACK)) return true;
    }
    return false;
  }
}

/** Added to the cone's width at a box (m): the pass's half-size pixels up close. */
const SUN_BOX_MARGIN = 0.05;

/** Where the line from `eye` along `dir` (unit, forward only) leaves the box grown by `grow` (distance), or -1 if it misses it. */
function lineLeavesBox(eye: Vector3, dir: Vector3, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, grow: number): number {
  let t0 = 0;
  let t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const e = k === 0 ? eye.x : k === 1 ? eye.y : eye.z;
    const a = (k === 0 ? x0 : k === 1 ? y0 : z0) - grow - e;
    const b = (k === 0 ? x1 : k === 1 ? y1 : z1) + grow - e;
    const d = k === 0 ? dir.x : k === 1 ? dir.y : dir.z;
    if (Math.abs(d) < 1e-9) {
      if (a > 0 || b < 0) return -1;
      continue;
    }
    const near = Math.min(a / d, b / d);
    const far = Math.max(a / d, b / d);
    if (near > t0) t0 = near;
    if (far < t1) t1 = far;
    if (t0 > t1) return -1;
  }
  return t1;
}
/**
 * Margin (radians) past the view's corner within which the sun counts as in view: the disc's own size (about a degree)
 * and a fast turn between this frame's test and the camera the pass draws with.
 */
const SUN_VIEW_MARGIN = 0.35;

/**
 * Whether the sun (the direction `toSun`, unit) may be in the camera's view: within the view's corner half-angle
 * (vertical field of view and aspect) plus SUN_VIEW_MARGIN of where the camera looks. Generous on purpose: a false
 * "in view" only costs the pass's draws; a false "out of view" would lose shafts.
 */
export function sunInView(camera: Camera, toSun: Vector3): boolean {
  const engine = camera.getEngine();
  const aspect = engine.getAspectRatio(camera);
  const vertical = camera.fovMode === 0 ? camera.fov : 2 * Math.atan(Math.tan(camera.fov / 2) / Math.max(aspect, 1e-3));
  const t = Math.tan(vertical / 2);
  const corner = Math.atan(t * Math.sqrt(1 + aspect * aspect));
  const forward = camera.getDirection(Vector3.Forward());
  const cos = Vector3.Dot(forward, toSun) / Math.max(forward.length(), 1e-6);
  return Math.acos(Math.max(-1, Math.min(1, cos))) <= corner + SUN_VIEW_MARGIN;
}

export class SkyEffects {
  private fog: PostProcess | null = null;
  private depth: DepthRenderer | null = null;
  private rays: VolumetricLightScatteringPostProcess | null = null;
  /** The shafts' warm-up switch (warmDraw): while on, their pass draws every occluder. */
  private warmShafts: ((on: boolean) => void) | null = null;
  private observer: Observer<Scene> | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    private readonly quality: GraphicsQuality,
  ) {}

  /** The mist's colour (the sky's horizon; the day cycle moves it) and how thick it is. */
  private readonly mistColor = new Color3();
  private mist = 0;
  /** The sun's disc (high's shafts): its material, to colour as the day cycle moves. */
  private discMat: StandardMaterial | null = null;

  /**
   * `cycle`: the match's day cycle is on (game/dayCycleView.ts): on High the shafts are made whatever the sky starts
   * as, and retime turns them up and down with the sun.
   */
  apply(doc: MapDocument, backdrop: Backdrop, sky: SkyDefinition, cycle = false): void {
    this.dispose();
    this.applied = { doc, backdrop, sky, cycle };
    if (this.quality === 'low') return;
    const mist = backdrop.mist ?? 0;
    this.mist = 0;
    this.mistColor.copyFrom(Color3.FromHexString(sky.horizon));
    if (mist > 0 && sky.id !== 'space') {
      this.mist = mist;
      if (this.high) this.addFog(doc, mist, this.mistColor);
      else this.foldMist(mist, this.mistColor.clone());
    }
    if (this.high && sky.id !== 'space' && (cycle || (SUNNY.has(sky.id) && sky.light.elevation < 75))) {
      this.addRays(sky);
      if (cycle) this.retime(sky, true);
    }
  }

  /**
   * The day cycle moved the sky: the mist takes the new horizon's colour (Medium's mist goes back on the haze the
   * backdrop just set afresh), and the shafts show only while a low sun shines (as apply chooses them), in its colour.
   * `refold`: the backdrop set the haze afresh (each step), so Medium's mist is added again.
   */
  retime(sky: SkyDefinition, refold: boolean): void {
    if (this.quality === 'low') return;
    this.mistColor.copyFrom(Color3.FromHexString(sky.horizon));
    if (!this.high && this.mist > 0 && refold) {
      // (The backdrop set the haze afresh: nothing of ours is left in it.)
      this.folded = 0;
      this.foldMist(this.mist, this.mistColor.clone());
    }
    if (this.rays && this.discMat) {
      const shines = SUNNY.has(sky.id) && sky.light.elevation < 75;
      this.rays.exposure = shines ? 0.2 * Math.min(1, sky.light.sun / 0.6) : 0;
      this.discMat.emissiveColor = Color3.FromHexString(sky.light.sunColor);
      this.rays.mesh.setEnabled(shines);
    }
  }

  dispose(): void {
    this.fog?.dispose(this.camera);
    if (this.rays) {
      this.rays.mesh.material?.dispose();
      this.rays.mesh.dispose();
      this.rays.dispose(this.camera);
    }
    if (this.observer) this.scene.onBeforeRenderObservable.remove(this.observer);
    if (this.depth) this.scene.disableDepthRenderer(this.camera);
    this.fog = this.rays = this.depth = null;
    this.warmShafts = null;
    this.discMat = null;
    this.observer = null;
    this.folded = 0;
  }

  /**
   * Medium: the mist thickens the scene's own distance fog, worked out in each material as it draws.
   * The height fog needs the scene's depth, and drawing that took a second pass over the whole scene
   * every frame (hundreds of draw calls in a city map).
   */
  private foldMist(mist: number, color: Color3): void {
    if (this.scene.fogMode !== 2 || this.scene.fogDensity === 0) {
      this.scene.fogMode = 2; // Scene.FOGMODE_EXP2
      this.scene.fogColor = color;
      this.scene.fogDensity = 0;
    }
    this.scene.fogDensity += mist * 0.006;
    this.folded += mist * 0.006;
  }

  /** High's own passes (the height fog, the sun's shafts) are drawn: on High, for one view. */
  private get high(): boolean {
    return this.quality === 'high' && !this.many;
  }

  /** Split screen: more than one view is drawn (setCameras). */
  private many = false;
  /** What apply was last given, to apply again when the number of views changes. */
  private applied: { doc: MapDocument; backdrop: Backdrop; sky: SkyDefinition; cycle: boolean } | null = null;
  /** How much mist is folded into the scene's fog now (foldMist), to take out again. */
  private folded = 0;

  /**
   * The cameras the world is drawn for (split screen: one a seat). High's height fog and sun shafts are passes made
   * for one camera, a second draw of the view each: with more than one view the mist is folded into the scene's own
   * fog, as Medium's is (the same in every view, no pass), and the shafts are left out. One camera again: as before.
   */
  setCameras(cameras: readonly Camera[]): void {
    const many = cameras.length > 1;
    if (many === this.many) return;
    this.many = many;
    if (this.quality !== 'high' || !this.applied) return;
    if (this.folded > 0) this.scene.fogDensity = Math.max(0, this.scene.fogDensity - this.folded);
    this.folded = 0;
    const a = this.applied;
    this.apply(a.doc, a.backdrop, a.sky, a.cycle);
  }

  private addFog(doc: MapDocument, mist: number, color: Color3): void {
    // High graphics' ambient occlusion already writes the view's camera-space depth in the main pass (Babylon's
    // pre-pass, for SSAO2): the fog reads that. Its own depth map drew the whole view a second time (Shingle Point:
    // 400 of a frame's 1,000 draws). Without the pre-pass (WebGPU, no SSAO) it draws its own, as before.
    const shared = perfOn('fogprepass') && !!prePass(this.scene);
    if (!shared) this.wholeDepth();
    // The mist lies on the low ground: the lowest fifth of the terrain, or the ground floor.
    const t = doc.terrain;
    const baseY = t ? t.baseY + [...t.heights].sort((a, b) => a - b)[Math.floor(t.heights.length * 0.2)]! / 100 : 0;
    const fog = new PostProcess('heightFog', 'heightFog', ['invViewProj', 'camPos', 'camForward', 'fogColor', 'density', 'baseY', 'falloff', 'maxFog', 'glowRect', 'glowTop', 'glowCount'], ['depthSampler'], 1, this.camera);
    // Lava and acid pools shine through it (mistClear.ts): on Cinder Foundry the mist pooled in the lava pits whitened them.
    const pools = mistClearPools(doc.entities);
    const inv = new Matrix();
    fog.onApply = (effect) => {
      this.camera.getTransformationMatrix().invertToRef(inv);
      // The pre-pass's depth while it has one (else, from now on, a depth map of its own).
      const depth = (this.depth ? null : prePassDepth(this.scene)) ?? this.wholeDepth().getDepthMap();
      effect.setTexture('depthSampler', depth);
      effect.setMatrix('invViewProj', inv);
      effect.setVector3('camPos', this.camera.globalPosition);
      effect.setVector3('camForward', this.camera.getDirection(Vector3.Forward()));
      effect.setColor3('fogColor', color);
      effect.setFloat('density', 0.0015 + mist * 0.011);
      effect.setFloat('baseY', baseY);
      effect.setFloat('falloff', 0.32 - mist * 0.16);
      effect.setFloat('maxFog', 0.35 + mist * 0.35);
      effect.setFloatArray4('glowRect', pools.rects);
      effect.setFloatArray('glowTop', pools.tops);
      effect.setFloat('glowCount', pools.count);
    };
    this.fog = fog;
  }

  /** The scene's depth map of the whole view (made on first use; water shares it and leaves it whole). */
  private wholeDepth(): DepthRenderer {
    if (!this.depth) {
      this.depth = this.scene.enableDepthRenderer(this.camera, false, true, Texture.NEAREST_SAMPLINGMODE, true);
      // The fog reads the depth of the whole view: water (which shares this depth map) mustn't trim it to itself.
      markWholeSceneDepth(this.depth);
    }
    return this.depth;
  }

  private addRays(sky: SkyDefinition): void {
    const sun = this.scene.getLightByName('sun') as DirectionalLight | null;
    if (!sun) return;
    // A round sun (the default source is a square card).
    const disc = CreateSphere('sunDisc', { diameter: 1, segments: 12 }, this.scene);
    disc.scaling.setAll(SUN_DIAMETER);
    disc.isPickable = false;
    const mat = new StandardMaterial('sunDiscMat', this.scene);
    mat.disableLighting = true;
    mat.emissiveColor = Color3.FromHexString(sky.light.sunColor);
    disc.material = mat;
    this.discMat = mat;
    // Its walk towards the sun only where it can find light (shaftReach.ts).
    const engine = this.scene.getEngine();
    const reached = perfOn('shaftreach') && !engine.isWebGPU && (engine as { webGLVersion?: number }).webGLVersion !== 1;
    registerShafts('sunRays', reached);
    const rays = new VolumetricLightScatteringPostProcess('sunRays', { postProcessRatio: 1, passRatio: 0.5 }, this.camera, disc, 64, Texture.BILINEAR_SAMPLINGMODE, this.scene.getEngine(), false, this.scene);
    rays.exposure = 0.2;
    rays.decay = 0.965;
    rays.weight = 0.5;
    rays.density = 0.9;
    // The shafts come through gaps in big things (buildings, terrain, trees): only those block the light.
    // Drawing every mesh into the light's pass as well was a second draw for each, hundreds a frame in a
    // fight; people, props and effects barely dent a shaft. They go in as the pass's own render list (as a
    // shadow map's): the post-process's includedMeshes filter lost instanced meshes (trees, props) from
    // the main view.
    //
    // Only what covers the sun's disc matters. The pass is cleared to black and occluders draw black, so an occluder
    // changes a pixel only where it hides the disc: everything else is black on black. Each frame the pass draws the
    // disc and only the occluders whose bounds reach the narrow cone from the camera to the disc (SUN_CONE: the disc's
    // own size and a margin), and with the disc out of view the disc alone. The same picture, without the hundreds of
    // draws the whole list was (St. Jasper's: about 700 a frame, as many as the main view).
    const pass = rays.getPass();
    const scene = this.scene;
    const camera = this.camera;
    let occluders: AbstractMesh[] = [disc];
    const near: AbstractMesh[] = [disc];
    const sunOnly: AbstractMesh[] = [disc];
    const toSun = new Vector3();
    let inView = true;
    let nearFrame = -1;
    // (A batch of copies goes in only if one of them covers the sun: sideCopies.ts.)
    const copies = perfOn('sidecopies') ? new SunCopies() : null;
    pass.getCustomRenderList = () => {
      if (warmAll) return occluders;
      if (!inView) return sunOnly;
      const frame = scene.getFrameId();
      if (frame === nearFrame) return near;
      nearFrame = frame;
      near.length = 1;
      const p = camera.globalPosition;
      copies?.from(p, toSun);
      for (const m of occluders) if (m !== disc && !m.isDisposed() && coversSun(m, p, toSun) && (!copies || copies.covers(m))) near.push(m);
      return near;
    };
    // The warm-up (warmDraw): every occluder at once, so each kind's program for this pass (instanced, thin-instanced,
    // alpha-tested, skinned) is built at the loading gate, not the first time one covers the sun mid-play (AS-B5: 2-3 a
    // High match; e2e warmvariants2).
    let warmAll = false;
    const collect = () => {
      const list: AbstractMesh[] = [disc];
      for (const m of scene.meshes) {
        if (m === disc || !m.isEnabled() || m.renderingGroupId !== 0 || (m.metadata as { effect?: boolean } | null)?.effect) continue;
        // Shadow-only stand-ins (layer mask 0: trees' and props' shadow copies, your own body's): no camera draws them,
        // and what they stand in for is in this list itself, so they were a second draw of the same shape.
        if (m.layerMask === 0) continue;
        // While warming, skinned meshes of any size too: skinning is a program of its own, and the warm-up's bodies
        // (view.ts prewarm) may fall under the size cut that a match's bodies pass (e2e warmvariants2).
        if (m.getBoundingInfo().boundingSphere.radiusWorld >= OCCLUDER_RADIUS || (warmAll && m.skeleton)) list.push(m);
      }
      occluders = list;
      pass.renderList = list;
    };
    let next = 0;
    // The disc rides with the camera, far out along the way to the sun.
    this.observer = scene.onBeforeRenderObservable.add(() => {
      sun.direction.normalizeToRef(toSun).scaleInPlace(-1);
      disc.position.copyFrom(camera.globalPosition).addInPlace(toSun.scale(SUN_DISTANCE));
      // The level is built over the first seconds and doors and destructibles change it: look again every couple of
      // seconds (by the clock: every 120 frames was a minute in a slow software render).
      const now = performance.now();
      if (now >= next) {
        next = now + OCCLUDER_REFRESH_MS;
        collect();
      }
      inView = sunInView(camera, toSun);
    });
    if (reached) {
      const reach = { x: 0, y: 0 };
      rays.onApplyObservable.add((effect) => {
        sunReach(camera, toSun, Math.asin(SUN_DIAMETER / 2 / SUN_DISTANCE), pass.getSize().height, reach);
        effect.setFloat2('sunReach', reach.x, reach.y);
      });
    }
    this.rays = rays;
    this.warmShafts = (on) => {
      warmAll = on;
      collect();
    };
  }

  /**
   * The loading gate's warm-up (view.ts prewarm): from now until the returned end, the sun shafts' pass draws every
   * occluder (not only those covering the sun), building its programs for every kind of occluder. No shafts (not High,
   * more than one view, no sun): nothing to do.
   */
  warmDraw(): () => void {
    const warm = this.warmShafts;
    if (!warm) return () => {};
    warm(true);
    return () => warm(false);
  }
}
