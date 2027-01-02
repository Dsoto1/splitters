import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { cloudReady } from './cloudShadows.ts';
import { EmberPlugin, type Embers } from './emberGlow.ts';
import type { Geometry } from '@babylonjs/core/Meshes/geometry';
import type { FloatArray } from '@babylonjs/core/types';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateDecal } from '@babylonjs/core/Meshes/Builders/decalBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import { FresnelParameters } from '@babylonjs/core/Materials/fresnelParameters';
import type { Node } from '@babylonjs/core/node';
import type { EffectsWorld } from '@tiletrigger/shared';
import { FX_MAP } from './fxMap.generated.ts';
import { skyReflection } from './reflections.ts';
import { freshMaterials } from '../content/freshMaterials.ts';
import { governor } from './frameGovernor.ts';
import { perfOn } from './perfSwitches.ts';
import { shapeColours, shapeNormals, splatShape, type SplatForm, type SplatShape } from './splatShapes.ts';
import { GRID_FROM, ReceiverIndex, boxInto, copiesNear, gatherTriangles, markBox, splatBox, triangleGrid, triangleGridSteps, Soup, type Box3, type TriangleGrid, COPIES_FROM, CopyCells } from './splatSurfaces.ts';
import { cutMark, type Cut, storeyed } from './splatClip.ts';
import type { Storey } from './splatStorey.ts';
import { BLAST_KINDS, MARK_ROWS } from './impactMarks.generated.ts';
import { versioned } from '../assetUrl.ts';
import { SplatBudget, formFor, overCap, receives, splatGone, underNoSplat, splatState, wallSplash, type Placement, type SplatLife, type V3 } from './splatPlace.ts';

/**
 * Wrapped splats (owner, 2026-12-05; docs/LOOK.md, "Splats"): oil, goo, blood and scorch laid over what they land on as
 * mesh decals (Babylon's CreateDecal), so a splat follows the ground's slope, lies on a road or path's visible top
 * (not under it, as the flat discs did), bends over a kerb, and a splash beside a wall leaves a drip on the wall.
 *
 * Each is built once, when it lands: the drawn triangles near it are gathered (splatSurfaces.ts: a big mesh keeps a
 * grid of its triangles, so a terrain or merged level isn't walked whole) and the decal is clipped from those. After
 * that it only changes its material's numbers as it spreads in, dries and fades. At most `cap` lie at once (the
 * oldest fades out). The look (colour, rim, gloss, sheen, life) is shared data: content/vfx.json map.splats.
 */

export type SplatLook = 'oil' | 'goo' | 'blood' | 'scorch' | 'acid';

interface LookData {
  color: string | null;
  rim: number;
  gloss: number;
  sheen: number;
  reflect: number;
  alpha: number;
  glow: number;
  darken: number;
  /** Blood: its share of the bleeder's colour (a pool reads a little darker than the drops). */
  shade?: number;
  /** Seconds it stays before drying, in place of map.splats life.stay (goo sticks longer: chemBurst.ts). */
  stay?: number;
}

interface SplatsData {
  cap: number;
  spread: number;
  variants: number;
  life: { stay: number; dry: number; fade: number };
  looks: Record<SplatLook, LookData>;
}

export const SPLATS = (FX_MAP as unknown as { splats: SplatsData }).splats;

export interface LandOptions {
  /** Its colour, for blood (the bleeder's); null: the look's own. */
  color?: string | null;
  /** The way the fluid was going (a splash runs on to a wall that way first). */
  from?: V3 | null;
  /** Stays until released (a hazard's patch), and goes out last when the cap is full. */
  pinned?: boolean;
  /** Skipped when this frame already built a few, or a like splat lies right there (a spray's small drops). */
  optional?: boolean;
  /** Leave a second decal on a wall it reaches (true by default; a drop's speck doesn't). */
  wall?: boolean;
  /**
   * A lasting splat no one waits for (a kill's pool, which spreads in anyway): when this frame's splat time is
   * already spent, it is built in a later frame (`update`), a third of those waiting a frame or more, oldest first. Never skipped.
   */
  later?: boolean;
  /** How far up and down a mark on a wall may go: not through a floor (splatStorey.ts), asked as it is laid; null: as far as it is tall. */
  within?: (() => Storey | null) | null;
  /** A blast's own mark for the surface it lies on (bulletMarks.ts blastArt), in place of the drawn scorch. */
  art?: BlastArt | null;
}

/** A blast's picture: which of them, and which way its right lies (oak's grain; absent: any). */
export interface BlastArt {
  cell: number;
  along?: V3;
}

const MARKS = `${import.meta.env.BASE_URL}marks/`;

/** Splats put off to a later frame (`later`), at most this many waiting; past it the oldest is built at once. */
export const SPLATS_WAITING_MAX = 24;

interface Piece {
  mesh: Mesh;
  mat: StandardMaterial;
  /** Its material's kind, for the spares. */
  kind: string;
  /** Its texture coordinates as built (the spread scales them about the middle). */
  uv: Float32Array;
  scratch: Float32Array | null;
  /** Its placement's form and shape variant (a burning patch's flames stand in its shape). */
  form: SplatForm;
  variant: number;
  /** A piece of the splat's own placement (not the drip a splash left on a wall). */
  main: boolean;
  /** On fire: its ember glow, an additive copy of it over it (its own shape's alpha, the glow's mask). */
  glow?: Mesh | null;
}

/** A splat on fire (patchFire.ts): its ember glow over its shape and how far it has charred. */
export interface SplatBurn {
  /** The glow's texels over the splat's shape (in its colour), or null for none. */
  mask: Texture | null;
  /** The glow's strength (its mask's level). */
  glow: number;
  /** 0 as it was .. 1 charred dark and matte. */
  char: number;
  /** The mask is the patch's own picture and the card works the glow out from these (emberGlow.ts); none: the mask is the glow. */
  embers?: Embers | null;
}

interface Splat {
  id: number;
  look: SplatLook;
  color: Color3;
  data: LookData;
  at: V3;
  size: number;
  born: number;
  pinned: boolean;
  /** When it began to go (ms), or null. */
  outAt: number | null;
  pieces: Piece[];
  /** The last look written (so a resting splat writes nothing). */
  last: string;
  /** How far spread its texture coordinates were written (-1: never). */
  spreadTo: number;
  /** On fire (a burning patch), or null. */
  burn: SplatBurn | null;
}

/** How deep a splat reaches into and out of its surface (m): enough to wrap a kerb or a road's lift over the ground. */
export const splatDepth = (size: number): number => Math.max(0.35, Math.min(2.5, size * 0.4));

/** What a mark lies on, by its meshes' depth offset. */
interface Group {
  bias: { factor: number; units: number };
  g: Soup;
}

/** A mark's mesh, or one part of it, its texture coordinates as built and, of a whole one, its depth offset. */
interface Made {
  mesh: Mesh;
  uv: Float32Array;
  bias?: { factor: number; units: number };
  /** 2: it lies on surfaces of more than one depth offset, which may cover each other. */
  layers?: number;
}

/** Triangles gathered for a mark at most. */
const GATHER_MAX = 4000;
/** gatherTriangles' limit for `g`, which counts what `g` holds already: what is left of the mark's own, `total` taken so far. */
const room = (g: Soup, total: number): number => g.count + GATHER_MAX - total;

/** A decal only takes triangles facing within this of its surface (a pool doesn't smear down walls). */
const FACING = 0.3;
/** Draws over its receiver: one step past its receiver's own depth offset (a road over the ground, a decal over the road). */
const BIAS = { factor: -2, units: -8 };

/** How far a mark on a face is turned for its right to lie along `along` (or as near as the face lets it): in cutMark's own axes. */
export function turnAlong(normal: V3, along: V3): number {
  const yaw = -Math.atan2(normal.z, normal.x) - Math.PI / 2;
  const pitch = Math.atan2(normal.y, Math.hypot(normal.x, normal.z));
  const m = Matrix.RotationYawPitchRoll(yaw, pitch, 0).m;
  return Math.atan2(along.x * m[4]! + along.y * m[5]! + along.z * m[6]!, along.x * m[0]! + along.y * m[1]! + along.z * m[2]!);
}

const hexColor = (hex: string): Color3 => Color3.FromHexString(hex);

/** How long a receiver list is kept before it is made again from the scene (ms: what was removed goes, and any change
 * to what never takes a splat is caught). */
const RECEIVERS_MS = 2000;

/** Over how many frames the index is made again (`markindex`). */
const REMAKE_FRAMES = 30;

/** Could this mesh ever take a splat? No for what never does (splatPlace.ts `receives` decides for each splat). */
function mayReceive(m: AbstractMesh): boolean {
  if (m.skeleton || m.infiniteDistance || m.name.startsWith('foliage') || m.name.startsWith('backdrop_')) return false;
  const md = m.metadata as Record<string, unknown> | null;
  return !(md && (md.effect || md.splat || md.shadowProxy || md.envShadow));
}

/** Will never take a mark, whatever happens: carried or moving (NO_SPLAT), or drawn without light (a tracer, a spark, a stand-in). */
function neverTakes(m: AbstractMesh): boolean {
  const mat = m.material as { disableLighting?: boolean; disableColorWrite?: boolean } | null;
  return !!(mat?.disableLighting || mat?.disableColorWrite) || underNoSplat(m);
}

/** The splats a view draws: one for the whole match, shared by blood and the hazards. */
export class Splats {
  private list: Splat[] = [];
  private nextId = 1;
  private readonly grids = new WeakMap<object, TriangleGrid | null>();
  private readonly bounds = new WeakMap<object, { c: [number, number, number]; r: number }>();
  private readonly shapes = new Map<string, SplatShape>();
  private readonly colourTex = new Map<string, Texture>();
  private readonly normalTex = new Map<string, Texture>();
  /** What blasts leave by surface (`?perfoff=blastart`: the drawn scorch on all of them), a picture each, and the flat normals they lie with. */
  private readonly artTex = new Map<number, Texture>();
  private flat: Texture | null = null;
  arts = perfOn('blastart');
  /** Materials of splats gone, kept for the next of their kind (a new one costs more than its numbers). */
  private readonly spare = new Map<string, StandardMaterial[]>();
  /** Which optional splats are built (splatPlace.ts SplatBudget: a few a second, whatever the frame rate). */
  private readonly budget = new SplatBudget();
  /** Splats put off to a later frame (`LandOptions.later`), oldest first. */
  private readonly waiting: { look: SplatLook; at: V3; normal: V3; size: number; o: LandOptions }[] = [];
  private lastFrame = performance.now();
  /** Build costs (the perf note: docs/perf/SPLATS.md). */
  readonly stats = { built: 0, skipped: 0, waited: 0, ms: 0, maxMs: 0, triangles: 0, maxTriangles: 0, pieces: 0, gatherMs: 0, decalMs: 0, materialMs: 0, meshes: 0, looked: 0 };
  /** The shared look data (content/vfx.json map.splats), for tests and tools. */
  readonly looks = SPLATS;
  /** The camera's layers: a receiver must be drawn by it. */
  layerMask = 0x0fffffff;
  /** Under these nothing is a receiver (the first-person view). */
  exclude: readonly Node[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly physics: () => EffectsWorld | null,
  ) {}

  /** Looks for triangles only where the mark is (`?perfoff=markbox`: in a cube round it, as before). */
  fitted = perfOn('markbox');

  /** Cuts marks out itself (splatClip.ts; `?perfoff=markcut`: Babylon's CreateDecal, the same mark). */
  ownCut = perfOn('markcut');

  /** A mark is one mesh, whatever it lies on (`?perfoff=markone`: one for each depth offset under it). */
  oneMesh = perfOn('markone');

  /** A mark spread out rests, on fire too (`refresh`). */
  rests = perfOn('markrest');
  /** A spreading mark's coordinates go into their buffer alone (putUvs). */
  uvOnly = perfOn('markspread');

  /** Splats lying now (not already going). */
  get count(): number {
    let n = 0;
    for (const s of this.list) if (s.outAt === null) n++;
    return n;
  }

  /** Every splat drawn now, going ones too (tests). */
  get drawn(): number {
    return this.list.length;
  }

  /**
   * A splat of `look` landing at `at` on a surface facing `normal`, `size` across (m). Builds its decal (and a wall's
   * drip beside it, when a splash reaches one) now, once. Returns its id (to release a pinned one), or 0 when it was
   * skipped or nothing drawn was there to lay it on.
   */
  land(look: SplatLook, at: V3, normal: V3, size: number, o: LandOptions = {}): number {
    if (o.later && !o.optional && !this.budget.room()) {
      // A burst of kills round the camera built every pool in one frame (40-50 ms frames in a 65-player fight).
      this.waiting.push({ look, at: { x: at.x, y: at.y, z: at.z }, normal: { x: normal.x, y: normal.y, z: normal.z }, size, o: { ...o, later: false } });
      this.stats.waited++;
      if (this.waiting.length > SPLATS_WAITING_MAX) {
        const w = this.waiting.shift()!;
        this.land(w.look, w.at, w.normal, w.size, w.o);
      }
      return 0;
    }
    if (o.optional) {
      const eye = this.scene.activeCamera?.globalPosition;
      const dist = eye ? Math.hypot(eye.x - at.x, eye.y - at.y, eye.z - at.z) : 0;
      if (!this.budget.allows(dist) || this.list.some((s) => s.look === look && s.outAt === null && Math.hypot(s.at.x - at.x, s.at.y - at.y, s.at.z - at.z) < s.size * 0.3)) {
        this.stats.skipped++;
        return 0;
      }
    }
    const t0 = performance.now();
    const nl = Math.hypot(normal.x, normal.y, normal.z) || 1;
    const n = { x: normal.x / nl, y: normal.y / nl, z: normal.z / nl };
    const main: Placement = { at, normal: n, size, form: formFor(n) };
    const physics = this.physics();
    const wall = o.wall !== false && physics ? wallSplash(main, (f, d, m) => physics.raycast(f, d, m), o.from ?? null) : null;
    const data = SPLATS.looks[look];
    const color = hexColor(o.color ?? data.color ?? '#6a0a0a').scale(data.shade ?? 1);
    const pieces = [...this.build(main, look, color, data, true, o.within?.() ?? null, o.art ?? null), ...(wall ? this.build(wall, look, color, data, false) : [])];
    const ms = performance.now() - t0;
    this.budget.spent(ms, !!o.optional);
    if (!pieces.length) return 0;
    this.stats.built++;
    this.stats.ms += ms;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
    this.stats.pieces += pieces.length;
    const id = this.nextId++;
    this.list.push({ id, look, color, data, at, size, born: performance.now(), pinned: !!o.pinned, outAt: null, pieces, last: '', spreadTo: -1, burn: null });
    const now = performance.now();
    for (const i of overCap(this.list.map((s) => ({ pinned: s.pinned, going: s.outAt !== null })), SPLATS.cap)) this.list[i]!.outAt = now;
    this.refresh();
    return id;
  }

  /** A pinned splat's hazard is over: it fades out (gloss first, then colour). */
  release(id: number): void {
    const s = this.list.find((x) => x.id === id);
    if (s && s.outAt === null) s.outAt = performance.now();
  }

  /**
   * A splat's own placement as drawn (a burning patch stands its flames in it): its shape (form and variant) and its
   * pieces' triangles (world positions, texture coordinates as built, indices). Null when it is gone.
   */
  surface(id: number): { shape: SplatShape; at: V3; size: number; pieces: { positions: Float32Array; uvs: Float32Array; indices: Uint32Array | number[] }[] } | null {
    const s = this.list.find((x) => x.id === id);
    const main = s?.pieces.filter((p) => p.main) ?? [];
    if (!s || !main.length) return null;
    return {
      shape: this.shape(main[0]!.form, main[0]!.variant),
      at: s.at,
      size: s.size,
      pieces: main.map((p) => {
        // (A decal's vertices are its own; its world matrix places them.)
        const local = p.mesh.getVerticesData(VertexBuffer.PositionKind) ?? [];
        const w = p.mesh.computeWorldMatrix(true).m;
        const positions = new Float32Array(local.length);
        for (let i = 0; i < local.length; i += 3) {
          const x = local[i]!;
          const y = local[i + 1]!;
          const z = local[i + 2]!;
          positions[i] = w[0]! * x + w[4]! * y + w[8]! * z + w[12]!;
          positions[i + 1] = w[1]! * x + w[5]! * y + w[9]! * z + w[13]!;
          positions[i + 2] = w[2]! * x + w[6]! * y + w[10]! * z + w[14]!;
        }
        return { positions, uvs: p.uv, indices: Array.from(p.mesh.getIndices() ?? []) };
      }),
    };
  }

  /** A splat on fire (patchFire.ts sets it every frame it changes): its ember glow and char; null puts the fire out. */
  burn(id: number, b: SplatBurn | null): void {
    const s = this.list.find((x) => x.id === id);
    if (!s) return;
    if (!b) for (const p of s.pieces) this.unglow(p);
    s.burn = b;
    s.last = '';
  }

  /**
   * A burnt patch's fire is out: it becomes a scorch of its own shape (the look content/vfx.json map.splats gives
   * scorch), no longer pinned, so it lies its life and fades like any other splat.
   */
  toScorch(id: number): void {
    const s = this.list.find((x) => x.id === id);
    if (!s) return;
    this.burn(id, null);
    const data = SPLATS.looks.scorch;
    s.look = 'scorch';
    s.data = data;
    s.color = hexColor(data.color ?? '#22140a');
    s.pinned = false;
    s.outAt = null;
    // (Already spread: its life starts from there.)
    s.born = performance.now() - SPLATS.spread * 1000;
    for (const p of s.pieces) {
      p.mat.diffuseTexture = this.textures('scorch', data, p.form, p.variant).colour;
      p.mat.diffuseTexture.hasAlpha = true;
      p.mat.alpha = data.alpha;
      p.mat.reflectionTexture = null;
      p.mat.reflectionFresnelParameters = null as unknown as FresnelParameters;
      // (Its shader is asked for afresh: Babylon leaves the fresnel's lines in one that had them, which made a shader of
      // its own out of every burnt oil patch. Now it is the scorch's, built while the match loads.)
      p.mesh.resetDrawCache();
      p.kind = p.kind.replace(/^[a-z]+\|/, 'scorch|');
    }
    s.last = '';
  }

  /** Whether this frame's time for laying marks isn't spent yet. */
  get room(): boolean {
    return this.budget.room();
  }

  /** Spread, dry and fade them (only the ones changing write anything). Call every frame. */
  update(): void {
    const now = performance.now();
    this.budget.frame((now - this.lastFrame) / 1000, governor.level);
    this.lastFrame = now;
    // An index past its time is made again for the next mark anyway: let go of it now, with the meshes made since (a
    // player who came and went on this screen stayed in memory until somebody was hit).
    // (`markindex`: made again meanwhile, a part in each frame, and then changed for the old one.)
    if (this.steadyIndex) this.remake(now);
    else if (this.receiverIndex && now - this.receiversAt >= RECEIVERS_MS) {
      this.receiverIndex = null;
      this.added.length = 0;
    }
    // What earlier frames put off: a third of it at least, so that nothing waits for long (six blasts at once all lie four
    // pictures on), then while the frame's splat time lasts.
    const least = Math.ceil(this.waiting.length / 3);
    for (let n = 0; this.waiting.length && (n < least || this.budget.room()); n++) {
      const w = this.waiting.shift()!;
      this.land(w.look, w.at, w.normal, w.size, w.o);
    }
    this.refresh();
  }

  /** Splats waiting for a later frame (tests). */
  get waitingCount(): number {
    return this.waiting.length;
  }

  private refresh(): void {
    const now = performance.now();
    const base: SplatLife = { spread: SPLATS.spread, ...SPLATS.life };
    this.list = this.list.filter((s) => {
      // (A look that stays longer, goo: its own life.)
      const life = s.data.stay ? { ...base, stay: s.data.stay } : base;
      const age = (now - s.born) / 1000;
      const out = s.outAt === null ? null : (now - s.outAt) / 1000;
      if (splatGone(age, life, s.pinned, out)) {
        this.drop(s);
        return false;
      }
      const st = splatState(age, life, s.pinned, out);
      const key = s.burn ? `burn${now}` : `${st.spread.toFixed(3)}|${st.wet.toFixed(2)}|${st.alpha.toFixed(2)}`;
      if (key === s.last) return true;
      // (By what was written, not by the look: a fire changes that every picture, and each burning mark sent its texture
      // coordinates again and had its shader's text made anew until the fire was out. `?perfoff=markrest`: as it was.)
      const spreadChanged = this.rests ? st.spread !== s.spreadTo : s.burn ? st.spread < 1 || !s.last.startsWith('burn') : !s.last.startsWith(`${st.spread.toFixed(3)}|`);
      s.spreadTo = st.spread;
      s.last = key;
      for (const p of s.pieces) {
        if (spreadChanged) this.spread(p, st.spread);
        this.paint(p, s, st.wet, st.alpha);
      }
      return true;
    });
  }

  /** Every splat gone at once (a new map). */
  clear(): void {
    for (const s of this.list) this.drop(s);
    this.list = [];
    this.waiting.length = 0;
  }

  /**
   * While the match loads: draw every look's shapes and textures, and build the shaders (a splat's material with a sky
   * reflection and without), so the first splats of a fight cost only their decal.
   */
  warm(): void {
    for (const look of Object.keys(SPLATS.looks) as SplatLook[]) {
      for (const form of ['pool', 'drip'] as const) for (let v = 0; v < SPLATS.variants; v++) this.textures(look, SPLATS.looks[look], form, v);
    }
    if (this.arts) for (let cell = 0; cell < MARK_ROWS.length * BLAST_KINDS.length; cell++) this.artOf(cell);
    const plane = new Mesh('splatWarm', this.scene);
    for (const look of ['oil', 'blood'] as const) {
      const mat = freshMaterials(() => this.material(look, hexColor(SPLATS.looks[look].color ?? '#6a0a0a'), SPLATS.looks[look], 'pool', 0, BIAS));
      void mat.forceCompilationAsync(plane).finally(() => mat.dispose());
    }
    plane.dispose();
    this.prepare();
  }

  /**
   * Under the loading screen: a blast's mark laid on the map at `at` and taken away again, so that the first one of a match
   * doesn't pay for finding the meshes, their triangle grids and all of this code run for the first time (it took two to
   * three times as long as the next one). Nothing of it stays but a material to use again.
   */
  rehearse(at: V3): void {
    const data = SPLATS.looks.scorch;
    const pieces = this.build({ at, normal: { x: 0, y: 1, z: 0 }, size: 3, form: 'pool' }, 'scorch', hexColor(data.color ?? '#6a0a0a').scale(data.shade ?? 1), data, true);
    this.keep(pieces);
    if (perfOn('gridsahead')) this.prepare();
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): a patch of every look drawn as a fight lays it, so its program is
   * the one play asks for (docs/perf/2026-12-18-r03-shaders-after-gate.md: `warm`'s compile on a bare mesh built
   * another variant, without the sky's reflection or the texture's alpha, and scorch was never built). A real piece's
   * vertex data (position, normal, texture coordinates, updatable as a spreading splat's), its material, shadows and
   * order, wet (a fresh splat's gloss), at near-zero visibility on `parent` (the warm-up's stage, under the loading
   * screen). Gone at the returned end.
   */
  warmDraw(parent: Node): () => void {
    const made: Mesh[] = [];
    let mask: RawTexture | null = null;
    for (const look of Object.keys(SPLATS.looks) as SplatLook[]) {
      const data = SPLATS.looks[look];
      const mesh = CreateGround(`splat_${look}`, { width: 0.2, height: 0.2 }, this.scene);
      const uv = Float32Array.from(mesh.getVerticesData(VertexBuffer.UVKind) ?? []);
      mesh.setVerticesData(VertexBuffer.UVKind, uv, true);
      const mat = freshMaterials(() => this.material(look, hexColor(data.color ?? '#6a0a0a'), data, 'pool', 0, BIAS));
      mat.specularColor.set(data.gloss * 0.3, data.gloss * 0.3, data.gloss * 0.3);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.metadata = { splat: true, castsNoShadow: true };
      mesh.alphaIndex = 0;
      mesh.visibility = 0.01;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.parent = parent;
      made.push(mesh);
      if (look !== 'scorch') continue;
      // And a burning patch's glow over it, made as the first fire makes it (glowOver), with a dark mask as a fire's.
      mask = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, this.scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
      mask.wrapU = mask.wrapV = Texture.CLAMP_ADDRESSMODE;
      const piece: Piece = { mesh, mat, kind: '', uv, scratch: null, form: 'pool', variant: 0, main: true };
      this.glowOver(piece, { mask, glow: 0, char: 0, embers: perfOn('embershader') ? { age: 0, spread: 1, from: { u: 0.5, v: 0.5 }, far: 1, mix: 0, dying: 0, color: [0, 0, 0] } : null }, 0.01);
      const glow = piece.glow!;
      glow.parent = parent;
      // (It moves with the stage.)
      glow.unfreezeWorldMatrix();
      glow.alwaysSelectAsActiveMesh = true;
      made.push(glow);
    }
    return () => {
      mask?.dispose();
      for (const m of made) {
        m.material?.dispose();
        m.dispose();
      }
    };
  }

  /**
   * The big meshes' triangle grids, made ahead (a millisecond at a time, from a few seconds after loading, when the
   * map's models are in, and again from the loading screen's end, `?perfoff=gridsahead` leaves that out: much of what the
   * map is merged into comes after the first), so a fight's first splat on the terrain or a merged level doesn't pay for
   * its grid.
   */
  private prepare(): void {
    const turn = ++this.preparing;
    let queue: AbstractMesh[] | null = null;
    let making: { positions: FloatArray; steps: Generator<void, TriangleGrid, void> } | null = null;
    const next = (): boolean => {
      if (!queue) {
        queue = this.scene.meshes.filter((m) => m.getTotalIndices() / 3 > GRID_FROM && mayReceive(m) && receives(this.info(m)));
        // The nearest to the camera first (taken from the end): where the first fight is.
        const eye = this.scene.activeCamera?.globalPosition;
        if (eye) {
          const far = new Map(queue.map((m) => [m, Vector3.DistanceSquared(m.getBoundingInfo().boundingSphere.centerWorld, eye)]));
          queue.sort((a, b) => far.get(b)! - far.get(a)!);
        }
      }
      const m = queue.pop();
      if (!m) return false;
      const src = (m as { sourceMesh?: Mesh }).sourceMesh ?? (m as Mesh);
      const g = m.isDisposed() ? null : src.geometry;
      const positions = g ? this.floatData(g, VertexBuffer.PositionKind) : null;
      const indices = g?.getIndices();
      if (positions && indices && !this.grids.has(positions)) making = { positions, steps: triangleGridSteps(positions, indices) };
      return true;
    };
    const step = () => {
      // (Asked again meanwhile: that one goes over them all.)
      if (this.scene.isDisposed || turn !== this.preparing) return;
      // About a millisecond at a time: many small ones, or a part of a big one.
      for (const end = performance.now() + 1; ; ) {
        // (Not at all if a mark needed it first.)
        if (making && this.grids.has(making.positions)) making = null;
        if (making) {
          const s = making.steps.next();
          if (s.done) {
            this.grids.set(making.positions, s.value);
            making = null;
          }
        } else if (!next()) return;
        if (performance.now() >= end) break;
      }
      setTimeout(step, 30);
    };
    setTimeout(step, 4000);
  }

  dispose(): void {
    this.clear();
    for (const list of this.spare.values()) for (const m of list) m.dispose();
    this.spare.clear();
    for (const t of [...this.colourTex.values(), ...this.normalTex.values(), ...this.artTex.values()]) t.dispose();
    this.flat?.dispose();
    this.flat = null;
    this.artTex.clear();
    this.colourTex.clear();
    this.normalTex.clear();
  }

  private drop(s: Splat): void {
    this.keep(s.pieces);
    s.pieces = [];
  }

  /** These pieces are over: their meshes go, their materials wait for the next ones like them. */
  private keep(pieces: readonly Piece[]): void {
    for (const p of pieces) {
      this.unglow(p);
      this.freed(p.mat);
      p.mesh.dispose();
      let list = this.spare.get(p.kind);
      if (!list) this.spare.set(p.kind, (list = []));
      if (list.length < 8) list.push(p.mat);
      else p.mat.dispose();
    }
  }

  /** The decal pieces of one placement: one (`?perfoff=markone`: one per depth offset among what it lies on). */
  private build(pl: Placement, look: SplatLook, color: Color3, data: LookData, main: boolean, within: Storey | null = null, art: BlastArt | null = null): Piece[] {
    const picture = art && this.artOf(art.cell);
    const depth = splatDepth(pl.size);
    let t = performance.now();
    const groups = this.gather(pl, depth);
    if (within) for (const [i, group] of groups.entries()) {
      const cut = (this.cutSoups[i] ??= new Soup());
      storeyed(group.g, cut, pl.at, within);
      group.g = cut;
    }
    this.stats.gatherMs += performance.now() - t;
    const variant = Math.floor(Math.random() * SPLATS.variants);
    // A pool turns any way; a drip hangs down (its runs go down the wall).
    const angle = picture ? (art!.along ? turnAlong(pl.normal, art!.along) : Math.random() * Math.PI * 2) : pl.form === 'drip' ? 0 : Math.random() * Math.PI * 2;
    const size = pl.size * (pl.form === 'drip' ? 1 : 0.85 + Math.random() * 0.3);
    const across = new Vector3(size, pl.form === 'drip' && !picture ? size * 1.25 : size, depth);
    const out: Piece[] = [];
    for (const { g } of groups) {
      this.stats.triangles += g.count;
      this.stats.maxTriangles = Math.max(this.stats.maxTriangles, g.count);
    }
    // All of it one mesh, whatever it lies on: a mark across a road, its kerb and the ground was a mesh for each of them.
    // (Not without a stencil, WebGPU's case: `once`.)
    const whole = this.ownCut && this.oneMesh && groups.length > 1 && this.scene.getEngine().isStencilEnable;
    for (const group of whole ? [null] : groups) {
      if (group && !group.g.count) continue;
      t = performance.now();
      const made = !group ? this.cutWhole(look, groups, pl, across, angle) : this.ownCut ? this.cut(look, group.g, pl, across, angle) : this.decal(look, group.g, pl, across, angle);
      if (!made) continue;
      const { mesh, uv } = made;
      const bias = group ? group.bias : made.bias!;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
      mesh.metadata = { splat: true, castsNoShadow: true };
      // Lying on what is drawn opaque, a splat goes first among the see-through (smoke and flames over it after).
      mesh.alphaIndex = 0;
      mesh.freezeWorldMatrix();
      this.stats.decalMs += performance.now() - t;
      t = performance.now();
      const kind = `${look}|${picture ? `art${art!.cell}` : `${pl.form}${variant}`}|${bias.factor}|${bias.units}`;
      // (Made with Babylon's scene-wide dirty walk skipped: content/freshMaterials.ts; it is on no mesh yet.)
      const mat = this.spare.get(kind)?.pop() ?? freshMaterials(() => this.material(look, color, data, pl.form, variant, bias, picture));
      this.once(mat, made.layers === 2);
      mesh.material = mat;
      this.stats.materialMs += performance.now() - t;
      out.push({ mesh, mat, kind, uv, scratch: null, form: pl.form, variant, main });
    }
    return out;
  }

  /** One piece's mesh, cut out here (splatClip.ts): its texture coordinates change as it spreads in, only then, so they alone are updatable. */
  private cut(look: SplatLook, g: Soup, pl: Placement, size: Vector3, angle: number): Made | null {
    const c = cutMark(g, pl.at, pl.normal, size, angle);
    return c && this.meshOf(look, c, pl);
  }

  /** All of a mark in one mesh, at the strongest depth offset of what it lies on, so that no part of it sinks under its own surface. */
  private cutWhole(look: SplatLook, groups: readonly Group[], pl: Placement, size: Vector3, angle: number): Made | null {
    // (The surface that lies uppermost first: `once`.)
    const from = [...groups].sort((a, b) => a.bias.units - b.bias.units || a.bias.factor - b.bias.factor);
    const c = cutMark(from.map((x) => x.g), pl.at, pl.normal, size, angle);
    if (!c) return null;
    const bias = { factor: Infinity, units: Infinity };
    from.forEach((x, i) => {
      if (!(c.from & (1 << i))) return;
      bias.factor = Math.min(bias.factor, x.bias.factor);
      bias.units = Math.min(bias.units, x.bias.units);
    });
    return { ...this.meshOf(look, c, pl), bias, layers: c.from & (c.from - 1) ? 2 : 1 };
  }

  /**
   * A mark on several surfaces darkens a pixel once. The ground goes on under a road, and the part of the mark on it, pulled
   * as far forward as the road's own, came through a second time. Each mark has a number of its own in the stencil
   * (nothing else draws with it) and its uppermost surface first in its mesh: where that is drawn, the rest isn't.
   */
  private once(m: StandardMaterial, on: boolean): void {
    m.stencil.enabled = on;
    if (!on) return;
    // (Never one a mark still lying has: two of one number would cut a hole into each other where they meet. No more than a
    // hundred or so are out at once; should they all be, one is used twice.)
    for (let i = 0; i < 255; i++) {
      this.number = (this.number % 255) + 1;
      if (!this.numbers.has(this.number)) break;
    }
    this.numbers.add(this.number);
    m.stencil.funcRef = this.number;
    m.stencil.func = m.stencil.backFunc = Constants.NOTEQUAL;
  }

  /** The last number given in the stencil, 1 to 255, and those of the marks (and their glows) that lie now. */
  private number = 0;
  private readonly numbers = new Set<number>();

  /** This mark's (or glow's) number is free again. */
  private freed(m: StandardMaterial): void {
    if (m.stencil.enabled) this.numbers.delete(m.stencil.funcRef);
    m.stencil.enabled = false;
  }

  private meshOf(look: SplatLook, c: Cut, pl: Placement): Made {
    const mesh = new Mesh(`splat_${look}`, this.scene);
    mesh.setVerticesData(VertexBuffer.PositionKind, c.positions, false);
    mesh.setVerticesData(VertexBuffer.NormalKind, c.normals, false);
    mesh.setVerticesData(VertexBuffer.UVKind, c.uvs.slice(), true);
    const indices = c.count > 65535 ? new Uint32Array(c.count) : new Uint16Array(c.count);
    for (let i = 0; i < c.count; i++) indices[i] = i;
    mesh.setIndices(indices);
    mesh.position.set(pl.at.x, pl.at.y, pl.at.z);
    mesh.rotation = c.rotation;
    mesh.computeWorldMatrix(true);
    return { mesh, uv: c.uvs };
  }

  /** The same by Babylon's own decal. */
  private decal(look: SplatLook, g: Soup, pl: Placement, size: Vector3, angle: number): Made | null {
    const [indices, positions, normals] = [g.indices, g.positions, g.normals];
    const source = {
      skeleton: null,
      morphTargetManager: null,
      getIndices: () => indices,
      getVerticesData: (kind: string) => (kind === VertexBuffer.PositionKind ? positions : kind === VertexBuffer.NormalKind ? normals : null),
      getWorldMatrix: () => Matrix.IdentityReadOnly,
      getScene: () => this.scene,
    };
    const mesh = CreateDecal(`splat_${look}`, source as unknown as Mesh, {
      position: new Vector3(pl.at.x, pl.at.y, pl.at.z),
      normal: new Vector3(pl.normal.x, pl.normal.y, pl.normal.z),
      size,
      angle,
      cullBackFaces: true,
    });
    if (!mesh.getTotalIndices()) {
      mesh.dispose();
      return null;
    }
    const uv = Float32Array.from(mesh.getVerticesData(VertexBuffer.UVKind) ?? []);
    mesh.setVerticesData(VertexBuffer.UVKind, uv.slice(), true);
    return { mesh, uv };
  }

  /** (gather's own, used again from mark to mark: what it found, by depth offset, and the arrays that is in.) */
  private readonly groups: Group[] = [];
  private readonly soups: Soup[] = [];
  /** (build's own: what of them is in the mark's storey.) */
  private readonly cutSoups: Soup[] = [];
  /** (gather's own: a batch's copies near the mark, and one copy's placement and its inverse.) */
  private readonly copies: number[] = [];
  private readonly placed = new Matrix();
  private readonly inverse = new Matrix();

  /** The drawn triangles near a placement, by their mesh's depth offset. */
  private gather(pl: Placement, depth: number): readonly Group[] {
    const box = this.fitted ? markBox(pl.at, pl.normal, pl.size, depth) : splatBox(pl.at, pl.size * 1.3, depth);
    const groups = this.groups;
    groups.length = 0;
    const facing = { n: [pl.normal.x, pl.normal.y, pl.normal.z] as const, min: FACING };
    let total = 0;
    for (const m of this.receivers(box)) {
      if (total >= GATHER_MAX) break;
      this.stats.looked++;
      if (!this.meets(m, box) || !receives(this.info(m))) continue;
      this.stats.meshes++;
      const src = (m as { sourceMesh?: Mesh }).sourceMesh ?? (m as Mesh);
      const geometry = src.geometry;
      if (!geometry) continue;
      const positions = this.floatData(geometry, VertexBuffer.PositionKind);
      const indices = geometry.getIndices();
      if (!positions || !indices || !indices.length) continue;
      const normals = this.floatData(geometry, VertexBuffer.NormalKind);
      const mat = m.material as { zOffset?: number; zOffsetUnits?: number } | null;
      const factor = (mat?.zOffset ?? 0) + BIAS.factor;
      const units = (mat?.zOffsetUnits ?? 0) + BIAS.units;
      let group: Group | null = null;
      for (const x of groups) if (x.bias.factor === factor && x.bias.units === units) group = x;
      if (!group) {
        const g = (this.soups[groups.length] ??= new Soup());
        g.count = 0;
        groups.push((group = { bias: { factor, units }, g }));
      }
      const grid = this.gridOf(positions, indices);
      const meshWorld = m.getWorldMatrix();
      const thin = (m as Mesh).thinInstanceCount > 0 && !(m as { sourceMesh?: Mesh }).sourceMesh ? (m as unknown as { _thinInstanceDataStorage: { matrixData: Float32Array | null } })._thinInstanceDataStorage.matrixData : null;
      if (thin) {
        const b = this.localBounds(geometry, positions);
        for (const i of this.copiesOf(m as Mesh, thin, b, box)) {
          if (total >= GATHER_MAX) break;
          const world = Matrix.FromArrayToRef(thin, i * 16, this.placed).multiplyToRef(meshWorld, this.placed);
          total += gatherTriangles(group.g, { positions, normals, indices, world: world.m, grid }, boxInto(box, world.invertToRef(this.inverse).m), room(group.g, total), facing);
        }
      } else {
        total += gatherTriangles(group.g, { positions, normals, indices, world: meshWorld.m, grid }, boxInto(box, Matrix.Invert(meshWorld).m), room(group.g, total), facing);
      }
    }
    return groups;
  }

  /**
   * The meshes a splat could lie on (splatSurfaces.ts ReceiverIndex): the scene's, less those that never take one
   * whatever happens (characters, effects, splats, shadow stand-ins, the backdrop and the sky, foliage), kept between
   * splats: a mesh added since is looked at the next time (its metadata is set by then), one removed is passed over
   * (`meets`) until the index is made again from the scene, every RECEIVERS_MS. A map of thousands of meshes was walked
   * whole for every splat. What can change (enabled, visible, its material, breakable, fading) is still checked for
   * each splat (`meets`, `receives`).
   */
  private receiverIndex: ReceiverIndex<AbstractMesh> | null = null;
  private readonly noMovers = perfOn('markmovers');
  /** Each receiver's world box when the index was last made (a mesh with the same box now counts as still). */
  private readonly lastBoxes = new WeakMap<AbstractMesh, Box3>();
  private receiversAt = 0;
  /** The index being made anew: over which meshes, how far it is, and those added to the scene since it was begun. */
  private remaking: { index: ReceiverIndex<AbstractMesh>; of: AbstractMesh[]; at: number; added: AbstractMesh[] } | null = null;
  private readonly steadyIndex = perfOn('markindex');
  /** Which going-over of the big meshes is the latest (`prepare`). */
  private preparing = 0;
  private readonly added: AbstractMesh[] = [];
  private watching = false;

  /**
   * The receivers that may meet `box`. Still ones (a frozen world matrix, or the same world box as RECEIVERS_MS before:
   * the level, props, furniture) are found by their cells; the others (moving ones, and any mesh added since) are all
   * looked at. Cells only give candidates (every box is checked as it is now), so a still mesh that starts to move is
   * missed only if it leaves its cells before the index is made again.
   */
  private receivers(box: Box3): readonly AbstractMesh[] {
    if (!this.watching) {
      this.watching = true;
      this.scene.onNewMeshAddedObservable.add((m) => {
        if (this.receiverIndex) this.added.push(m);
        this.remaking?.added.push(m);
      });
    }
    const now = performance.now();
    if (!this.receiverIndex || (!this.steadyIndex && now - this.receiversAt >= RECEIVERS_MS)) {
      this.receiversAt = now;
      this.added.length = 0;
      this.receiverIndex = new ReceiverIndex<AbstractMesh>([]);
      for (const m of this.scene.meshes) this.index(m, this.receiverIndex);
    }
    for (const m of this.added) if (!m.isDisposed() && mayReceive(m) && !(this.keptBoxes && neverTakes(m))) this.receiverIndex.add(m);
    this.added.length = 0;
    return this.receiverIndex.near(box);
  }

  /** Put `m` into `index`, if it could ever take a mark. */
  private index(m: AbstractMesh, index: ReceiverIndex<AbstractMesh>): void {
    if (m.isDisposed() || !mayReceive(m) || (this.noMovers && underNoSplat(m)) || (this.keptBoxes && neverTakes(m))) return;
    const { minimumWorld: lo, maximumWorld: hi } = m.getBoundingInfo().boundingBox;
    let box = this.lastBoxes.get(m);
    // Still: a frozen world matrix, or the same box as when the index was last made (RECEIVERS_MS ago).
    const still = m.isWorldMatrixFrozen || (box !== undefined && Math.abs(box.min[0] - lo.x) <= 0.01 && Math.abs(box.min[1] - lo.y) <= 0.01 && Math.abs(box.min[2] - lo.z) <= 0.01 && Math.abs(box.max[0] - hi.x) <= 0.01 && Math.abs(box.max[1] - hi.y) <= 0.01 && Math.abs(box.max[2] - hi.z) <= 0.01);
    // (Its box written over, not made anew: a map has thousands.)
    if (!box) this.lastBoxes.set(m, (box = { min: [0, 0, 0], max: [0, 0, 0] }));
    box.min[0] = lo.x;
    box.min[1] = lo.y;
    box.min[2] = lo.z;
    box.max[0] = hi.x;
    box.max[1] = hi.y;
    box.max[2] = hi.z;
    // (A batch's box follows its copies, frozen as it is: it is asked itself, also while it has none, as a tree's or a
    // prop's level nobody is near enough for.)
    if (this.keptBoxes && m.isWorldMatrixFrozen && !(m as unknown as { _thinInstanceDataStorage?: { matrixData: unknown } })._thinInstanceDataStorage?.matrixData) {
      index.fixed.put(m, box);
      this.watchFixed(m);
    } else index.put(m, still ? box : null);
  }

  /** `markboxes`: what stands for good is found by its kept box (splatSurfaces.ts FixedBoxes), and what never takes a mark isn't listed. */
  readonly keptBoxes = perfOn('markboxes');
  private readonly watchedFixed = new WeakSet<AbstractMesh>();
  /** Should it move after all, or its shape change, it is asked itself from that moment on. (A frozen mesh tells nothing: it costs nothing.) */
  private watchFixed(m: AbstractMesh): void {
    if (this.watchedFixed.has(m)) return;
    this.watchedFixed.add(m);
    m.onAfterWorldMatrixUpdateObservable.add(() => {
      if (this.receiverIndex?.fixed.drop(m)) this.receiverIndex.add(m);
      if (this.remaking?.index.fixed.drop(m)) this.remaking.index.add(m);
    });
  }

  /**
   * Once a frame: an index past its time is made again over the next REMAKE_FRAMES frames and then takes the old one's
   * place, so no mark waits for it (it was made whole within the next mark: up to 15 ms of a map of 4,000 meshes).
   * Not before the first mark.
   */
  private remake(now: number): void {
    let r = this.remaking;
    if (!r) {
      if (!this.receiverIndex || now - this.receiversAt < RECEIVERS_MS) return;
      this.remaking = r = { index: new ReceiverIndex<AbstractMesh>([]), of: this.scene.meshes.slice(), at: 0, added: [] };
    }
    for (const end = Math.min(r.of.length, r.at + Math.ceil(r.of.length / REMAKE_FRAMES)); r.at < end; r.at++) this.index(r.of[r.at]!, r.index);
    if (r.at < r.of.length) return;
    this.remaking = null;
    this.receiverIndex = r.index;
    this.receiversAt = now;
    this.added.length = 0;
    for (const m of r.added) this.added.push(m);
  }

  /**
   * Does a mesh's drawn box meet the splat's? The box first (it rules out nearly every receiver), then whether it is
   * on (`isEnabled` walks the mesh's parents).
   */
  private meets(m: AbstractMesh, box: Box3): boolean {
    if (m.isDisposed() || !m.isVisible) return false;
    const bb = m.getBoundingInfo().boundingBox;
    const lo = bb.minimumWorld;
    const hi = bb.maximumWorld;
    if (!(lo.x <= box.max[0] && hi.x >= box.min[0] && lo.y <= box.max[1] && hi.y >= box.min[1] && lo.z <= box.max[2] && hi.z >= box.min[2])) return false;
    return m.isEnabled();
  }

  /** Floats made from a vertex buffer, kept while its data is the same (a quantized or interleaved buffer is otherwise
   * turned into floats again, vertex by vertex, for every splat that lands on it). */
  private readonly floats = new WeakMap<object, { data: unknown; floats: FloatArray }>();

  private floatData(geometry: Geometry, kind: string): FloatArray | null {
    const vb = geometry.getVertexBuffer(kind);
    if (!vb) return null;
    const data = vb.getData();
    const kept = this.floats.get(vb);
    if (kept && kept.data === data) return kept.floats;
    const floats = geometry.getVerticesData(kind);
    if (floats) this.floats.set(vb, { data, floats });
    return floats;
  }

  private info(m: AbstractMesh) {
    const mat = m.material as { alpha?: number; disableLighting?: boolean; disableColorWrite?: boolean } | null;
    let outside = false;
    // (A singularity's ball is gone in a few seconds, and nothing to lay a mark on.)
    for (let p: { name: string; parent: unknown } | null = m; p; p = p.parent as typeof p) if (p.name.startsWith('backdrop_') || (this.noMovers && p.name === 'zone_singularity')) outside = true;
    for (const e of this.exclude) if (m.isDescendantOf(e)) outside = true;
    // What moves or is carried (held guns, worn gear, pickups, the first-person head's shadow ball, rounds in flight):
    // a splat stays where it landed, so it would hang in the air once the thing moved on.
    if (underNoSplat(m)) outside = true;
    return {
      name: m.name,
      enabled: true,
      visible: m.visibility > 0,
      drawn: (m.layerMask & this.layerMask) !== 0,
      skinned: !!m.skeleton,
      // (Drawn into no colour, a shadow-only stand-in: nothing to lay a splat on.)
      alpha: mat?.disableLighting || mat?.disableColorWrite ? 0 : (mat?.alpha ?? 1),
      renderingGroupId: m.renderingGroupId,
      outside: outside || m.infiniteDistance,
      metadata: (m.metadata as Record<string, unknown> | null) ?? null,
    };
  }

  /**
   * A big mesh's triangle grid (built the first time a splat lands near it; the world doesn't move), null for a small
   * one; kept by the mesh's positions as floatData keeps them (new positions, a new grid).
   */
  private gridOf(positions: FloatArray, indices: ArrayLike<number>): TriangleGrid | null {
    let grid = this.grids.get(positions);
    if (grid === undefined) this.grids.set(positions, (grid = indices.length / 3 > GRID_FROM ? triangleGrid(positions, indices) : null));
    return grid;
  }

  /** `copycells`: a big batch's copies are found by the squares of ground they stand on. */
  readonly copyCells = perfOn('copycells');
  /** Each big batch: its list, or how many marks have asked since its matrices were last written. */
  private readonly batches = new WeakMap<Mesh, { data: Float32Array; count: number; asked: number; cells: CopyCells | null }>();

  /** The copies of batch `m` near `box`, in order. */
  private copiesOf(m: Mesh, data: Float32Array, b: { c: [number, number, number]; r: number }, box: Box3): number[] {
    const count = m.thinInstanceCount;
    const w = m.getWorldMatrix();
    const world = w.isIdentity() ? null : w.m;
    if (this.copyCells && count >= COPIES_FROM && m.isWorldMatrixFrozen) {
      let k = this.batches.get(m);
      if (!k) {
        this.batches.set(m, (k = { data, count, asked: 0, cells: null }));
        this.watchCopies(m);
      }
      if (k.data !== data || k.count !== count) Object.assign(k, { data, count, asked: 0, cells: null });
      // (Not for one written every picture: the list costs a few looks through all of them.)
      if (!k.cells && k.asked++ >= 3) k.cells = new CopyCells(data, count, world, b.c, b.r);
      if (k.cells) return k.cells.near(box, this.copies);
    }
    return copiesNear(data, count, world, b.c, b.r, box, this.copies);
  }

  /** A copy that moves, breaks or comes back is written into the batch's matrices and the card told of it, by one of these. */
  private watchCopies(m: Mesh): void {
    const stale = (kind?: string) => {
      const k = this.batches.get(m);
      if (k && (kind === undefined || kind === 'matrix')) {
        k.cells = null;
        k.asked = 0;
      }
    };
    const updated = m.thinInstanceBufferUpdated.bind(m);
    m.thinInstanceBufferUpdated = (kind) => {
      stale(kind);
      updated(kind);
    };
    const part = m.thinInstancePartialBufferUpdate.bind(m);
    m.thinInstancePartialBufferUpdate = (kind, ...rest) => {
      stale(kind);
      part(kind, ...rest);
    };
    const set = m.thinInstanceSetBuffer.bind(m);
    m.thinInstanceSetBuffer = (kind, ...rest) => {
      stale(kind);
      set(kind, ...rest);
    };
    m.onAfterWorldMatrixUpdateObservable.add(() => stale());
  }

  /** A geometry's own middle and radius (its thin instances are culled by them). */
  private localBounds(key: object, positions: ArrayLike<number>): { c: [number, number, number]; r: number } {
    let b = this.bounds.get(key);
    if (!b) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < positions.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          lo[k] = Math.min(lo[k]!, positions[i + k]!);
          hi[k] = Math.max(hi[k]!, positions[i + k]!);
        }
      }
      const c: [number, number, number] = [(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2];
      b = { c, r: Math.hypot(hi[0]! - c[0], hi[1]! - c[1], hi[2]! - c[2]) };
      this.bounds.set(key, b);
    }
    return b;
  }

  /** A splat's shape, by form and variant (drawn once). */
  private shape(form: SplatForm, variant: number): SplatShape {
    const key = `${form}${variant}`;
    let s = this.shapes.get(key);
    if (!s) this.shapes.set(key, (s = splatShape(form, variant)));
    return s;
  }

  private texture(bytes: Uint8Array, size: number, name: string): Texture {
    const t = new RawTexture(bytes, size, size, Constants.TEXTUREFORMAT_RGBA, this.scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    t.name = name;
    // Clamped: a splat spreading in samples past its square, where the shape is clear.
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  }

  /** A blast's picture, asked for the first time it is named; null while it isn't in (or won't come): the drawn scorch then. */
  private artOf(cell: number): Texture | null {
    if (!this.arts) return null;
    let t = this.artTex.get(cell);
    if (!t) {
      const row = Math.floor(cell / BLAST_KINDS.length);
      t = new Texture(versioned(`${MARKS}blast_${MARK_ROWS[row]}_${BLAST_KINDS[cell % BLAST_KINDS.length]}.webp`), this.scene, false, false, Texture.TRILINEAR_SAMPLINGMODE);
      t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
      t.hasAlpha = true;
      this.artTex.set(cell, t);
    }
    return t.isReady() && !t.loadingError ? t : null;
  }

  /** A look's colour texture and a shape's normal map (drawn once). */
  private textures(look: SplatLook, data: LookData, form: SplatForm, variant: number): { colour: Texture; normal: Texture } {
    const shape = this.shape(form, variant);
    // A look's own colour is in its texture (oil's sheen is added on, so it shows on near-black); blood's texture is
    // white, its colour the material's (it differs by who bled).
    const ck = `${look}|${form}${variant}`;
    let colour = this.colourTex.get(ck);
    if (!colour) {
      const base = data.color ? hexColor(data.color) : Color3.White();
      colour = this.texture(shapeColours(shape, { color: [base.r, base.g, base.b], rim: data.rim, sheen: data.sheen }), shape.size, `splatColour_${ck}`);
      this.colourTex.set(ck, colour);
    }
    const nk = `${form}${variant}`;
    let normal = this.normalTex.get(nk);
    if (!normal) this.normalTex.set(nk, (normal = this.texture(shapeNormals(shape), shape.size, `splatNormal_${nk}`)));
    return { colour, normal };
  }

  private material(look: SplatLook, color: Color3, data: LookData, form: SplatForm, variant: number, bias: { factor: number; units: number }, picture: Texture | null = null): StandardMaterial {
    // (A surface's own picture with the same inputs as a drawn mark's: the program is the one built while the match loads.)
    const { colour, normal } = picture ? { colour: picture, normal: (this.flat ??= this.texture(new Uint8Array([128, 128, 255, 255]), 1, 'splatNormal_flat')) } : this.textures(look, data, form, variant);
    const mat = new StandardMaterial(`splat_${look}`, this.scene);
    mat.diffuseTexture = colour;
    mat.diffuseTexture.hasAlpha = true;
    mat.useAlphaFromDiffuseTexture = true;
    mat.bumpTexture = normal;
    mat.transparencyMode = 2; // ALPHABLEND
    mat.alpha = data.alpha;
    mat.zOffset = bias.factor;
    mat.zOffsetUnits = bias.units;
    mat.backFaceCulling = true;
    mat.diffuseColor = data.color ? Color3.White() : color.clone();
    mat.emissiveColor = color.scale(data.glow);
    mat.specularPower = 96;
    if (data.reflect > 0) {
      const sky = skyReflection(this.scene);
      if (sky) {
        mat.reflectionTexture = sky;
        // How much sky it shows (more at a grazing look), scaled by how wet it is (paint).
        mat.reflectionFresnelParameters = new FresnelParameters({ bias: 0.05, power: 4, leftColor: Color3.White(), rightColor: Color3.Black() });
      }
    }
    cloudReady(mat);
    return mat;
  }

  /** A piece's look now: `wet` 1 glossy .. 0 dry (gloss goes first), `alpha` its colour's share. */
  private paint(p: Piece, s: Splat, wet: number, alpha: number): void {
    const mat = p.mat;
    const d = s.data;
    // (Charring on fire takes its gloss: burnt oil is matte.)
    const gloss = d.gloss * wet * (1 - (s.burn?.char ?? 0));
    // A tight, modest highlight: a flat wet patch catches the sun all over at once (its normals all alike), so the
    // shine is mostly the normal map's rim and the sky it reflects, not a white sheet.
    mat.specularColor.set(gloss * 0.3, gloss * 0.3, gloss * 0.3);
    mat.specularPower = 32 + 224 * wet;
    // Blood darkens as it dries (and goo a little); oil stays as it is. On fire it chars darker still.
    const char = s.burn?.char ?? 0;
    const dark = (1 - d.darken * (1 - wet)) * (1 - 0.55 * char);
    const base = d.color ? Color3.White() : s.color;
    mat.diffuseColor.set(base.r * dark, base.g * dark, base.b * dark);
    mat.emissiveColor.set(s.color.r * d.glow * dark, s.color.g * d.glow * dark, s.color.b * d.glow * dark);
    if (s.burn) this.glowOver(p, s.burn, alpha);
    const f = mat.reflectionFresnelParameters;
    if (f) {
      const r = d.reflect * wet * (1 - (s.burn?.char ?? 0));
      f.leftColor.set(r, r, r);
      f.rightColor.set(r * 0.25, r * 0.25, r * 0.25);
    }
    // Its fade is the mesh's (a material's alpha marks every mesh in the scene dirty each time it changes).
    p.mesh.visibility = alpha;
  }

  /** A glow's material: unlit, added over what is under it, in the shape's own alpha (its colour texture's). */
  private glowMaterial(shapeTex: Texture, bias: { factor: number; units: number }, embers: boolean): StandardMaterial {
    const m = new StandardMaterial('splatGlow', this.scene);
    if (embers) this.emberPlugins.set(m, new EmberPlugin(m));
    m.disableLighting = true;
    m.emissiveColor = Color3.Black();
    m.ambientColor = Color3.Black();
    m.diffuseColor = Color3.Black();
    m.specularColor = Color3.Black();
    m.opacityTexture = shapeTex;
    m.alphaMode = Constants.ALPHA_ADD;
    m.transparencyMode = 2;
    m.backFaceCulling = true;
    m.disableDepthWrite = true;
    // (One step over the splat it glows on.)
    m.zOffset = bias.factor - 1;
    m.zOffsetUnits = bias.units - 2;
    // (Fog added to an additive glow would brighten it.)
    m.fogEnabled = false;
    cloudReady(m);
    return m;
  }

  private readonly emberPlugins = new WeakMap<StandardMaterial, EmberPlugin>();

  /** A burning piece's glow over it: an additive copy (its triangles shared), the glow's mask and colour. */
  private glowOver(p: Piece, b: SplatBurn, alpha: number): void {
    if (!b.mask) return;
    let g = p.glow;
    if (!g) {
      g = p.mesh.clone(`${p.mesh.name}_glow`, null, true, false) as Mesh;
      g.isPickable = false;
      g.receiveShadows = false;
      g.metadata = { splat: true, castsNoShadow: true, effect: true };
      g.alphaIndex = 1;
      const m = freshMaterials(() => this.glowMaterial(p.mat.diffuseTexture as Texture, { factor: p.mat.zOffset, units: p.mat.zOffsetUnits }, !!b.embers));
      this.once(m, p.mat.stencil.enabled);
      g.material = m;
      g.freezeWorldMatrix();
      p.glow = g;
    }
    const m = g.material as StandardMaterial;
    if (m.emissiveTexture !== b.mask) m.emissiveTexture = b.mask;
    const plugin = this.emberPlugins.get(m);
    if (plugin) plugin.embers = b.embers ?? null;
    // (A material's emissive colour is added to its texture's, not multiplied: black, the mask carries it all.)
    b.mask.level = b.glow;
    g.visibility = alpha;
  }

  private unglow(p: Piece): void {
    if (!p.glow) return;
    this.freed(p.glow.material as StandardMaterial);
    p.glow.material?.dispose();
    p.glow.dispose();
    p.glow = null;
  }

  /** A piece spread to `k` of its size (its texture coordinates scaled about its middle; at 1, as built). */
  private spread(p: Piece, k: number): void {
    const s = 0.3 + 0.7 * k;
    if (s >= 0.999) {
      this.putUvs(p.mesh, p.uv);
      p.scratch = null;
      return;
    }
    const out = (p.scratch ??= new Float32Array(p.uv.length));
    for (let i = 0; i < p.uv.length; i++) out[i] = 0.5 + (p.uv[i]! - 0.5) / s;
    this.putUvs(p.mesh, out);
  }

  /**
   * New texture coordinates, as many as before, into the buffer alone. `updateVerticesData` would also mark every mesh that
   * shares it as one with other attributes: its shader settings gone through and its vertex array made again, in every picture of
   * its spreading, for a shader that can't differ.
   */
  private putUvs(mesh: Mesh, uv: Float32Array): void {
    const b = this.uvOnly ? mesh.getVertexBuffer(VertexBuffer.UVKind) : null;
    if (b) b.update(uv);
    else mesh.updateVerticesData(VertexBuffer.UVKind, uv);
  }
}
