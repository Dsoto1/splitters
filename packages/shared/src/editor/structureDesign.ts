/**
 * The Structure Designer, headless (MapMaker step 1.5 part B1, docs/STRUCTURE_DESIGNER.md sections 1 to 3): the
 * scratch map a structure is designed on (its own flat ground at the datum, the structure placed unturned, its props
 * and lights as the scratch map's own things), what Save makes of it (the definition with its origin at the ground
 * storey's south-west bay, its things in its frame, `rev` + 1), the map command Save runs (every linked copy updated,
 * its anchor moved so it stands where it stood when the structure grew west or south), and the designer's issues.
 *
 * The designer edits the scratch map with the same shared commands as a map (editor/buildTool.ts); everything built on
 * it is one structure (`withDesignJoined` joins a part drawn apart, a basement under it, into it in the same step).
 */
import { BAY, bayKey, shiftAddress, buildingDefinition, buildingRefusal, isBuilding, isOutline, parseBay, parseEdgeKey, edgeStyleOf } from './building.ts';
import { buildingsOn, mergeCommand, structureCopies, withCopyPaint, type PlacedBuilding } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { levelName, newMapDocument } from './operations.ts';
import { newTerrain } from '../map/terrain.ts';
import { mirrorWidth, piecesFor, snapYaw, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { rotateXZ } from '../map/geometry.ts';
import { reseated } from '../map/structureGround.ts';
import { SetPieceDefinition, type BuildingData, type BuildingEdge, type BuildingStorey, type MapDocument, type MapEntity, type Rotation, type SetPiecePlacement } from '../map/schema.ts';

/** The scratch ground's least size (m): 16 bays a side (section 2). */
export const DESIGN_GROUND = 64;
/** Room kept round the structure on the scratch ground (m); the ground grows when a part comes nearer its edge than DESIGN_EDGE. */
export const DESIGN_MARGIN = 32;
export const DESIGN_EDGE = 12;
/** The id of the structure's placement on the scratch map, and of the scratch map's spawn (Test structure). */
export const DESIGN_PLACEMENT = 'design';
export const DESIGN_SPAWN = 'design_spawn';
/**
 * The Outliner in the designer lists what belongs to the structure (and what you put on its ground), never the scratch
 * map's own spawn for Test structure (the experience review 2026-12-07: the designer showed the map's "Spawn 1").
 */
export function designerOutline<E extends { id: string }>(entries: readonly E[]): E[] {
  return entries.filter((e) => e.id !== DESIGN_SPAWN);
}
/** The designer warns at this many parts (the schema's limit is 1024 a definition: section 7). */
export const DESIGN_PART_WARN = 900;
export const DESIGN_PART_LIMIT = 1024;
export const DESIGN_THING_LIMIT = 256;

type Built = SetPieceDefinition & { building: BuildingData };
type Thing = NonNullable<BuildingData['things']>[number];

/** A building's bays, edges and stairs moved by whole bays (dx, dy) and storeys by dz. */
export function shiftBuilding(b: BuildingData, dx: number, dy: number, dz = 0): BuildingData {
  const bay = (k: string) => {
    const [x, y] = parseBay(k);
    return bayKey(x + dx, y + dy);
  };
  const storeys = b.storeys.map((s): BuildingStorey => {
    const edges: Record<string, BuildingEdge> = {};
    for (const [k, v] of Object.entries(s.edges ?? {})) {
      const [at, side] = k.split(':') as [string, string];
      edges[`${bay(at)}:${side}`] = v;
    }
    return {
      ...s,
      z: s.z + dz,
      bays: s.bays.map(bay),
      ...(s.edges ? { edges } : {}),
      ...(s.stairs ? { stairs: s.stairs.map((st) => ({ ...st, bay: bay(st.bay) })) } : {}),
      // (v62, free building) the bays with no floor, a ceiling by hand, a ceiling taken out.
      ...(s.noFloor ? { noFloor: s.noFloor.map(bay) } : {}),
      ...(s.ceiling ? { ceiling: s.ceiling.map(bay) } : {}),
      ...(s.noCeiling ? { noCeiling: s.noCeiling.map(bay) } : {}),
      ...(s.noSupports ? { noSupports: s.noSupports.map(bay) } : {}),
      // (v75) decks and steps.
      ...(s.decks ? { decks: s.decks.map((d) => ({ ...d, bay: bay(d.bay) })) } : {}),
      // (v76) floor holes.
      ...(s.holes ? { holes: s.holes.map((h) => ({ ...h, bay: bay(h.bay) })) } : {}),
      // (v63) posts by corner (a corner's key is the bay it is the south-west corner of).
      ...(s.posts ? { posts: Object.fromEntries(Object.entries(s.posts).map(([k, v]) => [bay(k), v])) } : {}),
    };
  });
  // (v69) Its paint and parts left out, by address: they move with their bays and storeys.
  const paint = b.paint ? Object.fromEntries(Object.entries(b.paint).map(([k, v]) => [shiftAddress(k, dx, dy, dz), v])) : undefined;
  const hide = b.hide?.map((k) => shiftAddress(k, dx, dy, dz));
  return { ...b, storeys, ...(paint ? { paint } : {}), ...(hide ? { hide } : {}) };
}

/** The south-west bay of a building's ground storey (its z 0; else of every storey): the structure's origin is there. */
export function buildingOrigin(b: Pick<BuildingData, 'storeys'>): [number, number] {
  const ground = b.storeys.find((s) => s.z === 0 && s.bays.length);
  const bays = (ground ? [ground] : b.storeys).flatMap((s) => s.bays.map(parseBay));
  if (!bays.length) return [0, 0];
  return [Math.min(...bays.map((p) => p[0])), Math.min(...bays.map((p) => p[1]))];
}

/** A placement's anchor in whole bays from the map's origin (its cell, two bays a cell, and its `bay` offset). */
export const anchorBays = (p: Pick<SetPiecePlacement, 'x' | 'y' | 'bay'>): [number, number] => [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];

/** A placement at an anchor in whole bays (its cell and `bay` offset). */
export function atAnchor<P extends SetPiecePlacement>(p: P, bx: number, by: number): P {
  const x = Math.floor(bx / 2);
  const y = Math.floor(by / 2);
  const { bay: _b, ...rest } = p;
  void _b;
  const ox = bx - 2 * x;
  const oy = by - 2 * y;
  return { ...rest, x, y, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) } as P;
}

/** The world point (x, z) of a placement's frame origin (unturned: metre 0 of its frame). */
const frameOrigin = (p: Pick<SetPiecePlacement, 'x' | 'y' | 'bay'>): [number, number] => {
  const [bx, by] = anchorBays(p);
  return [bx * BAY, by * BAY];
};

export interface DesignStart {
  /** The scratch map (its own history in MapMaker). */
  doc: MapDocument;
  /** Where the map's frame of the structure lies on the scratch ground (world x, z of its metre 0). */
  origin: [number, number];
}

/**
 * The scratch map a structure is designed on (section 2): flat ground at the datum (64 m and more, room round the
 * structure), the map's theme and ground, a spawn at the south edge for Test structure, and the structure placed
 * unturned at level 0 (its datum on the ground) with its props and lights as the scratch map's own things. `def` null:
 * a new, empty structure. `map`: the map it is opened from; paint and parts left out that its copies there hold by part
 * number ("Keep current look") are its own on the scratch map, where each stays with its part (Save takes them off the
 * copies).
 */
export function designerMap(def: Built | null, opts: { theme?: string; groundTheme?: string; timeOfDay?: number | null; map?: MapDocument } = {}): DesignStart {
  const base = newMapDocument('Structure Designer');
  const b = def && opts.map ? withCopyPaint(opts.map, def).building : def?.building;
  // The structure's extent in bays (its frame), to size the ground round it and set it in the middle.
  const bays = (b?.storeys ?? []).flatMap((s) => s.bays.map(parseBay));
  const xs = bays.map((p) => p[0]);
  const ys = bays.map((p) => p[1]);
  const [x0, x1, y0, y1] = bays.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [0, 0, 0, 0];
  const span = bays.length ? Math.max(x1 - x0 + 1, y1 - y0 + 1) * BAY : 0;
  const size = Math.max(DESIGN_GROUND, Math.ceil((span + 2 * DESIGN_MARGIN) / 8) * 8);
  const terrain = { ...newTerrain(size, 2, [0, 0], opts.groundTheme), baseY: -0.15 };
  // The anchor (whole bays) that sets the structure's middle at the ground's middle: frame bay f spans [4f - 4, 4f].
  const ax = -Math.round((x0 + x1 - 1) / 2);
  const ay = -Math.round((y0 + y1 - 1) / 2);
  const spawn: MapEntity = { id: DESIGN_SPAWN, kind: 'spawn', position: [0, 0, -size / 2 + 6], yaw: 0, faction: null };
  let doc: MapDocument = {
    ...base,
    metadata: { ...base.metadata, id: 'structure-designer', name: def ? def.displayName : 'New structure' },
    classicStructure: { ...base.classicStructure, theme: opts.theme ?? base.classicStructure.theme, tiles: [] },
    entities: [spawn],
    terrain,
    ...(opts.timeOfDay !== undefined && opts.timeOfDay !== null ? { timeOfDay: opts.timeOfDay } : {}),
  };
  const placement = atAnchor<SetPiecePlacement>({ id: DESIGN_PLACEMENT, piece: def?.id.startsWith('local.') ? def.id : 'local.design', x: 0, y: 0, z: 0, rotation: 0 as Rotation, mirror: false }, ax, ay);
  const origin = frameOrigin(placement);
  if (def && b) {
    // Its things come out as the scratch map's props and lights (Select and the Props palette work on them); Save puts
    // them back in its frame.
    // (Without its rev and thumb: on the scratch map it is a plain building, so the shared Build tool joins what is
    // drawn against it, as section 11's rule holds inside the designer; Save writes them back.)
    const { things, rev: _rev, thumb: _thumb, ...rest } = b;
    void _rev;
    void _thumb;
    const inner: Built = { ...def, ...buildingDefinition(placement.piece, def.displayName, rest), packs: def.packs, family: def.family, category: def.category, ...(def.roles ? { roles: def.roles } : {}) };
    const entities = (things ?? []).map((t, i): MapEntity => ({ ...structuredClone(t), id: `design_thing_${i}`, position: [t.position[0] + origin[0], t.position[1], t.position[2] + origin[1]] }) as MapEntity);
    doc = { ...doc, setPieceDefs: [inner], setPieces: [placement], entities: [...doc.entities, ...entities] };
  }
  return { doc, origin };
}

/**
 * A prop or a light of the scratch map as the structure's own thing: where it stands and faces in the structure's frame
 * (metre 0 of `P`'s frame), which is not the scratch map's once the structure was turned or mirrored there (R, M). The
 * inverse of placePoint and placeYaw across the ground; heights stay from the datum.
 */
function thingInFrame(P: SetPiecePlacement, def: Pick<SetPieceDefinition, 'footprint'>, e: Extract<MapEntity, { kind: 'prop' | 'light' }>): Thing {
  const { id: _id, ...rest } = e;
  void _id;
  const [ox, oz] = frameOrigin(P);
  const [mx, z] = rotateXZ(e.position[0] - ox, e.position[2] - oz, ((4 - P.rotation) % 4) as Rotation);
  const x = P.mirror ? mirrorWidth(def) * 2 * BAY - mx : mx;
  const turned = P.rotation !== 0 || P.mirror;
  const back = (yaw: number) => snapYaw(P.mirror ? P.rotation * (Math.PI / 2) - yaw : yaw - P.rotation * (Math.PI / 2));
  return { ...rest, position: [x, e.position[1], z], ...(turned && 'yaw' in rest && rest.yaw !== undefined ? { yaw: back(rest.yaw) } : {}) } as Thing;
}

/** The structure on the scratch map: its one building (null while it has none). */
export function designedBuilding(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding | null {
  const all = buildingsOn(doc, library);
  return all.find((b) => b.placement.id === DESIGN_PLACEMENT) ?? all[0] ?? null;
}

/**
 * A command on the scratch map with every building it leaves joined into one (the structure): a room drawn apart, or a
 * basement drawn under the ground storey, joins it in the same undo step (the join rule of section 11 holds for parts
 * that touch; the designer holds one structure). The ground grows when the structure nears its edge. Throws, with the
 * reason in plain words, when they can't be one (more than a map holds): left apart, Save would take only the first.
 */
export function withDesignJoined(doc: MapDocument, cmd: EditCommand, library: SetPieceLibrary = builtInSetPieces()): EditCommand {
  let after: MapDocument;
  try {
    after = applyCommand(doc, cmd);
  } catch {
    return cmd;
  }
  const commands: EditCommand[] = [cmd];
  const all = buildingsOn(after, library);
  if (all.length > 1) {
    const main = all.find((b) => b.placement.id === DESIGN_PLACEMENT) ?? all[0]!;
    const joined = mergeCommand(after, main, all.filter((b) => b !== main), library);
    if ('error' in joined) throw new Error(joined.error);
    commands.push(joined.command);
    after = applyCommand(after, joined.command);
  }
  const grown = grownGround(after, library);
  if (grown) commands.push({ kind: 'setTerrain', before: after.terrain, after: grown });
  return commands.length === 1 ? cmd : { kind: 'batch', commands };
}

/** The scratch ground made bigger (by DESIGN_MARGIN each way) when the structure comes within DESIGN_EDGE of its edge; null when it needn't. */
export function grownGround(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): MapDocument['terrain'] | null {
  const t = doc.terrain;
  const b = designedBuilding(doc, library);
  if (!t || !b) return null;
  const [ox, oz] = frameOrigin(b.placement);
  const half = ((t.cols - 1) * t.spacing) / 2;
  let reach = 0;
  for (const s of b.def.building.storeys) {
    for (const k of s.bays) {
      const [x, y] = parseBay(k);
      reach = Math.max(reach, Math.abs(ox + x * BAY - BAY), Math.abs(ox + x * BAY), Math.abs(oz + y * BAY - BAY), Math.abs(oz + y * BAY));
    }
  }
  if (reach + DESIGN_EDGE <= half) return null;
  const size = Math.ceil((2 * (reach + DESIGN_MARGIN)) / 8) * 8;
  return { ...newTerrain(size, t.spacing, [0, 0], t.groundTheme), baseY: t.baseY };
}

/** What Save makes of the scratch map. */
export interface DesignedStructure {
  /** The structure's building: storeys from its datum (level 0 of the scratch map), its origin at the ground storey's south-west bay, its things in its frame. */
  building: BuildingData;
  /** Where its frame's metre 0 now lies on the scratch ground (world x, z). */
  origin: [number, number];
  /** Props and lights left out (more than the limit), and gameplay pieces (they stay on the map: question 7). */
  leftOut: number;
}

/** The structure as Save takes it from the scratch map: null when nothing is built. */
export function designedStructure(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): DesignedStructure | null {
  const b = designedBuilding(doc, library);
  if (!b) return null;
  const P = b.placement;
  const { things: _t, rev: _r, thumb: _th, ...own } = b.def.building;
  void _t;
  void _r;
  void _th;
  // (v69; the Dress plan's bug 5: "a structure loses its look on Save") The look goes with the structure: its style,
  // Materials and paint are the building's own, and what the scratch copy still holds of its own (a look or Materials
  // put on it before v69) is folded in, so the structure is saved as it shows.
  const data: typeof own = { ...own };
  if (P.pack) data.style = P.pack;
  if (P.overrides?.roles) data.roles = { ...(own.roles ?? {}), ...P.overrides.roles };
  // Storeys from the scratch map's level 0 (the datum), and the origin at the ground storey's south-west bay.
  const levelled = shiftBuilding(data, 0, 0, P.z);
  const [mx, my] = buildingOrigin(levelled);
  const building = shiftBuilding(levelled, -mx, -my);
  const [px, pz] = frameOrigin(P);
  const origin: [number, number] = [px + mx * BAY, pz + my * BAY];
  const things: Thing[] = [];
  let leftOut = 0;
  for (const e of doc.entities) {
    if (e.id === DESIGN_SPAWN) continue;
    if ((e.kind !== 'prop' && e.kind !== 'light') || things.length >= DESIGN_THING_LIMIT) {
      leftOut++;
      continue;
    }
    const t = thingInFrame(P, b.def, e);
    const r = (v: number) => Math.round(v * 1000) / 1000 + 0;
    things.push({ ...t, position: [r(t.position[0] - mx * BAY), r(t.position[1]), r(t.position[2] - my * BAY)] });
  }
  return { building: { ...building, ...(things.length ? { things } : {}) }, origin, leftOut };
}

export interface StructureSave {
  /** The definition as saved (rev + 1). */
  def: Built;
  /** The map command: the definition in the map's `setPieceDefs`, every linked copy updated (moved where it grew west or south). */
  command: EditCommand;
  /** The undo label: "Gatehouse changed: 3 copies". */
  label: string;
  copies: number;
  /** Why a map can't hold it, in plain words (it is measured from its south-west bay now, so it may be too long); null when it can. */
  refused: string | null;
}

/**
 * Save (section 3): the designed structure as definition `id` (its name, its rev one more than `prev`'s, the thumbnail
 * angle), put in the map's `setPieceDefs` in place of `prev` (whose copies, if its id was another, move to `id`), and
 * every copy's anchor moved by how far the structure's origin moved (`moved`, in the structure's frame, whole bays),
 * turned with the copy, so none jumps. Snap copies are re-seated on the ground under their new footprint.
 */
export function saveStructureCommand(
  map: MapDocument,
  designed: Pick<DesignedStructure, 'building'>,
  opts: { id: string; displayName: string; prev: Built | null; moved: [number, number]; thumb?: BuildingData['thumb'] | null },
): StructureSave {
  const rev = (opts.prev?.building.rev ?? 0) + 1;
  const thumb = opts.thumb === null ? undefined : (opts.thumb ?? opts.prev?.building.thumb);
  // (The structure as designed, its style and roof too: the scratch map opens with the structure's own, so what nobody
  // changed is there. Until 2026-12-22 the roof it had before won here, and one chosen in the designer was lost.)
  const building: BuildingData = { ...designed.building, rev, ...(thumb ? { thumb } : {}) };
  const base = buildingDefinition(opts.id, opts.displayName, building);
  const def: Built = { ...base, category: 'My structures', ...(opts.prev ? { packs: opts.prev.packs, ...(opts.prev.roles ? { roles: opts.prev.roles } : {}) } : {}), building };
  const prevId = opts.prev?.id;
  const defsBefore = map.setPieceDefs ?? null;
  const defsAfter = [...(defsBefore ?? []).filter((d) => d.id !== def.id && d.id !== prevId), def];
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  const copies = prevId ? structureCopies(map, prevId) : [];
  if (copies.length) {
    const [dx, dy] = opts.moved;
    // (What they held by part number is the structure's own since it was opened: designerMap.)
    const after = withCopyPaint(map, opts.prev!).copies.map((p) => {
      const [rx, ry] = rotateXZ(dx, dy, p.rotation);
      const [ax, ay] = anchorBays(p);
      const moved = atAnchor({ ...p, piece: def.id }, ax + (p.mirror ? -rx : rx), ay + ry);
      return reseated(map.terrain, moved, def);
    });
    commands.push({ kind: 'updateSetPieces', before: copies, after });
  }
  const n = copies.length;
  const label = n ? `${def.displayName} changed: ${n} cop${n === 1 ? 'y' : 'ies'}` : `${def.displayName} saved`;
  // (Once a Save: what is counted as every step counts it, then the format's own check of all of it.)
  const checked = SetPieceDefinition.safeParse(def);
  const refused = buildingRefusal(def) ?? (checked.success ? null : `a map can't hold it (${checked.error.issues[0]!.path.join('.')}: ${checked.error.issues[0]!.message})`);
  return { def, command: { kind: 'batch', commands }, label, copies: n, refused };
}

/**
 * "Update to rev N": the map's copy of a structure replaced by the library's newer one (its copies stay where they are,
 * and what they hold by part number stays on its parts: withCopyPaint).
 */
export function updateStructureCommand(map: MapDocument, from: Built): EditCommand | { error: string } {
  const defsBefore = map.setPieceDefs ?? null;
  const was = defsBefore?.find((d) => d.id === from.id);
  if (!was) return { error: `${from.displayName} is not in this map` };
  const copies = structureCopies(map, from.id);
  const held = isBuilding(was) ? withCopyPaint(map, was, undefined, from.building) : { building: from.building, copies };
  const next: Built =
    held.building === from.building ? from : ({ ...from, ...buildingDefinition(from.id, from.displayName, held.building), family: from.family, category: from.category, packs: from.packs, ...(from.roles ? { roles: from.roles } : {}) } as Built);
  const defsAfter = defsBefore!.map((d) => (d.id === from.id ? next : d));
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  if (copies.length) commands.push({ kind: 'updateSetPieces', before: copies, after: held.copies.map((p) => reseated(map.terrain, p, next)) });
  return { kind: 'batch', commands };
}

/** The structures in a map whose library copy is newer (question 4a): id → the library's rev. They never update by themselves. */
export function newerInLibrary(map: Pick<MapDocument, 'setPieceDefs'>, library: ReadonlyMap<string, SetPieceDefinition>): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of map.setPieceDefs ?? []) {
    const lib = library.get(d.id);
    if (!isBuilding(d) || !isBuilding(lib)) continue;
    if ((lib.building.rev ?? 0) > (d.building.rev ?? 0)) out.set(d.id, lib.building.rev ?? 0);
  }
  return out;
}

/** A structure's name as an id: `local.<name>` (lowercase, underscores). */
export const structureIdFor = (name: string): string => `local.${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'structure'}`;

/** A design issue (the designer's inspector, section 2). */
export interface DesignIssue {
  severity: 'error' | 'warning' | 'info';
  message: string;
}

/** Edge styles one walks through (a way in). */
const WALK_THROUGH = /door|arch|wide|open/;

/**
 * The designer's issues (section 2): nothing built yet, the ground storey with no way in, a basement or an upper storey
 * no stair reaches, the part count near the limit, and what Save leaves out.
 */
export function designIssues(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): DesignIssue[] {
  const out: DesignIssue[] = [];
  const b = designedBuilding(doc, library);
  if (!b) return [{ severity: 'info', message: 'Empty: draw a Room (Parts tab, Shift+O) to start the structure' }];
  const all = buildingsOn(doc, library);
  if (all.length > 1) out.push({ severity: 'warning', message: `${all.length} separate buildings: Save joins them into one structure` });
  const storeys = b.def.building.storeys.map((s) => ({ ...s, z: s.z + b.placement.z })).filter((s) => s.bays.length);
  const ground = storeys.find((s) => s.z === 0);
  if (!ground) out.push({ severity: 'warning', message: 'No ground storey: draw a Room on Ground (the datum)' });
  else {
    const bays = new Set(ground.bays);
    const wayIn = Object.entries(ground.edges ?? {}).some(([k, v]) => isOutline(bays, parseEdgeKey(k)) && WALK_THROUGH.test(edgeStyleOf(v).style));
    if (!wayIn) out.push({ severity: 'warning', message: 'Ground has no way in (a Door on an outer wall)' });
  }
  // Which storeys a stair reaches from the ground (a stair on storey z joins it to z + 1).
  const zs = new Set(storeys.map((s) => s.z));
  const links = new Set<number>();
  for (const s of storeys) if (s.stairs?.length) links.add(s.z);
  const reached = new Set<number>([0]);
  for (let z = 0; zs.has(z + 1) && links.has(z); z++) reached.add(z + 1);
  for (let z = -1; zs.has(z) && links.has(z); z--) reached.add(z);
  for (const s of storeys.sort((p, q) => p.z - q.z)) {
    if (reached.has(s.z) || !zs.has(0)) continue;
    out.push(s.z < 0 ? { severity: 'warning', message: `${levelName(s.z)}: no way down (a Stair on ${levelName(s.z)} up to the level above)` } : { severity: 'warning', message: `${levelName(s.z)}: no way up (a Stair on ${levelName(s.z - 1)})` });
  }
  const parts = b.def.parts.length + doc.entities.filter((e) => e.kind === 'prop' || e.kind === 'light').length;
  if (parts > DESIGN_PART_LIMIT) out.push({ severity: 'error', message: `${parts} parts: a structure holds at most ${DESIGN_PART_LIMIT}` });
  else if (parts >= DESIGN_PART_WARN) out.push({ severity: 'warning', message: `${parts} parts: near the limit of ${DESIGN_PART_LIMIT}` });
  const things = doc.entities.filter((e) => e.kind === 'prop' || e.kind === 'light').length;
  if (things > DESIGN_THING_LIMIT) out.push({ severity: 'error', message: `${things} props and lights: a structure holds at most ${DESIGN_THING_LIMIT}` });
  const gameplay = doc.entities.filter((e) => e.id !== DESIGN_SPAWN && e.kind !== 'prop' && e.kind !== 'light').length;
  if (gameplay) out.push({ severity: 'info', message: `${gameplay} gameplay piece${gameplay === 1 ? '' : 's'} (spawns, pickups, doors…) stay on the map: Save leaves ${gameplay === 1 ? 'it' : 'them'} out` });
  return out;
}

/**
 * Where Test structure starts you (section 8): just outside the structure's first outer door on the ground storey,
 * facing in; else at the scratch ground's south edge facing the structure. World feet position and yaw.
 */
export function designTestStart(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): { pos: [number, number, number]; yaw: number } {
  const b = designedBuilding(doc, library);
  const fallback = { pos: [0, 0, -(((doc.terrain?.cols ?? 33) - 1) * (doc.terrain?.spacing ?? 2)) / 2 + 6] as [number, number, number], yaw: 0 };
  if (!b) return fallback;
  const ground = b.def.building.storeys.find((s) => s.z + b.placement.z === 0);
  if (!ground) return fallback;
  const bays = new Set(ground.bays);
  const [ox, oz] = frameOrigin(b.placement);
  for (const [k, v] of Object.entries(ground.edges ?? {})) {
    const g = parseEdgeKey(k);
    if (!isOutline(bays, g) || !WALK_THROUGH.test(edgeStyleOf(v).style)) continue;
    const [bayAt, side] = k.split(':') as [string, 'N' | 'E' | 'S' | 'W'];
    const [x, y] = parseBay(bayAt);
    // The bay's middle in the world, then 3 m out through the edge, facing back in.
    const cx = ox + x * BAY - BAY / 2;
    const cz = oz + y * BAY - BAY / 2;
    const dir = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[side];
    const pos: [number, number, number] = [cx + dir[0]! * (BAY / 2 + 3), 0, cz + dir[1]! * (BAY / 2 + 3)];
    // Yaw: +Z toward (sin, cos); facing in is the opposite of `dir`.
    return { pos, yaw: Math.atan2(-dir[0]!, -dir[1]!) };
  }
  return fallback;
}

/** How long the scratch ground is a side (m). */
export const designGroundSize = (doc: MapDocument): number => (doc.terrain ? (doc.terrain.cols - 1) * doc.terrain.spacing : 0);

/** The structures a map has and their copies, for the outliner's groups: placement id → structure name (only those with 2+ copies or saved). */
export function structureGroups(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): Map<string, string> {
  const pieces = piecesFor(doc, library);
  const count = new Map<string, number>();
  for (const p of doc.setPieces ?? []) count.set(p.piece, (count.get(p.piece) ?? 0) + 1);
  const out = new Map<string, string>();
  for (const p of doc.setPieces ?? []) {
    const def = pieces.get(p.piece);
    if (!isBuilding(def)) continue;
    if ((count.get(p.piece) ?? 0) > 1 || def.building.rev !== undefined || p.seat) out.set(p.id, def.displayName);
  }
  return out;
}
