/**
 * Weapon drops (MatchRules.dropWeapons, default on): when a player or bot
 * dies, their primary with ammo left lies at the body as a pickup carrying
 * exactly that ammo; the rest of what they carried is recycled. The match
 * (sim/match.ts) owns the lying drops; this module decides what drops and
 * what a pickup of one takes. A drop lies on the first walkable floor under
 * where its owner died (just beside a vehicle's hull, not under it), never on
 * a vehicle or a turret (owner, 2026-11-27:
 * riders' guns hung in the air at the Hauler's seats); over nothing, on the
 * nearest floor within DROP_SHORE, else none; in water, none (match.ts dropSpot).
 * Clients draw its fall (`dw`'s seventh field, for DROP_FALL_TICKS).
 */
import { getItem, type ItemDefinition } from './items.ts';
import { thrownSpec, type WeaponDefinition } from './weapons.ts';

/** A dropped weapon lies this long (s), then goes. */
export const DROP_LIE_SECONDS = 30;
/** Most drops lying at once; a new one past this takes the oldest one's place. */
export const MAX_DROPS = 24;
/** A drop lies where the ground is found within this far below the body (m); over the void there is none. */
export const DROP_REACH = 40;
/** Over nothing (off a ledge), a drop lies on the nearest floor within this far (m) instead, in sight of the spot. */
export const DROP_SHORE = 6;
/** A drop that would lie under a vehicle lies this far (m) beside its hull instead (a rider's, on the seat's side). */
export const DROP_BESIDE = 0.45;
/** ...and no more than this far (m) above or below it. */
export const DROP_CLIMB = 2.5;
/** Clients are told for this long (ticks) the height a new or fallen drop came down from (they show the fall). */
export const DROP_FALL_TICKS = 30;
/** Drops are checked this often (ticks) for what they lie on still being there. */
export const DROP_SETTLE_TICKS = 30;

/** What a weapon in hand holds (sim/match.ts WeaponState). */
export interface DropAmmo {
  def: WeaponDefinition;
  mag: number;
  reserve: number;
  alt: number;
}

/** A weapon lying where someone fell. */
export interface WeaponDrop extends DropAmmo {
  id: number;
  item: ItemDefinition;
  pos: { x: number; y: number; z: number };
  yaw: number;
  /** Tick it goes. */
  until: number;
  /** The height it last fell from (its owner's feet at death, or where it lay), and the tick it landed. */
  fromY?: number;
  fellAt?: number;
}

/**
 * Whether a weapon just picked up (a map pickup or a drop) is taken into the hands (owner, 2026-12-14: "when picking up
 * new weapons it shouldn't just change to it. only if i dont have a weapon"): never while a gun is held (it goes into
 * the inventory); with only a melee weapon or a tool in hand, or nothing, a gun comes up, and another melee weapon only
 * from a higher slot (as before).
 */
export function pickupTakesHand(held: Pick<WeaponDefinition, 'kind' | 'slot'> | undefined, picked: Pick<WeaponDefinition, 'kind' | 'slot'>): boolean {
  if (held && held.kind !== 'melee') return false;
  return !held || picked.kind !== 'melee' || picked.slot > held.slot;
}

/** The pickup item a weapon lies as (`core.weapon_<name>`), when it has one. */
export function dropItem(def: WeaponDefinition): ItemDefinition | undefined {
  const item = getItem(`core.weapon_${def.id.replace(/^core\./, '')}`);
  return item?.effect.kind === 'weapon' && item.effect.weapon === def.id ? item : undefined;
}

/** Whether a weapon has anything to fire: ammo in it or in reserve; heat weapons never run dry; plain melee holds none. */
export function hasAmmo(w: DropAmmo): boolean {
  if (w.def.magazine > 0 || w.def.reserveMax > 0) return w.mag + w.reserve > 0;
  return !!w.def.heat;
}

/**
 * Whether a weapon can drop at all: a pickup weapon (it has a category and an item, so not a tool, a mode-only
 * weapon or a mounted gun), not a thrown one fetched back (spears, discs), not one everyone starts with, one the
 * match's weapon set allows (`allowed`; sim/weaponSets.ts: only the set's weapons drop), and with ammo left.
 */
export function droppable(w: DropAmmo, defaults: ReadonlySet<string>, allowed?: (def: WeaponDefinition) => boolean): boolean {
  const def = w.def;
  return !!def.category && !thrownSpec(def)?.retrievable && !defaults.has(def.id) && (!allowed || allowed(def)) && !!dropItem(def) && hasAmmo(w);
}

/**
 * What a fallen player drops: the weapon in hand when it can drop, else their best (most desirable) one that
 * can; null when nothing can. `defaults`: the starting loadout (rules or weapon set, and class), which never drops;
 * `allowed`: what the weapon set lets drop (absent: anything).
 */
export function chooseDrop<W extends DropAmmo>(weapons: Iterable<W>, held: W | undefined, defaults: ReadonlySet<string>, allowed?: (def: WeaponDefinition) => boolean): W | null {
  if (held && droppable(held, defaults, allowed)) return held;
  let best: W | null = null;
  for (const w of weapons) if (droppable(w, defaults, allowed) && (!best || w.def.botDesirability > best.def.botDesirability)) best = w;
  return best;
}

/**
 * Someone who already has the dropped weapon takes its ammo, as far as their reserve (and second trigger)
 * has room: the drop keeps the rest. Returns whether anything was taken.
 */
export function takeDropAmmo(owned: DropAmmo, drop: DropAmmo): boolean {
  const def = owned.def;
  let taken = false;
  const room = Math.max(0, def.reserveMax - owned.reserve);
  const rounds = Math.min(room, drop.mag + drop.reserve);
  if (rounds > 0) {
    owned.reserve += rounds;
    // From the drop's reserve first, then its magazine.
    const fromReserve = Math.min(drop.reserve, rounds);
    drop.reserve -= fromReserve;
    drop.mag -= rounds - fromReserve;
    taken = true;
  }
  const altMax = def.alt?.ammo === 'own' ? (def.alt.max ?? 0) : 0;
  const altRounds = Math.min(Math.max(0, altMax - owned.alt), drop.alt);
  if (altRounds > 0) {
    owned.alt += altRounds;
    drop.alt -= altRounds;
    taken = true;
  }
  return taken;
}

/** Whether a drop has nothing left worth lying there for (its ammo all taken). */
export const dropSpent = (d: DropAmmo): boolean => d.mag + d.reserve + d.alt <= 0 && (d.def.magazine > 0 || d.def.reserveMax > 0);
