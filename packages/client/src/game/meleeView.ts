import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TICK_RATE, type ModelPoint, type WeaponDefinition, type WeaponHold } from '@tiletrigger/shared';

/**
 * Long melee weapons in first person (owner, 2026-11-22: the Katana, Scimitar, Baseball Bat and Battle Axe showed
 * only the blade, the hands below the frame; docs/CHARACTERS.md, "Long melee in first person").
 *
 * A melee weapon whose grip lies well back from the middle of its model (`hold.grip`, model z) is a long one: its
 * viewmodel is placed by its grip, not by `viewOffset`. The grip goes to a fixed place in the lower right of the view,
 * where the hands show, and the weapon is turned from there: a blade or bat stands upright in the right hand at the
 * edge of the view (a ready guard; owner, 2026-12-03), a polearm (one reaching further than POLE_REACH ahead of the
 * hand: the Spear) low in both hands, pointing ahead, a weapon held as a gun first (the Battle Axe) in both hands with
 * its head raised above them. A blade or bat is held in the right hand alone (owner, 2026-11-30, "Melee weapons held
 * like guns": not both hands on it); a polearm and the Battle Axe two-handed, the support hand ahead of the grip. The same rule for every long melee
 * weapon, from its grip and measured length, none per weapon. Third person: shieldArm3p.ts's guards.
 *
 * The swing is a pose curve over the strike (meleeSwing): a blade winds up over the shoulder and cuts down and across
 * to the left, a polearm draws back and thrusts. The draw (the match's raise) brings it up from low on the right
 * shoulder. Nothing here flashes (Reduce flashing): the weapon only moves.
 */

/** A melee weapon's grip this far (model m) or more behind its model's middle makes it a long one (the knife's is 0.1). */
export const LONG_MELEE_GRIP = 0.2;
/** Reach (model m, from the grip to the far end) past which a long melee weapon is a polearm, held level and thrust. */
export const POLE_REACH = 1.2;
/** How far (model m) ahead of the grip the support hand goes on a polearm (and on a weapon held as a gun first). */
export const POLE_SUPPORT_AHEAD = 0.3;
/** Seconds the swing's pose curve lasts at most (a slower weapon's swing still ends here; a quicker one sooner). */
export const SWING_SECONDS = 0.5;

/** The viewmodel's place under the camera: position (m, camera space: +x right, +y up, +z ahead) and Euler turn (radians, as a TransformNode's rotation: x nose down, y to the right, z roll). */
export interface MeleePlacement {
  x: number;
  y: number;
  z: number;
  pitch: number;
  yaw: number;
  roll: number;
}

/** A pose: where the grip is in the view (camera space, m) and the weapon's turn about it. */
interface Key {
  at: number;
  hand: readonly [number, number, number];
  pitch: number;
  yaw: number;
  roll: number;
}

/** The turn (as a Key's angles) that lays the model's length (+z) along `along` and its +x toward `side` (camera space). */
function turnTo(along: readonly [number, number, number], side: readonly [number, number, number]): { pitch: number; yaw: number; roll: number } {
  const z = new Vector3(...along).normalize();
  const s = new Vector3(...side);
  const x = s.subtract(z.scale(Vector3.Dot(s, z))).normalize();
  const e = Quaternion.RotationQuaternionFromAxis(x, Vector3.Cross(z, x), z).toEulerAngles();
  return { pitch: e.x, yaw: e.y, roll: e.z };
}

/**
 * Blade, bat (one-handed). Rest (owner, 2026-12-03, "held in the right hand upright", from a reference he sent): a
 * ready guard, the hand low at the right, at the bottom edge of the view (about four fifths across; since 2026-12-04 a
 * little higher, 5 cm, so the closed fist (meleeFist) shows with its wrist), the blade
 * standing nearly upright from there toward the top of the view, the top leaning a little in toward the middle and
 * a little away, the edge forward and the flat turned a little toward you; the middle of the view stays clear. The
 * swing: wind up (back over the shoulder), cut down and across to the lower left, come back.
 */
export const BLADE_UPRIGHT: readonly [number, number, number] = [-0.2, 1, 0.1];
const BLADE_REST: Key = { at: 0, hand: [0.3, -0.26, 0.45], ...turnTo(BLADE_UPRIGHT, [Math.sin(0.55), 0, Math.cos(0.55)]) };
const BLADE_SWING: readonly Key[] = [
  BLADE_REST,
  { at: 0.2, hand: [0.3, -0.24, 0.36], ...turnTo([0.15, 0.75, -0.65], [0.3, 0, 1]) },
  { at: 0.5, hand: [-0.04, -0.27, 0.46], ...turnTo([-0.85, -0.3, 0.45], [0, -0.6, 1]) },
  { ...BLADE_REST, at: 1 },
];
/** Blade, bat, axe drawn: low on the right, laid back over the shoulder (raise 1), coming up to rest. */
const BLADE_DRAW: Key = { at: 0, hand: [0.3, -0.6, 0.36], ...turnTo([0.3, 0.5, -0.8], [0, 0, 1]) };

/**
 * Polearm. Rest (owner, 2026-12-03): a low two-handed hold, the rear (right) hand low at the lower right, the front
 * hand ahead on the shaft (the hold's `support`), the shaft running forward and a little up, the head ahead in view.
 * The swing: draw back, thrust.
 */
const POLE_REST: Key = { at: 0, hand: [0.24, -0.19, 0.31], pitch: -0.08, yaw: -0.18, roll: 0 };
const POLE_SWING: readonly Key[] = [
  POLE_REST,
  { at: 0.25, hand: [0.27, -0.21, 0.22], pitch: -0.11, yaw: -0.15, roll: 0.05 },
  { at: 0.5, hand: [0.18, -0.19, 0.56], pitch: -0.03, yaw: -0.2, roll: 0 },
  { ...POLE_REST, at: 1 },
];
const POLE_DRAW: Key = { at: 0, hand: [0.24, -0.5, 0.3], pitch: -0.6, yaw: 0.2, roll: 0.1 };

/**
 * A long melee weapon whose barrel comes first (AltFire.first: the Battle Axe is a shotgun first, an axe second; owner,
 * 2026-11-30): held two-handed at rest (owner, 2026-12-03: "reads as a stick" by its end alone), the right hand low on
 * the haft at the lower right, the left hand ahead of it, the haft raised and leaning in so the head shows above the
 * hands, right of the middle; its barrel going off levels it to the aim (meleePlacement `level`); its swing winds up
 * from the rest, cuts down and across as a blade's, and comes back.
 */
const GUN_REST: Key = { at: 0, hand: [0.26, -0.26, 0.44], ...turnTo([-0.12, 0.85, 0.5], [1, 0, 0]) };
/** Its swing, both hands on: the head drawn back up over the right shoulder, then chopped down ahead, low in the middle. */
const GUN_SWING: readonly Key[] = [
  GUN_REST,
  { at: 0.25, hand: [0.24, -0.2, 0.36], ...turnTo([0.05, 0.9, -0.3], [1, 0, 0]) },
  { at: 0.5, hand: [0.06, -0.3, 0.5], ...turnTo([-0.2, -0.15, 1], [1, 0, 0]) },
  { ...GUN_REST, at: 1 },
];

/** Long melee weapons held in both hands, the head up ahead of them (owner, 2026-12-03: by its end alone the Battle Axe read as a stick). */
const TWO_HANDED: ReadonlySet<string> = new Set(['core.battle_axe']);

/** Whether a long melee weapon is held in both hands, as a gun is: one of those, or one whose second trigger comes first (AltFire.first). */
export function gunFirst(def: WeaponDefinition): boolean {
  return TWO_HANDED.has(def.id) || !!def.alt?.first;
}

/** Whether a weapon model's edge runs along its y (wider in y than in x, measured: `size` its bounds' size). */
export function edgeAlongY(size: { x: number; y: number }): boolean {
  return size.y > size.x;
}

/** Whether `def` is a long melee weapon (held by its grip in first person, with both hands). */
export function isLongMelee(def: WeaponDefinition | undefined): boolean {
  return !!def && def.kind === 'melee' && -def.view.hold.grip[2] >= LONG_MELEE_GRIP;
}

/** Whether a long melee weapon is a polearm: `tipZ` (model m) is the model's front end, measured; unknown counts as a blade. */
export function isPolearm(def: WeaponDefinition, tipZ?: number): boolean {
  return tipZ !== undefined && tipZ - def.view.hold.grip[2] > POLE_REACH;
}

/**
 * The hold first person uses: a polearm two-handed (the shooting hand on its grip, the support hand ahead of it along
 * the shaft, held as a long gun's hands are), a long melee weapon held as a gun first two-handed the same way, a blade,
 * bat or axe in the shooting hand alone (its own one-handed hold); any other weapon its own hold.
 */
export function firstPersonHold(def: WeaponDefinition, tipZ?: number, _rearZ?: number, edgeY = false): WeaponHold {
  const hold = def.view.hold;
  if (!isLongMelee(def)) return hold;
  // (A model whose edge runs along its y is turned a quarter about its length (edgeOnY): the fist turns with it, meleeFist.)
  if (!isPolearm(def, tipZ) && !gunFirst(def)) return { style: 'melee', grip: hold.grip, ...(edgeY ? { edge: 'y' as const } : {}) };
  const g = hold.grip;
  // (A polearm's support hand leads, ahead of the grip along the shaft: the shooting hand drives the thrust from behind.
  // So does a weapon held as a gun first: the support hand on the haft ahead of the grip, as on a fore-end.)
  const support: ModelPoint = [g[0], g[1], g[2] + POLE_SUPPORT_AHEAD];
  return { style: 'long', grip: g, support };
}

/** How long (s) a long melee weapon's swing curve lasts: most of its time between strikes, at most SWING_SECONDS. */
export function swingSeconds(def: WeaponDefinition): number {
  return Math.max(0.25, Math.min(SWING_SECONDS, (def.fireIntervalTicks / TICK_RATE) * 0.85));
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function blend(a: Key, b: Key, t: number): Key {
  if (t <= 0) return a;
  if (t >= 1) return b;
  // (The turn by the shortest way between the two: the angles themselves can be far apart for turns close together.)
  const e = Quaternion.Slerp(Quaternion.RotationYawPitchRoll(a.yaw, a.pitch, a.roll), Quaternion.RotationYawPitchRoll(b.yaw, b.pitch, b.roll), t).toEulerAngles();
  return {
    at: lerp(a.at, b.at, t),
    hand: [lerp(a.hand[0], b.hand[0], t), lerp(a.hand[1], b.hand[1], t), lerp(a.hand[2], b.hand[2], t)],
    pitch: e.x,
    yaw: e.y,
    roll: e.z,
  };
}

function along(keys: readonly Key[], u: number): Key {
  const v = Math.max(0, Math.min(1, u));
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1]!;
    const b = keys[i]!;
    if (v <= b.at) return blend(a, b, smooth((v - a.at) / Math.max(1e-6, b.at - a.at)));
  }
  return keys[keys.length - 1]!;
}

/**
 * Where a long melee weapon's viewmodel goes. `swing`: how far through the swing (0..1, null: none), `raise`: the
 * draw still to go (1 just switched to, 0 up), `level`: 0..1 toward pointing along the aim (the Battle Axe's barrel
 * going off: it fires from where you look, not from the sky).
 */
export function meleePlacement(def: WeaponDefinition, o: { tipZ?: number; swing?: number | null; raise?: number; level?: number; edgeY?: boolean } = {}): MeleePlacement {
  const pole = isPolearm(def, o.tipZ);
  const gun = !pole && gunFirst(def);
  let key = o.swing === null || o.swing === undefined ? (pole ? POLE_REST : gun ? GUN_REST : BLADE_REST) : along(pole ? POLE_SWING : gun ? GUN_SWING : BLADE_SWING, o.swing);
  if (o.raise) key = blend(key, pole ? POLE_DRAW : BLADE_DRAW, smooth(Math.max(0, Math.min(1, o.raise))));
  if (o.edgeY && !pole && !gun) key = edgeOnY(key);
  if (o.level) key = blend(key, { ...key, pitch: 0, yaw: 0, roll: 0 }, Math.max(0, Math.min(1, o.level)));
  return placeByGrip(def.view.hold.grip, key);
}

/**
 * A blade's keys lay its edge along the model's x (its width across, the guard's span); a model whose edge runs along
 * its y (wider in y than in x: the Scimitar) is turned a quarter about its length, so its edge leads all the same.
 */
function edgeOnY(key: Key): Key {
  const q = Quaternion.RotationYawPitchRoll(key.yaw, key.pitch, key.roll).multiply(Quaternion.RotationAxis(Vector3.Forward(), -Math.PI / 2));
  const e = q.toEulerAngles();
  return { ...key, pitch: e.x, yaw: e.y, roll: e.z };
}

/** The viewmodel's position that puts the model point `grip` at `key.hand`, turned by the key's angles. */
function placeByGrip(grip: ModelPoint, key: Key): MeleePlacement {
  const rot = Quaternion.RotationYawPitchRoll(key.yaw, key.pitch, key.roll);
  const g = new Vector3(grip[0], grip[1], grip[2]).applyRotationQuaternion(rot);
  return { x: key.hand[0] - g.x, y: key.hand[1] - g.y, z: key.hand[2] - g.z, pitch: key.pitch, yaw: key.yaw, roll: key.roll };
}

/** A model point of the weapon, in camera space, with the viewmodel at `p` (tests: where the hands' points are). */
export function placedPoint(p: MeleePlacement, point: ModelPoint): [number, number, number] {
  const v = new Vector3(point[0], point[1], point[2]).applyRotationQuaternion(Quaternion.RotationYawPitchRoll(p.yaw, p.pitch, p.roll));
  return [p.x + v.x, p.y + v.y, p.z + v.z];
}
