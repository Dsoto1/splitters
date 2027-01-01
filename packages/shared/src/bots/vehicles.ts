import type RAPIER from '@dimforge/rapier3d-compat';
import { angleDelta, clamp, horizontalDistance, type Vec3 } from '../math.ts';
import { enterReach, type SeatRole } from '../sim/mounts.ts';
import type { WeaponDefinition } from '../sim/weapons.ts';

/**
 * Turrets and vehicles for bots. Bots get in the same way players do (walk
 * up, press use) and drive with the same forward/right inputs.
 *
 * - Turrets: man a free one when an enemy is inside its arc and range and
 *   the bot isn't in a close fight; get off when nothing comes into the arc
 *   for a while, when it is badly damaged or when flanked.
 * - Vehicles: drive one when the trip is long and the route is open (open
 *   terrain maps), never taking the wheel from a human teammate nearby;
 *   follow the navmesh route; when it stops making headway (wedged, or
 *   grinding along a wall) back out for a second, and if it is still stuck
 *   right after, get out and go on foot (and leave that vehicle alone for a
 *   while). Bail out near the destination, when it is about to blow or on
 *   fire, or when the fight is on and the seat has no gun.
 * - Riding along: a teammate (a human first) driving by with a free seat
 *   picks the bot up: it runs over and gets in (the gun if it is free) and
 *   shoots from there; it gets out when the driver does, when the vehicle
 *   is about to blow or on fire, when a bot driver has got it stuck, or
 *   when it has been parked a while with nothing to shoot.
 * - Enemy vehicles: an enemy driving, riding or manning a gun is still a
 *   target, but a hard one. Bots switch to rockets or grenade launchers
 *   (aimed at the hull), lob grenades at a slow one, go and fetch a
 *   launcher close by, take cover from one they can't hurt, and step out of
 *   the path of one bearing down on them.
 */

/** Ticks of next to no movement (under 0.6 m/s) at the wheel before backing out. */
export const STUCK_SLOW_TICKS = 90;
/** Headway check: under STUCK_MIN_PROGRESS metres in STUCK_WINDOW_TICKS (2.5 s) counts as stuck too (grinding on a wall). */
export const STUCK_WINDOW_TICKS = 150;
export const STUCK_MIN_PROGRESS = 2;
/** A back-out: full reverse, steering the other way, for a second. */
export const RECOVER_TICKS = 60;
/** Stuck again within this long (3 s) of a back-out: the back-out didn't work, get out. */
export const RECOVER_GRACE_TICKS = 180;
/** Back-outs in one drive before giving up whatever happens. */
export const MAX_RECOVERIES = 3;
/** Below this share of health (or on fire) everyone gets out: it is about to blow. */
export const BAIL_HEALTH = 0.3;
/** A vehicle a bot gave up on as stuck isn't taken again for this long (s): doubled each further time it gives up on the same one (avoidSeconds). */
export const STUCK_AVOID_SECONDS = 30;
/** The longest a bot leaves one mount alone after giving up on it again and again (s). */
export const MAX_AVOID_SECONDS = 240;
/** Pressing use beside the mount it is going for and still not in it this many ticks later: a failed boarding. */
export const BOARD_CHECK_TICKS = 15;
/** Failed boardings of one mount before the bot gives up on it (and picks something else). */
export const MAX_BOARD_FAILS = 2;

/** How long a bot leaves a mount alone after giving up on it for the `times`-th time (1, 2, …): 30 s, 60 s, 120 s, 240 s. */
export const avoidSeconds = (times: number): number => Math.min(MAX_AVOID_SECONDS, STUCK_AVOID_SECONDS * 2 ** Math.max(0, times - 1));
/** Riders with a bot at the wheel: under RIDER_MIN_PROGRESS m in RIDER_STUCK_TICKS (3 s) and they get out. */
export const RIDER_STUCK_TICKS = 180;
export const RIDER_MIN_PROGRESS = 2;
/** Enemy vehicles: faster than this (m/s) it is a danger to stand in front of; looked ahead this far (s); this wide either side (m). */
export const ROADKILL_SPEED = 4;
export const ROADKILL_LOOKAHEAD = 2.5;
export const ROADKILL_HALF_WIDTH = 3;
/** A weapon with at least this much splash damage hurts vehicles properly (rockets, grenade launchers). */
export const ANTI_VEHICLE_SPLASH = 50;

/** A turret or vehicle as a bot sees it. */
export interface MountView {
  /** Index into the match's mounts. */
  index: number;
  kind: 'turret' | 'sentry' | 'vehicle';
  pos: Vec3;
  yaw: number;
  /** 0..1 */
  health: number;
  alive: boolean;
  enterRadius: number;
  /**
   * `by`: who sits there (actor ID), when taken; `facing`: where a side gun's arc is centred; `shells`/`maxShells`/
   * `refills`: a gun with limited ammunition (SeatDef.ammo: the Tank's cannon), as in SeatView (so its driver knows
   * when the gunner beside it is running dry).
   */
  seats: readonly { role: SeatRole; free: boolean; by?: number; weapon?: WeaponDefinition; arc?: number; facing?: number; shells?: number; maxShells?: number; refills?: readonly string[] }[];
  /** Vehicles: top speed (m/s). */
  maxSpeed?: number;
  /** Vehicles: how fast it is going right now (m/s). */
  speed?: number;
  /** Vehicles placed to ride on water, and riding on it right now: with no road route (or only a long way round) they head straight across. */
  floats?: boolean;
  afloat?: boolean;
  /** A human (or anyone friendly) has a claim: a human ally close by. */
  humanNear?: boolean;
  /** Hostile to us (an enemy is in it). */
  hostile?: boolean;
  /** On fire: it blows up in a few seconds. */
  burning?: boolean;
  /** Destroyed, and its charred wreck still there (solid, no seats). */
  wreck?: boolean;
  /** Vehicles: going backwards (`speed` is how fast either way). */
  reversing?: boolean;
  /** Collision box half extents (getting in near the hull, not just its centre: enterReach). Absent: its centre only. */
  half?: readonly [number, number, number];
  /** Its own collider: it isn't in its own way (withoutOwn). */
  body?: RAPIER.Collider;
  /** Wedged where it stands (driven and going nowhere: the match's MountRt.wedged): nobody takes it till it is got out. */
  wedged?: boolean;
  /** A vehicle an EMP has stopped (sim/emp.ts), the right way up: it stands by order, so who sits in it waits. */
  stopped?: boolean;
  /** Anything an EMP has stopped, a turret too: ticks until its power is back. */
  offFor?: number;
  /** The plane that brings everybody in: on its way whatever happens, no EMP stops it. */
  carrier?: boolean;
  /** Its crew is shut in (MountArmour.sealed, the Tank): safe inside until it blows, and dead if still in when it does. */
  sealed?: boolean;
  /** Armoured (MountDef.armour taking under half of bullets' damage, the Tank): only what hurts vehicles wears it down. */
  armoured?: boolean;
  /** Get out below this share of health (MountDef.bailHealth); absent: BAIL_HEALTH. */
  bailHealth?: number;
  /** Turns on the spot (tracks: the vehicle's `pivot`). */
  pivots?: boolean;
  /** Ground vehicles and hovercraft (not flyers): how far (m) either side of its middle a route must be clear for it (routeFits). */
  routeHalfWidth?: number;
  /** On or over water (or another liquid): afloat, in it, or a flyer with water under it. Bots don't get out there. */
  overWater?: boolean;
}

/** Can a bot at `feet` get into `m` from where it stands (the match's own rule, sim/mounts.ts enterReach)? */
export function inBoardingReach(m: MountView, feet: Vec3): boolean {
  return enterReach({ half: m.half ?? [0, 0, 0], enterRadius: m.enterRadius }, m.pos, m.yaw, feet) !== null;
}

/**
 * Where to walk to board `m` from `from`: a spot just off its hull on the side nearest `from` (its centre is inside the
 * hull, where no route goes; a long hull's sides are nearer than its centre, and a wedged one may show only its nose).
 */
export function boardingSpot(m: MountView, from: Vec3): Vec3 {
  const half = m.half;
  if (!half) return m.pos;
  const s = Math.sin(m.yaw);
  const c = Math.cos(m.yaw);
  const dx = from.x - m.pos.x;
  const dz = from.z - m.pos.z;
  // In the mount's frame (right +X, forward +Z), clamped to just outside the footprint.
  const lx = clamp(dx * c - dz * s, -half[0] - 0.7, half[0] + 0.7);
  const lz = clamp(dx * s + dz * c, -half[2] - 0.7, half[2] + 0.7);
  const out = Math.abs(lx) > half[0] || Math.abs(lz) > half[2];
  // From inside the footprint (it can't be: the hull is solid), out of the nearest side.
  const ox = out ? lx : Math.abs(lx) / half[0] > Math.abs(lz) / half[2] ? Math.sign(lx || 1) * (half[0] + 0.7) : lx;
  const oz = out ? lz : Math.abs(lx) / half[0] > Math.abs(lz) / half[2] ? lz : Math.sign(lz || 1) * (half[2] + 0.7);
  return { x: m.pos.x + ox * c + oz * s, y: m.pos.y, z: m.pos.z - ox * s + oz * c };
}

/** Route clearance for a wide vehicle (routeFits): a box this tall (m, half height) centred this high over the ground, every this many metres; a rise of more than FIT_STEP_UP m over the route is a wall. */
const FIT_HALF_HEIGHT = 0.5;
const FIT_LIFT = 1.4;
const FIT_STEP = 2;
const FIT_STEP_UP = 1.2;
/** The ray down for the ground starts this high (m) over the ground so far. */
const FIT_PROBE = 2.5;
/** Off the route's line it may run (m, + right of the way). */
const FIT_SHIFTS = [0, 0.75, -0.75, 1.5, -1.5, 2.5, -2.5];
/** The hull's top may graze this much (m) of what is over it (an arcade's lintel a Speeder passes). */
const FIT_HULL_SLACK = 0.15;

/**
 * Does a vehicle `halfWidth` m either side of its middle fit along `path` (the navmesh's route, sized for people)? Every
 * FIT_STEP m past the first `skip` m (where the vehicle itself stands) the ground is found under the route (a ray down;
 * the route's corners are far apart over open ground, and hills rise between them) and a box that wide (square, so any
 * heading) must be clear from 0.9 to 1.9 m over it. A tank is kept out of passages a person fits through and it
 * doesn't, where it would wedge (Midnight Keel's hangar). With `hull` (its height and half length) the box reaches up to
 * the hull's top over the highest ground within half its length: a hull rides level, so going up stairs its rear
 * stands as high as its front (Midnight Keel's centre stairs, under a beam at 3 m at their foot: a tank stopped on the
 * first step and was left there, in everyone's way).
 */
export function routeFits(physics: FitPhysics, path: readonly Vec3[], halfWidth: number, skip = 4, upTo = Infinity, hull?: { height: number; reach: number }): boolean {
  return runFit(routeFitsSteps(physics, path, halfWidth, skip, upTo, hull));
}

/** How closely (m, half width) `blockedAt` finds what is in a box. */
const BLOCK_FOUND = 0.25;

/**
 * What stands in the box `half` round `center` (turned by `yaw`), as near its middle line as it comes: halved across and
 * along till it is found. The place itself, for a way that keeps off it (Shut.at): the middle of the footprint that
 * didn't fit is up to a hull's length short of it, and beside it. (A Hauler's driver at St. Jasper's kept off three such
 * places on the lawn and drove for the same three trunks each time.)
 */
export function blockedAt(physics: FitPhysics, center: Vec3, half: Vec3, yaw = 0): Vec3 {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  const right = { from: -half.x, to: half.x };
  const ahead = { from: -half.z, to: half.z };
  const at = (r: number, f: number): Vec3 => ({ x: center.x + r * c + f * s, y: center.y, z: center.z - r * s + f * c });
  const clear = (r: { from: number; to: number }, f: { from: number; to: number }) =>
    physics.boxClear(at((r.from + r.to) / 2, (f.from + f.to) / 2), { x: (r.to - r.from) / 2, y: half.y, z: (f.to - f.from) / 2 }, undefined, false, yaw);
  while (right.to - right.from > BLOCK_FOUND * 2 || ahead.to - ahead.from > BLOCK_FOUND * 2) {
    const wide = right.to - right.from >= ahead.to - ahead.from;
    const cut = wide ? right : ahead;
    const mid = (cut.from + cut.to) / 2;
    // The half nearer the middle first; with nothing in it, it is in the other.
    const low = { from: cut.from, to: mid };
    const high = { from: mid, to: cut.to };
    const [first, other] = Math.abs(cut.from) <= Math.abs(cut.to) ? [low, high] : [high, low];
    Object.assign(cut, clear(wide ? first : right, wide ? ahead : first) ? other : first);
  }
  return at((right.from + right.to) / 2, (ahead.from + ahead.to) / 2);
}

/**
 * Circles that cover the footprint of `m` and `room` m round it, in a row along its longer side: what a way keeps off
 * that goes round a parked vehicle (NavWorld.findPathClear).
 */
export function circlesRound(m: Pick<MountView, 'pos' | 'yaw' | 'half'>, room: number): { pos: Vec3; r: number }[] {
  const [hx, , hz] = m.half ?? [0, 0, 0];
  const along = m.yaw + (hx > hz ? Math.PI / 2 : 0);
  const r = Math.min(hx, hz) + room;
  const reach = Math.abs(hx - hz);
  const n = Math.ceil((reach * 2) / r);
  return Array.from({ length: n + 1 }, (_, i) => {
    const d = n ? reach * ((2 * i) / n - 1) : 0;
    return { pos: { x: m.pos.x + Math.sin(along) * d, y: m.pos.y, z: m.pos.z + Math.cos(along) * d }, r };
  });
}

/** Is `at` on the footprint of `m`, or within `near` m of it, on its level? */
export function onFootprint(m: Pick<MountView, 'pos' | 'yaw' | 'half'>, at: Vec3, near: number): boolean {
  if (!m.half || Math.abs(at.y - m.pos.y) > 2) return false;
  const [dx, dz] = [at.x - m.pos.x, at.z - m.pos.z];
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  return Math.abs(dx * c - dz * s) <= m.half[0] + near && Math.abs(dx * s + dz * c) <= m.half[2] + near;
}

/** Up to this far (m) ahead of its nose, and from this high (over what a hull rides up), a vehicle that is stuck looks for what stopped it. */
const BUMP_AHEAD = 0.8;
const BUMP_LOW = 0.3;

/**
 * What vehicle `m`, stuck, has driven into: the thing in its front half (a Hauler's nose goes 1.8 m into a post before
 * its body is stopped) or before its nose, or its nose where nothing stands there (a kerb, another vehicle).
 */
export function bumpedInto(all: FitPhysics, m: Pick<MountView, 'pos' | 'yaw' | 'half' | 'body'>): Vec3 {
  const physics = withoutOwn(all, m);
  const [hx, hy, hz] = m.half ?? [0.6, 0.6, 1.2];
  const nose = (d: number): Vec3 => ({ x: m.pos.x + Math.sin(m.yaw) * (hz + d), y: m.pos.y, z: m.pos.z + Math.cos(m.yaw) * (hz + d) });
  const half = { x: hx + 0.1, y: (hy * 2 - BUMP_LOW) / 2, z: (hz + BUMP_AHEAD) / 2 };
  const center = { ...nose((BUMP_AHEAD - hz) / 2), y: m.pos.y + BUMP_LOW + half.y };
  return physics.boxClear(center, half, undefined, false, m.yaw) ? nose(0) : { ...blockedAt(physics, center, half, m.yaw), y: m.pos.y };
}

/**
 * What a fit check says beside yes or no. Of the first place without room: `at` what is in the way there, `along` how far
 * along the route (m) the vehicle's middle is then. Of a route it fits along: `line`, the way its hull takes, where that
 * isn't the route's own (drivenLine).
 */
export interface Shut {
  at?: Vec3;
  along?: number;
  line?: Vec3[];
}

/** routeFits a sample at a time (it yields after each): for a check spread over ticks (FitCheck). `shut` is told where there was no room. */
export function* routeFitsSteps(physics: FitPhysics, path: readonly Vec3[], halfWidth: number, skip = 4, upTo = Infinity, hull?: { height: number; reach: number }, shut?: Shut): Generator<void, boolean, void> {
  const down = { x: 0, y: -1, z: 0 };
  // The ground along the route's line (for the hull's reach: the highest ground under it).
  const line: { along: number; ground: number }[] = [];
  if (hull) {
    let along = 0;
    let prev = path[0]?.y ?? 0;
    for (let i = 1; i < path.length && along <= upTo + hull.reach; i++) {
      const a = path[i - 1]!;
      const b = path[i]!;
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < len; d += FIT_STEP) {
        const t = d / len;
        const y = Math.max(prev, a.y + (b.y - a.y) * t) + FIT_PROBE;
        const hit = physics.raycastHit({ x: a.x + (b.x - a.x) * t, y, z: a.z + (b.z - a.z) * t }, down, FIT_PROBE + 4);
        const ground = hit ? y - hit.dist : a.y + (b.y - a.y) * t;
        // (A ledge too high to drive up is caught below; here only the height the hull is carried at.)
        if (ground <= prev + FIT_STEP_UP) prev = ground;
        line.push({ along: along + d, ground: prev });
        yield;
      }
      along += len;
    }
  }
  const highest = (at: number, ground: number): number => {
    let top = ground;
    for (const p of line) if (Math.abs(p.along - at) <= hull!.reach) top = Math.max(top, p.ground);
    return top;
  };
  let along = 0;
  // The ground under the last sample that fitted: a rise of more than FIT_STEP_UP from it in one step is a ledge.
  let prev = path[0]?.y ?? 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    // Sideways (right of the way): string-pulled routes hug corners, so the vehicle may run a little off the line.
    const sx = len > 0 ? (b.z - a.z) / len : 0;
    const sz = len > 0 ? -(b.x - a.x) / len : 0;
    for (let d = 0; d < len; d += FIT_STEP) {
      if (along + d < skip) continue;
      if (along + d > upTo) return true;
      const t = d / len;
      const boxAt = (k: number) => {
        const x = a.x + (b.x - a.x) * t + sx * k;
        const z = a.z + (b.z - a.z) * t + sz * k;
        // Down from a little over the ground so far (under a roof the vehicle stands beneath, over the hill ahead).
        const y = Math.max(prev, a.y + (b.y - a.y) * t) + FIT_PROBE;
        const hit = physics.raycastHit({ x, y, z }, down, FIT_PROBE + 4);
        const ground = hit ? y - hit.dist : a.y + (b.y - a.y) * t;
        // From 0.9 m over the ground (over the steps and sills it rides up) to 1.9, or to the hull's top.
        const bottom = ground + FIT_LIFT - FIT_HALF_HEIGHT;
        const top = Math.max(bottom + 2 * FIT_HALF_HEIGHT, hull ? highest(along + d, ground) + hull.height - FIT_HULL_SLACK : 0);
        return { ground, center: { x, y: (bottom + top) / 2, z }, half: { x: halfWidth, y: (top - bottom) / 2, z: halfWidth } };
      };
      const fits = FIT_SHIFTS.some((k) => {
        const box = boxAt(k);
        if (box.ground > prev + FIT_STEP_UP || !physics.boxClear(box.center, box.half)) return false;
        prev = box.ground;
        return true;
      });
      if (!fits) {
        if (shut) {
          const box = boxAt(0);
          const at = box.ground > prev + FIT_STEP_UP || physics.boxClear(box.center, box.half) ? box.center : blockedAt(physics, box.center, box.half);
          Object.assign(shut, { at: { ...at, y: prev }, along: along + d });
        }
        return false;
      }
      yield;
    }
    along += len;
  }
  return true;
}

/** A fit check run to its end at once. */
function runFit(steps: Generator<void, boolean, void>): boolean {
  for (;;) {
    const r = steps.next();
    if (r.done) return r.value;
  }
}

export type FitPhysics = {
  /** `yaw` (hullFits) turns the box about the vertical; absent, it is upright and square to the axes. */
  boxClear(center: Vec3, half: Vec3, skip?: RAPIER.Collider, levelOnly?: boolean, yaw?: number): boolean;
  raycastHit(origin: Vec3, dir: Vec3, max: number): { dist: number; handle?: number } | null;
  /** What its rays pass through while set (PhysicsWorld.shotSkip). */
  shotSkip?: RAPIER.Collider | null;
};

/**
 * `physics` as vehicle `m` finds it: without itself. A check runs over some ticks while the vehicle drives on, into the
 * first metres it looks at: a Hauler at speed found no room before its own nose, at every look.
 */
export function withoutOwn(physics: FitPhysics, m: Pick<MountView, 'body'>): FitPhysics {
  const own = m.body;
  if (!own) return physics;
  return {
    boxClear: (center, half, _skip, levelOnly, yaw) => physics.boxClear(center, half, own, levelOnly, yaw),
    raycastHit: (origin, dir, max) => {
      const was = physics.shotSkip;
      physics.shotSkip = own;
      const hit = physics.raycastHit(origin, dir, max);
      physics.shotSkip = was ?? null;
      return hit;
    },
  };
}

/** The hull's sweep (hullFits): a footprint every this many metres along the route (under its length: a doorway's depth can't fall between two). */
const HULL_STEP = 0.75;
/** Its box runs from this high (m) over the highest ground under it (kerbs and sills it rides over) to its top. */
const HULL_LIFT = 0.45;
/** The ground under a sample: a first ray down from this high (m) over the route (under a doorway's lintel, a roof or an arch), then from FIT_PROBE if that starts in something (a hill). */
const HULL_PROBE_LOW = 0.7;
/** Off the route's line it may run (m, + right of its heading), moving at most one place along this list from one footprint to the next (it can't hop sideways round a wall). */
const HULL_SHIFTS = [-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2];

/**
 * Does a hull `half` (x across, z along, m; `height` tall) fit along `path` as a driver steers it: turned to the route's
 * heading, every HULL_STEP m from `skip` to `upTo` m along, and near a corner (within its half length) turned to the
 * leg before and after it as well, since it swings through both there? Each footprint may run a little off the line
 * (HULL_SHIFTS, drifting a step at a time) and must be clear from HULL_LIFT over the highest ground under its middle, nose and tail to its top,
 * less the slack its top may graze.
 *
 * routeFits' square box, every 2 m, missed doorways only a little wider than the hull: a Snow Sled (1.3 m wide, 3 m
 * long) came at Whiteout Station's 1.6 m hangar doors at a slant (the foot route crosses the hangar on the diagonal and
 * turns hard just past the north door), passed the check and stalled in the doorway, again and again.
 */
export function hullFits(physics: FitPhysics, path: readonly Vec3[], hull: { half: readonly [number, number, number]; height: number }, skip = 4, upTo = Infinity): boolean {
  return runFit(hullFitsSteps(physics, path, hull, skip, upTo));
}

/** hullFits a footprint at a time (it yields after each): for a check spread over ticks (FitCheck). `shut` as in routeFitsSteps. */
export function* hullFitsSteps(physics: FitPhysics, path: readonly Vec3[], hull: { half: readonly [number, number, number]; height: number }, skip = 4, upTo = Infinity, shut?: Shut): Generator<void, boolean, void> {
  const down = { x: 0, y: -1, z: 0 };
  const [hx, , hz] = hull.half;
  const ground = (x: number, y: number, z: number): number => {
    const low = physics.raycastHit({ x, y: y + HULL_PROBE_LOW, z }, down, HULL_PROBE_LOW + 4);
    if (low && low.dist > 0.01) return y + HULL_PROBE_LOW - low.dist;
    const high = physics.raycastHit({ x, y: y + FIT_PROBE, z }, down, FIT_PROBE + 4);
    return high ? y + FIT_PROBE - high.dist : y;
  };
  const headings: number[] = [];
  const lengths: number[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    lengths.push(Math.hypot(b.x - a.x, b.z - a.z));
    headings.push(Math.atan2(b.x - a.x, b.z - a.z));
  }
  const boxAt = (x: number, y: number, z: number, yaw: number, k: number): { center: Vec3; half: Vec3 } | null => {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    // Right of the heading is (cos, -sin); forward is (sin, cos).
    const px = x + c * k;
    const pz = z - s * k;
    const top = Math.max(ground(px, y, pz), ground(px + s * hz, y, pz + c * hz), ground(px - s * hz, y, pz - c * hz));
    const bottom = top + HULL_LIFT;
    const roof = top + hull.height - FIT_HULL_SLACK;
    return roof <= bottom ? null : { center: { x: px, y: (bottom + roof) / 2, z: pz }, half: { x: hx, y: (roof - bottom) / 2, z: hz } };
  };
  const fitsAt = (x: number, y: number, z: number, yaw: number, k: number): boolean => {
    const box = boxAt(x, y, z, yaw, k);
    return !box || physics.boxClear(box.center, box.half, undefined, false, yaw);
  };
  // The places off the line it can be at (HULL_SHIFTS' indices): any, to begin with.
  let open: boolean[] = HULL_SHIFTS.map(() => true);
  let along = 0;
  const steps: HullStep[] = [];
  const yes = (): boolean => {
    if (shut) shut.line = drivenLine(path, lengths, steps);
    return true;
  };
  for (let i = 0; i < lengths.length; i++) {
    const a = path[i]!;
    const b = path[i + 1]!;
    const len = lengths[i]!;
    for (let d = 0; d < len; d += HULL_STEP) {
      if (along + d < skip) continue;
      if (along + d > upTo) return yes();
      const t = d / len;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const z = a.z + (b.z - a.z) * t;
      const yaws = [headings[i]!];
      if (i > 0 && d < hz) yaws.push(headings[i - 1]!, midAngle(headings[i - 1]!, headings[i]!));
      if (i + 1 < headings.length && len - d < hz) yaws.push(headings[i + 1]!, midAngle(headings[i]!, headings[i + 1]!));
      const was = open;
      open = HULL_SHIFTS.map((k, j) => (was[j] || was[j - 1] === true || was[j + 1] === true) && yaws.every((yaw) => fitsAt(x, y, z, yaw, k)));
      if (!open.includes(true)) {
        if (shut) {
          // What is in the footprint nearest the line (they may all be clear but out of reach from the last one).
          Object.assign(shut, { at: { x, y, z }, along: along + d });
          for (const [k, yaw] of [...HULL_SHIFTS].sort((p, q) => Math.abs(p) - Math.abs(q)).flatMap((k) => yaws.map((yaw) => [k, yaw] as const))) {
            if (fitsAt(x, y, z, yaw, k)) continue;
            const box = boxAt(x, y, z, yaw, k)!;
            shut.at = { ...blockedAt(physics, box.center, box.half, yaw), y };
            break;
          }
        }
        return false;
      }
      steps.push({ along: along + d, at: { x, y, z }, yaw: yaws[yaws.length - 1]!, open });
      yield;
    }
    along += len;
  }
  return yes();
}

/** One footprint of hullFitsSteps: how far along the route (m), where on it, the heading its places are to the side of, and which of them (HULL_SHIFTS) it can be at. */
interface HullStep {
  along: number;
  at: Vec3;
  yaw: number;
  open: boolean[];
}

/** A place beside one it can't be at is as good as one this much (m) further off the route (drivenLine): a driver doesn't keep to its line to the hand's breadth. */
const EDGE_COST = 0.6;

/**
 * The way a hull takes along `path`, through the footprints of a check it passed: on the route where there is room, else
 * as little beside it as leaves some (from one step to the next by one of HULL_SHIFTS). Undefined where that is the route
 * itself. (A person's way passes 0.8 m from what it goes round. A driver kept to it, and scraped along or stuck on what
 * the check had found it could get past a metre further out.)
 */
function drivenLine(path: readonly Vec3[], lengths: readonly number[], steps: readonly HullStep[]): Vec3[] | undefined {
  const cost = (open: readonly boolean[], j: number): number => (open[j] ? Math.abs(HULL_SHIFTS[j]!) + (open[j - 1] === false ? EDGE_COST : 0) + (open[j + 1] === false ? EDGE_COST : 0) : Infinity);
  // The cheapest way through the steps up to each, by the place it ends at; then back from the last.
  const best: { cost: number; from: number }[][] = [];
  for (const s of steps) {
    const was = best[best.length - 1];
    best.push(HULL_SHIFTS.map((_, j) => {
      const from = was ? [j, j - 1, j + 1].filter((k) => was[k]).reduce((a, b) => (was[b]!.cost < was[a]!.cost ? b : a)) : j;
      return { cost: cost(s.open, j) + (was ? was[from]!.cost : 0), from };
    }));
  }
  const last = best[best.length - 1];
  if (!last) return undefined;
  const off: number[] = [];
  let j = HULL_SHIFTS.map((_, k) => k).reduce((a, b) => (last[b]!.cost < last[a]!.cost ? b : a), HULL_SHIFTS.indexOf(0));
  for (let i = steps.length - 1; i >= 0; i--) {
    off[i] = HULL_SHIFTS[j]!;
    j = best[i]![j]!.from;
  }
  if (off.every((k) => k === 0)) return undefined;
  // The route's own corners where it is on it, and where it isn't its places beside it: where it leaves the route, changes its distance or turns, and where it is back.
  const line: { along: number; at: Vec3 }[] = [];
  let along = 0;
  path.forEach((p, i) => {
    along += i ? lengths[i - 1]! : 0;
    const near = steps.findIndex((s) => Math.abs(s.along - along) < HULL_STEP);
    if (near < 0 || off[near] === 0 || i === path.length - 1) line.push({ along, at: p });
  });
  steps.forEach((s, i) => {
    const k = off[i]!;
    const [before, after] = [off[i - 1] ?? k, off[i + 1] ?? k];
    if (k === 0 ? before === 0 && after === 0 : before === k && after === k && steps[i - 1]?.yaw === s.yaw && steps[i + 1]?.yaw === s.yaw) return;
    line.push({ along: s.along, at: { x: s.at.x + Math.cos(s.yaw) * k, y: s.at.y, z: s.at.z - Math.sin(s.yaw) * k } });
  });
  return line.sort((a, b) => a.along - b.along).map((p) => p.at);
}

/** Halfway between two headings (radians), the short way round. */
function midAngle(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return a + d / 2;
}

/**
 * Does vehicle `m` fit along `path`, checked from just past its own hull to `upTo` m along? Two checks: routeFits'
 * clearance at its `routeHalfWidth` (any heading, its hull's height over the highest ground under it, no ledge it can't
 * climb) and hullFits' sweep of its own footprint along the route's heading (doorways, arches and gaps it would only
 * get through square on). Flyers (no routeHalfWidth) always do. Bot drivers keep to routes their hull fits: before, a
 * Hauler followed the foot route into Midnight Keel's 3 m doors, and a Snow Sled into Whiteout Station's hangar doors.
 */
export function vehicleRouteFits(physics: FitPhysics, m: Pick<MountView, 'routeHalfWidth' | 'half'>, path: readonly Vec3[], upTo = Infinity): boolean {
  return runFit(vehicleRouteFitsSteps(physics, m, path, upTo));
}

/** vehicleRouteFits a sample at a time (it yields after each): for a check spread over ticks (FitCheck). `shut` as in routeFitsSteps. */
export function* vehicleRouteFitsSteps(physics: FitPhysics, m: Pick<MountView, 'routeHalfWidth' | 'half'>, path: readonly Vec3[], upTo = Infinity, shut?: Shut): Generator<void, boolean, void> {
  if (!m.routeHalfWidth || !m.half) return true;
  const long = Math.max(m.half[0], m.half[2]);
  const wide = Math.min(m.half[0], m.half[2]);
  const skip = long + wide + 0.5;
  if (!(yield* routeFitsSteps(physics, path, m.routeHalfWidth, skip, upTo, { height: m.half[1] * 2, reach: long }, shut))) return false;
  // The footprint at its routeFit share across (as routeHalfWidth), its whole length along.
  return yield* hullFitsSteps(physics, path, { half: [m.routeHalfWidth, m.half[1], long], height: m.half[1] * 2 }, skip, upTo, shut);
}

/**
 * A vehicle fit check spread over ticks (bot review 2026-12-11, fix 8): vehicleRouteFits over a long route is thousands
 * of rays and boxes (25-47 ms in one tick for one bot, St. Jasper's at 64 bots). `run` goes on with it until the
 * allowance of physics calls it is given is spent (counted, not timed: the same on every machine and run), and returns
 * the answer once there is one, else undefined (more next time).
 */
export class FitCheck {
  /** Physics calls it has made so far. */
  calls = 0;
  /** Where there was no room for it, once it has answered no; the way it takes, once it has answered yes. */
  readonly shut: Shut = {};
  private readonly steps: Generator<void, boolean, void>;

  /** `others`: the mounts standing about (its own may be among them). */
  constructor(physics: FitPhysics, m: Pick<MountView, 'routeHalfWidth' | 'half' | 'body'> & Partial<Pick<MountView, 'pos' | 'afloat'>>, path: readonly Vec3[], upTo = Infinity, others: readonly Pick<MountView, 'pos' | 'body'>[] = []) {
    const world = withoutOwn(physics, m);
    // The ground under a parked vehicle is what it stands on. (A ray from above met its roof: for the hull's sweep that
    // was a hill to drive over, and ways led straight through whatever is under 2.5 m high.)
    const standing = new Map<number | undefined, number>();
    for (const o of others) if (o.body) standing.set(o.body.handle, o.pos.y);
    // (Afloat, the water is its ground: along the bed, metres under its hull, every bank and wreck was a narrow place.)
    const level = m.afloat && m.pos ? m.pos.y : -Infinity;
    const counted: FitPhysics = {
      boxClear: (center, half, skip, levelOnly, yaw) => {
        this.calls++;
        return world.boxClear(center, half, skip, levelOnly, yaw);
      },
      raycastHit: (origin, dir, max) => {
        this.calls++;
        let hit = world.raycastHit(origin, dir, max);
        const water = dir.y < -0.99 ? Math.max(0, origin.y - level) : Infinity;
        const under = standing.get(hit?.handle);
        if (under !== undefined) hit = { dist: origin.y - under };
        return water <= max && water < (hit?.dist ?? Infinity) ? { dist: water } : hit;
      },
    };
    this.steps = vehicleRouteFitsSteps(counted, m, path.map((p) => (p.y < level ? { ...p, y: level } : p)), upTo, this.shut);
  }

  /** On until `allowance` more physics calls are spent (finishing the sample it is on): the answer, or undefined. */
  run(allowance: number): boolean | undefined {
    const stop = this.calls + allowance;
    for (;;) {
      const r = this.steps.next();
      if (r.done) return r.value;
      if (this.calls >= stop) return undefined;
    }
  }
}

/** The seat a bot is in. */
export interface SeatView {
  mount: number;
  seat: number;
  role: SeatRole;
  weapon?: WeaponDefinition;
  arc?: number;
  /** Where the arc is centred, from the mount's forward (side door guns). */
  facing?: number;
  heat: number;
  overheated: boolean;
  /** A standing place where crouch ducks the rider down (Match's rideCrouch: not a real seat, not the wheel, not the plane). */
  ducks?: boolean;
  /** Limited ammunition (SeatDef.ammo: the Tank's shells): rounds aboard, of `maxShells`. Absent: it never runs dry. */
  shells?: number;
  maxShells?: number;
  /** The pickup ids that refill them (SeatAmmo.pickups: the Tank's cannon, the Ammo Box only); absent: none does. */
  refills?: readonly string[];
}

/** Is `p` inside a seat's firing arc and range from the mount? */
export function inArc(m: MountView, seat: { arc?: number; facing?: number; weapon?: WeaponDefinition }, p: Vec3): boolean {
  const d = horizontalDistance(m.pos, p);
  if (!seat.weapon || d > Math.min(seat.weapon.range, 70)) return false;
  if (seat.arc === undefined) return true;
  const a = Math.atan2(p.x - m.pos.x, p.z - m.pos.z);
  return Math.abs(angleDelta(m.yaw + (seat.facing ?? 0), a)) <= seat.arc * 0.92;
}

/** A free turret worth manning against an enemy at `enemy`, within walking reach of `from`. */
export function turretFor(mounts: readonly MountView[], from: Vec3, enemy: Vec3, reach: number, skip?: (m: MountView) => boolean): MountView | null {
  let best: MountView | null = null;
  let bestD = reach;
  for (const m of mounts) {
    if (!m.alive || m.kind !== 'turret' || m.health < 0.35 || m.hostile || skip?.(m)) continue;
    const seat = m.seats.find((s) => s.role === 'gunner' && s.free && s.weapon);
    if (!seat || !inArc(m, seat, enemy)) continue;
    // The turret must be no closer to the enemy than a few metres (don't walk into them).
    if (horizontalDistance(m.pos, enemy) < 10) continue;
    const d = horizontalDistance(m.pos, from) + Math.abs(m.pos.y - from.y) * 3;
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

/** Bots take a tank (a sealed vehicle) over another vehicle up to this much (m) further away, and walk this much further to one. */
export const TANK_PREFERENCE = 15;
/** And it may add this much more (m) to the trip than another vehicle would. */
export const TANK_DETOUR = 20;

/** A free vehicle to drive toward `goal` (a long trip), close to `from`; `skip`: ones the bot won't take (it got stuck in them). */
export function vehicleFor(mounts: readonly MountView[], from: Vec3, goal: Vec3, reach: number, skip?: (m: MountView) => boolean): MountView | null {
  const trip = horizontalDistance(from, goal);
  if (trip < 55) return null;
  let best: MountView | null = null;
  let bestD = Infinity;
  for (const m of mounts) {
    if (!m.alive || m.kind !== 'vehicle' || m.health < 0.5 || m.humanNear || m.hostile || m.burning || m.wedged || skip?.(m)) continue;
    const driver = m.seats.find((s) => s.role === 'driver');
    if (!driver?.free || m.seats.some((s) => !s.free)) continue;
    const walk = horizontalDistance(m.pos, from) + Math.abs(m.pos.y - from.y) * 3;
    // Worth it only if the vehicle is roughly on the way: getting to it adds little to the trip (a tank, a little more).
    if (walk + horizontalDistance(m.pos, goal) > trip + 15 + (m.sealed ? TANK_DETOUR : 0)) continue;
    // A tank (sealed and armed) is worth more than the rest: taken over another as far as TANK_PREFERENCE m nearer.
    const d = walk - (m.sealed ? TANK_PREFERENCE : 0);
    if (walk > reach + (m.sealed ? TANK_PREFERENCE : 0)) continue;
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

/**
 * Bots ride along with a friendly driver: the nearest vehicle (human drivers
 * first) driven by an ally, with a free gunner or passenger seat, within
 * `reach`, and not tearing past too fast to catch.
 */
export function rideFor(mounts: readonly MountView[], from: Vec3, self: number, allies: readonly { slot: number; human?: boolean }[], reach: number, skip?: (m: MountView) => boolean): MountView | null {
  let best: MountView | null = null;
  let bestScore = Infinity;
  for (const m of mounts) {
    if (!m.alive || m.kind !== 'vehicle' || m.health < 0.35 || m.hostile || m.burning || m.wedged || skip?.(m)) continue;
    const by = m.seats.find((s) => s.role === 'driver')?.by;
    if (by === undefined || by === self) continue;
    const driver = allies.find((a) => a.slot === by);
    if (!driver) continue;
    const free = m.seats.filter((s) => s.free && s.role !== 'driver');
    if (!free.length) continue;
    const d = horizontalDistance(m.pos, from) + Math.abs(m.pos.y - from.y) * 3;
    // Not one tearing past; a bot at the wheel won't wait, so only one that is (nearly) stopped or right here.
    const speed = m.speed ?? 0;
    if (d > reach || (speed > 11 && d > 8) || (!driver.human && speed > 2 && d > 6)) continue;
    // A human's ride first, and one with the gun free.
    const score = d - (driver.human ? 10 : 0) - (free.some((s) => s.role === 'gunner') ? 3 : 0);
    if (score < bestScore) {
      best = m;
      bestScore = score;
    }
  }
  return best;
}

/**
 * Does nothing stand between vehicle `m` and `to`, at the height it rides now? Rays from outside its own hull at its
 * middle and sides, at its foot and near its top (a dock's deck stands on posts, with water under it).
 */
export function openWay(physics: Pick<FitPhysics, 'raycastHit'>, m: Pick<MountView, 'pos' | 'half'>, to: Vec3): boolean {
  const [hx, hy, hz] = m.half ?? [0.6, 0.6, 1.2];
  const wide = hx + 0.3;
  const skip = Math.hypot(hx, hz) + 0.2;
  const far = horizontalDistance(m.pos, to);
  const dir = { x: (to.x - m.pos.x) / (far || 1), y: 0, z: (to.z - m.pos.z) / (far || 1) };
  return far <= skip || [-wide, 0, wide].every((s) =>
    [0.4, hy * 2 - 0.1].every((up) => !physics.raycastHit({ x: m.pos.x + dir.x * skip + dir.z * s, y: m.pos.y + up, z: m.pos.z + dir.z * skip - dir.x * s }, dir, far - skip)),
  );
}

/** Straight from where `m` is to `to`, is there room for its hull (its middle and both sides, over what it rides up; ROOM_AHEAD m at most)? */
export function roomTo(all: FitPhysics, m: Pick<MountView, 'pos' | 'half' | 'routeHalfWidth' | 'afloat' | 'body'>, to: Vec3): boolean {
  const physics = withoutOwn(all, m);
  const [dx, dy, dz] = [to.x - m.pos.x, m.afloat ? 0 : to.y - m.pos.y, to.z - m.pos.z];
  const flat = Math.hypot(dx, dz);
  if (flat < 0.1) return true;
  const far = Math.hypot(flat, dy);
  const dir = { x: dx / far, y: dy / far, z: dz / far };
  const wide = (m.routeHalfWidth ?? m.half?.[0] ?? 0.6) + 0.2;
  return [-wide, 0, wide].every((s) => !physics.raycastHit({ x: m.pos.x + (dz / flat) * s, y: m.pos.y + ROOM_UP, z: m.pos.z - (dx / flat) * s }, dir, Math.min(far, ROOM_AHEAD)));
}
const ROOM_UP = 0.9;
const ROOM_AHEAD = 20;

/**
 * A driver goes on to its way's next point within POINT_AT m of one, or within POINT_NEAR m where it has room straight to
 * the next (it cut every corner by 6 m: round a parked car those are a metre apart, and it drove into the car). Past
 * those it has overshot it looks PASS_AHEAD m along the way, for a leg on its own level (within PASS_LEVEL m of height).
 */
const POINT_AT = 2;
const POINT_NEAR = 6;
const PASS_AHEAD = 40;
const PASS_LEVEL = 2;

/**
 * The point of `way` the driver of `m` steers for, `at` being the one it did: past each it has come near, and past those
 * it has overshot, on to the leg it is nearest to by now, where nothing stands between (`open`: from here to there). (A
 * Speeder that went by a corner at 24 m/s turned back for it, and circled it, 40 m on.) `room`: has its hull room
 * straight from here to there (roomTo)?
 */
export function nextPoint(way: readonly Vec3[], at: number, m: Pick<MountView, 'pos' | 'afloat'>, open: (to: Vec3) => boolean, room: (to: Vec3) => boolean): number {
  const { pos } = m;
  const last = way.length - 1;
  let i = at;
  while (i < last && (horizontalDistance(pos, way[i]!) < POINT_AT || (horizontalDistance(pos, way[i]!) < POINT_NEAR && room(way[i + 1]!)))) i++;
  if (i >= last) return i;
  let best = { leg: i, off: horizontalDistance(pos, way[i]!) - 1, foot: null as Vec3 | null };
  let along = 0;
  for (let leg = i + 1; leg <= last && along < PASS_AHEAD; leg++) {
    const [a, b] = [way[leg - 1]!, way[leg]!];
    const len = horizontalDistance(a, b);
    const t = len > 1e-6 ? clamp(((pos.x - a.x) * (b.x - a.x) + (pos.z - a.z) * (b.z - a.z)) / (len * len), 0, 1) : 0;
    const foot = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    const off = horizontalDistance(pos, foot);
    // (On water a leg along the bed is on its level.)
    if (off < best.off && Math.abs((m.afloat ? Math.max(foot.y, pos.y) : foot.y) - pos.y) < PASS_LEVEL) best = { leg, off, foot };
    along += len;
  }
  return best.foot && open(best.foot) && room(best.foot) ? best.leg : i;
}

/** A driver looks this far ahead along its way (s of its speed, and at least and at most so many m), and nearer (halves of it) where its hull has no room straight to there. */
const LOOK_SECONDS = 0.7;
const LOOK_LEAST = 6;
const LOOK_MOST = 18;

/**
 * Where the driver of `m` steers for, `at` being the point of `way` it is on the way to (nextPoint): a place on the way
 * itself, ahead of the one it is beside, so it comes back to the line that was looked at for its hull. (It steered for
 * the point from wherever it was: off to the side after its turn at the start, a sled cut across to the corner behind a
 * parked truck at 23 m/s, and hit the truck.) `room`: has its hull room straight from here to there (roomTo)? `keep`:
 * the speed (m/s) it keeps to: it goes as fast as it has room to look ahead (a hover bike at 31 m/s turns in 13 m, and
 * went into what stood beyond the bend).
 */
export function aimAlong(way: readonly Vec3[], at: number, m: Pick<MountView, 'pos' | 'speed'>, room: (to: Vec3) => boolean): { to: Vec3; keep: number } {
  const to = way[at]!;
  const from = way[at - 1];
  if (!from) return { to, keep: Infinity };
  const len = horizontalDistance(from, to);
  const done = len > 1e-6 ? clamp(((m.pos.x - from.x) * (to.x - from.x) + (m.pos.z - from.z) * (to.z - from.z)) / len, 0, len) : 0;
  const ahead = (d: number): Vec3 => {
    let left = done + d;
    for (let i = at; i < way.length; i++) {
      const [a, b] = [way[i - 1]!, way[i]!];
      const l = horizontalDistance(a, b);
      if (left <= l || i === way.length - 1) {
        const t = l > 1e-6 ? Math.min(1, left / l) : 1;
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
      }
      left -= l;
    }
    return to;
  };
  const look = clamp((m.speed ?? 0) * LOOK_SECONDS, LOOK_LEAST, LOOK_MOST);
  for (const share of [1, 0.5, 0.25]) {
    const p = ahead(look * share);
    if (share < 0.5 || room(p)) return { to: p, keep: share === 1 ? Infinity : Math.max(LOOK_LEAST, look * share) / LOOK_SECONDS };
  }
  return { to, keep: Infinity };
}

/** Driving state kept by the brain while at the wheel. */
export interface DriveState {
  /** Ticks of little progress, and the tick a reverse manoeuvre ends. */
  slow: number;
  reverseUntil: number;
  /** Times it had to back out. */
  unstick: number;
  /** Backing out of something its way led into: once it is out, its driver looks for a way round that (BotBrain.markBump). */
  bumped: boolean;
  last: Vec3 | null;
  /** Its heading at the last look: turning on the spot (tracks) is not standing still. */
  lastYaw?: number;
  /** The headway window: where the vehicle was when it started, and when. */
  anchor: Vec3 | null;
  anchorTick: number;
  /** Still stuck right after backing out (or out of back-outs): time to get out. */
  stuck: boolean;
  /** The tick steer() last did its bookkeeping (an armed pilot calls it twice in a tick). */
  tick: number;
}

export const freshDrive = (): DriveState => ({ slow: 0, reverseUntil: 0, unstick: 0, bumped: false, last: null, anchor: null, anchorTick: 0, stuck: false, tick: -1 });

/**
 * Steering toward the next route point: throttle down for sharp turns and
 * near the end, the brake above `keep` m/s (aimAlong). Stuck (next to no movement for STUCK_SLOW_TICKS, or under
 * STUCK_MIN_PROGRESS m of headway over STUCK_WINDOW_TICKS): back out for
 * RECOVER_TICKS, steering the other way. Stuck again within
 * RECOVER_GRACE_TICKS of that (or MAX_RECOVERIES used up): `st.stuck` is set
 * and it stops trying (the driver gets out).
 */
export function steer(st: DriveState, tick: number, m: MountView, aim: Vec3, distLeft: number, keep = Infinity): { forward: number; right: number } {
  const pos = m.pos;
  const err = angleDelta(m.yaw, Math.atan2(aim.x - pos.x, aim.z - pos.z));
  if (st.stuck) return { forward: 0, right: 0 };
  if (tick < st.reverseUntil) {
    st.last = { ...pos };
    st.anchor = null;
    return { forward: -1, right: clamp(-err * 2, -1, 1) };
  }
  if (st.tick !== tick) {
    st.tick = tick;
    const turned = st.lastYaw === undefined ? 0 : Math.abs(angleDelta(st.lastYaw, m.yaw));
    const moved = (st.last ? horizontalDistance(pos, st.last) : 1) + turned * 2;
    st.last = { ...pos };
    st.lastYaw = m.yaw;
    // Swinging round on the spot (tracks): the headway window starts again once it is facing the way.
    if (m.pivots && turned > 0.004) st.anchor = null;
    st.slow = moved < 0.01 ? st.slow + 1 : Math.max(0, st.slow - 2);
    let stuck = st.slow > STUCK_SLOW_TICKS;
    if (!st.anchor) {
      st.anchor = { ...pos };
      st.anchorTick = tick;
    } else if (tick - st.anchorTick >= STUCK_WINDOW_TICKS) {
      if (horizontalDistance(pos, st.anchor) < STUCK_MIN_PROGRESS) stuck = true;
      st.anchor = { ...pos };
      st.anchorTick = tick;
    }
    if (stuck) {
      st.slow = 0;
      st.anchor = null;
      // The last back-out ended at reverseUntil: stuck again this soon, it didn't help.
      if ((st.unstick > 0 && tick - st.reverseUntil < RECOVER_GRACE_TICKS) || st.unstick >= MAX_RECOVERIES) {
        st.stuck = true;
        return { forward: 0, right: 0 };
      }
      st.unstick++;
      st.reverseUntil = tick + RECOVER_TICKS;
      return { forward: -1, right: clamp(-err * 2, -1, 1) };
    }
  }
  const right = clamp(err * 2.2, -1, 1);
  // Tracks (pivots) turn on the spot for a sharp turn rather than circling round it.
  let forward = Math.abs(err) > 1.4 ? (m.pivots ? 0 : 0.35) : Math.abs(err) > 0.7 ? 0.6 : 1;
  if (distLeft < 25) forward = Math.min(forward, 0.5);
  const over = (m.speed ?? 0) - keep;
  if (over > 0) forward = over > 2 ? -1 : 0;
  return { forward, right };
}

/** About to blow: badly damaged (under its bailHealth, else BAIL_HEALTH), or on fire. Everyone aboard gets out. */
export const aboutToBlow = (m: MountView): boolean => m.health < (m.bailHealth ?? BAIL_HEALTH) || !!m.burning;

/** A headway window (riders watching a bot driver): where the vehicle was when it opened, and when. */
export interface Headway {
  pos: Vec3 | null;
  tick: number;
}

/**
 * True when the vehicle at `pos` covered under `min` m over the last
 * `window` ticks. The window restarts each time it closes, so this costs a
 * subtraction a tick and a distance every few seconds.
 */
export function noHeadway(h: Headway, pos: Vec3, tick: number, window: number, min: number): boolean {
  if (!h.pos) {
    h.pos = { ...pos };
    h.tick = tick;
    return false;
  }
  if (tick - h.tick < window) return false;
  const stuck = horizontalDistance(pos, h.pos) < min;
  h.pos = { ...pos };
  h.tick = tick;
  return stuck;
}

/** The mount an actor sits in, and which seat, or null. */
export function mountOf(mounts: readonly MountView[], slot: number): { mount: MountView; seat: number } | null {
  for (const m of mounts) {
    if (!m.alive) continue;
    for (let i = 0; i < m.seats.length; i++) if (m.seats[i]!.by === slot) return { mount: m, seat: i };
  }
  return null;
}

/** A weapon that does real damage to vehicles: one that says so (vehicleDamage above 1: the rockets), or a big splash (grenade launchers). */
export const antiVehicle = (def: WeaponDefinition): boolean => (def.vehicleDamage ?? 1) > 1 || (def.projectile?.splashDamage ?? 0) >= ANTI_VEHICLE_SPLASH;

/**
 * A vehicle bearing down on `p`: going faster than ROADKILL_SPEED with `p`
 * ahead of it, within ROADKILL_HALF_WIDTH of its line and ROADKILL_LOOKAHEAD
 * seconds. Returns how soon it gets there, which side of its line `p` is on
 * (+1 right, -1 left, as it travels) and the yaw straight out of its path on
 * that side, or null. Arithmetic only (no rays): cheap enough for every bot
 * at decision rate.
 */
export function inVehiclePath(m: MountView, p: Vec3): { eta: number; side: number; away: number } | null {
  const speed = m.speed ?? 0;
  if (!m.alive || m.kind !== 'vehicle' || speed < ROADKILL_SPEED || Math.abs(p.y - m.pos.y) > 3) return null;
  // Backing up, it comes the other way.
  const dir = m.reversing ? -1 : 1;
  const fx = Math.sin(m.yaw) * dir;
  const fz = Math.cos(m.yaw) * dir;
  const dx = p.x - m.pos.x;
  const dz = p.z - m.pos.z;
  const along = dx * fx + dz * fz;
  if (along < 0 || along > speed * ROADKILL_LOOKAHEAD + 3) return null;
  // Right of the way it is going: (fz, -fx).
  const lateral = dx * fz - dz * fx;
  if (Math.abs(lateral) > ROADKILL_HALF_WIDTH) return null;
  const side = lateral >= 0 ? 1 : -1;
  return { eta: along / speed, side, away: Math.atan2(side * fz, -side * fx) };
}

