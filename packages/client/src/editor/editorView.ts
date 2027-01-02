import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { installMaterialWalk } from '../content/freshMaterials.ts';
import '@babylonjs/core/Rendering/edgesRenderer';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
// Side-effect import: registers scene.createPickingRay.
import { Ray } from '@babylonjs/core/Culling/ray';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCapsule } from '@babylonjs/core/Meshes/Builders/capsuleBuilder';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import type { EditRect, FaceCache, MapDocument, MapEntity, MapPath, MapWeather, PropEntity, PropFlats, RenderFace, Rotation, Side, TerrainData, TilePlacement, Vec3, WorldBox } from '@tiletrigger/shared';
import { editRegion, rememberTerrainCuts, fixtureGap, groundRegion, regionTest, cutsRegion, pathsMeet, drawnLine, pathDrawLevels, pathJoins, racePath, pathDrawn, type GroundCut, boxBounds, worldBoxBounds, buildOccupancy, buriedOpenEnds, tunnelEndKey, tunnelJoins, isOpenEdge, buriedPassageLines, groundCutAt, groundCutsKey, mapGroundBores, mapWeather, withClouds, DESTRUCTIBLE_SPECS, MAX_TEAMS, placedMountDef, mountTint, PLAYER, buildMapDecor, buildMapGeometry, dynamicBlockIds, getProp, mapLiquids, terrainHeightAt, yawXZ, mapFactions, mapTeams, placementCells, viewDirection, terrainUnderFloorsAgain, type GroundUnderFloors, withPathsLaid, cutsUnderPaths, relaidPaths, hungPropLift, rebeddedEntityY, updateVisibleFaces, handFaces, propFlushLifts } from '@tiletrigger/shared';
import { PROP_CONTACTS } from '@tiletrigger/shared/propContacts';
import { ScenarioVisuals, placeScenarioNode } from '../game/scenarioVisuals.ts';
import { applyWorldGrade } from '../game/graphicsSettings.ts';
import { MapStyler, boxVertexData } from '../mapMeshes.ts';
import { BAY, doorWidth, lakeOf, pathRiver } from '@tiletrigger/shared';
import { aboveOutline, bayOutline, footprintOutline, type AboveBox, type AboveLine, type OutlineBox } from './footprintOutline.ts';
import { BreakWallMarks } from './breakWallMarks.ts';
import { buildRoadMeshes, disposeRoadMeshes } from '../roadMeshes.ts';
import { buildGuideLines, disposePathMeshes, madeFrom, movePathMeshes, pathOfMesh, redrawPathMeshes, sameMade } from '../pathMeshes.ts';
import { BackdropVisuals } from '../backdrop.ts';
import { WeatherVisuals } from '../weatherVisuals.ts';
import { loadGraphicsQuality } from '../game/graphicsSettings.ts';
import { BorderVisuals } from '../borderVisuals.ts';
import { FoliageVisuals } from '../foliage.ts';
import { ModelLibrary } from '../content/models.ts';
import { nightSky, setLampPanes } from '../content/lampPanes.ts';
import { PICKUP_HOVER, createPickupVisual } from '../game/pickupVisuals.ts';
import { createPropNode, disposePropNode, orientProp } from '../game/propVisuals.ts';
import { CityVisuals } from '../game/cityVisuals.ts';
import { createMountNode } from '../game/mountVisuals.ts';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { LevelMarks } from './levelView.ts';
import { BuildAreaVisuals } from './buildAreaVisuals.ts';
import { LevelGuides } from './levelGuides.ts';
import { GroundGlass } from './groundGlass.ts';
import { SmallIcons } from './smallIcons.ts';
import { boxLevels } from './surfaceBoxes.ts';
import { RenderGate } from './renderGate.ts';
import { installShortPassLists } from './passLists.ts';
import { isSmallThing } from './editorParts.ts';
import { VIEW_COVER_IDS, labelFits, type ScreenRect } from './viewLabels.ts';

/** A picture laid over the ground while editing (MapMaker → Terrain, owner): never part of the map. */
export interface TraceImage {
  url: string;
  /** World rectangle it covers (x east, z north). */
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  opacity: number;
}

interface EntityMarker {
  key: string;
  node: TransformNode;
  /** Selection outline for pickups. */
  ring?: Mesh;
  /** The entity the node was last put for, and what it stood on then (EditorView.placeEpoch). */
  placed?: MapEntity;
  placedEpoch?: number;
  placedLift?: number;
  /** A light's: how far its fixture was made to reach up to the ceiling over it (settle.ts fixtureGap). */
  gap?: number;
}

/** A set piece as MapMaker outlines it (placing or selected): the grid cells it claims and its ports. */
export interface PieceOutline {
  cells: readonly (readonly [number, number, number])[];
  /** The placement's id (the hover then knows it is selected). */
  id?: string;
  /** A building's map bays (4 m; footprintOutline.ts buildingBays): its outline goes round them, not its cells. */
  bays?: readonly (readonly [number, number, number])[] | null;
  /** How far over its level it stands, metres (a building on a slope, a piece with a height of its own): the outline and the ports with it. */
  lift?: number;
  ports: readonly { x: number; y: number; z: number; side: Side; kind: 'door' | 'opening'; closed: boolean; blocked: boolean }[];
}

/** A line colour a little brighter (the selected outline under the pointer). */
const brighten = (hex: string): string => '#' + [1, 3, 5].map((i) => Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55 + 255 * 0.45)).toString(16).padStart(2, '0')).join('');

/** Port marker colours: a doorway, an opening, one that faces a wall, and one the piece's own wall shuts. */
const PORT_COLOURS = { door: new Color4(0.31, 0.7, 1, 1), opening: new Color4(0.35, 0.84, 0.55, 1), blocked: new Color4(1, 0.35, 0.31, 1), closed: new Color4(0.55, 0.58, 0.62, 0.7) } as const;

/**
 * Editor scene: the map (with floor isolation), active-level grid, ghost
 * preview, selection/hover outlines, spawn and pickup markers, and a free-fly camera.
 * Pure presentation: it never changes the document.
 */
export class EditorView {
  readonly scene: Scene;
  readonly camera: FreeCamera;
  yaw = 0;
  pitch = -0.9;
  private readonly styler: MapStyler;
  private readonly backdrop: BackdropVisuals;
  /** The map's weather, previewed as it plays (Map properties; weatherVisuals.ts). */
  readonly weather: WeatherVisuals;
  private weatherKey = '';
  /** The border along the boundary (live preview of the Border setting). */
  readonly border: BorderVisuals;
  /** View → Breakable walls: the editor-only mark on walls that break (breakWallMarks.ts). */
  readonly breakMarks: BreakWallMarks;
  private readonly foliage: FoliageVisuals;
  /** The ground as glass while a level below it is edited (groundGlass.ts). */
  private readonly glass: GroundGlass;
  /** Small things' icons, drawn through what hides them (smallIcons.ts). */
  private readonly icons: SmallIcons;
  /** The level last drawn (setMap). */
  private shownLevel = 0;
  private shownLevelHeight = 4;
  private foliageTerrain: MapDocument['terrain'] = null;
  private foliageKey = '';
  private faceHighlight?: Mesh;
  private brushRing?: LinesMesh;
  /** Buried tunnels' passages, dashed on the ground over them (they are not to be seen from above otherwise). */
  private buriedLines?: LinesMesh;
  private buriedKey = '';
  /** On the level being edited: where stairs arrive and leave, and the level below's walls traced (levelGuides.ts). */
  readonly guides: LevelGuides;
  /** The level grid, the playable boundary and the build limit (buildAreaVisuals.ts). */
  readonly area: BuildAreaVisuals;
  /** The level view's marks: the preview's outline and drop line, the level's name by the pointer, PgUp's glide. */
  readonly levelMarks: LevelMarks;
  private hover?: Mesh;
  private ghost?: Mesh;
  private ghostKey = '';
  private outlines: Mesh[] = [];
  private markers = new Map<string, EntityMarker>();
  private readonly models: ModelLibrary;
  private readonly city: CityVisuals;
  private readonly scenario: ScenarioVisuals;
  private readonly mat: Record<'ghostOk' | 'ghostBad' | 'outline' | 'outlineBad' | 'pieceOk' | 'hover' | 'spawn' | 'spawnSel' | 'visor' | 'face' | 'erase' | 'pick' | 'eraseFill' | 'pickFill' | 'partPick', StandardMaterial>;
  /** Draws a set piece's ghost (its parts in their real materials, see-through). */
  private readonly pieceStyler: MapStyler;
  /** The set piece being placed: its parts under one node, built for a piece, turn, mirror and look, moved cell to cell. */
  private pieceGhost: { key: string; root: TransformNode; meshes: Mesh[]; nodes: TransformNode[] } | null = null;
  /** The ghost's footprint and ports (green or red), and what they were drawn for. */
  private pieceMarks: Mesh[] = [];
  private pieceMarksKey = '';
  /** Draws the levels other than the one being edited, ghosted. */
  private readonly dimStyler: MapStyler;
  /** Marker root node -> entity id, for picking entities by their meshes. */
  private readonly nodeEntity = new Map<TransformNode, string>();
  /** Hover highlight (erase: red, select: cyan) and what it was built for. */
  private pickBoxes: Mesh[] = [];
  private mapMeshes: Mesh[] = [];
  /** The race track's road, curbs and arches (rebuilt with the map). */
  private roadMeshes: Mesh[] = [];
  /** What those were made from (madeFrom). */
  private roadMade: readonly unknown[] = [];
  private dimMeshes: Mesh[] = [];
  /** What the meshes were last built from: an edit rebuilds only what it changed (a prop moved: no tile, terrain or road meshes). */
  private builtTheme = '';
  private drawnPaths: MapDocument['paths'] | null = null;
  private drawnTerrain: MapDocument['terrain'] | undefined = undefined;
  /** The cuts the drawn ground was built with (groundCutsKey). */
  private drawnCuts = '';
  /** Those cuts themselves (where they changed, the paths there are drawn again). */
  private drawnBores: readonly GroundCut[] = [];
  /**
   * What edits made again and what they kept, since MapMaker opened (tests, tools/perf/mapmaker-times): paths drawn
   * again and kept when one of them or the ground changed; the ground's meshes built, and moved where they are; entities'
   * visuals made, and brought back as they were.
   */
  readonly redraws = { paths: 0, pathsKept: 0, ground: 0, groundMoved: 0, nodes: 0, nodesKept: 0 };
  /** The document's ground with its paths laid in (paths.ts), worked out again only when the ground or the paths change. */
  private laid: { from: MapDocument['terrain']; paths: MapDocument['paths']; bores: string; terrain: MapDocument['terrain'] } | null = null;
  /** The ground as played (paths laid in, kept under every floor): what the terrain, plants and roads are drawn on. */
  private shownTerrain: MapDocument['terrain'] = null;
  /** The ground each lake was last drawn on, and that drawing's key part (setEntities). */
  private readonly lakeShown = new Map<string, { ground: MapDocument['terrain']; sig: string }>();

  /** What a lake's drawing depends on besides the entity: its point and the ground its flood covers (worked out once a ground). */
  private lakeKey(e: Extract<MapEntity, { kind: 'water' }>): string {
    const at = `${e.position.join(',')}:${e.size[1]}`;
    const had = this.lakeShown.get(e.id);
    if (had && had.ground === this.shownTerrain && had.sig.startsWith(`${at}|`)) return had.sig;
    const t = this.shownTerrain;
    const f = lakeOf(e, t);
    let sum = 0;
    if (f && t) for (let r = f.r0; r <= f.r1 + 1; r++) for (let c = f.c0; c <= f.c1 + 1; c++) sum = (sum * 31 + t.heights[r * t.cols + c]!) | 0;
    const sig = `${at}|${f ? `${f.count},${f.c0},${f.r0},${f.c1},${f.r1},${sum}` : 'dry'}`;
    this.lakeShown.set(e.id, { ground: t, sig });
    return sig;
  }
  /** The laid ground `shownTerrain` was kept under the floors from. */
  private shownLaid: MapDocument['terrain'] = null;
  /** What the props are re-bedded from (the document's own ground) and against (the map's geometry as made), with each prop's (start point's, pickup's, mount's) re-bedded base (settle.ts rebeddedEntityY). */
  private groundMade: MapDocument['terrain'] = null;
  private groundBoxes: readonly WorldBox[] = [];
  private rebedCache = new WeakMap<MapEntity, number | null>();
  /** The document last drawn (setMap), what the next edit's region is worked out against. */
  private drawnDoc: MapDocument | null = null;
  /** Where the last setMap's edit changed the boxes, for setEntities (null: everywhere; undefined: none worked out). */
  private boxRegion: readonly EditRect[] | null | undefined = undefined;
  private shownAll = false;
  private pathMeshes: Mesh[] = [];
  /** Routes (paths not drawn in the game), dashed. */
  private guideLines: Mesh[] = [];
  private gizmo?: LinesMesh;
  private pickKey = '';

  constructor(engine: AbstractEngine) {
    // A material's dirty mark walks only the meshes it is drawn on (content/freshMaterials.ts), as in a match.
    installMaterialWalk();
    // A Test's render passes leave nothing on this scene's meshes (passLists.ts).
    installShortPassLists();
    this.scene = new Scene(engine);
    this.scene.clearColor = new Color4(0.16, 0.18, 0.21, 1);
    applyWorldGrade(this.scene, { vignette: false });
    this.scene.skipPointerMovePicking = true;
    this.camera = new FreeCamera('editorCam', new Vector3(0, 22, -18), this.scene);
    this.camera.inputs.clear();
    this.camera.minZ = 0.1;
    this.camera.maxZ = 4000;
    this.camera.fov = 1.0;
    const hemi = new HemisphericLight('hemi', new Vector3(0.3, 1, 0.2), this.scene);
    hemi.intensity = 0.8;
    hemi.groundColor = new Color3(0.3, 0.3, 0.32);
    new DirectionalLight('sun', new Vector3(-0.4, -1, 0.3), this.scene).intensity = 0.5;
    this.styler = new MapStyler(this.scene);
    // Sculpt strokes move the ground in place (previewTerrain).
    this.styler.terrainKeep = true;
    this.dimStyler = new MapStyler(this.scene, this.styler);
    this.pieceStyler = new MapStyler(this.scene, this.styler);
    this.backdrop = new BackdropVisuals(this.scene, this.styler);
    this.weather = new WeatherVisuals(this.scene, loadGraphicsQuality());
    this.models = new ModelLibrary(this.scene);
    this.city = new CityVisuals(this.models, 'edcity');
    this.border = new BorderVisuals(this.scene, this.styler, this.models);
    this.breakMarks = new BreakWallMarks(this.scene);
    this.foliage = new FoliageVisuals(this.scene, this.models);
    this.glass = new GroundGlass(this.scene);
    this.icons = new SmallIcons(this.scene, (mesh, id) => {
      if (id) this.nodeEntity.set(mesh, id);
      else this.nodeEntity.delete(mesh);
    });
    this.scene.onBeforeRenderObservable.add(() => {
      this.icons.update(this.camera.position);
      this.glass.update(this.camera.position);
    });
    this.scene.onBeforeRenderObservable.add(() => this.foliage.update(this.camera.position));
    this.area = new BuildAreaVisuals(this.scene);
    this.guides = new LevelGuides(this.scene);
    this.levelMarks = new LevelMarks(this.scene);
    this.scene.onBeforeRenderObservable.add(() => {
      this.levelMarks.step(this.camera);
      this.area.update(this.camera.position, viewDirection(this.yaw, this.pitch));
    });
    this.scenario = new ScenarioVisuals(this.scene, { editor: true });
    this.scenario.models = this.models;
    // A figure's character arrives after the map is drawn: show it (MapMaker draws only when something changes).
    this.scenario.onFigureReady = () => this.gate.wake();

    const flat = (name: string, hex: string, alpha = 1, wire = false) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.emissiveColor = Color3.FromHexString(hex).scale(wire ? 1 : 0.35);
      m.specularColor = Color3.Black();
      m.alpha = alpha;
      m.wireframe = wire;
      m.disableLighting = wire;
      return m;
    };
    this.mat = {
      // Light fill plus edge lines: big pieces (plazas, tall halls) shouldn't wall off the view.
      ghostOk: flat('ghostOk', '#58d68d', 0.18),
      ghostBad: flat('ghostBad', '#ff5a4f', 0.25),
      outline: flat('outline', '#ffb03b', 1, true),
      outlineBad: flat('outlineBad', '#ff5a4f', 1, true),
      pieceOk: flat('pieceOk', '#58d68d', 1, true),
      hover: flat('hover', '#ffffff', 1, true),
      spawn: flat('spawn', '#4fb3ff'),
      spawnSel: flat('spawnSel', '#ffb03b'),
      visor: flat('visorMat', '#1c1f26'),
      face: flat('faceHi', '#ffb03b', 0.35),
      erase: flat('eraseHi', '#ff4d4d', 1, true),
      pick: flat('pickHi', '#00d1ff', 1, true),
      eraseFill: flat('eraseFill', '#ff4d4d', 0.22),
      pickFill: flat('pickFill', '#00d1ff', 0.12),
      // One part of a building picked with Alt-click (partPick.ts): stronger than the Build tool's red ghost, drawn over all.
      partPick: flat('partPick', '#ff5a4f', 0.5),
    };
    this.applyCamera();
    this.watchCanvasRect();
    this.gate = new RenderGate(this.scene, engine.getRenderingCanvas());
  }

  /** MapMaker draws only when it needs to (renderGate.ts; `?perfoff=editoridle`: every frame). */
  readonly gate: RenderGate;

  // ---------- camera ----------

  applyCamera(): void {
    this.camera.rotation.set(-this.pitch, this.yaw, 0);
  }

  /** Move relative to the view: forward along yaw, right, and world up. */
  fly(forward: number, right: number, up: number): void {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    this.camera.position.x += s * forward + c * right;
    this.camera.position.z += c * forward - s * right;
    this.camera.position.y += up;
    this.clampCamera();
  }

  dolly(amount: number): void {
    const d = viewDirection(this.yaw, this.pitch);
    this.camera.position.addInPlace(new Vector3(d.x * amount, d.y * amount, d.z * amount));
    this.clampCamera();
  }

  /** Keep the camera out of the ground and within reach of the build area (touchpads zoom fast). */
  private clampCamera(): void {
    const p = this.camera.position;
    const reach = this.area.reach;
    // Down to the lowest build level (MapMaker phase 0: levels go to -64 m; the camera stopped at -12).
    p.y = Math.max(CAMERA_LOWEST, Math.min(600, p.y));
    p.x = Math.max(-reach, Math.min(reach, p.x));
    p.z = Math.max(-reach, Math.min(reach, p.z));
  }

  /** Back to the starting view over `target`, looking north. */
  resetView(target: Vec3): void {
    this.yaw = 0;
    this.focus(target);
  }

  look(dYaw: number, dPitch: number): void {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + dPitch));
    this.applyCamera();
  }

  focus(target: Vec3): void {
    this.pitch = -0.85;
    this.applyCamera();
    const d = viewDirection(this.yaw, this.pitch);
    const dist = 22;
    this.camera.position.set(target.x - d.x * dist, target.y - d.y * dist, target.z - d.z * dist);
  }

  /**
   * Where the canvas is on the page, read once a frame instead of on every pointer question. Asking the browser
   * straight after the panels were rewritten (the hover update inside an edit's refresh) made it lay the whole page
   * out there and then: 25 ms of every edit on a big map. It is read again after each frame is drawn (the layout the
   * browser is about to do anyway), dropped when the window is resized or scrolled or the canvas changes size, and
   * never trusted for longer than a frame (MapMaker left and come back to, a zoom: the next question reads it afresh).
   */
  private canvasRect: { rect: DOMRect | null; frame: number } | null = null;

  private readCanvasRect(): DOMRect | null {
    const engine = this.scene.getEngine();
    const rect = (engine.getRenderingCanvasClientRect() as DOMRect | null) ?? null;
    this.canvasRect = { rect, frame: engine.frameId };
    return rect;
  }

  private viewRect(): DOMRect | null {
    const kept = this.canvasRect;
    if (kept && this.scene.getEngine().frameId - kept.frame <= 1) return kept.rect;
    return this.readCanvasRect();
  }

  /** The canvas rectangle is asked for afresh when anything may have moved it. */
  private watchCanvasRect(): void {
    if (typeof window === 'undefined') return;
    const drop = () => (this.canvasRect = null);
    window.addEventListener('resize', drop);
    window.addEventListener('scroll', drop, true);
    window.visualViewport?.addEventListener('resize', drop);
    const canvas = this.scene.getEngine().getRenderingCanvas();
    if (canvas && typeof ResizeObserver !== 'undefined') new ResizeObserver(drop).observe(canvas);
  }

  /** World-space ray under the pointer. */
  pointerRay(clientX: number, clientY: number): { origin: Vec3; dir: Vec3 } | null {
    const rect = this.viewRect();
    if (!rect) return null;
    const ray = this.scene.createPickingRay(clientX - rect.left, clientY - rect.top, null, this.camera);
    return { origin: { x: ray.origin.x, y: ray.origin.y, z: ray.origin.z }, dir: { x: ray.direction.x, y: ray.direction.y, z: ray.direction.z } };
  }

  /** Intersect the pointer ray with the horizontal plane y = planeY. */
  pickPlane(clientX: number, clientY: number, planeY: number): Vec3 | null {
    const rect = this.viewRect();
    if (!rect) return null;
    const ray = this.scene.createPickingRay(clientX - rect.left, clientY - rect.top, null, this.camera);
    if (Math.abs(ray.direction.y) < 1e-6) return null;
    const t = (planeY - ray.origin.y) / ray.direction.y;
    if (t <= 0) return null;
    return { x: ray.origin.x + ray.direction.x * t, y: planeY, z: ray.origin.z + ray.direction.z * t };
  }

  /** Screen (client) coordinates of a world point; used by automation and future tooltips. */
  project(p: Vec3): { x: number; y: number } {
    const rect = this.viewRect()!;
    const v = Vector3.Project(new Vector3(p.x, p.y, p.z), Matrix.Identity(), this.scene.getTransformMatrix(), this.camera.viewport.toGlobal(rect.width, rect.height));
    return { x: rect.left + v.x, y: rect.top + v.y };
  }

  /** Like project, but null for a point behind the camera (it would land on screen mirrored). */
  projectInView(p: Vec3): { x: number; y: number } | null {
    const d = viewDirection(this.yaw, this.pitch);
    const c = this.camera.position;
    if ((p.x - c.x) * d.x + (p.y - c.y) * d.y + (p.z - c.z) * d.z <= this.camera.minZ) return null;
    return this.project(p);
  }

  /**
   * Like projectInView, but null too when the point is outside the open part of the view (the canvas runs under the
   * side panels: a label there would sit over the palette or the inspector). `mx`, `my`: the room the label needs to
   * each side and above (px), so none of it reaches over a panel.
   */
  projectOnView(p: Vec3, mx = 0, my = 0): { x: number; y: number } | null {
    const s = this.projectInView(p);
    const r = s && this.openArea();
    if (!s || !r) return null;
    return labelFits({ left: s.x - mx, right: s.x + mx, top: s.y - my, bottom: s.y }, r, r.covers) ? s : null;
  }

  private areaKept: { frame: number; area: ScreenRect & { covers: ScreenRect[] } } | null = null;
  /**
   * The canvas less the bars and side panels shown over its edges (the top bar, the status bar, the palette, the
   * inspector), and the panels floating over what is left (the tool bar, its hint line, the level strip: `covers`),
   * read once a frame.
   */
  private openArea(): (ScreenRect & { covers: ScreenRect[] }) | null {
    const r = this.viewRect();
    if (!r) return null;
    const frame = this.scene.getEngine().frameId;
    if (this.areaKept?.frame === frame) return this.areaKept.area;
    let { left, right, top, bottom } = r;
    const covers: ScreenRect[] = [];
    if (typeof document !== 'undefined') {
      // (Shown, and with a size: a hidden bar or an empty hint line covers nothing.)
      const shown = (id: string): DOMRect | null => {
        const el = document.getElementById(id);
        const c = el && el.getClientRects().length ? el.getBoundingClientRect() : null;
        return c && c.width > 0 && c.height > 0 ? c : null;
      };
      const pal = shown('ed-palette');
      const side = shown('ed-right');
      const bar = shown('ed-top');
      const foot = shown('ed-bottom');
      if (pal) left = Math.max(left, pal.right);
      if (side) right = Math.min(right, side.left);
      if (bar) top = Math.max(top, bar.bottom);
      if (foot) bottom = Math.min(bottom, foot.top);
      for (const id of VIEW_COVER_IDS) {
        const c = shown(id);
        if (c) covers.push({ left: c.left, right: c.right, top: c.top, bottom: c.bottom });
      }
    }
    const area = { left, right, top, bottom, covers };
    this.areaKept = { frame, area };
    return area;
  }

  // ---------- content ----------

  /**
   * Rebuild map meshes. Tiles above the active level are hidden unless showAll;
   * every level but the active one is drawn ghosted, so the floor being edited stands out.
   * `all`: the whole map's geometry (buildMapGeometry of `doc`), whose floors the ground is kept under.
   */
  /** The map's weather over its sky (again whenever the sky and haze were set afresh: the weather adds to the haze). */
  private showWeather(doc: MapDocument, force = false): void {
    const key = JSON.stringify([doc.weather ?? null, this.backdrop.revision]);
    if (key === this.weatherKey && !force) return;
    this.weatherKey = key;
    const t = doc.terrain;
    const ground = t ? t.baseY + [...t.heights].sort((a, b) => a - b)[Math.floor(t.heights.length * 0.2)]! / 100 : 0;
    this.weather.set(withClouds(mapWeather(doc), doc), this.backdrop.sky, ground);
  }

  /**
   * Map properties' live preview while a slider moves: the sky and light at a time of day (null: the sky's own look,
   * undefined: the map's own) and/or a weather, without an edit. The next setMap shows the map as it is again.
   */
  previewSky(doc: MapDocument, hours: number | null | undefined, weather?: MapWeather): void {
    if (hours !== undefined) this.backdrop.previewTime(doc, hours);
    this.lightLamps();
    this.showWeather(weather ? { ...doc, weather } : doc, true);
    this.weatherKey = '';
  }

  /** The street lamps' glass as in play: lit under a night or dusk sky (content/lampPanes.ts). */
  private lightLamps(): void {
    setLampPanes(this.scene, nightSky(this.backdrop.sky) ? 1 : 0);
  }

  /**
   * Boxes drawn half see-through whatever their level (Edit in place: the other copies and buildings round the copy
   * being edited, docs/STRUCTURE_DESIGNER.md section 5), and what they are for (the meshes are styled again when it changes).
   */
  seeThrough: ((b: WorldBox) => boolean) | null = null;
  seeThroughKey = '';
  /** The parts of buildings' decks (deck, legs, rails, steps) and the level each stands on: set before `setMap` (the map it is given has its set pieces expanded). */
  deckLevels: ReadonlyMap<string, number> = new Map();

  setMap(doc: MapDocument, level: number, showAll: boolean, all: readonly WorldBox[] = buildMapGeometry(doc)): WorldBox[] {
    const visibleTiles = showAll ? doc.classicStructure.tiles : doc.classicStructure.tiles.filter((t) => t.z <= level);
    const visible = { ...doc, classicStructure: { ...doc.classicStructure, tiles: visibleTiles } };
    const boxes = visibleTiles.length === doc.classicStructure.tiles.length ? [...all] : buildMapGeometry(visible);
    const drawn = [...boxes, ...buildMapDecor(visible)];
    const { levelHeight } = doc.classicStructure;
    // Which level a piece belongs to. A floor goes by its top (a level's floor slab hangs half a metre
    // below the level, and sunken floors lower still: going by the bottom put the ground floor on
    // level -1, so it was drawn ghosted with the terrain showing through it, and the next level's
    // floor on this one). Anything else goes by its middle; pieces of a tile never go below its level.
    const tileZ = new Map(doc.classicStructure.tiles.map((t) => [t.id, t.z]));
    // (A free block is a 'floor' box however tall: a slab goes by its top, a wall of blocks (a building's, MapMaker
    // phase 1) or a pillar by its middle, so it is drawn on its own level, not ghosted as the level above.)
    // (Decks: a building's deck, its legs and its rails belong to the storey they stand on, however high the deck: a
    // slab 2 m up or more would go by its top to the level above and be cut away while it is being drawn.)
    const deckZ = this.deckLevels;
    const heights = boxLevels(doc);
    const levelOf = (b: WorldBox) => {
      const deck = deckZ.get(b.sourceId);
      if (deck !== undefined) return deck;
      const byHeight = heights(b);
      const z = tileZ.get(b.sourceId);
      return z === undefined ? byHeight : Math.max(z, byHeight);
    };
    // (Editing a structure in place: everything but that copy drawn half see-through, as the levels not edited are.)
    const see = this.seeThrough;
    const onLevel = (b: WorldBox) => levelOf(b) === level && !see?.(b);
    // The level view (docs/STRUCTURE_DESIGNER.md section 17): the levels above the one being edited are cut away (a
    // building's upper storeys too), drawn only as faint outlines; Show all levels draws them ghosted, as before.
    const cut = (b: WorldBox) => !showAll && levelOf(b) > level;
    this.outlineAbove(showAll ? [] : all, levelOf, level, levelHeight);
    // The level meshes, only when the boxes (or how they're styled) changed.
    // (A tile that comes or goes styles nothing but itself: a box is only ever kept with the tile it came from, so a new
    // tile's faces are new and a gone one's are gone, map/facesUpdate.ts. What counts is a tile that stays and is painted
    // otherwise. With every tile's paint in the one text, a set piece with a room in it, put in or taken out, had all the
    // map's faces styled anew: half of its edit on St. Jasper's, MM-EDIT-DRAWN.)
    if (this.repainted(doc.classicStructure.tiles)) this.paintings++;
    const style = `${doc.classicStructure.theme}|${level}|${showAll}|${this.seeThroughKey}|${this.paintings}`;
    const restyled = style !== this.builtStyle;
    this.builtStyle = style;
    // Faces clipped against every level (a wall's top still gives way to the floor above it), then drawn in two sets.
    // After an edit only the boxes near it are clipped again (facesUpdate.ts: on St. Jasper's, 2,500 blocks, the whole
    // pass took a third of a second per edit), and where no drawn box changed (a prop moved) the meshes stay.
    // (Not of the levels cut away over the one being edited: nothing of theirs is drawn until it is wanted.)
    this.faceCache = updateVisibleFaces(this.faceCache, drawn, true, showAll ? undefined : (i) => !cut(drawn[i]!));
    handFaces(this.faceCache);
    if (restyled || this.faceCache.changed) this.buildLevelMeshes(visible, drawn, this.faceCache, onLevel, cut, restyled);
    // The ground as played (what loadMap plays, settle.ts withGroundAsPlayed): the paths laid in (paths.ts) and the
    // terrain kept under every floor (terrainUnderFloors), worked out after every edit from the document's own ground,
    // which only sculpting changes: a path or a floor that moves takes its dip with it, and the ground comes back.
    // (A road through a buried tunnel leaves the hill over it alone: the tunnels' cuts, so the tiles count too.)
    // (Keyed on the tunnels' cuts, not the tiles' list: set pieces are expanded into a new list on every edit, and the
    // ground worked out again each time took the plants with it.)
    const bores = doc.terrain ? mapGroundBores(doc).cuts : [];
    const boresKey = doc.terrain ? groundCutsKey(bores) : '';
    // (Only the cuts a laid road passes through deep under the ground decide how it lies: a basement dug away from
    // every road, or beside one at the surface, doesn't lay them again.)
    const roadCuts = groundCutsKey(cutsUnderPaths(doc.terrain, doc.paths, bores));
    if (doc.terrain !== this.laid?.from || doc.paths !== this.laid.paths || roadCuts !== this.laid.bores) {
      // (The ground moved away from every road (a structure's Fit pad): the roads stay as they were laid.)
      const kept = this.laid && doc.terrain && this.laid.from && this.laid.terrain && doc.paths === this.laid.paths && roadCuts === this.laid.bores ? relaidPaths(this.laid.from, this.laid.terrain, doc.terrain, doc.paths ?? []) : null;
      this.laid = { from: doc.terrain, paths: doc.paths, bores: roadCuts, terrain: kept ?? withPathsLaid(doc, bores).terrain };
    }
    const laid = this.laid.terrain;
    this.underFloors = laid ? terrainUnderFloorsAgain(this.underFloors, { ...doc, terrain: laid }, all) : null;
    const ground = this.underFloors?.ground ?? null;
    // The floors moved but the ground came out the same: it stays the same terrain (nothing to rebuild).
    const same = !!ground && ground !== laid && this.shownLaid === laid && !!this.shownTerrain && this.shownTerrain !== laid && sameHeights(ground, this.shownTerrain);
    const was = this.shownTerrain;
    if (!same) this.shownTerrain = ground;
    // (A tunnel moved under a hill changes no height: the ground stays, but what is cut out of it doesn't.)
    else rememberTerrainCuts(this.shownTerrain!, bores);
    this.shownLaid = laid;
    // Props bedded on the document's ground are drawn re-bedded on this one, as the game plays them.
    // Where the edit changed the boxes (editRegion: the tiles and entities that are not the objects they were): only
    // the props there are re-bedded and put again (MapMaker phase 1 step 2; on St. Jasper's every edit put all 1,000).
    const region = all === this.groundBoxes ? [] : editRegion(this.drawnDoc, doc, this.groundBoxes, all);
    this.drawnDoc = doc;
    // (Where the ground as played moved (a structure's Fit pad after a Save: some hundred heights), the props over it are
    // re-bedded too, not all of them.)
    const moved = same ? [] : groundRegion(was, this.shownTerrain, PROP_REACH);
    // (A structure's Save works its Fit pads into the document's ground as expanded: a new ground with a few hundred
    // heights changed round its copies. Only the props near those are re-bedded, not all of the map's; a new ground of
    // another size, or a first one, re-beds them all.)
    const made = doc.terrain === this.groundMade ? [] : groundRegion(this.groundMade ?? null, doc.terrain ?? null, PROP_REACH);
    // (Null: anywhere.)
    const under = made === null || moved === null || region === null ? null : [...region, ...moved, ...made];
    if (!under) this.rebedCache = new WeakMap();
    else if (under.length) {
      const inside = regionTest(under);
      for (const e of doc.entities) if ('position' in e && inside(e.position[0], e.position[2])) this.rebedCache.delete(e);
    }
    this.groundMade = doc.terrain;
    this.groundBoxes = all;
    this.boxRegion = level === this.shownLevel && showAll === this.shownAll ? under : null;
    this.shownAll = showAll;
    const shown = this.shownTerrain === doc.terrain ? doc : { ...doc, terrain: this.shownTerrain };
    // Terrain, paths and the road, only when they changed (the terrain alone took most of an edit on big maps).
    // (A buried tunnel that moves under a hill changes no height, only what it cuts out of the ground: groundBore.ts.)
    const cutsKey = this.shownTerrain ? boresKey : '';
    /** The paths the ground changed under, and where it did (null: it didn't, or they are all drawn anew). */
    let bedded: Set<string> | null = null;
    let relaid: EditRect[] | null = null;
    if (this.shownTerrain !== this.drawnTerrain || doc.classicStructure.theme !== this.builtTheme || cutsKey !== this.drawnCuts) {
      // The paths and roads lie on the ground: drawn again with it, but only those it changed under (a structure's
      // Save reshapes the ground round its copies: redrawing all of a big map's roads and paths with it was a sixth of
      // the Save's redraw; docs/FLAKES.md "Save with 10 copies"). A new ground of another size, or another theme: all of
      // them.
      const shownBores = this.shownTerrain ? bores : [];
      if (doc.classicStructure.theme === this.builtTheme) relaid = groundRegion(this.drawnTerrain ?? null, this.shownTerrain ?? null, 0);
      if (relaid) {
        const [where, joins] = [[...relaid, ...cutsRegion(this.drawnBores, shownBores)], pathJoins(doc.paths)];
        // (Each path's curve as drawn, sample to sample: a long winding road's box would cover half the map.)
        bedded = new Set((doc.paths ?? []).filter((p) => p.points.length >= 2 && pathsMeet(where, [{ points: drawnLine(p, joins).map((q) => [q.x, q.y, q.z]), width: p.width }], PATH_KEEP_MARGIN)).map((p) => p.id));
      } else this.drawnPaths = null;
      // (The ground's own meshes stay, moved and cut where they are, unless more than heights and cuts changed.)
      const moves = doc.classicStructure.theme === this.builtTheme;
      this.drawnCuts = cutsKey;
      this.drawnBores = shownBores;
      this.drawnTerrain = this.shownTerrain;
      this.builtTheme = doc.classicStructure.theme;
      if (moves && this.styler.patchTerrainHeights(shown, true)) this.redraws.groundMoved++;
      else {
        this.styler.buildTerrain(shown, 'edmap');
        this.redraws.ground++;
      }
    }
    this.shownLevel = level;
    this.shownLevelHeight = doc.classicStructure.levelHeight;
    this.showBuried(shown, level);
    if (doc.paths !== this.drawnPaths || bedded) this.drawPaths(doc, shown, bedded, regionTest(relaid));
    // (The ground as drawn, its roads laid in: what the land outside has to meet, as in play.)
    this.backdrop.build(shown, boxes);
    this.lightLamps();
    this.breakMarks.update(boxes, drawn);
    this.showWeather(doc);
    this.border.update(shown, boxes, this.backdrop);
    void this.city.setMap(visible);
    // Regrow plants only when the ground or what stands on it changed.
    const water = mapLiquids(doc.entities, shown.terrain).filter((l) => l.liquid === 'water' || l.liquid === 'swamp');
    // (Keyed on each piece's outline, not on its boxes: an opening or a wall inside a building, which changes its boxes
    // but not where it stands, leaves the plants as they are; regrowing them was most of a Build tool edit on a big map.)
    // (And on the drawn paths: plants keep off them, foliage.ts.)
    const foliageKey = shown.terrain ? `${shown.terrain.heights.length}:${standingKey(boxes)}:${water.map((l) => `${l.min.x},${l.min.z},${l.max.x},${l.max.z},${l.max.y}`).join(';')}:${JSON.stringify(doc.paths ?? [])}` : '';
    if (shown.terrain !== this.foliageTerrain || foliageKey !== this.foliageKey) {
      this.foliageTerrain = shown.terrain;
      this.foliageKey = foliageKey;
      void this.foliage.grow(shown.terrain, boxes, doc.metadata.id, water, doc.paths ?? []);
    }
    // Below ground the ground turns to glass, so the tunnels under it show (and back at Ground it returns).
    this.glassBelow(level);
    this.area.setMap(doc, level, this.shownTerrain);
    // Light fixtures and hung props are drawn fastened to the ceiling over them (settle.ts fixtureGap, hungPropLift).
    this.scenario.ceilings = boxes;
    this.scenario.liquids.lakeGround = this.shownTerrain;
    this.setEntities(doc, level, showAll, this.selectedShown);
    this.mapDrawnFor = { doc, level, showAll };
    // Glass in glazed windows (after the backdrop, whose sky it reflects).
    // (Only when a tile changed: window glass comes from the tiles alone, and an edit leaves most of them the very same.)
    const tiles = visible.classicStructure.tiles;
    const glassFor = this.glassFor;
    if (!glassFor || glassFor.tiles.length !== tiles.length || glassFor.cell !== visible.classicStructure.cellSize || glassFor.level !== visible.classicStructure.levelHeight || tiles.some((t, i) => t !== glassFor.tiles[i])) {
      this.glassFor = { tiles, cell: visible.classicStructure.cellSize, level: visible.classicStructure.levelHeight };
      this.scenario.glass.build(visible, { windowsOnly: true });
    }
    // Trim is pickable too, so it can be painted.
    return drawn;
  }

  /**
   * The paths after an edit: drawn again are those it changed and those joined with them (redrawPathMeshes); the others
   * the ground changed `under` (`inside`: where it did) are moved with it. All of them at first, in another theme or on a
   * ground of another size (drawnPaths null).
   */
  private drawPaths(doc: MapDocument, shown: MapDocument, under: ReadonlySet<string> | null, inside: (x: number, z: number) => boolean): void {
    const [was, now] = [this.drawnPaths, doc.paths ?? []];
    this.drawnPaths = doc.paths;
    if (!was) disposePathMeshes(this.pathMeshes.splice(0));
    let again: ReadonlySet<string> = new Set();
    if (was !== doc.paths) ({ meshes: this.pathMeshes, again } = redrawPathMeshes(this.scene, doc, this.shownTerrain, this.styler, 'edpath', this.pathMeshes));
    if (under && this.shownTerrain) movePathMeshes(this.pathMeshes.filter((m) => under.has(pathOfMesh(m)!) && !again.has(pathOfMesh(m)!)), this.shownTerrain, inside);
    /** Whether the edit changed one of these, or the ground under it. */
    const changed = (which: (paths: readonly MapPath[]) => readonly MapPath[]): boolean => {
      const [a, b] = [which(was ?? []), which(now)];
      return !was || a.length !== b.length || b.some((p, i) => p !== a[i] || under?.has(p.id));
    };
    // (The race road, also where another comes to lie over it or under it, or to open into it.)
    const race = racePath(doc);
    const made = race ? madeFrom(race, pathJoins(now), pathDrawLevels(now)) : [];
    if (changed((paths) => [racePath({ paths })].flatMap((p) => p ?? [])) || !sameMade(made, this.roadMade)) {
      this.roadMade = made;
      disposeRoadMeshes(this.roadMeshes);
      this.roadMeshes = buildRoadMeshes(this.scene, shown, this.styler, 'edroad');
    }
    if (changed((paths) => paths.filter((p) => !pathDrawn(p)))) {
      for (const m of this.guideLines) m.dispose();
      this.guideLines = buildGuideLines(this.scene, doc, this.shownTerrain, 'edguide');
    }
    // (Rivers' water: read from the ground as made, where their paths still lay.)
    if (changed((paths) => paths.filter(pathRiver))) this.scenario.rivers(doc, doc.terrain, 'edriver');
    const redrawn = now.filter((p) => !was || again.has(p.id) || under?.has(p.id)).length;
    this.redraws.paths += redrawn;
    this.redraws.pathsKept += now.length - redrawn;
  }

  /** The ground under the floors as last worked out: an edit works out again what lies round it. */
  private underFloors: GroundUnderFloors | null = null;

  /** The tiles the window glass was last built from (setMap). */
  private glassFor: { tiles: readonly TilePlacement[]; cell: number; level: number } | null = null;

  /** What the level meshes were last styled by (theme, level, how often a tile was painted over), and the faces they were built from. */
  private builtStyle = '';
  private faceCache: FaceCache | null = null;
  /** What each tile was painted when the faces were last worked out (as text; '': nothing of its own), by its ID. */
  private paints = new Map<string, string>();
  /** How many times a tile that stayed was painted otherwise. */
  private paintings = 0;
  private readonly surfaceKeys = new WeakMap<TilePlacement, string>();

  /** Whether a tile that was there last time is painted otherwise now. (Its paint as text once a tile: tiles are never changed in place.) */
  private repainted(tiles: readonly TilePlacement[]): boolean {
    const was = this.paints;
    this.paints = new Map();
    let over = false;
    for (const t of tiles) {
      let k = t.surfaces ? this.surfaceKeys.get(t) : '';
      if (k === undefined) this.surfaceKeys.set(t, (k = JSON.stringify(t.surfaces)));
      this.paints.set(t.id, k);
      over ||= (was.get(t.id) ?? k) !== k;
    }
    return over;
  }

  /**
   * Another map comes in for a while (the Structure Designer's scratch map): what is worked out for this one is put
   * aside, to go on from when it is back (`unpark`). Without it, Back to map worked out every hidden face of the map
   * again and made most of its props again (St. Jasper's: 2.4 s of work, 0.7 s with it).
   */
  park(): ParkedView {
    const kept = { faces: this.faceCache, paints: this.paints, retiredMax: this.retiredMax };
    this.faceCache = null;
    // (Its markers wait among the retired ones, all of them, beside those an undo may want.)
    this.retiredMax = this.markers.size + RETIRED_MAX;
    return kept;
  }

  unpark(kept: ParkedView): void {
    this.faceCache = kept.faces;
    // (What those faces were painted: a room painted while the map was away is painted over, whatever stood here meanwhile.)
    this.paints = kept.paints;
    this.retiredMax = kept.retiredMax;
    // (The meshes standing are the other map's: made anew, not patched.)
    this.builtStyle = '';
  }

  /** Faces of boxes on levels above the one being edited, cut away (drawn by neither styler): by their corners. */
  private cutFaces = new WeakSet<object>();

  private buildLevelMeshes(visible: MapDocument, drawn: readonly WorldBox[], cache: FaceCache, onLevel: (b: WorldBox) => boolean, cut: (b: WorldBox) => boolean, restyled: boolean): void {
    // After an edit (styled the same, only the boxes near it clipped again): only the meshes holding a face it took
    // away or added are built again (MapStyler.patchBoxes; MapMaker phase 1 step 2). A face taken away is in the set
    // whose styler drew it.
    if (!restyled && !cache.full && cache.removed && cache.added && this.patchLevelMeshes(visible, drawn, cache.removed, cache.added, onLevel, cut)) return;
    const faces = cache.faces;
    // (Which level each box is on, once a box: a box has several faces. 1: this level, 0: ghosted, 2: cut away.)
    const on = new Int8Array(drawn.length).fill(-1);
    const where = (f: RenderFace) => {
      let v = on[f.box]!;
      if (v < 0) {
        const b = drawn[f.box]!;
        on[f.box] = v = onLevel(b) ? 1 : cut(b) ? 2 : 0;
      }
      return v;
    };
    const lit: RenderFace[] = [];
    const dim: RenderFace[] = [];
    this.cutFaces = new WeakSet();
    for (const f of faces) {
      const v = where(f);
      if (v === 1) lit.push(f);
      else if (v === 0) dim.push(f);
      else this.cutFaces.add(f.corners);
    }
    this.mapMeshes = this.styler.buildBoxes(visible, drawn, 'edmap', lit, this.builtStyle);
    this.dimMeshes = this.dimStyler.buildBoxes(visible, drawn, 'edmapdim', dim, this.builtStyle);
    for (const m of this.dimMeshes) m.visibility = 0.4;
    this.applyTileLayer();
  }

  private patchLevelMeshes(visible: MapDocument, drawn: readonly WorldBox[], removed: readonly RenderFace[], added: readonly RenderFace[], onLevel: (b: WorldBox) => boolean, cut: (b: WorldBox) => boolean): boolean {
    const litGone: RenderFace[] = [];
    const dimGone: RenderFace[] = [];
    for (const f of removed) {
      if (this.styler.drew(f.corners)) litGone.push(f);
      else if (this.dimStyler.drew(f.corners)) dimGone.push(f);
      else if (!this.cutFaces.has(f.corners)) return false;
    }
    const litNew: RenderFace[] = [];
    const dimNew: RenderFace[] = [];
    for (const f of added) {
      const b = drawn[f.box]!;
      if (onLevel(b)) litNew.push(f);
      else if (cut(b)) this.cutFaces.add(f.corners);
      else dimNew.push(f);
    }
    const lit = this.styler.patchBoxes(visible, drawn, 'edmap', litGone, litNew, this.builtStyle);
    if (!lit) return false;
    this.mapMeshes = lit;
    const dim = this.dimStyler.patchBoxes(visible, drawn, 'edmapdim', dimGone, dimNew, this.builtStyle);
    if (!dim) return false;
    this.dimMeshes = dim;
    for (const m of this.dimMeshes) m.visibility = 0.4;
    this.applyTileLayer();
    return true;
  }

  /** The faint outlines of what stands above the level being edited. */
  private above: LinesMesh | null = null;
  /** Below ground: a faint wash on the floor being edited, under what stands on the level over it and on Ground. */
  private aboveFill: Mesh | null = null;
  private aboveFillMat?: StandardMaterial;
  /** What stands above by what made it (a set piece, a tile, a block, a prop): its lines as drawn, and the level they were drawn for. */
  private aboveParts = new Map<Maker, AbovePart>();
  private aboveFor = '';
  /** The bays washed, and the height they are washed at. */
  private aboveBays: ReadonlySet<number> = new Set();
  private aboveBaysY = 0;

  /**
   * The levels above the one being edited, cut away, as one faint line system (aboveOutline: a building's one footprint
   * outline per level, anything else one box per level; owner, 2026-12-11: "make the upper level cages fainter"), the
   * level right above a little clearer than those higher up. Worked out again only for the pieces whose boxes above
   * changed (a sum over each one's says so), and the lines put together again only then.
   */
  private outlineAbove(all: readonly WorldBox[], levelOf: (b: WorldBox) => number, level: number, levelHeight: number): void {
    const now = new Map<Maker, { n: number; h: number }>();
    let run: string | null = null;
    let g: { n: number; h: number } | undefined;
    for (const b of all) {
      if (b.kind === 'barrier') continue;
      const z = levelOf(b);
      if (z <= level) continue;
      // (A piece's boxes mostly come one after another: looked up once a run.)
      if (!g || b.sourceId !== run) {
        const who = makerOf((run = b.sourceId));
        g = now.get(who);
        if (!g) now.set(who, (g = { n: 0, h: 0 }));
      }
      const w = worldBoxBounds(b);
      g.n++;
      g.h = mixed(g.h, z);
      for (let i = 0; i < 3; i++) g.h = mixed(mixed(g.h, w.min[i]!), w.max[i]!);
    }
    const from = `${level}|${levelHeight}`;
    const kept = from === this.aboveFor ? this.aboveParts : new Map<Maker, AbovePart>();
    const again = new Map<Maker, AboveBox[]>();
    for (const [who, g] of now) {
      const k = kept.get(who);
      if (!k || k.n !== g.n || k.h !== g.h) again.set(who, []);
    }
    if (from === this.aboveFor && !again.size && kept.size === now.size) return;
    this.aboveFor = from;
    if (again.size)
      for (const b of all) {
        const list = b.kind === 'barrier' ? undefined : again.get(makerOf(b.sourceId));
        const z = list ? levelOf(b) : 0;
        if (list && z > level) list.push({ ...worldBoxBounds(b), sourceId: b.sourceId, level: z });
      }
    this.aboveParts = new Map();
    for (const [who, g] of now) this.aboveParts.set(who, again.has(who) ? { ...g, ...this.abovePart(again.get(who)!, level, levelHeight) } : kept.get(who)!);
    this.drawAbove(level * levelHeight);
  }

  /** One piece's lines above the level (their ends and colours, two a line), and the bays it stands over there (below ground: `fillUnder`). */
  private abovePart(boxes: readonly AboveBox[], level: number, levelHeight: number): Pick<AbovePart, 'positions' | 'colors' | 'bays'> {
    const lines = aboveOutline(boxes, level, levelHeight, (id) => this.pieceBays?.(id) ?? null);
    // Below ground (owner, 2026-12-12: "hard to build in basement and below when unable to see ground floor structures
    // or the grid itself"): what stands on the level over this one and on Ground reads clearly, and its outline at
    // its floor is traced on the floor being edited too, so a room below can be lined up under it.
    const under = level < 0;
    const near = (l: AboveLine) => l.level === level + 1 || (under && l.level === 0);
    const bays = under ? baysUnder(boxes.filter((b) => b.level === level + 1 || b.level === 0)) : [];
    if (under) {
      const y = level * levelHeight + 0.06;
      for (const l of [...lines]) {
        if (!near(l) || l.a[1] !== l.b[1] || l.a[1] - l.level * levelHeight > levelHeight / 2) continue;
        lines.push({ a: [l.a[0], y, l.a[2]], b: [l.b[0], y, l.b[2]], level: l.level });
      }
    }
    const positions = new Float32Array(lines.length * 6);
    const colors = new Float32Array(lines.length * 8);
    const { r, g, b } = ABOVE_COLOUR;
    lines.forEach((l, i) => {
      positions.set(l.a, i * 6);
      positions.set(l.b, i * 6 + 3);
      const alpha = under ? (near(l) ? ABOVE_ALPHA_UNDER : ABOVE_ALPHA) : l.level <= level + 1 ? ABOVE_ALPHA : ABOVE_ALPHA_HIGHER;
      colors.set([r, g, b, alpha, r, g, b, alpha], i * 8);
    });
    return { positions, colors, bays };
  }

  /** Every piece's lines (abovePart) as one line system, and the bays they stand over washed at the level's floor `y`. */
  private drawAbove(y: number): void {
    const parts = [...this.aboveParts.values()];
    const n = parts.reduce((a, p) => a + p.positions.length / 6, 0);
    this.fillUnder(parts, y + 0.05);
    if (!n) {
      this.above?.dispose();
      this.above = null;
      return;
    }
    const vd = new VertexData();
    vd.positions = joined(parts.map((p) => p.positions));
    vd.colors = joined(parts.map((p) => p.colors));
    vd.indices = Uint32Array.from({ length: n * 2 }, (_, i) => i);
    // (Vertex alpha: a line system's own alpha is drawn without blending, so it showed as solid lines.)
    if (!this.above) {
      this.above = new LinesMesh('edAbove', this.scene, null, null, undefined, true, true);
      this.above.isPickable = false;
    }
    vd.applyToMesh(this.above);
  }

  /** The bays (4 m) the pieces above stand over, washed a faint pale blue at height y (above ground they have none). */
  private fillUnder(parts: readonly AbovePart[], y: number): void {
    const bays = new Set<number>();
    for (const p of parts) for (const k of p.bays) bays.add(k);
    // (Bay by bay: a plain sum over a long house's bays is the same once it is turned about its middle.)
    const was = this.aboveBays;
    if (y === this.aboveBaysY && bays.size === was.size && [...bays].every((k) => was.has(k))) return;
    this.aboveBays = bays;
    this.aboveBaysY = y;
    this.aboveFill?.dispose();
    this.aboveFill = null;
    if (!bays.size) return;
    const positions: number[] = [];
    const indices: number[] = [];
    for (const k of bays) {
      const [x, z] = bayOf(k);
      const i = positions.length / 3;
      positions.push(x * BAY, y, z * BAY, (x + 1) * BAY, y, z * BAY, (x + 1) * BAY, y, (z + 1) * BAY, x * BAY, y, (z + 1) * BAY);
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    const m = new Mesh('edAboveFill', this.scene);
    vd.applyToMesh(m);
    if (!this.aboveFillMat) {
      const mat = new StandardMaterial('edAboveFillMat', this.scene);
      mat.diffuseColor = Color3.Black();
      mat.emissiveColor = ABOVE_COLOUR;
      mat.specularColor = Color3.Black();
      mat.disableLighting = true;
      mat.alpha = ABOVE_FILL_ALPHA;
      mat.backFaceCulling = false;
      mat.disableDepthWrite = true;
      this.aboveFillMat = mat;
    }
    m.material = this.aboveFillMat;
    m.isPickable = false;
    this.aboveFill = m;
  }

  /** The ground as drawn (paths laid in, kept under floors), or null on a map with no terrain. */
  get ground(): MapDocument['terrain'] {
    return this.shownTerrain;
  }

  /** Top bar Grid: show or hide the level grid (the boundary and build limit stay). */
  setGridVisible(on: boolean): void {
    this.area.setGridVisible(on);
  }

  /** Top bar Full grid: the grid over the whole build area instead of round where the camera looks. */
  setGridFull(on: boolean): void {
    this.area.setGridFull(on);
  }

  private overlaps?: Mesh;

  /**
   * Top bar Overlaps: highlight coplanar overlaps (faces of two pieces in the same plane, where only
   * one look draws) in magenta, lifted a little off the face and drawn over everything. Null hides it.
   */
  /** Red marks on the tile ghost's steps where headroom fails (ghostWhy.ts ghostHeadroom; null: none). */
  setHeadroomMarks(points: readonly (readonly [number, number, number])[] | null): void {
    const key = points ? points.map((p) => p.join(',')).join(';') : '';
    if (key === this.headroomKey) return;
    this.headroomKey = key;
    this.headroomMarks?.dispose();
    this.headroomMarks = undefined;
    if (!points?.length) return;
    const positions: number[] = [];
    const indices: number[] = [];
    const r = 0.22;
    for (const [x, y, z] of points) {
      const base = positions.length / 3;
      positions.push(x - r, y + 0.04, z - r, x + r, y + 0.04, z - r, x + r, y + 0.04, z + r, x - r, y + 0.04, z + r);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    const mesh = new Mesh('edHeadroomMarks', this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.applyToMesh(mesh);
    const mat = new StandardMaterial('edHeadroomMat', this.scene);
    mat.diffuseColor = Color3.Black();
    mat.emissiveColor = Color3.FromHexString('#ff3b30');
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.alpha = 0.85;
    mesh.material = mat;
    mesh.renderingGroupId = 1;
    mesh.isPickable = false;
    this.headroomMarks = mesh;
  }
  private headroomMarks: Mesh | undefined;
  private headroomKey = '';

  setOverlaps(spots: readonly { corners: readonly (readonly number[])[]; normal: readonly number[] }[] | null): void {
    this.overlaps?.dispose();
    this.overlaps = undefined;
    if (!spots) return;
    const positions: number[] = [];
    const indices: number[] = [];
    for (const s of spots) {
      const base = positions.length / 3;
      for (const c of s.corners) positions.push(c[0]! + s.normal[0]! * 0.02, c[1]! + s.normal[1]! * 0.02, c[2]! + s.normal[2]! * 0.02);
      for (let k = 1; k < s.corners.length - 1; k++) indices.push(base, base + k, base + k + 1);
    }
    const mesh = new Mesh('edOverlaps', this.scene);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.applyToMesh(mesh);
    const mat = new StandardMaterial('edOverlapsMat', this.scene);
    mat.diffuseColor = Color3.Black();
    mat.emissiveColor = Color3.FromHexString('#ff2bd6');
    mat.specularColor = Color3.Black();
    mat.disableLighting = true;
    mat.backFaceCulling = false;
    mat.alpha = 0.6;
    mesh.material = mat;
    // Over the level, so a spot behind a wall still shows where it is.
    mesh.renderingGroupId = 1;
    mesh.isPickable = false;
    this.overlaps = mesh;
  }

  private photoOn = false;

  /** What photoMode hid, to bring back. */
  private photoHidden: TransformNode[] = [];

  /**
   * Hide the editing aids (grid, ghosts, outlines, highlights, gizmo, spawn
   * markers) for a clean picture of the map (MapMaker → Set thumbnail), or
   * bring them back.
   */
  photoMode(on: boolean): void {
    for (const n of this.photoHidden) this.showPreview(n, true);
    this.photoHidden = [];
    this.photoOn = on;
    this.breakMarks.setHidden(on || this.hiddenLayers.has('tile'));
    if (!on) return;
    const aids: (TransformNode | undefined)[] = [this.trace?.mesh, this.area.root, this.levelMarks.root, this.above ?? undefined, this.aboveFill ?? undefined, this.guides.root, this.overlaps, this.brushRing, this.gizmo, this.gizmoHandle, this.ring, this.hover, this.ghost, this.faceHighlight, this.propGhost?.node, ...(this.entityGhost?.nodes ?? []), this.pieceGhost?.root, ...this.pieceMarks, ...this.outlines, ...this.pickBoxes, ...this.icons.meshes, this.scene.getMeshByName('measureLines') ?? undefined, this.scene.getMeshByName('dressLines') ?? undefined, ...this.scene.meshes.filter((m) => m.name.startsWith('edMapTest'))];
    for (const m of this.markers.values()) aids.push(m.ring, m.key === 'spawn' ? m.node : undefined);
    for (const n of aids) {
      if (!n || !n.isEnabled(false)) continue;
      this.showPreview(n, false);
      this.photoHidden.push(n);
    }
  }

  private trace?: { mesh: Mesh; url: string };

  /**
   * The trace image (or none): a flat picture over everything at its world
   * rectangle, see-through at `opacity`, drawn on top so hills don't hide it.
   * Editor-only: it is never saved in the map.
   */
  setTrace(t: TraceImage | null): void {
    if (!t || this.trace?.url !== t.url) {
      this.trace?.mesh.material?.dispose(true, true);
      this.trace?.mesh.dispose();
      this.trace = undefined;
    }
    if (!t) return;
    if (!this.trace) {
      const mesh = CreateGround('traceImage', { width: 1, height: 1 }, this.scene);
      const mat = new StandardMaterial('traceImageMat', this.scene);
      const tex = new Texture(t.url, this.scene, false, true);
      mat.diffuseTexture = tex;
      mat.emissiveTexture = tex;
      mat.disableLighting = true;
      mat.specularColor = Color3.Black();
      mat.backFaceCulling = false;
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.renderingGroupId = 1;
      this.trace = { mesh, url: t.url };
    }
    const m = this.trace.mesh;
    m.position.set((t.x0 + t.x1) / 2, 0.05, (t.z0 + t.z1) / 2);
    m.scaling.set(Math.abs(t.x1 - t.x0) || 1, 1, Math.abs(t.z1 - t.z0) || 1);
    (m.material as StandardMaterial).alpha = Math.max(0.05, Math.min(1, t.opacity));
  }

  /** Spawn markers and pickup previews for entities on visible levels; selected ones are highlighted. */
  private readonly teamMats = new Map<string, StandardMaterial>();

  /** Spawn marker material in a team's colour. */
  private teamMaterial(color: string): StandardMaterial {
    let m = this.teamMats.get(color);
    if (!m) {
      m = new StandardMaterial(`spawnteam_${color}`, this.scene);
      m.diffuseColor = Color3.FromHexString(color);
      m.emissiveColor = Color3.FromHexString(color).scale(0.35);
      this.teamMats.set(color, m);
    }
    return m;
  }

  /** Map layers switched off in the inspector: 'prop', 'spawn', 'pickup', 'logic'. */
  readonly hiddenLayers = new Set<string>();
  /** What the outliner hides (editor-only; a set piece's parts with their placement): not drawn, so not picked. */
  outlinerHidden: (id: string) => boolean = () => false;
  /** Entity kinds not drawn (the card shot: markers a match doesn't show, such as zones and hills). */
  readonly hiddenKinds = new Set<string>();

  /** Props drawn a hair apart where they lie flush on other props (propFlushLifts), worked out again when the props change. */
  private flush: { key: string; lifts: Map<string, [number, number, number]> } = { key: '', lifts: new Map() };

  /** The lists the lifts were last worked out from: the same lists again need no second look (a click to select). */
  private flushFor: { entities: readonly MapEntity[]; ceilings: readonly WorldBox[] } | null = null;

  private readonly flushKeys = new WeakMap<MapEntity, string>();
  /** Each prop's contact faces as last worked out: only the props an edit moved are worked out again. */
  private readonly propFlats: PropFlats = new WeakMap();

  private flushLifts(doc: MapDocument): Map<string, [number, number, number]> {
    if (this.flushFor?.entities === doc.entities && this.flushFor.ceilings === this.scenario.ceilings) return this.flush.lifts;
    this.flushFor = { entities: doc.entities, ceilings: this.scenario.ceilings };
    // (Each prop's part of the key kept with it, the entities being never changed in place; the ceilings count only
    // through the props hung from them.)
    let key = '';
    for (const e of doc.entities) {
      if (e.kind !== 'prop' && e.kind !== 'mover') continue;
      let k = this.flushKeys.get(e);
      if (k === undefined) this.flushKeys.set(e, (k = JSON.stringify(e.kind === 'prop' ? [e.id, e.model, e.position, e.yaw, e.scale] : [e.id, e.props ?? []])));
      key += k;
      if (e.kind === 'prop') {
        const hung = hungPropLift(this.scenario.ceilings, e);
        if (hung) key += `^${hung}`;
      }
    }
    if (key !== this.flush.key) this.flush = { key, lifts: propFlushLifts(doc, PROP_CONTACTS, this.scenario.ceilings, this.propFlats) };
    return this.flush.lifts;
  }

  /**
   * What each entity's marker is rebuilt on (its kind, item and every scenario property), kept per entity: the
   * document's entities are never changed in place, so an entity seen before has the key it had (with what its look
   * took from the map, a side's colour or the theme, and the "driven by a mover" it had then).
   */
  private readonly markerKeys = new WeakMap<MapEntity, { key: string; look: string | null; driven: boolean }>();

  private markerKey(e: MapEntity, look: string | null, driven: boolean): string {
    const had = this.markerKeys.get(e);
    if (had && had.look === look && had.driven === driven) return had.key;
    // (What isn't the entity's own stays outside it: a light, a portal and a figure have a colour or a look of their own.)
    const key = JSON.stringify([{ ...e, position: null, name: null }, look, driven]);
    this.markerKeys.set(e, { key, look, driven });
    return key;
  }

  /**
   * Where the markers were last put: an entity that has not changed is put again only when what it stands on or
   * hangs from has (the ground as shown, the ceilings), or its own lift off a prop it lies flush on. On St. Jasper's (3,400
   * entities) every pointer step of a drag and every click to select placed them all again.
   */
  private placedOn: { ground: MapDocument['terrain']; made: MapDocument['terrain']; docGround: MapDocument['terrain']; ceilings: readonly WorldBox[]; rebed: unknown } | null = null;
  private placeEpoch = 0;
  /** The selection last drawn (setMap draws the entities again with it). */
  private selectedShown: ReadonlySet<string> = new Set();

  /** What setMap last drew the entities for, until they are drawn again (`setEntities` `afterMap`). */
  private mapDrawnFor: { doc: MapDocument; level: number; showAll: boolean } | null = null;

  /**
   * The map's things as markers and models, those `selected` lit. `afterMap`: asked right after setMap, with nothing but
   * the selection changed since: setMap drew them already, so with the same things selected there is nothing to do (an
   * edit went through all of a big map's things twice).
   */
  setEntities(doc: MapDocument, level: number, showAll: boolean, selected: ReadonlySet<string>, afterMap = false): void {
    const drawn = this.mapDrawnFor;
    this.mapDrawnFor = null;
    const was = this.selectedShown;
    if (afterMap && drawn && drawn.doc === doc && drawn.level === level && drawn.showAll === showAll && was.size === selected.size && [...selected].every((id) => was.has(id))) return;
    const { levelHeight } = doc.classicStructure;
    this.selectedShown = selected;
    const lifts = this.flushLifts(doc);
    const on = this.placedOn;
    // An edit's new boxes (ceilings to hang from, floors to stand on) and the ground it moved (a structure's Fit pads:
    // what is bedded there or leans with it) put only the entities there again.
    const region = this.boxRegion;
    this.boxRegion = undefined;
    // (A light's fixture is made to reach the ceiling over it: where ceilings may have changed (all over when another level
    // is drawn), the lights are asked again, there among the boxes over the edit alone.)
    const overhead = on?.ceilings === this.scenario.ceilings ? null : region ? regionTest(region) : () => true;
    let overEdit: readonly WorldBox[] | null = null;
    const ceilingsAt = (x: number, z: number) => (region && overhead?.(x, z) ? (overEdit ??= boxesRound(this.scenario.ceilings, region)) : this.scenario.ceilings);
    let again: readonly EditRect[] | null = null;
    if (!on || on.ground !== this.shownTerrain || on.made !== this.groundMade || on.docGround !== doc.terrain || on.rebed !== this.rebedCache || on.ceilings !== this.scenario.ceilings) {
      // (The ground asked for is the one the map was last drawn with: `region` is what that drawing changed.)
      if (!on || !region || on.rebed !== this.rebedCache || doc.terrain !== this.groundMade) this.placeEpoch++;
      else if (region.length) again = region;
      this.placedOn = { ground: this.shownTerrain, made: this.groundMade, docGround: doc.terrain, ceilings: this.scenario.ceilings, rebed: this.rebedCache };
    }
    const epoch = this.placeEpoch;
    const placeAgain = again && regionTest(again);
    const seen = new Set<string>();
    const factions = mapFactions(doc);
    const factionColor = (id: string) => factions.find((f) => f.id === id)?.color ?? '#888888';
    this.scenario.factionColor = factionColor;
    const flagTeams = mapTeams(doc, MAX_TEAMS);
    this.scenario.teamColor = (id) => flagTeams.find((t) => t.id === id)?.color ?? '#888888';
    this.scenario.surface = (m, t) => this.styler.surfaceMaterial(doc, m, t);
    const teams = mapTeams(doc, MAX_TEAMS);
    const dynamic = dynamicBlockIds(doc);
    this.scenario.dynamicBlocks = dynamic;
    // What a thing's look takes from the map besides itself: its side's colour, or the Structure theme for a block with no material.
    const mapLook = (e: MapEntity): string | null => {
      if (e.kind === 'encounter') return factionColor(e.faction);
      if (e.kind === 'flag') return this.scenario.teamColor(e.team);
      if (e.kind === 'mount') return teams.find((t) => t.id === e.faction)?.color ?? null;
      return e.kind === 'block' && !e.material ? doc.classicStructure.theme : null;
    };
    const small = new Set<string>();
    for (const e of doc.entities) {
      if (!showAll && e.position[1] > level * levelHeight + levelHeight - 0.1) continue;
      if (this.outlinerHidden(e.id)) continue;
      seen.add(e.id);
      // Rebuild a marker when the entity changed kind, item or any scenario property, or what it is drawn from on the map did.
      let key = e.kind === 'pickup' ? `pickup:${e.item}` : e.kind === 'spawn' ? 'spawn' : this.markerKey(e, mapLook(e), dynamic.has(e.id));
      let m = this.markers.get(e.id);
      // (A lake is drawn from the ground it fills: drawn again when its point, its level or the ground under it changes.)
      if (e.kind === 'water' && e.lake) key += `|lake:${this.lakeKey(e)}`;
      const gap = e.kind !== 'light' ? 0 : m?.placed === e && !overhead?.(e.position[0], e.position[2]) ? m.gap! : fixtureGap(ceilingsAt(e.position[0], e.position[2]), e);
      if (gap) key += `|gap:${gap}`;
      if (m && m.key !== key) {
        this.nodeEntity.delete(m.node);
        m.ring?.dispose();
        this.retire(e.id, m);
        m = undefined;
      }
      if (!m) {
        // One taken away by the last edits comes back as it was (an undo and redo of a structure's Save takes away and
        // puts back the same parts: building their visuals again was a tenth of the redo).
        const kept = this.unretire(e.id, key);
        if (kept) {
          this.redraws.nodesKept++;
          m = { key, node: kept.node };
        } else {
          this.redraws.nodes++;
          m = e.kind === 'spawn' ? this.createSpawnMarker(e.id) : { key, node: this.entityNode(e, e.id, teams) };
        }
        m.key = key;
        m.gap = gap;
        this.markers.set(e.id, m);
        this.nodeEntity.set(m.node, e.id);
      }
      const layer = e.kind === 'prop' || e.kind === 'spawn' || e.kind === 'pickup' ? e.kind : e.kind === 'mount' ? 'prop' : 'logic';
      m.node.setEnabled(!this.hiddenLayers.has(layer) && !this.hiddenKinds.has(e.kind));
      if (isSmallThing(e)) {
        this.icons.set(e, m.node.isEnabled(), selected.has(e.id));
        small.add(e.id);
      }
      if (e.kind === 'spawn') {
        m.node.position.set(e.position[0], (this.playedY(e, doc) ?? e.position[1]) + PLAYER.height / 2, e.position[2]);
        m.node.rotation.y = e.yaw;
        // Breakthrough spawn groups: the attackers' orange, the defenders' blue (the inspector says which sector).
        (m.node as Mesh).material = selected.has(e.id) ? this.mat.spawnSel : e.side ? this.teamMaterial(e.side === 'attack' ? '#ff8a3a' : '#5ab0ff') : e.faction ? this.teamMaterial(teams.find((t) => t.id === e.faction)?.color ?? '#888888') : this.mat.spawn;
      } else {
        const lift = lifts.get(e.id);
        const liftKey = lift ? lift[0] * 1e6 + lift[1] * 1e3 + lift[2] : 0;
        if (m.placed !== e || m.placedEpoch !== epoch || m.placedLift !== liftKey || placeAgain?.(e.position[0], e.position[2])) {
          this.placeEntityNode(m.node as TransformNode, e, doc);
          m.placed = e;
          m.placedEpoch = epoch;
          m.placedLift = liftKey;
        }
        if (selected.has(e.id) && !m.ring) {
          m.ring = CreateCylinder(`edsel_${e.id}`, { diameter: selectionSize(e), height: 1.2, tessellation: 24 }, this.scene);
          m.ring.material = this.mat.outline;
          m.ring.isPickable = false;
        } else if (!selected.has(e.id) && m.ring) {
          m.ring.dispose();
          m.ring = undefined;
        }
        m.ring?.position.set(e.position[0], e.position[1] + 0.6, e.position[2]);
      }
    }
    this.icons.keepOnly(small);
    for (const [id, m] of this.markers) {
      if (!seen.has(id)) {
        this.nodeEntity.delete(m.node);
        m.ring?.dispose();
        this.markers.delete(id);
        this.retire(id, m);
      }
    }
  }

  /**
   * Markers taken away by the last edits, kept hidden for an undo or redo that puts the same entity back as it was: by
   * its id, its last RETIRED_EACH looks (their key: a structure's Save hands its parts' ids to other parts, so one id has
   * a marker of either revision; a slider dragged through a hundred steps keeps no more), at most RETIRED_MAX of them:
   * the oldest beyond it are let go. Never water: a lake's is made from the ground, so an old one rarely fits again.
   */
  private readonly retired = new Map<string, EntityMarker[]>();
  private retiredCount = 0;
  private retiredMax = RETIRED_MAX;

  private retire(id: string, m: EntityMarker): void {
    if (m.placed?.kind === 'water') return disposePropNode(m.node);
    this.unretire(id, m.key, true);
    const list = this.retired.get(id) ?? [];
    // (Put last: the oldest go first.)
    this.retired.delete(id);
    this.retired.set(id, list);
    m.node.setEnabled(false);
    this.lightLamp(m.node, false);
    list.push({ key: m.key, node: m.node });
    this.retiredCount++;
    if (list.length > RETIRED_EACH) this.unretire(id, list[0]!.key, true);
    for (const [o, l] of this.retired) {
      if (this.retiredCount <= this.retiredMax) break;
      for (const r of [...l]) this.unretire(o, r.key, true);
    }
  }

  /** The marker kept of this entity as it was drawn from `key`, no longer kept (`drop`: thrown away), if there is one. */
  private unretire(id: string, key: string, drop = false): EntityMarker | undefined {
    const list = this.retired.get(id);
    const i = list ? list.findIndex((r) => r.key === key) : -1;
    if (i < 0) return undefined;
    const [m] = list!.splice(i, 1) as [EntityMarker];
    if (!list!.length) this.retired.delete(id);
    this.retiredCount--;
    if (drop) disposePropNode(m.node);
    else this.lightLamp(m.node, true);
    return m;
  }

  /** All of them let go: another map came in and stays (MapSaving.dropLast), so Undo can bring nothing of the last one back. */
  dropRetired(): void {
    for (const list of this.retired.values()) for (const m of list) disposePropNode(m.node);
    this.retired.clear();
    this.retiredCount = 0;
  }

  /** The map is gone (EditorApp.leave): the previews of what was to be placed go too, and with them every model loaded here and the surfaces' pictures. */
  dropLoaded(): void {
    this.disposePieceGhost();
    for (const n of this.entityGhost?.nodes ?? []) disposePropNode(n);
    this.entityGhost = null;
    if (this.propGhost) disposePropNode(this.propGhost.node);
    this.propGhost = null;
    this.models.clear();
    this.styler.dropUnused();
  }

  /**
   * The lamp of a kept marker or a preview, if it has one, leaves the lights, and comes back as it was when that is shown again.
   * Switching its node off is not enough: the clustered container (scenarioVisuals.ts) never asks whether a light is
   * switched off, so a lamp turned down, deleted or left on another level went on lighting its room.
   */
  private lightLamp(node: TransformNode, on: boolean): void {
    const lights = this.scenario.lightContainer;
    if (!lights) return;
    for (const lamp of node.getChildren((n): n is PointLight => n instanceof PointLight, true)) {
      if (on) {
        lights.addLight(lamp);
        continue;
      }
      // (The container hands a light it lets go to the scene, where it would shine too, and every mesh would be told that
      // its lights changed: 9 ms a lamp on St. Jasper's. So the scene takes nothing in meanwhile.)
      this.scene._blockEntityCollection = true;
      try {
        lights.removeLight(lamp);
      } finally {
        this.scene._blockEntityCollection = false;
      }
    }
  }

  /** A preview shown or put away, and with it the light of its lamps (lightLamp): an object tool's, or a set piece's whole. */
  private showPreview(root: TransformNode, on: boolean): void {
    if (root.isEnabled(false) === on) return;
    root.setEnabled(on);
    for (const n of root === this.pieceGhost?.root ? this.pieceGhost.nodes : [root]) this.lightLamp(n, on);
  }

  /** An entity's visual in MapMaker (spawns have their own marker). */
  private entityNode(e: MapEntity, id: string, teams: ReturnType<typeof mapTeams>): TransformNode {
    if (e.kind === 'pickup') return createPickupVisual(this.scene, this.models, e.item, `edpickup_${id}`);
    if (e.kind === 'prop') return createPropNode(this.scene, this.models, e, `edprop_${id}`, false);
    if (e.kind === 'mount') return createMountNode(this.scene, this.models, e.model, `edmount_${id}`, placedMountDef(e.model).kind === 'sentry' ? null : mountTint(e.skin, e.faction ? (teams.find((t) => t.id === e.faction)?.color ?? null) : null));
    const make = () => this.scenario.createNode(e as Parameters<ScenarioVisuals['createNode']>[0], `ed_${id}`);
    // (The first lamp makes the lights' container, which every mesh has to hear of.)
    return e.kind === 'light' && this.scenario.lightContainer ? this.unheard(make) : make();
  }

  /**
   * A lamp's visual, made without a word to the meshes there already. The engine writes a new light into every mesh of the
   * scene and has all their materials asked again, and the clustered container takes it out of each of them at once: some
   * 25 ms a lamp among St. Jasper's 7,000 meshes, 1.6 s of a change of level with 67 of them. In the container it lights
   * the map without being in any mesh, so none of that is wanted (docs/perf/2026-12-27-mapmaker-memory.md).
   */
  private unheard<T>(make: () => T): T {
    const { scene } = this;
    const there = scene.meshes;
    const made: typeof there = [];
    scene.meshes = made;
    try {
      return make();
    } finally {
      scene.meshes = there;
      for (const m of made) there.push(m);
    }
  }

  /** Put an entity's visual (not a spawn's) where the entity is, facing its way. */
  private placeEntityNode(node: TransformNode, e: MapEntity, doc: MapDocument): void {
    // Shown on the ground as played (paths laid in, kept under floors), as the game re-beds it (settle.ts rebedProps).
    const y = this.playedY(e, doc);
    node.position.set(e.position[0], (y ?? e.position[1]) + (e.kind === 'pickup' ? PICKUP_HOVER : 0), e.position[2]);
    if (e.kind === 'prop') {
      // A prop leans with that ground.
      const ground = doc.terrain && doc.terrain === this.groundMade ? this.shownTerrain : doc.terrain;
      const played = y === null ? e : { ...e, position: [e.position[0], y, e.position[2]] as [number, number, number] };
      node.position.y = played.position[1];
      orientProp(node, played, ground);
      node.position.y += hungPropLift(this.scenario.ceilings, e);
      // Flush on another prop: drawn a hair apart, as in the game (no flicker).
      const lift = this.flush.lifts.get(e.id);
      if (lift) node.position.addInPlaceFromFloats(lift[0], lift[1], lift[2]);
    } else if (e.kind === 'mount') node.rotation.y = e.yaw;
    else if (e.kind !== 'pickup') placeScenarioNode(node, e);
  }

  /** Where the game puts what stands on the document's ground (props, start points, pickups, mounts): re-bedded on the ground as played (null: it stays). */
  private playedY(e: MapEntity, doc: MapDocument): number | null {
    const made = doc.terrain;
    const ground = this.shownTerrain;
    if (!made || !ground || made !== this.groundMade || ground === made) return null;
    let y = this.rebedCache.get(e);
    if (y === undefined) this.rebedCache.set(e, (y = rebeddedEntityY(made, ground, this.groundBoxes, e)));
    return y;
  }

  /** Previews of what the Scenario and NPC tools would place, by `key`: rebuilt only when it changes. */
  private entityGhost: { key: string; nodes: TransformNode[] } | null = null;

  /** The see-through preview of what an object tool would put down: these entities where they'd go (null hides it). */
  setEntityGhost(doc: MapDocument, key: string | null, entities: readonly MapEntity[], refused = false): void {
    if (!key) {
      for (const n of this.entityGhost?.nodes ?? []) this.showPreview(n, false);
      return;
    }
    if (this.entityGhost?.key !== key) {
      for (const n of this.entityGhost?.nodes ?? []) disposePropNode(n);
      const teams = mapTeams(doc, MAX_TEAMS);
      const nodes = entities.map((e, i) => {
        const node = e.kind === 'spawn' ? this.createSpawnMarker(`ghost${i}`).node : this.entityNode(e, `ghost${i}`, teams);
        seeThrough(node);
        return node;
      });
      this.entityGhost = { key, nodes };
    }
    entities.forEach((e, i) => {
      const node = this.entityGhost!.nodes[i];
      if (!node) return;
      this.showPreview(node, true);
      if (e.kind === 'spawn') node.position.set(e.position[0], e.position[1] + PLAYER.height / 2, e.position[2]);
      else this.placeEntityNode(node, e, doc);
      setGhostRefused(node, refused);
    });
  }

  private createSpawnMarker(id: string): EntityMarker {
    const m = CreateCapsule(`spawn_${id}`, { height: PLAYER.height, radius: PLAYER.radius, tessellation: 10 }, this.scene);
    const visor = CreateBox(`spawnvisor_${id}`, { width: 0.5, height: 0.14, depth: 0.5 }, this.scene);
    visor.parent = m;
    visor.position = new Vector3(0, PLAYER.eyeHeight - PLAYER.height / 2, PLAYER.radius);
    visor.material = this.mat.visor;
    m.isPickable = false;
    return { key: 'spawn', node: m };
  }

  /** Map layers: the Tiles box hides the built structure (not the terrain). */
  applyTileLayer(): void {
    const on = !this.hiddenLayers.has('tile');
    for (const m of [...this.mapMeshes, ...this.dimMeshes]) m.setEnabled(on);
    this.breakMarks.setHidden(!on || this.photoOn);
  }

  /** Move gizmo at the selection: X red, Y green, Z blue, drawn over everything. Null hides it. */
  setGizmo(at: Vec3 | null): void {
    this.gizmo?.dispose();
    this.gizmo = undefined;
    this.gizmoHandle?.setEnabled(false);
    this.gizmoAt = at ? { x: at.x, y: at.y + 0.05, z: at.z } : null;
    if (!at) return;
    const o = new Vector3(at.x, at.y + 0.05, at.z);
    // The handle at its middle, drawn over everything too: a drag on it moves the selection even when it is inside
    // a wall or a set piece (editorInput.ts), where a click would pick what is in front.
    if (!this.gizmoHandle) {
      this.gizmoHandle = CreateBox('gizmoHandle', { size: 0.4 }, this.scene);
      const mat = new StandardMaterial('gizmoHandleMat', this.scene);
      mat.emissiveColor = new Color3(1, 1, 1);
      mat.diffuseColor = new Color3(0, 0, 0);
      mat.disableLighting = true;
      this.gizmoHandle.material = mat;
      this.gizmoHandle.isPickable = false;
      this.gizmoHandle.renderingGroupId = 1;
    }
    this.gizmoHandle.position.copyFrom(o);
    this.gizmoHandle.setEnabled(true);
    const arm = (d: Vector3) => {
      const tip = o.add(d.scale(3));
      const side = Math.abs(d.y) > 0.5 ? new Vector3(0.25, 0, 0) : new Vector3(0, 0.25, 0);
      const back = tip.subtract(d.scale(0.5));
      return [[o, tip], [tip, back.add(side)], [tip, back.subtract(side)]];
    };
    const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
    const colours = [new Color4(1, 0.3, 0.3, 1), new Color4(0.3, 1, 0.4, 1), new Color4(0.3, 0.55, 1, 1)];
    const lines: Vector3[][] = [];
    const colors: Color4[][] = [];
    axes.forEach((d, i) => {
      for (const seg of arm(d)) {
        lines.push(seg);
        colors.push([colours[i]!, colours[i]!]);
      }
    });
    this.gizmo = CreateLineSystem('gizmo', { lines, colors }, this.scene);
    this.gizmo.isPickable = false;
    this.gizmo.renderingGroupId = 1;
  }

  private ring?: LinesMesh;
  private gizmoHandle?: Mesh;
  /** The move gizmo's middle (its handle), or null with none shown. */
  gizmoAt: Vec3 | null = null;

  /**
   * The rotate ring round the selection gizmo (rotateRing.ts): a circle on the ground plane at the gizmo, brighter when
   * the pointer is on it or it is held; while dragging, spokes from the centre to where the drag started and to the
   * facing it has reached, and the arc between. Null hides it.
   */
  setRing(at: Vec3 | null, ring: { radius: number; hot: boolean; from?: number; to?: number } | null): void {
    this.ring?.dispose();
    this.ring = undefined;
    if (!at || !ring) return;
    const y = at.y + 0.06;
    const pt = (a: number, r: number) => new Vector3(at.x + Math.sin(a) * r, y, at.z + Math.cos(a) * r);
    const colour = ring.hot ? new Color4(1, 0.85, 0.25, 1) : new Color4(1, 0.85, 0.25, 0.55);
    const circle: Vector3[] = [];
    for (let i = 0; i <= 72; i++) circle.push(pt((i / 72) * Math.PI * 2, ring.radius));
    const lines: Vector3[][] = [circle];
    const colors: Color4[][] = [circle.map(() => colour)];
    if (ring.from !== undefined && ring.to !== undefined) {
      const o = new Vector3(at.x, y, at.z);
      const faint = new Color4(1, 1, 1, 0.5);
      const bright = new Color4(1, 1, 1, 1);
      lines.push([o, pt(ring.from, ring.radius)], [o, pt(ring.to, ring.radius)]);
      colors.push([faint, faint], [bright, bright]);
      const n = Math.max(2, Math.ceil((Math.abs(ring.to - ring.from) / Math.PI) * 36));
      const arc: Vector3[] = [];
      for (let i = 0; i <= n; i++) arc.push(pt(ring.from + ((ring.to - ring.from) * i) / n, ring.radius * 0.7));
      lines.push(arc);
      colors.push(arc.map(() => bright));
    }
    this.ring = CreateLineSystem('gizmoRing', { lines, colors, useVertexAlpha: true }, this.scene);
    this.ring.isPickable = false;
    this.ring.renderingGroupId = 1;
  }

  /** The entity is drawn right now (on a shown level and in a shown layer). */
  entityShown(id: string): boolean {
    return this.markers.get(id)?.node.isEnabled() ?? false;
  }

  /** The entity each drawn mesh belongs to ('' for a mesh that is no entity's), found once per mesh. */
  private readonly meshOwner = new WeakMap<object, string>();

  /**
   * Where a block or a prop is and the most it can reach, for `pickEntities` (its middle, and its reach squared), or
   * null for anything else; worked out once per entity as placed (the document's entities are never changed in place).
   */
  private readonly reach = new WeakMap<MapEntity, readonly number[] | null>();

  private reachOf(e: MapEntity): readonly number[] | null {
    let reach = this.reach.get(e);
    if (reach !== undefined) return reach;
    reach = null;
    if (e.kind === 'block' || e.kind === 'prop') {
      const size = e.kind === 'block' ? e.size : (getProp(e.model)?.size ?? [4, 4, 4]).map((v) => v * e.scale);
      const r = Math.hypot(size[0]!, size[1]!, size[2]!) + 1.5;
      reach = [e.position[0], e.position[1] + size[1]! / 2, e.position[2], r * r];
    }
    this.reach.set(e, reach);
    return reach;
  }

  /** Entity under a ray, by its drawn meshes: every visible entity hit, nearest first. */
  pickEntities(origin: Vec3, dir: Vec3): { id: string; distance: number }[] {
    const ray = new Ray(new Vector3(origin.x, origin.y, origin.z), new Vector3(dir.x, dir.y, dir.z), 10000);
    const owner = (mesh: { parent: unknown }): string => {
      let id = this.meshOwner.get(mesh);
      if (id !== undefined) return id;
      id = this.nodeEntity.get(mesh as unknown as TransformNode) ?? '';
      for (let n = mesh.parent as TransformNode | null; n && !id; n = n.parent as TransformNode | null) id = this.nodeEntity.get(n) ?? '';
      this.meshOwner.set(mesh, id);
      return id;
    };
    // A block or a prop the ray passes well clear of is left out before its meshes are tried (thousands of them on a
    // big map, on every pointer move): by where it is and the most it can reach, with room for a lean or a lift.
    const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const clear = (id: string): boolean => {
      const e = this.markers.get(id)?.placed;
      const reach = e && this.reachOf(e);
      if (!reach) return false;
      const ox = reach[0]! - origin.x;
      const oy = reach[1]! - origin.y;
      const oz = reach[2]! - origin.z;
      const along = (ox * dir.x + oy * dir.y + oz * dir.z) / dl;
      return ox * ox + oy * oy + oz * oz - along * along > reach[3]!;
    };
    // (Whose mesh it is and whether the ray comes near it first: the two that rule out nearly every mesh. The same
    // answer in any order.)
    const hits =
      this.scene.multiPickWithRay(ray, (m) => {
        const id = owner(m);
        if (id === '' || clear(id)) return false;
        return m.isEnabled() && m.isVisible;
      }) ?? [];
    const best = new Map<string, number>();
    for (const h of hits) {
      if (!h.hit || !h.pickedMesh) continue;
      const id = owner(h.pickedMesh);
      if (id && (best.get(id) ?? Infinity) > h.distance) best.set(id, h.distance);
    }
    return [...best].map(([id, distance]) => ({ id, distance })).sort((a, b) => a.distance - b.distance);
  }

  /**
   * Outline what the pointer would act on: red for the Erase tool, cyan for Select.
   * Tiles get a box per cell; entities a box round their drawn model.
   */
  setPickHighlight(doc: MapDocument, target: { kind: 'tile' | 'entity' | 'setpiece'; id: string } | null, style: 'erase' | 'pick', revision: number, pieceCells: readonly (readonly [number, number, number])[] = []): void {
    // (Over what is selected: its own outline brightens instead of a second, cyan one over it.)
    const selected = !!target && style === 'pick' && this.selLines.has(`${target.kind}:${target.id}`);
    const key = target ? `${target.kind}:${target.id}:${style}:${revision}:${selected}` : '';
    if (key === this.pickKey) return;
    this.pickKey = key;
    for (const b of this.pickBoxes) b.dispose();
    this.pickBoxes = [];
    this.setHotSelection(selected ? `${target!.kind}:${target!.id}` : null);
    if (!target || selected) return;
    const add = (min: Vector3, max: Vector3) => {
      const size = max.subtract(min);
      // A wire cage and a see-through fill, so the target reads at any distance.
      for (const mat of style === 'erase' ? [this.mat.erase, this.mat.eraseFill] : [this.mat.pick, this.mat.pickFill]) {
        const box = CreateBox('pickHi', { width: Math.max(0.2, size.x), height: Math.max(0.2, size.y), depth: Math.max(0.2, size.z) }, this.scene);
        box.position = min.add(max).scale(0.5);
        box.material = mat;
        box.isPickable = false;
        this.pickBoxes.push(box);
      }
    };
    const { cellSize, levelHeight } = doc.classicStructure;
    if (target.kind === 'tile' || target.kind === 'setpiece') {
      // A tile's cells, or a set piece's whole footprint (it selects as one). A set piece, or a tile of several cells:
      // one outline of the footprint on each level (owner, 2026-12-11: a box per cell was a noisy grid); a one-cell
      // tile keeps its box.
      const t = target.kind === 'tile' ? doc.classicStructure.tiles.find((x) => x.id === target.id) : undefined;
      const cells = target.kind === 'setpiece' ? pieceCells : ((t && placementCells(t)) ?? []);
      if (target.kind === 'setpiece' || cells.length > 1) {
        const bays = target.kind === 'setpiece' ? this.pieceBays?.(target.id) : null;
        const lift = target.kind === 'setpiece' ? doc.setPieces?.find((p) => p.id === target.id)?.lift : 0;
        this.pickBoxes.push(...this.footprintLines('pickHi', bays ? bayOutline(bays, levelHeight) : footprintOutline(cells, cellSize, levelHeight), style === 'erase' ? '#ff4d4d' : '#00d1ff', lift));
        return;
      }
      for (const [x, y, z] of cells) {
        const c = new Vector3(x * cellSize, z * levelHeight + levelHeight / 2, y * cellSize);
        const h = new Vector3(cellSize / 2 - 0.05, levelHeight / 2 - 0.05, cellSize / 2 - 0.05);
        add(c.subtract(h), c.add(h));
      }
      return;
    }
    const e = doc.entities.find((x) => x.id === target.id);
    if (!e) return;
    const node = this.markers.get(e.id)?.node;
    const bounds = node?.getHierarchyBoundingVectors(true);
    if (bounds && Number.isFinite(bounds.min.x) && Number.isFinite(bounds.max.x)) {
      const pad = new Vector3(0.08, 0.08, 0.08);
      add(bounds.min.subtract(pad), bounds.max.add(pad));
    } else {
      const r = selectionSize(e) / 2;
      add(new Vector3(e.position[0] - r, e.position[1], e.position[2] - r), new Vector3(e.position[0] + r, e.position[1] + 1.2, e.position[2] + r));
    }
  }

  setHoverCell(doc: MapDocument, cell: [number, number, number] | null): void {
    if (!cell) {
      this.hover?.setEnabled(false);
      return;
    }
    const { cellSize, levelHeight } = doc.classicStructure;
    if (!this.hover) {
      this.hover = CreateBox('hover', { size: 1 }, this.scene);
      this.hover.material = this.mat.hover;
      this.hover.isPickable = false;
    }
    this.hover.setEnabled(true);
    this.hover.scaling.set(cellSize, 0.05, cellSize);
    this.hover.position.set(cell[0] * cellSize, cell[2] * levelHeight + 0.05, cell[1] * cellSize);
  }

  /** Translucent preview of a tile about to be placed. */
  private propGhost: { model: string; node: TransformNode } | null = null;

  /** A see-through preview of a prop where it would be placed (null hides it). */
  /** The see-through preview of what a placing tool would put down (props, vehicles, spawns, pickups). */
  setPropGhost(model: string | null, at: [number, number, number] | null, yaw: number, kind: 'prop' | 'mount' | 'spawn' | 'pickup' = 'prop', look: { scale: number; variant?: number } = { scale: 1 }, refused = false): void {
    if (!model || !at) {
      this.propGhost?.node.setEnabled(false);
      return;
    }
    // A prop's ghost shows its variant and size (the prop tool's Randomise: what you see is what you place).
    const key = `${kind}:${model}:${look.variant ?? ''}`;
    if (this.propGhost?.model !== key) {
      // Not its materials: they are the model's, shared with every placed copy of it.
      if (this.propGhost) disposePropNode(this.propGhost.node);
      let node: TransformNode;
      if (kind === 'mount') node = createMountNode(this.scene, this.models, model as Extract<MapEntity, { kind: 'mount' }>['model'], 'mountGhost', null);
      else if (kind === 'spawn') {
        const capsule = this.createSpawnMarker('ghost').node as Mesh;
        capsule.material = this.mat.spawn;
        node = capsule;
      }
      else if (kind === 'pickup') node = createPickupVisual(this.scene, this.models, model, 'pickupGhost');
      else {
        const e = { id: 'ghost', kind: 'prop', position: [0, 0, 0], model, yaw: 0, scale: 1, solid: false, tint: null, ...(look.variant !== undefined ? { variant: look.variant } : {}) } as unknown as PropEntity;
        node = createPropNode(this.scene, this.models, e, 'propGhost', false);
      }
      this.propGhost = { model: key, node };
      seeThrough(node);
    }
    const node = this.propGhost.node;
    node.setEnabled(true);
    const lift = kind === 'spawn' ? PLAYER.height / 2 : kind === 'pickup' ? PICKUP_HOVER : 0;
    // What stands on the document's ground lands where it will be drawn: re-bedded on the ground as shown.
    const made = this.groundMade;
    const ground = this.shownTerrain;
    const y = made && ground && ground !== made ? rebeddedEntityY(made, ground, this.groundBoxes, { id: 'ghost', kind, model, position: at, yaw, scale: look.scale } as MapEntity) : null;
    node.position.set(at[0], (y ?? at[1]) + lift, at[2]);
    node.rotation.y = yaw;
    if (kind === 'prop') node.scaling.setAll(look.scale);
    setGhostRefused(node, refused);
  }

  /** `as`: the placement the ghost shows (its sides and options; Build up's storey), else the tile as it comes. */
  setGhost(doc: MapDocument, tile: string | null, cell: [number, number, number] | null, rotation: Rotation, ok: boolean, as?: TilePlacement): void {
    if (!tile || !cell) {
      this.ghost?.setEnabled(false);
      return;
    }
    const key = `${tile}:${rotation}${as ? `:${JSON.stringify([as.edges, as.glass, as.options, as.surfaces])}` : ''}`;
    if (key !== this.ghostKey) {
      this.ghost?.dispose();
      const single: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [{ ...(as ?? {}), id: 'ghost', tile, x: 0, y: 0, z: 0, rotation }] } };
      this.ghost = new Mesh('ghost', this.scene);
      // Only the piece itself: the rest of the map's geometry (its boundary walls, terrain edge,
      // blocks and props) would otherwise come along as a huge green box following the pointer.
      boxVertexData(buildMapGeometry(single).filter((b) => b.sourceId === 'ghost')).applyToMesh(this.ghost);
      this.ghost.isPickable = false;
      this.ghost.enableEdgesRendering();
      this.ghost.edgesWidth = 3;
      this.ghost.edgesColor = new Color4(0.75, 1, 0.8, 0.9);
      this.ghostKey = key;
    }
    const { cellSize, levelHeight } = doc.classicStructure;
    this.ghost!.setEnabled(true);
    this.ghost!.material = ok ? this.mat.ghostOk : this.mat.ghostBad;
    this.ghost!.position.set(cell[0] * cellSize, cell[2] * levelHeight + 0.01, cell[1] * cellSize);
  }

  /** The Build tool's ghost (MapMaker phase 1): the building as the click or drag would leave it, or the part it would take out. */
  private buildGhost?: Mesh;
  private buildGhostKey = '';
  setBuildGhost(key: string | null, boxes: () => readonly WorldBox[], ok: boolean, strong = false): void {
    if (!key) {
      this.buildGhost?.setEnabled(false);
      return;
    }
    if (key !== this.buildGhostKey) {
      this.buildGhost?.dispose();
      this.buildGhost = undefined;
      this.buildGhostKey = key;
      const adds = boxes();
      // (Nothing the map doesn't show already, as over a door just put in: no mesh. Babylon warns of an empty one.)
      if (!adds.length) return;
      const mesh = new Mesh('buildGhost', this.scene);
      boxVertexData(adds).applyToMesh(mesh);
      mesh.isPickable = false;
      mesh.enableEdgesRendering();
      mesh.edgesWidth = 3;
      mesh.edgesColor = ok ? new Color4(0.75, 1, 0.8, 0.9) : strong ? new Color4(1, 0.35, 0.3, 1) : new Color4(1, 0.6, 0.55, 0.9);
      if (strong) {
        mesh.edgesWidth = 5;
        mesh.renderingGroupId = 1;
      }
      this.buildGhost = mesh;
    }
    if (!this.buildGhost) return;
    this.buildGhost.setEnabled(true);
    this.buildGhost.material = ok ? this.mat.ghostOk : strong ? this.mat.partPick : this.mat.ghostBad;
  }

  /**
   * The pointer over the view (hover.ts): `p` where it meets the level being edited (null: off the view or not on it),
   * at client (x, y). The grid and the level's tint fade out from there; the level's name goes by the pointer.
   */
  /** The bay's name under a point (MapMaker 2a), set by the app: the level's tag says "Ground · C4". */
  bayAt: ((x: number, z: number) => string | null) | null = null;

  levelPointer(p: Vec3 | null, x: number, y: number, _level: number): void {
    this.area.setPointer(p ? { x: p.x, z: p.z } : null);
    const level = typeof document === 'undefined' ? '' : (document.getElementById('ed-level')?.textContent ?? '');
    const bay = p && this.bayAt ? this.bayAt(p.x, p.z) : null;
    this.levelMarks.showTag(p || (x || y) ? { x, y } : null, bay ? `${level} · ${bay}` : level);
  }

  /** The 4 m bay grid over the level's: always on since MapMaker 2a (kept for photo tools that hide it). */
  setBayGrid(on: boolean): void {
    this.area.setBayGrid(on);
  }

  /** A set piece's map bays when it is a building (set by the app: SetPieceTools.pieceBays), for its hover outline. */
  pieceBays: ((id: string) => readonly (readonly [number, number, number])[] | null) | null = null;

  /** Line materials by colour (footprintLines): solid, and faint drawn over everything. */
  private lineMats = new Map<string, [StandardMaterial, StandardMaterial]>();

  /**
   * One outline of a footprint per level (editor/footprintOutline.ts) as two meshes: solid lines where they show, and
   * the same lines faint over everything, so the outline reads where walls or roofs stand in front of it. `lift`: how
   * far over its level the piece stands (m).
   */
  private footprintLines(name: string, boxes: readonly OutlineBox[], hex: string, lift = 0): Mesh[] {
    if (!boxes.length) return [];
    const mats = this.lineMatsFor(hex);
    const up = ([x, y, z]: OutlineBox['min']) => [x, y + lift, z];
    const world = boxes.map((b) => ({ min: up(b.min), max: up(b.max), kind: 'wall', sourceId: '' }) as unknown as WorldBox);
    return mats.map((mat, i) => {
      const mesh = new Mesh(name, this.scene);
      boxVertexData(world).applyToMesh(mesh);
      mesh.material = mat;
      mesh.metadata = { hex };
      mesh.isPickable = false;
      if (i === 1) mesh.renderingGroupId = 1;
      return mesh;
    });
  }

  /** The solid and faint line materials of a colour (kept). */
  private lineMatsFor(hex: string): [StandardMaterial, StandardMaterial] {
    let mats = this.lineMats.get(hex);
    if (!mats) {
      const make = (alpha: number) => {
        const m = new StandardMaterial(`line${hex}${alpha}`, this.scene);
        m.diffuseColor = Color3.Black();
        m.specularColor = Color3.Black();
        m.emissiveColor = Color3.FromHexString(hex);
        m.disableLighting = true;
        m.alpha = alpha;
        return m;
      };
      mats = [make(1), make(0.35)];
      this.lineMats.set(hex, mats);
    }
    return mats;
  }

  /** Outline every cell of the given tiles and set pieces (a piece with its ports), optionally offset (drag preview). */
  setOutlines(doc: MapDocument, tileIds: readonly string[], offset: [number, number, number] = [0, 0, 0], bad = false, pieces: readonly PieceOutline[] = []): void {
    for (const o of this.outlines) o.dispose();
    this.outlines = [];
    const { cellSize, levelHeight } = doc.classicStructure;
    const ids = new Set(tileIds);
    // A set piece (a building), or a tile of several cells: one outline of its footprint on each level (owner,
    // 2026-12-11: "what are the yellow lines that outline a tile … seems visually noisy"); a one-cell tile keeps its box.
    const shift = ([x, y, z]: readonly [number, number, number]): [number, number, number] => [x + offset[0], y + offset[1], z + offset[2]];
    const hex = bad ? '#ff5a4f' : '#ffb03b';
    // (A building round its bays; the offset is in grid cells.)
    const k = cellSize / BAY;
    this.selLines.clear();
    const lined = (id: string | undefined, meshes: Mesh[]) => {
      if (id && meshes.length) this.selLines.set(id, meshes);
      this.outlines.push(...meshes);
    };
    for (const p of pieces) lined(p.id && `setpiece:${p.id}`, this.footprintLines('outline', p.bays ? bayOutline(p.bays.map(([x, y, z]) => [x + offset[0] * k, y + offset[1] * k, z + offset[2]] as const), levelHeight) : footprintOutline(p.cells.map(shift), cellSize, levelHeight), hex, p.lift));
    const single: (readonly [number, number, number])[] = [];
    for (const t of doc.classicStructure.tiles.filter((t) => ids.has(t.id))) {
      const tc = placementCells(t) ?? [];
      if (tc.length > 1) lined(`tile:${t.id}`, this.footprintLines('outline', footprintOutline(tc.map(shift), cellSize, levelHeight), hex));
      else single.push(...tc);
    }
    for (const [x, y, z] of single) {
      const box = CreateBox('outline', { width: cellSize - 0.1, depth: cellSize - 0.1, height: levelHeight - 0.1 }, this.scene);
      box.position.set((x + offset[0]) * cellSize, (z + offset[2]) * levelHeight + levelHeight / 2, (y + offset[1]) * cellSize);
      box.material = bad ? this.mat.outlineBad : this.mat.outline;
      box.isPickable = false;
      this.outlines.push(box);
    }
    const ports = pieces.flatMap((p) => p.ports.map((q) => ({ ...q, x: q.x + offset[0], y: q.y + offset[1], z: q.z + offset[2] + (p.lift ?? 0) / levelHeight })));
    if (ports.length) this.outlines.push(this.portMarks(doc, ports, 'selPorts'));
    // (The one under the pointer stays bright.)
    const hot = this.hotSel;
    this.hotSel = null;
    this.setHotSelection(hot && this.selLines.has(hot) ? hot : null);
  }

  /** The selection's outlines by `kind:id` (a set piece, a tile of several cells): [solid, faint] line meshes. */
  private selLines = new Map<string, Mesh[]>();
  /** The selected outline under the pointer, drawn brighter (and no hover outline over it). */
  private hotSel: string | null = null;
  private setHotSelection(id: string | null): void {
    if (id === this.hotSel) return;
    const paint = (key: string | null, bright: boolean) => {
      const meshes = key ? this.selLines.get(key) : undefined;
      if (!meshes) return;
      const hex = (meshes[0]!.metadata as { hex?: string } | null)?.hex ?? '#ffb03b';
      const mats = this.lineMatsFor(bright ? brighten(hex) : hex);
      meshes.forEach((m, i) => (m.material = mats[i % 2]!));
    };
    paint(this.hotSel, false);
    this.hotSel = id;
    paint(id, true);
  }

  /**
   * A set piece's ports as marks on its outline: a doorway's frame standing in the side (2 × 2.4 m) and an arrow on the
   * floor pointing out, blue for a door, green for an opening, red (crossed) where a wall stands in the way, grey where
   * the piece's own wall shuts it (nothing meets it there); drawn over the map.
   */
  private portMarks(doc: MapDocument, ports: PieceOutline['ports'], name: string): Mesh {
    const { cellSize, levelHeight } = doc.classicStructure;
    const lines: Vector3[][] = [];
    const colors: Color4[][] = [];
    const dirs: Record<Side, [number, number]> = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] };
    for (const p of ports) {
      const [dx, dz] = dirs[p.side];
      // The side's middle, a hair outside the cell; `a` runs along the side.
      const cx = p.x * cellSize + (dx * cellSize) / 2;
      const cz = p.y * cellSize + (dz * cellSize) / 2;
      const y = p.z * levelHeight + 0.06;
      const ax = dz ? 1 : 0;
      const az = dx ? 1 : 0;
      const w = p.kind === 'door' ? 1 : 1.6;
      const at = (u: number, h: number, out = 0) => new Vector3(cx + ax * u + dx * out, y + h, cz + az * u + dz * out);
      const c = p.blocked ? PORT_COLOURS.blocked : p.closed ? PORT_COLOURS.closed : PORT_COLOURS[p.kind];
      const frame = [at(-w, 0), at(-w, 2.4), at(w, 2.4), at(w, 0)];
      const arrow = [
        [at(0, 0, -1.2), at(0, 0, 1.4)],
        [at(-0.6, 0, 0.8), at(0, 0, 1.4), at(0.6, 0, 0.8)],
      ];
      for (const l of [frame, ...arrow]) {
        lines.push(l);
        colors.push(l.map(() => c));
      }
      // A cross where it's blocked.
      if (p.blocked) for (const l of [[at(-0.7, 0.5, 0.3), at(0.7, 1.9, 0.3)], [at(0.7, 0.5, 0.3), at(-0.7, 1.9, 0.3)]]) {
        lines.push(l);
        colors.push(l.map(() => c));
      }
    }
    const mesh = CreateLineSystem(name, { lines, colors }, this.scene);
    mesh.isPickable = false;
    mesh.renderingGroupId = 1;
    return mesh;
  }

  /**
   * The set piece about to be placed, see-through in its real materials (its look: the pack picker re-themes it), at
   * anchor cell `at`, with its footprint and ports outlined green, or red when it can't go there. `key` names what the
   * parts were built for (piece, turn, mirror, look, theme): the parts are built once for it, at the grid's origin,
   * and moved with the pointer; `parts()` gives them (placed at anchor 0, 0, 0). Null `at` hides it.
   */
  setPieceGhost(doc: MapDocument, key: string | null, parts: () => { tiles: TilePlacement[]; entities: MapEntity[] }, at: readonly [number, number, number] | null, ok: boolean, outline: PieceOutline | null): void {
    if (!key || !at) {
      if (this.pieceGhost) this.showPreview(this.pieceGhost.root, false);
      for (const m of this.pieceMarks) m.setEnabled(false);
      return;
    }
    const { cellSize, levelHeight } = doc.classicStructure;
    if (this.pieceGhost?.key !== key) {
      this.disposePieceGhost();
      const { tiles, entities } = parts();
      const ids = new Set([...tiles.map((t) => t.id), ...entities.map((e) => e.id)]);
      // Only the piece: its tiles and blocks on an empty map (no terrain, edges or anything else of the map's).
      const single: MapDocument = { ...doc, terrain: null, bounds: null, classicStructure: { ...doc.classicStructure, tiles }, entities: entities.filter((e) => e.kind === 'block') };
      const boxes = [...buildMapGeometry(single), ...buildMapDecor(single)].filter((b) => ids.has(b.sourceId));
      const root = new TransformNode('pieceGhost', this.scene);
      const meshes = this.pieceStyler.buildBoxes(single, boxes, 'edpiece');
      for (const m of meshes) {
        m.unfreezeWorldMatrix();
        m.parent = root;
        m.visibility = 0.6;
        m.isPickable = false;
      }
      const teams = mapTeams(doc, MAX_TEAMS);
      const nodes = entities
        .filter((e) => e.kind !== 'block')
        .map((e, i) => {
          const node = this.entityNode(e, `pieceGhost${i}`, teams);
          node.parent = root;
          this.placeEntityNode(node, e, single);
          seeThrough(node);
          return node;
        });
      this.pieceGhost = { key, root, meshes, nodes };
    }
    const g = this.pieceGhost!;
    this.showPreview(g.root, true);
    g.root.position.set(at[0] * cellSize, at[2] * levelHeight, at[1] * cellSize);
    const marksKey = JSON.stringify([ok, outline]);
    if (marksKey !== this.pieceMarksKey) {
      this.pieceMarksKey = marksKey;
      for (const m of this.pieceMarks) m.dispose();
      this.pieceMarks = [];
      for (const [x, y, z] of outline?.cells ?? []) {
        const box = CreateBox('pieceCell', { width: cellSize - 0.1, depth: cellSize - 0.1, height: levelHeight - 0.1 }, this.scene);
        box.position.set(x * cellSize, z * levelHeight + levelHeight / 2, y * cellSize);
        box.material = ok ? this.mat.pieceOk : this.mat.outlineBad;
        box.isPickable = false;
        this.pieceMarks.push(box);
      }
      if (outline?.ports.length) this.pieceMarks.push(this.portMarks(doc, outline.ports, 'ghostPorts'));
    }
    for (const m of this.pieceMarks) m.setEnabled(true);
  }

  private disposePieceGhost(): void {
    const g = this.pieceGhost;
    if (!g) return;
    for (const n of g.nodes) disposePropNode(n);
    // The styler disposes its meshes itself, when it builds the next ghost.
    for (const m of g.meshes) {
      m.parent = null;
      m.setEnabled(false);
    }
    g.root.dispose();
    this.pieceGhost = null;
  }

  /** Highlight one face of a box (paint hover); `normal` is in the box's own frame. Null hides it. */
  setFaceHighlight(box: WorldBox | null, normal: readonly [number, number, number] | null): void {
    if (!box || !normal) {
      this.faceHighlight?.setEnabled(false);
      return;
    }
    if (!this.faceHighlight) {
      this.faceHighlight = CreateBox('faceHi', { size: 1 }, this.scene);
      this.faceHighlight.material = this.mat.face;
      this.faceHighlight.isPickable = false;
    }
    const size = [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]];
    const center = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
    const axis = normal.findIndex((v) => v !== 0);
    const pad = 0.02;
    const scale = size.map((v, i) => (i === axis ? pad : v + pad));
    const pos = center.map((c, i) => (i === axis ? c + (normal[i]! * size[i]!) / 2 : c));
    this.faceHighlight.setEnabled(true);
    this.faceHighlight.scaling.set(scale[0]!, scale[1]!, scale[2]!);
    // Turned boxes: offset the highlight from the centre in the box's frame, then turn it.
    const [ox, oz] = yawXZ(pos[0]! - center[0]!, pos[2]! - center[2]!, box.yaw ?? 0);
    this.faceHighlight.position.set(center[0]! + ox, pos[1]!, center[2]! + oz);
    this.faceHighlight.rotation.y = box.yaw ?? 0;
  }

  /**
   * Buried tunnels on the ground over them: each passage's sides as dashes lying on the ground as shown (or at the
   * piece's cap where there is no terrain over it), drawn over everything, so a run under a hill can be followed and
   * clicked from above. Rebuilt when the pieces or the ground change.
   */
  private showBuried(doc: MapDocument, level = 0): void {
    const lines = buriedPassageLines(doc);
    const { cellSize, levelHeight } = doc.classicStructure;
    // Below ground (the ground drawn as glass): the passages of the level being edited are drawn on their own floor,
    // with their open ends (amber, closed with a plain face until a portal or a Dead End goes there) and their joints
    // (green) marked; the other levels' stay on the ground over them.
    const below = level < 0 && lines.some((l) => Math.round(l.y / levelHeight) === level);
    // (The ends that join a building or other blocks, marked as joints: they change with the blocks, not the passages.)
    const cells = below ? buildOccupancy(doc).cells : null;
    const ends = cells ? buriedOpenEnds(cells, cellSize, levelHeight).filter((e) => e.z === level) : [];
    const joined = tunnelJoins(doc, ends);
    const key = lines.length ? `${lines.map((l) => `${l.a},${l.b},${l.y}`).join(';')}|${doc.terrain ? doc.terrain.heights.length : 0}|${this.drawnCuts}|${doc.terrain === this.drawnTerrain}|${below ? `${level}:${[...joined].join(';')}` : ''}` : '';
    if (key === this.buriedKey && (!lines.length || doc.terrain === this.buriedOn)) return;
    this.buriedKey = key;
    this.buriedOn = doc.terrain;
    this.buriedLines?.dispose();
    this.buriedLines = undefined;
    if (!lines.length) return;
    const t = doc.terrain;
    const cuts = mapGroundBores(doc).cuts;
    const dashes: Vector3[][] = [];
    const colors: Color4[][] = [];
    const [on, off] = [0.6, 0.4];
    const sky = new Color4(0.75, 0.9, 1, 1);
    for (const l of lines) {
      const own = below && Math.round(l.y / levelHeight) === level;
      const len = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]);
      const at = (d: number) => {
        const u = len ? d / len : 0;
        const x = l.a[0] + (l.b[0] - l.a[0]) * u;
        const z = l.a[1] + (l.b[1] - l.a[1]) * u;
        if (own) return new Vector3(x, l.y + 0.08, z);
        const ground = t ? terrainHeightAt(t, x, z) : null;
        // On the ground over the piece; on its floor where the ground is cut away (a portal's apron) or there is none.
        const over = ground !== null && !groundCutAt(cuts, x, ground, z) ? ground : -Infinity;
        return new Vector3(x, Math.max(over, l.y + 0.05) + 0.12, z);
      };
      // The level being edited: its passages' sides drawn whole; the others dashed.
      if (own) {
        dashes.push([at(0), at(len)]);
        colors.push([sky, sky]);
      } else {
        for (let d = 0; d < len - 1e-6; d += on + off) {
          dashes.push([at(d), at(Math.min(len, d + on))]);
          colors.push([sky, sky]);
        }
      }
    }
    if (cells) {
      const half = cellSize / 2;
      const amber = new Color4(1, 0.72, 0.2, 1);
      const green = new Color4(0.45, 1, 0.55, 1);
      const across = (x: number, y: number, z: number, side: Side, h: number, w: number): [Vector3, Vector3] => {
        const [sx, sz] = side === 'N' ? [0, 1] : side === 'S' ? [0, -1] : side === 'E' ? [1, 0] : [-1, 0];
        const cx = x * cellSize + sx * half;
        const cz = y * cellSize + sz * half;
        return [new Vector3(cx - sz * w, z * levelHeight + h, cz + sx * w), new Vector3(cx + sz * w, z * levelHeight + h, cz - sx * w)];
      };
      for (const e of ends) {
        if (joined.has(tunnelEndKey(e))) {
          dashes.push(across(e.x, e.y, e.z, e.side, 0.1, 1.2));
          colors.push([green, green]);
          continue;
        }
        // A frame across the closed end and a cross in it.
        const [a0, b0] = across(e.x, e.y, e.z, e.side, 0.1, 1.8);
        const [a1, b1] = across(e.x, e.y, e.z, e.side, 3, 1.8);
        for (const seg of [[a0, b0], [a1, b1], [a0, a1], [b0, b1], [a0, b1], [b0, a1]] as [Vector3, Vector3][]) {
          dashes.push(seg);
          colors.push([amber, amber]);
        }
      }
      for (const [k, occ] of cells) {
        if (!occ.def.bore) continue;
        const [x, y, z] = k.split(',').map(Number) as [number, number, number];
        if (z !== level) continue;
        // Each joint once, from its south or west piece: a short bar across the passage on the floor.
        for (const side of ['N', 'E'] as const) {
          const [dx, dy] = side === 'N' ? [0, 1] : [1, 0];
          const next = cells.get(`${x + dx},${y + dy},${z}`);
          if (!next?.def.bore || next.placement === occ.placement || !isOpenEdge(cells, x, y, z, side)) continue;
          dashes.push(across(x, y, z, side, 0.1, 1.2));
          colors.push([green, green]);
        }
      }
    }
    this.buriedLines = CreateLineSystem('buried', { lines: dashes, colors }, this.scene);
    this.buriedLines.isPickable = false;
    this.buriedLines.renderingGroupId = 1;
  }
  private buriedOn: MapDocument['terrain'] | undefined = undefined;

  /** Redraw only the terrain (live preview while a brush is dragged). */
  previewTerrain(doc: MapDocument): void {
    // A sculpt stroke moves the ground's vertices where they are; anything else (a ground painted) builds it again.
    if (this.styler.patchTerrainHeights(doc)) {
      this.drawnTerrain = undefined;
      // (What is left of the cells a tunnel cuts is drawn again when the ground moves there: glass too, below ground.)
      if (this.glass.active) this.glassBelow(this.shownLevel);
      return;
    }
    this.styler.buildTerrain(doc, 'edmap');
    this.glassBelow(this.shownLevel);
    // Built from a preview: the next setMap rebuilds it from the document.
    this.drawnTerrain = undefined;
  }

  /**
   * See-through ground (View menu): `auto` turns the ground to glass on a level below it, or on a level whose floor is
   * under the ground where the pointer is (a hillside storey); `on` always, `off` never.
   */
  glassMode: GlassMode = 'auto';
  /** Where the pointer meets the level being edited (glassPointer), for the automatic see-through ground. */
  private glassAt: { x: number; z: number } | null = null;

  /** The pointer moved over the level: the automatic see-through ground follows whether the level is under the ground there. */
  glassPointer(at: { x: number; z: number } | null): void {
    this.glassAt = at;
    // Only when it turns on or off (the ground's meshes are swapped then, not on every move).
    if (this.glassMode === 'auto' && this.shownLevel >= 0 && this.wantsGlass(this.shownLevel) !== this.glass.active) this.glassBelow(this.shownLevel);
  }

  setGlassMode(mode: GlassMode): void {
    this.glassMode = mode;
    this.glassBelow(this.shownLevel);
  }

  /** [ and ] while the ground is glass: the cut-away circle's radius. */
  resizeGroundCut(by: number): number {
    return this.glass.resize(by);
  }

  /** Whether the ground should be glass on this level (see glassMode). */
  wantsGlass(level: number): boolean {
    const t = this.shownTerrain;
    if (!t || this.glassMode === 'off') return false;
    if (this.glassMode === 'on' || level < 0) return true;
    const at = this.glassAt;
    const g = at ? terrainHeightAt(t, at.x, at.z) : null;
    return g !== null && g > level * this.shownLevelHeight + GLASS_OVER_FLOOR;
  }

  /** The ground as glass on a level below it (with the earth under the level's floors), else as it is. */
  private glassBelow(level: number): void {
    const t = this.shownTerrain;
    if (!t || !this.wantsGlass(level)) {
      if (this.glass.active) this.glass.set(null);
      return;
    }
    const lh = this.shownLevelHeight;
    this.glass.set({ floorY: level * lh, levelHeight: lh, min: [t.origin[0], t.origin[1]], max: [t.origin[0] + (t.cols - 1) * t.spacing, t.origin[1] + (t.rows - 1) * t.spacing] });
  }

  /** Below ground: the clear circle cut in the glass ground where the pointer's ray meets it (null: none). */
  setGroundCut(at: { x: number; z: number } | null): void {
    this.glass.setCut(at);
  }

  /** Whether the ground is drawn as glass (a level below ground is edited). */
  get groundGlass(): boolean {
    return this.glass.active;
  }

  /**
   * The brush ring draped over the ground; null hides it. Its edge is where the brush reaches and the tick is its
   * middle. A sculpt brush's `marks` (brushRingMarks, fractions of the radius) add what it does between the two: a
   * solid circle round its full-strength core and a dashed one where its strength is half.
   */
  setBrushRing(t: TerrainData | null, x: number, z: number, radius: number, color = '#ffd34d', marks: { half: number | null; core: number | null } = { half: null, core: null }): void {
    this.brushRing?.dispose();
    this.brushRing = undefined;
    if (!t) return;
    const ring = (rad: number) => {
      const pts: Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i / 64) * Math.PI * 2;
        const px = x + Math.cos(a) * rad;
        const pz = z + Math.sin(a) * rad;
        pts.push(new Vector3(px, (terrainHeightAt(t, px, pz) ?? t.baseY) + 0.12, pz));
      }
      return pts;
    };
    const cy = (terrainHeightAt(t, x, z) ?? t.baseY) + 0.12;
    // Dashes: every other one of the circle's 64 pieces.
    const dashed = (pts: Vector3[]) => pts.slice(0, -1).flatMap((p, i) => (i % 2 ? [] : [[p, pts[i + 1]!]]));
    const lines = [ring(radius), ...(marks.core === null ? [] : [ring(radius * marks.core)]), ...(marks.half === null ? [] : dashed(ring(radius * marks.half))), [new Vector3(x, cy, z), new Vector3(x, cy + 1.2, z)]];
    this.brushRing = CreateLineSystem('brushRing', { lines }, this.scene);
    this.brushRing.color = Color3.FromHexString(color);
    this.brushRing.isPickable = false;
  }

  render(): void {
    this.scene.render();
    // The frame's own look at where the canvas is (see `canvasRect`).
    this.readCanvasRect();
  }

  /** Draw this frame only if the view needs it (renderGate.ts); `busy` and `key` as RenderGate.frame takes them. */
  renderIfNeeded(busy: boolean, key: readonly number[]): void {
    if (!this.gate.frame(performance.now(), busy, key)) return;
    this.render();
    this.gate.drawn();
  }
}

/** Diameter of the selection outline around an entity. */
function selectionSize(e: MapEntity): number {
  switch (e.kind) {
    case 'door':
      return doorWidth(e) + 0.4;
    case 'zone':
      return Math.max(e.size[0], e.size[2]) * 1.2;
    case 'encounter':
      return e.radius * 2 + 0.4;
    case 'hill':
    case 'bombsite':
    case 'rescue':
    case 'objective':
      return e.radius * 2 + 0.4;
    case 'sector':
      return 4;
    case 'hostage':
    case 'figure':
    case 'prize':
      return 1.2;
    case 'target':
      return 2;
    case 'flag':
      return 2.6;
    case 'trap':
      return e.trap === 'mine' ? 1.1 : e.trap === 'flames' ? 1.4 : 3.6;
    case 'destructible':
      return Math.max(DESTRUCTIBLE_SPECS[e.model].half.x, DESTRUCTIBLE_SPECS[e.model].half.z) * 2.4;
    case 'prop': {
      const size = getProp(e.model)?.size ?? [1, 1, 1];
      return Math.max(size[0], size[2]) * e.scale * 1.25 + 0.2;
    }
    default:
      return 1.1;
  }
}

/** Two grounds with the same heights, vertex for vertex. */
/**
 * Where the heights of `b` differ from `a`'s (each run of changed vertices along a row, a cell and a big prop's reach
 * wider all round: a prop is bedded on the ground under its footprint), or null when they can't be compared (no
 * ground before, another grid).
 */
/** How far from its middle a prop's footprint reads the ground it is bedded on (m; the biggest props, a truck's). */
const PROP_REACH = 6;
/**
 * Markers kept hidden after an edit took their entities away, for an undo or redo that puts them back (EditorView.retire):
 * both revisions of a structure with ten copies (a Save's undo takes 640 away, its redo 180), and each entity's last two looks.
 */
const RETIRED_MAX = 1024;
/** What `park` put aside. */
export interface ParkedView {
  faces: FaceCache | null;
  paints: Map<string, string>;
  retiredMax: number;
}
const RETIRED_EACH = 2;

/** The boxes on the rectangle round a whole region: all that can be over, or under, a point of it. */
function boxesRound(boxes: readonly WorldBox[], region: readonly EditRect[]): WorldBox[] {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const r of region) {
    x0 = Math.min(x0, r[0]);
    z0 = Math.min(z0, r[1]);
    x1 = Math.max(x1, r[2]);
    z1 = Math.max(z1, r[3]);
  }
  const out: WorldBox[] = [];
  for (const b of boxes) {
    const { min, max } = b.yaw || b.pitch || b.roll ? worldBoxBounds(b) : b;
    if (min[0]! <= x1 && max[0]! >= x0 && min[2]! <= z1 && max[2]! >= z0) out.push(b);
  }
  return out;
}

/** How far past half its width a path's meshes reach for the ground (its shoulders blend back, a ground cell's corners; m). */
const PATH_KEEP_MARGIN = 6;

function sameHeights(a: TerrainData, b: TerrainData): boolean {
  if (a.heights.length !== b.heights.length) return false;
  for (let i = 0; i < a.heights.length; i++) if (a.heights[i] !== b.heights[i]) return false;
  return true;
}

/** The levels above the one being edited: their faint outlines (a pale blue). */
const ABOVE_COLOUR = new Color3(0.72, 0.8, 0.95);
// (Vertex alpha, really blended: the old 0.16 was a line system's own alpha, drawn solid. 0.25 by looking: it reads
// over grass and floors without a cage, under the selection's faint lines (0.35).)
const ABOVE_ALPHA = 0.25;
/** Editing below ground: the level over the one edited, and Ground (they are what a basement is lined up under). */
const ABOVE_ALPHA_UNDER = 0.85;
/** And the wash under them on the floor being edited (steady, faint: the grid and the pieces read through it). */
const ABOVE_FILL_ALPHA = 0.16;
/** The levels higher still, fainter. */
const ABOVE_ALPHA_HIGHER = 0.14;

/** Placement previews refused where they are (ghostWhy.ts): seeThrough tints them red. */
/** The lowest the camera goes (m): under the lowest build level (-16 levels of 4 m). */
const CAMERA_LOWEST = -72;
/** Automatic see-through ground: the ground under the pointer this far over the level's floor (m). */
const GLASS_OVER_FLOOR = 1;
export type GlassMode = 'auto' | 'on' | 'off';

const refusedGhosts = new WeakSet<TransformNode>();
const REFUSED_RED = Color3.FromHexString('#ff5a4f');

/** Mark a placement preview as refused (red) or not; seeThrough applies it on the next frame. */
function setGhostRefused(node: TransformNode, refused: boolean): void {
  if (refused) refusedGhosts.add(node);
  else refusedGhosts.delete(node);
}

/** See-through copies of materials that are forced opaque (glTF models), which ignore a mesh's visibility; by source. */
const ghostMaterials = new WeakMap<Material, Material>();

function ghostMaterial(mat: Material): Material {
  if (mat.transparencyMode !== Material.MATERIAL_OPAQUE && mat.transparencyMode !== Material.MATERIAL_ALPHATEST) return mat;
  let ghost = ghostMaterials.get(mat);
  if (!ghost) {
    ghost = mat.clone(`${mat.name}_ghost`)!;
    ghost.transparencyMode = Material.MATERIAL_ALPHABLEND;
    ghostMaterials.set(mat, ghost);
  }
  return ghost;
}

/**
 * A placement preview: every mesh see-through and unpickable, every frame (models load in after it's made).
 * Opaque-only materials are swapped for see-through copies: the originals are shared with every placed copy.
 */
function seeThrough(node: TransformNode): void {
  const fade = () => {
    const refused = refusedGhosts.has(node);
    for (const m of [node, ...node.getChildMeshes()]) {
      if (!('visibility' in m)) continue;
      const mesh = m as Mesh;
      mesh.visibility = 0.55;
      mesh.isPickable = false;
      if (mesh.material && mesh.getClassName() === 'Mesh') mesh.material = ghostMaterial(mesh.material);
      // Refused here (ghostWhy.ts): tinted red over its own look, as a refused tile's ghost is red.
      if (mesh.renderOverlay !== refused) {
        mesh.renderOverlay = refused;
        mesh.overlayColor = REFUSED_RED;
        mesh.overlayAlpha = 0.6;
      }
    }
  };
  fade();
  const scene = node.getScene();
  const each = scene.onBeforeRenderObservable.add(fade);
  node.onDisposeObservable.addOnce(() => scene.onBeforeRenderObservable.remove(each));
}

/** What made a box: a set piece (its parts' ids end in their number), a tile, a free block or a prop. `n`: its id as a number. */
interface Maker {
  id: string;
  n: number;
}
const makers = new Map<string, Maker>();
const makersById = new Map<string, Maker>();
/** The maker of a box, by its source: one object each, kept between edits (the view asks for every box after every edit). */
function makerOf(sourceId: string): Maker {
  let m = makers.get(sourceId);
  if (m) return m;
  if (makers.size > 200_000) {
    makers.clear();
    makersById.clear();
  }
  const id = sourceId.startsWith('sp_') ? sourceId.replace(/_[dt]?\d+$/, '') : sourceId;
  m = makersById.get(id);
  if (!m) {
    let n = 2166136261;
    for (let i = 0; i < id.length; i++) n = Math.imul(n ^ id.charCodeAt(i), 16777619);
    makersById.set(id, (m = { id, n }));
  }
  makers.set(sourceId, m);
  return m;
}

/** What one piece adds to the outlines of the levels above (EditorView.outlineAbove), and what it was worked out from: its boxes there, counted and summed. */
interface AbovePart {
  n: number;
  h: number;
  positions: Float32Array;
  colors: Float32Array;
  bays: readonly number[];
}

/** A number (m, to the millimetre) worked into a sum by mixing, not adding: a move whose parts would cancel out in a plain sum shows. */
const mixed = (h: number, v: number): number => {
  const k = Math.imul(h ^ Math.round(v * 1000), 2654435761);
  return k ^ (k >>> 15);
};

/** A bay (4 m; by its low corner) as one number, and back. */
const bayNumber = (x: number, z: number): number => (x + 1024) * 2048 + (z + 1024);
const bayOf = (k: number): [number, number] => [Math.floor(k / 2048) - 1024, (k % 2048) - 1024];

/** The bays (bayNumber) under these boxes. */
function baysUnder(boxes: readonly AboveBox[]): number[] {
  const bays = new Set<number>();
  // (A box counts for the bays it really covers: a wall on a bay line doesn't wash the bay outside it.)
  const IN = 0.35;
  for (const b of boxes) {
    const [x0, x1] = [Math.floor((b.min[0]! + IN) / BAY), Math.floor((b.max[0]! - IN) / BAY)];
    const [z0, z1] = [Math.floor((b.min[2]! + IN) / BAY), Math.floor((b.max[2]! - IN) / BAY)];
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4096) continue;
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) bays.add(bayNumber(x, z));
  }
  return [...bays];
}

/** Arrays put end to end. */
function joined(lists: readonly Float32Array[]): Float32Array {
  const out = new Float32Array(lists.reduce((n, l) => n + l.length, 0));
  let at = 0;
  for (const l of lists) {
    out.set(l, at);
    at += l.length;
  }
  return out;
}

/**
 * Where the map's pieces stand, for the plants (foliage.ts grows round boxes near the ground): each piece's ground
 * outline, a tile or placement as one (a set piece's parts by their placement), so a change inside a piece keeps it.
 * A count and two sums over the outlines (whatever order the pieces come in).
 */
export function standingKey(boxes: readonly WorldBox[]): string {
  const outline = new Map<Maker, [number, number, number, number, number]>();
  let loose = 0;
  // (A piece's boxes mostly come one after another: looked up once a run.)
  let run = '';
  let o: [number, number, number, number, number] | undefined;
  for (const b of boxes) {
    // (Trim, door frames and arch stones that stand proud of a wall leave it: the outline is to the metre.)
    if (b.kind === 'barrier' || b.kind === 'trim') continue;
    const { min, max } = worldBoxBounds(b);
    if (!o || !b.sourceId || b.sourceId !== run) {
      const who = makerOf((run = b.sourceId || `#${loose++}`));
      o = outline.get(who);
      if (!o) {
        outline.set(who, (o = [min[0], max[0], min[2], max[2], min[1]]));
        continue;
      }
    }
    if (min[0] < o[0]) o[0] = min[0];
    if (max[0] > o[1]) o[1] = max[0];
    if (min[2] < o[2]) o[2] = min[2];
    if (max[2] > o[3]) o[3] = max[2];
    if (min[1] < o[4]) o[4] = min[1];
  }
  let a = 0;
  let c = 0;
  for (const [who, o] of outline) {
    let h = who.n;
    let k = Math.imul(who.n ^ 0x9e3779b9, 2246822519);
    for (const v of o) {
      const q = Math.round(v);
      h = Math.imul(h ^ q, 16777619);
      k = Math.imul(k + q, 3266489917) ^ (k >>> 15);
    }
    a = (a + h) | 0;
    c = (c + k) | 0;
  }
  return `${outline.size}:${a}:${c}`;
}
