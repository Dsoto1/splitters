import type { Scene } from '@babylonjs/core/scene';
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import type { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';

/**
 * Static shadow cache (docs/PERF_96.md, "Performance round 2"): the static casters (the shadow proxies: the level,
 * terrain, roads and props merged per 48 m square, shadowProxy.ts) are drawn into a cascade only when that cascade
 * moves, and kept in a copy of its depth; every other frame the cascade starts from that copy and only the moving
 * casters (characters, held guns, doors, pickups, debris) are drawn on top.
 *
 * A cascade's square stays put (its matrices are kept) while the part of the view it serves still fits inside it: each
 * square is centred on the camera (round 3: on the view slice's centroid it swung round as the view turned) and made
 * CASCADE_MARGIN bigger than the view slice needs, and it moves (and its static casters are drawn again) when the camera
 * has walked further than that margin, when the sun turns, when the static casters change, and at least every
 * REFRESH_FRAMES frames. The squares are snapped to their texels (stabilised cascades), so a square that
 * moves lands on the same texel grid: static shadows don't swim when it does.
 *
 * WebGL2 only (the copy is a depth blit between framebuffers); elsewhere the shadow map draws everything every frame as
 * before.
 */

/** Each cascade's square is this much bigger (of its radius) than its view slice needs: room to move before a redraw. */
export const CASCADE_MARGIN = [0.25, 0.15, 0.12] as const;
/**
 * A cascade's static casters are drawn again at least this often (frames), staggered by cascade: a safety net only
 * (every change to them invalidates the cache, a moved caster leaves it at once), so rarely (round 3: it was 30, a
 * cascade's whole static draw every tenth frame on average).
 */
export const REFRESH_FRAMES = 240;
/** Medium graphics' single box (half-size 45 m) moves when the camera's wanted box is this far (m) from the drawn one. */
export const BOX_SLACK = 6;
/** A caster that can move (a door, a gate, a lift) joins the cached ones after standing still this many frames. */
export const STILL_FRAMES = 60;

/**
 * The day cycle's light (dayCycleView.ts): the static shadows' light direction steps about once a second while the light
 * itself moves every frame. A step's redraw is spread on High: at most one cascade a frame draws its static casters
 * again only because the light turned (nearest first; three cascades take three frames); a cascade that redraws anyway
 * (it moved, it is due) takes the new light with it. A turn bigger than this (degrees: a jump of the clock, a cycle of a
 * few minutes) redraws every cascade at once, so cascades never disagree by more than a step for long.
 */
export const SPREAD_MAX_DEGREES = 3;

/** Degrees between two unit directions (as their chord says: exact for unit vectors, cheap). */
export function turnDegrees(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): number {
  const chord = Math.min(2, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z));
  return (2 * Math.asin(chord / 2) * 180) / Math.PI;
}

/**
 * Which cascades draw their static casters this frame: those that must (`need`: moved, due, invalidated, new), and of
 * those whose kept light is `turned` degrees off the shadows' light now, every one turned past SPREAD_MAX_DEGREES and
 * the first other one (one a frame: the light's redraw spread over frames). Turned ones left out keep their square and
 * their light (their static depth still matches what they show) until their frame comes.
 */
export function spreadRedraws(need: readonly boolean[], turned: readonly number[]): boolean[] {
  const out = need.slice();
  let spare = 1;
  for (let i = 0; i < out.length; i++) {
    const t = turned[i] ?? 0;
    if (out[i] || !(t > 1e-6)) continue;
    if (t > SPREAD_MAX_DEGREES || spare > 0) {
      if (t <= SPREAD_MAX_DEGREES) spare--;
      out[i] = true;
    }
  }
  return out;
}

/**
 * Medium's shadow box centred on `at` (world), moved to the light's texel grid (`step` metres a texel) across the light
 * (its view as Babylon builds it: looking along `dir`, world up): its texels then fall on the same world spots wherever
 * the box goes under the same light, so edges don't crawl as it follows the camera (a grid in world x/y/z, as before,
 * lands between texels under a slanted light). Along the light it stays where it was.
 */
export function snapAcrossLight(at: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, step: number): { x: number; y: number; z: number } {
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const z = { x: dir.x / dl, y: dir.y / dl, z: dir.z / dl };
  // x = up × z, y = z × x (Babylon's LookAtLH).
  let x = { x: z.z, y: 0, z: -z.x };
  const xl = Math.hypot(x.x, x.z);
  if (xl < 1e-9) x = { x: 1, y: 0, z: 0 };
  else x = { x: x.x / xl, y: 0, z: x.z / xl };
  const y = { x: z.y * x.z - z.z * x.y, y: z.z * x.x - z.x * x.z, z: z.x * x.y - z.y * x.x };
  const dot = (a: { x: number; y: number; z: number }) => a.x * at.x + a.y * at.y + a.z * at.z;
  const px = Math.round(dot(x) / step) * step;
  const py = Math.round(dot(y) / step) * step;
  const pz = dot(z);
  return { x: x.x * px + y.x * py + z.x * pz, y: x.y * px + y.y * py + z.y * pz, z: x.z * px + y.z * py + z.z * pz };
}

/** A cascade's square: its centre and radius (world metres). */
export interface CascadeSphere {
  x: number;
  y: number;
  z: number;
  r: number;
}

/**
 * Whether a cached square (`cached`, already grown by its margin) still holds the view slice `fresh` (not grown): the
 * slice's sphere lies inside the cached one.
 */
export function cascadeHolds(cached: CascadeSphere, fresh: CascadeSphere): boolean {
  return Math.hypot(fresh.x - cached.x, fresh.y - cached.y, fresh.z - cached.z) + fresh.r <= cached.r + 1e-6;
}

/**
 * The radius of a cascade's square centred on the camera (`eye`) that holds its whole view slice (`corners`, world):
 * the farthest corner's distance, rounded up to 1/16 m as Babylon rounds its own. Babylon centres a stabilised cascade
 * on its slice's centroid, which swings round the camera as the view turns (the far slice's by tens of metres for a
 * few degrees), so outdoors every turn moved the far cascades past their margin and drew their static casters again.
 * Round the camera the square doesn't move as you turn, only as you walk; with the game's wide view it is about a
 * tenth bigger than the centroid's (shadows a tenth coarser).
 */
export function centredSlice(eye: { x: number; y: number; z: number }, corners: readonly { x: number; y: number; z: number }[]): number {
  let r = 0;
  for (const c of corners) r = Math.max(r, Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z));
  return Math.ceil(r * 16) / 16;
}

/** Whether cascade `layer` is due its every-REFRESH_FRAMES redraw at frame `frame` (spread over frames by cascade). */
export function refreshDue(frame: number, layer: number, last: number): boolean {
  return frame < last || frame - last >= REFRESH_FRAMES + ((layer * 7) % 11);
}

interface CascadeState {
  sphere: CascadeSphere;
  view: Matrix;
  proj: Matrix;
  transform: Matrix;
  min: Vector3;
  max: Vector3;
  center: Vector3;
  cameraPos: Vector3;
  array: Float32Array;
  light: Vector3;
  /** Frame the static casters were last drawn into this cascade. */
  drawn: number;
}

/** The private parts of Babylon's cascaded generator the cache keeps and puts back (Babylon 9.x). */
interface CsmInternals {
  _computeMatrices(): void;
  _computeCascadeFrustum(i: number): void;
  _viewMatrices: Matrix[];
  _projectionMatrices: Matrix[];
  _transformMatrices: Matrix[];
  _cascadeMinExtents: Vector3[];
  _cascadeMaxExtents: Vector3[];
  _frustumCenter: Vector3[];
  _shadowCameraPos: Vector3[];
  _transformMatricesAsArray: Float32Array;
  _lightDirection: Vector3;
  _currentLayer: number;
  /** Each cascade's view slice: its 8 corners (world). */
  _frustumCornersWorldSpace: Vector3[][];
  _getCamera(): { globalPosition: Vector3 } | null;
  stabilizeCascades: boolean;
  numCascades: number;
}

interface GeneratorInternals {
  _renderForShadowMap(opaque: SubList, alphaTest: SubList, transparent: SubList, depthOnly: SubList): void;
  isReady(subMesh: SubMesh, useInstances: boolean, isTransparent: boolean): boolean;
}

interface SubList {
  data: SubMesh[];
  length: number;
}

interface RenderTargetInternals {
  _depthStencilTexture: { format: number; _hardwareTexture?: { underlyingResource: WebGLTexture } } | null;
  _depthStencilTextureWithStencil?: boolean;
}

interface EngineInternals {
  _gl?: WebGL2RenderingContext;
  /** The framebuffer Babylon has bound (it binds every one through `_bindUnboundFramebuffer`, which keeps this). */
  _currentFramebuffer?: WebGLFramebuffer | null;
  webGLVersion?: number;
  isWebGPU?: boolean;
  _getInternalFormatFromDepthTextureFormat(format: number, hasDepth: boolean, hasStencil: boolean): number;
}

/** Depth copies between a shadow map's depth texture and a cache texture of the same format, one layer at a time. */
export class DepthCopy {
  private readonly fbos: WebGLFramebuffer[] = [];
  private readonly mask: number;
  /** Where Babylon's own binding is read (null: an engine that doesn't keep it; then it is asked of GL). */
  engine: Pick<EngineInternals, '_currentFramebuffer'> | null = null;
  /** Whether its framebuffers can be copied to and from (null: not asked yet, see `copy`). */
  private ok: boolean | null = null;

  private constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly texture: WebGLTexture,
    layers: number,
    private readonly size: number,
    array: boolean,
    stencil: boolean,
  ) {
    this.mask = gl.DEPTH_BUFFER_BIT | (stencil ? gl.STENCIL_BUFFER_BIT : 0);
    const attachment = stencil ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT;
    const prev = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    for (let i = 0; i < layers; i++) {
      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      if (array) gl.framebufferTextureLayer(gl.FRAMEBUFFER, attachment, texture, 0, i);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, attachment, gl.TEXTURE_2D, texture, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      this.fbos.push(fbo);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
  }

  /** A cache for the depth texture of `rt` (null when it can't be made: then nothing is cached). */
  static create(engine: EngineInternals, rt: RenderTargetInternals, layers: number, size: number): DepthCopy | null {
    const gl = engine._gl;
    const depth = rt._depthStencilTexture;
    if (!gl || engine.isWebGPU || (engine.webGLVersion ?? 1) < 2 || !depth?._hardwareTexture) return null;
    const stencil = !!rt._depthStencilTextureWithStencil;
    const array = layers > 1;
    const target = array ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
    const prevTex = gl.getParameter(array ? gl.TEXTURE_BINDING_2D_ARRAY : gl.TEXTURE_BINDING_2D) as WebGLTexture | null;
    const tex = gl.createTexture();
    if (!tex) return null;
    try {
      gl.bindTexture(target, tex);
      const internal = engine._getInternalFormatFromDepthTextureFormat(depth.format, true, stencil);
      if (array) gl.texStorage3D(target, 1, internal, size, size, layers);
      else gl.texStorage2D(target, 1, internal, size, size);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } finally {
      gl.bindTexture(target, prevTex);
    }
    const copy = new DepthCopy(gl, tex, layers, size, array, stencil);
    copy.engine = '_currentFramebuffer' in engine ? engine : null;
    return copy;
  }

  private complete(): boolean {
    const gl = this.gl;
    const prev = this.engine ? (this.engine._currentFramebuffer ?? null) : (gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null);
    let ok = true;
    for (const f of this.fbos) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) ok = false;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, prev);
    return ok;
  }

  /**
   * The bound shadow map layer's depth into the cache (`toCache`), or the cache's into it. False: this device can't copy
   * it (nothing is cached then). That is asked at the first copy, not as the cache is made: GL answers only once the
   * graphics process has worked off all it was given before, and a match is made while that still paints the loading
   * screen and MapMaker's last frame, so the page stood still for it (docs/perf/2026-12-24-test-start.md).
   */
  copy(layer: number, toCache: boolean): boolean {
    const gl = this.gl;
    const fbo = this.fbos[layer];
    if (!fbo || !(this.ok ??= this.complete())) return false;
    // The framebuffer bound now is the shadow map's layer, bound by Babylon, which keeps it in `_currentFramebuffer`:
    // put back from there, not asked of GL. Two getParameter reads per copy, every cascade every frame, were synchronous
    // queries (R03-DRAW; docs/perf/2026-12-21-saf-webgpu-feasibility.md), each also flushing the held drawBuffers
    // (glStateCache.ts). An engine that doesn't keep it is asked, as before.
    const engine = this.engine;
    const read = engine ? (engine._currentFramebuffer ?? null) : (gl.getParameter(gl.READ_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null);
    const draw = engine ? read : (gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) as WebGLFramebuffer | null);
    if (toCache) gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo);
    else gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo);
    const s = this.size;
    gl.blitFramebuffer(0, 0, s, s, 0, 0, s, s, this.mask, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
    return true;
  }

  dispose(): void {
    for (const f of this.fbos) this.gl.deleteFramebuffer(f);
    this.fbos.length = 0;
    this.gl.deleteTexture(this.texture);
  }
}

const emptyList = (): SubList => ({ data: [], length: 0 });

/**
 * Is this a static caster for good, drawn into the cache: a shadow proxy, or a shadow-only batch made never to change
 * (`staticCaster`: the trees' and rocks' static shadow sets, game/shadowCasters.ts)? Atmosphere invalidates the cache
 * when one joins the shadow map's list or leaves it.
 */
export const isStaticCaster = (m: AbstractMesh): boolean => {
  const meta = m.metadata as { shadowProxy?: boolean; staticCaster?: boolean } | null;
  return meta?.shadowProxy === true || meta?.staticCaster === true;
};

/**
 * Can this caster be cached while it stands still? Plain meshes only: no skeleton or morphs, no instances (one draw
 * stands for every copy) and no thin instances (destructibles change theirs without moving), unless the mesh says when
 * its copies change (`thinVersion`, counted up each time: the prop batches of breakable props, propBatches.ts).
 */
/**
 * Mark a node whose meshes move with a character (a character's root, the head's shadow stand-in): neither it nor
 * anything under it ever joins the static cache. A character's rigid parts (head, held gun, gear) stood still for
 * STILL_FRAMES whenever its player did, joined the cache, and left it at the next step or turn: every join and leave drew
 * every cascade's static casters again (R03-DRAW item 2, docs/perf/2026-12-21-r03-draw-shadow-copy.md). They draw as
 * moving casters instead, as their skinned parts always did.
 */
export function markNeverStill<T extends { metadata: unknown }>(node: T): T {
  node.metadata = { ...((node.metadata as Record<string, unknown> | null) ?? {}), neverStill: true };
  return node;
}

/**
 * A character that became a corpse lies still: its parts may join the cache again once settled (one join a corpse, as
 * before markNeverStill), and leave it when the body goes. Bumps the epoch every cache's memo of marked meshes checks.
 */
export function clearNeverStill<T extends { metadata: unknown }>(node: T): T {
  const meta = node.metadata as Record<string, unknown> | null;
  if (meta?.neverStill) {
    node.metadata = { ...meta, neverStill: false };
    neverStillEpoch++;
  }
  return node;
}

/** Changes whenever a mark is lifted (clearNeverStill): a cache's memo of marked meshes is good for one epoch. */
let neverStillEpoch = 0;

/** Is this node, or anything it hangs from, marked never to be a still caster (markNeverStill)? */
export function neverStill(node: { metadata: unknown; parent: unknown }): boolean {
  for (let n: { metadata: unknown; parent: unknown } | null = node; n; n = n.parent as typeof n | null) {
    if ((n.metadata as { neverStill?: boolean } | null)?.neverStill) return true;
  }
  return false;
}

export function stillable(m: AbstractMesh): boolean {
  const mesh = m as AbstractMesh & { hasInstances?: boolean; morphTargetManager?: unknown };
  return !m.skeleton && !mesh.morphTargetManager && !m.isAnInstance && (!mesh.hasInstances || instancesVersion(m) !== null) && (!m.hasThinInstances || thinVersion(m) !== null) && !(m.metadata as { smallCaster?: boolean } | null)?.smallCaster && !neverStill(m);
}

/** A thin-instanced caster's count of changes to its copies (null: it doesn't say). */
const thinVersion = (m: AbstractMesh): number | null => {
  const v = (m.metadata as { thinVersion?: number } | null)?.thinVersion;
  return typeof v === 'number' ? v : null;
};

/**
 * An instance source that says where its instances are (`instancesVersion`, a hash of their places and whether they show:
 * the doors' shared parts, scenarioVisuals.ts instanceRigidParts): cached while none of them moves (null: it doesn't say).
 */
const instancesVersion = (m: AbstractMesh): number | null => {
  const f = (m.metadata as { instancesVersion?: () => number } | null)?.instancesVersion;
  return typeof f === 'function' ? f() : null;
};

/** The version watchStill compares: a thin-instanced batch's count, or an instance source's hash. */
const copiesVersion = (m: AbstractMesh): number | null => thinVersion(m) ?? instancesVersion(m);

export class ShadowCache {
  /** Per layer: draw the static casters this frame. */
  /** Casters marked never still (markNeverStill), found once. */
  private readonly moving = new WeakMap<AbstractMesh, number>();
  private readonly redraw: boolean[];
  /** Per layer: the static casters were drawn and copied this frame. */
  private readonly copied: boolean[];
  private readonly states: (CascadeState | null)[];
  private frame = 0;
  private dirtyAll = true;
  /** No depth copy (this device can't, or it couldn't be made again after a lost context): every layer draws its static casters each frame. */
  private off = false;
  /** Static draws this run (the perf probe): how many layer redraws, of how many layer renders. */
  readonly stats = { redraws: 0, renders: 0, turns: 0, missed: 0 };
  /** A static caster wasn't ready while the static casters were drawn this layer (they are drawn again next frame). */
  private staticMissed = false;
  private readonly lists = { s: [emptyList(), emptyList(), emptyList(), emptyList()], d: [emptyList(), emptyList(), emptyList(), emptyList()] };
  private readonly disposers: (() => void)[] = [];
  /** Counted up each time every layer has to be drawn again because the casters changed: the further seats' caches follow it. */
  private changes = 0;
  private followed = 0;
  /** Casters that can move, watched: their world matrix's update flag, the frame it last changed, and whether cached now. */
  private readonly still = new Map<AbstractMesh, { flag: number; since: number; cached: boolean; at: Float32Array; version: number | null }>();

  private constructor(
    private readonly scene: Scene,
    private readonly gen: ShadowGenerator,
    private readonly csm: CsmInternals | null,
    private depth: DepthCopy,
    private readonly layers: number,
    /** The first view's cache, which watches the casters for a further seat's (null: this is the first's). */
    private readonly lead: ShadowCache | null,
  ) {
    this.followed = lead?.changes ?? 0;
    this.redraw = new Array<boolean>(layers).fill(true);
    this.copied = new Array<boolean>(layers).fill(false);
    this.states = new Array<CascadeState | null>(layers).fill(null);
    this.install();
  }

  /**
   * A cache for `gen` (the cascaded one on high, the single box on medium), or null where it can't run (WebGPU, WebGL1).
   * `lead`: the first view's cache, for a further seat's cascades (split screen on High). Which casters stand still is
   * watched and answered there, once a frame for every seat; each seat keeps its own squares and its own depth.
   */
  static attach(scene: Scene, gen: ShadowGenerator, csm: CascadedShadowGenerator | null, lead: ShadowCache | null = null): ShadowCache | null {
    const map = gen.getShadowMap();
    const rt = map?.renderTarget as unknown as RenderTargetInternals | null;
    if (!map || !rt) return null;
    const layers = csm ? csm.numCascades : 1;
    const depth = DepthCopy.create(scene.getEngine() as unknown as EngineInternals, rt, layers, map.getSize().width);
    if (!depth) return null;
    return new ShadowCache(scene, gen, csm as unknown as CsmInternals | null, depth, layers, lead);
  }

  /** The layer being drawn now. */
  private get layer(): number {
    return this.csm ? (this.csm._currentLayer ?? 0) : 0;
  }

  /**
   * Is `m` drawn into the cache (a shadow proxy, or a movable caster standing still for STILL_FRAMES)? A movable caster
   * is watched from its first ask on.
   */
  isStatic(m: AbstractMesh): boolean {
    if (this.lead) return this.lead.isStatic(m);
    if (isStaticCaster(m)) return true;
    // An instance is drawn with its source: cached when its source is (one whose instances say where they are).
    if (m.isAnInstance) {
      const src = (m as AbstractMesh & { sourceMesh?: AbstractMesh }).sourceMesh;
      return src && instancesVersion(src) !== null ? this.isStatic(src) : false;
    }
    const r = this.still.get(m);
    if (r) return r.cached;
    // (A character's part asks every frame: its walk up the parents once an epoch.)
    if (this.moving.get(m) === neverStillEpoch) return false;
    if (stillable(m)) {
      const w = m.getWorldMatrix();
      this.still.set(m, { flag: w.updateFlag, since: this.frame, cached: false, at: Float32Array.from(w.m), version: copiesVersion(m) });
    } else if (neverStill(m)) this.moving.set(m, neverStillEpoch);
    return false;
  }

  /** Each frame first: movable casters that moved, went or hid leave the cache (all layers redraw), still ones join it. */
  private watchStill(): void {
    if (this.lead) {
      // (The first view's map is drawn before the further seats': its watch is this frame's.)
      if (this.lead.changes !== this.followed) this.dirtyAll = true;
      this.followed = this.lead.changes;
      return;
    }
    for (const [m, r] of this.still) {
      if (m.isDisposed()) {
        this.still.delete(m);
        if (r.cached) this.changed();
        continue;
      }
      const w = m.getWorldMatrix();
      const flag = w.updateFlag;
      // Worked out again isn't moved: a door whose logic sets its turn every frame keeps the same matrix.
      if (flag !== r.flag && sameMatrix(r.at, w.m)) r.flag = flag;
      // A batch whose copies changed (a prop broken, back at a new round, or at another level of detail) moved too.
      const version = copiesVersion(m);
      if (flag !== r.flag || version !== r.version || !m.isEnabled() || !m.isVisible) {
        r.flag = flag;
        r.version = version;
        r.at.set(w.m);
        r.since = this.frame;
        if (r.cached) {
          r.cached = false;
          this.changed();
        }
      } else if (!r.cached && this.frame - r.since >= STILL_FRAMES) {
        // Watched before it hung under a character (a pooled corpse's body back in play under a new avatar): it leaves
        // the watch instead of joining (markNeverStill).
        if (neverStill(m)) {
          this.still.delete(m);
          continue;
        }
        r.cached = true;
        this.changed();
      }
    }
  }

  /** The still casters aren't what they were: every layer draws them again, here and in the further seats' caches. */
  private changed(): void {
    this.dirtyAll = true;
    this.changes++;
  }

  /** Whether layer `layer` draws its static casters this frame (else they come from the cache). */
  drawsStatic(layer: number): boolean {
    return this.redraw[layer] ?? true;
  }

  /**
   * A lost WebGL context came back (Atmosphere): the cached depth copy's texture and framebuffers were the old
   * context's (binding them failed: "object does not belong to this context"), so it is made again on the shadow
   * map's rebuilt depth, and every layer draws its static casters again. Off (static casters drawn every frame) only
   * when it can't be made now: a lost context answers "no" to everything, so a first copy asked in the frames before
   * the loss was noticed says nothing about the device.
   */
  restored(): void {
    const map = this.gen.getShadowMap();
    const rt = map?.renderTarget as unknown as RenderTargetInternals | null;
    const depth = map && rt ? DepthCopy.create(this.scene.getEngine() as unknown as EngineInternals, rt, this.layers, map.getSize().width) : null;
    if (depth) this.depth = depth;
    this.off = !depth;
    this.dirtyAll = true;
  }

  /** The static casters changed (a batch of proxies built or rebuilt): every layer draws them again. */
  invalidate(): void {
    this.changed();
  }

  /** Medium graphics: the box moved this frame (its static casters are drawn again). */
  moved(): void {
    this.dirtyAll = true;
  }

  /** The layer's static casters are drawn: their depth into the cache. */
  private keep(layer: number): void {
    if (!this.depth.copy(layer, true)) this.off = true;
    this.copied[layer] = true;
  }

  private install(): void {
    const gen = this.gen as unknown as GeneratorInternals;
    const map = this.gen.getShadowMap()!;
    // Each frame, before the layers: which layers draw their static casters (and, on high, keep or move their squares).
    const bind = map.onBeforeBindObservable.add(() => this.beginFrame());
    // Bound layer just cleared: start it from the cached static depth (a layer that redraws starts empty).
    const clear = map.onClearObservable.add(() => {
      const L = this.layer;
      this.stats.renders++;
      this.copied[L] = false;
      if (!this.redraw[L]) this.depth.copy(L, false);
      else this.stats.redraws++;
    });
    // A static caster not ready to draw (its shadow shader still compiling, or an alpha-tested leaf whose map is being
    // transcoded again after a lost context) is skipped by Babylon, and the cache would keep the hole until something
    // else redrew it: the trees' canopies cast only their branches after a restore (GPT graphics-recovery audit GR01
    // follow-up). One missed while static casters are drawn makes every layer draw them again next frame, until all are.
    const ready = gen.isReady.bind(gen);
    let drawingStatic = false;
    gen.isReady = (subMesh, useInstances, isTransparent) => {
      const ok = ready(subMesh, useInstances, isTransparent);
      if (!ok && drawingStatic) this.staticMissed = true;
      return ok;
    };
    this.disposers.push(() => void (gen.isReady = ready));
    // A layer that redraws: static casters first, then their depth into the cache, then the moving ones.
    const render = gen._renderForShadowMap.bind(gen);
    gen._renderForShadowMap = (opaque, alphaTest, transparent, depthOnly) => {
      const L = this.layer;
      if (!this.redraw[L] || this.copied[L]) return render(opaque, alphaTest, transparent, depthOnly);
      const { s, d } = this.lists;
      const isStatic = (m: AbstractMesh) => this.isStatic(m);
      split(opaque, s[0]!, d[0]!, isStatic);
      split(alphaTest, s[1]!, d[1]!, isStatic);
      split(transparent, s[2]!, d[2]!, isStatic);
      split(depthOnly, s[3]!, d[3]!, isStatic);
      drawingStatic = true;
      try {
        render(s[0]!, s[1]!, s[2]!, s[3]!);
      } finally {
        drawingStatic = false;
      }
      if (this.staticMissed) {
        this.staticMissed = false;
        this.dirtyAll = true;
        this.stats.missed++;
      }
      this.keep(L);
      render(d[0]!, d[1]!, d[2]!, d[3]!);
      for (const l of [...s, ...d]) {
        l.data.length = 0;
        l.length = 0;
      }
    };
    // A redrawn layer that had nothing to draw at all: its (empty) depth is still the cache's.
    const after = map.onAfterRenderObservable.add(() => {
      const L = this.layer;
      if (this.redraw[L] && !this.copied[L]) this.keep(L);
    });
    this.disposers.push(() => {
      map.onBeforeBindObservable.remove(bind);
      map.onClearObservable.remove(clear);
      map.onAfterRenderObservable.remove(after);
      gen._renderForShadowMap = render;
    });
    const csm = this.csm;
    if (csm) {
      // Each cascade's square round the camera (centredSlice), grown by its margin, as it is worked out.
      const frustum = csm._computeCascadeFrustum.bind(csm);
      csm._computeCascadeFrustum = (i: number) => {
        frustum(i);
        const eye = csm.stabilizeCascades ? csm._getCamera()?.globalPosition : null;
        const corners = csm._frustumCornersWorldSpace[i];
        if (eye && corners?.length) {
          const r = centredSlice(eye, corners);
          csm._frustumCenter[i]!.copyFrom(eye);
          csm._cascadeMaxExtents[i]!.setAll(r);
          csm._cascadeMinExtents[i]!.setAll(-r);
        }
        const k = 1 + (CASCADE_MARGIN[i] ?? CASCADE_MARGIN[CASCADE_MARGIN.length - 1]!);
        csm._cascadeMinExtents[i]!.scaleInPlace(k);
        csm._cascadeMaxExtents[i]!.scaleInPlace(k);
      };
      // Work the squares out as before, then keep each cascade's last square while it still holds its view slice.
      const compute = csm._computeMatrices.bind(csm);
      csm._computeMatrices = () => {
        compute();
        this.keepSquares();
      };
      this.disposers.push(() => {
        csm._computeCascadeFrustum = frustum;
        csm._computeMatrices = compute;
      });
    }
  }

  /** Before the layers each frame: which draw their static casters. */
  private beginFrame(): void {
    if (this.csm) return; // keepSquares (inside the cascades' matrices update, just before this) decides per cascade.
    this.frame++;
    this.watchStill();
    const st = this.states[0];
    const due = this.off || this.dirtyAll || !st || refreshDue(this.frame, 0, st.drawn);
    this.redraw[0] = due;
    if (due) {
      this.dirtyAll = false;
      this.states[0] = { ...(st ?? blankState()), drawn: this.frame };
    }
  }

  /** High graphics: per cascade, keep last frame's square (and its cached static depth) or take the new one. */
  private keepSquares(): void {
    const csm = this.csm!;
    this.frame++;
    this.watchStill();
    const all = this.dirtyAll || this.off;
    this.dirtyAll = false;
    const need = this.need;
    const turned = this.turned;
    const fresh = this.fresh;
    for (let i = 0; i < this.layers; i++) {
      const center = csm._frustumCenter[i]!;
      const grown = csm._cascadeMaxExtents[i]!.x;
      const k = 1 + (CASCADE_MARGIN[i] ?? CASCADE_MARGIN[CASCADE_MARGIN.length - 1]!);
      const f = (fresh[i] ??= { x: 0, y: 0, z: 0, r: 0 });
      f.x = center.x;
      f.y = center.y;
      f.z = center.z;
      f.r = grown / k;
      const st = this.states[i];
      need[i] = all || !st || !cascadeHolds(st.sphere, f) || refreshDue(this.frame, i, st.drawn);
      // The light turned (the day cycle's shadow step): spread over frames (spreadRedraws).
      turned[i] = st && Vector3.DistanceSquared(st.light, csm._lightDirection) >= 1e-10 ? turnDegrees(st.light, csm._lightDirection) : 0;
    }
    const redraw = spreadRedraws(need, turned);
    for (let i = 0; i < this.layers; i++) {
      const st = this.states[i];
      this.redraw[i] = redraw[i]!;
      if (redraw[i] && !need[i]) this.stats.turns++;
      if (!redraw[i] && st) this.restore(i, st);
      else {
        const f = fresh[i]!;
        const grown = csm._cascadeMaxExtents[i]!.x;
        this.states[i] = this.snapshot(i, { x: f.x, y: f.y, z: f.z, r: grown }, st ?? null);
      }
    }
  }

  private readonly need: boolean[] = [];
  private readonly turned: number[] = [];
  private readonly fresh: CascadeSphere[] = [];

  private snapshot(i: number, sphere: CascadeSphere, reuse: CascadeState | null): CascadeState {
    const csm = this.csm!;
    const st = reuse ?? blankState();
    st.sphere = sphere;
    st.view.copyFrom(csm._viewMatrices[i]!);
    st.proj.copyFrom(csm._projectionMatrices[i]!);
    st.transform.copyFrom(csm._transformMatrices[i]!);
    st.min.copyFrom(csm._cascadeMinExtents[i]!);
    st.max.copyFrom(csm._cascadeMaxExtents[i]!);
    st.center.copyFrom(csm._frustumCenter[i]!);
    st.cameraPos.copyFrom(csm._shadowCameraPos[i]!);
    st.array.set(csm._transformMatricesAsArray.subarray(i * 16, i * 16 + 16));
    st.light.copyFrom(csm._lightDirection);
    st.drawn = this.frame;
    return st;
  }

  private restore(i: number, st: CascadeState): void {
    const csm = this.csm!;
    csm._viewMatrices[i]!.copyFrom(st.view);
    csm._projectionMatrices[i]!.copyFrom(st.proj);
    csm._transformMatrices[i]!.copyFrom(st.transform);
    csm._cascadeMinExtents[i]!.copyFrom(st.min);
    csm._cascadeMaxExtents[i]!.copyFrom(st.max);
    csm._frustumCenter[i]!.copyFrom(st.center);
    csm._shadowCameraPos[i]!.copyFrom(st.cameraPos);
    csm._transformMatricesAsArray.set(st.array, i * 16);
  }

  dispose(): void {
    for (const d of this.disposers) d();
    this.disposers.length = 0;
    this.depth.dispose();
    void this.scene;
  }
}

function blankState(): CascadeState {
  return {
    sphere: { x: 0, y: 0, z: 0, r: 0 },
    view: Matrix.Identity(),
    proj: Matrix.Identity(),
    transform: Matrix.Identity(),
    min: new Vector3(),
    max: new Vector3(),
    center: new Vector3(),
    cameraPos: new Vector3(),
    array: new Float32Array(16),
    light: new Vector3(),
    drawn: 0,
  };
}

function sameMatrix(a: Float32Array, b: ArrayLike<number>): boolean {
  for (let i = 0; i < 16; i++) if (Math.abs(a[i]! - b[i]!) > 1e-6) return false;
  return true;
}

/** Sort a rendering list's submeshes into static casters (`s`) and the rest (`d`). */
function split(from: SubList, s: SubList, d: SubList, isStatic: (m: AbstractMesh) => boolean): void {
  s.length = 0;
  d.length = 0;
  for (let i = 0; i < from.length; i++) {
    const sub = from.data[i]!;
    const to = isStatic(sub.getRenderingMesh()) ? s : d;
    to.data[to.length++] = sub;
  }
}
