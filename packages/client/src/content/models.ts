import type { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import type { Matrix } from '@babylonjs/core/Maths/math.vector';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { MultiMaterial } from '@babylonjs/core/Materials/multiMaterial';
import type { Material } from '@babylonjs/core/Materials/material';
import '@babylonjs/core/Meshes/meshLODLevel';
import '@babylonjs/core/Meshes/instancedMesh';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { LoadOrder } from './loadOrder.ts';
import { freeIfSceneGone } from './sceneGone.ts';
import { RETRY_DELAYS_MS, madeLater, retrying } from './retryLoad.ts';
// Side-effect import: registers the glTF 2.0 loader plugin.
import './gltf.ts';
import { THROWABLE_DEFS } from '@tiletrigger/shared';
import type { MountDef } from '@tiletrigger/shared';
import { loadWeaponTable } from '../weaponTableLoader.ts';
import { SHAPE_TONES, mountShape, weaponShape, type HullShape } from './standInShapes.ts';
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { GLB, versioned } from '../assetUrl.ts';
import { applyPropSurfaces } from './propSurfaces.ts';
import { applyLampPanes, panesOf } from './lampPanes.ts';
import { lodWithHysteresis, propLodEdges, viewZoom } from '../game/propLod.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { parkSource } from './parked.ts';
import { enterMaterials } from './loadedMaterials.ts';
import { GLTFLoaderAnimationStartMode } from '@babylonjs/loaders/glTF/glTFFileLoader';
import { measureSkinned, withSourceBounds, withoutBounds } from './pointCache.ts';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';

/**
 * A model's file loaded with its first clip not started (the loader's own way): only the copies move. Playing, the hidden
 * original was animated every picture, and every sheep thrown was copied in another moment of its trot, so none was
 * measured or sized as the last.
 */
const STILL_GLB = { ...GLB, pluginOptions: { gltf: { animationStartMode: GLTFLoaderAnimationStartMode.NONE } } };

/** A weapon's stand-in made from its own points (standInShapes.ts), by its id. */
const SHAPE = 'procedural/shape/';
/** A vehicle's, made from its own box, by its id. */
const HULL = 'procedural/hull/';

/** The vehicles' stand-ins, by the model each is for. */
function mountStandIns(defs: readonly MountDef[]): Record<string, string> {
  // (Turrets and sentries: a weapon names the same model, and has its shape: MODEL_FALLBACKS.)
  return Object.fromEntries(defs.filter((d) => d.model.startsWith('vehicles/')).flatMap((d) => [[d.model, d.fallback ?? `${HULL}${d.id}`], ...(d.wheels ? [[d.wheels.model, 'procedural/tire']] : [])]));
}

/**
 * A vehicle's model that can't be had is drawn as a block hull (standInShapes.ts; its own `fallback` if it names one), its
 * tires as plain ones. The vehicle
 * table loads only then (or with the match): it is not in the menu's first JS (docs/LOADING.md, "The budget").
 */
let mountFallbacks: Promise<Readonly<Record<string, string>>> | undefined;
export const mountModelFallbacks = (): Promise<Readonly<Record<string, string>>> =>
  (mountFallbacks ??= import('@tiletrigger/shared/mountTable').then(({ MOUNT_DEFS }) => mountStandIns(Object.values(MOUNT_DEFS)))).catch((e: unknown) => {
    mountFallbacks = undefined;
    throw e;
  });

/** Base URL of built content (packages/client/public/models). */
/** Skinned throwable models drawn at a set height (content/throwables.json `view.fit`), by path. */
const FIT_HEIGHTS = new Map<string, number>(Object.values(THROWABLE_DEFS).flatMap((t) => (t.view?.fit ? [[t.view.model, t.view.fit] as const] : [])));

export const MODEL_BASE = `${import.meta.env.BASE_URL}models/`;

/**
 * Per-scene cache of loaded GLB models. Each model loads once into an
 * AssetContainer; callers get independent instances (cheap clones sharing
 * geometry and materials).
 */
export class ModelLibrary {
  private readonly containers = new Map<string, Promise<AssetContainer>>();

  /**
   * Files that failed every try and what is drawn for them instead (`load`): the stand-in is kept under its own name,
   * never under the right one's, so the right file can still come in (`whenRight`). `error`: how it failed; `coming`:
   * the file's own later tries, still going on behind a stand-in that showed before them (`inPlay`).
   */
  private readonly standing = new Map<string, { as: string; error: unknown; coming?: Promise<AssetContainer> }>();
  /** The path each loaded container was built from: a copy of a stand-in knows it is one. */
  private readonly fileOf = new WeakMap<AssetContainer, string>();
  /** Copies drawn from a stand-in: the file asked for, and the one they were made from. */
  private readonly standIns = new WeakMap<TransformNode, { path: string; as: string }>();
  /** Who swaps their stand-in once the right file is in, by that file; `asking` while it is asked for. */
  private readonly swaps = new Map<string, { list: { wanted: () => boolean; again: () => void }[]; asking: boolean }>();

  /** Files tried again (retryLoad.ts), those that came in on a retry, and those that failed every try (tests, reports). */
  readonly loadStats = { retried: 0, recovered: [] as string[], failed: [] as string[] };

  /** A match's download order (GameView): models wait behind the characters' files while they load first (loadOrder.ts). */
  order: Pick<LoadOrder, 'other'> | null = null;

  constructor(private readonly scene: Scene) {}

  /**
   * The loading screen is down: a stand-in made in code (it can't fail) shows as soon as a try of its file has failed,
   * with the other tries going on behind it, instead of empty hands for 20 s and more. Behind the loading screen, and
   * for a stand-in that is a file too, all the tries come first.
   */
  inPlay = false;

  /** The scene its models are for has gone: nothing more is made (retryLoad.ts madeLater). */
  get over(): boolean {
    return this.scene.isDisposed;
  }

  /** `path` is relative to public/models, or to public itself for placeable props, kit props, creatures and the city kit ("props/…", "kit/…", "creatures/…", "city/…"). */
  /**
   * `soon`: the match's own guns, before the other guns and vehicles (rank 0, with the map's pieces); `'spawn'`: a
   * structure in view of a spawn, ahead of everything but the characters (rank -1: game/spawnView.ts).
   */
  load(path: string, soon: boolean | 'spawn' = false): Promise<AssetContainer> {
    let p = this.containers.get(path);
    if (!p) {
      // Its stand-in is up: that one, until the right file has come in (whenRight).
      const standing = this.standing.get(path);
      if (standing) return this.load(standing.as, soon);
      let early!: (c: AssetContainer) => void;
      const first = new Promise<AssetContainer>((r) => (early = r));
      let over = false;
      const file = this.own(path, soon, (error) => void this.standInNow(path, error, file, () => !over && this.containers.get(path) === mine).then((c) => c && early(c), () => undefined));
      // Models from pack downloads (content/guns.json) fall back to the ones they replaced (a weapon's: from the
      // weapon table, which the menu loads apart: weaponTableLoader.ts).
      const right = file.finally(() => (over = true)).catch(async (e: unknown) => {
        // (Its stand-in is up since an earlier try.)
        const up = this.standing.get(path);
        if (up) return this.load(up.as);
        const fallback = await this.standInFor(path);
        if (!fallback) throw e;
        const c = await this.load(fallback);
        this.standing.set(path, { as: fallback, error: e });
        if (this.containers.get(path) === mine) this.containers.delete(path);
        return c;
      });
      // Still failing: forgotten, so the next ask (a respawn, a pickup, a later copy) tries it afresh.
      const mine = (p = Promise.race([right, first]));
      p.catch(() => (this.loadStats.failed.push(path), this.containers.get(path) === mine && this.containers.delete(path)));
      this.containers.set(path, p);
    }
    return p;
  }

  /**
   * A try of `path` failed and more are to come (`file`): in play, its stand-in from now on if that is made in code,
   * else null. The file is put in its place the moment one of them brings it. `waiting`: they still go on, for `load`.
   */
  private async standInNow(path: string, error: unknown, file: Promise<AssetContainer>, waiting: () => boolean): Promise<AssetContainer | null> {
    if (!this.inPlay) return null;
    const as = await this.standInFor(path);
    if (!as?.startsWith('procedural/')) return null;
    const c = await this.load(as);
    if (this.scene.isDisposed || this.standing.has(path) || !waiting()) return null;
    const coming = file.then((right) => (this.rightIsIn(path, right), right));
    coming.catch(() => undefined);
    this.standing.set(path, { as, error, coming });
    this.containers.delete(path);
    return c;
  }

  /** What is drawn for `path` when it can't be had: a weapon's stand-in, or a vehicle's. */
  private async standInFor(path: string): Promise<string | undefined> {
    return (await loadWeaponTable().catch(() => null))?.MODEL_FALLBACKS[path] ?? (await mountModelFallbacks().catch(() => null))?.[path];
  }

  /** The file a stand-in stood for has come: every copy from now on is made from it. */
  private rightIsIn(path: string, c: AssetContainer): void {
    if (!this.standing.delete(path)) return;
    this.containers.set(path, Promise.resolve(c));
    if (!this.loadStats.recovered.includes(path)) this.loadStats.recovered.push(path);
  }

  /** The file itself, with its own tries (retryLoad.ts); no stand-in. `failed`: told of each failed try but the last. */
  private own(path: string, soon: boolean | 'spawn' = false, failed?: (e: unknown) => void): Promise<AssetContainer> {
    const known = (c: AssetContainer) => (this.fileOf.set(c, path), c);
    if (path.startsWith(SHAPE)) return loadWeaponTable().then(({ getWeapon }) => known(proceduralModel(this.scene, path, { boxes: weaponShape(getWeapon(path.slice(SHAPE.length))) })));
    if (path.startsWith(HULL)) return import('@tiletrigger/shared/mountTable').then(({ MOUNT_DEFS }) => known(proceduralModel(this.scene, path, mountShape((MOUNT_DEFS as Readonly<Record<string, MountDef>>)[path.slice(HULL.length)]!))));
    if (path.startsWith('procedural/')) return Promise.resolve(known(proceduralModel(this.scene, path)));
    // Behind a match's characters while they load first (loadOrder.ts).
    const own = /^(props|kit|creatures|city|packs|env)\//.test(path);
    const url = versioned(own ? `${import.meta.env.BASE_URL}${path}` : `${MODEL_BASE}${path}`);
    // (The map's own pieces, and what `soon` asks for: the match's own guns, before the other guns and vehicles.) One whose turn comes after the scene went (the match left
    // while it waited) loads nothing: a promise that never settles, so nothing builds into the dead scene.
    const start = () => (this.scene.isDisposed ? new Promise<AssetContainer>(() => {}) : LoadAssetContainerAsync(url, this.scene, FIT_HEIGHTS.has(path) && perfOn('skinbounds') ? STILL_GLB : GLB));
    // A failed file is tried again (retryLoad.ts): the first try in its turn of the download order, a retry at once
    // (it has had its turn; queued again, it waited behind every character still loading).
    let tries = 0;
    const stats = this.loadStats;
    const attempt = () => (tries++ ? (stats.retried++, start()) : this.order ? this.order.other(start, soon === 'spawn' ? -1 : own || soon ? 0 : 1) : start());
    const told = () =>
      attempt().catch((e: unknown) => {
        if (tries <= RETRY_DELAYS_MS.length) failed?.(e);
        throw e;
      });
    return retrying(told, () => !this.scene.isDisposed).then(async (c) => {
      if (tries > 1) stats.recovered.push(path);
      // The scene went while the file loaded: free it now (sceneGone.ts) and make nothing more in that scene.
      if (this.scene.isDisposed) return freeIfSceneGone(this.scene)(c);
      this.lods.set(path, takeLods(c));
      // Kit props carry their surfaces (tools/content/surfaces.mjs; the generated kit families, tools/content/kitprops.mjs,
      // the same material extras): shared detail maps on their materials.
      if (path.startsWith('props/') || path.startsWith('kit/')) applyPropSurfaces(c, this.scene);
      // Our street lamps' glass shines from dusk to dawn (lampPanes.ts).
      if (path.startsWith('kit/')) applyLampPanes(c, this.scene);
      // Environment species drawn as props (MapMaker, and the game without ?env=1) take the environment's
      // materials: the shared bark, rock and leaf pictures. Loaded on demand, so the menu never carries them.
      if (path.startsWith('env/')) (await import('../environment/envMaterials.ts')).applyEnvMaterials(c, this.scene);
      // Weapons with their own metal and roughness reflect a soft gradient in the map's light (bare metal drew black).
      if (path.startsWith('guns/') && c.materials.some((m) => (m as { metallicTexture?: unknown }).metallicTexture)) (await import('../game/weaponFinish.ts')).finishWeapons(c, this.scene);
      return known(c);
    });
  }

  /**
   * `copy` was drawn from a stand-in: `again` is called once the file it stands for is in (at once if it is by now),
   * so whoever drew it draws it anew. The file is asked for at madeLater's times, once for everybody, as long as somebody
   * still wants it (`wanted`: false once the copy has gone) and the scene is up. Does nothing for a copy of the right file.
   */
  whenRight(copy: TransformNode, wanted: () => boolean, again: () => void): void {
    const path = this.standIns.get(copy)?.path;
    if (!path) return;
    let s = this.swaps.get(path);
    if (!s) this.swaps.set(path, (s = { list: [], asking: false }));
    s.list.push({ wanted, again });
    if (!s.asking) void this.askAgain(path, s);
  }

  private async askAgain(path: string, s: { list: { wanted: () => boolean; again: () => void }[]; asking: boolean }): Promise<void> {
    s.asking = true;
    const wanted = () => !this.scene.isDisposed && (s.list = s.list.filter((x) => x.wanted())).length > 0;
    const standing = this.standing.get(path);
    // (The first of madeLater's tries is the one that failed already, or the file's own that still go on: the stand-in
    // is up since.)
    const c = standing ? await madeLater((n) => (n ? this.own(path) : (standing.coming ?? Promise.reject(standing.error))), wanted).catch(() => null) : null;
    s.asking = false;
    if (this.scene.isDisposed) return;
    // (Nobody wants it any more: let go, with the memory of a sharper copy's maps.)
    // (One that its own tries brought is in its place already, and stays like any other.)
    if (c && this.standing.has(path)) {
      if (wanted()) this.rightIsIn(path, c);
      else c.dispose();
    }
    // Still missing: the stand-in stays, and the next copy made from it has the file asked for once more, for all.
    if (this.standing.has(path)) return void (s.list.length || this.swaps.delete(path));
    this.swaps.delete(path);
    for (const x of s.list) if (x.wanted()) x.again();
  }

  /** The stand-in `copy` was made from, or null for a copy of the file that was asked for. */
  drawnAs(copy: TransformNode): string | null {
    return this.standIns.get(copy)?.as ?? null;
  }

  /** The file drawn for `path` now: its stand-in (or that one's own), or itself. */
  private standingAs(path: string): string {
    let as = path;
    for (let s = this.standing.get(as); s; s = this.standing.get(as)) as = s.as;
    return as;
  }

  /** The file `path` is drawn from now, for the container that came for it (its stand-in's, or its own). */
  private drawnFrom(path: string, c: AssetContainer): string {
    return this.fileOf.get(c) ?? path;
  }

  /** `node` is a copy asked for as `path` and made from `as` (whenRight, attachLods). */
  private noteStandIn(node: TransformNode, path: string, as: string): TransformNode {
    if (as !== path) this.standIns.set(node, { path, as });
    return node;
  }

  /**
   * Drop a loaded model and free what it holds on the GPU (the sharper held copy of a gun you no longer carry: its
   * 2048 px maps are most of a held gun's video memory). Its copies must be disposed first; loading it again
   * fetches it again.
   */
  release(path: string): void {
    const p = this.containers.get(path);
    if (!p) return;
    this.containers.delete(path);
    void p.then(
      (c) => c.dispose(),
      () => undefined,
    );
  }

  /**
   * Every model let go, with what it holds on the GPU (MapMaker left for the menu: EditorView.dropLoaded). Its copies must
   * be disposed first. One still coming in goes when it is there; asked for again, a model loads again.
   */
  clear(): void {
    const none = () => undefined;
    const sources = (list: readonly Mesh[] | null) => {
      for (const m of list ?? []) {
        if (m.isDisposed()) continue;
        for (const l of [...m.getLODLevels()]) l.mesh?.dispose(false, false);
        m.dispose(false, false);
      }
    };
    for (const p of this.whole.values()) void p.then((m) => (m?.material instanceof MultiMaterial && m.material.dispose(), m && sources([m])), none);
    for (const p of this.merged.values()) void p.then(sources, none);
    for (const p of this.containers.values()) void p.then((c) => c.dispose(), none);
    for (const s of this.standing.values()) void s.coming?.then((c) => c.dispose(), none);
    for (const kept of [this.whole, this.merged, this.containers, this.standing, this.swaps, this.lods, this.lodSources, this.atlasKinds]) kept.clear();
  }

  private readonly merged = new Map<string, Promise<Mesh[] | null>>();
  /** Lower levels of detail a model carries (tools/content/nature.mjs), taken out of its container by `load`. */
  private readonly lods = new Map<string, LodLevel[]>();

  /**
   * The lightest mesh level of a loaded model (not its impostor card), in the model's space, or null when it
   * has none: terrain plants draw thousands of a plant, so they use it.
   */
  lightestLod(path: string): LodLevel | null {
    return (this.lods.get(path) ?? []).filter((l) => !l.billboard).at(-1) ?? null;
  }

  /**
   * A static copy of a model (placed props in the game): GPU instances of
   * the model with its meshes merged per material, so a model of many parts
   * (a dresser of drawers, a kitchen) is one draw per material for every copy
   * on the map, and one mesh per material for the scene to look at. Falls
   * back to `instantiate` (instanced) for models that animate, skin or morph.
   */
  async instantiateStatic(path: string, name: string): Promise<TransformNode> {
    const sources = await this.staticSources(path);
    if (this.scene.isDisposed) return this.gone(name);
    if (!sources) return this.instantiate(path, name, true);
    const root = new TransformNode(name, this.scene);
    for (const src of sources) {
      const inst = src.createInstance(`${name}_${src.name}`);
      // An instance starts at its source's place (parked far below): it sits at the model's origin instead.
      inst.position.setAll(0);
      inst.parent = root;
      inst.isPickable = false;
    }
    return root;
  }

  /**
   * A static model's meshes merged per material (in the model's own space, parked out of sight; the first carries the
   * model's levels of detail), or null for models that animate, skin or morph: instance sources, and what the game's
   * prop batches (game/propBatches.ts) copy their geometry from.
   */
  staticSources(path: string): Promise<Mesh[] | null> {
    if (this.standing.has(path)) return this.staticSources(this.standingAs(path));
    let p = this.merged.get(path);
    if (!p) {
      // A file that didn't load is a failure (passed on, and forgotten so a later ask tries it again, as `load` does), not
      // a model that can't be merged: copied unmerged, it would only be loaded again and fail again.
      p = this.load(path).then((c) => {
        if (this.scene.isDisposed) return null;
        // Its stand-in came: merged under that one's name, and nothing kept under this one.
        if (this.standing.has(path)) {
          if (this.merged.get(path) === mine) this.merged.delete(path);
          return this.staticSources(this.standingAs(path));
        }
        return this.mergeModel(path, c).catch(() => null);
      });
      const mine = p;
      p.catch(() => this.merged.get(path) === mine && this.merged.delete(path));
      this.merged.set(path, p);
    }
    return p;
  }

  private readonly whole = new Map<string, Promise<Mesh | null>>();

  /**
   * A static copy of a model as ONE GPU instance: of the model merged into a single mesh with a part per material
   * (a multi-material), where `instantiateStatic` makes an instance per material. The draws are the same (one per
   * material for every copy); the scene looks at one mesh per copy instead of three to five (a crowd's held guns
   * and the pickups' models: round 3 of docs/PERF_96.md). Models that can't be merged are copied as
   * `instantiateStatic` does.
   */
  async instantiateWhole(path: string, name: string): Promise<TransformNode> {
    // (A file that didn't load fails here. A stand-in is merged and kept under its own name.)
    await this.staticSources(path);
    const as = this.standingAs(path);
    return this.noteStandIn(await this.wholeCopy(as, name), path, as);
  }

  private async wholeCopy(path: string, name: string): Promise<TransformNode> {
    let p = this.whole.get(path);
    if (!p) {
      // (A file that didn't load fails here, and is tried again by the next ask: `staticSources`.)
      p = this.staticSources(path).then((sources) => {
        try {
          return this.mergeWhole(path, sources);
        } catch {
          return null;
        }
      });
      const mine = p;
      p.catch(() => this.whole.get(path) === mine && this.whole.delete(path));
      this.whole.set(path, p);
    }
    const src = await p;
    if (this.scene.isDisposed) return this.gone(name);
    if (!src) return this.instantiateStatic(path, name);
    const root = new TransformNode(name, this.scene);
    const inst = src.createInstance(`${name}_${src.name}`);
    // An instance starts at its source's place (parked far below): it sits at the model's origin instead.
    inst.position.setAll(0);
    inst.parent = root;
    inst.isPickable = false;
    return root;
  }

  /** The static sources (one per material) as one mesh with a sub-mesh each, parked out of sight; one source as it is. */
  private mergeWhole(path: string, sources: Mesh[] | null): Mesh | null {
    if (!sources?.length) return null;
    if (sources.length === 1) return sources[0]!;
    if (new Set(sources.map((m) => m.sideOrientation)).size > 1) return null;
    const datas = sources.map((m) => VertexData.ExtractFromMesh(m, true, true));
    // A part drawn without an index list (some converted guns: the Sawed-Off, the old Auto Shotgun) gets a plain
    // one: merged without it, the whole model had no triangles to draw and its pickup showed only the ring
    // (owner, 2026-11-12: "I only see the yellow glow").
    for (const d of datas) {
      const n = (d.positions?.length ?? 0) / 3;
      if (!d.indices?.length && n > 0) d.indices = Array.from({ length: n }, (_, i) => i);
    }
    // Each part's size, before the merge (it merges into the first part's data).
    const sizes = datas.map((d) => [(d.positions?.length ?? 0) / 3, d.indices?.length ?? 0] as const);
    const total = sizes.reduce((n, [v]) => n + v, 0);
    const merged = datas[0]!.merge(datas.slice(1), total > 65535, false, false, true);
    const mesh = new Mesh(`whole_${path}`, this.scene);
    merged.applyToMesh(mesh, false);
    // A part per material, in the order the parts were merged (each part's vertices and indices follow the last's).
    mesh.subMeshes = [];
    let v0 = 0;
    let i0 = 0;
    sizes.forEach(([vc, ic], k) => {
      new SubMesh(k, v0, vc, i0, ic, mesh);
      v0 += vc;
      i0 += ic;
    });
    const multi = new MultiMaterial(`whole_${path}_mat`, this.scene);
    multi.subMaterials = sources.map((m) => m.material);
    mesh.material = multi;
    mesh.sideOrientation = sources[0]!.sideOrientation;
    mesh.hasVertexAlpha = sources.some((m) => m.hasVertexAlpha);
    mesh.isPickable = false;
    // Parked out of sight: only its instances draw (and out of the match's mesh walk: content/parked.ts).
    mesh.position.y = -10000;
    mesh.freezeWorldMatrix();
    parkSource(mesh);
    return mesh;
  }

  /** One material per atlas kind (scene-wide): the first of its kind loaded stands for all of them. */
  private readonly atlasKinds = new Map<string, Material>();

  /**
   * The material `mat` draws as: the one shared by its atlas kind (extras `atlas`, written by tools/content/prop-atlas.mjs;
   * the generated kit families' materials, which carry their colours in their vertices already, by what they are:
   * name, surface and factors), or itself.
   */
  private atlasMaterial(mat: Material | null): Material | null {
    const key = mat ? atlasKind(mat) : null;
    if (!key || !mat) return mat;
    const shared = this.atlasKinds.get(key);
    if (shared) return shared;
    this.atlasKinds.set(key, mat);
    return mat;
  }

  /** The model's meshes merged per material (in the model's own space), parked out of sight as instance sources. */
  private async mergeModel(path: string, container: AssetContainer): Promise<Mesh[] | null> {
    if (container.animationGroups.length || container.skeletons.length) return null;
    enterMaterials(this.scene, container.materials);
    const inst = container.instantiateModelsToScene((n) => `static_${n}`, false, { doNotInstantiate: true });
    const holder = new TransformNode(`static_${path}`, this.scene);
    for (const n of inst.rootNodes) n.parent = holder;
    const meshes = holder.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
    const groups = new Map<Material | null, Mesh[]>();
    let ok = meshes.length > 0;
    // A prop's materials of one atlas kind (tools/content/prop-atlas.mjs) are one material, shared by every model of
    // the pack with that kind: one draw per kind, and props of the pack can merge where they stand together.
    const atlas = /^(props|kit)\//.test(path) && perfOn('propatlas');
    for (const m of meshes) {
      if (m.skeleton || m.morphTargetManager || m.hasThinInstances || !m.getIndices()) ok = false;
      const material = atlas ? this.atlasMaterial(m.material) : m.material;
      let g = groups.get(material);
      if (!g) groups.set(material, (g = []));
      g.push(m);
    }
    // Faces' winding must agree within a merged mesh (the import mirrors the model, and marks which way its faces turn).
    if (ok && new Set(meshes.map((m) => m.sideOrientation)).size > 1) ok = false;
    const out: Mesh[] = [];
    if (ok) {
      holder.computeWorldMatrix(true);
      let i = 0;
      for (const [material, group] of groups) {
        const datas = group.map((m) => {
          m.computeWorldMatrix(true);
          const d = VertexData.ExtractFromMesh(m, true, true);
          // Into the model's space (flipping faces where a part is mirrored).
          d.transform(m.getWorldMatrix());
          return d;
        });
        const total = datas.reduce((n, d) => n + (d.positions?.length ?? 0) / 3, 0);
        let data: VertexData;
        try {
          data = datas.length > 1 ? datas[0]!.merge(datas.slice(1), total > 65535, false, false, true) : datas[0]!;
        } catch {
          ok = false;
          break;
        }
        const mesh = new Mesh(`static_${path}_${i++}`, this.scene);
        data.applyToMesh(mesh, false);
        mesh.material = material;
        mesh.sideOrientation = group[0]!.sideOrientation;
        mesh.hasVertexAlpha = group.some((m) => m.hasVertexAlpha);
        mesh.isPickable = false;
        // Parked out of sight: only its instances draw (and out of the match's mesh walk: content/parked.ts).
        mesh.position.y = -10000;
        mesh.freezeWorldMatrix();
        parkSource(mesh);
        out.push(mesh);
      }
    }
    holder.dispose(false, false);
    if (!ok) {
      for (const m of out) m.dispose(false, false);
      return null;
    }
    // Levels of detail (one-material models only: every level is one mesh): GPU instances pick theirs by distance,
    // from where the copy is small on screen, with hysteresis (game/propLod.ts; the prop batches read the written
    // distance, `lodAuthored`, and size each copy themselves). Only placed props: models with a picture card (plants)
    // and held guns (a crowd's, guns.json `lod`) keep their written distances.
    const levels = this.lods.get(path) ?? [];
    if (out.length === 1 && levels.length) {
      const bb = out[0]!.getBoundingInfo().boundingBox;
      const sized = /^(props|kit)\//.test(path) && !levels.some((l) => l.billboard);
      const edges = !sized ? [0, ...levels.map((l) => l.distance)] : propLodEdges([0, ...levels.map((l) => l.distance)], bb.maximum.subtract(bb.minimum).length() / 2);
      let i = 0;
      for (const l of levels) {
        const lod = new Mesh(`static_${path}_lod${++i}`, this.scene);
        l.data.applyToMesh(lod, false);
        // Its level's material is its own copy of the full-detail one: the atlas shares it too.
        lod.material = atlas ? this.atlasMaterial(l.material) : l.material;
        lod.sideOrientation = l.billboard ? out[0]!.sideOrientation : l.sideOrientation;
        if (l.billboard) lod.billboardMode = Mesh.BILLBOARDMODE_Y;
        lod.isPickable = false;
        lod.position.y = -10000;
        // (A turning picture card's matrix is worked out each frame it is drawn: not frozen.)
        if (!l.billboard) lod.freezeWorldMatrix();
        parkSource(lod);
        lod.metadata = { lodAuthored: l.distance };
        out[0]!.addLODLevel(edges[i]!, lod);
      }
      lodWithHysteresis(out[0]!);
    }
    return out;
  }

  private readonly lodSources = new Set<string>();

  /**
   * GPU instances of a one-mesh model that carries lower levels of detail (a weapon held by a crowd, a hero prop
   * copied unmerged): its source mesh gets them as Babylon LOD levels, so each instance picks its own by distance.
   * Plain copies (the first-person gun) stay at full detail.
   */
  private instanceLods(path: string, container: AssetContainer): void {
    if (this.lodSources.has(path)) return;
    this.lodSources.add(path);
    const levels = (this.lods.get(path) ?? []).filter((l) => !l.billboard);
    const meshes = container.meshes.filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
    const src = meshes[0];
    if (!levels.length || meshes.length !== 1 || !src || src.skeleton || src.morphTargetManager) return;
    src.computeWorldMatrix(true);
    // The levels are in the model's space; the source draws its own geometry under its node's transform.
    const toLocal = src.getWorldMatrix().clone().invert();
    let i = 0;
    for (const l of levels) {
      const data = l.data.clone();
      data.transform(toLocal);
      const lod = new Mesh(`${src.name}_lod${++i}`, this.scene);
      data.applyToMesh(lod, false);
      lod.material = l.material;
      lod.sideOrientation = src.sideOrientation;
      lod.isPickable = false;
      lod.position.y = -10000;
      lod.freezeWorldMatrix();
      parkSource(lod);
      src.addLODLevel(l.distance, lod);
    }
  }

  /**
   * Give a plain copy of a model (`instantiate` without `instanced`: a vehicle) its lower levels of detail: each mesh
   * whose level names it (LodLevel.owner) gets its own level meshes, parented beside it so the copy's paint, charring
   * and hiding reach them too (a level is drawn in its mesh's place, with its mesh's transform). Returns how many were
   * attached. `name` is the name the copy was made with.
   */
  attachLods(path: string, name: string, root: TransformNode, distanceScale = 1): number {
    const levels = (this.lods.get(this.standIns.get(root)?.as ?? path) ?? []).filter((l) => !l.billboard && l.owner);
    let n = 0;
    for (const mesh of root.getChildMeshes(false)) {
      if (!(mesh instanceof Mesh) || !mesh.getTotalVertices()) continue;
      let i = 0;
      for (const l of levels) {
        if (mesh.name !== `${name}_${l.owner!.name}`) continue;
        const lod = new Mesh(`${mesh.name}_lod${++i}`, this.scene);
        l.owner!.data.applyToMesh(lod, false);
        lod.material = mesh.material;
        lod.sideOrientation = mesh.sideOrientation;
        lod.isPickable = false;
        lod.parent = mesh.parent;
        mesh.addLODLevel(l.distance * distanceScale, lod);
        n++;
      }
    }
    return n;
  }

  /**
   * Give a plain copy of a one-mesh model (a gun in another player's hands, its scope) its lower levels of detail, each
   * copy with a choice of its own that doesn't flicker at the line (game/propLod.ts). Called once the copy's muzzle is
   * measured (the levels' points must not count there) and before anything is hung on it. The levels sit beside the
   * mesh under the same node, so scaling, hiding, fading and disposing the gun reach them. Returns the mesh that
   * carries the levels, or null when the model has none (it stays at full detail).
   */
  attachHeldLod(path: string, root: TransformNode): Mesh | null {
    const levels = (this.lods.get(this.standIns.get(root)?.as ?? path) ?? []).filter((l) => !l.billboard);
    const meshes = root.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh && m.getTotalVertices() > 0);
    const mesh = meshes[0];
    if (!levels.length || meshes.length !== 1 || !mesh || mesh.isAnInstance || mesh.skeleton || mesh.getLODLevels().length) return null;
    root.computeWorldMatrix(true);
    // The levels are in the model's space, the mesh draws under its own node's transform.
    const toLocal = mesh.computeWorldMatrix(true).multiply(root.getWorldMatrix().clone().invert()).invert();
    levels.forEach((l, i) => {
      const lod = new Mesh(`${mesh.name}_lod${i + 1}`, this.scene);
      // One buffer for every copy of the gun.
      if (!l.held || l.held.isDisposed()) l.held = heldGeometry(l.data, toLocal, this.scene);
      l.held.applyToMesh(lod);
      lod.material = mesh.material;
      lod.sideOrientation = mesh.sideOrientation;
      lod.isPickable = false;
      lod.parent = mesh.parent;
      lod.position.copyFrom(mesh.position);
      lod.rotationQuaternion = mesh.rotationQuaternion?.clone() ?? null;
      if (!lod.rotationQuaternion) lod.rotation.copyFrom(mesh.rotation);
      lod.scaling.copyFrom(mesh.scaling);
      mesh.addLODLevel(l.distance, lod);
    });
    lodWithHysteresis(mesh, viewZoom);
    return mesh;
  }

  /**
   * A copy asked for in a scene that went (the match left, or MapMaker's Test closed, while its file came in): an empty
   * root, disposed at once. Nothing live is made in the dead scene, and its caller (who checks `isDisposed`, or parents
   * it to a node of that dead scene) gets no rejection to handle and no wait that never ends.
   */
  private gone(name: string): TransformNode {
    const node = new TransformNode(name, this.scene);
    node.dispose();
    return node;
  }

  /**
   * A new copy of the model under its own root node. With `instanced`, its
   * meshes are GPU instances of the first copy (one draw call for all of
   * them; materials can't then differ per copy).
   */
  async instantiate(path: string, name: string, instanced = false): Promise<TransformNode> {
    const container = await this.load(path);
    if (this.scene.isDisposed) return this.gone(name);
    const as = this.drawnFrom(path, container);
    // A skinned model is its own copy (a skeleton to move), never a GPU instance.
    const skinned = container.skeletons.length > 0;
    if (instanced && !skinned) this.instanceLods(as, container);
    enterMaterials(this.scene, container.materials);
    const copy = () => container.instantiateModelsToScene((n) => `${name}_${n}`, false, { doNotInstantiate: !instanced || skinned });
    const fit = FIT_HEIGHTS.get(as);
    // (A copy sized below by its own pose is measured there, once for all that stand alike, not in the copying too: pointCache.ts.)
    const once = skinned && !!fit && perfOn('skinbounds');
    const entries = once ? withoutBounds(copy) : perfOn('copybounds') ? withSourceBounds(copy) : copy();
    const root = new TransformNode(name, this.scene);
    this.noteStandIn(root, path, as);
    const holder = skinned && fit ? new TransformNode(`${name}_fit`, this.scene) : null;
    if (holder) holder.parent = root;
    for (const node of entries.rootNodes) node.parent = holder ?? root;
    // The glTF loader's __root__ is an empty mesh (it turns the model into Babylon's handedness): a plain node
    // does the same without being one more mesh the scene checks for drawing every frame (a map's props had a thousand).
    for (const node of entries.rootNodes) if (node instanceof Mesh && !node.isAnInstance && !node.getTotalVertices() && !node.skeleton && !node.hasThinInstances) asNode(node);
    for (const m of root.getChildMeshes()) m.isPickable = false;
    if (skinned) {
      // Clips wait for whoever draws it to play one (`ModelClips`); its skeleton goes with it.
      for (const g of entries.animationGroups) g.stop();
      for (const m of root.getChildMeshes()) m.alwaysSelectAsActiveMesh = true;
      root.metadata = { ...root.metadata, clips: entries.animationGroups as AnimationGroup[] };
      root.onDisposeObservable.add(() => {
        for (const g of entries.animationGroups) g.dispose();
        for (const sk of entries.skeletons) sk.dispose();
      });
      if (holder && fit) {
        // Sized in its first clip's first moment (below): `fit` metres tall, centred on its bounds like the other throwables' models.
        // Babylon draws a skinned mesh as world matrix x bone matrices x vertices, the mesh node's own scale included
        // (the sheep's rig: centimetre vertices, bones that scale them up, a 0.01 armature above the mesh), so its
        // skinned bounds in world space are what is drawn: size by those as they are (dividing the node's scale back
        // out, as this once did, drew the sheep 7 mm tall).
        // (In its first clip's first moment, the same for every copy: the file's own rest pose stands much taller.)
        const first = once ? entries.animationGroups[0] : undefined;
        if (first) {
          first.start(false, 1, first.from, first.to);
          first.goToFrame(first.from);
          first.stop();
        }
        root.computeWorldMatrix(true);
        for (const sk of entries.skeletons) sk.prepare(true);
        for (const m of root.getChildMeshes()) {
          m.computeWorldMatrix(true);
          if (m.skeleton && once) measureSkinned(m);
          else if (m.skeleton) m.refreshBoundingInfo({ applySkeleton: true, applyMorph: false });
        }
        const { min, max } = holder.getHierarchyBoundingVectors(true);
        const k = fit / Math.max(1e-6, max.y - min.y);
        holder.scaling.setAll(k);
        holder.position.set(-((min.x + max.x) / 2) * k, -((min.y + max.y) / 2) * k, -((min.z + max.z) / 2) * k);
        // Bounds as drawn from here (the fitted size; a culling or picking check reads them).
        for (const m of root.getChildMeshes()) m.computeWorldMatrix(true);
      }
    }
    return root;
  }
}

/** A lower level of detail of a model: its geometry in the model's space, where it takes over, and its material. */
export interface LodLevel {
  data: VertexData;
  /**
   * The full-detail mesh it stands in for (its node's name without `_lod`, when the model has one by that name) and
   * the level's geometry in that mesh's own space: a model of several parts that move (a tank's turret) gives each
   * part its own level (ModelLibrary.attachLods).
   */
  owner?: { name: string; data: VertexData };
  /** Its geometry in its one mesh's own space, shared by the held copies (ModelLibrary.attachHeldLod). */
  held?: Geometry;
  /** Camera distance (m) from which this level is drawn. */
  distance: number;
  material: Material | null;
  sideOrientation: number;
  /** A picture on a card that turns to face the camera about its upright axis (the farthest level). */
  billboard: boolean;
}

/**
 * Take the lower levels of detail out of a loaded model (nodes whose glTF extras carry `lod` and `distance`,
 * written by tools/content/nature.mjs), so everything that copies the model sees only its full-detail mesh.
 */
function takeLods(container: AssetContainer): LodLevel[] {
  const levels: (LodLevel & { lod: number })[] = [];
  for (const m of [...container.meshes]) {
    const extras = (m.metadata?.gltf?.extras ?? m.parent?.metadata?.gltf?.extras) as { lod?: number; distance?: number; billboard?: boolean } | undefined;
    if (!extras?.lod || !(m instanceof Mesh)) continue;
    container.meshes.splice(container.meshes.indexOf(m), 1);
    if (m.getTotalVertices()) {
      m.computeWorldMatrix(true);
      const local = VertexData.ExtractFromMesh(m, true, true);
      const data = VertexData.ExtractFromMesh(m, true, true);
      // Into the model's space, like the merged full-detail mesh (the import mirrors the model).
      data.transform(m.getWorldMatrix());
      // And into its own full-detail mesh's space, when there is one by its name (`<name>_lod`).
      const ownerName = m.name.endsWith('_lod') ? m.name.slice(0, -4) : null;
      const ownerMesh = ownerName ? container.meshes.find((o): o is Mesh => o instanceof Mesh && o.name === ownerName && o.getTotalVertices() > 0) : undefined;
      let owner: LodLevel['owner'];
      if (ownerMesh && ownerName) {
        ownerMesh.computeWorldMatrix(true);
        local.transform(m.getWorldMatrix().multiply(ownerMesh.getWorldMatrix().clone().invert()));
        owner = { name: ownerName, data: local };
      }
      levels.push({ lod: extras.lod, data, distance: extras.distance ?? 50, material: m.material, sideOrientation: m.sideOrientation, billboard: !!extras.billboard, ...(owner ? { owner } : {}) });
    }
    m.parent = null;
    m.dispose(false, false);
  }
  return levels.sort((a, b) => a.lod - b.lod);
}

/** A level's geometry brought into its mesh's own space, as one buffer the copies share (it goes with the last of them). */
function heldGeometry(data: VertexData, toLocal: Matrix, scene: Scene): Geometry {
  const own = data.clone();
  own.transform(toLocal);
  return new Geometry(`held_lod_${scene.getUniqueId()}`, scene, own);
}

/** Swap an empty mesh for a transform node in its place (same transform, same children). */
export function asNode(mesh: Mesh): TransformNode {
  const node = new TransformNode(mesh.name, mesh.getScene());
  node.parent = mesh.parent;
  node.position.copyFrom(mesh.position);
  if (mesh.rotationQuaternion) node.rotationQuaternion = mesh.rotationQuaternion.clone();
  else node.rotation.copyFrom(mesh.rotation);
  node.scaling.copyFrom(mesh.scaling);
  node.setEnabled(mesh.isEnabled(false));
  for (const child of mesh.getChildren()) child.parent = node;
  mesh.dispose(true);
  return node;
}

/**
 * Small models built from boxes in code ("procedural/<name>"), for kit we have
 * no model file for. Built into an AssetContainer so they load like any GLB.
 */
function proceduralModel(scene: Scene, path: string, shape: HullShape = { boxes: [] }): AssetContainer {
  const c = new AssetContainer(scene);
  const material = (name: string, hex: string, emissive = 0) => {
    const m = new StandardMaterial(`${path}_${name}`, scene);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor = new Color3(0.15, 0.15, 0.15);
    if (emissive) m.emissiveColor = Color3.FromHexString(hex).scale(emissive);
    scene.removeMaterial(m);
    c.materials.push(m);
    return m;
  };
  const root = new TransformNode(`${path}_root`, scene);
  scene.removeTransformNode(root);
  c.transformNodes.push(root);
  const box = (name: string, size: [number, number, number], at: [number, number, number], m: StandardMaterial, turn: { tilt?: number; roll?: number } = {}, on: TransformNode = root) => {
    const b = CreateBox(`${path}_${name}`, { width: size[0], height: size[1], depth: size[2] }, scene);
    b.position.set(...at);
    b.rotation.set(turn.tilt ?? 0, 0, turn.roll ?? 0);
    b.material = m;
    b.parent = on;
    scene.removeMesh(b);
    c.meshes.push(b);
  };
  // (The turning parts by the names a tank's model has: mountVisuals.ts mountTurret.)
  const part = (name: string, at: [number, number, number] | undefined, on: TransformNode) => {
    if (!at) return on;
    const n = new TransformNode(name, scene);
    scene.removeTransformNode(n);
    n.position.set(...at);
    n.parent = on;
    c.transformNodes.push(n);
    return n;
  };
  const turret = part('turret', shape.turret, root);
  const parts = { turret, barrel: part('barrel', shape.barrel, turret) };
  const tones = Object.fromEntries([...new Set(shape.boxes.map((b) => b.tone))].map((t) => [t, material(t, SHAPE_TONES[t])]));
  for (const b of shape.boxes) box(b.name, b.size, b.at, tones[b.tone]!, b, b.on ? parts[b.on] : root);
  if (path === 'procedural/tire') {
    // Any vehicle's tire (its axle along z, as the tire model's; mountVisuals.ts sizes it), eight-sided.
    const rubber = material('rubber', '#1d1f22');
    const hub = material('hub', '#6a7078');
    for (const roll of [0, Math.PI / 4]) box(`tread${roll ? 2 : 1}`, [0.92, 0.38, 0.4], [0, 0, 0], rubber, { roll });
    for (const roll of [0, Math.PI / 4]) box(`tread${roll ? 4 : 3}`, [0.38, 0.92, 0.4], [0, 0, 0], rubber, { roll });
    box('hub', [0.3, 0.3, 0.42], [0, 0, 0], hub);
  }
  if (path === 'procedural/frag') {
    // The frag's stand-in: a dark round body with a light lever on top (guns/frag.glb).
    const body = material('body', '#3f4a38');
    const steel = material('steel', '#8b9198');
    box('body', [0.07, 0.066, 0.05], [0, -0.012, 0], body);
    box('body2', [0.05, 0.066, 0.07], [0, -0.012, 0], body);
    box('body3', [0.056, 0.086, 0.056], [0, -0.012, 0], body);
    box('fuse', [0.026, 0.03, 0.026], [0, 0.04, 0], steel);
    box('lever', [0.014, 0.075, 0.006], [0, 0.016, 0.04], steel);
  }
  if (path === 'procedural/spear') {
    // A wooden shaft with a bound grip and an iron head, pointing along +z: the Spear's fallback, laid out like its
    // model (guns/obsidian_spear.glb: 2 m, centred, the grip at z -0.35).
    const wood = material('wood', '#8a6238');
    const iron = material('iron', '#a7adb4', 0.1);
    const wrap = material('wrap', '#4a3624');
    box('shaft', [0.03, 0.03, 1.72], [0, 0, -0.14], wood);
    box('grip', [0.04, 0.04, 0.18], [0, 0, -0.35], wrap);
    box('head', [0.06, 0.012, 0.2], [0, 0, 0.8], iron);
    box('tip', [0.03, 0.012, 0.08], [0, 0, 0.94], iron);
  }
  if (path === 'procedural/builder') {
    // Fort Wars Builder: a claw hammer with a steel head and a taped wooden handle, held like a pistol.
    const wood = material('wood', '#9a6b3f');
    const steel = material('steel', '#9aa3ab', 0.08);
    const tape = material('tape', '#d8a630', 0.2);
    box('handle', [0.035, 0.035, 0.34], [0, 0, 0.05], wood);
    box('grip', [0.042, 0.042, 0.12], [0, 0, -0.06], tape);
    box('head', [0.05, 0.05, 0.16], [0, 0.03, 0.23], steel);
    box('face', [0.06, 0.06, 0.03], [0, 0.03, 0.31], steel);
    box('claw', [0.03, 0.025, 0.08], [0, 0.07, 0.16], steel);
  }
  if (path === 'procedural/medkit') {
    // A white first-aid case with a red cross and a dark handle, held like a pistol (barrel along +z).
    const white = material('white', '#eeeeea');
    const red = material('red', '#d8262c', 0.35);
    const dark = material('dark', '#2a2d33');
    box('case', [0.2, 0.15, 0.26], [0, 0, 0.05], white);
    box('crossV', [0.04, 0.11, 0.005], [0, 0, -0.083], red);
    box('crossH', [0.11, 0.04, 0.005], [0, 0, -0.083], red);
    box('crossV2', [0.205, 0.11, 0.04], [0, 0, 0.05], red);
    box('handle', [0.05, 0.03, 0.1], [0, 0.09, 0.05], dark);
  }
  if (path === 'procedural/emp') {
    // The EMP Pulse Disruptor's stand-in: a stocked emitter whose muzzle is an open ring in three arcs (barrel along +z).
    const shell = material('shell', '#3a3f46');
    const dark = material('dark', '#1f2327');
    const line = material('line', '#5fd0e6');
    box('body', [0.09, 0.11, 0.4], [0, 0.03, -0.02], shell);
    box('neck', [0.05, 0.05, 0.12], [0, 0.04, 0.23], dark);
    box('stock', [0.05, 0.1, 0.2], [0, 0, -0.32], dark);
    box('grip', [0.04, 0.12, 0.05], [0, -0.08, -0.13], dark);
    box('strip', [0.095, 0.012, 0.3], [0, 0.05, 0], line);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      box(`arc${i}`, [0.055, 0.055, 0.03], [Math.cos(a) * 0.07, 0.04 + Math.sin(a) * 0.07, 0.32], dark);
    }
  }
  if (path === 'procedural/foam_cannon') {
    // The Barrier Foam Cannon's stand-in: a stocked launcher, a wide open muzzle, two tanks under it (barrel along +z).
    const shell = material('shell', '#d9d6cc');
    const dark = material('dark', '#2f3338');
    const orange = material('orange', '#c8742c');
    const cyan = material('cyan', '#4a9fae');
    box('body', [0.1, 0.12, 0.44], [0, 0.03, 0], shell);
    box('muzzle', [0.17, 0.17, 0.12], [0, 0.04, 0.3], dark);
    box('stock', [0.05, 0.1, 0.2], [0, 0, -0.32], dark);
    box('grip', [0.04, 0.12, 0.05], [0, -0.08, -0.17], dark);
    box('tankA', [0.055, 0.09, 0.2], [-0.03, -0.08, 0.1], orange);
    box('tankB', [0.055, 0.09, 0.2], [0.03, -0.08, 0.1], cyan);
  }
  return c;
}

/**
 * A prop material's atlas kind (null: drawn on its own): extras `atlas` from the prop build (tools/content/prop-atlas.mjs),
 * or, for an untextured PBR material whose colour is in its vertices (white albedo: the generated kit families), what it
 * draws with.
 */
export function atlasKind(mat: Material): string | null {
  const extras = (mat.metadata as { gltf?: { extras?: Record<string, unknown> } } | null)?.gltf?.extras;
  if (typeof extras?.atlas === 'string') return extras.atlas;
  if (!(mat instanceof PBRMaterial)) return null;
  // (A lamp's glow picture is one for all lamps, and its glow moves with the hour: lampPanes.ts. Neither tells two apart.)
  const lamp = panesOf(mat) !== null;
  const textured = mat.bumpTexture || mat.metallicTexture || (mat.emissiveTexture && !lamp) || mat.ambientTexture || mat.opacityTexture || mat.reflectivityTexture || (mat.albedoTexture && !(mat.albedoTexture.getSize().width === 1 && mat.albedoTexture.getSize().height === 1));
  const a = mat.albedoColor;
  if (textured || a.r !== 1 || a.g !== 1 || a.b !== 1) return null;
  const e = lamp ? Color3.BlackReadOnly : mat.emissiveColor;
  const { atlas: _atlas, ...rest } = extras ?? {};
  return `kind:${mat.name}|${mat.alpha}|${mat.metallic}|${mat.roughness}|${e.r},${e.g},${e.b}|${mat.backFaceCulling}|${mat.transparencyMode}|${JSON.stringify(rest)}`;
}
