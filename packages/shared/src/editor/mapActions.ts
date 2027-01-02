/**
 * MapMaker's actions without the browser (QUEUE "MapMaker's actions without the browser"; MapMaker phase 1 step 3,
 * docs/MAPMAKER_BUILD_TOOL.md section 10). An agent's step list (`docs/map-briefs/<map>/steps-*.json`) used to be
 * replayed by a script clicking the real MapMaker in a browser (tools/maps/replay-steps.mjs): slow, brittle on ids and
 * hit by MapMaker's memory on St. Jasper's. Here the same steps run in Node on the map document, through the very
 * commands MapMaker's buttons run (the transform command for X / Y / Z and Face, the set piece inspector's option and
 * part ticks, the palette's placement, the Terrain tool's brush, the Build tool's parts), so the map that comes out is
 * the one a person clicking would make: only MapMaker's own pieces, nothing a player couldn't build
 * (CLAUDE.md, "Maps"). `tools/maps/apply-steps.ts` runs a step list from the command line.
 *
 * A step finds what it acts on by what and where (`find`), so a list replays on any base: a set piece by its piece and
 * anchor cell (`{ piece, at: [x, y, z] }` or `{ piece, x, y, z }`), a thing by its model or kind nearest a point
 * (`{ model | kind, near: [x, z], r }`, within r m, default 1), a path by its style passing nearest a point
 * (`{ path: "brick", near: [x, z], r }`, within r m of its line, default 3; "any" for any style); `findAll` a list of
 * those. Ids still work (`id`, `ids`).
 */
import { asOne, buildingId, sectionsWith } from './parting.ts';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { buildMapGeometry, blockBoxes, propBoxes } from '../map/geometry.ts';
import { mapGroundBores } from '../map/groundBore.ts';
import { stampMapRelease } from '../map/identity.ts';
import { setBreakWallsCommand } from './breakWallEdit.ts';
import { withPathsLaid } from '../map/paths.ts';
import type { AmbienceChoice, IndoorAmbienceChoice } from '../map/ambience.ts';
import { BOT_HINT_SPECS, mapBotHints } from '../map/botHints.ts';
import { BOT_HINT_KINDS, LIGHT_AREAS, LIGHT_FIXTURES, type BotHintKind, type Liquid, type MapDocument, type MapEntity, type Rotation, type SetPiecePlacement, type SurfaceStyle } from '../map/schema.ts';
import type { TerrainBrush, TerrainData } from '../map/terrain.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { expandSetPieces, piecesFor, setPiecePartId, withMapLooks, type SetPieceLibrary } from '../map/setPieces.ts';
import { bedsOn, terrainUnderFloors } from '../map/settle.ts';
import { applyBrush, brushCarry, brushStepStrength, FOLIAGE_LEVELS, groundIndex, isGroundMaterial, MAX_GROUNDS, TERRAIN_BRUSHES, terrainGroundTheme, terrainHeightAt } from '../map/terrain.ts';
import { applyTerrainRules, commandWithTerrainRules, MAX_TERRAIN_RULES, starterTerrainRules, terrainRuleProblem, type TerrainRule } from '../map/terrainRules.ts';
import { newLake } from '../map/lakes.ts';
import { riverLine, riverUphill } from '../map/rivers.ts';
import { resolveBackdrop } from '../map/backdrop.ts';
import { formatTime, timeOfDayApplies } from '../map/timeOfDay.ts';
import { racePath } from '../map/racePath.ts';
import { pathGeometry, trackPointAt } from '../map/track.ts';
import { PATH_STYLES, SetPieceRoleValues, type MapPath } from '../map/schema.ts';
import { serializeMap } from '../map/validate.ts';
import { getEnvSpecies } from '../content/environment.ts';
import { getKitFamily } from '../content/kitProps.ts';
import { LEGACY_PACK_PROPS } from '../content/legacyPacks.generated.ts';
import { getProp } from '../content/props.ts';
import { mapTeams } from '../sim/npc.ts';
import { addBotHintCommand, deleteBotHintsCommand } from './botHints.ts';
import { ceilingCommand, doorCommand, dressBuildingCommand, edgeOn, eraseCommand, openingCommand, postCommand, renameBuildingCommand, roomCommand, setPostsCommand, setRoofCommand, stairCommand, structureCopies, wallAt, wallCommand, DOORWAY_EDGES, type BayRect, type BuildingDress, type EraseTarget, type MapEdge } from './buildTool.ts';
import { BUILDING_EDGE_STYLES, DOOR_STYLES, SET_PIECE_MATERIAL_ROLES, STAIR_KINDS, DoorParts, type BuildingData, type BuildingEdgeStyle, type BuildingStair, type DoorStyle, type PostLook } from '../map/schema.ts';
import { deriveBuilding, derivationOf } from './building.ts';
import { doorMake, oneSize } from '../map/doorMakes.ts';
import { fitDoor } from './doorFit.ts';
import { pieceAsItStands } from './buildingJoins.ts';
import { openerLogicCommand } from './wallCard.ts';
import { applyCommand, isEmptyCommand, refusalWords, type EditCommand } from './commands.ts';
import { anyRoomAt, clearDressingCommand, dressBuiltRoomCommand, drawnRoom } from './dressRooms.ts';
import { DRESS_DENSITIES, ROOM_TYPES, type DressDensity, type RoomType } from '../map/dressing.ts';
import { groupCommand, groupName, groupThings, ungroupCommand, withGroupsTidied } from './groups.ts';
import { isPropGroup, placePropGroupCommand, propGroupFrame } from './propGroups.ts';
import { groundCommand, makeUniqueCommand, seatCommand, standsAtAnyHeight, withStructuresReseated, type StructureGround, type StructureSeat } from './structures.ts';
import { newId as newEntityId } from './ids.ts';
import { deleteCommand, newScenarioEntities, paintCommand, placeTileCommand, SCENARIO_PALETTE, setThemeCommand, type PaintScope, type ScenarioPaletteKey, type Selection } from './operations.ts';
import { entityRow } from './entityRows.ts';
import { finishName, swapFinishCommand } from './finishSwap.ts';
import { setGroundThemeCommand, surfaceLayer } from './paintLayers.ts';
import { changeRefusal, emptyPaint, materialRefusal, paintLabel, structurePaintCommand, structurePaintTarget, targetName, type PieceScope, type StructureTarget } from './paintTargets.ts';
import { NEW_PATHS, newPath, PATH_GRAB_M, type PathKind, pathEndJoin, pathStretchAt, pathWithLength, setPathsCommand, withoutPathPoint, withPathPoint, withPathPointAdded } from './pathEdit.ts';
import { setDayCycleCommand, setTimeOfDayCommand } from './skyWeather.ts';
import { placePresetCommand } from './presets.ts';
import { holding, isAddress } from './ownChanges.ts';
import { dressCopyCommand, onlyThisCopy } from './ownCopy.ts';
import { OPENING_REPEATS, repeatOpeningCommand, repeatThingsCommand, type OpeningRepeat, type RepeatCount, type RepeatedThings } from './repeat.ts';
import { placeSetPieceCommand, deleteSetPieceCommand, placementWithOption, placementWithPart, updateSetPieceCommand } from './setPieceEdit.ts';
import { propDrop, surfaceHit } from './surfaceSnap.ts';
import { standDrop, standSays } from './wallStand.ts';
import { isLegacyTile } from './tileVariants.ts';
import { transformCommand, type Transform } from './transform.ts';
import { coreMaterials, groundThemes, SURFACE_SLOT_LABELS, type SurfaceSlot } from '../map/materials.ts';
import { plateauCommand, rampCommand, rampVehicleVerdict, type PlateauInfo, type PlateauSpec, type RampInfo, type RampSpec } from './groundFit.ts';
import { TRIM_KINDS, type TrimLook } from './buildingTrim.ts';
import { DAMP_SHADES, dampLook, updateLookCommand, withLookTrim, type DampShade } from './lookTrim.ts';
import { lookIdFor, saveLookCommand } from './myLooks.ts';
import { WALL_SIDES, WALL_SIDES_LABELS, markWallsCommand, type WallSides } from './setPieceAuthor.ts';

/** How a step names a set piece or a thing in the map being edited. */
export type StepFind =
  | { piece: string; at?: readonly [number, number, number?]; x?: number; y?: number; z?: number }
  | { model?: string; kind?: string; near: readonly [number, number]; r?: number }
  | { path: string; near: readonly [number, number]; r?: number };

/** One step of a list (docs/map-briefs/<map>/steps-*.json); `what`, `why`, `group`, `search` and `$comment` are notes. */
export type MapStep = { op: string; id?: string; ids?: string[]; find?: StepFind; findAll?: StepFind[]; skip?: boolean } & Record<string, unknown>;

export interface StepLog {
  op: string;
  /** What the step did ("placed setpiece_… at 7, 0, 0"), or why it did nothing. */
  note: string;
  ok: boolean;
}

/** How a Terrain brush is held (MapActions.brush): the Terrain tab's settings as they would be set. */
export interface BrushHold {
  /** Brush size (m; 2 to 40, MapMaker's slider). Absent: 8. */
  radius?: number;
  /** How long the brush is held (ms). Absent: 700. Ground paint and plants lay their cells on the first frame. */
  holdMs?: number;
  /** Strength (1 = 100%). Absent: 1. */
  strength?: number;
  /** Falloff (1 = soft, MapMaker's own; 0 = hard: full strength out to the edge). Absent: 1. */
  falloff?: number;
  /** Flatten: the height typed in "Flatten to" (m). Absent: the height of the ground where the stroke starts. */
  y?: number;
  /** Ground paint: the ground (a ground material's id), or null: back to the base. */
  ground?: string | null;
  /** Plants: the cover, 0 bare to 4 overgrown (FOLIAGE_LEVELS). Absent: 3. */
  level?: number;
  /** Roughen: the seed of its bumps (MapMaker draws one for each stroke). Absent: 1. */
  seed?: number;
}

const QUARTER = Math.PI / 2;
const r2 = (v: number) => Math.round(v * 100) / 100 + 0;
/** How far off a bot hint's typed height may be from the floor, thing or ground it means (m; `hint`). */
const HINT_CLICK_M = 0.3;
const snapTo = (v: number, step: number) => Math.round(v / step) * step;

/**
 * The map being made, headless: the document and the editor state a step list leans on (the level being edited, the
 * tool's turn as R left it, the prop tool's facing). Every action runs one command, as one click or one field would,
 * and refuses with the same reason MapMaker's toast gives.
 */
export class MapActions {
  doc: MapDocument;
  /** The level being edited (the level strip): where set pieces and tiles land, which levels the pointer sees. */
  level = 0;
  /** R's quarter turns for the next tile or set piece (MapMaker's `rotation`). */
  rotation: Rotation = 0;
  /** The prop tool's facing (radians; R turns it). */
  propYaw = 0;
  /** The palette's snap for props (Snap: normal, 0.25 m; MapMaker's top-bar Snap). */
  propSnap = 0.25;
  /** Frames a second MapMaker steps a held brush at (a stroke's strength per frame follows the frame's length). */
  brushFps = Number(globalThis.process?.env?.BRUSH_FPS ?? 30);
  /** Auto-paint follows sculpting (the Terrain tab's tick): an edit that moves the ground repaints it by the terrain's rules. */
  autoPaint = true;
  /** Labels of the steps run, as MapMaker's undo history would list them. */
  readonly history: string[] = [];
  readonly catalog: TileCatalog;
  readonly library: SetPieceLibrary;

  constructor(doc: MapDocument, opts: { library?: SetPieceLibrary; catalog?: TileCatalog } = {}) {
    this.doc = doc;
    this.library = opts.library ?? builtInSetPieces();
    this.catalog = opts.catalog ?? coreCatalog;
  }

  // ---------------------------------------------------------------- running commands

  /** Run a command as MapMaker's `run` does (groups tidied in the same step); throws with MapMaker's wording when refused. */
  run(label: string, r: EditCommand | { error: string } | { command: EditCommand }): void {
    const cmd = 'command' in r ? r.command : r;
    if ('error' in cmd) throw new Error(refusalWords(label, cmd.error));
    if (isEmptyCommand(cmd)) return;
    // Auto-paint follows sculpting: the ground an edit moved is repainted by the terrain's rules in the same undo step.
    const painted = this.autoPaint ? commandWithTerrainRules(cmd) : cmd;
    this.doc = applyCommand(this.doc, withGroupsTidied(this.doc, withStructuresReseated(this.doc, painted, this.library)));
    this.history.push(label);
  }

  /** Like run, but a refusal is returned, not thrown (a field typed with the value it already has: "no move"). */
  try(label: string, cmd: EditCommand | { error: string }): string | null {
    if ('error' in cmd) return cmd.error;
    this.run(label, cmd);
    return null;
  }

  // ---------------------------------------------------------------- finding things

  /** The id a `find` names in the map as it stands, or null. */
  find(f: StepFind): string | null {
    if ('piece' in f) {
      const at = f.at ?? [f.x ?? 0, f.y ?? 0, f.z ?? 0];
      return (this.doc.setPieces ?? []).find((p) => p.piece === f.piece && p.x === at[0] && p.y === at[1] && (p.z ?? 0) === (at[2] ?? 0))?.id ?? null;
    }
    let best: string | null = null;
    if ('path' in f) {
      let nearest = Infinity;
      for (const p of this.doc.paths ?? []) {
        if (f.path !== 'any' && p.style !== f.path) continue;
        const at = pathGeometry(p).nearest(f.near[0], f.near[1], f.r ?? 3);
        if (!at || at.dist >= nearest) continue;
        nearest = at.dist;
        best = p.id;
      }
      return best;
    }
    let bd = f.r ?? 1;
    for (const e of this.doc.entities) {
      if (f.model && (!('model' in e) || e.model !== f.model)) continue;
      if (f.kind && e.kind !== f.kind) continue;
      const d = Math.hypot(e.position[0] - f.near[0], e.position[2] - f.near[1]);
      if (d <= bd) {
        bd = d;
        best = e.id;
      }
    }
    return best;
  }

  private findOrThrow(f: StepFind): string {
    const id = this.find(f);
    if (!id) throw new Error(`nothing matches ${JSON.stringify(f)}`);
    return id;
  }

  /** The library MapMaker places from: the shipped pieces and the map's own. */
  get placeLib(): SetPieceLibrary {
    return { ...this.library, pieces: piecesFor(this.doc, this.library) };
  }

  /** (LONG-BUILDING) The map with each building in sections in one piece, as the inspector has it, and its pieces. */
  private get one(): MapDocument {
    return asOne(this.doc, this.library);
  }
  private get onePieces(): SetPieceLibrary['pieces'] {
    return piecesFor(this.one, this.library);
  }

  // ---------------------------------------------------------------- the editor's view of the map (where a click lands)

  /** The map as MapMaker draws and picks it: its set pieces expanded. */
  viewDoc(): MapDocument {
    return expandSetPieces(this.doc, this.library, this.catalog).map;
  }

  /** The ground as shown (paths laid in, kept under every floor): what the pointer meets (EditorApp.groundShownFor). */
  shownGround(view = this.viewDoc()): TerrainData | null {
    if (!this.doc.terrain) return null;
    return terrainUnderFloors(withPathsLaid(view, mapGroundBores(view).cuts), buildMapGeometry(view, this.catalog), this.catalog);
  }

  /** What a prop lands on (SurfaceBoxes): the tiles on the levels shown (not barriers), blocks and solid props below the level above; `all`: Show all levels. */
  surfaceBoxes(view = this.viewDoc(), all = false) {
    const shown = all ? view : { ...view, classicStructure: { ...view.classicStructure, tiles: view.classicStructure.tiles.filter((t) => t.z <= this.level) } };
    const top = all ? Infinity : (this.level + 1) * view.classicStructure.levelHeight;
    const things = [...blockBoxes(view), ...blockBoxes(view, true), ...propBoxes(view), ...propBoxes(view, true)].filter((b) => b.min[1] < top);
    return [...buildMapGeometry(shown, this.catalog).filter((b) => b.kind !== 'barrier'), ...things];
  }

  /**
   * Where a prop of `model` lands when the palette's prop is clicked looking straight down on (x, z) (Placing.propSpot):
   * on whatever is there (a roof, a ledge, the ground), x and z snapped; on the level's plane over nothing.
   */
  propSpot(model: string, x: number, z: number, yaw = this.propYaw, scale = 1): [number, number, number] {
    const view = this.viewDoc();
    const ground = this.shownGround(view);
    const def = getProp(model);
    const step = this.propSnap;
    const snapXZ = (v: number) => snapTo(v, step);
    const drop = propDrop({ x, y: view.classicStructure.levelHeight * this.level + 400, z }, { x: 0, y: -1, z: 0 }, this.surfaceBoxes(view), ground, { model, yaw, scale, ...(def ? { size: def.size } : {}) }, snapXZ);
    if (drop) {
      const p = drop.position;
      if (drop.on === 'ground') p[1] = bedsOn(view, this.catalog)({ model, position: p, yaw, scale }) ?? p[1];
      return p;
    }
    return [snapXZ(x), this.level * this.doc.classicStructure.levelHeight, snapXZ(z)];
  }

  // ---------------------------------------------------------------- actions (the buttons' own)

  /** The inspector's X / Y / Level (a tile or set piece: cells) or X / Height / Z (a thing: metres), one field at a time; null leaves one. */
  setPosition(id: string, to: readonly (number | null | undefined)[], label = 'Move'): void {
    // (In the fields' order; the height of a pickup, a player start and the like last. Moved sideways it stands on what is
    // there, and a height given holds: 30 cm over a floor. A prop is bedded where it lands, whatever its height was.)
    const e = this.doc.entities.find((q) => q.id === id);
    for (const axis of e && e.kind !== 'prop' ? ([0, 2, 1] as const) : ([0, 1, 2] as const)) {
      const v = to[axis];
      if (v === null || v === undefined) continue;
      const why = this.try(label, transformCommand(this.doc, this.sel(id), { set: { id, axis, value: v } } as Transform, this.catalog, this.placeLib));
      if (why && why !== 'no move') throw new Error(refusalWords(label, why));
    }
  }

  /** The inspector's quick facing (or Facing field): `deg` degrees, the selection turning with it. */
  face(id: string, deg: number): void {
    const why = this.try(`Face ${deg}°`, transformCommand(this.doc, this.sel(id), { face: { id, deg } }, this.catalog, this.placeLib));
    if (why && !why.startsWith('already facing')) throw new Error(`Can't face ${deg}°: ${why}`);
  }

  private sel(id: string): Selection {
    if (this.doc.classicStructure.tiles.some((t) => t.id === id)) return { tiles: [id], entities: [] };
    if ((this.doc.setPieces ?? []).some((p) => p.id === id)) return { tiles: [], entities: [], setPieces: sectionsWith(this.doc, id) };
    return { tiles: [], entities: [id] };
  }

  /** Several things picked together: tiles, set pieces and things by their ids. Refuses an id the map hasn't got. */
  private selOf(ids: readonly string[], what: string): Selection {
    const pieces = new Set((this.doc.setPieces ?? []).map((p) => p.id));
    const tiles = new Set(this.doc.classicStructure.tiles.map((t) => t.id));
    const missing = ids.filter((id) => !pieces.has(id) && !tiles.has(id) && !this.doc.entities.some((e) => e.id === id));
    if (missing.length) throw new Error(`nothing to ${what}: ${missing.join(', ')}`);
    return { tiles: ids.filter((id) => tiles.has(id)), entities: ids.filter((id) => !pieces.has(id) && !tiles.has(id)), setPieces: [...new Set(ids.filter((id) => pieces.has(id)).flatMap((id) => sectionsWith(this.doc, id)))] };
  }

  /** The Set pieces tab's piece, clicked on cell (x, y) of the level being edited (turned by R, the tool's look). */
  placeSetPiece(piece: string, x: number, y: number, z = this.level, opts: { rotation?: Rotation; pack?: string; overrides?: SetPiecePlacement['overrides'] } = {}): string {
    const r = placeSetPieceCommand(this.doc, piece, x, y, z, opts.rotation ?? this.rotation, { library: this.placeLib, ...(opts.pack ? { pack: opts.pack } : {}), ...(opts.overrides ? { overrides: opts.overrides } : {}) });
    const name = this.placeLib.pieces.get(piece)?.displayName ?? piece;
    if ('error' in r) throw new Error(`Can't place ${name}: ${r.error}`);
    this.run(`Place ${name}`, r.command);
    return r.placement.id;
  }

  /** A set piece's option in its inspector (the first choice is the default, left unset). */
  setOption(id: string, name: string, value: string): void {
    const p = this.placement(id);
    const def = this.onePieces.get(p.piece);
    if (!def) throw new Error(`unknown set piece ${p.piece}`);
    const after = placementWithOption(p, def, name, value);
    if (after === p) return;
    this.run(`Set piece ${def.options?.find((o) => o.name === name)?.label.toLowerCase() ?? name}`, updateSetPieceCommand(this.doc, p, after, this.catalog, this.placeLib));
  }

  /**
   * A set piece's part ticked off (or on again) in its inspector's Parts list: this piece only. A linked building's is held
   * by its address (v80), so it stays that part; `part` counts the copy's parts with none of its own left out, so what
   * `hide` took out under a number `show` puts back under it.
   */
  showPart(id: string, part: number, shown: boolean): void {
    const p = this.placement(id);
    if (structureCopies(this.one, p.piece).length > 1) {
      const all = pieceAsItStands(this.one, this.onePieces, holding(p, { hide: (p.overrides?.hide ?? []).filter((n) => !isAddress(n)) }));
      const at = all && derivationOf(all)?.addresses[part];
      if (at) return this.run(shown ? 'Show set piece part' : 'Hide set piece part', dressCopyCommand(this.doc, id, { hide: [{ at, hidden: !shown }] }, this.placeLib));
    }
    this.run(shown ? 'Show set piece part' : 'Hide set piece part', updateSetPieceCommand(this.doc, p, placementWithPart(p, part, shown), this.catalog, this.placeLib));
  }

  /** A material role for this piece only (the inspector's Materials). */
  setRole(id: string, role: string, value: unknown): void {
    const p = this.placement(id);
    const roles = { ...(p.overrides?.roles ?? {}), [role]: value } as NonNullable<SetPiecePlacement['overrides']>['roles'];
    this.run('Set piece material', updateSetPieceCommand(this.doc, p, { ...p, overrides: { ...(p.overrides ?? {}), roles } }, this.catalog, this.placeLib));
  }

  /** The inspector's Breakable walls for these tiles and set pieces: every wall of them breakable, only their `sides`, or (`null`) solid again. */
  breakWalls(ids: readonly string[], value: { sides?: string[]; health?: number; shots?: boolean } | null): void {
    const tiles = ids.filter((id) => this.doc.classicStructure.tiles.some((t) => t.id === id));
    const pieces = ids.filter((id) => this.doc.setPieces?.some((p) => p.id === id));
    if (tiles.length + pieces.length < ids.length) throw new Error('breakable walls are for tiles and set pieces');
    this.run(value ? 'Make walls breakable' : 'Make walls solid', setBreakWallsCommand(this.doc, tiles, pieces, value));
  }

  // ---------------------------------------------------------------- Bot hints (Y)

  /** The Bot hints tool's click at a point: the floor, the thing or the ground it means (within HINT_CLICK_M of the height given). */
  private hintPoint(p: unknown, what: string): [number, number, number] {
    if (!Array.isArray(p) || p.length !== 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error(`\`${what}\` takes three numbers: x, height, z`);
    const [x, y, z] = p as [number, number, number];
    const view = this.viewDoc();
    const hit = surfaceHit({ x, y: y + HINT_CLICK_M, z }, { x: 0, y: -1, z: 0 }, this.surfaceBoxes(view, true), this.shownGround(view));
    if (!hit || hit.distance > 2 * HINT_CLICK_M) throw new Error(`nothing to stand on at ${r2(x)}, ${r2(y)}, ${r2(z)}`);
    return [r2(x), r2(hit.point.y), r2(z)];
  }

  /**
   * A bot hint placed as the Bot hints tool does (`at` [x, y, z], on a floor or the ground), with the facing (degrees),
   * the radius and the team its inspector takes; a jump link's landing in `to`. Returns its id. The map holds advice for
   * bots here and nothing else: no block, no prop.
   */
  placeHint(kind: BotHintKind, at: unknown, opts: { to?: unknown; facing?: number; radius?: number; team?: string | null } = {}): string {
    if (!BOT_HINT_KINDS.includes(kind)) throw new Error(`no bot hint "${String(kind)}" (${BOT_HINT_KINDS.join(', ')})`);
    const spec = BOT_HINT_SPECS[kind];
    if (kind !== 'jump' && opts.to !== undefined) throw new Error('`to` is a jump link\'s landing');
    if (opts.facing !== undefined && (!spec.facing || !Number.isFinite(opts.facing))) throw new Error(spec.facing ? '`facing` takes degrees' : `a ${spec.label.toLowerCase()} has no facing`);
    const teams = mapTeams(this.doc).map((t) => t.id);
    if (opts.team != null && !teams.includes(opts.team)) throw new Error(`no team "${String(opts.team)}" on this map (${teams.join(', ')})`);
    const point = this.hintPoint(at, 'at');
    const r = addBotHintCommand(this.doc, kind, point, {
      ...(kind === 'jump' ? { to: this.hintPoint(need(opts.to, 'to'), 'to') } : {}),
      ...(opts.facing !== undefined ? { yaw: (opts.facing * Math.PI) / 180 } : {}),
      ...(opts.radius !== undefined ? { radius: opts.radius } : {}),
      ...(opts.team ? { team: opts.team } : {}),
    });
    if ('error' in r) throw new Error(`Can't place a ${spec.label.toLowerCase()}: ${r.error}`);
    this.run(`Place ${spec.label.toLowerCase()}`, r.command);
    return r.hint.id;
  }

  /** The bot hint of a kind nearest a point, within a metre of it, deleted. */
  deleteHint(kind: BotHintKind, at: unknown): string {
    const p = this.hintPoint(at, 'at');
    let best: string | null = null;
    let near = 1;
    for (const h of mapBotHints(this.doc, kind)) {
      const d = Math.hypot(h.position[0] - p[0], h.position[1] - p[1], h.position[2] - p[2]);
      if (d < near) [best, near] = [h.id, d];
    }
    if (!best) throw new Error(`no bot hint "${String(kind)}" within 1 m of ${r2(p[0])}, ${r2(p[1])}, ${r2(p[2])}`);
    this.run('Delete bot hint', deleteBotHintsCommand(this.doc, [best]));
    return best;
  }

  // ---------------------------------------------------------------- Structure paint (B)

  /**
   * What a step names to paint: a set piece's part (its index, as the Parts list and Hide count them: the parts this
   * copy draws, `sp_<copy>_<n>`) and which surface of it, a tile's surface, or a free block. Refuses what the tool
   * refuses (glass, a prop, a part that isn't there).
   */
  paintTarget(id: string, opts: { part?: number; surface?: SurfaceSlot } = {}): StructureTarget {
    const surface = (): SurfaceSlot => {
      const s = need(opts.surface, 'surface');
      if (!(s in SURFACE_SLOT_LABELS)) throw new Error(`no surface ${s} (${Object.keys(SURFACE_SLOT_LABELS).join(', ')})`);
      return s;
    };
    const tile = this.doc.classicStructure.tiles.find((t) => t.id === id);
    if (tile) return { kind: 'tile', tile, slot: surface() };
    const e = this.doc.entities.find((x) => x.id === id);
    if (e) {
      if (e.kind !== 'block' || e.glass) throw new Error(`Can't paint ${id}: ${e.kind === 'block' ? 'glass stays glass' : e.kind === 'prop' ? 'a prop has its own model' : 'not paintable'}`);
      return { kind: 'block', block: e };
    }
    const placement = this.placement(id);
    const def = pieceAsItStands(this.doc, this.placeLib.pieces, placement);
    const index = need(opts.part, 'part');
    const part = def?.parts[index];
    if (!def || !part) throw new Error(`${placement.piece} has no part ${index}${def ? ` (0 to ${def.parts.length - 1})` : ''}`);
    const view = this.viewDoc();
    const own = setPiecePartId(placement.id, index);
    if (part.kind === 'tile') {
      const drawn = view.classicStructure.tiles.find((t) => t.id === own);
      if (drawn) return { kind: 'part', placement, def, index, slot: surface(), drawn };
    } else if (part.kind === 'block') {
      const drawn = view.entities.find((x) => x.id === own);
      if (drawn?.kind === 'block' && drawn.glass) throw new Error(`Can't paint part ${index}: glass stays glass`);
      if (drawn?.kind === 'block') return { kind: 'part', placement, def, index, slot: null, drawn };
    } else throw new Error(`Can't paint part ${index}: ${part.kind === 'prop' ? 'a prop has its own model' : 'it has no surface'}`);
    throw new Error(`part ${index} of ${def.displayName} isn't shown (hidden, or left out by an option)`);
  }

  /**
   * What Structure paint would paint on a click at the point `at` seen from `from`, every level shown: the first thing
   * on that line, the ground included. Refuses when that isn't at `at` (within half a metre): something stands in
   * front, or the map has changed since the list was made.
   */
  paintClick(from: readonly [number, number, number], at: readonly [number, number, number]): StructureTarget {
    const expansion = expandSetPieces(this.doc, this.library, this.catalog);
    const d = [at[0] - from[0], at[1] - from[1], at[2] - from[2]] as const;
    const far = Math.hypot(...d);
    if (!(far > 1e-6)) throw new Error('the click needs two points: `from` (the eye) and `at` (the surface)');
    const hit = surfaceHit({ x: from[0], y: from[1], z: from[2] }, { x: d[0] / far, y: d[1] / far, z: d[2] / far }, this.surfaceBoxes(expansion.map, true), this.shownGround(expansion.map));
    const t = structurePaintTarget(this.doc, expansion, this.library, hit?.box ? { box: hit.box, normal: hit.normal } : null);
    if (hit && Math.abs(hit.distance - far) > 0.5) {
      const what = t.kind === 'refused' ? t.message : this.paintName(t);
      throw new Error(`the click meets something ${r2(Math.abs(hit.distance - far))} m ${hit.distance < far ? 'before' : 'past'} that point (${what})`);
    }
    if (t.kind === 'refused') throw new Error(`Can't paint: ${t.message}`);
    return t;
  }

  /** What a target is, as the Paint tool's status line says it: "Walls · Room", "Block (set piece, part 12)". */
  paintName(t: StructureTarget): string {
    return targetName(t, (id) => this.catalog.get(id)?.displayName ?? id);
  }

  /** How a step names that target without the click: `{"id":"setpiece_…","part":11,"surface":"walls"}` (parts count from 0, as `hide`). */
  paintRef(t: StructureTarget): string {
    return JSON.stringify(t.kind === 'part' ? { id: t.placement.id, part: t.index, ...(t.slot ? { surface: t.slot } : {}) } : t.kind === 'tile' ? { id: t.tile.id, surface: t.slot } : { id: t.block.id });
  }

  /**
   * Paint it (style null: take the paint off, back to the look below). `scope`: on a set piece `part` (This surface
   * only) or `piece` (across the piece: its role in this placement); on a tile or block MapMaker's Apply to; on any of
   * them `finish` (every surface of the map with the finish this one shows). Refuses a ground on a wall, as the tool
   * does. Returns the step's name, as the undo list would show it.
   */
  paintOn(t: StructureTarget, style: SurfaceStyle | null, scope: PaintScope | PieceScope): string {
    const why = (style && materialRefusal(t, style.material)) ?? changeRefusal(this.doc, t);
    if (why) throw new Error(`Can't paint: ${why}`);
    if (scope === 'finish') return this.changeFinish(t, style);
    const piece = scope === 'part' || scope === 'piece';
    if ((t.kind === 'part') !== piece) throw new Error(t.kind === 'part' ? "a set piece's paint goes on the `part` or across the `piece`" : `no scope ${scope} for a ${t.kind} (surface, sameType, level, all)`);
    const label = paintLabel(t, !style, piece ? 'surface' : scope, piece ? scope : 'part');
    const cmd = structurePaintCommand(this.doc, t, style, piece ? 'surface' : scope, piece ? scope : 'part');
    if (emptyPaint(cmd)) return `${label}: nothing changed`;
    this.run(label, cmd);
    return label;
  }

  /** Paint's "Every surface with this finish": what `t` shows, changed for `style` wherever the map shows it. */
  private changeFinish(t: StructureTarget, style: SurfaceStyle | null): string {
    if (!style) throw new Error('`scope: "finish"` needs a `material`');
    const layers = surfaceLayer(this.doc, this.placeLib, t);
    const from = layers[layers.winner].style!;
    const r = swapFinishCommand(this.doc, this.placeLib, { material: from.material.id, tint: from.tint }, style);
    if ('error' in r) throw new Error(`Can't paint: ${r.error}`);
    const label = `Change ${finishName({ material: from.material.id, tint: from.tint })} to ${finishName(style)}`;
    if (!r.changed) return `${label}: nothing changed`;
    this.run(label, r.command);
    return `${label} on ${r.changed} surfaces${r.left ? ` (${r.left} left: blocks that show two of the theme's materials)` : ''}`;
  }

  private placement(id: string): SetPiecePlacement {
    const whole = buildingId(this.doc, id, this.library);
    const p = (this.one.setPieces ?? []).find((x) => x.id === whole);
    if (!p) throw new Error(`no set piece ${id}`);
    return p;
  }

  /** Delete set pieces (the inspector's Delete). */
  deletePieces(ids: readonly string[]): void {
    for (const id of ids) this.placement(id);
    this.run('Delete', deleteSetPieceCommand(this.doc, ids));
  }

  /** Delete things, tiles or set pieces (the inspector's Delete on a selection). */
  delete(sel: Selection): void {
    this.run('Delete', deleteCommand(this.doc, sel));
  }

  /**
   * The palette's prop clicked looking straight down on (x, z): where it lands, the prop tool's facing; returns its id.
   * A piece of the two old asset packs is refused, as the palette has no card for one (content/legacy-packs.json); those a
   * map has already can be moved, turned, scaled and copied like any other.
   */
  placeProp(model: string, x: number, z: number): string {
    const def = getProp(model);
    if (!def) throw new Error(`unknown prop ${model}`);
    if (LEGACY_PACK_PROPS.includes(model)) throw new Error(oldPackWords(def.displayName, model));
    const at = this.propSpot(model, x, z);
    const id = newEntityId('prop');
    this.run(`Place ${def.displayName}`, { kind: 'addEntities', entities: [{ id, kind: 'prop', position: at, model, yaw: this.propYaw, scale: 1, solid: true, tint: null }] });
    return id;
  }

  /**
   * A prop group's card clicked looking straight down on (x, z): by a wall its back goes to it, in a corner its side to
   * the other; `turns`: R pressed so many times; `free`: with Ctrl held, no wall and no grid. Returns what it did.
   */
  placePropGroup(id: string, x: number, z: number, opts: { turns?: number; free?: boolean } = {}): string {
    const def = this.placeLib.pieces.get(id);
    if (!def) throw new Error(`no prop group ${id}`);
    if (!isPropGroup(def)) throw new Error(`${def.displayName} is a set piece: the step for it is \`piece\``);
    const view = this.viewDoc();
    const frame = propGroupFrame(def, this.placeLib, this.catalog);
    const snap = (v: number) => (opts.free ? r2(v) : snapTo(v, this.propSnap));
    const drop = standDrop({ x, y: view.classicStructure.levelHeight * this.level + 400, z }, { x: 0, y: -1, z: 0 }, this.surfaceBoxes(view), this.shownGround(view), frame, { turn: (opts.turns ?? 0) * QUARTER, snap, walls: !opts.free });
    const at = drop ?? { position: [snap(x), this.level * this.doc.classicStructure.levelHeight, snap(z)] as [number, number, number], yaw: (opts.turns ?? 0) * QUARTER, against: [], tight: false };
    const r = placePropGroupCommand(this.doc, def, at, { settle: !this.standsOnProp(drop?.sourceId ?? null), library: this.placeLib, catalog: this.catalog });
    if ('error' in r) throw new Error(`Can't place ${def.displayName}: ${r.error}`);
    this.run(`Place ${def.displayName}`, r.command);
    const by = standSays(at);
    return `placed ${def.displayName} (${r.group.members.length} things) at ${at.position.map(r2).join(', ')}${by ? ` ${by}` : ''}`;
  }

  /** Whether what carries something is a loose thing (a table's top), not a floor or the ground. */
  private standsOnProp(sourceId: string | null): boolean {
    return !!sourceId && this.viewDoc().entities.some((e) => e.id === sourceId && e.kind === 'prop');
  }

  /**
   * A light's, block's, mover's, door's or jump pad's palette card (`light:bulb`, `block:solid`, `mover:train`, `pad`…) clicked looking straight down
   * on (x, z): on the floor of the level being edited, snapped to half a metre, a mover with its parts laid out along
   * `yaw`; returns its id (the last one, of a card that puts down several). The other cards have rules of their own (a door
   * cuts its doorway): not here yet.
   */
  placeObject(key: string, x: number, z: number, yaw = 0): string {
    const card = SCENARIO_PALETTE.find((c) => c.key === key);
    if (!card) throw new Error(`unknown object ${key}`);
    if (!/^(light|block|mover):|^(door|pad)$/.test(key)) throw new Error(`${card.label}: no headless placing (lights, blocks, movers, doors and jump pads only)`);
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new Error(`${card.label}: no place ${x}, ${z}`);
    const y = this.level * this.doc.classicStructure.levelHeight;
    const made = newScenarioEntities(key as ScenarioPaletteKey, [snapTo(x, 0.5), y, snapTo(z, 0.5)], yaw, this.doc);
    this.run(`Place ${card.label}`, { kind: 'addEntities', entities: made });
    return made[made.length - 1]!.id;
  }

  /** An entity's settings in its inspector (Scale, Variant…): one command each, as each field is. */
  updateEntity(id: string, label: string, patch: Partial<MapEntity>): void {
    const e = this.doc.entities.find((x) => x.id === id);
    if (!e) throw new Error(`no thing ${id}`);
    this.run(label, { kind: 'updateEntities', before: [e], after: [{ ...e, ...patch } as MapEntity] });
  }

  /**
   * A loose door's rows in its inspector (one not of a building's wall: `door` sets those): its look, its parts, how it
   * opens. The wall it stands in is cut to fit it, as there; told only how it opens, the door stands where it stood; told nothing of that, it is
   * locked and opens as it was (a locked one that opens by itself once a rule unlocks it too).
   */
  looseDoor(id: string, set: { kind?: string; size?: 'room'; parts?: unknown; opens?: string; startOpen?: boolean }, told = false): void {
    const e = this.doc.entities.find((x) => x.id === id);
    if (e?.kind !== 'door') throw new Error(`${id} is no door`);
    const kind = set.kind === undefined ? (e.style ?? 'sliding') : DOOR_STYLES.find((s) => s === set.kind);
    if (!kind) throw new Error(`no door ${set.kind}`);
    if (set.size && oneSize(kind)) throw new Error(`a door of that look has one size (${kind})`);
    if (set.parts !== undefined && !doorMake(kind)) throw new Error(`a door of that look has no parts to choose (${kind})`);
    const opens = set.opens ?? (e.locked ? 'locked' : e.auto ? 'near' : 'press');
    if (!['near', 'press', 'locked'].includes(opens)) throw new Error(`opens ${opens}: near, press or locked`);
    const door = { ...e, style: kind === 'sliding' ? undefined : kind, size: set.size ?? (oneSize(kind) ? undefined : e.size), parts: set.parts === undefined ? (kind === (e.style ?? 'sliding') ? e.parts : undefined) : DoorParts.parse(set.parts), ...(set.opens === undefined ? {} : { auto: opens === 'near', locked: opens === 'locked' }), startOpen: set.startOpen ?? e.startOpen };
    if (told) return this.run('Set field', { kind: 'updateEntities', before: [e], after: [door] });
    const fit = fitDoor(this.doc, door);
    const change: EditCommand = { kind: 'updateEntities', before: [e], after: [fit.door] };
    this.run('Set look', fit.commands.length ? { kind: 'batch', commands: [change, ...fit.commands] } : change);
  }

  /** The prop inspector's Scale field (0.25 to 4). */
  setScale(id: string, scale: number): void {
    this.updateEntity(id, 'Set scale', { scale: Math.max(0.25, Math.min(4, scale)) } as Partial<MapEntity>);
  }

  /** A block's Material in its inspector: a material by its id or name, `""` (the theme's floor paint) or `"@solids"` (its cover paint). */
  setBlockMaterial(id: string, value: string): void {
    const e = this.doc.entities.find((x) => x.id === id);
    if (e?.kind !== 'block') throw new Error(`${id} is no block`);
    const m = value === '' || value === '@solids' ? null : (coreMaterials.get(value) ?? coreMaterials.all().find((x) => x.displayName === value));
    if (m === undefined) throw new Error(`no material ${value}`);
    this.updateEntity(id, 'Block material', { material: m?.id ?? null, paint: value === '@solids' ? 'solids' : undefined } as Partial<MapEntity>);
  }

  /** A light's Colour in its inspector (#rrggbb). */
  setLightColour(id: string, value: string): void {
    if (this.doc.entities.find((x) => x.id === id)?.kind !== 'light') throw new Error(`${id} is no light`);
    const color = value.toLowerCase();
    if (!/^#[0-9a-f]{6}$/.test(color)) throw new Error(`${value} is no colour (#rrggbb)`);
    this.updateEntity(id, 'Colour light', { color } as Partial<MapEntity>);
  }

  /** A light's Fixture or Area in its inspector, by its id (`bulb`, `glow`; no area: `""`). */
  setLightKind(id: string, row: 'fixture' | 'area', value: string): void {
    if (this.doc.entities.find((x) => x.id === id)?.kind !== 'light') throw new Error(`${id} is no light`);
    const choices: readonly string[] = row === 'fixture' ? LIGHT_FIXTURES : ['', ...LIGHT_AREAS];
    if (!choices.includes(value)) throw new Error(`no ${row} ${value} (${choices.filter(Boolean).join(', ')})`);
    this.updateEntity(id, `Set ${row}`, { [row]: value || undefined } as Partial<MapEntity>);
  }

  /** The prop inspector's Variant, by its index or its name as the list shows it ("Deep"). */
  setVariant(id: string, choice: string | number): void {
    const e = this.doc.entities.find((x) => x.id === id);
    if (!e || e.kind !== 'prop') throw new Error(`no prop ${id}`);
    const variants = (getEnvSpecies(e.model) ?? getKitFamily(e.model))?.variants ?? [];
    const want = String(choice).toLowerCase().replace(/ /g, '_');
    const v = variants.find((x) => String(x.index) === want || x.name.toLowerCase() === want) ?? variants.find((x) => x.name.toLowerCase().includes(want));
    if (!v) throw new Error(`${e.model} has no variant ${choice}`);
    this.updateEntity(id, 'Set variant', { variant: v.index === 0 ? undefined : v.index } as Partial<MapEntity>);
  }

  /**
   * A Terrain brush pressed at (x, z), held and let go: one stroke, one undo step, stepped as MapMaker steps it (a
   * first frame of 1/30 s as the stroke starts, then one a frame while it is held; strength 1 = 100%). Raise, lower,
   * smooth, flatten and roughen sculpt; `paint` is Ground paint and `foliage` the Plants brush. Refuses as the Terrain
   * tab does (no terrain, no room for another ground).
   */
  brush(brush: TerrainBrush, x: number, z: number, o: BrushHold = {}): void {
    const t = this.doc.terrain;
    if (!t) throw new Error('the map has no terrain');
    if (!TERRAIN_BRUSHES.includes(brush)) throw new Error(`no terrain brush ${String(brush)}`);
    const radius = Math.max(2, Math.min(40, o.radius ?? 8));
    const rate = o.strength ?? 1;
    const ground = o.ground ?? null;
    const level = Math.max(0, Math.min(4, Math.round(o.level ?? 3)));
    if (brush === 'paint' && o.ground === undefined) throw new Error('Ground paint needs its ground (a ground material, or null for the base)');
    if (brush === 'paint' && ground !== null) {
      if (!isGroundMaterial(ground)) throw new Error(`${ground} is not a ground material`);
      if (!groundIndex(t, ground)) throw new Error(`This terrain already uses ${MAX_GROUNDS} grounds: no room for ${this.groundName(ground)}`);
    }
    // Flatten levels to the height typed, else to the ground's own height where the stroke starts.
    const target = o.y ?? terrainHeightAt(t, x, z) ?? t.baseY;
    // (The stroke's fractions, as MapMaker's stroke keeps them: what rounding to whole centimetres takes each frame.)
    const carry = brushCarry(t);
    const step = (now: TerrainData, dt: number) => applyBrush(now, { brush, x, z, radius, strength: brushStepStrength(brush, rate, dt), target, ground, level, seed: o.seed ?? 1, falloff: o.falloff, carry });
    // The first frame at 1/30 s as the stroke starts (TerrainTools.startStroke), then one a frame while it is held.
    let now = step(t, 1 / 30);
    const dt = 1 / this.brushFps;
    for (let i = 0; i < Math.floor((o.holdMs ?? 700) / 1000 / dt); i++) now = step(now, dt);
    const label = brush === 'paint' ? (ground === null ? 'Ground back to the base' : `Paint ${this.groundName(ground)}`) : brush === 'foliage' ? `Plants: ${FOLIAGE_LEVELS[level]}` : `Terrain ${brush}`;
    if (now !== t) this.run(label, { kind: 'setTerrain', before: t, after: now });
  }

  /**
   * The terrain's auto-paint rules set (the Terrain tab's Auto-paint list), in order: the first rule a cell fits
   * paints it. `'starter'`: the Ground theme's starter set. An empty list removes them (what is painted stays).
   * With `repaint` (the default) the whole map is repainted by them in the same undo step. Returns the cells changed.
   */
  paintRules(rules: readonly TerrainRule[] | 'starter', repaint = true): number {
    const t = this.doc.terrain;
    if (!t) throw new Error('the map has no terrain');
    const list = rules === 'starter' ? starterTerrainRules(t.groundTheme) : rules.map((r) => ({ ...r }));
    if (list.length > MAX_TERRAIN_RULES) throw new Error(`a terrain takes at most ${MAX_TERRAIN_RULES} auto-paint rules`);
    list.forEach((r, i) => {
      const problem = terrainRuleProblem(r);
      if (problem) throw new Error(`rule ${i + 1}: ${problem}`);
    });
    const { paintRules: _old, ...rest } = t;
    const set: TerrainData = list.length ? { ...rest, paintRules: list } : rest;
    const r = repaint ? applyTerrainRules(set) : { terrain: set, changed: 0, noRoom: [] };
    if (r.noRoom.length) throw new Error(`This terrain already uses ${MAX_GROUNDS} grounds: no room for ${this.groundName(r.noRoom[0]!)}`);
    this.run('Auto-paint rules', { kind: 'setTerrain', before: t, after: r.terrain });
    return r.changed;
  }

  /**
   * A lake (the liquid inspector's Lake tick; map/lakes.ts): a liquid at (x, z) that fills the ground below `level`
   * outward from there until it meets higher ground. Refuses a dry one (the ground there is at or above the level)
   * and a map with no terrain. Returns its id, the cells it fills, its depth and whether it reaches the terrain's edge.
   */
  lake(x: number, z: number, level: number, liquid: Liquid = 'water'): { id: string; cells: number; depth: number; spills: boolean } {
    const t = this.shownGround() ?? this.doc.terrain;
    if (!t) throw new Error('the map has no terrain');
    const id = newEntityId('lake');
    const made = newLake(t, x, z, level, liquid, id);
    if (!made) throw new Error(`a lake at ${x}, ${z} would be dry: the ground there is at or above ${level} m`);
    const f = made.flood;
    this.run('Lake', { kind: 'addEntities', entities: [made.entity as MapEntity] });
    return { id, cells: f.count, depth: Math.round((f.level - f.lowest) * 100) / 100, spills: f.spills };
  }

  /**
   * A river (map/rivers.ts): a path through `points` ([x, z], downstream) that carves its bed `depth` m deep and
   * `width` m wide when the map loads and carries the liquid, with a `current` (m/s) if given. Refuses a map with no
   * terrain. Returns its id, its length, how many metres of it are drawn uphill (its water stays level there) and the
   * drop of each waterfall on its way (m).
   */
  river(points: [number, number][], opts: { width?: number; depth?: number; liquid?: Liquid; current?: number; style?: MapPath['style'] } = {}): { id: string; length: number; uphill: number; falls: number[] } {
    const t = this.doc.terrain;
    if (!t) throw new Error('the map has no terrain');
    if (points.length < 2) throw new Error('a river needs 2 points or more');
    const paths = this.doc.paths ?? [];
    let n = paths.length + 1;
    while (paths.some((p) => p.id === `river_${n}`)) n++;
    const river: MapPath = {
      id: `river_${n}`,
      points: points.map(([x, z]) => [x, 0, z] as [number, number, number]),
      closed: false,
      uses: ['river'],
      width: opts.width ?? 6,
      style: opts.style ?? 'gravel',
      lay: true,
      ...(opts.depth !== undefined || opts.liquid || opts.current ? { river: { ...(opts.depth !== undefined ? { depth: opts.depth } : {}), ...(opts.liquid ? { liquid: opts.liquid } : {}), ...(opts.current ? { current: opts.current } : {}) } } : {}),
    } as MapPath;
    this.run('River', { kind: 'setPaths', before: this.doc.paths ?? null, after: [...paths, river] });
    return { id: river.id, length: Math.round(pathGeometry(river).length), uphill: Math.round(riverUphill(t, river).reduce((a, u) => a + u.to - u.from, 0)), falls: (riverLine(t, river)?.falls ?? []).map((f) => Math.round(f.drop * 10) / 10) };
  }

  /** Repaint the map: the terrain's auto-paint rules run on every cell, one undo step. Returns the cells changed. */
  repaint(): number {
    const t = this.doc.terrain;
    if (!t) throw new Error('the map has no terrain');
    if (!t.paintRules?.length) throw new Error('this terrain has no auto-paint rules');
    const r = applyTerrainRules(t);
    if (r.changed) this.run('Repaint the map', { kind: 'setTerrain', before: t, after: r.terrain });
    return r.changed;
  }

  /** A ground's name as the Terrain tab shows it (its material's), or the base's: "the base (Gravel)". */
  private groundName(ground: string | null): string {
    const t = this.doc.terrain;
    if (ground === null) return `the base${t ? ` (${coreMaterials.get(terrainGroundTheme(t).base)?.displayName ?? ''})` : ''}`;
    return coreMaterials.get(ground)?.displayName ?? ground;
  }

  /** The Terrain tool's Flatten brush held at (x, z), as MapMaker steps it at 30 frames a second (strength 1 = 100%). */
  flatten(x: number, z: number, y: number, radius = 8, holdMs = 700, strength = 1): void {
    this.brush('flatten', x, z, { y, radius, holdMs, strength });
  }

  /** The Terrain tab's Ramp: pressed at the foot, dragged to the top and let go (one undo step). Its numbers come back. */
  ramp(spec: RampSpec): RampInfo {
    const r = rampCommand(this.doc, spec);
    if ('error' in r) throw new Error(r.error);
    this.run('Ramp', r);
    return r.info;
  }

  /** The Terrain tab's Plateau: dragged corner to corner (bay lines, a storey level; one undo step). */
  plateau(spec: PlateauSpec): PlateauInfo {
    const r = plateauCommand(this.doc, spec);
    if ('error' in r) throw new Error(r.error);
    this.run('Plateau', r);
    return r.info;
  }

  // ---------------------------------------------------------------- the Paths tool, the time of day

  private path(id: string): MapPath {
    const p = (this.doc.paths ?? []).find((x) => x.id === id);
    if (!p) throw new Error(`no path ${id}`);
    return p;
  }

  /** A path as `next`, or gone (null): one undo step. */
  private setPath(label: string, id: string, next: MapPath | null): void {
    const paths = this.doc.paths ?? [];
    this.run(label, setPathsCommand(this.doc, next ? paths.map((p) => (p.id === id ? next : p)) : paths.filter((p) => p.id !== id)));
  }

  /** Where a path's point put at (x, z) lands: on the ground as shown (or in the tunnel, where the path runs at `y` well under it). */
  private pathSpot(x: number, z: number, y: number): [number, number, number] {
    return trackPointAt(this.shownGround(), x, y, z);
  }

  /**
   * A new road, street or walk (or another `kind` the Paths pane offers) through `points` ([x, z], in order), as the Paths
   * tool's clicks draw one: the first two make the path, each one after adds a point at its end, on the ground as shown by
   * then (the path so far laid into it). Like a point moved or added here, each goes exactly where it is told (as with Alt
   * held). Returns its id. Refused, it leaves the map as it was.
   */
  drawPath(points: readonly (readonly [number, number])[], look: { style?: MapPath['style']; width?: number } = {}, kind: PathKind = 'road'): string {
    if (points.length < 2) throw new Error('a path needs 2 points or more');
    points.forEach(([x, z], i) => {
      const by = points.slice(0, i).findIndex((q) => Math.hypot(q[0] - x, q[1] - z) <= PATH_GRAB_M);
      if (by >= 0) throw new Error(`the path has a point at ${r2(x)}, ${r2(z)} already (its point ${by}): a click there takes hold of that one`);
    });
    const floor = this.level * this.doc.classicStructure.levelHeight;
    const drawn = newPath(kind, points.map(([x, z]) => [x, floor, z]), look);
    const id = drawn.id;
    this.run('Draw path', setPathsCommand(this.doc, [...(this.doc.paths ?? []), { ...drawn, points: points.slice(0, 2).map(([x, z]) => this.pathSpot(x, z, floor)) }]));
    for (const [x, z] of points.slice(2)) this.setPath('Add path point', id, withPathPointAdded(this.path(id), this.path(id).points.length, this.pathSpot(x, z, floor)));
    return id;
  }

  /** A path's point: its number (0 is the start), `first`, `last`, or the one nearest a place [x, z]. */
  pathPointIndex(id: string, at: number | string | readonly [number, number]): number {
    const { points } = this.path(id);
    if (Array.isArray(at)) return points.reduce((best, q, i) => (Math.hypot(q[0] - at[0], q[2] - at[1]) < Math.hypot(points[best]![0] - at[0], points[best]![2] - at[1]) ? i : best), 0);
    const i = at === 'first' ? 0 : at === 'last' ? points.length - 1 : Number(at);
    if (!Number.isInteger(i) || i < 0 || i >= points.length) throw new Error(`path ${id} has no point ${String(at)} (0 to ${points.length - 1}, first, last)`);
    return i;
  }

  /** A path's point dragged to (x, z). */
  movePathPoint(id: string, index: number, x: number, z: number): void {
    const p = this.path(id);
    this.setPath('Move path point', id, withPathPoint(p, index, this.pathSpot(x, z, p.points[index]![1])));
  }

  /** A new point at (x, z): in the stretch it lies by (Shift-click: the path bends there), or a new `start` or `end`. */
  addPathPoint(id: string, x: number, z: number, where: 'stretch' | 'start' | 'end' = 'stretch'): number {
    const p = this.path(id);
    // (A click there takes hold of that point in MapMaker, so no list can put a second one beside it either.)
    const by = p.points.findIndex((q) => Math.hypot(q[0] - x, q[2] - z) <= PATH_GRAB_M);
    if (by >= 0) throw new Error(`path ${id} has a point there already (its point ${by}, at ${r2(p.points[by]![0])}, ${r2(p.points[by]![2])}): move that one with pathmove`);
    const index = where === 'start' ? 0 : where === 'end' ? p.points.length : pathStretchAt(p, x, z);
    if (index === null) throw new Error(`path ${id} doesn't pass near ${x}, ${z} (to lengthen it to there, give \`end\`: "start" or "end")`);
    const y = where === 'stretch' ? (pathGeometry(p).nearest(x, z, Math.max(3, p.width))?.sample.y ?? p.points[0]![1]) : p.points[where === 'start' ? 0 : p.points.length - 1]![1];
    this.setPath('Add path point', id, withPathPointAdded(p, index, this.pathSpot(x, z, y)));
    return index;
  }

  /** A path's point deleted; the path goes with it when only two are left. */
  deletePathPoint(id: string, index: number): void {
    const rest = withoutPathPoint(this.path(id), index);
    this.setPath(rest ? 'Delete path point' : 'Remove path', id, rest);
  }

  /** The Paths pane's Length: the path shortened or lengthened at its last point, along its own line. */
  setPathLength(id: string, length: number): void {
    const next = pathWithLength(this.path(id), length, this.shownGround());
    if ('error' in next) throw new Error(`Can't set the length: ${next.error}`);
    this.setPath('Path length', id, next);
  }

  /** Map properties' Time of day: the hour a match starts at, kept to quarter hours as its slider is; null: the sky's own look. */
  setTimeOfDay(hours: number | null): void {
    if (hours !== null && !Number.isFinite(hours)) throw new Error('the time of day is a number of hours (16.5 is half past four), or null');
    this.run(hours === null ? 'Clear time of day' : 'Set a time of day', setTimeOfDayCommand(this.doc, hours));
  }

  /** Map properties' Day cycle: minutes a whole day, 0 Off (the hour stays), null the default. */
  setDayCycle(minutes: number | null): void {
    if (minutes !== null && !Number.isFinite(minutes)) throw new Error('the day cycle is a number of minutes, 0 for off, or null for the default');
    this.run('Day cycle', setDayCycleCommand(this.doc, minutes));
  }

  /** The Tiles tab's tile clicked on cell (x, y) of the level being edited (turned by R). One of the two old asset packs' is refused, as a prop of theirs is (placeProp). */
  placeTile(tile: string, x: number, y: number, z = this.level, rotation: Rotation = this.rotation): string {
    if (isLegacyTile(tile)) throw new Error(oldPackWords(this.catalog.get(tile)?.displayName, tile));
    const r = placeTileCommand(this.doc, tile, x, y, z, rotation, this.catalog);
    if ('error' in r) throw new Error(`Can't place: ${r.error}`);
    this.run(`Place ${this.catalog.get(tile)?.displayName ?? tile}`, r.command);
    return r.placement?.id ?? '';
  }

  /** A tile preset from the Parts tab (a tile the Build tool covers, placed as a building of parts). */
  placePreset(tile: string, x: number, y: number, z = this.level, rotation: Rotation = this.rotation): string {
    const r = placePresetCommand(this.doc, tile, x, y, z, rotation, this.catalog, this.placeLib);
    if ('error' in r) throw new Error(`Can't place: ${r.error}`);
    this.run(`Place ${this.catalog.get(tile)?.displayName ?? tile}`, r.command);
    return r.placement;
  }

  /** Paint a tile's surface (the Paint tab's material on a slot, in a scope). */
  paint(tileId: string, slot: SurfaceSlot, style: SurfaceStyle | null, scope: PaintScope = 'surface'): void {
    this.run('Paint', paintCommand(this.doc, tileId, slot, style, scope));
  }

  // The Build tool's parts (MapMaker phase 1), on map bays (4 m) of a level.
  room(rect: BayRect, level = this.level, kind: 'room' | 'floor' = 'room'): string {
    const r = roomCommand(this.doc, rect, level, kind, this.placeLib);
    if ('error' in r) throw new Error(`Can't add a ${kind}: ${r.error}`);
    this.run(kind === 'room' ? 'Room' : 'Floor', r.command);
    return r.placement;
  }

  /** `only`: for the linked copy whose bay the edge names, and no other (ownCopy.ts onlyThisCopy). */
  wall(edges: readonly MapEdge[], level = this.level, style: 'wall' | 'none' = 'wall', only = false): void {
    this.run(style === 'wall' ? 'Wall' : 'No wall', this.onCopy(only ? edges : [], level, (doc) => wallCommand(doc, edges, level, style, this.placeLib)));
  }

  opening(edge: MapEdge, style: BuildingEdgeStyle, level = this.level, corner = false, only = false): void {
    this.run('Opening', this.onCopy(only ? [edge] : [], level, (doc) => openingCommand(doc, edge, level, style, corner, this.placeLib)));
  }

  /** A Build tool command on the map, or (`edges`: the first says of whose copy) on that one linked copy alone. */
  private onCopy(edges: readonly MapEdge[], level: number, make: (doc: MapDocument) => ReturnType<typeof wallCommand>): ReturnType<typeof wallCommand> {
    if (!edges.length) return make(this.doc);
    const hit = edgeOn(this.doc, edges[0]!, level, this.placeLib);
    return hit ? onlyThisCopy(this.doc, hit.b.placement.id, make, this.placeLib, { edges, level }) : { error: 'No building’s wall here' };
  }

  /**
   * (MapMaker 2c) The door in a building's doorway, as the wall's card sets it: its kind, what opens it (`near` walking
   * up, `press` pressing E, `locked`, or a button's id; not said: what opened it, by hand where no door was), whether it starts open and, of one made of parts, what it has other
   * than its kind comes with.
   */
  door(edge: MapEdge, level = this.level, opts: { kind?: DoorStyle; opens?: string; startOpen?: boolean; parts?: DoorParts } = {}): string | null {
    const wall = opts.opens === undefined ? wallAt(this.doc, edge, level, this.placeLib) : null;
    const opens = opts.opens ?? (wall?.door ? (wall.door.locked ? 'locked' : wall.door.press ? 'press' : 'near') : wall && (DOORWAY_EDGES as ReadonlySet<string>).has(wall.style) ? 'near' : 'press');
    const button = opens === 'near' || opens === 'press' || opens === 'locked' ? null : opens;
    const r = doorCommand(this.doc, edge, level, { kind: opts.kind, press: opens === 'press' || undefined, locked: opens === 'locked' || !!button || undefined, startOpen: opts.startOpen || undefined, parts: opts.parts }, this.placeLib);
    if ('error' in r) throw new Error(`Can't set the door: ${r.error}`);
    const after = applyCommand(this.doc, r.command);
    const logic = r.doorId ? openerLogicCommand(after, r.doorId, button) : null;
    this.run('Door', logic ? { kind: 'batch', commands: [r.command, logic] } : r.command);
    return r.doorId;
  }

  stair(bx: number, by: number, level = this.level, kind: BuildingStair['kind'] = 'straight', dir?: BuildingStair['dir']): void {
    const r = stairCommand(this.doc, bx, by, level, kind, dir, this.placeLib);
    if ('error' in r) throw new Error(`Can't add a stair: ${r.error}`);
    this.run('Stair', r.command);
  }

  /** (Free building, v62) a ceiling, or a roof, over a rectangle of bays: in a building, or standing on open ground. */
  ceiling(rect: BayRect, level = this.level, part: 'ceiling' | 'roof' = 'ceiling'): void {
    this.run(part === 'roof' ? 'Roof' : 'Ceiling', ceilingCommand(this.doc, rect, level, part, this.placeLib));
  }

  erase(target: EraseTarget, level = this.level, only = false): void {
    if (only && target.kind !== 'edge') throw new Error(`Can't erase a ${target.kind} on one copy alone: only its walls and openings (Make unique for the rest)`);
    this.run('Erase', this.onCopy(only && target.kind === 'edge' ? [target.edge] : [], level, (doc) => eraseCommand(doc, target, level, this.placeLib)));
  }

  /** (v63) A post on a map grid corner (the map bay it is the south-west corner of), or `none` to take one out. */
  post(X: number, Y: number, look: PostLook | 'none', level = this.level, bay?: [number, number]): void {
    this.run(look === 'none' ? 'No post' : 'Post', postCommand(this.doc, X, Y, level, look, this.placeLib, bay ? { bay } : {}));
  }

  /** (v63) A building's posts where walls meet: a look, `none`, or `style` (from its style). */
  posts(id: string, look: PostLook | 'none' | 'style'): void {
    this.run('Building posts', setPostsCommand(this.doc, id, look === 'style' ? undefined : look, this.placeLib));
  }

  roof(id: string, roof: BuildingData['roof']): void {
    this.run('Building roof', setRoofCommand(this.doc, id, roof, this.placeLib));
  }

  /** The map as MapMaker's Export writes it (stamped: its map ID kept, its version ID new when the content changed). */
  exportJson(now: Date = new Date()): string {
    this.doc = stampMapRelease(this.doc, now);
    return serializeMap(this.doc);
  }

  // ---------------------------------------------------------------- the step list

  /** Run a step list; each step's log line. A step marked `skip` is passed over (it was left out when the list was made). */
  runSteps(steps: readonly MapStep[], onStep?: (log: StepLog, step: MapStep) => void): StepLog[] {
    const out: StepLog[] = [];
    for (const s of steps) {
      const log = s.skip ? { op: s.op, note: 'skipped (marked skip)', ok: true } : { op: s.op, note: this.step(s), ok: true };
      out.push(log);
      onStep?.(log, s);
    }
    return out;
  }

  /** One step (docs/MAPMAKER_BUILD_TOOL.md section 10 lists the ops); returns what it did. Throws when MapMaker would refuse. */
  step(s: MapStep): string {
    const target = (): string => (s.find ? this.findOrThrow(s.find) : need(s.id, 'id'));
    const targets = (): string[] => (s.findAll ? s.findAll.map((f) => this.findOrThrow(f)) : s.ids ?? (s.find || s.id ? [target()] : []));
    const facing = (v: unknown) => (v === undefined || v === null ? null : Number(v));
    switch (s.op) {
      case 'probe': {
        // What a Paint click would paint, painting nothing (`from`, `at`); with `search` only, the browser replay's palette search.
        if (!s.from) return 'nothing to do headless';
        const t = this.paintClick(s.from as [number, number, number], need(s.at, 'at') as [number, number, number]);
        return `${this.paintName(t)} ${this.paintRef(t)}`;
      }
      case 'note':
        return 'nothing to do headless';
      case 'paint': {
        // Structure paint: the surface the line `from` → `at` meets, or a target by id or find with its `part` and `surface`.
        const t = s.from
          ? this.paintClick(s.from as [number, number, number], need(s.at, 'at') as [number, number, number])
          : this.paintTarget(target(), { part: s.part as number | undefined, surface: s.surface as SurfaceSlot | undefined });
        const material = s.material === null ? null : (need(s.material, 'material') as string);
        if (t.kind === 'part' && !s.scope) throw new Error('the step needs `scope`: "part" (this surface only), "piece" (across the piece) or "finish" (every surface of the map with this finish)');
        const scope = (s.scope ?? 'surface') as PaintScope | PieceScope;
        const did = this.paintOn(t, material === null ? null : { material, tint: (s.tint as string | null | undefined) ?? null }, scope);
        return `${did}${material ? `: ${material}` : ''} ${this.paintRef(t)}`;
      }
      case 'option': {
        const id = target();
        this.setOption(id, need(s.name, 'name') as string, String(s.value));
        return `${id}: ${String(s.name)} = ${String(s.value)}`;
      }
      case 'options': {
        const id = target();
        for (const [k, v] of Object.entries((s.options ?? {}) as Record<string, string>)) this.setOption(id, k, v);
        return `${id}: options set`;
      }
      case 'hide':
      case 'show': {
        const id = target();
        for (const part of (s.parts ?? []) as number[]) this.showPart(id, part, s.op === 'show');
        return `${id}: parts ${s.op === 'hide' ? 'hidden' : 'shown'} ${JSON.stringify(s.parts)}`;
      }
      case 'breakwalls': {
        const ids = targets();
        if (!ids.length) throw new Error('breakwalls: no tile or set piece');
        this.breakWalls(ids, s.off ? null : { ...(Array.isArray(s.sides) ? { sides: s.sides.map(String) } : {}), ...(s.health !== undefined ? { health: Number(s.health) } : {}), ...(s.shots ? { shots: true } : {}) });
        return `${ids.join(', ')}: walls ${s.off ? 'solid' : 'breakable'}`;
      }
      case 'role': {
        const id = target();
        this.setRole(id, need(s.role, 'role') as string, s.value);
        return `${id}: ${String(s.role)}`;
      }
      case 'piece':
      case 'place': {
        if (s.op === 'place' && !s.piece && typeof s.pick === 'string' && s.pick.startsWith('prop:')) return this.placePropStep(s, facing);
        if (s.op === 'place' && !s.piece && typeof s.pick === 'string' && s.pick.startsWith('scenario:')) return this.placeObjectStep(s, facing);
        const piece = (s.piece as string | undefined) ?? (typeof s.pick === 'string' ? s.pick.replace(/^setpiece:/, '') : undefined);
        if (!piece) throw new Error(`${s.op}: no piece`);
        const x = Number(s.x);
        const y = Number(s.y);
        const z = Number(s.z ?? s.level ?? 0);
        if (s.rot !== undefined) {
          // The older lists: placed straight at its cell and turn (the inspector's X / Y / Level and R), its options and roles after.
          const id = this.placeSetPiece(piece, x, y, z, { rotation: (Number(s.rot) % 4) as Rotation });
          for (const [k, v] of Object.entries((s.options ?? {}) as Record<string, string>)) this.setOption(id, k, v);
          for (const [k, v] of Object.entries((s.roles ?? {}) as Record<string, unknown>)) this.setRole(id, k, v);
          return `placed ${id} (${piece}) at ${x}, ${y}, ${z}`;
        }
        // The palette's piece clicked on its cell (cx, cy when the list clicked elsewhere first), then the inspector's
        // X / Y / Level, Face and Options, in that order (as the lists were made).
        // `turns`: R pressed that many times with the piece in hand (MapMaker keeps the turn for the next one too).
        if (s.turns !== undefined) this.rotation = ((((this.rotation + Number(s.turns)) % 4) + 4) % 4) as Rotation;
        const id = this.placeSetPiece(piece, Number(s.cx ?? x), Number(s.cy ?? y), this.level);
        this.setPosition(id, [x, y, z], 'Move set piece');
        const f = facing(s.facing);
        if (f !== null) this.face(id, f);
        for (const [k, v] of Object.entries((s.options ?? {}) as Record<string, string>)) this.setOption(id, k, v);
        return `placed ${id} (${piece}) at ${x}, ${y}, ${z}${f !== null ? ` facing ${f}°` : ''}`;
      }
      case 'delpiece':
      case 'spdelete': {
        const ids = targets();
        this.deletePieces(ids);
        return `deleted ${ids.join(', ')}`;
      }
      case 'spmove': {
        const id = target();
        this.setPosition(id, need(s.to, 'to') as (number | null)[], 'Move set piece');
        const f = facing(s.facing);
        if (f !== null) this.face(id, f);
        return `moved ${id}`;
      }
      case 'delete': {
        const ids = targets();
        this.delete(this.selOf(ids, 'delete'));
        return `deleted ${ids.length}`;
      }
      case 'set': {
        // An inspector's rows typed or picked, nothing moved: a block resized, a light's brightness.
        const id = target();
        this.fields(id, s);
        if (s.door) this.looseDoor(id, s.door as Parameters<MapActions['looseDoor']>[1], !Object.keys(s.door).some((k) => k === 'kind' || k === 'size' || k === 'parts'));
        return `${id}: ${Object.keys({ ...(s.door ? { door: 1 } : {}), ...((s.fields ?? {}) as object), ...((s.rowSelects ?? {}) as object), ...((s.selects ?? {}) as object) }).join(', ') || 'nothing'} set`;
      }
      case 'move':
      case 'prop': {
        // `prop` (the older lists): the thing of that model nearest `near` ([x, y, z]), moved to `to` and turned to `yaw`.
        const id = s.op === 'prop' && !s.id && !s.find ? this.findOrThrow({ model: s.prop as string, near: [(s.near as number[])[0]!, (s.near as number[])[2]!], r: 100 }) : target();
        if (s.to) this.setPosition(id, s.to as (number | null)[], 'Move');
        const f = facing(s.facing ?? s.yaw);
        if (f !== null) this.face(id, f);
        this.fields(id, s);
        return `moved ${id}`;
      }
      case 'flatten': {
        let n = 0;
        for (const [x, z] of need(s.points, 'points') as [number, number][]) {
          this.flatten(x, z, Number(s.y), Number(s.radius ?? 8), Number(s.hold ?? 700));
          n++;
        }
        return `flattened ${n} spot${n === 1 ? '' : 's'} to ${String(s.y)} m`;
      }
      case 'ramp': {
        const num = (v: unknown) => (v === undefined || v === null ? undefined : Number(v));
        const i = this.ramp({ from: need(s.from, 'from') as [number, number], to: need(s.to, 'to') as [number, number], width: Number(s.width ?? 8), fromY: num(s.fromY), toY: num(s.toY), blend: num(s.blend) });
        return `ramp ${i.length} m long, ${i.rise} m up, ${i.slopeDegrees}°${i.bots ? '' : i.walkable ? ' (bots may find no way up)' : ' (too steep to walk)'}${i.vehiclesStopped.length ? ` (${rampVehicleVerdict(i)})` : ''}`;
      }
      case 'plateau': {
        const num = (v: unknown) => (v === undefined || v === null ? undefined : Number(v));
        const i = this.plateau({ from: need(s.from, 'from') as [number, number], to: need(s.to, 'to') as [number, number], y: num(s.y), blend: num(s.blend), snap: s.snap === false ? false : undefined });
        return `plateau ${i.max[0] - i.min[0]} × ${i.max[1] - i.min[1]} m at ${i.y} m`;
      }
      case 'paintrules': {
        const n = this.paintRules(s.rules === 'starter' ? 'starter' : (need(s.rules, 'rules') as TerrainRule[]), s.repaint !== false);
        return `${this.doc.terrain?.paintRules?.length ?? 0} auto-paint rule(s), ${n} cell(s) repainted`;
      }
      case 'repaint':
        return `${this.repaint()} cell(s) repainted`;
      case 'lake': {
        const at = need(s.at, 'at') as [number, number];
        const l = this.lake(at[0], at[1], Number(need(s.level, 'level')), (s.liquid as Liquid | undefined) ?? 'water');
        return `lake ${l.id}: ${l.cells} cells, ${l.depth} m deep${l.spills ? ' (reaches the edge of the terrain)' : ''}`;
      }
      case 'river': {
        const r = this.river(need(s.points, 'points') as [number, number][], { width: s.width as number | undefined, depth: s.depth as number | undefined, liquid: s.liquid as Liquid | undefined, current: s.current as number | undefined });
        return `river ${r.id}: ${r.length} m${r.uphill ? `, ${r.uphill} m of it uphill (its water stays level there)` : ''}${r.falls.length ? `, ${r.falls.length === 1 ? 'a waterfall' : `${r.falls.length} waterfalls`} (${r.falls.map((d) => `${d} m`).join(', ')})` : ''}`;
      }
      // The Terrain tab's other brushes, pressed, held and let go at each point (one undo step a point).
      case 'raise':
      case 'lower':
      case 'smooth':
      case 'roughen':
      case 'groundpaint':
      case 'plants': {
        const brush: TerrainBrush = s.op === 'groundpaint' ? 'paint' : s.op === 'plants' ? 'foliage' : s.op;
        const num = (v: unknown) => (v === undefined || v === null ? undefined : Number(v));
        const hold: BrushHold = { radius: num(s.radius), holdMs: num(s.hold), strength: num(s.strength), falloff: num(s.falloff), seed: num(s.seed) };
        if (brush === 'paint') hold.ground = s.ground === 'base' || s.ground === null ? null : (need(s.ground, 'ground') as string);
        if (brush === 'foliage') {
          const named = FOLIAGE_LEVELS.findIndex((l) => l.toLowerCase() === String(s.level).toLowerCase());
          hold.level = named >= 0 ? named : Number(need(s.level, 'level'));
          if (!Number.isInteger(hold.level) || hold.level < 0 || hold.level >= FOLIAGE_LEVELS.length) throw new Error(`no plant cover ${String(s.level)} (0 to ${FOLIAGE_LEVELS.length - 1}, or ${FOLIAGE_LEVELS.join(', ')})`);
        }
        const points = need(s.points, 'points') as [number, number][];
        for (const [x, z] of points) this.brush(brush, x, z, hold);
        const spots = `${points.length} spot${points.length === 1 ? '' : 's'}`;
        return brush === 'paint' ? `painted ${spots} ${this.groundName(hold.ground ?? null)}` : brush === 'foliage' ? `plants at ${spots}: ${FOLIAGE_LEVELS[hold.level!]}` : `${brush} at ${spots}`;
      }
      case 'tile': {
        const id = this.placeTile(need(s.tile, 'tile') as string, Number(s.x), Number(s.y), Number(s.z ?? s.level ?? this.level), (Number(s.rot ?? this.rotation) % 4) as Rotation);
        return `placed ${id}`;
      }
      case 'preset': {
        const id = this.placePreset(need(s.tile, 'tile') as string, Number(s.x), Number(s.y), Number(s.z ?? s.level ?? this.level), (Number(s.rot ?? this.rotation) % 4) as Rotation);
        return `placed ${id}`;
      }
      case 'path': {
        // `kind`: the pane's "New path is a". With one the style may be left out (that kind's own; a route has none to see).
        const kind = (s.kind ?? 'road') as PathKind;
        if (!Object.hasOwn(NEW_PATHS, kind)) throw new Error(`no kind of path ${String(kind)} (${Object.keys(NEW_PATHS).join(', ')})`);
        const track = kind === 'race' ? racePath(this.doc) : null;
        if (track) throw new Error(`the map has its track already (${track.id}): the Paths tool opens that one`);
        const style = (s.kind === undefined ? need(s.style, 'style') : s.style) as MapPath['style'] | undefined;
        if (style !== undefined && !PATH_STYLES.includes(style)) throw new Error(`no path style ${String(style)} (${PATH_STYLES.join(', ')})`);
        const width = s.width === undefined ? undefined : Number(s.width);
        if (width !== undefined && !(width >= 0.5 && width <= 30)) throw new Error('a path is 0.5 to 30 m wide');
        if (s.lay !== undefined && typeof s.lay !== 'boolean') throw new Error(`a path's lay is true or false, not ${String(s.lay)}`);
        if (s.closed !== undefined && typeof s.closed !== 'boolean') throw new Error(`a path's closed is true or false, not ${String(s.closed)}`);
        if (s.closed && (need(s.points, 'points') as unknown[]).length < 3) throw new Error('a loop needs 3 points or more');
        const drawn = this.drawPath(need(s.points, 'points') as [number, number][], { style, width }, kind);
        // `lay: false`: the pane's "Lay into the ground" unticked, so that a trodden way leaves the ground beside a thing as it is.
        if (s.lay === false && this.path(drawn).lay) this.setPath('Lay path on top', drawn, { ...this.path(drawn), lay: false });
        // `closed: true`: the pane's "Join ends", so that a list can lay a round of soil under a tree.
        if (s.closed && !this.path(drawn).closed) this.setPath('Join path ends', drawn, { ...this.path(drawn), closed: true });
        const p = this.path(drawn);
        const end = (i: number): string => {
          const to = pathEndJoin(this.doc.paths!, p, i);
          return to ? `joined to ${to.on.id}` : 'open';
        };
        if (s.closed) return `${p.id}: ${kind === 'road' ? p.style : kind}, ${p.width} m wide, ${r2(pathGeometry(p).length)} m round, its ends joined`;
        return `${p.id}: ${kind === 'road' ? p.style : kind}, ${p.width} m wide, ${r2(pathGeometry(p).length)} m long, its start ${end(0)}, its end ${end(p.points.length - 1)}`;
      }
      case 'pathstyle': {
        const paths = this.doc.paths ?? [];
        const p = paths.find((x) => x.id === s.id);
        if (!p) throw new Error(`no path ${String(s.id)}`);
        this.run('Path style', { kind: 'setPaths', before: paths, after: paths.map((x) => (x === p ? { ...p, style: s.style as typeof p.style } : x)) });
        return `${p.id}: ${String(s.style)}`;
      }
      case 'pathoneway': {
        // The pane's "One-way (in the arrows' direction)": driving bots follow it that way only.
        const id = target();
        if (typeof s.on !== 'boolean') throw new Error(`a path's one-way is on: true or on: false, not ${String(s.on)}`);
        this.setPath(s.on ? 'Make path one-way' : 'Make path two-way', id, { ...this.path(id), oneWay: s.on || undefined });
        return `${id}: ${s.on ? 'one-way' : 'two-way'}`;
      }
      case 'pathmove':
      case 'pathdelete': {
        const id = target();
        const i = this.pathPointIndex(id, (s.near as [number, number] | undefined) ?? (need(s.point, 'point') as number | string));
        if (s.op === 'pathdelete') {
          this.deletePathPoint(id, i);
          return this.doc.paths?.some((p) => p.id === id) ? `${id}: point ${i} deleted` : `${id} removed (it had two points)`;
        }
        const [x, z] = need(s.to, 'to') as [number, number];
        this.movePathPoint(id, i, x, z);
        return `${id}: point ${i} at ${this.path(id).points[i]!.map(r2).join(', ')}`;
      }
      case 'pathadd': {
        const id = target();
        const [x, z] = need(s.at, 'at') as [number, number];
        const i = this.addPathPoint(id, x, z, (s.end as 'start' | 'end' | undefined) ?? 'stretch');
        return `${id}: a point at ${this.path(id).points[i]!.map(r2).join(', ')} (now its point ${i})`;
      }
      case 'pathlength': {
        const id = target();
        this.setPathLength(id, Number(need(s.length, 'length')));
        return `${id}: ${r2(pathGeometry(this.path(id)).length)} m long`;
      }
      case 'time': {
        if (s.hour === undefined && s.cycle === undefined) throw new Error('the step needs `hour` or `cycle`');
        if (s.hour !== undefined) this.setTimeOfDay(s.hour === null ? null : Number(s.hour));
        if (s.cycle !== undefined) this.setDayCycle(s.cycle === null ? null : s.cycle === 'off' ? 0 : Number(s.cycle));
        const at = this.doc.timeOfDay === undefined ? "the sky's own hour" : formatTime(this.doc.timeOfDay);
        const cycle = this.doc.dayCycle === undefined ? '' : this.doc.dayCycle === 0 ? ', the hour stays' : `, a day in ${this.doc.dayCycle} min`;
        return `${at}${cycle}${timeOfDayApplies(resolveBackdrop(this.doc).sky) ? '' : ' (a starfield: it changes nothing here)'}`;
      }
      case 'select': {
        // A Map properties pick by its field's id (Ambience, Indoors).
        if (s.id === 'ed-ambience') {
          const after = (s.value || null) as AmbienceChoice | null;
          this.run('Ambience', { kind: 'setAmbience', before: this.doc.ambience ?? null, after });
        } else if (s.id === 'ed-ambience-indoor') {
          const after = (s.value || null) as IndoorAmbienceChoice | null;
          this.run('Indoors', { kind: 'setIndoorAmbience', before: this.doc.indoorAmbience ?? null, after });
        } else throw new Error(`select: no headless field ${String(s.id)}`);
        return `${String(s.id)} = ${String(s.value)}`;
      }
      case 'hint': {
        // MapMaker's Bot hints tool: a spot for bots, or (`gone`) the one there taken away.
        const kind = need(s.kind, 'kind') as BotHintKind;
        const at = need(s.at, 'at');
        if (s.gone !== undefined) {
          if (s.gone !== true) throw new Error('`gone` is true or left out');
          return `deleted ${this.deleteHint(kind, at)} (${kind})`;
        }
        const id = this.placeHint(kind, at, {
          to: s.to,
          ...(s.facing !== undefined ? { facing: Number(s.facing) } : {}),
          ...(s.radius !== undefined ? { radius: Number(s.radius) } : {}),
          ...(s.team !== undefined ? { team: s.team as string | null } : {}),
        });
        return `placed ${id} (${kind})${s.team ? ` for ${String(s.team)}` : ''}`;
      }
      case 'theme':
        this.run('Theme', setThemeCommand(this.doc, need(s.value, 'value') as string));
        return `theme ${String(s.value)}`;
      // The Ground theme (Map settings): what every unpainted cell shows; `keep` paints the ground as it shows now first.
      case 'groundtheme': {
        const to = need(s.value, 'value') as string;
        if (!groundThemes.get(to)) throw new Error(`no Ground theme "${to}" (${groundThemes.all().map((g) => g.id).join(', ')})`);
        const cmd = setGroundThemeCommand(this.doc, to, s.keep === true);
        if (!cmd) throw new Error(this.doc.terrain ? 'keeping the look needs room for one more ground, and this terrain already uses all of them' : 'the map has no terrain');
        this.run('Change Ground theme', cmd);
        return `Ground theme ${to}`;
      }
      case 'level': {
        const level = Number(need(s.value, 'value'));
        if (!Number.isInteger(level)) throw new Error(`no level ${String(s.value)}`);
        this.level = level;
        return `level ${level}`;
      }
      case 'room':
      case 'floor': {
        const [x0, y0, x1, y1] = need(s.rect, 'rect') as number[];
        const id = this.room({ x0: x0!, y0: y0!, x1: x1!, y1: y1! }, Number(s.level ?? this.level), s.op);
        return `${s.op} in ${id}`;
      }
      case 'wall':
        this.wall((need(s.edges, 'edges') as [number, number, MapEdge['side']][]).map(([x, y, side]) => ({ bay: [x, y], side: oneOf('side', side, SIDE_NAMES) })), Number(s.level ?? this.level), oneOf('wall', s.style ?? 'wall', ['wall', 'none'] as const), !!s.only);
        return 'walls';
      case 'walls': {
        // The piece's card, "Walls that wear the style's trim": a copy of an own piece, its parts ticked (none: every block that can be), the sides (`off`: the mark taken off).
        const id = target();
        const piece = this.doc.setPieces?.find((p) => p.id === id)?.piece;
        const sides = (s.sides as string | undefined) ?? 'both';
        if (sides !== 'off' && !(WALL_SIDES as readonly string[]).includes(sides)) throw new Error(`no sides ${sides} (${[...WALL_SIDES, 'off'].join(', ')})`);
        const r = markWallsCommand(this.doc, piece ?? '', sides === 'off' ? null : (sides as WallSides), s.parts as number[] | undefined);
        if ('error' in r) throw new Error(r.error);
        this.run(sides === 'off' ? 'Take the wall mark off' : 'Mark as walls', r.command);
        return `${r.marked} wall${r.marked === 1 ? '' : 's'} ${sides === 'off' ? 'unmarked' : `marked, ${WALL_SIDES_LABELS[sides as WallSides].toLowerCase()}`}`;
      }
      case 'opening': {
        const [x, y, side] = need(s.edge, 'edge') as [number, number, MapEdge['side']];
        this.opening({ bay: [x, y], side: oneOf('side', side, SIDE_NAMES) }, oneOf('opening', need(s.style, 'style'), BUILDING_EDGE_STYLES), Number(s.level ?? this.level), !!s.corner, !!s.only);
        return `opening ${String(s.style)}`;
      }
      case 'door': {
        const [x, y, side] = need(s.edge, 'edge') as [number, number, MapEdge['side']];
        const id = this.door({ bay: [x, y], side: oneOf('side', side, SIDE_NAMES) }, Number(s.level ?? this.level), { kind: s.kind === undefined ? undefined : oneOf('door', s.kind, DOOR_STYLES), opens: s.opens as string | undefined, startOpen: !!s.startOpen, parts: s.parts === undefined ? undefined : DoorParts.parse(s.parts) });
        return `door ${id ?? ''}`.trim();
      }
      case 'stair': {
        const [x, y] = need(s.bay, 'bay') as [number, number];
        this.stair(x, y, Number(s.level ?? this.level), oneOf('stair', s.kind ?? 'straight', STAIR_KINDS), s.dir === undefined ? undefined : oneOf('side', s.dir, SIDE_NAMES));
        return 'stair';
      }
      case 'ceiling':
      case 'roofpart': {
        const [x0, y0, x1, y1] = need(s.rect, 'rect') as number[];
        this.ceiling({ x0: x0!, y0: y0!, x1: x1!, y1: y1! }, Number(s.level ?? this.level), s.op === 'roofpart' ? 'roof' : 'ceiling');
        return s.op === 'roofpart' ? 'roof' : 'ceiling';
      }
      case 'erase':
        this.erase(need(s.target, 'target') as EraseTarget, Number(s.level ?? this.level), !!s.only);
        return 'erased';
      case 'post': {
        const [X, Y] = need(s.at, 'at') as [number, number];
        this.post(X, Y, (s.look as PostLook | 'none' | undefined) ?? 'square', Number(s.level ?? this.level), s.bay as [number, number] | undefined);
        return `post ${String(s.look ?? 'square')}`;
      }
      case 'posts':
        this.posts(target(), need(s.look, 'look') as PostLook | 'none' | 'style');
        return `posts ${String(s.look)}`;
      case 'roof':
        this.roof(target(), need(s.roof, 'roof') as BuildingData['roof']);
        return `roof ${String(s.roof)}`;
      // The rest of a building's card (docs/MAPMAKER_BUILD_TOOL.md; docs/STRUCTURE_DESIGNER.md 7).
      case 'rename': {
        const id = target();
        const name = need(s.name, 'name');
        if (typeof name !== 'string' || name.trim().length > 60) throw new Error('`name` takes text, 60 letters at most');
        this.run('Rename building', renameBuildingCommand(this.doc, id, name, this.placeLib));
        return `${id}: ${name.trim()}`;
      }
      case 'savestyle': {
        // The card's Save as my style…: what the piece or building shows now, named, and worn by it at once.
        const id = target();
        const name = String(need(s.name, 'name'));
        const r = saveLookCommand(this.doc, id, name, lookIdFor(name, (x) => !!this.doc.lookDefs?.some((l) => l.id === x) || this.placeLib.packs.has(x)), this.placeLib);
        if ('error' in r) throw new Error(r.error);
        this.run(`Save style ${r.look.displayName}`, r.command);
        return `saved ${r.look.id} ("${r.look.displayName}")`;
      }
      case 'styletrim': {
        // My styles → Trim…: `band` and `cornice` a material's id or name, or one of the style's own (`role:trim`), `damp` light, medium or strong; null takes one out, what isn't named stays; `drop`: other kinds unticked.
        const name = String(need(s.style, 'style'));
        const look = this.doc.lookDefs?.find((l) => l.id === name || l.displayName === name);
        if (!look) throw new Error(`no style of your own "${name}" on this map: ${(this.doc.lookDefs ?? []).map((l) => l.id).join(', ') || 'none saved yet (savestyle)'}`);
        const made = (v: unknown): TrimLook | null | undefined => {
          if (v === undefined || v === null) return v as null | undefined;
          if (typeof v === 'string' && v.startsWith('role:')) return { role: oneOf('role', v.slice(5), SET_PIECE_MATERIAL_ROLES) };
          const m = coreMaterials.get(String(v)) ?? coreMaterials.all().find((x) => x.displayName === v);
          if (!m) throw new Error(`no material ${String(v)}`);
          return { material: m.id };
        };
        const damp = s.damp === undefined || s.damp === null ? (s.damp as null | undefined) : dampLook(oneOf('damp', s.damp, Object.keys(DAMP_SHADES) as DampShade[]));
        const next = withLookTrim(look, { frieze: made(s.band), damp, cornice: made(s.cornice) }, ((s.drop as unknown[] | undefined) ?? []).map((k) => oneOf('trim', k, TRIM_KINDS)));
        const cmd = updateLookCommand(this.doc, next);
        if (!cmd) throw new Error(`"${look.displayName}" has that trim already`);
        this.run(`Trim of ${look.displayName}`, cmd);
        return `trim of ${look.id}: ${Object.keys(next.building?.trim ?? {}).join(', ') || 'none'}`;
      }
      case 'dress': {
        // Its style, its materials by role, its paint and its hidden parts, as `dressBuilding` takes them.
        const id = target();
        const dress = this.dressOf(id, need(s.dress, 'dress'));
        this.run('Building style', dressBuildingCommand(this.doc, id, dress, this.placeLib));
        return `${id}: ${Object.keys(dress).join(', ')}`;
      }
      case 'seat': {
        // Placing: "free" (at `y` metres, or where it stands), or snapped to the ground: "average", "lowest" (a building).
        const id = this.seatedOf(target());
        const at = (s.at as string | undefined) ?? 'free';
        if (!['free', 'average', 'lowest'].includes(at)) throw new Error(`seat has no "${at}" (free, average, lowest)`);
        if (s.y !== undefined && (at !== 'free' || typeof s.y !== 'number' || !Number.isFinite(s.y))) throw new Error('`y` is a height in metres, and goes with "free" only');
        const seat: StructureSeat = at === 'free' ? { mode: 'free' } : { mode: 'snap', at: at as 'average' | 'lowest' };
        this.run('Placing', seatCommand(this.doc, id, seat, s.y as number | undefined, this.placeLib));
        const p = this.placement(id);
        return `${id}: ${at} at ${r2(p.z * 4 + (p.lift ?? 0))} m`;
      }
      case 'ground': {
        const id = this.buildingOf(target(), 'ground');
        const g = need(s.ground, 'ground') as StructureGround;
        if (!['fit', 'cut', 'none'].includes(g)) throw new Error(`ground has no "${String(g)}" (fit, cut, none)`);
        this.run('Ground', groundCommand(this.doc, id, g, this.placeLib));
        return `${id}: ground ${g}`;
      }
      case 'unique': {
        // One linked copy cut loose: a structure of its own, for the steps after it that are for this copy only.
        const id = this.buildingOf(target(), 'unique');
        const r = makeUniqueCommand(this.doc, id, this.placeLib);
        if ('error' in r) throw new Error(refusalWords('Make unique', r.error));
        this.run('Make unique', r.command);
        return `${id}: ${r.def.displayName} (${r.def.id})`;
      }
      case 'repeat': {
        // A wall's opening made again (`edge`, `how`: every, second, opposite, above), or things copied one way (`side`, `times`).
        if (s.edge !== undefined) {
          const [x, y, side] = s.edge as [number, number, MapEdge['side']];
          const how = need(s.how, 'how') as OpeningRepeat;
          if (!OPENING_REPEATS.includes(how)) throw new Error(`repeat has no "${String(how)}" (${OPENING_REPEATS.join(', ')})`);
          const r = repeatOpeningCommand(this.doc, { bay: [x, y], side }, Number(s.level ?? this.level), how, this.placeLib);
          this.run('Repeat', r);
          const { made, kept } = r as RepeatCount;
          return `${made} more${kept ? `, ${kept} kept` : ''}`;
        }
        const side = need(s.side, 'side') as MapEdge['side'];
        if (!['N', 'E', 'S', 'W'].includes(side)) throw new Error(`repeat goes N, E, S or W, not "${String(side)}"`);
        const r = repeatThingsCommand(this.doc, this.selOf(targets(), 'repeat'), side, Number(need(s.times, 'times')), this.placeLib, this.catalog);
        this.run('Repeat', r);
        const { made, stopped } = r as RepeatedThings;
        return `${made} more to the ${{ N: 'north', E: 'east', S: 'south', W: 'west' }[side]}${stopped ? `, then no room: ${stopped}` : ''}`;
      }
      case 'propgroup': {
        const at = need(s.at, 'at') as readonly [number, number];
        if (!Array.isArray(at) || at.length !== 2 || !at.every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error('`at` takes two numbers: x, z');
        return this.placePropGroup(need(s.piece, 'piece') as string, at[0], at[1], { turns: Number(s.turns ?? 0), free: s.free === true });
      }
      case 'dressroom': {
        // Dress room (docs/MAPMAKER_BLOCKS.md section 5, landing 7): the room at a place (`at`), or a rectangle drawn on the floor (`rect`).
        const four = s.rect as readonly number[] | undefined;
        const two = four ? undefined : (need(s.at, 'at') as readonly number[]);
        if (![four, two].some((v) => Array.isArray(v) && v.length === (four ? 4 : 2) && v.every((n) => typeof n === 'number' && Number.isFinite(n)))) throw new Error(four ? '`rect` takes four numbers: west, south, east, north' : '`at` takes two numbers: x, z');
        const y = Number(s.level ?? this.level) * this.doc.classicStructure.levelHeight;
        const view = this.viewDoc();
        const room = four ? drawnRoom(view, { x0: four[0]!, z0: four[1]!, x1: four[2]!, z1: four[3]! }, y) : anyRoomAt(this.doc, { x: two![0]!, y, z: two![1]! }, { view, library: this.placeLib, catalog: this.catalog });
        if (!room) throw new Error("Can't dress it: there is no room there");
        if ('error' in room) throw new Error(`Can't dress it: ${room.error}`);
        if (s.clear === true) {
          this.run('Clear room dressing', clearDressingCommand(this.doc, room));
          return 'cleared';
        }
        const type = need(s.as, 'as') as RoomType;
        if (!ROOM_TYPES.includes(type)) throw new Error(`no room type "${String(type)}" (${ROOM_TYPES.join(', ')})`);
        if (s.density !== undefined && !DRESS_DENSITIES.includes(s.density as DressDensity)) throw new Error(`no density "${String(s.density)}" (${DRESS_DENSITIES.join(', ')})`);
        const r = dressBuiltRoomCommand(this.doc, room, type, { roll: Number(s.roll ?? 0), library: this.placeLib, catalog: this.catalog, ...(s.density ? { density: s.density as DressDensity } : {}) });
        if ('error' in r) throw new Error(`Can't dress it: ${r.error}`);
        this.run('Dress room', r.command);
        return `${type}: ${r.count} props`;
      }
      case 'group': {
        const r = groupCommand(this.doc, this.selOf(targets(), 'group'), s.name as string | undefined);
        if ('error' in r) throw new Error(refusalWords('Group', r.error));
        this.run('Group', r.command);
        return `grouped ${groupThings(this.doc, r.group).length} as ${groupName(r.group)}`;
      }
      case 'ungroup': {
        const r = ungroupCommand(this.doc, this.selOf(targets(), 'ungroup'));
        if ('error' in r) throw new Error(refusalWords('Ungroup', r.error));
        this.run('Ungroup', r.command);
        return `${r.count} group${r.count === 1 ? '' : 's'} let go`;
      }
      default:
        throw new Error(`unknown step op "${s.op}"`);
    }
  }

  /** What a height can be set for: a building, or a piece without a tile (blocks, props and lights all rise together). */
  private seatedOf(id: string): string {
    return standsAtAnyHeight(this.onePieces.get(this.placement(id).piece)) ? id : this.buildingOf(id, 'seat');
  }

  /** A building's placement: the card's Ground is a building's only, and a piece with tiles has no height of its own (they stay on their level, so a lift would tear it). */
  private buildingOf(id: string, op: string): string {
    if (!this.onePieces.get(this.placement(id).piece)?.building) throw new Error(`${op}: Not a building`);
    return id;
  }

  /**
   * A `dress` step's change, read strictly. MapMaker's card offers only what there is; a list is typed by hand, and a
   * building in a material the game hasn't got makes a map that doesn't open again.
   */
  private dressOf(id: string, raw: unknown): BuildingDress {
    const FIELDS = ['style', 'storeys', 'roles', 'paint', 'hide'];
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`\`dress\` takes { ${FIELDS.join(', ')} }`);
    const odd = Object.keys(raw).find((k) => !FIELDS.includes(k));
    if (odd) throw new Error(`dress has no "${odd}" (${FIELDS.join(', ')})`);
    const dress = raw as BuildingDress;
    const styles = withMapLooks(this.doc, this.library).packs;
    for (const v of [dress.style, ...Object.values(dress.storeys ?? {})]) if (v && !styles.has(v)) throw new Error(`dress: the map has no style "${v}"`);
    const material = (m: string) => {
      if (!coreMaterials.get(m)) throw new Error(`dress: ${m} is not a material`);
    };
    // (Read as the file is read, so the map holds now what it holds once saved and opened: a tint left out is null.)
    const roles: Record<string, unknown> = {};
    for (const [role, v] of Object.entries(dress.roles ?? {})) {
      const read = v === null ? null : SetPieceRoleValues.strict().safeParse({ [role]: v });
      if (read && !read.success) throw new Error(`dress: roles.${role}: ${read.error.issues[0]!.message}`);
      roles[role] = read ? (read.data as Record<string, unknown>)[role] : null;
      if (typeof v === 'object' && v) material(v.material);
    }
    const parts = [...(dress.paint ?? []), ...(dress.hide ?? [])].flatMap((p) => p.at);
    if (parts.length) {
      const p = this.placement(id);
      const def = this.onePieces.get(p.piece);
      const b = def?.building;
      if (def && b) {
        // Every part it has or has had left out: standing alone, as this copy stands, and what it holds already.
        const { paint, hide, ...bare } = b;
        const known = new Set([...deriveBuilding(bare).addresses.flat(), ...(derivationOf(pieceAsItStands(this.one, this.onePieces, p) ?? def)?.addresses.flat() ?? []), ...Object.keys(paint ?? {}), ...(hide ?? [])]);
        const none = parts.find((at) => !known.has(at));
        if (none !== undefined) throw new Error(`dress: the building has no part "${none}"`);
      }
    }
    for (const { style } of dress.paint ?? []) if (style) material(style.material);
    return { ...dress, ...(dress.roles ? { roles: roles as BuildingDress['roles'] } : {}) };
  }

  /** The palette's prop: clicked on (x, z), its quick facing, then the inspector's X / Height / Z, Scale and Variant. */
  private placePropStep(s: MapStep, facing: (v: unknown) => number | null): string {
    const model = (s.pick as string).replace(/^prop:/, '');
    const id = this.placeProp(model, Number(s.x), Number(s.z));
    const f = facing(s.facing);
    if (f !== null) this.face(id, f);
    if (s.pos) this.setPosition(id, s.pos as (number | null)[], 'Move prop');
    this.fields(id, s);
    const e = this.doc.entities.find((x) => x.id === id)!;
    return `placed ${id} (${model}) at ${e.position.map(r2).join(', ')}`;
  }

  /** A light or block from its palette card: clicked on (x, z), its facing, then the inspector's X / Height / Z and rows. */
  private placeObjectStep(s: MapStep, facing: (v: unknown) => number | null): string {
    const key = (s.pick as string).replace(/^scenario:/, '');
    const pos = s.pos as (number | null)[] | undefined;
    const f = facing(s.facing);
    // A mover is several things laid out along its facing: it is put down turned. A light or block is turned afterwards.
    const laid = key.startsWith('mover:');
    const id = this.placeObject(key, Number(need((s.x as number | undefined) ?? pos?.[0], 'x')), Number(need((s.z as number | undefined) ?? pos?.[2], 'z')), laid ? (f ?? 0) : 0);
    if (f !== null && !laid) this.face(id, f);
    if (pos) this.setPosition(id, pos, 'Move object');
    this.fields(id, s);
    if (key === 'door') this.looseDoor(id, (s.door ?? {}) as Parameters<MapActions['looseDoor']>[1]);
    const e = this.doc.entities.find((x) => x.id === id)!;
    return `placed ${id} (${key}) at ${e.position.map(r2).join(', ')}`;
  }

  /**
   * An entity's inspector rows a step names: `fields` (a prop's Scale; a block's Width, Thickness, Depth, Pitch, Roll; a
   * light's Brightness, Reach, Area radius, Blinks, Colour; a jump pad's Launch up, Push forward) and `rowSelects` / `selects` (a prop's Variant, a block's
   * Material, a light's Fixture and Area).
   */
  private fields(id: string, s: MapStep): void {
    for (const [label, value] of Object.entries((s.fields ?? {}) as Record<string, number | string>)) {
      const e = this.doc.entities.find((x) => x.id === id);
      const row = e && entityRow(e, label);
      if (e?.kind === 'light' && label === 'Colour') {
        this.setLightColour(id, String(value));
        continue;
      }
      if (label !== 'Scale' && !row) throw new Error(`field ${label}: no headless field`);
      if (!Number.isFinite(Number(value))) throw new Error(`field ${label}: ${String(value)} is not a number`);
      if (row) this.updateEntity(id, `Set ${row.label.toLowerCase()}`, row.typed(e, Number(value)));
      else this.setScale(id, Number(value));
    }
    for (const [label, value] of Object.entries({ ...((s.rowSelects ?? {}) as Record<string, string>), ...((s.selects ?? {}) as Record<string, string>) })) {
      if (label === 'Variant' || label.endsWith('Variant')) this.setVariant(id, value);
      else if (label === 'Material' || label === '#ed-block-material') this.setBlockMaterial(id, value);
      else if (label === 'Fixture' || label === 'Area') this.setLightKind(id, label.toLowerCase() as 'fixture' | 'area', value);
      else throw new Error(`select ${label}: no headless field`);
    }
  }
}

/** Why a piece of the two old asset packs isn't put down anew (content/legacy-packs.json). */
const oldPackWords = (name: string | undefined, id: string): string => `${name ?? id} (${id}) comes from an old asset pack we no longer build with: take a piece of ours (maps that have one keep it)`;

const SIDE_NAMES = ['N', 'E', 'S', 'W'] as const;
/** What a step names, where it is one of the names there are; else it is refused with them (MapMaker offers only those: any other would stand in a map that can't be drawn or opened). */
function oneOf<T extends string>(what: string, v: unknown, names: readonly T[]): T {
  if (!(names as readonly unknown[]).includes(v)) throw new Error(`no ${what} "${String(v)}": ${names.join(', ')}`);
  return v as T;
}
function need<T>(v: T | undefined | null, what: string): T {
  if (v === undefined || v === null) throw new Error(`the step needs \`${what}\``);
  return v;
}


/** Turn quarters to radians (a set piece's or tile's facing). */
export const quarterYaw = (q: number): number => q * QUARTER;
