import type RAPIER from '@dimforge/rapier3d-compat';
import type { Rot } from '../map/geometry.ts';
import type { MapDocument } from '../map/schema.ts';
import type { Vec3 } from '../math.ts';
import { PLAYER, TICK_DT, TICK_RATE } from './constants.ts';
import { BUTTON_SPRINT } from './inputs.ts';
import type { PhysicsWorld } from './physics.ts';
import { DESTRUCTIBLE_SPECS, isPhysicalBarrel, yawRot, type ScenarioBodies } from './scenarioDefs.ts';

/**
 * Physics barrels (owner, 2026-12-03; docs/PHYSICS_FX.md, "Physics barrels"): MapMaker's explosive barrels and gas
 * cylinders are rigid bodies on the host's Rapier world. Players, vehicles, blasts and rounds push them; they tip, roll
 * downhill and settle; a hard knock (a fall, a vehicle, landing after a blast threw it) lights a short fuse, so a
 * thrown barrel bursts where it lands. Asleep (most of the time) a barrel is only its stand-in cylinder, a static
 * collider (ScenarioBodies); awake, its body steps once a tick (PhysicsWorld.stepLoose) and the stand-in follows it.
 * Clients draw them from the snapshot's `bp` rows (barrelSnapshot), the host's word: nothing is predicted.
 */
export const BARREL_PHYSICS = {
  /** Barrels awake (stepping) at once; one more wakes in place of the slowest. */
  maxAwake: 24,
  /** kg: what the solver weighs them by against each other (pushes are speeds, not forces). */
  mass: { barrel: 70, gas: 35 } as Record<string, number>,
  friction: 0.6,
  restitution: 0.15,
  /** Asleep once slower than these (m/s, rad/s) for sleepTicks. */
  sleepSpeed: 0.15,
  sleepSpin: 0.4,
  sleepTicks: 30,
  /** Below this speed (m/s), rolling or sliding along the ground loses rollDrag of its speed a second. */
  rollStop: 0.8,
  rollDrag: 1.6,
  /** A change of speed in one tick (m/s) that lights the fuse: a fall of about 3 m at gravity 20, or a hard roll into a wall. */
  hardHit: 11,
  /** The same for a barrel a blast or a vehicle threw: any real landing (it bursts where it lands). */
  thrownHit: 4,
  /** Seconds from a hard hit to the blast. */
  fuse: { barrel: 0.5, gas: 0.35 } as Record<string, number>,
  /** A player walking into one pushes it at this share of their walking speed (m/s at most). */
  playerPush: 1.1,
  maxPlayerPush: 7.5,
  /** A round's push (m/s) for a hit of 30 damage, between a third and twice that. */
  shotPush: 1.5,
  /** A blast's throw (m/s): at its centre, and at the edge of its radius. */
  blastThrow: [14, 4] as const,
  /** A vehicle hitting one: the barrel leaves at the vehicle's speed times this, and up by `vehicleLift` of it. */
  vehicleKick: 1.25,
  vehicleLift: 0.3,
  /** Slower than this (m/s) a vehicle only nudges it; faster, it is thrown (and goes off where it lands). */
  vehicleThrow: 6,
  /** Fallen this far below where it was placed (out of the map): it goes off. */
  killDepth: 150,
} as const;

/** `bp` row flag: the fuse is lit. */
export const BARREL_LIT = 1;

export interface BarrelRt {
  /** Its map entity's index. */
  i: number;
  model: 'barrel' | 'gas';
  /** Half its height, and its radius (m). */
  half: number;
  radius: number;
  body: RAPIER.RigidBody;
  proxy: RAPIER.Collider;
  /** Where it was placed (its middle) and how it stood. */
  start: { pos: Vec3; rot: Rot };
  /** Its middle now, its turn, its speed and spin. */
  pos: Vec3;
  rot: Rot;
  vel: Vec3;
  spin: Vec3;
  awake: boolean;
  /** Ticks in a row it has been nearly still. */
  quiet: number;
  /** Away from where it was placed (sent in snapshots from then on, until the round starts again). */
  moved: boolean;
  alive: boolean;
  /** Thrown by a blast or a vehicle and not yet settled: any landing lights it. */
  thrown: boolean;
  /** The tick its fuse runs out (null: not lit). */
  fuseAt: number | null;
  /** Who set it moving last (credit for its blast). */
  by: number | null;
}

const len = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
/** Rounded to a whole number, never -0 (JSON would carry it as 0). */
const q = (v: number): number => Math.round(v) || 0;

/** Turn `v` by quaternion `q`. */
function rotate(q: Rot, v: Vec3): Vec3 {
  const { x, y, z, w } = q;
  const tx = 2 * (y * v.z - z * v.y);
  const ty = 2 * (z * v.x - x * v.z);
  const tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
}

/** A barrel's axis segment (bottom and top of its middle line) in the world. */
export function barrelAxis(b: Pick<BarrelRt, 'pos' | 'rot' | 'half' | 'radius'>): [Vec3, Vec3] {
  const up = rotate(b.rot, { x: 0, y: b.half, z: 0 });
  return [
    { x: b.pos.x - up.x, y: b.pos.y - up.y, z: b.pos.z - up.z },
    { x: b.pos.x + up.x, y: b.pos.y + up.y, z: b.pos.z + up.z },
  ];
}

/** The closest points between segments p0-p1 and q0-q1, as [on p, on q]. */
function closestOnSegments(p0: Vec3, p1: Vec3, q0: Vec3, q1: Vec3): [Vec3, Vec3] {
  const d1 = { x: p1.x - p0.x, y: p1.y - p0.y, z: p1.z - p0.z };
  const d2 = { x: q1.x - q0.x, y: q1.y - q0.y, z: q1.z - q0.z };
  const r = { x: p0.x - q0.x, y: p0.y - q0.y, z: p0.z - q0.z };
  const a = d1.x * d1.x + d1.y * d1.y + d1.z * d1.z;
  const e = d2.x * d2.x + d2.y * d2.y + d2.z * d2.z;
  const f = d2.x * r.x + d2.y * r.y + d2.z * r.z;
  let s = 0;
  let t = 0;
  if (a < 1e-9 && e < 1e-9) return [p0, q0];
  if (a < 1e-9) t = Math.min(1, Math.max(0, f / e));
  else {
    const c = d1.x * r.x + d1.y * r.y + d1.z * r.z;
    if (e < 1e-9) s = Math.min(1, Math.max(0, -c / a));
    else {
      const b = d1.x * d2.x + d1.y * d2.y + d1.z * d2.z;
      const den = a * e - b * b;
      s = den > 1e-9 ? Math.min(1, Math.max(0, (b * f - c * e) / den)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.min(1, Math.max(0, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.min(1, Math.max(0, (b - c) / a));
      }
    }
  }
  return [
    { x: p0.x + d1.x * s, y: p0.y + d1.y * s, z: p0.z + d1.z * s },
    { x: q0.x + d2.x * t, y: q0.y + d2.y * t, z: q0.z + d2.z * t },
  ];
}

/** Its row in the snapshot (`bp`). */
function barrelRow(b: BarrelRt): number[] {
  return [b.i, q(b.pos.x * 100), q(b.pos.y * 100), q(b.pos.z * 100), q(b.rot.x * 1000), q(b.rot.y * 1000), q(b.rot.z * 1000), q(b.rot.w * 1000), b.fuseAt !== null ? BARREL_LIT : 0];
}

/** Where a row says a barrel is: what a player's page has people walk against (ScenarioState.applyBarrels), and the host too (`stand`). */
export function barrelRowPose(r: readonly number[]): { pos: Vec3; rot: Rot } {
  const rot = { x: r[4]! / 1000, y: r[5]! / 1000, z: r[6]! / 1000, w: r[7]! / 1000 };
  const l = Math.hypot(rot.x, rot.y, rot.z, rot.w) || 1;
  return { pos: { x: r[1]! / 100, y: r[2]! / 100, z: r[3]! / 100 }, rot: { x: rot.x / l, y: rot.y / l, z: rot.z / l, w: rot.w / l } };
}

/**
 * What somebody walking (`walkInto`) does to one barrel this tick: its change of speed and where on it, or null: out of
 * reach, not walked toward, or already going as fast. The page reckons its own player's pushes with it too (barrelGive.ts).
 */
export function walkPush(b: Pick<BarrelRt, 'pos' | 'rot' | 'half' | 'radius' | 'vel'>, feet: Vec3, radius: number, height: number, wish: { x: number; z: number }): { dv: Vec3; at: Vec3 } | null {
  const ws = Math.hypot(wish.x, wish.z);
  if (ws < 0.5) return null;
  const reach = radius + b.radius + b.half + 0.2;
  if (Math.abs(b.pos.x - feet.x) > reach || Math.abs(b.pos.z - feet.z) > reach) return null;
  const p0 = { x: feet.x, y: feet.y + radius, z: feet.z };
  const p1 = { x: feet.x, y: feet.y + Math.max(radius, height - radius), z: feet.z };
  const [a, q] = barrelAxis(b);
  const [onMe, onIt] = closestOnSegments(p0, p1, a, q);
  const dx = onIt.x - onMe.x;
  const dz = onIt.z - onMe.z;
  const gap = Math.hypot(dx, onIt.y - onMe.y, dz);
  if (gap > radius + b.radius + 0.1) return null;
  const h = Math.hypot(dx, dz);
  if (h < 1e-4) return null;
  const nx = dx / h;
  const nz = dz / h;
  const toward = (wish.x * nx + wish.z * nz) / ws;
  if (toward < 0.3) return null;
  const want = Math.min(BARREL_PHYSICS.maxPlayerPush, ws * BARREL_PHYSICS.playerPush * toward);
  const now = b.vel.x * nx + b.vel.z * nz;
  if (now >= want) return null;
  // Half the gap a tick: it gets going over a few ticks, as something heavy does.
  const k = (want - now) * 0.5;
  return { dv: { x: nx * k, y: 0, z: nz * k }, at: { x: onIt.x - nx * b.radius, y: onIt.y, z: onIt.z - nz * b.radius } };
}

/** The map's physics barrels, run by the Scenario (pushes come from the Match). */
export class Barrels {
  readonly list: BarrelRt[] = [];
  private readonly byIndex = new Map<number, BarrelRt>();
  private readonly byProxy = new Map<number, BarrelRt>();
  private readonly byBody = new Map<number, BarrelRt>();
  private awake: BarrelRt[] = [];
  /** Barrels whose fuse is lit. */
  private readonly lit = new Set<BarrelRt>();
  /** The awake cap was reached (once a round: the host logs it). */
  capped = false;

  constructor(
    private readonly physics: PhysicsWorld,
    map: MapDocument,
    private readonly bodies: ScenarioBodies,
  ) {
    map.entities.forEach((e, i) => {
      if (!isPhysicalBarrel(e)) return;
      const proxy = bodies.colliderOf(i);
      if (!proxy) return;
      const spec = DESTRUCTIBLE_SPECS[e.model];
      const model = e.model as 'barrel' | 'gas';
      const { body } = physics.createLooseBody(spec.half.y, spec.half.x, BARREL_PHYSICS.mass[model] ?? 50, BARREL_PHYSICS.friction, BARREL_PHYSICS.restitution);
      const pos = { x: e.position[0], y: e.position[1] + spec.half.y, z: e.position[2] };
      const rot = yawRot(e.yaw);
      const b: BarrelRt = { i, model, half: spec.half.y, radius: spec.half.x, body, proxy, start: { pos, rot }, pos: { ...pos }, rot: { ...rot }, vel: { x: 0, y: 0, z: 0 }, spin: { x: 0, y: 0, z: 0 }, awake: false, quiet: 0, moved: false, alive: true, thrown: false, fuseAt: null, by: null };
      this.list.push(b);
      this.byIndex.set(i, b);
      this.byProxy.set(proxy.handle, b);
      this.byBody.set(body.handle, b);
    });
  }

  get size(): number {
    return this.list.length;
  }

  get awakeCount(): number {
    return this.awake.length;
  }

  get(i: number): BarrelRt | undefined {
    return this.byIndex.get(i);
  }

  /** Every barrel back where it was placed, still (a new round). */
  reset(): void {
    for (const b of this.list) {
      b.pos = { ...b.start.pos };
      b.rot = { ...b.start.rot };
      b.vel = { x: 0, y: 0, z: 0 };
      b.spin = { x: 0, y: 0, z: 0 };
      b.awake = false;
      b.quiet = 0;
      b.moved = false;
      b.alive = true;
      b.thrown = false;
      b.fuseAt = null;
      b.by = null;
      this.bodies.setPose(b.i, b.pos, b.rot);
    }
    this.awake = [];
    this.lit.clear();
    this.capped = false;
  }

  /**
   * Put its stand-in, what people walk against, where the snapshot's row has it. At its exact place, a few millimetres
   * of rounding decided on the host alone whether a leaning barrel could be stepped up on, and put the page right by a metre.
   */
  private stand(b: BarrelRt): void {
    const at = b.moved || b.fuseAt !== null ? barrelRowPose(barrelRow(b)) : b.start;
    this.bodies.setPose(b.i, at.pos, at.rot);
  }

  /** It went off (or was broken some other way): out of play until the round starts again. */
  gone(i: number): void {
    const b = this.byIndex.get(i);
    if (!b || !b.alive) return;
    b.alive = false;
    b.fuseAt = null;
    this.lit.delete(b);
    if (b.awake) this.sleep(b);
  }

  /** Wake a barrel (start stepping it). False when it can't be (gone). At the cap, the slowest awake one sleeps for it. */
  private wake(b: BarrelRt): boolean {
    if (!b.alive) return false;
    if (b.awake) return true;
    if (this.awake.length >= BARREL_PHYSICS.maxAwake) {
      this.capped = true;
      let slow: BarrelRt | null = null;
      for (const a of this.awake) if (!slow || len(a.vel) < len(slow.vel)) slow = a;
      if (slow) this.sleep(slow);
    }
    b.awake = true;
    b.quiet = 0;
    this.awake.push(b);
    return true;
  }

  private sleep(b: BarrelRt): void {
    b.awake = false;
    b.vel = { x: 0, y: 0, z: 0 };
    b.spin = { x: 0, y: 0, z: 0 };
    b.thrown = false;
    b.quiet = 0;
    this.awake = this.awake.filter((a) => a !== b);
  }

  /**
   * Change a barrel's speed by `dv` (m/s), as if struck at `at` (a point on it: off its middle it spins too). `thrown`:
   * a blast or vehicle threw it, so its landing lights it. `by`: who did it.
   */
  push(i: number, dv: Vec3, at: Vec3 | null = null, by: number | null = null, thrown = false): void {
    const b = this.byIndex.get(i);
    if (!b || !this.wake(b)) return;
    b.vel = { x: b.vel.x + dv.x, y: b.vel.y + dv.y, z: b.vel.z + dv.z };
    if (at) {
      // Spin from the push's lever arm: Δω = (r × Δv) / k², k² a solid cylinder's radius of gyration across its axis.
      const r = { x: at.x - b.pos.x, y: at.y - b.pos.y, z: at.z - b.pos.z };
      const k2 = (3 * b.radius * b.radius + 4 * b.half * b.half) / 12;
      b.spin = { x: b.spin.x + (r.y * dv.z - r.z * dv.y) / k2, y: b.spin.y + (r.z * dv.x - r.x * dv.z) / k2, z: b.spin.z + (r.x * dv.y - r.y * dv.x) / k2 };
    }
    if (thrown) b.thrown = true;
    if (by !== null) b.by = by;
  }

  /** Light a barrel's fuse (if not already): it goes off in BARREL_PHYSICS.fuse seconds. */
  light(i: number, tick: number, by: number | null = null): void {
    const b = this.byIndex.get(i);
    if (!b || !b.alive || b.fuseAt !== null) return;
    b.fuseAt = tick + Math.round((BARREL_PHYSICS.fuse[b.model] ?? 0.5) * TICK_RATE);
    if (by !== null) b.by = by;
    this.lit.add(b);
    // (From now on its row goes out, moved or not.)
    this.stand(b);
  }

  /** A round struck barrel `i` at `at` going along `dir` (normalised) for `amount` damage: it is nudged. */
  shot(i: number, at: Vec3, dir: Vec3, amount: number, by: number | null): void {
    const k = BARREL_PHYSICS.shotPush * Math.min(2, Math.max(1 / 3, amount / 30));
    this.push(i, { x: dir.x * k, y: dir.y * k, z: dir.z * k }, at, by);
  }

  /** A blast at `at` of `radius`: barrels in reach (and in sight of it: `clear`) are thrown from it. */
  blast(at: Vec3, radius: number, by: number | null, clear: (from: Vec3, to: Vec3) => boolean): void {
    for (const b of this.list) {
      if (!b.alive) continue;
      const dx = b.pos.x - at.x;
      const dy = b.pos.y - at.y;
      const dz = b.pos.z - at.z;
      const d = Math.max(0, Math.hypot(dx, dy, dz) - b.radius);
      if (d > radius) continue;
      const centre = Math.hypot(dx, dy, dz);
      if (centre > b.radius + 0.15 && !clear(at, b.pos)) continue;
      const [near, far] = BARREL_PHYSICS.blastThrow;
      const speed = near + (far - near) * (d / radius);
      // Out from the blast and up (a blast on the ground throws things up more than along it).
      const h = Math.hypot(dx, dz);
      const out = centre > 0.05 ? { x: dx / centre, y: Math.max(0.35, dy / centre), z: dz / centre } : { x: 0, y: 1, z: 0 };
      const ol = len(out);
      const dv = { x: (out.x / ol) * speed, y: (out.y / ol) * speed, z: (out.z / ol) * speed };
      // Struck on the side facing the blast, low: it tumbles.
      const hit = h > 0.05 ? { x: b.pos.x - (dx / h) * b.radius, y: b.pos.y - b.half * 0.5, z: b.pos.z - (dz / h) * b.radius } : null;
      this.push(b.i, dv, hit, by, true);
    }
  }

  /**
   * A player walking into barrels: the feet at `feet`, `radius` wide and `height` tall, wanting to go at `wish` (m/s,
   * level). A barrel touching them that they walk toward is pushed along at about their speed.
   */
  walkInto(feet: Vec3, radius: number, height: number, wish: { x: number; z: number }, by: number | null): void {
    for (const b of this.list) {
      const p = b.alive ? walkPush(b, feet, radius, height, wish) : null;
      if (p) this.push(b.i, p.dv, p.at, by);
    }
  }

  /**
   * A vehicle's body (an upright box: `centre`, `half`, turned `yaw`) moving at `vel` (m/s): barrels it runs into are
   * knocked away, thrown when it is fast (they go off where they land).
   */
  vehicleHit(centre: Vec3, half: Vec3, yaw: number, vel: Vec3, by: number | null): void {
    const speed = len(vel);
    if (speed < 1) return;
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    for (const b of this.list) {
      if (!b.alive) continue;
      const dx = b.pos.x - centre.x;
      const dy = b.pos.y - centre.y;
      const dz = b.pos.z - centre.z;
      // In the vehicle's frame (yaw about +Y: local x = right, z = forward).
      const lx = dx * c - dz * s;
      const lz = dx * s + dz * c;
      const r = b.radius + 0.1;
      if (Math.abs(lx) > half.x + r || Math.abs(lz) > half.z + r || Math.abs(dy) > half.y + b.half + 0.1) continue;
      const h = Math.hypot(dx, dz) || 1;
      const out = { x: dx / h, z: dz / h };
      // Already getting away from it: leave it be.
      const rel = (b.vel.x - vel.x) * out.x + (b.vel.z - vel.z) * out.z;
      if (rel > 0.5 && len(b.vel) >= speed) continue;
      const k = BARREL_PHYSICS.vehicleKick;
      const thrown = speed >= BARREL_PHYSICS.vehicleThrow;
      const target = { x: vel.x * k + out.x * 1.5, y: thrown ? Math.min(6, speed * BARREL_PHYSICS.vehicleLift) : 0.5, z: vel.z * k + out.z * 1.5 };
      const hit = { x: b.pos.x - out.x * b.radius, y: b.pos.y + b.half * 0.4, z: b.pos.z - out.z * b.radius };
      this.push(b.i, { x: target.x - b.vel.x, y: target.y - b.vel.y, z: target.z - b.vel.z }, hit, by, thrown);
    }
  }

  /** Wake the sleeping barrels within a metre of `box` (what held one up may have gone). */
  wakeNear(box: { center: Vec3; half: Vec3 }): void {
    const r = Math.max(box.half.x, box.half.y, box.half.z) + 1;
    for (const b of this.list) {
      if (!b.alive || b.awake) continue;
      if (Math.abs(b.pos.x - box.center.x) < r + b.radius && Math.abs(b.pos.y - box.center.y) < r + b.half && Math.abs(b.pos.z - box.center.z) < r + b.radius) this.wake(b);
    }
  }

  /**
   * Moved barrels as things for bots to step round (BotWorldView.ice: slot -1, the ground point under each and its
   * half size), as the navmesh has them only where they were placed.
   */
  obstacles(): { slot: number; pos: Vec3; half: Vec3 }[] {
    const out: { slot: number; pos: Vec3; half: Vec3 }[] = [];
    for (const b of this.list) {
      if (!b.alive || !b.moved) continue;
      const [a, q] = barrelAxis(b);
      const reach = Math.max(Math.abs(q.x - a.x), Math.abs(q.z - a.z)) / 2 + b.radius;
      const low = Math.min(a.y, q.y) - b.radius * Math.sqrt(Math.max(0, 1 - ((q.y - a.y) / (2 * b.half)) ** 2));
      out.push({ slot: -1, pos: { x: b.pos.x, y: low, z: b.pos.z }, half: { x: reach, y: b.pos.y - low, z: reach } });
    }
    return out;
  }

  /** Lit barrels' blast reach (`radius` round each, for bots to keep out of while it burns). */
  litAreas(radius: number): { min: Vec3; max: Vec3 }[] {
    const out: { min: Vec3; max: Vec3 }[] = [];
    for (const b of this.lit) {
      if (!b.alive) continue;
      out.push({ min: { x: b.pos.x - radius, y: b.pos.y - 2, z: b.pos.z - radius }, max: { x: b.pos.x + radius, y: b.pos.y + 2, z: b.pos.z + radius } });
    }
    return out;
  }

  /** Barrels (alive, awake or not) whose stand-in is near `at` within `r` (their middles). */
  near(at: Vec3, r: number): BarrelRt[] {
    return this.list.filter((b) => b.alive && Math.hypot(b.pos.x - at.x, b.pos.y - at.y, b.pos.z - at.z) <= r);
  }

  /**
   * One tick: the awake barrels step (gravity `gravity` m/s², `players` the capsules of those who might be in the way),
   * a hard knock lights a fuse, a still one sleeps, a sleeping one hit by another wakes. Returns the barrels whose fuse
   * ran out this tick (and any fallen out of the map): the scenario sets them off.
   */
  step(tick: number, gravity: number, players: readonly { pos: Vec3; collider: RAPIER.Collider }[]): BarrelRt[] {
    if (this.awake.length) {
      const dt = TICK_DT;
      const before = new Map<BarrelRt, Vec3>();
      for (const b of this.awake) {
        const v = { x: b.vel.x, y: b.vel.y - gravity * dt, z: b.vel.z };
        before.set(b, v);
        b.body.setTranslation(b.pos, false);
        b.body.setRotation(b.rot, false);
        b.body.setLinvel(v, false);
        b.body.setAngvel(b.spin, false);
      }
      // Capsules near an awake barrel only (the rest stay off).
      const near: RAPIER.Collider[] = [];
      for (const p of players) {
        for (const b of this.awake) {
          const r = b.half + b.radius + len(b.vel) * dt + 1.5;
          if (Math.abs(p.pos.x - b.pos.x) < r && Math.abs(p.pos.z - b.pos.z) < r && Math.abs(p.pos.y + 0.9 - b.pos.y) < r + 1) {
            near.push(p.collider);
            break;
          }
        }
      }
      const woken: { b: BarrelRt; dv: Vec3 }[] = [];
      this.physics.stepLoose(
        this.awake.map((b) => ({ body: b.body, proxy: b.proxy })),
        near,
        dt,
        (body, other, normal) => {
          // A sleeping barrel struck by an awake one wakes with a share of the blow.
          const hit = this.byProxy.get(other.handle);
          const from = this.byBody.get(body.handle);
          if (!hit || !from || hit.awake || !hit.alive) return;
          const v = before.get(from) ?? from.vel;
          const along = Math.max(0, v.x * normal.x + v.y * normal.y + v.z * normal.z);
          woken.push({ b: hit, dv: { x: normal.x * along * 0.6, y: normal.y * along * 0.6, z: normal.z * along * 0.6 } });
        },
      );
      for (const b of [...this.awake]) {
        const p = b.body.translation();
        const q = b.body.rotation();
        const v = b.body.linvel();
        const w = b.body.angvel();
        b.pos = { x: p.x, y: p.y, z: p.z };
        const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1;
        b.rot = { x: q.x / ql, y: q.y / ql, z: q.z / ql, w: q.w / ql };
        b.vel = { x: v.x, y: v.y, z: v.z };
        b.spin = { x: w.x, y: w.y, z: w.z };
        b.moved ||= Math.hypot(b.pos.x - b.start.pos.x, b.pos.y - b.start.pos.y, b.pos.z - b.start.pos.z) > 0.01 || Math.abs(b.rot.x * b.start.rot.x + b.rot.y * b.start.rot.y + b.rot.z * b.start.rot.z + b.rot.w * b.start.rot.w) < 0.9999;
        // A hard knock: the speed changed by more than gravity and damping account for.
        const was = before.get(b)!;
        const knock = Math.hypot(b.vel.x - was.x, b.vel.y - was.y, b.vel.z - was.z);
        if (knock >= (b.thrown ? BARREL_PHYSICS.thrownHit : BARREL_PHYSICS.hardHit)) this.light(b.i, tick);
        this.stand(b);
        // Rolling resistance: slow and not falling, it loses speed and spin (Rapier's round body would roll on across
        // flat ground for half a minute; on a slope of more than about 5° gravity still wins and it rolls on down).
        if (Math.abs(b.vel.y) < 0.3 && len(b.vel) < BARREL_PHYSICS.rollStop) {
          const k = Math.max(0, 1 - BARREL_PHYSICS.rollDrag * dt);
          b.vel = { x: b.vel.x * k, y: b.vel.y, z: b.vel.z * k };
          b.spin = { x: b.spin.x * k, y: b.spin.y * k, z: b.spin.z * k };
        }
        if (len(b.vel) < BARREL_PHYSICS.sleepSpeed && len(b.spin) < BARREL_PHYSICS.sleepSpin) b.quiet++;
        else b.quiet = 0;
        if (b.quiet >= BARREL_PHYSICS.sleepTicks) this.sleep(b);
      }
      for (const { b, dv } of woken) {
        // (The wake may be a near touch on a resting neighbour: only a real blow moves it.)
        if (len(dv) > 0.3) this.push(b.i, dv, null, null);
      }
      this.physics.commit();
    }
    const out: BarrelRt[] = [];
    for (const b of this.lit) if (b.fuseAt !== null && tick >= b.fuseAt) out.push(b);
    for (const b of this.awake) if (b.pos.y < b.start.pos.y - BARREL_PHYSICS.killDepth && !out.includes(b)) out.push(b);
    return out;
  }

  /**
   * The `bp` rows (protocol.ts): every barrel moved from where it was placed and not gone, by entity index, as
   * [entity index, x, y, z (cm), qx, qy, qz, qw (× 1000), flags (BARREL_LIT)]. Undefined when none has moved.
   */
  snapshot(): number[][] | undefined {
    let out: number[][] | undefined;
    for (const b of this.list) {
      if (!b.alive || (!b.moved && b.fuseAt === null)) continue;
      (out ??= []).push(barrelRow(b));
    }
    return out;
  }
}

/** Where an input wants to go (m/s, level): its sticks turned by its yaw at running speed (a sprint a third faster). */
export function wishOf(input: { yaw: number; forward: number; right: number; buttons: number }): { x: number; z: number } {
  const sin = Math.sin(input.yaw);
  const cos = Math.cos(input.yaw);
  let x = sin * input.forward + cos * input.right;
  let z = cos * input.forward - sin * input.right;
  const l = Math.hypot(x, z);
  if (l > 1) {
    x /= l;
    z /= l;
  }
  const speed = PLAYER.runSpeed * ((input.buttons & BUTTON_SPRINT) !== 0 && input.forward > 0.3 ? 1.35 : 1);
  return { x: x * speed, z: z * speed };
}
