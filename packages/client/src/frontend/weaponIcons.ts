import { THROWABLES, throwableModel, type ThrowableKind } from '@tiletrigger/shared';
import { loadWeaponTable, weaponTableNow } from '../weaponTableLoader.ts';
import type { ModelThumbnails } from './modelThumbs.ts';
import { SHIPPED_WEAPON_ICONS } from './weaponIconIndex.ts';

/**
 * Weapon icons for the HUD kill feed and the character loadout: side-on
 * pictures of the weapons' own models. They ship with the site
 * (public/weapon-icons/, tools/content/capture-weapon-icons.mjs), so a kill
 * feed line in a big fight never builds a 3D model and compiles its shaders
 * mid-match; a model missing from that set is rendered live (one renderer
 * for the whole app).
 */
let source: ModelThumbnails | null = null;

export function setWeaponIconSource(thumbs: ModelThumbnails): void {
  source = thumbs;
  // For the capture tool: every weapon model, and a live render of one.
  (globalThis as unknown as { __weaponIcons: unknown }).__weaponIcons = {
    // The throwables' models too (the Weapon Manager's pictures of them; sound pass 2).
    models: async () => [...new Set([...Object.values((await loadWeaponTable()).CORE_WEAPONS).map((w) => w.view.model), ...THROWABLES.map((k) => throwableModel(k)).filter((m): m is string => !!m)])],
    render: (model: string) => thumbs.get(model, 'side'),
    // The Armory's large ones (weaponPictures.ts): the models it lists, each drawn at three times the picture's size, for the tool to make it smaller cleanly.
    listed: async () => [...new Set((await import('./armoryData.ts')).armorySections().flatMap((s) => s.weapons.map((d) => d.view.model)))],
    large: (model: string) => thumbs.get(model, 'large', 3 * 384),
  };
}

/**
 * An <img> for a weapon (empty until its icon has loaded), or null for non-weapons (hazards, grenades). The weapon
 * table loads apart from the menu (weaponTableLoader.ts; a match and the menu's screens with weapons have it): asked
 * before it is in, the picture comes once it is.
 */
export function weaponIcon(weaponId: string, className = 'wicon'): HTMLImageElement | null {
  const table = weaponTableNow();
  if (!table) {
    const img = blankIcon(className);
    void loadWeaponTable().then(({ CORE_WEAPONS }) => {
      const model = CORE_WEAPONS[weaponId]?.view.model;
      if (!model || !modelIcon(model, className, img)) img.remove();
    }, () => img.remove());
    return img;
  }
  const model = table.CORE_WEAPONS[weaponId]?.view.model;
  return model ? modelIcon(model, className) : null;
}

/** The address of a weapon's side-on picture, its muzzle to the left (weaponModels.ts shows the model the same way round). */
export async function weaponPicture(weaponId: string): Promise<string> {
  const model = (await loadWeaponTable()).CORE_WEAPONS[weaponId]!.view.model;
  const shipped = SHIPPED_WEAPON_ICONS[model];
  if (shipped) return `${import.meta.env.BASE_URL}weapon-icons/${shipped}`;
  if (!source) throw new Error(`no picture of ${model}`);
  return source.get(model, 'side');
}

/** An <img> of a throwable's model (the Weapon Manager's pictures), or null when it is drawn in code. */
export function throwableIcon(kind: ThrowableKind, className = 'wicon'): HTMLImageElement | null {
  const model = throwableModel(kind);
  return model ? modelIcon(model, className) : null;
}

const blankIcon = (className: string): HTMLImageElement => {
  const img = document.createElement('img');
  img.className = className;
  img.alt = '';
  return img;
};

/** A model's side-on picture (in `img`, else a new one): the shipped one, else rendered live (null when neither can be had). */
function modelIcon(model: string, className: string, img?: HTMLImageElement): HTMLImageElement | null {
  const shipped = SHIPPED_WEAPON_ICONS[model];
  if (!shipped && !source) return null;
  img ??= blankIcon(className);
  if (shipped) img.src = `${import.meta.env.BASE_URL}weapon-icons/${shipped}`;
  else void source!.get(model, 'side').then((src) => (img.src = src), () => undefined);
  return img;
}
