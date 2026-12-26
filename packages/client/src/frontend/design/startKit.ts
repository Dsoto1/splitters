import { DEFAULT_RULES, THROWABLE_DEFS, getWeaponSet, matchWeaponSet, type MapDocument, type MatchSetup } from '@tiletrigger/shared';
import { thematicLoadout } from '@tiletrigger/shared/characterLoadouts';
import { weaponTableNow } from '../../weaponTableLoader.ts';

/** The match as it is set up now: what one would start it with, and whether its rules know stats and body sizes. */
export interface MatchNow {
  setup: Pick<MatchSetup, 'mode' | 'weaponSet' | 'stats' | 'sizes'>;
  map: MapDocument | null;
}

export interface StartWeapon {
  id: string;
  name: string;
  /** Their own, in the place of one of the set's. */
  own: boolean;
}

/** What a character starts the match with: the weapon set the setup or its map asks for (Standard: the mode's own), their own weapons in the place of the set's. */
export function kitOf(look: string, { setup, map }: MatchNow): { set: string | null; weapons: StartWeapon[]; randomGun: boolean; grenades: string[] } {
  const { getWeapon, setThrowables, withThematic } = weaponTableNow()!;
  const set = getWeaponSet(matchWeaponSet({ weaponSet: setup.weaponSet }, map));
  const own = thematicLoadout(look);
  return {
    set: set.id === 'standard' ? null : set.name,
    // (The last one is in their hands as they spawn.)
    weapons: withThematic(set.spawn ?? DEFAULT_RULES[setup.mode]?.startingWeapons ?? DEFAULT_RULES['core.deathmatch'].startingWeapons, look).map((id) => ({ id, name: getWeapon(id).displayName, own: !!own?.includes(id) })),
    randomGun: !!set.randomGun,
    grenades: (setThrowables(set) ?? ['frag' as const]).map((k) => THROWABLE_DEFS[k].displayName),
  };
}

/** The one weapon both tabs name of them: their own, else the set's (Characters' card shows it, in the Armory it wears the tick). */
export function startWeapon(look: string, match: MatchNow): StartWeapon | undefined {
  const { weapons } = kitOf(look, match);
  return weapons.filter((w) => w.own).at(-1) ?? weapons.at(-1);
}

/** Whose own weapon this is, among these characters. */
export const ownersOf = <T extends { id: string }>(weapon: string, crew: readonly T[]): T[] => crew.filter((c) => thematicLoadout(c.id)?.at(-1) === weapon);
