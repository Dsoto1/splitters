import { copiesChanged, tellThinCopies, WIND_PAD } from './game/sideCopies.ts';
import { isLight, lightLimit } from './lightSquares.ts';
import type { Scene } from '@babylonjs/core/scene';
import { EyesMoved, nearestFlat2 } from './game/viewSeats.ts';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { cellKind, groundCutAt, terrainCuts, boxBounds, type GroundCut, cellFoliage, envModelFile, getProp, onDrawnPath, pathDrawn, plantShare, terrainHeightAt, worldBoxBounds, type MapPath, type TerrainData, type TerrainMaterial, type WorldBox } from '@tiletrigger/shared';
import type { ModelLibrary } from './content/models.ts';
import { loadGraphicsQuality } from './game/graphicsSettings.ts';
import { envMaterialsFor, ENV_FADE_KIND, FADE, fadeKeep } from './environment/envMaterials.ts';
import { perfOn } from './game/perfSwitches.ts';
import { TUFTS, TUFTS_LOW, pastEdge, takenBefore, type TuftSizes } from './groundGrass.ts';
import { loadEnvModel, partMesh } from './environment/envModels.ts';

/** The generated grass clump, one in six the dry variant. */
const ENV_GRASS = ['env.grass.clump', 'env.grass.clump', 'env.grass.clump', 'env.grass.clump', 'env.grass.clump', 'env.grass.clump#1'] as const;
/**
 * Plants by the job they do: carpet grass, taller tufts, flowers, low plants, bushes, pebbles on bare ground and
 * eelgrass in shallow water. All are the generated environment species (tools/content/environment.mjs: `env.<id>`,
 * `#n` a variant), in every match and in MapMaker (the owner, 2026-11-05: our own grass replaces Kenney's; the Kenney
 * flowers, ferns, bushes and stones and the Meshy eelgrass the brush grew are retired from it).
 */
const KINDS = {
  grass: ENV_GRASS,
  tall: ENV_GRASS,
  flower: ['env.flower.meadow', 'env.flower.meadow#1', 'env.flower.meadow#2'],
  shrub: ['env.fern.bracken', 'env.fern.bracken', 'env.fern.bracken', 'env.fern.bracken#1'],
  bush: ['env.shrub.broadleaf', 'env.shrub.broadleaf', 'env.shrub.broadleaf', 'env.shrub.broadleaf#1'],
  /** Grey pebbles (sand grows the sandy ones: SAND_PEBBLES). */
  pebbles: ['env.rock.pebbles'],
  /** Eelgrass in shallow water (see WATER_DEPTH), one in four the olive variant. */
  reed: ['env.water.eelgrass', 'env.water.eelgrass', 'env.water.eelgrass', 'env.water.eelgrass#1'],
} as const;
const SAND_PEBBLES = ['env.rock.pebbles#1'] as const;
type Kind = keyof typeof KINDS;
const KIND_LIST = Object.keys(KINDS) as Kind[];
/** How many more generated clumps grow than Kenney patches did (a clump is a few blades): about four a 2 m cell at full cover. */
const ENV_GRASS_DENSITY = 2.2;
/** The level of detail a species grows at (bushes: their lighter level, 100 triangles; the rest have one). */
const ENV_LEVEL: Readonly<Record<string, number>> = { 'env.shrub.broadleaf': 1 };

/**
 * How many of each kind a cell grows (fractions are chances), by its cover
 * level 0–4. Soft ground grows grass and flowers; sand a few shrubs; stone,
 * gravel and snow only pebbles.
 */
function recipe(material: TerrainMaterial, level: number): Partial<Record<Kind, number>> {
  if (level <= 0) return {};
  switch (material) {
    case 'grass':
    case 'moss':
    case 'dirt':
    case 'mud':
      return [
        {},
        { grass: 0.7 },
        { grass: 1.2, tall: 0.25, flower: 0.08 },
        { grass: 1.6, tall: 0.5, flower: 0.4, shrub: 0.08 },
        { grass: 2, tall: 0.8, flower: 0.5, shrub: 0.3, bush: 0.12 },
      ][level]!;
    case 'sand':
      return [{}, { shrub: 0.08 }, { shrub: 0.2, pebbles: 0.1 }, { shrub: 0.35, grass: 0.3 }, { shrub: 0.5, grass: 0.6, bush: 0.08 }][level]!;
    default:
      return [{}, { pebbles: 0.1 }, { pebbles: 0.25 }, { pebbles: 0.35, shrub: 0.05 }, { pebbles: 0.4, shrub: 0.15 }][level]!;
  }
}

/** Draw distance (m) per kind: grass pops in close, bushes further out. */
const RANGE: Record<Kind, number> = { grass: 60, tall: 70, flower: 70, shrub: 90, pebbles: 50, bush: 130, reed: 80 };
/** Water plants grow where water or swamp over the terrain is this deep (m), about every other cell. */
const WATER_DEPTH: readonly [number, number] = [0.08, 0.6];
const REEDS_PER_CELL = 0.6;
/** Land plants keep this far (m) off the edge of water or swamp (a river's bank): none stand in it. */
const WATER_EDGE = 0.3;

/** A body of water or swamp over the terrain (`mapLiquids`' boxes). */
export interface FoliageWater {
  min: { x: number; y: number; z: number };
  max: { x: number; y: number; z: number };
}
/** Decoration only, thinned by distance and graphics setting; shrubs and bushes always grow in full. */
const THINNED: ReadonlySet<Kind> = new Set<Kind>(['grass', 'tall', 'flower', 'pebbles']);
/**
 * Graphics setting: how far thinned kinds reach (share of RANGE), how many
 * grow close by, and how many are left at the far edge (fading out between
 * FULL_NEAR of the range and its end). Grass was most of the triangles on a
 * meadow map: 0.6 M at 60 m on Norman Shores. With the fade (the default;
 * `?perfoff=grassfade` thins per chunk as before) each plant fades out by
 * this rule in the shader (envMaterials.ts fadeKeep, EnvFadePlugin), and a
 * chunk draws only the plants its nearest edge could show.
 */
const DETAIL: Record<string, { range: number; density: number; far: number }> = {
  low: { range: 0.5, density: 0.35, far: 0.5 },
  medium: { range: 0.8, density: 0.75, far: 0.3 },
  high: { range: 1, density: 1, far: 0.35 },
};
const FULL_NEAR = FADE.fullNear;
const CHUNK = 32;
const FOLIAGE_TINT = new Color3(0.82, 0.86, 0.42);

interface Chunk {
  x: number;
  z: number;
  kind: Kind;
  /** The sectors drawing this chunk's plants (one per model mesh). */
  sectors: Sector[];
  /** Plants drawn now, as a share of the chunk's (0: hidden). */
  shown: number;
  /** What it was placed from (place's per-chunk map: the very same object while the chunk is not placed again). */
  src: ReadonlyMap<string, number[]>;
}

/**
 * One draw: a model mesh's plants in SECTOR × SECTOR chunks, as thin
 * instances. Each chunk keeps its own thinning; the sector's buffer holds the
 * shown part of each of its chunks, rebuilt when one of them changes.
 */
interface Sector {
  mesh: Mesh;
  buffer: Float32Array;
  /** Each chunk's plants (shuffled, so drawing the first n thins evenly), and the placed list they were shuffled from. */
  parts: { chunk: Chunk; matrices: Float32Array; src: readonly number[]; seed: string; fade: Float32Array }[];
  /** With the fade: each drawn plant's `envFade` (rank, range, density, far share), as `buffer` holds its matrix. */
  fades: Float32Array | null;
  dirty: boolean;
}

/** Chunks per sector side: plants are thinned per 32 m chunk but drawn per 64 m sector (a quarter of the meshes). */
const SECTOR = 2;

/**
 * Grass, flowers and bushes growing on the terrain from its foliage layer
 * (painted in MapMaker, or chosen from each cell's material). Drawn only, and
 * the same on every machine (placement is seeded by the map). Plants are
 * instanced in 64 m sectors, thinned per 32 m chunk, and drawn only near the camera.
 */
export class FoliageVisuals {
  private chunks: Chunk[] = [];
  private sectors: Sector[] = [];
  /** The chunks and sectors by key, for the next growth to keep what it didn't change. */
  private chunkByKey = new Map<string, Chunk>();
  private sectorByKey = new Map<string, Sector>();
  /** Each model's meshes, made once (kept until the view goes) and cloned per sector. */
  private baked = new Map<string, Promise<Mesh[]>>();
  private bases: Mesh[] = [];
  private materials: StandardMaterial[] = [];
  private build = 0;
  /** What the last growth was placed from (the next places only the chunks that changed). */
  private placed: Placing | null = null;
  private readonly detail = DETAIL[loadGraphicsQuality()] ?? DETAIL.high!;
  /** On Low the campus's tufts keep their smaller size and end with the ground. (As `detail`: the preset the match started with.) */
  private readonly low = loadGraphicsQuality() === 'low';
  /** The most triangles a model's plants have in all to be drawn whole, not by sectors (lightSquares.ts). */
  private readonly light = lightLimit(loadGraphicsQuality());
  /** Each plant fades out at its range (envMaterials.ts EnvFadePlugin) instead of chunks thinning in steps. */
  private readonly fade = perfOn('grassfade');
  /**
   * The share of each kind's range drawn: 1, or less while the screen is split (setReach; propLod.ts SPLIT_REACH,
   * `?perfoff=splitreach` turns it off). The plants' own fade values carry the range, so a change writes them again: they fade out
   * sooner, never pop.
   */
  private reach = 1;
  /** The carpet's tufts shorter and narrower than the taller ones (groundGrass.ts): set before `grow`, on the campus. */
  softLawn = false;
  /** How high the land past the ground's edge lies (null: none there): the soft lawn's tufts go on over it. Set before `grow`, in matches. */
  land: ((x: number, z: number) => number | null) | null = null;
  /** The reach changed: count every chunk again at the next update, whether or not a camera moved. */
  private refresh = false;
  /** Where the camera was at the last update (chunks are only looked at again after it moves a metre). */
  private lastX = Infinity;
  private lastZ = Infinity;

  constructor(
    private readonly scene: Scene,
    private readonly models: ModelLibrary,
  ) {}

  /**
   * (Re)grow everything for this terrain; `boxes` are floors and walls plants must not poke through. After an edit only
   * the chunks whose ground, floors or ground cuts changed are placed again, and only the sectors drawing one of those
   * are made again: the rest keep their meshes (a structure's Save reshapes the ground round its copies; making every
   * sector of a big map again was most of the plants' share of its redraw, docs/FLAKES.md "Save with 10 copies").
   */
  async grow(t: TerrainData | null, boxes: readonly WorldBox[], seed: string, water: readonly FoliageWater[] = [], paths: readonly MapPath[] = []): Promise<void> {
    const build = ++this.build;
    if (!t) {
      this.clear();
      this.placed = null;
      return;
    }
    // After an edit only the chunks whose ground, floors or ground cuts changed are placed again (a structure's Save
    // reshapes the ground round its copies: on St. Jasper's placing the whole map again was half the edit).
    // Within those, only the plants of the cells it changed are worked out again; a chunk whose plants all come out as
    // they were keeps its list, and the sectors drawing it their meshes.
    const prev = this.placed;
    const changed = prev ? changedPlants(prev, t, boxes, seed, water, paths) : null;
    const marks = new Map<number, number>();
    const grown = place(t, boxes, seed, water, changed && prev ? { dirty: changed.chunks, cells: changed.cells, prev: prev.out, marks: prev.marks } : undefined, marks, paths, this.softLawn && (this.low ? TUFTS_LOW : TUFTS));
    this.placed = { t, boxes, seed, water: waterKey(water), paths: pathsKey(paths), cuts: terrainCuts(t), out: grown, marks };
    const placements = this.softLawn && this.land && !this.low ? overEdge(grown, t, this.land) : grown;
    const models = [...new Set([...placements.values()].flatMap((byModel) => [...byModel.keys()]))];
    const geometry = new Map<string, Mesh[]>();
    await Promise.all(models.map(async (model) => geometry.set(model, await this.bakeOnce(model))));
    if (build !== this.build) return;
    const oldChunks = this.chunkByKey;
    const oldSectors = this.sectorByKey;
    this.chunks = [];
    this.chunkByKey = new Map();
    const byKey = new Map<string, { base: Mesh; parts: Sector['parts'] }>();
    // A model there is little of is one draw a mesh, not one a sector (lightSquares.ts).
    const many = new Map<string, { n: number; sectors: Set<string> }>();
    const sectorOf = (chunk: string): string => chunk.split(':').slice(1).map((v) => Math.floor(+v / SECTOR)).join(':');
    for (const [key, byModel] of placements)
      for (const [model, m] of byModel) {
        let e = many.get(model);
        if (!e) many.set(model, (e = { n: 0, sectors: new Set() }));
        e.n += m.length / 16;
        e.sectors.add(sectorOf(key));
      }
    const whole = new Set([...many].filter(([model, { n, sectors }]) => isLight(n * (geometry.get(model) ?? []).reduce((t, g) => t + g.getTotalIndices() / 3, 0), n, sectors.size, this.light)).map(([model]) => model));
    for (const [key, byModel] of placements) {
      const [kind, cx, cz] = key.split(':') as [Kind, string, string];
      // A chunk not placed again keeps its object (and its thinning as shown now).
      const old = oldChunks.get(key);
      const chunk: Chunk = old && old.src === byModel ? old : { x: (+cx + 0.5) * CHUNK, z: (+cz + 0.5) * CHUNK, kind, sectors: [], shown: 1, src: byModel };
      chunk.sectors = [];
      const sector = sectorOf(key);
      for (const [model, matrices] of byModel) {
        (geometry.get(model) ?? []).forEach((base, b) => {
          const k = `${model}|${b}|${whole.has(model) ? 'whole' : sector}`;
          let s = byKey.get(k);
          if (!s) byKey.set(k, (s = { base, parts: [] }));
          s.parts.push({ chunk, matrices: EMPTY, src: matrices, seed: key + model, fade: EMPTY });
        });
      }
      this.chunks.push(chunk);
      this.chunkByKey.set(key, chunk);
    }
    this.sectors = [];
    this.sectorByKey = new Map();
    // (A chunk's plants of one model shuffled once, shared by that model's meshes.)
    const mixed = new Map<string, Float32Array>();
    // (And their fade values, shared the same way.)
    const faded = new Map<string, Float32Array>();
    for (const [k, { base, parts }] of byKey) {
      const old = oldSectors.get(k);
      let sector: Sector;
      if (old && old.parts.length === parts.length && old.parts.every((p, i) => p.chunk === parts[i]!.chunk && p.src === parts[i]!.src)) {
        // Every chunk it draws is the very one it drew: kept as it is.
        sector = old;
        oldSectors.delete(k);
      } else {
        for (const p of parts) {
          let m = mixed.get(p.seed);
          if (!m) mixed.set(p.seed, (m = shuffled(p.src, p.seed)));
          p.matrices = m;
          if (this.fade) {
            let f = faded.get(p.seed);
            if (!f) faded.set(p.seed, (f = fadeData(m.length / 16, this.fadeOf(p.chunk.kind))));
            p.fade = f;
          }
        }
        const buffer = new Float32Array(parts.reduce((n, p) => n + p.matrices.length, 0));
        let at = 0;
        for (const p of parts) {
          buffer.set(p.matrices, at);
          at += p.matrices.length;
        }
        // Instance buffers live on the geometry, so each sector needs its own copy (a few hundred vertices).
        const mesh = base.clone(`${base.name}_${k}`, null, true)!;
        mesh.makeGeometryUnique();
        mesh.setEnabled(true);
        mesh.thinInstanceSetBuffer('matrix', buffer, 16, false);
        tellThinCopies(mesh, buffer, WIND_PAD);
        const fades = this.fade ? new Float32Array(buffer.length / 4) : null;
        if (fades) {
          let f = 0;
          for (const p of parts) {
            fades.set(p.fade, f);
            f += p.fade.length;
          }
          mesh.thinInstanceSetBuffer(ENV_FADE_KIND, fades, 4, false);
        }
        // Bounds over every plant in the sector, so it is culled when out of view.
        mesh.thinInstanceRefreshBoundingInfo(false);
        mesh.freezeWorldMatrix();
        mesh.doNotSyncBoundingInfo = true;
        // (Dirty: a kept chunk in it may be thinned now; the next update counts it again.)
        sector = { mesh, buffer, parts, fades, dirty: true };
      }
      for (const p of sector.parts) p.chunk.sectors.push(sector);
      this.sectors.push(sector);
      this.sectorByKey.set(k, sector);
    }
    for (const s of oldSectors.values()) s.mesh.dispose();
    this.lastX = this.lastZ = Infinity;
  }

  /** A model's meshes, baked the first time it is asked for (an environment species `env.<id>` or `env.<id>#<variant>`, or a prop). */
  private bakeOnce(model: string): Promise<Mesh[]> {
    let p = this.baked.get(model);
    if (!p) {
      const [id, variant] = model.split('#') as [string, string | undefined];
      const def = getProp(id);
      p = (async () => {
        let meshes: Mesh[] = [];
        if (id.startsWith('env.')) {
          const file = envModelFile(id, variant ? Number(variant) : undefined);
          if (file) meshes = await this.bakeEnv(file, model, ENV_LEVEL[id] ?? 0);
        } else if (def) meshes = await this.bake(def.file, model);
        // (While a match loads they are asked for the shader their copies are drawn with, game/askedAsDrawn.ts.)
        for (const m of meshes) m.metadata = { ...(m.metadata as object | null), envTemplate: true };
        this.bases.push(...meshes);
        return meshes;
      })();
      this.baked.set(model, p);
    }
    return p;
  }

  /**
   * Show the chunks near the camera. Call every frame (cheap: nothing to do
   * until the camera has moved a metre). Decorative kinds thin out with
   * distance: all of them (times the setting's density) up to FULL_NEAR of
   * their range, then fewer and fewer to the setting's far share at its end.
   */
  private readonly eyesMoved = new EyesMoved();

  update(camera: Vector3, eyes?: readonly Vector3[]): void {
    // Split screen (`eyes`: every seat's camera): near any of them is near.
    const many = eyes && eyes.length > 1 ? eyes : null;
    if (many) {
      if (!this.eyesMoved.moved(many) && this.lastX !== Infinity && !this.refresh) return;
      this.eyesMoved.take(many);
      // (NaN: one seat again works everything out afresh, as a moved camera does.)
      this.lastX = Number.NaN;
    } else {
      if (!this.refresh && (camera.x - this.lastX) ** 2 + (camera.z - this.lastZ) ** 2 < 1) return;
      this.lastX = camera.x;
      this.lastZ = camera.z;
    }
    this.refresh = false;
    const d = this.detail;
    for (const c of this.chunks) {
      const thin = THINNED.has(c.kind);
      const range = RANGE[c.kind] * (thin ? d.range : 1) * this.reach;
      // Distance to the chunk's nearest edge, roughly (its centre less half a diagonal).
      const dist = Math.max(0, (many ? Math.sqrt(nearestFlat2(many, c.x, c.z)) : Math.hypot(c.x - camera.x, c.z - camera.z)) - CHUNK * 0.71);
      let shown = dist < range ? 1 : 0;
      if (shown && this.fade) {
        // The plants its nearest edge keeps, and those dissolving just past them (each plant fades in the shader by
        // the same rule, so a recount only drops plants already gone), in eighths.
        const f = this.fadeOf(c.kind);
        shown = Math.min(1, Math.ceil(Math.max(0, Math.min(f.density, fadeKeep(dist, f.range, f.density, f.far) + FADE.band)) * 8) / 8);
      } else if (shown && thin) {
        const t = Math.max(0, (dist / range - FULL_NEAR) / (1 - FULL_NEAR));
        // In steps of an eighth, so buffers are recounted only now and then.
        shown = Math.max(1, Math.round(d.density * (1 - t * (1 - d.far)) * 8)) / 8;
      }
      if (shown === c.shown) continue;
      c.shown = shown;
      for (const s of c.sectors) s.dirty = true;
    }
    for (const s of this.sectors) {
      if (!s.dirty) continue;
      s.dirty = false;
      let at = 0;
      for (const p of s.parts) {
        const total = p.matrices.length / 16;
        const n = p.chunk.shown > 0 ? Math.max(1, Math.round(total * p.chunk.shown)) : 0;
        s.buffer.set(p.matrices.subarray(0, n * 16), at);
        s.fades?.set(p.fade.subarray(0, n * 4), at / 4);
        at += n * 16;
      }
      const count = at / 16;
      s.mesh.setEnabled(count > 0);
      if (count > 0) {
        s.mesh.thinInstanceCount = count;
        s.mesh.thinInstanceBufferUpdated('matrix');
        if (s.fades) s.mesh.thinInstanceBufferUpdated(ENV_FADE_KIND);
      }
      copiesChanged(s.mesh);
    }
  }

  /** A kind's fade at this graphics setting: its range (m), the share kept near, and the share left at the range. */
  private fadeOf(kind: Kind): { range: number; density: number; far: number } {
    const d = this.detail;
    return THINNED.has(kind) ? { range: RANGE[kind] * d.range * this.reach, density: d.density, far: d.far } : { range: RANGE[kind] * this.reach, density: 1, far: 1 };
  }

  /** Draw each kind to `reach` of its range (1: as ever). Every plant's fade is written again, then shown afresh. */
  setReach(reach: number): void {
    const r = reach > 0 ? reach : 1;
    if (r === this.reach) return;
    this.reach = r;
    if (this.fade) {
      const faded = new Map<string, Float32Array>();
      for (const s of this.sectors)
        for (const p of s.parts) {
          let f = faded.get(p.seed);
          if (!f) faded.set(p.seed, (f = fadeData(p.matrices.length / 16, this.fadeOf(p.chunk.kind))));
          p.fade = f;
        }
    }
    // Every chunk counted again at the next update, every sector refilled.
    for (const c of this.chunks) c.shown = -1;
    this.refresh = true;
  }

  dispose(): void {
    this.build++;
    this.clear();
  }

  private clear(): void {
    for (const s of this.sectors) s.mesh.dispose();
    for (const m of this.bases) m.dispose();
    for (const m of this.materials) m.dispose();
    this.chunks = [];
    this.sectors = [];
    this.chunkByKey = new Map();
    this.sectorByKey = new Map();
    this.baked = new Map();
    this.bases = [];
    this.materials = [];
  }

  /**
   * A generated species' level `level` (its lightest if it has fewer): one hidden mesh per part (the environment's
   * own materials, with wind; envMaterials.ts), ready to be cloned per sector. A missing file grows nothing.
   */
  private async bakeEnv(file: string, model: string, level: number): Promise<Mesh[]> {
    try {
      const env = await loadEnvModel(this.scene, file);
      const l = env.levels[Math.min(level, env.levels.length - 1)];
      if (!l) return [];
      const materials = envMaterialsFor(this.scene, loadGraphicsQuality());
      return l.parts.map((part, i) => partMesh(this.scene, `foliage_${model}_${i}`, part, materials, [], this.fade));
    } catch (e) {
      console.warn(`foliage: ${file} failed to load`, e);
      return [];
    }
  }

  /**
   * The model's meshes with its own transform baked in, hidden, ready to be cloned per chunk. Models with
   * levels of detail (the painted mn_* plants) grow as their lightest level: thousands of them cover the ground.
   */
  private async bake(file: string, model: string): Promise<Mesh[]> {
    const container = await this.models.load(file);
    const light = this.models.lightestLod(file);
    if (light) {
      const m = new Mesh(`foliage_${model}_lod`, this.scene);
      // The colours are linear (glTF); the lambert material below works in gamma space.
      const data = light.data.clone();
      if (data.colors) data.colors = data.colors.map((c, i) => (i % 4 === 3 ? c : c ** (1 / 2.2)));
      data.applyToMesh(m, false);
      m.sideOrientation = light.sideOrientation;
      m.isPickable = false;
      m.setEnabled(false);
      const mat = new StandardMaterial(`foliage_${model}_painted`, this.scene);
      // Painted per face (vertex colours): no tint, no specular, few lights.
      mat.diffuseColor = Color3.White();
      mat.specularColor = Color3.Black();
      mat.backFaceCulling = light.material?.backFaceCulling ?? true;
      mat.maxSimultaneousLights = 2;
      m.material = mat;
      this.materials.push(mat);
      return [m];
    }
    const inst = container.instantiateModelsToScene((n) => `foliage_${model}_${n}`, false, { doNotInstantiate: true });
    const out: Mesh[] = [];
    for (const root of inst.rootNodes) {
      root.computeWorldMatrix(true);
      for (const m of root.getChildMeshes(false)) {
        if (!(m instanceof Mesh) || !m.getTotalVertices()) continue;
        m.computeWorldMatrix(true);
        m.setParent(null);
        // Its own copy of the vertices: the model's are shared with placed props.
        m.makeGeometryUnique();
        m.bakeCurrentTransformIntoVertices();
        m.isPickable = false;
        m.setEnabled(false);
        // A plain lambert material instead of the model's PBR one (most of a plant's cost is its
        // pixels, and thousands of them cover the ground), no specular, few lights. Kenney's greens
        // are teal; pull them toward the ground's olive so plants sit in the grass.
        if (m.material && 'albedoColor' in m.material) {
          const pbr = m.material as PBRMaterial;
          const mat = new StandardMaterial(`${pbr.name}_foliage`, this.scene);
          mat.diffuseColor = pbr.albedoColor.multiply(FOLIAGE_TINT);
          if (pbr.albedoTexture) mat.diffuseTexture = pbr.albedoTexture as BaseTexture;
          mat.specularColor = Color3.Black();
          mat.backFaceCulling = pbr.backFaceCulling;
          mat.maxSimultaneousLights = 2;
          if (pbr.albedoTexture?.hasAlpha || pbr.needAlphaTesting()) {
            // Cut-outs are alpha-tested, never blended (no sorting, no overdraw blending).
            mat.useAlphaFromDiffuseTexture = false;
            mat.transparencyMode = 1;
            if (mat.diffuseTexture) mat.diffuseTexture.hasAlpha = true;
          }
          m.material = mat;
          this.materials.push(mat);
        }
        out.push(m);
      }
      root.dispose();
    }
    return out;
  }
}

/** Every plant's model and matrix, grouped by `kind:chunkX:chunkZ`. Deterministic for a given terrain and seed. */
export function place(
  t: TerrainData,
  boxes: readonly WorldBox[],
  seed: string,
  water: readonly FoliageWater[] = [],
  reuse?: { dirty: ReadonlySet<string>; prev: ReadonlyMap<string, ReadonlyMap<string, number[]>>; marks?: ReadonlyMap<number, number>; cells?: Uint8Array },
  marksOut?: Map<number, number>,
  paths: readonly MapPath[] = [],
  lawn: TuftSizes | false = false,
): Map<string, Map<string, number[]>> {
  const out = new Map<string, Map<string, number[]>>();
  const random = stream(seed);
  const rand = () => random.next();
  // Placing again (`reuse`): only the floors near a changed chunk can keep a plant out of one.
  const dirtyChunks = reuse && new Set([...reuse.dirty].map((k) => chunkNumber(...(k.split(':').map(Number) as [number, number]))));
  const dirty = (cx: number, cz: number): boolean => dirtyChunks!.has(chunkNumber(cx, cz));
  const near = (b: WorldBox) => {
    if (b.kind === 'barrier') return false;
    const bb = worldBoxBounds(b);
    for (let cx = Math.floor((bb.min[0] - 0.3) / CHUNK); cx <= Math.floor((bb.max[0] + 0.3) / CHUNK); cx++)
      for (let cz = Math.floor((bb.min[2] - 0.3) / CHUNK); cz <= Math.floor((bb.max[2] + 0.3) / CHUNK); cz++) if (dirty(cx, cz)) return true;
    return false;
  };
  // Each kind's plants of a chunk as they come, and (placing again) the lists it had, walked in step with the stream:
  // they are in its order, so a chunk's next plant is this one, or this one was left out.
  const beds = new Map<number, { key: string; walks: Map<string, { list: readonly number[]; at: number }> }>();
  const bed = (kind: Kind, cx: number, cz: number) => {
    const n = chunkNumber(cx, cz) * 8 + KIND_LIST.indexOf(kind);
    let b = beds.get(n);
    if (!b) beds.set(n, (b = { key: `${kind}:${cx}:${cz}`, walks: new Map() }));
    return b;
  };
  /** Whether this plant grew in its chunk's last placing (and, if so, where its numbers are: `at` past them). */
  const grew = (b: ReturnType<typeof bed>, model: string, x: number, z: number): { list: readonly number[]; at: number } | null => {
    let walk = b.walks.get(model);
    if (!walk) b.walks.set(model, (walk = { list: reuse!.prev.get(b.key)?.get(model) ?? [], at: 0 }));
    if (walk.at >= walk.list.length || !standsAt(walk.list, walk.at, x, z)) return null;
    walk.at += 16;
    return walk;
  };
  const add = (b: ReturnType<typeof bed>, model: string, numbers: ArrayLike<number>, from: number): void => {
    let byModel = out.get(b.key);
    if (!byModel) out.set(b.key, (byModel = new Map()));
    let list = byModel.get(model);
    if (!list) byModel.set(model, (list = []));
    for (let j = 0; j < 16; j++) list.push(numbers[from + j]!);
  };
  const covered = coverage(reuse ? boxes.filter(near) : boxes);
  const cuts = terrainCuts(t);
  const w = t.cols - 1;
  const m = new Matrix();
  const q = new Quaternion();
  const s = new Vector3();
  const p = new Vector3();
  /** Depth of water over the ground at a point (0: dry). */
  const depthAt = (x: number, y: number, z: number): number => {
    let d = 0;
    for (const b of water) if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z && y >= b.min.y - 0.5 && y < b.max.y) d = Math.max(d, b.max.y - y);
    return d;
  };
  // No plants of the ground's own on a drawn path (its width and a margin) nor in water (a river, a pond) or at its
  // very edge, but the eelgrass that grows there (owner, 2026-12-14). Props placed by hand stay as placed.
  const onPath = onDrawnPath(paths);
  const inWater = (x: number, y: number, z: number): boolean => {
    for (const b of water) if (x >= b.min.x - WATER_EDGE && x <= b.max.x + WATER_EDGE && z >= b.min.z - WATER_EDGE && z <= b.max.z + WATER_EDGE && y >= b.min.y - 0.5 && y < b.max.y) return true;
    return false;
  };
  // Amounts are per cell: a grid finer than 2 m (map format v32, Change grid) grows in proportion to its cells' area,
  // as many plants to the square metre as a 2.5 m grid (terrain.ts plantShare; coarser grids grow as they always have).
  const share = plantShare(t.spacing);
  for (let i = 0; i < t.materials.length; i++) {
    const c = i % w;
    const r = Math.floor(i / w);
    // A run of cells in one chunk column starts here (its plants land in that chunk or the next): the stream as it
    // starts is kept (`marksOut`); placing again, a run whose chunks didn't change is skipped to the next run's start
    // (its plants come from `reuse.prev`).
    const x0 = t.origin[0] + c * t.spacing;
    const k = Math.floor(x0 / CHUNK);
    if (c === 0 || k !== Math.floor((x0 - t.spacing) / CHUNK)) {
      if (marksOut) marksOut.set(i, random.h);
      if (reuse?.marks) {
        let end = i + 1;
        while (end % w !== 0 && Math.floor((t.origin[0] + (end % w) * t.spacing) / CHUNK) === k) end++;
        const next = reuse.marks.get(end === t.materials.length ? -1 : end);
        if (next !== undefined) {
          const z0 = t.origin[1] + r * t.spacing;
          const kx1 = Math.floor((t.origin[0] + (end - i + c) * t.spacing) / CHUNK);
          let any = false;
          for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor((z0 + t.spacing) / CHUNK) && !any; cz++) for (let cx = k; cx <= kx1 && !any; cx++) any = dirty(cx, cz);
          if (!any) {
            random.h = next;
            i = end - 1;
            continue;
          }
        }
      }
    }
    const level = cellFoliage(t, i);
    // Shallow water grows eelgrass, unless the map painted this cell bare.
    let wet: Partial<Record<Kind, number>> | null = null;
    if (water.length && (level || !t.foliage.length)) {
      const cx = t.origin[0] + (c + 0.5) * t.spacing;
      const cz = t.origin[1] + (r + 0.5) * t.spacing;
      const cy = terrainHeightAt(t, cx, cz);
      const d = cy === null ? 0 : depthAt(cx, cy, cz);
      if (d >= WATER_DEPTH[0] && d <= WATER_DEPTH[1]) wet = { reed: REEDS_PER_CELL };
    }
    if (!level && !wet) continue;
    // The kind of ground it is (terrain.ts cellKind: Packed Snow grows as snow), never its look.
    const material = cellKind(t, i);
    for (const [kind, amount] of Object.entries(wet ?? recipe(material, level)) as [Kind, number][]) {
      // The generated grass clump is a few blades, not a patch: more of them, the same ground covered.
      const grassy = kind === 'grass' || kind === 'tall';
      const amt = (grassy ? amount * ENV_GRASS_DENSITY : amount) * share;
      let n = Math.floor(amt) + (rand() < amt % 1 ? 1 : 0);
      while (n-- > 0) {
        const x = t.origin[0] + (c + rand()) * t.spacing;
        const z = t.origin[1] + (r + rand()) * t.spacing;
        const models: readonly string[] = kind === 'pebbles' && material === 'sand' ? SAND_PEBBLES : KINDS[kind];
        const model = models[Math.floor(rand() * models.length)]!;
        const yaw = rand() * Math.PI * 2;
        // Kept low (ankle to shin height; bushes to the waist) so plants never hide a player.
        const size = grassy ? 0.8 + rand() * 0.55 : kind === 'bush' ? 0.5 + rand() * 0.3 : kind === 'reed' ? 0.85 + rand() * 0.45 : kind === 'flower' ? 0.8 + rand() * 0.35 : kind === 'shrub' ? 0.75 + rand() * 0.35 : 0.6 + rand() * 0.3;
        // (Every random number is drawn before a plant is kept or skipped, so a chunk not placed again here keeps the
        // plants it had: the same stream, whatever the ground or the floors elsewhere.)
        const cx = Math.floor(x / CHUNK);
        const cz = Math.floor(z / CHUNK);
        if (reuse && !dirty(cx, cz)) continue;
        const at = bed(kind, cx, cz);
        if (reuse?.cells) {
          const was = grew(at, model, x, z);
          // Nothing changed at its cell: it stands as it stood, or is left out as it was.
          if (!reuse.cells[i]) {
            if (was) add(at, model, was.list, was.at - 16);
            continue;
          }
        }
        const y = terrainHeightAt(t, x, z);
        // (Nor where a buried tunnel cut the ground away: its apron, its passage. Shared map/groundBore.ts.)
        if (y === null || covered(x, y, z) || (cuts.length && groundCutAt(cuts, x, y, z, 0.25))) continue;
        if (onPath?.(x, z) || (kind !== 'reed' && water.length && inWater(x, y, z))) continue;
        // Steep slopes (cliff faces) stay bare.
        const dy = Math.abs((terrainHeightAt(t, x + 0.5, z) ?? y) - y) + Math.abs((terrainHeightAt(t, x, z + 0.5) ?? y) - y);
        if (dy > 0.7) continue;
        Quaternion.RotationYawPitchRollToRef(yaw, 0, 0, q);
        const as = lawn && grassy ? lawn[kind] : null;
        if (as) s.set(size * as.wide, size * as.high, size * as.wide);
        else s.setAll(size);
        p.set(x, y - 0.03, z);
        Matrix.ComposeToRef(s, q, p, m);
        add(at, model, m.asArray(), 0);
      }
    }
  }
  if (marksOut) marksOut.set(-1, random.h);
  if (!reuse) return out;
  // The chunks as they were, in the order they were (a sector's chunks keep their places), but those placed again: one
  // whose plants all came out the same is the very object it was, so what draws it stays.
  const all = new Map<string, Map<string, number[]>>();
  for (const [key, byModel] of reuse.prev) {
    const now = out.get(key);
    const [, cx, cz] = key.split(':');
    if (now) all.set(key, samePlants(now, byModel) ? (byModel as Map<string, number[]>) : now);
    else if (!reuse.dirty.has(`${cx}:${cz}`)) all.set(key, byModel as Map<string, number[]>);
  }
  for (const [key, byModel] of out) if (!all.has(key)) all.set(key, byModel);
  return all;
}

/** The lawn's plants that may go over its edge. */
const OVER_EDGE: ReadonlySet<string> = new Set<Kind>(['grass', 'tall', 'flower']);

/**
 * The lawn's plants with their edge undone: tufts go on past it (groundGrass.ts `pastEdge`), on the land there (`land`:
 * its height, null where there is none), never on a steep one, and as many of the same model are taken evenly from the
 * whole lawn. So no more plants than before, and the lawn is as full up to its edge as anywhere.
 */
export function overEdge(placed: ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>, t: TerrainData, land: (x: number, z: number) => number | null): Map<string, Map<string, number[]>> {
  const past: { kind: string; model: string; list: readonly number[]; i: number; at: readonly [number, number, number] }[] = [];
  const need = new Map<string, number>();
  const eligible = new Map<string, number[]>();
  for (const [key, byModel] of placed) {
    const kind = key.slice(0, key.indexOf(':'));
    if (!OVER_EDGE.has(kind)) continue;
    for (const [model, list] of byModel) {
      const which = `${kind}|${model}`;
      let order = eligible.get(which);
      if (!order) eligible.set(which, (order = []));
      for (let i = 0; i < list.length; i += 16) {
        const [x, z] = [list[i + 12]!, list[i + 14]!];
        order.push(takenBefore(x, z));
        for (const [px, pz] of pastEdge(t, x, z)) {
          const y = land(px, pz);
          if (y === null || Math.abs((land(px + 0.5, pz) ?? y) - y) + Math.abs((land(px, pz + 0.5) ?? y) - y) > 0.7) continue;
          past.push({ kind, model, list, i, at: [px, y - 0.03, pz] });
          need.set(which, (need.get(which) ?? 0) + 1);
        }
      }
    }
  }
  // The plants taken: those first in the draw, as many as stand outside.
  const gone = new Map<string, number>();
  for (const [which, n] of need) {
    const order = eligible.get(which)!.sort((a, b) => a - b);
    gone.set(which, order[Math.min(n, order.length) - 1]!);
  }
  const out = new Map<string, Map<string, number[]>>();
  const put = (key: string, model: string, list: readonly number[], from: number, to?: readonly [number, number, number]): void => {
    let byModel = out.get(key);
    if (!byModel) out.set(key, (byModel = new Map()));
    let l = byModel.get(model);
    if (!l) byModel.set(model, (l = []));
    for (let j = 0; j < 16; j++) l.push(to && j >= 12 && j < 15 ? to[j - 12]! : list[from + j]!);
  };
  for (const [key, byModel] of placed) {
    const kind = key.slice(0, key.indexOf(':'));
    for (const [model, list] of byModel) {
      const last = gone.get(`${kind}|${model}`) ?? -1;
      for (let i = 0; i < list.length; i += 16) if (!(takenBefore(list[i + 12]!, list[i + 14]!) <= last)) put(key, model, list, i);
    }
  }
  for (const p of past) put(`${p.kind}:${Math.floor(p.at[0] / CHUNK)}:${Math.floor(p.at[2] / CHUNK)}`, p.model, p.list, p.i, p.at);
  return out;
}

/** A chunk's column and row as one number (a map reaches some hundred chunks out at most). */
const chunkNumber = (cx: number, cz: number): number => (cx + 32768) * 65536 + (cz + 32768);

/** Whether the plant at `at` in a chunk's list stands at (x, z) (its matrix holds single-precision numbers). */
const standsAt = (list: readonly number[], at: number, x: number, z: number): boolean => (list[at + 12] === x || list[at + 12] === Math.fround(x)) && (list[at + 14] === z || list[at + 14] === Math.fround(z));

/** The same plants, number for number. */
function samePlants(a: ReadonlyMap<string, readonly number[]>, b: ReadonlyMap<string, readonly number[]>): boolean {
  if (a.size !== b.size) return false;
  for (const [model, list] of a) if (!sameList(list, b.get(model) ?? [])) return false;
  return true;
}

/** What a growth was placed from: `changedChunks` compares the next one with it. */
export interface Placing {
  t: TerrainData;
  boxes: readonly WorldBox[];
  seed: string;
  /** The water areas (a cell's depth decides how many plants it draws: where it changes, everything is placed again). */
  water: string;
  /** The drawn paths plants keep off (where they change, everything is placed again). */
  paths?: string;
  cuts: readonly GroundCut[];
  out: Map<string, Map<string, number[]>>;
  /** The random stream as each run of cells in one chunk column started (by its first cell; -1: after the last): a run with nothing changed is skipped. */
  marks?: ReadonlyMap<number, number>;
}

/**
 * The 32 m chunks (`cx:cz`) whose plants can come out differently on `t` with `boxes` than they did for `prev`: where
 * a height changed (with the cell round it and the slope test's half metre), a floor, wall or block came or went, or a
 * ground cut changed. Null when everything must be placed again: another seed or grid, other paint or plant cover,
 * other water, or a height changed under water (a cell's depth decides how many random numbers it draws, so the
 * plants everywhere after it would change).
 */
export function changedChunks(prev: Placing, t: TerrainData, boxes: readonly WorldBox[], seed: string, water: readonly FoliageWater[], paths: readonly MapPath[] = []): Set<string> | null {
  return changedPlants(prev, t, boxes, seed, water, paths)?.chunks ?? null;
}

/** changedChunks, and within them the ground cells (1) whose plants must be worked out again: every other cell's come out as they did. */
export function changedPlants(prev: Placing, t: TerrainData, boxes: readonly WorldBox[], seed: string, water: readonly FoliageWater[], paths: readonly MapPath[] = []): { chunks: Set<string>; cells: Uint8Array } | null {
  if (seed !== prev.seed || waterKey(water) !== prev.water || pathsKey(paths) !== (prev.paths ?? '')) return null;
  const a = prev.t;
  if (a.cols !== t.cols || a.rows !== t.rows || a.spacing !== t.spacing || a.baseY !== t.baseY || a.origin[0] !== t.origin[0] || a.origin[1] !== t.origin[1]) return null;
  if (a.groundTheme !== t.groundTheme || !sameList(a.grounds ?? [], t.grounds ?? []) || !sameList(a.materials, t.materials) || !sameList(a.foliage, t.foliage)) return null;
  const s = t.spacing;
  const w = t.cols - 1;
  const h = t.rows - 1;
  const chunks = new Set<string>();
  const cells = new Uint8Array(w * h);
  const mark = (x0: number, z0: number, x1: number, z1: number) => {
    for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) chunks.add(`${cx}:${cz}`);
    const c1 = Math.min(w - 1, Math.floor((x1 - t.origin[0]) / s));
    const r1 = Math.min(h - 1, Math.floor((z1 - t.origin[1]) / s));
    for (let r = Math.max(0, Math.floor((z0 - t.origin[1]) / s)); r <= r1; r++) for (let c = Math.max(0, Math.floor((x0 - t.origin[0]) / s)); c <= c1; c++) cells[r * w + c] = 1;
  };
  // A plant reads the heights round it, and half a metre on for its slope.
  if (a.heights !== t.heights)
    for (let i = 0; i < t.heights.length; i++) {
      if (a.heights[i] === t.heights[i]) continue;
      const x = t.origin[0] + (i % t.cols) * s;
      const z = t.origin[1] + Math.floor(i / t.cols) * s;
      for (const p of water) if (x + s > p.min.x && x - s < p.max.x && z + s > p.min.z && z - s < p.max.z) return null;
      mark(x - s - 0.5, z - s - 0.5, x + s, z + s);
    }
  // Floors, walls and blocks keep plants 0.3 m off (coverage).
  if (prev.boxes !== boxes)
    for (const b of changedBoxes(prev.boxes, boxes)) {
      if (b.kind === 'barrier') continue;
      const bb = worldBoxBounds(b);
      mark(bb.min[0] - 0.31, bb.min[2] - 0.31, bb.max[0] + 0.31, bb.max[2] + 0.31);
    }
  // Ground cuts (buried tunnels, basements) leave plants out where they cut.
  const cuts = terrainCuts(t);
  if (cuts !== prev.cuts) {
    const key = (c: GroundCut) => `${c.min.join(',')}|${c.max.join(',')}`;
    const before = new Set(prev.cuts.map(key));
    const now = new Set(cuts.map(key));
    for (const c of cuts) if (!before.has(key(c))) mark(c.min[0] - 0.26, c.min[2] - 0.26, c.max[0] + 0.26, c.max[2] + 0.26);
    for (const c of prev.cuts) if (!now.has(key(c))) mark(c.min[0] - 0.26, c.min[2] - 0.26, c.max[0] + 0.26, c.max[2] + 0.26);
  }
  return { chunks, cells };
}

/**
 * The boxes of one list that are not in the other, either way: not the very objects (an edit leaves most of a map's
 * boxes the objects they were), nor the same box made again (a moved set piece makes every tile's boxes anew).
 */
export function changedBoxes(before: readonly WorldBox[], now: readonly WorldBox[]): WorldBox[] {
  const was = new Set(before);
  const is = new Set(now);
  const gone = new Map<number, WorldBox[]>();
  for (const b of before) {
    if (is.has(b)) continue;
    const k = boxNumber(b);
    const l = gone.get(k);
    if (l) l.push(b);
    else gone.set(k, [b]);
  }
  const out: WorldBox[] = [];
  for (const b of now) {
    if (was.has(b)) continue;
    const l = gone.get(boxNumber(b));
    const i = l ? l.findIndex((o) => samePlace(o, b)) : -1;
    if (i >= 0) l!.splice(i, 1);
    else out.push(b);
  }
  for (const l of gone.values()) out.push(...l);
  return out;
}

const boxNumber = (b: WorldBox): number => b.min[0] + 3 * b.min[1] + 5 * b.min[2] + 7 * b.max[0] + 11 * b.max[1] + 13 * b.max[2];
/** Two boxes in the same place, turned and tilted alike, both or neither in the way of plants. */
const samePlace = (a: WorldBox, b: WorldBox): boolean =>
  a.min[0] === b.min[0] && a.min[1] === b.min[1] && a.min[2] === b.min[2] && a.max[0] === b.max[0] && a.max[1] === b.max[1] && a.max[2] === b.max[2] && (a.yaw ?? 0) === (b.yaw ?? 0) && (a.pitch ?? 0) === (b.pitch ?? 0) && (a.roll ?? 0) === (b.roll ?? 0) && (a.kind === 'barrier') === (b.kind === 'barrier');

function waterKey(water: readonly FoliageWater[]): string {
  return water.map((w) => `${w.min.x},${w.min.y},${w.min.z},${w.max.x},${w.max.y},${w.max.z}`).join(';');
}

function pathsKey(paths: readonly MapPath[]): string {
  return paths
    .filter(pathDrawn)
    .map((p) => `${p.width}|${p.closed}|${p.curve ?? ''}|${p.points.map((q) => q.join(',')).join(' ')}`)
    .join(';');
}

function sameList<T>(a: readonly T[], b: readonly T[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** A chunk's plant matrices in a seeded random order, so drawing only the first n thins them evenly. */
const EMPTY = new Float32Array(0);

/**
 * A chunk's plants' `envFade` values, in their drawing order: rank (the middle of each one's share, so the first n of
 * them are the ones with rank under n / count), the kind's range, the share kept near and at the range.
 */
export function fadeData(count: number, f: { range: number; density: number; far: number }): Float32Array {
  const out = new Float32Array(count * 4);
  for (let i = 0, k = 0; i < count; i++, k += 4) {
    out[k] = (i + 0.5) / count;
    out[k + 1] = f.range;
    out[k + 2] = f.density;
    out[k + 3] = f.far;
  }
  return out;
}

function shuffled(matrices: readonly number[], seed: string): Float32Array {
  const n = matrices.length / 16;
  const order = Array.from({ length: n }, (_, i) => i);
  const rand = seeded(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const out = new Float32Array(matrices.length);
  order.forEach((from, to) => {
    for (let k = 0; k < 16; k++) out[to * 16 + k] = matrices[from * 16 + k]!;
  });
  return out;
}

/** Whether a floor, wall or block sits on the ground at a point (plants there would poke through). */
function coverage(boxes: readonly WorldBox[]): (x: number, y: number, z: number) => boolean {
  const cell = 8;
  const grid = new Map<string, { min: [number, number, number]; max: [number, number, number] }[]>();
  for (const b of boxes) {
    if (b.kind === 'barrier') continue;
    const bb = boxBounds(b);
    for (let gx = Math.floor(bb.min[0] / cell); gx <= Math.floor(bb.max[0] / cell); gx++) {
      for (let gz = Math.floor(bb.min[2] / cell); gz <= Math.floor(bb.max[2] / cell); gz++) {
        const k = `${gx}:${gz}`;
        let list = grid.get(k);
        if (!list) grid.set(k, (list = []));
        list.push(bb);
      }
    }
  }
  return (x, y, z) => {
    for (const bb of grid.get(`${Math.floor(x / cell)}:${Math.floor(z / cell)}`) ?? []) {
      if (x >= bb.min[0] - 0.3 && x <= bb.max[0] + 0.3 && z >= bb.min[2] - 0.3 && z <= bb.max[2] + 0.3 && bb.min[1] < y + 1 && bb.max[1] > y - 0.5) return true;
    }
    return false;
  };
}

function seeded(text: string): () => number {
  const s = stream(text);
  return () => s.next();
}

/** A seeded random stream whose state can be read and set (place() keeps it where each run of cells starts, to skip runs). */
function stream(text: string): { h: number; next(): number } {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return {
    h,
    next() {
      let v = this.h;
      v = Math.imul(v ^ (v >>> 15), 2246822507);
      v = Math.imul(v ^ (v >>> 13), 3266489909);
      v ^= v >>> 16;
      this.h = v;
      return (v >>> 0) / 4294967296;
    },
  };
}
