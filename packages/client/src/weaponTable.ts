/**
 * The weapon table (shared content/weapons.generated.ts) and what reads it: weapon definitions, model fallbacks, a
 * character's thematic kit, a weapon set's grenades. The menu draws none of it until the hero holds a gun, Character
 * Select shows a loadout or the profile lists weapons, so it is a chunk of its own, loaded through loadWeaponTable()
 * (weaponTableLoader.ts); a match, the Armory and MapMaker import the same modules. See docs/LOADING.md,
 * "The weapon table".
 */
export { CORE_WEAPONS, MODEL_FALLBACKS, getWeapon, setThrowables } from '@tiletrigger/shared';
export { withThematic } from '@tiletrigger/shared/characterLoadouts';
