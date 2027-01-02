import { getProp, type PropDefinition } from '../content/props.ts';
import { propMaterial } from './gunplay.ts';
import { boxQuat, dynamicBlockIds, envHalfSize, isBreakableProp, quatRotate, type Rot, type WorldBox } from '../map/geometry.ts';
import { placementShapes, type EnvWorldShape } from '../map/environment.ts';
import { getEnvSpecies, isEnvModel } from '../content/environment.ts';
import RAPIER from '@dimforge/rapier3d-compat';
import type { DestructibleModel, MapDocument, MapEntity, TargetEntity, TrapKind } from '../map/schema.ts';
import type { Vec3 } from '../math.ts';
import { PLAYER, TICK_RATE } from './constants.ts';
import { ELECTRIC_FENCE } from '../map/border.ts';
import { DOORWAY_SIZES, doorMake, doorPartsOf, doorwayOf } from '../map/doorMakes.ts';
import type { PhysicsWorld } from './physics.ts';
import { GLASS, isGlassBlock, windowPanes, type GlassPane } from './glass.ts';
import { boxObox, cachedWallSections, wallSectionIndex, type WallSection } from './breakWalls.ts';

/**
 * Shapes and tuning for scenario entities, shared by the simulation, client
 * prediction, rendering and the editor so they always agree.
 */

/** A box turned about the vertical axis. `yaw` follows viewDirection(): local +Z faces (sin yaw, 0, cos yaw). */
export interface OBox {
  center: Vec3;
  half: Vec3;
  yaw: number;
  /** Full rotation of tilted boxes (pitched blocks); tests that only know `yaw` treat them as level. */
  rot?: Rot;
}

/**
 * A floor that gives way when stood on (a crumbling floor, a trapdoor with a step trigger), standing now: its box, and
 * the tick it goes, once someone has stepped on it (null: nobody has yet). Scenario.giveWayFloors; bots keep from
 * standing on one (BotWorldView.giveWay).
 */
export interface GiveWayFloor {
  box: OBox;
  goesAt: number | null;
}

export interface Aabb {
  min: Vec3;
  max: Vec3;
  /**
   * The turned box this bounds, when it is turned off the grid (a door at 45°: orientedAabb). Tests that know it
   * (segmentHitsAabb, Scenario.inShutDoor, NavWorld.markOpenings) use the box itself, so a 45° door blocks its own
   * slab, not the square round it. Absent for a box on the grid, which its bounds are exactly.
   */
  obox?: OBox;
  /** A tilted surface's own box (Scenario.surfaces), for the height of its top at a place (topAt); its bounds are the level box's. */
  tilt?: OBox;
  /** A surface with navmesh polygons of its own (a crumbling floor, a trapdoor: nav/solo.ts `goes`), none shared with a neighbour. */
  apart?: true;
}

/** How high a box's top is at a world (x, z): its bounds' top, or along a tilted box's slope (Aabb.tilt). */
export function topAt(b: Aabb, x: number, z: number): number {
  const t = b.tilt;
  if (!t?.rot) return b.max.y;
  const [nx, ny, nz] = quatRotate(t.rot, 0, 1, 0);
  return t.center.y + (t.half.y - nx * (x - t.center.x) - nz * (z - t.center.z)) / ny;
}

export const entityPos = (e: { position: readonly [number, number, number] }): Vec3 => ({ x: e.position[0], y: e.position[1], z: e.position[2] });

/** Local (x, y, z) offset in an entity's frame -> world point. */
export function localToWorld(origin: Vec3, yaw: number, lx: number, ly: number, lz: number): Vec3 {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: origin.x + lx * c + lz * s, y: origin.y + ly, z: origin.z - lx * s + lz * c };
}

export function pointInOBox(b: OBox, p: Vec3, inflate = 0): boolean {
  const dx = p.x - b.center.x;
  const dz = p.z - b.center.z;
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return Math.abs(lx) <= b.half.x + inflate && Math.abs(lz) <= b.half.z + inflate && Math.abs(p.y - b.center.y) <= b.half.y;
}

/** True when a player standing at `feet` overlaps the box (capsule approximated by its axis plus radius). */
export function playerInOBox(b: OBox, feet: Vec3): boolean {
  for (const h of [0.2, PLAYER.height / 2, PLAYER.height - 0.2]) {
    if (pointInOBox(b, { x: feet.x, y: feet.y + h, z: feet.z }, PLAYER.radius)) return true;
  }
  return false;
}

export function oboxAabb(b: OBox): Aabb {
  const c = Math.abs(Math.cos(b.yaw));
  const s = Math.abs(Math.sin(b.yaw));
  const hx = b.half.x * c + b.half.z * s;
  const hz = b.half.x * s + b.half.z * c;
  return {
    min: { x: b.center.x - hx, y: b.center.y - b.half.y, z: b.center.z - hz },
    max: { x: b.center.x + hx, y: b.center.y + b.half.y, z: b.center.z + hz },
  };
}

/** Whether a yaw turns a box off the grid (not a whole number of quarter turns). */
export function offGrid(yaw: number): boolean {
  const q = yaw / (Math.PI / 2);
  return Math.abs(q - Math.round(q)) > 1e-6;
}

/** A turned box's bounds, carrying the box itself when it is turned off the grid (Aabb.obox); exactly oboxAabb otherwise. */
export function orientedAabb(b: OBox): Aabb {
  const box = oboxAabb(b);
  return offGrid(b.yaw) ? { ...box, obox: b } : box;
}

/** A world (x, z) in a turned box's own frame (the inverse of localToWorld about its centre). */
export function oboxLocal(b: OBox, x: number, z: number): [number, number] {
  const dx = x - b.center.x;
  const dz = z - b.center.z;
  const c = Math.cos(b.yaw);
  const s = Math.sin(b.yaw);
  return [dx * c - dz * s, dx * s + dz * c];
}

/**
 * Whether a body at `pos` (radius `radius` round, `height` tall) overlaps the box: in its own frame for a turned box
 * (Aabb.obox), else against its bounds.
 */
export function bodyInAabb(box: Aabb, pos: Vec3, radius: number, height: number): boolean {
  if (!(pos.y + height > box.min.y && pos.y < box.max.y)) return false;
  const o = box.obox;
  if (!o) return pos.x + radius > box.min.x && pos.x - radius < box.max.x && pos.z + radius > box.min.z && pos.z - radius < box.max.z;
  const [lx, lz] = oboxLocal(o, pos.x, pos.z);
  return Math.abs(lx) < o.half.x + radius && Math.abs(lz) < o.half.z + radius;
}

/** Does the segment a -> b pass through the box (expanded by `pad` horizontally)? Slab test; in its own frame for a turned box (Aabb.obox). */
export function segmentHitsAabb(a: Vec3, b: Vec3, box: Aabb, pad = 0): boolean {
  if (box.obox) {
    const o = box.obox;
    const [ax, az] = oboxLocal(o, a.x, a.z);
    const [bx, bz] = oboxLocal(o, b.x, b.z);
    const local: Aabb = { min: { x: -o.half.x, y: o.center.y - o.half.y, z: -o.half.z }, max: { x: o.half.x, y: o.center.y + o.half.y, z: o.half.z } };
    return segmentHitsAabb({ x: ax, y: a.y, z: az }, { x: bx, y: b.y, z: bz }, local, pad);
  }
  let t0 = 0;
  let t1 = 1;
  for (const k of ['x', 'y', 'z'] as const) {
    const p = k === 'y' ? 0 : pad;
    const d = b[k] - a[k];
    const lo = box.min[k] - p;
    const hi = box.max[k] + p;
    if (Math.abs(d) < 1e-9) {
      if (a[k] < lo || a[k] > hi) return false;
      continue;
    }
    let u = (lo - a[k]) / d;
    let v = (hi - a[k]) / d;
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u);
    t1 = Math.min(t1, v);
    if (t0 > t1) return false;
  }
  return true;
}

// ---------------------------------------------------------------- doors

export const DOOR = {
  width: 3,
  height: 3,
  thickness: 0.2,
  /** A Blast door's leaves, as they are drawn (game/scenarioVisuals.ts door). */
  blastThickness: 0.4,
  /** Seconds to fully open or close. */
  travelSeconds: 0.6,
  /** Auto doors open when a player is this close to the doorway centre. */
  autoRadius: 3,
  /** Auto doors close this long after the last player left. */
  autoCloseSeconds: 1.5,
} as const;

/** The Arched door's height (v52): up to its Arched doorway's crown (content/tiles/edges.json `door_arched`). */
export const ARCHED_DOOR_HEIGHT = DOORWAY_SIZES.door_arched.height;

/** A door of `room` size (schema DoorEntity `size`): the Room doorway's opening (content/tiles/edges.json `door_room`). */
export const ROOM_DOOR = DOORWAY_SIZES.door_room;

type DoorShape = Pick<Extract<MapEntity, { kind: 'door' }>, 'style' | 'size' | 'parts'>;
/** Whether a door is of `room` size, by its own choice or as its look is made (map/doorMakes.ts). */
export const isRoomDoor = (e: DoorShape): boolean => doorwayOf(e.style, e.size, e.parts) === 'door_room';
/** How wide a door is, both leaves together. */
export const doorWidth = (e: DoorShape): number => DOORWAY_SIZES[doorwayOf(e.style, e.size, e.parts)].width;
/** How high a door's leaves stand: the Arched door's reach its arch's crown, every other look's DOOR.height (or the room size's). */
export const doorHeight = (e: DoorShape): number => DOORWAY_SIZES[doorwayOf(e.style, e.size, e.parts)].height;

/**
 * How one leaf of a door moves, in the door's own frame (x along the door, + to its right; z through it). The one place
 * that says it: its body is worked out from it (leafBox), and so is the picture of a door made of parts (MODULAR-DOORS,
 * docs/design/2026-12-28-modular-doors.md, section 3) and of the older ones that swing or rise.
 */
export interface LeafMotion {
  kind: 'slide' | 'swing' | 'rise';
  /** Its outer edge, the one it hangs on or slides behind: metres from the door's middle. */
  at: number;
  /** Which way along x it reaches from there. */
  way: 1 | -1;
  width: number;
  height: number;
  /** How far over the door's foot its lower edge is, metres (none: on it). */
  foot?: number;
  thick: number;
  /** How far it goes until it stands open: metres (back past `at`, or up), a swing's in radians. */
  travel: number;
  /** Seconds from shut to open. */
  seconds: number;
  /** A swing's side of the door along z, or `away`: from whoever opens it (leafBox's `side`). */
  into?: 1 | -1 | 'away';
  /** Under an arch: its top as it is drawn, from its hinge inwards ([metres from the hinge, metres over its lower edge]). None: straight across. */
  head?: readonly (readonly [number, number])[];
}

/** The planks of an Arched door's leaf (the client's scenarioVisuals.ts archedDoor): each up to where the arch is at its inner edge, so the first stands over its springing. Its body runs over their outer corners. */
const ARCH_PLANKS = 8;
const ARCHED_HEAD = ((r: number, top: number): LeafMotion['head'] => {
  const at = (k: number) => top - r + Math.sqrt(r * r - (r * (1 - (k + 1) / ARCH_PLANKS)) ** 2);
  return [...Array.from({ length: ARCH_PLANKS }, (_, k) => [(k * r) / ARCH_PLANKS, at(k)] as const), [r, top]];
})(DOORWAY_SIZES.door_arched.width / 2, DOORWAY_SIZES.door_arched.height);
/** The arc a Chapel leaf ends on, from `spring` at its hinge to its height at the other edge (tools/content/kit/doors.mjs headArc): half a round head, or half a pointed one. */
function arcHead(width: number, height: number, spring: number): LeafMotion['head'] {
  const r = (width * width + (height - spring) ** 2) / (2 * width);
  const turn = Math.acos((r - width) / r);
  return Array.from({ length: 13 }, (_, i) => [r - r * Math.cos((i / 12) * turn), spring + r * Math.sin((i / 12) * turn)] as const);
}
/** Where the arch springs in the kit's leaves (tools/content/build-style-props.mjs, `kit.door.leaf_chapel` and `leaf_gothic`). */
const SPRINGS: Partial<Record<ReturnType<typeof doorwayOf>, number>> = { door_round: 1.7, door_gothic: 1 };

/** How much of a Portcullis hangs out of its lintel when it is up, metres. */
const PORTCULLIS_HANGS = 0.3;

/**
 * The older looks that swing or rise, drawn in code (the client's scenarioVisuals.ts), by the same table as those made of
 * parts. An Oak door and a Vault hang on the right post and turn a little past a right angle, to the front; a Saloon's
 * halves (from knee to eye height: shots pass over and under them) and a Painted door's go to the front too, an Arched
 * door's to the back.
 */
function olderLeaves(e: DoorShape): readonly LeafMotion[] | null {
  const [w, height, seconds] = [doorWidth(e), doorHeight(e), DOOR.travelSeconds];
  const one = { at: w / 2, way: -1 as const, width: w, height, seconds };
  const pair = (gap: number, m: Pick<LeafMotion, 'thick' | 'into'> & Partial<LeafMotion>): LeafMotion[] => ([1, -1] as const).map((way) => ({ kind: 'swing', at: -way * (w / 2 - gap), way, width: w / 2 - gap, height, travel: Math.PI / 2, seconds, ...m }));
  switch (e.style) {
    case 'oak': return [{ kind: 'swing', ...one, thick: 0.12, travel: Math.PI * 0.55, into: 1 }];
    case 'vault': return [{ kind: 'swing', ...one, thick: 0.55, travel: Math.PI * 0.6, into: 1 }];
    case 'portcullis': return [{ kind: 'rise', ...one, thick: 0.12, travel: height - PORTCULLIS_HANGS }];
    case 'saloon': return pair(0, { thick: 0.06, into: 1, foot: 0.69, height: 1.42 });
    case 'arched': return pair(0, { thick: 0.12, into: -1, head: ARCHED_HEAD });
    // (In a lining of 6 cm; at the room size it is one leaf.)
    case 'painted': return w > 2.5 ? pair(0.06, { thick: 0.09, into: 1, height: height - 0.06 }) : [{ kind: 'swing', ...one, at: w / 2 - 0.06, width: w - 0.12, height: height - 0.06, thick: 0.09, travel: Math.PI / 2, into: 1 }];
    default: return null;
  }
}

/**
 * How each leaf of a door moves, as it is drawn: those made of parts by their table (map/doorMakes.ts), inside their
 * lining; the older ones that swing or rise by theirs (olderLeaves). A Sliding or a Blast door is two leaves that slide
 * into the wall.
 */
export function doorMotion(e: DoorShape): readonly LeafMotion[] {
  const half = doorWidth(e) / 2;
  const [make, parts] = [doorMake(e.style), doorPartsOf(e)];
  if (make && parts) {
    const { motion, into } = parts;
    const at = half - make.lining;
    const width = (2 * at) / make.leaves;
    const height = doorHeight(e) - make.lining;
    const spring = SPRINGS[doorwayOf(e.style, e.size, e.parts)];
    const head = spring && motion === 'swing' ? { head: arcHead(width, height, spring) } : {};
    const side = into === 'away' ? into : into === 'front' ? 1 : -1;
    const leaf = (way: 1 | -1): LeafMotion => ({ kind: motion, at: -way * at, way, width, height, thick: make.thick, travel: motion === 'swing' ? make.turn : motion === 'slide' ? width : height, seconds: make.seconds, ...(motion === 'swing' ? { into: side } : {}), ...head });
    return make.leaves === 2 ? [leaf(1), leaf(-1)] : [leaf(parts.hinge === 'left' ? 1 : -1)];
  }
  const older = olderLeaves(e);
  if (older) return older;
  const leaf = (way: 1 | -1): LeafMotion => ({ kind: 'slide', at: -way * half, way, width: half, height: doorHeight(e), thick: e.style === 'blast' ? DOOR.blastThickness : DOOR.thickness, travel: half, seconds: DOOR.travelSeconds });
  return [leaf(1), leaf(-1)];
}

/** The body of a leaf at `open` 0..1, for a door standing at `o`, turned by `yaw`. `side`: where one that opens `away` goes, along z. */
export function leafBox(m: LeafMotion, o: Vec3, yaw: number, open: number, side: 1 | -1 = 1): OBox {
  const half = { x: m.width / 2, y: m.height / 2, z: m.thick / 2 };
  const go = open * m.travel;
  const up = (m.foot ?? 0) + half.y;
  if (m.kind === 'swing') {
    const to = m.into === 1 || m.into === -1 ? m.into : side;
    const center = localToWorld(o, yaw, m.at + m.way * half.x * Math.cos(go), up, to * half.x * Math.sin(go));
    return { center, half, yaw: yaw - m.way * to * go };
  }
  const x = m.at + m.way * half.x;
  return { center: localToWorld(o, yaw, m.kind === 'slide' ? x - m.way * go : x, m.kind === 'rise' ? up + go : up, 0), half, yaw };
}

/** A leaf under an arch as it is drawn, for shots and looks once it stands in the open: its outline through its thickness, round its body's middle (leafBox). */
function leafShape(m: LeafMotion): RAPIER.Shape {
  const x = (u: number) => m.way * (u - m.width / 2);
  const outline = [[0, 0], ...m.head!, [m.width, 0]].map(([u, y]) => [x(u!), y! - m.height / 2]);
  return new RAPIER.ConvexPolyhedron(new Float32Array(outline.flatMap(([u, y]) => [u!, y!, -m.thick / 2, u!, y!, m.thick / 2])), null);
}

/** The bodies of a door's leaves (doorMotion); `open` 0..1. */
export function doorLeaves(e: Extract<MapEntity, { kind: 'door' }>, open: number): OBox[] {
  const o = entityPos(e);
  return doorMotion(e).map((m) => leafBox(m, o, e.yaw, open));
}

/** The doorway volume; a door won't close on a player standing in it. */
export function doorway(e: Extract<MapEntity, { kind: 'door' }>): OBox {
  const h = doorHeight(e);
  return { center: localToWorld(entityPos(e), e.yaw, 0, h / 2, 0), half: { x: doorWidth(e) / 2, y: h / 2, z: 0.6 }, yaw: e.yaw };
}

// ---------------------------------------------------------------- buttons

export const BUTTON = {
  /** Height of the button face above the entity position. */
  height: 1.2,
  /** Players must be this close (eye to button) and roughly facing it to press. */
  reach: 2.2,
  facingCos: 0.6,
} as const;

/** Players can also press E at doors that don't open by themselves. */
export const DOOR_USE_REACH = 2.6;
/**
 * Two people who walk up to one door both read "Open" and both press: the second press would shut it on them again. So a
 * press on a door somebody else turned by hand less than this long ago (s) does nothing; one's own second press counts.
 * (Long enough for a player 300 ms from the host there and back, who sees the door 100 ms late besides.)
 */
export const DOOR_SHARED_PRESS_SECONDS = 0.4;

// ---------------------------------------------------------------- destructibles

export interface DestructibleSpec {
  label: string;
  half: Vec3;
  health: number;
  /** Height of the bottom above the entity's position (window panes sit in the window). */
  lift?: number;
  /** Explodes when destroyed (barrels, gas, generators). */
  blast?: { radius: number; damage: number; edge: number };
  /** Bots treat it as a wall to path around until it breaks. */
  blocksPaths?: boolean;
}

export const DESTRUCTIBLE_SPECS: Record<DestructibleModel, DestructibleSpec> = {
  crate: { label: 'Crate', half: { x: 0.6, y: 0.6, z: 0.6 }, health: 60 },
  barrel: { label: 'Explosive barrel', half: { x: 0.45, y: 0.65, z: 0.45 }, health: 30, blast: { radius: 4.5, damage: 90, edge: 15 } },
  wall: { label: 'Breakable wall', half: { x: 1.5, y: 1.5, z: 0.25 }, health: 250, blocksPaths: true },
  glass: { label: 'Window pane', half: { x: 1.3, y: 0.7, z: 0.04 }, health: 1, lift: 1 },
  boards: { label: 'Board barricade', half: { x: 1.5, y: 1.5, z: 0.1 }, health: 70, blocksPaths: true },
  gas: { label: 'Gas cylinder', half: { x: 0.3, y: 0.65, z: 0.3 }, health: 15, blast: { radius: 5, damage: 110, edge: 20 } },
  generator: { label: 'Generator', half: { x: 1, y: 0.9, z: 0.7 }, health: 400, blast: { radius: 4, damage: 80, edge: 10 } },
};

/**
 * The destructibles that are rigid bodies in play (sim/barrels.ts): explosive barrels and gas cylinders whose
 * placement hasn't switched it off (`physical: false`). Their shape: an upright cylinder of the model's half size.
 */
/** A turn about the vertical axis as a quaternion. */
export const yawRot = (yaw: number): Rot => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

export const PHYSICAL_MODELS: ReadonlySet<DestructibleModel> = new Set(['barrel', 'gas']);
export function isPhysicalBarrel(e: MapEntity): e is Extract<MapEntity, { kind: 'destructible' }> {
  return e.kind === 'destructible' && PHYSICAL_MODELS.has(e.model) && e.physical !== false;
}

export function destructibleBox(e: Extract<MapEntity, { kind: 'destructible' }>): OBox {
  const spec = DESTRUCTIBLE_SPECS[e.model];
  return { center: localToWorld(entityPos(e), e.yaw, 0, (spec.lift ?? 0) + spec.half.y, 0), half: spec.half, yaw: e.yaw };
}

// ---------------------------------------------------------------- practice targets

/**
 * A Practice Target's steel (map/schema.ts TargetEntity), in its own frame (+Z faces the shooter, y up from its feet):
 * the silhouette's head, body and legs plates (a player's height, 1.9 m) on a low stand, or a round plate (a square
 * collider 0.5 m across) at chest height on a post. `zone` is the HitZone a round striking that part counts as (1 head,
 * 0 body, 2 legs), as a player's hit boxes do.
 */
export const TARGET_PARTS: Record<TargetEntity['style'], readonly { zone: 0 | 1 | 2; center: Vec3; half: Vec3 }[]> = {
  silhouette: [
    { zone: 1, center: { x: 0, y: 1.72, z: 0 }, half: { x: 0.13, y: 0.16, z: 0.03 } },
    { zone: 0, center: { x: 0, y: 1.2, z: 0 }, half: { x: 0.27, y: 0.36, z: 0.03 } },
    { zone: 2, center: { x: 0, y: 0.5, z: 0 }, half: { x: 0.2, y: 0.34, z: 0.03 } },
  ],
  plate: [{ zone: 0, center: { x: 0, y: 1.35, z: 0 }, half: { x: 0.25, y: 0.25, z: 0.03 } }],
};

/** Where a target's steel stands (its parts' bounds) and each part as a turned box. */
export function targetBoxes(e: TargetEntity): { box: OBox; parts: OBox[] } {
  const parts = TARGET_PARTS[e.style];
  const at = entityPos(e);
  const boxes = parts.map((p) => ({ center: localToWorld(at, e.yaw, p.center.x, p.center.y, p.center.z), half: p.half, yaw: e.yaw }));
  const top = Math.max(...parts.map((p) => p.center.y + p.half.y));
  const bottom = Math.min(...parts.map((p) => p.center.y - p.half.y));
  const w = Math.max(...parts.map((p) => p.half.x));
  return { box: { center: localToWorld(at, e.yaw, 0, (top + bottom) / 2, 0), half: { x: w, y: (top - bottom) / 2, z: 0.03 }, yaw: e.yaw }, parts: boxes };
}

/** The zone of a target a round struck at `at` (world): the part nearest the point (head, body or legs). */
export function targetZoneAt(e: TargetEntity, at: Vec3): 0 | 1 | 2 {
  const parts = TARGET_PARTS[e.style];
  const y = at.y - e.position[1];
  let best = parts[0]!;
  let gap = Infinity;
  for (const p of parts) {
    const d = Math.max(0, Math.abs(y - p.center.y) - p.half.y);
    if (d < gap) [best, gap] = [p, d];
  }
  return best.zone;
}

/** Anything that can be shot apart: destructible entities and breakable solid props. */
export interface Breakable {
  box: OBox;
  /**
   * What it collides as when that isn't `box`: a prop whose collision follows its model (its catalogue `boxes`: the
   * opening in a tent, the gaps in a fence, the window in a machine stay open). `box` still sets where blasts reach
   * it, what stands on it and how paths go round it.
   */
  parts?: readonly OBox[];
  /** Its colliders when they are the generated environment's own shapes (a breakable log's hull); `box` is its bounds. */
  shapes?: readonly EnvWorldShape[];
  health: number;
  explosiveOnly: boolean;
  blast?: { radius: number; damage: number; edge: number };
  blocksPaths: boolean;
  /** Shots and blasts can break it (crumbling floors and trapdoors can't be shot away). */
  shootable?: boolean;
  /** A glass pane (sim/glass.ts): breakable glass shatters, reinforced glass only cracks. */
  glass?: GlassPane['kind'];
  /** A breakable wall section (sim/breakWalls.ts): the scenario indices of the window panes that shatter with it. */
  wall?: { glass: readonly number[] };
  /** A Practice Target (TargetEntity): shots report to the shooter and knock it down (sim/scenario.ts targetHit). */
  target?: TargetEntity;
}

/** A breakable wall section as a breakable: explosives only unless it says shots; bots keep treating it as a wall (it stays in the navmesh). */
export function wallBreakable(s: WallSection): Breakable {
  return { box: s.bounds, parts: s.boxes.map(boxObox), health: s.edge.health, explosiveOnly: !s.edge.shots, blocksPaths: false, wall: { glass: s.glass } };
}

/** A glass pane as a breakable: bots path round it while it stands (a broken pane is an opening). */
export function glassBreakable(p: Pick<GlassPane, 'box' | 'kind'>): Breakable {
  return { box: p.box, health: p.kind === 'reinforced' ? GLASS.reinforcedHealth : GLASS.breakableHealth, explosiveOnly: false, blocksPaths: true, glass: p.kind };
}

/**
 * Window panes live in the scenario after the map's entities: pane k of
 * windowPanes(map) has index `map.entities.length + k` (in replicated entity
 * states and `broken` events too).
 */
export const windowPaneIndex = (map: MapDocument, k: number): number => map.entities.length + k;

/** A free block's box (centre, half size, turn). */
export function blockOBox(e: Extract<MapEntity, { kind: 'block' }>): OBox {
  const [w, h, d] = e.size;
  return { center: { x: e.position[0], y: e.position[1] + h / 2, z: e.position[2] }, half: { x: w / 2, y: h / 2, z: d / 2 }, yaw: e.yaw, ...(e.pitch || e.roll ? { rot: boxQuat(e.yaw, e.pitch, e.roll) } : {}) };
}

/** Health a metre cube of each ballistic class takes before it breaks (a prop the catalogue gives none, on a map where everything breaks). */
const CLASS_HEALTH: Readonly<Record<string, number>> = { glass: 10, foliage: 30, drywall: 60, thin_wood: 60, wood: 120, heavy_wood: 250, thin_metal: 150, soil: 300, brick: 400, metal: 500, stone: 700, concrete: 700, armor: 2000 };

/**
 * The health of a prop the catalogue gives none (`metadata.destruction` maps): by what it is made of and how big it
 * is (its collision box's volume, between a quarter and eight cubic metres' worth), rounded to 5.
 */
export function propHealth(model: string, collision: readonly [number, number, number], scale: number): number {
  const volume = collision[0] * collision[1] * collision[2] * scale ** 3;
  const size = Math.min(8, Math.max(0.25, volume)) ** (2 / 3);
  return Math.max(5, Math.round(((CLASS_HEALTH[propMaterial(model)] ?? 200) * size) / 5) * 5);
}

/** Debris colour of a broken prop the catalogue gives none, by what it is made of. */
const CLASS_DEBRIS: Readonly<Record<string, string>> = { glass: '#bfe6f5', foliage: '#4f6b3a', drywall: '#cfc9bd', thin_wood: '#8a5d33', wood: '#8a5a32', heavy_wood: '#6e4a2a', thin_metal: '#7d8388', soil: '#6b5a44', brick: '#9a5a44', metal: '#5a6066', stone: '#8d8c86', concrete: '#9a9892', armor: '#4a4f54' };

/** How a broken prop looks and sounds: its catalogue debris colour, else its material's; masonry breaks like a wall. */
export function propBreakLook(model: string, debris?: string): { debris: string; sound: 'break.crate' | 'break.wall' | 'break.glass' } {
  const c = propMaterial(model);
  const sound = c === 'glass' ? 'break.glass' : c === 'brick' || c === 'stone' || c === 'concrete' || c === 'soil' ? 'break.wall' : 'break.crate';
  return { debris: debris ?? CLASS_DEBRIS[c] ?? '#8a5a32', sound };
}

/**
 * Anything the scenario turns on and off: destructibles, breakable props and
 * dynamic blocks. `dynamic` (dynamicBlockIds) adds the solid blocks logic
 * drives or movers carry; they can't be shot away.
 */
export function breakableOf(e: MapEntity, dynamic?: ReadonlySet<string>, everything = false): Breakable | null {
  if (isGlassBlock(e)) return glassBreakable({ box: blockOBox(e), kind: e.glass });
  if (e.kind === 'block' && e.behaviour === 'solid' && dynamic?.has(e.id)) {
    return { box: blockOBox(e), health: 1, explosiveOnly: false, blocksPaths: false, shootable: false };
  }
  if (e.kind === 'target') {
    const { box, parts } = targetBoxes(e);
    return { box, parts, health: 1, explosiveOnly: false, blocksPaths: false, target: e };
  }
  if (e.kind === 'destructible') {
    const spec = DESTRUCTIBLE_SPECS[e.model];
    return { box: destructibleBox(e), health: e.health ?? spec.health, explosiveOnly: e.explosiveOnly, ...(spec.blast ? { blast: spec.blast } : {}), blocksPaths: !!spec.blocksPaths };
  }
  if (e.kind === 'block' && e.behaviour !== 'solid') {
    return { box: blockOBox(e), health: e.health, explosiveOnly: false, blocksPaths: false, shootable: e.behaviour === 'breakable' };
  }
  if (e.kind === 'prop' && isEnvModel(e.model)) {
    // A fallen log the map maker gave health (isBreakableProp): its bounds as it lies, its own hull colliding.
    const half = isBreakableProp(e, everything) ? envHalfSize(e) : null;
    if (!half) return null;
    return {
      box: { center: { x: e.position[0], y: e.position[1] + half[1], z: e.position[2] }, half: { x: half[0], y: half[1], z: half[2] }, yaw: e.yaw },
      shapes: placementShapes(e, getEnvSpecies(e.model)!),
      health: e.health!,
      explosiveOnly: false,
      blocksPaths: false,
    };
  }
  if (e.kind === 'prop' && isBreakableProp(e, everything)) {
    const def = getProp(e.model)!;
    const [w, h, d] = def.collision!.map((v) => (v * e.scale) / 2) as [number, number, number];
    return {
      box: { center: { x: e.position[0], y: e.position[1] + h, z: e.position[2] }, half: { x: w, y: h, z: d }, yaw: e.yaw },
      ...(def.boxes ? { parts: propParts(e, def.boxes) } : {}),
      health: e.health ?? (def.breakable ? def.breakable.health * e.scale : propHealth(e.model, def.collision!, e.scale)),
      explosiveOnly: false,
      ...(def.breakable?.blast ? { blast: def.breakable.blast } : {}),
      blocksPaths: false,
    };
  }
  return null;
}

/** A prop's catalogue boxes (its own space) placed as it stands: turned with it, as map/geometry.ts propBoxes turns them. */
function propParts(e: Extract<MapEntity, { kind: 'prop' }>, boxes: NonNullable<PropDefinition['boxes']>): OBox[] {
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  return boxes.map(([x0, y0, z0, x1, y1, z1, own]) => {
    const cx = ((x0 + x1) / 2) * e.scale;
    const cz = ((z0 + z1) / 2) * e.scale;
    return {
      center: { x: e.position[0] + cx * c + cz * s, y: e.position[1] + ((y0 + y1) / 2) * e.scale, z: e.position[2] - cx * s + cz * c },
      half: { x: ((x1 - x0) / 2) * e.scale, y: ((y1 - y0) / 2) * e.scale, z: ((z1 - z0) / 2) * e.scale },
      yaw: e.yaw + (own ?? 0),
    };
  });
}

// ---------------------------------------------------------------- zones

export function zoneBox(e: Extract<MapEntity, { kind: 'zone' }>): OBox {
  const [sx, sy, sz] = e.size;
  return { center: { x: e.position[0], y: e.position[1] + sy / 2, z: e.position[2] }, half: { x: sx / 2, y: sy / 2, z: sz / 2 }, yaw: 0 };
}

// ---------------------------------------------------------------- traps

export interface TrapSpec {
  label: string;
  /** Damage region in the trap's local frame: centre offset and half extents. */
  hazard: { center: [number, number, number]; half: [number, number, number] };
  /** Proximity traps arm when someone enters this region (defaults to the hazard). */
  trigger?: { center: [number, number, number]; half: [number, number, number] };
  /** Damage per hit. Continuous traps hit each victim every `intervalTicks`; pulse traps hit once per firing. */
  damage: number;
  intervalTicks: number;
  /** Pulse traps deal their damage once, this many ticks after firing (the crusher's drop). */
  pulseDelayTicks?: number;
  /** Proximity traps fire this long after someone steps in (time to react). */
  warnTicks: number;
  /** Mines explode instead of hurting a region. */
  blast?: { radius: number; damage: number; edge: number };
  /** Throws victims back (m/s) away from the trap's local X axis (the electric fence). */
  knockback?: number;
  /** Default timing the editor fills in when this trap is placed. */
  defaults: { activation: 'always' | 'cycle' | 'proximity' | 'logic'; onSeconds: number; offSeconds: number };
}

export const TRAP_SPECS: Record<TrapKind, TrapSpec> = {
  spikes: {
    label: 'Spike floor',
    hazard: { center: [0, 0.5, 0], half: [1.5, 0.5, 1.5] },
    damage: 35,
    intervalTicks: TICK_RATE / 2,
    warnTicks: Math.round(TICK_RATE * 0.4),
    defaults: { activation: 'cycle', onSeconds: 1.5, offSeconds: 2.5 },
  },
  flames: {
    label: 'Flame jet',
    hazard: { center: [0, 1.1, 3], half: [0.8, 1, 2.6] },
    damage: 9,
    intervalTicks: 6,
    warnTicks: Math.round(TICK_RATE * 0.25),
    defaults: { activation: 'cycle', onSeconds: 2, offSeconds: 3 },
  },
  crusher: {
    label: 'Crusher',
    hazard: { center: [0, 1.6, 0], half: [1.5, 1.6, 1.5] },
    damage: 300,
    intervalTicks: TICK_RATE,
    pulseDelayTicks: 9,
    warnTicks: Math.round(TICK_RATE * 0.3),
    defaults: { activation: 'cycle', onSeconds: 1.2, offSeconds: 3 },
  },
  mine: {
    label: 'Proximity mine',
    hazard: { center: [0, 0.1, 0], half: [0.3, 0.1, 0.3] },
    trigger: { center: [0, 1, 0], half: [1.4, 1, 1.4] },
    damage: 110,
    intervalTicks: TICK_RATE,
    warnTicks: Math.round(TICK_RATE * 0.35),
    blast: { radius: 4.5, damage: 110, edge: 20 },
    defaults: { activation: 'proximity', onSeconds: 0.5, offSeconds: 20 },
  },
  laser: {
    label: 'Laser fence',
    hazard: { center: [0, 1.15, 0], half: [1.5, 0.85, 0.1] },
    damage: 25,
    intervalTicks: TICK_RATE / 4,
    warnTicks: 0,
    defaults: { activation: 'cycle', onSeconds: 2, offSeconds: 2 },
  },
  shock: {
    label: 'Electric Fence',
    // Half-length is the run's own (see trapHazard); posts and wires stand 3.2 m tall.
    hazard: { center: [0, ELECTRIC_FENCE.height / 2, 0], half: [ELECTRIC_FENCE.defaultLength / 2, ELECTRIC_FENCE.height / 2, 0.35] },
    damage: ELECTRIC_FENCE.damage,
    intervalTicks: Math.round(TICK_RATE * ELECTRIC_FENCE.interval),
    warnTicks: 0,
    knockback: ELECTRIC_FENCE.knockback,
    defaults: { activation: 'always', onSeconds: 2, offSeconds: 2 },
  },
};

const region = (e: Extract<MapEntity, { kind: 'trap' }>, r: { center: [number, number, number]; half: [number, number, number] }): OBox => ({
  center: localToWorld(entityPos(e), e.yaw, r.center[0], r.center[1], r.center[2]),
  half: { x: r.half[0], y: r.half[1], z: r.half[2] },
  yaw: e.yaw,
});

export const trapHazard = (e: Extract<MapEntity, { kind: 'trap' }>): OBox => {
  const h = TRAP_SPECS[e.trap].hazard;
  // An electric fence's danger runs its whole length.
  if (e.trap === 'shock') return region(e, { center: h.center, half: [(e.length ?? ELECTRIC_FENCE.defaultLength) / 2 + 0.1, h.half[1], h.half[2]] });
  return region(e, h);
};
export const trapTrigger = (e: Extract<MapEntity, { kind: 'trap' }>): OBox => (TRAP_SPECS[e.trap].trigger ? region(e, TRAP_SPECS[e.trap].trigger!) : trapHazard(e));
export const trapDamage = (e: Extract<MapEntity, { kind: 'trap' }>): number => e.damage ?? TRAP_SPECS[e.trap].damage;

// ---------------------------------------------------------------- collision bodies

type DoorEntity = Extract<MapEntity, { kind: 'door' }>;
/** How a door's leaves move: doorMotion, but for a test with a door of its own. */
export type DoorMotionOf = (e: DoorEntity) => readonly LeafMotion[];
interface DoorBodies {
  motion: readonly LeafMotion[];
  leaves: RAPIER.Collider[];
  /** What stops bodies at a door that swings (its leaves stop shots only once they move). */
  bar: RAPIER.Collider | null;
}
/** A swinging door lets bodies through from this far open. */
export const SWING_ROOM = 0.5;

/**
 * Colliders for doors and destructibles. The server and each predicting
 * client build the same bodies from the map and drive them from the same
 * entity state, so movement against doors predicts like static walls.
 */
export class ScenarioBodies {
  private readonly doors = new Map<number, DoorBodies>();
  /** Each scenario body's colliders (one, or a breakable prop's `parts`). */
  private readonly solids = new Map<number, RAPIER.Collider[]>();
  /** A breakable wall's remains (sim/breakWalls.ts): they collide once it is broken. */
  private readonly remains = new Map<number, RAPIER.Collider[]>();
  private readonly byHandle = new Map<number, number>();
  private readonly doorOpen = new Map<number, number>();
  private readonly doorSide = new Map<number, 1 | -1>();

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly map: MapDocument,
    private readonly motionOf: DoorMotionOf = doorMotion,
  ) {
    const dynamic = dynamicBlockIds(map);
    map.entities.forEach((e, i) => {
      if (e.kind === 'door') {
        const motion = this.motionOf(e);
        const leaves = motion.map((m) => {
          const b = leafBox(m, entityPos(e), e.yaw, 0);
          return physics.createBox(b.center, b.half, b.yaw);
        });
        const way = doorway(e);
        const bar = motion.some((m) => m.kind === 'swing') ? physics.createBox(way.center, { ...way.half, z: DOOR.thickness / 2 }, way.yaw, undefined, true) : null;
        this.doors.set(i, { motion, leaves, bar });
        this.doorOpen.set(i, 0);
        for (const c of leaves) this.byHandle.set(c.handle, i);
        this.setDoorOpen(i, e.startOpen ? 1 : 0);
      } else {
        const b = breakableOf(e, dynamic, !!map.metadata.destruction);
        if (!b) return;
        const hulls = b.shapes?.map((sh) => physics.createShape(sh)).filter((c): c is RAPIER.Collider => !!c);
        // A physics barrel (sim/barrels.ts): a cylinder that follows the barrel's body (setPose).
        const loose = isPhysicalBarrel(e) ? [physics.createLooseCylinder(b.box.center, b.box.half.y, b.box.half.x, yawRot(e.yaw))] : null;
        const cs = loose ?? (hulls?.length ? hulls : (b.parts ?? [b.box]).map((box) => (isGlassBlock(e) ? physics.createGlassBox(box.center, box.half, box.yaw, e.glass === 'reinforced', box.rot) : physics.createBox(box.center, box.half, box.yaw, box.rot, e.kind === 'block' && !!e.field))));
        this.solids.set(i, cs);
        // A breakable prop's boxes: shots test them by its model's shot shape too (PhysicsWorld.usePropShots).
        if (e.kind === 'prop' && !hulls?.length) (b.parts ?? [b.box]).forEach((box, k) => physics.registerPropCollider(cs[k]!, e, { center: box.center, half: box.half, yaw: box.yaw ?? 0 }));
        for (const c of cs) {
          this.byHandle.set(c.handle, i);
          if (e.kind === 'block' && e.startHidden) physics.setBoxEnabled(c, false);
        }
      }
    });
    // Glass in windows, after the entities (see windowPaneIndex).
    windowPanes(map).forEach((p, k) => {
      const c = physics.createGlassBox(p.box.center, p.box.half, p.box.yaw, p.kind === 'reinforced');
      const i = windowPaneIndex(map, k);
      this.solids.set(i, [c]);
      this.byHandle.set(c.handle, i);
    });
    // Breakable walls, after the panes (see wallSectionIndex): the wall while it stands, its remains once broken.
    cachedWallSections(map).forEach((sec, k) => {
      const i = wallSectionIndex(map, k);
      const make = (b: WorldBox) => {
        const o = boxObox(b);
        const c = physics.createBox(o.center, o.half, o.yaw);
        this.byHandle.set(c.handle, i);
        return c;
      };
      this.solids.set(i, sec.boxes.map(make));
      const rest = sec.remains.map(make);
      for (const c of rest) physics.setBoxEnabled(c, false);
      this.remains.set(i, rest);
    });
    physics.commit();
  }

  /** Entity index of the scenario body a ray hit, if it was one. */
  entityAt(handle: number): number | undefined {
    return this.byHandle.get(handle);
  }

  /** Whether a door swings away from whoever opens it: the side it went to is part of its state then. */
  opensAway(index: number): boolean {
    return !!this.doors.get(index)?.motion.some((m) => m.kind === 'swing' && m.into === 'away');
  }

  /** The side a door that opens away from people stands or last stood on, along its z. */
  sideOf(index: number): 1 | -1 {
    return this.doorSide.get(index) ?? 1;
  }

  /** Seconds a door takes from shut to open (its slowest leaf). */
  doorSeconds(index: number): number {
    return Math.max(...(this.doors.get(index)?.motion.map((m) => m.seconds) ?? [DOOR.travelSeconds]));
  }

  /** A door's leaves at `open` 0..1; `side`: where one that opens away from people went, along the door's z. */
  setDoorOpen(index: number, open: number, side: 1 | -1 = 1): void {
    const door = this.doors.get(index);
    const e = this.map.entities[index];
    if (!door || e?.kind !== 'door' || (this.doorOpen.get(index) === open && this.sideOf(index) === side)) return;
    const was = this.doorOpen.get(index) ?? 0;
    this.doorOpen.set(index, open);
    this.doorSide.set(index, side);
    door.leaves.forEach((c, k) => {
      const m = door.motion[k]!;
      const b = leafBox(m, entityPos(e), e.yaw, open, side);
      if (m.kind === 'swing') {
        // Shut, a wall like any other. Once it moves it stops shots wherever it stands, and never a body: nobody is caught by it.
        // (Under an arch it has its curve then: shut, the wall over the doorway fills what its straight box has over it.)
        if (m.head && open > 0 !== was > 0) c.setShape(open > 0 ? leafShape(m) : new RAPIER.Cuboid(b.half.x, b.half.y, b.half.z));
        this.physics.setBoxPose(c, b.center, b.yaw);
        this.physics.setShotsOnly(c, open > 0);
        return;
      }
      this.physics.moveBox(c, b.center);
      // Fully open leaves sit inside the wall; disabling them keeps the doorway clean for movement and shots.
      this.physics.setBoxEnabled(c, open < 0.999);
    });
    // What stops bodies at a swinging door stands still in the doorway until there is room to go through.
    if (door.bar) this.physics.setBoxEnabled(door.bar, open < SWING_ROOM);
  }

  /** Put a physics barrel's cylinder where its body is (`center`: the cylinder's middle). */
  setPose(index: number, center: Vec3, rot: Rot): void {
    const c = this.solids.get(index)?.[0];
    if (c) this.physics.setBoxTransform(c, center, rot);
  }

  /** A scenario body's first collider (a physics barrel's cylinder). */
  colliderOf(index: number): RAPIER.Collider | undefined {
    return this.solids.get(index)?.[0];
  }

  /** Move a carried block (movers). */
  setTransform(index: number, center: Vec3, rot: Rot): void {
    // Only blocks ride movers, and a block is one box.
    const c = this.solids.get(index)?.[0];
    if (c) this.physics.setBoxTransform(c, center, rot);
  }

  setSolid(index: number, present: boolean): void {
    for (const c of this.solids.get(index) ?? []) this.physics.setBoxEnabled(c, present);
    for (const c of this.remains.get(index) ?? []) this.physics.setBoxEnabled(c, !present);
  }

  commit(): void {
    this.physics.commit();
  }
}
