import RAPIER from '@dimforge/rapier3d-compat';
import { boxQuat, type Rot, type WorldBox } from '../map/geometry.ts';
import type { Vec3 } from '../math.ts';
import { PLAYER, quantize } from './constants.ts';
import { simProfile } from './profile.ts';
import { hypot } from '../math.ts';
import type { EnvWorldShape } from '../map/environment.ts';
import type { SurfaceTypeId } from './surfaceTypes.ts';
import type { MapDocument, MapEntity } from '../map/schema.ts';
import { propShotFile, type PropShotShapes } from './propShotShapes.ts';

/**
 * A Rapier collider for an environment shape (map/environment.ts), groups unset: a capsule turned from +Y onto its
 * axis, a convex hull, or a triangle mesh. Null when Rapier can't make it (a degenerate hull).
 */
export function envColliderDesc(sh: EnvWorldShape): RAPIER.ColliderDesc | null {
  if (sh.kind === 'capsule') {
    const d = { x: sh.b[0] - sh.a[0], y: sh.b[1] - sh.a[1], z: sh.b[2] - sh.a[2] };
    const len = Math.hypot(d.x, d.y, d.z);
    const c = { x: (sh.a[0] + sh.b[0]) / 2, y: (sh.a[1] + sh.b[1]) / 2, z: (sh.a[2] + sh.b[2]) / 2 };
    const desc = RAPIER.ColliderDesc.capsule(Math.max(1e-4, len / 2), sh.r).setTranslation(c.x, c.y, c.z);
    if (len > 1e-6) {
      // The shortest turn taking +Y onto the axis.
      const ux = d.x / len;
      const uy = d.y / len;
      const uz = d.z / len;
      const w = 1 + uy;
      if (w < 1e-6) desc.setRotation({ x: 1, y: 0, z: 0, w: 0 });
      else {
        const q = { x: uz, y: 0, z: -ux, w };
        const ql = Math.hypot(q.x, q.y, q.z, q.w);
        desc.setRotation({ x: q.x / ql, y: 0, z: q.z / ql, w: q.w / ql });
      }
    }
    return desc;
  }
  if (sh.kind === 'hull') return RAPIER.ColliderDesc.convexHull(new Float32Array(sh.points));
  return RAPIER.ColliderDesc.trimesh(new Float32Array(sh.positions), new Uint32Array(sh.indices));
}

let initPromise: Promise<void> | undefined;

/** Load the Rapier WASM module once. Safe to call repeatedly. */
export function initPhysics(): Promise<void> {
  initPromise ??= RAPIER.init();
  return initPromise;
}

// Interaction groups: high 16 bits = membership, low 16 bits = filter.
const GROUP_WORLD = 0x0001;
const GROUP_PLAYER = 0x0002;
/** Force fields: they stop bodies moving (players, vehicles) but never shots, sight or other queries. */
const GROUP_FIELD = 0x0004;
/** The terrain: static geometry like the rest, in a group of its own so coarse moves can leave it out. */
const GROUP_TERRAIN = 0x0008;
const groups = (membership: number, filter: number): number => ((membership << 16) | filter) >>> 0;
/** Lattices: see below (SHOT_QUERY, SIGHT_QUERY). */
const GROUP_LATTICE = 0x0080;
/** Loose objects: see GROUP_LOOSE_BODY below. */
const GROUP_LOOSE = 0x0200;
const LATTICE_COLLIDER_GROUPS = groups(GROUP_LATTICE, 0xffff);
const WORLD_COLLIDER_GROUPS = groups(GROUP_WORLD, 0xffff);
const TERRAIN_COLLIDER_GROUPS = groups(GROUP_TERRAIN, 0xffff);
const PLAYER_COLLIDER_GROUPS = groups(GROUP_PLAYER, 0xffff);
/** A player's capsule that stays switched on (createPlayerCollider `standing`): nothing meets it. */
const PLAYER_STANDING_GROUPS = groups(GROUP_PLAYER, 0);
/** Queries that should only see static map geometry (movement, line of sight, shot occlusion). */
const WORLD_ONLY_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_LATTICE);
const FIELD_COLLIDER_GROUPS = groups(GROUP_FIELD, 0xffff);
/** Breakable glass panes: they stop bodies moving, never shots or sight (shots break them on the way, see sim/glass.ts). */
const GROUP_GLASS = 0x0010;
/** Reinforced (bulletproof) glass: stops bodies and shots, never sight. */
const GROUP_ARMOR_GLASS = 0x0020;
const GLASS_COLLIDER_GROUPS = groups(GROUP_GLASS, 0xffff);
const ARMOR_GLASS_COLLIDER_GROUPS = groups(GROUP_ARMOR_GLASS, 0xffff);
/**
 * Environment shapes that stop shots and sight but not movement (a tree's thick limbs overhead: `blocks: 'shots'`,
 * content/environment.ts): in the shot and sight queries, never in movement.
 */
const GROUP_SHOTS_ONLY = 0x0040;
const SHOTS_ONLY_COLLIDER_GROUPS = groups(GROUP_SHOTS_ONLY, 0xffff);
/**
 * Lattices (map/edgeShapes.ts edgeLattice: the bars, posts and rails of bars, barred gates and fences): solid to bodies
 * and to shots (a round that strikes a bar stops there), never to sight lines; bots fire through the gaps too
 * (botShotHit leaves them out), as a player does.
 */
/** Movement queries: static geometry, force fields, glass and lattices. */
const MOVE_QUERY = groups(0xffff, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
/** Coarse moves (moveCharacter with a ground function): everything but the terrain, which the function stands in for. */
const MOVE_NO_TERRAIN_QUERY = groups(0xffff, GROUP_WORLD | GROUP_FIELD | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
/** Shots and thrown things: static geometry, bulletproof glass, lattices, shots-only environment shapes and loose objects. */
const SHOT_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_ARMOR_GLASS | GROUP_SHOTS_ONLY | GROUP_LATTICE | GROUP_LOOSE);
/** A bot's "would my round get there" check (botShotHit): a shot, through a lattice's gaps. */
const BOT_SHOT_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_ARMOR_GLASS | GROUP_SHOTS_ONLY | GROUP_LOOSE);
/** Glass on a sight line (PhysicsWorld.glassBetween: bots notice someone behind a window more slowly): panes of either kind. */
const GLASS_QUERY = groups(0xffff, GROUP_GLASS | GROUP_ARMOR_GLASS);
/** Sight lines and world rays: static geometry and shots-only environment shapes (a thick limb hides you too); not lattices. */
const SIGHT_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_SHOTS_ONLY);
/** What wheels stand on (PhysicsWorld.groundBelow): everything solid but players and force fields. */
const GROUND_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
/** What a dropped weapon lies on (PhysicsWorld.dropGround): the level, terrain, glass and scenario boxes; no lattices or fields. */
const DROP_QUERY = groups(0xffff, GROUP_WORLD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS);
/**
 * A rigid vehicle's hull as a Rapier body (createChassisBody, driving physics 4): it meets what bodies meet (static
 * geometry, vehicles' boxes, fields, glass, lattices), never players, shots-only shapes or other hulls; no query sees it.
 */
const GROUP_HULL = 0x0100;
const HULL_COLLIDER_GROUPS = groups(GROUP_HULL, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE);
/**
 * Loose objects (physics barrels, sim/barrels.ts): the collider that stands for one where it lies stops players, shots
 * and thrown things, and other loose bodies; never vehicles (their hulls, probes and wheels pass, and the match kicks
 * the barrel aside), sight lines, dropped weapons or the level-only queries. Moving one never bumps structureVersion.
 */
const LOOSE_COLLIDER_GROUPS = groups(GROUP_LOOSE, 0xffff);
/**
 * A loose object's own body (PhysicsWorld.createLooseBody), on only while stepLoose steps it: it meets the level,
 * terrain, built pieces and vehicles' boxes, glass, lattices, fields, other loose objects and the players stepLoose
 * is given; never hulls or shots-only shapes.
 */
const GROUP_LOOSE_BODY = 0x0400;
const LOOSE_BODY_GROUPS = groups(GROUP_LOOSE_BODY, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE | GROUP_LOOSE_BODY | GROUP_PLAYER);
/** A player's movement (moveCharacter, headroom): what MOVE_QUERY has, and loose objects. */
const PLAYER_MOVE_QUERY = groups(0xffff, GROUP_WORLD | GROUP_FIELD | GROUP_TERRAIN | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE);
const PLAYER_MOVE_NO_TERRAIN_QUERY = groups(0xffff, GROUP_WORLD | GROUP_FIELD | GROUP_GLASS | GROUP_ARMOR_GLASS | GROUP_LATTICE | GROUP_LOOSE);
/** Where a vehicle's hull body waits between its steps (PhysicsWorld.hullAway): under every map. */
const HULL_AWAY = -1000;
const DOWN = { x: 0, y: -1, z: 0 };
const MAX_SLOPE_TAN = Math.tan((PLAYER.maxSlopeDegrees * Math.PI) / 180);

/**
 * Fewer, bigger colliders for the same solid space: unturned boxes with the
 * same cross-section that touch or overlap end to end along x, then along z,
 * become one (a run of floor tiles, a wall along several rooms): fewer
 * candidates for every move and sight check, and no seams between
 * neighbouring boxes for a capsule to catch on. Turned boxes stay as they are.
 */
export function mergeBoxes(boxes: readonly WorldBox[], sources?: Map<WorldBox, WorldBox[]>): WorldBox[] {
  const out: WorldBox[] = [];
  // `sources`: for each merged box, the boxes it was made from (a box left as it was has no entry).
  const from = (b: WorldBox): WorldBox[] => sources?.get(b) ?? [b];
  let flat: WorldBox[] = [];
  for (const b of boxes) (b.yaw || b.pitch || b.roll ? out : flat).push(b);
  const k = (n: number) => Math.round(n * 1e4);
  for (const axis of [0, 2] as const) {
    const other = axis === 0 ? 2 : 0;
    const groups = new Map<string, WorldBox[]>();
    for (const b of flat) {
      const key = `${k(b.min[1])},${k(b.max[1])},${k(b.min[other])},${k(b.max[other])}${b.lattice ? ',l' : ''}${b.bodyOnly ? ',b' : ''}${b.thick ? `,${k(b.thick)}` : ''}`;
      let g = groups.get(key);
      if (!g) groups.set(key, (g = []));
      g.push(b);
    }
    const merged: WorldBox[] = [];
    for (const g of groups.values()) {
      g.sort((a, b) => a.min[axis] - b.min[axis]);
      let cur: WorldBox | null = null;
      for (const b of g) {
        if (cur && b.min[axis] <= cur.max[axis] + 1e-4) {
          if (b.max[axis] > cur.max[axis]) cur.max[axis] = b.max[axis];
          if (sources) sources.get(cur)!.push(...from(b));
        } else {
          if (cur) merged.push(cur);
          cur = { ...b, min: [...b.min], max: [...b.max] };
          if (sources) sources.set(cur, [...from(b)]);
        }
      }
      if (cur) merged.push(cur);
    }
    flat = merged;
  }
  return [...out, ...flat];
}

/** Height of the terrain at (x, z), or null off it (PhysicsWorld.moveCharacter's coarse moves). */
export type GroundHeight = (x: number, z: number) => number | null;

const CAPSULE_HALF_HEIGHT = (PLAYER.height - PLAYER.radius * 2) / 2;
const CONTROLLER_OFFSET = 0.02;
/**
 * Each move starts this far above the stored position. Quantised positions can
 * land a hair inside the controller's skin offset, which makes Rapier refuse to
 * move the capsule at all; starting slightly higher and letting snap-to-ground
 * settle it back keeps movement reliable and still deterministic.
 */
const START_LIFT = CONTROLLER_OFFSET / 2;
/** A move that ends inside the level and this far (m) lower than it began sank through the floor (moveCharacter). */
const SUNK = CONTROLLER_OFFSET;

/** A rigid vehicle's state as Rapier steps it (wheelPhysics.ts RigidState's body part): written in, stepped, read back. */
export interface ChassisPose {
  pos: Vec3;
  q: Rot;
  vel: Vec3;
  spin: Vec3;
}

/** What a hull's contacts did in one step (ChassisWorld.solve). */
export interface ChassisContacts {
  /** Touching something (a contact the solver pushed on). */
  touching: boolean;
  /** The normals of what it touched (pointing out of it, toward the hull). */
  normals: Vec3[];
}

/** A rigid vehicle's hull in Rapier (createChassisBody): a dynamic body, switched off between its own steps. */
export interface ChassisBody {
  body: RAPIER.RigidBody;
  hull: RAPIER.Collider;
}

/** A hull contact this close (m) or closer counts as touching (solveChassis). */
const CHASSIS_TOUCH = 0.03;

/**
 * Static map collision plus kinematic player capsules. Identical code runs on
 * the server (authoritative) and on the client (prediction), so both must be
 * built from the same WorldBox list.
 */
/** One prop box that shots test by its model's shot shape (PhysicsWorld.usePropShots). */
interface PropShotPart {
  /** The box: centre, half sizes, the cos and sin of its yaw. */
  cx: number; cy: number; cz: number;
  hx: number; hy: number; hz: number;
  bc: number; bs: number;
  /** The placement: position, the cos and sin of its yaw, its scale. */
  px: number; py: number; pz: number;
  pc: number; ps: number;
  scale: number;
  /** Its model's shared trimesh (in the shapes' own world, at the origin). */
  shape: RAPIER.Collider;
}

/** How many props' boxes one shot may pass through by their gaps before the next one counts as its box. */
const MAX_PROP_PASSES = 12;
/** A hair either side of a box's span: triangles on its very faces still count. */
const SPAN_PAD = 1e-3;

/**
 * Where a ray (from `(ox, oy, oz)`, relative to a turned box's centre, along `d`) is inside the box: [enter, leave]
 * in metres along it, or null if it never is. The box's yaw (cos `c`, sin `s`) is undone first.
 */
export function boxSpan(ox: number, oy: number, oz: number, d: Vec3, c: number, s: number, hx: number, hy: number, hz: number): [number, number] | null {
  const lo = [ox * c - oz * s, oy, ox * s + oz * c];
  const ld = [d.x * c - d.z * s, d.y, d.x * s + d.z * c];
  const h = [hx, hy, hz];
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const o = lo[i]!;
    const v = ld[i]!;
    const e = h[i]!;
    if (Math.abs(v) < 1e-12) {
      if (o < -e || o > e) return null;
      continue;
    }
    let a = (-e - o) / v;
    let b = (e - o) / v;
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return null;
  }
  return t1 < 0 ? null : [t0, t1];
}

export class PhysicsWorld {
  readonly world: RAPIER.World;
  readonly controller: RAPIER.KinematicCharacterController;
  /** Sweeps rigid vehicle hulls (sweepChassis). */
  private readonly chassisController: RAPIER.KinematicCharacterController;
  /** Set when a movable world collider changed; queries need a broad-phase update first. */
  private dirty = false;
  /** The level box behind each static collider (bullets read what it is made of). */
  private readonly staticBoxes = new Map<number, WorldBox>();
  /**
   * Bumped when a world collider appears, goes, or is switched on or off (a door, a
   * breakable, a built piece): caches of sight lines start over (see SightCache).
   */
  structureVersion = 0;
  /**
   * A collider shots pass through while set (raycastHit and raycastNormal): the vehicle a rider fires from, so
   * rounds leave through its own body. The match sets it around one shot or projectile step and clears it.
   */
  shotSkip: RAPIER.Collider | null = null;
  /** One ray for every cast (queries are synchronous): no allocation per sight line or shot. */
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });

  /** Static colliders with a prop's box in them: the boxes each was made from (mergeBoxes merges neighbours). */
  private readonly propBoxSources = new Map<number, readonly WorldBox[]>();
  /** Breakable props' colliders (the scenario's: registerPropCollider), their placement and box. */
  private readonly scenarioProps = new Map<number, { e: Extract<MapEntity, { kind: 'prop' }>; box: { center: Vec3; half: Vec3; yaw: number } }>();
  /**
   * Colliders that shots test against their props' shot shapes (usePropShots): each one's prop boxes with the
   * placement in it. Empty without shot shapes: every shot query is then the plain box cast it always was.
   */
  private readonly propParts = new Map<number, PropShotPart[]>();
  private propShapes: PropShotShapes | null = null;
  private propMap: MapDocument | null = null;
  private propById = new Map<string, Extract<MapEntity, { kind: 'prop' }>>();
  /** The ray in a prop model's own frame (shotCast). */
  private readonly modelRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });

  /** The environment shape behind each environment collider (map/environment.ts): its placement and surface. */
  private readonly staticShapes = new Map<number, { sourceId: string; surface: SurfaceTypeId }>();

  /** `shapes`: the map's environment colliders (map/environment.ts `environmentShapes`), next to its boxes. */
  constructor(boxes: readonly WorldBox[], terrain: { positions: Float32Array; indices: Uint32Array } | null = null, shapes: readonly EnvWorldShape[] = []) {
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    if (terrain) this.world.createCollider(RAPIER.ColliderDesc.trimesh(terrain.positions, terrain.indices).setCollisionGroups(TERRAIN_COLLIDER_GROUPS));
    for (const sh of shapes) {
      const desc = envColliderDesc(sh);
      if (!desc) continue;
      desc.setCollisionGroups(sh.blocks === 'all' ? WORLD_COLLIDER_GROUPS : SHOTS_ONLY_COLLIDER_GROUPS);
      this.staticShapes.set(this.world.createCollider(desc).handle, { sourceId: sh.sourceId, surface: sh.surface });
    }
    // Breakable walls collide through the scenario (sim/breakWalls.ts: ScenarioBodies), so they can go.
    // A soft edge of the playable area (WorldBox.routesOnly) is only the bots'.
    const elsewhere = (x: WorldBox): boolean => x.breakWall !== undefined || x.routesOnly === true;
    const sources = new Map<WorldBox, WorldBox[]>();
    for (const b of mergeBoxes(boxes.some(elsewhere) ? boxes.filter((x) => !elsewhere(x)) : boxes, sources)) {
      const hx = (b.max[0] - b.min[0]) / 2;
      const hy = (b.max[1] - b.min[1]) / 2;
      const hz = (b.max[2] - b.min[2]) / 2;
      const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(b.min[0] + hx, b.min[1] + hy, b.min[2] + hz)
        .setCollisionGroups(b.bodyOnly ? FIELD_COLLIDER_GROUPS : b.lattice ? LATTICE_COLLIDER_GROUPS : WORLD_COLLIDER_GROUPS);
      if (b.pitch || b.roll) desc.setRotation(boxQuat(b.yaw, b.pitch, b.roll));
      else if (b.yaw) desc.setRotation({ x: 0, y: Math.sin(b.yaw / 2), z: 0, w: Math.cos(b.yaw / 2) });
      const handle = this.world.createCollider(desc).handle;
      this.staticBoxes.set(handle, b);
      // Props' boxes (alone or merged with their neighbours): their shot shapes are looked up by these (usePropShots).
      const from = sources.get(b) ?? [b];
      if (from.some((x) => x.kind === 'prop')) this.propBoxSources.set(handle, from);
    }
    this.controller = this.world.createCharacterController(CONTROLLER_OFFSET);
    this.controller.enableAutostep(PLAYER.maxStepHeight, 0.15, false);
    this.controller.enableSnapToGround(PLAYER.maxStepHeight);
    this.controller.setMaxSlopeClimbAngle((PLAYER.maxSlopeDegrees * Math.PI) / 180);
    this.controller.setApplyImpulsesToDynamicBodies(false);
    // Rigid vehicle chassis (sim/wheelPhysics.ts): plain collide-and-slide, no steps, no snapping (the
    // wheels and the hull's contact points hold it up; this only keeps the hull out of walls and floors).
    this.chassisController = this.world.createCharacterController(CONTROLLER_OFFSET);
    this.chassisController.disableAutostep();
    this.chassisController.disableSnapToGround();
    // Steeper than 60° is a wall to the hull: it slides along it, never up it (a vertical wall at the 90° climb angle
    // let a pushing hull slide straight up it).
    this.chassisController.setMaxSlopeClimbAngle(Math.PI / 3);
    this.chassisController.setMinSlopeSlideAngle(Math.PI / 2);
    this.chassisController.setApplyImpulsesToDynamicBodies(false);
    // Populate the broad phase so scene queries see the static colliders.
    this.world.step();
  }

  /**
   * `standing` (the match's players and a page's own): switched on, in a group that nothing meets and no query
   * asks for (stepLoose lets barrels meet it for its own step). A capsule that is off and has moved since the last update costs that update 0.7 ms on a map of 18,000
   * colliders (Rapier 0.21 takes it out anew), one that is on nothing (docs/coordination/2026-12-29-messages, -match-capsules).
   */
  createPlayerCollider(standing = false): RAPIER.Collider {
    if (standing) return this.world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER.radius).setCollisionGroups(PLAYER_STANDING_GROUPS));
    // Disabled: nothing queries player capsules (shots test players on their own), and the character
    // controller moves a disabled collider just the same.
    const desc = RAPIER.ColliderDesc.capsule(CAPSULE_HALF_HEIGHT, PLAYER.radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false);
    return this.world.createCollider(desc);
  }

  /**
   * A world collider that scenario objects (doors, crates) move, enable and
   * disable. It blocks movement, shots and line of sight like static geometry.
   * `yaw` turns the box about the vertical axis (see viewDirection()).
   * A `field` box (force field) blocks movement only: shots, grenades, line
   * of sight and every other query pass through it.
   */
  createBox(center: Vec3, half: Vec3, yaw = 0, rotation?: Rot, field = false): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setTranslation(center.x, center.y, center.z)
      .setRotation(rotation ?? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setCollisionGroups(field ? FIELD_COLLIDER_GROUPS : WORLD_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }

  /** Whether a box of the level stops shots and sight only, no body (a swinging door's leaf once it moves), or all of them again. */
  setShotsOnly(collider: RAPIER.Collider, on: boolean): void {
    const to = on ? SHOTS_ONLY_COLLIDER_GROUPS : WORLD_COLLIDER_GROUPS;
    if (collider.collisionGroups() === to) return;
    collider.setCollisionGroups(to);
    this.dirty = true;
    this.structureVersion++;
  }

  /**
   * An environment shape the scenario switches on and off like a box (a breakable log's hull: setBoxEnabled). Not
   * part of the level (shapeAt and the level-only queries don't know it). Null when Rapier can't make it.
   */
  createShape(sh: EnvWorldShape): RAPIER.Collider | null {
    const desc = envColliderDesc(sh);
    if (!desc) return null;
    desc.setCollisionGroups(sh.blocks === 'all' ? WORLD_COLLIDER_GROUPS : SHOTS_ONLY_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }

  /**
   * A glass pane (sim/glass.ts): it stops movement and never sight; a
   * `reinforced` pane also stops shots (raycastHit and raycastNormal hit it,
   * raycastWorld and lineOfSight don't).
   */
  createGlassBox(center: Vec3, half: Vec3, yaw = 0, reinforced = false, rotation?: Rot): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setTranslation(center.x, center.y, center.z)
      .setRotation(rotation ?? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
      .setCollisionGroups(reinforced ? ARMOR_GLASS_COLLIDER_GROUPS : GLASS_COLLIDER_GROUPS);
    this.dirty = true;
    if (reinforced) this.armorGlass++;
    this.glassPanes++;
    return this.world.createCollider(desc);
  }

  /** How many glass panes (of either kind) were ever made (bots only look for glass on a sight line when there are some). */
  glassPanes = 0;

  /**
   * Whether a glass pane (breakable or bulletproof) lies on the segment a -> b (bots/notice.ts GLASS: someone seen
   * through a window is noticed more slowly, a shot heard through one less far). One ray; false with no panes.
   */
  glassBetween(a: Vec3, b: Vec3): boolean {
    if (!this.glassPanes) return false;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-6) return false;
    const r = this.ray;
    r.origin.x = a.x;
    r.origin.y = a.y;
    r.origin.z = a.z;
    r.dir.x = dx / len;
    r.dir.y = dy / len;
    r.dir.z = dz / len;
    if (simProfile.on) simProfile.count('glassRay');
    return !!this.world.castRay(r, len, true, undefined, GLASS_QUERY);
  }

  /** How many bulletproof panes the world has (bots only check shot lines when there are some). */
  armorGlass = 0;

  /**
   * True when a shot from a to b isn't stopped by anything static (sight
   * lines go through bulletproof glass; shots don't).
   */
  shotLine(a: Vec3, b: Vec3): boolean {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-6) return true;
    return this.raycastHit(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len) === null;
  }

  moveBox(collider: RAPIER.Collider, center: Vec3): void {
    const t = collider.translation();
    if (t.x === center.x && t.y === center.y && t.z === center.z) return;
    collider.setTranslation(center);
    this.dirty = true;
  }

  /** Move and turn a box (vehicles, turning turrets). */
  setBoxPose(collider: RAPIER.Collider, center: Vec3, yaw: number): void {
    collider.setTranslation(center);
    collider.setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
    this.dirty = true;
  }

  /** What setBoxTransform was last asked for a body (place, turning), and what the engine made of it (it rounds, and brings the turning to length 1). */
  private readonly placed = new WeakMap<RAPIER.Collider, Float64Array>();

  /**
   * Move and turn a box to any orientation (movers carrying tilted or hinged blocks, rigid vehicles). Asked again for
   * where it already is, nothing happens: a vehicle at rest is set down every tick, and each time the whole world was
   * brought up to date for it.
   */
  setBoxTransform(collider: RAPIER.Collider, center: Vec3, rotation: Rot): void {
    let was = this.placed.get(collider);
    if (was && was[0] === center.x && was[1] === center.y && was[2] === center.z && was[3] === rotation.x && was[4] === rotation.y && was[5] === rotation.z && was[6] === rotation.w) {
      // (Something else may have moved it since: setBoxPose, moveBox.)
      const t = collider.translation();
      const r = collider.rotation();
      if (was[7] === t.x && was[8] === t.y && was[9] === t.z && was[10] === r.x && was[11] === r.y && was[12] === r.z && was[13] === r.w) return;
    }
    collider.setTranslation(center);
    collider.setRotation(rotation);
    this.dirty = true;
    if (!was) this.placed.set(collider, (was = new Float64Array(14)));
    const t = collider.translation();
    const r = collider.rotation();
    was.set([center.x, center.y, center.z, rotation.x, rotation.y, rotation.z, rotation.w, t.x, t.y, t.z, r.x, r.y, r.z, r.w]);
  }

  /** A probe capsule that carries a vehicle over the ground (it collides with the world only, never players). */
  createVehicleProbe(radius: number): RAPIER.Collider {
    const halfHeight = Math.max(0.05, 0.5 - radius * 0.2);
    const probe = this.world.createCollider(RAPIER.ColliderDesc.capsule(halfHeight, radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
    this.probeCenter.set(probe, halfHeight + radius);
    return probe;
  }

  /** How high over its feet each vehicle probe's centre sits (the low probe is no capsule, so it can't be read off the shape). */
  private readonly probeCenter = new WeakMap<RAPIER.Collider, number>();

  /** A vehicle probe's height over its feet (m). */
  probeHeight(probe: RAPIER.Collider): number {
    return 2 * (this.probeCenter.get(probe) ?? 0);
  }

  /**
   * The low probe for a vehicle whose probe capsule stands taller than its hull (`height`, m): the same round bottom
   * as the capsule of `radius` (so it rides the ground just the same), cut off flat at the hull's top. A vehicle
   * moves with it under a ceiling the capsule's dome would catch on (a deck, a beam, a low roof), as far as the hull
   * itself fits (Match.moveVehicleProbe). Null when the capsule is no taller than the hull.
   */
  createLowVehicleProbe(radius: number, height: number): RAPIER.Collider | null {
    const tall = 2 * (Math.max(0.05, 0.5 - radius * 0.2) + radius);
    if (height >= tall - 0.05) return null;
    // Points of the capsule's lower half (pole, rings every 9 degrees up to its equator), then a ring at the top.
    const pts: number[] = [];
    const c = height / 2;
    pts.push(0, -c, 0);
    const SEG = 24;
    const ring = (y: number, r: number) => {
      for (let k = 0; k < SEG; k++) pts.push(Math.cos((k / SEG) * Math.PI * 2) * r, y - c, Math.sin((k / SEG) * Math.PI * 2) * r);
    };
    for (let i = 1; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      const y = radius - radius * Math.cos(a);
      if (y >= height) break;
      ring(y, radius * Math.sin(a));
    }
    // The top: the capsule's width at that height (its full radius above the equator; less when it is lower).
    ring(height, height >= radius ? radius : Math.sqrt(radius * radius - (radius - height) ** 2));
    const desc = RAPIER.ColliderDesc.convexHull(new Float32Array(pts));
    if (!desc) return null;
    const probe = this.world.createCollider(desc.setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
    this.probeCenter.set(probe, c);
    return probe;
  }

  /**
   * Whether anything a vehicle moves against (level, built pieces, other vehicles, glass, fields; not `body`, its
   * own hull) is in the band from `from` to `to` metres over `feet`, within `radius` of it: a ceiling over the hull
   * that its tall probe would catch on.
   */
  overhead(feet: Vec3, from: number, to: number, radius: number, body: RAPIER.Collider): boolean {
    const half = (to - from) / 2;
    if (half <= 0.005) return false;
    const shape = new RAPIER.Cylinder(half, Math.max(0.05, radius - 0.03));
    const hit = this.world.intersectionWithShape({ x: feet.x, y: feet.y + from + half, z: feet.z }, { x: 0, y: 0, z: 0, w: 1 }, shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, body);
    return hit !== null;
  }

  /** Whether a vehicle probe with its base at `feet` overlaps anything it moves against (not its own hull). */
  private probeOverlaps(probe: RAPIER.Collider, feet: Vec3, centerY: number, body: RAPIER.Collider): boolean {
    return this.world.intersectionWithShape({ x: feet.x, y: feet.y + centerY, z: feet.z }, probe.rotation(), probe.shape, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, body) !== null;
  }

  /**
   * Move a vehicle probe (its base at `feet`) by `delta`, sliding along the
   * world and climbing gentle slopes, ignoring the vehicle's own body.
   *
   * Each move starts `lift` (5 cm) up and asks to come down by as much. Pinched between two contacts it can slide
   * along neither (a doorway or gap narrower than the probe: its jambs; a beam and the floor), the controller moves it
   * nowhere at all, not even down, and the lift stayed: the vehicle rose 5 cm a tick, up the door into its lintel
   * and the roof over it, and stuck there (a Hauler at the top of Midnight Keel's stairs, in the 3 m door under the
   * deck's roof). A move the controller refuses now keeps the vehicle where it was, resting (it still falls when it
   * can: the drop is tried on its own), so it can be driven back out the way it came; and a move that creeps up
   * into something over the probe (the controller lets it, climbing a sill under a lintel) keeps its height.
   * `ground` false (flyers) leaves both out: a flyer climbs its own way out (Match.driveVehicle's climbAssist).
   */
  moveVehicle(probe: RAPIER.Collider, body: RAPIER.Collider, feet: Vec3, delta: Vec3, ground = true): { feet: Vec3; grounded: boolean; blocked: number } {
    const centerY = this.probeCenter.get(probe) ?? 0;
    const lift = 0.05;
    const skip = (c: RAPIER.Collider) => c.handle !== body.handle;
    probe.setTranslation({ x: feet.x, y: feet.y + lift + centerY, z: feet.z });
    this.controller.computeColliderMovement(probe, { x: delta.x, y: delta.y - lift, z: delta.z }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
    let m = this.controller.computedMovement();
    let grounded = this.controller.computedGrounded();
    let start = lift;
    const want = hypot(delta.x, delta.z);
    // Refused: no headway, and not even the lift back down (the controller hardly moved it at all).
    const refused = ground && hypot(m.x, m.z) < 1e-4 && m.y > -1e-3 && m.y < lift * 0.5 && (want > 1e-6 || delta.y - lift < -1e-6);
    if (refused) {
      // Refused: no headway, and only the fall (if any) from where it is, without the lift.
      start = 0;
      probe.setTranslation({ x: feet.x, y: feet.y + centerY, z: feet.z });
      this.controller.computeColliderMovement(probe, { x: 0, y: Math.min(0, delta.y), z: 0 }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
      const down = this.controller.computedMovement();
      m = { x: 0, y: Math.min(0, down.y), z: 0 };
      // Held where it is (refused that too: the pinch holds it up), or come down onto the ground: it rests.
      grounded = m.y > -1e-6 || this.controller.computedGrounded();
    }
    let next = { x: feet.x + m.x, y: feet.y + start + m.y, z: feet.z + m.z };
    // The controller can let the probe creep up into what is over it (climbing a sill under a lintel, or starting
    // within the lift of a ceiling): a move that ends inside the level when it didn't start there keeps its height
    // (or, if that is inside too, the vehicle stays where it was), as moveCharacter does for players.
    if (ground && next.y > feet.y + 1e-4 && this.probeOverlaps(probe, next, centerY, body) && !this.probeOverlaps(probe, feet, centerY, body)) {
      const level = { x: next.x, y: feet.y, z: next.z };
      next = this.probeOverlaps(probe, level, centerY, body) ? { ...feet } : level;
      m = { x: next.x - feet.x, y: 0, z: next.z - feet.z };
    }
    probe.setTranslation({ x: next.x, y: next.y + centerY, z: next.z });
    const got = hypot(m.x, m.z);
    return { feet: next, grounded, blocked: want > 1e-6 ? 1 - got / want : 0 };
  }

  setBoxEnabled(collider: RAPIER.Collider, enabled: boolean): void {
    if (collider.isEnabled() === enabled) return;
    collider.setEnabled(enabled);
    this.dirty = true;
    this.structureVersion++;
  }

  /** Whether the collider `handle` is still there, and solid. */
  stands(handle: number): boolean {
    return !!this.world.getCollider(handle)?.isEnabled();
  }

  /** Bring scene queries up to date after boxes moved. Cheap when nothing changed. */
  commit(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.hullJustAway = null;
    const t0 = simProfile.on ? performance.now() : 0;
    // World.step() then walks every collider handle through a JS callback to pick up colliders the
    // step made itself, which a world with no bodies never does (ours are all created and removed
    // through the JS API, which keeps its own map): on a 3,000-collider map that walk cost as much
    // as the step. Run the pipeline directly when the build has the fields we expect.
    const w = this.world as unknown as Record<string, unknown> & { physicsPipeline?: { step?: (...a: unknown[]) => void } };
    if (typeof w.physicsPipeline?.step === 'function' && 'softBodies' in w) {
      w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    } else this.world.step();
    if (simProfile.on) simProfile.add('commit', performance.now() - t0);
  }

  /** A player's capsule goes (they left this screen): nothing of the level changed. */
  removePlayerCollider(collider: RAPIER.Collider): void {
    this.dirty = true;
    this.world.removeCollider(collider, false);
  }

  removeCollider(collider: RAPIER.Collider): void {
    this.propParts.delete(collider.handle);
    this.scenarioProps.delete(collider.handle);
    this.world.removeCollider(collider, false);
    this.structureVersion++;
  }

  /**
   * Move a player capsule (feet position) by `delta`, sliding along static
   * geometry. Other players never block movement, which keeps client
   * prediction independent of remote player positions.
   */
  moveCharacter(collider: RAPIER.Collider, feet: Vec3, delta: Vec3, height: number = PLAYER.height, radius: number = PLAYER.radius, ground?: GroundHeight): { feet: Vec3; grounded: boolean; movedY: number } {
    if (!simProfile.on) return this.moveCharacterNow(collider, feet, delta, height, radius, ground);
    const t0 = performance.now();
    const r = this.moveCharacterNow(collider, feet, delta, height, radius, ground);
    simProfile.add('move', performance.now() - t0);
    simProfile.count(ground ? 'moveCoarse' : 'move');
    return r;
  }

  /**
   * With `ground` (a coarse move, for bots on foot in big matches: Match.relaxedMove)
   * the controller leaves the terrain out, the costliest thing it collides with
   * (about four times a move on flat boxes), and the terrain's height function
   * stands in for it: feet are kept on it, stepped down onto it, and slopes too
   * steep to climb stop the move.
   */
  private moveCharacterNow(collider: RAPIER.Collider, feet: Vec3, delta: Vec3, height: number, radius: number, ground?: GroundHeight): { feet: Vec3; grounded: boolean; movedY: number } {
    const query = ground ? PLAYER_MOVE_NO_TERRAIN_QUERY : PLAYER_MOVE_QUERY;
    // Crouching and prone shrink the capsule; small and large characters have their own.
    const half = Math.max(0.01, (height - radius * 2) / 2);
    const shape = collider.shape as RAPIER.Capsule;
    // A new shape rather than setHalfHeight, which left a grown capsule sunk into the floor.
    if (Math.abs(shape.halfHeight - half) > 1e-4 || Math.abs(shape.radius - radius) > 1e-4) collider.setShape(new RAPIER.Capsule(half, radius));
    const centerY = height / 2;
    const startY = feet.y + START_LIFT;
    collider.setTranslation({ x: feet.x, y: startY + centerY, z: feet.z });
    this.controller.computeColliderMovement(collider, { x: delta.x, y: delta.y - START_LIFT, z: delta.z }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, query);
    const m = this.controller.computedMovement();
    let next = { x: feet.x + m.x, y: startY + m.y, z: feet.z + m.z };
    let grounded = this.controller.computedGrounded();
    let movedY = m.y + START_LIFT;
    // The controller can let a capsule creep into a gap a little smaller than it (a standing
    // player through a window): refuse a move that ends inside the level when it didn't start there.
    // Asked of the place as it is kept, to the millimetre (movement.ts): rounded only afterwards, a body that just fitted
    // under a slope or a low edge lay a hair inside it, counted as having started inside from then on, and crept through
    // the block, a centimetre a tick.
    const fits = (at: Vec3) => this.headroom({ x: quantize(at.x), y: quantize(at.y), z: quantize(at.z) }, height, radius, query);
    // Between a sloped ceiling and the floor the controller gives up: twenty tries, no step, and the lift stays in the height.
    const caught = this.controller.numComputedCollisions() >= 10 && hypot(m.x, m.z) < 0.5 * hypot(delta.x, delta.z);
    const inside = !fits(next);
    if ((inside || caught) && fits(feet)) {
      // The controller can also miss the floor: snapping down along a box face's corner-to-corner line, its shape cast
      // finds nothing and puts the capsule 1 to 30 cm into the floor. Back where it was, the same keys gave the same
      // answer every tick, and the player stood still on open, flat floor. So a move that ends inside the level by
      // sinking keeps its step along the floor, wherever the body fits: at the height it had, or, for one that sank a
      // little at a time (up to 3 cm still pass for standing on it), first a centimetre up, where its move began.
      const upright = { x: feet.x, y: next.y, z: feet.z };
      const level = { x: next.x, y: feet.y, z: next.z };
      const lifted = { x: next.x, y: startY, z: next.z };
      const sank = feet.y - quantize(next.y);
      const ways = sank <= 0 ? [] : sank > SUNK ? [upright, level, lifted] : [lifted, level];
      const way = inside ? ways.find(fits) : undefined;
      const along = way ? null : this.alongFoot(collider, feet, delta, next, height, radius, query, fits);
      next = way ?? along ?? (!inside ? next : fits(upright) ? upright : { ...feet });
      if (along) {
        grounded ||= this.controller.computedGrounded();
        movedY = along.y - feet.y;
      }
    }
    const g1 = ground?.(next.x, next.z) ?? null;
    if (ground && g1 !== null) {
      let at = g1;
      const run = hypot(next.x - feet.x, next.z - feet.z);
      const g0 = ground(feet.x, feet.z) ?? g1;
      if (g1 > feet.y + 0.02 && run > 1e-6 && (g1 - g0) / run > MAX_SLOPE_TAN) {
        // Too steep to walk up: stay where we were.
        next = { x: feet.x, y: next.y, z: feet.z };
        at = g0;
      }
      // Below the ground: up onto it. A little above it and not on anything else: down onto it.
      if (next.y < at || (!grounded && delta.y <= 0 && next.y - at < PLAYER.maxStepHeight + START_LIFT)) {
        movedY += at - next.y;
        next.y = at;
        grounded = true;
      }
    }
    collider.setTranslation({ x: next.x, y: next.y + centerY, z: next.z });
    return { feet: next, grounded, movedY };
  }

  /**
   * What is left of a refused step along what the body leans against. Pressed into the wedge between the floor and a sloped
   * ceiling, the controller takes each step a little deeper under the slope than the guard lets it, or gives up between the
   * two; with the whole step refused, the body stuck there. So the push is turned along the slope's foot, as the guard's own
   * capsule finds it, and the controller is asked once more. Null if the body leans against nothing with a side to it.
   */
  private alongFoot(collider: RAPIER.Collider, feet: Vec3, delta: Vec3, next: Vec3, height: number, radius: number, query: number, fits: (at: Vec3) => boolean): Vec3 | null {
    let n: RAPIER.Vector | undefined;
    for (let i = 0; !n && i < Math.min(4, this.controller.numComputedCollisions()); i++) {
      const met = this.controller.computedCollision(i)?.normal1;
      if (met && met.y < -0.05 && hypot(met.x, met.z) > 0.05) n = met;
    }
    if (!n) {
      const r = radius - 0.03;
      const shape = new RAPIER.Capsule(Math.max(0.01, height / 2 - r), r);
      const upright = { x: 0, y: 0, z: 0, w: 1 };
      const centre = (p: Vec3) => ({ x: quantize(p.x), y: quantize(p.y) + height / 2 + 0.03, z: quantize(p.z) });
      const hit = this.world.intersectionWithShape(centre(next), upright, shape, undefined, query);
      // At a bare touch the engine sometimes finds no contact: then as seen from where the body stands.
      n = (hit?.contactShape(shape, centre(next), upright, 0.02) ?? hit?.contactShape(shape, centre(feet), upright, 0.1))?.normal1;
    }
    const l = n ? hypot(n.x, n.z) : 0;
    if (!n || l < 0.05) return null;
    const nx = n.x / l;
    const nz = n.z / l;
    const into = Math.min(0, delta.x * nx + delta.z * nz);
    const along = { x: delta.x - into * nx, z: delta.z - into * nz };
    const want = hypot(along.x, along.z);
    if (want < 1e-4) return null;
    // Asked along; and where that is caught too (the capsule within the controller's skin of the floor and of the slope at
    // once, nudged from one into the other), along and a centimetre out of the wedge, with no weight on the floor.
    for (const out of [0, 0.01]) {
      this.controller.computeColliderMovement(collider, { x: along.x + nx * out, y: out ? 0 : delta.y - START_LIFT, z: along.z + nz * out }, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, query);
      const m = this.controller.computedMovement();
      if (m.x * along.x + m.z * along.z < 0.5 * want * want) continue;
      const y = feet.y + START_LIFT + m.y;
      // The controller keeps CONTROLLER_OFFSET off the floor, the lift the move began with is half of it: without that half
      // the body still stands clear of the floor, and under a slope it is the height that decides. The guard's test blurs near
      // touching, by some 0.1 mm for every metre a block is long: a few millimetres aside, it answers plainly.
      for (const lift of y > feet.y ? [Math.max(feet.y, y - START_LIFT), y] : [y])
        for (const aside of [0, 0.001, 0.003, 0.006]) {
          const to = { x: feet.x + m.x + nx * aside, y: lift, z: feet.z + m.z + nz * aside };
          if (fits(to)) return to;
        }
    }
    return null;
  }

  /** Whether a player body `height` tall fits standing at `feet` (room to stand or crouch up). */
  headroom(feet: Vec3, height: number, radius: number = PLAYER.radius, query = PLAYER_MOVE_QUERY): boolean {
    const r = radius - 0.03;
    const half = Math.max(0.01, height / 2 - r);
    const hit = this.world.intersectionWithShape({ x: feet.x, y: feet.y + height / 2 + 0.03, z: feet.z }, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(half, r), undefined, query);
    return !hit;
  }

  /** The level box a static collider was built from (undefined for terrain and scenario bodies). */
  boxAt(handle: number): WorldBox | undefined {
    return this.staticBoxes.get(handle);
  }

  /** Whether a collider is the terrain (its ground decides what it is made of: Match.materialAt). */
  isTerrain(handle: number): boolean {
    const c = this.world.getCollider(handle);
    return !!c && c.collisionGroups() >>> 16 === GROUP_TERRAIN;
  }

  /** The environment placement and surface behind a collider (undefined for everything else). */
  shapeAt(handle: number): { sourceId: string; surface: SurfaceTypeId } | undefined {
    return this.staticShapes.get(handle);
  }

  /** How many environment colliders the world has (tests, diagnostics). */
  get environmentColliders(): number {
    return this.staticShapes.size;
  }

  /** Like raycastWorld, but also returns the collider handle that was hit (shots: bulletproof glass stops them too). */
  raycastHit(origin: Vec3, dir: Vec3, maxDist: number): { dist: number; handle: number } | null {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, undefined, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, SHOT_QUERY, this.shotSkip ?? undefined);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }

  /**
   * As raycastHit, but a ray that starts inside a prop's box counts as struck there (at 0), as a plain box would be:
   * where a round comes out of what it went into (Match.exitPoint), so a prop too thick to probe through stays solid.
   */
  raycastHitFromInside(origin: Vec3, dir: Vec3, maxDist: number): { dist: number; handle: number } | null {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, undefined, false, true);
    return this.raycastHit(origin, dir, maxDist);
  }

  /** As raycastHit, against the boxes alone (props as their boxes, never their shot shapes): tests, measures. */
  raycastBoxes(origin: Vec3, dir: Vec3, maxDist: number): { dist: number; handle: number } | null {
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, SHOT_QUERY, this.shotSkip ?? undefined);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }

  /** A bot's check that a round fired along `dir` gets `maxDist` (bots/brain.ts clearShot): as raycastHit, through lattices' gaps. */
  botShotHit(origin: Vec3, dir: Vec3, maxDist: number, but?: RAPIER.Collider, nor?: RAPIER.Collider): { dist: number; handle: number } | null {
    const past = but || nor ? (c: RAPIER.Collider) => c.handle !== but?.handle && c.handle !== nor?.handle : undefined;
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, BOT_SHOT_QUERY, past, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, BOT_SHOT_QUERY, this.shotSkip ?? undefined, undefined, past);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }

  /** As shotLine, through lattices' gaps (bots: whether someone seen through bars is worth a round). `but`, `nor`: as lineOfSight's. */
  botShotLine(a: Vec3, b: Vec3, but?: RAPIER.Collider, nor?: RAPIER.Collider): boolean {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = hypot(d.x, d.y, d.z);
    if (len < 1e-6) return true;
    return this.botShotHit(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len, but, nor) === null;
  }

  /** Like raycastHit, passing through `through` as well (an open vehicle's hull, to the riders inside it). */
  raycastHitPast(origin: Vec3, dir: Vec3, maxDist: number, through: RAPIER.Collider): { dist: number; handle: number } | null {
    const h = through.handle;
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, (c) => c.handle !== h, false);
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, SHOT_QUERY, this.shotSkip ?? undefined, undefined, (c) => c.handle !== h);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle } : null;
  }

  /** Like raycastHit, plus the surface normal (for bouncing grenades and sticking mines). */
  raycastNormal(origin: Vec3, dir: Vec3, maxDist: number): { dist: number; handle: number; normal: Vec3 } | null {
    if (this.propParts.size) return this.shotCast(origin, dir, maxDist, SHOT_QUERY, undefined, true) as { dist: number; handle: number; normal: Vec3 } | null;
    const hit = this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, undefined, SHOT_QUERY, this.shotSkip ?? undefined);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle, normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : null;
  }

  /** Distance along a normalised ray to the first static surface, or null within maxDist. */
  raycastWorld(origin: Vec3, dir: Vec3, maxDist: number): number | null {
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, WORLD_ONLY_QUERY);
    return hit ? hit.timeOfImpact : null;
  }

  /**
   * Room for a box (half extents `half`, turned by `rot`) at the end of a way: null when it stands at least a centimetre
   * clear of raycastWorld's surfaces `maxDist` along `dir` from `at`; else how far along it gets before it comes that near
   * to one (0: it starts there). sim/thirdPerson.ts RoomQuery.
   */
  roomWorld(at: Vec3, rot: { x: number; y: number; z: number; w: number }, half: Vec3, dir: Vec3, maxDist: number): number | null {
    const gap = 0.01;
    const end = { x: at.x + dir.x * maxDist, y: at.y + dir.y * maxDist, z: at.z + dir.z * maxDist };
    if (!this.world.intersectionWithShape(end, rot, new RAPIER.Cuboid(half.x + gap, half.y + gap, half.z + gap), undefined, WORLD_ONLY_QUERY)) return null;
    const hit = this.world.castShape(at, rot, dir, new RAPIER.Cuboid(half.x, half.y, half.z), gap, maxDist, true, undefined, WORLD_ONLY_QUERY);
    // (Something stands there but the way there met nothing: a touch within the gap, at the very end.)
    return hit ? hit.time_of_impact : maxDist;
  }

  /**
   * Distance along a normalised ray to the first thing a body walks into or stands on (the level, terrain, glass,
   * force fields: what moves collide with), or null within maxDist. The navigation audit's falls and drop links.
   * `past`: the level's boxes it goes through (the parapet a body climbs over).
   */
  moveRay(origin: Vec3, dir: Vec3, maxDist: number, past?: (b: WorldBox) => boolean): number | null {
    if (this.dirty) this.commit();
    const hit = this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, MOVE_QUERY, undefined, undefined, past && this.notPast(past));
    return hit ? hit.timeOfImpact : null;
  }

  /** Whether nothing a body walks into or stands on is in the box from `min` to `max`. */
  moveClear(min: Vec3, max: Vec3): boolean {
    if (this.dirty) this.commit();
    const shape = new RAPIER.Cuboid((max.x - min.x) / 2, (max.y - min.y) / 2, (max.z - min.z) / 2);
    const at = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 };
    return this.world.intersectionWithShape(at, { x: 0, y: 0, z: 0, w: 1 }, shape, undefined, MOVE_QUERY) === null;
  }

  /** Every collider but the level's boxes `past` says yes to. */
  private notPast(past: (b: WorldBox) => boolean): (c: RAPIER.Collider) => boolean {
    return (c) => {
      const b = this.staticBoxes.get(c.handle);
      return !b || !past(b);
    };
  }

  /**
   * Straight down from `origin` to the first walkable top surface (no steeper than a player can stand on) of what
   * stays put: map geometry, terrain, glass, scenario boxes; never a collider `skip` names (vehicles and turrets,
   * which move or go: a gun dropped by a rider lay on the Hauler's bed and hung in the air when it drove off), never
   * lattices' rails, fields or shots-only shapes. Undersides and slopes on the way are passed through. The distance,
   * or null within maxDist. Weapon drops (sim/match.ts dropWeapon).
   */
  dropGround(origin: Vec3, maxDist: number, skip?: (handle: number) => boolean): number | null {
    if (this.dirty) this.commit();
    const minUp = Math.cos((PLAYER.maxSlopeDegrees * Math.PI) / 180);
    // Solids the ray starts in (a body clipped into a wall, the top of a slope passed): left out.
    const inside = new Set<number>();
    const pred = (c: RAPIER.Collider) => !inside.has(c.handle) && !skip?.(c.handle);
    let travelled = 0;
    for (let i = 0; i < 12 && travelled < maxDist; i++) {
      const from = { x: origin.x, y: origin.y - travelled, z: origin.z };
      const hit = this.world.castRayAndGetNormal(this.rayFrom(from, DOWN), maxDist - travelled, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, DROP_QUERY, undefined, undefined, pred);
      if (!hit) return null;
      if (hit.timeOfImpact < 1e-4) inside.add(hit.collider.handle);
      else if (hit.normal.y >= minUp) return travelled + hit.timeOfImpact;
      // A slope too steep to lie on: on past it.
      else travelled += hit.timeOfImpact + 0.02;
    }
    return null;
  }

  /**
   * Straight down from `origin` to the first thing a vehicle stands on (map geometry, terrain, glass, other
   * mounts), leaving out `skip` (the vehicle's own box): the distance, or null within maxDist. Suspension rays.
   */
  groundBelow(origin: Vec3, maxDist: number, skip: RAPIER.Collider): number | null {
    const hit = this.world.castRay(this.rayFrom(origin, DOWN), maxDist, true, undefined, GROUND_QUERY, skip);
    return hit ? hit.timeOfImpact : null;
  }

  /**
   * From `origin` along `dir` (unit) to the first thing a vehicle stands on or drives into (as groundBelow), leaving
   * out `skip`: the distance and the surface normal there (facing back along the ray), or null within maxDist.
   * Rigid vehicles' wheel and hull rays (sim/wheelPhysics.ts).
   */
  groundRay(origin: Vec3, dir: Vec3, maxDist: number, skip: RAPIER.Collider): { dist: number; normal: Vec3; terrain: boolean } | null {
    const hit = this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, undefined, GROUND_QUERY, skip);
    if (!hit) return null;
    const n = hit.normal;
    // (The terrain: a heightfield's facets, never a step's riser.)
    const terrain = hit.collider.collisionGroups() >>> 16 === GROUP_TERRAIN;
    // Started inside a solid: Rapier gives a zero normal; point it back along the ray.
    if (n.x === 0 && n.y === 0 && n.z === 0) return { dist: hit.timeOfImpact, normal: { x: -dir.x, y: -dir.y, z: -dir.z }, terrain };
    return { dist: hit.timeOfImpact, normal: { x: n.x, y: n.y, z: n.z }, terrain };
  }

  /**
   * The queries a rigid vehicle's step makes (wheelPhysics.ts ChassisWorld), against everything but its own box.
   * With `chassis` (driving physics 4) its hull is a Rapier body (`solve`); without, the step's own hull contacts and
   * the capsule sweep (driving physics 3: `?drive=own`).
   */
  chassisWorld(
    probe: RAPIER.Collider | null,
    body: RAPIER.Collider,
    chassis?: ChassisBody,
  ): { ray(o: Vec3, d: Vec3, len: number): { dist: number; normal: Vec3; terrain: boolean } | null; sweep(c: Vec3, q: Rot, d: Vec3): { moved: Vec3; normals: Vec3[] }; solve?(pose: ChassisPose, dt: number): ChassisContacts } {
    return {
      ray: (o, d, len) => this.groundRay(o, d, len, body),
      sweep: (c, q, d) => (probe ? this.sweepChassis(probe, body, c, q, d) : { moved: d, normals: [] }),
      ...(chassis ? { solve: (pose: ChassisPose, dt: number) => this.solveChassis(chassis, body, pose, dt) } : {}),
    };
  }

  /**
   * A rigid vehicle's hull as a Rapier dynamic body (driving physics 4): a rounded convex hull (`points`, x y z in the
   * body's frame, its origin the vehicle's feet), unit mass with its centre of mass `com` over the feet and principal
   * inertia `inertia` (per kg, as wheelPhysics.ts's forces are accelerations), `friction` against what it meets. Out
   * of the way (hullAway) except while solveChassis steps it, so the match's other steps leave it alone; no query sees it.
   */
  createChassisBody(points: readonly number[], border: number, com: number, inertia: readonly [number, number, number], friction: number): ChassisBody {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setCanSleep(false)
        .setLinearDamping(0)
        .setAngularDamping(0)
        .setGravityScale(0)
        .setAdditionalMassProperties(1, { x: 0, y: com, z: 0 }, { x: inertia[0], y: inertia[1], z: inertia[2] }, { x: 0, y: 0, z: 0, w: 1 })
        .setSoftCcdPrediction(0.3),
    );
    const desc = (border > 0 ? RAPIER.ColliderDesc.roundConvexHull(new Float32Array(points), border) : RAPIER.ColliderDesc.convexHull(new Float32Array(points)))!
      .setDensity(0)
      .setFriction(friction)
      .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setRestitution(0)
      .setRestitutionCombineRule(RAPIER.CoefficientCombineRule.Min)
      .setCollisionGroups(HULL_COLLIDER_GROUPS)
      .setActiveHooks(RAPIER.ActiveHooks.FILTER_CONTACT_PAIRS);
    const c = { body, hull: this.world.createCollider(desc, body) };
    this.hullAway(c);
    return c;
  }

  /** The hull put away last, while the world hasn't been stepped since: it still remembers what it touched. */
  private hullJustAway: ChassisBody | null = null;

  /**
   * A hull body waits for its next step far under the level, still, where nothing is to meet. It was switched off
   * before: the next step of the world then cost as if every shape in it were new (0.9 ms on a big map, a tick in which
   * somebody drives has one).
   */
  private hullAway(c: ChassisBody): void {
    const at = c.body.translation();
    c.body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    c.body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    c.body.setTranslation({ x: at.x, y: HULL_AWAY, z: at.z }, false);
    this.hullJustAway = c;
  }

  /** Before a hull's step: what it touched the last time is forgotten (by a step of the world with it away, if there was none). */
  private hullReady(c: ChassisBody): void {
    if (this.hullJustAway !== c) return;
    this.dirty = true;
    this.commit();
  }

  removeChassisBody(c: ChassisBody): void {
    this.world.removeRigidBody(c.body);
  }

  /** The solver's hooks and event queue for solveChassis (one hull at a time: `own` is its vehicle's box). */
  private chassisOwn = -1;
  private chassisEvents: RAPIER.EventQueue | null = null;
  private readonly chassisHooks: RAPIER.PhysicsHooks = {
    filterContactPair: (c1, c2) => (c1 === this.chassisOwn || c2 === this.chassisOwn ? null : RAPIER.SolverFlags.COMPUTE_IMPULSE),
    filterIntersectionPair: () => true,
  };

  /**
   * Step a rigid vehicle's hull body by `dt` from `pose` (written in), with Rapier resolving its contacts against the
   * world (not `own`, the vehicle's own box), and read the pose back. Every other hull is out of the way while it steps
   * (the rest of the world is static), and it comes from there afresh each step (hullReady), so no contact cache
   * carries over: a step depends only on the pose and the world, which the driver's prediction replays as the host ran
   * it. Deterministic: the same pose and world give the same result.
   */
  solveChassis(c: ChassisBody, own: RAPIER.Collider, pose: ChassisPose, dt: number): ChassisContacts {
    const t0 = simProfile.on ? performance.now() : 0;
    const { body, hull } = c;
    this.hullReady(c);
    body.setTranslation(pose.pos, true);
    body.setRotation(pose.q, true);
    body.setLinvel(pose.vel, true);
    body.setAngvel(pose.spin, true);
    const w = this.world as unknown as Record<string, unknown> & { physicsPipeline: { step: (...a: unknown[]) => void }; integrationParameters: RAPIER.IntegrationParameters };
    const ip = w.integrationParameters;
    const dt0 = ip.dt;
    const it0 = ip.numSolverIterations;
    ip.dt = dt;
    ip.numSolverIterations = 8;
    this.chassisOwn = own.handle;
    this.chassisEvents ??= new RAPIER.EventQueue(false);
    // The pipeline directly (as commit): World.step's JS walk over every collider costs as much again on a big map.
    w.physicsPipeline.step(w.gravity, ip, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver, this.chassisEvents, this.chassisHooks);
    ip.dt = dt0;
    ip.numSolverIterations = it0;
    this.chassisEvents.clear();
    const p = body.translation();
    const q = body.rotation();
    const v = body.linvel();
    const a = body.angvel();
    pose.pos = { x: p.x, y: p.y, z: p.z };
    pose.q = { x: q.x, y: q.y, z: q.z, w: q.w };
    pose.vel = { x: v.x, y: v.y, z: v.z };
    pose.spin = { x: a.x, y: a.y, z: a.z };
    const out: ChassisContacts = { touching: false, normals: [] };
    this.world.contactPairsWith(hull, (other) => {
      if (other.handle === own.handle) return;
      this.world.contactPair(hull, other, (m, flipped) => {
        // Touching: a contact point within a centimetre (a mesh's manifolds, the terrain's, list no solver contacts).
        let near = false;
        for (let i = 0, n = m.numContacts(); i < n && !near; i++) near = m.contactDist(i) < CHASSIS_TOUCH;
        if (!near) return;
        const n = m.normal();
        // The manifold's normal points from the first collider to the second: out of the hull when it is first.
        const k = flipped ? 1 : -1;
        out.touching = true;
        out.normals.push({ x: n.x * k, y: n.y * k, z: n.z * k });
      });
    });
    this.hullAway(c);
    if (simProfile.on) simProfile.add('chassis', performance.now() - t0);
    return out;
  }

  /**
   * A loose object's stand-in where it lies (sim/barrels.ts): an upright cylinder (`halfHeight`, `radius`) centred at
   * `center`, turned by `rotation`. It stops players, shots and thrown things and other loose bodies (GROUP_LOOSE);
   * the scenario switches it on and off like a box (setBoxEnabled) and moves it with setBoxTransform.
   */
  createLooseCylinder(center: Vec3, halfHeight: number, radius: number, rotation: Rot): RAPIER.Collider {
    const desc = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(center.x, center.y, center.z).setRotation(rotation).setCollisionGroups(LOOSE_COLLIDER_GROUPS);
    this.dirty = true;
    this.structureVersion++;
    return this.world.createCollider(desc);
  }

  /**
   * A loose object's body (sim/barrels.ts): a rounded cylinder of `mass` kg, off (disabled) except while stepLoose
   * steps it, so the chassis steps, commits and queries never move or see it. Its own damping; gravity is added by
   * stepLoose (the world has none).
   */
  createLooseBody(halfHeight: number, radius: number, mass: number, friction: number, restitution: number): { body: RAPIER.RigidBody; collider: RAPIER.Collider } {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setCanSleep(false).setLinearDamping(0.05).setAngularDamping(0.25).setGravityScale(0).setCcdEnabled(true).setEnabled(false),
    );
    const border = Math.min(0.04, radius * 0.2);
    const collider = this.world.createCollider(
      RAPIER.ColliderDesc.roundCylinder(halfHeight - border, radius - border, border).setMass(mass).setFriction(friction).setRestitution(restitution).setCollisionGroups(LOOSE_BODY_GROUPS),
      body,
    );
    return { body, collider };
  }

  /**
   * Step loose bodies one tick (sim/barrels.ts): each `step` body switched on at its pose and speed (its own stand-in
   * `proxy` switched off, so it doesn't meet itself), `players` (their capsules, where the last move left them) on as
   * obstacles, the pipeline stepped by `dt`, and everything switched back. Reads nothing back: the caller reads the
   * bodies. No structureVersion bump (loose objects aren't in sight lines).
   */
  stepLoose(step: readonly { body: RAPIER.RigidBody; proxy: RAPIER.Collider }[], players: readonly RAPIER.Collider[], dt: number, contacts: (body: RAPIER.RigidBody, other: RAPIER.Collider, normal: Vec3) => void): void {
    const t0 = simProfile.on ? performance.now() : 0;
    for (const s of step) {
      s.proxy.setEnabled(false);
      s.body.setEnabled(true);
    }
    // (One that is always on only comes into the barrels' reach.)
    const standing = players.map((p) => p.isEnabled());
    for (const p of players) {
      p.setCollisionGroups(PLAYER_COLLIDER_GROUPS);
      p.setEnabled(true);
    }
    const w = this.world as unknown as Record<string, unknown> & { physicsPipeline: { step: (...a: unknown[]) => void }; integrationParameters: RAPIER.IntegrationParameters };
    const ip = w.integrationParameters;
    const dt0 = ip.dt;
    ip.dt = dt;
    w.physicsPipeline.step(w.gravity, ip, w.islands, w.broadPhase, w.narrowPhase, w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    ip.dt = dt0;
    for (const s of step) {
      const c = s.body.collider(0);
      this.world.contactPairsWith(c, (other) => {
        this.world.contactPair(c, other, (m, flipped) => {
          let near = false;
          for (let i = 0, n = m.numContacts(); i < n && !near; i++) near = m.contactDist(i) < 0.03;
          if (!near) return;
          const n = m.normal();
          const k = flipped ? -1 : 1;
          contacts(s.body, other, { x: n.x * k, y: n.y * k, z: n.z * k });
        });
      });
    }
    players.forEach((p, i) => {
      if (standing[i]) p.setCollisionGroups(PLAYER_STANDING_GROUPS);
      else p.setEnabled(false);
    });
    for (const s of step) {
      s.body.setEnabled(false);
      s.proxy.setEnabled(true);
    }
    this.dirty = true;
    if (simProfile.on) simProfile.add('loose', performance.now() - t0);
  }

  /** A rigid vehicle's hull for sweeps (sweepChassis): a capsule along its length (local +Z), out of the broad phase. */
  createChassisProbe(radius: number, halfLength: number): RAPIER.Collider {
    return this.world.createCollider(RAPIER.ColliderDesc.capsule(Math.max(0.05, halfLength), radius).setCollisionGroups(PLAYER_COLLIDER_GROUPS).setEnabled(false));
  }

  /**
   * Sweep a chassis probe from `centre` (its middle) turned by `rot` (the vehicle's; the capsule lies along its +Z) by
   * `delta`, sliding along whatever it meets (level, built pieces, other vehicles, fields; not `body`, its own box).
   * The movement it got and the normals it met (pointing away from what it hit).
   */
  sweepChassis(probe: RAPIER.Collider, body: RAPIER.Collider, centre: Vec3, rot: Rot, delta: Vec3): { moved: Vec3; normals: Vec3[] } {
    // The capsule's axis is its local +Y: turn it onto the vehicle's +Z (a quarter turn about X), then by `rot`.
    const s = Math.SQRT1_2;
    const q = { x: rot.w * s + rot.x * s, y: rot.y * s + rot.z * s, z: rot.z * s - rot.y * s, w: rot.w * s - rot.x * s };
    probe.setTranslation(centre);
    probe.setRotation(q);
    const skip = (c: RAPIER.Collider) => c.handle !== body.handle;
    this.chassisController.computeColliderMovement(probe, delta, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, MOVE_QUERY, skip);
    const m = this.chassisController.computedMovement();
    const normals: Vec3[] = [];
    const n = this.chassisController.numComputedCollisions();
    for (let i = 0; i < n; i++) {
      const c = this.chassisController.computedCollision(i);
      if (c?.normal1) normals.push({ x: -c.normal1.x, y: -c.normal1.y, z: -c.normal1.z });
    }
    return { moved: { x: m.x, y: m.y, z: m.z }, normals };
  }

  /**
   * Bullets hit props by their real shape (sim/propShotShapes.ts): from now on the shot queries (raycastHit,
   * raycastNormal, raycastHitPast, shotLine, botShotHit, botShotLine) test a prop box they strike against the model's
   * shared triangles. Movement, sight lines, the navmesh and every other query keep the boxes. A collider merged from
   * a prop's box and something else (a wall of the same size end to end) stays a box. `map` gives the placements.
   */
  usePropShots(shapes: PropShotShapes, map: MapDocument): void {
    this.propShapes = shapes;
    if (this.propMap !== map) {
      this.propMap = map;
      this.propById = new Map();
      for (const e of map.entities) if (e.kind === 'prop') this.propById.set(e.id, e);
    }
    this.propParts.clear();
    const byId = this.propById;
    for (const [handle, from] of this.propBoxSources) {
      const parts: PropShotPart[] = [];
      for (const b of from) {
        const e = b.kind === 'prop' ? byId.get(b.sourceId) : undefined;
        const part = e && !b.pitch && !b.roll ? this.shotPart(e, { center: { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2 }, half: { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 }, yaw: b.yaw ?? 0 }) : null;
        if (!part) {
          parts.length = 0;
          break;
        }
        parts.push(part);
      }
      if (parts.length) this.propParts.set(handle, parts);
    }
    for (const [handle, p] of this.scenarioProps) {
      const part = this.shotPart(p.e, p.box);
      if (part) this.propParts.set(handle, [...(this.propParts.get(handle) ?? []), part]);
    }
  }

  /** Look again after shapes were added to the shapes in use (a model's shape arrived): its props are tested by it from now on. */
  refreshPropShots(): void {
    if (this.propShapes && this.propMap) this.usePropShots(this.propShapes, this.propMap);
  }

  /** Back to boxes for every shot (the shapes are about to be freed). */
  clearPropShots(): void {
    this.propShapes = null;
    this.propParts.clear();
  }

  /** A breakable prop's collider (the scenario's), so shots test it by its shot shape too (one call per box). */
  registerPropCollider(collider: RAPIER.Collider, e: Extract<MapEntity, { kind: 'prop' }>, box: { center: Vec3; half: Vec3; yaw: number }): void {
    this.scenarioProps.set(collider.handle, { e, box });
    const part = this.propShapes ? this.shotPart(e, box) : null;
    if (part) this.propParts.set(collider.handle, [...(this.propParts.get(collider.handle) ?? []), part]);
  }

  /** How many colliders shots test by a prop's shot shape (tests, measures). */
  get propShotColliders(): number {
    return this.propParts.size;
  }

  private shotPart(e: Extract<MapEntity, { kind: 'prop' }>, box: { center: Vec3; half: Vec3; yaw: number }): PropShotPart | null {
    const file = propShotFile(e);
    const shape = file ? this.propShapes?.get(file) : undefined;
    if (!shape || !(e.scale > 0)) return null;
    return {
      cx: box.center.x, cy: box.center.y, cz: box.center.z,
      hx: box.half.x, hy: box.half.y, hz: box.half.z,
      bc: Math.cos(box.yaw), bs: Math.sin(box.yaw),
      px: e.position[0], py: e.position[1], pz: e.position[2],
      pc: Math.cos(e.yaw ?? 0), ps: Math.sin(e.yaw ?? 0),
      scale: e.scale,
      shape,
    };
  }

  /**
   * A shot query with props' shot shapes: the first collider along the ray as ever; when it is a prop's box, the ray
   * is tested against the prop's triangles inside that box, and the cast goes on past the box (nearer hits only)
   * until something nearer than the best triangle hit stops it, or nothing does. Ordered by distance throughout: a
   * ray through a chair's gap reaches the wall, the player test or the next prop behind it.
   * `fromInside`: a ray starting inside a prop's box is struck there at 0 (raycastHitFromInside).
   */
  private shotCast(origin: Vec3, dir: Vec3, maxDist: number, groups: number, predicate: ((c: RAPIER.Collider) => boolean) | undefined, normal: boolean, fromInside = false): { dist: number; handle: number; normal?: Vec3 } | null {
    // The usual case first, as the plain cast: nothing struck, or something that is not a prop's box.
    const first = normal ? this.world.castRayAndGetNormal(this.rayFrom(origin, dir), maxDist, true, undefined, groups, this.shotSkip ?? undefined, undefined, predicate) : this.world.castRay(this.rayFrom(origin, dir), maxDist, true, undefined, groups, this.shotSkip ?? undefined, undefined, predicate);
    if (!first) return null;
    if (!this.propParts.has(first.collider.handle)) {
      const n = normal ? (first as RAPIER.RayColliderIntersection).normal : null;
      return { dist: first.timeOfImpact, handle: first.collider.handle, ...(n ? { normal: { x: n.x, y: n.y, z: n.z } } : {}) };
    }
    let limit = maxDist;
    let best: { dist: number; handle: number; normal?: Vec3 } | null = null;
    let passed: Set<number> | null = null;
    const pred = predicate ? (c: RAPIER.Collider) => predicate(c) && !passed?.has(c.handle) : (c: RAPIER.Collider) => !passed!.has(c.handle);
    for (let i = 0; i < MAX_PROP_PASSES; i++) {
      const ray = this.rayFrom(origin, dir);
      const p = passed || predicate ? pred : undefined;
      const hit = normal ? this.world.castRayAndGetNormal(ray, limit, true, undefined, groups, this.shotSkip ?? undefined, undefined, p) : this.world.castRay(ray, limit, true, undefined, groups, this.shotSkip ?? undefined, undefined, p);
      if (!hit) return best;
      const handle = hit.collider.handle;
      const parts = this.propParts.get(handle);
      if (!parts) {
        const n = normal ? (hit as RAPIER.RayColliderIntersection).normal : null;
        return { dist: hit.timeOfImpact, handle, ...(n ? { normal: { x: n.x, y: n.y, z: n.z } } : {}) };
      }
      const m = this.partsHit(parts, origin, dir, limit, fromInside);
      if (m) {
        best = { dist: m.dist, handle, ...(normal ? { normal: m.normal } : {}) };
        limit = m.dist;
      }
      (passed ??= new Set()).add(handle);
    }
    // A long row of props, every one missed so far: the next one stops the round as a box (the old rule).
    const ray = this.rayFrom(origin, dir);
    const hit = this.world.castRayAndGetNormal(ray, limit, true, undefined, groups, this.shotSkip ?? undefined, undefined, pred);
    return hit ? { dist: hit.timeOfImpact, handle: hit.collider.handle, ...(normal ? { normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z } } : {}) } : best;
  }

  /** The nearest hit on any of `parts`' triangles within its box and `limit` (world distance, normal against the ray). */
  private partsHit(parts: readonly PropShotPart[], o: Vec3, d: Vec3, limit: number, fromInside: boolean): { dist: number; normal: Vec3 } | null {
    let best: { dist: number; normal: Vec3 } | null = null;
    for (const p of parts) {
      // The span of the ray inside the part's box (its own frame: the box's yaw undone about its centre).
      const span = boxSpan(o.x - p.cx, o.y - p.cy, o.z - p.cz, d, p.bc, p.bs, p.hx, p.hy, p.hz);
      if (!span) continue;
      const t0 = Math.max(0, span[0] - SPAN_PAD);
      const t1 = Math.min(best ? best.dist : limit, span[1] + SPAN_PAD);
      if (t1 < t0) continue;
      if (fromInside && span[0] <= 0) return { dist: 0, normal: { x: -d.x, y: -d.y, z: -d.z } };
      // Into the model's frame: the placement's position, yaw and scale undone (model = R(-yaw)(world - pos) / scale).
      const sx = o.x + d.x * t0 - p.px;
      const sy = o.y + d.y * t0 - p.py;
      const sz = o.z + d.z * t0 - p.pz;
      const k = 1 / p.scale;
      const r = this.modelRay;
      r.origin.x = (sx * p.pc - sz * p.ps) * k;
      r.origin.y = sy * k;
      r.origin.z = (sx * p.ps + sz * p.pc) * k;
      r.dir.x = d.x * p.pc - d.z * p.ps;
      r.dir.y = d.y;
      r.dir.z = d.x * p.ps + d.z * p.pc;
      const hit = p.shape.castRayAndGetNormal(r, (t1 - t0) * k, false);
      if (!hit) continue;
      const dist = t0 + hit.timeOfImpact * p.scale;
      if (best && dist >= best.dist) continue;
      // The normal back into the world (the yaw again; a uniform scale keeps it), facing the ray.
      const n = hit.normal;
      let nx = n.x * p.pc + n.z * p.ps;
      let ny = n.y;
      let nz = -n.x * p.ps + n.z * p.pc;
      if (nx * d.x + ny * d.y + nz * d.z > 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      best = { dist, normal: { x: nx, y: ny, z: nz } };
    }
    return best;
  }

  /** The shared ray, set to `origin` and `dir`. */
  private rayFrom(origin: Vec3, dir: Vec3): RAPIER.Ray {
    const r = this.ray;
    r.origin.x = origin.x;
    r.origin.y = origin.y;
    r.origin.z = origin.z;
    r.dir.x = dir.x;
    r.dir.y = dir.y;
    r.dir.z = dir.z;
    return r;
  }

  /**
   * True when no world collider (level, door, crate, built piece; not `skip`) overlaps the upright box. `levelOnly`:
   * only the level itself counts (its boxes, environment shapes and terrain; not vehicles, doors or built pieces).
   * `yaw` turns the box about the vertical (a vehicle's hull along its heading: bots/vehicles.ts hullFits). `past`: the
   * level's boxes that don't count (moveRay).
   */
  boxClear(center: Vec3, half: Vec3, skip?: RAPIER.Collider, levelOnly = false, yaw = 0, past?: (b: WorldBox) => boolean): boolean {
    if (this.dirty) this.commit();
    const shape = new RAPIER.Cuboid(Math.max(0.01, half.x), Math.max(0.01, half.y), Math.max(0.01, half.z));
    const level = levelOnly ? (c: RAPIER.Collider) => this.staticBoxes.has(c.handle) || this.staticShapes.has(c.handle) || c.collisionGroups() >>> 16 === GROUP_TERRAIN : past && this.notPast(past);
    const rot = yaw ? { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) } : { x: 0, y: 0, z: 0, w: 1 };
    return !this.world.intersectionWithShape(center, rot, shape, undefined, WORLD_ONLY_QUERY, skip, undefined, level);
  }

  /**
   * True when nothing static blocks the segment a -> b. `but`, `nor`: colliders that don't count (the open vehicles two
   * riders sit in: CombatantView.hull).
   */
  lineOfSight(a: Vec3, b: Vec3, but?: RAPIER.Collider, nor?: RAPIER.Collider): boolean {
    if (!simProfile.on) return this.lineOfSightNow(a, b, but, nor);
    const t0 = performance.now();
    const r = this.lineOfSightNow(a, b, but, nor);
    simProfile.add('los', performance.now() - t0);
    simProfile.count('los');
    return r;
  }

  private lineOfSightNow(a: Vec3, b: Vec3, but?: RAPIER.Collider, nor?: RAPIER.Collider): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-6) return true;
    // Straight into the shared ray (no vectors made): a third cheaper than a fresh Ray per sight line.
    const r = this.ray;
    r.origin.x = a.x;
    r.origin.y = a.y;
    r.origin.z = a.z;
    r.dir.x = dx / len;
    r.dir.y = dy / len;
    r.dir.z = dz / len;
    // (The query leaves out one collider by itself; only two different ones take a test in script.)
    const two = but && nor && but.handle !== nor.handle ? (c: RAPIER.Collider) => c.handle !== nor.handle : undefined;
    return !this.world.castRay(r, len, true, undefined, SIGHT_QUERY, but ?? nor, undefined, two);
  }

  free(): void {
    this.world.free();
  }
}
