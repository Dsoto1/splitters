/**
 * Where things stand once they are moved, turned or copied: by the drag, the arrow keys, a place typed in, the ring and R,
 * Duplicate, Repeat. On a map with ground what stood on the ground stands on it at the new place, and what stands on,
 * hangs on or lights something that goes along goes up or down with it. Raised or lowered, a thing takes the height it is
 * given.
 */
import { asOne, buildingId } from './parting.ts';
import { getProp } from '../content/props.ts';
import type { TileCatalog } from '../map/catalog.ts';
import { coreCatalog } from '../map/catalog.ts';
import { envHalfSize, worldBoxBounds, type WorldBox } from '../map/geometry.ts';
import type { MapDocument, MapEntity, PropEntity, SetPiecePlacement } from '../map/schema.ts';
import { builtInSetPieces } from '../map/setPieceLibrary.ts';
import { expandSetPieces, piecesFor, type SetPieceLibrary } from '../map/setPieces.ts';
import { BoxesByPlace, FLOAT_TOLERANCE, bedsOn, carriedOn, restsAcross, supportBoxes, supportUnder, underfoot, type Beds } from '../map/settle.ts';
import { reseated, structureDatum } from '../map/structureGround.ts';
import { applyCommand, type EditCommand } from './commands.ts';
import type { MapItems } from './copyItems.ts';
import { selectionIds } from './groups.ts';
import type { Selection } from './operations.ts';

/** What could carry the things of a selection as it moves (settle.ts supportBoxes), by place: what stays, and what goes along. */
export interface Carriers {
  still: BoxesByPlace;
  along: BoxesByPlace;
  /** The props that go along, as large as they are drawn (a lamp's arm, what isn't solid). */
  drawn: BoxesByPlace;
  /** Where they bed (settle.ts bedsOn); `landing`: where once the selection has moved, when that is other ground (a building's pad goes with it). */
  beds: Beds;
  landing?: Beds;
  /** Which set piece a part (by its id) is of. */
  pieceOf?: (part: string) => string | undefined;
  /** How much higher each set piece that goes along stands at its new place (one that snaps to the ground; the others keep their height). */
  risen?: ReadonlyMap<string, number>;
  /** What each thing higher up belongs to, worked out once: the id of what it stands or hangs on (a part of something built, or a thing on the ground); null: nothing that goes along. */
  belongs: Map<string, string | null>;
}

type Bounds = { readonly min: readonly number[]; readonly max: readonly number[] };

/** The box a prop is drawn in, turned with it. */
export function drawnBox(e: PropEntity): WorldBox {
  const half = envHalfSize(e) ?? (getProp(e.model)?.size.map((v) => (v * e.scale) / 2) as [number, number, number] | undefined) ?? [0, 0, 0];
  const [x, y, z] = e.position;
  return { min: [x - half[0], y, z - half[2]], max: [x + half[0], y + half[1] * 2, z + half[2]], kind: 'prop', sourceId: e.id, ...(e.yaw ? { yaw: e.yaw } : {}) };
}

/** The carriers of a map (its set pieces expanded); `moves`: whether a box (by its source) goes along. */
export function carriersOf(view: MapDocument, moves: (sourceId: string) => boolean, catalog: TileCatalog = coreCatalog): Carriers {
  const still: WorldBox[] = [];
  const along: WorldBox[] = [];
  for (const b of supportBoxes(view)) (moves(b.sourceId) ? along : still).push(b);
  const drawn = view.entities.filter((e): e is PropEntity => e.kind === 'prop' && moves(e.id)).map(drawnBox);
  return { still: new BoxesByPlace(still), along: new BoxesByPlace(along), drawn: new BoxesByPlace(drawn), beds: bedsOn(view, catalog), belongs: new Map() };
}

/**
 * What could carry the things of a selection as it moves: the map's ground, floors, blocks and things, its set pieces'
 * among them; what is selected goes along. `layout`: the command that takes its tiles and set pieces there, or adds their
 * copies; the ground there is then the one with their pads in it.
 */
export function moveCarriers(doc: MapDocument, sel: Selection, catalog: TileCatalog = coreCatalog, library: SetPieceLibrary = builtInSetPieces(), layout?: EditCommand): Carriers {
  const { map, partOf } = expandSetPieces(doc, library, catalog);
  const moving = new Set(selectionIds(sel));
  const carriers: Carriers = { ...carriersOf(map, (id) => moving.has(partOf.get(id) ?? id), catalog), pieceOf: (part) => partOf.get(part) };
  if (!layout || !sel.setPieces?.length) return carriers;
  const after = applyCommand(doc, layout);
  return { ...carriers, landing: bedsOn(expandSetPieces(after, library, catalog).map, catalog), risen: risenPieces(doc.setPieces ?? [], after.setPieces ?? []) };
}

/** How much higher set pieces stand than they did, those that do (`now`: under the same ids, in any order). */
export function risenPieces(was: readonly SetPiecePlacement[], now: readonly SetPiecePlacement[]): ReadonlyMap<string, number> {
  const at = new Map(now.map((p) => [p.id, structureDatum(p)]));
  return new Map(was.flatMap((p): [string, number][] => (at.has(p.id) && at.get(p.id) !== structureDatum(p) ? [[p.id, at.get(p.id)! - structureDatum(p)]] : [])));
}

/** Set pieces at new places: those that snap to the ground at the height they stand at there. */
export function seatedThere(doc: MapDocument, pieces: readonly SetPiecePlacement[], library: SetPieceLibrary): SetPiecePlacement[] {
  if (!doc.terrain || !pieces.some((p) => p.seat?.mode === 'snap')) return [...pieces];
  // (A building in sections goes up or down as one, by the ground under all of it.)
  const map = { ...doc, setPieces: [...pieces] };
  const one = asOne(map, library);
  const defs = piecesFor(one, library);
  const there = new Map(one.setPieces!.map((p) => [p.id, [p, reseated(doc.terrain, p, defs.get(p.piece))] as const]));
  return pieces.map((p) => {
    const [was, now] = there.get(buildingId(map, p.id, library)) ?? [p, p];
    if (now === was) return p;
    if (was === p) return now;
    const { lift: _l, ...rest } = p;
    void _l;
    return { ...rest, z: p.z + now.z - was.z, ...(now.lift ? { lift: now.lift } : {}) };
  });
}

/**
 * What stands where it was put down, by the point it stands at (props by their footprint). The rest is built to a height of
 * its own: blocks, liquids, movers, and the doors, buttons, ladders and portals fitted to them.
 */
const STANDS: ReadonlySet<MapEntity['kind']> = new Set(['prop', 'spawn', 'pickup', 'destructible', 'trap', 'mount', 'pad', 'flag', 'hostage', 'figure', 'target', 'prize', 'rescue', 'bombsite', 'hill', 'objective', 'sector', 'encounter', 'zone']);

/** What touches a thing carries it, this close (metres); a lamp lights from this far off what it is fixed to. */
const TOUCHES = 0.15;
const LIGHTS_FROM = 1;
/** What hovers in a room belongs to the floor under it, from at most a storey up. */
const STOREY = 4;

/** The gap between two boxes, metres (0: they touch or meet). */
const gap = (a: Bounds, b: Bounds): number => Math.hypot(...[0, 1, 2].map((k) => Math.max(a.min[k]! - b.max[k]!, b.min[k]! - a.max[k]!, 0)));

/** As settle.ts reads a prop's place, for anything: what isn't a prop stands on its one point. */
const standing = (e: MapEntity): Pick<PropEntity, 'id' | 'model' | 'position' | 'yaw' | 'scale'> => (e.kind === 'prop' ? e : { id: e.id, model: '', position: e.position, yaw: 0, scale: 1 });

/**
 * How a thing stands before it goes. On the ground, or on what lies near it: how high that is (`base`: for a prop where
 * settle.ts would bed it, for anything else the floor or ground under its point), and what stays that it stands on
 * (`under`). On or at something that goes along: its id (`by`, a part's for what is built). Null: in the air, or up on what
 * stays; it keeps its height.
 */
type Footing = { base: number; under: readonly WorldBox[] } | { by: string } | null;

function footingOf(e: MapEntity, around: Carriers, thing: (id: string) => MapEntity | undefined): Footing {
  const near = STANDS.has(e.kind) ? (e.kind === 'prop' ? propFooting(e, around) : pointFooting(e, around)) : null;
  if (near || !(STANDS.has(e.kind) || e.kind === 'light')) return near;
  const by = belongsTo(e, around, thing);
  return by === null ? null : { by };
}

function propFooting(e: PropEntity, around: Carriers): Footing {
  const [x, y, z] = e.position;
  const bed = around.beds(e);
  if (bed === null) return null;
  // (Sunk deeper than settling does, and still to be seen, not in a cellar: a rock bedded deep.)
  const sunk = y < bed && drawnBox(e).max[1] > bed && !underfoot(around.still.at(x, z), e, -Infinity).length;
  if (Math.abs(y - bed) > FLOAT_TOLERANCE && !sunk) return null;
  const under = underfoot(around.still.at(x, z), e, bed);
  const mate = underfoot(around.along.at(x, z), e, bed)[0];
  if (mate && (!under[0] || Math.abs(mate.max[1] - y) <= Math.abs(under[0].max[1] - y))) return { by: mate.sourceId };
  return { base: bed, under };
}

/** A pickup may hover this high over what it stands on (metres; our own maps' most do so by 30 cm or less). */
const HOVERS = 0.5;
/** The ground is this much over where settle.ts beds a prop on it (metres). */
const OVER_ITS_BED = 0.03;

function pointFooting(e: MapEntity, around: Carriers): Footing {
  const [x, y, z] = e.position;
  const bed = around.beds(standing(e));
  if (bed === null) return null;
  const ground = bed + OVER_ITS_BED;
  const [still, along] = [boxUnder(around.still, x, z, y, e.id), boxUnder(around.along, x, z, y, e.id)];
  const top = (b: WorldBox | null) => (b && b.max[1] >= y - HOVERS ? b.max[1] : -Infinity);
  if (along && top(along) >= top(still) && top(along) > -Infinity) return { by: along.sourceId };
  if (still && top(still) > -Infinity) return top(still) - ground <= FLOAT_TOLERANCE ? { base: top(still), under: [still] } : null;
  return y >= ground - FLOAT_TOLERANCE && y <= ground + HOVERS ? { base: ground, under: [] } : null;
}

/** The highest box under a point (`y`: how high the point is), of those `may` lets carry it. */
function boxUnder(boxes: BoxesByPlace, x: number, z: number, y: number, skip: string, may: (b: WorldBox) => boolean = () => true): WorldBox | null {
  let found: WorldBox | null = null;
  // (supportUnder asks `may` of each box over the last one let, so the last one let is the highest.)
  supportUnder(boxes.at(x, z), x, z, y, skip, (b) => may(b) && ((found = b), true));
  return found;
}

/** What a point stands on at a new place: the floor there at one of these heights (the first that has one, and isn't deep in the ground), else the ground. */
function baseThere(boxes: BoxesByPlace, id: string, x: number, z: number, heights: readonly number[], bed: number, may: (b: WorldBox) => boolean): number {
  const ground = bed + OVER_ITS_BED;
  for (const y of heights) {
    const top = boxUnder(boxes, x, z, y, id, may)?.max[1] ?? -Infinity;
    if (top >= y - HOVERS && top >= ground - HOVERS) return top;
  }
  return ground;
}

/** The height a prop on the ground stands at where it beds at `lands`: as deep as settling beds it, or as deep as it was sunk on purpose. */
const beddedAt = (y: number, bed: number, lands: number): number => (Math.abs(y - bed) <= FLOAT_TOLERANCE ? lands : y + lands - bed);

/** A thing at a height of its own. */
const at = (e: MapEntity, height: number): MapEntity => ({ ...e, position: [e.position[0], Math.round(height * 1000) / 1000, e.position[2]] });

/**
 * Things at their new places (`now`, each as `was`, with x, z and facing new), at the heights they stand at there:
 * - near the ground a prop is bedded again, uphill or down, or stands on the floor or block it meets there; on a floor,
 *   block or other thing it keeps its height over that; on one that goes along it stays put. A rock sunk deeper stays as
 *   deep. A pickup, a player start and the like keep the height they have over the ground or the floor under them;
 * - higher up, what stands on something that goes along, is fastened to it or lights it goes up or down with that.
 * `carriers` is asked only where the map has ground and something could be on it.
 */
export function putDown(doc: MapDocument, was: readonly MapEntity[], now: readonly MapEntity[], carriers: () => Carriers): MapEntity[] {
  if (!doc.terrain || !was.some((e) => STANDS.has(e.kind) || e.kind === 'light')) return [...now];
  const around = carriers();
  const index = new Map(was.map((e, i) => [e.id, i]));
  const thing = (id: string): MapEntity | undefined => was[index.get(id) ?? -1];
  const rises = new Map<string, number>();
  const riseOf = (i: number): number => {
    const [e, to] = [was[i]!, now[i]!];
    const known = rises.get(e.id);
    if (known !== undefined) return known;
    rises.set(e.id, 0);
    const f = footingOf(e, around, thing);
    const rise = !f ? 0 : 'by' in f ? riseOn(f.by) : riseOnGround(e, to, f.base, f.under);
    rises.set(e.id, rise);
    return rise;
  };
  /** How much higher what a thing stands or hangs on is at the new place. */
  const riseOn = (source: string): number => (index.has(source) ? riseOf(index.get(source)!) : (around.risen?.get(around.pieceOf?.(source) ?? '') ?? 0));
  const riseOnGround = (e: MapEntity, to: MapEntity, base: number, under: readonly WorldBox[]): number => {
    const [x, y, z] = e.position;
    const [tx, , tz] = to.position;
    if (tx === x && tz === z) return 0;
    const there = (height: number) => ({ ...standing(to), position: [tx, height, tz] as [number, number, number] });
    const lands = (around.landing ?? around.beds)(there(y));
    if (lands === null) return 0;
    // At its height there, or just over the ground (a floor up the slope). It climbs onto no low prop in its way (a
    // plant dragged past a rock) unless it stands on one, and onto nothing it stands in already (a thin painted slab).
    const on = under[0];
    const lifts = (b: WorldBox) => b === on || ((on?.kind === 'prop' || (b.kind !== 'prop' && b.kind !== 'trim')) && !(on && b.max[1] > on.max[1] && under.includes(b)));
    if (e.kind !== 'prop') return baseThere(around.still, e.id, tx, tz, [y, lands + FLOAT_TOLERANCE], lands, lifts) - base;
    const boxes = around.still.at(tx, tz);
    const top = carriedOn(boxes, there(y), lands, lifts) ?? carriedOn(boxes, there(lands + FLOAT_TOLERANCE), lands, lifts);
    return top !== null ? top - (on ? on.max[1] : y) : beddedAt(y, base, lands) - y;
  };
  return now.map((to, i) => {
    const rise = riseOf(i);
    return rise ? at(to, to.position[1] + rise) : to;
  });
}

/**
 * What a thing higher up belongs to among what goes along: what it stands on, what it lies across, the nearest it touches
 * (of two as near something built, not the bush beside it) or, in a room, the floor it hovers over. Through others that
 * hang there too (a lantern on a sign on a hut), down to something built or on the ground.
 */
function belongsTo(e: MapEntity, around: Carriers, thing: (id: string) => MapEntity | undefined): string | null {
  const known = around.belongs.get(e.id);
  if (known !== undefined) return known;
  const seen = new Set<string>();
  const follow = (from: MapEntity): string | null => {
    seen.add(from.id);
    for (const id of holders(from, around)) {
      const on = thing(id);
      if (!on || !(STANDS.has(on.kind) || on.kind === 'light') || (on.kind === 'prop' ? propFooting(on, around) : on.kind === 'light' ? null : pointFooting(on, around))) return id;
      const end = seen.has(id) ? null : follow(on);
      if (end !== null) return end;
    }
    return null;
  };
  const found = follow(e);
  around.belongs.set(e.id, found);
  return found;
}

/** What could hold a thing higher up, the likeliest first (their ids); none where it stands on something that stays. */
function holders(e: MapEntity, around: Carriers): string[] {
  const [x, y, z] = e.position;
  if (e.kind !== 'light' && underfoot(around.still.at(x, z), e, -Infinity).length) return [];
  const out = underfoot(around.along.at(x, z), e, -Infinity).map((b) => b.sourceId);
  if (e.kind === 'prop') out.push(...(restsAcross(around.along, e, -Infinity) ?? []).map((b) => b.sourceId));
  const mine = e.kind === 'prop' ? worldBoxBounds(drawnBox(e)) : { min: e.position, max: e.position };
  const reach = e.kind === 'light' ? LIGHTS_FROM : TOUCHES;
  const round = Math.max(mine.max[0]! - mine.min[0]!, mine.max[2]! - mine.min[2]!) / 2 + reach;
  // (A prop by how it is drawn, a lamp's arm and what isn't solid too; what is built by its boxes.)
  const built = around.along.round(x, z, round).filter((b) => b.kind !== 'prop');
  const near = [...built, ...around.drawn.round(x, z, round)].filter((b) => b.sourceId !== e.id).map((b) => ({ id: b.sourceId, far: gap(worldBoxBounds(b), mine) }));
  out.push(...near.filter((b) => b.far <= reach).sort((a, b) => a.far - b.far).map((b) => b.id));
  const floor = boxUnder(around.along, x, z, y, e.id, (b) => b.kind !== 'prop');
  if (floor && floor.max[1] >= y - STOREY) out.push(floor.sourceId);
  return [...new Set(out)].filter((id) => id !== e.id);
}

/**
 * Copies put down where they are to stand (putDown): each set is what the originals (`items`, of the selection) are over
 * there, by the ids they have, and the copies made of that (freshCopies), whose heights this sets.
 */
export function putCopiesDown(doc: MapDocument, sel: Selection, items: MapItems, sets: readonly { there: MapItems; copies: MapItems }[], catalog: TileCatalog, library: SetPieceLibrary): void {
  let all: Carriers | null = null;
  const around = (): Carriers => (all ??= moveCarriers(doc, sel, catalog, library, { kind: 'addSetPieces', setPieces: sets.flatMap((s) => s.copies.setPieces) }));
  for (const { there, copies } of sets) {
    const stood = putDown(doc, items.entities, there.entities, () => ({ ...around(), risen: risenPieces(items.setPieces, there.setPieces) }));
    stood.forEach((e, i) => (copies.entities[i]!.position = e.position));
  }
}

/**
 * How things stand, for copies put down later, perhaps on another map (clipboard.ts): on ground so high, or on or at the
 * tile, set piece or thing of that id. One that keeps its height isn't listed.
 */
export type Stood = Readonly<Record<string, number | string>>;

export function stoodOf(doc: MapDocument, sel: Selection, things: readonly MapEntity[], catalog: TileCatalog, library: SetPieceLibrary): Stood | undefined {
  if (!doc.terrain || !things.some((e) => STANDS.has(e.kind) || e.kind === 'light')) return undefined;
  const around = moveCarriers(doc, sel, catalog, library);
  const by = new Map(things.map((e) => [e.id, e]));
  const out: Record<string, number | string> = {};
  for (const e of things) {
    const f = footingOf(e, around, (id) => by.get(id));
    if (f) out[e.id] = 'by' in f ? (around.pieceOf?.(f.by) ?? f.by) : f.base;
  }
  return Object.keys(out).length ? out : undefined;
}

/** What is built on a map that something can be put down on, by place: once per map (a group's ghost asks at every move of the pointer). */
function floorsOf(view: MapDocument): BoxesByPlace {
  let known = floorsKept.get(view);
  if (!known) floorsKept.set(view, (known = new BoxesByPlace(supportBoxes(view).filter((b) => b.kind !== 'prop' && b.kind !== 'trim'))));
  return known;
}
const floorsKept = new WeakMap<MapDocument, BoxesByPlace>();

/**
 * Things copied with that note at their new places (`now`; `was`: as copied, by the same ids), at the heights they stand
 * at there: what stood on the ground on this map's, or on the floor it lands on (at its height, or on the level being
 * edited, `floor` metres up); what stood on another with it. `risen`: how much higher the set pieces copied with them came
 * to stand. `view`: the map with those in it, expanded.
 */
export function putPastedDown(view: MapDocument, was: readonly MapEntity[], now: readonly MapEntity[], stood: Stood, floor: number, risen: ReadonlyMap<string, number>, catalog: TileCatalog): MapEntity[] {
  if (!view.terrain) return [...now];
  const beds = bedsOn(view, catalog);
  const boxes = floorsOf(view);
  const index = new Map(was.map((e, i) => [e.id, i]));
  const rises = new Map<string, number>();
  const riseOf = (i: number): number => {
    const [e, to] = [was[i]!, now[i]!];
    const known = rises.get(e.id);
    if (known !== undefined) return known;
    rises.set(e.id, 0);
    const on = stood[e.id];
    let rise = 0;
    if (typeof on === 'string') rise = index.has(on) ? riseOf(index.get(on)!) : (risen.get(on) ?? 0);
    else if (on !== undefined) {
      const [x, y, z] = to.position;
      const there = (height: number) => ({ ...standing(to), position: [x, height, z] as [number, number, number] });
      const lands = beds(there(y));
      const heights = lands === null ? [] : [y, floor, lands + FLOAT_TOLERANCE];
      if (lands !== null && e.kind !== 'prop') rise = baseThere(boxes, e.id, x, z, heights, lands, () => true) + e.position[1] - on - y;
      else if (lands !== null) rise = (heights.map((height) => carriedOn(boxes.at(x, z), there(height), lands)).find((top) => top !== null) ?? beddedAt(e.position[1], on, lands)) - y;
    }
    rises.set(e.id, rise);
    return rise;
  };
  return now.map((to, i) => {
    const rise = riseOf(i);
    return rise ? at(to, to.position[1] + rise) : to;
  });
}

/**
 * Move things by a free world offset (a drag of things alone snaps finer than a grid cell); sideways they are put down at
 * their new places (putDown). `carriers`: what is round them (moveCarriers, with the set pieces' floors and pads; alone:
 * the document's own).
 */
export function moveEntitiesCommand(doc: MapDocument, ids: readonly string[], dx: number, dy: number, dz: number, carriers?: () => Carriers): EditCommand {
  const set = new Set(ids);
  const before = doc.entities.filter((e) => set.has(e.id));
  const r = (v: number) => Math.round(v * 1000) / 1000;
  const moved = before.map((e): MapEntity => ({ ...e, position: [r(e.position[0] + dx), r(e.position[1] + dy), r(e.position[2] + dz)] }));
  return { kind: 'updateEntities', before, after: dy ? moved : putDown(doc, before, moved, carriers ?? (() => carriersOf(doc, (id) => set.has(id)))) };
}
