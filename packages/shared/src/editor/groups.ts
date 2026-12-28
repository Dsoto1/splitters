import type { MapDocument, MapEntity, MapGroup } from '../map/schema.ts';
import { yawXZ } from '../map/geometry.ts';
import { groupTree, type GroupTree } from '../map/groupTree.ts';
import { newId, applyCommand, type EditCommand } from './commands.ts';
import type { Selection } from './operations.ts';

/**
 * MapMaker's groups (map format v31; docs/MAPMAKER_OVERHAUL_PLAN.md, Phase 3 item 3): a few of the map's own tiles,
 * entities and set-piece placements kept together while editing. Clicking any member selects the whole group (as a
 * set piece or a moving build is picked whole; Alt-click picks one member), so moving, turning, mirroring, duplicating
 * and deleting work on it as one through the ordinary selection commands. A thing is in one group at most. Groups
 * belong to one map (set pieces are the kind that travel between maps) and play ignores them.
 *
 * (The format step after v80; docs/MAPMAKER_BLOCKS.md 3.2) A group may lie in another (`in`): a click picks the
 * outermost, Ungroup opens one level. And a group may say what furnished the room it is (`from`), which goes with it
 * where it is moved as a whole; changed by hand, it is `own`. Everything here reads who lies in whom from groupTree
 * (map/groupTree.ts), which leaves a link to nothing, or round in a circle, out.
 */

/** The name MapMaker shows for a group. */
export const groupName = (g: Pick<MapGroup, 'name'>): string => g.name ?? 'Group';

/** Every id the selection names (tiles, entities, set pieces). */
export const selectionIds = (sel: Selection): string[] => [...sel.tiles, ...sel.entities, ...(sel.setPieces ?? [])];

/** The group a thing is in itself, or null. */
export const groupOf = (doc: Pick<MapDocument, 'groups'>, id: string): MapGroup | null => groupTree(doc.groups).of.get(id) ?? null;

/** The outermost group a thing is in, what a click on it picks, or null. */
export function outerGroupOf(doc: Pick<MapDocument, 'groups'>, id: string): MapGroup | null {
  const tree = groupTree(doc.groups);
  const g = tree.of.get(id);
  return g ? outermost(tree, g) : null;
}

/** Every thing in a group, those of the groups in it too. */
export const groupThings = (doc: Pick<MapDocument, 'groups'>, g: MapGroup): string[] => thingsIn(groupTree(doc.groups), g);

/** The groups these things hold whole, those in others too, in the map's order. */
export function wholeGroups(groups: readonly MapGroup[] | undefined, ids: { has(id: string): boolean }): MapGroup[] {
  const tree = groupTree(groups);
  return tree.groups.filter((g) => {
    const things = thingsIn(tree, g);
    return things.length > 0 && things.every((m) => ids.has(m));
  });
}

/** The groups lying right in a group. */
export const groupsIn = (doc: Pick<MapDocument, 'groups'>, g: MapGroup): readonly MapGroup[] => groupTree(doc.groups).children.get(g.id) ?? [];

const outermost = (tree: GroupTree, g: MapGroup): MapGroup => {
  const up = tree.parent.get(g.id);
  return up ? outermost(tree, up) : g;
};
const thingsIn = (tree: GroupTree, g: MapGroup): string[] => [...g.members, ...(tree.children.get(g.id) ?? []).flatMap((c) => thingsIn(tree, c))];

/** What kind of thing an id is in the document (null: none of the map's own). */
export function memberKind(doc: MapDocument, id: string): 'tile' | 'entity' | 'setPiece' | null {
  if (doc.classicStructure.tiles.some((t) => t.id === id)) return 'tile';
  if (doc.entities.some((e) => e.id === id)) return 'entity';
  if (doc.setPieces?.some((p) => p.id === id)) return 'setPiece';
  return null;
}

/** A selection of these ids, each in its own list (ids the map doesn't have are left out). */
export function selectionOf(doc: MapDocument, ids: Iterable<string>): Selection {
  const want = new Set(ids);
  const tiles = doc.classicStructure.tiles.filter((t) => want.has(t.id)).map((t) => t.id);
  const entities = doc.entities.filter((e) => want.has(e.id)).map((e) => e.id);
  const setPieces = (doc.setPieces ?? []).filter((p) => want.has(p.id)).map((p) => p.id);
  return { tiles, entities, ...(setPieces.length ? { setPieces } : {}) };
}

/** The outermost groups any of these ids is in, in the map's order. */
function touched(tree: GroupTree, ids: Iterable<string>): MapGroup[] {
  const out = new Set<MapGroup>();
  for (const id of ids) {
    const g = tree.of.get(id);
    if (g) out.add(outermost(tree, g));
  }
  return tree.groups.filter((g) => out.has(g));
}

/** The selection with the whole of every outermost group any of it is in (the selection itself when no group is touched). */
export function withGroups(doc: MapDocument, sel: Selection): Selection {
  if (!doc.groups?.length) return sel;
  const tree = groupTree(doc.groups);
  const ids = new Set(selectionIds(sel));
  const had = ids.size;
  for (const g of touched(tree, [...ids])) for (const m of thingsIn(tree, g)) ids.add(m);
  if (ids.size === had) return sel;
  // Keep the order things were picked in, the group's other members after.
  const out = selectionOf(doc, ids);
  const order = (list: readonly string[], first: readonly string[]) => [...first.filter((id) => list.includes(id)), ...list.filter((id) => !first.includes(id))];
  const setPieces = order(out.setPieces ?? [], sel.setPieces ?? []);
  return { tiles: order(out.tiles, sel.tiles), entities: order(out.entities, sel.entities), ...(setPieces.length ? { setPieces } : {}) };
}

/** The outermost groups the selection holds whole. */
export function selectedGroups(doc: MapDocument, sel: Selection): MapGroup[] {
  const tree = groupTree(doc.groups);
  const ids = new Set(selectionIds(sel));
  return touched(tree, ids).filter((g) => thingsIn(tree, g).every((m) => ids.has(m)));
}

/** The one group the selection is exactly (all of it, nothing else), one inside another too; the outer of two that hold the same. Or null. */
export function selectionGroup(doc: MapDocument, sel: Selection): MapGroup | null {
  const ids = new Set(selectionIds(sel));
  const [first] = ids;
  const tree = groupTree(doc.groups);
  let found: MapGroup | null = null;
  for (let g = first === undefined ? undefined : tree.of.get(first); g; g = tree.parent.get(g.id)) {
    const things = new Set(thingsIn(tree, g));
    if (things.size > ids.size) break;
    if (things.size === ids.size && [...ids].every((id) => things.has(id))) found = g;
  }
  return found;
}

/** The most groups a map holds (map/schema.ts MapDocument `groups`): with one more its file couldn't be opened again. */
export const MAX_MAP_GROUPS = 1024;
/** What MapMaker says where one more was asked for. */
export const GROUPS_FULL = `the map has ${MAX_MAP_GROUPS.toLocaleString('en-GB')} groups, the most it can hold: ungroup some first`;

const setGroups = (doc: MapDocument, after: MapGroup[]): EditCommand => ({ kind: 'setGroups', before: doc.groups ?? null, after: after.length ? after : null });
/** A group with these fields set or, undefined, taken off. */
function withFields(g: MapGroup, fields: { [K in keyof MapGroup]?: MapGroup[K] | undefined }): MapGroup {
  const next = { ...g, ...fields };
  for (const k of Object.keys(fields) as (keyof MapGroup)[]) if (next[k] === undefined) delete next[k];
  return next;
}

/** These groups gone from a list: what they held, things and groups, moves up into the group each lay in (into none from an outermost one). */
function without(groups: readonly MapGroup[], gone: ReadonlySet<MapGroup>): MapGroup[] {
  if (!gone.size) return [...groups];
  const tree = groupTree(groups);
  const above = (g: MapGroup): MapGroup | undefined => {
    const up = tree.parent.get(g.id);
    return up && gone.has(up) ? above(up) : up;
  };
  const got = new Map<string, string[]>();
  for (const g of groups) {
    const up = gone.has(g) && above(g);
    if (up) got.set(up.id, [...(got.get(up.id) ?? []), ...g.members]);
  }
  return groups
    .filter((g) => !gone.has(g))
    .map((g) => {
      const up = tree.parent.get(g.id);
      const more = got.get(g.id);
      const moved = up && gone.has(up) ? withFields(g, { in: above(g)?.id }) : g;
      return more ? withFields(moved, { members: [...moved.members, ...more] }) : moved;
    });
}

/** Groups that hold less than two things or groups gone, one after another (what furnished a room stays with one thing in it). */
function settled(groups: readonly MapGroup[]): MapGroup[] {
  let list = [...groups];
  for (;;) {
    const tree = groupTree(list);
    const gone = new Set(list.filter((g) => g.members.length + (tree.children.get(g.id)?.length ?? 0) < (g.from ? 1 : 2)));
    if (!gone.size) return list;
    list = without(list, gone);
  }
}

/**
 * Group the selection (Ctrl+G): one new group of everything selected. A group any of it is in goes into the new one
 * whole, as it is. Needs two things or more, a group being one.
 */
export function groupCommand(doc: MapDocument, sel: Selection, name?: string): { command: EditCommand; group: MapGroup } | { error: string } {
  const tree = groupTree(doc.groups);
  const ids = selectionIds(sel).filter((id) => memberKind(doc, id));
  const inner = new Set(touched(tree, ids));
  const members = ids.filter((id) => !tree.of.has(id));
  if (members.length + inner.size < 2) return { error: inner.size ? 'that is a group already' : 'select two things or more to group them' };
  if ((doc.groups?.length ?? 0) >= MAX_MAP_GROUPS) return { error: GROUPS_FULL };
  const label = name?.trim().slice(0, 40);
  const group: MapGroup = { id: newId('group'), ...(label ? { name: label } : {}), members };
  return { command: setGroups(doc, [...(doc.groups ?? []).map((g) => (inner.has(g) ? withFields(g, { in: group.id }) : g)), group]), group };
}

/**
 * Ungroup (Ctrl+Shift+G), one level: the group the selection is, or else every outermost group it touches, goes. Its
 * things stay as they are, selected; the groups in it are groups of their own, or lie in the one it lay in.
 */
export function ungroupCommand(doc: MapDocument, sel: Selection): { command: EditCommand; count: number } | { error: string } {
  const one = selectionGroup(doc, sel);
  const gone = new Set(one ? [one] : touched(groupTree(doc.groups), selectionIds(sel)));
  if (!gone.size) return { error: 'nothing selected is in a group' };
  return { command: setGroups(doc, settled(without(doc.groups ?? [], gone))), count: gone.size };
}

/** A group put into another, or (`into` null) taken out of the one it lies in. Refused: into itself or a group inside it, into a group that isn't there. */
export function putGroupCommand(doc: MapDocument, id: string, into: string | null): EditCommand | { error: string } {
  const tree = groupTree(doc.groups);
  const g = tree.byId.get(id);
  if (!g) return { error: 'no such group' };
  if (into === null) return tree.parent.has(id) ? setGroups(doc, settled(doc.groups!.map((x) => (x === g ? withFields(x, { in: undefined }) : x)))) : { error: `“${groupName(g)}” lies in no other group` };
  const to = tree.byId.get(into);
  if (!to) return { error: 'no such group to put it into' };
  for (let up: MapGroup | undefined = to; up; up = tree.parent.get(up.id)) if (up === g) return { error: `“${groupName(g)}” can't go into ${to === g ? 'itself' : `“${groupName(to)}”, which lies in it`}` };
  if (tree.parent.get(id) === to) return { error: 'it lies there already' };
  return setGroups(doc, settled(doc.groups!.map((x) => (x === g ? withFields(x, { in: into }) : x))));
}

/** Rename a group (blank: back to "Group"). */
export function renameGroupCommand(doc: MapDocument, id: string, name: string): EditCommand | { error: string } {
  const g = doc.groups?.find((x) => x.id === id);
  if (!g) return { error: 'no such group' };
  const next = withFields(g, { name: name.trim().slice(0, 40) || undefined });
  return setGroups(doc, doc.groups!.map((x) => (x === g ? next : x)));
}

// ---------------------------------------------------------------- what furnished a room, followed

type Place = Pick<MapEntity, 'position'> & { yaw?: number };
/** The entities of a map by id, for following what furnished a room (only made where a group says so). */
export type Things = ReadonlyMap<string, MapEntity>;
export const thingsOf = (doc: Pick<MapDocument, 'entities'>): Things => new Map(doc.entities.map((e) => [e.id, e]));

const quarterless = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * What furnished a room (`from`), after its things went from `was` to `now` (paired): moved or turned all as one, it
 * goes with them; changed in any other way it is the room's by hand now (`own`), where it was, or with its things where
 * all of them went (a mirrored copy).
 */
function followed(g: MapGroup, was: readonly (MapEntity | undefined)[], now: readonly (MapEntity | undefined)[]): MapGroup {
  if (!g.from || was.every((e, i) => e === now[i])) return g;
  const round = (v: number) => Math.round(v * 1000) / 1000 + 0;
  const by = (): MapGroup => {
    const steps = was.map((e, i) => [0, 1, 2].map((k) => ((now[i] as Place | undefined)?.position[k] ?? NaN) - ((e as Place | undefined)?.position[k] ?? NaN)));
    if (!steps.every((d) => Math.hypot(...d) > 0.02)) return g.own ? g : withFields(g, { own: true });
    return withFields(g, { own: true, from: { ...g.from!, at: g.from!.at.map((v, k) => round(v + steps.reduce((sum, d) => sum + d[k]!, 0) / steps.length)) as [number, number, number] } });
  };
  const [a, b] = [was[0] as (MapEntity & Place) | undefined, now[0] as (MapEntity & Place) | undefined];
  if (!a || !b || now.length !== was.length) return by();
  const turn = quarterless((b.yaw ?? 0) - (a.yaw ?? 0));
  const at = (p: readonly number[]): [number, number, number] => {
    const [x, z] = yawXZ(p[0]! - a.position[0], p[2]! - a.position[2], turn);
    return [b.position[0] + x, p[1]! + b.position[1] - a.position[1], b.position[2] + z];
  };
  const same = was.every((e, i) => {
    const n = now[i] as (MapEntity & Place) | undefined;
    if (!e || !n) return false;
    const { position: p, yaw: y = 0, id: _i, ...rest } = e as MapEntity & Place;
    const { position: q, yaw: w = 0, id: _j, ...then } = n;
    const to = at(p);
    return Math.hypot(to[0] - q[0], to[2] - q[2]) < 0.02 && Math.abs(to[1] - q[1]) < 0.1 && Math.abs(quarterless(w - y - turn)) < 0.01 && JSON.stringify(rest) === JSON.stringify(then);
  });
  if (!same) return by();
  return { ...g, from: { ...g.from, at: at(g.from.at).map(round) as [number, number, number], yaw: round(quarterless(g.from.yaw + turn)) } };
}

/**
 * The groups again for copies (duplicate, paste, a mirrored copy): every group whose things were all copied gets a
 * twin of the copies (a new id) that lies in its own group's twin, so a duplicated group is a group too, with the groups
 * in it. `idMap`: each original's copy; `was` and `now`: the maps they are on, for what furnished a room.
 */
export function copiedGroups(groups: readonly MapGroup[] | undefined, idMap: ReadonlyMap<string, string>, was?: Pick<MapDocument, 'entities'>, now?: Pick<MapDocument, 'entities'>): MapGroup[] {
  const tree = groupTree(groups);
  const copied = wholeGroups(groups, idMap);
  const ids = new Map(copied.map((g) => [g.id, newId('group')]));
  const [before, after] = copied.some((g) => g.from) && was && now ? [thingsOf(was), thingsOf(now)] : [];
  return copied.map((g) => {
    const up = tree.parent.get(g.id);
    const twin = withFields({ ...g, id: ids.get(g.id)!, members: g.members.map((m) => idMap.get(m)!) }, { in: up && ids.get(up.id) });
    if (!g.from) return twin;
    const things = thingsIn(tree, g);
    return before && after ? followed(twin, things.map((m) => before.get(m)), things.map((m) => after.get(idMap.get(m)!))) : withFields(twin, { from: undefined, own: undefined });
  });
}

/** The command adding these groups, as many as the map has room for (none: null); the things of the others go without, and none lies in one left out. */
export function addGroupsCommand(doc: MapDocument, groups: readonly MapGroup[]): EditCommand | null {
  const added = groups.slice(0, Math.max(0, MAX_MAP_GROUPS - (doc.groups?.length ?? 0)));
  const there = new Set([...(doc.groups ?? []), ...added].map((g) => g.id));
  return added.length ? setGroups(doc, [...(doc.groups ?? []), ...added.map((g) => (g.in && !there.has(g.in) ? withFields(g, { in: undefined }) : g))]) : null;
}

/**
 * Groups kept tidy: members the map no longer has are dropped (deleted, erased, exploded), and a group left with one
 * thing or none goes, what it still held moving up. Null when nothing needs it.
 */
export function tidyGroupsCommand(doc: MapDocument): EditCommand | null {
  if (!doc.groups?.length) return null;
  const have = new Set([...doc.classicStructure.tiles.map((t) => t.id), ...doc.entities.map((e) => e.id), ...(doc.setPieces ?? []).map((p) => p.id)]);
  if (doc.groups.every((g) => g.members.every((m) => have.has(m)))) return null;
  return setGroups(doc, settled(doc.groups.map((g) => (g.members.every((m) => have.has(m)) ? g : withFields(g, { members: g.members.filter((m) => have.has(m)) })))));
}

/**
 * The groups with one more made by an edit that also takes things away (`gone`, by id): the ones those were in tidied, the
 * new one in the place of one with its id. Null: the map holds no more, and the things go without.
 */
export function groupsWith(doc: MapDocument, group: MapGroup, gone: ReadonlySet<string> = new Set()): EditCommand | null {
  const old = (doc.groups ?? []).some((g) => g.id === group.id);
  const list = (doc.groups ?? []).map((g) => (g.id === group.id ? group : g.members.some((m) => gone.has(m)) ? withFields(g, { members: g.members.filter((m) => !gone.has(m)) }) : g));
  const left = settled(old ? list : [...list, group]);
  return left.length > MAX_MAP_GROUPS ? null : setGroups(doc, left);
}

/** What furnished rooms, after an edit of the map (`was` before it): null when no such group's things were touched. */
function followCommand(was: MapDocument, now: MapDocument): EditCommand | null {
  if (was.entities === now.entities || !now.groups?.some((g) => g.from)) return null;
  const tree = groupTree(was.groups);
  const [before, after] = [thingsOf(was), thingsOf(now)];
  const next = now.groups.map((g) => {
    // (One made or furnished anew by this very edit says so itself.)
    const had = tree.byId.get(g.id);
    if (!g.from || !had?.from || had.from !== g.from) return g;
    const things = thingsIn(tree, had);
    return followed(g, things.map((m) => before.get(m)), things.map((m) => after.get(m)));
  });
  return next.some((g, i) => g !== now.groups![i]) ? setGroups(now, next) : null;
}

/** A command with the groups tidied after it, and what furnished a room gone along with its things, in the same undo step (MapMaker runs every edit through this). */
export function withGroupsTidied(doc: MapDocument, cmd: EditCommand): EditCommand {
  if (!doc.groups?.length) return cmd;
  const after = applyCommand(doc, cmd);
  const follow = followCommand(doc, after);
  const tidy = tidyGroupsCommand(follow ? applyCommand(after, follow) : after);
  return follow || tidy ? { kind: 'batch', commands: [cmd, ...(follow ? [follow] : []), ...(tidy ? [tidy] : [])] } : cmd;
}

/** Each original's copy, paired up in order (copies are listed in the originals' document order). */
export function copyPairs(from: Selection, to: Selection): Map<string, string> {
  const idMap = new Map<string, string>();
  const pair = (a: readonly string[], b: readonly string[]) => a.forEach((id, i) => b[i] !== undefined && idMap.set(id, b[i]!));
  pair(from.tiles, to.tiles);
  pair(from.entities, to.entities);
  pair(from.setPieces ?? [], to.setPieces ?? []);
  return idMap;
}

/**
 * A duplicate (duplicateCommand's result) with its groups copied too: the copies of a whole group make a group of
 * their own.
 */
export function withCopiedGroups(doc: MapDocument, sel: Selection, r: { command: EditCommand; selection: Selection }): { command: EditCommand; selection: Selection } {
  if (!doc.groups?.length) return r;
  const idMap = copyPairs(selectionOf(doc, selectionIds(sel)), r.selection);
  const after = applyCommand(doc, r.command);
  const add = addGroupsCommand(after, copiedGroups(doc.groups, idMap, doc, after));
  return add ? { command: { kind: 'batch', commands: [r.command, add] }, selection: r.selection } : r;
}
