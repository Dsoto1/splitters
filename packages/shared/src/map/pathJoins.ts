import type { MapDocument, MapPath } from './schema.ts';
import { PATH_LOOKS, ROAD_MIN_WIDTH, pathDrawLevels, pathDrawn, pathRoadTier } from './paths.ts';
import { JOIN_REACH, JOIN_STEP, UNDER, bentRows, drawnPoints, endKey, endsTogether, heldRows, lineOf, type Line, type LinePoint, type Place, type Seam } from './pathLines.ts';
import { endAtTunnels, pathTunnels, type PathTunnel, type RibbonPlan } from './pathTunnels.ts';
import { racePath } from './racePath.ts';
import { pathGeometry, pathRing, roadSurfaceY, trackGeometry } from './track.ts';
import { hypot } from '../math.ts';

/**
 * Where drawn paths run into one another, and where one bends tighter than it is wide
 * (docs/design/2026-12-24-path-junctions). All of it is worked out from the paths each time they change; nothing of it is
 * in a map's file, and a path that meets nothing and bends gently has the very ribbon it always had. An edit moves one
 * path: the others' lines and mouths stay the very same objects, which is quick and says whose ribbons stay (ribbonInputs).
 *
 * A path that ends on another's side opens into it in a mouth: its ribbon comes level with the other's along that one's
 * edge and stops there (never out at its far side), its two corners are rounded, and the other's edge line goes round them
 * into its own. Where two cross one goes on and the other has a mouth on each side of it: the street goes on, else the
 * road, else the walk, and of a kind the later one in the map's list. The race road always does; its kerbs stop at a mouth.
 */

/** Paths that meet at a finer angle than this run beside one another: the sine of 12° (written out: every browser reckons with the same number). */
const BESIDE = 0.20791169081775934;
/**
 * A joined ribbon goes down over its mouth to so much (m) under the other along that one's edge, more than two ribbons on the
 * same uneven ground may differ (ribbonTriangles.ts, FOLD_BEND); it runs on so far under it, and is this far down there.
 */
const EDGE_DIP = 0.015;
const UNDER_DIP = 0.03;
/** … and so much (m) deeper at the edge for each other path that comes in over it there: that one would lie at its very height. */
const CROWD_DIP = 0.012;
/** A rounded corner's pieces: so many, or one for so much (m) of it along the path, at most twice as many. */
const PIECES = 6;
const PIECE = 0.35;
/** A road's line along its middle ends this far (m) before the other road's edge. */
const MIDDLE_STOP = 0.3;
/** A street's edge line lies from so far (m) to so far inside its edge (a race road's own is broader and further in). */
export const EDGE_LINE = [0.3, 0.5] as const;

const apart = (a: Line['box'], b: Line['box'], by: number): boolean => a[0] > b[2] + by || b[0] > a[2] + by || a[1] > b[3] + by || b[1] > a[3] + by;

type Onto = { on: ReadonlySet<MapPath>; reach: number };

/** A place on a path's line that lies within another's ribbon: how far along it, and the piece of the other's line nearest to it. */
interface Within {
  on: Line;
  s: number;
  i: number;
}

/** How far (m) on from its end or back a path's line is looked at, one after another. */
function* gaps(reach: number): Generator<number> {
  for (let by = 0; by < reach; by += by < 1 ? 0.25 : by < 2 ? 0.5 : 1) {
    yield by;
    if (by) yield -by;
  }
  yield reach;
  yield -reach;
}

/**
 * What an open end runs into the side of, its line run straight on or cut back a little: of several the street before
 * the road before the walk, then the nearest. `onto`: paths by whose ends it is (endsTogether).
 */
function endOn(a: Line, way: 1 | -1, lines: readonly Line[], onto?: Onto): Within | null {
  const end = way > 0 ? a.to : a.from;
  const e = a.at(end);
  let best: (Within & { tier: number; gap: number }) | null = null;
  for (const on of lines) {
    const comes = !!onto?.on.has(on.path);
    const reach = comes ? onto!.reach : Math.max(JOIN_REACH, a.half);
    if (on === a || apart([e.x, e.z, e.x, e.z], on.box, reach)) continue;
    const least = on.near(e.x, e.z);
    if (Math.abs(least.off) > on.half + reach) continue;
    for (const gap of gaps(reach)) {
      const s = end + way * gap;
      const p = a.at(s);
      const near = on.near(p.x, p.z, least.i - 20, least.i + 20);
      if (near.past || Math.abs(near.off) > on.half || near.s < on.from || near.s > on.to || Math.abs(p.y - on.at(near.s).y) > JOIN_STEP) continue;
      const fine = Math.abs(p.dx * near.dz - p.dz * near.dx);
      // (Beside it, or at its very end: two ends that make a corner, not a mouth.)
      const wide = a.half / Math.max(fine, 1e-6);
      if (fine < BESIDE || (!on.loop && !comes && (near.s - on.first < wide || on.last - near.s < wide))) break;
      const tier = pathRoadTier(on.path);
      if (!best || tier > best.tier || (tier === best.tier && Math.abs(gap) < best.gap)) best = { on, s, i: near.i, tier, gap: Math.abs(gap) };
      break;
    }
  }
  return best;
}

/** The squares (m) the lines' pieces are looked up by. */
const CELL = 4;

/** Where the paths' lines cross one another (not an end that runs a little past another's middle): how far along each. */
function crossings(lines: readonly Line[]): { a: Line; s: number; i: number; b: Line; t: number; k: number }[] {
  const out: ReturnType<typeof crossings> = [];
  const cells = new Map<number, [Line, number][]>();
  const cell = (v: number) => Math.floor(v / CELL);
  const inside = (l: Line, s: number, wide: number) => l.loop || (s - l.first > wide && l.last - s > wide);
  for (const b of lines)
    for (let k = b.own[0]; k <= b.own[1]; k++) {
      const [p, q] = [b.pts[k]!, b.pts[k + 1]!];
      const [vx, vz] = [q.x - p.x, q.z - p.z];
      for (let x = cell(Math.min(p.x, q.x)); x <= cell(Math.max(p.x, q.x)); x++)
        for (let z = cell(Math.min(p.z, q.z)); z <= cell(Math.max(p.z, q.z)); z++) {
          const key = x * 65536 + z;
          const list = cells.get(key);
          if (!list) cells.set(key, [[b, k]]);
          for (const [a, i] of list ?? []) {
            if (a === b) continue;
            const [u, v] = [a.pts[i]!, a.pts[i + 1]!];
            const [wx, wz] = [v.x - u.x, v.z - u.z];
            const turn = wx * vz - wz * vx;
            if (Math.abs(turn) < 1e-9) continue;
            // (Once, where both lie in two squares: in the first of those.)
            if (Math.max(cell(Math.min(p.x, q.x)), cell(Math.min(u.x, v.x))) !== x || Math.max(cell(Math.min(p.z, q.z)), cell(Math.min(u.z, v.z))) !== z) continue;
            const f = ((p.x - u.x) * vz - (p.z - u.z) * vx) / turn;
            const g = ((p.x - u.x) * wz - (p.z - u.z) * wx) / turn;
            // (Each piece with its first point, not its last.)
            if (f < 0 || f >= 1 || g < 0 || g >= 1) continue;
            const [s, t] = [u.s + (v.s - u.s) * f, p.s + (q.s - p.s) * g];
            const fine = Math.abs(turn) / (hypot(wx, wz) * hypot(vx, vz));
            if (fine > BESIDE && inside(a, s, b.half / fine) && inside(b, t, a.half / fine) && Math.abs(a.at(s).y - b.at(t).y) <= JOIN_STEP) out.push({ a, s, i, b, t, k });
          }
          list?.push([b, k]);
        }
    }
  return out;
}

/** One of a mouth's corners: the rounded edge from where the path's own edge leaves its way to where it reaches the other's. */
interface Corner {
  /** Where along the path it begins, and where along the other it ends. */
  from: number;
  to: number;
  /** Its places from the path's edge (0) to the other's (1), `inset` (m) into the paving. */
  at(u: number, inset: number): { x: number; z: number };
  /** How much is left there of its way to the other's edge (1 at its beginning, 0 at its end), and how much it has made of its way out along that. */
  way(u: number): readonly [number, number];
}

/** A place where a path runs in under another's edge. */
interface Mouth {
  /** Which way along the path the other lies: 1 towards its last point. */
  way: 1 | -1;
  on: MapPath;
  /** The path that goes on from the other's end by there (pathLines.ts, Seam). */
  also?: MapPath;
  /** The corners at its left edge and at its right. */
  corners: readonly [Corner, Corner];
  /** Where along the path its middle comes to the other's edge. */
  s: number;
  /** How far (m) back along the path from there the two are near one another. */
  beside: number;
  /** Where along the path its line `off` to its right comes to the other's edge. */
  meets(off: number): number;
  /** A place on the other's edge: `f` of the way from the left corner's end to the right one's. */
  edge(f: number): { x: number; z: number };
  /** The way in under the other from a place on its edge. */
  inward(x: number, z: number): { dx: number; dz: number };
  /** How many pieces its corners are drawn in. */
  pieces: number;
}

/** An opening in a road's edge, on its left (-1) or its right (1), between the two corners of another path's mouth (`first`, `last` along it; `of`: that path's id). */
interface Opening {
  of: string;
  side: 1 | -1;
  first: Corner;
  last: Corner;
  pieces: number;
  /** The edge line opens there, and goes round into the other road's: two streets. A race road's kerb stops for every path. */
  lines?: boolean;
}

export interface PathJoins {
  /** Each path's mouths, by its id: one at an end that is joined to another path, two where it runs under one. */
  mouths: ReadonlyMap<string, readonly (readonly [Mouth] | readonly [Mouth, Mouth])[]>;
  /** Where a road's edge lines open for others' mouths, and a race road's kerbs, by its id. */
  opens: ReadonlyMap<string, readonly Opening[]>;
  /** The other paths (their ids) that come in at the same stretch of the same edge as a mouth. */
  crowds: ReadonlyMap<Mouth, readonly string[]>;
  /** The lines of those paths, by id, that are drawn as one with another at an end, or run on for one that ends by theirs (pathLines.ts, endsTogether). */
  lines: ReadonlyMap<string, Line>;
  /**
   * How the paving and the dashes of those of one style go on from one to the next, by id: a place `s` along the path is
   * `way` × s + `by` along the first of them, whose half width is `half`.
   */
  phases: ReadonlyMap<string, { way: 1 | -1; by: number; half: number }>;
}

const NONE: PathJoins = { mouths: new Map(), opens: new Map(), crowds: new Map(), lines: new Map(), phases: new Map() };
const lineIn = (p: MapPath, joins: PathJoins): Line => joins.lines.get(p.id) ?? lineOf(p);
const joinsOf = new WeakMap<readonly MapPath[], PathJoins>();

/** An asphalt road wide enough for its lines (pathMeshes.ts). */
const lined = (p: MapPath): boolean => PATH_LOOKS[p.style].lines && p.width >= ROAD_MIN_WIDTH;

/** The joins of a map's drawn paths (kept for a list of paths; an edit makes a new one). */
export function pathJoins(paths: readonly MapPath[] | null | undefined): PathJoins {
  if (!paths?.length) return NONE;
  let joins = joinsOf.get(paths);
  if (!joins) joinsOf.set(paths, (joins = findJoins(paths)));
  return joins;
}

function findJoins(paths: readonly MapPath[]): PathJoins {
  const race = racePath({ paths });
  const alone = paths.filter((p) => p.points.length >= 2 && pathDrawn(p) && p !== race).map(lineOf);
  // (The race road is drawn by itself, whole: others open into it, it into none.)
  const whole = race && pathDrawn(race) ? [lineOf(race)] : [];
  const { lines, ends } = together(alone, whole);
  const mouths = new Map<string, (readonly [Mouth] | readonly [Mouth, Mouth])[]>();
  const opens = new Map<string, Opening[]>();
  const found: Join[] = [];
  for (const line of lines) for (const e of ends.get(line) ?? []) if (e) found.push(joinOf(line, e.at.on, [e.m]));
  // Two that cross: one opens into the other on both of its sides.
  for (const { a, s, i, b, t, k } of crossings([...lines, ...whole])) {
    const [low, at]: [Line, Within] = pathRoadTier(a.path) > pathRoadTier(b.path) ? [b, { on: a, s: t, i }] : [a, { on: b, s, i: k }];
    const [one, two] = [mouthOf(low, 1, at), mouthOf(low, -1, at)];
    if (!one || !two || one.open.side === two.open.side) continue;
    // (Not where a closed path has its first point in there: its ribbon begins and ends at it.)
    const j = joinOf(low, at.on, [one, two]);
    if (low.loop && (j.cut[0] < 2 || j.cut[1] > low.long - 2)) continue;
    // (Nor across a bend tighter than it is wide, which has only one side there.)
    if (!at.on.tight().some((t) => meet([t - at.on.half, t + at.on.half], j.side, at.on))) found.push(j);
  }
  // What of a path's side a join takes up, and of the one's that goes on from its end.
  const views = new Map(lines.map((line) => [line.path, line]));
  const onto = (on: Line, side: Join['side']): [Line, Join['side']][] => [[on, side], ...on.seams.filter((m) => side[m.way > 0 ? 1 : 0] * m.way > m.s * m.way).map((m): [Line, Join['side']] => [views.get(m.with)!, [m.at + m.turn * (side[m.turn > 0 ? 0 : 1] - m.s), m.at + m.turn * (side[m.turn > 0 ? 1 : 0] - m.s)]])];
  // A path is cut only where the one it meets is whole, and once at a place: of joins in one another's way the greater
  // road's stands, else the first in the map's list, and the other two paths lie one over the other.
  const kept: Join[] = [];
  const inWay = (k: Join, j: Join) => onto(j.on, j.side).some(([on, side]) => on === k.line && meet(k.cut, side, on));
  for (const j of found.sort((a, b) => pathRoadTier(b.line.path) - pathRoadTier(a.line.path))) {
    if (kept.some((k) => (k.line === j.line && meet(k.cut, j.cut, k.line)) || inWay(k, j) || inWay(j, k))) continue;
    kept.push(j);
    const { id } = j.line.path;
    mouths.set(id, [...(mouths.get(id) ?? []), j.made.map((m) => m.mouth) as unknown as readonly [Mouth]]);
    for (const { open } of j.made)
      for (const [on, o] of [[j.on, open] as const, ...j.on.seams.filter((m) => Math.max((open.first.to - m.s) * m.way, (open.last.to - m.s) * m.way) > 0).map((m) => [views.get(m.with)!, beyond(open, m)] as const)]) {
        const lines = lined(j.line.path) && lined(on.path);
        if (lines || on.path === race) opens.set(on.path.id, [...(opens.get(on.path.id) ?? []), { ...o, lines }]);
      }
  }
  const crowds = new Map<Mouth, string[]>();
  const edges = ({ on }: Join, { side, first, last }: Opening) => onto(on, [first.to, first.to + on.round(last.to - first.to)]).map(([l, by], k) => ({ l, by, side: k && on.seams.find((m) => views.get(m.with) === l)!.turn < 0 ? -side : side }));
  for (const j of kept)
    for (const { mouth, open } of j.made) {
      const mine = edges(j, open);
      const others = kept.filter((k) => k.line !== j.line && k.made.some((m) => edges(k, m.open).some((o) => mine.some((e) => e.l === o.l && e.side === o.side && meet(e.by, o.by, e.l)))));
      if (others.length) crowds.set(mouth, others.map((k) => k.line.path.id));
    }
  return { mouths, opens, crowds, lines: new Map(lines.filter((line, i) => line !== alone[i]).map((line) => [line.path.id, line])), phases: phasesOf(lines, views) };
}

function phasesOf(lines: readonly Line[], views: ReadonlyMap<MapPath, Line>): PathJoins['phases'] {
  const out = new Map<string, { way: 1 | -1; by: number; half: number }>();
  for (const first of lines) {
    if (!first.seams.length || out.has(first.path.id)) continue;
    out.set(first.path.id, { way: 1, by: 0, half: first.half });
    for (const todo = [first]; todo.length; ) {
      const line = todo.pop()!;
      const { way, by, half } = out.get(line.path.id)!;
      for (const m of line.seams) {
        if (m.with.style !== line.path.style || out.has(m.with.id)) continue;
        out.set(m.with.id, { way: (way * m.turn) as 1 | -1, by: way * (m.s - m.turn * m.at) + by, half });
        todo.push(views.get(m.with)!);
      }
    }
  }
  return out;
}

/** An opening as the path beyond a seam has it. */
function beyond(open: Opening, m: Seam): Opening {
  const [first, last] = [open.first, open.last].map((c): Corner => ({ ...c, to: m.at + m.turn * (c.to - m.s) })) as [Corner, Corner];
  return { ...open, side: (open.side * m.turn) as 1 | -1, first: m.turn > 0 ? first : last, last: m.turn > 0 ? last : first };
}

/** What each open end of a path runs into: the place, and its mouth there. */
type EndMouth = { at: Within; m: { mouth: Mouth; open: Opening } } | null;
function endMouths(line: Line, lines: readonly Line[], onto?: ReadonlyMap<string, Onto>): readonly [EndMouth, EndMouth] {
  if (line.loop) return [null, null];
  const ends = ([-1, 1] as const).map((way): EndMouth => {
    const at = line.seams.some((m) => m.way === way) ? null : endOn(line, way, lines, onto?.get(endKey(line.path, way)));
    const m = at && mouthOf(line, way, at);
    return m && { at, m };
  }) as [EndMouth, EndMouth];
  // (A short way from one road to the next: its corners share what lies between the two.)
  const [a, b] = ends.map((e) => e && [-1, 0, 1].map((k) => e.m.mouth.meets(k * line.half)));
  if (a && b && Math.max(...ends[0]!.m.mouth.corners.map((c) => c.from)) >= Math.min(...ends[1]!.m.mouth.corners.map((c) => c.from))) {
    const room = (Math.min(...b) - Math.max(...a)) * 0.49;
    for (const [k, way] of [[0, -1], [1, 1]] as const) {
      const m = mouthOf(line, way, ends[k]!.at, room);
      ends[k] = m && { at: ends[k]!.at, m };
    }
  }
  return ends;
}

/** The paths' lines as they are drawn (endsTogether), and what their ends run into: one another's sides, or those of the `whole` ones that are drawn by themselves. */
function together(alone: readonly Line[], whole: readonly Line[]): { lines: readonly Line[]; ends: ReadonlyMap<Line, readonly EndMouth[]> } {
  const ends = new Map(alone.map((line) => [line, endMouths(line, [...alone, ...whole])]));
  const but = new Set<string>();
  for (let tries = 0; tries < 5; tries++) {
    const as = endsTogether(alone, (line, way) => ends.get(line)![way > 0 ? 1 : 0]?.at.on.path ?? null, but);
    if (!as) break;
    // (An end on the side of a path that now leaves its line a little earlier: it follows that.)
    const onto = new Map(as.onto);
    for (const [line, two] of ends)
      two.forEach((e, k) => {
        const seams = (e && as.lines[alone.indexOf(e.at.on)]?.seams) || [];
        const key = endKey(line.path, k ? 1 : -1);
        if (seams.length && !onto.has(key)) onto.set(key, { on: new Set([e!.at.on.path, ...seams.map((m) => m.with)]), reach: Math.max(JOIN_REACH, line.half) + e!.at.on.half });
      });
    const now = new Map(as.lines.map((line) => [line, endMouths(line, [...as.lines, ...whole], onto)]));
    // Those that come to nothing stay as they are: arms that never meet along a line, an end that finds no side to come in at.
    const bad = as.pairs.filter(({ key, less }) => {
      if (less) return !now.get(as.lines[alone.indexOf(less.line)]!)![less.way > 0 ? 1 : 0];
      return as.lines.some((line) => line.seams.some((m) => m.key === key && line.tight().some((t) => Math.abs(t - m.s) < m.beside) && !bentRows(line, -line.half, line.half, 2)));
    });
    if (!bad.length) return { lines: as.lines, ends: now };
    for (const { key } of bad) but.add(key);
  }
  return { lines: alone, ends };
}

/** Two paths joined: the stretch of the one that is taken out of it, and the stretch of the other's line it comes to. */
interface Join {
  line: Line;
  on: Line;
  made: readonly { mouth: Mouth; open: Opening }[];
  cut: readonly [number, number];
  side: readonly [number, number];
}
function joinOf(line: Line, on: Line, made: Join['made']): Join {
  const corners = made.flatMap((m) => [...m.mouth.corners]);
  const [from, to] = [corners.map((c) => c.from), corners.map((c) => c.to)];
  const { way } = made[0]!.mouth;
  // (On a closed path: about one of them, whichever way round.)
  const by = to.map((t) => to[0]! + on.round(t - to[0]!));
  return { line, on, made, cut: made.length > 1 ? [Math.min(...from), Math.max(...from)] : way > 0 ? [Math.min(...from), Infinity] : [-Infinity, Math.max(...from)], side: [Math.min(...by), Math.max(...by)] };
}
/** Whether two stretches of a path share something (on a closed one, round past its first point too). */
const meet = (a: Join['cut'], b: Join['cut'], on: Line): boolean => (on.loop ? [-on.long, 0, on.long] : [0]).some((by) => a[0] < b[1] + by && b[0] + by < a[1]);

/** A path's mouth in another's side, the very same one as long as the two lines are (findMouth). */
function mouthOf(line: Line, way: 1 | -1, at: Within, most = Infinity): ReturnType<typeof findMouth> {
  let on = mouths.get(line);
  if (!on) mouths.set(line, (on = new WeakMap()));
  let list = on.get(at.on);
  if (!list) on.set(at.on, (list = new Map()));
  const key = `${way} ${at.s} ${at.i} ${most}`;
  let m = list.get(key);
  if (m === undefined) list.set(key, (m = findMouth(line, way, at, most)));
  return m;
}
const mouths = new WeakMap<Line, WeakMap<Line, Map<string, ReturnType<typeof findMouth>>>>();

/**
 * The mouth of a path in another's side, back along its line from a place within that one's ribbon. Null where it has
 * none: it lies all within the other, or comes out past its end. `most`: how long (m) its corners may be along it.
 */
function findMouth(line: Line, way: 1 | -1, { on, s, i }: Within, most: number): { mouth: Mouth; open: Opening } | null {
  // (A long path's far parts are no nearer.)
  const place = (x: number, z: number) => on.near(x, z, i - 45, i + 45);
  // Back along the path's line until it is out of the other's ribbon.
  const back = s;
  let n = place(line.at(s).x, line.at(s).z);
  while (Math.abs(n.off) <= on.half) {
    s -= way * 0.25;
    if (Math.abs(back - s) > 8 * on.half + 4 || (!line.loop && (way > 0 ? s < line.from : s > line.to))) return null;
    n = place(line.at(s).x, line.at(s).z);
  }
  const side: 1 | -1 = n.off > 0 ? 1 : -1;
  const out = (at: number, off: number) => {
    const p = line.at(at, off);
    return side * place(p.x, p.z).off - on.half;
  };
  const start = s;
  const m0 = line.at(start);
  const fine = Math.max(BESIDE, Math.abs(m0.dx * n.dz - m0.dz * n.dx));
  // (As far as it is to a straight edge at this angle, and half as much again.)
  const steps = Math.ceil(((1.5 * line.half * Math.sqrt(1 - fine * fine)) / fine + 2) / 0.25);
  const ends = new Map<number, number>();
  const meets = (off: number): number => {
    let s = ends.get(off);
    if (s === undefined) ends.set(off, (s = find(off)));
    return s;
  };
  const find = (off: number): number => {
    let a = start;
    const step = way * 0.25;
    let k = 0;
    if (out(a, off) > 0) for (; k < steps && out(a + step, off) > 0; k++) a += step;
    else for (; k < steps && out(a, off) <= 0; k++) a -= step;
    if (k === steps) return NaN;
    let b = a + step;
    for (let k = 0; k < 20; k++) {
      const mid = (a + b) / 2;
      if (out(mid, off) > 0) a = mid;
      else b = mid;
    }
    return b;
  };

  /** Whether the other's edge runs nearly straight from one place on it to another. */
  const straight = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(side * place((a.x + b.x) / 2, (a.z + b.z) / 2).off - on.half) < 0.15;
  // They come to the edge one after another along it: not some to one arm of a bend and some to the other, nor to its inside.
  const cols = Math.max(2, Math.ceil(2 * line.half));
  let was: { s: number; p: Place } | null = null;
  let along = 0;
  for (let c = 0; c <= cols; c++) {
    const off = 2 * line.half * (c / cols - 0.5);
    const t = meets(off);
    // (Nor far on past its own end: a wide path at a flat angle on a narrow one.)
    if (Number.isNaN(t) || (!line.loop && (way > 0 ? t - line.to : line.from - t) > on.half + 2 * line.half)) return null;
    const p = line.at(t, off);
    const q = place(p.x, p.z);
    if (q.past) return null;
    if (was) {
      const by = on.round(q.s - was.s);
      if (by * along < 0 || Math.abs(by) > 3 * hypot(p.x - was.p.x, p.z - was.p.z) + 0.3 || !straight(p, was.p)) return null;
      along = Math.sign(by) || along;
    }
    was = { s: q.s, p };
  }
  // The rounding takes half the narrower path's width of each edge, whatever the angle (a sharp corner gets a narrow nose, a
  // flat one a long, gentle curve), as far as both paths go on.
  const corner = Math.min(line.half, on.half);
  const [left, right] = ([-1, 1] as const).map((j): Corner | null => {
    const sT = meets(j * line.half);
    const t = line.at(sT, j * line.half);
    const q = place(t.x, t.z);
    if (q.past) return null;
    // Along the other's edge away from the path, and the angle of the ground between the two edges (the sine of half of it).
    const e = (q.dx * t.dz - q.dz * t.dx) * j > 0 ? 1 : -1;
    const angle = Math.sqrt(Math.max(0, 1 + way * e * (t.dx * q.dx + t.dz * q.dz)) / 2);
    const room = Math.min((way > 0 ? sT - line.from : line.to - sT) / 2, on.loop ? Infinity : e > 0 ? on.last - q.s : q.s - on.first);
    // (Nothing of the path left on this side of the edge: a short end that comes out beside the other.)
    if (room < 0) return null;
    let long = Math.min(corner, room, most);
    // (Less where that would be round a sharp bend of either: no edge of theirs runs there.)
    const edges = (by: number) => {
      const [a, b] = [line.at(sT - way * by, j * line.half), on.at(q.s + e * by, side * on.half)];
      const i = line.index(sT - way * by);
      return Math.abs(line.near(a.x, a.z, i - 45, i + 45).off) > line.half - 0.03 && Math.abs(place(b.x, b.z).off) > on.half - 0.03 && straight(t, b);
    };
    while (long >= 0.2 && !edges(long)) long /= 2;
    if (long < 0.2) long = 0;
    const a = line.at(sT - way * long, j * line.half);
    // (Not rounded: right where the two edges meet, which at a bend isn't square to the other's line.)
    const b = { ...on.at(q.s + e * long, side * on.half), ...(long ? {} : { x: t.x, z: t.z }) };
    const bow = ((4 / 3) * angle) / (1 + angle);
    const h = bow * long;
    const [c, d] = [{ x: a.x + a.dx * way * h, z: a.z + a.dz * way * h }, { x: b.x - b.dx * e * h, z: b.z - b.dz * e * h }];
    const left = (u: number) => (1 - u) * (1 - u) * (1 - u + 3 * u * (1 - bow));
    return {
      from: sT - way * long,
      to: q.s + e * long,
      way: (u) => [left(u), left(1 - u)],
      at(u, inset) {
        const v = 1 - u;
        const mix = (k: 'x' | 'z') => v * v * v * a[k] + 3 * v * v * u * c[k] + 3 * v * u * u * d[k] + u * u * u * b[k];
        let [tx, tz] = [0, 0];
        for (const [p, r, w] of [[a, c, v * v], [c, d, 2 * v * u], [d, b, u * u]] as const) [tx, tz] = [tx + (r.x - p.x) * w, tz + (r.z - p.z) * w];
        if (hypot(tx, tz) < 1e-6) [tx, tz] = u < 0.5 ? [a.dx * way, a.dz * way] : [-b.dx * e, -b.dz * e];
        const l = hypot(tx, tz);
        // Into the paving: to the left of the right edge as it runs to the other path.
        const w = (way * j * inset) / l;
        return { x: mix('x') - tz * w, z: mix('z') + tx * w };
      },
    };
  });
  if (!left || !right) return null;
  // (Nor does it open where it bends that tightly itself.)
  const [first, last] = [Math.min(left.from, right.from, meets(-line.half), meets(line.half)) - 1, Math.max(left.from, right.from, meets(-line.half), meets(line.half)) + 1];
  if (line.tight().some((t) => t > first && t < last)) return null;
  const middle = meets(0);
  const m = line.at(middle);
  const e = place(m.x, m.z);
  const long = Math.max(Math.abs(left.from - meets(-line.half)), Math.abs(right.from - meets(line.half)));
  const pieces = Math.min(2 * PIECES, Math.max(PIECES, Math.ceil(long / PIECE)));
  const beside = (line.half + on.half + 2 * corner + 1) / Math.max(BESIDE, Math.abs(m.dx * e.dz - m.dz * e.dx)) + 1;
  const [one, two] = on.round(right.to - left.to) > 0 ? [left, right] : [right, left];
  const mouth: Mouth = {
    way,
    pieces,
    on: on.path,
    also: on.seams.find((m) => one.to - beside < m.s && two.to + beside > m.s)?.with,
    corners: [left, right],
    s: middle,
    beside,
    meets,
    edge: (f) => on.at(left.to + on.round(right.to - left.to) * f, side * on.half),
    inward: (x, z) => {
      const q = place(x, z);
      return { dx: -q.dz * side, dz: q.dx * side };
    },
  };
  return { mouth, open: { of: line.path.id, side, first: one, last: two, pieces } };
}

/**
 * The path one of a path's open ends is joined to (`way` 1: its last), and the place: that one's own `end` where the
 * two go on into one another, else where its middle comes to that one's edge. Null: it is joined to none.
 */
export function endJoin(p: MapPath, way: 1 | -1, joins: PathJoins): { on: MapPath; at: MapPath['points'][number]; end: boolean } | null {
  const line = lineIn(p, joins);
  const seam = line.seams.find((m) => m.way === way);
  if (seam) return { on: seam.with, at: seam.turn * way < 0 ? seam.with.points.at(-1)! : seam.with.points[0]!, end: true };
  const m = joins.mouths.get(p.id)?.find(([one, two]) => !two && one.way === way)?.[0];
  if (!m) return null;
  const { x, y, z } = line.at(m.s);
  return { on: m.on, at: [x, y, z], end: false };
}

/**
 * A path's paving at its mouths, beyond its own last rows: the outline of each (round its two corners, and between them
 * the other's edge), how high its line runs there, and which path it opens into.
 */
export function mouthGrounds(p: MapPath, joins: PathJoins): { on: string; y: number; ring: { x: number; z: number }[] }[] {
  const line = lineIn(p, joins);
  return (joins.mouths.get(p.id) ?? []).flat().map((m) => {
    // (From the path's own end, where its mouth lies on from that.)
    const [left, right] = m.corners.map((c, k) => [line.at(m.way > 0 ? Math.min(c.from, line.to) : Math.max(c.from, line.from), (k ? 1 : -1) * line.half), ...Array.from({ length: 9 }, (_, u) => c.at(u / 8, 0))]);
    return { on: m.on.id, y: line.at(m.s).y, ring: [...left!, ...right!.reverse()] };
  });
}

/** Whether a race road's kerb stops for another path's mouth so far along it, on its left (`side` -1) or its right (1). */
export function kerbStops(p: MapPath, joins: PathJoins, s: number, side: number): boolean {
  return (joins.opens.get(p.id) ?? []).some((o) => o.side === side && meet([s, s], [o.first.to, o.last.to], lineIn(p, joins)));
}

/** A path as far as it is drawn: places on it and how far (m) its ribbon reaches round each, in stretches with their bounds. */
interface LaidOut {
  box: Line['box'];
  mouths: readonly Mouth[];
  /** Whether nothing of it is drawn there, `off` to its right: past its mouth, or where it goes on into another path. */
  hidden(s: number, off: number): boolean;
  runs: { box: Line['box']; pts: Spot[] }[];
}
interface Spot {
  x: number;
  z: number;
  s: number;
  half: number;
}
const RUN = 12;
const laidOuts = new WeakMap<PathJoins, Map<MapPath, LaidOut>>();
/** What a line was last laid out as, and which of those lie over which: the same again while its mouths are the same ones. */
const lastLaid = new WeakMap<Line, LaidOut>();
const overs = new WeakMap<LaidOut, WeakMap<LaidOut, boolean>>();

function boundsOf(pts: readonly Spot[]): Line['box'] {
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const q of pts) [x0, z0, x1, z1] = [Math.min(x0, q.x - q.half), Math.min(z0, q.z - q.half), Math.max(x1, q.x + q.half), Math.max(z1, q.z + q.half)];
  return [x0, z0, x1, z1];
}

function laidOut(p: MapPath, joins: PathJoins): LaidOut {
  let of = laidOuts.get(joins);
  if (!of) laidOuts.set(joins, (of = new Map()));
  let out = of.get(p);
  if (!out) {
    const half = p.width / 2;
    const list = joins.mouths.get(p.id) ?? [];
    const mouths = list.flat();
    const line = joins.lines.get(p.id);
    const was = lastLaid.get(lineIn(p, joins));
    if (was && was.mouths.length === mouths.length && was.mouths.every((m, i) => m === mouths[i])) {
      of.set(p, was);
      return was;
    }
    const end = (m: Mouth, off: number) => m.s + ((m.meets(off < 0 ? -half : half) - m.s) * Math.abs(off)) / half;
    const hidden = (s: number, off: number) => list.some(([one, two]) => (two ? s > end(one, off) && s < end(two, off) : (s - end(one, off)) * one.way > 0)) || (!!line && (s < line.from || s > line.to));
    const pts: Spot[] = (line?.pts ?? pathGeometry(p).samples).filter((q) => !hidden(q.s, 0)).map((q: LinePoint) => ({ x: q.x, z: q.z, s: q.s, half: q.half ?? half }));
    // The rounded corners reach out beside it.
    for (const m of mouths) for (const c of m.corners) for (const u of [0.5, 0.8, 1]) pts.push({ ...c.at(u, 0), s: m.s, half: 0 });
    const runs = Array.from({ length: Math.ceil(pts.length / RUN) }, (_, k) => pts.slice(k * RUN, (k + 1) * RUN)).map((run) => ({ box: boundsOf(run), pts: run }));
    of.set(p, (out = { box: boundsOf(pts), mouths, hidden, runs }));
    lastLaid.set(lineIn(p, joins), out);
  }
  return out;
}

/**
 * Whether two drawn paths' ribbons lie over one another (or so near that they might) anywhere but where one has its mouth
 * in the other's side or goes on into it: then one is drawn a step over the other all along (pathDrawLevels).
 */
export function pathsOverlap(a: MapPath, b: MapPath, joins: PathJoins): boolean {
  const [p, q] = [laidOut(a, joins), laidOut(b, joins)];
  if (apart(p.box, q.box, 0)) return false;
  let known = overs.get(p);
  if (!known) overs.set(p, (known = new WeakMap()));
  let lies = known.get(q);
  if (lies === undefined) known.set(q, (lies = overlap(a, p, b, q, joins)));
  return lies;
}

function overlap(a: MapPath, p: LaidOut, b: MapPath, q: LaidOut, joins: PathJoins): boolean {
  // On its way to its mouth in the other's side a path only comes near it (unless it runs over another part of it there).
  const [mine, theirs] = [p.mouths.filter((m) => m.on === b || m.also === b), q.mouths.filter((m) => m.on === a || m.also === a)];
  const over = (low: MapPath, from: LaidOut, ways: readonly Mouth[], high: MapPath, to: LaidOut): boolean => {
    const [line, on] = [lineIn(low, joins), lineIn(high, joins)];
    return ways.some((m) =>
      [-0.97, 0, 0.97].some((f) => {
        const end = m.meets(f * line.half) - m.way * 0.3;
        return from.runs.some((r) =>
          r.pts.some((v) => {
            if (!v.half || Math.abs(v.s - m.s) >= m.beside || (end - v.s) * m.way < 0) return false;
            const at = line.at(v.s, f * line.half);
            const n = on.near(at.x, at.z);
            return !n.past && Math.abs(n.off) < on.half - 0.1 && !to.hidden(n.s, n.off);
          }),
        );
      }),
    );
  };
  if (over(a, p, mine, b, q) || over(b, q, theirs, a, p)) return true;
  const there = (v: Spot, ways: readonly Mouth[]) => ways.some((m) => Math.abs(v.s - m.s) < m.beside);
  // (Nor do the two arms of the bend they make.)
  const seams = lineIn(a, joins).seams.filter((m) => m.with === b);
  const arms = (v: Spot, w: Spot) => seams.some((m) => Math.abs(v.s - m.s) + Math.abs(w.s - m.at) < 2 * m.beside);
  for (const r of p.runs)
    for (const o of q.runs) {
      if (apart(r.box, o.box, 1)) continue;
      for (const v of r.pts) {
        if (there(v, mine)) continue;
        // Points are up to 2 m apart: a metre of slack so ribbons that just touch count.
        for (const w of o.pts) if ((v.x - w.x) ** 2 + (v.z - w.z) ** 2 < (v.half + w.half + 1) ** 2 && !there(w, theirs) && !arms(v, w)) return true;
      }
    }
  return false;
}

/** What a ribbon is: the paving itself, an edge line, the line along the middle, or a race road's kerb. */
export type RibbonPart = 'paving' | 'edge' | 'middle' | 'kerb';

interface Row {
  /** x and z of each point across it. */
  at: number[];
  s: number;
  y: number;
  along: number[];
  /** The column each point stands for (a rounded corner's lie beyond them). */
  col: number[];
  /** How far (m) it lies over the height its path is drawn at. */
  up: number;
  /** Only on the way from the path's own rows to the mouth: left out where another mouth of the path is as near. */
  way?: true;
}

/** Over how much (m) of its length a path comes to the height of the one it goes on into. */
const EASE = 1.5;

/**
 * A path's ribbon between `from` and `to` (m to the right of its line) as it is drawn: a row for each point of the line,
 * or more of them where it bends tighter than it is wide (pathLines.ts), ended at the mouths of the `tunnels` it runs through, with its
 * mouths in other paths and theirs in it, and gone on into the path it is drawn as one with. `lift`: how high over the
 * ground each path is drawn (pathDrawLevels), so that it comes level with those; `y`: its line's own height at each row.
 */
export function pathRibbon(p: MapPath, joins: PathJoins, lift: (id: string) => number, tunnels: readonly PathTunnel[], from: number, to: number, cols: number, part: RibbonPart): { plan: RibbonPlan; y: number[] } {
  const line = lineIn(p, joins);
  const rows = (tunnels.length ? null : bentRows(line, from, to, cols)) ?? heldRows(line, from, to, cols);
  const joined = joinedPlan(p, line, joins, lift, endAtTunnels(rows, tunnels, p.width), rows.y, from, to, part);
  return line.seams.length ? asOne(line, joins, lift, joined, part) : joined;
}

/**
 * All that a path's ribbons are made from (pathRibbon; not the tunnels it runs through, nor the ground they are laid on):
 * where two of these lists hold the very same things, they come out the same. MapMaker keeps those of every path an
 * edit doesn't change so.
 */
export function ribbonInputs(p: MapPath, joins: PathJoins, lift: (id: string) => number): readonly unknown[] {
  const line = lineIn(p, joins);
  const phase = joins.phases.get(p.id);
  const mouths = joins.mouths.get(p.id) ?? [];
  const opens = joins.opens.get(p.id) ?? [];
  return [
    line, lift(p.id), phase?.way, phase?.by, phase?.half,
    ...line.seams.map((m) => lift(m.with.id)),
    mouths.length, ...mouths.flatMap((l) => [l.length, ...l.flatMap((m) => [m, riseOf(m, p, lift), dipOf(m, p, joins, lift)])]),
    opens.length, ...opens.flatMap((o) => [o.side, o.pieces, o.lines, lift(o.of), ...[o.first, o.last].flatMap((c) => [c.at, c.to])]),
  ];
}
/** How much higher than a path the one is drawn that its mouth lies in (of two that go on into one another the lower). */
const riseOf = (m: Mouth, p: MapPath, lift: (id: string) => number): number => Math.min(...[m.on, ...(m.also ? [m.also] : [])].map((o) => lift(o.id))) - lift(p.id);
/** How far (m) under that one's edge its paving comes to it. */
const dipOf = (m: Mouth, p: MapPath, joins: PathJoins, lift: (id: string) => number): number => Math.min(UNDER_DIP, EDGE_DIP + CROWD_DIP * (joins.crowds.get(m) ?? []).filter((id) => lift(id) > lift(p.id)).length);

/**
 * The race road as strips to draw (as the race tracks always were: rows straight across at each point of its line),
 * `cols + 1` points across from the left edge to the right (x, y, z), following the ground, up to the mouths of the
 * tunnels it runs through; its edge lines and its kerbs (a narrow strip just outside each edge) open where others come in.
 */
export function roadStrip(map: MapDocument, from: number, to: number, cols: number, lift = 0.06, part: RibbonPart = 'paving'): RibbonPlan {
  const [g, race] = [trackGeometry(map), racePath(map)];
  if (!g || !race) return { rows: [], s: [] };
  const ring = pathRing(g);
  const across = Array.from({ length: cols + 1 }, (_, c) => from + ((to - from) * c) / cols);
  const rows = { rows: ring.map((p) => across.flatMap((off) => [p.x + p.dz * off, p.z - p.dx * off])), s: ring.map((p) => p.s) };
  const drawnAt = (id: string) => pathDrawLevels(map.paths).get(id)?.lift ?? 0;
  const { plan, y } = joinedPlan(race, lineOf(race), pathJoins(map.paths), drawnAt, endAtTunnels(rows, pathTunnels(ring, map.terrain), g.width), ring.map((p) => p.y), from, to, part);
  return { ...plan, rows: plan.rows.map((row, r) => row.flatMap((x, i) => (i % 2 ? [] : [x, roadSurfaceY(map.terrain, x, row[i + 1]!, y[r]!) + lift + (plan.up?.[r] ?? 0), row[i + 1]!]))) };
}

/** A path's points as its ribbons have them (pathTunnels wants them). */
export const drawnLine = (p: MapPath, joins: PathJoins): readonly LinePoint[] => drawnPoints(lineIn(p, joins));

/**
 * A ribbon where its path goes on into others: up to the row the two share, at one height there, and one of them on
 * under the other; its paving and its dashes as on the path they go on from.
 */
function asOne(line: Line, joins: PathJoins, lift: (id: string) => number, { plan, y }: { plan: RibbonPlan; y: number[] }, part: RibbonPart): { plan: RibbonPlan; y: number[] } {
  const cols = plan.rows[0]!.length / 2 - 1;
  const up = plan.rows.map((_, r) => plan.up?.[r] ?? 0);
  let [a, b] = [0, plan.rows.length];
  for (const m of line.seams) {
    const rise = lift(m.with.id) - lift(line.path.id);
    const under = rise > 1e-9 || (rise > -1e-9 && m.under);
    const long = Math.min(EASE, (line.to - line.from) / 2);
    plan.s.forEach((s, r) => {
      const back = (m.s - s) * m.way;
      if (back < -1e-6) {
        // (Its last row lies under the other's end; none of its lines goes there, nor the paving of the one over it.)
        if (under && part === 'paving') up[r] = rise - UNDER_DIP;
        else if (m.way > 0) b = Math.min(b, r);
        else a = Math.max(a, r + 1);
      } else if (under && back < long) up[r]! += rise * eased(1 - back / long);
    });
  }
  const as = joins.phases.get(line.path.id) ?? { way: 1, by: 0, half: line.half };
  const along = (s: number) => as.way * s + as.by;
  const shift = ((as.half - line.half) * cols) / line.path.width;
  const all = Array.from({ length: cols + 1 }, (_, c) => c);
  const pick = <T>(list: readonly T[]) => list.slice(a, b);
  return {
    plan: {
      rows: pick(plan.rows),
      s: pick(plan.s).map(along),
      along: pick(plan.rows).map((_, r) => (plan.along?.[a + r] ?? all.map(() => plan.s[a + r]!)).map(along)),
      col: pick(plan.rows).map((_, r) => (plan.col?.[a + r] ?? all).map((c) => (as.way > 0 ? c : cols - c) + shift)),
      up: pick(up),
      gaps: new Set([...(plan.gaps ?? [])].map((r) => r - a).filter((r) => r >= 0 && r < b - a - 1)),
    },
    y: pick(y),
  };
}

/** A ribbon's rows (`plan`, and `y`: how high its line is at each) with its path's mouths and openings in them. */
function joinedPlan(p: MapPath, line: Line, joins: PathJoins, lift: (id: string) => number, plan: RibbonPlan, y: number[], from: number, to: number, part: RibbonPart): { plan: RibbonPlan; y: number[] } {
  const mouths = joins.mouths.get(p.id);
  const opens = part === 'edge' || part === 'kerb' ? (joins.opens.get(p.id) ?? []).filter((o) => o.side === Math.sign(from + to) && (o.lines || part === 'kerb')) : [];
  if (!mouths && !opens.length) return { plan, y };
  const cols = plan.rows[0]!.length / 2 - 1;
  const own = lift(p.id);
  // Stretches along the path taken out of the ribbon, and the rows that come in their place before the gap and after it.
  const cuts: { from: number; to: number; before: Row[]; after: Row[]; open?: true }[] = [];
  for (const [one, two] of mouths ?? []) {
    const rise = riseOf(one, p, lift);
    const a = mouthRows(line, one, from, to, cols, part, rise, dipOf(one, p, joins, lift));
    const b = two && mouthRows(line, two, from, to, cols, part, rise, dipOf(two, p, joins, lift));
    if (b) cuts.push({ from: a.s, to: b.s, before: a.rows, after: b.rows.reverse() });
    else if (one.way > 0) cuts.push({ from: a.s, to: Infinity, before: a.rows, after: [] });
    else cuts.push({ from: -Infinity, to: a.s, before: [], after: a.rows.reverse() });
  }
  for (const o of opens) {
    // The line goes round both corners into the other road's own; a kerb stops.
    const rise = lift(o.of) - own;
    const inset = (off: number, u: number) => {
      const mine = line.half - Math.abs(off);
      return mine + (EDGE_LINE[Math.abs(off) < Math.max(Math.abs(from), Math.abs(to)) ? 1 : 0] - mine) * (1 - eased(u));
    };
    const round = (corner: Corner, s: number): Row[] =>
      Array.from({ length: part === 'kerb' ? 0 : o.pieces }, (_, k) => {
        const u = k / o.pieces;
        const at = [from, to].flatMap((off) => Object.values(corner.at(u, inset(off, u))));
        return { at, s, y: line.at(s).y, along: [0, 0], col: [0, 1], up: rise * (1 - eased(u)) };
      });
    const [a, b] = [o.first.to, o.last.to].map((s) => (line.loop ? ((s % line.long) + line.long) % line.long : s)) as [number, number];
    const before = [straight(line, a, from, to, cols), ...round(o.first, a).reverse()];
    const after = [...round(o.last, b), straight(line, b, from, to, cols)];
    if (a <= b) cuts.push({ from: a, to: b, before, after, open: true });
    // (On a closed path, past its first point and round to its last.)
    else cuts.push({ from: a, to: Infinity, before, after: [], open: true }, { from: -Infinity, to: b, before: [], after, open: true });
  }

  const out = { rows: [] as number[][], s: [] as number[], along: [] as number[][], col: [] as number[][], up: [] as number[], gaps: new Set<number>() };
  const ys: number[] = [];
  const all = Array.from({ length: cols + 1 }, (_, c) => c);
  const put = (r: Row) => {
    out.rows.push(r.at);
    out.s.push(r.s);
    out.along.push(r.along);
    out.col.push(r.col);
    out.up.push(r.up);
    ys.push(r.y);
  };
  // (What lies on the path that goes on from this one's end is that one's to draw.)
  const mine = (r: Row) => line.seams.every((m) => (r.s - m.s) * m.way < 1e-6);
  if (line.seams.length) for (const c of cuts) [c.before, c.after] = [c.before.filter(mine), c.after.filter(mine)];
  cuts.sort((a, b) => a.from - b.from);
  // Two openings that share a stretch are one: in by the first one's corner, out by the last one's.
  for (let i = 1; i < cuts.length; i++) {
    const [was, c] = [cuts[i - 1]!, cuts[i]!];
    if (!was.open || !c.open || c.from >= was.to) continue;
    if (c.to > was.to) [was.to, was.after] = [c.to, c.after];
    cuts.splice(i--, 1);
  }
  // Two mouths so near one another that none of the path's own rows lies between them (a short way from one road to the next).
  for (const [i, c] of cuts.entries()) {
    const was = cuts[i - 1];
    if (!was || c.open || was.open || c.from >= was.to) continue;
    [was.after, c.before] = [was.after, c.before].map((rows) => rows.filter((r) => !r.way)) as [Row[], Row[]];
    // (Between two of its rows. Where its one side runs on longer than the other, as round a lay-by, rows from the one mouth's slant to the other's.)
    was.to = c.from += 1e-4;
    const [a, b] = [was.after.at(-1)!, c.before[0]!];
    const n = Math.ceil(Math.max(...a.along.map((s, k) => b.along[k]! - s)));
    for (let k = 1; k < n; k++) was.after.push({ ...across(line, a.along.map((s, i) => s + ((b.along[i]! - s) * k) / n), from, to), up: a.up + ((b.up - a.up) * k) / n });
  }
  let next = 0;
  let done = -Infinity;
  for (const c of [...cuts, null]) {
    // (A line that would open where its own road has already ended.)
    if (c && c.from < done) continue;
    for (; next < plan.rows.length && (!c || plan.s[next]! <= c.from + 1e-9); next++) {
      if (plan.gaps?.has(next)) out.gaps.add(out.rows.length);
      put({ at: plan.rows[next]!, s: plan.s[next]!, y: y[next]!, along: plan.along?.[next] ?? all.map(() => plan.s[next]!), col: plan.col?.[next] ?? all, up: 0 });
    }
    if (!c) break;
    c.before.forEach(put);
    if (out.rows.length) out.gaps.add(out.rows.length - 1);
    c.after.forEach(put);
    while (next < plan.rows.length && plan.s[next]! < c.to - 1e-9) next++;
    done = c.to;
  }
  return { plan: out, y: ys };
}

const eased = (t: number): number => t * t * (3 - 2 * t);

/** A row across a ribbon, each of its points so far `along` the path. */
function across(line: Line, along: number[], from: number, to: number): Row {
  const cols = along.length - 1;
  const at = along.flatMap((s, c) => {
    const p = line.at(s, from + ((to - from) * c) / cols);
    return [p.x, p.z];
  });
  const s = middle(along);
  return { at, s, y: line.at(s).y, along, col: along.map((_, c) => c), up: 0 };
}
const straight = (line: Line, s: number, from: number, to: number, cols: number): Row => across(line, Array.from({ length: cols + 1 }, () => s), from, to);
/** How far along a path the middle of a row is. */
const middle = (along: readonly number[]): number => (along[(along.length - 1) >> 1]! + along[along.length >> 1]!) / 2;

/**
 * A ribbon's rows at a mouth, from the path's own last row before it (`s` along it, not among them) to the other path's
 * edge and, the paving, a little way on under it; `rise`: how much higher the other is drawn, `dip`: how far (m) under it
 * the paving comes to its edge.
 */
function mouthRows(line: Line, m: Mouth, from: number, to: number, cols: number, part: RibbonPart, rise: number, dip: number): { s: number; rows: Row[] } {
  const { way, pieces } = m;
  /** Where the path's last own row before `s` is. */
  const before = (s: number): number => line.pts[way > 0 ? line.index(s - 0.02) : line.index(s + 0.02) + 1]!.s;
  const [l, r] = m.corners;
  // (The other road's own edge line goes on from there: joinedPlan.)
  if (part === 'edge') {
    const s = (from + to > 0 ? r : l).from;
    return { s: before(s), rows: [straight(line, s, from, to, cols)] };
  }
  const offs = Array.from({ length: cols + 1 }, (_, c) => from + ((to - from) * c) / cols);
  // Where along the path each line ends, and where it comes level with the corners' beginnings (or ends before: at the outside of a bend).
  const first = way > 0 ? Math.min : Math.max;
  const edge = offs.map((off) => m.meets(off) - (part === 'middle' ? way * MIDDLE_STOP : 0));
  const level = offs.map((off, c) => first(edge[c]!, l.from + ((r.from - l.from) * (off + line.half)) / (2 * line.half)));
  const s0 = before(first(l.from, r.from, ...level));
  const rows: Row[] = [];
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(l.from - s0), Math.abs(r.from - s0))));
  for (let k = 1; k <= steps + pieces; k++) {
    const u = (k - steps) / pieces;
    // Each line between goes with the two corners, more with the nearer: so a row runs straight from one to the other.
    const [a, b] = [l.way(u), r.way(u)];
    const both = (off: number, i: 0 | 1) => a[i] + ((b[i] - a[i]) * (off + line.half)) / (2 * line.half);
    const along = offs.map((off, c) => (u <= 0 ? s0 + ((level[c]! - s0) * k) / steps : edge[c]! - (edge[c]! - level[c]!) * both(off, 0)));
    const at: number[] = [];
    const col = offs.map((_, c) => c);
    offs.forEach((off, c) => {
      const corner = c === 0 ? l : c === cols && r;
      const own = part === 'paving' && u > 0 && corner ? corner.from : along[c]!;
      const a = line.at(own, off);
      let [x, z] = [a.x, a.z];
      if (part === 'paving' && u > 0) {
        if (corner) ({ x, z } = corner.at(u, 0));
        else {
          // (And they fan out over the wider way in: the last row lies along the other's edge, also where that is round.)
          const [e, t, out] = [line.at(edge[c]!, off), m.edge(c / cols), both(off, 1)];
          [x, z] = [x + (t.x - e.x) * out, z + (t.z - e.z) * out];
        }
      }
      at.push(x, z);
      // Its paving goes on as on the path beside it.
      const [dx, dz] = [x - a.x, z - a.z];
      along[c] = own + dx * a.dx + dz * a.dz;
      col[c] = c + ((dx * a.dz - dz * a.dx) * cols) / (to - from);
    });
    const s = middle(along);
    const up = (u <= 0 ? 0 : rise * eased(u)) - (part === 'paving' ? (dip * k) / (steps + pieces) : 0);
    rows.push({ at, s, y: line.at(s).y, along, col, up, ...(k < steps ? { way: true } : {}) });
  }
  if (part === 'middle') return { s: s0, rows };
  // On under the other's edge.
  const last = rows.at(-1)!;
  const at: number[] = [];
  const [along, col] = [last.along.slice(), last.col.slice()];
  offs.forEach((off, c) => {
    const [x, z] = [last.at[c * 2]!, last.at[c * 2 + 1]!];
    const on = m.inward(x, z);
    at.push(x + on.dx * UNDER, z + on.dz * UNDER);
    const d = line.at(edge[c]!, off);
    along[c]! += (on.dx * d.dx + on.dz * d.dz) * UNDER;
    col[c]! += ((on.dx * d.dz - on.dz * d.dx) * UNDER * cols) / (to - from);
  });
  rows.push({ at, s: middle(along), y: last.y, along, col, up: rise - UNDER_DIP });
  return { s: s0, rows };
}
