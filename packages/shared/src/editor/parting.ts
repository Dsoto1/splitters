/**
 * (LONG-BUILDING; docs/design/2027-01-02-long-building.md) A building of more levels or parts than one piece of the map
 * format holds, parted into sections as it is built. The Build tool works on the map as `asOne` gives it, where such a
 * building is one placement of one (too big) piece; `parted` takes an edit made there back to the map: the whole is cut
 * into sections again, each within the format's limits, and only the sections the edit changed are made again. A
 * building that fits in one piece is stored as it always was, and an edit of it goes through unchanged.
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { rotateXZ } from '../map/geometry.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { mirrorWidth, piecesFor, setPieceDoorId, setPieceThingId, type SetPieceLibrary } from '../map/setPieces.ts';
import { MAX_MAP_SET_PIECE_DEFS, type BuildingData, type BuildingEdge, type BuildingStorey, type MapDocument, type OwnEdge, type SetPieceDefinition, type SetPiecePart, type SetPiecePlacement } from '../map/schema.ts';
import { BAY, BUILDING_LIMITS, bayKey, buildingDefinition, canonicalEdgeKey, cornerBays, derivationOf, edgeDoorOf, gridEdgeBays, gridEdgeOf, isBuilding, isOutline, parseBay, parseEdgeKey, shiftAddress, sortRecord, ofSections, stairBays, thingNumbers, type GridEdge } from './building.ts';
import { STOREY } from './buildingShapes.ts';
import { THINGS, addressInWhole, sectionFamily, sectionsById, togetherAgain, wholesOf, type Section, type Whole } from './buildingSections.ts';
import { applyCommand, newId, type EditCommand } from './commands.ts';
import { levelName } from './operations.ts';
import { holding, isAddress } from './ownChanges.ts';

/** The Structure Designer's scratch map: what is drawn there is one structure, in one piece (buildTool.ts has its name for the rest). */
export const DESIGN_MAP = 'structure-designer';
const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];
type Pieces = ReadonlyMap<string, SetPieceDefinition>;

// ---------------------------------------------------------------- the map with every building in one piece

/** What marks a map as `asOne` gave it (kept by every edit made on it). */
const ONE = Symbol('one');
const marked = (doc: MapDocument): boolean => (doc as { [ONE]?: unknown })[ONE] !== undefined;

interface View {
  doc: MapDocument;
  /** The wholes each piece of a parted building stands for, by the piece's id there (a linked copy is one more). */
  wholes: ReadonlyMap<string, Whole[]>;
  /** The names in play of the sections' doors and things, and those they have there. */
  names: ReadonlyMap<string, string>;
}
/** (By library too: MapMaker asks with the map's own and with the player's pieces added.) */
const views = new WeakMap<MapDocument, WeakMap<SetPieceLibrary['pieces'], View>>();
/** A whole's piece in one, by its first section's: kept while its sections' pieces are the same. */
const madeOne = new WeakMap<SetPieceDefinition, { of: string; defs: readonly SetPieceDefinition[]; def: SetPieceDefinition }>();
/** The whole an edit made, by the first section it was cut into: the map after it has the same one, derived once. */
const asEdited = new WeakMap<SetPieceDefinition, SetPieceDefinition>();
const layOf = (w: Whole): string => w.sections.map((s) => [s.def.id, s.dx, s.dy, s.up].join()).join(' ');

/** Whether two buildings are the same, whatever the order their parts were written in. */
function sameBuilding(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const [ka, kb] = [a, b].map((o) => Object.keys(o).filter((k) => (o as Record<string, unknown>)[k] !== undefined));
  return ka!.length === kb!.length && ka!.every((k) => sameBuilding((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}
const NO_PIECES: SetPieceLibrary['pieces'] = new Map();
function viewOf(doc: MapDocument, library: SetPieceLibrary): View {
  const held = views.get(doc) ?? new WeakMap<SetPieceLibrary['pieces'], View>();
  // (With no set piece on it, any library says the same.)
  const by = doc.setPieces?.length ? library.pieces : NO_PIECES;
  const kept = held.get(by);
  if (kept) return kept;
  const pieces = piecesFor(doc, library);
  const all = wholesOf(doc.setPieces ?? [], pieces);
  const view: View = all.length ? together(doc, all) : { doc: { ...doc, [ONE]: new Set<string>() } as MapDocument, wholes: new Map(), names: new Map() };
  held.set(by, view);
  views.set(doc, held);
  return view;
}

/** The map with each of these wholes one placement (its first section's, at the building's ground) of one piece. */
function together(doc: MapDocument, all: readonly Whole[]): View {
  const alike = new Map<string, Whole[]>();
  for (const w of all) (alike.get(layOf(w)) ?? alike.set(layOf(w), []).get(layOf(w))!).push(w);
  const wholes = new Map<string, Whole[]>();
  const defs = new Map<string, SetPieceDefinition>();
  const placed = new Map<string, SetPiecePlacement | null>();
  const sections = new Set<string>();
  for (const group of alike.values()) {
    const first = group[0]!.sections[0]!;
    for (const s of group[0]!.sections) sections.add(s.def.id);
    let id = first.def.id;
    for (let n = 2; wholes.has(id); n++) id = `${first.def.id.slice(0, 36)}_${n}`;
    wholes.set(id, group);
    // (The only copy of a building is its building, with what it holds of its own, as buildingsOn has it.)
    const alone = group.length === 1;
    const raw = group[0]!.sections.map((s) => (alone || s.b === s.def.building ? s : { ...s, b: s.def.building! }));
    const keep = madeOne.get(first.def);
    const own = alone && raw.some((s) => s.b !== s.def.building);
    let def = !own && keep && keep.of === id + layOf(group[0]!) && keep.defs.every((d, i) => d === raw[i]?.def) ? keep.def : null;
    if (!def) {
      const building = ofSections(togetherAgain({ sections: raw }));
      const edited = asEdited.get(first.def);
      const made = edited && sameBuilding(edited.building!, building) ? { ...edited, id, building } : buildingDefinition(id, first.def.displayName, building);
      def = { ...first.def, ...made, family: 'building', packs: first.def.packs, category: first.def.category };
      if (!own) madeOne.set(first.def, { of: id + layOf(group[0]!), defs: raw.map((s) => s.def), def });
    }
    defs.set(id, def);
    for (const w of group) {
      for (const s of w.sections) placed.set(s.p.id, null);
      placed.set(w.sections[0]!.p.id, inOne(w, def, alone));
    }
  }
  const setPieceDefs = [...(doc.setPieceDefs ?? []).flatMap((d) => (defs.has(d.id) ? [defs.get(d.id)!] : sections.has(d.id) ? [] : [d])), ...[...defs.values()].filter((d) => !doc.setPieceDefs?.some((q) => q.id === d.id))];
  const setPieces = (doc.setPieces ?? []).flatMap((p) => {
    const q = placed.get(p.id);
    return q === undefined ? [p] : q ? [q] : [];
  });
  const back = new Map<string, string>();
  for (const w of all) for (const [i, s] of w.sections.entries()) namesOf(w.sections[0]!.p.id, s.p.id, s.def.building!, i, back);
  const names = new Map([...back].flatMap(([one, real]) => (one === real ? [] : [[real, one] as const])));
  const told = names.size ? { logic: renamed(doc.logic, names), entities: renamed(doc.entities, names) } : null;
  return { doc: { ...doc, ...(told ?? {}), setPieceDefs, setPieces, [ONE]: new Set(sections.keys()) } as unknown as MapDocument, wholes, names };
}

/** One copy of a building in sections as one placement: what its sections hold of their own, at the whole's places. */
function inOne(w: Whole, def: SetPieceDefinition, alone: boolean): SetPiecePlacement {
  const { p, up } = w.sections[0]!;
  const at = moved({ ...p, piece: def.id, z: p.z - up }, p.mirror ? 2 * (mirrorWidth(w.sections[0]!.def) - mirrorWidth(def)) : 0, 0);
  const bare = holding(at, { edges: {}, paint: {}, hide: [] });
  if (alone) return bare;
  const edges: Record<string, Record<string, OwnEdge>> = {};
  const sets = new Map(def.building!.storeys.map((s) => [s.z, new Set(s.bays)] as const));
  for (const s of w.sections)
    for (const [z, own] of Object.entries(s.p.overrides?.edges ?? {})) {
      const level = Number(z) + s.up;
      const set = sets.get(level);
      for (const [k, v] of Object.entries(own)) {
        const e = parseEdgeKey(k);
        const g = { ...e, x: e.x + s.dx, y: e.y + s.dy };
        const key = set && canonicalEdgeKey(set, g);
        if (key) (edges[level] ??= {})[key] = ownAs(v, !isOutline(set, g));
      }
    }
  return holding(bare, {
    edges,
    paint: Object.fromEntries(w.sections.flatMap((s, i) => Object.entries(s.p.overrides?.paint ?? {}).flatMap(([k, v]) => (isAddress(k) ? [[addressInWhole(s, i, k), v] as const] : [])))),
    hide: w.sections.flatMap((s, i) => (s.p.overrides?.hide ?? []).flatMap((k) => (isAddress(k) ? [addressInWhole(s, i, k)] : []))),
  });
}
/** A copy's own choice for a side, as it is kept between two bays of the building (`inner`) or on its outline. */
function ownAs(v: OwnEdge, inner: boolean): OwnEdge {
  const { style, anchor } = typeof v === 'object' ? v : { style: v, anchor: undefined };
  return inner || anchor ? { style, ...(anchor ? { anchor } : {}), ...(inner ? { inner: true as const } : {}) } : style;
}

const anchorOf = (p: SetPiecePlacement): [number, number] => [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
/** A placement moved by whole bays of its own turned frame. */
function moved<P extends SetPiecePlacement>(p: P, dx: number, dy: number): P {
  const [rx, ry] = rotateXZ(dx, dy, p.rotation);
  const [ax, ay] = anchorOf(p);
  const [bx, by] = [ax + Math.round(rx), ay + Math.round(ry)];
  const [x, y] = [Math.floor(bx / 2), Math.floor(by / 2)];
  const [ox, oy] = [bx - 2 * x, by - 2 * y];
  const { bay: _b, ...rest } = p;
  void _b;
  return { ...rest, x, y, ...(ox || oy ? { bay: [ox, oy] as [number, number] } : {}) } as P;
}

/** The map as the Build tool sees it: a building in sections is one building (on a map without one, the map). */
export const asOne = (doc: MapDocument, library: SetPieceLibrary = builtInSetPieces()): MapDocument => (marked(doc) ? doc : viewOf(doc, library).doc);
/** Whether a map is `asOne`'s, where no limit of the format refuses a building: `parted` sees to it. */
export const isOne = marked;
/** The ids a new piece can't have: every piece's of the map's own, those of the sections `asOne` has put together too. */
export const defIdsTaken = (doc: Pick<MapDocument, 'setPieceDefs'>): Set<string> => new Set([...((doc as { [ONE]?: ReadonlySet<string> })[ONE] ?? []), ...(doc.setPieceDefs ?? []).map((d) => d.id)]);

/** The sections of the building a placement is of, in the map's order; the placement alone where its building is in one piece. */
export function sectionsWith(doc: Pick<MapDocument, 'setPieces' | 'setPieceDefs'>, id: string, library: SetPieceLibrary = builtInSetPieces()): string[] {
  const at = sectionsById(wholesOf(doc.setPieces ?? [], piecesFor(doc, library))).get(id);
  return at ? at.whole.sections.map((s) => s.p.id) : [id];
}
/** The id a building goes by among the Build tool's (`asOne`): its first section's, whichever section `id` is. */
export const buildingId = (doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces()): string => (marked(doc) ? id : sectionsWith(doc, id, library)[0]!);

/** The id a structure goes by among the Build tool's: a parted building's is its first section's piece. */
export function buildingPiece(doc: MapDocument, piece: string, library: SetPieceLibrary = builtInSetPieces()): string {
  if (marked(doc)) return piece;
  const p = doc.setPieces?.find((q) => q.piece === piece);
  const id = p && buildingId(doc, p.id, library);
  return (id && asOne(doc, library).setPieces!.find((q) => q.id === id)?.piece) || piece;
}
/** A selection with every section of the buildings any of it is in: a parted building is picked, moved and taken away whole. */
export function withSections<S extends { setPieces?: string[] }>(doc: MapDocument, sel: S, library: SetPieceLibrary = builtInSetPieces()): S {
  if (!sel.setPieces?.length || marked(doc)) return sel;
  const at = sectionsById(wholesOf(doc.setPieces ?? [], piecesFor(doc, library)));
  if (!at.size) return sel;
  const all = [...new Set(sel.setPieces.flatMap((id) => at.get(id)?.whole.sections.map((s) => s.p.id) ?? [id]))];
  return all.length === sel.setPieces.length ? sel : { ...sel, setPieces: all };
}
/** The one building these placements are (all its sections, in any order), by its id; null: none, or more than one. */
export function onlyBuilding(doc: MapDocument, ids: readonly string[] | undefined, library: SetPieceLibrary = builtInSetPieces()): string | null {
  if (!ids?.length) return null;
  const all = sectionsWith(doc, ids[0]!, library);
  return ids.length === all.length && all.every((id) => ids.includes(id)) ? all[0]! : null;
}

/**
 * A part's address, or a storey, of one section in the building it is of: what a click on that section gives, as the
 * whole's commands take it.
 */
export function inWhole(doc: MapDocument, id: string, library: SetPieceLibrary = builtInSetPieces()): { at: (a: string) => string; storey: (z: number) => number } {
  const hit = marked(doc) ? undefined : sectionsById(wholesOf(doc.setPieces ?? [], piecesFor(doc, library))).get(id);
  if (!hit) return { at: (a) => a, storey: (z) => z };
  const s = hit.whole.sections[hit.i]!;
  return { at: (a) => addressInWhole(s, hit.i, a), storey: (z) => z + s.up };
}

/** The section of a building that makes the wall on a side of a storey (the whole's, as buildingAt gives them): the placement a door there is named by in play. */
export function sectionAtEdge(doc: MapDocument, id: string, z: number, e: GridEdge, library: SetPieceLibrary = builtInSetPieces()): string {
  const hit = sectionsById(wholesOf(doc.setPieces ?? [], piecesFor(doc, library))).get(id);
  if (!hit) return id;
  const has = (s: Section, x: number, y: number) => s.b.storeys.some((st) => st.z + s.up === z && st.bays.includes(bayKey(x - s.dx, y - s.dy)));
  for (const [x, y] of gridEdgeBays(e)) {
    const s = hit.whole.sections.find((q) => has(q, x, y));
    if (s) return s.p.id;
  }
  return id;
}

// ---------------------------------------------------------------- an edit back on the map

type Done = { command: EditCommand; placement?: string };
/**
 * An edit worked out on the map as `asOne` gives it, as the map takes it (a command, or an answer with one in it: any other
 * answer goes through). What it changed is parted again where it has to be; an edit whose building can't be parted changes
 * nothing, and says which limit and where.
 */
export function parted<R extends object | null>(doc: MapDocument, library: SetPieceLibrary, edit: (one: MapDocument) => R): R | (R extends null ? { error: string } : never) | Extract<R, { error: string }> {
  if (marked(doc)) return edit(doc);
  const view = viewOf(doc, library);
  const r = edit(view.doc);
  if (!r || doc.metadata.id === DESIGN_MAP) return r;
  if ('kind' in r) {
    const back = onTheMap(doc, view, { command: r as unknown as EditCommand });
    return ('error' in back ? back : back.command) as R;
  }
  if (!('command' in r) || !r.command) return r;
  const back = onTheMap(doc, view, r as unknown as Done);
  if ('error' in back) return back as unknown as R;
  const { names, ...done } = back;
  const doorId = 'doorId' in r && typeof r.doorId === 'string' ? { doorId: names.get(r.doorId) ?? r.doorId } : {};
  return { ...r, ...done, ...doorId };
}

/** The names in play of a section's doors and things, by those they have in the whole (`one`). */
function namesOf(one: string, id: string, b: BuildingData, i: number, out: Map<string, string>): void {
  for (const st of b.storeys)
    for (const v of Object.values(st.edges ?? {})) {
      const ref = edgeDoorOf(v)?.ref;
      if (ref) out.set(setPieceDoorId(one, ref), setPieceDoorId(id, ref));
    }
  for (const n of b.things ? thingNumbers(b.things) : []) out.set(setPieceThingId(one, i * THINGS + n), setPieceThingId(id, n));
}
/** A value with the ids in it that `names` has another for renamed; the same object where there is none. */
function renamed<T>(v: T, names: ReadonlyMap<string, string>): T {
  if (!names.size) return v;
  if (typeof v === 'string') return (names.get(v) ?? v) as T;
  if (Array.isArray(v)) {
    const next = v.map((x: unknown) => renamed(x, names));
    return next.some((x, i) => x !== v[i]) ? (next as T) : v;
  }
  if (!v || typeof v !== 'object') return v;
  const next = Object.entries(v).map(([k, x]) => [k, renamed(x as unknown, names)] as const);
  return next.some(([k, x]) => x !== (v as Record<string, unknown>)[k]) ? (Object.fromEntries(next) as T) : v;
}

const flat = (c: EditCommand): EditCommand[] => (c.kind === 'batch' ? c.commands.flatMap(flat) : [c]);
const SET_PIECE_EDITS: ReadonlySet<EditCommand['kind']> = new Set(['setSetPieceDefs', 'addSetPieces', 'removeSetPieces', 'updateSetPieces']);
const refusalOf = (def: SetPieceDefinition) => BUILDING_LIMITS.find((l) => l.count(def) > l.most) ?? null;

function onTheMap(doc: MapDocument, view: View, r: Done): (Done & { names: ReadonlyMap<string, string> }) | { error: string } {
  const edits = flat(r.command);
  const placed = (id: string | undefined) => (id === undefined ? {} : { placement: id });
  const before = new Map((view.doc.setPieceDefs ?? []).map((d) => [d.id, d] as const));
  const given = edits.some((c) => c.kind === 'setSetPieceDefs');
  const after = given || view.wholes.size ? applyCommand(view.doc, r.command) : null;
  const tooBig = after ? (after.setPieceDefs ?? []).filter((d) => d !== before.get(d.id) && isBuilding(d) && refusalOf(d)) : [];
  if (!after || (!view.wholes.size && !tooBig.length)) return { ...placed(r.placement), command: r.command, names: new Map() };
  const defs = new Map((after.setPieceDefs ?? []).map((d) => [d.id, d] as const));
  // (Whoever names a new piece asks defIdsTaken. One that has a section's id all the same must never take its place.)
  const clash = (doc.setPieceDefs ?? []).find((d) => !before.has(d.id) && defs.has(d.id));
  if (clash) return { error: `The map has another set piece with the id ${clash.id}` };
  const stood = new Map((view.doc.setPieces ?? []).map((p) => [p.id, p] as const));
  const real = new Map((doc.setPieces ?? []).map((p) => [p.id, p] as const));
  // What each placement there stands for here, and the pieces they name.
  const now: SetPiecePlacement[] = [];
  const named = new Map((doc.setPieceDefs ?? []).filter((d) => !before.has(d.id) || defs.has(d.id) || view.wholes.has(d.id)).map((d) => [d.id, d] as const));
  let placement = r.placement;
  const done = new Set<string>();
  const names = new Map<string, string>();
  for (const p of after.setPieces ?? []) {
    const def = defs.get(p.piece);
    const was = view.wholes.get(stood.get(p.id)?.piece ?? '')?.find((w) => w.sections[0]!.p.id === p.id);
    const same = stood.get(p.id) === p && (!def || def === before.get(def.id));
    if (same) {
      now.push(...(was ? was.sections.map((s) => s.p) : [p]));
      if (was) for (const [i, s] of was.sections.entries()) namesOf(p.id, s.p.id, s.def.building!, i, names);
      continue;
    }
    if (!isBuilding(def) || (!was && !view.wholes.has(def.id) && !tooBig.includes(def))) {
      if (def) named.set(def.id, def);
      now.push(p);
      continue;
    }
    if (done.has(def.id)) continue;
    done.add(def.id);
    const copies = (after.setPieces ?? []).filter((q) => q.piece === def.id);
    const out = cut(doc, view, def, copies, before, stood, new Set([...named.keys(), ...defs.keys()]), names);
    if ('error' in out) return out;
    for (const d of out.defs) named.set(d.id, d);
    now.push(...out.placements);
    if (placement !== undefined && copies.some((q) => q.id === placement)) placement = out.main(placement);
  }
  const used = new Set(now.map((p) => p.piece));
  // (A whole's own pieces go once no section of its names them; any other stays or goes as the edit has it.)
  const sections = new Set([...view.wholes.values()].flatMap((w) => w.flatMap((q) => q.sections.map((s) => s.def.id))));
  const keep = (id: string) => used.has(id) || (!sections.has(id) && defs.has(id) && !view.wholes.has(id) && !done.has(id));
  const defsAfter = [...named.values()].filter((d) => keep(d.id));
  if (defsAfter.length > MAX_MAP_SET_PIECE_DEFS) return { error: `This building needs more sections than the map has room for: a map holds at most ${MAX_MAP_SET_PIECE_DEFS} set pieces of its own` };
  if (now.length > 1024 && now.length > (doc.setPieces?.length ?? 0)) return { error: 'This building needs more sections than the map has room for: a map holds at most 1,024 set pieces' };
  const ids = new Set(now.map((p) => p.id));
  const gone = (doc.setPieces ?? []).filter((p) => !ids.has(p.id));
  const fresh = now.filter((p) => !real.has(p.id));
  const changed = now.filter((p) => real.has(p.id) && real.get(p.id) !== p);
  const defsBefore = doc.setPieceDefs ?? null;
  const commands: EditCommand[] = [
    ...(defsAfter.length === (defsBefore?.length ?? 0) && defsAfter.every((d, i) => d === defsBefore![i]) ? [] : [{ kind: 'setSetPieceDefs' as const, before: defsBefore, after: defsAfter.length ? defsAfter : null }]),
    ...(gone.length ? [{ kind: 'removeSetPieces' as const, setPieces: gone }] : []),
    ...(changed.length ? [{ kind: 'updateSetPieces' as const, before: changed.map((p) => real.get(p.id)!), after: changed }] : []),
    ...(fresh.length ? [{ kind: 'addSetPieces' as const, setPieces: fresh }] : []),
  ];
  // What else the edit changed, and what names a door or a thing of a building (a rule, an order): by the section it is in now.
  const back = new Map([...view.names].map(([real1, one]) => [one, real1] as const));
  const rest = edits.filter((c) => !SET_PIECE_EDITS.has(c.kind)).map((c) => (names.size || back.size ? (Object.fromEntries(Object.entries(c).map(([k, v]) => [k, renamed(v, k === 'before' || c.kind.startsWith('remove') ? back : names)])) as EditCommand) : c));
  commands.push(...rest);
  const went = new Map([...names].flatMap(([one, to]) => ((back.get(one) ?? one) !== to ? [[back.get(one) ?? one, to] as const] : [])));
  if (went.size) {
    const then = rest.length ? applyCommand(doc, { kind: 'batch', commands: rest }) : doc;
    const logic = renamed(then.logic, went);
    if (logic !== then.logic) commands.push({ kind: 'setLogic', before: then.logic, after: logic });
    const told = then.entities.flatMap((e) => (renamed(e, went) === e ? [] : [e]));
    if (told.length) commands.push({ kind: 'updateEntities', before: told, after: told.map((e) => renamed(e, went)) });
  }
  return { command: { kind: 'batch', commands }, ...placed(placement), names };
}

// ---------------------------------------------------------------- where a building is cut

/** A section as it is being worked out: how far its datum is over the building's ground, its own bays by storey (the whole's frame), and the section it was (`was`). */
interface Cut {
  up: number;
  bays: Map<number, Set<string>>;
  was?: Section & { i: number };
}
/** Whether a section may hold a storey: at the ground eight down and eight up, over or under it the eight on its side. */
const holds = (c: Pick<Cut, 'up'>, z: number, roof: BuildingData['roof']): boolean => {
  const at = z - c.up;
  return c.up === 0 ? at >= -8 && at <= (roof === 'none' ? 8 : 7) : c.up > 0 ? at >= 0 && at <= 7 : at >= -8 && at <= -1;
};
/** The datum of a new section that starts on a storey. */
const datumFor = (z: number): number => (z >= -8 && z <= 7 ? 0 : z > 0 ? 8 * Math.floor(z / 8) : -8 * (Math.ceil(-z / 8) - 1));

/** Each bay of a building to a section: the one it was in, else one it touches that may hold its storey, else a new one. */
function shareOut(b: BuildingData, was: readonly (Section & { i: number })[]): Cut[] {
  const cuts: Cut[] = was.map((s) => ({ up: s.up, bays: new Map(), was: s }));
  const owner = new Map<string, Cut>();
  const give = (z: number, k: string, c: Cut) => {
    owner.set(`${z}|${k}`, c);
    (c.bays.get(z) ?? c.bays.set(z, new Set()).get(z)!).add(k);
  };
  const all = new Map(b.storeys.map((st) => [st.z, new Set(st.bays)] as const));
  was.forEach((s, i) => {
    for (const st of s.b.storeys) {
      const z = st.z + s.up;
      if (holds(cuts[i]!, z, b.roof)) for (const k of st.bays) {
        const [x, y] = parseBay(k);
        const key = bayKey(x + s.dx, y + s.dy);
        if (all.get(z)?.has(key)) give(z, key, cuts[i]!);
      }
    }
  });
  // What is left, in pieces that hang together on their storey.
  let left: { z: number; bays: string[] }[] = [];
  for (const [z, set] of [...all].sort(([p], [q]) => p - q)) {
    const todo = new Set([...set].filter((k) => !owner.has(`${z}|${k}`)));
    for (const k0 of [...todo]) {
      if (!todo.delete(k0)) continue;
      const bays = [k0];
      for (let n = 0; n < bays.length; n++) {
        const [x, y] = parseBay(bays[n]!);
        for (const q of SIDES) {
          const k = bayKey(x + SIDE_DIRS[q][0], y + SIDE_DIRS[q][1]);
          if (todo.delete(k)) bays.push(k);
        }
      }
      left.push({ z, bays });
    }
  }
  while (left.length) {
    const wait: typeof left = [];
    let found = false;
    for (const piece of left) {
      const meets = (dz: number): Cut[] => {
        const n = new Map<Cut, number>();
        for (const k of piece.bays) {
          const [x, y] = parseBay(k);
          for (const at of dz ? [k] : SIDES.map((q) => bayKey(x + SIDE_DIRS[q][0], y + SIDE_DIRS[q][1]))) {
            const c = owner.get(`${piece.z + dz}|${at}`);
            if (c) n.set(c, (n.get(c) ?? 0) + 1);
          }
        }
        return [...n].sort(([, p], [, q]) => q - p).map(([c]) => c);
      };
      const near = [...meets(0), ...meets(-1), ...meets(1)];
      if (!near.length) {
        wait.push(piece);
        continue;
      }
      let c = near.find((q) => holds(q, piece.z, b.roof));
      if (!c) cuts.push((c = { up: datumFor(piece.z), bays: new Map() }));
      for (const k of piece.bays) give(piece.z, k, c);
      found = true;
    }
    if (!found) {
      // (Nothing of it touches what has a section: the piece nearest the ground starts one.)
      wait.sort((p, q) => Math.abs(p.z) - Math.abs(q.z));
      const piece = wait.shift()!;
      const c: Cut = cuts.find((q) => holds(q, piece.z, b.roof)) ?? { up: datumFor(piece.z), bays: new Map() };
      if (!cuts.includes(c)) cuts.push(c);
      for (const k of piece.bays) give(piece.z, k, c);
    }
    left = wait;
  }
  return cuts.filter((c) => c.bays.size);
}

/** A section cut in two: between two storeys, or (`across`) between two rows of bays. Null where neither can be. */
function halves(b: BuildingData, c: Cut, across: boolean): [Cut, Cut] | null {
  const zs = [...c.bays.keys()].sort((p, q) => p - q);
  if (!across && zs.length > 1) {
    const ground = c.up === 0 && zs[0]! < 0 && zs[zs.length - 1]! >= 0;
    const at = ground ? 0 : zs[Math.ceil(zs.length / 2)]!;
    const part = (of: number[]) => new Map(of.map((z) => [z, c.bays.get(z)!] as const));
    const [low, high] = [zs.filter((z) => z < at), zs.filter((z) => z >= at)];
    // (The half by the ground goes on as the section it was.)
    if (ground) return [{ ...c, bays: part(high) }, { up: 0, bays: part(low) }];
    return at > 0 ? [{ ...c, bays: part(low) }, { up: high[0]!, bays: part(high) }] : [{ ...c, bays: part(high) }, { up: low[low.length - 1]! + 1, bays: part(low) }];
  }
  const bays = zs.flatMap((z) => [...c.bays.get(z)!].map((k) => parseBay(k)));
  const stairs = b.storeys.flatMap((st) => (c.bays.has(st.z) ? (st.stairs ?? []).filter((s) => c.bays.get(st.z)!.has(s.bay)).map((s) => stairBays(s)) : []));
  const ways = ([0, 1] as const)
    .flatMap((axis) => {
      const at = bays.map((q) => q[axis]).sort((p, q) => p - q);
      const size = at[at.length - 1]! - at[0]! + 1;
      const mid = at[Math.floor(at.length / 2)]!;
      // (Along whole cells: every anchor stands on one.)
      return [...new Set(at)].filter((v) => v > at[0]! && v % 2 === 0 && stairs.every((s) => s.every((q) => q[axis] < v) || s.every((q) => q[axis] >= v))).map((v) => ({ axis, v, cost: Math.abs(v - mid) / size - size / 1000 }));
    })
    .sort((p, q) => p.cost - q.cost);
  const way = ways[0];
  if (!way) return across && zs.length > 1 ? halves(b, c, false) : null;
  const side = (want: boolean) => new Map([...c.bays].map(([z, set]) => [z, new Set([...set].filter((k) => parseBay(k)[way.axis] < way.v === want))] as const).filter(([, set]) => set.size));
  // (The half its anchor is in goes on as the section it was: the other is counted from a corner of its own.)
  const west = !c.was || [c.was.dx, c.was.dy][way.axis]! < way.v;
  return [{ ...c, bays: side(west) }, { up: c.up, bays: side(!west) }];
}

// ---------------------------------------------------------------- a section's own choices

const LOOSE = /^0:(support|thing):(.+)$/;
/** Which bay of the whole each address is at, for the parts a storey counts all along (its parapet, its rails): by where they are. */
function placesOf(def: SetPieceDefinition): (at: string) => { z: number; bays: string[] } | null {
  let by: Map<string, string> | null = null;
  return (at) => {
    const [, zs, what, side, where] = /^(-?\d+):([a-z]+):([hv]?)([^#]+)(#\d+)?$/.exec(at) ?? [];
    if (!what) return null;
    const z = Number(zs);
    if (where!.includes(',')) {
      const [x, y] = parseBay(where!);
      return { z, bays: side ? gridEdgeBays({ o: side as 'h' | 'v', x, y }).map(([p, q]) => bayKey(p, q)) : what === 'post' ? cornerBays(x, y) : [where!] };
    }
    if (!by) {
      by = new Map();
      const d = derivationOf(def)!;
      d.addresses.forEach((all, i) => {
        const q = d.parts[i] as Extract<SetPiecePart, { kind: 'block' }>;
        if (!all[0]!.split('#')[0]!.endsWith(':0') || !q.position) return;
        by!.set(all[0]!, bayKey(Math.floor(q.position[0] / BAY) + 1, Math.floor(q.position[2] / BAY) + 1));
      });
    }
    const k = by.get(at);
    return { z, bays: k ? [k] : [] };
  };
}
/** Whether a section has what is at an address, and that address in its own frame; null where another has it. */
function addressIn(c: Cut, first: boolean, all: ReadonlyMap<number, ReadonlySet<string>>, place: ReturnType<typeof placesOf>, at: string, dx: number, dy: number): string | null {
  const [, what, where] = LOOSE.exec(at) ?? [];
  if (what === 'thing') {
    const n = Number(where);
    return Math.floor(n / THINGS) === (c.was?.i ?? -1) || (first && !c.was) ? `0:thing:${n % THINGS}` : null;
  }
  if (what === 'support') {
    const [, i, n] = /^s?(\d+)(#\d+)?$/.exec(where!)!;
    return Number(i) === (c.was?.i ?? -1) ? `0:support:0${n ?? ''}` : null;
  }
  const spot = place(at);
  if (!spot) return null;
  const k = spot.bays.find((q) => all.get(spot.z)?.has(q));
  const its = k ? c.bays.get(spot.z)?.has(k) : first && !spot.bays.length;
  return its ? shiftAddress(at, -dx, -dy, -c.up) : null;
}

const isOpening = (v: BuildingEdge): boolean => v !== 'wall' && v !== 'open';
function choicesOf(b: BuildingData, c: Cut, first: boolean, all: ReadonlyMap<number, ReadonlySet<string>>, place: ReturnType<typeof placesOf>, dx: number, dy: number): BuildingData {
  const to = (k: string) => {
    const [x, y] = parseBay(k);
    return bayKey(x - dx, y - dy);
  };
  const storeys = b.storeys.filter((st) => c.bays.has(st.z)).map((st): BuildingStorey => {
    const set = c.bays.get(st.z)!;
    const whole = all.get(st.z)!;
    const own = new Set([...set].map(to));
    const edges: Record<string, BuildingEdge> = {};
    for (const k of set) {
      const [x, y] = parseBay(k);
      for (const side of SIDES) {
        const g = gridEdgeOf(x, y, side);
        const v = st.edges?.[canonicalEdgeKey(whole, g)!];
        const n = bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]);
        const seam = whole.has(n) && !set.has(n);
        const here = seam ? (v === undefined ? 'open' : v === 'wall' ? undefined : v) : v;
        if (here !== undefined) edges[canonicalEdgeKey(own, { ...g, x: g.x - dx, y: g.y - dy })!] = here;
      }
    }
    const list = (l: readonly string[] | undefined) => (l ?? []).filter((k) => set.has(k)).map(to);
    const inBays = <T extends { bay: string }>(l: readonly T[] | undefined): T[] => (l ?? []).filter((q) => set.has(q.bay)).map((q) => ({ ...q, bay: to(q.bay) }));
    const posts = Object.fromEntries(Object.entries(st.posts ?? {}).filter(([k]) => cornerBays(...parseBay(k)).some((q) => set.has(q))).map(([k, v]) => [to(k), v]));
    const [stairs, decks, holes, noFloor, ceiling, noCeiling, noSupports] = [inBays(st.stairs), inBays(st.decks), inBays(st.holes), list(st.noFloor), list(st.ceiling), list(st.noCeiling), list(st.noSupports)];
    // (In the whole's order: a storey laid out again is the same one.)
    return {
      z: st.z - c.up,
      bays: st.bays.filter((k) => set.has(k)).map(to),
      ...(Object.keys(edges).length ? { edges: sortRecord(edges) } : {}),
      ...(stairs.length ? { stairs } : {}),
      ...(noFloor.length ? { noFloor } : {}),
      ...(ceiling.length ? { ceiling } : {}),
      ...(noCeiling.length ? { noCeiling } : {}),
      ...(noSupports.length ? { noSupports } : {}),
      ...(decks.length ? { decks } : {}),
      ...(holes.length ? { holes } : {}),
      ...(Object.keys(posts).length ? { posts } : {}),
      ...(st.style ? { style: st.style } : {}),
    };
  });
  const { storeys: _s, paint, hide, things, plinth, rev, thumb, lastThing, ...rest } = b;
  void _s;
  const mine = (at: string) => addressIn(c, first, all, place, at, dx, dy);
  const painted = Object.entries(paint ?? {}).flatMap(([at, v]) => {
    const k = mine(at);
    return k ? [[k, v] as const] : [];
  });
  const hidden = (hide ?? []).flatMap((at) => mine(at) ?? []);
  const numbers = thingNumbers(things);
  const own = (things ?? []).flatMap((t, n) => (mine(`0:thing:${numbers[n]!}`) ? [{ ...t, position: [t.position[0] - dx * BAY, t.position[1] - c.up * STOREY, t.position[2] - dy * BAY] as [number, number, number], ref: numbers[n]! % THINGS }] : []));
  return {
    ...rest,
    ...(plinth && !c.up ? { plinth } : {}),
    ...(painted.length ? { paint: Object.fromEntries(painted.sort(([p], [q]) => (p < q ? -1 : 1))) } : {}),
    ...(hidden.length ? { hide: hidden.sort() } : {}),
    ...(own.length ? { things: own } : {}),
    ...(lastThing && first ? { lastThing } : {}),
    // (A saved structure's revision and picture are the building's: its first section has them.)
    ...(rev !== undefined && first ? { rev } : {}),
    ...(thumb && first ? { thumb } : {}),
    storeys,
  };
}

// ---------------------------------------------------------------- the sections written

/** Where a building that can't be parted is too much: the level, or the levels. */
const levelsOf = (c: Cut, p: SetPiecePlacement): string => {
  const zs = [...c.bays.keys()];
  const [lo, hi] = [Math.min(...zs) + p.z, Math.max(...zs) + p.z];
  return lo === hi ? levelName(lo) : `${levelName(lo)} to ${levelName(hi)}`;
};

function cut(doc: MapDocument, view: View, def: SetPieceDefinition & { building: BuildingData }, copies: readonly SetPiecePlacement[], before: ReadonlyMap<string, SetPieceDefinition>, stood: ReadonlyMap<string, SetPiecePlacement>, taken: Set<string>, played: Map<string, string>): { defs: SetPieceDefinition[]; placements: SetPiecePlacement[]; main: (id: string) => string } | { error: string } {
  const b = def.building;
  const refused = refusalOf(def);
  const main = copies.find((p) => stood.has(p.id) && view.wholes.get(stood.get(p.id)!.piece)) ?? copies.find((p) => stood.has(p.id)) ?? copies[0]!;
  const wholeAt = (id: string): Whole | undefined => view.wholes.get(stood.get(id)?.piece ?? '')?.find((w) => w.sections[0]!.p.id === id);
  const before1 = stood.get(main.id);
  const whole = wholeAt(main.id);
  const old = before1 && before.get(before1.piece);
  // A mirrored building isn't built on: it stays in one piece.
  if (!whole && refused && main.mirror) return { error: refused.refused };
  // (Another building's ground than it had, countFromHill: its storeys count from there.)
  const shift = before1 && old?.building && before1.z !== main.z && !sameStoreys(old.building, b, 0) && sameStoreys(old.building, b, before1.z - main.z) ? before1.z - main.z : 0;
  const was: (Section & { i: number })[] = whole
    ? whole.sections.map((s, i) => ({ ...s, b: s.def.building!, up: s.up + shift, i }))
    : old && isBuilding(old) ? [{ p: before1!, def: old, b: old.building, dx: 0, dy: 0, up: 0, i: 0 }] : [];
  if (!whole && shift) for (const s of was) s.b = { ...s.b, storeys: s.b.storeys.map((st) => ({ ...st, z: st.z + shift })) };
  const all = new Map(b.storeys.map((st) => [st.z, new Set(st.bays)] as const));
  const place = placesOf(def);
  // (A copy made unique is a building of its own: never one with the copy it was of, however near they stand.)
  const tag = whole && view.wholes.has(def.id) ? whole.tag : newId('').slice(1);
  /** Pieces that other placements name too: a section's edit here makes one of its own. */
  const ours = new Set(copies.flatMap((p) => wholeAt(p.id)?.sections.map((s) => s.p.id) ?? [p.id]));
  const shared = new Set((doc.setPieces ?? []).filter((p) => !ours.has(p.id)).map((p) => p.piece));
  const ids = new Set([...taken, ...(doc.setPieceDefs ?? []).map((d) => d.id)]);
  const freshId = (): string => {
    const base = def.id.replace(/^(local|setpiece)\./, '').replace(/_\d+$/, '').slice(0, 34) || 'building';
    for (let n = 1; ; n++) if (!ids.has(`local.${base}_${n}`)) return `local.${base}_${n}`;
  };
  const todo = shareOut(b, was);
  const out: { c: Cut; def: SetPieceDefinition; dx: number; dy: number }[] = [];
  const names = new Set<string>();
  for (let n = 0; todo.length; n++) {
    if (n > 4 * MAX_MAP_SET_PIECE_DEFS) return { error: `${refused?.refused ?? 'Too big for the map'}` };
    const c = todo.shift()!;
    const first = !out.length;
    const keep = c.was && !shared.has(c.was.def.id) ? c.was : undefined;
    const [dx, dy] = c.was ? [c.was.dx, c.was.dy] : corner(c);
    const its = choicesOf(b, c, c.was ? c.was.i === (was[0]?.i ?? 0) : first && !was.length, all, place, dx, dy);
    const family = sectionFamily(tag, c.up);
    if (c.was && whole && c.was.def.family === family && c.was.def.displayName === def.displayName && JSON.stringify(c.was.def.building) === JSON.stringify(its)) {
      names.add(c.was.def.id);
      out.push({ c, def: c.was.def, dx, dy });
      continue;
    }
    let id = keep && !names.has(keep.def.id) ? keep.def.id : '';
    if (!id.startsWith('local.')) id = first && !whole && def.id.startsWith('local.') && !names.has(def.id) ? def.id : freshId();
    const made: SetPieceDefinition = { ...def, ...buildingDefinition(id, def.displayName, its), packs: def.packs, ...(def.roles ? { roles: def.roles } : {}), family, category: def.category };
    const why = refusalOf(made);
    if (why) {
      const two = halves(b, c, SIDEWAYS.test(why.refused));
      if (!two) return { error: `${why.refused} (${levelsOf(c, main)})` };
      todo.unshift(...two);
      continue;
    }
    ids.add(id);
    names.add(id);
    out.push({ c, def: made, dx, dy });
  }
  // (Its first section stays first: the whole's frame, and the id it goes by.)
  out.sort((p, q) => (p.c.was?.i ?? Infinity) - (q.c.was?.i ?? Infinity));
  if (out.length > 1) asEdited.set(out[0]!.def, def);
  const mains = new Map<string, string>();
  const placements = copies.flatMap((p) => {
    const mineWas = wholeAt(p.id);
    const edited = stood.get(p.id) !== p;
    const own = out.map(({ c, def: d, dx, dy }, n): SetPiecePlacement => {
      const real = mineWas ? (c.was && mineWas.sections[c.was.i]?.p) : n === 0 ? doc.setPieces?.find((q) => q.id === p.id) : undefined;
      const at = moved({ ...p, piece: d.id, z: p.z + c.up, id: real?.id ?? (n === 0 && !mineWas ? p.id : newId('bld')) }, p.mirror ? 2 * (mirrorWidth(def) - mirrorWidth(d)) - dx : dx, dy);
      const { ground, seat, ...rest } = at;
      const next = holding({ ...rest, ...(seat && !c.up ? { seat } : {}), ...(ground && !c.up ? { ground } : {}) } as SetPiecePlacement, heldIn(p, c, n === 0, all, place, dx, dy));
      return real && canonical(real) === canonical(next) && d === c.was?.def ? real : next;
    });
    // (An edit that comes to what was there already is still found by its copy.)
    if (edited && mineWas && own.length === mineWas.sections.length && own.every((q, n) => q === mineWas.sections[n]!.p)) own[0] = { ...own[0]! };
    mains.set(p.id, own[0]!.id);
    own.forEach((q, n) => namesOf(p.id, q.id, out[n]!.def.building!, out[n]!.c.was?.i ?? 0, played));
    return own;
  });
  return { defs: out.map((o) => o.def), placements, main: (id) => mains.get(id) ?? id };
}
/** The limits a section is cut sideways for: between storeys it would have as many. */
const SIDEWAYS = /^Too (long|big|many (stairs|decks|floor holes))/;
const canonical = (v: unknown): string => JSON.stringify(v, (_, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1))) : x));
/** The cell a new section is anchored on: its south-west bays' (bays, always an even number of them). */
function corner(c: Cut): [number, number] {
  const bays = [...c.bays.values()].flatMap((set) => [...set].map(parseBay));
  return [2 * Math.floor(Math.min(...bays.map((q) => q[0])) / 2), 2 * Math.floor(Math.min(...bays.map((q) => q[1])) / 2)];
}
/** Whether two buildings have most of a storey in common on every storey of the first, its storeys counted `dz` up. */
function sameStoreys(a: BuildingData, b: BuildingData, dz: number): boolean {
  return a.storeys.every((st) => {
    const there = new Set(b.storeys.find((q) => q.z === st.z + dz)?.bays);
    return st.bays.filter((k) => there.has(k)).length * 2 > st.bays.length;
  });
}
/** What a copy holds of its own in one section. */
function heldIn(p: SetPiecePlacement, c: Cut, first: boolean, all: ReadonlyMap<number, ReadonlySet<string>>, place: ReturnType<typeof placesOf>, dx: number, dy: number) {
  const edges: Record<string, Record<string, OwnEdge>> = {};
  for (const [zs, own] of Object.entries(p.overrides?.edges ?? {})) {
    const z = Number(zs);
    const set = c.bays.get(z);
    if (!set) continue;
    const mine = new Set([...set].map((k) => bayKey(parseBay(k)[0] - dx, parseBay(k)[1] - dy)));
    for (const [k, v] of Object.entries(own)) {
      const e = parseEdgeKey(k);
      const here = { ...e, x: e.x - dx, y: e.y - dy };
      const key = canonicalEdgeKey(mine, here);
      if (key) (edges[z - c.up] ??= {})[key] = ownAs(v, !isOutline(mine, here));
    }
  }
  const its = (k: string) => addressIn(c, first, all, place, k, dx, dy);
  return {
    edges,
    paint: Object.fromEntries(Object.entries(p.overrides?.paint ?? {}).flatMap(([k, v]) => { const at = isAddress(k) ? its(k) : null; return at ? [[at, v] as const] : []; })),
    hide: (p.overrides?.hide ?? []).flatMap((k) => (isAddress(k) ? (its(k) ?? []) : [])),
  };
}
