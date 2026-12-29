import RAPIER from '@dimforge/rapier3d-compat';
import { boxQuat, type WorldBox } from '../map/geometry.ts';
import type { Vec3 } from '../math.ts';
import type { EnvWorldShape } from '../map/environment.ts';
import type { SurfaceTypeId } from './surfaceTypes.ts';
import { envColliderDesc } from './physics.ts';

/**
 * A physics world for looks only: ragdolls, flying debris and blood drops.
 * It has gravity and the level's static shapes but nothing it does feeds back
 * into the game (each client runs its own), so it can never cause a desync.
 */
const GROUP_STATIC = 0x0001;
const GROUP_DEBRIS = 0x0002;
const GROUP_RAGDOLL = 0x0004;
const groups = (member: number, filter: number) => (member << 16) | filter;

export type EffectShape = { kind: 'box'; half: Vec3 } | { kind: 'capsule'; halfHeight: number; radius: number } | { kind: 'ball'; radius: number };
export type EffectLayer = 'debris' | 'ragdoll';

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

/**
 * A ball joint's limits: its frame in each body (rotations in the bodies' own frames) and the range
 * of each angle between the two frames (radians, about the frame's X, Y and Z).
 */
export interface JointLimitSpec {
  frameA: Quat;
  frameB: Quat;
  x: readonly [number, number];
  y: readonly [number, number];
  z: readonly [number, number];
}

/** Same shape to within a centimetre (a pooled collider is kept). */
function sameShape(a: EffectShape, b: EffectShape): boolean {
  if (a.kind !== b.kind) return false;
  const near = (x: number, y: number) => Math.abs(x - y) < 0.01;
  if (a.kind === 'capsule' && b.kind === 'capsule') return near(a.halfHeight, b.halfHeight) && near(a.radius, b.radius);
  if (a.kind === 'ball' && b.kind === 'ball') return near(a.radius, b.radius);
  if (a.kind === 'box' && b.kind === 'box') return near(a.half.x, b.half.x) && near(a.half.y, b.half.y) && near(a.half.z, b.half.z);
  return false;
}

/** The effects world's gravity (m/s²; a little more than real for snappier debris). */
const EFFECTS_GRAVITY = 20;

/** Metres under the lowest static shape below which a body has left the world (it fell through): it is removed. */
export const EFFECTS_FLOOR_MARGIN = 20;

/** One chunk of a debris burst: its cube's edge, where it starts, how it flies and spins. */
export interface DebrisChunk {
  size: number;
  start: Vec3;
  vel: Vec3;
  spin: Vec3;
}

/** A vehicle or turret blowing up throws two bursts (charred and rust-red chunks), sized to its blast. */
export function vehicleDebris(radius: number): { size: number; count: number; speed: number }[] {
  return [
    { size: Math.max(1, radius * 0.4), count: 16, speed: 1.8 },
    { size: Math.max(0.8, radius * 0.3), count: 6, speed: 2.2 },
  ];
}

/**
 * The chunks of a debris burst round `at` (a broken crate, a vehicle blowing up): starts scattered over a
 * `size` cube round it, thrown up and out. Starts can be under the ground (a blast centred less than `size` / 2
 * above it); EffectsWorld.clearOfGround lifts them out.
 */
export function debrisBurst(at: Vec3, size: number, count: number, speed: number, rnd: () => number = Math.random): DebrisChunk[] {
  const out: DebrisChunk[] = [];
  for (let k = 0; k < count; k++) {
    const s = size * (0.15 + rnd() * 0.2);
    const vel = { x: (rnd() - 0.5) * 6 * speed, y: (2 + rnd() * 4) * speed, z: (rnd() - 0.5) * 6 * speed };
    const spin = { x: rnd() * 8, y: rnd() * 8, z: rnd() * 8 };
    const start = { x: at.x + (rnd() - 0.5) * size, y: at.y + (rnd() - 0.5) * size, z: at.z + (rnd() - 0.5) * size };
    out.push({ size: s, start, vel, spin });
  }
  return out;
}

/**
 * Which debris lying about go to keep at most `max` (the oldest first: the list is in the order they were thrown).
 * `shared` entries (spent cases, glass shards: capped on their own) are neither counted nor taken.
 */
export function debrisOverCap(list: readonly { shared?: boolean }[], max: number): number[] {
  let lying = 0;
  for (const d of list) if (!d.shared) lying++;
  const out: number[] = [];
  for (let i = 0; i < list.length && lying > max; i++) {
    if (list[i]!.shared) continue;
    out.push(i);
    lying--;
  }
  return out;
}

/** The lowest point of an environment shape. */
function shapeBottom(sh: EnvWorldShape): number {
  if (sh.kind === 'capsule') return Math.min(sh.a[1], sh.b[1]) - sh.r;
  const pts = sh.kind === 'hull' ? sh.points : sh.positions;
  let y = Infinity;
  for (let i = 1; i < pts.length; i += 3) y = Math.min(y, pts[i]!);
  return y;
}

/** Removals that went through removeBodyQuick (tests read it). */
export const quickRemovals = { count: 0 };

/**
 * World.removeRigidBody without Rapier's walk over every collider in the world (big battles step 4,
 * docs/perf/2026-12-07-big-battles.md). Rapier's RigidBodySet.remove unmaps the body's own colliders, removes it, then
 * calls ColliderSet.unmapRemovedColliders, which copies every collider of the world into a new array and asks the
 * WebAssembly side about each one: on a map of thousands of static shapes that was 2.5 MB of garbage a frame of
 * debris coming and going on St. Jasper's, and thousands of calls a removal. The body's colliders are the only ones
 * that removal takes away, and they were unmapped just before, so the walk finds nothing: it is skipped for this call.
 */
export function removeBodyQuick(world: RAPIER.World, body: RAPIER.RigidBody): void {
  const set = world.colliders as unknown as { unmapRemovedColliders?: () => void };
  if (typeof set?.unmapRemovedColliders !== 'function') {
    world.removeRigidBody(body);
    return;
  }
  const own = Object.prototype.hasOwnProperty.call(set, 'unmapRemovedColliders');
  const saved = set.unmapRemovedColliders;
  set.unmapRemovedColliders = skipUnmap;
  try {
    world.removeRigidBody(body);
    quickRemovals.count++;
  } finally {
    if (own) set.unmapRemovedColliders = saved;
    else delete set.unmapRemovedColliders;
  }
}
const skipUnmap = (): void => {};

/** How an effects world keeps itself light (both on unless a page turns them off to compare: game/perfSwitches.ts). */
export interface EffectsWorldOptions {
  /** Bodies no longer needed stay in the world, out of the way (EffectsWorld.sendAway); off: taken out, ragdolls' parts switched off. */
  spares?: boolean;
  /** Rapier's walk through every handle only as the world is made; off: at every 600th step too. */
  walkOnce?: boolean;
}

/** Spare debris bodies kept at most: past it one no longer needed is taken out. */
export const SPARE_DEBRIS_MAX = 256;

/** Metres below the floor where spare bodies lie. */
const AWAY = 1000;

export class EffectsWorld {
  /** How often what stands still has changed (a breakable wall's section, down or up again). */
  changes = 0;

  /** Gravity now (m/s², down). */
  get gravity(): number {
    return -this.world.gravity.y;
  }

  /** Gravity a multiple of the usual (Lunar's floaty ragdolls, the gravity storm). */
  setGravityScale(scale: number): void {
    this.world.gravity = { x: 0, y: -EFFECTS_GRAVITY * Math.max(0.05, scale), z: 0 };
  }

  readonly world: RAPIER.World;
  private acc = 0;
  /** The level box behind each static collider (the terrain has none): what a shot hit, for its impact (stone, metal, wood …). */
  private readonly boxes = new Map<number, WorldBox>();

  /** The environment shape behind each environment collider (trunks, limbs, boulders, cliffs): its surface. */
  private readonly envSurfaces = new Map<number, SurfaceTypeId>();

  /** The lowest point of the level's static shapes (terrain, boxes, environment): nothing can rest below it. */
  readonly floor: number;

  private readonly spares: boolean;
  private readonly walkOnce: boolean;

  constructor(boxes: readonly WorldBox[], terrain: { positions: Float32Array; indices: Uint32Array } | null = null, shapes: readonly EnvWorldShape[] = [], options: EffectsWorldOptions = {}) {
    this.spares = options.spares ?? true;
    this.walkOnce = options.walkOnce ?? true;
    this.world = new RAPIER.World({ x: 0, y: -EFFECTS_GRAVITY, z: 0 });
    let floor = Infinity;
    if (terrain) for (let i = 1; i < terrain.positions.length; i += 3) floor = Math.min(floor, terrain.positions[i]!);
    for (const b of boxes) floor = Math.min(floor, b.min[1]);
    const statics = groups(GROUP_STATIC, GROUP_DEBRIS | GROUP_RAGDOLL | GROUP_STATIC);
    if (terrain) this.world.createCollider(RAPIER.ColliderDesc.trimesh(terrain.positions, terrain.indices).setCollisionGroups(statics));
    // The same environment colliders as the game's physics (sim/physics.ts envColliderDesc), so a round's
    // local impact lands on the trunk or rock the server's round stopped at.
    for (const sh of shapes) {
      const desc = envColliderDesc(sh);
      if (desc) this.envSurfaces.set(this.world.createCollider(desc.setCollisionGroups(statics).setFriction(0.9)).handle, sh.surface);
    }
    for (const b of boxes) {
      // Invisible walls don't stop bodies and debris; the ground under and round a built map does.
      if (b.kind === 'barrier' && b.sourceId !== 'ground') continue;
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz).setCollisionGroups(statics).setFriction(0.9);
      if (b.pitch || b.roll) desc.setRotation(boxQuat(b.yaw, b.pitch, b.roll));
      else if (b.yaw) desc.setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) });
      const c = this.world.createCollider(desc);
      this.boxes.set(c.handle, b);
      if (b.breakWall !== undefined) this.wallParts(b.breakWall).standing.push(c);
    }
    for (const sh of shapes) floor = Math.min(floor, shapeBottom(sh));
    this.floor = Number.isFinite(floor) ? floor : 0;
    // Rays see colliders only once a step has put them in the query structure: one empty step, so the level answers
    // the first ray (a blast's air-burst test, a debris chunk's clearOfGround) before the first frame's step.
    this.world.step();
  }

  /** Breakable walls (sim/breakWalls.ts): each section's colliders while it stands, and its remains once broken. */
  private readonly walls = new Map<number, { standing: RAPIER.Collider[]; remains: RAPIER.Collider[] }>();

  private wallParts(k: number): { standing: RAPIER.Collider[]; remains: RAPIER.Collider[] } {
    let w = this.walls.get(k);
    if (!w) this.walls.set(k, (w = { standing: [], remains: [] }));
    return w;
  }

  /** A breakable wall section's remains (they stop debris and ragdolls once it is broken). */
  addWallRemains(k: number, remains: readonly WorldBox[]): void {
    const statics = groups(GROUP_STATIC, GROUP_DEBRIS | GROUP_RAGDOLL | GROUP_STATIC);
    for (const b of remains) {
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const c = this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz).setCollisionGroups(statics).setFriction(0.9));
      c.setEnabled(false);
      this.boxes.set(c.handle, b);
      this.wallParts(k).remains.push(c);
    }
  }

  /** A breakable wall section standing or broken: its colliders or its remains'. */
  setWallStanding(k: number, standing: boolean): void {
    const w = this.walls.get(k);
    if (!w) return;
    this.changes++;
    for (const c of w.standing) c.setEnabled(standing);
    for (const c of w.remains) c.setEnabled(!standing);
  }

  /** A body this far down has fallen out of the world (through it, or off its edge): nothing will stop it now. */
  belowWorld(y: number): boolean {
    return y < this.floor - EFFECTS_FLOOR_MARGIN;
  }

  /**
   * Where a debris chunk of half-height `half` starting at `start` should start so it isn't under the ground or in
   * a level shape: the first static surface under the burst's centre height (`at`), straight down over the chunk,
   * with the chunk lifted onto it when it starts below. A chunk started under the terrain's surface is beneath a
   * one-sided mesh with nothing below it and falls out of the world (a vehicle blowing up centres its burst only its
   * half-height above the ground, and scatters chunks over a cube up to 2.4 m across).
   */
  clearOfGround(at: Vec3, start: Vec3, half: number): Vec3 {
    const top = Math.max(at.y, start.y) + half;
    const hit = this.raycast({ x: start.x, y: top, z: start.z }, { x: 0, y: -1, z: 0 }, top - start.y + half + 0.05);
    if (!hit) return start;
    const floor = top - hit.dist;
    return start.y - half < floor + 0.02 ? { x: start.x, y: floor + half + 0.02, z: start.z } : start;
  }

  /** Fixed 60 Hz steps taken so far (simulated time, for ragdolls' settle and freeze on slow frames too). */
  steps = 0;

  /** Advance by wall-clock `dt` in fixed 60 Hz steps (at most six per call, so a hitch can't snowball). */
  step(dt: number): void {
    this.acc = Math.min(this.acc + dt, 6 / 60);
    while (this.acc >= 1 / 60) {
      this.stepWorld();
      this.steps++;
      this.acc -= 1 / 60;
    }
  }

  /**
   * One step of the world. Rapier's World.step() then walks every body and collider handle through a JS callback, and
   * every collider again, to pick up what the step made or removed itself (docs/PERF_96.md, "Performance round 4"):
   * on a map of a few thousand level colliders that was most of a step and half a megabyte of garbage each, as the
   * game's own physics found (sim/physics.ts, commit). Ours are all made and removed through the JS API, which keeps
   * its maps itself: the pipeline runs on its own. (There was a full walk at every 600th step to be safe: 4 to 13 ms in one
   * picture every ten seconds on St. Jasper's, and it never had anything to find: effectsPhysics.test.ts compares the maps
   * with Rapier's own sets after a fight's worth of coming and going.)
   */
  private stepWorld(): void {
    const w = this.world as unknown as Record<string, unknown> & { physicsPipeline?: { step?: (...a: unknown[]) => void }; mapNewSoftBodies?: () => void };
    if (typeof w.physicsPipeline?.step !== 'function' || typeof w.mapNewSoftBodies !== 'function' || !('softBodies' in w) || (!this.walkOnce && this.steps % 600 === 0)) {
      this.world.step();
      return;
    }
    w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
  }

  /**
   * First static surface along a ray: distance, the surface normal and the level box it belongs to (none: the
   * terrain), or the surface type of the environment shape it hit.
   */
  raycast(from: Vec3, dir: Vec3, maxDist: number): { dist: number; normal: Vec3; box?: WorldBox; surface?: SurfaceTypeId } | null {
    const hit = this.world.castRayAndGetNormal(new RAPIER.Ray(from, dir), maxDist, true, undefined, groups(0xffff, GROUP_STATIC));
    if (!hit) return null;
    const box = this.boxes.get(hit.collider.handle);
    const surface = this.envSurfaces.get(hit.collider.handle);
    return { dist: hit.timeOfImpact, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z }, ...(box ? { box } : {}), ...(surface ? { surface } : {}) };
  }

  /** First ragdoll body along a ray (a corpse in the way of a shot): the body, distance and surface normal. */
  raycastRagdoll(from: Vec3, dir: Vec3, maxDist: number): { body: RAPIER.RigidBody; dist: number; normal: Vec3 } | null {
    // Parts given back to the pool are disabled or sent away, but the ray query only learns that on the next step: skip them.
    const live = (c: RAPIER.Collider) => {
      const b = c.parent();
      return !!b && b.isEnabled() && !this.away.has(b.handle);
    };
    const hit = this.world.castRayAndGetNormal(new RAPIER.Ray(from, dir), maxDist, true, undefined, groups(0xffff, GROUP_RAGDOLL), undefined, undefined, live);
    const body = hit?.collider.parent();
    return hit && body ? { body, dist: hit.timeOfImpact, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : null;
  }

  /** A dynamic body. Debris bumps into debris; ragdoll parts only into the level (their joints hold them together). */
  addBody(shape: EffectShape, pos: Vec3, rot: Quat, layer: EffectLayer, o: { vel?: Vec3; spin?: Vec3; density?: number } = {}): RAPIER.RigidBody {
    if (layer === 'debris' && shape.kind === 'box') {
      const spare = this.spareDebris.pop();
      if (spare) {
        const c = spare.collider(0);
        c.setHalfExtents(shape.half);
        c.setDensity(o.density ?? 1);
        this.bringBack(spare, pos, rot, o);
        return spare;
      }
    }
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y, pos.z)
        .setRotation(rot)
        .setLinvel(o.vel?.x ?? 0, o.vel?.y ?? 0, o.vel?.z ?? 0)
        .setAngvel(o.spin ?? { x: 0, y: 0, z: 0 })
        .setLinearDamping(layer === 'ragdoll' ? 0.6 : 0.1)
        .setAngularDamping(layer === 'ragdoll' ? 1.6 : 0.2)
        .setCcdEnabled(true),
    );
    const desc = shape.kind === 'box' ? RAPIER.ColliderDesc.cuboid(shape.half.x, shape.half.y, shape.half.z) : shape.kind === 'capsule' ? RAPIER.ColliderDesc.capsule(shape.halfHeight, shape.radius) : RAPIER.ColliderDesc.ball(shape.radius);
    desc.setDensity(o.density ?? 1).setFriction(0.8).setRestitution(layer === 'debris' ? 0.3 : 0.05);
    desc.setCollisionGroups(layer === 'debris' ? groups(GROUP_DEBRIS, GROUP_STATIC | GROUP_DEBRIS) : groups(GROUP_RAGDOLL, GROUP_STATIC));
    this.world.createCollider(desc, body);
    if (this.spares && layer === 'debris' && shape.kind === 'box') this.debris.add(body.handle);
    return body;
  }

  // Spare bodies (docs/perf/2026-12-29-bodies). In our Rapier (0.21) the step after anything leaves the world, or is
  // switched off, goes through every shape in it: 0.9 ms on St. Jasper's, for one chunk of debris or for ten, and in a
  // fight one leaves at every ninth step. A body that stays on, asleep far below the world, costs nothing there.
  /** Bodies made as boxes of debris: they can be any other box. */
  private readonly debris = new Set<number>();
  private readonly spareDebris: RAPIER.RigidBody[] = [];
  /** Bodies out of the way now, and each one's place down there (its own: debris bumps into debris). */
  private readonly away = new Set<number>();
  private readonly places = new Map<number, number>();

  /** Out of the way: far below the world, weightless, asleep, still switched on. */
  private sendAway(body: RAPIER.RigidBody): void {
    let place = this.places.get(body.handle);
    if (place === undefined) this.places.set(body.handle, (place = this.places.size));
    this.away.add(body.handle);
    body.setGravityScale(0, false);
    body.setTranslation({ x: (place % 64) * 4, y: this.floor - AWAY, z: Math.floor(place / 64) * 4 }, false);
    body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    body.sleep();
  }

  /** In play again, as a new body would be. */
  private bringBack(body: RAPIER.RigidBody, pos: Vec3, rot: Quat, o: { vel?: Vec3; spin?: Vec3 }): void {
    this.away.delete(body.handle);
    body.setGravityScale(1, false);
    body.setTranslation(pos, false);
    body.setRotation(rot, false);
    body.setLinvel(o.vel ?? { x: 0, y: 0, z: 0 }, false);
    body.setAngvel(o.spin ?? { x: 0, y: 0, z: 0 }, false);
    body.wakeUp();
  }

  /** A ball joint holding two bodies together at a shared point (anchors in each body's own frame). */
  ballJoint(a: RAPIER.RigidBody, b: RAPIER.RigidBody, anchorA: Vec3, anchorB: Vec3, limits?: JointLimitSpec): RAPIER.ImpulseJoint {
    const j = this.world.createImpulseJoint(RAPIER.JointData.spherical(anchorA, anchorB), a, b, true);
    if (limits) {
      // The joint's frame on each body, then limits on all three angles between them (Rapier limits
      // 2·asin of the relative rotation's x, y, z). All three: a spherical joint limited on one axis only
      // doesn't hold it.
      j.setLocalFrame1(anchorA, limits.frameA);
      j.setLocalFrame2(anchorB, limits.frameB);
      const raw = (this.world.impulseJoints as unknown as { raw: { jointSetLimits(h: number, axis: number, min: number, max: number): void } }).raw;
      raw.jointSetLimits(j.handle, RAPIER.JointAxis.AngX, limits.x[0], limits.x[1]);
      raw.jointSetLimits(j.handle, RAPIER.JointAxis.AngY, limits.y[0], limits.y[1]);
      raw.jointSetLimits(j.handle, RAPIER.JointAxis.AngZ, limits.z[0], limits.z[1]);
    }
    return j;
  }

  removeJoint(j: RAPIER.ImpulseJoint): void {
    this.world.removeImpulseJoint(j, true);
  }

  // Ragdoll body pool: a body that stops simulating is parked (disabled) and reused by the next death, so a
  // blast that kills ten allocates nothing. Keyed by part (a forearm comes back as a forearm, nearly its size).
  private readonly parked = new Map<string, { body: RAPIER.RigidBody; shape: EffectShape }[]>();
  /** Bodies handed out by the pool and not yet given back. */
  pooledOut = 0;

  /** Park a few ragdolls' worth of bodies up front (key and shape for each). */
  prewarm(parts: readonly { key: string; shape: EffectShape }[], times: number): void {
    for (let i = 0; i < times; i++) {
      for (const p of parts) {
        const body = this.addBody(p.shape, { x: 0, y: -1000 - i, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'ragdoll');
        if (this.spares) this.sendAway(body);
        else body.setEnabled(false);
        let list = this.parked.get(p.key);
        if (!list) this.parked.set(p.key, (list = []));
        list.push({ body, shape: p.shape });
      }
    }
  }

  /** A ragdoll part from the pool (or a new one): placed, moving, awake. */
  takeRagdollBody(key: string, shape: EffectShape, pos: Vec3, rot: Quat, o: { vel?: Vec3; spin?: Vec3; density?: number } = {}): RAPIER.RigidBody {
    this.pooledOut++;
    const p = this.parked.get(key)?.pop();
    if (!p) {
      const body = this.addBody(shape, pos, rot, 'ragdoll', o);
      this.shapes.set(body.handle, shape);
      return body;
    }
    const body = p.body;
    if (!this.spares) body.setEnabled(true);
    const c = body.collider(0);
    if (this.spares && c && shape.kind === 'capsule' && p.shape.kind === 'capsule') {
      if (!sameShape(p.shape, shape)) {
        c.setHalfHeight(shape.halfHeight);
        c.setRadius(shape.radius);
      } else shape = p.shape;
      c.setDensity(o.density ?? 1);
    } else if (!sameShape(p.shape, shape) || !c) {
      if (c) this.world.removeCollider(c, false);
      const desc = shape.kind === 'box' ? RAPIER.ColliderDesc.cuboid(shape.half.x, shape.half.y, shape.half.z) : shape.kind === 'capsule' ? RAPIER.ColliderDesc.capsule(shape.halfHeight, shape.radius) : RAPIER.ColliderDesc.ball(shape.radius);
      desc.setDensity(o.density ?? 1).setFriction(0.8).setRestitution(0.05).setCollisionGroups(groups(GROUP_RAGDOLL, GROUP_STATIC));
      this.world.createCollider(desc, body);
    } else c.setDensity(o.density ?? 1);
    this.shapes.set(body.handle, shape);
    body.setLinearDamping(0.6);
    body.setAngularDamping(1.6);
    this.bringBack(body, pos, rot, o);
    return body;
  }

  /** Give a ragdoll part back to the pool (its joints must be gone). */
  parkRagdollBody(key: string, body: RAPIER.RigidBody): void {
    if (this.away.has(body.handle)) return;
    this.pooledOut--;
    const shape = this.shapes.get(body.handle);
    if (!shape) {
      removeBodyQuick(this.world, body);
      return;
    }
    if (this.spares) this.sendAway(body);
    else body.setEnabled(false);
    let list = this.parked.get(key);
    if (!list) this.parked.set(key, (list = []));
    list.push({ body, shape });
  }

  private readonly shapes = new Map<number, EffectShape>();

  /** A body no longer needed. */
  remove(body: RAPIER.RigidBody): void {
    // (Asked twice, it would be two spares, and two chunks would share it.)
    if (this.away.has(body.handle)) return;
    if (this.debris.has(body.handle) && this.spareDebris.length < SPARE_DEBRIS_MAX) {
      this.sendAway(body);
      this.spareDebris.push(body);
      return;
    }
    this.debris.delete(body.handle);
    removeBodyQuick(this.world, body);
  }

  free(): void {
    this.world.free();
  }
}
