import type { WeaponDefinition } from './weapons.ts';

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"; owner, 2026-11-29): a shield (`offhand`) is worn on the left arm,
 * out to the side. In hand by itself, the right hand is free; with a one-handed blade in hand (`withShield`: the
 * Gladius, the Spear …), a shield you carry is on the left arm at the same time and guards as if it were in hand.
 */

/**
 * How a shield on the left arm is turned in first person (rad, worked out as a right-hand item under the view's
 * mirror: client game/pairView.ts shieldPlace): about its upright so its rim and a strip of its inside show at the
 * edge of the view, tipped back a little and rolled outward.
 */
export const SHIELD_ARM_TURN = { yaw: -0.45, pitch: -0.08, roll: 0.12 } as const;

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
