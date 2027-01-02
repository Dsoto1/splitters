import { toastMs } from './toastTime';
import { testRules } from './playTestSize.ts';
import { PaneMemory } from './editorModes.ts';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import {
  asOne,
  buildingId,
  sectionsWith,
  bayNameAt,
  styleName,
  applyCommand,
  blockBoxes,
  GROUND_FIT_BLEND,
  budgetCulprits,
  BudgetTracker,
  BUILD_LEVELS,
  buildMapDecor,
  buildMapGeometry,
  themeChangeImpact,
  type ThemeChangeImpact,
  builtInSetPieces,
  coreCatalog,
  EDGE_STYLE_LABELS,
  BUILD_DECK_DEFAULT,
  BUILD_PART_LABELS,
  POST_LOOK_LABELS,
  EditHistory,
  emptySelection,
  expandSetPieces,
  deckPartLevels,
  FLY_KEYS,
  FLY_PAUSE_KEYS,
  ADD_POINT_KEYS,
  FREE_PATH_KEYS,
  FREE_PLACE_KEYS,
  getItem,
  getProp,
  isTeamMode,
  levelName,
  loadMap,
  mapAsPlayed,
  mapTeams,
  mirroredWords,
  MOUNT_DEFS,
  NPC_PALETTE,
  piecesFor,
  placementCells,
  playFromHereSpot,
  propBoxes,
  refusalWords,
  ringStep,
  SCENARIO_PALETTE,
  setPieceFootprint,
  setPieceMirrorRefusal,
  terrainUnderFloors,
  turnByCommand,
  turnLabel,
  transformCommand,
  pruneSelection,
  sameSelection,
  wholeSelection,
  type Transform,
  withGroupsTidied,
  withStructuresReseated,
  pushedIntoWords,
  commandWithTerrainRules,
  withDesignJoined,
  withStructureGround,
  withPathsLaid,
  mapGroundBores,
  type BotHintKind,
  type EdgeStyle,
  type EdgeTarget,
  type TilePlacement,
  type EditCommand,
  type GlassKind,
  type MapDocument,
  type MatchRules,
  type PlacementCheck,
  type Rotation,
  type Selection,
  type SetPieceDefinition,
  type SetPieceExpansion,
  type SetPieceLibrary,
  type SetPiecePlacement,
  type TerrainData,
  type ValidationIssue,
  type Vec3,
  type WorldBox,
  STAIR_KIND_LABELS,
} from '@tiletrigger/shared';
import { ModelThumbnails } from '../frontend/modelThumbs.ts';
import { testMode } from '../testMode.ts';
import type { WallPick } from './wallCardPanel.ts';
import type { PartPick } from './partPick.ts';
import { BotHintTool } from './botHintTool.ts';
import { BudgetBar } from './budgetBar.ts';
import { $, escapeHtml, isTyping, parkEditor, plural, unparkEditor } from './editorDom.ts';
import { rememberShowAll } from './showAllSetting.ts';
import { EditorInput } from './editorInput.ts';
import { fitTopBar, FLY_SPEED, PLACING, STARTER_TERRAIN, starterMap, toolKey, type BuildToolState, type Hit, type Tool } from './editorParts.ts';
import { BuildTool } from './buildTool.ts';
import { CopyScope } from './copyScope.ts';
import { EditorView, type PieceOutline } from './editorView.ts';
import { StructureOutlines } from './structureOutlines.ts';
import { StructureDesigner } from './structureDesigner.ts';
import { EntityInspector } from './entityInspector.ts';
import { EnvTools } from './envTools.ts';
import { Hover } from './hover.ts';
import { Inspector } from './inspector.ts';
import { KeyOverlay } from './keyOverlay.ts';
import { LogicPanel } from './logicPanel.ts';
import { MapChecks } from './mapChecks.ts';
import { MapProperties } from './mapProperties.ts';
import { MapSaving } from './mapSaving.ts';
import { OutlinerPanel } from './outlinerPanel.ts';
import { MapTestPanel } from './mapTestPanel.ts';
import { MeasureTool } from './measureTool.ts';
import { NoteTool } from './noteTool.ts';
import { isOwner } from './ownerPublish.ts';
import { FileMenu } from './fileMenu.ts';
import { ProblemPins } from './problemPins.ts';
import { FightsOverlay } from './fightsOverlay.ts';
import { PaintTools } from './paintTools.ts';
import { Palette } from './palette.ts';
import { PaletteAtlas } from './paletteAtlas.ts';
import { PaletteBuilder, lockedTiles } from './paletteBuilder.ts';
import { PathTool } from './pathTool.ts';
import { Placing } from './placing.ts';
import { PlanView } from './planView.ts';
import { PropPlaceOptions } from './propPlaceOptions.ts';
import { WallHangs } from './wallHangs.ts';
import { type BoxHit } from './raycast.ts';
import { RotateRing } from './rotateRing.ts';
import { RouteTool } from './routeTool.ts';
import { PlayAreaTool } from './playAreaTool.ts';
import { SelectionEdits } from './selectionEdits.ts';
import { PropGroupTools } from './propGroupTools.ts';
import { BreakWallTool } from './breakWallTool.ts';
import { DressTool } from './dressTool.ts';
import { SetPieceTools } from './setPieceTools.ts';
import { StyleTools } from './styleTools.ts';
import { listDrafts } from './storage.ts';
import { readDraftText as openDraftText } from '../localMaps.ts';
import { SurfaceBoxes } from './surfaceBoxes.ts';
import { TerrainTools } from './terrainTools.ts';
import { TopBar } from './topBar.ts';
import { LeftRail } from './leftRail.ts';
import { MapSettingsView } from './mapSettingsView.ts';
import { HearSound, type HearHost } from './hearSound.ts';
import { RightDock } from './rightDock.ts';
import { MinimapPanel } from './minimapPanel.ts';
import { TileViewPanel } from './tileViewPanel.ts';
import { focusRefFor, type FocusRef } from './tileViewModel.ts';
import { StatusBar } from './statusBar.ts';
import type { EditorResume } from '../editorResume.ts';
import { ToolBar } from './toolBar.ts';
import { ViewMenu } from './viewMenu.ts';
import { EditorTour } from './tour.ts';
import type { PrebuiltNav } from '@tiletrigger/shared/match';
import { keyFor } from '../game/keyBindings.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { handLevel } from '../levelDrawing.ts';

/** A level's name as the map counts it (renderLevels names the levels of a structure edited in place from its datum). */
const baseLevelName = levelName;

export interface TestRequest {
  map: MapDocument;
  botFill: number;
  difficulty: 'easy' | 'normal' | 'hard';
  /** A size of this test's own (playTestSize.ts); absent: the map's rules. */
  rules?: MatchRules;
  /** Play from here: you start at this spot (feet), facing this way, not at a spawn point. */
  startAt?: { pos: [number, number, number]; yaw: number; pitch: number };
  /** The navigation check's navmesh (MapChecks.prebuilt): the match takes it if it was built from this map. */
  nav?: PrebuiltNav | null;
}

export interface EditorHost {
  engine: AbstractEngine;
  canvas: HTMLCanvasElement;
  startTest(req: TestRequest): void;
  goHome(): void;
  /** File → Play with friends… (MapMaker 2a): the menu's Match Setup on this saved map, set to Host online. */
  playWithFriends?(mapId: string): void;
  /** Hearing a sound where it is chosen (hearSound.ts). */
  hear: HearHost;
}

/**
 * MapMaker controller: owns the edit history, tools, selection and the
 * editor UI. Every document change goes through EditHistory, so it is
 * undoable, kept as a draft while unsaved, and revalidated. MapMaker always
 * opens on a blank starter map (startFresh); saved maps, drafts and
 * templates are loaded on purpose from Open….
 */
/** The tool hint shows this many of its items (the rest in its tooltip). */
const TOOL_HINT_ITEMS = 3;

export class EditorApp {
  // ---------------------------------------------------------------- MapMaker's parts (each its own module)

  /** The pointer on the view, right-click and the keys (editorInput.ts). */
  readonly input: EditorInput;
  /** What's under the pointer: picking, the hover card, the placing ghosts (hover.ts). */
  readonly hover: Hover;
  /** Placing and erasing (placing.ts). */
  readonly placing: Placing;
  /** Edits to the selection: turn, delete, duplicate, group, copy and paste, mirror (selectionEdits.ts). */
  readonly edits: SelectionEdits;
  /** The Paint and Walls tools (paintTools.ts). */
  readonly paint: PaintTools;
  /** The Build tool (MapMaker phase 1: Room, Floor, Wall, Opening, Stair, Erase on the 4 m bay grid; buildTool.ts). */
  readonly build: BuildTool;
  /** Whom a change to a linked copy is for: all copies, or this one (copyScope.ts). */
  readonly copyScope: CopyScope;
  /** The Terrain tool (terrainTools.ts). */
  readonly terrain: TerrainTools;
  /** Set pieces: placing, the palette, the player's own, the inspector (setPieceTools.ts). */
  readonly pieces: SetPieceTools;
  readonly propGroups: PropGroupTools;
  readonly wallHangs: WallHangs;
  /** Dress room: its card, and the tool that picks or draws a room (dressTool.ts). */
  readonly dress: DressTool;
  readonly breakWalls: BreakWallTool;
  /** (MapMaker 3.2) Dress → Styles: the style cards and Change style. */
  readonly styles: StyleTools;
  /** The palette's contents and pictures (paletteBuilder.ts). */
  readonly palettes: PaletteBuilder;
  /** The inspector (inspector.ts); one entity's (entityInspector.ts); Map properties (mapProperties.ts). */
  readonly inspector: Inspector;
  readonly entityPane: EntityInspector;
  readonly mapProps: MapProperties;
  /** The top bar and the tool bar (topBar.ts). */
  readonly topBar: TopBar;
  /** Validation, navigation, overlaps and the issues list (mapChecks.ts). */
  readonly checks: MapChecks;
  /** Drafts, Save, Quit, New and Open… (mapSaving.ts). */
  readonly saving: MapSaving;
  /** Everything in the map in one list; hide and lock, editor-only (outlinerPanel.ts). */
  readonly outliner: OutlinerPanel;
  /** MapMaker UI spec Phase 1: the right dock's three states (rightDock.ts), Map settings in it (mapSettingsView.ts), the left rail (leftRail.ts), the contextual tool bar (toolBar.ts), the View menu (viewMenu.ts) and the short status bar (statusBar.ts). */
  readonly dock: RightDock;
  /** MapMaker UI spec Phase 3: the live minimap, in the dock's Minimap tab and its compact card (minimapPanel.ts). */
  readonly minimap: MinimapPanel;
  /** MapMaker UI spec Phase 4a: Tile View, in the dock in the minimap's place while open (tileViewPanel.ts). */
  readonly tileView: TileViewPanel;
  readonly mapSettings: MapSettingsView;
  /** The ambience heard in Map settings. */
  readonly hear: HearSound;
  readonly rail: LeftRail;
  readonly toolBar: ToolBar;
  readonly viewMenu: ViewMenu;
  /** The top bar's File menu (MapMaker 2a: fileMenu.ts). */
  readonly fileMenu: FileMenu;
  /** Problems as numbered pins over the view (MapMaker 2a: problemPins.ts). */
  readonly pins: ProblemPins;
  /** View → Fights (MapMaker 2d: fightsOverlay.ts): lines of sight in bays, cover heights, spawn exposure; the cards' fight lines. */
  readonly fights: FightsOverlay;
  readonly statusBar: StatusBar;

  // ---------------------------------------------------------------- the editor's state

  readonly view: EditorView;
  /** The edit history: the map's, or the Structure Designer's own while it is open (structureDesigner.ts). */
  history: EditHistory;
  /** The Structure Designer (MapMaker step 1.5 part B1): a mode with its own scratch map and history. */
  readonly designer: StructureDesigner;
  tool: Tool = { kind: 'select' };
  rotation: Rotation = 0;
  /** The shipped set pieces and role packs. MapMaker's document keeps placements; it draws them expanded (viewDoc). */
  readonly setPieceLib: SetPieceLibrary = builtInSetPieces();
  /** The set piece tool: mirrored (M); its look is SetPieceTools.pieceLook. */
  pieceMirror = false;
  /** What the set piece tool's ghost shows now: the placement it would make, whether it fits (and why not), its ports. */
  pieceHover: { def: SetPieceDefinition; placement: SetPiecePlacement; ok: boolean; reason: string; short: string; blocked: number; card?: string } | null = null;
  /** The structure copy being edited in place (docs/STRUCTURE_DESIGNER.md section 5): a Room drawn against it joins it. */
  inPlace: string | null = null;
  /** Facing for the next prop placed. */
  propYaw = 0;
  readonly thumbs: ModelThumbnails;
  /** The palette's prebuilt pictures (public/thumbs) and its behaviour (groups, search, favourites, keys). */
  readonly paletteAtlas = new PaletteAtlas();
  palette!: Palette;
  showPane: (pane: string) => void = () => {};
  /** Palette workspace: build, entities or environment. */
  paletteWs = 'build';
  /** The palette pane shown (`data-pane`). */
  palettePane = 'parts';
  /** Each workspace's last pane and each pane's scroll (editorModes.ts). */
  readonly paneMemory = new PaneMemory();
  /** What the inspector's part with nothing selected follows: the mode, and Ground's Roads tab (its paths list). */
  get modeKey(): string {
    return this.paletteWs === 'environment' && this.palettePane === 'paths' ? 'environment:paths' : this.paletteWs;
  }
  spawnYaw = 0;
  scenarioYaw = 0;
  readonly logic: LogicPanel;
  /** The Road tool (roads, the track for NPC traffic, routes). */
  readonly paths: PathTool;
  /** Mover and plane routes, drawn on the map with the Paths tool's hands. */
  readonly routes: RouteTool;
  /** The playable area's outline and its closed-off areas. */
  readonly playArea: PlayAreaTool;
  /** The live budget bar and its counters (MapMaker overhaul Phase 1 item 2). */
  private readonly budgets: BudgetTracker;
  private readonly budgetBar: BudgetBar;
  /** The measure tool (U): its points and labels, editor-only. */
  readonly measure: MeasureTool;
  /** The top bar's Bot test (overhaul Phase 4): a bot test run's heatmaps and spawn exposure, in a worker. */
  readonly mapTest: MapTestPanel;
  /** Environment Phase 3: the Environment group, its brush and the collision preview (envTools.ts). */
  readonly env: EnvTools;
  /** Note pins (J; noteTool.ts): notes for the map's makers, drawn over the view. */
  readonly notes: NoteTool;
  /** Bot hints (Y; botHintTool.ts, MapMaker overhaul Phase 4 item 3): drawn over the view, edited in the inspector. */
  readonly hints: BotHintTool;
  /** Linked copies outlined and tagged, a changed copy's outline easing out (structureOutlines.ts). */
  readonly structOutlines = new StructureOutlines(this);
  lastHint: BotHintKind = 'choke';
  /** The first-time tour (MapMaker overhaul Phase 6; tour.ts). */
  readonly tour: EditorTour;
  /** The prop tool's placing options: Randomise. */
  readonly propOpts: PropPlaceOptions;
  /** What props and the measure tool land on, per document version and view. */
  readonly surfaces = new SurfaceBoxes();
  /** The rotate ring on the selection gizmo: drag to turn (MapMaker overhaul Phase 3 item 9). */
  readonly ring: RotateRing;
  /** The plan view (K): the level from straight above (MapMaker overhaul Phase 3 item 2). */
  readonly plan: PlanView;
  level = 0;
  showAll = false;
  /** The last placing tool, so the toolbar's Place button can pick it up again. */
  private lastPlace: Tool | null = null;
  /** Top bar Snap: 'normal' keeps each tool's own step (50 cm, props 25 cm). */
  snapMode: 'fine' | 'normal' | 'coarse' | 'off' = 'normal';
  snapStep(normal: number): number {
    if (this.freePlacing()) return 0.01;
    return { fine: 0.25, normal, coarse: 1, off: 0.01 }[this.snapMode];
  }

  /** One placement rule for every kind: hold Ctrl (or Shift) to place without snapping. */
  freePlacing(): boolean {
    return FREE_PLACE_KEYS.some((k) => this.keys.has(k));
  }
  /** Last pointer position over the view, for the hover card. */
  pointerAt: { x: number; y: number } | null = null;
  /** Pointer ray, for picking what is under the cursor. */
  ray: { origin: Vec3; dir: Vec3 } | null = null;
  /** (MapMaker 2c) The wall picked with Select: its card shows first while its building or tile is selected (wallCardPanel.ts). */
  wallPick: WallPick | null = null;
  /** One part of a building picked with Alt-click (Select): Delete takes out just that (partPick.ts). */
  partPick: PartPick | null = null;
  /**
   * The floors of buildings a selection box took in part (Ctrl/Cmd+drag with Select over a building not wholly in it;
   * owner, 2026-12-14): Delete takes out just these, with the rest of the selection, one undo step (partPick.ts).
   */
  boxParts: readonly PartPick[] = [];

  /** The floors a selection box picked (after its setSelection, which lets any go): their red marks and their inspector section. */
  setBoxParts(parts: readonly PartPick[]): void {
    this.partPick = null;
    this.boxParts = parts;
    this.build.update();
    this.updateSelectionVisuals();
    this.inspector.renderInspector();
  }

  /** Pick one part of a building (or none): its red mark on the view and its section in the inspector. Parts a box picked go. */
  setPartPick(p: PartPick | null): void {
    if (!p && !this.partPick && !this.boxParts.length) return;
    this.partPick = p;
    this.boxParts = [];
    this.build.update();
    // (The move handle and the turning ring act on the whole building: hidden while one part is picked.)
    this.updateSelectionVisuals();
    this.inspector.renderInspector();
  }
  /**
   * The one selection (MapMaker UI spec Phase 2; shared editor/selectionState.ts): the viewport, outliner, inspector,
   * status bar and plan view all read it, and every write goes through `setSelection` (or, where the panels are
   * redrawn straight after anyway, `adoptSelection`). `selectionRev` counts its changes, so a view that draws it
   * compares a number, not every id.
   */
  private sel: Selection = emptySelection();
  selectionRev = 0;
  get selection(): Selection {
    return this.sel;
  }
  hoverPoint: Vec3 | null = null;
  /** The hover point is on the terrain (nearer than the level plane). */
  hoverOnTerrain = false;
  hoverCell: [number, number, number] | null = null;
  /**
   * Build up (shared editor/buildUp.ts): with the Walls tool, or the Place tool with a Room, over an empty cell whose
   * storey below is a piece that can take one: that piece and the storey a click adds over it.
   */
  buildUpHover: { below: TilePlacement; up: TilePlacement } | null = null;
  looking: { x: number; y: number; moved: boolean; travel: number; button: number } | null = null;
  keys = new Set<string>();
  /** Fit ground to this: how far the ground is eased back into the ground about (m; the inspector's and the Paths pane's Blend). */
  groundBlend = GROUND_FIT_BLEND;

  /** The map's own issues as last worked out (MapChecks: a moment after each edit, in a worker). */
  issuesNow: ValidationIssue[] = [];

  /** The map's own issues, up to date with the document (worked out on the spot if an edit has not been checked yet). */
  get issues(): ValidationIssue[] {
    this.checks.settle();
    return this.issuesNow;
  }

  set issues(v: ValidationIssue[]) {
    this.issuesNow = v;
  }

  private renderedRevision = -1;
  private renderedLevel = -1;
  private renderedShowAll = false;
  private renderedFlags = -1;
  private toastTimer?: number;
  active = false;
  /** Boxes currently shown (respecting floor isolation), for surface picking. */
  visibleBoxes: WorldBox[] = [];
  hoverFace: BoxHit | null = null;

  constructor(readonly host: EditorHost) {
    this.hear = new HearSound(host.hear);
    this.input = new EditorInput(this);
    this.hover = new Hover(this);
    this.placing = new Placing(this);
    this.edits = new SelectionEdits(this);
    this.paint = new PaintTools(this);
    this.build = new BuildTool(this);
    this.copyScope = new CopyScope(this);
    this.terrain = new TerrainTools(this);
    this.pieces = new SetPieceTools(this);
    this.propGroups = new PropGroupTools(this);
    this.wallHangs = new WallHangs(this);
    this.dress = new DressTool(this);
    this.breakWalls = new BreakWallTool(this);
    this.styles = new StyleTools(this);
    this.palettes = new PaletteBuilder(this);
    this.inspector = new Inspector(this);
    this.entityPane = new EntityInspector(this);
    this.mapProps = new MapProperties(this);
    this.topBar = new TopBar(this);
    this.checks = new MapChecks(this);
    this.saving = new MapSaving(this);
    this.outliner = new OutlinerPanel(this, $('ed-outliner'));
    this.dock = new RightDock(this);
    this.minimap = new MinimapPanel(this, { zoom: () => this.dock.minimapZoom(), setZoom: (z) => this.dock.setMinimapZoom(z) });
    this.tileView = new TileViewPanel(this, {
      snapCm: () => this.dock.tileSnapCm(),
      setSnapCm: (cm) => this.dock.setTileSnapCm(cm),
      frame: () => this.dock.tileFrame(),
      setFrame: (f) => this.dock.setTileFrame(f),
      changed: (open) => this.dock.tileViewChanged(open),
    });
    this.mapSettings = new MapSettingsView(this);
    this.rail = new LeftRail(this);
    this.toolBar = new ToolBar(this);
    this.viewMenu = new ViewMenu(this);
    this.fileMenu = new FileMenu(this);
    this.pins = new ProblemPins(this);
    this.fights = new FightsOverlay(this);
    this.statusBar = new StatusBar(this);
    this.dock.mount();
    this.rail.mount();
    this.mapSettings.mount();
    this.viewMenu.mount();
    this.fileMenu.mount();
    this.statusBar.mount();
    this.view = new EditorView(host.engine);
    this.view.bayAt = (x, z) => bayNameAt(this.doc, x, z);
    this.view.pieceBays = (id) => this.pieces.pieceBays(id);
    this.view.outlinerHidden = (id) => this.outliner.hidden.size > 0 && (this.outliner.hidden.has(id) || this.outliner.hidden.has(this.expansion.partOf.get(id) ?? ''));
    this.thumbs = new ModelThumbnails(host.engine);
    this.paths = new PathTool({
      doc: () => this.doc,
      run: (label, cmd) => this.run(label, cmd),
      toast: (t, bad) => this.toast(t, bad),
      scene: this.view.scene,
      ground: () => this.view.ground,
      screen: (p) => this.view.projectInView(p),
      pointer: () => this.pointerAt,
      free: () => FREE_PATH_KEYS.some((k) => this.keys.has(k)),
      adding: () => ADD_POINT_KEYS.some((k) => this.keys.has(k)),
      blend: () => this.groundBlend,
      setBlend: (v) => (this.groundBlend = v),
    });
    this.routes = new RouteTool({ doc: () => this.doc, run: (label, cmd) => this.run(label, cmd), toast: (t, bad) => this.toast(t, bad), scene: this.view.scene });
    this.playArea = new PlayAreaTool({
      doc: () => this.viewDoc,
      scene: this.view.scene,
      ground: () => this.view.ground,
      boxes: () => this.visibleBoxes,
      floorY: () => this.level * this.doc.classicStructure.levelHeight,
      plan: () => this.plan.on,
      screen: (p) => this.view.projectInView(p),
      pointer: () => this.pointerAt,
      free: () => FREE_PATH_KEYS.some((k) => this.keys.has(k)),
      toast: (t, bad) => this.toast(t, bad),
      use: (on) => this.setTool({ kind: on ? 'playarea' : 'select' }),
      run: (label, cmd) => this.run(label, cmd),
    });
    this.measure = new MeasureTool({ scene: this.view.scene, project: (p) => this.view.projectInView(p), overlay: $('editor'), world: () => ({ boxes: this.placing.surfaceBoxes(), ground: this.shownGround }) });
    this.mapTest = new MapTestPanel({ doc: () => this.doc, played: () => {
        const r = loadMap(this.doc);
        return r.ok ? r.map : this.doc;
      }, errors: (again) => this.errorsFor(again)?.length ?? null, issuesChanged: () => this.checks.renderIssues(), toast: (t, bad) => this.toast(t, bad), root: $('editor'), overlay: { scene: this.view.scene, project: (p) => this.view.projectInView(p), overlay: $('editor') } });
    this.env = new EnvTools({
      doc: () => this.doc,
      run: (label, cmd) => this.run(label, cmd),
      ground: () => this.shownGround,
      floorY: () => this.level * this.doc.classicStructure.levelHeight,
      scene: () => this.view.scene,
      budgets: () => this.budgets.counts,
      radius: () => this.terrain.brushRadius,
      setRadius: (r) => this.terrain.setBrushRadius(r),
      toast: (t, bad) => this.toast(t, bad),
      useBrush: () => this.setTool({ kind: 'envbrush' }),
      group: (c, id, title, opts) => this.palette.group(c, id, title, opts),
      heading: (g, t) => this.palette.heading(g, t),
      propCard: (g, def, tags, picture) => this.palettes.propButton(g, def, tags, picture),
      register: (el, key, name, tags) => this.palette.register(el, { key, name, tags }),
    });
    this.notes = new NoteTool({
      doc: () => this.doc,
      run: (label, cmd) => this.run(label, cmd),
      toast: (t, bad) => this.toast(t, bad),
      project: (p) => this.view.projectInView(p),
      pointAt: (x, y) => {
        this.hover.updatePointer(x, y);
        return this.hoverPoint;
      },
      focus: (p) => (this.plan.on ? this.plan.centre(p.x, p.z) : this.view.focus(p)),
      tool: () => this.tool.kind === 'note',
      pickTool: () => this.setTool({ kind: 'note' }),
      shown: (y) => this.showAll || y < (this.level + 1) * this.doc.classicStructure.levelHeight - 0.01,
      overlay: $('editor'),
    });
    this.hints = new BotHintTool({
      doc: () => this.doc,
      run: (label, cmd) => this.run(label, cmd),
      toast: (t, bad) => this.toast(t, bad),
      project: (p) => this.view.projectInView(p),
      pointAt: (x, y) => {
        this.hover.updatePointer(x, y);
        return this.placing.hintPointAtHover();
      },
      focus: (p) => (this.plan.on ? this.plan.centre(p.x, p.z) : this.view.focus(p)),
      tool: () => (this.tool.kind === 'bothint' ? this.tool.hint : null),
      pickTool: (hint) => this.setTool({ kind: 'bothint', hint }),
      shown: (y) => this.showAll || y < (this.level + 1) * this.doc.classicStructure.levelHeight - 0.01,
      lookYaw: () => this.view.yaw,
      viewRect: () => {
        // Between the palette, the top bar and the right panel (each counts only while it is shown).
        const box = (id: string) => {
          const r = document.getElementById(id)?.getBoundingClientRect();
          return r && r.width > 0 && r.height > 0 ? r : null;
        };
        const pal = box('ed-palette');
        const top = box('ed-top');
        const right = box('ed-right');
        return { left: pal?.right ?? 0, top: top?.bottom ?? 0, right: right?.left ?? innerWidth, bottom: innerHeight };
      },
      teams: () => mapTeams(this.doc),
      picked: () => {
        if (this.hints.selected() && this.selCount()) this.setSelection(emptySelection(), true, true);
        this.inspector.renderInspector();
      },
      wantComputed: () => this.checks.validate(),
      overlay: $('editor'),
    });
    this.ring = new RotateRing(
      {
        // (No ring while one part of a building is picked: it is hidden then, and a press there is an Alt-click again.)
        center: () => (this.selCount() && !this.partPick && !this.boxParts.length ? this.selectionCenter() : null),
        radius: () => this.ringRadius(),
        step: (fine) => ringStep(this.doc, this.selection, fine),
        project: (p) => this.view.projectInView(p),
        onPlane: (y) => (this.pointerAt ? this.view.pickPlane(this.pointerAt.x, this.pointerAt.y, y) : null),
        preview: (turn) => this.previewTurn(turn),
        commit: (turn) => this.transform(`Turn ${turnLabel(turn)}`, { turn }),
        draw: (r) => this.view.setRing(r ? this.selectionCenter() : null, r),
      },
      $('editor'),
    );
    this.plan = new PlanView({
      view: this.view,
      doc: () => this.viewDoc,
      level: () => this.level,
      ground: () => this.shownGround,
      boxes: () => this.visibleBoxes,
      selected: () => new Set([...this.selection.tiles, ...this.selection.entities, ...this.selPieces()]),
      selectionRev: () => this.selectionRev,
      showAll: () => this.showAll,
      setShowAll: (on) => this.setShowAll(on, true),
      toast: (t, bad) => this.toast(t, bad),
      changed: (on) => {
        this.playArea.refresh();
        this.viewMenu.planChanged(on);
        // (MapMaker 2b, the 2a leftover) The pointer's tag and the status bar's bay from where the pointer is in the
        // new view, not the last one's, before the mouse moves.
        if (this.pointerAt) {
          this.view.camera.getViewMatrix(true);
          this.view.camera.getProjectionMatrix(true);
          this.hover.updatePointer(this.pointerAt.x, this.pointerAt.y);
        }
        this.hover.updateHover();
      },
    });
    this.propOpts = new PropPlaceOptions(testMode()?.seed ?? Math.floor(Math.random() * 2 ** 31), () => this.hover.updateHover());
    // The top bar steps through its compact layouts until it fits, whenever its width or contents change.
    const top = $('ed-top');
    new ResizeObserver(() => fitTopBar(top)).observe(top);
    new MutationObserver(() => fitTopBar(top)).observe($('ed-title-name'), { childList: true, characterData: true, subtree: true });
    void document.fonts?.ready.then(() => fitTopBar(top));
    this.history = new EditHistory(starterMap(STARTER_TERRAIN));
    // The live budget bar: counters kept from each edit (budgetCounters.ts), drawn when the document changes.
    this.budgets = new BudgetTracker(this.history.doc, this.setPieceLib);
    this.history.onChange = (c) => (c.reset ? this.budgets.reset(c.reset) : this.budgets.apply(c.command, c.doc));
    this.budgetBar = new BudgetBar($('ed-bottom'), (id, row) => {
      const ids = budgetCulprits(this.doc, id);
      if (!ids.length) return this.toast(`Nothing to select for ${row.label.toLowerCase()}${this.doc.setPieces?.length ? ' (set pieces count as their parts: select the set pieces themselves)' : ''}`, true);
      this.setTool({ kind: 'select' });
      this.setSelection({ tiles: [], entities: ids });
      this.toast(`Selected ${ids.length} counted as ${row.label.toLowerCase()} (${row.what})`);
    }, $('ed-target'));
    this.designer = new StructureDesigner(this);
    this.tour = new EditorTour(this);
    this.keyOverlay.onTour = () => this.tour.start();
    this.logic = new LogicPanel({
      doc: () => this.doc,
      commit: (label, after) => this.run(label, { kind: 'setLogic', before: this.doc.logic, after }),
      commitFactions: (label, after) => this.run(label, { kind: 'setFactions', before: this.doc.factions, after }),
      focusEntity: (id) => this.focusEntity(id),
      openChanged: () => this.topBar.syncWorkspaceTabs(),
      blocked: () => this.designer.on,
      refuse: (message) => this.toast(message, true),
    });
    this.palettes.buildPalette();
    this.topBar.bindUi();
    this.input.bindInput();
    this.view.focus({ x: 0, y: 0, z: 0 });
    $('ed-reset-view').addEventListener('click', () => this.resetView());
    // Closing the tab mid-edit: keep the pending draft.
    window.addEventListener('pagehide', () => this.saving.autosaveTimer !== undefined && this.saving.flushDraft());
    // The last session ended in the middle of a navigation check (a crash): open safely, checks off (navCheckGuard.ts).
    this.checks.startGuard();
  }

  /**
   * Entering MapMaker from the menu: a blank starter map, like New. Unsaved
   * work from before stays in Open… as a draft rather than being restored.
   */
  startFresh(): void {
    if (this.saving.autosaveTimer !== undefined) this.saving.flushDraft();
    this.saving.replaceDocument(starterMap(STARTER_TERRAIN));
    const drafts = listDrafts().length;
    this.toast(drafts ? `New blank map · ${drafts} unsaved draft${drafts > 1 ? 's' : ''} in Open…` : 'New blank map · Open… loads a saved map or template');
    this.tour.maybeStart();
  }

  /**
   * Entering MapMaker after a reload of the tab while it was open (editorResume.ts): the map being made, its unsaved
   * changes included; a blank starter when there is nothing to come back to.
   */
  async resume(r: EditorResume): Promise<void> {
    if (!(await this.saving.resume(r).catch(() => false))) this.startFresh();
  }

  get doc(): MapDocument {
    return this.history.doc;
  }

  // ---------------------------------------------------------------- set pieces: the document as drawn

  /** The document's set pieces expanded into their parts (pure, cached per document version: map/setPieces.ts). */
  get expansion(): SetPieceExpansion {
    return expandSetPieces(this.doc, this.setPieceLib);
  }

  /** The document as MapMaker draws, picks and checks it: its set pieces expanded (the document keeps the placements). */
  get viewDoc(): MapDocument {
    return this.expansion.map;
  }

  /** The map's collision boxes as played (set pieces expanded), worked out once per document version. */
  private boxesFor: { doc: MapDocument; boxes: WorldBox[] } | null = null;

  mapBoxes(): WorldBox[] {
    const doc = this.viewDoc;
    if (this.boxesFor?.doc !== doc) this.boxesFor = { doc, boxes: buildMapGeometry(doc) };
    return this.boxesFor.boxes;
  }

  /** The map's boxes as drawn (collision and trim), for the theme warning's counts. */
  drawnBoxes(): WorldBox[] {
    return [...this.mapBoxes(), ...buildMapDecor(this.viewDoc)];
  }

  /** What changing the Structure theme to `to` would do: the warning's counts (painting Phase 2; shared editor/paintLayers.ts). */
  themeImpact(to: string): ThemeChangeImpact {
    return themeChangeImpact(this.doc, this.setPieceLib, to, this.drawnBoxes());
  }

  /**
   * The ground as MapMaker shows it and the pointer meets it: the document's own ground (which MapMaker changes only
   * by sculpting) with the paths laid in and kept under every floor (EditorView.setMap, as loading plays it), or a
   * brush stroke's while one is dragged.
   */
  get shownGround(): TerrainData | null {
    return this.terrain.stroke?.shown ?? this.view.ground;
  }

  /** `terrain` as it would be shown: kept under the map's floors, with the paths laid in first unless `laid` is false (a brush's live preview). */
  groundShownFor(terrain: TerrainData, laid = true): TerrainData {
    // (v61) Structures' pads and cuts worked in, as the expansion does for the document's own ground.
    const shaped = this.doc.setPieces?.some((p) => p.ground === 'fit' || p.ground === 'cut') ? withStructureGround(terrain, this.doc.setPieces, piecesFor(this.doc, this.setPieceLib)).terrain : terrain;
    const doc = { ...this.viewDoc, terrain: shaped };
    return terrainUnderFloors(laid ? withPathsLaid(doc, mapGroundBores(doc).cuts) : doc, this.mapBoxes())!;
  }

  get placeLib(): SetPieceLibrary {
    if (!this.pieces.myPieces.size) return this.setPieceLib;
    if (this.pieces.placeLibCache?.rev !== this.pieces.myPiecesRev) this.pieces.placeLibCache = { rev: this.pieces.myPiecesRev, lib: { pieces: new Map([...this.setPieceLib.pieces, ...this.pieces.myPieces]), packs: this.setPieceLib.packs } };
    return this.pieces.placeLibCache.lib;
  }

  /** A set piece's definition: shipped, the map's own, or the player's. */
  pieceDef(id: string): SetPieceDefinition | undefined {
    const one = this.oneDoc;
    return piecesFor(one, this.setPieceLib).get(id) ?? piecesFor(this.doc, this.setPieceLib).get(id) ?? this.pieces.myPieces.get(id);
  }

  /** (LONG-BUILDING) The map with each building in sections in one piece, as the Build tool has it (shared editor/parting.ts asOne). */
  get oneDoc(): MapDocument {
    return asOne(this.doc, this.placeLib);
  }

  /** A placement as MapMaker speaks of it: of a building in sections, the whole building's, whichever section `id` is. */
  placementOf(id: string): SetPiecePlacement | undefined {
    const one = this.oneDoc;
    const whole = this.doc.setPieces === one.setPieces ? id : buildingId(this.doc, id, this.placeLib);
    return one.setPieces?.find((p) => p.id === whole);
  }

  /** The placements of the building a placement is of, as the map has them: its sections, or itself. */
  sectionsOf(id: string): string[] {
    return sectionsWith(this.doc, id, this.placeLib);
  }

  /** The map cells of the set piece a placement is of: every section's of a building in sections. */
  cellsOf(id: string): readonly (readonly [number, number, number])[] {
    const held = this.expansion.footprints;
    const ids = this.sectionsOf(id);
    return ids.length === 1 ? (held.get(id) ?? []) : ids.flatMap((s) => [...(held.get(s) ?? [])]);
  }

  /** The set pieces selected, as the map has them: every section of a building in sections. */
  selPieces(): string[] {
    return this.selection.setPieces ?? [];
  }

  /** The set pieces selected, a building in sections once (its first section). */
  selWhole(): string[] {
    const ids = this.selPieces();
    return ids.length < 2 ? [...ids] : [...new Set(ids.map((id) => buildingId(this.doc, id, this.placeLib)))];
  }

  /** (MapMaker 2b) Only buildings of parts are selected: they adapt by themselves (supports, ceilings, storeys drawn on). */
  selPartsOnly(): boolean {
    const ids = this.selPieces();
    if (!ids.length || this.selection.tiles.length || this.selection.entities.length) return false;
    return ids.every((id) => {
      const p = this.placementOf(id);
      return !!(p && this.pieceDef(p.piece)?.building);
    });
  }

  /** Everything selected: tiles, entities and set pieces. */
  selCount(): number {
    return this.selection.tiles.length + this.selection.entities.length + this.selWhole().length;
  }

  show(): void {
    this.active = true;
    this.mapHeld = true;
    unparkEditor();
    $('editor').hidden = false;
    this.refresh(true);
    // A key may be another one since (Options, or the account's own): what names one is written again (the inspector was, just now).
    this.palette?.renewNotes();
    this.sayTool();
    // Working without the maps library (no IndexedDB here, or it would not open): said once.
    this.saving.sayIfNoLibrary();
    // A navigation check stopped (or held) while a Test ran.
    this.checks.resume();
    // The owner (signed in, and listed on the hub) edits our maps as they are and publishes them.
    void isOwner().then((owner) => this.setOwner(owner));
  }

  /** Show or hide the owner's tools: Publish, and Terrain → Real places (height grid files, trace image). */
  setOwner(owner: boolean): void {
    this.owner = owner;
    const publish = document.getElementById('ed-publish');
    if (publish) publish.hidden = !owner;
    for (const el of document.querySelectorAll<HTMLElement>('.ed-owner-only')) el.hidden = !owner;
    if (!owner) this.terrain.setTrace(null);
  }

  /** Signed in as an owner of the game (ownerPublish.ts): official maps open as they are, and Publish shows. */
  owner = false;

  /** `park`: a Test starts, and the page leaves the document until MapMaker shows again (editorDom.ts parkEditor). */
  hide(park = false): void {
    this.active = false;
    this.keys.clear();
    this.input.drag = null;
    this.looking = null;
    this.hear.stop();
    $('editor').hidden = true;
    if (park) parkEditor($('editor'));
  }

  /** A map has been shown since the last `leave`: there is something to let go. */
  private mapHeld = false;

  /**
   * MapMaker left for the menu. Coming back begins on a blank map or another one (main.ts openEditorNow), so the map goes
   * now: its meshes and models, its Undo steps, its navmesh, and a navigation check still running. Kept, a big map stayed
   * in memory behind every later match. Unsaved work is kept as a draft first, as `startFresh` keeps it.
   */
  leave(): void {
    this.hide();
    if (!this.mapHeld) return;
    this.mapHeld = false;
    this.checks.leave();
    if (this.saving.autosaveTimer !== undefined) this.saving.flushDraft();
    // (Nothing at all, not the starter map: that draws grass, and `dropLoaded` wants every copy of a model gone.)
    this.saving.replaceDocument(starterMap(null, undefined, 'empty'));
    this.view.dropLoaded();
  }

  // ---------------------------------------------------------------- frame

  frame(dt: number): void {
    if (!this.active) return;
    const typing = isTyping();
    // The fly camera's held keys come from the key table (keymap.ts), as the `?` overlay lists them.
    if (!typing && !FLY_PAUSE_KEYS.some((c) => this.keys.has(c))) {
      const k = (c: string) => (this.keys.has(c) ? 1 : 0);
      const speed = FLY_SPEED * (this.keys.has(FLY_KEYS.fast) ? 3 : 1) * dt;
      const f = k(FLY_KEYS.forward) - k(FLY_KEYS.back);
      const r = k(FLY_KEYS.right) - k(FLY_KEYS.left);
      const u = k(FLY_KEYS.up) - k(FLY_KEYS.down);
      if (this.plan.on) (f || r) && this.plan.move(r * speed, f * speed);
      else if (f || r || u) this.view.fly(f * speed, r * speed, u * speed);
    }
    if (this.terrain.stroke) this.terrain.strokeStep(dt);
    if (this.terrain.shapeDrag) this.terrain.shapeStep();
    this.refresh(false);
    this.measure.frame();
    this.mapTest.frame();
    this.notes.frame();
    this.hints.frame();
    this.structOutlines.frame();
    this.copyScope.frame();
    this.designer.frame();
    this.plan.update();
    this.minimap.frame();
    this.tileView.frame();
    this.statusBar.memoryTick();
    this.pins.frame();
    this.fights.frame();
    // Every frame while something moves or changes; at rest a few a second (renderGate.ts).
    this.view.renderIfNeeded(this.structOutlines.animating || this.view.levelMarks.gliding || !!this.terrain.stroke || !!this.terrain.shapeDrag || !!this.input.drag || !!this.looking || this.keys.size > 0, [this.history.revision, this.selectionRev, this.level, this.showAll ? 1 : 0, this.outliner.flagsRev]);
  }

  /** Bring meshes and panels up to date with the document and view settings. */
  refresh(force: boolean): void {
    const rev = this.history.revision;
    const docChanged = force || rev !== this.renderedRevision;
    // The outliner's hide and lock are per map: read the map's before drawing it.
    if (docChanged) this.outliner.update();
    const viewChanged = this.level !== this.renderedLevel || this.showAll !== this.renderedShowAll || this.outliner.flagsRev !== this.renderedFlags;
    if (docChanged || viewChanged) {
      // Set pieces drawn as their parts (the document keeps the placements); what the outliner hides left out.
      this.view.deckLevels = deckPartLevels(this.doc);
      this.visibleBoxes = this.view.setMap(this.outliner.shown(this.viewDoc), this.level, this.showAll, this.mapBoxes());
      // Designing a floor (1d): the stairs arriving and leaving this level, the level below's walls traced on it.
      this.view.guides.update(this.doc, this.level, this.visibleBoxes, this.placeLib);
      this.renderedLevel = this.level;
      this.renderedShowAll = this.showAll;
      this.renderedFlags = this.outliner.flagsRev;
      // (After an edit it follows below, once the selection is put right: a walk over all the map's things.)
      if (!docChanged) this.updateSelectionVisuals(undefined, false, true);
      this.topBar.updateCounts();
      this.renderLevels();
      this.statusBar.update();
    }
    if (docChanged) {
      this.renderedRevision = rev;
      // What the edit removed leaves the selection (the rest stays selected); the panels below are redrawn anyway.
      if (this.adoptSelection(pruneSelection(this.doc, this.selection))) this.outliner.draw(true);
      this.pieces.renderMyPieces();
      this.propGroups.render();
      this.updateSelectionVisuals(undefined, false, true);
      this.topBar.syncToolbar();
      this.checks.validate();
      this.budgetBar.update(this.budgets.counts);
      // (Not again if setSelection just built it for this very map and selection.)
      if (force) this.inspector.renderInspector();
      else this.inspector.refreshInspector();
      this.mapSettings.refresh();
      this.statusBar.update();
      this.topBar.updateTopBar();
      this.hover.updateHover();
      this.logic.render();
      this.terrain.syncTerrainUi();
      this.paths.refresh();
      this.routes.refresh();
      this.playArea.refresh();
      this.paths.renderPane($('ed-paths'));
      this.env.refresh();
      this.env.updateStatus();
      // (The designer's scratch map is never kept as a draft: its Save writes the map, kept on Back to map.)
      if (!force && !this.designer.on) this.saving.scheduleAutosave();
      this.keepInPlace();
    }
  }

  // ---------------------------------------------------------------- editing

  /**
   * Move or turn the selection through the shared transform command (shared editor/transform.ts): the drag, the nudges,
   * the rotate ring, the quick facings and the inspector's position and facing fields, so each gives the same result.
   */
  transform(label: string, t: Transform): boolean {
    return this.run(label, transformCommand(this.doc, this.selection, t, coreCatalog, this.placeLib));
  }

  run(label: string, cmd: EditCommand | { error: string }): boolean {
    if ('error' in cmd) {
      this.toast(refusalWords(label, cmd.error), true);
      return false;
    }
    try {
      // The document keeps its own ground: MapMaker draws it kept under the floors (EditorView.setMap), as loading
      // plays it, so a floor an edit moves or deletes gives the ground under it back.
      // Groups stay tidy: members an edit removes leave their group in the same undo step (groups.ts).
      // Snap copies follow the terrain (and their own moves and turns): re-seated in the same undo step (shared editor/structures.ts).
      // In the Structure Designer everything built is one structure: a part drawn apart joins it (structureDesign.ts).
      // Auto-paint follows sculpting: ground an edit moved is repainted by the terrain's rules in the same undo step.
      const c = withStructuresReseated(this.doc, this.terrain.autoPaint ? commandWithTerrainRules(cmd) : cmd, this.placeLib);
      const before = this.doc;
      this.history.execute(label, withGroupsTidied(this.doc, this.designer.on ? withDesignJoined(this.doc, c, this.placeLib) : c));
      // (A part picked with Alt-click names the building as it was: let go after any edit.)
      this.setPartPick(null);
      // (After what the tool itself says of its edit.)
      const into = c === cmd ? null : pushedIntoWords(before, this.doc, this.placeLib);
      if (into) queueMicrotask(() => this.toast(into, true));
      return true;
    } catch (e) {
      this.toast(refusalWords(label, (e as Error).message), true);
      return false;
    }
  }

  /** One step back, and its label; a picked part and an answer given for that very change (copyScope.ts) go with it. */
  undoStep(): string | undefined {
    this.setPartPick(null);
    const label = this.history.undo();
    this.copyScope.undone();
    return label;
  }

  undo(): void {
    if (this.tool.kind === 'playarea') return this.toast(this.playArea.step(true));
    const label = this.undoStep();
    this.toast(label ? [`Undo: ${label}`, this.history.saysBeside].filter(Boolean).join(' · ') : 'Nothing to undo');
  }

  redo(): void {
    if (this.tool.kind === 'playarea') return this.toast(this.playArea.step(false));
    this.setPartPick(null);
    const label = this.history.redo();
    this.toast(label ? [`Redo: ${label}`, this.history.saysBeside].filter(Boolean).join(' · ') : 'Nothing to redo');
  }

  setTool(tool: Tool): void {
    // A tile only a locked Style Pack has (net/unlocks.ts): its card says how to earn the pack.
    if (tool.kind === 'tile') {
      const lock = lockedTiles().get(tool.tile);
      if (lock) return this.toast(`Locked: ${lock}`);
    }
    // (The ground brushes draw as you drag: said before the stroke, not after it. withDesignJoined refuses the rest.)
    if (tool.kind === 'terrain' && this.designer.on) return this.toast("Can't shape or paint the ground here: a structure has none of its own. ◀ Back to map first", true);
    this.tool = tool;
    if (tool.kind === 'setpiece') {
      // A piece that can't be mirrored is placed unmirrored (M says why).
      const def = this.pieceDef(tool.piece);
      if (this.pieceMirror && def && setPieceMirrorRefusal(def)) this.pieceMirror = false;
    }
    this.pieces.renderPieceInfo();
    this.propGroups.render();
    if (PLACING.has(tool.kind)) this.lastPlace = tool;
    if (tool.kind === 'edge') this.paint.edgeStyle = tool.style;
    // (Ground: the sculpt brushes and shapes are on Shape, the pane `terrain`; Ground paint and the grass brush on Cover.)
    const pane: Partial<Record<Tool['kind'], string>> = { paint: 'paint', terrain: !this.terrain.shape && (this.terrain.terrainBrush === 'paint' || this.terrain.terrainBrush === 'foliage') ? 'cover' : 'terrain', envbrush: 'cover', build: 'parts' };
    if (tool.kind === 'build') this.lastBuild = tool;
    if (tool.kind !== 'build') this.build.drag = null;
    this.paths.setActive(tool.kind === 'path');
    this.routes.setActive(tool.kind === 'route');
    this.playArea.setActive(tool.kind === 'playarea');
    this.measure.setActive(tool.kind === 'measure');
    this.dress.setActive(tool.kind === 'dressroom');
    this.breakWalls.setActive(tool.kind === 'breakwalls');
    this.hints.setActive(tool.kind === 'bothint');
    if (tool.kind === 'bothint') this.lastHint = tool.hint;
    // The pane holding the tool's card (props sit in Props, Nature or Vehicles; scenario pieces in several tabs).
    const card = document.querySelector<HTMLElement>(`#ed-palette .ed-pane [data-tool="${CSS.escape(toolKey(tool))}"]`);
    const at = card?.closest<HTMLElement>('.ed-pane')?.dataset.pane ?? pane[tool.kind];
    if (at) this.showPane(at);
    if (tool.kind !== 'terrain') {
      this.terrain.terrainHover = null;
      this.view.setBrushRing(null, 0, 0, 0);
    }
    if (tool.kind !== 'paint' && tool.kind !== 'edge') this.hoverFace = null;
    if (tool.kind !== 'edge') this.paint.hoverEdge = null;
    for (const b of document.querySelectorAll<HTMLElement>('[data-tool]')) {
      const t = b.dataset.tool;
      b.classList.toggle(
        'active',
        (tool.kind === 'tile' && t === toolKey(tool)) ||
          (tool.kind === 'setpiece' && t === `setpiece:${tool.piece}`) ||
          (tool.kind === 'pickup' && t === `pickup:${tool.item}`) ||
          (tool.kind === 'scenario' && t === `scenario:${tool.key}`) ||
          (tool.kind === 'edge' && t === `edge:${tool.style}`) ||
          (tool.kind === 'prop' && t === `prop:${tool.model}`) ||
          (tool.kind === 'propgroup' && t === toolKey(tool)) ||
          (tool.kind === 'mount' && t === `mount:${tool.model}`) ||
          (tool.kind === 'terrain' && t === `terrain:${this.terrain.shape ?? this.terrain.terrainBrush}`) ||
          (tool.kind === 'npc' && t === `npc:${tool.key}`) ||
          (tool.kind === 'bothint' && t === `bothint:${tool.hint}`) ||
          (tool.kind === 'style' && t === toolKey(tool)) ||
          (tool.kind === 'build' && (tool.part === 'opening' ? t === `buildopen:${tool.style}` : tool.part === 'stair' ? t === `buildstair:${tool.stair}` : tool.part === 'post' ? t === `buildpost:${tool.post ?? 'square'}` : tool.part === 'deck' ? t === `builddeck:${tool.deck ?? BUILD_DECK_DEFAULT}` : tool.part === 'seats' ? t === `buildseats:${tool.seats ?? 'full'}` : t === `build:${tool.part}`)) ||
          (t === 'place' && PLACING.has(tool.kind)) ||
          t === tool.kind,
      );
    }
    this.palette?.syncActive();
    $('ed-tb-place-what').textContent = this.lastPlace ? this.toolName(this.lastPlace) : '';
    this.sayTool();
    this.toolBar.syncTool();
    this.styles.render();
    this.hover.updateHover();
  }

  /** The line on the tool in hand: its name, and what the mouse and the keys do. */
  private sayTool(): void {
    const tool = this.tool;
    const hints: Record<Tool['kind'], [string, string]> = {
      // One line per tool, in the same order: left-click · right-click (takes back what the tool does) · R · modifiers.
      select: ['Select', 'Click picks (a road or path opens in Paths) · right-click: menu · drag moves · Ctrl+drag (⌘ on a Mac) draws a selection box anywhere, over tiles and floors too · R turns (Shift+R a little), or drag the ring round it · Shift+click adds · Alt+click one piece of a build · Del deletes'],
      erase: ['Erase', 'Click or drag deletes what is outlined in red (a whole moving build; Alt: one piece) · Ctrl+Z brings it back'],
      tile: ['Place', 'Click places the green piece · right-click removes a tile · R turns it 90° · PgUp/PgDn level'],
      setpiece: ['Place', 'Click places the set piece where it shows green (red says why not) · right-click removes a set piece · R turns it 90° · M mirrors it · PgUp/PgDn level'],
      spawn: ['Place', 'Click places a player spawn · right-click removes a spawn · R turns it 45° (Shift+R 15°)'],
      pickup: ['Place', 'Click places the pickup · right-click removes a pickup'],
      scenario: ['Place', 'Click places it (doors, walls and lasers snap to doorways) · right-click removes an object · R turns it 90° (Shift+R 15°) · L opens Logic'],
      npc: ['Place', 'Click drops the NPCs here · right-click removes them · R turns them 90° (Shift+R 15°) · soldiers, faction and orders in the inspector'],
      paint: ['Paint', "Click or drag paints tiles, blocks, bars and set pieces by hand, over their style (never the ground: Shift+B is Ground paint) · on a set piece: across the piece, or this part only · right-click (Shift+drag) resets to the style or theme · Alt+click or I picks a material up"],
      style: ['Change style', "Click a building or set piece: it takes the style in hand (its walls, openings and roof stay; a linked copy asks: all copies, or only this one) · Alt+click or I picks a style up · the cards in Dress → Styles · its paint stays on top (Clear its paint too)"],
      edge: ['Walls', 'Click or drag along wall and floor edges to build them this way · right-click (Shift+drag) resets them · O cycles the style'],
      prop: ['Place', 'Click places the prop on what is under the pointer: a tabletop, a roof, the ground (Ctrl: no snap) · right-click removes a prop · R turns it 15° (Shift+R 5°) · Randomise in Dress → Props'],
      propgroup: ['Place', 'Click puts the group down, its back to the wall you point at (Ctrl: no wall, no snap) · R turns it 90° (Shift+R 15°) · right-click removes a group · on the map it is ordinary things in a group'],
      mount: ['Place', `Click places it · right-click removes a vehicle · R turns it 15° (Shift+R 5°) · players get in and out with ${keyFor('use')}`],
      terrain: ['Terrain', `Hold to sculpt or paint · Shift: the opposite (lower / raise) · [ ] brush size · T cycles brushes · Alt-click takes ${this.terrain.terrainBrush === 'foliage' ? 'the plants under the pointer' : 'the height under the pointer into "Flatten to"'}`],
      envbrush: ['Environment brush', 'Click or drag paints the mix (one stroke, one undo step) · right-click or Shift+drag erases · [ ] brush size · settings in Ground → Cover'],
      path: ['Paths', 'Click adds a point after the selected one (two clicks start a path) · click the first point with the last selected to join the ends · right-click or Del removes one · drag a point to move it · Shift+click a path inserts one · click another path to edit it · an end by another path joins it (Alt: no snap)'],
      route: ['Route', 'Click adds a point after the selected one · right-click or Del removes one · drag a point to move it · Shift+click a stretch inserts one · Esc when done'],
      playarea: ['Playable area', 'Drag a point, or press a side to put one in · right-click or Del takes one out · snaps to corners, edges and the half metre (Alt: no snap) · a trial: not saved with the map yet · Esc when done'],
      note: ['Note pins', 'Click the map to pin a note for its makers (shown in MapMaker only, never in play) · click a pin to edit or delete it · drag a pin to move it · Map properties lists every note'],
      bothint: ['Bot hints', "Click the map to mark a spot for bots (a jump link: its start, then its landing) · it faces the way you look · click a pin to edit it in the inspector · drag a pin to move it · R turns the selected one · Del deletes · What bots know shows bots' own spots"],
      build: ['Build', 'Room and Floor: drag a rectangle of bays · Wall: drag along bay edges · Opening: click a wall (near a bay corner: on the corner) · Stair: click a bay, R turns it · Shift+click or right-click takes it out · PgUp/PgDn storey'],
      dressroom: ['Dress a room', 'Click a room, or drag a rectangle on any floor · its card in Properties furnishes it (Dress room, Re-roll, Clear) · right-click clears a room · Esc lets it go'],
      breakwalls: ['Breakable walls', 'Click or tap a wall: a blast opens it (orange), click again: solid · its windows and doorways count as the wall · right-click: solid again · Esc when done'],
      measure: ['Measure', "Click two points: distance, height and slope · a third click chains a path with its total · snaps to the grid, surfaces and objects' tops (Ctrl or Alt: no snap) · right-click takes a point back · Esc clears"],
    };
    // A zipline's ends go where you click (the Route tool's hands, two points only).
    if (tool.kind === 'route' && this.routes.label === 'zipline end') hints.route = ['Zipline ends', 'Click the ground or a platform to put the far end there (click the start first to move that) · drag either end · Esc when done'];
    // Ground paint is the Terrain tool's Paint brush (Shift+B).
    if (tool.kind === 'terrain' && this.terrain.shape) hints.terrain = this.terrain.shape === 'ramp' ? ['Ramp', 'Press at the foot, drag to the top: a straight grade as wide as the ring, banked into the ground · [ ] width · the status line says how long and steep, and whether it can be walked'] : ['Plateau', 'Drag corner to corner: a level pad on bay lines at a storey level, banked into the ground · a height typed in "Flatten to" is used instead'];
    else if (tool.kind === 'terrain' && this.terrain.terrainBrush === 'paint') hints.terrain = ['Ground paint', 'Click or drag paints the ground only: buildings stay as they are (Paint, B, in Dress, paints them) · [ ] brush size · the ground list in the Terrain tab · Alt-click takes the ground under the pointer'];
    const [name, hint] = hints[tool.kind];
    const what = PLACING.has(tool.kind) ? `: ${this.toolName(tool)}` : tool.kind === 'style' ? `: ${styleName(tool.style, this.doc, this.pieces.pickLib)}` : tool.kind === 'edge' ? `: ${EDGE_STYLE_LABELS[tool.style]}` : tool.kind === 'build' ? `: ${BUILD_PART_LABELS[tool.part]}${tool.part === 'opening' ? ` (${EDGE_STYLE_LABELS[tool.style]})` : tool.part === 'stair' ? ` (${tool.stair === 'roof' ? 'Roof access' : tool.stair === 'porch' ? 'Porch steps' : STAIR_KIND_LABELS[tool.stair].replace(/^An? /, '')})` : tool.part === 'post' ? ` (${POST_LOOK_LABELS[tool.post ?? 'square']})` : ''}` : '';
    const hintEl = $('ed-toolhint');
    hintEl.className = `tool-${tool.kind === 'erase' ? 'erase' : PLACING.has(tool.kind) ? 'place' : 'other'}`;
    // Three items at most on the line (MapMaker phase 0); the whole hint in its tooltip and the ? key list.
    const parts = hint.split(' · ');
    hintEl.innerHTML = `<b>${escapeHtml(name + what)}</b> ${escapeHtml(parts.slice(0, TOOL_HINT_ITEMS).join(' · '))}${parts.length > TOOL_HINT_ITEMS ? ' <span class="more" aria-hidden="true">…</span>' : ''}`;
    hintEl.title = parts.length > TOOL_HINT_ITEMS ? hint : '';
  }

  /**
   * Edit in place (docs/STRUCTURE_DESIGNER.md section 5): the Build tool on one structure copy, with the map round it;
   * a Room drawn against it joins it, and every change goes to all its linked copies (each one undo step). Null ends it.
   * Not on a mirrored copy: no Build tool works on one, so it says that and how to go on.
   */
  editInPlace(id: string | null): void {
    const p = id ? this.placementOf(id) : undefined;
    const def = p && this.pieceDef(p.piece);
    if (!id || !p || !def) {
      if (this.inPlace) this.toast('Done editing in place');
      this.inPlace = null;
      this.view.seeThrough = null;
      this.view.seeThroughKey = '';
      this.levelsShown = '';
      this.refresh(true);
      this.inspector.renderInspector();
      return;
    }
    if (p.mirror) return this.toast(`Can't edit in place: ${mirroredWords(this.doc, def.displayName)}`, true);
    this.inPlace = p.id;
    // The other copies and buildings drawn half see-through (section 5); the level strip is the structure's.
    const mine = this.sectionsOf(id).map((s) => `sp_${s}_`);
    this.view.seeThrough = (b) => !mine.some((s) => b.sourceId.startsWith(s));
    this.view.seeThroughKey = id;
    this.levelsShown = '';
    this.refresh(true);
    this.setSelection({ tiles: [], entities: [], setPieces: [id] });
    this.setLevel(Math.max(-16, Math.min(16, p.z)), true);
    this.buildTool();
    this.toast(this.inPlaceHint());
    this.inspector.renderInspector();
  }

  /**
   * The ground step's share of a load (docs/STRUCTURE_DESIGNER.md section 9; `pnpm perf:mapmaker`): `n` fresh copies
   * of the map's first Fit copy, 24 m apart, their pads worked into the ground as made; the median of three (ms). Null
   * without terrain or a Fit copy. Nothing is changed.
   */
  structureGroundMs(n = 30): number | null {
    const t = this.doc.terrain;
    const base = this.doc.setPieces?.find((p) => p.ground === 'fit');
    if (!t || !base) return null;
    const pieces = piecesFor(this.doc, this.setPieceLib);
    const times: number[] = [];
    for (let k = 0; k < 3; k++) {
      const ps = Array.from({ length: n }, (_, i) => ({ ...base, id: `perf_${k}_${i}`, x: base.x + (i % 6) * 3, y: base.y + Math.floor(i / 6) * 3 }));
      const t0 = performance.now();
      withStructureGround(t, ps, pieces);
      times.push(performance.now() - t0);
    }
    return Math.round(times.sort((a, b) => a - b)[1]! * 10) / 10;
  }

  /** Editing in place ends when its copy is gone from the map or was turned over (M, an undo): no Build tool works on it then. */
  private keepInPlace(): void {
    const p = this.inPlace ? this.placementOf(this.inPlace) : undefined;
    if (!this.inPlace || (p && !p.mirror)) return;
    this.editInPlace(null);
    if (p) this.toast(`Done editing in place: ${mirroredWords(this.doc, this.pieceDef(p.piece)?.displayName ?? p.piece)}`, true);
  }

  /** "Editing in place: Gatehouse · every change goes to all 3 linked copies · Done (Esc)" (one alone: "the only copy"), or '' when not. */
  inPlaceHint(): string {
    const p = this.inPlace ? this.placementOf(this.inPlace) : undefined;
    const def = p && this.pieceDef(p.piece);
    if (!p || !def) return '';
    const n = (this.oneDoc.setPieces ?? []).filter((q) => q.piece === p.piece).length;
    return `Editing in place: ${def.displayName} · ${n === 1 ? 'the only copy' : `every change goes to all ${n} linked copies`} · Done (Esc)`;
  }

  /** The Build tool's last part (Shift+O and the Parts tab start from it). */
  lastBuild: BuildToolState = { kind: 'build', part: 'room', style: 'door', stair: 'straight' };
  /** Shift+O: the Build tool, with the last part used. */
  buildTool(): void {
    this.setTool(this.lastBuild);
  }

  /** What a placing tool puts down, for the toolbar and hints. */
  toolName(tool: Tool): string {
    switch (tool.kind) {
      case 'tile':
        return coreCatalog.get(tool.tile)?.displayName ?? tool.tile;
      case 'setpiece':
        return this.pieceDef(tool.piece)?.displayName ?? tool.piece;
      case 'spawn':
        return 'Player Spawn';
      case 'pickup':
        return getItem(tool.item)?.displayName ?? 'Pickup';
      case 'scenario':
        return SCENARIO_PALETTE.find((x) => x.key === tool.key)?.label ?? 'Object';
      case 'prop':
        return getProp(tool.model)?.displayName ?? 'Prop';
      case 'propgroup':
        return this.propGroups.def(tool.id)?.displayName ?? 'Prop group';
      case 'mount':
        return MOUNT_DEFS[tool.model].displayName;
      case 'npc':
        return NPC_PALETTE.find((x) => x.key === tool.key)?.label ?? 'NPC';
      default:
        return '';
    }
  }

  /** Open a path (a road, trail, track or route) in the Paths tool: what a click on it with Select does. */
  editPath(id: string): void {
    const what = this.paths.describe(id);
    if (!what) return;
    this.setTool({ kind: 'path' });
    this.paths.edit(id);
    this.showPane('paths');
    this.toast(`${what.title} · drag a point to move it, click to add one at the end, Shift-click the path to add one in it · Esc: back to Select`);
  }

  /** Select: anything in a group brings its whole group (groups.ts), unless `single` (Alt-click: just that one). */
  setSelection(sel: Selection, single = false, keepHint = false): void {
    if (!keepHint) this.hints.deselect();
    // A part picked with Alt-click goes with any new selection (Alt-click picks it again after); so do parts a box picked.
    if (this.partPick || this.boxParts.length) {
      this.partPick = null;
      this.boxParts = [];
      this.build.update();
    }
    // Made whole wherever the pick came from (groups, moving builds; Alt: `single`); locked things (the outliner's
    // padlock, editor-only) can't be selected, and ids the map doesn't have (a stale pick) are left out.
    const changed = this.adoptSelection(pruneSelection(this.doc, wholeSelection(this.doc, sel, { single, blocked: this.outliner.locked })));
    this.copyScope.picked(this.selection);
    // Something selected: the dock shows it (Map settings step aside). A hidden or compact dock stays as it is.
    if (this.selCount()) this.mapSettings.close();
    this.updateSelectionVisuals();
    this.inspector.renderInspector();
    this.pieces.renderMyLooks();
    this.topBar.syncToolbar();
    this.outliner.draw(true);
    // Picked anywhere else (the view, a problem, the budget pill): the outliner scrolls its row into view.
    if (changed) this.outliner.reveal();
    this.statusBar.update();
  }

  /** Store a selection without redrawing (the caller redraws): true when it changed (its revision is bumped). */
  adoptSelection(sel: Selection): boolean {
    if (sel === this.sel || sameSelection(sel, this.sel)) return false;
    this.sel = sel;
    this.selectionRev++;
    return true;
  }

  /** `afterMap`: right after the view's setMap, which drew the map's things already (EditorView.setEntities). */
  updateSelectionVisuals(offset?: [number, number, number], bad = false, afterMap = false): void {
    // (Choosing breakable walls, the wall under the pointer and the orange marks are what one looks at: no glow, arrows or ring over them.)
    const choosing = this.tool.kind === 'breakwalls';
    this.view.setOutlines(this.doc, choosing ? [] : this.selection.tiles, offset, bad, choosing ? [] : this.selectedPieceOutlines());
    this.view.setEntities(this.viewDoc, this.level, this.showAll, new Set(this.selection.entities), afterMap);
    const parts = !!this.partPick || this.boxParts.length > 0;
    this.view.setGizmo(offset || parts || choosing ? null : this.selectionCenter());
    if (offset || parts || choosing) this.view.setRing(null, null);
    else this.ring.redraw();
  }

  /** The rotate ring's radius: clear of what is selected (its cells, the props' size), never under 2.2 m. */
  private ringRadius(): number {
    const c = this.selectionCenter();
    if (!c) return 2.2;
    const { cellSize } = this.doc.classicStructure;
    let r = 0;
    const reach = (x: number, z: number, half: number) => (r = Math.max(r, Math.hypot(x - c.x, z - c.z) + half));
    const tiles = new Set(this.selection.tiles);
    const ents = new Set(this.selection.entities);
    for (const t of this.doc.classicStructure.tiles) if (tiles.has(t.id)) reach(t.x * cellSize, t.y * cellSize, cellSize * 0.71);
    for (const e of this.doc.entities) {
      if (!ents.has(e.id)) continue;
      const size = e.kind === 'prop' ? (getProp(e.model)?.size ?? [1, 1, 1]).map((v) => v * e.scale) : 'size' in e && Array.isArray(e.size) ? e.size : [1, 1, 1];
      reach(e.position[0], e.position[2], Math.hypot(size[0]!, size[2]!) / 2);
    }
    for (const id of this.selWhole()) {
      const p = this.placementOf(id);
      const def = p && this.pieceDef(p.piece);
      if (p && def) for (const cell of setPieceFootprint(p, def)) reach(cell[0] * cellSize, cell[1] * cellSize, cellSize * 0.71);
    }
    return Math.max(2.2, r + 0.6);
  }

  /** The rotate ring's drag: the selection shown turned by `turn` (tiles and set pieces outlined where they'd land, red where they can't), or as it is. */
  private previewTurn(turn: number | null): void {
    if (turn === null) {
      this.view.setOutlines(this.doc, this.selection.tiles, undefined, false, this.selectedPieceOutlines());
      this.view.setEntities(this.viewDoc, this.level, this.showAll, new Set(this.selection.entities));
      return;
    }
    const cmd = turnByCommand(this.doc, this.selection, turn, coreCatalog, this.placeLib);
    if ('error' in cmd) {
      this.view.setOutlines(this.doc, this.selection.tiles, undefined, true, this.selectedPieceOutlines());
      return;
    }
    const after = applyCommand(this.doc, cmd);
    const whole = asOne(after, this.placeLib);
    const pieces = this.selWhole().flatMap((id) => {
      const p = (whole.setPieces ?? []).find((x) => x.id === id);
      const o = p && this.pieces.pieceOutline(p);
      return o ? [o] : [];
    });
    this.view.setOutlines(after, this.selection.tiles, undefined, false, pieces);
    const ents = cmd.kind === 'batch' ? cmd.commands.find((c) => c.kind === 'updateEntities') : cmd.kind === 'updateEntities' ? cmd : undefined;
    if (ents && this.selection.entities.length) this.view.setEntities(applyCommand(this.viewDoc, ents), this.level, this.showAll, new Set(this.selection.entities));
  }

  /** The selected set pieces' footprints and ports (a port facing a wall flagged). */
  selectedPieceOutlines(): PieceOutline[] {
    return this.selWhole().flatMap((id) => {
      const p = this.placementOf(id);
      const o = p && this.pieces.pieceOutline(p);
      return o ? [o] : [];
    });
  }

  setLevel(level: number, quiet = false): void {
    const next = Math.max(-16, Math.min(16, level));
    if (next === this.level) {
      if (!quiet && next !== level) this.toast(`${levelName(next)} is the build limit: levels go ${BUILD_LEVELS.max} up and ${-BUILD_LEVELS.min} down`);
      return;
    }
    const from = this.level;
    this.level = next;
    if (!quiet) this.toast(`Now editing ${levelName(next)} (${next * this.doc.classicStructure.levelHeight} m)`);
    // The level view (docs/STRUCTURE_DESIGNER.md section 17): the camera glides the storeys with it (the plan view
    // stands over the level's cut by itself).
    if (!quiet && !this.plan.on) this.view.levelMarks.glideBy(this.view.camera, (next - from) * this.doc.classicStructure.levelHeight);
    this.renderLevels();
    // The pointer now meets the new level's plane: the grid, the tint and the level's name follow.
    if (this.pointerAt) this.hover.updatePointer(this.pointerAt.x, this.pointerAt.y);
    else this.hover.updateHover();
  }

  /** Levels with something on them: tiles occupying them and entities standing on them. */
  private levelContents(): Map<number, number> {
    const counts = new Map<number, number>();
    const bump = (l: number) => counts.set(l, (counts.get(l) ?? 0) + 1);
    for (const t of this.doc.classicStructure.tiles) for (const l of new Set((placementCells(t) ?? [[0, 0, t.z]]).map((c) => c[2]))) bump(l);
    for (const e of this.doc.entities) if (!this.hover.onTerrain(e)) bump(this.hover.entityLevel(e));
    for (const p of this.oneDoc.setPieces ?? []) {
      const def = this.pieceDef(p.piece);
      for (const l of new Set(def ? setPieceFootprint(p, def).map((c) => c[2]) : [p.z])) bump(l);
    }
    return counts;
  }

  /** What the level strip last showed (renderLevels). */
  levelsShown = '';

  /** The level strip: every level in use plus the ones either side of the current one, top first. */
  private renderLevels(): void {
    const all = this.levelContents();
    // Editing a structure in place: the structure's levels only, named from its datum (its Ground wherever it stands).
    const copy = this.inPlace ? this.placementOf(this.inPlace) : undefined;
    const copyDef = copy && this.pieceDef(copy.piece);
    const own = copy && copyDef ? new Set(setPieceFootprint(copy, copyDef).map((c) => c[2])) : null;
    const counts = own ? new Map([...all].filter(([l]) => own.has(l))) : all;
    const levelName = (l: number) => baseLevelName(copy ? l - copy.z : l);
    const used = [...counts.keys(), this.level - 1, this.level, this.level + 1, copy ? copy.z : 0];
    const hi = Math.min(16, Math.max(...used));
    const lo = Math.max(-16, Math.min(...used));
    // Made again only when what it shows changed (fix 6 of docs/PERF_MAPMAKER_TRACE_2026-11-15.md: every edit made
    // the strip again, 4.2 ms of the owner's 46 ms edit; most edits change no level's count).
    const shows = `${this.inPlace ?? ''}:${hi}:${lo}:${this.level}:${this.doc.classicStructure.levelHeight}:${[...counts].sort((a, b) => a[0] - b[0]).join(';')}`;
    if (perfOn('editlight') && shows === this.levelsShown) return;
    this.levelsShown = shows;
    const list = $('ed-level-list');
    list.replaceChildren();
    for (let l = hi; l >= lo; l--) {
      const b = document.createElement('button');
      b.className = `lv-btn${l === this.level ? ' on' : ''}${counts.has(l) ? ' used' : ''}`;
      b.dataset.level = String(l);
      b.title = `${levelName(l)}: ${l * this.doc.classicStructure.levelHeight} m · ${plural(counts.get(l) ?? 0, 'thing')} on it`;
      b.innerHTML = `<span>${escapeHtml(levelName(l))}</span><small>${counts.get(l) ?? ''}</small>`;
      b.addEventListener('click', () => this.setLevel(l));
      list.append(b);
    }
    $('ed-level').textContent = levelName(this.level);
    $<HTMLButtonElement>('ed-level-up').disabled = this.level >= 16;
    $<HTMLButtonElement>('ed-level-down').disabled = this.level <= -16;
  }

  /** Home: the starting overview of the level being edited. */
  resetView(): void {
    if (this.plan.on) return this.plan.fit();
    this.view.resetView({ x: 0, y: this.level * this.doc.classicStructure.levelHeight, z: 0 });
    this.toast('View reset (Home)');
  }

  /**
   * Tile View (UI spec Phase 4a; owner answers 1 and 8): the selected tile, set piece or group (else an area round the
   * things selected) from above, in the dock. Enter, a double-click on a selection, or the minimap's button.
   */
  openTileView(ref: FocusRef | null = focusRefFor(this.doc, this.selection)): boolean {
    if (!ref) {
      this.toast('Tile View: select a tile, a set piece, a group or a thing first (then Enter)');
      return false;
    }
    if (!this.tileView.open(ref)) {
      this.toast("Tile View: there's nothing there to show", true);
      return false;
    }
    return true;
  }

  focusSelection(): void {
    const target = this.selectionCenter();
    if (target && this.plan.on) this.plan.centre(target.x, target.z);
    else if (target) this.view.focus(target);
  }

  private selectionCenter(): Vec3 | null {
    const { cellSize, levelHeight } = this.doc.classicStructure;
    const pts: Vec3[] = [];
    for (const t of this.doc.classicStructure.tiles) if (this.selection.tiles.includes(t.id)) pts.push({ x: t.x * cellSize, y: t.z * levelHeight, z: t.y * cellSize });
    for (const e of this.doc.entities) if (this.selection.entities.includes(e.id)) pts.push({ x: e.position[0], y: e.position[1], z: e.position[2] });
    // A set piece: the middle of its footprint, on its lowest level.
    for (const id of this.selWhole()) {
      const p = this.placementOf(id);
      const def = p && this.pieceDef(p.piece);
      if (!p || !def) continue;
      const cells = setPieceFootprint(p, def);
      const n = cells.length;
      pts.push({ x: (cells.reduce((s, c) => s + c[0], 0) / n) * cellSize, y: Math.min(...cells.map((c) => c[2])) * levelHeight, z: (cells.reduce((s, c) => s + c[1], 0) / n) * cellSize });
    }
    if (!pts.length) return null;
    const n = pts.length;
    return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n, z: pts.reduce((s, p) => s + p.z, 0) / n };
  }

  private focusEntity(id: string): void {
    this.checks.focusIssue({ severity: 'suggestion', code: 'focus', message: '', targetId: id });
  }

  /** The `?` overlay: every key in the table, grouped (keyOverlay.ts). */
  readonly keyOverlay = new KeyOverlay($('editor'));

  /** Pick the last placed piece up again, or point at the palette. */
  placeTool(): void {
    if (this.lastPlace) return this.setTool(this.lastPlace);
    this.showPane('tiles');
    this.toast('Pick a piece, prop, item or NPC from the palette on the left to place it');
  }

  /** Show all levels (the level list's button, H). `quiet`: a tool's own switch (the plan view, a card shot), not the user's: no toast, not remembered. */
  setShowAll(on: boolean, quiet = false): void {
    this.showAll = on;
    $('ed-showall').setAttribute('aria-pressed', String(on));
    if (!quiet) rememberShowAll(on);
    if (!quiet) this.toast(on ? 'Showing every level (the others ghosted)' : `Showing ${levelName(this.level)} and below (the levels above cut away to faint outlines)`);
  }

  /**
   * Play from here (MapMaker overhaul Phase 3 item 1; Shift+F5, the top bar's ▶ Here): a test match with you standing
   * on the nearest walkable ground below the camera, facing where it looks (shared editor/playFromHere.ts). Refused,
   * with the reason, where there's nowhere to stand. Back in MapMaker the view, selection and undo are as they were.
   */
  playFromHere(): void {
    const p = this.view.camera.position;
    // The plan view's camera is high above: start from its cut, on the level shown.
    const c = this.plan.on ? { x: p.x, y: this.plan.cutY, z: p.z } : p;
    const doc = this.viewDoc;
    const boxes = [...this.mapBoxes(), ...blockBoxes(doc), ...blockBoxes(doc, true), ...propBoxes(doc), ...propBoxes(doc, true)];
    // The plan view looks straight down: you start looking ahead.
    const pitch = this.plan.on ? 0 : this.view.pitch;
    const spot = playFromHereSpot({ camera: { x: c.x, y: c.y, z: c.z }, yaw: this.view.yaw, pitch, boxes, ground: this.shownGround, bounds: this.doc.bounds });
    if (!spot.ok) return this.toast(`Can't play from here: ${spot.reason}`, true);
    this.test({ pos: spot.position, yaw: spot.yaw, pitch: spot.pitch });
  }

  /**
   * The map's errors, for what a map with errors can't do: Test, a bot test run, Play with friends. Null: the only ones
   * are the navigation check's of the map before the last edit; it is checked now, and `again` is called with the answer.
   */
  errorsFor(again: () => void): ValidationIssue[] | null {
    const errors = this.checks.allIssues().filter((i) => i.severity === 'error');
    if (!this.checks.askAgain(errors, again)) return errors;
    this.toast('Checking your last edit first…');
    return null;
  }

  test(startAt?: TestRequest['startAt']): void {
    const errors = this.errorsFor(() => this.test(startAt));
    if (!errors) return;
    if (errors.length) {
      this.toast(`Fix ${errors.length} error${errors.length > 1 ? 's' : ''} before testing: ${this.checks.say(errors[0]!)}`, true);
      return;
    }
    const difficulty = $<HTMLSelectElement>('ed-skill').value as TestRequest['difficulty'];
    // Team maps fill every team to its size; otherwise the bots chosen in the top bar. Or the size set for this test alone.
    const size = this.topBar.testSize();
    const rules = this.topBar.sizeCustom ? testRules(this.doc, size) : undefined;
    this.topBar.sizeUsed();
    // As played: paths laid into the ground, terrain under the floors (what loadMap gives every match). Not loadMap
    // itself: the checks validated the map after the edit (a map with errors isn't tested) and the match validates it
    // again as it loads; and without its release block, whose check hashes the whole map (twice once edited): a Test
    // plays the map as it is. (St. Jasper's: 0.6 s of the Test's start, now 0.2.)
    const { release: _release, ...metadata } = this.doc.metadata;
    let played: MapDocument = this.doc;
    try {
      played = mapAsPlayed({ ...this.doc, metadata });
    } catch {
      // (The match says what is wrong with it.)
    }
    this.tour.note({ kind: 'test' });
    const nav = perfOn('navhandoff') ? this.checks.prebuilt : null;
    // The navigation check stops while the Test builds its own navmesh and loads (back in MapMaker it runs again).
    this.checks.pause();
    // The level the check's worker drew of this very map: the match takes it (levelDrawing.ts).
    handLevel(this.checks.level?.doc === this.doc ? this.checks.level : null);
    this.host.startTest({ map: played, botFill: size.players, difficulty, ...(rules ? { rules } : {}), ...(startAt ? { startAt } : {}), nav });
  }

  /**
   * A calm notice at the top that stays until answered (no flash, no red): its words, and a button that does `act`
   * and closes it. One at a time; × closes it without acting.
   */
  notice(message: string, label: string, act: () => void): void {
    const el = $('ed-notice');
    $('ed-notice-text').textContent = message;
    const b = $<HTMLButtonElement>('ed-notice-act');
    b.textContent = label;
    b.onclick = () => {
      this.hideNotice();
      act();
    };
    $('ed-notice-close').onclick = () => this.hideNotice();
    el.hidden = false;
  }

  hideNotice(): void {
    $('ed-notice').hidden = true;
  }

  toast(message: string, error = false): void {
    const el = $('ed-toast');
    el.textContent = message;
    el.classList.toggle('err', error);
    el.classList.add('on');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove('on'), toastMs(message, error));
  }

  // ---------------------------------------------------------------- the test surface
  // `window.__editor` (main.ts) is what the e2e flows and tools/content/build-palette-atlas.mjs drive and read; these
  // reach the parts that moved into their own modules.

  /** The unsaved drafts' map ids, newest first (IndexedDB since MapMaker phase 0: the e2e flows read them here). */
  draftIds(): string[] {
    return listDrafts().map((d) => d.id);
  }

  /** A draft's stored text (its map document's JSON), or null. */
  draftText(id: string): Promise<string | null> {
    return openDraftText(id);
  }

  get stroke(): TerrainTools['stroke'] {
    return this.terrain.stroke;
  }

  setBrushRadius(r: number): void {
    this.terrain.setBrushRadius(r);
  }

  thumbFor(key: string, size?: number): Promise<string> | null {
    return this.palettes.thumbFor(key, size);
  }

  setEdge(target: EdgeTarget, style: EdgeStyle, glass: GlassKind | null): void {
    this.paint.setEdge(target, style, glass);
  }

  pick(): Hit | null {
    return this.hover.pick();
  }

  tileGhost(tile: string, cell: [number, number, number]): PlacementCheck {
    return this.hover.tileGhost(tile, cell);
  }

  get tileGhostAt(): Hover['tileGhostAt'] {
    return this.hover.tileGhostAt;
  }

  allIssues(): ValidationIssue[] {
    return this.checks.allIssues();
  }
}
