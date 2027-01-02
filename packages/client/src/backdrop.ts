import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { gradeAt, gradeOf, CORE_THEMES, PROP_FENCES, SKIES, mapTimeOfDay, presetDirection, sunAt, borderEdges, borderStyleAt, shoreSeaLevel, worldBoxBounds, coastHeightAt, coastSides, envVariant, getEnvSpecies, getProp, pathsExtent, resolveBackdrop, vertexY, backdropGroundSurface, groundStyle, TERRAIN_SURFACES, type Backdrop, type EnvVec3, type MapDocument, type PropEntity, type SceneryId, type SkyDefinition, type SunState, type TerrainData, type WorldBox } from '@tiletrigger/shared';
import { applySkyGrade } from './skyGradeView.ts';
import type { ModelLibrary } from './content/models.ts';
import { createPropNode } from './game/propVisuals.ts';
import { PropBatches } from './game/propBatches.ts';
import { cloudReady } from './game/cloudShadows.ts';
import { tellTriangles } from './game/sideCopies.ts';
import { perfOn } from './game/perfSwitches.ts';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { EnvScatter, type EnvCopy, type SharedWood } from './environment/envScatter.ts';
import type { MapStyler } from './mapMeshes.ts';
import { versioned } from './assetUrl.ts';
import { looseGround, MIX_SIZE, MIX_TILES, mixGround, type MixedGround, WAIT_AGAIN_MS } from './outsideGround.ts';

/**
 * How each sky's `light` (content/skies.json) is turned into the scene's lights under the world grade
 * (graphicsSettings.ts `applyWorldGrade`): a little less sky fill and bounce and a little more sun than before the
 * grade, so shadows and corners read darker against lit faces (contact) at no cost.
 */
export const LIGHT_BALANCE = { hemi: 0.8, sun: 1.6, bounce: new Color3(0.5, 0.47, 0.43) };

/**
 * How far out the sky's picture stands (m): as far as the corners of the 1,800 m box it was on, so nothing that box
 * showed lies behind it. It stands on a round shape of small pieces (a corner every 10 degrees): the box's were over 100
 * degrees wide, and with a corner exactly beside the picture (a look exactly along a diagonal) a software renderer drew
 * them over the ground and the houses (docs/LOOK.md, "The sky's shape").
 */
const SKY_RADIUS = 1560;

/** How far out from the edge the ground past the border has its rings of points (m); it is drawn straight from one to the next. */
const GROUND_RINGS = [0, 4, 10, 18, 28, 40, 56, 80, 110, 160, 240, 360, 600, 1100, 2400] as const;

/** A distant ridge's snow thins out over this many metres above and below its snow line, so a crest that dips under the line loses its cap over many columns instead of in one step. */
const SNOW_FADE = 25;

/** How much of the land at height `y` (m above the ridge's foot) lies under snow, 0 to 1, for a snow line at `line`. */
export function snowAt(y: number, line: number): number {
  const t = Math.min(1, Math.max(0, (y - line + SNOW_FADE) / (2 * SNOW_FADE)));
  return t * t * (3 - 2 * t);
}

/**
 * Everything past the play area, drawn but never collided with: a photo sky
 * (or stars), the ground carrying on beyond the border, distant scenery
 * (hills, mountains, mesas, a city skyline, forest…) and haze that fades it
 * into the horizon. Built from the map's backdrop (or its theme's) and
 * rebuilt whole when that changes.
 */
export class BackdropVisuals {
  private meshes: Mesh[] = [];
  private materials: (StandardMaterial | Texture | RawTexture)[] = [];
  private key = '';
  /** What the land outside was drawn from (`landKey`), and how many of `meshes` and `materials`, the first ones, are its own. */
  private land = { key: '', meshes: 0, materials: 0 };

  constructor(
    private readonly scene: Scene,
    private readonly styler: MapStyler,
    /** With a model library, the belt past the border is dressed with props (in play, not in MapMaker). */
    private readonly models?: ModelLibrary,
    /** The side of the land's mixed pictures (outsideGround.ts). */
    private readonly mixSize = MIX_SIZE,
    /** `shadowSets`: the belt's trees cast through static batches (envScatter.ts), as a map's forest border does (borderVisuals.ts). */
    private readonly options: { shadowSets?: boolean | 'first'; wood?: SharedWood } = {},
  ) {
    // The engine outlives a match's scene (MapMaker's view after a Test), and a match's view lets its scene go without
    // disposing this: the watch goes with the scene too, or the engine keeps the ended match in memory.
    const engine = scene.getEngine();
    const back = engine.onContextRestoredObservable.add(() => this.outside?.again());
    const gone = scene.onDisposeObservable.addOnce(() => this.stopWatching());
    this.stopWatching = () => {
      engine.onContextRestoredObservable.remove(back);
      scene.onDisposeObservable.remove(gone);
    };
  }

  /** Props dressing the belt past the border (dropped with the rest). */
  private nodes: TransformNode[] = [];
  /**
   * The belt's props drawn in batches (docs/perf/2026-12-09-backdrop.md; `?perfoff=propbatch`, which turns off the
   * map's prop batches too, draws each as a node of GPU instances, as before): thin instances per model, material and
   * square, or merged per square and material, with their levels of detail picked from the camera before each frame.
   * Named `backdrop_…`, casting nothing, catching the sun's shadows and switching levels at the instances' distances,
   * as the instances did.
   */
  private batches: PropBatches | null = null;
  private batchObserver: Observer<Scene> | null = null;
  /** Our species dressing the belt and the far forest (dropped with the rest). */
  private scatters: EnvScatter[] = [];
  /** Each scatter's drawing (its renderer's code loaded on first use, then its models): see `scattered`. */
  private scatterLoads: Promise<void>[] = [];
  /** How the ground past the border rises, and what stands on it. */
  private profile: BeltProfile = BELTS.none!;

  /** The sky of the last build (its colours and sun drive the mist and light shafts; with a time of day, the blend). */
  sky: SkyDefinition | null = null;
  /** The sky's own meshes and materials (the picture, and a second one blended over it at a time of day). */
  private skyParts: { meshes: Mesh[]; materials: (StandardMaterial | Texture | RawTexture)[] } = { meshes: [], materials: [] };
  private skyKey = '';
  private dim = 1;
  /** Counts the sky and haze being set afresh (anything added to the haze since is gone: weatherVisuals.ts adds again). */
  revision = 0;
  /**
   * The match's day cycle is on (game/dayCycleView.ts; set before build): the sky's two boxes and their pictures are
   * kept and only re-pointed as the time moves (no picture loaded again, nothing the water samples disposed), and lit
   * windows glow by `setNightGlow` instead of being built lit.
   */
  cycling = false;
  /** Day cycle: the sky pictures loaded so far, by file (kept until the backdrop goes). */
  private skyTextures = new Map<string, Texture>();
  /** Day cycle: the sky's base box and the one blended over it, made once. */
  private cycleBoxes: { base: Mesh; blend: Mesh } | null = null;
  /** Day cycle: the materials of lit windows (the city's), glowing by setNightGlow. */
  private glowMats: StandardMaterial[] = [];
  /** The light, sky and haze the last setTime put up (tests read it). */
  sun: SunState | null = null;

  /**
   * The sky and light at a time of day, without rebuilding the rest (MapMaker's live preview while the slider moves;
   * null: the sky's own look). The next build puts the map's own time back.
   */
  previewTime(doc: MapDocument, hours: number | null): void {
    const backdrop = resolveBackdrop(doc);
    this.applySky(backdrop, { ...doc, timeOfDay: hours ?? undefined }, this.dim);
  }

  build(doc: MapDocument, boxes: readonly WorldBox[], dim = 1): Backdrop {
    const backdrop = resolveBackdrop(doc);
    const area = playArea(doc, boxes);
    const key = JSON.stringify([backdrop, area, doc.classicStructure.theme, dim, doc.timeOfDay ?? null]);
    const land = backdrop.ground === 'none' ? '' : landKey(doc);
    if (key === this.key) {
      if (land === this.land.key) return backdrop;
      // (With models, in play, the belt's plants and props are drawn together with the far forest's: all of it again.)
      if (!this.models) {
        this.redrawLand(doc, backdrop, area, land);
        return backdrop;
      }
    }
    // (All but the sky: applySky makes it anew only when it is another one. Its picture thrown away and loaded again left
    // the whole sky blank for a picture or more, whenever a stroke dug the map's lowest ground.)
    this.disposeScenery();
    this.key = key;
    this.dim = dim;
    const sky = this.applySky(backdrop, doc, dim);
    const rand = seeded(doc.metadata.id);
    this.profile = beltProfile(backdrop, doc.classicStructure.theme);
    this.buildLand(doc, backdrop, area, rand, land);
    this.buildScenery(backdrop.scenery, area, sky, rand, this.seaPast(doc, area));
    return backdrop;
  }

  /** The land past the border and what stands close by on it. */
  private buildLand(doc: MapDocument, backdrop: Backdrop, area: PlayArea, rand: () => number, key: string): void {
    this.ground = null;
    if (backdrop.ground === 'none' || backdrop.ground === 'water') this.dropOutside();
    if (backdrop.ground !== 'none') {
      this.buildGround(doc, backdrop, area);
      if (backdrop.ground !== 'water') this.buildBelt(doc, area, rand);
    }
    this.land = { key, meshes: this.meshes.length, materials: this.materials.length };
  }

  /**
   * MapMaker: the map's edge was sculpted or painted, so the land outside is drawn again to meet it, with what stands on
   * it; the sky and the far scenery don't depend on the edge and stay.
   */
  private redrawLand(doc: MapDocument, backdrop: Backdrop, area: PlayArea, key: string): void {
    for (const m of this.meshes.splice(0, this.land.meshes)) m.dispose();
    for (const m of this.materials.splice(0, this.land.materials)) m.dispose();
    const [meshes, materials] = [this.meshes, this.materials];
    this.meshes = [];
    this.materials = [];
    // (The same seed as the first time: everything stands where it stood.)
    this.buildLand(doc, backdrop, area, seeded(doc.metadata.id), key);
    this.meshes.push(...meshes);
    this.materials.push(...materials);
  }

  /** Sky picture(s), light, clear colour and haze for the map's sky at its time of day (or the sky's own look). */
  private applySky(backdrop: Backdrop, doc: MapDocument, dim: number, direction?: readonly [number, number, number]): SkyDefinition {
    const base = skyFor(backdrop, doc);
    const hours = mapTimeOfDay(doc, backdrop.sky);
    const sun = hours === null ? null : sunAt(hours, backdrop.sky, base.id === 'plain' ? base.horizon : undefined);
    const sky = sun ? sun.sky : base;
    this.sky = sky;
    this.sun = sun;
    this.revision++;
    const horizon = Color3.FromHexString(sky.horizon);
    this.applyLighting(sky, direction ?? (sun ? sun.direction : presetDirection(sky)));
    // The sky's own grade (shared map/skyGrade.ts), blended with the time of day as the light is.
    applySkyGrade(this.scene, sun ? gradeAt(sun.hours, backdrop.sky) : gradeOf(sky.id));
    this.scene.clearColor = new Color4(horizon.r * dim, horizon.g * dim, horizon.b * dim, 1);
    if (this.cycling && sun) {
      this.cycleSky(sun, dim);
      this.applyHaze(backdrop, sky, horizon, dim);
      return sky;
    }
    // The sky's picture: its own, or at a time of day the key's picture with the next blended over it.
    const skyKey = JSON.stringify(sun ? [sun.from, sun.to, +sun.mix.toFixed(3), dim] : [base.id, base.file, dim]);
    if (skyKey !== this.skyKey) {
      this.disposeSky();
      this.skyKey = skyKey;
      if (sun) {
        const from = SKIES.get(sun.from);
        const to = SKIES.get(sun.to);
        if (from?.file && sun.mix < 1) this.buildSky(from, dim, 1, 0);
        if (to?.file && sun.mix > 0) this.buildSky(to, dim, from?.file && sun.mix < 1 ? sun.mix : 1, 1);
      } else if (sky.file || sky.id === 'space') this.buildSky(sky, dim, 1, 0);
    }
    this.applyHaze(backdrop, sky, horizon, dim);
    return sky;
  }

  private applyHaze(backdrop: Backdrop, sky: SkyDefinition, horizon: Color3, dim: number): void {
    // Haze: thin near the action, thick far out, so distant scenery melts into the horizon.
    // No haze (space, or a backdrop without it): the fog is still on, at nothing. A smoke cloud or water you step into
    // thickens it; switching it on there would rebuild every material in view (Babylon's FOG define) in that frame.
    this.scene.fogMode = 2; // Scene.FOGMODE_EXP2
    this.scene.fogColor = horizon.scale(dim);
    this.scene.fogDensity = backdrop.haze > 0 && sky.id !== 'space' ? 0.0002 + backdrop.haze * 0.0014 : 0;
  }

  /**
   * Day cycle (game/dayCycleView.ts): the light, the sky and the haze at `lookHours`, the sun or moon where it stands
   * at `sunHours` (the light's direction moves in steps, each redrawing the static shadows; the colours glide). Call
   * after build. Anything the weather added to the haze is gone after it (WeatherVisuals.relight adds it again).
   */
  setTime(doc: MapDocument, lookHours: number, sunHours: number): SkyDefinition {
    const backdrop = resolveBackdrop(doc);
    const base = skyFor(backdrop, doc);
    const dir = sunAt(sunHours, backdrop.sky, base.id === 'plain' ? base.horizon : undefined).direction;
    return this.applySky(backdrop, { ...doc, timeOfDay: lookHours }, this.dim, dir);
  }

  /** Day cycle: how lit the windows are (0 by day, 1 at night; eased by the caller). */
  setNightGlow(k: number): void {
    for (const m of this.glowMats) m.emissiveColor.set(1 * k, 0.85 * k, 0.6 * k);
  }

  /** The sky boxes drawn now, in drawing order (the picture, then one blended over it): game/skyEnvironment.ts copies them. */
  skyBoxes(): readonly Mesh[] {
    return this.skyParts.meshes;
  }

  /** Day cycle: a sky picture, loaded once and kept. */
  private skyTexture(sky: SkyDefinition): Texture | null {
    if (!sky.file) return null;
    let t = this.skyTextures.get(sky.file);
    if (!t) {
      t = new Texture(versioned(`${import.meta.env.BASE_URL}${sky.file}`), this.scene, true, false);
      t.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
      t.anisotropicFilteringLevel = 1; // No line where the picture meets itself (buildSky).
      this.skyTextures.set(sky.file, t);
      this.skyParts.materials.push(t);
    }
    return t;
  }

  /** Day cycle: the two kept sky boxes pointed at this time's pictures, the second blended over the first by `mix`. */
  private cycleSky(sun: SunState, dim: number): void {
    const from = this.skyTexture(SKIES.get(sun.from) ?? SKIES.get('clear')!);
    const to = this.skyTexture(SKIES.get(sun.to) ?? SKIES.get('clear')!);
    if (!this.cycleBoxes) {
      // Every picture the day will show, loaded now with the map (night, dusk, sunrise, sunset, the day's own): the first
      // dusk in play would otherwise make its picture mid-match (a frame's hitch, measured 28 ms in a software renderer).
      for (const id of ['night', 'dusk', 'sunrise', 'sunset', sun.from, sun.to]) this.skyTexture(SKIES.get(id) ?? SKIES.get('clear')!);
      // Two boxes, made once and then re-pointed: their materials are never made again.
      const any = from ?? to ?? this.skyTexture(SKIES.get('clear')!)!;
      this.buildSky(SKIES.get('clear')!, dim, 1, 0, from ?? any);
      this.buildSky(SKIES.get('clear')!, dim, 0.5, 1, to ?? any);
      const [base, blend] = this.skyParts.meshes.slice(-2) as [Mesh, Mesh];
      this.cycleBoxes = { base, blend };
    }
    const { base, blend } = this.cycleBoxes;
    const point = (box: Mesh, tex: Texture | null, alpha: number) => {
      const mat = box.material as StandardMaterial;
      const show = !!tex && alpha > 0.001;
      box.setEnabled(show);
      if (!show) return;
      if (mat.reflectionTexture !== tex) mat.reflectionTexture = tex;
      tex!.level = dim;
      if (box === blend) mat.alpha = Math.min(0.999, alpha);
    };
    const baseOn = !!from && sun.mix < 1;
    point(base, from, baseOn ? 1 : 0);
    point(blend, to, sun.mix > 0 ? (baseOn ? sun.mix : 0.999) : 0);
  }

  /**
   * Day cycle turned on over a backdrop built without one (GameView.changeDayCycle: the host's choice for the next
   * match on this map): its sky boxes are hidden (kept: the water may sample them) and the next setTime makes the
   * cycle's two. Lit windows keep the look they were built with.
   */
  startCycling(): void {
    if (this.cycling) return;
    this.cycling = true;
    for (const m of this.skyParts.meshes) m.setEnabled(false);
    this.skyKey = '';
  }

  private disposeSky(): void {
    this.cycleBoxes = null;
    this.skyTextures.clear();
    for (const m of this.skyParts.meshes) m.dispose();
    for (const m of this.skyParts.materials) m.dispose();
    this.skyParts = { meshes: [], materials: [] };
    this.skyKey = '';
  }

  dispose(): void {
    this.disposeSky();
    this.disposeScenery();
    this.dropOutside();
    this.stopWatching();
  }

  /** The land's mixed pictures (outsideGround.ts) and the material of its own that shows them, kept while the ground stays the same: MapMaker draws the land again with every stroke at its edge. */
  private outside: { ground: string; made: { mix: MixedGround; mat: StandardMaterial } | null; land: Mesh; uvs: readonly number[]; gone: boolean; again: () => void } | null = null;
  private readonly stopWatching: () => void;

  /**
   * Draws the land past the border in the ground's material as the map has it; where that ground's picture is uneven
   * enough to show rows, in one of its own with the mixed pictures as soon as they are done (the loading screen waits).
   */
  private paintLand(doc: MapDocument, ground: string, land: Mesh, uvs: readonly number[], place?: number): void {
    const shared = (land.material = this.styler.groundMaterial(ground));
    const { material, tint } = groundStyle(ground);
    if (this.outside?.ground === ground) {
      Object.assign(this.outside, { land, uvs });
      return this.showMix();
    }
    this.dropOutside();
    if (!perfOn('outsidemix') || !looseGround(material)) return;
    // After a lost context the pictures are empty (their bytes aren't kept): the ground as it is, and mixed again.
    const order = place ?? shared.uniqueId; // (The shared one may be made anew by then: MapStyler.merge lets go of what nothing draws with.)
    const again = () => {
      const { land: now, uvs: at } = own;
      this.dropOutside();
      if (now.isDisposed()) return;
      now.setVerticesData('uv', [...at]);
      this.paintLand(doc, ground, now, at, order);
    };
    const own: NonNullable<BackdropVisuals['outside']> = { ground, made: null, land, uvs, gone: false, again };
    this.outside = own;
    void mixGround(this.scene, shared, () => own.gone || this.scene.isDisposed, this.mixSize, place === undefined ? undefined : WAIT_AGAIN_MS).then((mix) => {
      if (!mix) return;
      if (own.gone || this.scene.isDisposed) return mix.dispose();
      const mat = this.styler.ownSurfaceMaterial(doc, material.id, tint, 'backdrop_land');
      mat.diffuseTexture = mix.colour;
      mat.bumpTexture = mix.bump;
      // Solid things are drawn in the order of their materials' numbers (RenderingGroup.PainterSortCompare). This one's is taken
      // right behind the shared one's: drawn last, the land would come over the hills and the sky already painted behind it.
      mat.uniqueId = order + 0.5;
      own.made = { mix, mat };
      this.showMix();
    });
  }

  private showMix(): void {
    const { made, land, uvs } = this.outside!;
    if (!made || land.isDisposed()) return;
    // (The points' places in the picture, not the texture's scale: that would be another shader.)
    land.setVerticesData('uv', uvs.map((v) => v / MIX_TILES));
    land.material = made.mat;
  }

  private dropOutside(): void {
    if (!this.outside) return;
    this.outside.gone = true;
    this.outside.made?.mat.dispose();
    this.outside.made?.mix.dispose();
    this.outside = null;
  }

  /** Everything past the edge but the sky. */
  private disposeScenery(): void {
    for (const n of this.nodes) n.dispose();
    this.nodes = [];
    if (this.batchObserver) this.scene.onBeforeRenderObservable.remove(this.batchObserver);
    this.batchObserver = null;
    this.batches?.dispose();
    this.batches = null;
    for (const sc of this.scatters) sc.dispose();
    this.scatters = [];
    this.scatterLoads = [];
    for (const m of this.meshes) m.dispose();
    for (const m of this.materials) m.dispose();
    this.meshes = [];
    this.materials = [];
    this.glowMats = [];
    this.key = '';
  }

  private applyLighting(sky: SkyDefinition, direction: readonly [number, number, number]): void {
    const hemi = this.scene.getLightByName('hemi') as HemisphericLight | null;
    const sun = this.scene.getLightByName('sun') as DirectionalLight | null;
    // A stronger sun against a softer sky light, so shadows and the sunny sides of things read (tone mapping evens it
    // out). The balance is the world grade's (docs/LOOK.md): HEMI and SUN scale each sky's own `light` data.
    if (hemi) {
      hemi.intensity = sky.light.hemi * LIGHT_BALANCE.hemi;
      // Light bouncing up off the ground: without it every ceiling and underside is black (indoors, roofed maps).
      hemi.groundColor = LIGHT_BALANCE.bounce.clone();
    }
    if (sun) {
      sun.intensity = sky.light.sun * LIGHT_BALANCE.sun;
      sun.diffuse = Color3.FromHexString(sky.light.sunColor);
      // The preset's fixed sun (presetDirection, as it always was), or the sun or moon at the map's time of day.
      sun.direction = new Vector3(direction[0], direction[1], direction[2]);
    }
  }

  /** A sky picture round the camera; `alpha` below 1 blends it over the one drawn before it (`order` 0, then 1, 10 m nearer). */
  private buildSky(sky: SkyDefinition, dim: number, alpha: number, order: number, kept?: Texture): void {
    const box = CreateSphere(order ? 'backdrop_sky_blend' : 'backdrop_sky', { diameter: 2 * (SKY_RADIUS - order * 10), segments: 16, sideOrientation: Mesh.BACKSIDE }, this.scene);
    box.infiniteDistance = true;
    box.isPickable = false;
    const mat = new StandardMaterial('backdrop_skyMat', this.scene);
    mat.backFaceCulling = false;
    mat.disableLighting = true;
    mat.fogEnabled = false;
    mat.diffuseColor = Color3.Black();
    mat.specularColor = Color3.Black();
    const tex = kept ?? (sky.file ? new Texture(versioned(`${import.meta.env.BASE_URL}${sky.file}`), this.scene, true, false) : starfield(this.scene));
    tex.coordinatesMode = Texture.FIXED_EQUIRECTANGULAR_MODE;
    // Due west the picture's two ends meet: a pixel block across the join seems to span the whole picture, and Babylon's
    // default filter (4) averages places all round the sky there, drawn as a bright upright line (docs/LOOK.md).
    tex.anisotropicFilteringLevel = 1;
    mat.reflectionTexture = tex;
    mat.reflectionTexture.level = dim;
    if (alpha < 1) {
      mat.alpha = alpha;
      box.alphaIndex = order;
    }
    box.material = mat;
    box.applyFog = false;
    this.skyParts.meshes.push(box);
    // (A kept picture is the day cycle's, already listed once.)
    this.skyParts.materials.push(...(kept ? [mat] : [mat, tex]));
  }

  /**
   * The ground past the border: a skirt that starts at the edge of the map
   * (following the terrain's edge heights, or just under the lowest floor)
   * and runs out 3 km, easing to a level plain with gentle swells.
   */
  private buildGround(doc: MapDocument, backdrop: Backdrop, area: PlayArea): void {
    // The ground material past the border (groundPastBorder: the terrain's commonest edge ground itself, Packed Snow as
    // Packed Snow, where the backdrop's ground is of its kind, the map's own backdrop or its theme's), or water.
    const ground = backdrop.ground === 'water' ? 'water' : (backdropGroundSurface(doc) ?? TERRAIN_SURFACES.grass);
    const t = doc.terrain;
    const per = perimeter(area.min, area.max, 4);
    const edgeHeights = per.map(([x, z]) => edgeHeight(doc, x, z, area.floor));
    const sorted = [...edgeHeights].sort((a, b) => a - b);
    const plain = t ? sorted[Math.floor(sorted.length / 2)]! - 0.5 : area.floor;
    // On terrain the mesh starts at the grid's own edge points, where the map's ground bends too: a straight line between
    // other points stands over it in places, and the sky shows underneath. Where walls or bounds reach a little past the
    // ground, a level strip (ring -1 to 0) fills what lies between; where they reach far past it (a map's ground under a
    // part of it only), the land starts at the area's edge. (Water lies flat under every floor, so nothing can stand over
    // the edge: there only a strip to fill needs the terrain's own points.)
    const past = t ? pastTerrain(area, t) : Infinity;
    const own = t && past <= EDGE_STRIP && (ground !== 'water' || past > 0.01) ? terrainRim(t, area) : null;
    const rim: RimPoint[] = own ?? per.map(([x, z], i) => ({ x, z, y: edgeHeights[i]!, out: 0, far: true }));
    const strip = rim.some((p) => p.out > 0);
    const rings = [...(strip ? [-1] : []), ...GROUND_RINGS];
    // Only the edge itself (ring 0, and the strip) needs every point; the land past it goes on from one about every 4 m.
    const near = strip ? 2 : 1;
    const starts: number[] = [];
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const water = ground === 'water';
    const scale = water ? 8 : this.styler.groundScale(ground);
    // A shoreline border: the land past it drops under the border's sea.
    const shore = rim.map(({ x, z }) => borderStyleAt(doc, x, z) === 'water');
    const sea = Math.min(...rim.filter((_, i) => shore[i]).map((p) => p.y)) - 1.1;
    // A coast side draws its own land past the line (borderCoast.ts): the ground here keeps under it.
    const coasts = coastSides(doc, area.floor);
    rim.forEach(({ x, z, y: edge, out, far }, i) => {
      starts.push(positions.length / 3);
      const dx = x - area.centre[0];
      const dz = z - area.centre[1];
      const l = Math.hypot(dx, dz) || 1;
      for (const ring of far ? rings : rings.slice(0, near)) {
        const d = Math.max(0, ring);
        const from = ring < 0 ? 0 : out + d;
        const px = x + (dx / l) * from;
        const pz = z + (dz / l) * from;
        const k = Math.min(1, d / 60);
        const swell = water ? 0 : Math.sin(px * 0.013) * Math.cos(pz * 0.011) * 2.5 * Math.min(1, d / 200);
        // Water sits flat; land leaves the map's edge and settles to the plain.
        let y = water ? Math.min(area.floor, plain) - 0.4 : edge * (1 - k) + plain * k + swell + this.rise(px, pz, d) - (d === 0 ? 0.02 : 0);
        if (shore[i] && d > 0) y = Math.min(y, sea - 1.5);
        const coast = coasts.length && d > 0 ? coastHeightAt(coasts, px, pz) : null;
        if (coast !== null) y = Math.min(y, coast - 0.6);
        positions.push(px, y, pz);
        uvs.push(px / scale, pz / scale);
      }
    });
    for (let i = 0; strip && i < rim.length; i++) {
      const next = (i + 1) % rim.length;
      const a = starts[i]!;
      const b = starts[next]!;
      // (The strip has no width where the area ends with the ground: no triangle there.)
      if (rim[i]!.out > 0) indices.push(a, a + 1, b + 1);
      if (rim[next]!.out > 0) indices.push(a, b + 1, b);
    }
    // (The first point, a corner, always goes on outwards.)
    const farPoints = rim.flatMap((p, i) => (p.far ? [i] : []));
    const lines: GroundLine[] = [];
    farPoints.forEach((from, f) => {
      const to = farPoints[f + 1] ?? rim.length;
      const a = starts[from]!;
      const b = starts[to % rim.length]!;
      const edge = (i: number) => starts[i % rim.length]! + near - 1;
      const first = indices.length;
      // The edge's points between two that go on: a fan to the nearer of the two.
      const mid = from + Math.floor((to - from) / 2);
      for (let i = from; i < mid; i++) indices.push(edge(i), a + near, edge(i + 1));
      indices.push(edge(mid), a + near, b + near);
      for (let i = mid; i < to; i++) indices.push(edge(i), b + near, edge(i + 1));
      for (let r = near; r < rings.length - 1; r++) indices.push(a + r, a + r + 1, b + r + 1, a + r, b + r + 1, b + r);
      lines.push({ inner: edge(from), outer: a + rings.length - 1, first, end: indices.length });
    });
    // (The belt stands at the places it always did, on the ground as it is drawn: seat.)
    const shape = water ? '' : JSON.stringify([area, this.profile.berm, this.profile.hills, landKey(doc)]);
    this.ground = { area, per, points: positions, triangles: indices, lines, at: 0, coasts, shape };
    // Without terrain, the ground also runs under the map itself (just below the lowest floor), so gaps between tiles show ground, not sky.
    if (!t && !water) {
      const c = positions.length / 3;
      positions.push(area.centre[0], area.floor - 0.05, area.centre[1]);
      uvs.push(area.centre[0] / scale, area.centre[1] / scale);
      for (let i = 0; i < rim.length; i++) indices.push(c, starts[i]!, starts[(i + 1) % rim.length]!);
    }
    const mesh = new Mesh('backdrop_ground', this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.uvs = uvs;
    vd.indices = indices;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    vd.applyToMesh(mesh);
    if (water) {
      const mat = new StandardMaterial('backdrop_water', this.scene);
      mat.diffuseColor = Color3.FromHexString('#2f5f7a');
      mat.specularColor = new Color3(0.5, 0.55, 0.6);
      mat.specularPower = 64;
      cloudReady(mat);
      this.materials.push(mat);
      mesh.material = mat;
    } else this.paintLand(doc, ground, mesh, uvs);
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    tellTriangles(mesh);
    this.meshes.push(mesh);
  }

  /**
   * The ground past the border (null: none is drawn): the map's footprint, the belt's places along its edge, the mesh's
   * points and triangles, its lines of points outwards, the line looked at last, the coasts that draw land of their own
   * over it, and what gives the land its shape (nothing: it is water).
   */
  private ground: {
    area: PlayArea;
    per: [number, number][];
    points: readonly number[];
    triangles: readonly number[];
    lines: readonly GroundLine[];
    at: number;
    coasts: ReturnType<typeof coastSides>;
    shape: string;
  } | null = null;

  /** Another word whenever the land past the border has another shape (the border's forest stands on it); '' without land. */
  get landShape(): string {
    return this.ground?.shape ?? '';
  }

  /** How high the land past the border lies at (x, z) as it is drawn there; null over the map itself, and where none is drawn. */
  landAt(x: number, z: number): number | null {
    const g = this.ground;
    if (!g?.shape || (x > g.area.min[0] && x < g.area.max[0] && z > g.area.min[1] && z < g.area.max[1])) return null;
    return (g.coasts.length ? coastHeightAt(g.coasts, x, z) : null) ?? this.drawnAt(x, z);
  }

  /** Whether a place outside lies in the sea past a shoreline side: past its line, the land there under its sea. */
  private seaPast(doc: MapDocument, area: PlayArea): (x: number, z: number) => boolean {
    const shores = borderEdges(doc).flatMap((e) => (e.style === 'water' ? [{ e, sea: shoreSeaLevel(doc, e, area.floor) }] : []));
    return (x, z) => shores.some(({ e, sea }) => (x - e.a[0]) * e.out[0] + (z - e.a[1]) * e.out[1] > 0 && (this.landAt(x, z) ?? Infinity) < sea);
  }

  /**
   * How far the ground past the border rises at a point `d` metres out: a
   * berm close in, so the map sits in a hollow instead of ending on a flat
   * plain, then rolling hills that settle back down far away, under the
   * distant scenery.
   */
  private rise(x: number, z: number, d: number): number {
    const p = this.profile;
    const n1 = Math.sin(x * 0.031 + 1.7) * Math.cos(z * 0.027 - 0.4) * 0.5 + 0.5;
    const n2 = (Math.sin(x * 0.0071) * Math.cos(z * 0.0083 + 2) + Math.sin((x + z) * 0.013) * 0.5) / 3 + 0.5;
    return 2 * p.berm * smooth(5, 42, d) * (0.55 + 0.45 * n1) + 1.8 * p.hills * smooth(35, 230, d) * n2 * (1 - smooth(550, 1300, d));
  }

  /**
   * The height of the ground past the border at (x, z) as it is drawn: on the triangle of its mesh that lies there.
   * (Its points are up to 30 m apart where things stand: on the curve they lie on, a tree stood up to 3 m off the ground.)
   */
  private drawnAt(x: number, z: number): number {
    const g = this.ground!;
    const { points: p, triangles, lines } = g;
    /** On which side of the way from point `a` to point `b` the place is, seen from above, times twice the area between them. */
    const side = (a: number, b: number) => (p[b * 3]! - p[a * 3]!) * (z - p[a * 3 + 2]!) - (p[b * 3 + 2]! - p[a * 3 + 2]!) * (x - p[a * 3]!);
    const past = (l: number) => side(lines[l % lines.length]!.inner, lines[l % lines.length]!.outer) >= 0;
    // The two lines it lies between (the next place asked for is mostly beside the last one) …
    for (let k = 0; k < lines.length && !(past(g.at) && !past(g.at + 1)); k++) g.at = (g.at + (past(g.at) ? 1 : lines.length - 1)) % lines.length;
    // … and the triangle there, from the edge outwards. (Over the map's own ground there is none: the nearest one's slope goes on.)
    let y = 0;
    let inside = -Infinity;
    for (let t = lines[g.at]!.first; t < lines[g.at]!.end && inside < 0; t += 3) {
      const [a, b, c] = [triangles[t]!, triangles[t + 1]!, triangles[t + 2]!];
      const [u, v, w] = [side(b, c), side(c, a), side(a, b)];
      const area = u + v + w;
      if (!(Math.min(u / area, v / area, w / area) > inside)) continue;
      inside = Math.min(u / area, v / area, w / area);
      y = (u * p[a * 3 + 1]! + v * p[b * 3 + 1]! + w * p[c * 3 + 1]!) / area;
    }
    return y;
  }

  /** How high the middle of a thing at (x, z) stands so that no part of its foot hangs over the ground, on a slope as well. */
  private seat(x: number, z: number, yaw: number, scale: number, foot: Foot): number {
    const sin = Math.sin(yaw) * scale;
    const cos = Math.cos(yaw) * scale;
    let y = this.drawnAt(x, z);
    for (const [fx, up, fz] of foot) y = Math.min(y, this.drawnAt(x + fx * cos + fz * sin, z + fz * cos - fx * sin) - Math.max(0, up) * scale);
    return y;
  }

  /**
   * How a thing `w` by `l` m is turned at (x, z), whose own turn would be `yaw`: on a hillside its long side goes along
   * the hill (give or take: `yaw` still tells). It stands level, so lying up and down one its upper end would be deep in the ground.
   */
  private turnOn(x: number, z: number, yaw: number, w: number, l: number): number {
    const r = Math.max(w, l) / 2;
    const gx = this.drawnAt(x + r, z) - this.drawnAt(x - r, z);
    const gz = this.drawnAt(x, z + r) - this.drawnAt(x, z - r);
    if (Math.hypot(gx, gz) < 2 * r * HILLSIDE) return yaw;
    const along = Math.atan2(gx, gz) + (l > w ? Math.PI / 2 : 0);
    const off = yaw - along - Math.round((yaw - along) / Math.PI) * Math.PI;
    return along + off * HILL_SPREAD;
  }

  /**
   * Dress the belt past the border so the map's edge blends into the
   * scenery: trees and rocks, cacti, ruins, containers or low city blocks,
   * thick close in and thinning out, chosen by the theme and scenery. It
   * holds so many things at most; round a long border each stretch keeps the
   * same share of its own, so no side is left bare.
   */
  private buildBelt(doc: MapDocument, area: PlayArea, rand: () => number): void {
    const p = this.profile;
    const g = this.ground;
    if (!g || (!p.props.length && !p.buildings)) return;
    const budget = Math.round(900 * p.density);
    /** What could stand there, all the way round: groups of one to three things, each with what puts it there. */
    const groups: (() => void)[][] = [];
    let wanted = 0;
    // (What the far scenery draws from `rand` after this has always followed the things up to the budget: those past it take a sequence of their own.)
    const more = seeded(`${doc.metadata.id} belt`);
    const copies: EnvCopy[] = [];
    const rocks: EnvCopy[] = [];
    const props: PropEntity[] = [];
    g.per.forEach(([x, z], i) => {
      // Cliffs, city blocks, forest and sea along the border stand where the belt would; fences and walls are low enough to see it over.
      const border = borderStyleAt(doc, x, z);
      if (border !== 'none' && border !== 'fence' && !PROP_FENCES[border]) return;
      const dx = x - area.centre[0];
      const dz = z - area.centre[1];
      const l = Math.hypot(dx, dz) || 1;
      const ox = dx / l;
      const oz = dz / l;
      // Three bands: close in (kept a few metres off the wall line), middle, far (bigger, fewer); things grow in small clusters.
      for (const [d0, d1, chance] of [[7, 24, 0.75], [24, 55, 0.65], [55, 115, 0.5]] as const) {
        if (rand() > chance * p.density) continue;
        const cluster = 1 + Math.floor(rand() * 3);
        const d = d0 + rand() * (d1 - d0);
        const side = (rand() - 0.5) * 4;
        const model = pick3(rand, p.props);
        const group: (() => void)[] = [];
        groups.push(group);
        for (let c = 0; c < cluster; c++) {
          const own = wanted++ < budget ? rand : more;
          const cd = d + (own() - 0.5) * 6;
          const cs = side + (own() - 0.5) * 6;
          const px = x + ox * cd - oz * cs;
          const pz = z + oz * cd + ox * cs;
          const far = 1 + cd / 90;
          if (p.buildings && c === 0 && own() < 0.55) {
            const looks = [own(), own(), own(), own()];
            group.push(() => this.cityBlock(doc, px, pz, Math.atan2(ox, oz), () => looks.shift()!, far));
            break;
          }
          if (!this.models || !p.props.length) {
            group.push(() => undefined);
            continue;
          }
          // Clusters mix in a neighbour or two from the same set.
          const m = c === 0 || own() < 0.6 ? model : pick3(own, p.props);
          const turn = own() * Math.PI * 2;
          const size = own();
          group.push(() => {
            if (m.startsWith('env.')) {
              const fit = rockFit(m);
              const scale = fit ? (1 + size * 0.7) * far * fit : (0.85 + size * 0.5) * Math.min(1.6, far);
              const y = fit ? this.seat(px, pz, turn, scale, rockFoot(m)) : this.drawnAt(px, pz) - 0.1;
              (fit ? rocks : copies).push({ model: m, x: px, y, z: pz, yaw: turn, scale });
              return;
            }
            const scale = (1 + size * 0.7) * far * 1.2;
            const [w, , l] = getProp(beltModel(m))?.size ?? [0, 0, 0];
            const yaw = this.turnOn(px, pz, turn, w * scale, l * scale);
            const y = this.seat(px, pz, yaw, scale, corners(w, l)) - 0.1;
            props.push({ id: `belt_${i}_${d0}_${c}`, kind: 'prop', model: beltModel(m), position: [px, y, pz], yaw, scale, solid: false, tint: null });
          });
        }
      }
    });
    // Whole groups go or stay: as many as the budget's share of what was wanted up to here (all of them where it suffices).
    let seen = 0;
    let kept = 0;
    for (const group of groups) {
      seen += group.length;
      if (kept + group.length / 2 > (budget / wanted) * seen || kept + group.length > budget) continue;
      kept += group.length;
      for (const put of group) put();
    }
    this.scatter(copies, false);
    // In squares as wide as the belt's props: few species, seen all round, so narrow squares only add draws.
    this.scatter(rocks, false, BLOCK_CELL, false);
    this.placeProps(props);
    this.mergeBlocks();
  }

  /** The belt's props: in the backdrop's batches (by their copies in the belt), or a node of instances each. */
  private placeProps(props: readonly PropEntity[]): void {
    const models = this.models;
    if (!models || !props.length) return;
    const batches = perfOn('propbatch') ? this.beltBatches(models) : null;
    const copies = beltCopies(props);
    for (const e of props) this.nodes.push(createPropNode(this.scene, models, e, `backdrop_belt_${this.nodes.length}`, true, true, null, batches, false, false, copies.get(e.model) ?? 1));
  }

  /** The backdrop's own batches (no shadows: the backdrop casts none), their levels picked before each frame. */
  private beltBatches(models: ModelLibrary): PropBatches {
    if (this.batches) return this.batches;
    const batches = new PropBatches(this.scene, (path) => models.staticSources(path), 0, false, perfOn('propmerge'), false, perfOn('propfade'), { names: 'backdrop', shadows: false, squares: BELT_SQUARES, receive: true, instanceLod: true });
    this.batches = batches;
    const eyes: Vector3[] = [];
    this.batchObserver = this.scene.onBeforeRenderObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (!cam) return;
      // Split screen: by the nearest of every player's camera, or a second player at the edge sees the far stand-ins.
      const views = this.scene.activeCameras;
      if (!views || views.length < 2) return batches.update(cam.globalPosition);
      eyes.length = views.length;
      for (let i = 0; i < views.length; i++) eyes[i] = views[i]!.globalPosition;
      batches.update(eyes[0]!, undefined, eyes);
    });
    return batches;
  }

  /**
   * Settles once every scatter of this build has drawn (or given up): its code is a lazy import and its models load
   * after it. Tests wait on it, so nothing they started is still loading when their file ends.
   */
  get scattered(): Promise<void> {
    return Promise.all(this.scatterLoads).then(() => undefined);
  }

  /** The belt's batches (tests and the perf probe). */
  get beltBatchStats(): ReturnType<PropBatches['stats']> | null {
    return this.batches?.stats() ?? null;
  }

  /**
   * Our species as backdrop scenery (environment/envScatter.ts): the belt's with levels of detail, the far forest's as
   * stand-ins only. `shadows` false: they cast none (the belt's rocks, as the belt's props: a draw a cascade each, for
   * shadows nobody could tell were there). The belt's trees do: with `shadowSets` through batches that never change, in
   * squares as wide as they are drawn in (a second set of small ones would be hundreds of meshes round a large map).
   */
  private scatter(copies: EnvCopy[], farOnly: boolean, sector = farOnly ? 400 : 200, shadows = true): void {
    if (!copies.length) return;
    const sc = new EnvScatter(this.scene, { sector, farOnly, prefix: farOnly ? 'backdrop_far' : 'backdrop_belt', shadows, wood: this.options.wood, ...(farOnly || !shadows ? {} : { shadowSets: this.options.shadowSets, shadowSquare: sector }) });
    this.scatters.push(sc);
    this.scatterLoads.push(sc.set(copies));
  }

  /** A low city block past the border: a box in façade materials, its long side to the map, its walls down to the ground at every corner. */
  private cityBlock(doc: MapDocument, x: number, z: number, yaw: number, rand: () => number, far: number): void {
    const w = (8 + rand() * 10) * Math.min(1.6, far);
    const dpt = 8 + rand() * 8;
    const y = this.seat(x, z, yaw, 1, corners(w, dpt));
    const h = (6 + rand() * 16) * Math.min(1.8, far) + this.drawnAt(x, z) - y;
    const paint = pick3(rand, squarePaints(doc, this.profile.paints ?? BLOCK_PAINTS, x, z));
    let uv = (a: number, b: number) => new Vector4(0, 0, a / 4, b / 4);
    let roof = uv(w, dpt);
    if (paint === 'core.pbr_glass_facade') {
      // Its picture is a whole front, eight storeys of fourteen windows: a storey about 3.5 m and a window about 2 m, always a
      // whole number of both on a wall (stretched to fit), and the roof plain, the middle of one dark pane.
      uv = (a, b) => new Vector4(0, 0, Math.max(1, Math.round(a / 2)) / 14, Math.max(1, Math.round(b / 3.5)) / 8);
      roof = new Vector4(10 / 512, 402 / 512, 26 / 512, 422 / 512);
    }
    const box = CreateBox(`backdrop_block_${this.meshes.length}`, { width: w, height: h, depth: dpt, faceUV: [uv(w, h), uv(w, h), uv(dpt, h), uv(dpt, h), roof, roof], wrap: true }, this.scene);
    box.position.set(x, y + h / 2 - 0.3, z);
    box.rotation.y = yaw;
    box.material = this.styler.surfaceMaterial(doc, paint, null);
    box.isPickable = false;
    box.freezeWorldMatrix();
    if (perfOn('propbatch')) this.blocks.push(box);
    else this.meshes.push(box);
  }

  /** City blocks waiting to be merged (mergeBlocks). */
  private blocks: Mesh[] = [];

  /**
   * The belt's city blocks merged into one mesh per material and BLOCK_CELL square (each was a mesh of its own: a
   * world matrix, a bounds test and a draw each), placed as they were; still culled by square.
   */
  private mergeBlocks(): void {
    const groups = new Map<string, Mesh[]>();
    for (const b of this.blocks) {
      const key = blockGroup(b.position.x, b.position.z, b.material?.uniqueId ?? -1);
      const list = groups.get(key);
      if (list) list.push(b);
      else groups.set(key, [b]);
    }
    this.blocks = [];
    for (const [key, list] of groups) {
      const merged = list.length > 1 ? Mesh.MergeMeshes(list, true, true) : list[0]!;
      if (!merged) {
        this.meshes.push(...list);
        continue;
      }
      if (merged !== list[0]) {
        merged.name = `backdrop_blocks_${key}`;
        merged.isPickable = false;
        merged.freezeWorldMatrix();
      }
      this.meshes.push(merged);
    }
  }

  private buildScenery(kind: SceneryId, area: PlayArea, sky: SkyDefinition, rand: () => number, inSea: (x: number, z: number) => boolean): void {
    if (kind === 'none') return;
    const r0 = Math.max(220, area.radius + 140);
    const base = area.floor - 2;
    const night = sky.id === 'night' || sky.id === 'dusk' || sky.id === 'space';
    switch (kind) {
      case 'hills':
        this.ridge(area, r0 + 60, 420, base, rand, { height: [18, 55], roughness: 0.25, low: '#55703f', high: '#7a8f52' });
        break;
      case 'dunes':
        this.ridge(area, r0 + 40, 380, base, rand, { height: [10, 38], roughness: 0.15, low: '#c79b62', high: '#e0b97c' });
        break;
      case 'mountains':
        this.ridge(area, r0 + 160, 700, base, rand, { height: [90, 260], roughness: 0.9, low: '#5d6066', high: '#8a8d92', snow: 200 });
        this.ridge(area, r0 + 40, 260, base, rand, { height: [20, 60], roughness: 0.35, low: '#4d5f3c', high: '#68784c' });
        break;
      case 'peaks':
        this.ridge(area, r0 + 180, 750, base, rand, { height: [140, 340], roughness: 1, low: '#6c7682', high: '#9aa4b0', snow: 120 });
        this.ridge(area, r0 + 50, 280, base, rand, { height: [25, 70], roughness: 0.5, low: '#a7b2bd', high: '#e8eef4' });
        break;
      case 'mesas':
        this.ridge(area, r0 + 120, 560, base, rand, { height: [40, 140], roughness: 0.4, low: '#9a5a3a', high: '#c27a4e', mesa: true });
        break;
      case 'forest':
        this.ridge(area, r0 + 160, 520, base, rand, { height: [30, 90], roughness: 0.4, low: '#3d5232', high: '#4d6640' });
        this.trees(area, area.radius + 40, r0 + 180, base, rand, inSea);
        break;
      case 'city':
        this.city(area, r0, r0 + 520, base, rand, night);
        break;
      case 'ocean':
        this.ridge(area, r0 + 420, 380, base - 1, rand, { height: [0, 45], roughness: 0.3, low: '#4f6648', high: '#6a7d5a', islands: true });
        break;
      case 'volcano':
        this.ridge(area, r0 + 60, 380, base, rand, { height: [14, 45], roughness: 0.3, low: '#7d6c4a', high: '#9c8b5f' });
        this.volcano(area, r0 + 560, base, rand);
        break;
    }
  }

  /**
   * A lone volcano far to the north of the map (beyond the hills): a broad cone scored with gullies, a crater with a
   * dull ember glow on its floor and a plume of smoke leaning downwind. All of it still: nothing flickers or flashes,
   * so it needs nothing from Reduce flashing (CLAUDE.md, "Accessibility").
   */
  private volcano(area: PlayArea, distance: number, base: number, rand: () => number): void {
    const cx = area.centre[0] + (rand() - 0.5) * distance * 0.3;
    const cz = area.centre[1] + distance;
    const radius = 560;
    const height = 330;
    const seg = 96;
    const phase = rand() * Math.PI * 2;
    // Profile from the foot to the crater floor: [radius fraction, height fraction, colour].
    const profile: [number, number, string][] = [
      [1, 0, '#6e5f45'],
      [0.72, 0.16, '#5e5040'],
      [0.48, 0.42, '#4a4038'],
      [0.28, 0.74, '#3c3532'],
      [0.15, 0.97, '#34302e'],
      [0.12, 1, '#2e2a28'],
      [0.1, 0.93, '#231c19'],
      [0.05, 0.86, '#1c1512'],
    ];
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      // Gullies down the flanks: the radius and height wobble round the cone, more on the steep upper slopes.
      const gully = Math.sin(a * 11 + phase) * 0.035 + Math.sin(a * 5 - phase) * 0.05;
      for (const [rf, hf, c] of profile) {
        const r = radius * rf * (1 + gully * (1 - hf * 0.5));
        positions.push(cx + Math.sin(a) * r, base + height * hf * (1 + gully * hf * 0.6), cz + Math.cos(a) * r);
        const col = Color3.FromHexString(c);
        colors.push(col.r, col.g, col.b, 1);
      }
    }
    const n = profile.length;
    for (let i = 0; i < seg; i++) for (let r = 0; r < n - 1; r++) {
      const a = i * n + r;
      const b = (i + 1) * n + r;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    this.addMesh('backdrop_volcano', positions, indices, colors);
    // The crater floor's glow: a steady, dull ember colour (no light, no flicker).
    const top = base + height * 0.86;
    const glow: number[] = [cx, top + 0.5, cz];
    const glowIdx: number[] = [];
    const glowCol: number[] = [1, 1, 1, 1];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      glow.push(cx + Math.sin(a) * radius * 0.055, top + 1, cz + Math.cos(a) * radius * 0.055);
      glowCol.push(1, 1, 1, 1);
      if (i > 0) glowIdx.push(0, i, i + 1);
    }
    const ember = this.addMesh('backdrop_volcano_glow', glow, glowIdx, glowCol);
    const emberMat = ember.material as StandardMaterial;
    emberMat.disableLighting = true;
    emberMat.emissiveColor = Color3.FromHexString('#b4471c');
    // The plume: puffs rising from the crater, growing and leaning east with the wind, see-through grey.
    const puffs: number[] = [];
    const puffIdx: number[] = [];
    const puffCol: number[] = [];
    const lat = 6;
    const lon = 10;
    for (let k = 0; k < 9; k++) {
      const pr = 34 + k * 16 + rand() * 10;
      const px = cx + k * k * 4.5 + k * 10;
      const py = base + height * 0.95 + 25 + k * 52;
      const pz = cz + (rand() - 0.5) * 30;
      const shade = 0.42 + k * 0.035;
      const start = puffs.length / 3;
      for (let i = 0; i <= lat; i++) {
        const t = (i / lat) * Math.PI;
        for (let j = 0; j <= lon; j++) {
          const p = (j / lon) * Math.PI * 2;
          puffs.push(px + Math.sin(t) * Math.cos(p) * pr, py + Math.cos(t) * pr * 0.7, pz + Math.sin(t) * Math.sin(p) * pr);
          puffCol.push(shade, shade, shade * 0.98, 1);
        }
      }
      for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
        const a = start + i * (lon + 1) + j;
        const b = a + lon + 1;
        puffIdx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const plume = this.addMesh('backdrop_volcano_smoke', puffs, puffIdx, puffCol);
    const smokeMat = plume.material as StandardMaterial;
    smokeMat.alpha = 0.62;
    smokeMat.emissiveColor = new Color3(0.25, 0.24, 0.23);
  }

  /** A ring of land round the map: a crest line from layered noise, coloured from its foot up. */
  private ridge(
    area: PlayArea,
    radius: number,
    depth: number,
    base: number,
    rand: () => number,
    o: { height: [number, number]; roughness: number; low: string; high: string; snow?: number; mesa?: boolean; islands?: boolean },
  ): void {
    const N = 360;
    const waves = Array.from({ length: 7 }, (_, i) => ({ f: [2, 3, 5, 8, 13, 21, 34][i]!, p: rand() * Math.PI * 2, a: i < 3 ? 1 / (i + 1) : (o.roughness * 0.6) / (i - 1) }));
    const total = waves.reduce((s, w) => s + w.a, 0);
    const crest = (a: number) => {
      let v = 0;
      for (const w of waves) v += Math.sin(a * w.f + w.p) * w.a;
      let u = (v / total) * 0.5 + 0.5; // 0..1
      if (o.mesa) u = u < 0.45 ? u * 0.3 : 0.55 + Math.round(u * 3) / 3 * 0.45; // flat tops, steep sides
      if (o.islands) u = Math.max(0, (u - 0.55) / 0.45);
      return o.height[0] + (o.height[1] - o.height[0]) * u;
    };
    // Profile across the ring: foot, shoulder, crest, back slope, far foot.
    const profile: [number, number][] = o.mesa
      ? [[0, 0], [0.16, 0.92], [0.22, 1], [0.7, 1], [0.78, 0.9], [1, 0.2]]
      : [[0, 0], [0.18, 0.35], [0.38, 0.8], [0.5, 1], [0.72, 0.7], [1, 0.25]];
    const low = Color3.FromHexString(o.low);
    const high = Color3.FromHexString(o.high);
    const snow = new Color3(0.93, 0.95, 0.98);
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const h = crest(a);
      const jitter = Math.sin(a * 47 + 1.3) * 0.04;
      for (const [d, k] of profile) {
        const r = radius + depth * (d + jitter * d);
        const y = base + h * k;
        positions.push(area.centre[0] + Math.sin(a) * r, y, area.centre[1] + Math.cos(a) * r);
        const c = Color3.Lerp(low, high, k);
        if (o.snow !== undefined) Color3.LerpToRef(c, snow, snowAt(h * k, o.snow), c);
        colors.push(c.r, c.g, c.b, 1);
      }
    }
    const n = profile.length;
    for (let i = 0; i < N; i++) for (let r = 0; r < n - 1; r++) {
      const a = i * n + r;
      const b = (i + 1) * n + r;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
    tellTriangles(this.addMesh('backdrop_ridge', positions, indices, colors));
  }

  /**
   * Trees on rolling ground round the map: our pines, spruces and oaks as their far stand-ins (in play), or one cone
   * mesh of thousands of instances (MapMaker, no model library). None in the sea past a shore; the others stand where
   * they would without one.
   */
  private trees(area: PlayArea, inner: number, outer: number, base: number, rand: () => number, inSea: (x: number, z: number) => boolean): void {
    if (this.models) {
      const kinds = [PINE, SPRUCE, PINE, OAK, SPRUCE, MAPLE];
      const copies: EnvCopy[] = [];
      for (let i = 0; i < 1800; i++) {
        const a = rand() * Math.PI * 2;
        const r = inner + Math.sqrt(rand()) * (outer - inner);
        const s = 1 + rand() * 0.6 + (r - inner) / 260;
        copies.push({ model: kinds[Math.floor(rand() * kinds.length)]!, x: area.centre[0] + Math.sin(a) * r, y: base + 1.5, z: area.centre[1] + Math.cos(a) * r, yaw: rand() * Math.PI * 2, scale: s });
      }
      this.scatter(copies.filter((c) => !inSea(c.x, c.z)), true);
      return;
    }
    const cone: number[] = [];
    const colors: number[] = [];
    const idx: number[] = [];
    const seg = 6;
    const ring = (y: number, r: number, c: string) => {
      const col = Color3.FromHexString(c);
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        cone.push(Math.sin(a) * r, y, Math.cos(a) * r);
        colors.push(col.r, col.g, col.b, 1);
      }
    };
    ring(0, 0.25, '#4a3524');
    ring(1.2, 0.25, '#4a3524');
    ring(1.2, 1.6, '#2f4a2c');
    ring(4.5, 0.9, '#36532f');
    ring(4.5, 1.2, '#36532f');
    ring(8, 0.05, '#45663a');
    for (const [a, b] of [[0, 1], [2, 3], [4, 5]] as const) for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      idx.push(a * seg + i, b * seg + i, a * seg + j, a * seg + j, b * seg + i, b * seg + j);
    }
    const mesh = this.addMesh('backdrop_trees', cone, idx, colors);
    const count = 2600;
    const matrices = new Float32Array(count * 16);
    let standing = 0;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = inner + Math.sqrt(rand()) * (outer - inner);
      const s = 1.2 + rand() * 1.6 + (r - inner) / 160;
      const [x, z, tall] = [area.centre[0] + Math.sin(a) * r, area.centre[1] + Math.cos(a) * r, s * (0.8 + rand() * 0.5)];
      if (!inSea(x, z)) Matrix.Compose(new Vector3(s, tall, s), Quaternion.Identity(), new Vector3(x, base + 1.5, z)).copyToArray(matrices, standing++ * 16);
    }
    mesh.thinInstanceSetBuffer('matrix', matrices.subarray(0, standing * 16), 16, true);
    mesh.alwaysSelectAsActiveMesh = true;
  }

  /** A skyline of towers round the map, windows lit at night. */
  private city(area: PlayArea, inner: number, outer: number, base: number, rand: () => number, night: boolean): void {
    const positions: number[] = [];
    const uvs: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const tints = ['#7d8794', '#8f8a82', '#6a7480', '#9aa3ad', '#5e6670', '#a39a8e'].map((c) => Color3.FromHexString(c));
    for (let i = 0; i < 520; i++) {
      const a = rand() * Math.PI * 2;
      const r = inner + rand() * (outer - inner);
      const w = 14 + rand() * 26;
      const d = 14 + rand() * 26;
      // Taller towers cluster in a few downtown directions.
      const downtown = Math.max(0, Math.cos(a * 3 + 1)) ** 3;
      const h = 12 + rand() * 40 + downtown * rand() * 140 + (r - inner) * 0.05;
      const cx = area.centre[0] + Math.sin(a) * r;
      const cz = area.centre[1] + Math.cos(a) * r;
      const yaw = a + (rand() - 0.5) * 0.3;
      const tint = tints[i % tints.length]!;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const corner = (x: number, z: number): [number, number] => [cx + x * c + z * s, cz - x * s + z * c];
      const pts = [corner(-w / 2, -d / 2), corner(w / 2, -d / 2), corner(w / 2, d / 2), corner(-w / 2, d / 2)];
      for (let f = 0; f < 4; f++) {
        const [x0, z0] = pts[f]!;
        const [x1, z1] = pts[(f + 1) % 4]!;
        const len = f % 2 === 0 ? w : d;
        const k = positions.length / 3;
        positions.push(x0, base, z0, x1, base, z1, x1, base + h, z1, x0, base + h, z0);
        // One texture repeat per 32 × 32 m of wall (8 storeys of 4 m windows).
        const u0 = rand();
        uvs.push(u0, 0, u0 + len / 32, 0, u0 + len / 32, h / 32, u0, h / 32);
        for (let v = 0; v < 4; v++) colors.push(tint.r, tint.g, tint.b, 1);
        indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
      }
      const k = positions.length / 3;
      for (const [x, z] of pts) positions.push(x, base + h, z);
      uvs.push(0, 0, 0, 0, 0, 0, 0, 0);
      for (let v = 0; v < 4; v++) colors.push(tint.r * 0.8, tint.g * 0.8, tint.b * 0.8, 1);
      indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const mesh = this.addMesh('backdrop_city', positions, indices, colors, uvs);
    const mat = mesh.material as StandardMaterial;
    // Under a day cycle the facade is built by day and its lit windows glow in at dusk (setNightGlow).
    const tex = windows(this.scene, night && !this.cycling);
    mat.diffuseTexture = tex;
    if (this.cycling) {
      const lit = windows(this.scene, true);
      mat.emissiveTexture = lit;
      mat.emissiveColor = new Color3(0, 0, 0);
      this.glowMats.push(mat);
      this.materials.push(lit);
    } else if (night) {
      mat.emissiveTexture = tex;
      mat.emissiveColor = new Color3(1, 0.85, 0.6);
    }
    this.materials.push(tex);
  }

  private addMesh(name: string, positions: number[], indices: number[], colors: number[], uvs?: number[]): Mesh {
    const mesh = new Mesh(name, this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.colors = colors;
    if (uvs) vd.uvs = uvs;
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    vd.normals = normals;
    vd.applyToMesh(mesh);
    const mat = new StandardMaterial(`${name}_mat`, this.scene);
    mat.specularColor = Color3.Black();
    mat.backFaceCulling = false;
    mat.emissiveColor = new Color3(0.12, 0.12, 0.12);
    cloudReady(mat);
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    this.meshes.push(mesh);
    this.materials.push(mat);
    return mesh;
  }
}

interface PlayArea {
  min: [number, number];
  max: [number, number];
  centre: [number, number];
  /** Distance from the centre to the farthest corner. */
  radius: number;
  /** Lowest floor (or terrain) height. */
  floor: number;
}

/** The lowest of a terrain's heights (kept with the list: MapMaker builds the backdrop after every edit). */
const lowest = new WeakMap<object, number>();
function lowestHeight(heights: readonly number[]): number {
  let low = lowest.get(heights);
  if (low === undefined) {
    low = Infinity;
    for (const h of heights) if (h < low) low = h;
    lowest.set(heights, low);
  }
  return low;
}

/** The map's footprint: its terrain, everything built, and its boundary. */
function playArea(doc: MapDocument, boxes: readonly WorldBox[]): PlayArea {
  let floor = Infinity;
  // (Plain numbers over the boxes: this runs over every one of them after every MapMaker edit.)
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    if (b.kind === 'barrier') continue;
    // (An upright box is its own bounds.)
    const { min: lo, max: hi } = worldBoxBounds(b);
    if (lo[0] < x0) x0 = lo[0];
    if (lo[2] < z0) z0 = lo[2];
    if (hi[0] > x1) x1 = hi[0];
    if (hi[2] > z1) z1 = hi[2];
    const low = hi[1] < 0.5 ? hi[1] : lo[1];
    if (low < floor) floor = low;
  }
  const min: [number, number] = [x0, z0];
  const max: [number, number] = [x1, z1];
  const grow = (x: number, z: number) => {
    min[0] = Math.min(min[0], x);
    min[1] = Math.min(min[1], z);
    max[0] = Math.max(max[0], x);
    max[1] = Math.max(max[1], z);
  };
  const t = doc.terrain;
  if (t) {
    grow(t.origin[0], t.origin[1]);
    grow(t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing);
    floor = Math.min(floor, t.baseY + lowestHeight(t.heights) / 100);
  }
  if (doc.bounds) {
    grow(doc.bounds.min[0], doc.bounds.min[1]);
    grow(doc.bounds.max[0], doc.bounds.max[1]);
  }
  // Roads and trails: level ground under them, not the berm that rises past the map's edge.
  const roads = t ? null : pathsExtent(doc.paths);
  if (roads) {
    grow(roads.min[0], roads.min[1]);
    grow(roads.max[0], roads.max[1]);
  }
  if (!Number.isFinite(min[0])) {
    min[0] = min[1] = -16;
    max[0] = max[1] = 16;
  }
  if (!Number.isFinite(floor)) floor = 0;
  // A little apron round built maps so the ground doesn't start right at a wall.
  if (!t) {
    min[0] -= 2;
    min[1] -= 2;
    max[0] += 2;
    max[1] += 2;
  }
  const centre: [number, number] = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2];
  return { min, max, centre, radius: Math.hypot(max[0] - centre[0], max[1] - centre[1]), floor: Math.round(floor * 100) / 100 };
}

/** Points round a rectangle's edge, about `step` metres apart, going round once. */
function perimeter(min: [number, number], max: [number, number], step: number): [number, number][] {
  const out: [number, number][] = [];
  const corners: [number, number][] = [min, [max[0], min[1]], max, [min[0], max[1]]];
  for (let i = 0; i < 4; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 4]!;
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  return out;
}

/** How far walls or bounds may reach past a map's own ground and still have a level strip fill what lies between, metres. */
const EDGE_STRIP = 12;

/** What the land outside takes from the terrain: its edge's heights and place, and the ground it carries on with. */
function landKey(doc: MapDocument): string {
  const t = doc.terrain;
  if (!t) return '';
  const edge: number[] = [];
  const last = (t.rows - 1) * t.cols;
  for (let c = 0; c < t.cols; c++) edge.push(t.heights[c]!, t.heights[last + c]!);
  for (let r = 0; r < t.rows; r++) edge.push(t.heights[r * t.cols]!, t.heights[r * t.cols + t.cols - 1]!);
  return `${backdropGroundSurface(doc)}|${t.origin.join()}|${t.spacing}|${t.cols}|${t.rows}|${t.baseY}|${edge.join()}`;
}

/** The far corner of a map's own ground. */
function terrainEnd(t: TerrainData): [number, number] {
  return [t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing];
}

/** How far the play area reaches past the terrain at most. */
function pastTerrain(area: PlayArea, t: TerrainData): number {
  const end = terrainEnd(t);
  return Math.max(t.origin[0] - area.min[0], t.origin[1] - area.min[1], area.max[0] - end[0], area.max[1] - end[1]);
}

/** A point of the map's edge the land outside starts at: its height, how far out from it the area ends, and whether the land goes on outwards from it (`far`) or only meets the map there. */
interface RimPoint {
  x: number;
  z: number;
  y: number;
  out: number;
  far: boolean;
}

/** The terrain's own edge points, going round once from a corner; about one every 4 m goes on outwards. */
function terrainRim(t: TerrainData, area: PlayArea): RimPoint[] {
  const c1 = t.cols - 1;
  const r1 = t.rows - 1;
  const points: [number, number][] = [];
  for (let c = 0; c < c1; c++) points.push([c, 0]);
  for (let r = 0; r < r1; r++) points.push([c1, r]);
  for (let c = c1; c > 0; c--) points.push([c, r1]);
  for (let r = r1; r > 0; r--) points.push([0, r]);
  const every = farEvery(t);
  return points.map(([c, r]) => {
    // (Both corners of a side go on outwards, however many points lie between.)
    const far = (c === c1 || c % every === 0) && (r === r1 || r % every === 0);
    const x = t.origin[0] + c * t.spacing;
    const z = t.origin[1] + r * t.spacing;
    const away = Math.hypot(x - area.centre[0], z - area.centre[1]);
    const out = away * (outTo(area.min, area.max, area.centre, x, z) - 1);
    return { x, z, y: vertexY(t, c, r), out: out > 0.01 ? out : 0, far };
  });
}

/** Every how many of the terrain's edge points the land outside goes on outwards: about every 4 m. */
const farEvery = (t: TerrainData) => Math.max(1, Math.round(4 / t.spacing));

/** Where the line from `from` through (x, z) leaves a rectangle, as a share of the way to (x, z): 1 is there, 2 twice as far. */
function outTo(min: readonly [number, number], max: readonly [number, number], from: readonly [number, number], x: number, z: number): number {
  const dx = x - from[0];
  const dz = z - from[1];
  const side = (d: number, at: number, lo: number, hi: number) => (d > 0 ? (hi - at) / d : d < 0 ? (lo - at) / d : Infinity);
  return Math.min(side(dx, from[0], min[0], max[0]), side(dz, from[1], min[1], max[1]));
}

/** Ground height where the map ends: the terrain's edge there, or the lowest floor. */
function edgeHeight(doc: MapDocument, x: number, z: number, floor: number): number {
  const t = doc.terrain;
  if (!t) return floor - 0.05;
  const c = Math.max(0, Math.min(t.cols - 1, Math.round((x - t.origin[0]) / t.spacing)));
  const r = Math.max(0, Math.min(t.rows - 1, Math.round((z - t.origin[1]) / t.spacing)));
  return vertexY(t, c, r);
}

export function skyFor(backdrop: Backdrop, doc: MapDocument): SkyDefinition {
  const sky = SKIES.get(backdrop.sky) ?? SKIES.get('plain')!;
  if (sky.id !== 'plain') return sky;
  // The theme's flat colour.
  const theme = doc.classicStructure.theme;
  const colour = THEME_SKY.get(theme) ?? sky.horizon;
  return { ...sky, horizon: colour, zenith: colour };
}

const THEME_SKY = new Map(CORE_THEMES.map((t) => [t.id, t.sky]));

/** A deterministic random stream from a string (the same scenery every time a map loads). */
function seeded(text: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

/** Stars and a faint band of galaxy, drawn into an equirectangular texture. */
function starfield(scene: Scene): RawTexture {
  const w = 2048;
  const h = 1024;
  const px = new Uint8Array(w * h * 4);
  const rand = seeded('stars');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // A soft diagonal band of the galaxy.
      const band = Math.exp(-(((y / h - 0.5 - Math.sin((x / w) * Math.PI * 2) * 0.18) * 7) ** 2));
      px[i] = 4 + band * 22;
      px[i + 1] = 5 + band * 18;
      px[i + 2] = 12 + band * 34;
      px[i + 3] = 255;
    }
  }
  for (let s = 0; s < 9000; s++) {
    const x = Math.floor(rand() * w);
    const y = Math.floor(rand() * h);
    const b = rand() ** 3 * 255;
    const warm = rand();
    const i = (y * w + x) * 4;
    px[i] = Math.min(255, px[i]! + b * (0.8 + warm * 0.2));
    px[i + 1] = Math.min(255, px[i + 1]! + b * 0.85);
    px[i + 2] = Math.min(255, px[i + 2]! + b * (1 - warm * 0.2));
  }
  return RawTexture.CreateRGBATexture(px, w, h, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
}

/** A block of facade, 8 windows across and 8 storeys up; at night some windows are lit. */
export function windows(scene: Scene, night: boolean): RawTexture {
  const n = 256;
  const cell = 32;
  const px = new Uint8Array(n * n * 4);
  const rand = seeded('windows');
  const lit = Array.from({ length: 64 }, () => rand() > 0.6);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      const wx = x % cell;
      const wy = y % cell;
      const inWindow = wy > 8 && wy < 25 && wx > 4 && wx < 28;
      const on = lit[Math.floor(y / cell) * 8 + Math.floor(x / cell)];
      const v = inWindow ? (night ? (on ? 255 : 22) : 110) : night ? 8 : 205;
      px[i] = px[i + 1] = px[i + 2] = v;
      px[i + 3] = 255;
    }
  }
  const tex = RawTexture.CreateRGBATexture(px, n, n, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  tex.wrapU = tex.wrapV = Texture.WRAP_ADDRESSMODE;
  return tex;
}

function smooth(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function pick3<T>(rand: () => number, xs: readonly T[]): T {
  return xs[Math.floor(rand() * xs.length)]!;
}

/** The belt past the border: berm and hill heights (m), what stands on it, and how thickly. */
interface BeltProfile {
  berm: number;
  hills: number;
  props: readonly string[];
  buildings: boolean;
  density: number;
  /** What the city blocks past the border are painted with (BLOCK_PAINTS). */
  paints?: readonly string[];
}

/**
 * What dresses the belt: prop ids without their `prop.` (rocks, logs, ruins, city clutter), our kit families by full
 * id (`kit.…`: the walls, fences and bins that were Kenney pieces; never a retired prop a family replaces) and, for the
 * plants, our species by full id (`env.…`, `#variant`; Environment Phase 2: they were Kenney trees, bushes, cacti and
 * palms), drawn through an EnvScatter with their levels of detail and far stand-ins.
 */
const beltModel = (m: string): string => (m.includes('.') ? m : `prop.${m}`);
const OAK = 'env.broadleaf.oak';
const MAPLE = 'env.broadleaf.maple';
const PINE = 'env.conifer.pine_tall';
const SPRUCE = 'env.conifer.spruce';
const LAUREL = 'env.shrub.laurel';
const SAGUARO = 'env.cactus.saguaro';
// Our own rocks and fallen logs. Looks by number: boulders, outcrop, slab and log 0 bare, 1 moss; the shard 2 snow, 3 sandstone;
// sandstone 0 tan, 1 red; pebbles 0 grey, 1 sand; spires 0 red.
const BOULDER = 'env.rock.boulder_round';
const ANGULAR = 'env.rock.boulder_angular';
const OUTCROP = 'env.rock.outcrop';
const SLAB = 'env.rock.slab';
const SHARD = 'env.rock.boulder_shard';
const SANDSTONE = 'env.rock.sandstone';
const SPIRES = 'env.rock.sandstone_spires';
const PEBBLES = 'env.rock.pebbles';
const LOG = 'env.deadwood.log';
const NATURE = [OAK, OAK, MAPLE, MAPLE, MAPLE, PINE, OAK, MAPLE, LAUREL, 'env.shrub.broadleaf', `${BOULDER}#1`, LOG] as const;
const BELTS: Record<string, BeltProfile> = {
  none: { berm: 2, hills: 4, props: [`${BOULDER}#1`, `${ANGULAR}#1`, LAUREL, MAPLE], buildings: false, density: 0.6 },
  hills: { berm: 3.5, hills: 9, props: NATURE, buildings: false, density: 0.8 },
  forest: { berm: 4, hills: 11, props: [PINE, SPRUCE, SPRUCE, PINE, OAK, MAPLE, SPRUCE, PINE, OAK, LAUREL, `${BOULDER}#1`, LOG], buildings: false, density: 1.3 },
  mountains: { berm: 6, hills: 16, props: [PINE, SPRUCE, SPRUCE, BOULDER, OUTCROP, SHARD, SHARD, SLAB], buildings: false, density: 0.85 },
  peaks: { berm: 7, hills: 18, props: [SPRUCE, PINE, ANGULAR, OUTCROP, `${SHARD}#2`, `${SHARD}#2`], buildings: false, density: 0.7 },
  mesas: { berm: 5, hills: 10, props: [`${SANDSTONE}#1`, `${SHARD}#3`, SPIRES, SLAB, SAGUARO, `${SAGUARO}#1`, `${PEBBLES}#1`], buildings: false, density: 0.6 },
  dunes: { berm: 6, hills: 9, props: [SLAB, SANDSTONE, SAGUARO, 'env.palm.leaning', `${PEBBLES}#1`], buildings: false, density: 0.35 },
  city: { berm: 0.6, hills: 0, props: ['kit.depot.guard_frame', 'kit.depot.guard_frame_high', 'kit.station.canister', 'kit.lamp.post', 'kit.bin.waste', 'kit.station.ore_skip'], buildings: true, density: 0.9 },
  ocean: { berm: 0.5, hills: 0, props: ['env.palm.coconut', 'env.palm.leaning', BOULDER, SLAB], buildings: false, density: 0.4 },
  // Rocks only: no trees or bushes from the props (owner, 2026-11-08: our generated foliage only on new maps).
  volcano: { berm: 5, hills: 12, props: [BOULDER, OUTCROP, SLAB, ANGULAR, PEBBLES], buildings: false, density: 0.45 },
};
/**
 * How large each rock and log stands in the belt (they grow with the distance, like the props; plants have their own rule):
 * boulders 2 m close in and up to 8 m far out. A look with a size of its own is named with its number.
 */
const ROCK_FIT: Record<string, number> = {
  [BOULDER]: 1.5, [ANGULAR]: 1.4, [OUTCROP]: 1.5, [SLAB]: 1.5, [SHARD]: 2.6, [`${SHARD}#3`]: 1.9, [SANDSTONE]: 1.6, [SPIRES]: 0.75, [PEBBLES]: 1.2, [LOG]: 1.3,
};
const rockFit = (model: string): number | undefined => ROCK_FIT[model] ?? ROCK_FIT[model.split('#')[0]!];

/** A line of points outwards in the ground past the border: its points at the edge and farthest out, and its triangles up to the next line (their places in the index). */
interface GroundLine {
  inner: number;
  outer: number;
  first: number;
  end: number;
}

/** From this slope on (8 degrees) things past the border lie along the hill, within 14 degrees of it either way (BackdropVisuals.turnOn). */
const HILLSIDE = 0.14;
const HILL_SPREAD = 0.15;

/** What of a thing has to be in the ground: places from its middle at scale 1, the second how far up (BackdropVisuals.seat). */
type Foot = readonly EnvVec3[];
const corners = (w: number, l: number, up = 0): Foot => [[-w / 2, up, -l / 2], [w / 2, up, -l / 2], [w / 2, up, l / 2], [-w / 2, up, l / 2]];
const rockFeet = new Map<string, Foot>();
/**
 * A rock's foot. Rocks curve in towards the ground, so these are the places all round it below which its outline (its
 * collision's) turns in by more than 45 degrees: once they are in the ground, nobody sees the rock from below.
 */
function rockFoot(model: string): Foot {
  let foot = rockFeet.get(model);
  if (!foot) {
    const [id, look] = model.split('#');
    const { size: [w, h, l], shapes } = envVariant(getEnvSpecies(id!)!, look === undefined ? look : Number(look));
    const outline = shapes.flatMap((s) => (s.kind === 'hull' ? s.points : []));
    const lowest = (a: number) => outline.reduce((p, q) => ((q[0] - p[0]) * Math.sin(a) + (q[2] - p[2]) * Math.cos(a) > q[1] - p[1] ? q : p));
    foot = outline.length ? [...new Set(Array.from({ length: 64 }, (_, k) => lowest((k * Math.PI) / 32)))] : corners(0.7 * w, 0.7 * l, 0.2 * h);
    rockFeet.set(model, foot);
  }
  return foot;
}
const NEON_PAINTS: readonly string[] = ['core.pbr_glass_facade', 'core.pbr_concrete_dark'];

/** Themes whose surroundings are their own, whatever the scenery past them. */
const THEME_BELTS: Record<string, Partial<BeltProfile>> = {
  'core.factory': { props: ['kit.station.canister', 'container_wide', 'kit.station.tall_canister', 'kit.depot.guard_frame_high', 'kit.train.tank_wagon', 'kit.crate.factory_long', 'kit.station.ore_skip', 'kit.sign.cone'], buildings: true },
  'core.industrial': { props: ['kit.container.shipping', 'kit.crate.factory_long', 'kit.barrier.concrete', 'kit.drum.steel', 'kit.crate.framed', 'kit.pipe.valve'], buildings: true },
  'core.castle': { props: [PINE, OAK, SPRUCE, MAPLE, `${BOULDER}#1`, 'kit.wall.stone_broken', LAUREL, OAK] },
  // Cool glass and concrete: no brick on the neon maps (owner, 2026-12-23).
  'core.neon': { paints: NEON_PAINTS },
  'core.neon_megacity': { paints: NEON_PAINTS },
  'core.ruins': { props: ['kit.wall.stone_broken', 'pillar', `${OUTCROP}#1`, OAK, MAPLE, LAUREL] },
  'core.manor': { props: ['kit.fence.iron', 'kit.fence.iron_broken', PINE, 'kit.hall.headstone_round', OAK, 'env.hedge.yew'] },
  'core.saloon': { props: [SAGUARO, `${SAGUARO}#1`, `${SANDSTONE}#1`, 'kit.camp.cart', 'kit.fence.town', `${SHARD}#3`] },
  'core.arctic': { props: [`${PINE}#1`, `${SPRUCE}#1`, ANGULAR, `${SHARD}#2`] },
};

/**
 * The belt's batches and merged squares are this many times as wide as the map's props' (128 m: 512 m). The belt is a
 * ring round the map seen whole from inside it, so narrow squares only split its copies into more draws: its GPU
 * instances drew every copy of a model in one draw.
 */
export const BELT_SQUARES = 4;
/** What the city blocks past the border are painted with: few, as most maps load each only for these blocks (about 2.7 MB a paint on High). */
const BLOCK_PAINTS: readonly string[] = ['core.pbr_brick_red', 'core.pbr_glass_facade', 'core.pbr_concrete_dark'];
/** The two paints the city blocks of one square wear (each paint in a square is a mesh and a draw of its own). */
function squarePaints(doc: MapDocument, paints: readonly string[], x: number, z: number): readonly string[] {
  if (paints.length <= 2) return paints;
  const without = Math.floor(seeded(`${doc.metadata.id} ${blockGroup(x, z, 0)}`)() * paints.length);
  return paints.filter((_, i) => i !== without);
}

/** City blocks are merged per material and square of this many metres (as wide as the belt's batches). */
export const BLOCK_CELL = 128 * BELT_SQUARES;
/** The merge group of a block at (x, z) in material `material`. */
export function blockGroup(x: number, z: number, material: number): string {
  return `${Math.floor(x / BLOCK_CELL)}_${Math.floor(z / BLOCK_CELL)}_${material}`;
}

/** Each model's copies in the belt (a model batches from PROP_BATCH_MIN copies, or merges with fewer). */
export function beltCopies(props: readonly Pick<PropEntity, 'model'>[]): Map<string, number> {
  const n = new Map<string, number>();
  for (const e of props) n.set(e.model, (n.get(e.model) ?? 0) + 1);
  return n;
}

/** Every catalogue model the belts name (props and kit families by id; the plants as written, `env.…`). */
export function beltModels(): string[] {
  return [...new Set([...Object.values(BELTS), ...Object.values(THEME_BELTS)].flatMap((b) => b.props ?? []).map(beltModel))];
}

function beltProfile(backdrop: Backdrop, theme: string): BeltProfile {
  const base = BELTS[backdrop.scenery] ?? BELTS.none!;
  return { ...base, ...(THEME_BELTS[theme] ?? {}) };
}
