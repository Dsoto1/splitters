import type { HitShapes, ShieldShape } from './hitbox.ts';
import type { WeaponDefinition } from './weapons.ts';

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"; owner, 2026-11-29): a shield (`offhand`) is worn on the left arm,
 * out to the side. In hand by itself, the right hand is free; with a one-handed blade in hand (`withShield`: the
 * Gladius, the Spear …), a shield you carry is on the left arm at the same time and guards as if it were in hand.
 */

/**
 * How a shield on the left arm is turned in first person (rad, worked out as a right-hand item under the view's
 * mirror: client game/pairView.ts shieldPlace). The shield models face -z as drawn there, so a half turn
 * (`SHIELD_FACE_YAW`) puts the face to the front, its inside and grip toward you (owner, 2026-11-30: it read turned the
 * wrong way); then 0.45 rad about its upright, so its inner rim is edge-on toward the middle of the view and a strip of
 * its inside shows at the edge, tipped back a little and rolled outward.
 */
export const SHIELD_FACE_YAW = Math.PI;
export const SHIELD_ARM_TURN = { yaw: SHIELD_FACE_YAW - 0.45, pitch: 0.08, roll: -0.12 } as const;

/** The shield on the left arm while `current` is in hand, of the weapons `carried` (in their order), or null. */
export function offhandShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  if (!current) return null;
  if (current.offhand) return current;
  if (!current.withShield) return null;
  for (const d of carried) if (d.offhand && d.guard) return d;
  return null;
}

/** A shield worn beside a blade (not the weapon in hand): the snapshot's `oh`, drawn on the left arm. */
export function sideShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  const s = offhandShield(current, carried);
  return s && s !== current ? s : null;
}

/** What guards a hit from in front: the weapon in hand's own `guard`, else the shield on the left arm's. */
export function shieldGuard(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition['guard'] {
  return current?.guard ?? offhandShield(current, carried)?.guard;
}

/**
 * Raising the shield (docs/GUNPLAY_SPEC.md, "Shields that block"): the second trigger, held, with a shield in hand by
 * itself or beside a one-handed blade that has no second trigger of its own (the Spear keeps its throw). Raised, it
 * covers the middle of the body and the head; you run at this share of your speed and can't sprint. You can still swing.
 */
export const SHIELD_RAISE_MOVE = 0.8;

/** The shield the second trigger raises while `current` is in hand (sim/offhand.ts offhandShield), or null. */
export function raisableShield(current: WeaponDefinition | undefined, carried: Iterable<WeaponDefinition>): WeaponDefinition | null {
  if (!current || (current.withShield && current.alt)) return null;
  return offhandShield(current, carried);
}

/**
 * Where a worn shield is as a hit shape, from the head's centre in the stance (unscaled body frame: +x right, +y up,
 * +z forward), and how far its face is turned outward (rad). Carried: on the left forearm, out to the side and in
 * front of the left half of the body; raised: in front of the chest and face. Matches what is drawn in third person
 * (client characterAnimator SHIELD_HOLD_3P) closely enough to read: the shield you see is what stops the round.
 */
export const SHIELD_PLACE = {
  rest: { x: -0.34, y: -0.46, z: 0.46, turn: 0.35 },
  raised: { x: -0.1, y: -0.3, z: 0.5, turn: 0.05 },
} as const;

const shapeCache = new WeakMap<HitShapes, Map<string, ShieldShape>>();

/** A worn shield's hit shape for a body's shapes in its stance (`raised`: held up in front), cached per shield and place. */
export function shieldShape(def: WeaponDefinition, raised: boolean, shapes: HitShapes): ShieldShape | null {
  const g = def.guard;
  if (!g) return null;
  let byKey = shapeCache.get(shapes);
  if (!byKey) shapeCache.set(shapes, (byKey = new Map()));
  const key = `${def.id}${raised ? '+' : ''}`;
  let shape = byKey.get(key);
  if (!shape) {
    const head = shapes.head ?? { x: 0, y: shapes.torso ? Math.max(shapes.torso.a[0], shapes.torso.b[0]) + 0.15 : 1.6, z: 0 };
    const p = raised ? SHIELD_PLACE.raised : SHIELD_PLACE.rest;
    const hw = g.size[0] / 2;
    const hh = g.size[1] / 2;
    // (Prone, the head is near the ground: the shield stands on it in front of the head rather than below it.)
    shape = { x: head.x + p.x, y: Math.max(head.y + p.y, hh * 0.75), z: head.z + p.z, hw, hh, turn: p.turn, face: Math.cos(((g.arc / 2) * Math.PI) / 180) };
    byKey.set(key, shape);
  }
  return shape;
}
