import { angleDelta, thirdPersonAim, thirdPersonOpen, type MoveState, type RoomQuery, type Vec3, type WeaponDefinition } from '@tiletrigger/shared';
import { reloadDipAmount } from './pairView.ts';

/** The view the vehicle camera gives a rider (VehicleCamera's CameraPose.mode), or null on foot. */
export type RideView = 'cockpit' | 'chase' | 'seat' | null;

/** What of a local player's prediction (prediction.ts LocalPlayer) their own drawn character is posed from. */
export interface OwnBodySource {
  readonly state: MoveState;
  readonly eye: Vec3;
  readonly held: number;
  readonly paired: boolean;
  readonly weapon: WeaponDefinition | undefined;
  readonly reloadTicks: number;
  readonly reload: { total: number } | null;
  readonly reloadTicks2: number;
  readonly reload2: { total: number } | null;
  pairReloading(): [boolean, boolean];
  readonly physics: { raycastWorld(origin: Vec3, dir: Vec3, maxDist: number): number | null; roomWorld: RoomQuery };
}

/**
 * Your own pair in third person (dual wielding): how far into its reload dip each gun is (the gun you held, the
 * second), as first person dips them: one hand reloads at a time, so only the gun whose turn it is goes down.
 */
export function ownPairDip(local: Pick<OwnBodySource, 'weapon' | 'paired' | 'pairReloading' | 'reloadTicks' | 'reload' | 'reloadTicks2' | 'reload2'>): readonly [number, number] | undefined {
  const weapon = local.weapon;
  if (!local.paired || !weapon) return undefined;
  const [turn1, turn2] = local.pairReloading();
  const first = turn1 ? reloadDipAmount(local.reloadTicks, local.reload?.total ?? weapon.reloadTicks) : 0;
  const second = turn2 ? reloadDipAmount(local.reloadTicks2, local.reload2?.total ?? weapon.reloadTicks) : 0;
  return first || second ? [first, second] : undefined;
}

/**
 * A local player's own character where their prediction has them, not the delayed copy the snapshots give (their
 * camera follows the prediction: drawn from the snapshots, the body trailed behind it). `at`: their feet as drawn
 * this frame; `yaw`, `pitch`: their view. Laid over their entry in the frame's poses (interpolation.ts RemotePose).
 */
export function ownPose(local: OwnBodySource, at: Vec3, yaw: number, pitch: number) {
  const s = local.state;
  return {
    x: at.x,
    y: at.y,
    z: at.z,
    yaw,
    pitch,
    stance: s.stance ?? 0,
    grounded: s.grounded,
    weapon: local.held,
    chute: s.chute ?? 0,
    sprinting: !!s.sprint,
    sliding: !!s.slide,
    dodge: s.dodge ? (s.roll ? (2 as const) : (1 as const)) : undefined,
    dodgeTicks: s.dodge,
    lean: s.lean ?? 0,
    zip: s.zip,
    zipSpeed: Math.abs(s.zv ?? 0),
    pair: local.paired,
    pairDip: ownPairDip(local),
  };
}

/** With the third-person camera nearer than this (m) your own body isn't drawn: it would fill the view. */
export const TP_CLOSE = 1;

/** The query that keeps the third-person camera's near edge clear of walls, for a host that aims from the same camera (`known`: its welcome's `sh`). */
export function cameraRoom(local: Pick<OwnBodySource, 'physics'>, known: boolean): RoomQuery | undefined {
  return known ? (at, rot, half, dir, max) => local.physics.roomWorld(at, rot, half, dir, max) : undefined;
}

/** Whether the third-person camera at `cam` stands close beside something or has room round it (GameView.setCamera `behind`; what is drawn only). */
export function cameraSpace(local: Pick<OwnBodySource, 'physics'>, cam: Vec3, yaw: number, pitch: number): 'close' | 'open' {
  return thirdPersonOpen((at, rot, half, dir, max) => local.physics.roomWorld(at, rot, half, dir, max), cam, yaw, pitch) ? 'open' : 'close';
}

/**
 * Third person: the gun of your drawn character points where your rounds go, at what the crosshair is on (the host
 * aims them from the same camera: shared/sim/thirdPerson.ts), not along the view, beside it: aiming down the sights
 * magnified that miss. `aimYaw`: how far the gun turns from the body's yaw (radians, + to the right).
 * `side`: the shoulder the camera is over (LocalPlayer.shoulderAt). `room`: the camera keeps clear of walls (cameraRoom).
 * `reach`: how far out it is by now (LocalPlayer.reachAt).
 */
export function ownAim(local: Pick<OwnBodySource, 'eye' | 'physics'>, yaw: number, pitch: number, side = 1, room = false, reach = 1): { aimYaw: number; pitch: number } {
  const aim = thirdPersonAim((o, d, max) => local.physics.raycastWorld(o, d, max), local.eye, yaw, pitch, undefined, side, cameraRoom(local, room), reach);
  return { aimYaw: angleDelta(yaw, aim.yaw), pitch: aim.pitch };
}

/**
 * Whether your own character is drawn as everyone else sees it (a body in the world, not the first-person arms or
 * full-body rig) this frame.
 * - On foot: in third person, unless the camera is squeezed against a wall (`tpClose`: the body would fill the view).
 * - In a seat (driver, gunner or passenger): only in the chase view, sitting on the seat as other riders are drawn
 *   (owner, 2026-11-08: the driver's seat looked empty). The cockpit and the seat views are from your own eyes, where
 *   the body would block the camera, so it stays hidden as in first person; the on-foot third-person toggle doesn't
 *   apply in a seat (H there switches the driver's cockpit and chase views).
 * - Dead: never (the body goes as it does on foot; the kill cam and spectating watch others).
 */
export function ownBodyDrawn(o: { alive: boolean; seated: boolean; rideView: RideView; thirdPerson: boolean; tpClose: boolean }): boolean {
  if (!o.alive) return false;
  if (o.seated) return o.rideView === 'chase';
  return o.thirdPerson && !o.tpClose;
}
