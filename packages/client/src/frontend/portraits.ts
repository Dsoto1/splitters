import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { offscreenCamera, offscreenProjection } from './offscreen.ts';
import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CharacterLibrary } from '../content/characters.ts';
import { CharacterAnimator } from '../game/characterAnimator.ts';
import { CreatureLibrary } from '../content/creatures.ts';
import { CreatureAnimator } from '../game/creatureAnimator.ts';
import { isCreature, npcLookRole } from '@tiletrigger/shared';
import { loadWeaponTable } from '../weaponTableLoader.ts';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import type { CharacterInstance, Clip } from '../content/characters.ts';
import type { ModelLibrary } from '../content/models.ts';
import { SHIPPED_PORTRAITS } from './portraitIndex.ts';
import { IPHONE_BUDGET_MB, thisDevice } from '../game/deviceBudget.ts';
import { directionAngles, portraitCamera, type PortraitFraming } from '../../../../tools/content/portrait-framing.mjs';

export type { PortraitFraming };

const SIZE = 256;

/**
 * The close-up behind a look nobody painted (still(), for design/stage.ts): as large as this, in the stage's own shape (985 × 750), with the
 * portrait's middle where the paintings have their faces: so far from the picture's own middle, in halves of it (43 % across, 40 % down).
 */
const STILL = { width: 960, height: 731, x: -0.14, y: 0.2 };
/** Close-ups drawn before what they have loaded goes again. A look's model is about 8 MB on the graphics card, and a library never lets go of one. */
const STILLS = 6;

/**
 * A look's own portrait framing, where the default (head and shoulders, three-quarter from its left, framed from the
 * neck to the top of the model) leaves its face off centre or hidden: `from`, where the camera sits from the face
 * (x the character's left, z its front; the default is (0.26, 0.05, 1)); `aim`, a nudge of the aim point (m; every
 * portrait body is built at its full 1.8 m); `zoom`, the frame's size against the default (more than 1 shows more round the head).
 */
export interface PortraitView {
  from?: [number, number, number];
  aim?: [number, number, number];
  zoom?: number;
}

/** Looks whose face the default view hides or leaves off centre (tools/content/capture-portraits.mjs ships them). */
const PORTRAIT_VIEWS: Record<string, PortraitView> = {
  // The Roster Board's thumbnail flags (owner, 2026-11-01): faces cut off, low in the frame or hidden.
  // (Bandit had a wider view here for his old model's ears and snout; the raccoon hacker model of 2026-11-22 frames by default.)
  // Wide heads and long snouts (Boglurker's crocodile, a frog) filled the frame edge to edge.
  'core.boglurker': { aim: [0, 0.02, 0], zoom: 1.45 },
  'core.croakley': { zoom: 1.4 },
  // Cool Hands Rex's long snout and shades ran off the frame; Fishy Fred's face sits low on the front of the fish, its
  // tail curled up over its back: wider, the aim down onto the face.
  'core.trex': { zoom: 1.15 },
  'core.fishyfred': { aim: [0, -0.06, 0], zoom: 1.25 },
  // Sir Galloway's visor: from a little below, into the helmet.
  'core.galloway': { from: [0.26, -0.2, 1], zoom: 0.9 },
  // Grizzelda's hat brim hid her face from above: from below, the aim down onto her face.
  'core.grizzelda': { from: [0.2, -0.35, 1], aim: [0, -0.08, 0.03], zoom: 1.1 },
  // Lancer Mei's tall helmet puts the face at the bottom: aim down onto it, a little closer.
  'core.mei': { aim: [0, -0.1, 0], zoom: 0.85 },
};

/**
 * The framing a look is drawn with: the owner's own (the Character Manager's Portrait tab: `portrait` in its manifest,
 * portraitFraming.generated.ts), else null (automatic: head and shoulders, PORTRAIT_VIEWS's tweaks).
 */
export function savedFraming(look: string): PortraitFraming | null {
  return framings?.[look] ?? null;
}

/**
 * The owner's framings, loaded with the first portrait drawn live (a dynamic import: 233 framings kept out of the
 * menu's first JS, docs/LOADING.md); savedFraming reads them once loaded.
 */
let framings: Readonly<Record<string, PortraitFraming>> | null = null;
let framingsLoad: Promise<void> | null = null;
export function loadFramings(): Promise<void> {
  framingsLoad ??= import('./portraitFraming.generated.ts').then((m) => {
    framings = m.PORTRAIT_FRAMING;
  });
  return framingsLoad;
}

/** The automatic framing's aim point and distance for one posed body, and the automatic framing as numbers. */
export interface PortraitBase {
  /** The camera target before a framing's offset (m, world). */
  target: [number, number, number];
  /** The automatic distance (a framing's `distance` 1). */
  dist: number;
  /** The automatic framing (PORTRAIT_VIEWS's tweak for the look included), as the Portrait tab starts from. */
  auto: PortraitFraming;
}

/** A look held open for the Portrait tab: posed once, drawn again for every turn, zoom and pan (`draw`). */
export interface PortraitStage {
  readonly look: string;
  /** The animation clips it has (for the "a frame of an animation" pose). */
  readonly clips: readonly string[];
  /** Each clip's length (s). */
  readonly clipSeconds: Readonly<Record<string, number>>;
  /** The automatic framing (Reset to automatic) and its aim point and distance. */
  readonly base: PortraitBase;
  /**
   * Render it with a framing: RGBA pixels, bottom row first, `size` square. `wide` > 1 widens the view round the
   * portrait's crop (the crop is the middle 1/wide of the picture); 1 is exactly the portrait.
   */
  draw(framing: PortraitFraming, size: number, wide?: number): Promise<Uint8Array>;
  dispose(): void;
}

/** Creatures framed on the top share of their body instead of whole (owner, 2026-11-03: "zoom in on the imp thumbnail"). */
const CREATURE_TOPS: Partial<Record<string, number>> = { imp: 0.42 };

/**
 * Character portraits rendered from our own 3D characters (never painted
 * art): each look is built in a private scene, framed head and shoulders,
 * rendered once into a texture and kept as a PNG data URL. Renders run one at
 * a time so the menus never stall.
 */
export class PortraitRenderer {
  private readonly scene: Scene;
  private readonly camera: FreeCamera;
  private readonly lib: CharacterLibrary;
  private readonly creatures: CreatureLibrary;
  private readonly cache = new Map<string, Promise<string>>();
  private queue: Promise<unknown> = Promise.resolve();
  private models: Promise<ModelLibrary> | null = null;
  private stageToken = 0;
  /** Draws the close-ups (still) in a scene of its own, which can be thrown away, and how many it has drawn. */
  private closeUps: PortraitRenderer | null = null;
  private drawn = 0;

  constructor(engine: AbstractEngine) {
    this.scene = new Scene(engine);
    // Never draws to the screen: only into the portrait texture.
    this.scene.autoClear = false;
    this.scene.autoClearDepthAndStencil = false;
    // Renders between the app's frames: never onto the screen (see offscreenCamera).
    this.scene.activeCamera = offscreenCamera(this.scene, 'portraitHidden');
    this.camera = new FreeCamera('portraitCam', new Vector3(0, 1.6, 1), this.scene);
    this.camera.fov = 0.42;
    this.camera.minZ = 0.02;
    // The texture is square: never take the aspect ratio from the screen (that squashed faces).
    this.camera.freezeProjectionMatrix(offscreenProjection(engine, this.camera.fov, 1, 0.02, 50));
    const hemi = new HemisphericLight('portraitHemi', new Vector3(0, 1, 0.5), this.scene);
    hemi.intensity = 0.7;
    hemi.groundColor = new Color3(0.12, 0.14, 0.2);
    const key = new DirectionalLight('portraitKey', new Vector3(-0.5, -0.4, -1), this.scene);
    key.intensity = 1.05;
    const rim = new PointLight('portraitRim', new Vector3(0.8, 2, -0.8), this.scene);
    rim.diffuse = Color3.FromHexString('#00d1ff');
    rim.intensity = 6;
    this.lib = new CharacterLibrary(this.scene);
    this.creatures = new CreatureLibrary(this.scene);
  }

  /**
   * A portrait of a look (an image URL): the one shipped with the site when
   * there is one (portraitIndex.ts: instant, cached by the browser), else
   * rendered here (a PNG data URL).
   */
  get(look: string): Promise<string> {
    const shipped = SHIPPED_PORTRAITS[look];
    if (shipped) return Promise.resolve(`${import.meta.env.BASE_URL}portraits/${shipped}`);
    return this.renderLive(look);
  }

  /**
   * Render a portrait here even when one is shipped (tools/content/capture-portraits.mjs makes the shipped ones with
   * it), with the owner's saved framing for the look when it has one (savedFraming), else the automatic one.
   * `framing`: try another framing (the Portrait tab's preview), not kept.
   */
  renderLive(look: string, framing?: PortraitFraming): Promise<string> {
    if (framing) return this.run(() => this.render(look, framing));
    let p = this.cache.get(look);
    if (!p) {
      p = this.run(async () => {
        await loadFramings();
        return this.render(look, savedFraming(look) ?? undefined);
      });
      p.catch(() => this.cache.delete(look));
      this.cache.set(look, p);
    }
    return p;
  }

  /** One job at a time on the shared scene and camera (renders, stage draws). */
  private run<T>(job: () => Promise<T>): Promise<T> {
    const p = this.queue.then(job);
    this.queue = p.catch(() => undefined);
    return p;
  }

  /**
   * A look's close-up for behind its live figure on the character page's stage (design/stage.ts), where it has no painting: posed and seen as
   * in its portrait, in the wide picture STILL says. Drawn anew each time. Null: no longer `wanted` (asked before each step that takes a
   * while), or a device whose memory a second copy of the model would strain (an iPhone, 2 GB and less).
   */
  still(look: string, wanted: () => boolean): Promise<Blob | null> {
    if (thisDevice().gpuBudgetMB === IPHONE_BUDGET_MB) return Promise.resolve(null);
    return this.run(async () => {
      if (!wanted()) return null;
      await loadFramings();
      if (this.drawn >= STILLS) this.clear();
      this.drawn++;
      const r = (this.closeUps ??= new PortraitRenderer(this.scene.getEngine()));
      return r.render(look, savedFraming(look) ?? undefined, async (meshes) => (wanted() ? r.wide(meshes, wanted) : null));
    });
  }

  /** The character page goes: nothing its close-ups loaded stays on the graphics card. */
  rest(): void {
    void this.run(async () => this.clear());
  }

  private clear(): void {
    this.closeUps?.dispose();
    this.closeUps = null;
    this.drawn = 0;
  }

  /** `framing`: the owner's (or a tried one); left out, the automatic framing. `draw`: what makes the picture once the camera stands (the portrait's square). */
  private render(look: string, framing?: PortraitFraming): Promise<string>;
  private render<T>(look: string, framing: PortraitFraming | undefined, draw: (meshes: AbstractMesh[]) => Promise<T>): Promise<T>;
  private async render(look: string, framing?: PortraitFraming, draw: (meshes: AbstractMesh[]) => Promise<unknown> = (meshes) => this.snap(meshes)): Promise<unknown> {
    const role = npcLookRole(look);
    if (role && isCreature(role)) return this.renderCreature(role, draw);
    if (role) return this.renderSoldier(look, draw);
    const { ch, anim, extra } = await this.posed(look, framing?.pose ?? 'idle', framing?.clip, framing?.time, 'portrait');
    try {
      const base = this.base(look, ch);
      this.place(this.camera, base, framing ?? base.auto);
      return await draw([...ch.meshes, ...extra]);
    } finally {
      anim.dispose(); // also disposes the character (and what it holds)
    }
  }

  /**
   * A look built and posed for its portrait: idle (settled into the idle stance, arms down: the automatic pose), bind
   * (the model as built), menu (the menu's idle with its weapon in hand: its thematic loadout's last, else the rifle)
   * or a clip's frame (`time` seconds in). Every character faces the portrait camera (on +Z) as built. (They used to be
   * turned round: with the depth test reversed (see offscreenProjection) a character seen from behind showed its face
   * through its head.) Its clips are paused once posed, so every draw shows the same moment.
   */
  private async posed(look: string, pose: PortraitFraming['pose'], clip: string | undefined, time: number | undefined, name: string): Promise<{ ch: CharacterInstance; anim: CharacterAnimator; extra: AbstractMesh[] }> {
    const ch = await this.lib.create({ look }, name);
    const anim = new CharacterAnimator(this.scene, ch);
    const extra: AbstractMesh[] = [];
    try {
      if (pose === 'menu') {
        const own = thematicLoadout(look);
        // The weapon table loads apart from the menu's first JS (weaponTableLoader.ts, docs/LOADING.md).
        const { getWeapon } = await loadWeaponTable();
        const w = getWeapon(own?.[own.length - 1] ?? 'core.rifle');
        if (!w.offhand) {
          this.models ??= import('../content/models.ts').then((m) => new m.ModelLibrary(this.scene));
          const node = await (await this.models).instantiate(w.view.model, `${name}Held`).catch(() => null);
          if (node) {
            anim.hold(node, w.view.hold);
            extra.push(...node.getChildMeshes());
          }
        }
      }
      if (pose !== 'bind') {
        // Settle into the idle stance (arms down) rather than the bind T-pose; the menu's a little head-up, as it stands.
        const pitch = pose === 'menu' ? 0.08 : 0.05;
        for (let i = 0; i < 8; i++) {
          anim.update(0.1, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch, celebrate: false });
          this.scene.render();
        }
      }
      const groups = new Set(ch.clips.values());
      if (pose === 'bind') for (const g of groups) g.stop();
      const g = pose === 'clip' && clip ? ch.clips.get(clip as Clip) : undefined;
      if (g) {
        for (const o of groups) if (o !== g) o.stop();
        const fps = g.targetedAnimations[0]?.animation.framePerSecond ?? 30;
        g.start(true, 1, g.from, g.to);
        g.setWeightForAllAnimatables(1);
        g.goToFrame(Math.min(g.to, g.from + (time ?? 0) * fps));
        g.pause();
        this.scene.render();
      } else for (const o of groups) if (o.isPlaying) o.pause();
      ch.root.computeWorldMatrix(true);
      for (const n of ch.root.getDescendants(false)) (n as TransformNode).computeWorldMatrix?.(true);
      return { ch, anim, extra };
    } catch (e) {
      anim.dispose();
      throw e;
    }
  }

  /** The automatic framing of a posed body (head and shoulders; a body without a head joint whole). */
  private base(look: string, ch: CharacterInstance): PortraitBase {
    const head = ch.joints.get('Head');
    if (!head) {
      const b = this.bodyFrame(ch.meshes);
      return { target: b.at, dist: b.dist, auto: { ...directionAngles(b.from), distance: 1, offset: [0, 0, 0], pose: 'idle' } };
    }
    const view = PORTRAIT_VIEWS[look];
    const { max } = bounds(ch.meshes);
    const h = head.getAbsolutePosition();
    const neck = ch.joints.get('neck_01')?.getAbsolutePosition() ?? h.subtract(new Vector3(0, 0.12, 0));
    // Neck to the top of the model: about a head; never a sliver, never the whole body (a tall hat, raised ears).
    const span = Math.min(0.75, Math.max(0.2, max.y - neck.y));
    const at = new Vector3(h.x, neck.y + span * 0.45, h.z);
    // The frame shows about 1.7 heads: the head, the neck, the top of the shoulders.
    const dist = (span * 1.7) / (2 * Math.tan(this.camera.fov / 2));
    // The camera looks a little below the aim point (the shoulders under the chin).
    const target = at.add(new Vector3(0, -span * 0.06, 0));
    const from = (view?.from ? Vector3.FromArray(view.from) : new Vector3(0.26, 0.05, 1)).normalizeToNew();
    const aim = view?.aim ? Vector3.FromArray(view.aim) : Vector3.Zero();
    // The automatic camera: `from` at the (zoomed) distance from the aim point, nudged by the view's aim; as numbers
    // round the target, so the Portrait tab starts from exactly what ships.
    const d = at.add(aim).add(from.scale(dist * (view?.zoom ?? 1))).subtract(target.add(aim));
    return { target: [target.x, target.y, target.z], dist, auto: { ...directionAngles([d.x, d.y, d.z]), distance: d.length() / dist, offset: [aim.x, aim.y, aim.z], pose: 'idle' } };
  }

  /** Put a camera where a framing puts it. */
  private place(camera: FreeCamera, base: PortraitBase, framing: PortraitFraming): void {
    const { position, target } = portraitCamera(base.target, base.dist, framing);
    camera.position.copyFromFloats(...position);
    camera.setTarget(Vector3.FromArray(target));
  }

  /**
   * Hold a look open for the Portrait tab (see PortraitStage): built and posed as its portrait is, drawn into a texture
   * for each change. Opening another (or the same with another pose) closes the last.
   */
  openStage(look: string, pose: Pick<PortraitFraming, 'pose' | 'clip' | 'time'> = { pose: 'idle' }): Promise<PortraitStage> {
    const token = ++this.stageToken;
    return this.run(async () => {
      const { ch, anim, extra } = await this.posed(look, pose.pose, pose.clip, pose.time, `portraitStage${token}`);
      const base = this.base(look, ch);
      const meshes = withoutLodLevels([...ch.meshes, ...extra]);
      await this.ready(meshes);
      const cams = new Map<number, FreeCamera>();
      const rtts = new Map<number, RenderTargetTexture>();
      let closed = false;
      const camFor = (wide: number) => {
        let c = cams.get(wide);
        if (!c) {
          c = new FreeCamera(`portraitStageCam${token}_${wide}`, Vector3.Zero(), this.scene);
          c.fov = 2 * Math.atan(Math.tan(this.camera.fov / 2) * wide);
          c.minZ = 0.02;
          c.freezeProjectionMatrix(offscreenProjection(this.scene.getEngine(), c.fov, 1, 0.02, 50));
          cams.set(wide, c);
        }
        return c;
      };
      const rttFor = (size: number) => {
        let r = rtts.get(size);
        if (!r) {
          r = new RenderTargetTexture(`portraitStageRT${token}_${size}`, size, this.scene, false);
          r.renderList = meshes;
          r.clearColor = new Color4(0, 0, 0, 0);
          rtts.set(size, r);
        }
        return r;
      };
      const stage: PortraitStage = {
        look,
        clips: [...ch.clips.keys()].filter((k) => /^clip_[a-z0-9_]+$/.test(k)).sort(),
        clipSeconds: Object.fromEntries([...ch.clips].map(([k, g]) => [k, (g.to - g.from) / (g.targetedAnimations[0]?.animation.framePerSecond ?? 30)])),
        base,
        draw: (framing, size, wide = 1) =>
          this.run(async () => {
            if (closed) throw new Error('portrait stage closed');
            const cam = camFor(wide);
            this.place(cam, base, framing);
            const rtt = rttFor(size);
            rtt.activeCamera = cam;
            this.scene.customRenderTargets.push(rtt);
            try {
              this.scene.render();
            } finally {
              this.scene.customRenderTargets.splice(this.scene.customRenderTargets.indexOf(rtt), 1);
            }
            const px = (await rtt.readPixels()) as Uint8Array | null;
            if (!px) throw new Error('portrait stage draw failed');
            return px;
          }),
        dispose: () => {
          if (closed) return;
          closed = true;
          void this.run(async () => {
            for (const r of rtts.values()) r.dispose();
            for (const c of cams.values()) c.dispose();
            anim.dispose();
          });
        },
      };
      return stage;
    });
  }

  /** A creature skin, framed on the upper part of its posed body (they share no head joint). */
  private async renderCreature<T>(kind: Parameters<CreatureLibrary['create']>[0], draw: (meshes: AbstractMesh[]) => Promise<T>): Promise<T> {
    const ch = await this.creatures.create(kind, 'portraitCreature');
    const anim = new CreatureAnimator(this.scene, ch);
    try {
      for (let i = 0; i < 8; i++) {
        anim.update(0.1, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0, celebrate: false });
        this.scene.render();
      }
      this.frameBody(ch.meshes, CREATURE_TOPS[kind]);
      return await draw(ch.meshes);
    } finally {
      anim.dispose();
    }
  }

  /** A soldier NPC skin (the mannequin), framed the same way. */
  private async renderSoldier<T>(look: string, draw: (meshes: AbstractMesh[]) => Promise<T>): Promise<T> {
    const ch = await this.lib.create({ look }, 'portraitSoldier');
    const anim = new CharacterAnimator(this.scene, ch);
    try {
      for (let i = 0; i < 8; i++) {
        anim.update(0.1, { speed: 0, moveAngle: 0, airborne: false, alive: true, pitch: 0.05, celebrate: false });
        this.scene.render();
      }
      ch.root.computeWorldMatrix(true);
      for (const n of ch.root.getDescendants(false)) (n as TransformNode).computeWorldMatrix?.(true);
      this.frameHead(look, ch);
      return await draw(ch.meshes);
    } finally {
      anim.dispose();
    }
  }

  /**
   * Head and shoulders, whatever the body: from the neck joint up to the top
   * of the posed model (hair, a hat, an otter's ears), centred on the head
   * joint, seen three-quarter from the front (base(): the automatic framing).
   * Bodies that aren't human-shaped (the otter, the cat, big helmets) frame as
   * well as people do, because nothing assumes a head 1.8 m up.
   */
  private frameHead(look: string, ch: CharacterInstance): void {
    const base = this.base(look, ch);
    this.place(this.camera, base, base.auto);
  }

  /** A creature (or anything without a head joint), whole, seen three-quarter from the front: they come in every shape. */
  private bodyFrame(meshes: AbstractMesh[], top?: number): { at: [number, number, number]; dist: number; from: [number, number, number] } {
    const { min, max } = bounds(meshes);
    // `top`: only the top share of the body, head and shoulders (a tall, thin creature whole is a speck in the tile).
    const h = (max.y - min.y) * (top ?? 1);
    const size = Math.min(6, Math.max(0.3, h, top ? 0 : (max.x - min.x) * 0.8, top ? 0 : (max.z - min.z) * 0.8));
    const at: [number, number, number] = [(min.x + max.x) / 2, top ? max.y - h * 0.5 : min.y + (max.y - min.y) * 0.55, (min.z + max.z) / 2];
    const dist = (size * 1.15) / (2 * Math.tan(this.camera.fov / 2));
    return { at, dist, from: [0.45, 0.25, 1] };
  }

  private frameBody(meshes: AbstractMesh[], top?: number): void {
    const b = this.bodyFrame(meshes, top);
    const auto: PortraitFraming = { ...directionAngles(b.from), distance: 1, offset: [0, 0, 0], pose: 'idle' };
    this.place(this.camera, { target: b.at, dist: b.dist, auto }, auto);
  }

  /** Wait (rendering) until the meshes' textures and shaders are ready, or 20 s. */
  private async ready(meshes: AbstractMesh[]): Promise<void> {
    const textures = meshes.flatMap((m) => (m.material ? m.material.getActiveTextures() : []));
    const deadline = performance.now() + 20000;
    while (!(textures.every((t) => t.isReady()) && meshes.every((m) => m.isReady(true))) && performance.now() < deadline) {
      this.scene.render();
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  /** Render the meshes into the portrait texture once everything is drawable; textures load and shaders compile asynchronously. */
  private async snap(all: AbstractMesh[]): Promise<string> {
    return toCanvas(await this.pixels(all, new RenderTargetTexture('portraitRT', SIZE, this.scene, false), this.camera), SIZE, SIZE).toDataURL('image/png');
  }

  /** The same view (the portrait's camera, as it stands) in STILL's wide picture. */
  private async wide(all: AbstractMesh[], wanted: () => boolean): Promise<Blob | null> {
    const { width, height } = STILL;
    const camera = new FreeCamera('portraitStillCam', this.camera.position.clone(), this.scene);
    camera.rotation.copyFrom(this.camera.rotation);
    camera.minZ = 0.02;
    camera.freezeProjectionMatrix(offscreenProjection(this.scene.getEngine(), this.camera.fov, width / height, 0.02, 50).multiply(Matrix.Translation(STILL.x, STILL.y, 0)));
    const rtt = new RenderTargetTexture('portraitStillRT', { width, height }, this.scene, false);
    rtt.samples = 4;
    try {
      const pixels = await this.pixels(all, rtt, camera);
      return wanted() ? await new Promise((r) => toCanvas(pixels, width, height).toBlob(r, 'image/webp', 0.8)) : null;
    } finally {
      camera.dispose();
    }
  }

  /** The meshes drawn into `rtt` as `camera` sees them: RGBA, bottom row first. The texture goes with it. */
  private async pixels(all: AbstractMesh[], rtt: RenderTargetTexture, camera: FreeCamera): Promise<Uint8Array> {
    const meshes = withoutLodLevels(all);
    rtt.activeCamera = camera;
    rtt.renderList = meshes;
    rtt.clearColor = new Color4(0, 0, 0, 0);
    let pixels: Uint8Array | null = null;
    try {
      await this.ready(meshes);
      this.scene.customRenderTargets.push(rtt);
      // The first frames compile shaders; draw until something shows (or give up).
      for (let attempt = 0; attempt < 12 && !covered(pixels); attempt++) {
        this.scene.render();
        await new Promise((r) => setTimeout(r, 30));
        if (attempt >= 2) pixels = (await rtt.readPixels()) as Uint8Array | null;
      }
    } finally {
      const at = this.scene.customRenderTargets.indexOf(rtt);
      if (at >= 0) this.scene.customRenderTargets.splice(at, 1);
      rtt.dispose();
    }
    if (!pixels) throw new Error('portrait render failed');
    return pixels;
  }

  dispose(): void {
    this.clear();
    this.scene.dispose();
  }
}

/**
 * The meshes without the ones that are another mesh's lower level of detail (a character part's `_lod` copy).
 * A scene draws one level of each, but a render target draws every mesh it's given: both levels together
 * fought (mosaics on faces and hoods) and the coarse copy showed through the fine one (see-through helmets).
 */
function withoutLodLevels(meshes: AbstractMesh[]): AbstractMesh[] {
  const levels = new Set<AbstractMesh>();
  for (const m of meshes) if (m instanceof Mesh) for (const l of m.getLODLevels()) if (l.mesh) levels.add(l.mesh);
  return levels.size ? meshes.filter((m) => !levels.has(m)) : meshes;
}

/** The posed (skinned) meshes' world bounds. */
function bounds(all: AbstractMesh[]): { min: Vector3; max: Vector3 } {
  const meshes = withoutLodLevels(all);
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const m of meshes) {
    m.computeWorldMatrix(true);
    m.refreshBoundingInfo({ applySkeleton: true, applyMorph: true });
    const b = m.getBoundingInfo().boundingBox;
    min.minimizeInPlace(b.minimumWorld);
    max.maximizeInPlace(b.maximumWorld);
  }
  return { min, max };
}

/** Whether a render drew the character (any opaque pixel), rather than an empty frame. */
function covered(pixels: Uint8Array | null): boolean {
  if (!pixels) return false;
  for (let i = 3; i < pixels.length; i += 64) if (pixels[i]! > 0) return true;
  return false;
}

/** RGBA pixels (bottom row first) on a canvas, the right way up. */
function toCanvas(pixels: Uint8Array, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(width, height);
  const row = width * 4;
  for (let y = 0; y < height; y++) img.data.set(pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
  g.putImageData(img, 0, 0);
  return canvas;
}
