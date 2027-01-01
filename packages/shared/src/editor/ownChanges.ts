/**
 * What one copy of a structure holds of its own (map format v80; docs/MAPMAKER_BLOCKS.md 1.3, "Only this copy"): its walls
 * and openings by storey and bay side, its paint and the parts it leaves out by address (`overrides.edges`, `paint`,
 * `hide`). Here they are worked into the structure's choices, so that all that is made of a building (its parts, its
 * trim, the wall it shares with a neighbour, a doorway's sill) is made of the building as this copy has it. Plain data;
 * map/ loads this, so it asks for nothing of the Build tool's.
 *
 * A change that has no place any more (its wall is gone, its bay, its storey) stays with the copy and does nothing; it
 * comes back with the wall.
 */
import type { BuildingData, BuildingEdge, BuildingStorey, OwnEdge, SetPieceDefinition, SetPiecePlacement, SurfaceStyle } from '../map/schema.ts';
import { canonicalEdgeKey, definitionWith, edgeChoice, edgeDoorOf, edgeStyleOf, isOutline, isPlainDoor, nextAlong, openingRefusal, parseEdgeKey, prevAlong, shiftAddress, sortRecord, type GridEdge } from './building.ts';

type Overrides = NonNullable<SetPiecePlacement['overrides']>;
/** A copy's own walls and openings: storey (the building's) → bay side → what stands there. */
export type OwnEdges = NonNullable<Overrides['edges']>;
type Holder = Pick<SetPiecePlacement, 'overrides'>;

/** Whether a key of a copy's paint (or an entry of what it leaves out) is a part's address, not its number. */
export const isAddress = (at: string | number): at is string => typeof at === 'string' && at.includes(':');

/** Whether a copy holds anything of its own that its parts are made from. */
export const holdsOwn = (p: Holder): boolean => {
  const o = p.overrides;
  return !!o && (!!o.edges || !!o.hide?.some(isAddress) || (!!o.paint && Object.keys(o.paint).some(isAddress)));
};

/**
 * A storey's choices with one more: `v` on edge `e`, stored as the Build tool stores it. What an edge is by itself (a wall
 * on the outline, nothing between two bays) isn't written, and the other half of an opening on a bay corner is its wall.
 */
export function putEdge(edges: Record<string, BuildingEdge>, bays: ReadonlySet<string>, e: GridEdge, v: BuildingEdge): void {
  const plain = (at: GridEdge) => {
    const k = canonicalEdgeKey(bays, at);
    if (k && isOutline(bays, at)) delete edges[k];
    else if (k) edges[k] = 'wall';
  };
  const key = canonicalEdgeKey(bays, e);
  if (!key) return;
  const { style, corner } = edgeStyleOf(v);
  if (style === 'wall') return plain(e);
  if (style === 'open' && !isOutline(bays, e)) delete edges[key];
  else edges[key] = v;
  if (corner) plain(nextAlong(e));
}

/** The edge one of a copy's own changes is on, in the storey as it is now; null where there is no such wall any more. */
function ownEdgeOn(st: BuildingStorey | undefined, bays: ReadonlySet<string>, key: string, v: OwnEdge): GridEdge | null {
  const e = parseEdgeKey(key);
  const inner = typeof v === 'object' && !!v.inner;
  if (!st || !canonicalEdgeKey(bays, e) || isOutline(bays, e) === inner) return null;
  const { style, corner } = edgeStyleOf(v as BuildingEdge);
  return style === 'wall' || style === 'open' || !openingRefusal(st, e, style, corner, true, bays) ? e : null;
}

/** Whether a choice is an opening on the bay corner at its side's end, which takes the next side along as well. */
const reaches = (v: BuildingEdge): boolean => {
  const { style, corner } = edgeStyleOf(v);
  return corner && style !== 'wall' && style !== 'open';
};
const plainChoice = (v: OwnEdge): BuildingEdge => (typeof v === 'object' ? edgeChoice(v.style, v.anchor === 'corner') : v);

function storeyWith(st: BuildingStorey, own: Readonly<Record<string, OwnEdge>>): BuildingStorey {
  const bays = new Set(st.bays);
  const edges: Record<string, BuildingEdge> = { ...(st.edges ?? {}) };
  const held = Object.entries(own).flatMap(([k, v]) => {
    const e = ownEdgeOn(st, bays, k, v);
    return e ? [{ e, key: canonicalEdgeKey(bays, e)!, v: plainChoice(v) }] : [];
  });
  if (!held.length) return st;
  const mine = new Set(held.map((h) => h.key));
  for (const { e, v } of held) {
    // (An opening on the bay corner before it, which the structure has now, would reach over this edge: the copy keeps its own.)
    const before = prevAlong(e);
    const k = canonicalEdgeKey(bays, before);
    const there = k && !mine.has(k) ? edges[k] : undefined;
    if (there !== undefined && reaches(there)) putEdge(edges, bays, before, 'wall');
    putEdge(edges, bays, e, v);
  }
  return { ...st, edges: sortRecord(edges) };
}

const worked = new WeakMap<BuildingData, WeakMap<Overrides, BuildingData>>();

/** A structure's choices as this copy has them: with its own walls, openings, paint and left-out parts. The same object where it holds none. */
export function ownBuilding(b: BuildingData, p: Holder): BuildingData {
  if (!holdsOwn(p)) return b;
  const o = p.overrides!;
  let byCopy = worked.get(b);
  if (!byCopy) worked.set(b, (byCopy = new WeakMap()));
  let hit = byCopy.get(o);
  if (!hit) {
    const paint = Object.entries(o.paint ?? {}).filter((x): x is [string, SurfaceStyle] => isAddress(x[0]) && 'material' in x[1]);
    const hide = (o.hide ?? []).filter(isAddress);
    const storeys = b.storeys.map((st) => (o.edges?.[st.z] ? storeyWith(st, o.edges[st.z]!) : st));
    const walls = storeys.some((st, i) => st !== b.storeys[i]);
    hit = !walls && !paint.length && !hide.length ? b : {
      ...b,
      ...(walls ? { storeys } : {}),
      ...(paint.length ? { paint: sortRecord({ ...(b.paint ?? {}), ...Object.fromEntries(paint) }) } : {}),
      ...(hide.length ? { hide: [...new Set([...(b.hide ?? []), ...hide])].sort() } : {}),
    };
    byCopy.set(o, hit);
  }
  return hit;
}

/** Which of a copy's own walls and openings do nothing now: their wall is gone, or their bay, or their storey. */
export function ownEdgesLost(b: BuildingData, p: Holder): { z: number; key: string }[] {
  return Object.entries(p.overrides?.edges ?? {}).flatMap(([z, own]) => {
    const st = b.storeys.find((s) => s.z === Number(z));
    const bays = new Set(st?.bays);
    return Object.entries(own).flatMap(([key, v]) => (ownEdgeOn(st, bays, key, v) ? [] : [{ z: Number(z), key }]));
  });
}

/** What a storey has on an edge, written out also where it is what the edge is by itself. */
const said = (st: BuildingStorey, bays: ReadonlySet<string>, key: string): BuildingEdge => st.edges?.[key] ?? (isOutline(bays, parseEdgeKey(key)) ? 'wall' : 'open');

/**
 * What `own` has on its edges that the structure hasn't, as a copy holds it; both have the same bays. `door`: a doorway,
 * or a door's settings, that the structure hasn't there: a copy can't hold one. (A doorway put back where the structure
 * has the same one is the structure's, its door with it.)
 */
export function edgesApart(shared: BuildingData, own: BuildingData): { edges: OwnEdges; door: boolean } {
  const edges: OwnEdges = {};
  let door = false;
  for (const st of own.storeys) {
    const was = shared.storeys.find((s) => s.z === st.z);
    if (!was || was.edges === st.edges) continue;
    const bays = new Set(st.bays);
    const out: Record<string, OwnEdge> = {};
    for (const key of new Set([...Object.keys(was.edges ?? {}), ...Object.keys(st.edges ?? {})])) {
      const [now, there] = [said(st, bays, key), said(was, bays, key)];
      const [a, c] = [edgeStyleOf(now), edgeStyleOf(there)];
      const [leaf, theirs] = [edgeDoorOf(now), edgeDoorOf(there)];
      if (a.style === c.style && a.corner === c.corner && (!leaf || isPlainDoor(leaf) || JSON.stringify(leaf) === JSON.stringify(theirs))) continue;
      if (a.style === 'door' || a.style === 'door_arched' || a.style === 'door_gothic' || a.style === 'door_round' || leaf) door = true;
      const inner = !isOutline(bays, parseEdgeKey(key));
      out[key] = inner || a.corner ? { style: a.style, ...(a.corner ? { anchor: 'corner' as const } : {}), ...(inner ? { inner: true as const } : {}) } : a.style;
    }
    if (Object.keys(out).length) edges[st.z] = sortRecord(out);
  }
  return { edges, door };
}

const made = new WeakMap<SetPieceDefinition, WeakMap<Overrides, Map<string, SetPieceDefinition>>>();

/**
 * A set piece as this copy has it by itself, without the walls in `left` (a neighbour's: buildingJoins.ts): made once from
 * the structure's choices and the copy's own. The piece itself, the same object, where it has neither.
 */
export function pieceWith<D extends SetPieceDefinition>(def: D, p: Holder, left?: ReadonlyMap<number, ReadonlySet<string>>): D {
  const own = def.building && ownBuilding(def.building, p);
  if (!own || (own === def.building && !left?.size)) return def;
  const o = own === def.building ? NOTHING : p.overrides!;
  let byCopy = made.get(def);
  if (!byCopy) made.set(def, (byCopy = new WeakMap()));
  let byLeft = byCopy.get(o);
  if (!byLeft) byCopy.set(o, (byLeft = new Map()));
  const key = [...(left ?? [])]
    .sort(([a], [b]) => a - b)
    .map(([z, s]) => `${z}:${[...s].sort().join(';')}`)
    .join('|');
  let hit = byLeft.get(key);
  if (!hit) byLeft.set(key, (hit = definitionWith(def, own, left)));
  return hit as D;
}
const NOTHING: Overrides = {};

// ---------------------------------------------------------------- what an edit leaves a copy

/** What a copy holds of its own, each kind in one form (none: empty). */
interface Held {
  edges: OwnEdges;
  paint: NonNullable<Overrides['paint']>;
  hide: (number | string)[];
}
const heldBy = (p: Holder): Held => ({ edges: p.overrides?.edges ?? {}, paint: p.overrides?.paint ?? {}, hide: p.overrides?.hide ?? [] });

/** Part numbers first, in order, then addresses. */
const byPart = (a: string | number, b: string | number): number => (isAddress(a) ? (isAddress(b) ? (a < b ? -1 : a > b ? 1 : 0) : 1) : isAddress(b) ? -1 : Number(a) - Number(b));

/** A copy that holds this of its own (a kind left out: as it is), with no empty lists; the same object where nothing changes. */
export function holding<P extends SetPiecePlacement>(p: P, held: Partial<Held>): P {
  const { edges, paint, hide } = { ...heldBy(p), ...held };
  const { edges: _e, paint: _p, hide: _h, ...rest } = p.overrides ?? {};
  void _e;
  void _p;
  void _h;
  const storeys = Object.entries(edges).filter(([, own]) => Object.keys(own).length);
  const parts = Object.entries(paint).sort(([a], [b]) => byPart(a, b));
  const overrides: Overrides = {
    ...rest,
    ...(hide.length ? { hide: [...new Set(hide)].sort(byPart) } : {}),
    ...(parts.length ? { paint: Object.fromEntries(parts) } : {}),
    ...(storeys.length ? { edges: Object.fromEntries(storeys.sort(([a], [b]) => Number(a) - Number(b)).map(([z, own]) => [z, sortRecord(own)])) } : {}),
  };
  if (JSON.stringify(overrides) === JSON.stringify(p.overrides ?? {})) return p;
  const { overrides: _o, ...bare } = p;
  void _o;
  return (Object.keys(overrides).length ? { ...bare, overrides } : bare) as P;
}

/** Places of a structure: bay sides by storey, and the addresses of parts. */
export interface Places {
  edges: ReadonlyMap<number, ReadonlySet<string>>;
  at: ReadonlySet<string>;
}

/** Where a structure has something else now: another choice for a side that is there before and after, other paint on a part, a part left out or put back. */
export function placesChanged(was: BuildingData, now: BuildingData): Places {
  const edges = new Map<number, Set<string>>();
  for (const st of now.storeys) {
    const old = was.storeys.find((s) => s.z === st.z);
    if (!old || old.edges === st.edges) continue;
    const [before, after] = [new Set(old.bays), new Set(st.bays)];
    const keys = new Set<string>();
    for (const k of new Set([...Object.keys(old.edges ?? {}), ...Object.keys(st.edges ?? {})])) {
      const e = parseEdgeKey(k);
      const [a, b] = [canonicalEdgeKey(before, e), canonicalEdgeKey(after, e)];
      if (!a || !b || isOutline(before, e) !== isOutline(after, e)) continue;
      if (JSON.stringify(said(old, before, a)) !== JSON.stringify(said(st, after, b))) keys.add(b);
    }
    if (keys.size) edges.set(st.z, keys);
  }
  const at = new Set<string>();
  for (const a of new Set([...Object.keys(was.paint ?? {}), ...Object.keys(now.paint ?? {})])) if (JSON.stringify(was.paint?.[a]) !== JSON.stringify(now.paint?.[a])) at.add(a);
  const [out, left] = [new Set(was.hide ?? []), new Set(now.hide ?? [])];
  for (const a of new Set([...out, ...left])) if (out.has(a) !== left.has(a)) at.add(a);
  return { edges, at };
}

/** The sides of one storey as a copy's own changes there reach: an opening on a bay corner over the next side too. */
const reach = (key: string, v: OwnEdge): string[] => (reaches(plainChoice(v)) ? [key, sideAfter(key)] : [key]);
/** A side's key by its place alone (which bay of the two it is named by depends on the bays). */
const place = (key: string): string => {
  const e = parseEdgeKey(key);
  return `${e.o}${e.x},${e.y}`;
};
const sideAfter = (key: string): string => {
  const e = nextAlong(parseEdgeKey(key));
  return e.o === 'h' ? `${e.x},${e.y}:S` : `${e.x},${e.y}:W`;
};

/**
 * A copy without what it holds of its own at these places. All of it where it is the copy an edit was made on (`on`), so
 * that one sees there what one did; on any other copy only what is the same as that one gives up ("Keep current look"
 * gives every copy the same; so do two copies made of one that had changes of its own): the rest stays. (Paint is the
 * same by its look, not its place: a copy that leaves a wall to its neighbour holds no paint for it.)
 */
export function withoutOwnAt<P extends SetPiecePlacement>(p: P, on: Holder, places: Places): P {
  const [mine, theirs] = [heldBy(p), heldBy(on)];
  const same = (a: unknown, b: unknown): boolean => b !== undefined && JSON.stringify(a) === JSON.stringify(b);
  const edges = Object.fromEntries(
    Object.entries(mine.edges).map(([z, own]): [string, Record<string, OwnEdge>] => {
      const there = new Set([...(places.edges.get(Number(z)) ?? [])].map(place));
      if (!there.size) return [z, own];
      const gone = new Set<string>();
      for (const [k, v] of Object.entries(own)) {
        if (!reach(k, v).some((q) => there.has(place(q))) || !same(v, theirs.edges[z]?.[k])) continue;
        // (With an opening on a bay corner goes the wall that is its other half.)
        for (const q of reach(k, v)) gone.add(place(q));
      }
      return [z, Object.fromEntries(Object.entries(own).filter(([k, v]) => !gone.has(place(k)) || !same(v, theirs.edges[z]?.[k])))];
    }),
  );
  const givenUp = new Set(Object.entries(theirs.paint).flatMap(([a, v]) => (places.at.has(a) ? [JSON.stringify(v)] : [])));
  const paint = Object.fromEntries(Object.entries(mine.paint).filter(([a, v]) => !places.at.has(a) || !givenUp.has(JSON.stringify(v))));
  const hide = mine.hide.filter((a) => !(isAddress(a) && places.at.has(a) && theirs.hide.includes(a)));
  return holding(p, { edges, paint, hide });
}

/** A copy without what the structure now has itself (`b`): it is no change of its own any more. */
export function withoutSame<P extends SetPiecePlacement>(p: P, b: BuildingData): P {
  if (!holdsOwn(p)) return p;
  const mine = heldBy(p);
  const edges = Object.fromEntries(
    Object.entries(mine.edges).map(([z, own]): [string, Record<string, OwnEdge>] => {
      const st = b.storeys.find((s) => s.z === Number(z));
      const bays = new Set(st?.bays);
      return [
        z,
        Object.fromEntries(
          Object.entries(own).filter(([k, v]) => {
            const e = ownEdgeOn(st, bays, k, v);
            return !e || JSON.stringify(plainChoice(v)) !== JSON.stringify(said(st!, bays, canonicalEdgeKey(bays, e)!));
          }),
        ),
      ];
    }),
  );
  const paint = Object.fromEntries(Object.entries(mine.paint).filter(([a, v]) => !isAddress(a) || JSON.stringify(v) !== JSON.stringify(b.paint?.[a])));
  return holding(p, { edges, paint, hide: mine.hide.filter((a) => !isAddress(a) || !b.hide?.includes(a)) });
}

/** What all of these copies hold alike of their own by place, as far as it has its place in `b`. */
export function heldAlike(copies: readonly Holder[], b: BuildingData): Holder {
  const [first, ...rest] = copies;
  if (!first || !holdsOwn(first)) return {};
  const all = <T>(v: T, of: (h: Held) => T | undefined): boolean => rest.every((p) => JSON.stringify(of(heldBy(p))) === JSON.stringify(v));
  const lost = new Set(ownEdgesLost(b, first).map(({ z, key }) => `${z} ${key}`));
  const mine = heldBy(first);
  const edges = Object.fromEntries(Object.entries(mine.edges).map(([z, own]): [string, Record<string, OwnEdge>] => [z, Object.fromEntries(Object.entries(own).filter(([k, v]) => !lost.has(`${z} ${k}`) && all(v, (h) => h.edges[z]?.[k])))]));
  const paint = Object.fromEntries(Object.entries(mine.paint).filter(([a, v]) => isAddress(a) && all(v, (h) => h.paint[a])));
  const hide = mine.hide.filter((a) => isAddress(a) && all(true, (h) => h.hide.includes(a)));
  return { overrides: { edges, paint, hide } };
}

/** A copy without this of its own (heldAlike). */
export function withoutHeld<P extends SetPiecePlacement>(p: P, gone: Holder): P {
  const [mine, out] = [heldBy(p), heldBy(gone)];
  return holding(p, {
    edges: Object.fromEntries(Object.entries(mine.edges).map(([z, own]): [string, Record<string, OwnEdge>] => [z, Object.fromEntries(Object.entries(own).filter(([k]) => out.edges[z]?.[k] === undefined))])),
    paint: Object.fromEntries(Object.entries(mine.paint).filter(([a]) => out.paint[a] === undefined)),
    hide: mine.hide.filter((a) => !out.hide.includes(a)),
  });
}

/** A copy whose own changes go with a structure moved by whole bays in its frame (the designer's Save puts the origin on the south-west bay again). */
export function ownMoved<P extends SetPiecePlacement>(p: P, dx: number, dy: number): P {
  if ((!dx && !dy) || !holdsOwn(p)) return p;
  const mine = heldBy(p);
  const side = (k: string): string => {
    const [bay, s] = k.split(':') as [string, string];
    const [x, y] = bay.split(',').map(Number) as [number, number];
    return `${x + dx},${y + dy}:${s}`;
  };
  return holding(p, {
    edges: Object.fromEntries(Object.entries(mine.edges).map(([z, own]): [string, Record<string, OwnEdge>] => [z, Object.fromEntries(Object.entries(own).map(([k, v]) => [side(k), v]))])),
    paint: Object.fromEntries(Object.entries(mine.paint).map(([a, v]) => [isAddress(a) ? shiftAddress(a, dx, dy) : a, v])),
    hide: mine.hide.map((a) => (isAddress(a) ? shiftAddress(a, dx, dy) : a)),
  });
}
