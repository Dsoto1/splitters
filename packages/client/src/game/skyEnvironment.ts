import type { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Mesh as MeshClass } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { SphericalPolynomial } from '@babylonjs/core/Maths/sphericalPolynomial';
// The probe itself (its side effect gives the scene its list of probes).
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { fillLevel } from './indoorFill.ts';
import { ease } from './reduceFlashing.ts';
import { skyEnvironmentTextures } from './reflections.ts';

/**
 * Metal and glossy surfaces reflect the sky (docs/LOOK.md, "Sky reflections"). The map's sky picture (at a time of day,
 * the two pictures the sky blends, as the sky boxes draw them) is drawn once into a small cube, with the ground's
 * bounced light below the horizon; its mip levels are the pre-filter (a rough surface reads a smaller, blurrier level).
 * The cube is the scene's environment texture, so every PBR material (guns, vehicles, car paint, props, rock) reflects
 * it. Reflections only: its diffuse part (spherical harmonics) is zero, the sky light (hemispheric) still lights the
 * world as before. Drawn again only when the sky changes (the day cycle's blend in steps of 1/48, the smoke greying
 * it, a new map); under a roof (the indoor fill's ray up) its strength eases down so rooms don't glow with sky.
 */
export const SKY_ENVIRONMENT = {
  /** The cube's face size by graphics setting (0: none; Low keeps the guns' painted gradient, weaponFinish.ts). */
  size: { low: 0, medium: 32, high: 64 } as Record<GraphicsQuality, number>,
  /** Under a device texture cap (iPads, iPhones, small-memory browsers: deviceBudget.ts) at most this. */
  cappedSize: 32,
  /**
   * The reflections' strength in the open: above 1 because the sky pictures are plain photos (a real sky is several
   * times brighter than the ground it lights; at 1 a steel gun read duller than the painted gradient it had). With
   * Reduce flashing on a little less (a sun glint on a moving gun stays softer).
   */
  strength: 1.6,
  safeStrength: 1.4,
  /** Under a roof the reflections keep this share of their strength (rooms don't glow with sky; metal isn't black). */
  indoor: 0.35,
  /** How often (s) the camera looks up for a roof and the sky is compared with what the cube holds. */
  every: 0.25,
  /** The day cycle's blend is redrawn in steps this size (1/48: under a 2 % change per redraw, never seen as a step). */
  blendStep: 1 / 48,
  /** How fast the strength may change a second (fill and strength both eased: nothing jumps between frames). */
  rate: 0.9,
  /** The ground's bounced light below the horizon, times the sky light's strength. */
  ground: 0.55,
} as const;

/** The cube's face size for a graphics setting under a device cap (0: no sky reflections). */
export function environmentSize(quality: GraphicsQuality, cap: number | null): number {
  const size = SKY_ENVIRONMENT.size[quality];
  return size > 0 && cap !== null ? Math.min(size, SKY_ENVIRONMENT.cappedSize) : size;
}

/** The reflections' strength: `indoor` 0 in the open, 1 under a roof (eased by the caller). */
export function environmentLevel(indoor: number, reduce: boolean): number {
  const k = Math.max(0, Math.min(1, indoor));
  const open = reduce ? SKY_ENVIRONMENT.safeStrength : SKY_ENVIRONMENT.strength;
  return open * (1 - (1 - SKY_ENVIRONMENT.indoor) * k);
}

/** A sky box as the cube copies it: its picture, how much of it shows over the one before (1: all), its brightness. */
export interface SkyLayer {
  texture: BaseTexture;
  alpha: number;
  level: number;
}

const q = (x: number, step: number) => Math.round(x / step);

/**
 * What the cube holds, as a key: the pictures, the blend in steps of `blendStep`, their brightness, the clear colour
 * (a sky without a picture) and the ground's light, in 1/64ths. The cube is drawn again only when it changes.
 */
export function skySignature(layers: readonly SkyLayer[], clear: { r: number; g: number; b: number }, ground: number): string {
  const step = SKY_ENVIRONMENT.blendStep;
  const parts = layers.map((l) => `${l.texture.uniqueId}:${q(l.alpha, step)}:${q(l.level, 1 / 64)}`);
  parts.push(`${q(clear.r, 1 / 64)},${q(clear.g, 1 / 64)},${q(clear.b, 1 / 64)}`, `${q(ground, 1 / 64)}`);
  return parts.join('|');
}

/** The probe's own meshes: never drawn by the game's cameras (layer mask 0), only into the cube (its render list). */
interface ProbeParts {
  boxes: [Mesh, Mesh];
  ground: Mesh;
  groundMat: StandardMaterial;
  materials: StandardMaterial[];
}


export class SkyEnvironment {
  private readonly probe: ReflectionProbe;
  private readonly parts: ProbeParts;
  private signature = '';
  private indoor = 0;
  private covered = false;
  private strength = -1;
  private lastCheck = -Infinity;
  private lastAt = 0;
  /** Times the sky changed and the cube was asked to draw again (tests, the perf readout). */
  redraws = 0;
  /** The cube has been drawn at least once. */
  private drawn = false;

  constructor(
    private readonly scene: Scene,
    size: number,
    /** The sky boxes now drawn (backdrop.ts skyBoxes: the picture, then the one blended over it), in drawing order. */
    private readonly skyBoxes: () => readonly Mesh[],
    /** Whether a roof is over the camera now (the indoor fill's ray). */
    private readonly roofOver: () => boolean,
    private readonly reduce: () => boolean,
  ) {
    this.probe = new ReflectionProbe('skyEnvironment', size, scene, true, false, false);
    const rtt = this.probe.cubeTexture;
    rtt.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    // Reflections only: a zero spherical polynomial, marked worked out, so Babylon never reads the cube back to make one
    // (a GPU read-back each time) and the sky light (hemispheric) stays the only sky light on the world. Set as soon as
    // the cube's GPU texture exists, and again before each draw (a lost context makes it afresh).
    this.zeroPolynomial();
    rtt.onBeforeBindObservable.add(() => this.zeroPolynomial());
    rtt.onAfterRenderObservable.add(() => void (this.drawn = true));
    this.parts = this.makeParts();
    this.probe.renderList!.push(...this.parts.boxes, this.parts.ground);
    skyEnvironmentTextures.add(rtt);
    rtt.level = 0;
    // Set once, before the match's materials compile, and kept: switching it on and off would recompile every PBR shader.
    scene.environmentTexture = rtt;
    scene.customRenderTargets.push(rtt);
  }

  private zeroPolynomial(): void {
    const internal = this.probe.cubeTexture.getInternalTexture() as unknown as { _sphericalPolynomial: SphericalPolynomial | null; _sphericalPolynomialComputed: boolean } | null;
    if (!internal || internal._sphericalPolynomialComputed) return;
    internal._sphericalPolynomial = new SphericalPolynomial();
    internal._sphericalPolynomialComputed = true;
  }

  get texture(): RenderTargetTexture {
    return this.probe.cubeTexture;
  }

  /** The reflections' strength now (0 while the cube is first drawn). */
  get level(): number {
    return this.probe.cubeTexture.level;
  }

  private makeParts(): ProbeParts {
    const scene = this.scene;
    // The cube is drawn as the sky picture is, with no grade: the PBR materials grade what they reflect, once.
    const raw = new ImageProcessingConfiguration();
    raw.isEnabled = false;
    const mat = (name: string) => {
      const m = new StandardMaterial(name, scene);
      m.disableLighting = true;
      m.fogEnabled = false;
      m.backFaceCulling = false;
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.imageProcessingConfiguration = raw;
      return m;
    };
    const box = (order: number) => {
      const b = CreateBox(`skyEnvironment_box${order}`, { size: 10 - order * 0.2, sideOrientation: MeshClass.BACKSIDE }, scene);
      b.material = mat(`skyEnvironment_boxMat${order}`);
      if (order) b.alphaIndex = 1;
      return b;
    };
    const boxes: [Mesh, Mesh] = [box(0), box(1)];
    const groundMat = mat('skyEnvironment_groundMat');
    const ground = CreateGround('skyEnvironment_ground', { width: 10, height: 10 }, scene);
    ground.position.y = -1;
    ground.material = groundMat;
    for (const m of [...boxes, ground]) {
      m.layerMask = 0;
      m.isPickable = false;
      m.applyFog = false;
      m.doNotSyncBoundingInfo = true;
      m.alwaysSelectAsActiveMesh = false;
    }
    return { boxes, ground, groundMat, materials: [boxes[0].material as StandardMaterial, boxes[1].material as StandardMaterial, groundMat] };
  }

  /** The sky's layers now, from its boxes (a hidden or see-through-at-nothing box is left out). */
  private layers(): SkyLayer[] {
    const out: SkyLayer[] = [];
    for (const b of this.skyBoxes()) {
      if (!b.isEnabled() || !b.isVisible) continue;
      const m = b.material as StandardMaterial | null;
      const tex = m?.reflectionTexture;
      if (!m || !tex || m.alpha <= 0.001) continue;
      out.push({ texture: tex, alpha: m.alpha, level: tex.level });
    }
    return out.slice(-2);
  }

  /** Once a frame: the cube follows the sky (a few times a second), its strength eases with the roof over you. */
  update(now: number): void {
    const dt = this.lastAt ? Math.min(0.25, (now - this.lastAt) / 1000) : 0;
    this.lastAt = now;
    if ((now - this.lastCheck) / 1000 >= SKY_ENVIRONMENT.every) {
      this.lastCheck = now;
      this.covered = this.roofOver();
      this.follow();
    }
    this.indoor = fillLevel(this.indoor, this.covered, dt);
    const rtt = this.probe.cubeTexture;
    // Until the cube is first drawn it reflects nothing; then its strength comes up eased (no frame jumps).
    const want = this.drawn ? environmentLevel(this.indoor, this.reduce()) : 0;
    this.strength = this.strength < 0 ? 0 : ease(this.strength, want, dt, SKY_ENVIRONMENT.rate);
    if (Math.abs(rtt.level - this.strength) > 1e-4) rtt.level = this.strength;
  }

  /** Copy the sky into the probe's boxes and draw the cube again when it changed. */
  private follow(): void {
    const layers = this.layers();
    const hemi = this.scene.getLightByName('hemi') as HemisphericLight | null;
    const groundLight = (hemi?.intensity ?? 0.6) * SKY_ENVIRONMENT.ground * (layers[0]?.level ?? 1);
    const clear = this.scene.clearColor;
    const sig = skySignature(layers, clear, groundLight);
    if (sig === this.signature) return;
    this.signature = sig;
    const [base, blend] = this.parts.boxes;
    const show = (box: Mesh, layer: SkyLayer | undefined, alpha: number) => {
      box.setEnabled(!!layer);
      if (!layer) return;
      const m = box.material as StandardMaterial;
      if (m.reflectionTexture !== layer.texture) m.reflectionTexture = layer.texture;
      // The sky's own picture brightness (its `level`, read by the material through the texture) is the sky's own.
      m.alpha = alpha;
    };
    const one = layers.length === 1;
    show(base, layers[0], 1);
    show(blend, one ? undefined : layers[1], Math.min(0.999, layers[1]?.alpha ?? 0));
    const bounce = (hemi?.groundColor ?? new Color3(0.5, 0.47, 0.43)).scale(groundLight);
    this.parts.groundMat.emissiveColor.copyFrom(bounce);
    this.probe.cubeTexture.resetRefreshCounter();
    this.redraws++;
  }

  dispose(): void {
    const rtt = this.probe.cubeTexture;
    const i = this.scene.customRenderTargets.indexOf(rtt);
    if (i >= 0) this.scene.customRenderTargets.splice(i, 1);
    if (this.scene.environmentTexture === rtt) this.scene.environmentTexture = null;
    for (const m of [...this.parts.boxes, this.parts.ground]) m.dispose();
    for (const m of this.parts.materials) m.dispose();
    this.probe.dispose();
  }
}
