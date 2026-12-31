import type { Scene } from '@babylonjs/core/scene';
import { EyesMoved, nearestDist } from '../game/viewSeats.ts';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { envModelFile, envTilts, getEnvSpecies, groundNormal, terrainHeightAt, type EnvSpeciesData, type PropEntity, type TerrainData } from '@tiletrigger/shared';
import { EnvMaterials, ENV_TIERS, type EnvTier } from './envMaterials.ts';
import { loadEnvModel, partMesh, type EnvModel } from './envModels.ts';
import { lookSets, speciesOfFile } from './envLooks.ts';
import { dressFarCard, farTreesOn, useFarViews } from './farTrees.ts';
import { ENV_LOOK_KIND } from './envMaterials.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { isLight, lightLimit, squaresOf } from '../lightSquares.ts';
import { copiesChanged, tellThinCopies, WIND_PAD } from '../game/sideCopies.ts';
import { spanOf, squareIn, type Span } from '../squares.ts';
import { SHADOWS_END, SMALL_ENV_CATEGORIES, borderShadowSets, bySquare, envShadowSector, envShadowSets } from '../game/shadowCasters.ts';

/**
 * The environment renderer (docs/PROCEDURAL_ENVIRONMENT_AUDIT.md §9.3), behind `?env=1` until Phase 4: every placed
 * `env.*` species drawn as thin instances, batched by (species variant, level of detail, material, sector), so
 * each batch is culled on its own and there is never a map-wide batch. Sectors grow with the level (64 m for the
 * nearest, twice as wide a level: `sectorSize`): far copies are small on screen and few to a square, so a fine grid
 * made a draw (and a shadow and light-shaft draw) for every one or two of them (St. Jasper's 139 trees were 133 batches). Each copy picks its level of detail from its
 * distance to the camera (hysteresis ±10 %) whenever the camera has moved a metre; a batch's buffer is rebuilt only
 * when a copy joins or leaves it. Babylon's mesh LOD is not used (it doesn't see thin instances).
 *
 * Shared looks (Phase 5, environment/envLooks.ts): a species' looks of one shape at a level (summer and autumn, green
 * and dry: the same model painted differently) are one batch per square, each copy wearing its own look's colours, so a
 * mixed wood costs draws by species, not by look. Looks of another shape and the stand-ins keep their own batches.
 *
 * Shadows (`shadowSets`, the game's view with `?perfoff=smallcasters` not set: game/shadowCasters.ts): the drawn batches
 * cast nothing; each species variant casts through static shadow-only batches made once per square (its full detail for
 * the near cascades, its lightest casting level for the far one), which never change as the camera walks, so the static
 * shadow cache keeps them. Without it the drawn batches cast as they draw.
 * `shadowSets: 'first'` (a map's forest border on High): each copy behind the front row casts from its lightest casting
 * level, and all of them into the first view's map only, which has the cache; split screen's further views, which have none and draw every caster every frame,
 * take the drawn batches as before (shadowCasters.ts byView).
 *
 * One wood (`addSource`, `?perfoff=onewood`; docs/perf/2026-12-28-stj-frames): the forest round the map and the land past it
 * (envScatter.ts) bring their trees here, instead of an EnvironmentVisuals each, so an oak in the grounds, one in the border
 * and one beyond are one draw a level. Each source keeps its own rules for shadows (EnvSourceRules).
 *
 * Gameplay rule: no graphics tier removes a `cover` or `blocking` species. They are never culled by distance (the
 * farthest level is a two-card stand-in, then fog); tiers only move where levels change. Ground cover (grass) is
 * grown by foliage.ts from the terrain's painted plants, thinned there.
 */

/** Side of the squares the nearest copies are batched by (m); the border's and backdrop's scatters use bigger ones (fewer batches). */
const SECTOR = 64;
/** Each level's squares are this many times as wide as the level before's, up to MAX_GROWTH times the nearest's. */
const GROWTH = 2;
const MAX_GROWTH = 8;

/**
 * Side of the squares a level's copies are batched by: the nearest level's `sector`, doubling a level, at most 8 times.
 * `wide` (Low): the widest from the third level on, which is seen across the map as well and is light there.
 */
export function sectorSize(sector: number, level: number, wide = false): number {
  return sector * (wide && level >= 2 ? MAX_GROWTH : Math.min(MAX_GROWTH, GROWTH ** Math.max(0, level)));
}
/** A copy changes level only once it is this share past the boundary (no flicker at the edge). */
const HYSTERESIS = 0.1;

/** How a source's copies cast, and which level they are drawn at. */
export interface EnvSourceRules {
  shadowSets?: boolean | 'first';
  /** False: no copy casts a shadow at any level (the backdrop's rocks). */
  shadows?: boolean;
  /** The shadow sets' squares are this wide at least (m; 0: as shadowCasters.ts has them). */
  shadowSquare?: number;
  /** Always the farthest level (the far forest's stand-ins). */
  farOnly?: boolean;
  /** Side of the squares its nearest copies are batched by (m); where sources share a batch the widest of theirs. */
  sector?: number;
}

/** Who brought copies here: the map's own placements (OWN), its border's forest, the land past it. */
interface Source {
  rules: EnvSourceRules;
  copies: Copy[];
  visible: boolean;
  /** Counts its placements: a load that ends after a newer one began brings nothing. */
  build: number;
  /** Its static shadow-only batches (with `shadowSets`): made once its models are in. */
  shadowMeshes: Mesh[];
}
const OWN = 'map';

interface Copy {
  source: Source;
  file: string;
  matrix: Float32Array;
  x: number;
  y: number;
  z: number;
  level: number;
  group: Group;
  /** A border tree of the front row, whose crown hangs over the map's edge (shadowCasters.ts borderShadowSets). */
  front: boolean;
}

/** Looks of one species sharing a batch at one level (envLooks.ts): their files, the first the base. */
interface LookSet {
  key: string;
  files: string[];
  groups: Group[];
}

/** The copies of one species variant. */
interface Group {
  file: string;
  copies: Copy[];
  /** Per level: the looks it shares that level's batches with (null: its own), and its look's place in them. */
  shared: ({ set: LookSet; look: number } | null)[];
  /** Its copies cast as they are drawn; those that don't are another group. */
  casts: boolean;
  /** Side of the squares its nearest level is batched by (m). */
  sector: number;
}

/** The meshes (one per part) drawing one species variant's copies at one level in one square of that level's size. */
interface Batch {
  level: number;
  /** Every copy of the variant in the square, at whatever level (those at this level are drawn). */
  copies: Copy[];
  meshes: Mesh[];
  buffer: Float32Array;
  /** Shared looks: each drawn copy's look (the `envLook` instance value). */
  looks: Float32Array | null;
  /** Shared looks: the look of each copy's group. */
  set: LookSet | null;
  dirty: boolean;
}

export interface EnvStats {
  batches: number;
  drawnBatches: number;
  copies: number;
  /** Copies drawn at each level (nearest first; the last is the stand-in where there is one). */
  perLevel: number[];
  /** Copies by their species' lightest level (a forced level stops there: grass has one level, shrubs three). */
  lastLevel: number[];
  triangles: number;
  /** Static shadow-only batch meshes (`shadowSets`). */
  shadowBatches: number;
}

export class EnvironmentVisuals {
  readonly materials: EnvMaterials;
  private models = new Map<string, Promise<EnvModel | null>>();
  private loaded = new Map<string, EnvModel>();
  private templates = new Map<string, Mesh[][]>();
  /** Shared looks' templates by `<set key>` (one level's parts, the other looks' colours on them). */
  private lookTemplates = new Map<string, Mesh[]>();
  private groups: Group[] = [];
  /** Batches by `<file>|<level>|<square>`, made on first use. */
  private batches = new Map<string, Batch>();
  /** Set by dispose: a model load that finishes afterwards builds nothing (its templates and materials would leak). */
  private disposed = false;
  private lastX = Infinity;
  private lastZ = Infinity;
  private lastY = Infinity;
  private forced: number | null = null;
  private tier: EnvTier;
  /** The ground the placements cover, for their squares (null: the world's grid, `?perfoff=middlesquares`). */
  private span: Span | null = null;
  /**
   * Low: every level lies in squares about the map's middle, wide from the third on: its draws cost more than the triangles
   * beyond the picture's edge. Elsewhere only the farthest level's do (flat stand-ins, a few triangles a tree); the
   * others keep the world's grid, whose smaller pieces fall out of view. (Set as the placements are: a batch keeps its square.)
   */
  private wide = false;
  /** The most triangles a kind's copies have at a level to be drawn whole there, not by squares (lightSquares.ts). */
  private light = 0;
  private readonly sources = new Map<string, Source>();
  private readonly own: EnvSourceRules;

  constructor(
    private readonly scene: Scene,
    quality: string,
    options: EnvSourceRules = {},
  ) {
    this.tier = ENV_TIERS[quality] ?? ENV_TIERS.medium!;
    this.light = lightLimit(quality);
    this.materials = new EnvMaterials(scene, this.tier);
    this.own = options;
  }

  /** Show or hide every copy, or one source's (the bench's border-off comparison). */
  setVisible(on: boolean, id?: string): void {
    for (const [k, src] of this.sources) {
      if (id !== undefined && id !== k) continue;
      src.visible = on;
      for (const m of src.shadowMeshes) m.isVisible = on;
    }
    this.lastX = Infinity;
  }

  /** Whether a placement is drawn here (an env species), not as a prop node. */
  static draws(e: PropEntity): boolean {
    return !!getEnvSpecies(e.model);
  }

  /** (Re)build for these placements (`front`: the ids of a border's front row, for the shadow sets). Resolves when every model is in and drawn. */
  setPlacements(entities: readonly PropEntity[], terrain: TerrainData | null, front: ReadonlySet<string> | null = null): Promise<void> {
    return this.addSource(OWN, this.own, entities, terrain, front);
  }

  /** Another source's trees, drawn with everybody's (the same `id` again: instead of those it had). */
  async addSource(id: string, rules: EnvSourceRules, entities: readonly PropEntity[], terrain: TerrainData | null, front: ReadonlySet<string> | null = null): Promise<void> {
    let src = this.sources.get(id);
    if (!src) this.sources.set(id, (src = { rules, copies: [], visible: true, build: 0, shadowMeshes: [] }));
    src.rules = rules;
    const build = ++src.build;
    this.clearSource(src);
    const copies: Copy[] = [];
    for (const e of entities) {
      const species = getEnvSpecies(e.model);
      if (!species) continue;
      copies.push({ source: src, file: envModelFile(e.model, e.variant)!, matrix: placementMatrix(e, species, terrain), x: e.position[0], y: e.position[1], z: e.position[2], level: -1, group: null!, front: !!front?.has(e.id) });
    }
    await Promise.all([...new Set(copies.map((c) => c.file))].map((f) => this.model(f)));
    if (this.disposed || build !== src.build || this.sources.get(id) !== src) return;
    src.copies = copies.filter((c) => this.loaded.has(c.file));
    this.regroup();
    if (rules.shadowSets && rules.shadows !== false) this.buildShadowSets(src);
  }

  /** A source's trees go. */
  dropSource(id: string): void {
    const src = this.sources.get(id);
    if (!src || this.disposed) return;
    this.sources.delete(id);
    this.clearSource(src);
  }

  /** What a source had, taken down. */
  private clearSource(src: Source): void {
    for (const m of src.shadowMeshes.splice(0)) m.dispose();
    if (!src.copies.length) return;
    src.copies = [];
    this.regroup();
  }

  /** Every source's copies by species variant anew; their batches are made by the next update, before the next picture. */
  private regroup(): void {
    this.clearBatches();
    const groups = new Map<string, Group>();
    const all: Copy[] = [];
    for (const src of this.sources.values()) {
      const casts = src.rules.shadows !== false && !src.rules.shadowSets && !src.rules.farOnly;
      for (const c of src.copies) {
        const key = `${casts}|${c.file}`;
        let g = groups.get(key);
        if (!g) groups.set(key, (g = { file: c.file, copies: [], shared: [], casts, sector: 0 }));
        g.sector = Math.max(g.sector, src.rules.sector ?? SECTOR);
        g.copies.push(c);
        c.group = g;
        c.level = -1;
        all.push(c);
      }
    }
    this.groups = [...groups.values()];
    this.shareLooks();
    this.span = perfOn('middlesquares') ? spanOf(all) : null;
    this.wide = this.span !== null && this.tier === ENV_TIERS.low;
    this.lastX = this.lastY = this.lastZ = Infinity;
  }

  /**
   * A source's static shadow-only batches (game/shadowCasters.ts): per species variant, shadow set (level and cascades)
   * and square, one mesh per part holding every copy in the square. Drawn by no camera (layer mask 0); they never change,
   * so the static shadow cache keeps them from the start (`staticCaster`).
   */
  private buildShadowSets(src: Source): void {
    const { rules } = src;
    const span = perfOn('middlesquares') ? spanOf(src.copies) : null;
    const byGroup = new Map<Group, Copy[]>();
    for (const c of src.copies) {
      const list = byGroup.get(c.group);
      if (list) list.push(c);
      else byGroup.set(c.group, [c]);
    }
    // A shadow has no colour: looks sharing a level cast as one batch (the base look's shape is every look's).
    const done = new Set<string>();
    for (const g of byGroup.keys()) {
      const m = this.loaded.get(g.file)!;
      const small = SMALL_ENV_CATEGORIES.has(getEnvSpecies(`env.${speciesOfFile(g.file)}`)?.category ?? '');
      const sets: ReturnType<typeof borderShadowSets> = rules.shadowSets === 'first' ? borderShadowSets(m.levels, small) : envShadowSets(m.levels, small);
      for (const set of sets) {
        const shared = g.shared[set.level]?.set;
        const file = shared?.files[0] ?? g.file;
        const key = `${file}|${set.level}|${set.mask}|${set.front}`;
        if (done.has(key)) continue;
        done.add(key);
        const every = shared ? shared.groups.flatMap((o) => byGroup.get(o) ?? []) : byGroup.get(g)!;
        const all = set.front === undefined ? every : every.filter((c) => c.front === set.front);
        const size = Math.max(rules.shadowSquare ?? 0, envShadowSector(set.mask));
        for (const [sq, copies] of bySquare(all, size, span)) {
          const buffer = new Float32Array(copies.length * 16);
          copies.forEach((c, i) => buffer.set(c.matrix, 16 * i));
          (this.templates.get(file)?.[set.level] ?? []).forEach((tpl, pi) => {
            const mesh = tpl.clone(`envshadow_${file.slice(4, -4)}_l${set.level}${set.front ? 'f' : ''}_p${pi}_${sq}`, null, true)!;
            mesh.makeGeometryUnique();
            mesh.thinInstanceSetBuffer('matrix', buffer, 16, true);
            mesh.freezeWorldMatrix();
            mesh.doNotSyncBoundingInfo = true;
            mesh.thinInstanceRefreshBoundingInfo(false);
            mesh.isPickable = false;
            mesh.layerMask = 0;
            mesh.isVisible = src.visible;
            mesh.setEnabled(true);
            mesh.metadata = { envShadow: true, shadowLayers: set.mask, staticCaster: true, ...(rules.shadowSets === 'first' ? { shadowView: 'first' } : {}) };
            src.shadowMeshes.push(mesh);
          });
        }
      }
    }
  }

  /**
   * Sort the placed looks of each species into sets sharing a batch, level by level (envLooks.ts), and make each
   * set's templates: the base look's parts with the others' colours on them. A look alone keeps its own batches.
   */
  private shareLooks(): void {
    // Not on WebGPU: a mesh with two looks needs a ninth vertex buffer, and browsers there have eight (Chrome never offers
    // more, whatever the graphics card). It would throw away every frame with such a plant in it.
    if ((this.scene.getEngine() as { isWebGPU?: boolean }).isWebGPU) {
      for (const g of this.groups) g.shared = [];
      return;
    }
    const bySpecies = new Map<string, Group[]>();
    for (const g of this.groups) {
      const k = `${g.casts}|${speciesOfFile(g.file)}`;
      const list = bySpecies.get(k);
      if (list) list.push(g);
      else bySpecies.set(k, [g]);
    }
    for (const groups of bySpecies.values()) {
      for (const g of groups) g.shared = [];
      if (groups.length < 2) continue;
      const levels = Math.max(...groups.map((g) => this.loaded.get(g.file)!.levels.length));
      for (let level = 0; level < levels; level++) {
        const sets = lookSets(
          groups.map((g) => g.file),
          (f) => this.loaded.get(f)!.levels[level],
        );
        for (const files of sets) {
          if (files.length < 2) continue;
          const key = `looks:${files.join('+')}:${level}`;
          const set: LookSet = { key, files, groups: files.map((f) => groups.find((g) => g.file === f)!) };
          set.groups.forEach((g, look) => (g.shared[level] = { set, look }));
          if (!this.lookTemplates.has(key)) {
            const base = this.loaded.get(files[0]!)!.levels[level]!;
            this.lookTemplates.set(
              key,
              base.parts.map((part, pi) =>
                partMesh(this.scene, `env_tpl_${key}_${pi}`, part, this.materials, files.slice(1).map((f) => this.loaded.get(f)!.levels[level]!.parts[pi]!)),
              ),
            );
          }
        }
      }
    }
  }

  private model(file: string): Promise<EnvModel | null> {
    let p = this.models.get(file);
    if (!p) {
      p = loadEnvModel(this.scene, file).then(
        (read) => {
          const far = farTreesOn(this.scene, this.tier === ENV_TIERS.low);
          const m = far ? useFarViews(this.scene, file, read, far) : read;
          // Not the build counter: setPlacements moves it too, and a newer build waits on this same load.
          if (this.disposed) {
            m.dispose();
            return null;
          }
          this.loaded.set(file, m);
          // One hidden template per level and part, cloned per batch.
          this.templates.set(
            file,
            m.levels.map((l, li) => l.parts.map((part, pi) => dressFarCard(partMesh(this.scene, `env_tpl_${file}_${li}_${pi}`, part, this.materials)))),
          );
          return m;
        },
        (e: unknown) => {
          console.warn(`environment: ${file} failed to load`, e);
          return null;
        },
      );
      this.models.set(file, p);
    }
    return p;
  }

  /** Every level from `level` on (envlab: see one level everywhere); null for distance as usual. */
  forceLevel(level: number | null): void {
    this.forced = level;
    this.lastX = Infinity;
  }

  setTier(quality: string): void {
    this.tier = ENV_TIERS[quality] ?? this.tier;
    this.materials.setWind(this.tier.wind);
    this.lastX = Infinity;
  }

  get currentTier(): EnvTier {
    return this.tier;
  }

  /** Pick each copy's level from the camera. Cheap when the camera hasn't moved a metre. */
  private readonly eyesMoved = new EyesMoved();

  /** How far models keep their detail, times the tier's (split screen's view budget: viewBudget.ts propReach). */
  private reach = 1;

  /** Split screen's view budget: every model's level distances times `r`, worked out afresh on the next update. */
  setReach(r: number): void {
    if (r === this.reach) return;
    this.reach = r;
    this.lastX = Infinity;
  }

  update(camera: Vector3, eyes?: readonly Vector3[]): void {
    // Split screen (`eyes`: every seat's camera): a copy's level is by the nearest of them.
    const many = eyes && eyes.length > 1 ? eyes : null;
    if (many) {
      if (!this.eyesMoved.moved(many) && this.lastX !== Infinity) return;
      this.eyesMoved.take(many);
      this.lastX = Number.NaN;
    } else {
      if ((camera.x - this.lastX) ** 2 + (camera.y - this.lastY) ** 2 + (camera.z - this.lastZ) ** 2 < 1) return;
      this.lastX = camera.x;
      this.lastY = camera.y;
      this.lastZ = camera.z;
    }
    for (const g of this.groups) {
      const m = this.loaded.get(g.file)!;
      const n = m.levels.length;
      for (const c of g.copies) {
        let level: number;
        if (!c.source.visible) level = -1;
        else if (c.source.rules.farOnly) level = n - 1;
        else if (this.forced !== null) level = Math.min(n - 1, this.forced);
        else {
          // (The view budget is for the map's own: those outside keep their detail as far as ever.)
          const scale = c.source.rules === this.own ? this.tier.lodScale * this.reach : this.tier.lodScale;
          const d = (many ? nearestDist(many, c.x, c.y, c.z) : Math.hypot(c.x - camera.x, c.y - camera.y, c.z - camera.z)) / scale;
          level = 0;
          for (let i = 1; i < n; i++) if (d >= m.levels[i]!.distance) level = i;
          // Hysteresis: stay at the old level until clearly past the boundary between them.
          if (c.level >= 0 && level !== c.level) {
            const edge = m.levels[Math.max(level, c.level)]!.distance;
            if (Math.abs(d - edge) < edge * HYSTERESIS) level = c.level;
          }
        }
        if (level === c.level) continue;
        if (c.level >= 0) this.dirty(this.batch(g, c.level, c));
        if (level >= 0) this.dirty(this.batch(g, level, c));
        c.level = level;
      }
    }
    for (const b of this.changed.splice(0)) {
      b.dirty = false;
      let count = 0;
      for (const c of b.copies) {
        if (c.level !== b.level) continue;
        if (b.looks) b.looks[count] = c.group.shared[b.level]?.look ?? 0;
        b.buffer.set(c.matrix, 16 * count++);
      }
      for (const mesh of b.meshes) {
        mesh.setEnabled(count > 0);
        copiesChanged(mesh);
        if (!count) continue;
        mesh.thinInstanceCount = count;
        mesh.thinInstanceBufferUpdated('matrix');
        if (b.looks) mesh.thinInstanceBufferUpdated(ENV_LOOK_KIND);
        // Bounds over the copies drawn, so the batch is culled on its own.
        mesh.thinInstanceRefreshBoundingInfo(false);
      }
    }
  }

  /**
   * Whether a kind is one draw at a level wherever it stands (lightSquares.ts): there is little of it on the whole map, or
   * (one wood) little of it is at that level at once from anywhere. Asked once for each. (Only what is drawn now is written
   * to the graphics card again when a copy changes its level.)
   */
  private whole(kind: string, g: Group, set: LookSet | null, level: number, size: number, span: Span | null): boolean {
    let yes = this.wholes.get(kind);
    if (yes !== undefined) return yes;
    const model = this.loaded.get(g.file);
    const each = model?.triangles[level] ?? Infinity;
    const copies = copiesIn(g, set);
    const squares = squaresOf(copies, (o) => squareIn(o.x, o.z, size, span));
    yes = isLight(each * copies.length, copies.length, squares, this.light) || (this.light > 0 && squares > 1 && perfOn('onewood') && each * mostAtOnce(copies, model?.levels ?? [], level, this.tier.lodScale) <= AT_ONCE * this.light);
    this.wholes.set(kind, yes);
    return yes;
  }
  private readonly wholes = new Map<string, boolean>();

  /** Batches a copy joined or left this update. */
  private readonly changed: Batch[] = [];

  private dirty(b: Batch): void {
    if (b.dirty) return;
    b.dirty = true;
    this.changed.push(b);
  }

  /**
   * The batch drawing copy `c` of group `g` at `level` (made on first use: one clone of each part's template): the
   * group's own, or its shared looks' (every look of the set in the square).
   */
  private batch(g: Group, level: number, c: Copy): Batch {
    // (A plant with one light level at every distance, a flower or a tuft, is batched by the wide squares from the start.)
    const set = g.shared[level]?.set ?? null;
    const sectors = set ? Math.max(...set.groups.map((o) => o.sector)) : g.sector;
    const size = sectorSize(sectors, this.loaded.get(g.file)?.levels.length === 1 ? 2 : level, this.wide);
    const span = this.wide || size === sectors * MAX_GROWTH ? this.span : null;
    // A kind there is little of is one batch, wherever it stands, unless it casts as it is drawn: a shadow map leaves out
    // what lies outside its own square.
    const model = this.loaded.get(g.file);
    const far = level >= Math.max(2, (model?.levels.length ?? 0) - 1);
    // Crossed cards used from the shadows' end on take no shade: straight ahead they get none, and toward the picture's sides,
    // where the shadows still reach, the tree's own full shape (the static sets hold it at any distance) lay on them in stripes.
    const shape = model?.levels[level];
    const card = !!shape?.crossed && shape.distance * this.tier.lodScale >= SHADOWS_END;
    const casts = !far && g.casts && this.tier !== ENV_TIERS.low;
    const kind = `${g.casts}|${set ? set.key : g.file}|${level}`;
    const whole = !casts && this.whole(kind, g, set, level, size, span);
    const sector = whole ? 'whole' : squareIn(c.x, c.z, size, span);
    const key = `${kind}|${sector}`;
    let b = this.batches.get(key);
    if (b) return b;
    const copies = copiesIn(g, set).filter((o) => whole || squareIn(o.x, o.z, size, span) === sector);
    // Those with static sets for the first view's map alone cast into the further views' as they are drawn.
    const further = copies.some((o) => o.source.rules.shadowSets === 'first' && o.source.rules.shadows !== false);
    const buffer = new Float32Array(copies.length * 16);
    const looks = set ? new Float32Array(copies.length) : null;
    const species = g.file.slice(4, -4);
    const templates = set ? this.lookTemplates.get(set.key) : this.templates.get(g.file)?.[level];
    const meshes = (templates ?? []).map((tpl, pi) => {
      // Instance buffers live on the geometry: each batch has its own copy.
      // A shared batch names its looks after the base's file: env_broadleaf.oak.summer+autumn_l0_… (the lab and the e2e
      // `environment` flow count the looks drawn from the names).
      const mesh = tpl.clone(`env_${species}${set ? set.files.slice(1).map((f) => `+${f.slice(f.lastIndexOf('.', f.length - 5) + 1, -4)}`).join('') : ''}_l${level}_p${pi}_${sector}`, null, true)!;
      mesh.makeGeometryUnique();
      mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
      tellThinCopies(mesh, buffer, WIND_PAD);
      if (looks) mesh.thinInstanceSetBuffer(ENV_LOOK_KIND, looks, 1, false);
      mesh.freezeWorldMatrix();
      mesh.doNotSyncBoundingInfo = true;
      mesh.isPickable = false;
      // Light levels and the stand-in cast no shadow (a far shadow is a smudge; near levels cast). With the static
      // shadow sets none of the drawn batches casts: the sets do.
      // (Set outright: the template's own metadata says it casts nothing, and a clone takes it.)
      mesh.metadata = card ? { castsNoShadow: true, takesNoShadow: true } : far || (!g.casts && !further) ? { castsNoShadow: true } : further ? { shadowView: 'further' } : null;
      return mesh;
    });
    b = { level, copies, meshes, buffer, looks, set, dirty: false };
    this.batches.set(key, b);
    return b;
  }

  /** Counts for diagnostics (F3, client-perf.mjs groups meshes named env_*); `id`: one source's, with every batch one of its copies is in. */
  stats(id?: string): EnvStats {
    const perLevel: number[] = [];
    const lastLevel: number[] = [];
    const of = id === undefined ? null : this.sources.get(id);
    let copies = 0;
    let triangles = 0;
    for (const g of this.groups) {
      const m = this.loaded.get(g.file)!;
      const last = m.levels.length - 1;
      for (const c of g.copies) {
        if (of !== null && c.source !== of) continue;
        copies++;
        lastLevel[last] = (lastLevel[last] ?? 0) + 1;
        if (c.level < 0) continue;
        perLevel[c.level] = (perLevel[c.level] ?? 0) + 1;
        triangles += m.triangles[c.level] ?? 0;
      }
    }
    let batches = 0;
    let drawn = 0;
    for (const b of this.batches.values()) {
      if (of !== null && !b.copies.some((c) => c.source === of)) continue;
      batches += b.meshes.length;
      drawn += b.meshes.filter((x) => x.isEnabled() && x.isVisible).length;
    }
    const shadowBatches = of === null ? [...this.sources.values()].reduce((n, x) => n + x.shadowMeshes.length, 0) : (of?.shadowMeshes.length ?? 0);
    return { batches, drawnBatches: drawn, copies, perLevel: [...perLevel].map((v) => v ?? 0), lastLevel: [...lastLevel].map((v) => v ?? 0), triangles, shadowBatches };
  }

  private clearBatches(): void {
    for (const b of this.batches.values()) for (const m of b.meshes) m.dispose();
    this.batches.clear();
    this.wholes.clear();
    this.changed.length = 0;
    this.groups = [];
  }

  dispose(): void {
    for (const src of this.sources.values()) for (const m of src.shadowMeshes.splice(0)) m.dispose();
    this.sources.clear();
    this.disposed = true;
    this.clearBatches();
    for (const list of this.templates.values()) for (const l of list) for (const m of l) m.dispose();
    this.templates.clear();
    for (const list of this.lookTemplates.values()) for (const m of list) m.dispose();
    this.lookTemplates.clear();
    this.materials.dispose();
    for (const m of this.loaded.values()) m.dispose();
    this.loaded.clear();
  }
}

/** The copies a batch of group `g` may hold: its own, or those of every look it shares the level with. */
const copiesIn = (g: Group, set: LookSet | null): Copy[] => (set ? set.groups.flatMap((o) => o.copies) : g.copies);

/** Of a kind whose copies at a level lie all round you, most of a wide square's are drawn whichever way you look: whole it may have this many times a light kind's triangles. */
const AT_ONCE = 2;
/** From how many of the copies the most at one level at once is counted. */
const ASKED_FROM = 64;

/** About the most copies at `level` at once: as many as lie at that level's distances from one of them (asked of ASKED_FROM of them); at the farthest level all. */
export function mostAtOnce(copies: readonly { x: number; z: number }[], levels: readonly { distance: number }[], level: number, scale: number): number {
  if (!levels[level + 1]) return copies.length;
  const near = (levels[level]!.distance * (1 - HYSTERESIS) * scale) ** 2;
  const far = (levels[level + 1]!.distance * (1 + HYSTERESIS) * scale) ** 2;
  const step = Math.max(1, Math.floor(copies.length / ASKED_FROM));
  let most = 0;
  for (let i = 0; i < copies.length; i += step) {
    let n = 0;
    for (const c of copies) {
      const d = (c.x - copies[i]!.x) ** 2 + (c.z - copies[i]!.z) ** 2;
      if (d >= near && d <= far) n++;
    }
    if (n > most) most = n;
  }
  return most;
}

const UP = new Vector3(0, 1, 0);

/**
 * A placement's matrix: scale, yaw (like a mesh's rotation.y: local +Z goes to (sin, cos), the same turn as its
 * collision shapes), position. Plants lean with the ground (drawn only); anything that collides stands upright as
 * its collision does.
 */
export function placementMatrix(e: PropEntity, species: EnvSpeciesData, terrain: TerrainData | null): Float32Array {
  const yaw = Quaternion.RotationAxis(UP, e.yaw);
  let rot = yaw;
  if (terrain && envTilts(e.model)) {
    const ground = terrainHeightAt(terrain, e.position[0], e.position[2]);
    if (ground !== null && Math.abs(e.position[1] - ground) < 0.6) {
      const n = groundNormal(terrain, e.position[0], e.position[2], Math.max(0.4, species.variants[0]!.size[0] * e.scale * 0.5));
      if (n && n.y < 0.9995) {
        const lean = new Quaternion();
        Quaternion.FromUnitVectorsToRef(UP, new Vector3(n.x, n.y, n.z), lean);
        rot = lean.multiply(yaw);
      }
    }
  }
  const m = Matrix.Compose(new Vector3(e.scale, e.scale, e.scale), rot, new Vector3(e.position[0], e.position[1], e.position[2]));
  return Float32Array.from(m.asArray());
}
