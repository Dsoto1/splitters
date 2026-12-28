/**
 * The weapon sets as the menu reads them (docs/WEAPON_SETS_PLAN.md): their definitions, names and which one a map or
 * match plays. What a set holds (pools, loadouts, random guns) is in weaponSets.ts, which reads the weapon table and
 * loads with a match (docs/LOADING.md, "The weapon table"); it re-exports all of this.
 */
import type { MapDocument } from '../map/schema.ts';
import { WEAPON_SET_DEFS, WEAPON_SET_IDS } from '../content/weaponSets.generated.ts';
import { restrictedWeapons, type MatchRules } from './rules.ts';
import type { ThrowableKind } from './weapons.ts';

export { WEAPON_SET_DEFS, WEAPON_SET_IDS };
export type WeaponSetId = (typeof WEAPON_SET_IDS)[number];

/** A weapon set as content/weapon-sets.json gives it (built by tools/content/weapon-sets.mjs). */
export interface WeaponSetDef {
  id: string;
  /** The menus' label, and a line for their tooltip. */
  name: string;
  blurb: string;
  /** Weapons everyone spawns with, the last one held (absent: the mode's own, MatchRules.startingWeapons). */
  spawn?: readonly string[];
  /** Plus one of the set's main guns (slots 3-9) each life, dealt from a shuffled deck (randomGunFor), and held. */
  randomGun?: boolean;
  /** What sniper-role bots spawn with in place of the spawn's main gun: a scoped gun of the set. */
  sniper?: string;
  /** The set's weapons ("all": every weapon a pickup can hold); absent: pickups as placed, anything drops. */
  weapons?: readonly string[] | 'all';
  /** The set's grenades ("all": every one); absent: as placed, and frags at spawn. */
  throwables?: readonly ThrowableKind[] | 'all';
  /**
   * One of `throwables` dealt once in every `every` deals (a life's grenade, a grenade pickup); the others share the rest evenly (dealRare).
   * `fuseSeconds`: how long one lies in this set, in place of its own fuse; one that lifts (the Gravity Inverter) then takes
   * a last look at all it would lift, and goes off if an enemy is there (Match.stepProjectiles).
   */
  rare?: { kind: ThrowableKind; every: number; fuseSeconds?: number };
}

/** The set a map or match plays when none is named. */
export const STANDARD_SET: WeaponSetId = 'standard';

export const isWeaponSetId = (v: unknown): v is WeaponSetId => typeof v === 'string' && (WEAPON_SET_IDS as readonly string[]).includes(v);

/** A set by id; Standard for none or an id no set has (a map or setup from a build with another set). */
export function getWeaponSet(id: string | null | undefined): WeaponSetDef {
  return isWeaponSetId(id) ? WEAPON_SET_DEFS[id] : WEAPON_SET_DEFS[STANDARD_SET];
}

/** Every set, in menu order. */
export const weaponSetList = (): readonly WeaponSetDef[] => WEAPON_SET_IDS.map((id) => WEAPON_SET_DEFS[id]);

/** A map's own default set (MapDocument.weaponSet; Standard when it names none, or one this build doesn't have). */
export function mapWeaponSet(map: Pick<MapDocument, 'weaponSet'> | null | undefined): WeaponSetId {
  const id = map?.weaponSet;
  return isWeaponSetId(id) ? id : STANDARD_SET;
}

/** The set a match plays: the host's choice (MatchRules.weaponSet), else the map's default, else Standard. */
export function matchWeaponSet(rules: Pick<MatchRules, 'weaponSet'>, map: Pick<MapDocument, 'weaponSet'> | null | undefined): WeaponSetId {
  return isWeaponSetId(rules.weaponSet) ? rules.weaponSet : mapWeaponSet(map);
}

/** The set in play, or null where the weapons are fixed (Disc Arena, spears or discs only: no set applies). */
export function weaponSetInPlay(rules: MatchRules, map: Pick<MapDocument, 'weaponSet'> | null | undefined): WeaponSetDef | null {
  return restrictedWeapons(rules) ? null : WEAPON_SET_DEFS[matchWeaponSet(rules, map)];
}

