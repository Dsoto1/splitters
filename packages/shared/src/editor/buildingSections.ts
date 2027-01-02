/**
 * (LONG-BUILDING; docs/design/2027-01-02-long-building.md) A building of more levels or parts than one piece of the map
 * format holds stands on the map in sections: ordinary placements of ordinary buildings, each within the limits. Here
 * is which placements are one building, that building put together again, and each section's parts made from it: every
 * section keeps its own, so there is one wall and one floor where two of them meet, as in a building in one piece.
 *
 * map/ loads this, so it asks for nothing of the Build tool's. How a building is parted: editor/parting.ts.
 */
import { SIDE_DIRS, type Side } from '../map/catalog.ts';
import { rotateXZ } from '../map/geometry.ts';
import type { BuildingData, BuildingEdge, BuildingStorey, SetPieceDefinition, SetPiecePart, SetPiecePlacement } from '../map/schema.ts';
import { BAY, STOREY, bayKey, canonicalEdgeKey, definitionInWhole, deriveBuilding, hangingBays, gridEdgeBays, gridEdgeOf, parseBay, parseEdgeKey, ruleOn, shiftAddress, sortRecord, thingNumbers, type DerivedBuilding } from './building.ts';
import { ownBuilding, pieceWith } from './ownChanges.ts';

const SIDES: readonly Side[] = ['N', 'E', 'S', 'W'];
type Left = ReadonlyMap<number, ReadonlySet<string>>;

// ---------------------------------------------------------------- which placements are one building

const FAMILY = /^building_([a-z0-9]+)(?:_([ud])(\d+))?$/;
/** What a section's definition says of its building: the tag all its sections have, and how many levels its datum is over the building's ground. Null: a building in one piece. */
export function sectionTag(def: Pick<SetPieceDefinition, 'family' | 'building'> | undefined): { tag: string; up: number } | null {
  const m = def?.building ? FAMILY.exec(def.family) : null;
  return m && { tag: m[1]!, up: m[3] ? Number(m[3]) * (m[2] === 'd' ? -1 : 1) : 0 };
}
/** The family a section's definition has. */
export const sectionFamily = (tag: string, up: number): string => `building_${tag}${up ? `_${up < 0 ? 'd' : 'u'}${Math.abs(up)}` : ''}`;

/** One section of a building: its placement and piece, its choices as this copy has them, and where its frame lies in the whole's (bays east and north, storeys up). */
export interface Section {
  p: SetPiecePlacement;
  def: SetPieceDefinition;
  b: BuildingData;
  dx: number;
  dy: number;
  up: number;
}
/** A building in sections. Its frame is its first section's, in the map's order; its storeys count from its ground. */
export interface Whole {
  tag: string;
  sections: Section[];
}

const anchor = (p: SetPiecePlacement): [number, number] => [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)];
const middle = (def: Pick<SetPieceDefinition, 'footprint'>): number => {
  const xs = def.footprint.cells.map((c) => c[0]);
  return Math.min(...xs) + Math.max(...xs);
};
/** How far `b`'s frame lies from `a`'s, in bays (both turned and mirrored alike). */
function frameShift(a: Pick<Section, 'p' | 'def'>, b: Pick<Section, 'p' | 'def'>): [number, number] {
  const [ax, ay] = anchor(a.p);
  const [bx, by] = anchor(b.p);
  const [dx, dy] = rotateXZ(bx - ax, by - ay, (4 - a.p.rotation) % 4);
  return [Math.round(a.p.mirror ? 2 * (middle(a.def) - middle(b.def)) - dx : dx), Math.round(dy)];
}

interface Tagged extends Section {
  tag: string;
  bays: Set<string>;
}
/** Whether two sections, in one frame, touch and share no bay. */
function fits(a: Tagged, b: Tagged, dx: number, dy: number): boolean {
  let touch = false;
  for (const s of b.b.storeys)
    for (const k of s.bays) {
      const [x, y] = parseBay(k);
      const z = s.z + b.up;
      const has = (X: number, Y: number, Z: number) => a.bays.has(`${Z}|${bayKey(X + dx, Y + dy)}`);
      if (has(x, y, z)) return false;
      touch ||= has(x, y, z + 1) || has(x, y, z - 1) || SIDES.some((q) => has(x + SIDE_DIRS[q][0], y + SIDE_DIRS[q][1], z));
    }
  return touch;
}

const wholesOn = new WeakMap<object, { defs: readonly SetPieceDefinition[]; wholes: Whole[] }>();
/** The buildings in sections among these placements (a section alone is one too: its building's other sections are gone). */
export function wholesOf(placements: readonly SetPiecePlacement[], pieces: ReadonlyMap<string, SetPieceDefinition>): Whole[] {
  const tagged = placements.filter((p) => sectionTag(pieces.get(p.piece)));
  const defs = tagged.map((p) => pieces.get(p.piece)!);
  const kept = wholesOn.get(placements);
  if (kept && kept.defs.length === defs.length && kept.defs.every((d, i) => d === defs[i])) return kept.wholes;
  const groups = new Map<string, Tagged[]>();
  tagged.forEach((p, i) => {
    const def = defs[i]!;
    const { tag, up } = sectionTag(def)!;
    const b = ownBuilding(def.building!, p);
    const key = [tag, p.rotation, p.mirror, p.z - up, p.lift ?? 0].join();
    (groups.get(key) ?? groups.set(key, []).get(key)!).push({ tag, p, def, b, up, dx: 0, dy: 0, bays: new Set(b.storeys.flatMap((s) => s.bays.map((k) => `${s.z + up}|${k}`))) });
  });
  const order = new Map(placements.map((p, i) => [p, i] as const));
  const wholes: Whole[] = [];
  // (Linked copies have their sections in one order, the first one's, whatever order the map lists each copy's in: an
  // edit to one goes to the others section by section, in one frame.)
  const ranks = new Map<string, Map<string, number>>();
  for (const group of groups.values()) {
    const left = [...group];
    const known = shiftsShared(group);
    while (left.length) {
      const got = [left.shift()!];
      for (let grew = true; grew; ) {
        grew = false;
        for (const sure of [true, false]) {
          const next = left.find((s) => {
            if (got.some((g) => g.def.id === s.def.id)) return false;
            const at = frameShift(got[0]!, s).join();
            const was = known.get(`${got[0]!.def.id} ${s.def.id}`);
            if (sure ? was !== at : was !== undefined && left.some((q) => q.def.id === s.def.id && frameShift(got[0]!, q).join() === was)) return false;
            return got.every((g) => !overlaps(g, s, frameShift(g, s))) && got.some((g) => fits(g, s, ...frameShift(g, s)));
          });
          if (!next) continue;
          left.splice(left.indexOf(next), 1);
          got.push(next);
          grew = true;
          break;
        }
      }
      const rank = ranks.get(got[0]!.tag) ?? ranks.set(got[0]!.tag, new Map()).get(got[0]!.tag)!;
      for (const g of got.sort((a, b) => order.get(a.p)! - order.get(b.p)!)) if (!rank.has(g.def.id)) rank.set(g.def.id, rank.size);
      got.sort((a, b) => rank.get(a.def.id)! - rank.get(b.def.id)!);
      const first = got[0]!;
      const sections = got.map(({ p, def, b, up }) => {
        const [dx, dy] = frameShift(first, { p, def });
        return { p, def, b, up, dx, dy };
      });
      wholes.push({ tag: first.tag, sections });
    }
  }
  wholes.sort((a, b) => order.get(a.sections[0]!.p)! - order.get(b.sections[0]!.p)!);
  wholesOn.set(placements, { defs, wholes });
  return wholes;
}
/**
 * Linked copies of a building stand alike: how far each section lies from each other one in all of them, by the two
 * pieces. In a row of copies a section touches the next copy's too, but only its own copy's lies the same way off in
 * every copy. Empty where there is one copy.
 */
function shiftsShared(group: readonly Tagged[]): Map<string, string> {
  const out = new Map<string, string>();
  const byDef = new Map<string, Tagged[]>();
  for (const s of group) (byDef.get(s.def.id) ?? byDef.set(s.def.id, []).get(s.def.id)!).push(s);
  if (byDef.size < 2 || byDef.size === group.length) return out;
  for (const [a, as] of byDef)
    for (const [b, bs] of byDef) {
      if (a === b) continue;
      const count = new Map<string, number>();
      for (const p of as) for (const q of bs) count.set(frameShift(p, q).join(), (count.get(frameShift(p, q).join()) ?? 0) + 1);
      const [first, second] = [...count].sort((p, q) => q[1] - p[1]);
      if (first && first[1] > (second?.[1] ?? 0)) out.set(`${a} ${b}`, first[0]);
    }
  return out;
}
const overlaps = (a: Tagged, b: Tagged, [dx, dy]: readonly [number, number]): boolean =>
  b.b.storeys.some((s) => s.bays.some((k) => {
    const [x, y] = parseBay(k);
    return a.bays.has(`${s.z + b.up}|${bayKey(x + dx, y + dy)}`);
  }));

const byId = new WeakMap<Whole[], Map<string, { whole: Whole; i: number }>>();
/** Which building each section is of, and the how-manieth of its sections, by its placement's id. */
export function sectionsById(wholes: Whole[]): ReadonlyMap<string, { whole: Whole; i: number }> {
  let m = byId.get(wholes);
  if (!m) byId.set(wholes, (m = new Map(wholes.flatMap((whole) => whole.sections.map((s, i) => [s.p.id, { whole, i }] as const)))));
  return m;
}

// ---------------------------------------------------------------- the whole put together

/** Addresses that name no storey or bay: a building's supports, and its own props and lights. */
const LOOSE = /^0:(support|thing):(.+)$/;
/** More than a building's things are numbered to: a section's nth thing is the whole's `section × THINGS + n`. */
export const THINGS = 10_000;
/** A part's address in a section, in the whole: its supports and its own things are told apart by the section. */
export function addressInWhole(s: Pick<Section, 'dx' | 'dy' | 'up'>, i: number, at: string): string {
  const [, what, where] = LOOSE.exec(at) ?? [];
  if (what === 'thing') return `0:thing:${i * THINGS + Number(where)}`;
  if (what === 'support') return `0:support:s${i}${where!.slice(1)}`;
  return shiftAddress(at, s.dx, s.dy, s.up);
}

const isOpening = (v: BuildingEdge): boolean => v !== 'wall' && v !== 'open';
const wholeKept = new WeakMap<BuildingData, { of: readonly Section[]; building: BuildingData }>();
/**
 * A building's choices put together from its sections, in the whole's frame: what is stored on both sides of a cut is
 * one choice again (an opening either side has, else a wall, else nothing).
 */
export function togetherAgain({ sections }: Pick<Whole, 'sections'>): BuildingData {
  const first = sections[0]!;
  const kept = wholeKept.get(first.b);
  if (kept && kept.of.length === sections.length && kept.of.every((s, i) => s.b === sections[i]!.b && s.dx === sections[i]!.dx && s.dy === sections[i]!.dy && s.up === sections[i]!.up)) return kept.building;
  interface Work {
    st: BuildingStorey;
    owner: Map<string, { st: BuildingStorey; set: ReadonlySet<string>; s: Section }>;
  }
  const work = new Map<number, Work>();
  for (const s of sections)
    for (const st of s.b.storeys) {
      const z = st.z + s.up;
      const w = work.get(z) ?? work.set(z, { st: { z, bays: [] }, owner: new Map() }).get(z)!;
      const set = new Set(st.bays);
      for (const k of st.bays) w.owner.set(move(k, s.dx, s.dy), { st, set, s });
    }
  for (const s of sections)
    for (const st of s.b.storeys) {
      const w = work.get(st.z + s.up)!;
      const to = (k: string) => move(k, s.dx, s.dy);
      const into = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined): T[] => [...(a ?? []), ...(b ?? [])];
      w.st = {
        ...w.st,
        bays: into(w.st.bays, st.bays.map(to)),
        ...(st.stairs || w.st.stairs ? { stairs: into(w.st.stairs, st.stairs?.map((q) => ({ ...q, bay: to(q.bay) }))) } : {}),
        ...(st.noFloor || w.st.noFloor ? { noFloor: into(w.st.noFloor, st.noFloor?.map(to)) } : {}),
        ...(st.ceiling || w.st.ceiling ? { ceiling: into(w.st.ceiling, st.ceiling?.map(to)) } : {}),
        ...(st.noCeiling || w.st.noCeiling ? { noCeiling: into(w.st.noCeiling, st.noCeiling?.map(to)) } : {}),
        ...(st.noSupports || w.st.noSupports ? { noSupports: into(w.st.noSupports, st.noSupports?.map(to)) } : {}),
        ...(st.decks || w.st.decks ? { decks: into(w.st.decks, st.decks?.map((q) => ({ ...q, bay: to(q.bay) }))) } : {}),
        ...(st.holes || w.st.holes ? { holes: into(w.st.holes, st.holes?.map((q) => ({ ...q, bay: to(q.bay) }))) } : {}),
        ...(st.posts || w.st.posts ? { posts: { ...Object.fromEntries(Object.entries(st.posts ?? {}).map(([k, v]) => [to(k), v])), ...w.st.posts } } : {}),
        ...(st.style || w.st.style ? { style: w.st.style ?? st.style } : {}),
      };
    }
  const storeys = [...work.values()].map(({ st, owner }) => {
    const all = new Set(owner.keys());
    const edges: Record<string, BuildingEdge> = {};
    for (const [k, own] of owner) {
      const [x, y] = parseBay(k);
      for (const side of SIDES) {
        const g = gridEdgeOf(x, y, side);
        const here = { ...g, x: g.x - own.s.dx, y: g.y - own.s.dy };
        const mine = own.st.edges?.[canonicalEdgeKey(own.set, here)!];
        const beyond = owner.get(bayKey(x + SIDE_DIRS[side][0], y + SIDE_DIRS[side][1]));
        const key = canonicalEdgeKey(all, g)!;
        if (!beyond || beyond.st === own.st) {
          if (mine !== undefined) edges[key] = mine;
          continue;
        }
        const back = { ...g, x: g.x - beyond.s.dx, y: g.y - beyond.s.dy };
        const [a, b] = [mine ?? 'wall', beyond.st.edges?.[canonicalEdgeKey(beyond.set, back)!] ?? 'wall'];
        const first = gridEdgeBays(g)[0]!;
        const [near, far] = bayKey(first[0], first[1]) === k ? [a, b] : [b, a];
        const v = isOpening(near) ? near : isOpening(far) ? far : near === 'wall' || far === 'wall' ? 'wall' : 'open';
        if (v !== 'open') edges[key] = v;
      }
    }
    const bays = [...st.bays].sort(byBay);
    return { ...st, bays, ...(Object.keys(edges).length ? { edges: sortRecord(edges) } : {}) };
  }).sort((p, q) => p.z - q.z);
  const ground = sections.find((s) => !s.up) ?? first;
  const { paint: _p, hide: _h, things: _t, storeys: _s, ...rest } = ground.b;
  void _p;
  void _h;
  void _t;
  void _s;
  const paint = Object.fromEntries(sections.flatMap((s, i) => Object.entries(s.b.paint ?? {}).map(([at, v]) => [addressInWhole(s, i, at), v] as const)).sort(([a], [b]) => (a < b ? -1 : 1)));
  const hide = sections.flatMap((s, i) => (s.b.hide ?? []).map((at) => addressInWhole(s, i, at))).sort();
  const things = sections.flatMap((s, i) => {
    const numbers = thingNumbers(s.b.things);
    return (s.b.things ?? []).map((t, n) => ({ ...t, position: [t.position[0] + s.dx * BAY, t.position[1] + s.up * STOREY, t.position[2] + s.dy * BAY] as [number, number, number], ref: i * THINGS + numbers[n]! }));
  });
  const building: BuildingData = { ...rest, ...(Object.keys(paint).length ? { paint } : {}), ...(hide.length ? { hide } : {}), ...(things.length ? { things } : {}), storeys };
  wholeKept.set(first.b, { of: sections, building });
  return building;
}
const move = (k: string, dx: number, dy: number): string => {
  if (!dx && !dy) return k;
  const [x, y] = parseBay(k);
  return bayKey(x + dx, y + dy);
};
const byBay = (a: string, b: string): number => {
  const [ax, ay] = parseBay(a);
  const [bx, by] = parseBay(b);
  return ay - by || ax - bx;
};

// ---------------------------------------------------------------- a section's parts

/**
 * What of the whole a section's parts depend on: its own storeys in full, the floor over them, what stands right under
 * them, the stairs that come up into them, and all that is below where a floor of its hangs (its supports stand on it).
 * No more: an edit further off leaves the section's parts the very objects they were.
 */
function around(whole: BuildingData, s: Section): { b: BuildingData; own: Set<string> } {
  const own = new Set(s.b.storeys.flatMap((st) => st.bays.map((k) => `${st.z + s.up}|${move(k, s.dx, s.dy)}`)));
  const zs = new Set(s.b.storeys.filter((st) => st.bays.length).map((st) => st.z + s.up));
  const hangs = ruleOn(whole, 'supports') ? Math.max(-Infinity, ...[...zs].filter((z) => hangingBays(whole, z).some((k) => own.has(`${z}|${k}`)))) : -Infinity;
  const storeys = whole.storeys.flatMap((st): BuildingStorey[] => {
    if (zs.has(st.z) || st.z < hangs || st.stairs?.some((q) => [...zs].some((z) => z > st.z && z <= st.z + (q.storeys ?? 1)))) return [st];
    if (zs.has(st.z - 1)) return [{ z: st.z, bays: st.bays, ...(st.noFloor ? { noFloor: st.noFloor } : {}) }];
    return zs.has(st.z + 1) ? [{ z: st.z, bays: st.bays }] : [];
  });
  const { paint: _p, hide: _h, things: _t, lastThing: _l, thumb: _th, rev: _r, ...rest } = whole;
  void _p;
  void _h;
  void _t;
  void _l;
  void _th;
  void _r;
  const here = (at: string) => !LOOSE.test(at) && zs.has(Number(at.slice(0, at.indexOf(':'))));
  const paint = { ...Object.fromEntries(Object.entries(whole.paint ?? {}).filter(([at]) => here(at))), ...Object.fromEntries(Object.entries(s.b.paint ?? {}).filter(([at]) => LOOSE.test(at))) };
  const hide = [...(whole.hide ?? []).filter(here), ...(s.b.hide ?? []).filter((at) => LOOSE.test(at))];
  const numbers = thingNumbers(s.b.things);
  const things = s.b.things?.map((t, n) => ({ ...t, position: [t.position[0] + s.dx * BAY, t.position[1] + s.up * STOREY, t.position[2] + s.dy * BAY] as [number, number, number], ref: numbers[n]! }));
  return { own, b: { ...rest, ...(Object.keys(paint).length ? { paint } : {}), ...(hide.length ? { hide } : {}), ...(things?.length ? { things } : {}), storeys } };
}

const cm = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
/** The parts of `d` that are the section's, in its own frame. */
function inSection(d: DerivedBuilding, s: Section): { d: DerivedBuilding; index: number[] } {
  const index = d.parts.flatMap((_, i) => (d.mine![i] ? [i] : []));
  const part = (q: SetPiecePart): SetPiecePart => {
    const to = 'position' in q ? { ...q, position: [cm(q.position[0] - s.dx * BAY), cm(q.position[1] - s.up * STOREY), cm(q.position[2] - s.dy * BAY)] as [number, number, number] } : { ...q };
    if (to.kind === 'block' && to.material && typeof to.material === 'object' && to.material.storey !== undefined) to.material = { ...to.material, storey: to.material.storey - s.up };
    return to as SetPiecePart;
  };
  const corner = (k: string) => move(k, -s.dx, -s.dy);
  const { mine: _m, ...all } = d;
  void _m;
  return {
    index,
    d: {
      ...all,
      parts: index.map((i) => part(d.parts[i]!)),
      rules: index.map((i) => d.rules[i]!),
      addresses: index.map((i) => d.addresses[i]!.map((at) => shiftAddress(at, -s.dx, -s.dy, -s.up))),
      ports: d.ports.map((q) => ({ ...q, cell: [q.cell[0] - s.dx / 2, q.cell[1] - s.dy / 2] as [number, number], level: q.level - s.up })),
      posts: d.posts.map((q) => ({ ...q, z: q.z - s.up, key: corner(q.key) })),
      supports: d.supports.map((q) => ({ ...q, z: q.z - s.up, key: corner(q.key), foot: q.foot - s.up * STOREY })),
    },
  };
}

const made = new WeakMap<SetPieceDefinition, Map<string, { b: BuildingData; def: SetPieceDefinition }>>();
/** The most ways round a section its parts are kept for (the building, the same with a ghost in it). */
const KEPT = 6;
/**
 * A section as it stands in its building: the parts of the whole that are its own. `left`: the outline walls each
 * placement leaves to another building beside it (buildingJoins.ts). The same object while what is round it stays.
 */
export function sectionStands(whole: Whole, i: number, left?: ReadonlyMap<string, Left>): SetPieceDefinition {
  const s = whole.sections[i]!;
  const { b, own } = around(togetherAgain(whole), s);
  const zs = new Set(s.b.storeys.map((st) => st.z + s.up));
  const leave = new Map<number, Set<string>>();
  for (const q of whole.sections)
    for (const [z, keys] of left?.get(q.p.id) ?? [])
      if (zs.has(z + q.up))
        for (const k of keys) (leave.get(z + q.up) ?? leave.set(z + q.up, new Set()).get(z + q.up)!).add(`${k[0]}${move(k.slice(1), q.dx, q.dy)}`);
  const key = JSON.stringify([s.dx, s.dy, s.up, b, [...leave].sort(([x], [y]) => x - y).map(([z, keys]) => [z, [...keys].sort()])]);
  const kept = made.get(s.def) ?? made.set(s.def, new Map()).get(s.def)!;
  const hit = kept.get(key);
  if (hit?.b === s.b) return hit.def;
  const low = Math.min(...togetherAgain(whole).storeys.map((st) => st.z));
  const derive = (of: BuildingData) => deriveBuilding(of, leave.size ? leave : undefined, 0, { own });
  const d = derive(b);
  const its = inSection(d, s);
  const bare = () => {
    const { paint: _p, ...rest } = b;
    void _p;
    return inSection(derive(rest), s).d;
  };
  const def = definitionInWhole(s.def, s.b, its.d, { whole: b, d, index: its.index, up: s.up, low, dx: s.dx, dy: s.dy, bare }, left?.get(s.p.id));
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
  kept.set(key, { b: s.b, def });
  return def;
}

/** A piece as one copy of it stands on the map: a section in its building, any other by itself, without the walls it leaves to its neighbours. */
export function pieceStanding(def: SetPieceDefinition, p: SetPiecePlacement, sections: ReadonlyMap<string, { whole: Whole; i: number }>, left: ReadonlyMap<string, Left>): SetPieceDefinition {
  const at = sections.get(p.id);
  return at ? sectionStands(at.whole, at.i, left) : pieceWith(def, p, left.get(p.id));
}
