import { lookAngles, viewDirection, type Vec3 } from '../math.ts';
import { BUTTON_SHOULDER_CUT, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON } from './inputs.ts';

/**
 * Third-person view on foot: the camera sits over a shoulder (the right one,
 * or the left when the player chose it: stepShoulder), behind
 * and a little above the eye, and the crosshair is the middle of that view.
 * Rounds still leave from the eye (so cover in front of the body protects it
 * as in first person), but toward what the crosshair is on: the point the
 * camera's centre ray meets (GUNPLAY: "your rounds go where the crosshair
 * points"). Without it, crouched behind low cover the camera saw over the wall
 * while the rounds, sent along the view direction from the lower eye, went
 * into it. The client draws the view with thirdPersonCamera; the host works
 * out the same aim itself (thirdPersonAim) when an input carries
 * BUTTON_THIRD_PERSON: nothing about the aim point is taken from the client.
 */

/** Camera offset from the eye: this far back along the view, to the side and up (m). */
export const TP_BACK = 3;
export const TP_SIDE = 0.6;
export const TP_UP = 0.35;
/** Pulled in this far short of a wall behind the player, never closer than TP_MIN. */
const TP_WALL_GAP = 0.25;
const TP_MIN = 0.3;
/** How far the crosshair ray looks for something to converge on (m); past that, a point this far out. */
export const TP_AIM_REACH = 400;
/** A crosshair point less than this far in front of the eye (along the view) can't be aimed at from it: shoot along the view. */
const TP_AIM_MIN_AHEAD = 0.5;

/** A ray query: distance along a normalised ray to the first thing it meets, or null within maxDist. */
export type RayQuery = (origin: Vec3, dir: Vec3, maxDist: number) => number | null;

/** A box turned by `rot`, `maxDist` from `at` along a normalised direction: null if there is room for it there, else how far along it gets. */
export type RoomQuery = (at: Vec3, rot: { x: number; y: number; z: number; w: number }, half: Vec3, dir: Vec3, maxDist: number) => number | null;

/**
 * The room the camera keeps round its picture: a flat box from the camera to the picture's near edge, TP_NEAR ahead
 * and as wide and high as the hip view (1.35 rad up and down) shows there on a 21:9 screen. The page draws third
 * person with that near edge, nearer still on a wider screen (thirdPersonNear), so nothing solid is ever cut open.
 * Where there is room for a box twice as big it starts twice as far ahead, as in first person: a nearer edge leaves
 * less to tell far things apart by, and windows 100 m off are drawn into their walls (thirdPersonOpen; the page only).
 */
export const TP_NEAR = 0.05;
const TP_HALF_TAN = Math.tan(1.35 / 2);
const TP_ROOM: Vec3 = { x: TP_NEAR * TP_HALF_TAN * (21 / 9), y: TP_NEAR * TP_HALF_TAN, z: TP_NEAR / 2 };

/** How far ahead of the third-person camera the picture starts, for a view `fov` (radians, up and down) of this shape (width over height). `open`: thirdPersonOpen. */
export function thirdPersonNear(fov: number, aspect: number, open = false): number {
  const t = Math.tan(fov / 2);
  return Math.min(TP_NEAR, TP_ROOM.y / t, TP_ROOM.x / (t * aspect)) * (open ? 2 : 1);
}

/** The view's turn as a quaternion. */
function viewTurn(yaw: number, pitch: number): { x: number; y: number; z: number; w: number } {
  const [sy, cy, sp, cp] = [Math.sin(yaw / 2), Math.cos(yaw / 2), Math.sin(-pitch / 2), Math.cos(-pitch / 2)];
  return { x: cy * sp, y: sy * cp, z: -sy * sp, w: cy * cp };
}

/** Whether nothing stands within twice the camera's room at `cam`: the picture may start twice as far ahead (thirdPersonNear). */
export function thirdPersonOpen(room: RoomQuery, cam: Vec3, yaw: number, pitch: number): boolean {
  const fwd = viewDirection(yaw, pitch);
  const half = { x: TP_ROOM.x * 2, y: TP_ROOM.y * 2, z: TP_ROOM.z * 2 };
  return room({ x: cam.x + fwd.x * half.z, y: cam.y + fwd.y * half.z, z: cam.z + fwd.z * half.z }, viewTurn(yaw, pitch), half, fwd, 0) === null;
}

/** A swap of shoulders takes this many inputs (167 ms): short enough to peek with, long enough to follow. */
export const TP_SWAP_TICKS = 10;

/**
 * Which side the camera is on after one more input: 1 the right shoulder, -1 the left, between them on the way across.
 * The host (Match.applyInputs) and the page (LocalPlayer.tick) each keep the number and step it with this from the
 * same inputs, so they agree on every tick of a swap, and nothing about the aim point comes from the page.
 * `was` undefined: not in third person before this input, so the camera starts on the side wanted, not on its way there.
 */
export function stepShoulder(was: number | undefined, buttons: number): number | undefined {
  if (!(buttons & BUTTON_THIRD_PERSON)) return undefined;
  const want = buttons & BUTTON_SHOULDER_LEFT ? -1 : 1;
  if (was === undefined || buttons & BUTTON_SHOULDER_CUT) return want;
  const step = 2 / TP_SWAP_TICKS;
  return want > was ? Math.min(want, was + step) : Math.max(want, was - step);
}

/** The camera's offset to the right for a side (1 to -1), easing off one shoulder and onto the other (m). */
const sideOffset = (side: number): number => TP_SIDE * side * (1.5 - 0.5 * side * side);

/** From right behind the head all the way back takes the camera this many inputs (250 ms); past a wall's end, some 180 ms. */
export const TP_OUT_TICKS = 15;

/**
 * How far out the camera may stand after one more input, as a share of its whole way back (0 to 1): in to `free`
 * (thirdPersonCamera's `share`) at once, so it is never in or behind a wall, and out again a step an input. At a wall's
 * end it went the whole way within one frame, and the crosshair with it. Stepped by host and page from the same inputs,
 * as the shoulder is, after the input's move. `was` undefined (first person, a seat or down before this input, a new
 * life, a new host): it starts as far out as there is room.
 */
export const stepReach = (was: number | undefined, free: number): number => (was === undefined ? free : Math.min(free, was + 1 / TP_OUT_TICKS));

/**
 * The third-person camera for an eye and a view (yaw, pitch): its position,
 * how far it is from the eye (`dist` < TP_BACK-ish when a wall pulled it in) and
 * what share of its whole way back that is. `world` casts against level geometry (PhysicsWorld.raycastWorld).
 * `side`: the shoulder it is over (stepShoulder).
 * `room` (PhysicsWorld.roomWorld): where its picture's near edge would touch something it comes in along that line until it doesn't, so it never looks
 * through a wall beside it; host and page both, or neither (BUTTON_CAMERA_ROOM). Never further back than without it.
 * `reach`: the share of the way it may take by now (stepReach), looked at for room there, as anywhere.
 */
export function thirdPersonCamera(world: RayQuery, eye: Vec3, yaw: number, pitch: number, side = 1, room?: RoomQuery, reach = 1): { pos: Vec3; dist: number; share: number } {
  const fwd = viewDirection(yaw, pitch);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const across = sideOffset(side);
  const ox = -fwd.x * TP_BACK + rx * across;
  const oy = -fwd.y * TP_BACK + TP_UP;
  const oz = -fwd.z * TP_BACK + rz * across;
  const len = Math.hypot(ox, oy, oz);
  const dir = { x: ox / len, y: oy / len, z: oz / len };
  const hit = world(eye, dir, len);
  let d = Math.min(len * reach, hit === null ? len : Math.max(TP_MIN, hit - TP_WALL_GAP));
  if (room) {
    const k = TP_ROOM.z;
    const free = room({ x: eye.x + fwd.x * k, y: eye.y + fwd.y * k, z: eye.z + fwd.z * k }, viewTurn(yaw, pitch), TP_ROOM, dir, d);
    if (free !== null && free < d) d = free;
  }
  return { pos: { x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d }, dist: d, share: d / len };
}

/**
 * Where a round fired in third person goes: the yaw and pitch from the eye to
 * the point the crosshair (the camera's centre ray) is on. `world` finds
 * level geometry; `bodies`, when given, the players and creatures the
 * shooter could hit (the host passes them as the shooter saw them, lag
 * compensated). A point behind or right in front of the eye: along the view.
 * `side`: the shoulder the camera is over (stepShoulder). `room`, `reach`: as thirdPersonCamera's.
 */
export function thirdPersonAim(world: RayQuery, eye: Vec3, yaw: number, pitch: number, bodies?: RayQuery, side = 1, room?: RoomQuery, reach = 1): { yaw: number; pitch: number } {
  const cam = thirdPersonCamera(world, eye, yaw, pitch, side, room, reach).pos;
  const fwd = viewDirection(yaw, pitch);
  let t = world(cam, fwd, TP_AIM_REACH) ?? TP_AIM_REACH;
  const b = bodies?.(cam, fwd, t);
  if (b !== null && b !== undefined && b < t) t = b;
  const p = { x: cam.x + fwd.x * t, y: cam.y + fwd.y * t, z: cam.z + fwd.z * t };
  const ahead = (p.x - eye.x) * fwd.x + (p.y - eye.y) * fwd.y + (p.z - eye.z) * fwd.z;
  if (ahead < TP_AIM_MIN_AHEAD) return { yaw, pitch };
  return lookAngles(eye, p);
}
