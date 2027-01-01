import { CORE_WEAPONS, PLAYER, STANCES, cockpitEye, firingSeat, mountToWorld, type MountDef, type Vec3, type WeaponDefinition } from '@tiletrigger/shared';
import { rayBoxExit, type RayCast, type RideFrame } from './vehicleCamera.ts';

/**
 * A seat in a turret or vehicle, for whoever sits in it: what their hands do there (the seat's gun in place of their
 * own weapon) and what their camera rides (VehicleCamera's frame of the ride as drawn). One rule for every player on
 * the screen: the session asks it for the first, each further seat (seatPlayer.ts) for its own.
 */

/** The ride as these rules read it (mountState.ts ClientMount has it all). */
export interface SeatRide {
  def: MountDef;
  index: number;
  /** The latest pose from the match, and the one drawn this frame. */
  pos: Vec3;
  yaw: number;
  vel: Vec3;
  shown: { pos: Vec3; yaw: number };
  /** Who sits where (-1: nobody). */
  seats: readonly number[];
  /** Its box in the prediction's world. */
  body: { handle: number };
}

/** What the rider of a seat has in hand. */
export interface SeatHands {
  /** The seat whose mounted gun they fire: their own, or (the driver) an empty gunner seat's marked driverFires (the Tank's cannon); null: none. */
  gunSeat: number | null;
  seatGun: WeaponDefinition | undefined;
  /** Their own weapon is put away: at the wheel, on a seat's gun, in the plane. */
  handsBusy: boolean;
  /** Nothing to fire at all: a driver without a gun, anyone in the plane. */
  unarmed: boolean;
}

const FREE: SeatHands = { gunSeat: null, seatGun: undefined, handsBusy: false, unarmed: false };

/** The hands of the player in `slot`, sitting in seat `seat` of `ride` (no ride: on foot, their own weapon). */
export function seatHands(ride: Pick<SeatRide, 'def' | 'seats'> | undefined, seat: number, slot: number): SeatHands {
  const seatDef = ride?.def.seats[seat];
  if (!ride || !seatDef) return FREE;
  const gunSeat = firingSeat(ride.def, seat, (i) => (ride.seats[i] ?? -1) >= 0 && ride.seats[i] !== slot);
  const gunWeapon = gunSeat === null ? undefined : ride.def.seats[gunSeat]?.weapon;
  const seatGun = gunWeapon ? CORE_WEAPONS[gunWeapon] : undefined;
  return {
    gunSeat,
    seatGun,
    handsBusy: seatDef.role === 'driver' || !!seatDef.weapon || !!ride.def.airplane,
    unarmed: (seatDef.role === 'driver' && !seatGun) || !!ride.def.airplane,
  };
}

/** Where the view finds the ride's model this frame (GameView has both). */
export interface RideDrawn {
  mountTilt(index: number): { pitch: number; roll: number };
  mountPoint(index: number, local: readonly [number, number, number]): Vec3 | null;
}

/**
 * The ride as the vehicle camera reads it this frame, for the rider of `seat`. `ducked`: crouch is held in a standing
 * place that isn't the wheel (Match's rideCrouch), so the eye comes down where they stand.
 */
export function rideFrame(ride: SeatRide, seat: number, drawn: RideDrawn, ducked: boolean): RideFrame {
  const seatDef = ride.def.seats[seat];
  const eye = cockpitEye(ride.def, seat);
  // On springs the body has a height of its own (it doesn't jump with the vehicle's feet at a kerb), and nose and lean
  // carry its seats: from the model as drawn, where the match has them too (Match.seatFeet).
  const sprung = !!ride.def.vehicle?.suspension;
  const at = seatDef?.offset ?? [0, 0, 0];
  const pos = { x: ride.shown.pos.x, y: (sprung ? drawn.mountPoint(ride.index, [0, 0, 0])?.y : undefined) ?? ride.shown.pos.y, z: ride.shown.pos.z };
  const level = mountToWorld(pos, ride.shown.yaw, eye);
  const flat = mountToWorld(pos, ride.shown.yaw, at);
  const feet = (sprung ? drawn.mountPoint(ride.index, at) : null) ?? flat;
  return {
    def: ride.def,
    index: ride.index,
    seat,
    pos,
    yaw: ride.shown.yaw,
    vel: ride.vel,
    tilt: drawn.mountTilt(ride.index),
    cockpitEye: drawn.mountPoint(ride.index, eye) ?? level,
    levelEye: level,
    // A real seat: a seated head height over the cushion (the sim's crouching eye); otherwise standing, or ducked
    // down where they stand.
    seatEye: seatDef?.seated ? { x: level.x + feet.x - flat.x, y: level.y + feet.y - flat.y, z: level.z + feet.z - flat.z } : { x: feet.x, y: feet.y + (ducked && seatDef?.role !== 'driver' && !ride.def.airplane ? STANCES[1].eye : PLAYER.eyeHeight), z: feet.z },
  };
}

/** A ray test over the prediction's world (PhysicsWorld.raycastHit). */
export type WorldRay = (from: Vec3, dir: Vec3, len: number) => { dist: number; handle: number } | null;

/**
 * The chase camera's ray: the world, but not the ride's own box (the camera's pivot is above it, but you can look up
 * from under it).
 */
export function rideCast(ray: WorldRay, ride: Pick<SeatRide, 'def' | 'pos' | 'yaw' | 'body'>): RayCast {
  const body = ride.body.handle;
  return (from, dir, len) => {
    let start = 0;
    for (let i = 0; i < 4; i++) {
      const o = { x: from.x + dir.x * start, y: from.y + dir.y * start, z: from.z + dir.z * start };
      const hit = ray(o, dir, len - start);
      if (!hit) return null;
      if (hit.handle !== body) return start + hit.dist;
      const exit = rayBoxExit(o, dir, { x: ride.pos.x, y: ride.pos.y + ride.def.half[1], z: ride.pos.z }, ride.def.half, ride.yaw);
      start += Math.max(hit.dist, exit ?? 0) + 0.05;
      if (start >= len) return null;
    }
    return null;
  };
}

/** A health bar over a damaged turret or vehicle, where it is on screen (CSS px). */
export interface VehicleBar {
  id: number;
  x: number;
  y: number;
  pct: number;
}

/**
 * Health bars over the damaged turrets and vehicles in sight of the camera at `cam` (within 50 m, placed by
 * `project`: null is out of view), but not over the one they ride: its health is in their own panel.
 */
export function vehicleBars(
  mounts: Iterable<{ index: number; def: MountDef; alive: boolean; health: number; shown: { pos: Vec3 } }>,
  manned: { index: number } | undefined,
  cam: Vec3,
  project: (p: Vec3) => { x: number; y: number } | null,
): VehicleBar[] {
  const bars: VehicleBar[] = [];
  for (const m of mounts) {
    if (!m.alive || m.health >= 100 || m.index === manned?.index) continue;
    const top = { x: m.shown.pos.x, y: m.shown.pos.y + m.def.half[1] * 2 + 0.6, z: m.shown.pos.z };
    if (Math.hypot(top.x - cam.x, top.y - cam.y, top.z - cam.z) > 50) continue;
    const at = project(top);
    if (at) bars.push({ id: m.index, x: at.x, y: at.y, pct: m.health });
  }
  return bars;
}
