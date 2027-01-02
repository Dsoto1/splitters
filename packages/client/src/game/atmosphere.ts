import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import { DefaultRenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/defaultRenderingPipeline';
import { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { Node } from '@babylonjs/core/node';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Rendering/geometryBufferRendererSceneComponent';
import '@babylonjs/core/PostProcesses/RenderPipeline/postProcessRenderPipelineManagerSceneComponent';
import { applyWorldGrade, loadGraphicsQuality, type GraphicsQuality } from './graphicsSettings.ts';
import { buildShadowProxies, proxyable } from './shadowProxy.ts';
import { underSmall } from './shadowFlags.ts';
import { BOX_SLACK, ShadowCache, isStaticCaster, snapAcrossLight } from './shadowCache.ts';
import { onMeshMade } from './newInScene.ts';
import { perfOn } from './perfSwitches.ts';
import { giveDepth, registerShading } from './halfShading.ts';
import { shadesPictureOf } from './shadingVeil.ts';
import { highEffects, isRenderTargetFailure, supportedSamples, thisDevice, type HighEffects } from './deviceBudget.ts';
import { isTouchDevice } from '../touchDevice.ts';
import { canCast, CasterKinds, keepStillCasterBounds } from './shadowBounds.ts';
import { SHADOWS_END, SMALL_REACH_IN, byView, castsAtDepth, castsInLayer, shadowReach, smallCasts, stillReach } from './shadowCasters.ts';
import { EyesMoved, nearestDist, sharedShadowBox } from './viewSeats.ts';
import { type ViewBudget, viewBudget } from './viewBudget.ts';

export * from './graphicsSettings.ts';

/** Half-size of the medium shadow box round the camera (metres): sharp nearby, none far away. */
const BOX = 45;
/** The medium box sits this much of its half-size ahead of the camera, where shadows are seen, not behind it. */
const AHEAD = 0.4;
/**
 * Split screen (Medium's one map shared by the seats' views; docs/SPLIT_SCREEN.md, section 8): the box grows to hold
 * every seat's own box, in steps of BOX_STEP, up to this half-size (its texels grow with it: 4.4 cm at 45 m, 13 cm
 * here); seats further apart than that leave the box with the first seat.
 */
const BOX_SHARED_MAX = 135;
const BOX_STEP = 10;
/** A caster smaller across than this many texels of its shadow map is left out of that map. */
const MIN_TEXELS = 6;
/** A mesh further down than this (m) is a source parked out of sight, not ground. */
const PARKED = 5000;

/**
 * Lighting polish for a match scene: tone mapping and colour grading, sun
 * shadows, and on high, ambient occlusion and bloom. Meshes join the shadows
 * as they're created (map, props, characters, pickups); the first-person
 * view model, the sky and the far backdrop are left out.
 */
/**
 * Small clutter props (propVisuals.ts `isSmallProp`) cast shadows only within this many metres of the camera. With
 * cheaper small casters (`?perfoff=smallcasters` not set) they start within shadowCasters.ts SMALL_REACH_IN (20 m) and
 * stop past SMALL_REACH_OUT (a band, no flicker at the line); before, a hard line at 15 m.
 */
export const SMALL_CASTER_REACH = perfOn('smallcasters') ? SMALL_REACH_IN : 15;
/** `casterlist`: the still casters are tested again by distance once the camera has moved this far (m), with this much more reach. */
const STILL_LIST_SLACK = 1;
/** Static casters are merged into shadow proxies once none has come for this long (ms): the level and props load in bursts. */
const STATIC_SETTLE_MS = 500;

/** Babylon's Material.PrePassDirtyFlag. */
const PREPASS_DIRTY = 32;

export class Atmosphere {
  private shadows: ShadowGenerator | null = null;
  private pipeline: DefaultRenderingPipeline | null = null;
  /** `cascadedepth`: moving casters only in the cascades read where their shadow lands (tools turn it off to compare). */
  casterDepthTest = true;
  private ssao: SSAO2RenderingPipeline | null = null;
  private readonly pending: AbstractMesh[] = [];
  private readonly observers: Observer<unknown>[] = [];
  /**
   * Split screen: told just before (`before`) and after each shadow map is drawn, with the camera the map follows
   * (null: the main map). The view poses a local player in third person there as that camera's view draws them
   * (GameView.setBodyBack, SP01): the maps are drawn once a frame, before any view.
   */
  shadowDraw: ((cam: Camera | null, before: boolean) => void) | null = null;

  /** Calls `shadowDraw` around each draw of `map` (one per cascade). */
  private watchShadowDraw(map: RenderTargetTexture, cam: Camera | null): void {
    map.onBeforeRenderObservable.add(() => this.shadowDraw?.(cam, true));
    map.onAfterRenderObservable.add(() => this.shadowDraw?.(cam, false));
  }

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    private readonly sun: DirectionalLight,
    private readonly viewRoot: TransformNode,
    readonly quality: GraphicsQuality = loadGraphicsQuality(),
  ) {
    applyWorldGrade(scene);
    if (quality === 'low') return;

    const webgpu = (scene.getEngine() as { isWebGPU?: boolean }).isWebGPU === true;
    if (quality === 'high') {
      const csm = new CascadedShadowGenerator(2048, sun);
      csm.numCascades = 3;
      csm.lambda = 0.85;
      csm.shadowMaxZ = SHADOWS_END;
      csm.stabilizeCascades = true;
      csm.cascadeBlendPercentage = 0.08;
      this.shadows = csm;
    } else {
      // One sharp map in a box that travels with the camera.
      sun.autoUpdateExtends = false;
      sun.autoCalcShadowZBounds = false;
      sun.orthoLeft = -BOX;
      sun.orthoRight = BOX;
      sun.orthoTop = BOX;
      sun.orthoBottom = -BOX;
      sun.shadowMinZ = 1;
      sun.shadowMaxZ = 400;
      this.shadows = new ShadowGenerator(2048, sun);
      this.observers.push(scene.onBeforeRenderObservable.add(() => this.follow()) as Observer<unknown>);
    }
    const s = this.shadows;
    s.usePercentageCloserFiltering = true;
    s.filteringQuality = quality === 'high' ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_MEDIUM;
    // Tight enough that shadows meet the things casting them (contact), loose enough to stay free of acne.
    s.bias = 0.001;
    s.normalBias = 0.014;
    s.darkness = 0.1;
    s.transparencyShadow = false;
    // Only casters that can reach the shadows: the shadow map draws its whole list every frame (no
    // culling of its own), which on a big map with 96 characters was several thousand draw calls.
    const reach = quality === 'high' ? 180 : BOX * Math.SQRT2 + BOX * AHEAD + 10;
    const near: AbstractMesh[] = [];
    /** `near` without the static casters, for a cascade that takes them from the static shadow cache this frame. */
    const nearMoving: AbstractMesh[] = [];
    let nearFrame = -1;
    // The cascades this map has (a bit each; Medium's one map is cascade 0): a static set for other cascades is left out.
    const layers = s instanceof CascadedShadowGenerator ? (1 << s.numCascades) - 1 : 1;
    // Then each map (a cascade on high) draws only the casters inside its own square, as the light sees
    // it: with three cascades every caster was drawn three times. Depth is clamped, so only the sides cut.
    // This is decided per mesh as it draws (customAllowRendering), not by giving each map a list of its own:
    // Babylon keeps instances' visibility per pass, and lists that differed by cascade lost the trees and
    // props (instances) from the main view. Instanced meshes always draw: all their copies are one call.
    const csm = s instanceof CascadedShadowGenerator ? s : null;
    const map = s.getShadowMap();
    if (map) this.watchShadowDraw(map, null);
    // Small casters casting now (the band's memory: shadowCasters.ts smallCasts).
    const banded = perfOn('smallcasters');
    const smallIn = new WeakSet<AbstractMesh>();
    // Static casters drawn only when a cascade moves (shadowCache.ts), the rest every frame on top.
    this.cache = map && perfOn('shadowcache') ? ShadowCache.attach(scene, s, csm) : null;
    const cache = this.cache;
    // The day cycle moves the light every frame; with the cache the shadows take its direction only at each shadow step
    // (holdShadowLight, sunTurned), so the cached static depth always matches the light it is looked up with.
    if (cache) {
      const own = sun.getShadowDirection.bind(sun);
      sun.getShadowDirection = (face?: number) => this.shadowDir ?? own(face);
      this.observers.push({ remove: () => void (sun.getShadowDirection = own) } as unknown as Observer<unknown>);
    }
    const stillList = perfOn('casterlist');
    const split = { version: -1, at: new Vector3(Number.NaN, 0, 0), near: [] as AbstractMesh[], nearMoving: [] as AbstractMesh[] };
    const { kinds } = this;
    const nobody: readonly AbstractMesh[] = [];
    // Split screen: the seats' cameras' places (a caster's distance is to the nearest), and whether any moved.
    const eyes: Vector3[] = [];
    const eyesMoved = new EyesMoved();
    // `casterbounds`: the cascades' depth range from the casters' box, the still casters' part kept (shadowCasters.ts).
    if (csm && perfOn('casterbounds')) keepStillCasterBounds(csm, scene, undefined, kinds);
    this.casterDepthTest = perfOn('cascadedepth');
    if (map) {
      const further: AbstractMesh[] = [];
      const furtherMoving: AbstractMesh[] = [];
      /** This frame's casters for a further view's map. */
      let nearFurther: readonly AbstractMesh[] = near;
      /** Per further seat's cache: those of them it hasn't kept in every cascade, worked out once a frame. */
      const seatMoving = new WeakMap<ShadowCache, { frame: number; list: AbstractMesh[] }>();
      /** This frame's casters (`near`, and `nearMoving` without the static ones), sorted once a frame from `list`. */
      const sortCasters = (list: readonly AbstractMesh[], length: number): void => {
        const frame = scene.getFrameId();
        if (frame === nearFrame) return;
        nearFrame = frame;
        // (Written over from the front, not emptied first: emptied lists lose their store and grow a new one in every picture.)
        let nearN = 0;
        let movingN = 0;
        const c = this.camera.globalPosition;
        const many = this.cameras.length > 1;
        if (many) {
          eyes.length = this.cameras.length;
          this.cameras.forEach((cam, i) => (eyes[i] = cam.globalPosition));
        }
        const off = this.shadowless;
        // `casterlist`: casters that never move (shadowBounds.ts CasterKinds, not small clutter) are tested again only
        // when the camera has moved STILL_LIST_SLACK metres, with that much more reach; the rest are tested every frame.
        let first: readonly AbstractMesh[] = list;
        let then = nobody;
        if (stillList) {
          kinds.look(list, frame);
          if (kinds.version !== split.version) {
            split.version = kinds.version;
            split.at.set(Number.NaN, 0, 0);
            eyesMoved.reset();
          }
          if (many ? eyesMoved.moved(eyes, STILL_LIST_SLACK) : !(Vector3.DistanceSquared(split.at, c) < STILL_LIST_SLACK * STILL_LIST_SLACK)) {
            if (many) split.at.set(Number.NaN, 0, 0);
            else split.at.copyFrom(c);
            split.near.length = 0;
            split.nearMoving.length = 0;
            for (const m of kinds.still) {
              const b = m.getBoundingInfo().boundingSphere;
              if ((many ? nearestDist(eyes, b.centerWorld.x, b.centerWorld.y, b.centerWorld.z) : Vector3.Distance(b.centerWorld, c)) - b.radiusWorld > reach + STILL_LIST_SLACK) continue;
              const mask = (m.metadata as { shadowLayers?: number } | null)?.shadowLayers;
              if (mask !== undefined && !(mask & layers)) continue;
              split.near.push(m);
              if (!(cache ? cache.isStatic(m) : isStaticCaster(m))) split.nearMoving.push(m);
            }
          }
          for (const m of split.near) if (canCast(m)) near[nearN++] = m;
          for (const m of split.nearMoving) if (canCast(m)) nearMoving[movingN++] = m;
          first = kinds.moving;
          then = kinds.clutter;
        }
        const firstN = first === list ? length : first.length;
        for (let i = 0; i < firstN + then.length; i++) {
          const m = i < firstN ? first[i]! : then[i - firstN]!;
          if (!canCast(m)) continue;
          const b = m.getBoundingInfo().boundingSphere;
          const d = (many ? nearestDist(eyes, b.centerWorld.x, b.centerWorld.y, b.centerWorld.z) : Vector3.Distance(b.centerWorld, c)) - b.radiusWorld;
          if (d > reach) continue;
          const mask = (m.metadata as { shadowLayers?: number } | null)?.shadowLayers;
          if (mask !== undefined && !(mask & layers)) continue;
          // Small clutter (grass, flowers, small rocks: propVisuals' `smallCaster`) casts only near the camera.
          if ((m.metadata as { smallCaster?: boolean } | null)?.smallCaster) {
            if (!banded) {
              if (d > SMALL_CASTER_REACH) continue;
            } else {
              const on = smallCasts(d, smallIn.has(m));
              if (on) smallIn.add(m);
              else smallIn.delete(m);
              if (!on) continue;
            }
          }
          if (off.size && underAny(m, off)) continue;
          near[nearN++] = m;
          if (!(cache ? cache.isStatic(m) : isStaticCaster(m))) nearMoving[movingN++] = m;
        }
        near.length = nearN;
        nearMoving.length = movingN;
        // Some cast into the first view's map alone, or the further views' alone (a map's forest border).
        nearFurther = byView(near, further);
        byView(nearMoving, furtherMoving);
      };
      map.getCustomRenderList = (pass, list, length) => {
        if (!list) return null;
        sortCasters(list, length);
        return cache && !cache.drawsStatic(pass) ? nearMoving : near;
      };
      // A further seat's own cascades (setCameras) take the same casters. One that keeps its still shadows (`from`) casts as
      // the first view's does, one that can't takes what is meant for a view that draws every caster every frame (byView).
      // Into a cascade that starts from its kept depth only those it hasn't kept: its squares are its own, so what rests
      // in one of them may still be on its way into another seat's.
      this.castersNow = (from, pass) => {
        const list = map.renderList;
        if (list) sortCasters(list, list.length);
        if (!from) return nearFurther;
        if (from.drawsStatic(pass)) return near;
        let own = seatMoving.get(from);
        if (!own) seatMoving.set(from, (own = { frame: -1, list: [] }));
        if (own.frame !== nearFrame) {
          own.frame = nearFrame;
          own.list.length = 0;
          for (const m of near) if (!from.isStatic(m)) own.list.push(m);
        }
        return own.list;
      };
      /** What `gen`'s map, fitted to `eye`'s view, draws of the casters, asked for each as it draws (`first`: the one casterCount counts). */
      const castsIn = (gen: ShadowGenerator, eye: Camera, first: boolean) => {
        const csm = gen instanceof CascadedShadowGenerator ? gen : null;
        const at = new Vector3();
        /** The square the map being drawn covers, worked out once per map per frame. */
        const square = { frame: -1, layer: -1, ok: false, kx: 0, ky: 0, minRadius: 0 };
        // `cascadedepth` (Performance round 5): the camera's place and direction and the light's height, once a frame.
        const view = { frame: -1, eye: new Vector3(), fwd: new Vector3(), ahead: new Vector3(0, 0, 1), lightY: -1 };
        let counted = -1;
        return (sub: SubMesh): boolean => {
          const m = sub.getRenderingMesh();
          const frame = scene.getFrameId();
          if (first && counted !== frame) {
            counted = frame;
            this.casterCount = 0;
          }
          const layer = csm ? ((csm as unknown as { _currentLayer?: number })._currentLayer ?? 0) : 0;
          // A cascade that starts from its kept depth has this one in it already (a door at rest there that a further
          // cascade hasn't taken in yet, or whose copies move elsewhere: stillCasters.ts).
          const kept = first ? cache : this.keptIn(gen);
          if (kept && !kept.drawsStatic(layer) && kept.isStatic(m, layer)) return false;
          // Instanced meshes always draw (their copies' visibility is kept per pass). A thin-instanced batch is one mesh
          // whose bounds cover its copies (the environment's and the props' batches by square), so it is tested as any
          // other caster: each cascade draws only the batches in its square, not all of them three times.
          // (A level of detail of an instanced mesh draws the copies too, but only its source says it has any; it stands
          // parked far under the map, as the source does. The first map judges it by that place, as it always has.)
          if (m.hasInstances || (!first && (m as { _masterMesh?: Mesh | null })._masterMesh?.hasInstances)) {
            if (first) this.casterCount++;
            return true;
          }
          // A static shadow set drawn only into some cascades (the trees' full detail near, their light level far:
          // shadowCasters.ts). Medium's one map is cascade 0.
          if (!castsInLayer((m.metadata as { shadowLayers?: number } | null)?.shadowLayers, layer)) return false;
          if (square.frame !== frame || square.layer !== layer) {
            square.frame = frame;
            square.layer = layer;
            const lo = csm ? csm.getCascadeMinExtents(layer) : null;
            const hi = csm ? csm.getCascadeMaxExtents(layer) : null;
            square.ok = !csm || (!!lo && !!hi && hi.x > lo.x && hi.y > lo.y);
            // The map's square is -1..1 across; a metre is this much of it.
            square.kx = csm && square.ok ? 2 / (hi!.x - lo!.x) : 1 / this.boxHalf;
            square.ky = csm && square.ok ? 2 / (hi!.y - lo!.y) : 1 / this.boxHalf;
            // Casters smaller than a few of the map's texels cast a speck: the far cascade's texel is a quarter
            // metre. The square is 2 / kx metres across and the map that many texels: MIN_TEXELS of them across.
            square.minRadius = MIN_TEXELS / (square.kx * gen.mapSize);
          }
          if (!square.ok) return true;
          const toMap = csm ? csm.getCascadeTransformMatrix(layer) : gen.getTransformMatrix();
          if (!toMap) return true;
          const b = m.getBoundingInfo().boundingSphere;
          // (A thin-instanced batch's bounds are its copies' together: no speck test, as before.)
          if (b.radiusWorld < square.minRadius && !m.hasThinInstances) return false;
          Vector3.TransformCoordinatesToRef(b.centerWorld, toMap, at);
          const r = b.radiusWorld;
          if (Math.abs(at.x) - r * square.kx > 1 || Math.abs(at.y) - r * square.ky > 1) return false;
          // `cascadedepth`: a moving caster (a character, a held gun, a door) is left out of a cascade the picture reads
          // only beyond where its shadow can land (shadowCasters.ts castsAtDepth); still ones keep the cache's whole square.
          // `seatdepth`: a further seat's map that keeps nothing from frame to frame (no cache of its own) asks its still
          // casters too, with the reach of their own height over the lowest ground.
          const still = csm && layer > 0 && this.casterDepthTest ? (kept ? kept.isStatic(m, layer) || kept.takesIn(m, layer) : cache ? cache.isStatic(m) : isStaticCaster(m)) : false;
          if (csm && layer > 0 && this.casterDepthTest && (!still || (!first && seatDepth && !kept))) {
            if (view.frame !== frame) {
              view.frame = frame;
              eye.getDirectionToRef(view.ahead, view.fwd);
              view.eye.copyFrom(eye.globalPosition);
              const dir = this.shadowDir ?? sun.direction;
              view.lightY = dir.y / (dir.length() || 1);
            }
            const z = (csm as unknown as { _viewSpaceFrustumsZ?: number[]; _frustumLengths?: number[] });
            const far = z._viewSpaceFrustumsZ?.[layer - 1];
            const len = z._frustumLengths?.[layer - 1];
            if (far !== undefined && len !== undefined) {
              const c = b.centerWorld;
              const depth = (c.x - view.eye.x) * view.fwd.x + (c.y - view.eye.y) * view.fwd.y + (c.z - view.eye.z) * view.fwd.z;
              const reach = still ? stillReach(m.getBoundingInfo().boundingBox.maximumWorld.y, this.lowestGround, view.lightY) : shadowReach(r, view.lightY);
              // (Bounds without an end, as the bullet holes': drawn.)
              if (!castsAtDepth(depth, r, reach, far, len, csm.cascadeBlendPercentage) && !(still && Number.isNaN(depth))) return false;
            }
          }
          if (first) this.casterCount++;
          return true;
        };
      };
      const seatDepth = perfOn('seatdepth');
      s.customAllowRendering = castsIn(s, this.camera, true);
      if (perfOn('seatcasters')) this.castsInSeat = (gen, eye) => castsIn(gen, eye, false);
    }

    for (const m of scene.meshes) this.pending.push(m);
    this.observers.push({ remove: onMeshMade(scene, (m) => this.pending.push(m)) } as unknown as Observer<unknown>);
    // New meshes are sorted before the next frame is drawn, once they have their parents and materials.
    this.observers.push(scene.onBeforeRenderObservable.add(() => this.sortNew()) as Observer<unknown>);

    if (quality === 'high') {
      const engine = scene.getEngine();
      const caps = engine.getCaps() as { maxMSAASamples?: number; drawBuffersExtension?: boolean };
      // High's screen-sized targets within a small device's budget (deviceBudget.ts highEffects; the iPad crash).
      // (Only sample counts the card gives exactly for both of the pipeline's formats: a count it rounds up was
      // counted low in the budget; GPT audit DS02. Probed once a card.)
      const supported = webgpu ? null : samplesOf(engine);
      this.pickHigh = () =>
        highEffects(thisDevice(), {
          pixels: engine.getRenderWidth() * engine.getRenderHeight(),
          maxSamples: caps.maxMSAASamples ?? 4,
          drawBuffers: caps.drawBuffersExtension !== false,
          webgl2: ((engine as { webGLVersion?: number }).webGLVersion ?? 1) >= 2,
          webgpu,
          touch: isTouchDevice(),
          ...(supported ? { supported } : {}),
        });
      const fx = this.pickHigh();
      this.highEffects = fx;
      // A new drawing-buffer size: the frame after it, the post-processes' targets of the old sizes go (Babylon keeps
      // each size for 100 more frames: a window dragged through 30 sizes held some 250 targets, past a small device's
      // budget; DS03); once the size has settled, the samples are chosen again for it (DS02).
      const onResize = engine.onResizeObservable.add(() => {
        this.trimDue = true;
        clearTimeout(this.settle);
        this.settle = setTimeout(() => this.resettleHigh(), SETTLE_MS);
      });
      this.disposers.push(() => {
        engine.onResizeObservable.remove(onResize);
        clearTimeout(this.settle);
      });
      this.observers.push(
        scene.onAfterRenderObservable.add(() => {
          if (!this.trimDue) return;
          this.trimDue = false;
          trimTargetCaches(this.scene);
        }) as Observer<unknown>,
      );
      try {
        this.pipeline = new DefaultRenderingPipeline('atmos', true, scene, [camera]);
        this.pipeline.bloomEnabled = true;
        this.pipeline.bloomThreshold = 0.82;
        this.pipeline.bloomWeight = 0.22;
        this.pipeline.bloomKernel = 48;
        // Edges smoothed by 4x multisampling where WebGL2 has it, not FXAA: FXAA blurred the whole picture
        // (on top of Auto's 1.25 pixels per point, high looked fuzzier than medium).
        if (fx.samples > 1) this.pipeline.samples = fx.samples;
        else this.pipeline.fxaaEnabled = true;
        // The pipeline does its own image processing: carry the settings over.
        this.pipeline.imageProcessingEnabled = true;
      } catch {
        // Older GPUs: shadows and tone mapping still apply.
        this.pipeline = null;
      }
      if (fx.ssao) {
        try {
          // Occlusion worked out and denoised at half size, laid over by depth (halfShading.ts).
          const blurRatio = registerShading(perfOn('aohalf') && !scene.getEngine().isWebGPU);
          this.ssao = new SSAO2RenderingPipeline('atmosAO', scene, { ssaoRatio: 0.5, blurRatio }, [camera]);
          if (blurRatio < 1) giveDepth(scene, this.ssao);
          // Corners and contact: a tighter radius and more strength than before the world grade (docs/LOOK.md).
          this.ssao.radius = 1.3;
          this.ssao.totalStrength = 1.15;
          this.ssao.samples = 16;
          this.ssao.bilateralSoften = 0.04;
          this.ssao.maxZ = 120;
          shadesPictureOf(scene, camera);
        } catch (e) {
          this.dropAmbientOcclusion(e);
        }
      }
    }
  }

  /** High's effects for the drawing buffer now (set when High's pipeline is made). */
  private pickHigh: (() => HighEffects) | null = null;
  /** A resize happened: the old sizes' post-process targets go after the next frame (trimTargetCaches). */
  private trimDue = false;
  private settle: ReturnType<typeof setTimeout> | undefined;
  private readonly disposers: (() => void)[] = [];

  /**
   * The drawing buffer has settled at a new size: High's samples chosen again for it (GPT audit DS02: a match that
   * started small kept 4 samples at full HD where the budget allowed 2, or none). One view takes it at once; a split
   * screen keeps its 1 and takes it when it is one view again (setCameras reads oneView).
   */
  private resettleHigh(): void {
    const p = this.pipeline;
    if (!p || !this.pickHigh) return;
    const fx = this.pickHigh();
    this.highEffects = fx;
    const fxaa = fx.samples <= 1;
    if (this.oneView) Object.assign(this.oneView, { samples: fx.samples, fxaa });
    if (this.cameras.length > 1 || this.splitKept) return;
    if (p.samples !== fx.samples) p.samples = fx.samples;
    if (p.fxaaEnabled !== fxaa) p.fxaaEnabled = fxaa;
  }

  /** The cameras the world is drawn for: the one it was made with, or every seat's (setCameras). */
  private cameras: Camera[] = [];
  /** This frame's shadow casters, as the first view's map draws them (High: a further seat's cascades take them). */
  private castersNow: (from: ShadowCache | null, pass: number) => readonly AbstractMesh[] = () => [];
  /** The foot of the lowest thing that catches shadows (world y): how far down a still caster's shadow can fall. */
  private lowestGround = 0;
  /** Which casters a further seat's map draws into which cascade: the first map's rule, on that seat's own view. */
  private castsInSeat: ((gen: ShadowGenerator, eye: Camera) => (sub: SubMesh) => boolean) | null = null;
  /** High, split screen: each further seat's own cascades, fitted to its own view (setCameras). */
  private readonly seatShadows = new Map<Camera, CascadedShadowGenerator>();
  /** Medium: the shadow box's half-size now (BOX; larger while it holds several seats' views). */
  private boxHalf = BOX;
  /** High's anti-aliasing and bloom as made for one view (setCameras gives a split screen less). */
  private oneView: { samples: number; fxaa: boolean; bloom: number } | null = null;

  /**
   * The cameras the world is drawn for (split screen: one a seat; the first is the one this was made with). With more
   * than one, every view gets the tone mapping and post effects, at the view budget (docs/SPLIT_SCREEN.md, section 8:
   * no ambient occlusion, bloom at half strength, FXAA for multisampling), and Medium's one shadow map covers every
   * seat's view (follow). High: each further seat gets cascades of its own, fitted to its view (seatCascades); the
   * first view's stay fitted to it. One camera again: as made.
   */
  /** What each view draws with the views there are now (viewBudget.ts; the game's view sets it before setCameras). */
  private budget: ViewBudget = viewBudget(2);

  setBudget(b: ViewBudget): void {
    this.budget = b;
  }

  /**
   * `keep`: one camera again in the middle of a match (a player left the screen): anti-aliasing and ambient occlusion
   * stay as two views have them until the next map (oneViewAgain), for changing them back builds a hundred programs in play.
   */
  setCameras(cameras: readonly Camera[], keep = false): void {
    const was = this.cameras.length ? this.cameras : [this.camera];
    const next = cameras.length ? [...cameras] : [this.camera];
    this.cameras = next;
    this.boxAt = null;
    const many = next.length > 1;
    const split = many || (keep && was.length > 1) || (keep && this.splitKept);
    this.splitKept = split && !many;
    this.seatCascades(many ? next.filter((cam) => cam !== this.camera) : []);
    const p = this.pipeline;
    if (p) {
      for (const cam of was) if (!next.includes(cam)) p.removeCamera(cam);
      for (const cam of next) if (!was.includes(cam)) p.addCamera(cam);
      this.oneView ??= { samples: p.samples, fxaa: p.fxaaEnabled, bloom: p.bloomWeight };
      // (The view budget's share of bloom, viewBudget.ts: half with two views, none with three or four.)
      const bloom = many ? this.budget.bloom : 1;
      p.bloomWeight = this.oneView.bloom * bloom;
      if (p.bloomEnabled !== bloom > 0) p.bloomEnabled = bloom > 0;
      const samples = split ? 1 : this.oneView.samples;
      const fxaa = split ? true : this.oneView.fxaa;
      if (p.samples !== samples) p.samples = samples;
      if (p.fxaaEnabled !== fxaa) p.fxaaEnabled = fxaa;
    }
    if (this.ssao) {
      // Ambient occlusion is one view's (its pre-pass draws for one camera's size): off while the screen is split.
      const manager = this.scene.postProcessRenderPipelineManager;
      try {
        if (split && !this.aoParked) {
          manager.detachCamerasFromRenderPipeline('atmosAO', [this.camera]);
          this.aoParked = true;
          shadesPictureOf(this.scene, null);
        } else if (!split && this.aoParked) {
          manager.attachCamerasToRenderPipeline('atmosAO', [this.camera]);
          this.aoParked = false;
          shadesPictureOf(this.scene, this.camera);
        }
      } catch (e) {
        this.dropAmbientOcclusion(e);
      }
    }
  }

  /**
   * High, split screen: cascades for each further seat's camera, fitted to its own view. The one cascaded map follows
   * the first seat's view, and a second player elsewhere on the map had almost no shadows (owner, 2026-12-13). Babylon
   * keeps a light's shadow generators by camera and each view reads its own; every map is drawn once a frame, so a
   * seat costs one more shadow pass. Its casters are the first map's (castersNow, already sorted by the nearest
   * seat). Each goes only into the cascades it can show in (castsInSeat), as in the first map; before, every one was drawn
   * into all three. The same settings, so no material changes.
   * `seatcache`: the still ones are kept in a depth copy of that seat's own, as the first map's are (shadowCache.ts), and its
   * squares are laid out as the first map's: the two views' shade of one place is the same.
   */
  private seatCascades(cams: readonly Camera[]): void {
    const main = this.shadows;
    if (!(main instanceof CascadedShadowGenerator)) return;
    const size = this.budget.seatShadowSize;
    for (const [cam, gen] of this.seatShadows) {
      // (Kept while its seat plays at the size the budget gives it; three and four views: a quarter of the texels.)
      if (cams.includes(cam) && gen.mapSize === size) continue;
      this.dropSeat(gen);
      this.seatShadows.delete(cam);
    }
    for (const cam of cams) {
      if (this.seatShadows.has(cam)) continue;
      const gen = new CascadedShadowGenerator(size, this.sun, undefined, cam);
      gen.numCascades = main.numCascades;
      gen.lambda = main.lambda;
      gen.shadowMaxZ = main.shadowMaxZ;
      gen.stabilizeCascades = main.stabilizeCascades;
      gen.cascadeBlendPercentage = main.cascadeBlendPercentage;
      gen.usePercentageCloserFiltering = main.usePercentageCloserFiltering;
      gen.filteringQuality = main.filteringQuality;
      gen.bias = main.bias;
      gen.normalBias = main.normalBias;
      gen.darkness = main.darkness;
      gen.transparencyShadow = main.transparencyShadow;
      const map = gen.getShadowMap();
      if (map) {
        // The casters come from the first map each frame. Its own list is a placeholder of one empty mesh: Babylon
        // watches a list's array (two maps on one array undid each other), and a material compiled while this seat's
        // view is drawn gets its shadow code only if the map's list isn't empty (with none, it went without shadows in
        // both views).
        map.renderList = [this.seatShadowKeep()];
        const own = this.seatsKeep ? ShadowCache.attach(this.scene, gen, gen) : null;
        if (own) this.seatCaches.set(gen, own);
        map.getCustomRenderList = (pass) => this.castersNow(this.keptIn(gen), pass) as AbstractMesh[];
        this.watchShadowDraw(map, cam);
        if (this.castsInSeat) gen.customAllowRendering = this.castsInSeat(gen, cam);
      }
      // Its depth range fits the first map's casters, not its placeholder: Babylon fits it to the map's own list, and
      // a box round one empty mesh flattened every caster onto it (High's second view half as bright: SS-SEAT2-SHADOW).
      keepStillCasterBounds(gen, this.scene, () => main.getShadowMap()?.renderList, this.kinds);
      this.seatShadows.set(cam, gen);
    }
  }

  /** The further seats' own caches of still shadows, by their cascades. */
  private readonly seatCaches = new Map<ShadowGenerator, ShadowCache>();

  /**
   * Do the further seats keep their still shadows too (`seatcache`)? Not where the first view doesn't, and not on a device
   * with a graphics budget (deviceBudget.ts): each copy takes as much as the seat's shadow map, 48 MB for two views'.
   */
  private get seatsKeep(): boolean {
    return !!this.cache && perfOn('seatcache') && thisDevice().gpuBudgetMB === null;
  }

  /** A further seat's cache, or null when it has none that works (its map then draws every caster every frame). */
  private keptIn(gen: ShadowGenerator): ShadowCache | null {
    const own = this.seatCaches.get(gen);
    return own?.works ? own : null;
  }

  /** The still scenery changed: every seat's kept shadows are drawn again. */
  private redrawStill(): void {
    this.cache?.invalidate();
    for (const c of this.seatCaches.values()) c.invalidate();
  }

  private dropSeat(gen: CascadedShadowGenerator): void {
    this.seatCaches.get(gen)?.dispose();
    this.seatCaches.delete(gen);
    gen.dispose();
  }

  private keep: Mesh | null = null;
  /** The seats' maps' placeholder (seatCascades): no geometry, never drawn, outside the world. */
  private seatShadowKeep(): Mesh {
    if (!this.keep || this.keep.isDisposed()) {
      this.keep = new Mesh('seatShadowKeep', this.scene);
      this.keep.setEnabled(false);
      this.keep.isPickable = false;
    }
    return this.keep;
  }

  /** Split screen at High: how many seats have cascades of their own (tests). */
  get seatCascadeCount(): number {
    return this.seatShadows.size;
  }

  /** Ambient occlusion is detached while the screen is split (setCameras). */
  private aoParked = false;
  /** One camera with a split screen's settings kept (setCameras `keep`). */
  private splitKept = false;

  /** The next map loads behind its own screen: one view has its own settings back. */
  oneViewAgain(): void {
    if (this.splitKept) this.setCameras(this.cameras);
  }

  /** What High draws on this device (null below High): tests and the perf tools read it. */
  highEffects: HighEffects | null = null;
  /** Why ambient occlusion was switched off mid-match (null: it wasn't). */
  aoDropped: string | null = null;

  /**
   * Ambient occlusion off for the rest of the match, the rest of the picture as Medium-plus draws it: its pre-pass (a
   * MultiRenderTarget, three screen-sized targets) couldn't be made, most likely out of video memory. Logged once.
   */
  dropAmbientOcclusion(reason: unknown): void {
    if (this.aoDropped !== null) return;
    this.aoDropped = reason instanceof Error ? reason.message : String(reason);
    shadesPictureOf(this.scene, null);
    console.warn(`ambient occlusion switched off: ${this.aoDropped}`);
    try {
      this.ssao?.dispose();
    } catch {
      // Half-made: what's left goes with the scene.
    }
    this.ssao = null;
    try {
      // The materials draw to one target again (they're marked to recompile without the pre-pass's outputs).
      this.scene.disablePrePassRenderer();
      // Material.PrePassDirtyFlag: shaders made with the pre-pass's outputs are made again without them.
      this.scene.markAllMaterialsAsDirty(PREPASS_DIRTY);
    } catch {
      // Nothing to switch off.
    }
  }

  /**
   * A frame threw (GameView.render): when it is a render target the pre-pass couldn't make, ambient occlusion goes
   * and the game carries on (true). Anything else is the caller's to report (false).
   */
  renderFailed(e: unknown): boolean {
    const pre = (this.scene as unknown as { prePassRenderer?: unknown }).prePassRenderer;
    if (!this.ssao && !pre) return false;
    if (!isRenderTargetFailure(e)) return false;
    this.dropAmbientOcclusion(e);
    return true;
  }

  /**
   * Nodes whose meshes cast no shadow for now (a crowd's far characters: see
   * GameView.updateAvatars). They still catch shadows.
   */
  readonly shadowless = new Set<Node>();
  /** Meshes the shadow map drew in the last frame (the performance overlay shows it). */
  casterCount = 0;
  /** The static shadow cache (null on low, WebGPU and WebGL1, or with `?perfoff=shadowcache`). */
  readonly cache: ShadowCache | null = null;
  /** Medium: where the shadow box was last put (it moves only past BOX_SLACK while the static cache is on). */
  private boxAt: Vector3 | null = null;
  /** The shadows' light direction while the day cycle holds it (null: the light's own, every frame). */
  private shadowDir: Vector3 | null = null;

  /**
   * Static casters wait here a moment (the level and the props stream in over a few frames) and then cast through
   * merged proxies (shadowProxy.ts), one batch at a time.
   */
  private staticQueue: AbstractMesh[] = [];
  private staticAt = 0;
  private readonly batches: { sources: AbstractMesh[]; proxies: AbstractMesh[]; dirty: boolean }[] = [];
  private batchCount = 0;

  /** Static casters queued for half a second without a new one: merge them into a batch of proxies. */
  private flushStatic(now: number): void {
    for (const b of this.batches) if (b.dirty) this.rebuild(b);
    if (!this.staticQueue.length || now - this.staticAt < STATIC_SETTLE_MS) return;
    const b = { sources: this.staticQueue.splice(0).filter((m) => !m.isDisposed()), proxies: [] as AbstractMesh[], dirty: false };
    this.batches.push(b);
    this.rebuild(b);
  }

  /**
   * The loading gate (view.ts prewarm): what came in as several batches becomes one, so each square is drawn once in the
   * shadow map, not once for every batch that has something in it.
   */
  joinStatic(): void {
    if (!this.shadows || !perfOn('proxyjoin')) return;
    this.sortNew();
    if (this.batches.length + (this.staticQueue.length ? 1 : 0) < 2) return;
    const old = this.batches.splice(0);
    const b = { sources: [...old.flatMap((x) => x.sources), ...this.staticQueue.splice(0)].filter((m) => !m.isDisposed()), proxies: [] as AbstractMesh[], dirty: false };
    for (const x of old) for (const p of x.proxies) p.dispose();
    this.batches.push(b);
    this.rebuild(b);
  }

  /** (Re)build a batch's proxies: its sources still there and still static; those that no longer are cast on their own. */
  private rebuild(b: { sources: AbstractMesh[]; proxies: AbstractMesh[]; dirty: boolean }): void {
    const map = this.shadows?.getShadowMap();
    if (!map?.renderList) return;
    b.dirty = false;
    for (const p of b.proxies) p.dispose();
    const keep = b.sources.filter((m) => !m.isDisposed());
    const { proxies, sources } = buildShadowProxies(this.scene, keep, String(this.batchCount++));
    const merged = new Set(sources);
    for (const m of keep) {
      if (merged.has(m)) continue;
      // No longer static (moved, hidden): back in the list on its own.
      if (m.metadata && (m.metadata as { shadowProxied?: boolean }).shadowProxied) (m.metadata as { shadowProxied?: boolean }).shadowProxied = false;
      if (!map.renderList.includes(m)) addCaster(map, m);
    }
    for (const m of sources) {
      if (!b.sources.includes(m)) continue;
      m.metadata = { ...(m.metadata as object | null), shadowProxied: true };
      // A merged mesh that goes away takes its triangles out of the batch.
      if (!this.watched.has(m)) {
        this.watched.add(m);
        m.onDisposeObservable.addOnce(() => {
          this.watched.delete(m);
          for (const x of this.batches) if (x.sources.includes(m)) x.dirty = true;
        });
      }
    }
    b.sources = sources;
    for (const p of proxies) addCaster(map, p);
    b.proxies = proxies;
    // The static casters changed: every cascade draws them into its cache again.
    this.redrawStill();
  }

  private readonly watched = new Set<AbstractMesh>();
  /** The first map's casters by what they do (every seat's cascades take theirs from it). */
  private readonly kinds = new CasterKinds();

  /** Shadow proxies in use, and how many meshes they stand in for (tests and the perf probe). */
  get proxyStats(): { proxies: number; sources: number } {
    return { proxies: this.batches.reduce((n, b) => n + b.proxies.length, 0), sources: this.batches.reduce((n, b) => n + b.sources.length, 0) };
  }

  /** Is this mesh part of the world that should cast and catch shadows? */
  private worldly(m: AbstractMesh): boolean {
    if (m.isDisposed() || m.getTotalVertices() === 0) return false;
    // Drawn by nothing but the shadow map (sunSkirts.ts).
    if ((m.metadata as { shadowOnly?: boolean } | null)?.shadowOnly) return true;
    if (m.renderingGroupId !== 0 || m.infiniteDistance) return false;
    // The backdrop (sky, ground and props past the border) stays out: it's far, and there's a lot of it.
    for (let n: { name: string; parent: unknown } | null = m; n; n = n.parent as typeof n) if (n.name.startsWith('backdrop_')) return false;
    if (m.isDescendantOf(this.viewRoot)) return false;
    // Effects (muzzle flashes, hits, explosions) glow: no shadow on them, none from them (they were most of a
    // fight's shadow casters, a second draw each, and a flash or a puff of smoke casting a shadow looks wrong).
    if ((m.metadata as { effect?: boolean } | null)?.effect) return false;
    const mat = m.material as { alpha?: number; disableLighting?: boolean } | null;
    if (mat?.disableLighting) return false;
    return true;
  }

  /**
   * The meshes that have come in since: they catch shadows, and cast them. Before every frame, and before the loading
   * screen asks what shaders they need (askedAsDrawn.ts).
   */
  sortNew(): void {
    if (!this.shadows) return;
    this.flushStatic(performance.now());
    if (!this.pending.length) return;
    const map = this.shadows.getShadowMap();
    if (!map) return;
    for (const m of this.pending.splice(0)) {
      if (!this.worldly(m)) continue;
      // Instances take it from their source mesh (setting it on one only logs a warning: thousands in a match).
      const meta = m.metadata as { shadowOnly?: boolean; takesNoShadow?: boolean } | null;
      if (!m.isAnInstance && !meta?.shadowOnly && !meta?.takesNoShadow) m.receiveShadows = true;
      // (Not what is parked far under the map, a model's source: its copies are drawn from there.)
      m.computeWorldMatrix(true);
      const foot = m.getBoundingInfo().boundingBox.minimumWorld.y;
      if (foot > -PARKED && foot < this.lowestGround) this.lowestGround = foot;
      const mat = m.material as { alpha?: number } | null;
      // See-through things (glass, water, effects) catch shadows but don't cast them.
      if (mat && mat.alpha !== undefined && mat.alpha < 0.99) continue;
      // Ankle-high terrain plants (thousands of them) catch shadows but cast none worth drawing.
      if (m.name.startsWith('foliage')) continue;
      // Parts whose shadow falls inside their own body (a character's eyes): a draw for nothing.
      if ((m.metadata as { castsNoShadow?: boolean } | null)?.castsNoShadow) continue;
      // Small things placed under a node that says so (a pickup, a held gun) cast only near the camera, as clutter does.
      if (underSmall(m)) m.metadata = { ...(m.metadata as object | null), smallCaster: true };
      // Static geometry (not small clutter, which casts only near the camera) casts through merged proxies.
      if (!(m.metadata as { smallCaster?: boolean } | null)?.smallCaster && proxyable(m)) {
        this.staticQueue.push(m);
        this.staticAt = performance.now();
        continue;
      }
      addCaster(map, m);
      // A shadow-only batch made never to change (the trees' static sets) is drawn into the static cache: every cascade
      // draws its static casters again now, and again when it goes.
      if (isStaticCaster(m) && this.cache) {
        const cache = this.cache;
        this.redrawStill();
        m.onDisposeObservable.addOnce(() => this.redrawStill());
      }
    }
  }

  /** Medium: keep the shadow box centred on the camera, snapped to its texels so edges don't shimmer. */
  private follow(): void {
    const dir = (this.shadowDir ?? this.sun.direction).normalizeToNew();
    const own = (camera: Camera) => {
      const fwd = camera.getDirection(Vector3.Forward());
      const flat = Math.hypot(fwd.x, fwd.z) || 1;
      const c = camera.globalPosition;
      return { x: c.x + (fwd.x / flat) * BOX * AHEAD, y: c.y, z: c.z + (fwd.z / flat) * BOX * AHEAD };
    };
    let centre = own(this.camera);
    let half = BOX;
    if (this.cameras.length > 1) {
      // Split screen: one box over every seat's own (viewSeats.ts sharedShadowBox), its size in steps so it changes
      // now and then, not every frame the seats move apart.
      const all = sharedShadowBox(this.cameras.map(own), BOX, BOX_SHARED_MAX);
      centre = all;
      half = Math.min(BOX_SHARED_MAX, BOX + Math.ceil((all.half - BOX) / BOX_STEP) * BOX_STEP);
    }
    const resized = half !== this.boxHalf;
    if (resized) {
      this.boxHalf = half;
      this.sun.orthoLeft = -half;
      this.sun.orthoRight = half;
      this.sun.orthoTop = half;
      this.sun.orthoBottom = -half;
    }
    const step = (half * 2) / 2048;
    // On the light's own texel grid (shadowCache.ts snapAcrossLight): a box that moves under the same light lands its
    // texels on the same spots.
    const p = snapAcrossLight(centre, dir, step);
    const at = new Vector3(p.x, p.y, p.z);
    // With the static cache the box stays put until the camera's box is BOX_SLACK away (its static casters drawn again then).
    if (this.cache && this.boxAt && !resized && Vector3.Distance(at, this.boxAt) < BOX_SLACK) return;
    this.boxAt = at;
    this.cache?.moved();
    this.sun.position = at.subtract(dir.scale(200));
  }

  /**
   * The day cycle runs (game/dayCycleView.ts): its light moves every frame, the static shadows' light only at each
   * shadow step (sunTurned). Off: the shadows follow the light again. Without the static cache (Low has no shadows;
   * WebGPU, WebGL1, `?perfoff=shadowcache` draw everything every frame) they always follow the light.
   */
  holdShadowLight(on: boolean): void {
    if (on && this.cache) this.shadowDir ??= this.sun.direction.normalizeToNew();
    else if (!on && this.shadowDir) {
      this.shadowDir = null;
      this.boxAt = null;
    }
  }

  /**
   * The day cycle's shadow step (game/dayCycleView.ts, about once a second): the static shadows take the light's
   * direction now. High redraws its cascades' static casters one a frame (shadowCache.ts spreadRedraws), Medium places
   * its box again along the new light and draws them once.
   */
  sunTurned(): void {
    this.shadowDir?.copyFrom(this.sun.direction).normalize();
    this.boxAt = null;
  }

  /** The shadows' light direction now (tests and the perf probe): the held one, else the light's. */
  /** Whether the world casts shadows (not on Low). */
  get castsShadows(): boolean {
    return !!this.shadows;
  }

  get shadowLight(): Vector3 {
    return this.shadowDir ?? this.sun.direction;
  }

  /**
   * A lost WebGL context came back (GameView): the static shadow cache's own depth copy is made again, and so is every
   * batch of shadow proxies, from its sources (GPT graphics-recovery audit GR01). The proxies keep no copy of their
   * triangles once uploaded (shadowProxy.ts, `proxydata`), and Babylon rebuilds a buffer from the data its geometry
   * kept: they came back as zeros and an empty index list, and the static scenery cast no shadow (the shadow map's draw
   * of them failed) until the map was loaded again. Rebuilding invalidates the static cache. The work and the passing
   * memory are the start's (the sources' triangles sorted into squares once more); nothing more is kept.
   */
  restored(): void {
    this.cache?.restored();
    for (const c of this.seatCaches.values()) c.restored();
    // (`?perfoff=proxydata`: they kept their triangles, and Babylon restored them itself.)
    if (perfOn('proxydata')) for (const b of this.batches) this.rebuild(b);
  }

  dispose(): void {
    for (const o of this.observers) o.remove();
    for (const d of this.disposers.splice(0)) d();
    for (const b of this.batches) for (const p of b.proxies) p.dispose();
    this.cache?.dispose();
    this.pipeline?.dispose();
    shadesPictureOf(this.scene, null);
    this.ssao?.dispose();
    for (const gen of this.seatShadows.values()) this.dropSeat(gen);
    this.seatShadows.clear();
    this.keep?.dispose();
    this.keep = null;
    this.shadows?.dispose();
  }
}

/** How long the drawing buffer keeps one size before High's samples are chosen again for it (ms). */
const SETTLE_MS = 300;

/** The supported sample counts, probed once per engine (deviceBudget.ts supportedSamples). */
const probed = new WeakMap<object, number[] | null>();
function samplesOf(engine: object): number[] | null {
  if (!probed.has(engine)) probed.set(engine, supportedSamples((engine as { _gl?: WebGL2RenderingContext })._gl));
  return probed.get(engine) ?? null;
}

/** A post-process's own cache of targets by size (Babylon 9.32 PostProcess: `_textureCache`, `_textures`). */
interface CachedTargets {
  _textureCache?: { texture: { dispose(): void } }[];
  _textures?: { data: unknown[]; length: number };
}

/**
 * Every post-process the scene's cameras draw with lets go of the targets it isn't using now (the old sizes, after a
 * resize). Babylon frees one only after 100 more frames; a drag through many sizes kept them all that long (DS03).
 * Returns how many went.
 */
export function trimTargetCaches(scene: { cameras: readonly object[] }): number {
  let freed = 0;
  const seen = new Set<CachedTargets>();
  for (const cam of scene.cameras as readonly { _postProcesses?: readonly (CachedTargets | null)[] }[]) {
    for (const pp of cam._postProcesses ?? []) {
      if (!pp || seen.has(pp) || !pp._textureCache) continue;
      seen.add(pp);
      const inUse = new Set(pp._textures ? pp._textures.data.slice(0, pp._textures.length) : []);
      for (let i = pp._textureCache.length - 1; i >= 0; i--) {
        const entry = pp._textureCache[i]!;
        if (inUse.has(entry.texture)) continue;
        entry.texture.dispose();
        pp._textureCache.splice(i, 1);
        freed++;
      }
    }
  }
  return freed;
}

/** Into a shadow map's list, and out of it again when the mesh goes. */
function addCaster(map: RenderTargetTexture, m: AbstractMesh): void {
  map.renderList?.push(m);
  m.onDisposeObservable.addOnce(() => {
    const list = map.renderList;
    const i = list?.indexOf(m) ?? -1;
    if (list && i >= 0) list.splice(i, 1);
  });
}

/** Whether a node is one of `roots` or below one. */
function underAny(n: Node, roots: ReadonlySet<Node>): boolean {
  for (let p: Node | null = n; p; p = p.parent) if (roots.has(p)) return true;
  return false;
}
