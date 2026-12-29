import type { WeaponDefinition } from '@tiletrigger/shared';

/**
 * The line under the rounds: the key of the held weapon's second trigger and what it does ("MMB Underbarrel grenade · 2").
 * A melee weapon's is the aim button, any other's its own (input.ts `altTrigger`). One that comes first (the Battle Axe's
 * blunderbuss is on the trigger): the aim button does the weapon's own swing, named so. `keyOf` gives '' where the player
 * has no button for it: what it does stands alone. `left`: its own rounds.
 */
export function altHint(def: Pick<WeaponDefinition, 'kind' | 'magazine' | 'alt'>, left: number, keyOf: (action: string) => string): string {
  const { alt } = def;
  if (!alt) return '';
  const key = keyOf(def.kind === 'melee' ? 'aim' : 'altFire').replace(/^(L|R|M)\w+ mouse$/, '$1MB').replace('—', '');
  // (A barrel loaded from a reserve shows its loads as the count itself: hud.ts setWeapons.)
  const rounds = alt.ammo === 'own' && !alt.first && !(def.magazine === 0 && alt.reload) ? ` · ${left}` : '';
  return `${key} ${alt.first ?? alt.label}${rounds}`.trim();
}

/** What a second trigger does in one word, for touch's Alt button ("Underbarrel grenade" → "Grenade"). */
export function altWord(label: string): string {
  const words = label.trim().split(/\s+/);
  const word = /^both$/i.test(words[0]!) ? words[0]! : words[words.length - 1]!;
  return word.charAt(0).toUpperCase() + word.slice(1);
}
