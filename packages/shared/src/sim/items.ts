/**
 * Pickup items (v1 spec §5.4): data only. Map pickup entities reference these
 * by content ID; respawn times can be overridden per placed pickup. The table
 * and the pickup rules are data: content/pickups.json, through
 * tools/content/pickups.mjs (docs/CONTENT_PIPELINE.md, "How to add a pickup");
 * what each effect does stays in code (match.ts applyItem).
 */
import { CORE_ITEMS, PICKUP_RULES } from '../content/pickups.generated.ts';
import type { AmmoType, ThrowableKind } from './weapons.ts';
import type { DiscPower } from './discs.ts';
import type { POWERUP_KINDS } from './powerupRules.ts';

export { CORE_ITEMS };

/** The powerups a pickup can give: POWERUP_KINDS, in powerupRules.ts (the menu's match setup reads it without the pickup table). */
export type PowerupKind = (typeof POWERUP_KINDS)[number];

export type ItemEffect =
  | { kind: 'health'; amount: number }
  | { kind: 'armor'; amount: number }
  /** Ammo for every owned weapon (`ammo` absent) or for weapons of one ammo type. */
  | { kind: 'ammo'; ammo?: AmmoType }
  | { kind: 'throwable'; throwable: ThrowableKind; count: number }
  | { kind: 'weapon'; weapon: string }
  | { kind: 'powerup'; powerup: PowerupKind; seconds: number }
  /** A jetpack: hold jump in the air to fly; fuel recharges while you don't. Lost when you die. */
  | { kind: 'jetpack' }
  /** A glider pack: your canopy opens as a fast glider instead of a parachute (see parachute.ts). Lost when you die. */
  | { kind: 'glider' }
  /** A UAV sweep: every enemy shows on your team's minimaps (yours alone in free-for-all) for a while. */
  | { kind: 'uav'; seconds: number }
  /** A power disc (Disc Arena): the next few throws are fast, triple, splitting or freezing discs. */
  | { kind: 'disc'; power: DiscPower };

export interface ItemDefinition {
  id: string;
  displayName: string;
  effect: ItemEffect;
  respawnSeconds: number;
  /** AI value 0..1 before situational scaling. */
  botValue: number;
  /**
   * False: a weapon pickup that lies only where a map maker placed it. Random pickups, the host's mix-up and weapon
   * sets never roll it (sim/pickupRoll.ts, sim/weaponSets.ts): the Pistol, which everyone starts with.
   */
  rolls?: false;
}

const byId = new Map(CORE_ITEMS.map((i) => [i.id, i]));
export const getItem = (id: string): ItemDefinition | undefined => byId.get(id);

/**
 * Pickup items taken out of the game, by id, with the name they had: the Flamethrower (owner, 2026-12-09: removed, not
 * replaced). The same idea as retired vehicles (map/mountAliases.ts), but with nothing in its place: a map that still
 * places one is valid as written (its release hash is the file's), the pickup gives nothing in play (the match skips
 * an item it doesn't have), and MapMaker's checks say so (`pickup.retired`, a warning) with "Remove them".
 */
export const RETIRED_ITEMS: Readonly<Record<string, string>> = { 'core.weapon_flamethrower': 'Flamethrower' };
export const isRetiredItem = (id: string): boolean => Object.hasOwn(RETIRED_ITEMS, id) && !byId.has(id);

export const MAX_ARMOR: number = PICKUP_RULES.armor.max;
/** Share of incoming damage absorbed by armor while any remains. */
export const ARMOR_ABSORB: number = PICKUP_RULES.armor.absorb;
export const SPEED_BOOST: number = PICKUP_RULES.powerup.speedBoost;
export const DAMAGE_BOOST: number = PICKUP_RULES.powerup.damageBoost;
export const PICKUP_RADIUS: number = PICKUP_RULES.pickup.radius;

/**
 * Kill-streak rewards (kills without dying), for your whole side: a UAV
 * sweep, a supply pulse (heals and restocks you and teammates within 15 m),
 * a Counter-UAV that jams enemy minimaps, and an airstrike flare.
 */
export const STREAK_REWARDS = [
  { kills: 3, id: 'uav', name: 'UAV' },
  { kills: 5, id: 'supply', name: 'Supply Pulse' },
  { kills: 7, id: 'counter_uav', name: 'Counter-UAV' },
  { kills: 9, id: 'airstrike', name: 'Airstrike' },
] as const;
