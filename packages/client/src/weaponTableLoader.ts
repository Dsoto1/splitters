/**
 * Loads weaponTable.ts (the weapon table and what reads it) once; a failed load is tried again next time. The menu's
 * first download leaves it out (tools/ci/bundle-budget.mjs, docs/LOADING.md, "The weapon table"): the menu's hero
 * starts it as the menu comes up, and the match code waits for it, so the screens that show weapons (Character Select,
 * Profile) rarely wait at all.
 */
export type WeaponTable = typeof import('./weaponTable.ts');

let loading: Promise<WeaponTable> | undefined;
let loaded: WeaponTable | undefined;

export function loadWeaponTable(): Promise<WeaponTable> {
  return (loading ??= import('./weaponTable.ts').then(
    (m) => (loaded = m),
    (e: unknown) => {
      loading = undefined;
      throw e;
    },
  ));
}

/** The weapon table if it has loaded already (draw in the same frame), else undefined. */
export const weaponTableNow = (): WeaponTable | undefined => loaded;
