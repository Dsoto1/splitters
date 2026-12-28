import { copiesChanged, placedBox, tellCopies, tellThinCopies } from './sideCopies.ts';
import { isLight } from '../lightSquares.ts';
import type { Scene } from '@babylonjs/core/scene';
import { EyesMoved, nearestDist } from './viewSeats.ts';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Material } from '@babylonjs/core/Materials/material';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { flameMaterial } from './propFlames.ts';
import { pickPropLevel, propLodEdges, reachDistance } from './propLod.ts';
import { bySquare, smallCasts } from './shadowCasters.ts';
import { mergeItems, shownIndices } from './propMerge.ts';
import { kitOneFinish, type KitFinish } from './kitOne.ts';
import { PROP_FADE_ATTRIBUTE, PROP_FADE_MS, fadeInValue, fadeOutValue, withPropFade } from './propFade.ts';

/**
 * Static props drawn in batches (docs/PERF_96.md, "Performance round 3"). Every placed prop used to be a node of
 * GPU instances (one per material of its merged model): one draw per model and material, but every copy was a mesh
 * Babylon looked at every frame (frustum, level of detail, its matrix copied into the instance buffer). Shingle Point's
 * 446 props were 630 of a frame's 1,300 active meshes. Here the copies of a model in each PROP_SECTOR square are thin
 * instances of one mesh per material: one mesh to look at and one draw per model, material and square, with buffers
 * that only change when a copy changes its level of detail.
 *
 * - **Tints** ride in the instance colour (the same albedo × tint product a tinted copy's own material made).
 * - **Levels of detail**: each copy picks its level by its distance to the camera whenever the camera has moved a
 *   metre, as the environment renderer does, at distances set by its size on screen with hysteresis (propLod.ts: no
 *   pop a few metres away, no flicker at the line); a batch's buffer is rebuilt only when a copy joins or leaves.
 * - **Shadows**: batches that never change (no levels of detail) are static thin instances, merged into the shadow
 *   proxies like the instances were. Batches with levels of detail cast as they draw (as instances did). Small clutter
 *   casts only within `smallReach` of the camera: one shadow-only batch per model holds the copies that near. With
 *   `shadowSets` (cheaper small casters, game/shadowCasters.ts; `?perfoff=smallcasters` turns it off) batches with
 *   levels of detail cast nothing: a static shadow-only batch per square at full detail does, merged into the proxies
 *   like the others, and small clutter's near batch takes copies in a band (in at 20 m, out past 24 m: no flicker).
 * - Collision and shots never used these meshes (the level's shapes and the server do); nothing about them changes.
 *
 * - **Breakable props** (furniture, a destruction map's, a log given health: shared `isBreakableProp`) are copies too,
 *   merged with their square's other props while they stand (below; `?perfoff=breakmerge`: in batches of their own, or
 *   GPU instances where there are few copies, a draw for every model file in view). A broken one leaves the drawing
 *   (`shown`, from its root switched off: GameView's breakProp and applyPropStates) and comes back with the next round,
 *   the meshes kept: merged, its square's index lists are made again without it once at the next update, whatever many
 *   broke; in a batch (a model too heavy to merge), it leaves the batch's buffer. Its shadow is never merged into the
 *   shadow proxies, so it goes with it: a merged one casts through a shadow-only batch of its model's breakable copies
 *   in the square. Those batches count their changes (`thinVersion`), so the static shadow cache (shadowCache.ts) keeps
 *   them while none breaks, as it keeps a door standing still.
 *
 * Models that can't be merged (animated, skinned, morphing) or carry a billboard level stay on the instance path, as do
 * props that ride movers (the caller keeps those out). `?perfoff=breakbatch` keeps breakable props out too (GameView).
 *
 * - **Merged** (`merge`, docs/PERF_PROPS_2026-11-23.md; `?perfoff=propmerge`): still copies, breakable or not, of models
 *   whose parts are opaque and small enough (MERGE_MODEL_VERTICES over the map's copies), are not thin instances: every
 *   such copy in a MERGE_CELL square is one mesh per material with the others, every level of detail in it
 *   (game/propMerge.ts), whatever its model, so a sink and the mirror above it, drawn with their pack's shared atlas
 *   material (content/models.ts, `?perfoff=propatlas`), are one draw. Each copy still picks its own level of detail; a
 *   change rebuilds only the index list of its square's meshes. Their tints are in their vertex colours. They cast
 *   through static shadow-only batches of their model at full detail, merged into the shadow proxies, as models with
 *   levels of detail already did. Models that can't merge keep their batches, or (fewer than PROP_BATCH_MIN copies)
 *   their GPU instances.
 *
 * - **Fades** (`fade`, game/propFade.ts; `?perfoff=propfade`): a copy changing its level of detail, batched or merged,
 *   leaves its batch or square for PROP_FADE_MS and draws in both levels through its model's fade meshes (thin
 *   instances, one per level and part, made with the batches so their shaders are built at the loading gate), the new
 *   level dithering in as the old one dithers out; then it is back in its batch or square at the new level. A copy
 *   whose model comes in after the start (`live`: the loading gate's wait for the props is over) dithers in the same
 *   way the first time it draws, where it popped in. A jump of the camera (a respawn) swaps at once, as before.
 */

/** A fading copy's progress now (0-1): rising when its target is the level under it in the pattern, falling otherwise. */
function fadeProgress(c: Copy, now: number): number {
  const d = (now - c.fadeT0) / PROP_FADE_MS;
  return Math.min(1, Math.max(0, c.fadeLowIsTarget ? c.fadeP0 + d : c.fadeP0 - d));
}

/** The camera moving more than this (m) between two updates is a jump (a respawn): levels swap at once, no fade. */
const JUMP = 12;

/** Merged copies are grouped by squares of this many metres (culled per square, a mesh per material), as wide as the batches'. */
export const MERGE_CELL = 128;
/**
 * A model merges only when its full-detail vertices times its copies on the map stay under this: merging copies their
 * geometry (thin instances share it), so many copies of a heavy model stay thin instances.
 */
export const MERGE_MODEL_VERTICES = 120_000;
/** Whether a model with `vertices` at full detail and `copies` on the map is merged (its parts opaque: the caller's). */
export function mergesModel(vertices: number, copies: number): boolean {
  return vertices * copies <= MERGE_MODEL_VERTICES;
}

/** Batches are per model, material and square of this many metres (culled per square) at full detail. */
export const PROP_SECTOR = 128;
/**
 * Lighter levels of detail are batched by wider squares: twice as wide a level, at most four times (128, 256, 512 m).
 * Far copies are small and few to a square: St. Jasper's beds, dressers and chairs at range were a draw for every few.
 */
export function propSectorSize(level: number): number {
  return PROP_SECTOR * Math.min(4, 2 ** Math.max(0, level));
}
/**
 * A model is batched only when the map has at least this many copies of it. Fewer copies draw as GPU instances: one
 * draw per material for all of them, where batches split them by square and level of detail (Market Town's 54 props,
 * five copies at most of any model, came out at twice the draws and no fewer meshes).
 */
export const PROP_BATCH_MIN = 8;
/**
 * Whether the game hands a prop to the batches: its model has PROP_BATCH_MIN copies on the map (`copies`), and it
 * doesn't break, or breakable props are batched too (`breakBatched`, on unless `?perfoff=breakbatch`; off, a prop the
 * map makes breakable (`breakable`: shared isBreakableProp) or the catalogue calls breakable is its own node, as before).
 * Whatever its copies, one that may be merged is handed over too (`merge`; a breakable one with `breakMerged`, on
 * unless `?perfoff=breakmerge`): `add` gives it back if its model can't be.
 */
export function joinsPropBatch(copies: number, breakable: boolean, catalogueBreakable: boolean, breakBatched: boolean, merge = false, breakMerged = false): boolean {
  if (merge && (!breakable || (breakBatched && breakMerged))) return true;
  return copies >= PROP_BATCH_MIN && (breakBatched || (!breakable && !catalogueBreakable));
}

interface Level {
  /** Camera distance (m) from which this level draws, as the model was written (each copy's own: Copy.edges). */
  distance: number;
  /** The level's meshes (one per material), as geometry and material; empty: nothing drawn (culled at range). */
  parts: { data: VertexData; material: Material | null; sideOrientation: number; hasVertexAlpha: boolean }[];
}

interface Model {
  path: string;
  levels: Level[];
  /** Full-detail vertices (all parts). */
  vertices: number;
  /** Every part opaque, with triangles: it can be merged (`merge`). */
  mergeable: boolean;
  /** Bounding-sphere centre (model space) and radius, for distances. */
  center: Vector3;
  radius: number;
}

interface Copy {
  root: TransformNode;
  matrix: Float32Array;
  color: [number, number, number, number];
  /** World centre and radius of its bounds. */
  x: number;
  y: number;
  z: number;
  r: number;
  level: number;
  /** Where each level starts for this copy (propLod.ts propLodEdges: by its size on screen). */
  edges: number[];
  small: boolean;
  /** Under a roof or the floor above (shared `indoorProps`): out of the sun's shadow pass. */
  indoor: boolean;
  /** In its model's near-shadow batch now (small clutter, `shadowSets`: the band's memory). */
  nearIn: boolean;
  /** Whether it casts no shadow at range: every copy of the model in its PROP_SECTOR square is small clutter, or it is indoors. */
  quiet: boolean;
  /** It can break: drawn only while its root is enabled (`gone`). */
  breakable: boolean;
  /** Drawn merged with the other copies of its square (`merge`), not in a batch. */
  merged: boolean;
  /** Its model's group. */
  group: Group;
  /** Its square of merged copies (null until placed in one). */
  cell: Cell | null;
  /** Its parts of light materials are drawn with the whole map's (`whole`), not with its square's. */
  inWhole: boolean;
  /** Fading (`fade`): the level it is leaving (-2: none, it is coming in from nothing), or -1 when not fading. */
  fadeFrom: number;
  /** When its fade began or turned (ms, the update clock), and its progress then (0-1). */
  fadeT0: number;
  fadeP0: number;
  /**
   * Which level draws the pixels under the progress in the dither pattern (game/propFade.ts): the level it is going to
   * (the progress rises to 1), or, once it turned back mid-fade, the one it is leaving (the progress falls back to 0).
   * Each pixel so keeps its level when a fade turns back: the dissolve runs backwards.
   */
  fadeLowIsTarget: boolean;
  /** It has drawn at some level (a later rebuild of its batches doesn't fade it in again). */
  seen: boolean;
  /** It joined after the start (`live`): its first level fades in. */
  late: boolean;
  /** Its level waits for its turn after a scope went up or down (`later`). */
  later?: boolean;
}

/** A model's fade meshes for one level: the copies fading in or out of that level, each with its `propFade`. */
interface FadeSet {
  level: number;
  meshes: Mesh[];
  matrices: Float32Array;
  colors: Float32Array;
  values: Float32Array;
  /** Copies drawn now (0: switched off). */
  shown: number;
}

/** A square's merged copies and their meshes, one per material (each holding every level of detail). */
interface Cell {
  key: string;
  copies: Copy[];
  meshes: MergedMesh[];
  /** Copies joined or left: the meshes are made again. */
  stale: boolean;
  /** A copy changed its level of detail: the meshes' index lists are made again. */
  levels: boolean;
}

interface MergedMesh {
  mesh: Mesh;
  /** What it holds, in order (their triangles, `ranges`, follow each other): each copy at each of its levels. */
  items: { copy: Copy; level: number }[];
  indices: Uint32Array;
  ranges: Int32Array;
  /**
   * Which items its index list last set draws (1 each), or none yet: a mesh made (again) always sets its list. A list
   * the same as the one there isn't set again (GPT audit R05: Babylon replaced the buffer and rebuilt the submeshes for
   * it, 61–92 % of the lists set in play).
   */
  drawn?: Uint8Array;
  /** The flags asked for next, and the room its index lists are written in, over and over (a list is up to half a megabyte, and one was made anew each time a copy changed its level). */
  next?: Uint8Array;
  room?: Uint32Array;
}

/** Broken: its root is switched off until the next round. */
const gone = (c: Copy): boolean => c.breakable && !c.root.isEnabled(false);

/** Whether a copy draws at `level` in its square's mesh or its batch: it is at that level, whole, and not fading (its model's fade meshes draw it then). */
const draws = (c: Copy, level: number): boolean => c.level === level && c.fadeFrom === -1 && !gone(c);

/** The box of a level's part, in the model's space (worked out once). */
const partBoxes = new WeakMap<VertexData, { lo: number[]; hi: number[] }>();
function partBounds(data: VertexData): { lo: number[]; hi: number[] } {
  let b = partBoxes.get(data);
  if (!b) {
    b = { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
    const p = data.positions!;
    for (let i = 0; i < p.length; i++) {
      const a = i % 3;
      if (p[i]! < b.lo[a]!) b.lo[a] = p[i]!;
      if (p[i]! > b.hi[a]!) b.hi[a] = p[i]!;
    }
    partBoxes.set(data, b);
  }
  return b;
}

/** What a set of thin-instanced meshes draws from: its copies, and the buffers those drawn now are written into. */
interface Copies {
  copies: Copy[];
  meshes: Mesh[];
  matrices: Float32Array;
  colors: Float32Array | null;
}

/** The copies that may draw in it are its square's; those at its level do. */
interface Batch extends Copies {
  level: number;
  dirty: boolean;
}

/** The copies of one model, and their batches by level, square (that level's size) and whether they cast. */
interface Group {
  model: Model;
  copies: Copy[];
  tinted: boolean;
  /** Copies joined since the batches were made: they are made again (sizes change). */
  stale: boolean;
  batches: Map<string, Batch>;
  /** Static shadow-only batches at full detail (`shadowSets`, models with levels of detail; merged copies always). */
  shadows: Mesh[];
  /** The same for its merged copies that can break, by square: what is broken leaves them (`shown`). */
  breakShadows: Copies[];
  /** Fade meshes by level (`fade`, models with levels of detail whose materials take it; null: its copies swap). */
  fades: FadeSet[] | null;
  /** Its copies fading now. */
  fading: Copy[];
}

/** Shadow-only batch of a model's small copies near the camera. */
interface NearCasters {
  model: Model;
  copies: Copy[];
  meshes: Mesh[];
  matrices: Float32Array;
  shown: number;
}

export interface PropBatchStats {
  /** Batch meshes (enabled or not). */
  meshes: number;
  /** Copies drawn through batches. */
  copies: number;
  /** Models batched. */
  models: number;
  /** Of `copies`, those that can break, and of those the ones broken now (out of their batch). */
  breakable?: number;
  hidden?: number;
  /** Static shadow-only batch meshes (`shadowSets`). */
  shadows?: number;
  /** Copies drawn merged (`merge`), and the merged meshes. */
  merged?: number;
  mergedMeshes?: number;
  /** Copies fading now, and fades begun so far (`fade`). */
  fading?: number;
  fades?: number;
  /** Squares and models whose levels wait for their turn after a scope went up or down (none: left out). */
  waiting?: number;
}

/** Where a copy is drawn (tests and the e2e flows): its batch's meshes, how many copies they draw, whether it is one. */
export interface PropCopyState {
  breakable: boolean;
  /** Its batch's meshes (one per material at its level of detail); empty before its first update. */
  meshes: string[];
  /** Copies its batch draws now (0 when the batch is switched off). */
  drawn: number;
  /** Whether its own matrix is among those drawn. */
  drawnHere: boolean;
  /** Its level of detail (-1 before its first update). */
  level?: number;
  /** Fading between levels (`fade`): drawn through its model's fade meshes for now. */
  fading?: boolean;
}

/**
 * A merged mesh draws `sub` of its triangles from now on. Its one piece stays (`setIndices` makes a new one, and its
 * material works out every shader line afresh for that: 3 of the 8 ms a scope coming up cost on St. Jasper's, High).
 */
function setShown(mesh: Mesh, sub: Uint32Array): void {
  const piece = mesh.subMeshes.length === 1 ? mesh.subMeshes[0]! : null;
  if (piece) {
    piece.indexStart = 0;
    piece.indexCount = sub.length;
  }
  mesh.setIndices(sub, mesh.getTotalVertices(), false, !!piece);
}

/** What a static model offers for batching: its merged per-material meshes with their levels (ModelLibrary.staticSources). */
export type StaticSources = (path: string) => Promise<Mesh[] | null>;

/** Milliseconds of a frame for the squares that wait after a scope went up or down. */
const LATER_MS = 1;

/** What a view shows: where it looks (length 1) and the cosine and sine of the angle to its corners. */
export interface Sight {
  x: number;
  y: number;
  z: number;
  cos: number;
  sin: number;
}

/** The sight of a view looking along `f` (length 1) with a vertical field of view `fov`, `aspect` times as wide as high. */
export function sightOf(f: { x: number; y: number; z: number }, fov: number, aspect: number): Sight {
  const a = Math.atan(Math.tan(fov / 2) * Math.hypot(1, aspect));
  return { x: f.x, y: f.y, z: f.z, cos: Math.cos(a), sin: Math.sin(a) };
}

/** Metres round a copy's own point that count as it (a large piece reaches into the view from beside it). */
const SIGHT_MARGIN = 6;
/** How far outside the view a point is, from its edge, as an angle (radians; behind you the most): the order the rest follows in. */
function besideSight(s: Sight, dx: number, dy: number, dz: number): number {
  const along = dx * s.x + dy * s.y + dz * s.z;
  const across = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along));
  return Math.atan2(across, along) - Math.atan2(s.sin, s.cos);
}
function inSight(s: Sight, dx: number, dy: number, dz: number): boolean {
  const along = dx * s.x + dy * s.y + dz * s.z;
  const across = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along));
  // (Metres outside the cone: negative inside.)
  return across * s.cos - along * s.sin <= SIGHT_MARGIN;
}

export class PropBatches {
  private readonly models = new Map<string, Promise<Model | null>>();
  private readonly groups = new Map<string, Group>();
  private readonly near = new Map<string, NearCasters>();
  private lastX = Infinity;
  private lastY = Infinity;
  private lastZ = Infinity;
  /** The camera at the last update (any frame): a jump from there swaps levels at once. */
  private prevX = Infinity;
  private prevY = Infinity;
  private prevZ = Infinity;
  /** Each placed root's copy, for `shown` and `copyState`. */
  private readonly byRoot = new Map<TransformNode, { g: Group; copy: Copy }>();
  private readonly cells = new Map<string, Cell>();
  /**
   * Every merged copy again, for the materials there is little of on the map (lightSquares.ts): one mesh each, whatever
   * the square, instead of one a square. A copy that came in after the start stays with its square, whole: the light
   * ones are never all made again in play.
   */
  private whole: Cell | null = null;
  /** Which materials (`partKey`) are light, worked out as squares are made and settled once the start is past. */
  private readonly light = new Map<string, boolean>();
  /** Copies still joining (their models loading): merged squares are made once none is. */
  private joining = 0;
  private seq = 0;
  private disposed = false;
  /** Groups with copies fading now. */
  private readonly fadingGroups = new Set<Group>();
  /**
   * Squares a merged copy left (broken) or came back to since the last update, and shadow batches the same: each made
   * again once at the next one, before that frame draws, whatever many broke (a blast's ten are one list a material).
   */
  private readonly brokenCells = new Set<Cell>();
  private readonly brokenShadows = new Set<Copies>();
  /** Fades begun (tests, the e2e flows). */
  private fadesBegun = 0;
  /**
   * The start is past (the loading gate's wait for the props, GameView.prewarm): a copy joining from now on (its model
   * came in late) dithers in where it would have popped in.
   */
  live = false;

  constructor(
    private readonly scene: Scene,
    private readonly sources: StaticSources,
    /** Small clutter casts within this many metres of the camera (Atmosphere.SMALL_CASTER_REACH). */
    private readonly smallReach: number,
    /** Cheaper small casters (game/shadowCasters.ts): static full-detail shadow batches, the near band. */
    private readonly shadowSets = false,
    /** Still copies merged per square and material (`?perfoff=propmerge` turns it off). */
    private readonly merge = false,
    /** Keep the merged meshes' vertices in the page too (tests read them back; the game never does). */
    private readonly keepMergedData = false,
    /** Dithered fades between levels of detail (game/propFade.ts; `?perfoff=propfade` turns it off). */
    private readonly fade = false,
    /**
     * `names`: the start of its meshes' names (`static`; the backdrop's `backdrop`, which keeps them out of the shadow
     * pass, splats and the like, as its instances were). `shadows` false: nothing it draws casts, and it makes no
     * shadow-only batches (the backdrop past the border, docs/perf/2026-12-09-backdrop.md). `squares`: its batches' and
     * merged squares' width as a multiple of the usual (MERGE_CELL, propSectorSize): far scenery seen whole from inside
     * the map draws in fewer, wider squares. `receive`: its meshes take the sun's shadows themselves (the map's are given
     * them by the shadow setup, Atmosphere, which leaves `backdrop_…` meshes out; the backdrop's instances took them
     * through their shared sources). `instanceLod`: levels switch where the model's GPU instances switch theirs (sized by
     * the model as written, content/models.ts), not by each copy's own size: the backdrop's look as it was.
     * `mergeBreakable` false: copies that can break aren't merged (`?perfoff=breakmerge`).
     * `lightLimit`: a material with no more triangles than this over the map's merged copies isn't cut by squares.
     * `kitOne`: a square's merged furniture of our own kit shares one material (kitOne.ts, `kitOneOn`): `true` without its
     * surfaces' grain (Low), 'grain' with it (Medium and High).
     */
    opts: { names?: string; shadows?: boolean; squares?: number; receive?: boolean; instanceLod?: boolean; mergeBreakable?: boolean; kitOne?: boolean | 'grain'; lightLimit?: number } = {},
  ) {
    this.names = opts.names ?? 'static';
    this.shadows = opts.shadows ?? true;
    this.squares = opts.squares ?? 1;
    this.receive = opts.receive ?? false;
    this.instanceLod = opts.instanceLod ?? false;
    this.mergeBreakable = opts.mergeBreakable ?? true;
    this.kitOne = opts.kitOne ?? false;
    this.lightLimit = opts.lightLimit ?? 0;
    // A lost WebGL context came back: Babylon rebuilds every buffer from the data its geometry kept, and the merged
    // squares kept none (their vertices dropped once uploaded): they are made again from their models (restored).
    const engine = scene.getEngine();
    // The engine outlives the scene (MapMaker's view after a Test): the watch goes with the scene too, not only with
    // dispose, or the engine keeps the ended match's scene through it (the backdrop's belt batches are never disposed
    // but with their scene: editortools, "the Test's ended match is not kept in memory").
    const back = engine.onContextRestoredObservable.add(() => this.restored());
    const gone = scene.onDisposeObservable.addOnce(() => this.stopWatching());
    this.stopWatching = () => {
      engine.onContextRestoredObservable.remove(back);
      scene.onDisposeObservable.remove(gone);
    };
  }

  private readonly stopWatching: () => void;

  /**
   * After a lost WebGL context came back (GPT graphics-recovery audit GR01): every merged square drawn now is made
   * again from its models' levels, as at the start. Babylon rebuilds a buffer from the data its geometry kept; the merged
   * meshes keep none (`keepMergedData`), so it had only a size: zeros on the card, and the square drawn as nothing (or
   * an "insufficient buffer size" error) until the map was loaded again. A copy fading keeps fading (its fade meshes
   * keep their data). The work and the passing memory are the start's for those squares; nothing more is kept.
   */
  restored(): void {
    if (this.disposed || this.keepMergedData) return;
    for (const cell of this.cells.values()) if (!cell.stale && cell.meshes.length) this.buildCell(cell);
    this.finishes.clear();
  }

  private readonly instanceLod: boolean;
  private readonly mergeBreakable: boolean;
  private readonly kitOne: boolean | 'grain';
  /** The most triangles all copies' parts of one material may have to be drawn whole (0: none is). */
  private readonly lightLimit: number;
  /** What `kitOneFinish` said of each material, while the squares of one update are made (`buildCell`). */
  private readonly finishes = new Map<Material | null, KitFinish | null>();

  private readonly receive: boolean;

  private readonly names: string;
  private readonly shadows: boolean;
  private readonly squares: number;

  /**
   * Draw the prop under `root` (placed and turned: its world matrix is the copy's) as a copy of model `path` in its
   * square's batch. Resolves false when the model can't be batched: the caller draws it as before. A `breakable` copy
   * draws only while `root` is enabled (tell `shown` when that changes). `copies`: the model's copies on the map; with
   * fewer than PROP_BATCH_MIN a copy is taken only to be merged (otherwise it resolves false: GPU instances draw it).
   * `leave`: the parts with these materials stay out, for the caller to draw (a fire prop's own flame, which gives way
   * to its effect copy by copy; the same for every copy of a model).
   */
  add(path: string, root: TransformNode, small: boolean, tint: string | null, indoor = false, breakable = false, copies = Infinity, leave: readonly string[] = []): Promise<boolean> {
    this.joining++;
    const p = this.join(path, root, small, tint, indoor, breakable, copies, leave).finally(() => {
      // The last copy in: the merged squares are made at the next update.
      if (--this.joining === 0) this.lastX = Infinity;
    });
    this.pending.push(p);
    return p;
  }

  private readonly pending: Promise<boolean>[] = [];

  /** Every copy added so far is in its batch (or turned away). */
  async settled(): Promise<void> {
    await Promise.allSettled(this.pending);
  }

  private async join(path: string, root: TransformNode, small: boolean, tint: string | null, indoor: boolean, breakable: boolean, copies: number, leave: readonly string[]): Promise<boolean> {
    const model = await this.model(path, leave);
    if (!model || this.disposed || root.isDisposed()) return false;
    const merged = this.merge && (!breakable || this.mergeBreakable) && model.mergeable && mergesModel(model.vertices, copies);
    // Too few copies for a batch, and not merged: GPU instances draw it, as before.
    if (copies < PROP_BATCH_MIN && !merged) return false;
    root.computeWorldMatrix(true);
    // It never moves (props that ride movers aren't batched): its matrix is the copy's for good.
    root.freezeWorldMatrix();
    const w = root.getWorldMatrix();
    const matrix = Float32Array.from(w.m);
    const c = Vector3.TransformCoordinates(model.center, w);
    const s = Math.max(w.getRow(0)!.length(), w.getRow(1)!.length(), w.getRow(2)!.length());
    const color: [number, number, number, number] = tint ? [...Color3.FromHexString(tint).asArray(), 1] as [number, number, number, number] : [1, 1, 1, 1];
    let g = this.groups.get(path);
    if (!g) this.groups.set(path, (g = { model, copies: [], tinted: false, stale: false, batches: new Map(), shadows: [], breakShadows: [], fades: null, fading: [] }));
    const r = model.radius * s;
    const edges = propLodEdges(model.levels.map((l) => l.distance), this.instanceLod ? model.radius : r);
    const copy: Copy = { root, matrix, color, x: c.x, y: c.y, z: c.z, r, level: -1, edges, small, indoor, nearIn: false, quiet: small || indoor, breakable, merged, group: g, cell: null, inWhole: false, fadeFrom: -1, fadeT0: 0, fadeP0: 0, fadeLowIsTarget: true, seen: false, late: this.live && this.fade };
    g.copies.push(copy);
    this.byRoot.set(root, { g, copy });
    if (tint && !merged) g.tinted = true;
    g.stale = true;
    // Indoors (under a roof: shared map/indoors.ts) it casts nothing, near the camera or not: the sun never reaches it.
    if (small && !indoor && this.shadows) this.nearOf(model).copies.push(copy);
    this.lastX = Infinity;
    return true;
  }

  /**
   * The model's levels for batching (null: not batchable). A file that didn't load rejects (the copy's caller is told,
   * and copies nothing else of it) and is forgotten, so a later copy asks again.
   */
  private model(path: string, leave: readonly string[]): Promise<Model | null> {
    let p = this.models.get(path);
    if (!p) {
      p = this.sources(path).then((src) => (src ? toModel(path, leave.length ? src.filter((m) => !flameMaterial(m.material?.name, leave)) : src) : null));
      const mine = p;
      p.catch(() => this.models.get(path) === mine && this.models.delete(path));
      this.models.set(path, p);
    }
    return p;
  }

  /**
   * Each frame (cheap unless the camera moved a metre): every copy's level of detail from the camera, the batches
   * whose copies changed level rebuilt, and the small copies near the camera into the shadow-only batches.
   */
  private readonly eyesMoved = new EyesMoved();
  private readonly eyesJumped = new EyesMoved();

  /**
   * A scope went up or down (propLod.ts setPropLodZoom): the next update looks at every level again, without a step taken.
   * `sight` (going up): what the scoped view shows changes in that update where the view snaps ('now'); the rest of the
   * map, all of it going down, and where the view eases in ('ease') all of it from the middle of the view outwards,
   * follows a few squares a frame (stepLater). All at once held the frame the scope comes up in on a map of 1,400 props.
   */
  reachChanged(how: 'now' | 'ease', sight: Sight | null = null): void {
    if (Number.isFinite(this.lastX)) this.lastX = Infinity;
    this.scoped = { how, sight };
  }
  private scoped: { how: 'now' | 'ease'; sight: Sight | null } | null = null;
  /** Copies whose level waits for its turn after a scope went up or down, by the square or the model they are drawn with. */
  private later: { copies: [Group, Copy][]; cell: Cell | null }[] = [];

  /**
   * The next of them, LATER_MS of a frame, one square at the least. They swap to the level they have by now: dissolving
   * hundreds of them for 300 ms cost 3 to 5 ms a frame and 10 as it began, while the whole picture grows or shrinks.
   */
  private stepLater(camera: Vector3, now: number): void {
    const start = performance.now();
    while (this.later.length) {
      const { copies, cell } = this.later.shift()!;
      const groups = new Set<Group>();
      for (const [g, c] of copies) {
        c.later = false;
        if (g.stale || c.level < 0) continue;
        this.relevel(g, c, Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z), false, now);
        groups.add(g);
      }
      for (const g of groups) for (const b of g.batches.values()) if (b.dirty) this.fill(b);
      if (cell?.levels && !cell.stale) this.showLevels(cell);
      if (performance.now() - start >= LATER_MS) break;
    }
    if (this.whole?.levels && !this.whole.stale) this.showLevels(this.whole);
  }

  /** After a scope: the copies that would change, but for those in `sight` if it changes at once (`seenNow`), go into `later`, by square or model; what was still there from the last one is dropped. */
  private putOff(camera: Vector3, sight: Sight | null, seenNow: boolean): void {
    this.dropLater();
    const shows = (c: Copy) => seenNow && !!sight && inSight(sight, c.x - camera.x, c.y - camera.y, c.z - camera.z);
    const units = new Map<Cell | Group, { copies: [Group, Copy][]; cell: Cell | null; beside: number }>();
    for (const g of this.groups.values())
      for (const c of g.copies) {
        if (g.stale || c.level < 0 || shows(c)) continue;
        const d = Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z);
        if (pickPropLevel(reachDistance(d), c.edges, c.level) === c.level) continue;
        c.later = true;
        const key = c.cell ?? g;
        let u = units.get(key);
        if (!u) units.set(key, (u = { copies: [], cell: c.cell ?? null, beside: Infinity }));
        u.copies.push([g, c]);
        // From the view's edge outwards, so a quick pan meets what has followed already; without a scope the nearest first.
        u.beside = Math.min(u.beside, sight ? besideSight(sight, c.x - camera.x, c.y - camera.y, c.z - camera.z) : d);
      }
    this.later = [...units.values()].sort((a, b) => a.beside - b.beside);
  }

  private dropLater(): void {
    for (const u of this.later) for (const [, c] of u.copies) c.later = false;
    this.later = [];
  }

  /** Copy `c`, `d` from the eye, to the level it has there: dissolving (`fade`) or at once; its batch or square is to be made again. */
  private relevel(g: Group, c: Copy, d: number, fade: boolean, now: number): void {
    const level = pickPropLevel(reachDistance(d), c.edges, c.level);
    if (level === c.level) return;
    // Fades: between two levels it has drawn at, or in from nothing the first time a late copy draws (a merged
    // copy: when its square is made, below). A merged copy whose square isn't drawn yet has nothing to fade.
    if (g.fades && fade && !gone(c)) {
      const drawnSquare = !c.merged || (!!c.cell && !c.cell.stale && (c.cell.meshes.length > 0 || (c.inWhole && !!this.whole && !this.whole.stale)));
      if (c.level >= 0 ? drawnSquare : !c.merged && c.late && !c.seen) this.beginFade(g, c, c.level >= 0 ? c.level : -2, now);
    }
    if (!c.merged) c.seen = true;
    if (c.merged) {
      this.levelsOf(c);
    } else {
      if (c.level >= 0) this.batch(g, c.level, c).dirty = true;
      this.batch(g, level, c).dirty = true;
    }
    c.level = level;
  }

  /** A merged copy changed how it is drawn: the index lists it is in are made again. */
  private levelsOf(c: Copy): void {
    if (c.cell) c.cell.levels = true;
    if (c.inWhole && this.whole) this.whole.levels = true;
  }

  update(camera: Vector3, now = performance.now(), eyes?: readonly Vector3[]): void {
    if (this.fadingGroups.size) this.stepFades(now);
    this.stepBroken();
    // Split screen (`eyes`: every seat's camera): a copy's level, and a small one's shadow, by the nearest of them.
    const many = eyes && eyes.length > 1 ? eyes : null;
    let jumped: boolean;
    const { scoped } = this;
    this.scoped = null;
    if (this.later.length && !scoped && !eyes) this.stepLater(camera, now);
    if (many) {
      jumped = this.eyesJumped.moved(many, JUMP);
      this.eyesJumped.take(many);
      // (NaN: one seat again works everything out afresh, as a moved camera does.)
      const stale = Number.isFinite(this.lastX) || this.lastX === Infinity;
      if (!this.eyesMoved.moved(many) && !stale) return;
      this.eyesMoved.take(many);
      this.lastX = Number.NaN;
    } else {
      // A jump since the last frame (a respawn, a teleport, the first update): levels swap at once, as before.
      jumped = (camera.x - this.prevX) ** 2 + (camera.y - this.prevY) ** 2 + (camera.z - this.prevZ) ** 2 > JUMP * JUMP;
      this.prevX = camera.x;
      this.prevY = camera.y;
      this.prevZ = camera.z;
      const moved = (camera.x - this.lastX) ** 2 + (camera.y - this.lastY) ** 2 + (camera.z - this.lastZ) ** 2;
      if (moved < 1) return;
      this.lastX = camera.x;
      this.lastY = camera.y;
      this.lastZ = camera.z;
    }
    // A jump, or a view that has just snapped to a scope: nothing to dissolve from.
    const atOnce = jumped || !!scoped;
    if (scoped && !many && !jumped) this.putOff(camera, scoped.sight, scoped.how === 'now');
    else if (jumped || many) this.dropLater();
    for (const g of this.groups.values()) {
      if (g.stale) {
        // Copies joined (the props load in a burst): the group's batches are made again at their new size.
        g.stale = false;
        for (const b of g.batches.values()) this.disposeBatch(b);
        g.batches.clear();
        // A copy is quiet (no shadow from its batches) when its model's copies in its PROP_SECTOR square are all small.
        const loud = new Set<string>();
        // An indoor copy is always quiet (in a quiet batch of its own square), and never makes its square loud.
        for (const k of g.copies) if (!k.small && !k.indoor) loud.add(sectorKey(k, PROP_SECTOR));
        for (const k of g.copies) {
          k.level = -1;
          k.quiet = k.indoor || !loud.has(sectorKey(k, PROP_SECTOR));
          // A merged copy goes to its square's cell (cast or quiet), which is made again.
          if (k.merged) this.place(k);
        }
        // Every level's batches made now, not when a copy first needs one: no meshes come and go as you walk about
        // (a new mesh thaws its frozen material), and the loading gate builds every level's shaders.
        for (let l = 0; l < g.model.levels.length; l++) for (const k of g.copies) if (!k.merged) this.batch(g, l, k);
        this.shadowBatches(g);
        // Its fade meshes (once: they don't depend on its copies), made now so the loading gate builds their shaders.
        if (this.fade && !g.fades) g.fades = this.fadeSets(g);
        // A rebuild ends the fades under way (their copies are back in their batches at the level they were going to).
        for (const k of g.fading) k.fadeFrom = -1;
        g.fading = [];
        this.fadingGroups.delete(g);
        if (g.fades) for (const f of g.fades) this.fillFade(f, g, now);
      }
      for (const c of g.copies) {
        if (c.later && c.level >= 0) continue;
        this.relevel(g, c, many ? nearestDist(many, c.x, c.y, c.z) : Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z), !atOnce, now);
      }
      for (const b of g.batches.values()) if (b.dirty) this.fill(b);
    }
    // Merged squares: made once every copy is in (props load in a burst), then only their index lists as levels change.
    // After the start (`live`) a square is made as soon as a late model's copies join it: its other copies are drawn
    // already, and the newcomers dither in (buildCell), where the whole square waited for the last model on the map.
    if (this.joining === 0 || this.live) this.weigh();
    for (const cell of this.cells.values()) {
      if (cell.stale && (this.joining === 0 || this.live)) this.buildCell(cell, now);
      else if (cell.levels && !cell.stale) this.showLevels(cell);
    }
    this.finishes.clear();
    for (const g of this.fadingGroups) for (const f of g.fades!) this.fillFade(f, g, now);
    this.eyes = many ? many.map((e) => e.clone()) : null;
    for (const n of this.near.values()) this.fillNear(n, camera);
  }

  /** A merged copy into the cell of its square, out of the one it was in (merged meshes cast nothing: cast or quiet alike). */
  private place(k: Copy): void {
    if (this.lightLimit && !this.live && !k.inWhole) {
      k.inWhole = true;
      if (!this.whole) this.cells.set(WHOLE, (this.whole = { key: WHOLE, copies: [], meshes: [], stale: true, levels: false }));
      this.whole.copies.push(k);
    }
    // (After the start nobody joins it: a copy placed again, as a late one of its model came, stands where it stood.)
    if (k.inWhole && !this.live) this.whole!.stale = true;
    const key = sectorKey(k, MERGE_CELL * this.squares);
    if (k.cell?.key === key) {
      k.cell.stale = true;
      return;
    }
    if (k.cell) {
      k.cell.copies.splice(k.cell.copies.indexOf(k), 1);
      k.cell.stale = true;
    }
    let cell = this.cells.get(key);
    if (!cell) this.cells.set(key, (cell = { key, copies: [], meshes: [], stale: true, levels: false }));
    cell.copies.push(k);
    cell.stale = true;
    k.cell = cell;
  }

  /** Our own furniture: its surfaces share a material (kitOne.ts), each asked once for all squares made now. */
  private finishOf(m: Material | null): KitFinish | null {
    let f = this.finishes.get(m);
    if (f === undefined) this.finishes.set(m, (f = this.kitOne ? kitOneFinish(m, this.kitOne === 'grain') : null));
    return f;
  }

  /** Which materials are light, before squares are made: over every copy drawn whole, each part at its heaviest level. */
  private weigh(): void {
    if (!this.whole?.stale) return;
    const all = new Map<string, { triangles: number; copies: number; squares: Set<string> }>();
    for (const k of this.whole.copies) {
      const mine = new Map<string, number>();
      for (const lv of k.group.model.levels) {
        const here = new Map<string, number>();
        for (const part of lv.parts) {
          const key = partKey(this.finishOf(part.material)?.material ?? part.material, part);
          here.set(key, (here.get(key) ?? 0) + (part.data.indices?.length ?? 0) / 3);
        }
        for (const [key, n] of here) mine.set(key, Math.max(mine.get(key) ?? 0, n));
      }
      for (const [key, n] of mine) {
        const t = all.get(key);
        if (t) (t.triangles += n), t.copies++, t.squares.add(k.cell!.key);
        else all.set(key, { triangles: n, copies: 1, squares: new Set([k.cell!.key]) });
      }
    }
    let turned = false;
    for (const [key, t] of all) {
      const light = isLight(t.triangles, t.copies, t.squares.size, this.lightLimit);
      if (this.light.get(key) === light) continue;
      turned ||= this.light.has(key);
      this.light.set(key, light);
    }
    // One that was light and isn't any more (more copies came in): every square is made again.
    if (turned) for (const c of this.cells.values()) c.stale = true;
  }

  /**
   * A cell's meshes made again: a mesh per material (the atlas shares one between models) holding every copy at every
   * level of detail its model has, placed and tinted; its index list draws each copy at the level it is at now.
   */
  private buildCell(cell: Cell, now = performance.now()): void {
    cell.stale = false;
    cell.levels = false;
    // A late copy (its model came in after the start) drawn for the first time dithers in.
    for (const k of cell.copies) {
      if (!k.seen && k.late && k.level >= 0 && k.group.fades && k.fadeFrom === -1) this.beginFade(k.group, k, -2, now);
      if (k.level >= 0) k.seen = true;
    }
    for (const m of cell.meshes) m.mesh.dispose(false, false);
    cell.meshes = [];
    type Part = Level['parts'][number];
    const byPart = new Map<string, { part: Part; material: Material | null; items: { copy: Copy; level: number; part: Part; finish: KitFinish | null }[] }>();
    for (const k of cell.copies) {
      k.group.model.levels.forEach((lv, l) => {
        for (const part of lv.parts) {
          const finish = this.finishOf(part.material);
          const material = finish?.material ?? part.material;
          const key = partKey(material, part);
          if ((k.inWhole && this.light.get(key) === true) !== (cell === this.whole)) continue;
          let e = byPart.get(key);
          if (!e) byPart.set(key, (e = { part, material, items: [] }));
          e.items.push({ copy: k, level: l, part, finish });
        }
      });
    }
    for (const { part, material, items } of byPart.values()) {
      const merged = mergeItems(
        items.map(({ copy: k, part: p, finish: f }) => {
          const d = p.data;
          // (The shared material reads its table with one pair of coordinates: on Low the second, which nothing else reads
          // there; with the grain on, the first, and the second are the grain's own, as large as its surface asks.)
          return { positions: d.positions!, normals: d.normals, tangents: d.tangents, uvs: f ? null : d.uvs, uv1: f?.uv1, uvs2: f?.uv2 ? null : d.uvs2, uv2: f?.uv2, uv2Scale: f?.uv2Scale, colors: d.colors, indices: d.indices!, matrix: k.matrix, tint: k.color[0] === 1 && k.color[1] === 1 && k.color[2] === 1 ? null : k.color };
        }),
      );
      const data = new VertexData();
      data.positions = merged.positions;
      data.normals = merged.normals;
      data.tangents = merged.tangents;
      data.uvs = merged.uvs;
      data.uvs2 = merged.uvs2;
      data.colors = merged.colors;
      data.indices = merged.indices;
      const mesh = new Mesh(`${this.names}_merged_${this.seq++}_${materialName(material)}_${cell.key}`, this.scene);
      data.applyToMesh(mesh, false);
      // Its vertices are on the graphics card now and nothing reads them back (a rebuild starts again from the models'
      // levels; only the index list changes): no copy kept in the page, as the shadow proxies do (St. Jasper's: 1.1
      // million merged vertices, about 85 MB of script heap kept otherwise).
      if (!this.keepMergedData && mesh.geometry) {
        mesh.geometry.clearCachedData();
        // clearCachedData pins the index count it had (Babylon then reads it instead of the list's length), but this
        // mesh's index list changes with its copies' levels: the count follows the list again.
        (mesh.geometry as unknown as { _totalIndices?: number })._totalIndices = undefined;
      }
      mesh.material = material;
      mesh.sideOrientation = part.sideOrientation;
      mesh.hasVertexAlpha = part.hasVertexAlpha;
      mesh.isPickable = false;
      if (this.receive) mesh.receiveShadows = true;
      mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
      // They cast through their models' static shadow batches (shadowBatches), merged into the shadow proxies.
      mesh.metadata = { propBatch: true, propMerged: true, castsNoShadow: true };
      const made: MergedMesh = { mesh, items: items.map(({ copy, level }) => ({ copy, level })), indices: merged.indices, ranges: merged.ranges };
      cell.meshes.push(made);
      // Where each copy it draws stands (sideCopies.ts).
      const bounds = items.map((it) => partBounds(it.part.data));
      tellCopies(mesh, () => {
        const out = new Float32Array(made.items.length * 6);
        let n = 0;
        made.items.forEach((it, i) => {
          if (made.drawn && !made.drawn[i]) return;
          placedBox(it.copy.matrix, 0, bounds[i]!.lo, bounds[i]!.hi, 0, out, 6 * n++);
        });
        return out.subarray(0, 6 * n);
      });
    }
    this.showLevels(cell);
  }

  /** Each of a cell's meshes draws its copies at the level each is at now, less the broken: their index lists made again. */
  private showLevels(cell: Cell): void {
    cell.levels = false;
    for (const m of cell.meshes) {
      // (A fading copy is drawn by its model's fade meshes meanwhile.)
      const drawn = (m.next ??= new Uint8Array(m.items.length));
      for (let i = 0; i < drawn.length; i++) drawn[i] = draws(m.items[i]!.copy, m.items[i]!.level) ? 1 : 0;
      // The same items as the list there: nothing to set (the list follows from them, in their order).
      if (m.drawn && sameFlags(m.drawn, drawn)) continue;
      m.next = m.drawn;
      m.drawn = drawn;
      const sub = shownIndices(m.indices, m.ranges, (i) => drawn[i] === 1, m.room);
      if (sub.buffer !== m.room?.buffer) m.room = new Uint32Array(sub.buffer);
      m.mesh.setEnabled(sub.length > 0);
      if (sub.length) setShown(m.mesh, sub);
      copiesChanged(m.mesh);
    }
  }

  /** What broke or came back since the last update: its squares' index lists and its shadow batches made again, once each. */
  private stepBroken(): void {
    // (A square waiting for a late model too: until it is made again, its old meshes are drawn.)
    for (const cell of this.brokenCells) this.showLevels(cell);
    this.brokenCells.clear();
    for (const b of this.brokenShadows) this.write(b, (c) => !gone(c));
    this.brokenShadows.clear();
  }

  /**
   * A breakable copy's root was switched on or off (broken, or back at a new round; a late joiner's snapshot): a batched
   * one's buffer is filled again now, without it or with it, the batch's meshes kept (no hitch, no frame drawn with the
   * broken prop still in), and so is its model's near-shadow batch if it is small clutter. A merged one's square and its
   * shadow are made again at the next update (`stepBroken`), before that frame draws.
   */
  shown(root: TransformNode): void {
    const at = this.byRoot.get(root);
    // Not batched (yet: a copy whose model is still loading reads its root when its batch is first filled).
    if (!at || this.disposed) return;
    const { g, copy } = at;
    if (copy.merged) {
      if (copy.cell) this.brokenCells.add(copy.cell);
      if (copy.inWhole && this.whole) this.brokenCells.add(this.whole);
      for (const b of g.breakShadows) if (b.copies.includes(copy)) this.brokenShadows.add(b);
    }
    // Batches still to be made (copies joined since the last update) are filled from the roots when they are.
    if (g.stale || copy.level < 0) return;
    if (!copy.merged) this.fill(this.batch(g, copy.level, copy));
    const near = copy.small && !copy.indoor && (Number.isFinite(this.lastX) || this.eyes) ? this.near.get(g.model.path) : undefined;
    if (near) this.fillNear(near, new Vector3(this.lastX, this.lastY, this.lastZ));
  }

  /** Where the copy under `root` is drawn (null: not batched). */
  copyState(root: TransformNode): PropCopyState | null {
    const at = this.byRoot.get(root);
    if (!at) return null;
    const { g, copy } = at;
    if (copy.merged) {
      const mine = [...(copy.cell?.meshes ?? []), ...(copy.inWhole ? (this.whole?.meshes ?? []) : [])].filter((q) => q.items.some((it) => it.copy === copy && it.level === copy.level));
      const drawn = mine[0]?.mesh.isEnabled() ? mine[0].items.filter((it) => draws(it.copy, it.level)).length : 0;
      return { breakable: copy.breakable, meshes: mine.map((q) => q.mesh.name), drawn, drawnHere: drawn > 0 && draws(copy, copy.level), level: copy.level, fading: copy.fadeFrom !== -1 };
    }
    const b = !g.stale && copy.level >= 0 ? this.batch(g, copy.level, copy) : null;
    const mesh = b?.meshes[0];
    const drawn = mesh && mesh.isEnabled() ? mesh.thinInstanceCount : 0;
    let drawnHere = false;
    for (let i = 0; i < drawn && !drawnHere; i++) {
      let same = true;
      for (let k = 0; k < 16 && same; k++) same = b!.matrices[16 * i + k] === copy.matrix[k];
      drawnHere = same;
    }
    return { breakable: copy.breakable, meshes: b ? b.meshes.map((m) => m.name) : [], drawn, drawnHere, level: copy.level, fading: copy.fadeFrom !== -1 };
  }

  /** The batch drawing copy `c` of group `g` at `level` (its square at that level's size, cast or quiet, breakable or not). */
  private batch(g: Group, level: number, c: Copy): Batch {
    const size = propSectorSize(level) * this.squares;
    const sector = sectorKey(c, size);
    const key = `${level}|${sector}|${c.quiet ? 1 : 0}|${c.breakable ? 1 : 0}`;
    let b = g.batches.get(key);
    if (b) return b;
    const copies = g.copies.filter((o) => !o.merged && o.quiet === c.quiet && o.breakable === c.breakable && sectorKey(o, size) === sector);
    const n = copies.length;
    const matrices = new Float32Array(n * 16);
    const colors = g.tinted ? new Float32Array(n * 4) : null;
    const lod = g.model.levels.length > 1;
    const allSmall = c.quiet;
    const meshes = g.model.levels[level]!.parts.map((part, pi) => {
      const mesh = this.partMesh(`${this.names}_batch_${this.seq++}_${g.model.path}_l${level}_p${pi}_${sector}`, part);
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
      tellThinCopies(mesh, matrices);
      if (colors) mesh.thinInstanceSetBuffer('color', colors, 4, false);
      // Never changing (no levels of detail, nothing that breaks): merged into the shadow proxies like the instances were
      // (shadowProxy.ts). Small clutter casts through its shadow-only batch near the camera instead. Breakable copies
      // are never merged: a proxy would keep a broken prop's shadow.
      // They say when their copies change (`thinVersion`), so the static shadow cache keeps them while they don't.
      // With `shadowSets` a batch with levels of detail casts nothing: the model's static shadow batches do.
      mesh.metadata = !this.shadows ? { castsNoShadow: true, propBatch: true } : allSmall ? { castsNoShadow: true, propBatch: true, ...(c.breakable ? { breakable: true } : {}) } : c.breakable ? { propBatch: true, breakable: true, thinVersion: 0 } : lod ? (this.shadowSets ? { propBatch: true, castsNoShadow: true } : { propBatch: true }) : { staticThin: true, propBatch: true };
      return mesh;
    });
    b = { level, copies, meshes, matrices, colors, dirty: true };
    g.batches.set(key, b);
    return b;
  }

  /**
   * `shadowSets`: a model with levels of detail casts through static shadow-only batches of its full detail, one per
   * PROP_SECTOR square of its copies that cast (not quiet), drawn by no camera. They never change (until copies join), so
   * they are merged into the shadow proxies (`staticThin`) and a shadow no longer changes with the level the camera draws
   * a copy at. Merged copies that can break cast the same way through batches of their own (`breakShadows`), which stay
   * out of the proxies: a broken prop's shadow goes with it.
   */
  private shadowBatches(g: Group): void {
    for (const m of g.shadows) m.dispose(false, false);
    g.shadows = [];
    for (const b of g.breakShadows) {
      this.brokenShadows.delete(b);
      for (const m of b.meshes) m.dispose(false, false);
    }
    g.breakShadows = [];
    // Merged copies always cast this way (their merged meshes cast nothing); batched ones with `shadowSets` and levels.
    if (!this.shadows) return;
    const lodSets = this.shadowSets && g.model.levels.length >= 2;
    const breaking = g.copies.filter((k) => !k.quiet && k.breakable && k.merged);
    for (const [sector, copies] of bySquare(breaking, PROP_SECTOR)) {
      const b: Copies = { copies, meshes: [], matrices: new Float32Array(copies.length * 16), colors: null };
      b.meshes = g.model.levels[0]!.parts.map((part, pi) => {
        const mesh = this.partMesh(`${this.names}_shadow_${this.seq++}_${g.model.path}_p${pi}_${sector}`, part);
        mesh.thinInstanceSetBuffer('matrix', b.matrices, 16, false);
        mesh.layerMask = 0;
        mesh.metadata = { propBatch: true, propShadow: true, breakable: true, thinVersion: 0 };
        return mesh;
      });
      this.write(b, (c) => !gone(c));
      g.breakShadows.push(b);
    }
    const casting = g.copies.filter((k) => !k.quiet && !k.breakable && (k.merged || lodSets));
    if (!casting.length) return;
    for (const [sector, copies] of bySquare(casting, PROP_SECTOR)) {
      const matrices = new Float32Array(copies.length * 16);
      copies.forEach((k, i) => matrices.set(k.matrix, 16 * i));
      g.model.levels[0]!.parts.forEach((part, pi) => {
        const mesh = this.partMesh(`${this.names}_shadow_${this.seq++}_${g.model.path}_p${pi}_${sector}`, part);
        mesh.thinInstanceSetBuffer('matrix', matrices, 16, true);
        mesh.thinInstanceRefreshBoundingInfo(false);
        mesh.layerMask = 0;
        mesh.metadata = { staticThin: true, propBatch: true, propShadow: true, thinVersion: 0 };
        g.shadows.push(mesh);
      });
    }
  }

  /** A batch mesh from a level part: its own geometry (thin instance buffers live on the geometry), placed for good. */
  private partMesh(name: string, part: Level['parts'][number]): Mesh {
    const mesh = new Mesh(name, this.scene);
    part.data.applyToMesh(mesh, false);
    if (this.receive) mesh.receiveShadows = true;
    mesh.material = part.material;
    mesh.sideOrientation = part.sideOrientation;
    mesh.hasVertexAlpha = part.hasVertexAlpha;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    return mesh;
  }

  private fill(b: Batch): void {
    b.dirty = false;
    // A broken prop (its root switched off) is out of the buffer until it is back; a fading one is in the fade meshes.
    this.write(b, (c) => draws(c, b.level));
  }

  /** The copies `drawn` says into the buffers of `b`, its meshes drawing those: off when there are none. */
  private write(b: Copies, drawn: (c: Copy) => boolean): void {
    let count = 0;
    for (const c of b.copies) {
      if (!drawn(c)) continue;
      b.matrices.set(c.matrix, 16 * count);
      b.colors?.set(c.color, 4 * count);
      count++;
    }
    for (const mesh of b.meshes) {
      mesh.setEnabled(count > 0);
      copiesChanged(mesh);
      if (!count) continue;
      mesh.thinInstanceCount = count;
      mesh.thinInstanceBufferUpdated('matrix');
      if (b.colors) mesh.thinInstanceBufferUpdated('color');
      const meta = mesh.metadata as { thinVersion?: number } | null;
      if (meta?.thinVersion !== undefined) meta.thinVersion++;
      // Bounds over the copies drawn, so the batch is culled on its own.
      mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }

  /**
   * A model's fade meshes, one set per level (each a mesh per part, thin-instanced, with `propFade` per copy), or null
   * when one of its materials can't take the fade (its copies swap as before). Each keeps one copy while off, so its
   * shaders are the thin-instanced ones from the first check on (the loading gate builds them).
   */
  private fadeSets(g: Group): FadeSet[] | null {
    if (g.model.levels.length < 2) return null;
    for (const lv of g.model.levels) for (const part of lv.parts) if (!withPropFade(part.material)) return null;
    return g.model.levels.map((lv, level) => {
      const set: FadeSet = { level, meshes: [], matrices: new Float32Array(16 * 4), colors: new Float32Array(4 * 4).fill(1), values: new Float32Array(4).fill(1), shown: 0 };
      set.matrices.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -10000, 0, 1]);
      set.meshes = lv.parts.map((part, pi) => {
        const mesh = this.partMesh(`${this.names}_fade_${this.seq++}_${g.model.path}_l${level}_p${pi}`, part);
        // (Read by the fade plugin's defines before anything else: the dither is built for this mesh only.)
        mesh.metadata = { propBatch: true, propFade: true, castsNoShadow: true };
        this.fadeBuffers(set, mesh);
        mesh.thinInstanceCount = 1;
        mesh.setEnabled(false);
        return mesh;
      });
      return set;
    });
  }

  private fadeBuffers(set: FadeSet, mesh: Mesh): void {
    mesh.thinInstanceSetBuffer('matrix', set.matrices, 16, false);
    mesh.thinInstanceSetBuffer('color', set.colors, 4, false);
    mesh.thinInstanceSetBuffer(PROP_FADE_ATTRIBUTE, set.values, 1, false);
  }

  /** Copy `c` starts fading out of level `from` (-2: from nothing) into the level it is about to take. */
  private beginFade(g: Group, c: Copy, from: number, now: number): void {
    if (c.fadeFrom === -1) g.fading.push(c);
    // Turned back mid-fade (to the level it was leaving): the dissolve runs backwards from where it got to.
    const back = c.fadeFrom !== -1 && c.fadeFrom >= 0 && from >= 0;
    if (back) {
      c.fadeP0 = fadeProgress(c, now);
      c.fadeLowIsTarget = !c.fadeLowIsTarget;
    } else {
      c.fadeP0 = 0;
      c.fadeLowIsTarget = true;
    }
    c.fadeT0 = now;
    c.fadeFrom = from;
    this.fadingGroups.add(g);
    this.fadesBegun++;
  }

  /** Each frame while copies fade: their fades moved on, the finished ones back in their batch or square. */
  private stepFades(now: number): void {
    for (const g of this.fadingGroups) {
      let left = 0;
      for (const c of g.fading) {
        const p = fadeProgress(c, now);
        if (c.fadeLowIsTarget ? p < 1 : p > 0) {
          g.fading[left++] = c;
          continue;
        }
        c.fadeFrom = -1;
        if (c.merged) {
          this.levelsOf(c);
        } else if (c.level >= 0) this.batch(g, c.level, c).dirty = true;
      }
      g.fading.length = left;
      if (!left) this.fadingGroups.delete(g);
      for (const b of g.batches.values()) if (b.dirty) this.fill(b);
      for (const f of g.fades!) this.fillFade(f, g, now);
    }
    for (const cell of this.cells.values()) if (cell.levels && !cell.stale) this.showLevels(cell);
  }

  /** A level's fade meshes: the group's copies fading into it (dithering in) and out of it (dithering out). */
  private fillFade(f: FadeSet, g: Group, now: number): void {
    let count = 0;
    for (const c of g.fading) {
      // (The level under the progress in the pattern, and the other.)
      const low = c.fadeLowIsTarget ? c.level : c.fadeFrom;
      const high = c.fadeLowIsTarget ? c.fadeFrom : c.level;
      if (f.level !== low && f.level !== high) continue;
      if (gone(c)) continue;
      if (f.values.length <= count) {
        const n = f.values.length * 2;
        const grow = (a: Float32Array, k: number) => {
          const b = new Float32Array(n * k);
          b.set(a);
          return b;
        };
        f.matrices = grow(f.matrices, 16);
        f.colors = grow(f.colors, 4);
        f.values = grow(f.values, 1);
        for (const m of f.meshes) this.fadeBuffers(f, m);
      }
      const p = fadeProgress(c, now);
      f.matrices.set(c.matrix, 16 * count);
      f.colors.set(c.color, 4 * count);
      f.values[count] = f.level === low ? fadeInValue(p) : fadeOutValue(p);
      count++;
    }
    if (count === 0 && f.shown === 0) return;
    f.shown = count;
    for (const mesh of f.meshes) {
      // Kept at its last count while off: an empty thin-instanced mesh would check its shaders as a plain one.
      mesh.setEnabled(count > 0);
      if (!count) continue;
      mesh.thinInstanceCount = count;
      mesh.thinInstanceBufferUpdated('matrix');
      mesh.thinInstanceBufferUpdated('color');
      mesh.thinInstanceBufferUpdated(PROP_FADE_ATTRIBUTE);
      mesh.thinInstanceRefreshBoundingInfo(false);
    }
  }

  private nearOf(model: Model): NearCasters {
    let n = this.near.get(model.path);
    if (n) return n;
    // Full detail, drawn only into the shadow map (layer mask 0: no camera draws it).
    const level = model.levels[0]!;
    const matrices = new Float32Array(16);
    const meshes = level.parts.map((part, pi) => {
      const mesh = this.partMesh(`${this.names}_batch_near_${this.seq++}_${model.path}_p${pi}`, part);
      mesh.layerMask = 0;
      // One (empty) copy from the start, so its shaders are the thin-instanced ones from the first check on.
      mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
      mesh.setEnabled(false);
      // A small caster: never merged into the shadow proxies (it changes), and cast only near the camera.
      mesh.metadata = { propBatch: true, nearCaster: true, smallCaster: true };
      return mesh;
    });
    n = { model, copies: [], meshes, matrices, shown: -1 };
    this.near.set(model.path, n);
    return n;
  }

  /** Split screen: the seats' cameras at the last update (fillNear measures from the nearest); null with one. */
  private eyes: Vector3[] | null = null;

  private fillNear(n: NearCasters, camera: Vector3): void {
    const many = this.eyes;
    if (n.matrices.length < n.copies.length * 16) {
      n.matrices = new Float32Array(n.copies.length * 16);
      for (const m of n.meshes) m.thinInstanceSetBuffer('matrix', n.matrices, 16, false);
      n.shown = -1;
    }
    let count = 0;
    for (const c of n.copies) {
      const d = (many ? nearestDist(many, c.x, c.y, c.z) : Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z)) - c.r;
      // With `shadowSets`, in within 20 m and out past 24 m (shadowCasters.ts smallCasts); before, a hard line.
      c.nearIn = this.shadowSets ? smallCasts(d, c.nearIn) : d <= this.smallReach;
      if (!c.nearIn || !c.root.isEnabled(false)) continue;
      n.matrices.set(c.matrix, 16 * count++);
    }
    if (count === 0 && n.shown === 0) return;
    n.shown = count;
    for (const m of n.meshes) {
      // Kept at its last count while hidden: an empty thin-instanced mesh would check its shaders as a plain one.
      m.setEnabled(count > 0);
      if (!count) continue;
      m.thinInstanceCount = count;
      m.thinInstanceBufferUpdated('matrix');
      m.thinInstanceRefreshBoundingInfo(false);
    }
  }

  private disposeBatch(b: Batch): void {
    for (const m of b.meshes) m.dispose(false, false);
  }

  /** Counts for tests and the perf probe. */
  stats(): PropBatchStats {
    let meshes = 0;
    let copies = 0;
    let breakable = 0;
    let hidden = 0;
    let shadows = 0;
    const models = new Set<string>();
    for (const g of this.groups.values()) {
      copies += g.copies.length;
      models.add(g.model.path);
      for (const b of g.batches.values()) meshes += b.meshes.length;
      shadows += g.shadows.length + g.breakShadows.reduce((n, b) => n + b.meshes.length, 0);
      for (const c of g.copies) {
        if (!c.breakable) continue;
        breakable++;
        if (gone(c)) hidden++;
      }
    }
    const out: PropBatchStats = breakable ? { meshes, copies, models: models.size, breakable, hidden } : { meshes, copies, models: models.size };
    if (shadows) out.shadows = shadows;
    if (this.fade) {
      out.fading = [...this.fadingGroups].reduce((n, g) => n + g.fading.length, 0);
      out.fades = this.fadesBegun;
      if (this.later.length) out.waiting = this.later.length;
    }
    if (this.cells.size) {
      out.merged = [...this.cells.values()].reduce((n, c) => n + (c === this.whole ? 0 : c.copies.length), 0);
      out.mergedMeshes = [...this.cells.values()].reduce((n, c) => n + c.meshes.length, 0);
    }
    return out;
  }

  dispose(): void {
    this.disposed = true;
    this.stopWatching();
    for (const g of this.groups.values()) {
      for (const b of g.batches.values()) this.disposeBatch(b);
      for (const m of g.shadows) m.dispose(false, false);
      for (const b of g.breakShadows) for (const m of b.meshes) m.dispose(false, false);
      for (const f of g.fades ?? []) for (const m of f.meshes) m.dispose(false, false);
    }
    this.fadingGroups.clear();
    this.brokenCells.clear();
    this.brokenShadows.clear();
    this.groups.clear();
    this.byRoot.clear();
    for (const c of this.cells.values()) for (const m of c.meshes) m.mesh.dispose(false, false);
    this.cells.clear();
    this.whole = null;
    for (const n of this.near.values()) for (const m of n.meshes) m.dispose(false, false);
    this.near.clear();
  }
}

/** The levels of a static model's merged meshes (ModelLibrary.mergeModel), or null when one is a billboard. */
function toModel(path: string, sources: readonly Mesh[]): Model | null {
  if (!sources.length) return null;
  const part = (m: Mesh) => ({ data: VertexData.ExtractFromMesh(m, true, true), material: m.material, sideOrientation: m.sideOrientation, hasVertexAlpha: m.hasVertexAlpha });
  const levels: Level[] = [{ distance: 0, parts: sources.map(part) }];
  for (const l of sources[0]!.getLODLevels()) {
    // A billboard turns per copy, which thin instances can't: such models keep their instances.
    if (l.mesh && l.mesh.billboardMode !== Mesh.BILLBOARDMODE_NONE) return null;
    // The distance the model was written with (ModelLibrary.mergeModel keeps it beside the one it gives instances).
    const authored = (l.mesh?.metadata as { lodAuthored?: number } | null | undefined)?.lodAuthored;
    levels.push({ distance: authored ?? l.distanceOrScreenCoverage, parts: l.mesh ? [part(l.mesh)] : [] });
  }
  levels.sort((a, b) => a.distance - b.distance);
  // Bounds in the model's space (the sources are parked away from it: their own geometry is in the model's space).
  let min = new Vector3(Infinity, Infinity, Infinity);
  let max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const m of sources) {
    const bb = m.getBoundingInfo().boundingBox;
    min = Vector3.Minimize(min, bb.minimum);
    max = Vector3.Maximize(max, bb.maximum);
  }
  const center = min.add(max).scale(0.5);
  const vertices = levels[0]!.parts.reduce((n, p) => n + (p.data.positions?.length ?? 0) / 3, 0);
  // See-through parts (glass) are sorted by the distance of their mesh: merged, they'd draw in one order for the square.
  const mergeable = levels.every((l) => l.parts.every((p) => !!p.data.indices?.length && !!p.data.positions?.length && !p.hasVertexAlpha && opaque(p.material)));
  return { path, levels, center, radius: max.subtract(min).length() / 2, vertices, mergeable };
}

/** A material drawn opaque, without an alpha test (null: Babylon's default, opaque). */
function opaque(m: Material | null): boolean {
  if (!m) return true;
  const a = m as Material & { needAlphaTesting?: () => boolean; opacityTexture?: unknown };
  return m.alpha >= 0.99 && !m.needAlphaBlending() && !a.needAlphaTesting?.() && !a.opacityTexture;
}

const materialIds = new WeakMap<Material, number>();
let nextMaterialId = 1;
/** A material's identity as a key (the atlas shares one material object between models: content/models.ts). */
function materialId(m: Material | null): number {
  if (!m) return 0;
  let id = materialIds.get(m);
  if (id === undefined) materialIds.set(m, (id = nextMaterialId++));
  return id;
}

/** A short name for a merged mesh (the perf tools group draws by name). */
function materialName(m: Material | null): string {
  if (!m) return 'none';
  const atlas = (m.metadata as { gltf?: { extras?: { atlas?: string } } } | null)?.gltf?.extras?.atlas;
  return (atlas ?? m.name).replace(/[^a-z_/.-]/gi, '').slice(0, 48);
}

/** What a square's parts are drawn together by: one material, and which side of a face is drawn. */
const partKey = (m: Material | null, part: { sideOrientation: number; hasVertexAlpha: boolean }): string => `${materialId(m)}|${part.sideOrientation}|${part.hasVertexAlpha ? 1 : 0}`;

/** The key of the cell that isn't a square: the light materials' (PropBatches.whole). */
const WHOLE = 'whole';

/** A copy's square at a given size, as a key. */
function sectorKey(c: { x: number; z: number }, size: number): string {
  return `${Math.floor(c.x / size)}:${Math.floor(c.z / size)}`;
}

/**
 * The order to make the map's entities' props in (their indices; every entity, props or not): nearest a spawn first,
 * by ground distance (QUEUE point 5: the models the players see first are asked for first; a map without spawns keeps
 * its own order). Ties keep the map's order.
 */
export function propLoadOrder(entities: readonly { position?: readonly number[] }[], spawns: readonly (readonly number[])[]): number[] {
  const order = entities.map((_, i) => i);
  if (!spawns.length) return order;
  const near = entities.map((e) => {
    const p = e.position;
    if (!p) return Infinity;
    let best = Infinity;
    for (const s of spawns) best = Math.min(best, (p[0]! - s[0]!) ** 2 + (p[2]! - s[2]!) ** 2);
    return best;
  });
  return order.sort((a, b) => near[a]! - near[b]! || a - b);
}

/** Whether two lists of 0/1 flags are the same. */
function sameFlags(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
