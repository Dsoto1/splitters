import {
  mapBayAt,
  wellAt,
  addSpawnCommand,
  buildZone,
  coreCatalog,
  deleteCommand,
  fitDoor,
  FREE_MEASURE_KEYS,
  getItem,
  getProp,
  groupThings,
  outerGroupOf,
  selectionOf,
  ghostRefuses,
  levelName,
  MOUNT_DEFS,
  moverGroupOf,
  newId,
  lakeOf,
  newScenarioEntities,
  placeNpcCommand,
  placePresetCommand,
  placeTileCommand,
  isEnvModel,
  propDrop,
  propFrame,
  SCENARIO_PALETTE,
  bedsOn,
  snapMeasurePoint,
  sizedToWall,
  snapDoorToBlockWall,
  snapsToDoorway,
  snapToDoorway,
  surfaceHit,
  type MapEntity,
  type MeasurePoint,
  type ScenarioPaletteKey,
  type Selection,
  type Vec3,
  type WorldBox
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import type { GroupSpot } from './propGroupTools.ts';
import { addedEntities, snap } from './editorParts.ts';

/** Placing and erasing: where each kind of thing lands under the pointer (snapped, on the ground, in a doorway, on a surface), what the placing tools' ghosts show, and Erase (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class Placing {
  constructor(readonly app: EditorApp) {}

  /** Where the pointer is, outside the play area: the scenery zone (building is fine) or past the build limit. */
  zoneNote(): string {
    const p = this.app.hoverPoint;
    if (!p) return '';
    const zone = buildZone(this.app.doc, p.x, p.z);
    if (zone === 'scenery') return 'Scenery zone, outside the playable boundary: building here is fine';
    if (zone === 'beyond') return 'Past the build limit: no tiles can be placed here';
    return '';
  }

  placeAtHover(): void {
    // Spawns, pickups, props, vehicles and NPCs over nothing or outside the boundary: the ghost is red and says why, and the click places nothing (ghostWhy.ts).
    if (ghostRefuses(this.app.hover.entityGhost()?.note)) return;
    if (this.app.tool.kind === 'setpiece' && this.app.hoverCell) {
      const [x, y, z] = this.app.hoverCell;
      this.app.pieces.placeSetPiece(this.app.tool.piece, x, y, z);
    } else if (this.app.tool.kind === 'tile' && this.app.tool.preset && this.app.hoverCell) {
      // A tile preset (the Parts tab): the tile's room as a building of parts, one undo step (editor/presets.ts); in the
      // Structure Designer without its loose blocks.
      const [x, y, z] = this.app.hoverCell;
      const r = placePresetCommand(this.app.doc, this.app.tool.tile, x, y, z, this.app.rotation, coreCatalog, this.app.placeLib, this.app.designer.on);
      if ('error' in r) return this.app.toast(`Can't place: ${r.error}`, true);
      const name = coreCatalog.get(this.app.tool.tile)?.displayName ?? this.app.tool.tile;
      if (this.app.run(`Place ${name}`, r.command)) this.app.toast(`${name}: placed as a building of parts${r.without ? ', without its loose blocks: a structure holds only its parts, props and lights' : ' (the Build tool edits it: Shift+O)'}`);
    } else if (this.app.tool.kind === 'tile' && this.app.buildUpHover) {
      // Build up (a Room picked, over a piece that can take a storey): that storey, its sides copied from below.
      this.app.edits.buildUp([this.app.buildUpHover.below.id]);
    } else if (this.app.tool.kind === 'tile' && this.app.hoverCell) {
      const [x, y, z] = this.app.hoverCell;
      const placed = placeTileCommand(this.app.doc, this.app.tool.tile, x, y, z, this.app.rotation);
      if ('error' in placed) return this.app.toast(`Can't place: ${placed.error}`, true);
      if (placed.floorOf) {
        // A Platform on another piece's empty upper storey: that piece's own floor there (one cell, one piece).
        const host = coreCatalog.get(placed.floorOf.tile)?.displayName ?? placed.floorOf.tile;
        if (this.app.run(`Floor on ${levelName(z)} of ${host}`, placed.command)) this.app.toast(`${host}: a floor on ${levelName(z)} here (part of the ${host}: untick “Floor on ${levelName(z)}” in its inspector to take it out)`);
        return;
      }
      const name = coreCatalog.get(this.app.tool.tile)?.displayName ?? this.app.tool.tile;
      this.app.run(`Place ${name}`, placed.command);
    } else if (this.app.tool.kind === 'spawn' && this.app.hoverPoint) {
      const p = this.placeSpot()!;
      const { command, id } = addSpawnCommand(p, this.app.spawnYaw);
      if (this.app.run('Place spawn', command)) this.app.setSelection({ tiles: [], entities: [id] });
    } else if (this.app.tool.kind === 'pickup' && this.app.hoverPoint) {
      const p = this.placeSpot()!;
      const id = newId('pickup');
      const name = getItem(this.app.tool.item)?.displayName ?? 'pickup';
      if (this.app.run(`Place ${name}`, { kind: 'addEntities', entities: [{ id, kind: 'pickup', position: p, item: this.app.tool.item, respawnSeconds: null }] })) this.app.setSelection({ tiles: [], entities: [id] });
    } else if (this.app.tool.kind === 'prop' && this.app.hoverPoint) {
      // Where the ghost shows it: on the surface under the pointer, with Randomise's next turn, size and variant.
      const { at: p, yaw, scale, variant } = this.propPlacement(this.app.tool.model);
      const id = newId('prop');
      const name = getProp(this.app.tool.model)?.displayName ?? 'prop';
      if (!this.app.env.confirmPlace(this.app.tool.model, p!, scale, variant)) return;
      if (this.app.run(`Place ${name}`, { kind: 'addEntities', entities: [{ id, kind: 'prop', position: p!, model: this.app.tool.model, yaw, scale, solid: true, tint: null, ...(variant !== undefined ? { variant } : {}) }] })) {
        this.app.propOpts.placed();
        this.app.setSelection({ tiles: [], entities: [id] });
      }
    } else if (this.app.tool.kind === 'propgroup') {
      this.app.propGroups.place();
    } else if (this.app.tool.kind === 'mount' && this.app.hoverPoint) {
      const p = this.placeSpot()!;
      const id = newId('mount');
      const def = MOUNT_DEFS[this.app.tool.model];
      if (this.app.run(`Place ${def.displayName}`, { kind: 'addEntities', entities: [{ id, kind: 'mount', position: p, model: this.app.tool.model, yaw: this.app.propYaw, faction: null, respawnSeconds: null }] })) this.app.setSelection({ tiles: [], entities: [id] });
    } else if (this.app.tool.kind === 'scenario' && this.app.hoverPoint) {
      const { p, yaw } = this.scenarioSpot(this.app.tool.key)!;
      // The Lake card fills a basin in the terrain: nothing to fill on a map without one.
      if (this.app.tool.key === 'water:lake' && !this.app.doc.terrain) return this.app.toast('A lake fills a basin in the terrain, and this map has no terrain (Ground → Terrain makes one)', true);
      let placed = newScenarioEntities(this.app.tool.key, p, yaw, this.app.doc);
      const entity = placed[placed.length - 1]!;
      const label = SCENARIO_PALETTE.find((x) => x.key === (this.app.tool as { key: string }).key)?.label ?? 'object';
      // Doors that fit themselves: a door cuts the wall it goes in to its own doorway and hangs in the wall's middle.
      // One put into a Room doorway takes that size.
      const fit = entity.kind === 'door' ? fitDoor(this.app.doc, sizedToWall(this.app.doc, entity)) : null;
      if (fit) placed = placed.map((e) => (e.id === fit.door.id ? fit.door : e));
      const add = { kind: 'addEntities' as const, entities: placed };
      if (this.app.run(`Place ${label}`, fit?.commands.length ? { kind: 'batch', commands: [add, ...fit.commands] } : add)) {
        this.app.setSelection({ tiles: [], entities: [entity.id] });
        if (entity.kind === 'water' && entity.lake) {
          // Say what it filled: a lake put on open ground runs to the edge of the terrain.
          const f = lakeOf(entity, this.app.shownGround);
          if (f) this.app.toast(f.spills ? `Lake: its water reaches the edge of the terrain. Sculpt a basin for it, or lower its Level in the inspector` : `Lake: ${f.count} cells filled, ${(f.level - f.lowest).toFixed(1)} m at its deepest. Its Level is in the inspector`, f.spills);
        }
      }
    } else if (this.app.tool.kind === 'npc' && this.app.hoverPoint) {
      const r = placeNpcCommand(this.app.doc, this.app.tool.key, this.placeSpot()!, this.app.scenarioYaw);
      if ('error' in r) return this.app.toast(r.error, true);
      if (this.app.run(`Place ${r.label}`, r.command)) this.app.setSelection({ tiles: [], entities: [r.id] });
    }
  }

  /** Where the Scenario tool puts an object, and its facing: on the level's floor, or in the doorway for doors and the like. */
  scenarioSpot(key: ScenarioPaletteKey): { p: [number, number, number]; yaw: number } | null {
    if (!this.app.hoverPoint) return null;
    // Game modes' markers stand on the ground under the pointer, like spawns and pickups (a Breakthrough spawn group on a
    // hill went in at the level's height, under the hill); the rest go on the level being edited.
    const onGround = this.app.hoverOnTerrain && /^(spawn:|objective:|sector$|flag$|hill$|bombsite$|hostage$|rescue$)/.test(key);
    const y = onGround ? Math.round(this.app.hoverPoint.y * 100) / 100 : this.app.level * this.app.doc.classicStructure.levelHeight;
    // A door over a wall of free blocks goes in that wall (doors that fit themselves); otherwise on a cell side.
    const inBlocks = key === 'door' || key === 'door_locked' || key.startsWith('door:') ? snapDoorToBlockWall(this.app.doc, this.app.hoverPoint.x, y, this.app.hoverPoint.z) : null;
    if (inBlocks) return { p: inBlocks.position, yaw: inBlocks.yaw };
    if (snapsToDoorway(key)) {
      const d = snapToDoorway(this.app.hoverPoint.x, this.app.hoverPoint.z, this.app.doc.classicStructure.cellSize);
      return { p: [d.x, y, d.z], yaw: d.yaw };
    }
    return { p: [snap(this.app.hoverPoint.x, this.app.snapStep(0.5)), y, snap(this.app.hoverPoint.z, this.app.snapStep(0.5))], yaw: this.app.scenarioYaw };
  }

  /** What the Scenario or NPC tool would place: made once per object, facing and edit (factions, sizes), then moved with the pointer. */
  objectGhostCache: { key: string; at: [number, number, number]; entities: MapEntity[] } | null = null;

  objectGhost(): { key: string; entities: MapEntity[] } | null {
    const t = this.app.tool;
    const spot = t.kind === 'scenario' ? this.scenarioSpot(t.key) : t.kind === 'npc' && this.app.hoverPoint ? { p: this.placeSpot()!, yaw: this.app.scenarioYaw } : null;
    if (!spot || (t.kind !== 'scenario' && t.kind !== 'npc')) return null;
    const key = `${t.kind}:${t.key}:${spot.yaw}:${this.app.history.revision}`;
    let c = this.objectGhostCache;
    if (c?.key !== key) {
      const entities = t.kind === 'scenario' ? newScenarioEntities(t.key, spot.p, spot.yaw, this.app.doc) : addedEntities(placeNpcCommand(this.app.doc, t.key, spot.p, spot.yaw));
      c = this.objectGhostCache = { key, at: spot.p, entities };
    }
    const [dx, dy, dz] = [spot.p[0] - c.at[0], spot.p[1] - c.at[1], spot.p[2] - c.at[2]];
    return { key, entities: c.entities.map((e) => ({ ...e, position: [e.position[0] + dx, e.position[1] + dy, e.position[2] + dz] }) as MapEntity) };
  }

  /** Erase what's under the pointer, picked the way Select picks it: a whole moving build (Alt: just that piece). */
  eraseAtHover(single = false): void {
    const hit = this.app.hover.pick();
    if (!hit) return this.app.toast(`Nothing to erase here on ${levelName(this.app.level)}`, true);
    // (With a prop group in hand, right-click takes a whole group back, as it went in.)
    const together = this.app.tool.kind === 'propgroup' && !single ? outerGroupOf(this.app.doc, hit.id) : null;
    if (together) {
      const sel = selectionOf(this.app.doc, groupThings(this.app.doc, together));
      if (this.app.run('Erase group', deleteCommand(this.app.doc, sel))) this.app.toast('Erased the group · Ctrl+Z to undo');
      return;
    }
    const group = hit.kind === 'entity' && !single ? moverGroupOf(this.app.doc, hit.id) : null;
    const sel: Selection = hit.kind === 'tile' ? { tiles: [hit.id], entities: [] } : hit.kind === 'setpiece' ? { tiles: [], entities: [], setPieces: [hit.id] } : { tiles: [], entities: group ?? [hit.id] };
    const name = group && group.length > 1 ? 'moving build' : this.app.hover.targetName(hit);
    if (this.app.run(`Erase ${name}`, deleteCommand(this.app.doc, sel))) this.app.toast(`Erased ${name} · Ctrl+Z to undo`);
  }

  /**
   * One placement rule for spawns, pickups, vehicles and NPCs: on the terrain where the pointer
   * meets it, else on the floor of the level being edited; snapped to the snap setting (Ctrl or
   * Shift: free).
   */
  placeSpot(step = 0.5): [number, number, number] | null {
    const h = this.app.hoverPoint;
    if (!h) return null;
    const y = this.app.hoverOnTerrain ? Math.round(h.y * 100) / 100 : this.app.level * this.app.doc.classicStructure.levelHeight;
    return [snap(h.x, this.app.snapStep(step)), y, snap(h.z, this.app.snapStep(step))];
  }

  /** The prop tool's next placement of `model`: where (propSpot) and, with Randomise, its turn, size and variant. */
  propPlacement(model: string): { at: [number, number, number] | null; yaw: number; scale: number; variant?: number } {
    const roll = this.app.propOpts.next(model, this.app.propYaw);
    const wall = this.wallSpot(model, roll.yaw, roll.scale, roll.variant);
    return { at: wall?.position ?? this.propSpot(model, roll.yaw, roll.scale), yaw: wall?.yaw ?? roll.yaw, scale: roll.scale, ...(roll.variant !== undefined ? { variant: roll.variant } : {}) };
  }

  /** Where a prop comes to stand against the wall it is held at, with Stand against walls ticked; null away from walls, with Ctrl, and for one that grows. */
  wallSpot(model: string, yaw = this.app.propYaw, scale = 1, variant?: number): GroupSpot | null {
    if (!this.app.propOpts.walls || isEnvModel(model)) return null;
    const spot = this.app.propGroups.spotOf(propFrame({ model, scale, ...(variant !== undefined ? { variant } : {}) }), yaw);
    if (!spot?.against.length) return null;
    // (On the ground it beds like any prop.)
    const bed = spot.on === 'ground' ? bedsOn(this.app.viewDoc)({ model, position: spot.position, yaw: spot.yaw, scale }) : null;
    return bed === null ? spot : { ...spot, position: [spot.position[0], bed, spot.position[2]] };
  }

  /**
   * Where a prop of `model` goes under the pointer: on whatever the pointer is over (a tabletop, a roof, a ledge, the
   * ground: surfaceSnap's propDrop against the map as drawn and the ground as shown), its x and z snapped (Ctrl or
   * Shift: free). On the ground it is bedded into the ground as made, the pads round buildings in it (settle.ts bedsOn;
   * the view re-beds it on the ground as shown). Over nothing, on the level being edited, as before.
   */
  propSpot(model: string, yaw = this.app.propYaw, scale = 1): [number, number, number] | null {
    const at = this.here(`prop:${model}:${yaw}:${scale}`, () => this.propSpotNow(model, yaw, scale));
    return at && [...at];
  }

  /**
   * What a place under the pointer works out to, once for as long as the pointer, the view, the map and the ground as
   * drawn stay as they are: the ghost, the note beside it, the status line and the click ask the same (each works its way
   * through all of a map's boxes).
   */
  here<T>(what: string, work: () => T): T {
    const { app } = this;
    const [p, ray] = [app.hoverPoint, app.ray];
    const key = [p?.x, p?.y, p?.z, ray?.origin.x, ray?.origin.y, ray?.origin.z, ray?.dir.x, ray?.dir.y, ray?.dir.z, app.hoverOnTerrain, app.level, app.showAll, app.freePlacing(), app.snapStep(0.25), app.history.revision].join();
    const [boxes, ground] = [this.surfaceBoxes(), app.shownGround];
    if (this.hereFor?.key !== key || this.hereFor.boxes !== boxes || this.hereFor.ground !== ground) this.hereFor = { key, boxes, ground, found: new Map() };
    const { found } = this.hereFor;
    if (!found.has(what)) found.set(what, work());
    return found.get(what) as T;
  }
  private hereFor: { key: string; boxes: unknown; ground: unknown; found: Map<string, unknown> } | null = null;

  private propSpotNow(model: string, yaw: number, scale: number): [number, number, number] | null {
    if (!this.app.hoverPoint) return null;
    const free = this.app.freePlacing();
    const step = this.app.snapStep(0.25);
    const snapXZ = (v: number) => (free ? Math.round(v * 100) / 100 : snap(v, step));
    const ray = this.app.ray;
    const def = getProp(model);
    const drop = ray ? propDrop(ray.origin, ray.dir, this.surfaceBoxes(), this.app.shownGround, { model, yaw, scale, ...(def ? { size: def.size } : {}) }, snapXZ) : null;
    if (drop && drop.hit.distance <= this.planeDistance()) {
      const p = drop.position;
      if (drop.on === 'ground') p[1] = bedsOn(this.app.viewDoc)({ model, position: p, yaw, scale }) ?? p[1];
      return p;
    }
    const p: [number, number, number] = [snapXZ(this.app.hoverPoint.x), this.app.level * this.app.doc.classicStructure.levelHeight, snapXZ(this.app.hoverPoint.z)];
    if (this.app.hoverOnTerrain) p[1] = bedsOn(this.app.viewDoc)({ model, position: p, yaw, scale }) ?? p[1];
    return p;
  }

  /**
   * On an upper level, how far off the level's own plane is under the pointer: where that is nearer than what the ray
   * meets, a thing goes on it (placing over open air up there). (B2b, 1d's (d)) Over a stairwell the level has no floor:
   * it drops onto the stair or the floor below.
   */
  planeDistance(): number {
    const { hoverPoint: p, ray, level } = this.app;
    if (!p || !ray || level <= 0 || this.app.hoverOnTerrain) return Infinity;
    const [bx, by] = mapBayAt(p.x, p.z);
    return wellAt(this.app.view.guides.links, bx, by, level) ? Infinity : Math.hypot(p.x - ray.origin.x, p.y - ray.origin.y, p.z - ray.origin.z);
  }

  /** What props and the measure tool land on: the map as drawn, with its blocks and solid props. */
  surfaceBoxes(): WorldBox[] {
    return this.app.surfaces.get(this.app.viewDoc, this.app.visibleBoxes, this.app.level, this.app.showAll);
  }

  /** The measure tool's point under the pointer: snapped to the grid, surfaces and objects' tops (Ctrl or Alt: free). */
  /** Where a bot hint goes under the pointer: the top of what is there (a roof, a ledge, the ground), else the level's plane. */
  hintPointAtHover(): Vec3 | null {
    const ray = this.app.ray;
    const hit = ray ? surfaceHit(ray.origin, ray.dir, this.surfaceBoxes(), this.app.shownGround) : null;
    const p = hit && hit.on !== 'side' ? hit.point : this.app.hoverPoint;
    return p && { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100, z: Math.round(p.z * 100) / 100 };
  }

  measurePointAtHover(): MeasurePoint | null {
    const ray = this.app.ray;
    if (!ray) return null;
    const boxes = this.surfaceBoxes();
    const hit = surfaceHit(ray.origin, ray.dir, boxes, this.app.shownGround);
    const free = FREE_MEASURE_KEYS.some((k) => this.app.keys.has(k));
    if (!hit) {
      const p = this.app.hoverPoint;
      return p ? { at: { x: p.x, y: p.y, z: p.z }, snapped: 'free' } : null;
    }
    return snapMeasurePoint(hit, boxes, this.app.shownGround, this.app.snapStep(0.5), free, (id) => this.app.surfaces.objects.has(id));
  }
}
