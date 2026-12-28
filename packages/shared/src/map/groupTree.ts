import type { MapGroup } from './schema.ts';

/**
 * MapMaker's groups by who lies in whom (the format step after v80; docs/MAPMAKER_BLOCKS.md 3.2). A group's `in` may
 * name a group that isn't there, or go round in a circle: a file from elsewhere, or one mended by hand. Such a link is
 * left out here, before anything walks the groups, in the file's order (of a circle, the link of its first group), so
 * the same file always reads the same: that group counts as outermost. The file itself is not changed by it: opened and
 * saved again it still says what it said, the checker names the links (`broken`), and play has no use for groups at all.
 */
export interface GroupTree {
  /** As listed. */
  groups: readonly MapGroup[];
  /** By id: the first of two with the same. */
  byId: ReadonlyMap<string, MapGroup>;
  /** The group each lies in, by its id. */
  parent: ReadonlyMap<string, MapGroup>;
  /** The groups lying in each, by its id, in the file's order. */
  children: ReadonlyMap<string, readonly MapGroup[]>;
  /** The group each thing is in itself, by the thing's id: the first that lists it. */
  of: ReadonlyMap<string, MapGroup>;
  /** The links left out, in the file's order. */
  broken: readonly { group: MapGroup; in: string; why: 'missing' | 'circle' }[];
}

const NONE: readonly MapGroup[] = [];
const trees = new WeakMap<readonly MapGroup[], GroupTree>();

/** The tree of a map's groups (kept with the list: documents are replaced, not changed, when edited). */
export function groupTree(list: readonly MapGroup[] | undefined): GroupTree {
  const groups = list ?? NONE;
  let tree = trees.get(groups);
  if (!tree) trees.set(groups, (tree = makeTree(groups)));
  return tree;
}

function makeTree(groups: readonly MapGroup[]): GroupTree {
  const byId = new Map<string, MapGroup>();
  const of = new Map<string, MapGroup>();
  for (const g of groups) {
    if (!byId.has(g.id)) byId.set(g.id, g);
    for (const m of g.members) if (!of.has(m)) of.set(m, g);
  }
  const parent = new Map<string, MapGroup>();
  const broken: GroupTree['broken'][number][] = [];
  for (const g of groups) {
    if (g.in === undefined || byId.get(g.id) !== g) continue;
    const up = byId.get(g.in);
    if (up) parent.set(g.id, up);
    else broken.push({ group: g, in: g.in, why: 'missing' });
  }
  // A circle is opened at the first of its groups. (Each group is walked up from once: what is above a sound one is sound.)
  const sound = new Set<string>();
  for (const g of groups) {
    const walked = new Set<string>();
    let at: MapGroup | undefined = byId.get(g.id);
    while (at && !sound.has(at.id) && !walked.has(at.id)) {
      walked.add(at.id);
      at = parent.get(at.id);
    }
    if (at && walked.has(at.id) && !sound.has(at.id)) {
      const circle = new Set<string>();
      for (let c: MapGroup | undefined = at; c && !circle.has(c.id); c = parent.get(c.id)) circle.add(c.id);
      const first = groups.find((x) => circle.has(x.id))!;
      parent.delete(first.id);
      broken.push({ group: first, in: first.in!, why: 'circle' });
    }
    for (const id of walked) sound.add(id);
  }
  const children = new Map<string, MapGroup[]>();
  for (const g of groups) {
    const up = byId.get(g.id) === g ? parent.get(g.id) : undefined;
    if (up) children.set(up.id, [...(children.get(up.id) ?? []), g]);
  }
  broken.sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group));
  return { groups, byId, parent, children, of, broken };
}
