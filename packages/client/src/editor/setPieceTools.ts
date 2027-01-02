import {
  asOne,
  buildingRefusal,
  addSetPieceDefCommand,
  bringLooksCommand,
  applyCommand,
  applyLookCommand,
  changeStyleCommand,
  storeyName,
  copiesThatDiffer,
  dressBuildingCommand,
  dressCopyCommand,
  ownLooks,
  buildMapGeometry,
  checkSetPieceDefinition,
  checkSetPiecePlacement,
  coreCatalog,
  coreMaterials,
  coreThemes,
  DOOR_STYLE_LABELS,
  DOOR_STYLES,
  entityLabel,
  explodeSetPieceCommand,
  FACADE_LABELS,
  FACADES,
  getProp,
  isMyLook,
  styleGroups,
  isBuilding,
  isPropGroup,
  propGroupUnknown,
  buildingSize,
  buildingDefinition,
  renameBuildingCommand,
  setRoofCommand,
  plinthCommand,
  PLINTH_HEIGHTS,
  setRuleCommand,
  digBasementCommand,
  stairKindCommand,
  sameExitKinds,
  STAIR_KIND_LABELS,
  STAIR_LOOKS,
  STAIR_LOOK_LABELS,
  stairOptionKinds,
  stairOptionsCommand,
  ROOF_KINDS,
  ROOF_LABELS,
  whyThisShape,
  placedChecks,
  toMap,
  bayName,
  type BuildingStair,
  setPostsCommand,
  postLookOf,
  POST_LOOK_LABELS,
  BUILD_POSTS,
  type BuildingData,
  type PostLook,
  lookAsPack,
  lookIdFor,
  lookLossNote,
  lookUses,
  renameLookCommand,
  saveLookCommand,
  GLASS_KIND_LABELS,
  GLASS_KINDS,
  levelName,
  madeAnew,
  mirrorSetPieceCommand,
  mirroredWords,
  placementCells,
  placementPack,
  placementOptions,
  partInPlay,
  placeSetPieceCommand,
  replaceBlocksCommand,
  replaceableBlocks,
  type Replaceable,
  placementWithOption,
  placementWithPart,
  otherInLibrary,
  useLibraryPieceCommand,
  replaceTilesWithSetPieceCommand,
  SET_PIECE_MATERIAL_ROLES,
  roleTakesGround,
  setPieceFootprint,
  setPieceFromSelection,
  setPieceMirrorRefusal,
  setPieceParts,
  setPiecePortStates,
  updateSetPieceCommand,
  withCopyLook,
  withMapLooks,
  DEFAULT_GROUND,
  DEFAULT_SEAT,
  GROUND_LABELS,
  ROLE_LABELS,
  bakeGroundCommand,
  copyRowText,
  groundCommand,
  makeUniqueCommand,
  isStructureCopy,
  placeStructureCommand,
  rotateXZ,
  seatCommand,
  seatLabel,
  snapHeight,
  standsAtAnyHeight,
  structureCopyRows,
  newerInLibrary,
  updateStructureCommand,
  structureDatum,
  structureIssues,
  structurePlacement,
  piecesFor,
  parseBay,
  type StructureGround,
  withStorableFront,
  trimLost,
  type StructureSeat,
  type DoorStyle,
  type EditCommand,
  type GlassKind,
  type MapDocument,
  type Selection,
  type SetPieceDefinition,
  type SetPieceLibrary,
  type SetPieceLookDef,
  type SetPiecePlacement,
  type SetPieceRolePack,
  type SetPieceRole,
  type SurfaceStyle,
  type WorldBox
} from '@tiletrigger/shared';
import { CLEAR_OWN, DIFFERS, DIFFERS_SAYS, linkedLine, ownLooksSay } from './copyCard.ts';
import { afterUnique, type CopyChange, type CopyControl } from './copyScope.ts';
import type { EditorApp } from './editorApp.ts';
import { $, button, h2, idLine, numberInput, plural, row, small, text } from './editorDom.ts';
import { PIECE_PART_KINDS, isMaterialRole, rolesUsed } from './editorParts.ts';
import { definitionEditRows } from './setPieceDefEdit.ts';
import { type PieceOutline } from './editorView.ts';
import { buildingBays } from './footprintOutline.ts';
import {
  setPieceFamilyLabel,
  setPieceFamilyOrder,
  themeStylePacks
} from './paletteCatalog.ts';
import {
  deleteLook,
  deleteLookQuestion,
  deleteSetPiece,
  exportSetPiece,
  importSetPieceFile,
  keepLooksOf,
  listLooks,
  listSetPieces,
  renameLook,
  saveLook,
  saveSetPiece,
  setPieceLibraryHasRoom,
  lookLibraryHasRoom,
  SET_PIECES_FULL,
  LOOKS_FULL,
  saveImportedSetPieces
} from './storage.ts';

/** A piece of your own's id from its name. */
const localSlug = (name: string, none = 'piece'): string => `local.${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || none}`;

/** (DYERS-TOOLS B) What "Put it here, in place of the blocks" does with what is selected, in words; `others`: things that are no blocks. */
export function replaceWords({ blocks, stay }: Replaceable, others: number): string {
  const left = [
    [stay.named.length, 'with a name'],
    [stay.used.length, 'that logic, a mover or something else on the map uses'],
    [stay.locked.length, 'locked'],
  ] as const;
  const kept = left.filter(([n]) => n).map(([n, why]) => `${n} ${why}`);
  if (others) kept.push(`${plural(others, 'thing')} that ${others === 1 ? 'is no block' : 'are no blocks'}`);
  return `Replaces ${plural(blocks.length, 'block')} by one copy of the piece on the same spot, one undo step.${kept.length ? ` Left alone, and not in the piece: ${kept.join(', ')}.` : ''}`;
}

/** Set pieces: placing them (the ghost, its ports, the look), the Set pieces palette and the player's own pieces, saving a selection as a piece, exploding one and the set piece inspector (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class SetPieceTools {
  constructor(readonly app: EditorApp) {}
  /** Buildings whose "Why this shape?" panel is open (it stays open as the card redraws after a switch). */
  private readonly whyOpen = new Set<string>();

  /** The player's own set pieces (their library in this browser, storage.ts), by id; `myPiecesRev` counts changes. */
  myPieces = new Map<string, SetPieceDefinition>();
  myPiecesRev = 0;
  /** The look the set piece tool places in (a role pack id; '' the map theme's). */
  pieceLook = '';

  /** How a structure is placed (docs/STRUCTURE_DESIGNER.md section 4): Snap · average (default) or lowest, or Free at `freeDatum`. */
  structSeat: StructureSeat = DEFAULT_SEAT;
  /** How the ground meets a structure placed: Fit (default), Cut or Leave. */
  structGround: StructureGround = DEFAULT_GROUND;
  /** Free: the datum's height (m). */
  freeDatum = 0;

  /** The pieces MapMaker can place: the shipped ones and the player's own (their library), with the role packs. */
  placeLibCache: { rev: number; lib: SetPieceLibrary } | null = null;

  /** Your own looks (your library in this browser, storage.ts; painting Phase 5), by id; `myLooksRev` counts changes. */
  myLooks = new Map<string, SetPieceLookDef>();
  myLooksRev = 0;

  /** The looks the map's pieces are drawn in: the shipped role packs and the map's own looks (`lookDefs`). */
  get lookLib(): SetPieceLibrary {
    return withMapLooks(this.app.doc, this.app.setPieceLib);
  }

  /**
   * The looks MapMaker offers: the shipped ones, your library's (as you saved them: a piece put in one carries that
   * copy into the map) and the map's own that aren't in your library.
   */
  get pickLib(): SetPieceLibrary {
    const looks = this.app.doc.lookDefs;
    if (this.pickLibCache?.rev !== this.myLooksRev || this.pickLibCache.looks !== looks) {
      const packs = new Map<string, SetPieceRolePack>(this.app.setPieceLib.packs);
      for (const l of this.myLooks.values()) if (!packs.has(l.id)) packs.set(l.id, lookAsPack(l));
      for (const l of looks ?? []) if (!packs.has(l.id)) packs.set(l.id, lookAsPack(l));
      this.pickLibCache = { rev: this.myLooksRev, looks, lib: { pieces: this.app.setPieceLib.pieces, packs } };
    }
    return this.pickLibCache.lib;
  }
  pickLibCache: { rev: number; looks: readonly SetPieceLookDef[] | undefined; lib: SetPieceLibrary } | null = null;

  /** A look of yours by id: your library's copy, else the map's. */
  myLook(id: string): SetPieceLookDef | undefined {
    return this.myLooks.get(id) ?? this.app.doc.lookDefs?.find((l) => l.id === id);
  }

  /** Replace all of a tile with a set piece (a retired tile's own replacement, or any), one undo step, and select them. */
  replaceTiles(tile: string, piece: string): void {
    const r = replaceTilesWithSetPieceCommand(this.app.doc, tile, piece, coreCatalog, this.app.setPieceLib);
    if (!this.app.run('Replace all', 'error' in r ? r : r.command) || 'error' in r) return;
    this.app.setSelection({ tiles: [], entities: [], setPieces: r.placements.map((p) => p.id) });
    this.app.toast(`Replaced ${r.placements.length} ${coreCatalog.get(tile)?.displayName ?? tile} with ${this.app.pieceDef(r.placements[0]!.piece)?.displayName ?? r.placements[0]!.piece}`);
  }

  /** A placement as MapMaker outlines it: its footprint, and its ports, each flagged when a wall stands in it. */
  pieceOutline(p: SetPiecePlacement): PieceOutline | null {
    const def = this.app.pieceDef(p.piece);
    if (!def) return null;
    const ports = setPiecePortStates(p, def, this.app.mapBoxes()).map((s) => ({ x: s.x, y: s.y, z: s.z, side: s.side, kind: s.kind, closed: s.closed, blocked: !!s.blockedBy }));
    return { id: p.id, cells: setPieceFootprint(p, def), bays: buildingBays(p, def), ...(p.lift ? { lift: p.lift } : {}), ports };
  }

  /** A placement's map bays when it is a building (its outline goes round them), else null. */
  pieceBays(id: string): [number, number, number][] | null {
    const p = this.app.placementOf(id);
    const def = p && this.app.pieceDef(p.piece);
    return p && def ? buildingBays(p, def) : null;
  }

  /**
   * A placement's own collision as it would be built where it stands (its sides resolved against the tiles round it:
   * a port that meets one becomes a doorway), for the ghost's ports: the piece and its neighbours alone, not the map.
   */
  ownBoxes(p: SetPiecePlacement, def: SetPieceDefinition): WorldBox[] {
    const view = this.app.viewDoc;
    const parts = setPieceParts(p, def, view.classicStructure.theme, this.pickLib);
    const near = new Set<string>();
    for (const [x, y, z] of setPieceFootprint(p, def)) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) near.add(`${x + dx},${y + dy},${z}`);
    const neighbours = view.classicStructure.tiles.filter((t) => (placementCells(t) ?? []).some(([x, y, z]) => near.has(`${x},${y},${z}`)));
    const alone: MapDocument = { ...view, terrain: null, bounds: null, classicStructure: { ...view.classicStructure, tiles: [...parts.tiles, ...neighbours] }, entities: parts.entities.filter((e) => e.kind === 'block') };
    const mine = new Set([...parts.tiles.map((t) => t.id), ...parts.entities.map((e) => e.id)]);
    return buildMapGeometry(alone).filter((b) => mine.has(b.sourceId));
  }

  /** What blocks a port, in words (a tile's wall, a block, another set piece). */
  blockerName(sourceId: string): string {
    const placement = this.app.expansion.partOf.get(sourceId);
    if (placement) {
      const p = this.app.placementOf(placement);
      return `the ${(p && this.app.pieceDef(p.piece)?.displayName) ?? 'set piece'}`;
    }
    const tile = this.app.doc.classicStructure.tiles.find((t) => t.id === sourceId);
    if (tile) return `the ${coreCatalog.get(tile.tile)?.displayName ?? 'tile'}'s wall`;
    const e = this.app.doc.entities.find((x) => x.id === sourceId);
    if (e?.kind === 'block') return `a block (${(e.material && coreMaterials.get(e.material)?.displayName) ?? 'theme'}${e.name ? `, ${e.name}` : ''})`;
    return e ? entityLabel(this.app.doc, e) : 'something';
  }

  /** A port in words: "the door on the east side (Level 1)". */
  portName(s: { side: string; z: number; kind: string }): string {
    const side = ({ N: 'north', E: 'east', S: 'south', W: 'west' } as Record<string, string>)[s.side];
    return `the ${s.kind === 'door' ? 'door' : 'opening'} on the ${side} side (${levelName(s.z)})`;
  }

  /** A set piece in a few words (hover card, inspector): its size and levels, its look, its turn and mirror, its ports. */
  pieceLines(def: SetPieceDefinition, p: Pick<SetPiecePlacement, 'rotation' | 'mirror' | 'pack'>): string[] {
    const span = (i: 0 | 1) => Math.max(...def.footprint.cells.map((c) => c[i])) - Math.min(...def.footprint.cells.map((c) => c[i])) + 1;
    const levels = def.footprint.levels[1] - def.footprint.levels[0] + 1;
    const theme = this.app.doc.classicStructure.theme;
    const pack = placementPack(p, theme, this.pickLib, def);
    // (v69) A building's own style counts as its look, as a copy's does.
    const named = p.pack ?? def.building?.style;
    const look = pack ? `${pack.displayName}${named ? (isMyLook(named) ? ' (your style)' : '') : " (the map theme's)"}` : `${coreThemes.get(theme)?.displayName ?? theme} (theme)`;
    // A building in its own words: bays and storeys (the house walkthrough: a 4 × 3 bay, two-storey house read "2 × 2 cells · 3 levels").
    const bld = isBuilding(def) ? buildingSize(def.building) : null;
    const floors = bld ? def.building!.storeys.filter((q) => q.bays.length).length : 0;
    const sizeLine = bld ? `${bld.width} × ${bld.depth} bays (${bld.width * 4} × ${bld.depth * 4} m) · ${floors} storey${floors === 1 ? '' : 's'}` : `${span(0)} × ${span(1)} cells · ${levels} level${levels === 1 ? '' : 's'}`;
    return [sizeLine, `Style: ${look}`, `Turned ${p.rotation * 90}°${p.mirror ? ' · mirrored' : ''} · ${def.ports.length} port${def.ports.length === 1 ? '' : 's'}`];
  }

  /** The look a set piece is placed in: the tool's (a role pack), or none (the map theme's). */
  lookFor(): string {
    return this.pieceLook && this.pickLib.packs.has(this.pieceLook) ? this.pieceLook : '';
  }

  /** Place a set piece as one, at anchor cell (x, y) on level z, turned (R), mirrored (M) and in the tool's look. */
  placeSetPiece(piece: string, x: number, y: number, z: number): void {
    const def = this.app.pieceDef(piece);
    if (!def) return this.app.toast(`Unknown set piece ${piece}`, true);
    if (isBuilding(def)) return this.placeStructure(def);
    const look = this.lookFor();
    // A piece of the player's own goes into the map with it: the map carries its definition, so it plays anywhere. One
    // the map has already stays as it is there, whatever your library holds by now (as a structure does): that version
    // is the one shown, checked and placed, and the copies that stand keep it.
    const own = this.myPieces.get(piece);
    const inMap = this.app.oneDoc.setPieceDefs?.find((d) => d.id === piece);
    const defCmd = own && !inMap ? addSetPieceDefCommand(this.app.doc, own) : null;
    if (defCmd && 'error' in defCmd) return this.app.toast(defCmd.error, true);
    const r = placeSetPieceCommand(this.app.doc, piece, x, y, z, this.app.rotation, { mirror: this.app.pieceMirror, ...(look ? { pack: look } : {}), library: this.app.placeLib });
    if ('error' in r) return this.app.toast(`Can't place ${def.displayName}: ${r.error}`, true);
    // A look of your own goes into the map with it (your library's copy), as the piece's definition does.
    const lookCmd = isMyLook(look) ? applyLookCommand(applyCommand(this.app.doc, r.command), [r.placement.id], look, { look: this.myLooks.get(look), library: this.app.setPieceLib }) : null;
    if (lookCmd && 'error' in lookCmd) return this.app.toast(lookCmd.error, true);
    const commands = [...(defCmd ? [defCmd] : []), r.command, ...(lookCmd ? [lookCmd] : [])];
    if (this.app.run(`Place ${def.displayName}`, commands.length > 1 ? { kind: 'batch', commands } : r.command)) this.app.setSelection({ tiles: [], entities: [], setPieces: [r.placement.id] });
  }

  /**
   * Where a structure would go under the pointer (docs/STRUCTURE_DESIGNER.md section 4): its ground storey's middle
   * under it, on the 4 m bay grid, turned (R), seated by the placing choice (Snap from the ground as made, or Free).
   */
  structureHere(def: SetPieceDefinition & { building: BuildingData }): SetPiecePlacement | null {
    const cell = this.app.hoverCell;
    if (!cell) return null;
    const cs = this.app.doc.classicStructure.cellSize;
    const B = cs / 2;
    const pt = this.app.hoverPoint ?? { x: cell[0] * cs, z: cell[1] * cs };
    const ground = def.building.storeys.find((s) => s.z === 0 && s.bays.length) ?? def.building.storeys.find((s) => s.bays.length)!;
    const bays = ground.bays.map(parseBay);
    const cx = ((Math.min(...bays.map((b) => b[0])) - 1) * B + Math.max(...bays.map((b) => b[0])) * B) / 2;
    const cz = ((Math.min(...bays.map((b) => b[1])) - 1) * B + Math.max(...bays.map((b) => b[1])) * B) / 2;
    const [rx, rz] = rotateXZ(cx, cz, this.app.rotation);
    const nx = Math.round((pt.x - rx) / B);
    const nz = Math.round((pt.z - rz) / B);
    const x = Math.floor(nx / 2);
    const y = Math.floor(nz / 2);
    const look = this.lookFor();
    return structurePlacement(this.app.doc, def, { x, y, bay: [nx - 2 * x, nz - 2 * y], rotation: this.app.rotation, seat: this.structSeat, ground: this.structGround, datum: this.structSeat.mode === 'free' ? this.freeDatum : this.app.level * 4, ...(look ? { pack: look } : {}) }, 'ghost_piece');
  }

  /** The placing card's line: "Snap · average · ground level 7.40 m (ground here 5.9–8.8 m) · Ground: Fit". */
  structureCard(def: SetPieceDefinition & { building: BuildingData }, p: SetPiecePlacement): string {
    const t = this.app.doc.terrain;
    const h = t ? snapHeight(t, p, def, 'average') : null;
    const here = h ? ` (ground here ${h.low.toFixed(1)}–${h.high.toFixed(1)} m)` : '';
    return `${seatLabel(p.seat)} · ground level ${structureDatum(p).toFixed(2)} m${here} · Ground: ${GROUND_LABELS[p.ground ?? 'none']}`;
  }

  /** PgUp/PgDn while placing a structure Free: its height ±4 m. False when not placing one Free. */
  freeStep(by: number): boolean {
    const t = this.app.tool;
    const def = t.kind === 'setpiece' ? this.app.pieceDef(t.piece) : undefined;
    if (!def || !isBuilding(def) || this.structSeat.mode !== 'free') return false;
    this.freeDatum = Math.round((this.freeDatum + by) * 100) / 100;
    this.renderPieceInfo();
    this.app.hover.updateHover();
    return true;
  }

  /** Place a linked copy of a structure where the ghost is (keep clicking for more; Esc stops): one undo step, its definition into the map with it. */
  placeStructure(def: SetPieceDefinition & { building: BuildingData }): void {
    const at = this.structureHere(def);
    if (!at) return;
    const { id: _ghost, ...where } = at;
    void _ghost;
    const r = placeStructureCommand(this.app.doc, def, { x: where.x, y: where.y, bay: where.bay, rotation: where.rotation, seat: this.structSeat, ground: this.structGround, datum: structureDatum(at), ...(where.pack ? { pack: where.pack } : {}) }, this.app.placeLib);
    if ('error' in r) return this.app.toast(`Can't place ${def.displayName}: ${r.error}`, true);
    const own = this.myPieces.get(def.id);
    const inMap = this.app.oneDoc.setPieceDefs?.find((d) => d.id === def.id);
    // A structure from your library goes into the map with it (the map plays anywhere); the map's own copy stays as it is (question 4a).
    const defCmd = own && !inMap ? addSetPieceDefCommand(this.app.doc, own) : null;
    if (defCmd && 'error' in defCmd) return this.app.toast(defCmd.error, true);
    // So do the styles of your own it wears, where the map hasn't got them.
    const lookCmd = bringLooksCommand(this.app.doc, inMap ?? def, this.myLooks.values());
    if (lookCmd && 'error' in lookCmd) return this.app.toast(`Can't place ${def.displayName}: ${lookCmd.error}`, true);
    const n = (this.app.oneDoc.setPieces ?? []).filter((p) => p.piece === def.id).length + 1;
    const commands = [...(defCmd ? [defCmd] : []), ...(lookCmd ? [lookCmd] : []), r.command];
    if (this.app.run(`Place ${def.displayName}`, commands.length > 1 ? { kind: 'batch', commands } : r.command)) {
      this.app.setSelection({ tiles: [], entities: [], setPieces: [r.placement.id] });
      this.app.toast(`Placed ${def.displayName} (copy ${n}, linked) · ${seatLabel(r.placement.seat)} at ${structureDatum(r.placement).toFixed(2)} m · Ground: ${GROUND_LABELS[r.placement.ground ?? 'none']}`);
    }
  }

  /** Explode to tiles: the placement becomes its parts, ordinary pieces to edit (one undo step), and they are selected. */
  explode(id: string): void {
    const p = this.app.placementOf(id);
    const name = (p && this.app.pieceDef(p.piece)?.displayName) ?? 'set piece';
    const r = explodeSetPieceCommand(this.app.doc, id);
    if ('error' in r) return this.app.toast(`Can't explode: ${r.error}`, true);
    if (!this.app.run(`Explode ${name}`, r.command)) return;
    this.app.setSelection(r.selection);
    this.app.toast(`${name} exploded into ${r.selection.tiles.length + r.selection.entities.length} ordinary parts${r.note ? ` · ${r.note}` : ''} · Ctrl+Z puts it back`);
  }

  /**
   * The set piece tool's ghost: the whole piece at the hovered cell in its look, its footprint and ports outlined green
   * where it fits and red where it doesn't (the hover card and status line say why: checkSetPiecePlacement), and any
   * port a wall stands in red.
   */
  updatePieceGhost(): void {
    const t = this.app.tool;
    const cell = this.app.hoverCell;
    const def = t.kind === 'setpiece' ? this.app.pieceDef(t.piece) : undefined;
    if (this.app.looking || !cell || !def || t.kind !== 'setpiece') {
      this.app.pieceHover = null;
      this.app.view.setPieceGhost(this.app.doc, null, () => ({ tiles: [], entities: [] }), null, true, null);
      return;
    }
    if (isBuilding(def)) return this.updateStructureGhost(def);
    const look = this.lookFor();
    const placement: SetPiecePlacement = { id: 'ghost_piece', piece: t.piece, x: cell[0], y: cell[1], z: this.app.level, rotation: this.app.rotation, mirror: this.app.pieceMirror, ...(look ? { pack: look } : {}) };
    const check = checkSetPiecePlacement(this.app.doc, [placement], [], coreCatalog, this.app.placeLib);
    // Its ports against the map, and against its own walls as they'd be built here (worked out once per cell).
    const at = `${t.piece}:${this.app.rotation}:${this.app.pieceMirror}:${cell.join(',')}:${this.app.history.revision}:${this.myPiecesRev}`;
    if (this.ghostPorts?.at !== at) this.ghostPorts = { at, states: setPiecePortStates(placement, def, [...this.app.mapBoxes(), ...this.ownBoxes(placement, def)]) };
    const ports = this.ghostPorts.states;
    this.app.pieceHover = { def, placement, ok: check.ok, reason: check.ok ? '' : check.reason, short: check.ok ? '' : check.short, blocked: ports.filter((s) => s.blockedBy).length };
    const theme = this.app.doc.classicStructure.theme;
    // Built once per piece (as this map has it now), turn, mirror and look (at the grid's origin) and moved with the pointer.
    const key = `${t.piece}:${this.versionOf(def)}:${this.app.rotation}:${this.app.pieceMirror}:${look}:${theme}:${this.myLooksRev}`;
    const atOrigin = { ...placement, x: 0, y: 0, z: 0 };
    this.app.view.setPieceGhost(this.app.doc, key, () => setPieceParts(atOrigin, def, theme, this.pickLib), [cell[0], cell[1], this.app.level], check.ok, {
      cells: setPieceFootprint(placement, def),
      ports: ports.map((s) => ({ x: s.x, y: s.y, z: s.z, side: s.side, kind: s.kind, closed: s.closed, blocked: !!s.blockedBy })),
    });
  }

  /**
   * A structure's ghost (section 4): the whole structure see-through, its ground storey's middle under the pointer,
   * standing where it would land (Snap's height from the corners only: no terrain work per move), with its height card.
   * Built once per structure, turn and look, and moved (its bay offset and lift too) with the pointer.
   */
  updateStructureGhost(def: SetPieceDefinition & { building: BuildingData }): void {
    const placement = this.structureHere(def);
    if (!placement) {
      this.app.pieceHover = null;
      this.app.view.setPieceGhost(this.app.doc, null, () => ({ tiles: [], entities: [] }), null, true, null);
      return;
    }
    const check = checkSetPiecePlacement(this.app.doc, [placement], [], coreCatalog, this.app.placeLib);
    this.app.pieceHover = { def, placement, ok: check.ok, reason: check.ok ? '' : check.reason, short: check.ok ? '' : check.short, blocked: 0, card: this.structureCard(def, placement) };
    const theme = this.app.doc.classicStructure.theme;
    const look = placement.pack ?? def.building?.style ?? '';
    const key = `${def.id}:${this.app.rotation}:${look}:${theme}:${this.myPiecesRev}:${this.myLooksRev}:${JSON.stringify(def.building).length}`;
    const { bay: _b, lift: _l, ...rest } = placement;
    void _b;
    void _l;
    const atOrigin = { ...rest, x: 0, y: 0, z: 0 };
    const [ox, oy] = placement.bay ?? [0, 0];
    this.app.view.setPieceGhost(this.app.doc, key, () => setPieceParts(atOrigin, def, theme, this.pickLib), [placement.x + ox / 2, placement.y + oy / 2, placement.z + (placement.lift ?? 0) / 4], check.ok, {
      cells: setPieceFootprint(placement, def),
      ports: [],
    });
  }

  /** The ghost's ports, and the cell, turn and document version they were worked out for. */
  ghostPorts: { at: string; states: ReturnType<typeof setPiecePortStates> } | null = null;

  /** Each definition's number (versionOf). */
  private versions = new WeakMap<SetPieceDefinition, number>();
  private lastVersion = 0;

  /** A number for a piece's definition as it stands: an edit makes another one, and undo brings back the one before, with its number. */
  versionOf(def: SetPieceDefinition): number {
    const n = this.versions.get(def) ?? ++this.lastVersion;
    this.versions.set(def, n);
    return n;
  }

  // ---------------------------------------------------------------- set pieces: the palette tab and your library

  /** "My set pieces": the grid, the palette keys of its cards, and what it was drawn for. */
  mineGrid?: HTMLElement;
  mineKeys: string[] = [];
  mineKey = '';

  /**
   * The Set pieces tab: a panel for the piece being placed (its look, turn and mirror; your own piece's Export and
   * Delete), the shipped pieces by family (their pictures from the palette atlas), then your own (this browser's
   * library) and the map's own, with Save selection as set piece and Import.
   */
  buildSetPiecePalette(): void {
    const pane = $('ed-setpieces');
    const info = document.createElement('div');
    info.id = 'ed-sp-info';
    info.className = 'ed-sp-info';
    pane.append(info);
    // My structures (docs/STRUCTURE_DESIGNER.md section 4): every building this map or your library has, to place
    // linked copies of (Snap or Free, the ground Fit, Cut or Left). Every building already is a structure (question 8a).
    this.structGrid = this.app.palette.group(pane, 'setpieces:structures', 'My structures', {
      open: true,
      note: "Buildings made with the Build tool (this map's and your saved ones). Pick one and click the map: a linked copy, snapped to the ground (R turns it). Every copy changes together.",
    });
    this.structGrid.id = 'ed-structures';
    const families = new Map<string, SetPieceDefinition[]>();
    // (Prop groups have their cards in Dress → Props: propGroupTools.ts.)
    for (const def of this.app.setPieceLib.pieces.values()) if (!isPropGroup(def)) families.set(def.family, [...(families.get(def.family) ?? []), def]);
    const order = [...families].sort(([a], [b]) => setPieceFamilyOrder(a) - setPieceFamilyOrder(b) || (a < b ? -1 : a > b ? 1 : 0));
    order.forEach(([family, defs], i) => {
      const grid = this.app.palette.group(pane, `setpieces:${family}`, setPieceFamilyLabel(family), { open: i < 2 });
      for (const def of defs) this.setPieceButton(grid, def);
    });
    this.mineGrid = this.app.palette.group(pane, 'setpieces:custom', setPieceFamilyLabel('custom'), {
      note: 'Your own pieces, kept in this browser next to your maps. Make one: drag a box over tiles, blocks and props with Select (on empty ground), then Save as set piece…',
    });
    const actions = document.createElement('div');
    actions.className = 'ed-row ed-sp-actions';
    const save = button('Save selection as set piece…', () => this.saveSelectionDialog());
    save.id = 'ed-sp-save';
    save.title = 'Make a set piece of what is selected (tiles, blocks, props, doors, ladders and lights), for your library';
    save.disabled = true;
    const imp = button('Import…', () => $('ed-sp-import-file').click());
    imp.id = 'ed-sp-import';
    imp.title = 'Add set pieces from a file someone exported (a .setpiece.json file): checked before they go in';
    actions.append(save, imp);
    this.mineGrid.after(actions);
    // (MapMaker 3.2) My styles (the "My looks" list that was here) live in Dress → Styles, with the other style cards.
    $<HTMLInputElement>('ed-sp-import-file').addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      input.value = '';
      if (file) void this.importSetPieces(file);
    });
    this.loadMyPieces();
    this.loadMyLooks();
    this.renderPieceInfo();
  }

  /** A set piece's card: its picture (the palette atlas; runtime for your own), its name, what it is on hover. */
  setPieceButton(grid: HTMLElement, def: SetPieceDefinition, where: 'shipped' | 'mine' | 'map' = 'shipped'): HTMLElement {
    const b = document.createElement('button');
    b.className = 'tile-btn sp-btn';
    b.dataset.tool = `setpiece:${def.id}`;
    const span = (i: 0 | 1) => Math.max(...def.footprint.cells.map((c) => c[i])) - Math.min(...def.footprint.cells.map((c) => c[i])) + 1;
    const levels = def.footprint.levels[1] - def.footprint.levels[0] + 1;
    const looks = def.packs.map((id) => this.app.setPieceLib.packs.get(id)?.displayName ?? id);
    const whose = where === 'mine' ? `\nYours (this browser)${this.libraryOffer(def.id) ? "\nThis map has its own version of it: the one you place here" : ''}` : where === 'map' ? "\nThis map's own (not in your library)" : '';
    b.title = `${def.displayName}\n${def.blurb ?? ''}\n${span(0)} × ${span(1)} cells · ${levels} level${levels === 1 ? '' : 's'} · ${def.ports.length} ports${def.mirror === 'none' ? ' · turns, no mirror' : ''}${looks.length ? `\nStyles: ${looks.join(', ')}` : ''}${whose}`.replace(/\n+/g, '\n').trim();
    b.append(document.createTextNode(def.displayName));
    b.addEventListener('click', () => this.app.setTool({ kind: 'setpiece', piece: def.id }));
    grid.append(b);
    this.app.palette.register(b, {
      key: b.dataset.tool,
      name: def.displayName,
      tags: `set piece setpiece ${def.family} ${def.category} ${def.blurb ?? ''} ${looks.join(' ')} ${where === 'shipped' ? '' : 'my own custom saved'}`,
      picture: true,
    });
    return b;
  }

  /** Read the player's library (storage.ts) and redraw "My set pieces". */
  loadMyPieces(): void {
    this.myPieces = new Map(listSetPieces().map((s) => [s.def.id, s.def]));
    this.myPiecesRev++;
    this.renderMyPieces(true);
    this.app.propGroups.render();
  }

  /** "My structures": the grid and what it was drawn for. */
  structGrid?: HTMLElement;
  structKey = '';

  /**
   * My structures: + New structure (the Structure Designer), then the map's own buildings, your library's and the
   * shipped ones not in the map, each with its picture (drawn from the structure itself, at its saved thumbnail angle)
   * and how many copies the map has; "Update to rev N" where your library's copy is newer (it never changes by itself).
   * Right-click a card: Edit in designer, Update.
   */
  renderStructures(force = false): void {
    const grid = this.structGrid;
    if (!grid) return;
    // (While the designer is open, the map's: the designer's scratch map is not the map.)
    const map = asOne(this.app.designer.mapDoc, this.app.placeLib);
    const seen = new Set<string>();
    const defs: SetPieceDefinition[] = [];
    for (const d of [...(map.setPieceDefs ?? []), ...this.myPieces.values(), ...this.app.setPieceLib.pieces.values()]) {
      if (!isBuilding(d) || seen.has(d.id)) continue;
      seen.add(d.id);
      defs.push(d);
    }
    const counts = new Map<string, number>();
    for (const p of map.setPieces ?? []) counts.set(p.piece, (counts.get(p.piece) ?? 0) + 1);
    const newer = newerInLibrary(map, this.myPieces);
    const key = `${this.myPiecesRev}|${defs.map((d) => `${d.id}:${d.displayName}:${counts.get(d.id) ?? 0}:${d.building?.rev ?? 0}:${newer.get(d.id) ?? ''}`).join(',')}|${this.app.tool.kind === 'setpiece' ? this.app.tool.piece : ''}`;
    if (!force && key === this.structKey) return;
    this.structKey = key;
    grid.replaceChildren();
    const add = document.createElement('button');
    add.className = 'tile-btn sp-btn ed-struct-card ed-struct-new';
    add.id = 'ed-struct-new';
    add.type = 'button';
    add.title = 'The Structure Designer: a new structure on its own ground (every level, basements too); Save puts it here';
    add.innerHTML = '<span>+ New structure</span><small>Structure Designer</small>';
    add.addEventListener('click', () => this.app.designer.open(null));
    grid.append(add);
    if (!defs.length) {
      const none = document.createElement('p');
      none.className = 'ed-note';
      none.textContent = 'None yet: + New structure, or draw a building with the Build tool (Shift+O).';
      grid.append(none);
    }
    for (const def of defs) {
      const b = document.createElement('button');
      b.className = 'tile-btn sp-btn ed-struct-card';
      b.dataset.tool = `setpiece:${def.id}`;
      b.dataset.structure = def.id;
      const n = counts.get(def.id) ?? 0;
      const size = buildingSize(def.building!);
      const up = newer.get(def.id);
      b.title = `${def.displayName}\n${size.width} × ${size.depth} bays · ${size.storeys} storey${size.storeys === 1 ? '' : 's'}${def.building!.storeys.some((s) => s.z < 0) ? ' · with a basement' : ''}\n${n ? `${n} on this map` : 'not on this map yet'}${def.building!.rev ? ` · rev ${def.building!.rev}` : ''}${up ? `\nrev ${up} in your library: right-click, Update` : ''}\nRight-click: Edit in designer`;
      const pic = document.createElement('img');
      pic.alt = '';
      pic.dataset.thumb = def.id;
      const shot = this.app.thumbFor(`setpiece:${def.id}`);
      if (shot) void shot.then((url) => (pic.src = url)).catch(() => pic.remove());
      else pic.remove();
      const name = document.createElement('span');
      name.textContent = def.displayName;
      const tag = document.createElement('small');
      tag.textContent = `${n ? `⛓ ${n} on this map` : 'new'}${def.building!.rev ? ` · rev ${def.building!.rev}` : ''}`;
      b.append(pic, name, tag);
      if (up) {
        const u = document.createElement('small');
        u.className = 'ed-struct-update';
        u.textContent = `Update to rev ${up}`;
        b.append(u);
      }
      b.classList.toggle('active', this.app.tool.kind === 'setpiece' && this.app.tool.piece === def.id);
      b.addEventListener('click', () => {
        if (this.app.designer.on) return this.app.toast('Back to map first: a structure is placed on the map (a structure inside a structure comes with phase 4)', true);
        this.app.setTool({ kind: 'setpiece', piece: def.id });
      });
      b.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        this.structureMenu(def, e.clientX, e.clientY);
      });
      grid.append(b);
    }
  }

  /** A My structures card's right-click menu: Edit in designer; Update to rev N where the library's is newer. */
  structureMenu(def: SetPieceDefinition, x: number, y: number): void {
    document.getElementById('ed-struct-menu')?.remove();
    const menu = document.createElement('div');
    menu.id = 'ed-struct-menu';
    menu.className = 'ed-ctx';
    menu.setAttribute('role', 'menu');
    const close = () => {
      menu.remove();
      window.removeEventListener('pointerdown', outside, true);
    };
    const outside = (ev: PointerEvent) => {
      if (!menu.contains(ev.target as Node)) close();
    };
    const item = (label: string, run: () => void, enabled = true) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.disabled = !enabled;
      b.innerHTML = `<span></span>`;
      b.querySelector('span')!.textContent = label;
      b.addEventListener('click', () => {
        close();
        run();
      });
      menu.append(b);
    };
    item('Edit in designer', () => this.app.designer.open(def), !this.app.designer.on);
    const up = newerInLibrary(this.app.designer.mapDoc, this.myPieces).get(def.id);
    if (up) item(`Update to rev ${up}`, () => this.updateFromLibrary(def.id), !this.app.designer.on);
    $('editor').append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
    menu.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`;
    window.addEventListener('pointerdown', outside, true);
  }

  /** Update to rev N (question 4a): the map's copy of a structure replaced by your library's newer one, one undo step. */
  updateFromLibrary(id: string): void {
    const lib = this.myPieces.get(id);
    if (!isBuilding(lib)) return;
    const n = (this.app.oneDoc.setPieces ?? []).filter((p) => p.piece === id).length;
    this.app.run(`Update ${lib.displayName} to rev ${lib.building.rev ?? 0}${n ? ` (${n} cop${n === 1 ? 'y' : 'ies'})` : ''}`, updateStructureCommand(this.app.doc, lib, this.myLooks.values()));
  }

  /** "My set pieces": your library, then the map's own pieces that aren't in it (they came with the map). */
  renderMyPieces(force = false): void {
    this.renderMyLooks();
    this.renderStructures(force);
    const held = this.heldPiece();
    if (this.infoKeyOf(held) !== this.infoKey) {
      // (Another version of it now: one that can't be mirrored is placed unmirrored, as when it is picked.)
      if (held && setPieceMirrorRefusal(held)) this.app.pieceMirror = false;
      this.renderPieceInfo();
    }
    const grid = this.mineGrid;
    if (!grid) return;
    const here = new Map((this.app.oneDoc.setPieceDefs ?? []).map((d) => [d.id, d]));
    const inMap = [...here.values()].filter((d) => !this.myPieces.has(d.id));
    // A fixed piece of yours that this map has already: the card is this map's version, the one a click places here.
    const mine = [...this.myPieces.values()].filter((d) => !isPropGroup(d)).map((d) => (isBuilding(d) ? d : (here.get(d.id) ?? d)));
    const key = `${this.myPiecesRev}|${mine.map((d) => (isBuilding(d) ? '' : this.versionOf(d))).join()}|${inMap.map((d) => `${d.id}:${JSON.stringify(d).length}`).join(',')}`;
    if (!force && key === this.mineKey) return;
    this.mineKey = key;
    for (const k of this.mineKeys) this.app.palette.unregister(k);
    grid.replaceChildren();
    this.mineKeys = mine.map((def) => this.setPieceButton(grid, def, 'mine').dataset.key!);
    for (const def of inMap) {
      const b = this.setPieceButton(grid, def, 'map');
      b.classList.add('in-map');
      this.mineKeys.push(b.dataset.key!);
    }
    for (const b of grid.querySelectorAll<HTMLElement>('[data-tool]')) b.classList.toggle('active', this.app.tool.kind === 'setpiece' && b.dataset.tool === `setpiece:${this.app.tool.piece}`);
    this.app.palette.refresh(grid);
    if (this.app.palettes.stylePack) this.app.palettes.filterPalette();
  }

  /**
   * Your library's version of a fixed piece of your own, where this map has another one of it (which of the two is newer
   * nothing says: a fixed piece has no rev, as a structure has), and the copies that would take it. Null where the two
   * are the same or one is missing, and in the Structure Designer, whose ground isn't the map.
   */
  private libraryOffer(id: string): { def: SetPieceDefinition; copies: string } | null {
    const def = this.app.designer.on ? undefined : otherInLibrary(this.app.doc, this.myPieces).get(id);
    if (!def) return null;
    const n = (this.app.oneDoc.setPieces ?? []).filter((p) => p.piece === id).length;
    return { def, copies: n ? ` (${n} cop${n === 1 ? 'y' : 'ies'})` : '' };
  }

  /** The offer as a button: over the Set pieces tab while the piece is in hand, and in a copy's inspector. */
  private libraryButton(id: string, elId: string): HTMLButtonElement | null {
    const offer = this.libraryOffer(id);
    if (!offer) return null;
    const b = button(`Use your library's version${offer.copies}`, () => this.useLibraryVersion(id));
    b.id = elId;
    b.title = `Every copy on this map becomes ${offer.def.displayName} as it is in your library (one undo step). Each stays where it is and keeps its own style, paint and left-out parts`;
    return b;
  }

  /** "Use your library's version" of a fixed piece of your own: every copy on this map takes it, one undo step; refused, with the reason, where a copy wouldn't fit. */
  useLibraryVersion(id: string): void {
    const offer = this.libraryOffer(id);
    if (!offer) return;
    const name = `${offer.def.displayName}${offer.copies}`;
    if (this.app.run(`Use your library's version of ${name}`, useLibraryPieceCommand(this.app.doc, offer.def, coreCatalog, this.app.placeLib))) this.app.toast(`${name} is your library's version now · Ctrl+Z puts this map's own back`);
  }

  /** The piece in hand: what it is on this map. */
  private heldPiece(): SetPieceDefinition | undefined {
    const t = this.app.tool;
    return t.kind === 'setpiece' ? this.app.pieceDef(t.piece) : undefined;
  }

  /** What the panel of the piece in hand shows that an edit, an undo or your library changes, and what it was drawn for. */
  private infoKey = '';
  private infoKeyOf(def: SetPieceDefinition | undefined): string {
    return def ? `${this.versionOf(def)}:${this.myPieces.has(def.id)}:${this.libraryOffer(def.id)?.copies}` : '';
  }

  /**
   * A look picker (painting plan, "Saved looks"): the map theme's, then three groups: This map's themes (the looks of
   * the packs that use the map's Structure theme), My looks (your library's and the map's own), All looks (the rest,
   * those made for the piece first). `def` null: for several pieces at once ('' value: the map theme's; `mixed`: they differ).
   */
  lookSelect(def: SetPieceDefinition | null, value: string, onChange: (v: string) => void, mixed = false): HTMLSelectElement {
    const sel = document.createElement('select');
    const theme = this.app.doc.classicStructure.theme;
    const lib = this.pickLib;
    const themed = placementPack({}, theme, lib);
    if (mixed) {
      const o = new Option('Mixed: pick one for all', '__mixed', true, true);
      o.disabled = true;
      sel.append(o);
    }
    sel.append(new Option(`Map theme's (${themed?.displayName ?? coreThemes.get(theme)?.displayName ?? theme})`, '', false, !mixed && !value));
    const group = (label: string, key: string, packs: SetPieceRolePack[]) => {
      if (!packs.length) return;
      const g = document.createElement('optgroup');
      g.label = label;
      g.dataset.group = key;
      for (const pack of packs) {
        const made = def?.packs.includes(pack.id) && !isMyLook(pack.id);
        g.append(new Option(`${pack.displayName}${made ? ' · made for it' : ''}`, pack.id, false, !mixed && pack.id === value));
      }
      sel.append(g);
    };
    // The same three groups as Dress → Styles' cards (shared editor/changeStyle.ts).
    const { themes: ofTheme, mine, all: rest } = styleGroups(theme, lib, new Set(themeStylePacks(theme).map((p) => p.id)));
    const madeFirst = (list: SetPieceRolePack[]) => (def ? [...list.filter((p) => def.packs.includes(p.id)), ...list.filter((p) => !def.packs.includes(p.id))] : list);
    group("This map's styles", 'themes', madeFirst(ofTheme));
    group('My styles', 'mine', mine);
    group('All styles', 'all', madeFirst(rest));
    sel.title = "Its style: the stone, trim, floors, roofs, facade, doors and glass it's built in (and a building's posts, doors and gable ends). Your paint sits on top of it. Change style (C) in Dress → Styles does the same with a click";
    sel.addEventListener('change', () => onChange(sel.value));
    return sel;
  }

  /** (v69) The look a placement names: its own, else its building's style ('' when it follows the map's theme). */
  lookNamed(p: Pick<SetPiecePlacement, 'pack' | 'piece'> | undefined): string {
    return p?.pack ?? this.app.pieceDef(p?.piece ?? '')?.building?.style ?? '';
  }

  /** Several set pieces selected: one Look for them all (the inspector's, for a mixed selection). */
  multiLookRow(ids: readonly string[]): HTMLElement {
    const packs = new Set(ids.map((id) => this.lookNamed(this.app.placementOf(id))));
    const only = packs.size === 1 ? [...packs][0]! : '';
    const sel = this.lookSelect(null, only, (v) => this.applyLook(ids, v), packs.size > 1);
    sel.id = 'ed-insp-pieces-look';
    sel.title = `The style of all ${ids.length} selected set pieces (their paint stays on top)`;
    return row('Style', sel);
  }

  /** Put placements in a look (the inspector's Look, My looks' Apply): one undo step; your look goes into the map with them. One linked copy: asked whom it is for (null). */
  applyLook(ids: readonly string[], pack: string, control?: CopyControl): boolean | null {
    const look = isMyLook(pack) ? this.myLook(pack) : undefined;
    const make = (d: MapDocument, only = false) => {
      const r = applyLookCommand(d, ids, pack, { look, library: this.app.setPieceLib, only });
      return 'error' in r ? r : { command: r };
    };
    const r = make(this.app.doc);
    if ('error' in r) {
      this.app.toast(`Can't change the style: ${r.error}`, true);
      return false;
    }
    const inMap = this.app.doc.lookDefs?.find((l) => l.id === pack);
    const name = pack ? (this.pickLib.packs.get(pack)?.displayName ?? pack) : "the map theme's";
    const one = ids.length === 1 ? ids[0]! : null;
    return this.app.copyScope.change(one, {
      label: one ? 'Change style' : `Change style of ${ids.length} set pieces`,
      all: make,
      one: (d) => make(d, true),
      done: (to) => {
        if (inMap && look && JSON.stringify(inMap) !== JSON.stringify(look)) this.app.toast(`${one ? 'It wears' : `${ids.length} set pieces wear`} ${name}; this map's copy of it now matches your library's`);
        if (one && to === 'all') this.offerClearOwn(this.app.placementOf(one)?.piece);
      },
    }, control);
  }

  /** (The owner's 6a) After a change to a structure's style or Materials: how many of its copies keep a look of their own over it, and the way to take that off. */
  offerClearOwn(piece: string | undefined): void {
    const kept = piece ? ownLooks(this.app.doc, piece) : null;
    if (!kept?.clear) return;
    const { clear } = kept;
    this.app.notice(ownLooksSay(kept.ids.length), CLEAR_OWN, () => this.app.run(CLEAR_OWN, clear));
  }

  /** The panel over the Set pieces tab: the piece being placed, its look, turn and mirror; your own piece's actions. */
  renderPieceInfo(): void {
    const el = document.getElementById('ed-sp-info');
    if (!el) return;
    el.replaceChildren();
    const def = this.heldPiece();
    this.infoKey = this.infoKeyOf(def);
    if (!def) {
      el.append(small('Pick a set piece, then click the map: a ghost of the whole piece shows where it goes, green where it fits, red (and why) where not. R turns it, M mirrors it.'));
      return;
    }
    const head = document.createElement('div');
    head.className = 'ed-sp-head';
    head.innerHTML = '<b></b><small></small>';
    head.querySelector('b')!.textContent = def.displayName;
    head.querySelector('small')!.textContent = `${setPieceFamilyLabel(def.family)} · ${def.category}`;
    el.append(head);
    const library = this.libraryButton(def.id, 'ed-sp-library');
    if (library) {
      const bar = document.createElement('div');
      bar.className = 'buttons';
      bar.append(library);
      el.append(small("This map has its own version of it, not the same as your library's: this map's is the one you place."), bar);
    }
    if (isBuilding(def)) {
      // Placing a structure (section 4): Snap or Free, and how the ground meets it; R turns it.
      el.append(small('Click the map to place a linked copy (keep clicking for more; Esc stops). Every copy changes together.'));
      this.placeControls(el, 'ed-struct', { seat: this.structSeat, ground: this.structGround, datum: this.freeDatum }, {
        seat: (seat) => {
          if (seat.mode === 'free' && this.structSeat.mode !== 'free') {
            const g = this.app.pieceHover?.placement;
            this.freeDatum = g ? structureDatum(g) : this.app.level * 4;
          }
          this.structSeat = seat;
          this.renderPieceInfo();
          this.app.hover.updateHover();
        },
        datum: (v) => {
          this.freeDatum = v;
          this.app.hover.updateHover();
        },
        ground: (g) => {
          this.structGround = g;
          this.app.hover.updateHover();
        },
      });
    }
    const look = this.lookFor();
    for (const l of this.pieceLines(def, { rotation: this.app.rotation, mirror: this.app.pieceMirror, ...(look ? { pack: look } : {}) })) el.append(small(l));
    const lookSel = this.lookSelect(def, look, (v) => {
      this.pieceLook = v;
      this.renderPieceInfo();
      this.renderMyLooks();
      this.app.hover.updateHover();
    });
    lookSel.id = 'ed-sp-look';
    el.append(row('Style', lookSel));
    const turn = button(`Turn (R) · ${this.app.rotation * 90}°`, () => this.app.edits.rotate());
    turn.id = 'ed-sp-turn';
    const mirror = button(this.app.pieceMirror ? 'Mirrored (M)' : 'Mirror (M)', () => this.app.edits.mirror());
    mirror.id = 'ed-sp-mirror';
    const why = setPieceMirrorRefusal(def);
    mirror.disabled = !!why;
    mirror.classList.toggle('on', this.app.pieceMirror);
    mirror.setAttribute('aria-pressed', String(this.app.pieceMirror));
    mirror.title = why ?? 'Mirror it: east and west swapped, over the same cells (M)';
    const bar = document.createElement('div');
    bar.className = 'buttons';
    bar.append(turn, mirror);
    el.append(bar);
    if (why) {
      const note = small(why);
      note.id = 'ed-sp-mirror-why';
      el.append(note);
    }
    const mine = this.myPieces.has(def.id);
    if (def.id.startsWith('local.')) {
      const acts = document.createElement('div');
      acts.className = 'buttons';
      const exp = button('Export…', () => exportSetPiece(def, { looks: [...(this.app.doc.lookDefs ?? []), ...this.myLooks.values()] }));
      exp.id = 'ed-sp-export';
      exp.title = 'Download it, with the styles of your own it wears, as a .setpiece.json file (Import adds it in another browser)';
      acts.append(exp);
      if (mine) {
        const del = button('Delete from my pieces', () => {
          if (!confirm(`Delete "${def.displayName}" from your set pieces in this browser? Maps that place it keep their copy.`)) return;
          deleteSetPiece(def.id);
          this.loadMyPieces();
          if (!this.app.pieceDef(def.id)) this.app.setTool({ kind: 'select' });
          this.app.toast(`Deleted "${def.displayName}" from your set pieces`);
        });
        del.id = 'ed-sp-delete';
        acts.append(del);
      } else {
        const keep = button('Save to my pieces', () => {
          if (!setPieceLibraryHasRoom(def.id)) return this.app.toast(SET_PIECES_FULL, true);
          if (!saveSetPiece(def)) return this.app.toast('Could not save to browser storage: Export it to keep a copy', true);
          const style = this.keepLooksOf([def], this.app.doc.lookDefs ?? []);
          this.loadMyPieces();
          this.app.toast(`"${def.displayName}" is in your set pieces now${style}`);
        });
        keep.id = 'ed-sp-keep';
        acts.append(keep);
      }
      el.append(acts);
      // The owner ships a piece the way official maps are files: a family file for content/setpieces/.
      const official = document.createElement('div');
      official.className = 'ed-row ed-owner-only';
      official.hidden = !this.app.owner;
      const family = document.createElement('input');
      family.id = 'ed-sp-family';
      family.value = def.family;
      family.title = 'The family file it goes in: content/setpieces/<family>.json';
      family.maxLength = 32;
      const ship = button('Export for content/setpieces/', () => {
        const f = family.value.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_') || 'custom';
        exportSetPiece(def, { family: f });
        this.app.toast(`Exported ${f}.json: put it (or its piece) in content/setpieces/, then run pnpm content:rebuild (docs/CONTENT_PIPELINE.md, "Set pieces")`);
      });
      ship.id = 'ed-sp-export-official';
      official.append(family, ship);
      el.append(official);
    }
  }

  /**
   * A structure's placing choices (section 4; the same controls while placing and for a selected copy): Placing
   * (Snap · average, Snap · lowest, Free), Free's height as a number field and a slider (0.25 m steps, Shift for 0.05),
   * and Ground (Fit, Cut, Leave). Ids `<prefix>-seat`, `-height`, `-slider`, `-ground`.
   */
  placeControls(el: HTMLElement, prefix: string, now: { seat: StructureSeat; ground: StructureGround; datum: number }, on: { seat: (s: StructureSeat) => void; datum: (v: number) => void; ground: (g: StructureGround) => void }): void {
    const seat = document.createElement('select');
    seat.id = `${prefix}-seat`;
    const cur = now.seat.mode === 'free' ? 'free' : now.seat.at;
    seat.append(new Option('Snap · average', 'average', false, cur === 'average'), new Option('Snap · lowest', 'lowest', false, cur === 'lowest'), new Option('Free (a height)', 'free', false, cur === 'free'));
    seat.title = 'Snap sits its ground level on the terrain under it (the mean of its corners, or the lowest) and follows the terrain when it is edited; Free stays at the height you set';
    seat.addEventListener('change', () => on.seat(seat.value === 'free' ? { mode: 'free' } : { mode: 'snap', at: seat.value as 'average' | 'lowest' }));
    el.append(row('Placing', seat));
    if (now.seat.mode === 'free') this.heightRows(el, prefix, now.datum, on.datum, 'Its ground level (the datum), metres', '0.25 m steps; hold Shift for 0.05 m; PgUp/PgDn ±4 m while placing');
    const ground = document.createElement('select');
    ground.id = `${prefix}-ground`;
    ground.append(new Option('Fit (a pad eased into the hill)', 'fit', false, now.ground === 'fit'), new Option('Cut (only lowered under it)', 'cut', false, now.ground === 'cut'), new Option('Leave the terrain', 'none', false, now.ground === 'none'));
    ground.title = 'Worked out when the map loads, never stored in the terrain: a copy moved takes its ground with it. Basements always sink under Fit and Cut';
    ground.addEventListener('change', () => on.ground(ground.value as StructureGround));
    el.append(row('Ground', ground));
  }

  /** A placed piece's height: a number field and a slider (0.25 m steps, Shift for 0.05), one undo step a change. Ids `<prefix>-height`, `-slider`. */
  private heightRows(el: HTMLElement, prefix: string, datum: number, set: (v: number) => void, says: string, steps = '0.25 m steps; hold Shift for 0.05 m'): void {
    let slider!: HTMLInputElement;
    const field = numberInput(Math.round(datum * 100) / 100, 0.05, (v) => {
      const r = Math.round(Math.round(v / 0.05) * 5) / 100;
      slider.value = String(r);
      set(r);
    });
    field.id = `${prefix}-height`;
    field.title = says;
    slider = document.createElement('input');
    slider.type = 'range';
    slider.id = `${prefix}-slider`;
    slider.min = String(Math.floor(datum / 4) * 4 - 8);
    slider.max = String(Math.floor(datum / 4) * 4 + 12);
    slider.step = '0.25';
    slider.value = String(datum);
    slider.title = steps;
    let fine = false;
    slider.addEventListener('pointerdown', (e) => (fine = e.shiftKey));
    slider.addEventListener('keydown', (e) => (fine = e.shiftKey));
    slider.addEventListener('pointerup', () => (fine = false));
    slider.addEventListener('input', () => {
      slider.step = fine ? '0.05' : '0.25';
      field.value = slider.value;
    });
    // One step a drag (a change on release), not one per pixel.
    slider.addEventListener('change', () => set(Number(slider.value)));
    el.append(row('Height (m)', field), row('', slider));
  }

  /**
   * A structure copy's rows (sections 4 to 6): its copies (each a click selects it; ● one that differs), its placing and
   * ground (each change one undo step), Bake into the ground, the ground-through-floor issue with its fixes, Edit in place.
   * Whom a change goes to, and what this copy has of its own, stand at the top of a linked copy's card (copyCard.ts).
   */
  structureRows(el: HTMLElement, p: SetPiecePlacement, def: SetPieceDefinition & { building: BuildingData }): void {
    const rows = structureCopyRows(this.app.doc, def.id);
    if (rows.length === 1) el.append(linkedLine(1, def));
    const differ = copiesThatDiffer(this.app.doc, this.app.placeLib);
    const list = document.createElement('ul');
    list.id = 'ed-struct-copies';
    list.className = 'ed-struct-copies';
    for (const r of rows) {
      const li = document.createElement('li');
      const b = button(`${copyRowText(r)}${differ.has(r.id) ? ` ${DIFFERS}` : ''}`, () => this.app.setSelection({ tiles: [], entities: [], setPieces: [r.id] }));
      b.dataset.copy = r.id;
      if (differ.has(r.id)) b.title = DIFFERS_SAYS;
      b.classList.toggle('on', r.id === p.id);
      li.append(b);
      list.append(li);
    }
    el.append(list);
    // (A label starts with a word of ours, never with a name from the map: refusalWords reads its first word.)
    const label = `Copy of ${def.displayName}`;
    this.placeControls(el, 'ed-struct-insp', { seat: p.seat ?? { mode: 'free' }, ground: p.ground ?? 'none', datum: structureDatum(p) }, {
      seat: (seat) => this.app.run(`${label}: ${seatLabel(seat)}`, seatCommand(this.app.doc, p.id, seat, undefined, this.app.placeLib)),
      datum: (v) => this.app.run(`${label}: height`, seatCommand(this.app.doc, p.id, { mode: 'free' }, v, this.app.placeLib)),
      ground: (g) => this.app.run(`${label}: ground ${GROUND_LABELS[g].toLowerCase()}`, groundCommand(this.app.doc, p.id, g, this.app.placeLib)),
    });
    const issue = structureIssues({ terrain: this.app.doc.terrain, setPieces: [p] }, piecesFor(this.app.doc, this.app.placeLib)).find((i) => i.code === 'structure.ground');
    if (issue) {
      const warn = small(`⚠ ${issue.message.slice(issue.message.indexOf(':') + 2)}`);
      warn.id = 'ed-struct-issue';
      warn.className = 'warning';
      const fixes = document.createElement('div');
      fixes.className = 'buttons';
      for (const g of ['cut', 'fit'] as const) {
        const fix = button(GROUND_LABELS[g], () => this.app.run(`${label}: ground ${GROUND_LABELS[g].toLowerCase()}`, groundCommand(this.app.doc, p.id, g, this.app.placeLib)));
        fix.id = `ed-struct-fix-${g}`;
        fixes.append(fix);
      }
      el.append(warn, fixes);
    }
    const acts = document.createElement('div');
    acts.className = 'buttons';
    const bake = button('Bake into the ground', () => this.app.run(`Bake ${def.displayName}'s ground`, bakeGroundCommand(this.app.doc, p.id, this.app.placeLib)));
    bake.id = 'ed-struct-bake';
    bake.disabled = !this.app.doc.terrain;
    bake.title = 'Write what Fit makes round this copy into the terrain (one undo step) and set it to Leave, to sculpt by hand';
    const inPlace = this.app.inPlace === p.id;
    const edit = button(inPlace ? 'Done editing in place (Esc)' : 'Edit in place', () => this.app.editInPlace(inPlace ? null : p.id));
    edit.id = 'ed-struct-inplace';
    edit.classList.toggle('on', inPlace);
    edit.title = p.mirror ? `Not now: ${mirroredWords(this.app.doc, def.displayName)}` : 'The Build tool on this copy, with the map round it: every change goes to all its linked copies';
    const design = button('Open in designer', () => this.app.designer.open(def));
    design.id = 'ed-struct-designer';
    design.title = 'The structure on its own in the Structure Designer: storeys, basements, the inside; Save updates every copy';
    acts.append(edit, design, bake);
    el.append(acts);
    const up = newerInLibrary(this.app.doc, this.myPieces).get(def.id);
    if (up) {
      const u = button(`Update to rev ${up}`, () => this.updateFromLibrary(def.id));
      u.id = 'ed-struct-update';
      u.title = `Your library has ${def.displayName} rev ${up} (this map: rev ${def.building.rev ?? 0}): every copy here takes it`;
      el.append(u);
    }
    if (rows.length === 1) el.append(small('The only copy: a change to it changes nothing else.'));
  }

  /**
   * "Make unique" on a linked copy's card (structures.ts makeUniqueCommand), or as the answer to whom a change is for: with
   * that change, one undo step. Edited in place just now, it goes on being edited: the structure is another one.
   */
  makeUnique(id: string, change?: CopyChange): boolean {
    const was = this.app.pieceDef(this.app.placementOf(id)?.piece ?? '')?.displayName;
    const r = makeUniqueCommand(this.app.doc, id, this.app.placeLib, this.myPieces.keys());
    const made = 'error' in r || !change ? r : afterUnique(this.app.doc, r.command, change);
    if (!this.app.run(change ? `Make unique · ${change.label}` : 'Make unique', 'error' in made ? made : made.command) || 'error' in r) return false;
    change?.done?.('unique');
    this.app.toast(`This copy is ${r.def.displayName} now; ${plural(r.linked, 'copy of', 'copies of')} ${was} ${r.linked === 1 ? 'is' : 'are'} as before`);
    return true;
  }

  /** Add set pieces from a file (Import): each checked first; one naming tiles, props or materials the game hasn't got is refused. */
  async importSetPieces(file: File): Promise<void> {
    const r = await importSetPieceFile(file);
    // CL01: a full library takes no more and drops nothing; what didn't fit is counted, first in the note.
    const done = saveImportedSetPieces(r.defs, r.total, r.problems, (def) => {
      if (isPropGroup(def)) return propGroupUnknown(def);
      const missing = checkSetPieceDefinition(def, { packs: this.app.setPieceLib.packs }).filter((p) => / is not a /.test(p));
      return missing[0] ?? null;
    });
    this.loadMyPieces();
    // The styles of your own a piece wears came in its file: the saved ones' go into My styles.
    const styles = this.keepLooksOf(r.defs.filter((d) => done.ids.includes(d.id)), r.looks, 'the file');
    // (A selected copy's inspector offers the version a file brought.)
    this.app.inspector.renderInspector();
    this.app.toast(`${done.note}${styles}`, !done.ok);
  }

  /** The cell a piece saved from a selection is anchored at: the selection's south-west corner, on its lowest level. */
  selectionAnchor(sel: Selection): [number, number, number] {
    const { cellSize, levelHeight } = this.app.doc.classicStructure;
    const cells: (readonly number[])[] = [];
    for (const t of this.app.doc.classicStructure.tiles) if (sel.tiles.includes(t.id)) cells.push(...(placementCells(t) ?? []));
    for (const id of sel.setPieces ?? []) cells.push(...(this.app.expansion.footprints.get(id) ?? []));
    for (const e of this.app.doc.entities) if (sel.entities.includes(e.id)) cells.push([Math.round(e.position[0] / cellSize), Math.round(e.position[2] / cellSize), Math.floor((e.position[1] + 0.01) / levelHeight)]);
    if (!cells.length) return [0, 0, this.app.level];
    return [Math.min(...cells.map((c) => c[0]!)), Math.min(...cells.map((c) => c[1]!)), Math.min(...cells.map((c) => c[2]!))];
  }

  /** `local.<name>` free in your library and the map (a name taken already gets _2, _3…). */
  freeLocalId(id: string): string {
    const taken = (x: string) => this.myPieces.has(x) || !!this.app.doc.setPieceDefs?.some((d) => d.id === x);
    if (!taken(id)) return id;
    const name = id.slice('local.'.length);
    for (let i = 2; ; i++) {
      const next = `local.${name.slice(0, 40 - String(i).length - 1)}_${i}`;
      if (!taken(next)) return next;
    }
  }

  /**
   * Save selection as set piece: the selected tiles, blocks, props, doors, ladders and lights (set pieces as their
   * parts) become a piece (setPieceFromSelection: footprint, ports, mirror, materials as roles where a look matches),
   * named here, kept in your library (this browser) and placeable in any map.
   */
  saveSelectionDialog(): void {
    if (!this.app.selCount()) return this.app.toast('Select what the piece is made of first: drag a box over it with Select (on empty ground), Shift+click adds', true);
    const leftOut = this.app.doc.entities.filter((e) => this.app.selection.entities.includes(e.id) && !PIECE_PART_KINDS.has(e.kind));
    const sel: Selection = { tiles: this.app.selection.tiles, entities: this.app.selection.entities.filter((id) => !leftOut.some((e) => e.id === id)), ...(this.app.selPieces().length ? { setPieces: this.app.selPieces() } : {}) };
    const anchor = this.selectionAnchor(sel);
    const dialog = $<HTMLDialogElement>('ed-sp-save-dialog');
    const name = $<HTMLInputElement>('ed-sp-save-name');
    const summary = $('ed-sp-save-summary');
    const problems = $('ed-sp-save-problems');
    const ok = $<HTMLButtonElement>('ed-sp-save-ok');
    if (!name.value.trim()) name.value = 'My set piece';
    // One building alone saves as a building (its bays, edges and stairs kept, so the Build tool edits each copy), in the
    // look this copy has; anything else as its parts.
    const only = !sel.tiles.length && !sel.entities.length && this.app.selWhole().length === 1 ? this.app.placementOf(sel.setPieces![0]!) : undefined;
    const bdef = only && this.app.pieceDef(only.piece);
    const building = only && bdef && isBuilding(bdef) ? madeAnew(bdef, withCopyLook(this.app.oneDoc, bdef, this.app.placeLib, [only]).building) : undefined;
    if (building && name.value === 'My set piece') name.value = bdef!.displayName;
    // (DYERS-TOOLS B) The blocks replaced by a copy of the piece on the same spot: off until ticked, and it says how many.
    const here = $<HTMLInputElement>('ed-sp-save-here');
    const hereNote = $('ed-sp-save-here-note');
    const locked = this.app.outliner.locked;
    const can = replaceableBlocks(this.app.doc, sel.entities, locked);
    here.checked = false;
    $('ed-sp-save-here-row').hidden = !can.blocks.length;
    hereNote.textContent = replaceWords(can, sel.tiles.length + (sel.setPieces?.length ?? 0) + sel.entities.length - can.blocks.length - can.stay.named.length - can.stay.used.length - can.stay.locked.length);
    const inPlace = (defId: string) => replaceBlocksCommand(this.app.doc, sel.entities, anchor, { defId, displayName: name.value.trim() || 'My set piece', locked, library: this.app.placeLib });
    const make = (): ReturnType<typeof setPieceFromSelection> => {
      const displayName = name.value.trim() || 'My set piece';
      if (here.checked) {
        const r = inPlace('local.piece');
        return 'error' in r ? r : { definition: { ...r.definition, id: localSlug(displayName) }, pack: null, problems: [] };
      }
      if (!building) return setPieceFromSelection(this.app.doc, sel, anchor, { displayName, library: this.app.placeLib });
      // (LONG-BUILDING) In your library a building is one piece, within its limits: on the map it may be in sections.
      const definition = buildingDefinition(localSlug(displayName, 'building'), displayName, building);
      const refused = buildingRefusal(definition);
      return refused ? { error: `${refused}. Your library keeps a building in one piece; Copy and paste takes this one to another map whole` } : { definition, pack: null, problems: [] };
    };
    const show = () => {
      const r = make();
      problems.replaceChildren();
      if ('error' in r) {
        summary.textContent = '';
        const li = document.createElement('li');
        li.className = 'error';
        li.textContent = r.error;
        problems.append(li);
        ok.disabled = true;
        hereNote.hidden = true;
        return;
      }
      hereNote.hidden = !here.checked;
      const d = r.definition;
      const count = (k: string) => d.parts.filter((p) => p.kind === k).length;
      const parts = (['tile', 'block', 'prop', 'door', 'ladder', 'light', 'water'] as const).map((k) => [k, count(k)] as const).filter(([, n]) => n).map(([k, n]) => `${n} ${k}${n === 1 ? '' : 's'}`);
      const span = (i: 0 | 1) => Math.max(...d.footprint.cells.map((c) => c[i])) - Math.min(...d.footprint.cells.map((c) => c[i])) + 1;
      const look = r.pack ? (this.app.setPieceLib.packs.get(r.pack)?.displayName ?? r.pack) : null;
      summary.textContent = `${parts.join(', ')} · ${span(0)} × ${span(1)} cells, ${d.footprint.levels[1] - d.footprint.levels[0] + 1} level(s) · ${d.ports.length} ports · ${d.mirror === 'free' ? 'mirrors' : 'turns only'}${look ? ` · materials of the ${look} look become roles, so it re-themes` : ' · its materials stay as they are'}${leftOut.length ? ` · left out: ${[...new Set(leftOut.map((e) => e.kind))].join(', ')} (a set piece holds tiles, blocks, props, doors, ladders and lights)` : ''}`;
      for (const p of r.problems.slice(0, 6)) {
        const li = document.createElement('li');
        li.className = 'warning';
        li.textContent = p;
        problems.append(li);
      }
      ok.disabled = false;
    };
    name.oninput = show;
    here.onchange = () => {
      ok.textContent = here.checked ? `Save, and replace ${plural(can.blocks.length, 'block')}` : 'Save to my set pieces';
      show();
    };
    here.onchange(new Event('change'));
    ok.onclick = () => {
      const r = make();
      if ('error' in r) return;
      const def = { ...r.definition, id: this.freeLocalId(r.definition.id) };
      if (!setPieceLibraryHasRoom(def.id)) return this.app.toast(SET_PIECES_FULL, true);
      if (!saveSetPiece(def)) return this.app.toast('Could not save to browser storage: free some space, or Export your maps', true);
      const style = this.keepLooksOf([def], this.app.doc.lookDefs ?? []);
      dialog.close();
      this.loadMyPieces();
      if (here.checked) {
        const put = inPlace(def.id);
        if ('error' in put) return this.app.toast(`Saved "${def.displayName}" to My set pieces, but nothing was replaced: ${put.error}`, true);
        if (!this.app.run(`Replace ${plural(put.replaced, 'block')} by ${def.displayName}`, put.command)) return;
        this.app.setSelection({ tiles: [], entities: [], setPieces: [put.placement] });
        return this.app.toast(`${plural(put.replaced, 'block')} replaced by "${def.displayName}", on the same spot · Ctrl+Z brings them back`);
      }
      this.app.showPane('setpieces');
      const card = document.querySelector<HTMLElement>(`#ed-setpieces [data-tool="${CSS.escape(`setpiece:${def.id}`)}"]`);
      if (card) this.app.palette.reveal(card);
      this.app.toast(`Saved "${def.displayName}" to My set pieces: pick it there to place it in any map${style}`);
    };
    $('ed-sp-save-cancel').onclick = () => dialog.close();
    dialog.showModal();
    name.select();
  }

  // ---------------------------------------------------------------- looks of your own (painting Phase 5)

  /** Read your styles (storage.ts) and redraw My styles. */
  loadMyLooks(): void {
    this.myLooks = new Map(listLooks().map((s) => [s.look.id, s.look]));
    this.myLooksRev++;
    this.renderMyLooks(true);
  }

  /** A look's materials as little colour chips (stone, trim, floor…), for the lists and the dialog. */
  lookSwatches(roles: SetPieceLookDef['roles']): HTMLElement {
    const box = document.createElement('span');
    box.className = 'ed-look-sw';
    for (const role of SET_PIECE_MATERIAL_ROLES) {
      const v = roles[role];
      if (!v) continue;
      const m = coreMaterials.get(v.material);
      const chip = document.createElement('i');
      chip.style.background = v.tint ?? m?.base ?? '#888';
      chip.title = `${ROLE_LABELS[role]}: ${m?.displayName ?? v.material}`;
      box.append(chip);
    }
    if (!box.children.length) box.append(small("the theme's"));
    return box;
  }

  /** My styles are drawn with the style cards (Dress → Styles, styleTools.ts). */
  renderMyLooks(force = false): void {
    this.app.styles.render(force);
  }

  /** Delete one of your styles from this browser (maps whose pieces wear it keep their copy). */
  deleteMyLook(id: string): void {
    const look = this.myLooks.get(id);
    if (!look) return;
    const n = lookUses(this.app.doc, id);
    if (!confirm(deleteLookQuestion(look, this.myPieces.values()))) return;
    deleteLook(id);
    if (this.pieceLook === id && !this.app.doc.lookDefs?.some((l) => l.id === id)) this.pieceLook = '';
    this.loadMyLooks();
    this.app.toast(`Deleted "${look.displayName}" from your styles${n ? `; this map keeps its copy (${n} piece${n === 1 ? '' : 's'} wear it)` : ''}`);
  }

  /** Save a style that came with the map to your library. */
  keepMapLook(id: string): void {
    const look = this.app.doc.lookDefs?.find((l) => l.id === id);
    if (!look) return;
    if (!lookLibraryHasRoom(look.id)) return this.app.toast(LOOKS_FULL, true);
    if (!saveLook(look)) return this.app.toast('Could not save to browser storage', true);
    this.loadMyLooks();
    this.app.toast(`"${look.displayName}" is in your styles now`);
  }

  /** Pieces kept in your library take the styles of your own they wear along (storage.ts keepLooksOf): what to add to the toast. */
  keepLooksOf(defs: readonly SetPieceDefinition[], looks: readonly SetPieceLookDef[], where?: string): string {
    const r = keepLooksOf(defs, looks, where);
    if (r.kept) this.loadMyLooks();
    return r.note;
  }

  /** The look dialog's parts. */
  private lookDialogParts() {
    return {
      dialog: $<HTMLDialogElement>('ed-look-dialog'),
      title: $('ed-look-title'),
      note: $('ed-look-note'),
      name: $<HTMLInputElement>('ed-look-name'),
      swatches: $('ed-look-swatches'),
      updateRow: $('ed-look-update-row'),
      update: $<HTMLInputElement>('ed-look-update'),
      loses: $('ed-look-loses'),
      ok: $<HTMLButtonElement>('ed-look-ok'),
      cancel: $<HTMLButtonElement>('ed-look-cancel'),
    };
  }

  /**
   * Save as my look… (painting plan, "Saved looks"): the piece's look as it shows, named; kept in your looks and worn
   * by the piece (its paint across the piece folded in, so nothing changes on screen, but for what a building's style
   * gives that yours can't hold: said before you save). When it wears a look of yours already, Update it is offered:
   * every piece wearing it changes with it.
   */
  saveLookDialog(id: string): void {
    const p = this.app.placementOf(id);
    const def = p && this.app.pieceDef(p.piece);
    if (!p || !def) return;
    const d = this.lookDialogParts();
    const named = p.pack ?? def.building?.style;
    const current = isMyLook(named) ? this.myLook(named!) : undefined;
    const pack = placementPack(p, this.app.doc.classicStructure.theme, this.lookLib, def);
    d.title.textContent = 'Save as my style';
    d.note.textContent = `The style ${def.displayName} shows now (${pack ? pack.displayName : "the theme's"}${p.overrides?.roles || def.building?.roles ? ', with your paint across it' : ''}), kept in this browser under My styles. It fits any building or set piece; paint on single parts stays with this piece. Roles the style leaves to the theme keep following it.`;
    const take = (lookId: string) => saveLookCommand(this.app.doc, id, d.name.value, lookId, this.app.setPieceLib);
    d.name.value = current ? current.displayName : `${pack?.displayName ?? def.displayName} (mine)`;
    const preview = take(current?.id ?? 'my_preview');
    d.swatches.replaceChildren('error' in preview ? small(preview.error) : this.lookSwatches(preview.look.roles));
    const loses = 'error' in preview ? null : lookLossNote(this.app.doc, id, preview, this.app.setPieceLib);
    d.loses.textContent = loses;
    d.loses.hidden = !loses;
    d.updateRow.hidden = !current;
    d.update.checked = false;
    if (current) {
      const n = lookUses(this.app.doc, current.id);
      d.updateRow.querySelector('span')!.textContent = `Update "${current.displayName}" instead of saving a new style${n > 1 ? ` (${n} pieces here wear it and change with it)` : ''}`;
    }
    const sync = () => {
      d.ok.textContent = d.update.checked ? 'Update style' : 'Save to my styles';
      d.ok.disabled = !d.name.value.trim();
    };
    d.update.onchange = sync;
    d.name.oninput = sync;
    sync();
    d.ok.onclick = () => {
      const lookId = d.update.checked && current ? current.id : lookIdFor(d.name.value, (x) => this.myLooks.has(x) || !!this.app.doc.lookDefs?.some((l) => l.id === x) || this.app.setPieceLib.packs.has(x));
      const r = take(lookId);
      if ('error' in r) return this.app.toast(r.error, true);
      if (!lookLibraryHasRoom(r.look.id)) return this.app.toast(LOOKS_FULL, true);
      if (!saveLook(r.look)) return this.app.toast('Could not save to browser storage: free some space, or Export your maps', true);
      d.dialog.close();
      this.loadMyLooks();
      this.app.run(d.update.checked ? `Update style ${r.look.displayName}` : `Save style ${r.look.displayName}`, r.command);
      this.app.toast(d.update.checked ? `Updated "${r.look.displayName}": every piece here wearing it shows it` : `Saved "${r.look.displayName}" to My styles: pick it in Dress → Styles or any card's Style, here or in another map`);
    };
    d.cancel.onclick = () => d.dialog.close();
    d.dialog.showModal();
    d.name.select();
  }

  /** Rename one of your looks: in your library, and in this map's copy (one undo step) when it has one. */
  lookNameDialog(id: string): void {
    const look = this.myLook(id);
    if (!look) return;
    const d = this.lookDialogParts();
    d.title.textContent = 'Rename style';
    d.note.textContent = 'Pieces wearing it keep it: only its name changes, in your library and in this map.';
    d.swatches.replaceChildren(this.lookSwatches(look.roles));
    d.updateRow.hidden = true;
    d.loses.hidden = true;
    d.name.value = look.displayName;
    d.ok.textContent = 'Rename';
    d.ok.disabled = false;
    d.name.oninput = () => (d.ok.disabled = !d.name.value.trim());
    d.update.onchange = null;
    d.ok.onclick = () => {
      const name = d.name.value.replace(/\s+/g, ' ').trim().slice(0, 48);
      if (!name) return;
      d.dialog.close();
      if (this.myLooks.has(id)) renameLook(id, name);
      const cmd = renameLookCommand(this.app.doc, id, name);
      if (cmd) this.app.run('Rename style', cmd);
      this.loadMyLooks();
      this.renderPieceInfo();
      this.app.toast(`Renamed to "${name}"`);
    };
    d.cancel.onclick = () => d.dialog.close();
    d.dialog.showModal();
    d.name.select();
  }

  /**
   * (MapMaker 3.3) A building of two storeys or more: a Style row a storey, top first. "The building's" (its own style,
   * with the style's upper rule above the ground storey), or a style of the storey's own (Change style with the scope
   * on One storey does the same with a click). Stored with the building: every linked copy wears it.
   */
  private storeyStyleRows(el: HTMLElement, p: SetPiecePlacement, def: SetPieceDefinition & { building: BuildingData }): void {
    const storeys = def.building.storeys.filter((s) => s.bays.length).sort((a, b) => b.z - a.z);
    if (storeys.length < 2) return;
    const head = document.createElement('h3');
    head.textContent = 'Storey styles';
    el.append(head);
    // (A style its copies all hold, as "Keep current look" leaves it, is the building's as soon as a storey gets its own: dressBuildingCommand.)
    if (p.pack && this.app.oneDoc.setPieces!.some((q) => q.piece === p.piece && q.pack !== p.pack)) el.append(small("This copy wears a style of its own, its linked copies another: set its Style above to have its storeys follow these."));
    const style = p.pack ?? def.building.style;
    const building = this.pickLib.packs.get(style ?? '')?.displayName ?? (style ? style : placementPack({}, this.app.doc.classicStructure.theme, this.pickLib)?.displayName ?? "the map theme's");
    for (const st of storeys) {
      const sel = this.lookSelect(def, st.style ?? '', (v) => this.storeyStyle(p.id, st.z, v, { el: sel, was: st.style ?? '' }));
      const first = sel.querySelector<HTMLOptionElement>('option[value=""]');
      if (first) first.textContent = `The building's (${building})`;
      sel.id = `ed-sp-storey-style-${st.z}`;
      sel.dataset.storey = String(st.z);
      sel.title = `The style of its ${storeyName(st.z)}: its walls, floor and posts. The building's style (and its rule for upper storeys) where it says "The building's"; Materials and paint stay on top`;
      const name = storeyName(st.z);
      el.append(row(`${name[0]!.toUpperCase()}${name.slice(1)}`, sel));
    }
  }

  /** (MapMaker 3.3) Put one storey of a building in a style ('' back to the building's): one undo step. */
  storeyStyle(id: string, storey: number, style: string, control?: CopyControl): boolean | null {
    const look = isMyLook(style) ? this.myLook(style) : undefined;
    const make = (d: MapDocument, only = false) => changeStyleCommand(d, id, style, { scope: 'storey', storey, look, library: this.app.setPieceLib, only });
    const r = make(this.app.doc);
    if ('error' in r) {
      this.app.toast(`Can't change the style: ${r.error}`, true);
      return false;
    }
    return this.app.copyScope.change(id, { label: `Change style (${storeyName(storey)})`, all: make, one: (d) => make(d, true) }, control);
  }

  /** The inspector for one set piece: what it is, its look, mirror, place and turn, its ports, the overrides, Explode. */
  pieceInspector(el: HTMLElement, id: string): void {
    const p = this.app.placementOf(id)!;
    const def = this.app.pieceDef(p.piece);
    // In the Structure Designer the structure stands there to be drawn: where a copy stands, its ground, mirror and turn,
    // and its breakable walls (inspector.ts) are the map's, one copy at a time. Save takes none of them, so their rows
    // aren't shown (until 2026-12-22 they were).
    const designing = this.app.designer.on;
    el.append(h2(designing ? this.app.designer.givenName : (def?.displayName ?? p.piece)));
    if (!def) {
      el.append(small(`This map places a set piece MapMaker doesn't know (${p.piece}): it can't be drawn or played. Delete it.`));
      return;
    }
    if (def.blurb) el.append(small(def.blurb));
    if (isBuilding(def)) {
      // The building first (name, roof, plinth, stairs, checks), then where this copy stands (the house walkthrough,
      // 2026-12-12: the roof's shape was a screen down the card, under the copy's placing rows).
      this.buildingRows(el, p.id, def);
      if (!designing) this.structureRows(el, p, def);
    }
    const update = (label: string, after: SetPiecePlacement) => this.app.run(label, updateSetPieceCommand(this.app.doc, p, after, coreCatalog, this.app.placeLib));
    el.append(row('Piece', text(`${setPieceFamilyLabel(def.family)} · ${def.id.startsWith('local.') ? 'your own' : 'shipped'}`)));
    const library = this.libraryButton(def.id, 'ed-sp-insp-library');
    if (library) el.append(library);
    const worn = p.pack ?? def.building?.style ?? '';
    const look = this.lookSelect(def, worn, (v) => this.applyLook([p.id], v, { el: look, was: worn }));
    look.id = 'ed-sp-insp-look';
    el.append(row('Style', look));
    if (isBuilding(def)) this.storeyStyleRows(el, p, def);
    const saveLook = button('Save as my style…', () => this.saveLookDialog(p.id));
    saveLook.id = 'ed-sp-save-look';
    saveLook.title = 'Name this style as it shows (its style with your paint across the piece) and keep it in My styles, for other pieces and maps';
    el.append(saveLook);
    if (designing) el.append(small('Where a copy stands, its ground, mirror and turn, and its breakable walls are set on the map, copy by copy.'));
    else {
      const mirror = document.createElement('input');
      mirror.type = 'checkbox';
      mirror.id = 'ed-sp-insp-mirror';
      mirror.checked = p.mirror;
      const why = setPieceMirrorRefusal(def);
      mirror.disabled = !!why && !p.mirror;
      mirror.title = why ?? 'East and west swapped, over the same cells (M)';
      mirror.addEventListener('change', () => this.app.run('Mirror', mirrorSetPieceCommand(this.app.doc, p.id, coreCatalog, this.app.placeLib)));
      el.append(row('Mirror', mirror));
      if (why) el.append(small(why));
      el.append(...this.app.inspector.cellFields(p.id, [p.x, p.y, p.z], 'Move set piece'));
      // (A building has its Placing above. A piece with rooms or stairs of its own stays on its level: structures.ts standsAtAnyHeight.)
      if (!isBuilding(def) && standsAtAnyHeight(def))
        this.heightRows(el, 'ed-sp-insp', structureDatum(p), (v) => this.app.run('Set piece height', seatCommand(this.app.doc, p.id, { mode: 'free' }, v, this.app.placeLib)), 'How high it stands, metres: all of it rises together, so it need not stand on a whole level');
      el.append(row('Rotation', text(`${p.rotation * 90}° (R turns it)`)), this.app.inspector.quickFacings(p.id, (p.rotation * Math.PI) / 2));
    }
    // Ports: where it meets what's round it; one a wall stands in is a warning (and red on its outline).
    const states = setPiecePortStates(p, def, this.app.mapBoxes());
    const portsHead = document.createElement('h3');
    portsHead.textContent = `Ports (${states.length})`;
    el.append(portsHead);
    const list = document.createElement('ul');
    list.className = 'ed-sp-ports';
    for (const s of states) {
      const li = document.createElement('li');
      li.className = s.blockedBy ? 'warning' : s.closed ? 'closed' : 'ok';
      const name = this.portName(s);
      const Name = `${name[0]!.toUpperCase()}${name.slice(1)}`;
      li.textContent = s.blockedBy
        ? `⚠ ${Name} faces a wall: ${this.blockerName(s.blockedBy)}. Open it (Walls tool, or cut the block), or move the piece`
        : s.closed
          ? `${Name}: walled (nothing meets it; a room built against it with a doorway opens it)`
          : `${Name}: clear`;
      list.append(li);
    }
    if (states.length) el.append(list);
    else el.append(small('No ports: it meets nothing round it.'));
    // Overrides: a role's value for this piece only, and parts left out.
    const roles = rolesUsed(def);
    if (roles.length) {
      const head = document.createElement('h3');
      head.textContent = 'Materials';
      el.append(head, small(`Each comes from its style (or the theme); pick another here${isBuilding(def) ? '' : ' for this piece only'}: your paint, over the style.`));
      for (const role of roles) el.append(row(ROLE_LABELS[role], this.roleSelect(p, def, role, update)));
      if (roles.includes('frames')) el.append(small('Frames: round its doorways and windows. Collegiate Rubble frames them in its own stone.'));
    }
    // Options (format v42): a choice that swaps some of its parts (a dorm bay's room doors, wide or slim).
    if (def.options?.length) {
      const head = document.createElement('h3');
      head.textContent = 'Options';
      el.append(head);
      const now = placementOptions(p, def);
      for (const o of def.options) {
        const sel = document.createElement('select');
        sel.dataset.option = o.name;
        sel.id = `ed-sp-insp-opt-${o.name}`;
        for (const c of o.choices) sel.append(new Option(c.label, c.value, false, c.value === now[o.name]));
        const blurb = () => o.choices.find((c) => c.value === sel.value)?.blurb ?? '';
        sel.title = blurb();
        // The same function a step list's `option` runs headless (editor/setPieceEdit.ts placementWithOption).
        sel.addEventListener('change', () => update(`Set piece ${o.label.toLowerCase()}`, placementWithOption(p, def, o.name, sel.value)));
        el.append(row(o.label, sel));
        const b = blurb();
        if (b) el.append(small(b));
      }
    }
    // A building's parts are derived from it (the Build tool edits it): no list to tick.
    const partsHead = document.createElement('h3');
    partsHead.textContent = `Parts (${def.parts.length})`;
    if (isBuilding(def)) {
      el.append(partsHead, small('Derived from the building: its floors, walls, openings, roof and stairs. Edit them with the Build tool (Shift+O).'));
      const saveAs = button('Save as set piece…', () => this.saveSelectionDialog());
      saveAs.id = 'ed-bld-save';
      saveAs.title = 'Save a copy of the building in your set pieces (My set pieces, and My structures), to place again';
      const acts = document.createElement('div');
      acts.className = 'buttons';
      acts.append(saveAs);
      el.append(acts, idLine(`${p.id} · ${def.id}`));
      return;
    }
    el.append(partsHead, small('Untick a part to leave it out of this piece only. Explode to tiles to edit the parts one by one.'));
    const hidden = new Set(p.overrides?.hide ?? []);
    const parts = document.createElement('div');
    parts.className = 'ed-sp-parts';
    def.parts.forEach((part, i) => {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !hidden.has(i);
      box.dataset.part = String(i);
      box.addEventListener('change', () => update(box.checked ? 'Show set piece part' : 'Hide set piece part', placementWithPart(p, i, box.checked)));
      const lab = document.createElement('label');
      // A part only one choice of an option has: named with it, and greyed while that choice is off.
      const when = Object.entries(part.when ?? {}).map(([k, v]) => {
        const o = def.options?.find((x) => x.name === k);
        const name = (one: string) => o?.choices.find((c) => c.value === one)?.label ?? one;
        return `${o?.label ?? k}: ${typeof v === 'string' ? name(v) : v.length > 2 ? `${v.length} choices` : v.map(name).join(' or ')}`;
      });
      const live = partInPlay(part, placementOptions(p, def));
      if (!live) lab.className = 'off';
      lab.append(box, document.createTextNode(`${this.partLabel(part)}${when.length ? ` (${when.join(', ')})` : ''}`));
      parts.append(lab);
    });
    el.append(parts);
    // A map's own piece: edits to the piece itself, every copy (Use style role, Make option from parts).
    definitionEditRows(this.app, el, def, (part) => this.partLabel(part));
    const acts = document.createElement('div');
    acts.className = 'buttons';
    const explode = button('Explode to tiles', () => this.explode(p.id));
    explode.id = 'ed-sp-explode';
    explode.title = 'Turn it into its parts: ordinary tiles, blocks and props to edit one by one (one undo step puts the set piece back)';
    const saveAs = button('Save as set piece…', () => this.saveSelectionDialog());
    saveAs.title = 'Save a copy of it (with its style and overrides) in your set pieces';
    acts.append(explode, saveAs);
    // What its parts can't keep, said before the button is pressed (the message after says it again).
    const lost = withStorableFront(p, def).note;
    const trim = trimLost(p, def, this.app.doc.classicStructure.theme, withMapLooks(this.app.doc, this.app.placeLib));
    if (lost || trim) {
      const says = (when: string, what?: string) => (what ? [`${when}: ${what.charAt(0).toLowerCase()}${what.slice(1)}.`] : []);
      const warn = small([...says('As parts (Explode or Save)', lost), ...says('Exploded', trim)].join(' '));
      warn.id = 'ed-sp-parts-lose';
      el.append(warn);
    }
    el.append(acts);
    el.append(idLine(`${p.id} · ${def.id}`));
  }

  /**
   * The Building rows (MapMaker phase 1; a set piece made of parts): its name, size and storeys, its roof, and the Build
   * tool to edit it.
   */
  buildingRows(el: HTMLElement, id: string, def: SetPieceDefinition & { building: BuildingData }): void {
    const b = def.building;
    const size = buildingSize(b);
    const head = document.createElement('h3');
    head.textContent = 'Building';
    el.append(head);
    const name = document.createElement('input');
    name.id = 'ed-bld-name';
    // (In the Structure Designer the name is the structure's, which its Save writes; the scratch map's building is only what it is drawn from.)
    const designer = this.app.designer;
    name.value = designer.on ? designer.givenName : def.displayName;
    name.maxLength = 60;
    name.addEventListener('change', () => (designer.on ? designer.rename(name.value) : this.app.run('Rename building', cmdOf(renameBuildingCommand(this.app.doc, id, name.value, this.app.placeLib)))));
    el.append(row('Name', name));
    const sizeText = text(`${size.width} × ${size.depth} bays (${size.width * 4} × ${size.depth * 4} m) · ${size.bays} bay${size.bays === 1 ? '' : 's'}`);
    sizeText.id = 'ed-bld-size';
    el.append(row('Size', sizeText));
    const storeys = text(b.storeys.filter((s) => s.bays.length).map((s) => `${levelName(s.z)}: ${s.bays.length}${s.stairs?.length ? `, ${s.stairs.length} stair${s.stairs.length === 1 ? '' : 's'}` : ''}`).join(' · '));
    storeys.id = 'ed-bld-storeys';
    el.append(row('Storeys', storeys));
    // (Its shape: on a linked copy asked about first, all copies or Make unique: copyScope.ts.)
    const shape = (label: string, make: CopyChange['all'], control: CopyControl, done?: () => void) => this.app.copyScope.change(id, { label, all: make, done }, control);
    const lib = this.app.placeLib;
    const roof = document.createElement('select');
    roof.id = 'ed-bld-roof';
    for (const k of ROOF_KINDS) roof.append(new Option(ROOF_LABELS[k], k, false, b.roof === k));
    roof.title = 'Its roof from the footprint (MapMaker 2b): flat with a parapet, none, or a solid wedge over each rectangle of its top rooms (gable, hip, lean-to) or a dome';
    roof.addEventListener('change', () => {
      const kind = roof.value as BuildingData['roof'];
      shape('Building roof', (d) => setRoofCommand(d, id, kind, lib), { el: roof, was: b.roof });
    });
    el.append(row('Roof', roof));
    // (v68) Its plinth: the ground floor raised on a base, porch steps at every way out (docs/MAPMAKER_BUILD_TOOL.md).
    const plinth = document.createElement('select');
    plinth.id = 'ed-bld-plinth';
    plinth.append(new Option('None (floor on the ground)', '', false, !b.plinth));
    for (const h of PLINTH_HEIGHTS) plinth.append(new Option(`${h} m · ${Math.round(h / 0.25)} step${h === 0.25 ? '' : 's'}`, String(h), false, b.plinth === h));
    plinth.title = 'Raises the building on a solid base, with steps from every ground-floor door, arch and open side down to the ground. Not with a basement';
    // A refusal (a basement, something in the steps' way) leaves the choice as the building is.
    plinth.addEventListener('change', () => {
      const h = plinth.value ? Number(plinth.value) : null;
      shape('Building plinth', (d) => plinthCommand(d, id, h, lib), { el: plinth, was: b.plinth ? String(b.plinth) : '' });
    });
    el.append(row('Plinth', plinth));
    // (v63) Its posts where walls meet: from its style (the default), a look, or none (docs/STRUCTURE_DESIGNER.md section 18).
    const posts = document.createElement('select');
    posts.id = 'ed-bld-posts';
    const auto = postLookOf({ style: b.style });
    posts.append(new Option(`From its style (${auto === 'none' ? 'none' : POST_LOOK_LABELS[auto].toLowerCase()})`, 'style', false, b.posts === undefined));
    for (const look of BUILD_POSTS) posts.append(new Option(POST_LOOK_LABELS[look], look, false, b.posts === look));
    posts.append(new Option('None (only posts put by hand)', 'none', false, b.posts === 'none'));
    posts.title = 'The posts that come by themselves where its walls meet (corners, T and X joins, free ends). The Post part changes one corner';
    posts.addEventListener('change', () => {
      const look = posts.value === 'style' ? undefined : (posts.value as PostLook | 'none');
      shape('Building posts', (d) => setPostsCommand(d, id, look, lib), { el: posts, was: b.posts ?? 'style' });
    });
    el.append(row('Posts', posts));
    // (MapMaker 2b) Its stairs' kinds: only those with the same socket and way out (a straight flight and a ramp).
    const placement = this.app.placementOf(id);
    if (placement) {
      // (v67; one card per stair since the stair-card tidy) Each stair: its type (kinds with the same socket and way
      // out), what it is made of, where it steps off, and its ticks, under one heading naming the stair.
      for (const st of b.storeys)
        (st.stairs ?? []).forEach((s, i) => {
          const kinds = sameExitKinds(s.kind);
          const can = stairOptionKinds(s.kind);
          if (kinds.length < 2 && !can.look) return;
          const [fx, fy] = parseBay(s.bay);
          const [mx, my] = toMap(placement, fx, fy);
          const level = placement.z + st.z;
          const set = (patch: Parameters<typeof stairOptionsCommand>[4], control: CopyControl) => shape('Change the stair', (d) => stairOptionsCommand(d, mx, my, level, patch, lib), control);
          const card = document.createElement('div');
          card.className = 'ed-bld-stair-card';
          const head = document.createElement('div');
          head.className = 'ed-bld-stair-head';
          head.textContent = `${STAIR_KIND_LABELS[s.kind].replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase())} · ${levelName(level)}, ${bayName(this.app.doc, mx, my) ?? `${mx},${my}`}`;
          const box = document.createElement('div');
          box.className = 'ed-bld-stair-opts';
          box.id = `ed-bld-stair-opts-${st.z}-${i}`;
          card.append(head, box);
          const field = (label: string, control: HTMLElement, title: string) => {
            const l = document.createElement('label');
            l.className = 'ed-bld-stair-field';
            l.title = title;
            const name = document.createElement('span');
            name.textContent = label;
            l.append(name, control);
            box.append(l);
          };
          if (kinds.length >= 2) {
            const sel = document.createElement('select');
            sel.id = `ed-bld-stair-${st.z}-${i}`;
            sel.className = 'ed-bld-stair';
            for (const k of kinds) sel.append(new Option(STAIR_KIND_LABELS[k].replace(/^An? /, '').replace(/^./, (c) => c.toUpperCase()), k, false, s.kind === k));
            sel.addEventListener('change', () => {
              const kind = sel.value as BuildingStair['kind'];
              shape('Stair type', (d) => stairKindCommand(d, mx, my, level, kind, lib), { el: sel, was: s.kind });
            });
            field('Type', sel, 'Change stair type: kinds with the same socket and way out');
          }
          if (can.look) {
            const look = document.createElement('select');
            look.dataset.opt = 'look';
            look.append(new Option('Stone', '', false, !s.look));
            for (const k of STAIR_LOOKS) look.append(new Option(STAIR_LOOK_LABELS[k], k, false, s.look === k));
            look.addEventListener('change', () => set({ look: (look.value || null) as (typeof STAIR_LOOKS)[number] | null }, { el: look, was: s.look ?? '' }));
            field('Made of', look, 'What the stair is made of');
          }
          if (can.exit) {
            // (v67) Where it steps off at the top: straight on, or to a side from a landing in a long stair's third bay.
            const off = document.createElement('select');
            off.dataset.opt = 'exit';
            const now = s.long && s.exit ? s.exit : '';
            for (const [v, t] of [['', 'Straight on'], ['left', 'To the left'], ['right', 'To the right']] as const) off.append(new Option(t, v, false, now === v));
            off.addEventListener('change', () => set(off.value ? { long: true, wide: null, exit: off.value as 'left' | 'right' } : { exit: null }, { el: off, was: now }));
            field('Steps off', off, 'Where you step off at the top. To a side, the stair is three bays long: two of flight and a landing in the third (needs that bay, and the one beside it, in the building)');
          }
          const ticks = document.createElement('div');
          ticks.className = 'ed-bld-stair-ticks';
          const tick = (opt: 'open' | 'rails' | 'turn' | 'long' | 'wide', label: string, on: boolean, title: string) => {
            const l = document.createElement('label');
            const c = document.createElement('input');
            c.type = 'checkbox';
            c.checked = on;
            c.dataset.opt = opt;
            l.title = title;
            // A refusal (no room for its new socket) leaves the box as the stair is.
            c.addEventListener('change', () => set(opt === 'turn' ? { turn: c.checked ? 'left' : null } : ({ [opt]: c.checked ? true : null } as Parameters<typeof stairOptionsCommand>[4]), { el: c, was: on }));
            l.append(c, ` ${label}`);
            ticks.append(l);
          };
          if (can.open) tick('open', 'Open treads', !!s.open, 'Boards on two stringers instead of a solid block to the floor');
          if (can.rails) tick('rails', 'Handrails', !!s.rails, 'A handrail down each side of its flights');
          if (can.turn) tick('turn', 'Turns left', s.turn === 'left', 'The other hand: its socket and where it arrives are mirrored (needs those bays in the building)');
          if (can.long) tick('long', 'Long (3 bays)', !!s.long, 'A shallower stair over three bays instead of two (needs the third bay in the building)');
          if (can.wide) tick('wide', 'Wide (2 bays)', !!s.wide, 'One flight across this bay and the one to its right, 7 m wide (needs those bays in the building; a wide stair goes straight on at the top)');
          if (ticks.childElementCount) box.append(ticks);
          el.append(card);
        });
      // The Walkable and headroom checks (MapMaker 2b).
      const found = placedChecks(this.app.doc, { placement, def }, this.app.placeLib);
      const checks = document.createElement('div');
      checks.id = 'ed-bld-checks';
      checks.className = found.length ? 'ed-bld-checks bad' : 'ed-bld-checks';
      if (!found.length) checks.textContent = '✓ Walkable · headroom on every stair';
      for (const c of found) {
        const line = document.createElement('div');
        line.textContent = `⚠ ${c.message} (${c.at})`;
        line.dataset.check = c.check;
        checks.append(line);
      }
      el.append(row('Checks', checks));
      // (MapMaker 2d) Its fight line: the longest line of sight from inside it (View → Fights measures it).
      el.append(this.app.fights.buildingRow(placement, b));
    }
    // "Why this shape?" (MapMaker 2b): every rule that made its parts, with a switch for the ones it can do without.
    const why = button('Why this shape?', () => {
      panel.hidden = !panel.hidden;
      why.classList.toggle('on', !panel.hidden);
    });
    why.id = 'ed-bld-why';
    why.title = 'The rules that made its parts from its bays, walls and openings: what each did and why, with switches';
    const panel = document.createElement('div');
    panel.id = 'ed-bld-whypanel';
    panel.className = 'ed-bld-why';
    panel.hidden = !this.whyOpen.has(id);
    why.addEventListener('click', () => (panel.hidden ? this.whyOpen.delete(id) : this.whyOpen.add(id)));
    for (const w of whyThisShape(b)) {
      const line = document.createElement('div');
      line.className = 'ed-bld-rule';
      line.dataset.rule = w.rule;
      const name = document.createElement('b');
      name.textContent = `${w.name} · ${w.parts} part${w.parts === 1 ? '' : 's'}`;
      line.append(name);
      if (w.switch) {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = w.on;
        box.id = `ed-bld-rule-${w.switch}`;
        box.title = w.on ? `Turn ${w.name.toLowerCase()} off for this building` : `Turn ${w.name.toLowerCase()} back on`;
        box.addEventListener('change', () => {
          const [sw, on] = [w.switch!, box.checked];
          shape(`${w.name} ${on ? 'on' : 'off'}`, (d) => (sw === 'corners' ? setPostsCommand(d, id, on ? undefined : 'none', lib) : setRuleCommand(d, id, sw, on, lib)), { el: box, was: w.on });
        });
        const lab = document.createElement('label');
        lab.className = 'ed-bld-switch';
        lab.append(box, document.createTextNode(w.on ? ' on' : ' off'));
        line.append(lab);
      }
      const txt = document.createElement('div');
      txt.className = 'ed-bld-rulewhy';
      txt.textContent = w.why;
      line.append(txt);
      panel.append(line);
    }
    const dig = button('Dig basement', () => {
      const r = digBasementCommand(this.app.doc, id, lib);
      if ('error' in r) return this.app.toast(r.error);
      shape('Dig basement', (d) => digBasementCommand(d, id, lib), { el: dig }, () => this.app.setLevel(r.level));
    });
    dig.id = 'ed-bld-dig';
    dig.title = 'A storey under its ground floor, walled round, with a stair up (the ground cut round it); then edit it on the Basement level';
    dig.disabled = b.storeys.some((q) => q.z < 0 && q.bays.length);
    const adapt = document.createElement('div');
    adapt.className = 'buttons';
    adapt.append(why, dig);
    el.append(adapt, panel);
    // The bay inspector is Tile View on the building (MapMaker phase 1 step 3): Enter, a double-click, or this button.
    const bays = button('Bay inspector…', () => this.app.openTileView({ kind: 'setpiece', id }));
    bays.id = 'ed-bld-bays';
    bays.title = 'Its storeys as tabs, its bays as a plan, each bay’s four sides (Enter, or double-click the building)';
    const edit = button('Edit with the Build tool', () => this.app.buildTool());
    edit.id = 'ed-bld-edit';
    edit.title = 'Shift+O: Room, Floor, Wall, Opening, Stair and Erase on its bays (PgUp/PgDn: its storeys)';
    const acts = document.createElement('div');
    acts.className = 'buttons';
    acts.append(bays, edit);
    el.append(acts);
  }

  /** A role's value for one placement: the look's (the default), or one of the game's materials, facades, door styles or glass. */
  roleSelect(p: SetPiecePlacement, def: SetPieceDefinition, role: SetPieceRole, update: (label: string, after: SetPiecePlacement) => void): HTMLSelectElement {
    const sel = document.createElement('select');
    sel.dataset.role = role;
    const pack = placementPack(p, this.app.doc.classicStructure.theme, this.lookLib, def);
    const fromLook = pack?.roles[role] ?? def.roles?.[role];
    const label = (v: unknown): string => {
      if (v && typeof v === 'object' && 'material' in v) return coreMaterials.get((v as SurfaceStyle).material)?.displayName ?? (v as SurfaceStyle).material;
      if (typeof v === 'string') return role === 'facade' ? (FACADE_LABELS[v as keyof typeof FACADE_LABELS] ?? v) : role === 'door' ? (DOOR_STYLE_LABELS[v as DoorStyle] ?? v) : role === 'glass' ? (v === 'none' ? 'No glass' : (GLASS_KIND_LABELS[v as GlassKind] ?? v)) : v;
      return "the theme's";
    };
    // (v69) A building's Materials are the building's own: every copy wears them, but one that has its own there.
    const now = p.overrides?.roles?.[role] ?? def.building?.roles?.[role];
    // Which layer it shows (painting plan, "Saved looks"): your paint, else the look, else the theme.
    sel.dataset.layer = now !== undefined ? 'paint' : fromLook !== undefined ? 'look' : 'theme';
    sel.classList.add(`layer-${sel.dataset.layer}`);
    sel.title = now !== undefined ? 'Your paint on this piece (over its style)' : fromLook !== undefined ? 'From its style' : "From the map's Structure theme";
    sel.append(new Option(`From the ${fromLook === undefined ? 'theme' : 'look'} (${label(fromLook)})`, '', false, now === undefined));
    const nowKey = now === undefined ? '' : typeof now === 'object' ? (now as SurfaceStyle).material : String(now);
    if (isMaterialRole(role)) {
      let group: HTMLOptGroupElement | null = null;
      for (const m of coreMaterials.all()) {
        // Ground materials on the floor, paving and roof roles only (painting plan, 2a).
        if (m.category === 'Ground' && !roleTakesGround(role) && m.id !== nowKey) continue;
        if (group?.label !== m.category) {
          group = document.createElement('optgroup');
          group.label = m.category;
          sel.append(group);
        }
        group.append(new Option(m.displayName, m.id, false, m.id === nowKey));
      }
    } else {
      const values: readonly string[] = role === 'facade' ? FACADES : role === 'door' ? DOOR_STYLES : [...GLASS_KINDS, 'none'];
      for (const v of values) sel.append(new Option(label(v), v, false, v === nowKey));
    }
    sel.addEventListener('change', () => {
      if (def.building) {
        const value = !sel.value ? null : isMaterialRole(role) ? { material: sel.value, tint: null } : sel.value;
        const lib = this.app.placeLib;
        const dress = { roles: { [role]: value } };
        this.app.copyScope.change(p.id, {
          label: `Building ${ROLE_LABELS[role].toLowerCase()}`,
          all: (d) => dressBuildingCommand(d, p.id, dress, lib),
          one: (d) => dressCopyCommand(d, p.id, dress, lib),
          done: (to) => to === 'all' && this.offerClearOwn(p.piece),
        }, { el: sel, was: nowKey });
        return;
      }
      const roles: Record<string, unknown> = { ...(p.overrides?.roles ?? {}) };
      if (!sel.value) delete roles[role];
      else roles[role] = isMaterialRole(role) ? { material: sel.value, tint: null } : sel.value;
      const overrides: NonNullable<SetPiecePlacement['overrides']> = { ...(p.overrides ?? {}) };
      if (Object.keys(roles).length) overrides.roles = roles as NonNullable<SetPiecePlacement['overrides']>['roles'];
      else delete overrides.roles;
      const { overrides: _old, ...rest } = p;
      void _old;
      update(`Set piece ${ROLE_LABELS[role].toLowerCase()}`, Object.keys(overrides).length ? { ...rest, overrides } : rest);
    });
    return sel;
  }

  /** One of a set piece's parts, in words (the inspector's parts list). */
  partLabel(part: SetPieceDefinition['parts'][number]): string {
    switch (part.kind) {
      case 'tile':
        return `${coreCatalog.get(part.tile)?.displayName ?? part.tile} · ${levelName(part.z)}`;
      case 'block':
        return `Block ${part.size.map((v) => +v.toFixed(2)).join(' × ')} m`;
      case 'prop':
        return getProp(part.model)?.displayName ?? part.model;
      case 'door':
        return 'Door';
      case 'ladder':
        return 'Ladder';
      case 'water':
        return `Water ${part.size.map((v) => +v.toFixed(2)).join(' × ')} m`;
      default:
        return 'Light';
    }
  }
}

/** A Build tool result as the command `app.run` takes. */
function cmdOf<T extends { command: EditCommand }>(r: T | { error: string }): EditCommand | { error: string } {
  return 'error' in r ? r : r.command;
}
