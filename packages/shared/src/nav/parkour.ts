import { boxesRay, type WorldBox } from '../map/geometry.ts';
import { hypot, type Vec3 } from '../math.ts';
import { BUTTON_CROUCH, BUTTON_JUMP, BUTTON_SPRINT, stepMovement, type MoveEnv, type MoveState } from '../sim/movement.ts';
import { PLAYER, TICK_DT } from '../sim/constants.ts';
import { MANTLE } from '../sim/moves.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import type { OBox } from '../sim/scenarioDefs.ts';
import { components, disabled, edgesOf, fallsFrom, mainOf, polyShapes, reachSet, reverseOf, trapExits, type FallOptions, type NavFall } from './audit.ts';
import type { NavGraph, NavWorld } from './index.ts';

/**
 * Parkour links (BOT_AI_PLAN.md Phase C item 1; docs/BOTS.md, "Parkour"): the moves a player makes off the walkable
 * ground, as one-way navmesh links bots route over, generated at load from the level's geometry and each one checked
 * by playing it through the real movement code (sim/movement.ts stepMovement) with the inputs a bot gives (`parkourInput`):
 * - **drop**: walking off a ledge onto ground below (no more than a fall that doesn't hurt); over a parapet and down
 *   behind it where a roof has no other way off (`overDrops`);
 * - **gap**: a running jump across a gap onto ground about as high or lower;
 * - **up**: a jump up onto a ledge within reach (legs tucked up in the air, as players do, for the higher ones), up to
 *   the mantle's reach (sim/moves.ts MANTLE: the jump at the wall climbs it, as a player's does).
 * Only where the move saves a real walk (the walk round is PARKOUR_SAVING times as long and more, or there is none
 * within PARKOUR_WALK m), so a bot doesn't hop down every kerb. Lifts and rope lifts are the movers' own links
 * (sim/movers.ts liftLinks). A vault over low cover needs no link: the walk goes round or the cover is low enough to step.
 *
 * The cost: at load only (a few hundred candidates checked, each a second or so of one body's movement, a capped
 * number of them); nothing per tick but a bot on a link thinking every tick until it lands.
 */
export type ParkourKind = 'drop' | 'gap' | 'up';

/** The navmesh area of parkour links: routes cost them more than walking (NavWorld's PARKOUR_COST), except agile bots'. */
export const PARKOUR_AREA = 2;

export interface ParkourLink {
  kind: ParkourKind;
  /** On the navmesh: where the move starts, and where it ends. */
  start: Vec3;
  end: Vec3;
  /** The way it faces and runs (yaw, as stepMovement reads it). */
  yaw: number;
  /** How far past the start (m, along the way it runs) it jumps; -1: no jump (a drop; with one, over a parapet: overDrops). */
  takeoff: number;
  sprint: boolean;
  /** Crouch in the air after the jump (the legs tuck up: a higher ledge). */
  tuck: boolean;
}

/** Where along each open edge candidates are looked for (m apart), and how far out a gap or a ledge may be (m). */
const SAMPLE_SPACING = 1.5;
const PROBE_STEP = 0.3;
const GAP_MAX = 5.5;
/** The highest ledge a link climbs (m): the mantle's reach from the ground (it was 1.8 m, a tucked jump's, before mantling). */
const UP_MAX = MANTLE.reachGround;
/** A ledge at least this much higher than where it starts is a jump up, not a step (m). */
const UP_MIN = PLAYER.maxStepHeight + 0.15;
/** The walk this move replaces must be this many times as long as the move, and at least PARKOUR_MIN_WALK m. */
export const PARKOUR_SAVING = 2.5;
const PARKOUR_MIN_WALK = 9;
/** How far (m, polygon centre to centre) the walk round is looked for. */
const PARKOUR_WALK = 60;
/** At most this many links a map, this many of each kind, and this many candidates played through. */
const MAX_LINKS = 160;
const MAX_KIND = 80;
/** Drops are the most of them and the least worth (most ledges have a way down already): fewer. */
const MAX_DROPS = 50;
const MAX_TRIALS = 240;
/** Links per navmesh (a fingerprint of its polygons and the fall rules): the next match on the map reuses them. */
const cache = new Map<string, ParkourLink[]>();
/** Links of a kind closer together than this (m, start to start and end to end) are one link. */
const LINK_SPACING = 4;
/** Candidates this close to one that didn't play through (start to start, end to end) aren't tried. */
const FAILED_SPACING = 1.6;
/** The bodies a link is played through with (BODY_SIZES, its speed): standard, small and large. */
const BODIES = [
  { scale: 1, speed: 1 },
  { scale: 0.78, speed: 1.06 },
  { scale: 1.18, speed: 0.94 },
] as const;
/** How near its end (m) a body must come down (a body off a ledge at a run lands a few metres on: the bot walks back, or on). */
const LAND_REACH = 4;
/** Ticks a move may take, from the start to standing at the end. */
const MAX_TICKS = 100;
/** Over a parapet and down: with the climb and a deeper fall. */
const OVER_TICKS = 240;
/**
 * How far before a parapet (m, the body's middle to the wall) the jump goes that climbs or hops it: as soon as it is in
 * the mantle's reach. (A body that jumps up against the wall can catch on the underside of a top that leans in, by a
 * hair, and drop back: 1 try in 30 to 60 at brick, for a small body at a shop front every second one.)
 */
const overAt = (size: number): number => (PLAYER.radius + MANTLE.ahead) * size - 0.05;
/** Heights (m) a parapet is looked for at: some lean in further up. */
const OVER_HEIGHTS = [0.35, 0.75, 1.2] as const;
/** This much over where it set off (m), a body on its way over a parapet stands on top of it; this much under it, it's down behind it. */
const OVER_TOP = 0.3;
/** This far past the link's end (m), a body in the air behind a parapet lets go: clear of the wall, whatever its size. */
const OVER_PAST = 0.5;

/**
 * What a bot presses on a parkour link (and what the build plays each one through with): run its way, jump at the
 * takeoff, tuck in the air. Over a parapet (overDrops) a body of any `size` jumps as soon as its arms reach the wall, and
 * again if it dropped back before it; behind it, past the link's end, it lets go (`forward` 0) and comes down there (the
 * fall is deep enough for its canopy, which carried it on for 9 m).
 */
export function parkourInput(link: ParkourLink, pos: Vec3, grounded: boolean, jumped: boolean, size = 1): { yaw: number; buttons: number; jump: boolean; forward: 0 | 1 } {
  const along = parkourAlong(link, pos);
  const over = overParapet(link);
  const jump = link.takeoff >= 0 && grounded && along >= link.takeoff - (over ? overAt(size) - overAt(1) : 0) && (!jumped || (over && Math.abs(pos.y - link.start.y) < OVER_TOP));
  let buttons = link.sprint ? BUTTON_SPRINT : 0;
  if (jump) buttons |= BUTTON_JUMP;
  else if (jumped && !grounded && link.tuck) buttons = BUTTON_CROUCH;
  const past = over && jumped && !grounded && along > hypot(link.end.x - link.start.x, link.end.z - link.start.z) + OVER_PAST;
  return { yaw: link.yaw, buttons, jump, forward: past ? 0 : 1 };
}

/** A drop with a takeoff: over a roof's parapet and down behind it (overDrops). */
const overParapet = (link: ParkourLink): boolean => link.kind === 'drop' && link.takeoff >= 0;

/** Whether a body that jumped for `link` isn't down behind the parapet the link leads over yet (overDrops): on top of it, or back on the roof before it. On it goes. */
export function stillOver(link: ParkourLink, pos: Vec3): boolean {
  return overParapet(link) && pos.y > link.start.y - OVER_TOP;
}

/** How far along the link's way (m) `pos` is past its start. */
export function parkourAlong(link: ParkourLink, pos: Vec3): number {
  return (pos.x - link.start.x) * Math.sin(link.yaw) + (pos.z - link.start.z) * Math.cos(link.yaw);
}

/** A jump link the map's maker marked (a bot hint: map/botHints.ts): its start and landing, both on the ground. */
export interface HintJump {
  start: Vec3;
  end: Vec3;
}

/**
 * A hinted jump as a candidate: on the navmesh at both ends (within the hint checks' 1.2 m), its kind by the rise
 * (a jump up past a step, a running jump across a metre or more, else a drop), and the edge it leaves from found by
 * walking the ground from its start toward its landing (the first place the floor falls away or a ledge rises).
 */
function hintCandidate(nav: NavWorld, physics: PhysicsWorld, j: HintJump): Candidate | null {
  const a = nav.nearestPoly(j.start, { x: 1.2, y: 1.6, z: 1.2 });
  const b = nav.nearestPoly(j.end, { x: 1.2, y: 1.6, z: 1.2 });
  if (!a || !b || a.index === b.index) return null;
  const start = a.point;
  const end = b.point;
  const rise = end.y - start.y;
  const across = hypot(end.x - start.x, end.z - start.z);
  if (across < 0.3) return null;
  const kind: ParkourKind = rise > UP_MIN ? 'up' : across >= 1.5 && rise > -3.5 ? 'gap' : 'drop';
  const dx = (end.x - start.x) / across;
  const dz = (end.z - start.z) / across;
  let at: Vec3 = { x: (start.x + end.x) / 2, y: start.y, z: (start.z + end.z) / 2 };
  for (let t = 0.2; t < across; t += PROBE_STEP) {
    const p = { x: start.x + dx * t, y: start.y + 0.4, z: start.z + dz * t };
    const down = physics.raycastWorld(p, { x: 0, y: -1, z: 0 }, 1.2);
    const wall = kind === 'up' ? physics.raycastWorld({ x: p.x, y: start.y + 0.35, z: p.z }, { x: dx, y: 0, z: dz }, PROBE_STEP) : null;
    if (down === null || wall !== null) {
      at = { x: p.x, y: start.y, z: p.z };
      break;
    }
  }
  return { kind, from: a.index, to: b.index, start, end, at, saving: Infinity, hint: true };
}

/** Where a candidate move goes and what it takes, before it is played through. */
interface Candidate {
  kind: ParkourKind;
  from: number;
  to: number;
  start: Vec3;
  end: Vec3;
  /** The edge sample it was found from (on the navmesh's open edge). */
  at: Vec3;
  /** What it saves: the walk round (m) over the move's length (Infinity: no walk round). */
  saving: number;
  /** From the map's jump links (bot hints). */
  hint?: boolean;
}

/**
 * Walking distances (polygon centre to centre, along the navmesh's own links) from polygon `from`, out to `limit` m:
 * Dijkstra over the graph, stopping at the limit. Into `dist` (Infinity where not reached); the polygons it reached are
 * returned so the caller can reset them.
 */
function walkFrom(g: NavGraph, centre: Float32Array, from: number, limit: number, dist: Float64Array, extra?: ReadonlyMap<number, readonly number[]>): number[] {
  const touched: number[] = [from];
  dist[from] = 0;
  // A binary heap of polygons by cost.
  const hc: number[] = [];
  const hp: number[] = [];
  const swap = (i: number, j: number) => {
    const c = hc[i]!;
    hc[i] = hc[j]!;
    hc[j] = c;
    const p = hp[i]!;
    hp[i] = hp[j]!;
    hp[j] = p;
  };
  const push = (c: number, p: number) => {
    hc.push(c);
    hp.push(p);
    for (let i = hc.length - 1; i > 0; ) {
      const up = (i - 1) >> 1;
      if (hc[up]! <= hc[i]!) break;
      swap(up, i);
      i = up;
    }
  };
  push(0, from);
  while (hc.length) {
    const c = hc[0]!;
    const a = hp[0]!;
    const lc = hc.pop()!;
    const lp = hp.pop()!;
    if (hc.length) {
      hc[0] = lc;
      hp[0] = lp;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < hc.length && hc[l]! < hc[m]!) m = l;
        if (r < hc.length && hc[r]! < hc[m]!) m = r;
        if (m === i) break;
        swap(m, i);
        i = m;
      }
    }
    if (c > dist[a]!) continue;
    const more = extra?.get(a);
    const end = g.linkStart[a + 1]! + (more?.length ?? 0);
    for (let l = g.linkStart[a]!; l < end; l++) {
      const b = l < g.linkStart[a + 1]! ? g.links[l]! : more![l - g.linkStart[a + 1]!]!;
      if (disabled(g, b)) continue;
      const d = c + hypot(centre[a * 3]! - centre[b * 3]!, centre[a * 3 + 2]! - centre[b * 3 + 2]!) + Math.abs(centre[a * 3 + 1]! - centre[b * 3 + 1]!);
      if (d > limit || d >= dist[b]!) continue;
      if (dist[b] === Infinity) touched.push(b);
      dist[b] = d;
      push(d, b);
    }
  }
  return touched;
}

/** The ground's height (m) under (x, z) from `top` down, within `depth` m (the level and the extra solids), or null. */
function groundAt(physics: PhysicsWorld, solids: FallOptions['solids'], x: number, z: number, top: number, depth: number): number | null {
  const o = { x, y: top, z };
  const d = physics.moveRay(o, DOWN, depth);
  const b = solids?.length ? boxesRay(solids, o, DOWN, d ?? depth) : null;
  const hit = d === null ? b : b === null ? d : Math.min(d, b);
  return hit === null ? null : top - hit;
}
const DOWN = { x: 0, y: -1, z: 0 };

/**
 * Gap jumps and jumps up from one edge sample: looking out along the edge's outward normal, a ledge within UP_MAX up
 * and a body's reach (up), or ground about as high (0.5 m up to 3 m down) across a gap of GAP_MAX m at most (gap).
 * Each is the point on top to land (not yet on the navmesh).
 */
function probeOut(physics: PhysicsWorld, opts: FallOptions, at: Vec3, nx: number, nz: number): { kind: 'gap' | 'up'; land: Vec3 }[] {
  const out: { kind: 'gap' | 'up'; land: Vec3 }[] = [];
  const top = at.y + UP_MAX + PLAYER.height * 1.2;
  const depth = top - (at.y - Math.max(4, opts.maxDrop + 1));
  let gapFrom = -1;
  let level = true;
  // The gap's floor: the lowest ground under it (-Infinity: none, a fall out of the world).
  let bottom = Infinity;
  for (let d = PROBE_STEP; d <= GAP_MAX + 1e-6; d += PROBE_STEP) {
    const x = at.x + nx * d;
    const z = at.z + nz * d;
    const y = groundAt(physics, opts.solids, x, z, top, depth);
    // A ceiling or overhang over the start's height: nothing to jump onto under it from here.
    if (y !== null && y > at.y + UP_MAX) return out;
    if (level) {
      if (y !== null && y > at.y + UP_MIN && d < 2.6) {
        // A ledge's face, within a body's reach of the edge: the top, a little way in.
        const inY = groundAt(physics, opts.solids, at.x + nx * (d + 0.5), at.z + nz * (d + 0.5), top, depth);
        if (inY !== null && Math.abs(inY - y) < 0.2) out.push({ kind: 'up', land: { x: at.x + nx * (d + 0.5), y: inY, z: at.z + nz * (d + 0.5) } });
        return out;
      }
      if (y === null || y < at.y - 1) {
        level = false;
        gapFrom = d;
        bottom = y ?? -Infinity;
      } else if (Math.abs(y - at.y) > UP_MIN) return out;
      continue;
    }
    // Over the gap: ground about as high again (a metre over the gap's floor at least: not the floor below going on),
    // past a real gap (a metre of it at least).
    if (y !== null && y > at.y - 3 && y < at.y + 0.5 && y > bottom + 1 && d - gapFrom >= 1) {
      const inY = groundAt(physics, opts.solids, at.x + nx * (d + 0.5), at.z + nz * (d + 0.5), top, depth);
      if (inY !== null && Math.abs(inY - y) < 0.25) out.push({ kind: 'gap', land: { x: at.x + nx * (d + 0.5), y: inY, z: at.z + nz * (d + 0.5) } });
      return out;
    }
    if (y !== null && y >= at.y + 0.5) return out;
    bottom = Math.min(bottom, y ?? -Infinity);
  }
  return out;
}

/**
 * Plays a candidate through stepMovement with a bot's inputs (parkourInput) from its start, set off to one side by
 * `side` m: whether the body stands at its end within MAX_TICKS (and never lower than the end's ground, less a
 * metre, after the jump: it didn't fall short and walk round).
 */
function playThrough(physics: PhysicsWorld, collider: Parameters<typeof stepMovement>[1], link: ParkourLink, body: { scale: number; speed: number }, gravity: number, side: number): boolean {
  const px = Math.cos(link.yaw);
  const pz = -Math.sin(link.yaw);
  parkourStats.sims++;
  let s: MoveState = { pos: { x: link.start.x + px * side, y: link.start.y + 0.12, z: link.start.z + pz * side }, velY: 0, grounded: false };
  const env: MoveEnv = { scale: body.scale, gravity, jump: 1, stamina: 1, autoChute: true };
  const still = { seq: 0, forward: 0, right: 0, yaw: link.yaw, pitch: 0, buttons: 0 };
  // Settle onto the ground at the start.
  for (let i = 0; i < 12 && !s.grounded; i++) s = stepMovement(physics, collider, s, still, body.speed, TICK_DT, 1, env);
  if (!s.grounded) return false;
  const from = s.pos.y;
  let jumped = false;
  let left = false;
  const lowest = Math.min(link.end.y, link.start.y) - 1;
  const ticks = overParapet(link) ? OVER_TICKS : MAX_TICKS;
  for (let t = 0; t < ticks; t++) {
    const c = parkourInput(link, s.pos, s.grounded, jumped, body.scale);
    if (c.jump) jumped = true;
    parkourStats.ticks++;
    s = stepMovement(physics, collider, s, { seq: t, forward: c.forward, right: 0, yaw: c.yaw, pitch: 0, buttons: c.buttons }, body.speed, TICK_DT, 1, env);
    // (Off the edge: well below where it set off from, not a grounded flag flickering over a seam.)
    if (!s.grounded && s.pos.y < from - 0.4) left = true;
    if ((jumped || left) && s.pos.y < lowest) return false;
    // Down at the end's height, by it (a body landing at a run goes a little past it: the bot walks back, or on).
    if (s.grounded && (jumped || left) && Math.abs(s.pos.y - link.end.y) < 0.6) {
      const d = hypot(s.pos.x - link.end.x, s.pos.z - link.end.z);
      return d < 0.9 || (d < LAND_REACH && physics.lineOfSight({ x: s.pos.x, y: s.pos.y + 0.5, z: s.pos.z }, { x: link.end.x, y: link.end.y + 0.5, z: link.end.z }));
    }
    if (jumped && s.grounded && stillOver(link, s.pos)) continue;
    // Still on the ground long after it should have gone (up against a wall): no good.
    if (!jumped && !left && t > 60) return false;
    // Landed somewhere else after the jump or the fall (short, or on something on the way): no good.
    if (s.grounded && (jumped || left) && t > 4) return false;
  }
  return false;
}

/**
 * A front's own solids, which stand round its roof: the city fronts' parapets (map/parapets.ts, WorldBox.thick) and the
 * battlements, copings and cornices of the built ones (map/geometry.ts packFacadeBoxes: props with a surface of their own).
 */
export const roofWall = (b: WorldBox): boolean => b.thick !== undefined || (b.kind === 'prop' && b.surface !== undefined);

/**
 * Ways down off roofs that their parapet shuts in (`roofWall`): from a patch of navmesh nothing else
 * leads off (`links`: all the others), over the parapet and down behind it as a player gets over it, a jump at the wall
 * that takes hold of its top (MANTLE) or hops a low ledge. The falls are found and picked as trapExits does off an open
 * edge, as if the parapet weren't there, then `play`ed through with it (a rebuild in the match goes without the playing).
 */
export function overDrops(nav: NavWorld, physics: PhysicsWorld, opts: FallOptions, gravity: number, links: readonly { start: Vec3; end: Vec3 }[], spawns: readonly Vec3[], play: boolean): ParkourLink[] {
  const out: ParkourLink[] = [];
  const collider = play ? physics.createPlayerCollider() : null;
  const failed: Vec3[] = [];
  const over = (f: NavFall): boolean => {
    if (failed.some((p) => hypot(p.x - f.at.x, p.z - f.at.z) < FAILED_SPACING && Math.abs(p.y - f.at.y) < 1)) return false;
    const yaw = Math.atan2(f.land.x - f.at.x, f.land.z - f.at.z);
    const wall = Math.min(...OVER_HEIGHTS.map((h) => physics.moveRay({ x: f.at.x, y: f.at.y + h, z: f.at.z }, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, 3) ?? Infinity));
    const link: ParkourLink = { kind: 'drop', start: { ...f.at }, end: { ...f.land }, yaw, takeoff: Math.max(0, wall - overAt(1)), sprint: false, tuck: false };
    if (wall === Infinity || (collider && !BODIES.every((body, i) => playThrough(physics, collider, link, body, gravity, [0, -0.2, 0.2][i]!)))) {
      failed.push(f.at);
      return false;
    }
    out.push(link);
    return true;
  };
  try {
    trapExits(nav, physics, spawns, links, { ...opts, past: roofWall }, over);
  } finally {
    if (collider) physics.removeCollider(collider);
  }
  return out;
}

/**
 * The parkour links of a navmesh (NavWorld.build, before its other links go in): candidates from every open edge,
 * kept where they save a walk, then played through for every body size from a few takeoffs and either side; each
 * that works for all with room to spare becomes a link. `others`: the build's other links' polygons (they count as ways
 * round).
 */
/** Counts from the last parkourLinks call (debug: candidates, trials and links by kind, ms). */
export const parkourStats = { cands: {} as Record<string, number>, trials: {} as Record<string, number>, links: {} as Record<string, number>, sims: 0, ticks: 0, findMs: 0, verifyMs: 0, hints: { given: 0, made: 0 } };

export function parkourLinks(nav: NavWorld, physics: PhysicsWorld, opts: FallOptions & { blockers?: readonly OBox[]; jumps?: readonly HintJump[] }, gravity = 1, others: readonly (readonly [number, number])[] = [], spawns: readonly Vec3[] = []): ParkourLink[] {
  const g = nav.graph();
  const jumps = (opts.jumps ?? []).map((j) => `${j.start.x.toFixed(1)},${j.start.y.toFixed(1)},${j.start.z.toFixed(1)}>${j.end.x.toFixed(1)},${j.end.y.toFixed(1)},${j.end.z.toFixed(1)}`).join(';');
  const key = `${fingerprint(g)}|${gravity}|${opts.maxDrop}|${opts.solids?.length ?? 0}|${opts.blockers?.length ?? 0}|${others.length}|${spawns.length}|${jumps}`;
  const known = cache.get(key);
  if (known) return known;
  const links = parkourLinksNow(nav, g, physics, opts, gravity, others, spawns);
  if (cache.size >= 4) cache.delete(cache.keys().next().value!);
  cache.set(key, links);
  return links;
}

/** A navmesh's polygons in a word: their count and a sample of their corners. */
function fingerprint(g: NavGraph): string {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(g.vxyz.length / 512));
  for (let i = 0; i < g.vxyz.length; i += step) h = Math.imul(h ^ Math.round(g.vxyz[i]! * 20), 16777619);
  return `${g.count}:${g.vxyz.length}:${h >>> 0}`;
}

function parkourLinksNow(nav: NavWorld, g: NavGraph, physics: PhysicsWorld, opts: FallOptions & { blockers?: readonly OBox[]; jumps?: readonly HintJump[] }, gravity: number, others: readonly (readonly [number, number])[], spawns: readonly Vec3[]): ParkourLink[] {
  const n = g.count;
  if (!n) return [];
  const { centre } = polyShapes(g);
  // The build's other links (pads, ladders) as walks of their own length: a move one of them already makes isn't new.
  const extraFrom = new Map<number, number[]>();
  for (const [a, b] of others) (extraFrom.get(a) ?? extraFrom.set(a, []).get(a)!).push(b);
  const dist = new Float64Array(n).fill(Infinity);
  const cands: Candidate[] = [];
  const t0 = performance.now();
  parkourStats.cands = {};
  parkourStats.trials = {};
  parkourStats.links = {};
  parkourStats.sims = 0;
  parkourStats.ticks = 0;
  // Drops are only those that don't hurt (fall damage starts past 5 m at normal gravity).
  const dropOpts: FallOptions = { ...opts, maxDrop: Math.min(opts.maxDrop, 5 / Math.max(0.05, gravity)) };
  for (let i = 0; i < n; i++) {
    if (g.type[i] !== 0 || !g.open[i] || disabled(g, i)) continue;
    // Edge samples and their outward normals (as fallsFrom walks them).
    const found: { kind: ParkourKind; at: Vec3; land: Vec3; to: number }[] = [];
    for (const f of fallsFrom(nav, physics, i, dropOpts)) if (f.to >= 0 && f.to !== i && f.drop > 0.6) found.push({ kind: 'drop', at: f.at, land: f.land, to: f.to });
    const a0 = g.vstart[i]!;
    const vc = g.vstart[i + 1]! - a0;
    const cx = centre[i * 3]!;
    const cz = centre[i * 3 + 2]!;
    for (let j = 0; j < vc; j++) {
      if (!(g.open[i]! & (1 << j))) continue;
      const ia = (a0 + j) * 3;
      const ib = (a0 + ((j + 1) % vc)) * 3;
      const ax = g.vxyz[ia]!;
      const ay = g.vxyz[ia + 1]!;
      const az = g.vxyz[ia + 2]!;
      const dx = g.vxyz[ib]! - ax;
      const dy = g.vxyz[ib + 1]! - ay;
      const dz = g.vxyz[ib + 2]! - az;
      const len = hypot(dx, dz);
      if (len < 0.4) continue;
      let nx = dz / len;
      let nz = -dx / len;
      if (nx * (ax + dx / 2 - cx) + nz * (az + dz / 2 - cz) < 0) {
        nx = -nx;
        nz = -nz;
      }
      const m = Math.max(1, Math.round(len / SAMPLE_SPACING));
      for (let k = 0; k < m; k++) {
        const t = (k + 0.5) / m;
        const at = { x: ax + dx * t, y: ay + dy * t, z: az + dz * t };
        for (const p of probeOut(physics, opts, at, nx, nz)) {
          const hit = nav.nearestPoly({ x: p.land.x + nx * 0.6, y: p.land.y + 0.2, z: p.land.z + nz * 0.6 }, { x: 1, y: 0.4, z: 1 });
          if (!hit || hit.index === i || disabled(g, hit.index) || Math.abs(hit.point.y - p.land.y) > 0.5) continue;
          found.push({ kind: p.kind, at, land: hit.point, to: hit.index });
        }
      }
    }
    if (!found.length) continue;
    // The walk round from here, once for the polygon.
    const touched = walkFrom(g, centre, i, PARKOUR_WALK, dist);
    for (const f of found) {
      const start = nav.nearestPoly(f.at, { x: 0.3, y: 0.5, z: 0.3 })?.point ?? f.at;
      const move = hypot(f.land.x - start.x, f.land.z - start.z) + Math.abs(f.land.y - start.y);
      const walk = dist[f.to]!;
      const also = extraFrom.get(i)?.includes(f.to) ?? false;
      if (also || walk < Math.max(PARKOUR_MIN_WALK, move * PARKOUR_SAVING)) continue;
      cands.push({ kind: f.kind, from: i, to: f.to, start, end: f.land, at: f.at, saving: walk / Math.max(0.5, move) });
    }
    for (const p of touched) dist[p] = Infinity;
  }
  // The map's jump links (bot hints, MapMaker's; bots/hints.ts): candidates before any computed one, whatever walk they
  // save, played through like the rest (a hint the movement can't make is left out).
  parkourStats.hints = { given: opts.jumps?.length ?? 0, made: 0 };
  for (const j of opts.jumps ?? []) {
    const c = hintCandidate(nav, physics, j);
    if (c) cands.push(c);
  }
  for (const c of cands) parkourStats.cands[c.kind] = (parkourStats.cands[c.kind] ?? 0) + 1;
  const t1 = performance.now();
  parkourStats.findMs = t1 - t0;
  // The best savings first (no walk round at all first); among equals, ground the spawns walk to (with the build's
  // other links: lifts, ladders) before roofs and tops only parkour gets onto; then by place: deterministic. Fernwood
  // Moon has hundreds of moves with no walk round; tied, they filled MAX_DROPS by place (west first), and the north
  // deck lost its 0.7 m hop down onto its ramp: the rope lift (a 17 s round trip) was its only way down, and bots
  // waited 10-23 s for it.
  const walked = new Uint8Array(n);
  const seeds = spawns.flatMap((p) => {
    const hit = nav.nearestPoly(p, { x: 1, y: 1, z: 1 });
    return hit ? [hit.index] : [];
  });
  if (!seeds.length) walked.fill(1);
  for (const s of seeds) {
    if (walked[s]) continue;
    const touched = walkFrom(g, centre, s, Infinity, dist, extraFrom);
    for (const p of touched) {
      walked[p] = 1;
      dist[p] = Infinity;
    }
  }
  cands.sort((a, b) => (b.hint ? 1 : 0) - (a.hint ? 1 : 0) || (a.saving === b.saving ? 0 : b.saving - a.saving) || walked[b.from]! - walked[a.from]! || a.start.x - b.start.x || a.start.z - b.start.z || a.start.y - b.start.y);
  const out: ParkourLink[] = [];
  const ends: [number, number][] = [];
  const kinds: Record<ParkourKind, number> = { drop: 0, gap: 0, up: 0 };
  const collider = physics.createPlayerCollider();
  // The scenario's blockers (window panes, door panels, breakable walls), in the physics while links are played through
  // (the scenario adds them after the navmesh: a drop out through a window played without its pane, and bots stood at
  // the glass, Qasr Medina). Taken out again after.
  const blockers = (opts.blockers ?? []).map((b) => physics.createBox(b.center, b.half, b.yaw));
  if (blockers.length) physics.commit();
  let trials = 0;
  const failed: Candidate[] = [];
  try {
    for (const c of cands) {
      if (out.length >= MAX_LINKS || trials >= MAX_TRIALS) break;
      if (kinds[c.kind] >= (c.kind === 'drop' ? MAX_DROPS : MAX_KIND)) continue;
      const near = (l: { kind: ParkourKind; start: Vec3; end: Vec3 }, r: number) => l.kind === c.kind && hypot(l.start.x - c.start.x, l.start.z - c.start.z) < r && Math.abs(l.start.y - c.start.y) < 1 && hypot(l.end.x - c.end.x, l.end.z - c.end.z) < r && Math.abs(l.end.y - c.end.y) < 1;
      // (One link for a stretch of ledge; and not again beside one that didn't play through.)
      if (out.some((l) => near(l, LINK_SPACING)) || failed.some((l) => near(l, FAILED_SPACING))) continue;
      // (Not through one of the scenario's solids: a breakable prop or a moving block, not in the physics yet.)
      const yaw = Math.atan2(c.end.x - c.start.x, c.end.z - c.start.z);
      const len = hypot(c.end.x - c.start.x, c.end.z - c.start.z);
      if (opts.solids?.length && [0.5, 1.2].some((h) => boxesRay(opts.solids!, { x: c.start.x, y: Math.max(c.start.y, c.end.y) + h, z: c.start.z }, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, len) !== null)) continue;
      // (A gap wider than a sprinting jump carries the slowest body, landing as low as it does: not worth playing.)
      if (c.kind === 'gap') {
        const h = Math.max(0, c.start.y - c.end.y);
        const g = PLAYER.gravity * gravity;
        const air = (PLAYER.jumpSpeed + Math.sqrt(PLAYER.jumpSpeed ** 2 + 2 * g * h)) / g;
        if (len - 1.4 > air * PLAYER.runSpeed * 1.5 * BODIES[2].speed) continue;
      }
      trials++;
      parkourStats.trials[c.kind] = (parkourStats.trials[c.kind] ?? 0) + 1;
      const link = verify(physics, collider, c, yaw, gravity);
      if (!link) {
        failed.push(c);
        continue;
      }
      out.push(link);
      if (c.hint) parkourStats.hints.made++;
      ends.push([c.from, c.to]);
      kinds[c.kind]++;
    }
  } finally {
    physics.removeCollider(collider);
    for (const b of blockers) physics.removeCollider(b);
    if (blockers.length) physics.commit();
  }
  const kept = safeLinks(g, out, ends, others, spawns.flatMap((p) => {
    const hit = nav.nearestPoly(p, { x: 1, y: 1, z: 1 });
    return hit ? [hit.index] : [];
  }));
  for (const l of kept) parkourStats.links[l.kind] = (parkourStats.links[l.kind] ?? 0) + 1;
  parkourStats.verifyMs = performance.now() - t1;
  return kept;
}

/**
 * The links that don't lead a bot from ground that routes back to the main area onto ground that doesn't (a pillar a
 * gap jump reaches with no way off: a trap of the links' own making), the rest considered with them, until none is
 * left out.
 */
function safeLinks(g: NavGraph, links: ParkourLink[], ends: [number, number][], others: readonly (readonly [number, number])[], seeds: readonly number[]): ParkourLink[] {
  const n = g.count;
  let keep = links.map(() => true);
  for (let round = 0; round < 8; round++) {
    const pairs = [...others, ...ends.filter((_, i) => keep[i])];
    const e = edgesOf(g, pairs);
    const comps = components(e, n);
    const main = mainOf(g, comps, seeds, e);
    const mainPolys: number[] = [];
    for (let i = 0; i < n; i++) if (comps.of[i] === main) mainPolys.push(i);
    const back = reverseOf(e, n);
    const toMain = reachSet(back.start, back.to, n, mainPolys);
    let dropped = false;
    keep = keep.map((k, i) => {
      if (!k) return false;
      const [a, b] = ends[i]!;
      if (toMain[a] && !toMain[b]) {
        dropped = true;
        return false;
      }
      return true;
    });
    if (!dropped) break;
  }
  return links.filter((_, i) => keep[i]);
}

/**
 * The takeoff (and sprint, tuck) that plays a candidate through for every body from either side of its start, with
 * the takeoff a little early and late working too (a bot isn't exact); null when none does.
 */
function verify(physics: PhysicsWorld, collider: Parameters<typeof stepMovement>[1], c: Candidate, yaw: number, gravity: number): ParkourLink | null {
  const base: ParkourLink = { kind: c.kind, start: c.start, end: c.end, yaw, takeoff: -1, sprint: false, tuck: false };
  // (The standard body from the middle is played first, by the caller, a takeoff a little early and late too.)
  const works = (l: ParkourLink): boolean => {
    // (Small from one side, large from the other: a bot comes onto a link a little off its middle.)
    if (!playThrough(physics, collider, l, BODIES[1], gravity, -0.2)) return false;
    if (!playThrough(physics, collider, l, BODIES[2], gravity, 0.2)) return false;
    return true;
  };
  // (A drop is walking off: the fall's own checks, audit.ts traceFall, saw room for any body; one play through.)
  if (c.kind === 'drop') return playThrough(physics, collider, base, BODIES[0], gravity, 0) ? base : null;
  // Where the edge is along the way (the sample's distance past the start), and the takeoffs to try, latest first.
  const edge = parkourAlong(base, c.at);
  const rise = c.end.y - c.start.y;
  const variants: { sprint: boolean; tuck: boolean }[] = c.kind === 'gap' ? [{ sprint: true, tuck: false }] : rise > 0.9 ? [{ sprint: false, tuck: true }] : [{ sprint: false, tuck: false }, { sprint: false, tuck: true }];
  const offsets = c.kind === 'gap' ? [0.6, 0.4, 0.2, 0] : [0.2, 0, -0.2, -0.4];
  for (const v of variants) {
    for (const o of offsets) {
      const l = { ...base, ...v, takeoff: Math.max(0, edge + o) };
      // Room to spare: a takeoff 0.15 m either side works too (the middle one for every body and side).
      if (!playThrough(physics, collider, l, BODIES[0], gravity, 0)) continue;
      if (!playThrough(physics, collider, { ...l, takeoff: l.takeoff + 0.15 }, BODIES[0], gravity, 0)) continue;
      if (!playThrough(physics, collider, { ...l, takeoff: Math.max(0, l.takeoff - 0.15) }, BODIES[0], gravity, 0)) continue;
      if (works(l)) return l;
    }
  }
  return null;
}
