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
import { BAY, bayKey, shiftAddress, buildingDefinition, buildingRefusal, isBuilding, isOutline, parseBay, parseEdgeKey, edgeStyleOf, thingNumbers } from './building.ts';
import { DESIGN_MAP, anchorBays, atAnchor, buildingsOn, copyInPlace, madeAnew, mergeCommand, onGroundOutside, mapThingsRaised, ownLookOff, structureCopies, withCopyLook, withCopyPaint, type PlacedBuilding } from './buildTool.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import { bringLooksCommand, looksOf, mapLooksCommand } from './mapLooks.ts';
import { levelName, newMapDocument } from './operations.ts';
import { newTerrain } from '../map/terrain.ts';
import { SET_PIECE_GRID, mirrorWidth, piecesFor, placePoint, placeYaw, snapYaw, type SetPieceLibrary } from '../map/setPieces.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { rotateXZ } from '../map/geometry.ts';
import { plinthOf, reseated, seatAt, structureDatum } from '../map/structureGround.ts';
import { MAX_THING_NUMBER, SET_PIECE_ROLES, SetPieceDefinition, type BuildingData, type BuildingEdge, type BuildingStorey, type MapDocument, type MapEntity, type Rotation, type SetPieceLookDef, type SetPiecePlacement } from '../map/schema.ts';

/** The scratch ground's least size (m): 16 bays a side (section 2). */
export const DESIGN_GROUND = 64;
/** Room kept round the structure on the scratch ground (m); the ground grows when a part comes nearer its edge than DESIGN_EDGE. */
export const DESIGN_MARGIN = 32;
export const DESIGN_EDGE = 12;
/** The id of the structure's placement on the scratch map, and of the scratch map's spawn (Test structure). */
export const DESIGN_PLACEMENT = 'design';
export const DESIGN_SPAWN = 'design_spawn';
/** What the structure's own props and lights are called on the scratch map, before the number each goes by (building.ts thingNumbers). */
const DESIGN_THING = 'design_thing_';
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
/** A structure's own prop or light as the map's: without its number there (v80). */
type Plain<T> = T extends unknown ? Omit<T, 'ref'> : never;
const withoutRef = (t: Thing): Plain<Thing> => {
  const { ref: _ref, ...rest } = structuredClone(t);
  void _ref;
  return rest as Plain<Thing>;
};
/** Props and lights: what a structure holds besides its parts (question 7). */
type ThingEntity = Extract<MapEntity, { kind: 'prop' | 'light' }>;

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

/** The world point (x, z) of a placement's frame origin (unturned: metre 0 of its frame). */
const frameOrigin = (p: Pick<SetPiecePlacement, 'x' | 'y' | 'bay'>): [number, number] => {
  const [bx, by] = anchorBays(p);
  return [bx * BAY, by * BAY];
};

/** Where the structure stands on the scratch map, as it was opened or saved. */
export interface DesignPlace {
  /** Where its frame's metre 0 lies on the scratch ground (world x, z). */
  origin: [number, number];
  /** The placement it is there, and that point in this one's own frame (whole bays); null: a new structure. */
  at: { id: string; bay: [number, number] } | null;
}

export interface DesignStart extends DesignPlace {
  /** The scratch map (its own history in MapMaker). */
  doc: MapDocument;
}

/**
 * How far a structure's origin moved in its own frame since `was` (opened, or its last Save), in whole bays: what Save
 * makes up for on every copy, so that no wall of theirs jumps as it grows west or south or is cut back there. Moved
 * about the scratch ground as a whole (an arrow key, a drag; until 2026-12-22 every copy went along) it hasn't moved in
 * its frame. One built anew, the old one deleted, goes by where it stands on that ground.
 */
export function movedInFrame(was: DesignPlace, now: DesignPlace): [number, number] {
  if (was.at && now.at && was.at.id === now.at.id) return [now.at.bay[0] - was.at.bay[0], now.at.bay[1] - was.at.bay[1]];
  return [Math.round((now.origin[0] - was.origin[0]) / BAY), Math.round((now.origin[1] - was.origin[1]) / BAY)];
}

/**
 * The scratch map a structure is designed on (section 2): flat ground at the datum (64 m and more, room round the
 * structure), the map's theme and ground, a spawn at the south edge for Test structure, and the structure placed
 * unturned at level 0 (its floor on the ground, or its plinth over it, as a building drawn on a map) with its props and
 * lights as the scratch map's own things. `def` null: a new, empty structure. `map`: the map it is opened from; what its copies there hold of their own ("Keep current
 * look": paint and parts left out by part number, and the style and Materials that all of them hold alike) is the
 * structure's on the scratch map, so it looks as it does on the map (withCopyLook; Save takes it off the copies).
 * `looks`: where the styles of your own it names are found (the map's, then your library's).
 */
export function designerMap(def: Built | null, opts: { theme?: string; groundTheme?: string; timeOfDay?: number | null; map?: MapDocument; looks?: readonly SetPieceLookDef[] } = {}): DesignStart {
  const base = newMapDocument('Structure Designer');
  const b = def ? madeAnew(def, opts.map ? withCopyLook(opts.map, def).building : def.building) : undefined;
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
    metadata: { ...base.metadata, id: DESIGN_MAP, name: def ? def.displayName : 'New structure' },
    classicStructure: { ...base.classicStructure, theme: opts.theme ?? base.classicStructure.theme, tiles: [] },
    entities: [spawn],
    terrain,
    ...(opts.timeOfDay !== undefined && opts.timeOfDay !== null ? { timeOfDay: opts.timeOfDay } : {}),
  };
  const placement = seatAt(atAnchor<SetPiecePlacement>({ id: DESIGN_PLACEMENT, piece: def?.id.startsWith('local.') ? def.id : 'local.design', x: 0, y: 0, z: 0, rotation: 0 as Rotation, mirror: false }, ax, ay), plinthOf(def ?? undefined));
  const origin = frameOrigin(placement);
  if (def && b) {
    // Its things come out as the scratch map's props and lights (Select and the Props palette work on them); Save puts
    // them back in its frame.
    // (Without its rev and thumb: on the scratch map it is a plain building, so the shared Build tool joins what is
    // drawn against it, as section 11's rule holds inside the designer; Save writes them back.)
    const { things, rev: _rev, thumb: _thumb, ...rest } = b;
    void _rev;
    void _thumb;
    // (v80) Each by the number it goes by, and the highest so far kept with the building: Save gives new ones the next.
    const numbers = thingNumbers(things);
    if (numbers.length) rest.lastThing = Math.max(rest.lastThing ?? 0, ...numbers);
    const inner: Built = { ...def, ...buildingDefinition(placement.piece, def.displayName, rest), packs: def.packs, family: def.family, category: def.category, ...(def.roles ? { roles: def.roles } : {}) };
    const entities = (things ?? []).map((t, i): MapEntity => ({ ...withoutRef(t), id: `${DESIGN_THING}${numbers[i]}`, position: [t.position[0] + origin[0], t.position[1] + (placement.lift ?? 0), t.position[2] + origin[1]] }) as MapEntity);
    const lookDefs = looksOf(inner, opts.looks ?? []);
    doc = { ...doc, setPieceDefs: [inner], ...(lookDefs.length ? { lookDefs } : {}), setPieces: [placement], entities: [...doc.entities, ...entities] };
  }
  return { doc, origin, at: def && b ? { id: placement.id, bay: [0, 0] } : null };
}

/**
 * A prop or a light of the scratch map as the structure's own thing: where it stands and faces in the structure's frame
 * (metre 0 of `P`'s frame), which is not the scratch map's once the structure was turned or mirrored there (R, M). The
 * inverse of placePoint and placeYaw across the ground; its height counts from the floor `P` is lifted to (its plinth),
 * and from the scratch map's level 0, as Save counts the storeys.
 */
function thingInFrame(P: SetPiecePlacement, def: Pick<SetPieceDefinition, 'footprint'>, e: ThingEntity): Thing {
  const { id: _id, ...rest } = e;
  void _id;
  const [ox, oz] = frameOrigin(P);
  const [mx, z] = rotateXZ(e.position[0] - ox, e.position[2] - oz, ((4 - P.rotation) % 4) as Rotation);
  const x = P.mirror ? mirrorWidth(def) * 2 * BAY - mx : mx;
  const turned = P.rotation !== 0 || P.mirror;
  const back = (yaw: number) => snapYaw(P.mirror ? P.rotation * (Math.PI / 2) - yaw : yaw - P.rotation * (Math.PI / 2));
  return { ...rest, position: [x, e.position[1] - (P.lift ?? 0), z], ...(turned && 'yaw' in rest && rest.yaw !== undefined ? { yaw: back(rest.yaw) } : {}) } as Thing;
}

/** The structure on the scratch map: its one building (null while it has none). */
export function designedBuilding(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): PlacedBuilding | null {
  const all = buildingsOn(doc, library);
  return all.find((b) => b.placement.id === DESIGN_PLACEMENT) ?? all[0] ?? null;
}

const isThing = (e: MapEntity): e is ThingEntity => e.kind === 'prop' || e.kind === 'light';

/** What of a map a structure is made of: its building, its props and lights, the styles of your own it names (and the groups you work with). */
const STRUCTURE_KEYS: ReadonlySet<string> = new Set<keyof MapDocument>(['setPieces', 'setPieceDefs', 'entities', 'lookDefs', 'groups']);

/** Why an edit of the scratch map can't be (Save would lose what it does), in plain words; null when it can. */
function designRefusal(before: MapDocument, after: MapDocument, library: SetPieceLibrary): string | null {
  // Everything else is the map's: tiles, the ground, paths, bot hints, notes, rules, the Map card's settings…
  const theMaps = (Object.keys({ ...before, ...after }) as (keyof MapDocument)[]).some(
    (k) => !STRUCTURE_KEYS.has(k) && after[k] !== before[k] && JSON.stringify(after[k]) !== JSON.stringify(before[k]),
  );
  // …and so are gameplay pieces, blocks and fixed set pieces.
  const strays = (d: MapDocument) => {
    const pieces = piecesFor(d, library);
    return d.entities.filter((e) => !isThing(e)).length + (d.setPieces ?? []).filter((p) => !isBuilding(pieces.get(p.piece))).length;
  };
  if (theMaps || strays(after) > strays(before)) return 'a structure holds only its parts, props and lights; anything else goes on the map';
  if (after.entities.filter(isThing).length > DESIGN_THING_LIMIT) return `a structure holds at most ${DESIGN_THING_LIMIT} props and lights`;
  // (Save counts storeys from Ground, so one drawn on the Basement alone is the structure's basement: v68, no plinth under it.)
  const raisedBasement = (d: MapDocument) => buildingsOn(d, library).some(({ placement: p, def }) => def.building.plinth && def.building.storeys.some((s) => s.bays.length && p.z + s.z < 0));
  if (raisedBasement(after) && !raisedBasement(before)) return 'a building with a basement can’t stand on a plinth';
  // (Joined, a mirrored building would come out unmirrored, somewhere else than it stands: mergeCommand.)
  const all = buildingsOn(after, library);
  return all.length > 1 && all.some((b) => b.placement.mirror) ? 'a mirrored structure takes no more parts; mirror it back first (M)' : null;
}

/**
 * A structure brought onto the scratch map (pasted) made a plain building of it, as designerMap opens one: its props
 * and lights come out as the scratch map's own, where they stand (joined as it came, they would be lost), and it has no
 * rev or thumbnail. Nothing to do for a building drawn there.
 */
function unpackCommands(doc: MapDocument, library: SetPieceLibrary): EditCommand[] {
  const packed = buildingsOn(doc, library).filter(({ def }) => def.building.things || def.building.rev !== undefined || def.building.thumb);
  if (!packed.length) return [];
  const taken = new Set(doc.entities.map((e) => e.id));
  let n = 0;
  // (New to the structure: not named as those it came with, whose ids say their numbers.)
  const freeId = () => {
    while (taken.has(`design_pasted_${n}`)) n++;
    return `design_pasted_${n++}`;
  };
  // (Its height over its own ground goes with the join: everything in the designer stands on one floor, the structure's,
  // and what stood on the ground outside on the ground outside the structure.)
  const main = designedBuilding(doc, library)!;
  const floor = main.placement.lift ?? 0;
  const entities = packed.flatMap(({ placement: p, def }) =>
    (def.building.things ?? []).map((t): MapEntity => {
      const lift = onGroundOutside(def.building, t.position) ? floor - plinthOf(main.def) + plinthOf(def) : floor;
      return { ...withoutRef(t), id: freeId(), position: placePoint({ ...p, lift }, def, t.position), yaw: placeYaw(p, t.yaw ?? 0) };
    }),
  );
  const plain = new Map(
    packed.map(({ def }): [string, Built] => {
      const { things: _t, lastThing: _l, rev: _r, thumb: _th, ...building } = madeAnew(def);
      void _t;
      void _l;
      void _r;
      void _th;
      return [def.id, { ...def, ...buildingDefinition(def.id, def.displayName, building), packs: def.packs, family: def.family, category: def.category, ...(def.roles ? { roles: def.roles } : {}) }];
    }),
  );
  const before = doc.setPieceDefs ?? null;
  return [
    { kind: 'setSetPieceDefs', before, after: [...(before ?? []).filter((d) => !plain.has(d.id)), ...plain.values()] },
    ...(entities.length ? [{ kind: 'addEntities', entities } as const] : []),
  ];
}

/**
 * The structure's props and lights taken along when it was turned, mirrored or moved as a whole on the scratch map (R,
 * M, an arrow key, a drag, another level): each stays where it stood against its walls, as on a copy on the map. (Left
 * where they lay, a crate in front of a wall ended up inside the room on every copy, since Save writes what the designer
 * shows: 2026-12-22.) One moved by the same step, selected with the structure, goes by the structure too. Null when there
 * is nothing to take along. A structure that grows west or south has its placement moved as well, and stands still; one
 * set on a plinth, or taken off it, has its floor go up or down, and what stands in it with that floor (raisedThings).
 */
function carriedThings(before: MapDocument, after: MapDocument, library: SetPieceLibrary): EditCommand | null {
  const was = designedBuilding(before, library);
  const now = was && buildingsOn(after, library).find((b) => b.placement.id === was.placement.id);
  if (!was || !now) return null;
  const [P, Q] = [was.placement, now.placement];
  const left = new Map(after.entities.filter(isThing).map((e) => [e.id, e]));
  if (now.def !== was.def) return raisedThings(was.def, P, before.entities.flatMap((e) => left.get(e.id) ?? []), Q.lift);
  const pose = (p: SetPiecePlacement) => [...anchorBays(p), p.z, p.lift ?? 0, p.rotation, !!p.mirror].join();
  if (pose(P) === pose(Q)) return null;
  const moved = before.entities.filter(isThing).flatMap((e) => {
    const here = left.get(e.id);
    if (!here) return [];
    const t = thingInFrame(P, was.def, e);
    return [[here, { ...here, position: placePoint({ ...Q, z: Q.z - P.z }, was.def, t.position), yaw: placeYaw(Q, t.yaw) }] as const];
  });
  return moved.length ? { kind: 'updateEntities', before: moved.map((m) => m[0]), after: moved.map((m) => m[1]) } : null;
}

/** (v68) Props and lights of the building at `P` brought up (or down) with its floor as that goes to `lift`, onto a plinth or off it; what stands on the ground stays there. Null when none moves. */
function raisedThings(def: Built, P: SetPiecePlacement, things: readonly ThingEntity[], lift = 0): EditCommand | null {
  const by = lift - (P.lift ?? 0);
  const stays = (e: ThingEntity) => {
    const [x, y, z] = thingInFrame(P, def, e).position;
    return onGroundOutside(def.building, [x, y - P.z * SET_PIECE_GRID.levelHeight, z]);
  };
  const up = by ? things.filter((e) => !stays(e)) : [];
  if (!up.length) return null;
  return { kind: 'updateEntities', before: up, after: up.map((e) => ({ ...e, position: [e.position[0], Math.round((e.position[1] + by) * 1e6) / 1e6, e.position[2]] })) };
}

/**
 * A command on the scratch map with every building it leaves joined into one (the structure): a room drawn apart, or a
 * basement drawn under the ground storey, joins it in the same undo step (the join rule of section 11 holds for parts
 * that touch; the designer holds one structure), and so does a structure pasted there, with its props and lights. Its
 * own props and lights go along when it is turned or moved as a whole, or set on a plinth (carriedThings). The ground grows when the
 * structure nears its edge. Throws, with the reason in plain words, for what a structure can't hold, and for more than a
 * map holds in one: taken in, or left apart, Save would lose it.
 */
export function withDesignJoined(doc: MapDocument, cmd: EditCommand, library: SetPieceLibrary = builtInSetPieces()): EditCommand {
  let after: MapDocument;
  try {
    after = applyCommand(doc, cmd);
  } catch {
    return cmd;
  }
  const commands: EditCommand[] = [cmd];
  const carried = carriedThings(doc, after, library);
  if (carried) {
    commands.push(carried);
    after = applyCommand(after, carried);
  }
  for (const c of unpackCommands(after, library)) {
    commands.push(c);
    after = applyCommand(after, c);
  }
  const refused = designRefusal(doc, after, library);
  if (refused) throw new Error(refused);
  const all = buildingsOn(after, library);
  if (all.length > 1) {
    const main = all.find((b) => b.placement.id === DESIGN_PLACEMENT) ?? all[0]!;
    const joined = mergeCommand(after, main, all.filter((b) => b !== main), library);
    if ('error' in joined) throw new Error(joined.error);
    commands.push(joined.command);
    after = applyCommand(after, joined.command);
    // (v68) On the plinth of the one that came, the floor of all of it comes up, and what stands on it.
    const { placement: p, def } = buildingsOn(after, library).find((b) => b.placement.id === main.placement.id)!;
    const up = raisedThings(def, { ...p, lift: main.placement.lift }, after.entities.filter(isThing), p.lift);
    if (up) {
      commands.push(up);
      after = applyCommand(after, up);
    }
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
export interface DesignedStructure extends DesignPlace {
  /** The structure's building: storeys from its datum (level 0 of the scratch map), its origin at the ground storey's south-west bay, its things in its frame. */
  building: BuildingData;
}

/** The structure as Save takes it from the scratch map: null when nothing is built. */
export function designedStructure(doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): DesignedStructure | null {
  const b = designedBuilding(doc, library);
  if (!b) return null;
  const P = b.placement;
  // (v69; the Dress plan's bug 5: "a structure loses its look on Save") The look goes with the structure: its style,
  // Materials and paint are the building's own, and what the scratch copy still holds of its own (one pasted there from
  // a map where its look was kept) is folded in, so the structure is saved as it shows.
  const { things: _t, rev: _r, thumb: _th, ...data } = madeAnew(b.def, withCopyLook(doc, b.def, library, [P]).building);
  void _t;
  void _r;
  void _th;
  // Storeys from the scratch map's level 0 (the datum), and the origin at the ground storey's south-west bay.
  const levelled = shiftBuilding(data, 0, 0, P.z);
  const [mx, my] = buildingOrigin(levelled);
  const building = shiftBuilding(levelled, -mx, -my);
  const [px, pz] = frameOrigin(P);
  const origin: [number, number] = [px + mx * BAY, pz + my * BAY];
  // (Nothing else stands there, nor more of them than it holds: withDesignJoined refuses it as it is placed.)
  const placed = doc.entities.filter(isThing);
  // (v80) One that came with the structure keeps its number (its id here says it: designerMap); a new one takes the next
  // that none ever had, so no light of a copy is switched by a rule made for another.
  const { lastThing, ...rest } = building;
  const came = placed.map((e) => (e.id.startsWith(DESIGN_THING) ? Number(e.id.slice(DESIGN_THING.length)) || 0 : 0));
  const taken = new Set(came);
  let last = Math.max(lastThing ?? 0, ...came);
  const next = (): number => {
    // (None left above: the lowest that is free.)
    const n = last < MAX_THING_NUMBER ? ++last : Array.from({ length: MAX_THING_NUMBER }, (_, i) => i + 1).find((k) => !taken.has(k))!;
    taken.add(n);
    return n;
  };
  const numbers = came.map((n) => n || next());
  const things = placed.map((e, i): Thing => {
    const t = thingInFrame(P, b.def, e);
    const r = (v: number) => Math.round(v * 1000) / 1000 + 0;
    return { ...t, position: [r(t.position[0] - mx * BAY), r(t.position[1]), r(t.position[2] - my * BAY)], ...(numbers[i] === i + 1 ? {} : { ref: numbers[i] }) };
  });
  return { building: { ...rest, ...(things.length ? { things } : {}), ...(last > Math.max(0, ...numbers) ? { lastThing: last } : {}) }, origin, at: { id: P.id, bay: [mx, my] } };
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

/** (v68) A copy of a structure changed from `was` to `now`, its floor up or down by their plinths: the ground outside stays where it is (plinthCommand). */
const onPlinth = (p: SetPiecePlacement, was: SetPieceDefinition, now: Built): SetPiecePlacement => {
  const rise = plinthOf(now) - (isBuilding(was) ? plinthOf(was) : 0);
  return rise ? seatAt(p, structureDatum(p) + rise) : p;
};

/** What stands in those copies on the map, up or down with their floors where the plinth is another (mapThingsRaised). */
const onPlinthToo = (map: MapDocument, was: SetPieceDefinition, now: Built, before: readonly SetPiecePlacement[], after: readonly SetPiecePlacement[]): EditCommand[] => {
  if (!isBuilding(was) || plinthOf(was) === plinthOf(now)) return [];
  const things = mapThingsRaised(map, before.map((placement, i) => ({ b: { placement, def: was }, rise: structureDatum(after[i]!) - structureDatum(placement) })));
  return things ? [things] : [];
};

/**
 * Save (section 3): the designed structure as definition `id` (its name, its rev one more than `prev`'s, the thumbnail
 * angle), put in the map's `setPieceDefs` in place of `prev` (whose copies, if its id was another, move to `id`), and
 * every copy's anchor moved by how far the structure's origin moved (`moved`, in the structure's frame, whole bays),
 * turned with the copy, so none jumps, a mirrored one included (`copyInPlace`). Each comes up onto a plinth given in the
 * designer, or down from one taken away, as from the building card on the map (`onPlinth`). Snap copies are re-seated on
 * the ground under their new footprint. The look saved is the one every copy wears: a copy gives up what the structure took
 * from it as it was opened (withCopyLook), and a style or Materials of its own where others were chosen in the designer.
 * `looks`: the scratch map's own looks; those the structure names go into the map with it, as they do when a style is
 * chosen on the map. Throws when the map can't hold them (its limit).
 */
export function saveStructureCommand(
  map: MapDocument,
  designed: Pick<DesignedStructure, 'building'>,
  opts: { id: string; displayName: string; prev: Built | null; moved: [number, number]; thumb?: BuildingData['thumb'] | null; looks?: readonly SetPieceLookDef[] },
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
    const was = defsBefore?.find((d) => d.id === prevId) ?? opts.prev!;
    // (What they all held of their own is the structure's since it was opened: designerMap.)
    const held = withCopyLook(map, opts.prev!);
    const restyled = (building.style ?? null) !== (held.building.style ?? null);
    const roles = SET_PIECE_ROLES.filter((r) => JSON.stringify(building.roles?.[r] ?? null) !== JSON.stringify(held.building.roles?.[r] ?? null));
    const after = held.copies.map((p) => reseated(map.terrain, { ...onPlinth(copyInPlace(ownLookOff(p, restyled, roles), was, def, opts.moved), was, def), piece: def.id }, def));
    commands.push({ kind: 'updateSetPieces', before: copies, after }, ...onPlinthToo(map, was, def, copies, after));
  }
  const looks = mapLooksCommand(map, { setPieces: map.setPieces, setPieceDefs: defsAfter }, opts.looks);
  if (looks && 'error' in looks) throw new Error(looks.error);
  if (looks) commands.push(looks);
  const n = copies.length;
  const label = n ? `${def.displayName} changed: ${n} cop${n === 1 ? 'y' : 'ies'}` : `${def.displayName} saved`;
  // (Once a Save: what is counted as every step counts it, then the format's own check of all of it.)
  const checked = SetPieceDefinition.safeParse(def);
  const refused = buildingRefusal(def) ?? (checked.success ? null : `a map can't hold it (${checked.error.issues[0]!.path.join('.')}: ${checked.error.issues[0]!.message})`);
  return { def, command: { kind: 'batch', commands }, label, copies: n, refused };
}

/**
 * "Update to rev N": the map's copy of a structure replaced by the library's newer one (its copies stay where they are,
 * but for the height of a plinth it has gained or lost,
 * and what they hold by part number stays on its parts: withCopyPaint), the styles of your own it names brought along
 * from `looks` (your library's) where the map hasn't got them.
 */
export function updateStructureCommand(map: MapDocument, from: Built, looks: Iterable<SetPieceLookDef> = []): EditCommand | { error: string } {
  const defsBefore = map.setPieceDefs ?? null;
  const was = defsBefore?.find((d) => d.id === from.id);
  if (!was) return { error: `${from.displayName} is not in this map` };
  const copies = structureCopies(map, from.id);
  const held = isBuilding(was) ? withCopyPaint(map, was, undefined, from.building) : { building: from.building, copies };
  const next: Built =
    held.building === from.building ? from : ({ ...from, ...buildingDefinition(from.id, from.displayName, madeAnew(from, held.building)), family: from.family, category: from.category, packs: from.packs, ...(from.roles ? { roles: from.roles } : {}) } as Built);
  const defsAfter = defsBefore!.map((d) => (d.id === from.id ? next : d));
  const commands: EditCommand[] = [{ kind: 'setSetPieceDefs', before: defsBefore, after: defsAfter }];
  if (copies.length) {
    const after = held.copies.map((p) => reseated(map.terrain, onPlinth(copyInPlace(p, was, next), was, next), next));
    commands.push({ kind: 'updateSetPieces', before: copies, after }, ...onPlinthToo(map, was, next, copies, after));
  }
  const brought = bringLooksCommand(map, from, looks);
  if (brought && 'error' in brought) return brought;
  if (brought) commands.push(brought);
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
 * no stair reaches, and the part count near the limit.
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
  const parts = b.def.parts.length + doc.entities.filter(isThing).length;
  if (parts > DESIGN_PART_LIMIT) out.push({ severity: 'error', message: `${parts} parts: a structure holds at most ${DESIGN_PART_LIMIT}` });
  else if (parts >= DESIGN_PART_WARN) out.push({ severity: 'warning', message: `${parts} parts: near the limit of ${DESIGN_PART_LIMIT}` });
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
  for (const [k, v] of Object.entries(ground.edges ?? {})) {
    const g = parseEdgeKey(k);
    if (!isOutline(bays, g) || !WALK_THROUGH.test(edgeStyleOf(v).style)) continue;
    const [bayAt, side] = k.split(':') as [string, 'N' | 'E' | 'S' | 'W'];
    const [x, y] = parseBay(bayAt);
    // The bay's middle in the structure's frame, then 3 m out through the edge, facing back in; from there to the
    // ground it stands on, turned or mirrored (R, M) as it is.
    const dir = { N: [0, 1], S: [0, -1], E: [1, 0], W: [-1, 0] }[side];
    const at = placePoint(b.placement, b.def, [x * BAY - BAY / 2 + dir[0]! * (BAY / 2 + 3), 0, y * BAY - BAY / 2 + dir[1]! * (BAY / 2 + 3)]);
    // Yaw: +Z toward (sin, cos); facing in is the opposite of `dir`.
    return { pos: [at[0], 0, at[2]], yaw: placeYaw(b.placement, Math.atan2(-dir[0]!, -dir[1]!)) };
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
