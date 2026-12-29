// The weapon table and what reads it. The menu doesn't load this module: the table (content/weapons.generated.ts,
// ~55 kB of the menu's first JS) comes with a match, the Armory, MapMaker or the menu's hero, through the client's
// loadWeaponTable() (docs/LOADING.md, "The weapon table"). Menu code reaches a weapon only through that loader: a static
// import of anything here (getWeapon, isWeaponHidden, weaponCode, …) from a module the menu loads brings the table back.
// weapons.ts re-exports all of it for the sim, the server and the tests.
import { CORE_WEAPONS, WEAPON_CODES } from '../content/weapons.generated.ts';
import { THROWABLES, THROWABLE_DEFS } from '../content/equipment.generated.ts';
import { ZONE_ACTIVE_SOUNDS, activeSoundOf, activeSoundUse, type ThrowableKind, type WeaponDefinition, type ZoneKind } from './weapons.ts';
import { setUnlockWeapons } from '../net/unlocks.ts';

/**
 * Every weapon, in network-code order. The data is content/weapons/*.json (families.json holds the defaults and the
 * gunplay families), built by tools/content/weapons.mjs; how to add one: docs/CONTENT_PIPELINE.md.
 */
export { CORE_WEAPONS };

// The weapons' rungs of the unlock ladder (net/unlocks.ts) come with the table.
setUnlockWeapons(Object.values(CORE_WEAPONS));

/**
 * A zone's maker as one number for snapshots (ZoneSnapshot's 7th field): a weapon's code (1 up), a throwable's
 * -(code + 1), 0 for anything else (a map's own fire). zoneMaker reads it back.
 */
export function zoneMakerCode(weapon: string): number {
  const w = WEAPON_CODES[weapon];
  if (w) return w;
  const k = weapon.replace(/^core\./, '') as ThrowableKind;
  const i = (THROWABLES as readonly string[]).indexOf(k);
  return i >= 0 && weapon === `core.${k}` ? -(i + 1) : 0;
}
/** The active sound of a zone of `kind` made by `code` (zoneMakerCode): the maker's pick for the kind it leaves, else the kind's. */
export function zoneActiveSound(kind: ZoneKind, code: number | undefined): string | null {
  const fallback = ZONE_ACTIVE_SOUNDS[kind];
  if (!code) return fallback;
  if (code > 0) {
    const w = weaponByCode(code);
    if (!w) return fallback;
    const use = activeSoundUse(w.projectile, w.alt?.projectile);
    return use && use !== 'lying' && use.zone === kind ? activeSoundOf(w.view.activeSound, use) : fallback;
  }
  const t = THROWABLE_DEFS[THROWABLES[-code - 1] as ThrowableKind];
  if (!t) return fallback;
  const use = activeSoundUse(t.projectile);
  return use && use !== 'lying' && use.zone === kind ? activeSoundOf(t.activeSound, use) : fallback;
}

export function getWeapon(id: string): WeaponDefinition {
  const w = CORE_WEAPONS[id];
  if (!w) throw new Error(`unknown weapon ${id}`);
  return w;
}

/**
 * Whether the owner hid a weapon (`hidden` in its content file, the Weapon Manager): random pickups, weapon sets,
 * class loadouts, Roulette's signatures and MapMaker's palette leave it out; placed on a map it still spawns.
 */
export const isWeaponHidden = (id: string): boolean => CORE_WEAPONS[id]?.hidden === true;

/** Weapons ordered by slot (then definition order), for switching and HUD. */
export const WEAPONS_BY_SLOT: readonly WeaponDefinition[] = Object.values(CORE_WEAPONS)
  .map((w, i) => [w, i] as const)
  .filter(([w]) => w.slot > 0)
  .sort((a, b) => a[0].slot - b[0].slot || a[1] - b[1])
  .map(([w]) => w);

/**
 * Every weapon has a small number code (from 1, its file's `code`) used on
 * the wire and as the inventory key: several weapons share a slot (the number
 * key cycles through them), so the slot can't identify a weapon. Codes never
 * change and are never reused (content/codes.lock.json).
 */
let byCode: Map<number, WeaponDefinition> | undefined; // built on first use (as in serverRules.ts): the menu sends no weapons
export const weaponCode = (def: Pick<WeaponDefinition, 'id'>): number => WEAPON_CODES[def.id] ?? 0;
export const weaponByCode = (code: number): WeaponDefinition | undefined => (byCode ??= new Map(Object.values(CORE_WEAPONS).map((w) => [WEAPON_CODES[w.id]!, w]))).get(code);

/** Models a weapon or projectile falls back to when its own fails to load (see WeaponPresentation.fallback). */
export const MODEL_FALLBACKS: Readonly<Record<string, string>> = {
  // Its own stand-in if it names one, else the shape made from its grip and muzzle (the client's content/standInShapes.ts).
  ...Object.fromEntries(Object.values(CORE_WEAPONS).flatMap((w) => (w.view.fallback || w.view.model.startsWith('guns/') ? [[w.view.model, w.view.fallback ?? `procedural/shape/${w.id}`]] : []))),
  // A held copy that fails falls back to everyone's copy of the same model (and that to the weapon's fallback).
  ...Object.fromEntries(Object.values(CORE_WEAPONS).flatMap((w) => (w.view.held ? [[w.view.held.medium, w.view.model], [w.view.held.high, w.view.model]] : []))),
  ...Object.fromEntries(Object.values(THROWABLE_DEFS).flatMap((t) => (t.view?.fallback ? [[t.view.model, t.view.fallback]] : []))),
  'guns/frag.glb': 'procedural/frag',
};
