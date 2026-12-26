import type { Scene } from '@babylonjs/core/scene';
import { EyesMoved, nearestDist } from '../game/viewSeats.ts';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { envModelFile, envTilts, getEnvSpecies, groundNormal, terrainHeightAt, type EnvSpeciesData, type PropEntity, type TerrainData } from '@tiletrigger/shared';
import { EnvMaterials, ENV_TIERS, type EnvTier } from './envMaterials.ts';
import { loadEnvModel, partMesh, type EnvModel } from './envModels.ts';
import { lookSets, speciesOfFile } from './envLooks.ts';
import { ENV_LOOK_KIND } from './envMaterials.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { LIGHT_SQUARES, isLight, lightLimit, squaresOf } from '../lightSquares.ts';
import { copiesChanged, tellThinCopies, WIND_PAD } from '../game/sideCopies.ts';
import { spanOf, squareIn, type Span } from '../squares.ts';
import { SMALL_ENV_CATEGORIES, borderShadowSets, bySquare, envShadowSector, envShadowSets } from '../game/shadowCasters.ts';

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
 * `shadowSets: 'every'`: the further views take the same static batches as the first; what stands behind the front row only into
 * their far cascade unless the sun is low (metadata `behindRow`, shadowCasters.ts rowCasts; docs/perf/2026-12-26-seat-border).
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

interface Copy {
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
  private build = 0;
  /** Set by dispose: a model load that finishes afterwards builds nothing (its templates and materials would leak). */
  private disposed = false;
  private lastX = Infinity;
  private lastZ = Infinity;
  private lastY = Infinity;
  private forced: number | null = null;
  private tier: EnvTier;
  private visible = true;
  private readonly sector: number;
  private readonly shadowSets: boolean | 'first' | 'every';
  /** False: no copy casts a shadow at any level (the backdrop's rocks). */
  private readonly shadows: boolean;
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
  /** The static shadow-only batches (with `shadowSets`): made once the placements' models are in. */
  private shadowMeshes: Mesh[] = [];

  constructor(
    private readonly scene: Scene,
    quality: string,
    options: { sector?: number; shadowSets?: boolean | 'first' | 'every'; shadows?: boolean } = {},
  ) {
    this.tier = ENV_TIERS[quality] ?? ENV_TIERS.medium!;
    this.light = lightLimit(quality);
    this.materials = new EnvMaterials(scene, this.tier);
    this.sector = options.sector ?? SECTOR;
    this.shadowSets = options.shadowSets ?? false;
    this.shadows = options.shadows ?? true;
  }

  /** Show or hide every copy (the bench's border-off comparison). */
  setVisible(on: boolean): void {
    this.visible = on;
    for (const b of this.batches.values()) for (const m of b.meshes) m.isVisible = on;
    for (const m of this.shadowMeshes) m.isVisible = on;
  }

  /** Whether a placement is drawn here (an env species), not as a prop node. */
  static draws(e: PropEntity): boolean {
    return !!getEnvSpecies(e.model);
  }

  /** (Re)build for these placements (`front`: the ids of a border's front row, for the shadow sets). Resolves when every model is in and drawn. */
  async setPlacements(entities: readonly PropEntity[], terrain: TerrainData | null, front: ReadonlySet<string> | null = null): Promise<void> {
    const build = ++this.build;
    this.clearBatches();
    const byFile = new Map<string, Group>();
    for (const e of entities) {
      const species = getEnvSpecies(e.model);
      if (!species) continue;
      const file = envModelFile(e.model, e.variant)!;
      const matrix = placementMatrix(e, species, terrain);
      let g = byFile.get(file);
      if (!g) byFile.set(file, (g = { file, copies: [], shared: [] }));
      g.copies.push({ matrix, x: e.position[0], y: e.position[1], z: e.position[2], level: -1, group: g, front: !!front?.has(e.id) });
    }
    await Promise.all([...byFile.keys()].map((f) => this.model(f)));
    if (build !== this.build) return;
    this.groups = [...byFile.values()].filter((g) => this.loaded.has(g.file));
    this.shareLooks();
    this.span = perfOn('middlesquares') ? spanOf(this.groups.flatMap((g) => g.copies)) : null;
    this.wide = this.span !== null && this.tier === ENV_TIERS.low;
    this.lastX = this.lastY = this.lastZ = Infinity;
    if (this.shadowSets && this.shadows) this.buildShadowSets();
  }

  /**
   * The static shadow-only batches (game/shadowCasters.ts): per species variant, shadow set (level and cascades) and
   * square, one mesh per part holding every copy in the square. Drawn by no camera (layer mask 0); they never change, so
   * the static shadow cache keeps them from the start (`staticCaster`).
   */
  private buildShadowSets(): void {
    // A shadow has no colour: looks sharing a level cast as one batch (the base look's shape is every look's).
    const done = new Set<string>();
    for (const g of this.groups) {
      const m = this.loaded.get(g.file)!;
      const species = g.file.slice(4, -4);
      const small = SMALL_ENV_CATEGORIES.has(getEnvSpecies(`env.${speciesOfFile(g.file)}`)?.category ?? '');
      const sets: ReturnType<typeof borderShadowSets> = this.shadowSets === 'first' || this.shadowSets === 'every' ? borderShadowSets(m.levels, small) : envShadowSets(m.levels, small);
      for (const set of sets) {
        const shared = g.shared[set.level];
        if (shared) {
          if (shared.set.files[0] !== g.file || done.has(`${shared.set.key}|${set.mask}|${set.front}`)) continue;
          done.add(`${shared.set.key}|${set.mask}|${set.front}`);
        }
        const every = shared ? shared.set.groups.flatMap((o) => o.copies) : g.copies;
        const all = set.front === undefined ? every : every.filter((c) => c.front === set.front);
        if (this.shadowSets !== 'every') this.castSet(g, species, set, all, this.shadowSets === 'first' ? 'first' : undefined);
        else if (set.front !== undefined) this.castSet(g, species, set, all);
        // The undergrowth: in a further view that of the front row alone.
        else {
          this.castSet(g, species, set, all, 'first');
          this.castSet(g, species, set, all.filter((c) => c.front), 'further');
        }
      }
    }
  }

  /** One set's static shadow batches, a mesh per part and square, for one view's map (`view`) or every view's. */
  private castSet(g: Group, species: string, set: { level: number; mask: number; front?: boolean }, all: readonly Copy[], view?: 'first' | 'further'): void {
    const size = envShadowSector(set.mask);
    for (const [sq, copies] of bySquare(all, size, this.span)) {
      const buffer = new Float32Array(copies.length * 16);
      copies.forEach((c, i) => buffer.set(c.matrix, 16 * i));
      (this.templates.get(g.file)?.[set.level] ?? []).forEach((tpl, pi) => {
        const mesh = tpl.clone(`envshadow_${species}_l${set.level}${set.front || view === 'further' ? 'f' : ''}_p${pi}_${sq}`, null, true)!;
        mesh.makeGeometryUnique();
        mesh.thinInstanceSetBuffer('matrix', buffer, 16, true);
        mesh.freezeWorldMatrix();
        mesh.doNotSyncBoundingInfo = true;
        mesh.thinInstanceRefreshBoundingInfo(false);
        mesh.isPickable = false;
        mesh.layerMask = 0;
        mesh.isVisible = this.visible;
        mesh.setEnabled(true);
        mesh.metadata = { envShadow: true, shadowLayers: set.mask, staticCaster: true, ...(view ? { shadowView: view } : {}), ...(this.shadowSets === 'every' && set.front === false ? { behindRow: true } : {}) };
        this.shadowMeshes.push(mesh);
      });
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
      const k = speciesOfFile(g.file);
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
        (m) => {
          // Not the build counter: setPlacements moves it too, and a newer build waits on this same load.
          if (this.disposed) {
            m.dispose();
            return null;
          }
          this.loaded.set(file, m);
          // One hidden template per level and part, cloned per batch.
          this.templates.set(
            file,
            m.levels.map((l, li) => l.parts.map((part, pi) => partMesh(this.scene, `env_tpl_${file}_${li}_${pi}`, part, this.materials))),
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
    const scale = this.tier.lodScale * this.reach;
    for (const g of this.groups) {
      const m = this.loaded.get(g.file)!;
      const n = m.levels.length;
      for (const c of g.copies) {
        let level: number;
        if (this.forced !== null) level = Math.min(n - 1, this.forced);
        else {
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
        this.dirty(this.batch(g, level, c));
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

  /** Whether a kind's copies lie in squares enough to be drawn whole at a level (lightSquares.ts), asked once for each. */
  private spread(kind: string, level: number, copies: readonly Copy[], size: number, span: Span | null): boolean {
    const key = `${kind}|${level}`;
    let yes = this.spreads.get(key);
    if (yes === undefined) this.spreads.set(key, (yes = squaresOf(copies, (o) => squareIn(o.x, o.z, size, span)) >= LIGHT_SQUARES));
    return yes;
  }
  private readonly spreads = new Map<string, boolean>();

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
    const size = sectorSize(this.sector, this.loaded.get(g.file)?.levels.length === 1 ? 2 : level, this.wide);
    const span = this.wide || size === this.sector * MAX_GROWTH ? this.span : null;
    const set = g.shared[level]?.set ?? null;
    // A kind there is little of is one batch, wherever it stands, unless it casts as it is drawn: a shadow map leaves out
    // what lies outside its own square.
    const model = this.loaded.get(g.file);
    const far = level >= Math.max(2, (model?.levels.length ?? 0) - 1);
    const casts = !far && this.shadowSets !== true && this.shadowSets !== 'every' && this.shadows && this.tier !== ENV_TIERS.low;
    const all = set ? set.groups.reduce((n, o) => n + o.copies.length, 0) : g.copies.length;
    const triangles = all * (model?.triangles[level] ?? Infinity);
    const whole = !casts && isLight(triangles, all, Infinity, this.light) && this.spread(set?.key ?? g.file, level, set ? set.groups.flatMap((o) => o.copies) : g.copies, size, span);
    const sector = whole ? 'whole' : squareIn(c.x, c.z, size, span);
    const key = `${set ? set.key : g.file}|${level}|${sector}`;
    let b = this.batches.get(key);
    if (b) return b;
    const copies = (set ? set.groups.flatMap((o) => o.copies) : g.copies).filter((o) => whole || squareIn(o.x, o.z, size, span) === sector);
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
      mesh.isVisible = this.visible;
      // Light levels and the stand-in cast no shadow (a far shadow is a smudge; near levels cast). With the static
      // shadow sets none of the drawn batches casts: the sets do.
      // (Set outright: the template's own metadata says it casts nothing, and a clone takes it.)
      mesh.metadata = far || this.shadowSets === true || this.shadowSets === 'every' || !this.shadows ? { castsNoShadow: true } : this.shadowSets === 'first' ? { shadowView: 'further' } : null;
      return mesh;
    });
    b = { level, copies, meshes, buffer, looks, set, dirty: false };
    this.batches.set(key, b);
    return b;
  }

  /** Counts for diagnostics (F3, client-perf.mjs groups meshes named env_*). */
  stats(): EnvStats {
    const perLevel: number[] = [];
    const lastLevel: number[] = [];
    let batches = 0;
    let drawn = 0;
    let copies = 0;
    let triangles = 0;
    for (const g of this.groups) {
      const m = this.loaded.get(g.file)!;
      copies += g.copies.length;
      const last = m.levels.length - 1;
      lastLevel[last] = (lastLevel[last] ?? 0) + g.copies.length;
      for (const c of g.copies) {
        if (c.level < 0) continue;
        perLevel[c.level] = (perLevel[c.level] ?? 0) + 1;
        triangles += m.triangles[c.level] ?? 0;
      }
    }
    for (const b of this.batches.values()) {
      batches += b.meshes.length;
      drawn += b.meshes.filter((x) => x.isEnabled() && x.isVisible).length;
    }
    return { batches, drawnBatches: drawn, copies, perLevel: [...perLevel].map((v) => v ?? 0), lastLevel: [...lastLevel].map((v) => v ?? 0), triangles, shadowBatches: this.shadowMeshes.length };
  }

  private clearBatches(): void {
    for (const b of this.batches.values()) for (const m of b.meshes) m.dispose();
    this.batches.clear();
    this.spreads.clear();
    for (const m of this.shadowMeshes) m.dispose();
    this.shadowMeshes = [];
    this.changed.length = 0;
    this.groups = [];
  }

  dispose(): void {
    this.disposed = true;
    this.build++;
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
