import { endJoin, pathJoins } from '../map/pathJoins.ts';
import { pathDrawn } from '../map/paths.ts';
import { MapPath as PathSchema, type MapDocument, type MapPath } from '../map/schema.ts';
import type { TerrainData } from '../map/terrain.ts';
import { DEFAULT_RACE, pathGeometry, trackPointAt } from '../map/track.ts';
import { hypot } from '../math.ts';
import type { EditCommand } from './commands.ts';
import { newId } from './ids.ts';

type PathPoint = MapPath['points'][number];

/** The map's paths as `after` (the Paths tool's every change, and a step list's): one undo step, or why one of them can't be. */
export function setPathsCommand(doc: MapDocument, after: readonly MapPath[]): EditCommand | { error: string } {
  for (const p of after) {
    const ok = PathSchema.safeParse(p);
    if (!ok.success) return { error: ok.error.issues[0]?.message ?? 'invalid path' };
  }
  return { kind: 'setPaths', before: doc.paths ?? null, after: after.length ? [...after] : null };
}

/** What a new path is drawn as: the Paths pane's choice, or the palette card (Shift+G) that opened the tool. */
export type PathKind = 'road' | 'race' | 'route' | 'river';
/** A new path of each kind: its uses, style, width, and whether it starts closed (a track is a circuit at once). */
export const NEW_PATHS: Readonly<Record<PathKind, Pick<MapPath, 'uses' | 'style' | 'width' | 'closed' | 'lay'>>> = {
  road: { uses: ['road'], style: 'dirt', width: 3, closed: false, lay: true },
  race: { uses: ['road', 'race'], style: 'asphalt', width: 12, closed: true, lay: true },
  route: { uses: ['route'], style: 'dirt', width: 3, closed: false, lay: false },
  // A river (terrain T5): 6 m of water, its bed gravel, carved at load from its first point down to its last.
  river: { uses: ['river'], style: 'gravel', width: 6, closed: false, lay: true },
};

/** A new path of a kind through these points; `look`: the style and width chosen for it (absent: the kind's own). */
export function newPath(kind: PathKind, points: readonly PathPoint[], look: Partial<Pick<MapPath, 'style' | 'width'>> = {}, id = newId(kind === 'road' ? 'path' : kind)): MapPath {
  const k = NEW_PATHS[kind];
  return PathSchema.parse({ ...k, id, points, style: look.style ?? k.style, width: look.width ?? k.width, ...(kind === 'race' ? { race: { ...DEFAULT_RACE } } : {}) });
}

/** A path with its point `index` at `at` (a point dragged). */
export const withPathPoint = (path: MapPath, index: number, at: PathPoint): MapPath => ({ ...path, points: path.points.map((q, i) => (i === index ? at : q)) });

/** A path with a new point before its point `index` (0: a new start; its number of points: a new end). */
export const withPathPointAdded = (path: MapPath, index: number, at: PathPoint): MapPath => ({ ...path, points: [...path.points.slice(0, index), at, ...path.points.slice(index)] });

/** A path without its point `index`, or null when it has only two (the path goes). A loop of three opens: two points can't stay a loop. */
export function withoutPathPoint(path: MapPath, index: number): MapPath | null {
  if (path.points.length <= 2) return null;
  return { ...path, closed: path.closed && path.points.length > 3, points: path.points.filter((_, i) => i !== index) };
}

/** A click this near one of a path's points (m) takes hold of that point: no new one goes in beside it. */
export const PATH_GRAB_M = 1;

/** Where a new point at (x, z) goes in the path (Shift-click): in the stretch it lies on, or null when the path doesn't pass near it. */
export function pathStretchAt(path: MapPath, x: number, z: number): number | null {
  const g = pathGeometry(path);
  const near = g.nearest(x, z, Math.max(3, path.width));
  if (!near) return null;
  const along = path.points.map((q) => g.nearest(q[0], q[2], 5)?.sample.s ?? 0);
  const index = along.findIndex((s, i) => i > 0 && s > near.sample.s);
  return index < 0 ? path.points.length : index;
}

/**
 * Where an open end of a path is joined to another (`on`) as the map is drawn: at that one's own `end`, or where the
 * path's middle comes to that one's edge. `path`: the path with its end put right `at` it.
 */
export interface PathEndJoin {
  on: MapPath;
  at: PathPoint;
  end: boolean;
  path: MapPath;
}

/**
 * What an end of a path (its point `index`) is joined to among the map's paths, by the very rule the map is drawn by
 * (map/pathJoins.ts): one within a metre of another path, or within half its own width. Null: it joins none, or is no open
 * end of a drawn path. `terrain`: the end put there sits on it. (Where the path, ending there, would be joined elsewhere or
 * not at all, its end stays where it is.)
 */
export function pathEndJoin(paths: readonly MapPath[], path: MapPath, index: number, terrain: TerrainData | null = null): PathEndJoin | null {
  const last = path.points.length - 1;
  const way = index === last ? 1 : index === 0 ? -1 : 0;
  if (!way || path.closed || !pathDrawn(path)) return null;
  // (An end in hand is near no other path most of the time: that is seen without working out a map's joins.)
  const [x, , z] = path.points[index]!;
  const other = path.points[last - index]!;
  const near = (q: MapPath): boolean => {
    if (q.id === path.id) return hypot(other[0] - x, other[2] - z) <= Math.max(1, path.width);
    return pathDrawn(q) && q.points.length > 1 && !!pathGeometry(q).nearest(x, z, q.width / 2 + Math.max(1, path.width / 2, q.width / 2) + 2);
  };
  if (![path, ...paths].some(near)) return null;
  const joined = (p: MapPath) => endJoin(p, way, pathJoins(paths.some((q) => q.id === p.id) ? paths.map((q) => (q.id === p.id ? p : q)) : [...paths, p]));
  const to = joined(path);
  if (!to) return null;
  const at = to.end ? to.at : trackPointAt(terrain, ...to.at);
  const put = withPathPoint(path, index, at);
  const then = joined(put);
  const stays = !!then && then.on.id === to.on.id && then.end === to.end && hypot(then.at[0] - at[0], then.at[2] - at[2]) < 0.3;
  return { on: to.on, at, end: to.end, path: stays ? put : path };
}

/** An end of a path that is joined to another (`on`), and where on that one: what it needs to come along when that one is moved (withFollowers). */
export interface PathFollower {
  id: string;
  /** Which of its ends (1: its last). */
  way: 1 | -1;
  on: string;
  /** Joined to that one's own end: which (its first or last point). Else the stretch between two of its points, and how far along that (0..1). */
  to: { end: 'first' | 'last' } | { stretch: number; part: number };
  /** Where the end is from there: along the way that one runs, and to its right, metres. (By its own end: east and north.) */
  off: [number, number];
}

/** How far along a path each of its points is, and (a loop) where its first comes round again. */
function pointsAlong(path: MapPath): number[] {
  const g = pathGeometry(path);
  const last = path.points.length - 1;
  let s = 0;
  const along = path.points.map((q, i) => (s = i === 0 ? 0 : i === last && !path.closed ? g.length : Math.max(s, g.nearest(q[0], q[2], 5)?.sample.s ?? s)));
  return path.closed ? [...along, g.length] : along;
}

/**
 * PATH-FOLLOW: the ends joined to path `id`, as the map is drawn (endJoin), those joined to these in their turn, and so
 * on, nearest first. Work this out before the path is moved.
 */
export function pathFollowers(paths: readonly MapPath[], id: string): PathFollower[] {
  const joins = pathJoins(paths);
  const joined = new Map<string, { q: MapPath; way: 1 | -1; at: PathPoint; end: boolean }[]>();
  for (const q of paths) {
    if (q.closed || q.points.length < 2 || !pathDrawn(q)) continue;
    for (const way of [-1, 1] as const) {
      const to = endJoin(q, way, joins);
      if (to && to.on.id !== q.id) joined.set(to.on.id, [...(joined.get(to.on.id) ?? []), { q, way, at: to.at, end: to.end }]);
    }
  }
  const out: PathFollower[] = [];
  const order = [id];
  // (`order` grows as it is gone through: one that came along brings those that end on it. Each is settled once.)
  for (let n = 0; n < order.length; n++) {
    const on = paths.find((q) => q.id === order[n]);
    if (!on) continue;
    let along: number[] | null = null;
    for (const { q, way, at, end } of joined.get(on.id) ?? []) {
      const was = order.indexOf(q.id);
      if (was >= 0 && was <= n) continue;
      if (was < 0) order.push(q.id);
      const [x, , z] = q.points[way > 0 ? q.points.length - 1 : 0]!;
      if (end) {
        const first = on.points[0]!;
        out.push({ id: q.id, way, on: on.id, to: { end: at[0] === first[0] && at[2] === first[2] ? 'first' : 'last' }, off: [x - at[0], z - at[2]] });
        continue;
      }
      const near = pathGeometry(on).nearest(x, z, on.width / 2 + Math.max(1, q.width / 2) + 3);
      if (!near) continue;
      const c = near.sample;
      along ??= pointsAlong(on);
      const past = along.findIndex((s) => s > c.s);
      const stretch = past < 0 ? along.length - 2 : Math.max(0, past - 1);
      const long = along[stretch + 1]! - along[stretch]!;
      out.push({ id: q.id, way, on: on.id, to: { stretch, part: long > 1e-6 ? (c.s - along[stretch]!) / long : 0 }, off: [(x - c.x) * c.dx + (z - c.z) * c.dz, (x - c.x) * c.dz - (z - c.z) * c.dx] });
    }
  }
  return out;
}

/** How far along a path from an end that is moved its points come along, in times as far as that end goes: less and less, so that its last metres keep their run and don't fold back on themselves. */
const FOLLOW_FADE = 3;

function withEndMoved(path: MapPath, index: number, dx: number, dz: number, terrain: TerrainData | null): MapPath {
  const along = pointsAlong(path);
  const reach = FOLLOW_FADE * hypot(dx, dz);
  const other = path.points.length - 1 - index;
  return {
    ...path,
    points: path.points.map((q, i) => {
      const k = i === index ? 1 : i === other ? 0 : 1 - Math.abs(along[i]! - along[index]!) / reach;
      return k > 0 ? trackPointAt(terrain, q[0] + dx * k, q[1], q[2] + dz * k) : q;
    }),
  };
}

/** The map's paths with `moved` in its place and its followers (pathFollowers, from before) at the same places of it as they were, on the ground. One whose place didn't move stays the path it was. */
export function withFollowers(paths: readonly MapPath[], moved: MapPath, followers: readonly PathFollower[], terrain: TerrainData | null = null): MapPath[] {
  const now = new Map(paths.map((q) => [q.id, q.id === moved.id ? moved : q] as const));
  const went = new Set([moved.id]);
  for (const f of followers) {
    const [q, on] = [now.get(f.id)!, now.get(f.on)!];
    if (!went.has(f.on)) continue;
    const index = f.way > 0 ? q.points.length - 1 : 0;
    const was = q.points[index]!;
    let [x, z] = f.off;
    if ('end' in f.to) {
      const e = on.points[f.to.end === 'first' ? 0 : on.points.length - 1]!;
      [x, z] = [e[0] + x, e[2] + z];
    } else {
      const along = pointsAlong(on);
      const { stretch, part } = f.to;
      const c = pathGeometry(on).at(along[stretch]! + (along[stretch + 1]! - along[stretch]!) * part);
      [x, z] = [c.x + c.dx * f.off[0] + c.dz * f.off[1], c.z + c.dz * f.off[0] - c.dx * f.off[1]];
      if (hypot(x - was[0], z - was[2]) >= 0.05) {
        // One that stopped a little short of the edge goes onto it, where it is drawn: coming in at another slant, the same gap could be more than the join spans.
        const side = Math.max(-on.width / 2, Math.min(on.width / 2, f.off[1]));
        [x, z] = [x + c.dz * (side - f.off[1]), z - c.dx * (side - f.off[1])];
      }
    }
    if (hypot(x - was[0], z - was[2]) < 0.05) continue;
    now.set(q.id, withEndMoved(q, index, x - was[0], z - was[2], terrain));
    went.add(q.id);
  }
  return paths.map((q) => now.get(q.id)!);
}

/** A path is never set shorter than this (m): two points this far apart still draw. */
export const PATH_MIN_LENGTH = 2;
const MAX_POINTS = 200;

const lengthOf = (path: MapPath, points: [number, number, number][]): number => pathGeometry({ ...path, points }).length;

/**
 * The path made `length` metres long (along its curve, as the Paths pane shows it) at its last point: shorter, it
 * ends where its own line was that far along (the points past there go); longer, it runs straight on from its end
 * (one more point; the last point is moved instead when it is only a little). `terrain`: the new end sits on it.
 * A loop has no end to move.
 */
export function pathWithLength(path: MapPath, length: number, terrain: TerrainData | null = null): MapPath | { error: string } {
  if (path.closed) return { error: 'a loop has no end to move: open it first' };
  if (!Number.isFinite(length) || length < PATH_MIN_LENGTH) return { error: `a path is at least ${PATH_MIN_LENGTH} m long` };
  const g = pathGeometry(path);
  if (Math.abs(g.length - length) < 0.05) return path;
  const pts = path.points;
  let kept: [number, number, number][];
  /** The new end is `base` + `dir` × d, d found below. */
  let base: [number, number, number];
  let dir: [number, number];
  let reach: number;
  if (length < g.length) {
    // Shorter: the points before the cut stay; the end goes on the line from the last of them to where the cut was.
    const along = pts.map((q, i) => (i === 0 ? 0 : (g.nearest(q[0], q[2], 8)?.sample.s ?? g.length)));
    let n = 1;
    while (n < pts.length - 1 && along[n]! < length - 0.5) n++;
    kept = pts.slice(0, n);
    const cut = g.at(length);
    base = kept[kept.length - 1]!;
    const dx = cut.x - base[0];
    const dz = cut.z - base[2];
    const l = Math.hypot(dx, dz);
    dir = l > 1e-6 ? [dx / l, dz / l] : [g.at(length).dx, g.at(length).dz];
    reach = l + length;
  } else {
    const end = g.at(g.length);
    const last = pts[pts.length - 1]!;
    const more = length - g.length;
    const prev = pts[pts.length - 2]!;
    // A little longer: the last point moves out. More than that: the path keeps its shape and gains a point.
    if (more < 2 || more < Math.hypot(last[0] - prev[0], last[2] - prev[2]) * 0.5) {
      kept = pts.slice(0, -1);
      base = prev;
      const dx = last[0] - prev[0];
      const dz = last[2] - prev[2];
      const l = Math.hypot(dx, dz) || 1;
      dir = [dx / l, dz / l];
      reach = l + more * 2 + 4;
    } else {
      if (pts.length >= MAX_POINTS) return { error: `a path has at most ${MAX_POINTS} points` };
      kept = [...pts];
      base = last;
      dir = [end.dx, end.dz];
      reach = more * 2 + 4;
    }
  }
  const endAt = (d: number): [number, number, number] => trackPointAt(terrain, base[0] + dir[0] * d, base[1], base[2] + dir[1] * d);
  // The curve's length grows with how far out the end is: halve the range until it is the length asked for.
  let lo = 0.25;
  let hi = Math.max(reach, 1);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    const l = lengthOf(path, [...kept, endAt(mid)]);
    if (Math.abs(l - length) < 0.02) {
      lo = hi = mid;
      break;
    }
    if (l < length) lo = mid;
    else hi = mid;
  }
  return { ...path, points: [...kept, endAt((lo + hi) / 2)] };
}
