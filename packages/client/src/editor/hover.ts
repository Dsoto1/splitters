import {
  brushRingMarks,
  buildUpPlacement,
  bayName,
  bayRangeName,
  buildUpTargetAt,
  checkNote,
  coreCatalog,
  coreThemes,
  EDGE_STYLE_LABELS,
  edgeChoiceAt,
  edgeTargetAt,
  tallEdgeRefusal,
  entityGhostNote,
  entityLabel,
  FOLIAGE_LEVELS,
  getItem,
  getProp,
  ghostRefuses,
  levelName,
  partRuleOf,
  mapBayEdgeAt,
  mapBayAt,
  edgeStyleAt,
  mapFactions,
  MOUNT_DEFS,
  NPC_PALETTE,
  placementCells,
  rosterSize,
  standSays,
  SCENARIO_PALETTE,
  groundLayerAt,
  terrainHeightAt,
  terrainRaycast,
  tileAt,
  tileGhostCheck,
  ghostHeadroom,
  turnLabel,
  zoneNote as zoneGhostNote,
  type GhostEntityKind,
  type GhostNote,
  type MapEntity,
  type PlacementCheck,
  type TerrainBrush,
  type TileDefinition,
  type TilePlacement,
  type Vec3,
  type WorldBox
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { $, escapeHtml } from './editorDom.ts';
import { perfOn } from '../game/perfSwitches.ts';
import { isSmallThing, pickRadius, type Hit } from './editorParts.ts';
import { groundWords } from './paintTools.ts';
import { raycastBoxes, type BoxHit } from './raycast.ts';
import { PART_PICK_HINT } from './partPick.ts';
import { boxLevels, isCutAway } from './surfaceBoxes.ts';
import type { WallPick } from './wallCardPanel.ts';

/** What's under the pointer: the pointer's ray onto the level, the ground and surfaces, picking, the hover card and status line, and the placing ghosts with why one is refused (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class Hover {
  constructor(readonly app: EditorApp) {}

  /** The set piece under the pointer (Select), for the linked copies' outlines (structureOutlines.ts). */
  hoveredPiece: string | null = null;

  /** The boxes Paint and Walls can point at: everything drawn but the invisible barriers (map edge, ground fence). */
  /** What Paint and Walls cast at: everything drawn but the invisible walls; for Structure paint, thin boxes a little fatter. */
  paintable: { from: WorldBox[]; boxes: WorldBox[]; paint: WorldBox[] } = { from: [], boxes: [], paint: [] };

  /** The level an entity stands on (things a little below a floor, like props bedded into ground, count as on it). */
  entityLevel(e: MapEntity): number {
    return Math.floor((e.position[1] + 0.5) / this.app.doc.classicStructure.levelHeight);
  }

  /** Standing on the terrain rather than a floor: reachable from any level. */
  onTerrain(e: MapEntity): boolean {
    const t = this.app.shownGround;
    if (!t) return false;
    const y = terrainHeightAt(t, e.position[0], e.position[2]);
    return y !== null && Math.abs(e.position[1] - y) < 1;
  }

  /** Whether the pointer may act on this entity from the current level. */
  reachable(e: MapEntity): boolean {
    if (this.app.showAll || this.onTerrain(e)) return true;
    const h = this.app.doc.classicStructure.levelHeight;
    const bottom = e.position[1];
    const top = bottom + ('size' in e && Array.isArray(e.size) ? e.size[1] : e.kind === 'prop' ? (getProp(e.model)?.size[1] ?? 1) * e.scale : 2);
    return top >= this.app.level * h - 0.5 && bottom < (this.app.level + 1) * h - 0.1;
  }

  /** Display name of a pick target. */
  targetName(hit: Hit): string {
    if (hit.kind === 'setpiece') {
      const p = this.app.placementOf(hit.id);
      return (p && this.app.pieceDef(p.piece)?.displayName) ?? 'set piece';
    }
    if (hit.kind === 'tile') {
      const t = this.app.doc.classicStructure.tiles.find((x) => x.id === hit.id);
      return coreCatalog.get(t?.tile ?? '')?.displayName ?? 'tile';
    }
    const e = this.app.doc.entities.find((x) => x.id === hit.id);
    if (!e) return 'item';
    return e.kind === 'spawn' ? 'Player Spawn' : e.kind === 'pickup' ? (getItem(e.item)?.displayName ?? 'pickup') : entityLabel(this.app.doc, e);
  }

  /**
   * What is under the cursor, for Select and Erase. The nearest thing the
   * pointer ray actually hits wins: an entity's drawn model, a free block or
   * water, or a tile's walls and floors. Tiles must be on the current level;
   * entities on it, or standing on the terrain (any level). Failing a hit, an
   * entity near the pointer, then the tile in the hovered cell.
   */
  pick(): Hit | null {
    // One look per hover update (the outline and the card ask the same question of the same pointer and map).
    if (this.hoverPick) return this.hoverPick.hit;
    const hit = this.pickNow();
    if (this.hovering) this.hoverPick = { hit, part: this.partId };
    return hit;
  }

  /** (MapMaker 2b) The part of a set piece the last pick landed on (its expansion's id, `sp_<placement>_<n>`), or null. */
  pickedPart(): string | null {
    if (this.hoverPick) return this.hoverPick.part;
    this.pick();
    return this.partId;
  }
  private partId: string | null = null;

  private hovering = false;
  private hoverPick: { hit: Hit | null; part: string | null } | null = null;
  /** The drawn map's entities by id, per document as drawn (built once, not on every pointer move). */
  private readonly entitiesById = new WeakMap<object, Map<string, MapEntity>>();

  /**
   * Everything under the pointer, for a click again at the same spot to step through (MapMaker: picking things inside
   * others): what a click picks first, then whatever else the pointer's ray passes through, nearest first (things,
   * walls and floors of this level, set pieces), then a marker on the floor, the cell's tile and a set piece's cell.
   */
  pickAll(): Hit[] {
    const out: Hit[] = [];
    const seen = new Set<string>();
    const add = (h: Hit | null) => {
      if (!h || seen.has(`${h.kind}:${h.id}`)) return;
      seen.add(`${h.kind}:${h.id}`);
      out.push(h);
    };
    add(this.pick());
    const all: { hit: Hit; d: number }[] = [];
    this.pickNow(all);
    for (const h of all.sort((a, b) => a.d - b.d)) add(h.hit);
    return out;
  }

  private pickNow(all?: { hit: Hit; d: number }[]): Hit | null {
    // The map as drawn: a set piece's parts (tiles and entities of the expansion) pick their placement, as one.
    const view = this.app.viewDoc;
    const partOf = this.app.expansion.partOf;
    const whole = (h: { kind: 'tile' | 'entity'; id: string }): Hit => {
      const placement = partOf.get(h.id);
      return placement ? { kind: 'setpiece', id: placement } : { kind: h.kind, id: h.id };
    };
    // (What a click picks: the part it landed on kept, for the hover's "Made by" line.)
    if (!all) this.partId = null;
    const picked = (h: { kind: 'tile' | 'entity'; id: string }): Hit => {
      if (!all) this.partId = partOf.has(h.id) ? h.id : null;
      return whole(h);
    };
    let byId = this.entitiesById.get(view.entities);
    if (!byId) this.entitiesById.set(view.entities, (byId = new Map(view.entities.map((e) => [e.id, e]))));
    // What the outliner hides or locks (editor-only) can't be picked: a set piece's parts follow their placement.
    const blocked = this.app.outliner.blocked;
    const free = (id: string) => !blocked.size || !(blocked.has(id) || blocked.has(partOf.get(id) ?? ''));
    // (Nor what isn't drawn: a building's roof and storeys above the level being edited, over the things in its rooms.)
    const drawn = (e: MapEntity) => this.app.showAll || !partOf.has(e.id) || !isCutAway(view, e, this.app.level, this.app.view.deckLevels);
    const ok = (e: MapEntity | undefined): e is MapEntity => !!e && free(e.id) && this.reachable(e) && this.app.view.entityShown(e.id) && drawn(e);
    // A tile with a cell on this level (asked only of the few tiles the ray meets, not of every tile on every move).
    let tilesById = this.tilesById.get(view.classicStructure.tiles);
    if (!tilesById) {
      this.tilesById.set(view.classicStructure.tiles, (tilesById = new Map()));
      for (const t of view.classicStructure.tiles) tilesById.set(t.id, [...(tilesById.get(t.id) ?? []), t]);
    }
    const tileHere = (id: string): boolean => free(id) && (tilesById.get(id) ?? []).some((t) => (placementCells(t) ?? []).some((c) => c[2] === this.app.level));
    let best: { kind: 'tile' | 'entity'; id: string; d: number } | null = null;
    const ray = this.app.ray;
    // A small thing (a spawn, a pickup, a light, logic) the ray passes through: drawn through walls (its icon), so
    // picked through them too, whatever stands in front (a spawn dragged inside a set piece's stair).
    let small: string | null = null;
    if (ray) {
      const ents = this.app.view.pickEntities(ray.origin, ray.dir).filter((h) => ok(byId.get(h.id)));
      const ent = ents[0];
      if (ent) best = { kind: 'entity', id: ent.id, d: ent.distance };
      small = ents.find((h) => isSmallThing(byId.get(h.id)!))?.id ?? null;
      const wanted = (b: WorldBox) => b.kind !== 'barrier' && (tileHere(b.sourceId) || ok(byId.get(b.sourceId)));
      const hit = this.nearestBox(ray, wanted);
      // A model a hair behind the box it stands in still counts (crates in a doorway, props on a floor).
      if (hit && (!best || hit.distance < best.d - 0.05)) best = { kind: tileHere(hit.box.sourceId) ? 'tile' : 'entity', id: hit.box.sourceId, d: hit.distance };
      if (all) {
        for (const h of ents) all.push({ hit: whole({ kind: 'entity', id: h.id }), d: h.distance });
        for (const h of this.boxesAlong(ray, wanted)) all.push({ hit: whole({ kind: tileHere(h.box.sourceId) ? 'tile' : 'entity', id: h.box.sourceId }), d: h.distance });
      }
    }
    if (all) {
      const p = this.app.hoverPoint;
      if (p) for (const e of view.entities) if (Math.hypot(e.position[0] - p.x, e.position[2] - p.z) < pickRadius(e) && ok(e)) all.push({ hit: whole({ kind: 'entity', id: e.id }), d: Infinity });
      const cell = this.app.hoverCell;
      if (cell) {
        const tile = tileAt(view, cell[0], cell[1], this.app.level);
        if (tile && free(tile.id)) all.push({ hit: whole({ kind: 'tile', id: tile.id }), d: Infinity });
        for (const [id, cells] of this.app.expansion.footprints) if (free(id) && cells.some((c) => c[0] === cell[0] && c[1] === cell[1] && c[2] === this.app.level)) all.push({ hit: { kind: 'setpiece', id }, d: Infinity });
      }
    }
    if (small) return picked({ kind: 'entity', id: small });
    if (best?.kind === 'entity') return picked(best);
    const p = this.app.hoverPoint;
    if (p) {
      let near: { id: string; d: number } | null = null;
      for (const e of view.entities) {
        // (Near enough first: that rules out nearly all of them before the dearer questions are asked.)
        const d = Math.hypot(e.position[0] - p.x, e.position[2] - p.z);
        if (d < pickRadius(e) && (!near || d < near.d) && ok(e)) near = { id: e.id, d };
      }
      // Flat markers (zones, squads, pads) on the floor under the pointer win over the floor itself.
      if (near && (!best || best.kind === 'tile')) return picked({ kind: 'entity', id: near.id });
    }
    if (best) return picked(best);
    const cell = this.app.hoverCell;
    if (!cell) return null;
    const tile = tileAt(view, cell[0], cell[1], this.app.level);
    if (tile && free(tile.id)) return picked({ kind: 'tile', id: tile.id });
    // A cell a set piece claims (its footprint holds every level of it), even where none of its parts stands.
    const held = this.app.expansion.footprints;
    for (const [id, cells] of held) if (free(id) && cells.some((c) => c[0] === cell[0] && c[1] === cell[1] && c[2] === this.app.level)) return { kind: 'setpiece', id };
    // Under the ground (Select only: Erase takes what is seen): the pointer is on the ground over a buried piece, a
    // tunnel a level or more down, with nothing of this level there. The piece nearest under the ground wins.
    const under = this.app.tool.kind === 'select' ? this.buriedUnderPointer(free) : null;
    return under ? whole({ kind: 'tile', id: under }) : null;
  }

  /** The drawn map's tiles by id, per list of tiles (as `entitiesById`). */
  private readonly tilesById = new WeakMap<object, Map<string, TilePlacement[]>>();
  /** Each drawn box's middle and reach (squared, with a little to spare), for the list of boxes as last drawn. */
  private boxReach: { from: readonly WorldBox[]; at: Float64Array } | null = null;

  /**
   * The nearest of the drawn boxes the ray hits that `wanted` takes: the same box as raycastBoxes over the wanted
   * ones, found without sorting every box into wanted or not on every pointer move. A box the ray passes clear of
   * (outside the ball round it) is never tried, and `wanted` is asked only of a box hit nearer than the best so far.
   */
  private nearestBox(ray: { origin: Vec3; dir: Vec3 }, wanted: (b: WorldBox) => boolean): BoxHit | null {
    const boxes = this.app.visibleBoxes;
    if (this.boxReach?.from !== boxes) {
      const at = new Float64Array(boxes.length * 4);
      boxes.forEach((b, i) => {
        const r = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2 + 0.05;
        at.set([(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2, r * r], i * 4);
      });
      this.boxReach = { from: boxes, at };
    }
    const at = this.boxReach.at;
    const { origin, dir } = ray;
    const dd = dir.x * dir.x + dir.y * dir.y + dir.z * dir.z || 1;
    const one: WorldBox[] = [boxes[0]!];
    let best: BoxHit | null = null;
    for (let i = 0; i < boxes.length; i++) {
      const ox = at[i * 4]! - origin.x;
      const oy = at[i * 4 + 1]! - origin.y;
      const oz = at[i * 4 + 2]! - origin.z;
      const along = ox * dir.x + oy * dir.y + oz * dir.z;
      if (ox * ox + oy * oy + oz * oz - (along * along) / dd > at[i * 4 + 3]!) continue;
      one[0] = boxes[i]!;
      const hit = raycastBoxes(origin, dir, one);
      if (hit && (!best || hit.distance < best.distance) && wanted(hit.box)) best = hit;
    }
    return best;
  }

  /**
   * The nearest face of a set piece's drawn parts the pointer's ray hits (Alt-click's one part of a building), or null.
   * Parts on the levels above the one being edited are cut away (outlines only): the ray goes through them.
   */
  pieceFace(placement: string): BoxHit | null {
    const ray = this.app.ray;
    return ray ? this.nearestBox(ray, this.pieceBoxes(placement)) : null;
  }

  /**
   * Every face of a set piece's drawn parts the pointer's ray passes into, nearest first (Alt-click again: the parts
   * under the one picked). Cut-away levels are skipped, as for pieceFace.
   */
  pieceFaces(placement: string): BoxHit[] {
    const ray = this.app.ray;
    return ray ? this.boxesAlong(ray, this.pieceBoxes(placement)) : [];
  }

  /** The drawn boxes of a set piece Alt-click looks at: not barriers, not on a level cut away above the one edited. */
  private pieceBoxes(placement: string): (b: WorldBox) => boolean {
    const levelOf = boxLevels(this.app.viewDoc);
    const of = new Set(this.app.sectionsOf(placement));
    const shown = (b: WorldBox) => this.app.showAll || levelOf(b) <= this.app.level;
    return (b) => b.kind !== 'barrier' && of.has(this.app.expansion.partOf.get(b.sourceId ?? '') ?? '') && shown(b);
  }

  /**
   * (MapMaker 2c) The wall the pointer is on, for the wall's card: a building's bay edge (a wall, opening or door part
   * of the set piece `hit` names) or a tile's cell side (a face standing upright on the tile `hit` names). Null on a
   * floor, a roof, or anything else.
   */
  wallUnderPointer(hit: Hit | null): WallPick | null {
    const ray = this.app.ray;
    if (!ray || !hit || hit.kind === 'entity') return null;
    const doc = this.app.doc;
    // A building's door (an entity part with no box of its own to pick): the doorway whose door the ray passes through
    // before any wall face, from where the door stands.
    if (hit.kind === 'setpiece') {
      let best: { t: number; at: [number, number, number] } | null = null;
      for (const d of this.app.expansion.map.entities) {
        if (d.kind !== 'door' || this.app.expansion.partOf.get(d.id) !== hit.id) continue;
        const acrossX = Math.abs(Math.sin(d.yaw ?? 0)) > 0.7;
        const along = acrossX ? ray.dir.x : ray.dir.z;
        if (Math.abs(along) < 1e-6) continue;
        const t = ((acrossX ? d.position[0] : d.position[2]) - (acrossX ? ray.origin.x : ray.origin.z)) / along;
        if (t <= 0 || (best && t >= best.t)) continue;
        const x = ray.origin.x + ray.dir.x * t;
        const y = ray.origin.y + ray.dir.y * t;
        const z = ray.origin.z + ray.dir.z * t;
        const off = acrossX ? z - d.position[2] : x - d.position[0];
        if (Math.abs(off) < 1.8 && y >= d.position[1] && y <= d.position[1] + 3) best = { t, at: d.position };
      }
      const wall = best && this.nearestBox(ray, this.pieceBoxes(hit.id));
      if (best && (!wall || wall.distance > best.t - 0.3)) {
        const e = mapBayEdgeAt(best.at[0], best.at[2]);
        const level = Math.floor((best.at[1] + 0.01) / doc.classicStructure.levelHeight);
        return { kind: 'building', placement: hit.id, level, edge: { bay: e.bay, side: e.side } };
      }
    }
    // A building's levels cut away above the one edited aren't in the way (as for Alt-click): a wall seen through the
    // ceiling that isn't drawn is the wall clicked.
    const face = this.nearestBox(ray, hit.kind === 'tile' ? (b) => b.kind !== 'barrier' && b.sourceId === hit.id : this.pieceBoxes(hit.id));
    if (!face || Math.abs(face.normal[1]) > 0.5) return null;
    const p: [number, number, number] = [ray.origin.x + ray.dir.x * face.distance, ray.origin.y + ray.dir.y * face.distance, ray.origin.z + ray.dir.z * face.distance];
    if (hit.kind === 'tile') {
      const target = edgeTargetAt(doc, p, face.normal);
      return target ? { kind: 'tile', tile: hit.id, target } : null;
    }
    const rule = partRuleOf(doc, face.box.sourceId ?? '', this.app.placeLib)?.rule;
    if (rule !== 'wall' && rule !== 'opening' && rule !== 'door') return null;
    // Into the wall a little (walls stand inside the outline): the bay edge nearest that point.
    const q: [number, number] = [p[0] - face.normal[0] * 0.1, p[2] - face.normal[2] * 0.1];
    const e = mapBayEdgeAt(q[0], q[1]);
    const level = Math.floor((p[1] + 0.01) / doc.classicStructure.levelHeight);
    return { kind: 'building', placement: hit.id, level, edge: { bay: e.bay, side: e.side } };
  }

  /**
   * For the Build tool's openings: a point by the building wall (or opening) the pointer is on, on the level being
   * edited, so a click on a wall as seen puts the opening in that wall (the pointer's point on the level's floor lies
   * behind a wall pointed at above its foot). The pointer's ray is followed in plan from where it comes down to the
   * walls' height to where it meets the level's floor: the first bay edge it crosses with a wall or an opening on it is
   * the wall (so a window's hole, or a sofa in front, changes nothing). Null where it crosses none.
   */
  wallPointUnderPointer(): { x: number; z: number } | null {
    const ray = this.app.ray;
    if (!ray || ray.dir.y > -1e-3) return null;
    const h = this.app.doc.classicStructure.levelHeight;
    const floor = this.app.level * h;
    const t0 = Math.max(0, (floor + h - 0.5 - ray.origin.y) / ray.dir.y);
    const t1 = (floor - ray.origin.y) / ray.dir.y;
    const run = (t1 - t0) * Math.hypot(ray.dir.x, ray.dir.z);
    if (t1 <= t0 || run > 60) return null;
    const steps = Math.max(1, Math.ceil(run / 0.1));
    let at = { x: ray.origin.x + ray.dir.x * t0, z: ray.origin.z + ray.dir.z * t0 };
    let bay = mapBayAt(at.x, at.z);
    for (let i = 1; i <= steps; i++) {
      const t = t0 + ((t1 - t0) * i) / steps;
      const next = { x: ray.origin.x + ray.dir.x * t, z: ray.origin.z + ray.dir.z * t };
      const nb = mapBayAt(next.x, next.z);
      const sides: ('N' | 'E' | 'S' | 'W')[] = [];
      if (nb[0] !== bay[0]) sides.push(nb[0] > bay[0] ? 'E' : 'W');
      if (nb[1] !== bay[1]) sides.push(nb[1] > bay[1] ? 'N' : 'S');
      for (const side of sides) {
        const style = edgeStyleAt(this.app.doc, { bay, side }, this.app.level, this.app.placeLib);
        // (The point just before the line, in the bay the ray leaves: its nearest edge is this one.)
        if (style && style !== 'open') return at;
      }
      at = next;
      bay = nb;
    }
    return null;
  }

  /** Every drawn box the ray hits that `wanted` takes, nearest first, one hit a box (as nearestBox, without stopping at the first). */
  private boxesAlong(ray: { origin: Vec3; dir: Vec3 }, wanted: (b: WorldBox) => boolean): BoxHit[] {
    const boxes = this.app.visibleBoxes;
    const out: BoxHit[] = [];
    const one: WorldBox[] = [boxes[0]!];
    for (const b of boxes) {
      one[0] = b;
      const hit = raycastBoxes(ray.origin, ray.dir, one);
      if (hit && wanted(hit.box)) out.push(hit);
    }
    return out.sort((a, b) => a.distance - b.distance);
  }

  /** The buried piece (a tile with a bore: map/groundBore.ts) under the place on the ground the pointer is on, if any. */
  private buriedUnderPointer(free: (id: string) => boolean): string | null {
    const ray = this.app.ray;
    const ground = this.app.shownGround;
    const at = ray && ground ? terrainRaycast(ground, ray.origin, ray.dir) : null;
    if (!at) return null;
    const view = this.app.viewDoc;
    const { cellSize, levelHeight } = view.classicStructure;
    const cx = Math.round(at.x / cellSize);
    const cy = Math.round(at.z / cellSize);
    let best: { id: string; level: number } | null = null;
    for (const t of view.classicStructure.tiles) {
      if (!coreCatalog.get(t.tile)?.bore || !free(t.id)) continue;
      for (const c of placementCells(t) ?? []) {
        // Its floor under the ground there, and the highest such.
        if (c[0] !== cx || c[1] !== cy || c[2] * levelHeight > at.y || (best && best.level >= c[2])) continue;
        best = { id: t.id, level: c[2] };
      }
    }
    return best?.id ?? null;
  }

  /** The cells built on the level being edited (tiles and set pieces' parts), worked out once per document version and level. */
  private builtCells: { key: string; cells: Set<string> } | null = null;

  /** Whether a piece stands on the level being edited in the cell under a point (the automatic see-through ground). */
  builtNear(p: { x: number; z: number }, cellSize: number): boolean {
    const key = `${this.app.history.revision}:${this.app.level}`;
    if (this.builtCells?.key !== key) {
      const cells = new Set<string>();
      for (const t of this.app.viewDoc.classicStructure.tiles) for (const c of placementCells(t) ?? []) if (c[2] === this.app.level) cells.add(`${c[0]},${c[1]}`);
      this.builtCells = { key, cells };
    }
    return this.builtCells.cells.has(`${Math.round(p.x / cellSize)},${Math.round(p.z / cellSize)}`);
  }

  // ---------------------------------------------------------------- hover / drag

  updatePointer(clientX: number, clientY: number): void {
    const { cellSize, levelHeight } = this.app.doc.classicStructure;
    this.app.ray = this.app.view.pointerRay(clientX, clientY);
    this.app.pointerAt = { x: clientX, y: clientY };
    this.app.hoverPoint = this.app.view.pickPlane(clientX, clientY, this.app.level * levelHeight);
    // The level view (docs/STRUCTURE_DESIGNER.md section 17): the grid and the level's tint round this point, its name by the pointer.
    this.app.view.levelPointer(this.app.hoverPoint, clientX, clientY, this.app.level);
    this.app.statusBar.pointerBay(this.app.hoverPoint);
    // Automatic see-through ground: on where a storey built on the level being edited is under the ground at the
    // pointer (a hillside building). Open ground alone never turns it on: spawns and props there go on the ground.
    this.app.view.glassPointer(this.app.hoverPoint && this.builtNear(this.app.hoverPoint, cellSize) ? this.app.hoverPoint : null);
    // The ground as shown (kept under the floors), not the document's own: under a floor that stands on a hill, the
    // ground as made is inside the floor, out of sight.
    const t = this.app.shownGround;
    this.app.terrain.terrainHover = null;
    this.app.hoverOnTerrain = false;
    let ground: { at: Vec3; distance: number } | null = null;
    if (t) {
      const ray = this.app.view.pointerRay(clientX, clientY);
      const hit = ray ? terrainRaycast(t, ray.origin, ray.dir) : null;
      if (hit && ray) ground = { at: hit, distance: Math.hypot(hit.x - ray.origin.x, hit.y - ray.origin.y, hit.z - ray.origin.z) };
      // Below ground: the glass ground is cut away round where the pointer meets it.
      this.app.view.setGroundCut(hit);
      if (hit && this.app.tool.kind === 'terrain') this.app.terrain.terrainHover = hit;
      // Spawns, pickups and props stand on the ground where it is nearer than the level plane (not below ground,
      // where the ground is glass and things go on the level being edited).
      // (Tiles and set pieces go on the grid: the level being edited, not the ground.)
      if (hit && ray && !this.app.view.groundGlass && this.app.tool.kind !== 'tile' && this.app.tool.kind !== 'setpiece' && this.app.tool.kind !== 'terrain' && this.app.tool.kind !== 'build' && this.app.tool.kind !== 'dressroom' && this.app.tool.kind !== 'breakwalls') {
        const dist = (p: Vec3) => Math.hypot(p.x - ray.origin.x, p.y - ray.origin.y, p.z - ray.origin.z);
        if (!this.app.hoverPoint || dist(hit) < dist(this.app.hoverPoint)) {
          this.app.hoverPoint = hit;
          this.app.hoverOnTerrain = true;
        }
      }
    }
    this.app.hoverCell = this.app.hoverPoint ? [Math.round(this.app.hoverPoint.x / cellSize), Math.round(this.app.hoverPoint.z / cellSize), this.app.level] : null;
    if (this.app.tool.kind === 'path') this.app.paths.hover(this.app.hoverPoint);
    if (this.app.tool.kind === 'playarea') this.app.playArea.hover(this.app.hoverPoint);
    if (this.app.tool.kind === 'measure') this.app.measure.setHover(this.app.placing.measurePointAtHover());
    if (this.app.tool.kind === 'breakwalls') this.app.breakWalls.hover();
    if (this.app.tool.kind === 'paint' || this.app.tool.kind === 'edge') {
      const ray = this.app.view.pointerRay(clientX, clientY);
      // Only what is drawn: the invisible walls round the map (60 m high) would catch the ray first from far out.
      if (this.paintable.from !== this.app.visibleBoxes) {
        const boxes = this.app.visibleBoxes.filter((b) => b.kind !== 'barrier');
        this.paintable = { from: this.app.visibleBoxes, boxes, paint: boxes.map(pickMargin) };
      }
      // Structure paint casts at everything drawn (tiles, free blocks, set-piece parts, bars; props say they aren't
      // paintable), thin boxes caught at their edges; a miss is never the ground (painting plan Phase 1).
      const face = ray ? raycastBoxes(ray.origin, ray.dir, this.app.tool.kind === 'paint' ? this.paintable.paint : this.paintable.boxes) : null;
      // The ground in front of a surface hides it.
      this.app.hoverFace = face && (!ground || face.distance < ground.distance) ? face : null;
    } else this.app.hoverFace = null;
    this.app.paint.hoverEdge = null;
    if (this.app.tool.kind === 'edge' && this.app.hoverFace) {
      const ray = this.app.view.pointerRay(clientX, clientY)!;
      const d = this.app.hoverFace.distance;
      const point: [number, number, number] = [ray.origin.x + ray.dir.x * d, ray.origin.y + ray.dir.y * d, ray.origin.z + ray.dir.z * d];
      this.app.paint.hoverEdge = edgeTargetAt(this.app.doc, point, this.app.hoverFace.normal);
    }
    // Build up: over an empty cell of this level whose storey below can take one, the Walls tool (when it isn't on a
    // side of this level) and the Place tool with a Room add that storey instead.
    this.app.buildUpHover = this.buildUpAt();
    if (this.app.buildUpHover) {
      this.app.paint.hoverEdge = null;
      this.app.hoverFace = null;
    }
    this.updateHover();
  }

  updateHover(): void {
    this.hovering = true;
    this.hoverPick = null;
    try {
      this.updateHoverTarget();
      this.updateHoverCard();
    } finally {
      this.hovering = false;
      this.hoverPick = null;
    }
  }

  /**
   * Hover card next to the pointer (reference board): the piece about to be
   * placed, or what Select / Erase would act on, with its size, theme and connectors.
   */
  updateHoverCard(): void {
    const tip = $('ed-tip');
    const at = this.app.pointerAt;
    const lines: string[] = [];
    /** Lines in red (why it can't be placed) or amber (a warning), by index in `lines`. */
    const marks = new Map<number, 'bad' | 'warn' | 'note'>();
    /** The path a click with Select would open (lit while the pointer is on it). */
    let previewPath: string | null = null;
    let title = '';
    let tone = '';
    const themeName = coreThemes.get(this.app.doc.classicStructure.theme)?.displayName ?? this.app.doc.classicStructure.theme;
    const tileLines = (def: TileDefinition, rotation: number) => {
      const span = (i: 0 | 1 | 2) => Math.max(...def.cells.map((c) => c[i])) - Math.min(...def.cells.map((c) => c[i])) + 1;
      return [`Size: ${span(0)} × ${span(1)} × ${span(2)}`, `Theme: ${themeName}`, `Connectors: ${def.ports.length}`, `Rotation: ${rotation * 90}°`];
    };
    /** A card of its own (Structure paint's layers): its HTML, in place of the title and lines. */
    let html: string | null = null;
    // The tile ghost's headroom marks: set again below while a tile with steps is over a cell.
    if (this.app.tool.kind !== 'tile' || !this.app.hoverCell) this.app.view.setHeadroomMarks(null);
    if (at && !this.app.input.drag && !this.app.looking) {
      const g = this.app.pieceHover;
      if (this.app.tool.kind === 'paint' && (this.app.hoverFace || this.app.hoverPoint)) {
        // Structure paint: what is under the cursor, the layers its look comes from (theme → look → your paint), the click.
        const card = this.app.paint.card();
        title = card.title;
        tone = `${card.tone} ed-paint-card`;
        html = card.html;
      } else if (this.app.tool.kind === 'terrain' && this.app.terrain.terrainBrush === 'paint' && this.app.terrain.terrainHover && this.app.shownGround) {
        // Ground paint: the ground under it, the Ground theme's base or painted, and what a click paints.
        const h = this.app.terrain.terrainHover;
        const g0 = groundLayerAt(this.app.shownGround, h.x, h.z);
        title = g0 ? `Ground · ${groundWords(g0)}` : 'Ground';
        tone = 'pick';
        lines.push(`Click paints ${this.app.terrain.groundName(this.app.terrain.terrainMaterial)} · radius ${this.app.terrain.brushRadius} m`, 'Shift+drag: back to the base · Alt-click: take this ground · Buildings stay as they are');
      } else if (this.app.tool.kind === 'build' && this.app.build.card()) {
        // The Build tool: the part, what the click or drag does, and why not (red).
        const card = this.app.build.card()!;
        title = card.title;
        tone = card.tone;
        lines.push(...card.lines);
        if (card.warn) marks.set(lines.push(`⚠ ${card.warn}`) - 1, 'warn');
        if (card.bad) marks.set(lines.push(`✗ ${card.bad}`) - 1, 'bad');
      } else if (this.app.buildUpHover) {
        // Build up (editor/buildUp.ts): a storey over the piece below, its walls and windows copied.
        const { below, up } = this.app.buildUpHover;
        const name = coreCatalog.get(below.tile)?.displayName ?? below.tile;
        title = 'Build up';
        tone = 'place';
        lines.push(`Build up: add a storey over ${name}`, `${levelName(up.z)} · walls and windows copied from below, doors as walls`, 'Click to build');
      } else if (this.app.tool.kind === 'setpiece' && this.app.hoverCell && g) {
        // The set piece about to be placed: what it is, how it's turned and themed, and whether it fits (and why not).
        title = g.def.displayName;
        tone = g.ok ? 'place' : 'bad';
        // A structure (docs/STRUCTURE_DESIGNER.md section 4): its height card in place of the level (Snap sets it).
        if (g.card) lines.push(g.card, `Turned ${g.placement.rotation * 90}° (R) · bay ${bayName(this.app.doc, g.placement.x * 2 + (g.placement.bay?.[0] ?? 0), g.placement.y * 2 + (g.placement.bay?.[1] ?? 0)) ?? 'outside the map'} · a linked copy`);
        else lines.push(...this.app.pieces.pieceLines(g.def, g.placement), `${levelName(this.app.level)} · ${this.cellBays(this.app.hoverCell)}`);
        // The ghost says why (ghostWhy.ts): a few words here, the whole reason on the status line.
        if (!g.ok) marks.set(lines.push(`✗ ${g.short}`) - 1, 'bad');
        else if (g.blocked) marks.set(lines.push(`⚠ ${g.blocked} of its ports face${g.blocked === 1 ? 's' : ''} a wall (red): open the wall there, or place it elsewhere`) - 1, 'warn');
        else {
          const zone = this.app.hoverPoint && zoneGhostNote(this.app.doc, g.placement.x * this.app.doc.classicStructure.cellSize, g.placement.y * this.app.doc.classicStructure.cellSize);
          if (zone) marks.set(lines.push(`ℹ ${zone.text}`) - 1, 'note');
          lines.push('Click to place');
        }
      } else if (this.app.tool.kind === 'tile' && this.app.hoverCell) {
        const def = coreCatalog.get(this.app.tool.tile);
        if (def) {
          title = def.displayName;
          lines.push(...tileLines(def, this.app.rotation), `${levelName(this.app.level)} · ${this.cellBays(this.app.hoverCell)}`);
          const check = this.tileGhost(this.app.tool.tile, [this.app.hoverCell[0], this.app.hoverCell[1], this.app.level]);
          const why = checkNote(check) ?? zoneGhostNote(this.app.doc, this.app.hoverCell[0] * this.app.doc.classicStructure.cellSize, this.app.hoverCell[1] * this.app.doc.classicStructure.cellSize);
          if (why) marks.set(lines.push(`${why.tone === 'bad' ? '✗' : 'ℹ'} ${why.text}`) - 1, why.tone === 'bad' ? 'bad' : 'note');
          // Live stair headroom (ghostWhy.ts ghostHeadroom): where its steps are too low, marked red on the ghost.
          const head = check.ok ? this.tileHeadroom(this.app.tool.tile, [this.app.hoverCell[0], this.app.hoverCell[1], this.app.level]) : null;
          if (head) marks.set(lines.push(`⚠ ${head.note.text}`) - 1, 'warn');
          this.app.view.setHeadroomMarks(head?.low ?? null);
          tone = check.ok ? 'place' : 'bad';
        }
      } else if (this.app.tool.kind === 'edge' && this.app.paint.hoverEdge) {
        // Walls & openings: the side about to be built, and (a tall style) why it can't go there, before the click.
        const e = this.app.paint.hoverEdge;
        const style = this.app.tool.style;
        title = EDGE_STYLE_LABELS[style];
        lines.push(`${{ N: 'North', E: 'East', S: 'South', W: 'West' }[e.side]} side · ${levelName(e.cell[2])} · now ${EDGE_STYLE_LABELS[edgeChoiceAt(this.app.doc, e)]}`);
        const refusal = tallEdgeRefusal(this.app.doc, e, style);
        if (refusal) marks.set(lines.push(`✗ ${refusal}`) - 1, 'bad');
        else lines.push('Click to build');
        tone = refusal ? 'bad' : 'place';
      } else if (this.entityGhost()) {
        // Spawns, pickups, props, vehicles, NPCs and objects: shown only when there is something to say.
        const g = this.entityGhost()!;
        title = g.title;
        tone = g.note.tone === 'note' ? 'place' : g.note.tone;
        marks.set(lines.push(`${g.note.tone === 'bad' ? '✗' : g.note.tone === 'warn' ? '⚠' : 'ℹ'} ${g.note.text}`) - 1, g.note.tone);
        lines.push(g.note.tone === 'bad' ? "Can't be placed here" : 'Click to place');
      } else if (this.app.tool.kind === 'style') {
        const hit = this.pick();
        const line = hit?.kind === 'setpiece' ? this.app.styles.hoverLine(hit.id) : null;
        if (hit && line) {
          title = this.targetName(hit);
          tone = 'pick';
          lines.push(line.text, line.same ? 'Pick another style card to change it' : 'Click to change its style (its paint stays on top)');
        }
      } else if (this.app.tool.kind === 'select' || this.app.tool.kind === 'erase') {
        const hit = this.pick();
        if (hit) {
          title = this.targetName(hit);
          tone = this.app.tool.kind === 'erase' ? 'erase' : 'pick';
          const below = hit.kind === 'tile' ? this.app.viewDoc.classicStructure.tiles.find((t) => t.id === hit.id) : undefined;
          if (below && !(placementCells(below) ?? []).some((c) => c[2] === this.app.level)) lines.push(`Under the ground, on ${levelName(below.z)}`);
          const placement = hit.kind === 'setpiece' ? this.app.placementOf(hit.id) : undefined;
          const def = placement && this.app.pieceDef(placement.piece);
          if (placement && def) {
            lines.push('Set piece (selects as one)', ...this.app.pieces.pieceLines(def, placement));
            // A building: Alt-click (Option-click) picks one of its parts, to delete just that.
            if (def.building && this.app.tool.kind === 'select') lines.push(PART_PICK_HINT);
            // (MapMaker 2b) A building's part: the rule that made it.
            const part = def.building ? this.pickedPart() : null;
            const made = part ? partRuleOf(this.app.doc, part, this.app.placeLib) : null;
            if (made) lines.push(`Made by ${made.info.name}: ${made.info.why}${made.stale ? ' (drawn before MapMaker 2b: the next edit redraws it)' : ''}`);
          }
          else if (hit.kind === 'tile') {
            const t = this.app.doc.classicStructure.tiles.find((x) => x.id === hit.id);
            const def = t && coreCatalog.get(t.tile);
            if (t && def) lines.push(...tileLines(def, t.rotation), levelName(t.z));
          } else {
            const e = this.app.doc.entities.find((x) => x.id === hit.id);
            if (e?.kind === 'encounter') lines.push(`${rosterSize(e.roster)} NPCs · ${mapFactions(this.app.doc).find((f) => f.id === e.faction)?.name ?? e.faction}`, `Order: ${e.order}`);
            else if (e?.kind === 'prop') lines.push(`Prop · scale ${e.scale}×`, (getProp(e.model)?.size ?? [1, 1, 1]).map((v) => (v * e.scale).toFixed(1)).join(' × ') + ' m');
            if (e) lines.push(`Height ${e.position[1].toFixed(1)} m`);
          }
          lines.push(this.app.tool.kind === 'erase' ? 'Click to erase' : 'Click to select');
        }
        // Select over a road, trail, track or route with nothing else under the pointer: a click opens it in Paths.
        const path = !hit && this.app.tool.kind === 'select' && !this.app.input.marquee ? this.app.paths.pathUnder(this.app.hoverPoint) : null;
        const what = path ? this.app.paths.describe(path) : null;
        previewPath = what ? path : null;
        if (what) {
          title = what.title;
          tone = 'pick';
          lines.push(...what.lines, 'Click to edit its points and length');
        }
      }
    }
    this.app.paths.preview(previewPath);
    if (tip.hidden !== !title) tip.hidden = !title;
    if (!title || !at) {
      this.tipShown = null;
      return;
    }
    const tipHtml = html ?? `<b>${escapeHtml(title)}</b>${lines.map((l, i) => `<span${marks.has(i) ? ` class="${marks.get(i)}"` : ''}>${escapeHtml(l)}</span>`).join('')}`;
    // The same card at the same spot (an edit under a still pointer, most pointer moves within a cell): left as it is,
    // without laying the page out to measure it (fix 6 of docs/PERF_MAPMAKER_TRACE_2026-11-15.md).
    const shown = `${tone}|${at.x}|${at.y}|${window.innerWidth}|${window.innerHeight}|${tipHtml}`;
    if (perfOn('editlight') && shown === this.tipShown) return;
    this.tipShown = shown;
    tip.className = `tone-${tone}`;
    tip.innerHTML = tipHtml;
    // Beside the pointer, kept inside the window.
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    const viewRight = $('ed-right').offsetParent ? $('ed-right').getBoundingClientRect().left : window.innerWidth;
    tip.style.left = `${at.x + 18 + w > viewRight - 8 ? Math.max(0, at.x - 18 - w) : at.x + 18}px`;
    tip.style.top = `${Math.min(window.innerHeight - h - 44, at.y + 18)}px`;
  }

  /** A cell as its bays' names ("bays C4 to D5"; MapMaker 2a), or its number outside the named bays. */
  cellBays(cell: readonly [number, number] | readonly number[]): string {
    const [cx, cy] = cell as [number, number];
    const names = bayRangeName(this.app.doc, 2 * cx, 2 * cy, 2 * cx + 1, 2 * cy + 1);
    return names ? `bays ${names}` : `cell ${cx}, ${cy} (outside the map)`;
  }

  /** What the hover card last showed, and where (updateHoverCard). */
  private tipShown: string | null = null;

  updateHoverTarget(): void {
    // Placing tools show what they'd put down, see-through, before you click (first: every other tool hides them).
    // One ghost for every kind that has a model: where it would land, facing the way it would face.
    const t = this.app.tool;
    // The Build tool's ghost (MapMaker phase 1; hidden with any other tool).
    this.app.build.update();
    const hung = this.app.wallHangs.ghost();
    const ghost: { kind: 'prop' | 'mount' | 'spawn' | 'pickup'; model: string; at: [number, number, number] | null; yaw: number; scale?: number; variant?: number } | null =
      this.app.looking ? null
      : t.kind === 'prop' ? (hung ? null : { kind: 'prop', model: t.model, ...this.app.placing.propPlacement(t.model) })
      : t.kind === 'mount' ? { kind: 'mount', model: t.model, at: this.app.placing.placeSpot(), yaw: this.app.propYaw }
      : t.kind === 'spawn' ? { kind: 'spawn', model: 'spawn', at: this.app.placing.placeSpot(), yaw: this.app.spawnYaw }
      : t.kind === 'pickup' ? { kind: 'pickup', model: t.item, at: this.app.placing.placeSpot(), yaw: 0 }
      : null;
    // Red where the click is refused (over nothing, outside the boundary: ghostWhy.ts).
    const refused = !this.app.looking && ghostRefuses(this.entityGhost()?.note);
    this.app.view.setPropGhost(ghost?.model ?? null, ghost?.at ?? null, ghost?.yaw ?? 0, ghost?.kind ?? 'prop', ghost?.scale !== undefined ? { scale: ghost.scale, ...(ghost.variant !== undefined ? { variant: ghost.variant } : {}) } : undefined, refused);
    const objects = this.app.looking ? null : (hung ?? this.app.propGroups.ghost() ?? this.app.placing.objectGhost());
    this.app.view.setEntityGhost(this.app.doc, objects?.key ?? null, objects?.entities ?? [], refused);
    this.app.pieces.updatePieceGhost();
    // Change style (MapMaker 3.2): the building or set piece under the pointer lit, and the status line says what the
    // click does ("Change style: Barracks (3 copies) → Medieval Village").
    if (this.app.tool.kind === 'style') {
      const target = this.app.input.drag || this.app.looking || !this.app.pointerAt ? null : this.pick();
      const id = target?.kind === 'setpiece' ? target.id : null;
      const line = id ? this.app.styles.hoverLine(id) : null;
      this.hoveredPiece = id;
      this.app.view.setPickHighlight(this.app.doc, id ? { kind: 'setpiece', id } : null, 'pick', this.app.history.revision, id ? this.app.cellsOf(id) : []);
      $('ed-target').textContent = line ? `${line.text}${line.same ? '' : ' · click to change · Alt-click picks its style up'}` : 'Change style: point at a building or set piece';
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.tool.kind === 'select' || this.app.tool.kind === 'erase') {
      // Select: the rotate ring round the selection lights under the pointer (and, held, turns it).
      const onRing = this.app.tool.kind === 'select' && !this.app.input.drag && !this.app.looking && !this.app.input.marquee && (!!this.app.ring.drag || this.app.ring.hover(this.app.pointerAt));
      if (onRing) {
        this.app.view.setPickHighlight(this.app.doc, null, 'pick', this.app.history.revision);
        $('ed-target').textContent = this.app.ring.drag ? `Turning ${turnLabel(this.app.ring.drag.turn)} · Shift: finer · Esc cancels` : 'Drag the ring to turn the selection (Shift: a finer step)';
        this.app.view.setFaceHighlight(null, null);
        this.app.view.setHoverCell(this.app.doc, null);
        this.app.view.setGhost(this.app.doc, null, null, 0, true);
        return;
      }
      if (this.app.tool.kind === 'erase' || this.app.input.drag || this.app.looking || this.app.input.marquee) this.app.ring.hover(null);
      // (Off the view, over a panel or out of the window, nothing is under the pointer: no outline stays lit where it left.)
      const target = this.app.input.drag || this.app.looking || this.app.input.marquee || !this.app.pointerAt ? null : this.pick();
      this.hoveredPiece = target?.kind === 'setpiece' ? target.id : null;
      const cells = target?.kind === 'setpiece' ? this.app.cellsOf(target.id) : [];
      this.app.view.setPickHighlight(this.app.doc, target, this.app.tool.kind === 'erase' ? 'erase' : 'pick', this.app.history.revision, cells);
      // (A building with Select: how to pick one of its parts, Alt-click.)
      const building = target?.kind === 'setpiece' && this.app.tool.kind === 'select' && !!this.app.pieceDef(this.app.placementOf(target.id)?.piece ?? '')?.building;
      $('ed-target').textContent = target ? `${this.app.tool.kind === 'erase' ? 'Erase' : 'Select'}: ${this.targetName(target)}${building ? ` · ${PART_PICK_HINT}` : ''}` : this.app.placing.zoneNote();
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    this.app.view.setPickHighlight(this.app.doc, null, 'pick', 0);
    // The Build tool (MapMaker phase 1): its ghost and the status line say what the click or drag does.
    if (this.app.tool.kind === 'build') {
      const card = this.app.build.card();
      // Editing a structure in place (docs/STRUCTURE_DESIGNER.md section 5): the status line says so first.
      const inPlace = this.app.inPlaceHint();
      $('ed-target').textContent = `${inPlace ? `${inPlace} — ` : ''}${card ? `${card.title}: ${card.bad ? `${card.title.startsWith('Erase') ? 'nothing to erase here' : "can't build here"}: ${card.bad}` : card.lines.join(' · ')}` : ''}`;
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.tool.kind === 'measure' || this.app.tool.kind === 'dressroom') {
      if (this.app.tool.kind === 'dressroom') this.app.dress.redraw();
      $('ed-target').textContent = this.app.tool.kind === 'measure' ? this.app.measure.summary() : this.app.dress.says();
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.tool.kind === 'breakwalls') {
      const wall = this.app.breakWalls.lit();
      $('ed-target').textContent = this.app.breakWalls.says();
      this.app.view.setFaceHighlight(wall?.box ?? null, wall?.normal ?? null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.tool.kind === 'envbrush') {
      const p = this.app.hoverPoint;
      const env = this.app.tool.kind === 'envbrush';
      this.app.view.setBrushRing(p ? this.app.shownGround : null, p?.x ?? 0, p?.z ?? 0, this.app.terrain.brushRadius, env && this.app.env.mode === 'erase' ? '#ff7a4d' : '#6fdc6a');
      $('ed-target').textContent = !p ? '' : this.app.env.hoverLabel(p);
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.tool.kind === 'terrain') {
      const h = this.app.terrain.terrainHover;
      const t = this.app.shownGround;
      const colors: Record<TerrainBrush, string> = { raise: '#ffd34d', lower: '#ff7a4d', smooth: '#7fd8ff', flatten: '#c7a6ff', roughen: '#b8e07a', paint: '#ffffff', foliage: '#6fdc6a' };
      // The ring shows what the brush does: a sculpt brush's full-strength core and (dashed) its half strength; ground paint and plants cover their whole radius.
      if (this.app.terrain.shape) {
        // Ramp and Plateau: the ring is the ramp's width at the pointer (a plateau has none: its pad shows as it is dragged).
        this.app.view.setBrushRing(h && this.app.terrain.shape === 'ramp' ? t : null, h?.x ?? 0, h?.z ?? 0, this.app.terrain.brushRadius, '#ffd34d');
        $('ed-target').textContent = !t ? 'No terrain yet: create one in Ground → Shape' : this.app.terrain.shapeNote();
      } else {
        const sculpts = this.app.terrain.terrainBrush !== 'paint' && this.app.terrain.terrainBrush !== 'foliage';
        this.app.view.setBrushRing(h ? t : null, h?.x ?? 0, h?.z ?? 0, this.app.terrain.brushRadius, colors[this.app.terrain.terrainBrush], sculpts ? brushRingMarks(this.app.terrain.brushFalloff) : undefined);
        const under = t && h && this.app.terrain.terrainBrush === 'paint' ? groundLayerAt(t, h.x, h.z) : null;
        $('ed-target').textContent = !t ? 'No terrain yet: create one in Ground → Shape' : h ? `${this.app.terrain.terrainBrush === 'paint' ? `Ground paint · ${under ? `Ground · ${groundWords(under)} · ` : ''}click paints ${this.app.terrain.groundName(this.app.terrain.terrainMaterial)} (buildings stay as they are)` : this.app.terrain.terrainBrush === 'foliage' ? `Plants: ${FOLIAGE_LEVELS[this.app.terrain.foliageLevel]}` : this.app.terrain.terrainBrush} · height ${h.y.toFixed(1)} m · radius ${this.app.terrain.brushRadius} m${sculpts && this.app.terrain.brushFalloff < 1 ? ` · falloff ${this.app.terrain.brushFalloff <= 0 ? 'hard' : `${Math.round(this.app.terrain.brushFalloff * 100)}%`}` : ''}` : '';
      }
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    if (this.app.buildUpHover) {
      const { below, up } = this.app.buildUpHover;
      $('ed-target').textContent = `Build up: add a storey over ${coreCatalog.get(below.tile)?.displayName ?? below.tile} · click adds it on ${levelName(up.z)}, its walls and windows as below (doors become walls)`;
      this.app.view.setFaceHighlight(null, null);
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setHeadroomMarks(null);
      this.app.view.setGhost(this.app.doc, up.tile, [up.x, up.y, up.z], up.rotation, true, up);
      return;
    }
    if (this.app.tool.kind === 'edge') {
      const e = this.app.paint.hoverEdge;
      if (e) {
        const { cellSize, levelHeight } = this.app.doc.classicStructure;
        const [gx, gy, gz] = e.cell;
        const [dx, dz] = { N: [0, 1], E: [1, 0], S: [0, -1], W: [-1, 0] }[e.side] as [number, number];
        const h = cellSize / 2;
        const cx = gx * cellSize + dx * (h - 0.25);
        const cz = gy * cellSize + dz * (h - 0.25);
        const box = { min: [cx - (dx ? 0.25 : h), gz * levelHeight, cz - (dz ? 0.25 : h)], max: [cx + (dx ? 0.25 : h), (gz + 1) * levelHeight, cz + (dz ? 0.25 : h)], kind: 'wall', sourceId: '' } as WorldBox;
        this.app.view.setFaceHighlight(box, [-dx, 0, -dz]);
        const tileName = coreCatalog.get(tileAt(this.app.doc, gx, gy, gz)?.tile ?? '')?.displayName ?? '';
        const sideName = { N: 'North', E: 'East', S: 'South', W: 'West' }[e.side];
        const refusal = tallEdgeRefusal(this.app.doc, e, this.app.tool.style);
        $('ed-target').textContent = refusal ? `${sideName} side · can't build: ${refusal}` : `${sideName} side · ${tileName} · now ${EDGE_STYLE_LABELS[edgeChoiceAt(this.app.doc, e)]} → ${EDGE_STYLE_LABELS[this.app.tool.style]}`;
      } else {
        this.app.view.setFaceHighlight(null, null);
        $('ed-target').textContent = '';
      }
      this.app.view.setHoverCell(this.app.doc, null);
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
      return;
    }
    // Structure paint lights only what it can paint, never a prop or the ground it leaves as they are.
    const face = this.app.tool.kind === 'paint' && this.app.paint.paintTarget().kind === 'refused' ? null : this.app.hoverFace;
    this.app.view.setFaceHighlight(face?.box ?? null, face?.localNormal ?? null);
    if (this.app.tool.kind === 'paint') {
      this.app.view.setBrushRing(null, 0, 0, 0);
      $('ed-target').textContent = this.app.paint.label();
    } else if (this.app.tool.kind === 'playarea') {
      $('ed-target').textContent = this.app.playArea.note;
    } else if (this.app.tool.kind === 'path') {
      const over = this.app.paths.hovering;
      $('ed-target').textContent = this.app.paths.joinNote ?? (this.app.paths.dragging ? 'Moving the point' : over === 'point' ? (this.app.paths.joining ? 'Click to join the ends (a loop) · drag to move this point' : 'Drag to move this point · right-click removes it') : over === 'path' ? 'Click to edit this path · Shift-click puts a point here' : '');
    } else if (this.app.tool.kind === 'setpiece' && this.app.pieceHover) {
      const g = this.app.pieceHover;
      $('ed-target').textContent = `${g.def.displayName}: ${g.card && g.ok ? g.card : g.ok ? (g.blocked ? `fits; ${g.blocked} port${g.blocked === 1 ? '' : 's'} face${g.blocked === 1 ? 's' : ''} a wall` : 'fits here') : `can't go here: ${g.reason}`}`;
    } else if (refused) {
      const g = this.entityGhost()!;
      $('ed-target').textContent = `${g.title} can't be placed here: ${g.note.text.charAt(0).toLowerCase()}${g.note.text.slice(1)}`;
    } else if (this.app.tool.kind === 'prop' && this.app.wallHangs.says()) {
      $('ed-target').textContent = this.app.wallHangs.says();
    } else if (this.app.tool.kind === 'prop' && this.app.propOpts.walls) {
      const wall = this.app.placing.wallSpot(this.app.tool.model);
      $('ed-target').textContent = [wall && `${this.app.toolName(this.app.tool)} · ${standSays(wall)}`, this.app.placing.zoneNote()].filter(Boolean).join(' · ');
    } else if (this.app.tool.kind === 'propgroup') {
      $('ed-target').textContent = [this.app.propGroups.says(), this.app.placing.zoneNote()].filter(Boolean).join(' · ');
    } else $('ed-target').textContent = this.app.placing.zoneNote();
    const cell = this.app.hoverCell ? ([this.app.hoverCell[0], this.app.hoverCell[1], this.app.level] as [number, number, number]) : null;
    this.app.view.setHoverCell(this.app.doc, this.app.tool.kind === 'tile' || this.app.tool.kind === 'setpiece' || this.app.tool.kind === 'spawn' || this.app.tool.kind === 'pickup' || this.app.tool.kind === 'scenario' || this.app.tool.kind === 'npc' ? cell : null);
    if (this.app.tool.kind === 'tile' && cell) {
      const check = this.tileGhost(this.app.tool.tile, cell);
      // The whole reason on the status line (the note beside the pointer has it in a few words).
      if (!check.ok) $('ed-target').textContent = check.reason.charAt(0).toUpperCase() + check.reason.slice(1);
      this.app.view.setGhost(this.app.doc, this.app.tool.tile, cell, this.app.rotation, check.ok);
    } else {
      this.app.view.setGhost(this.app.doc, null, null, 0, true);
    }
  }

  /** Build up's target under the pointer (shared editor/buildUp.ts), once per tool, cell and document version. */
  buildUpAt(): { below: TilePlacement; up: TilePlacement } | null {
    const tool = this.app.tool;
    const cell = this.app.hoverCell;
    if (!cell) return null;
    const level = this.app.level;
    if (tool.kind === 'edge') {
      if (this.app.paint.hoverEdge && this.app.paint.hoverEdge.cell[2] === level) return null;
    } else if (tool.kind !== 'tile' || coreCatalog.get(tool.tile)?.category !== 'Rooms') return null;
    const at = `${cell[0]},${cell[1]},${level}:${this.app.history.revision}`;
    if (this.buildUpCache?.at !== at) {
      const below = buildUpTargetAt(this.app.doc, cell[0], cell[1], level, coreCatalog, this.app.placeLib);
      const up = below && buildUpPlacement(this.app.doc, below, coreCatalog, this.app.placeLib);
      this.buildUpCache = { at, value: below && up && !('error' in up) ? { below, up } : null };
    }
    return this.buildUpCache.value;
  }
  private buildUpCache: { at: string; value: { below: TilePlacement; up: TilePlacement } | null } | null = null;

  /**
   * Whether the tile tool's ghost fits, and why not (ghostWhy.ts): worked out once per tile, cell, turn and document
   * version, so moving within a cell costs nothing.
   */
  tileGhost(tile: string, cell: [number, number, number]): PlacementCheck {
    const at = `${tile}:${cell.join(',')}:${this.app.rotation}:${this.app.history.revision}`;
    if (this.tileGhostAt?.at !== at) this.tileGhostAt = { at, check: tileGhostCheck(this.app.doc, tile, cell[0], cell[1], cell[2], this.app.rotation) };
    return this.tileGhostAt.check;
  }
  tileGhostAt: { at: string; check: PlacementCheck } | null = null;

  /** The tile tool's ghost's stair headroom (ghostWhy.ts ghostHeadroom), once per tile, cell, turn and document version. */
  tileHeadroom(tile: string, cell: [number, number, number]): ReturnType<typeof ghostHeadroom> {
    const at = `${tile}:${cell.join(',')}:${this.app.rotation}:${this.app.history.revision}`;
    if (this.headroomAt?.at !== at) this.headroomAt = { at, r: ghostHeadroom(this.app.viewDoc, tile, cell[0], cell[1], cell[2], this.app.rotation) };
    return this.headroomAt.r;
  }
  private headroomAt: { at: string; r: ReturnType<typeof ghostHeadroom> } | null = null;

  /**
   * The note beside the pointer for the entity tools (spawns, pickups, props, vehicles, NPCs, objects): nothing under
   * it, outside the boundary, the scenery zone (ghostWhy.ts). Once per spot and document version.
   */
  entityGhost(): { title: string; note: GhostNote } | null {
    const t = this.app.tool;
    let kind: GhostEntityKind;
    let at: [number, number, number] | null;
    let title: string;
    let model = '';
    const hung = this.app.wallHangs.row()?.at.at(-1);
    if (t.kind === 'spawn') [kind, at, title] = ['spawn', this.app.placing.placeSpot(), 'Spawn point'];
    else if (t.kind === 'pickup') [kind, at, title] = ['pickup', this.app.placing.placeSpot(), getItem(t.item)?.displayName ?? 'Pickup'];
    else if (t.kind === 'prop') [kind, at, title, model] = ['prop', hung?.position ?? this.app.placing.wallSpot(t.model)?.position ?? this.app.placing.propSpot(t.model), getProp(t.model)?.displayName ?? 'Prop', t.model];
    else if (t.kind === 'propgroup') [kind, at, title] = ['prop', this.app.propGroups.spot()?.position ?? null, this.app.toolName(t)];
    else if (t.kind === 'mount') [kind, at, title] = ['mount', this.app.placing.placeSpot(), MOUNT_DEFS[t.model].displayName];
    else if (t.kind === 'npc') [kind, at, title] = ['npc', this.app.placing.placeSpot(), NPC_PALETTE.find((x) => x.key === t.key)?.label ?? 'NPC'];
    else if (t.kind === 'scenario') [kind, at, title] = [t.key.startsWith('spawn:') ? 'spawn' : 'object', this.app.placing.scenarioSpot(t.key)?.p ?? null, SCENARIO_PALETTE.find((x) => x.key === t.key)?.label ?? 'Object'];
    else return null;
    if (!at) return null;
    const key = `${t.kind}:${hung ? 'hung:' : ''}${title}:${at.join(',')}:${this.app.history.revision}:${this.app.level}:${this.app.showAll}`;
    if (this.entityGhostAt?.key !== key) {
      // What it would stand on: the map as drawn with its blocks and solid props (surfaceBoxes), the ground as shown, liquids.
      const liquids = this.app.viewDoc.entities.filter((e) => e.kind === 'water');
      const note = entityGhostNote(this.app.doc, kind, at, { boxes: this.app.placing.surfaceBoxes(), terrain: this.app.shownGround, liquids }, model, !!hung);
      this.entityGhostAt = { key, value: note && { title, note } };
    }
    return this.entityGhostAt.value;
  }
  entityGhostAt: { key: string; value: { title: string; note: GhostNote } | null } | null = null;
}

/** Thinner than this (bars, railings, a 10 cm wall), a box is caught a little outside its faces. */
const THIN = 0.2;
const MARGIN = 0.04;
/** A box fattened by MARGIN on each thin axis (the same object when it isn't thin), so Structure paint catches a thin wall's edge. */
function pickMargin(b: WorldBox): WorldBox {
  const grow = [0, 1, 2].map((i) => (b.max[i]! - b.min[i]! < THIN ? MARGIN : 0));
  if (!grow.some(Boolean)) return b;
  return { ...b, min: [b.min[0] - grow[0]!, b.min[1] - grow[1]!, b.min[2] - grow[2]!], max: [b.max[0] + grow[0]!, b.max[1] + grow[1]!, b.max[2] + grow[2]!] };
}
