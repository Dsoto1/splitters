import {
  POWERUP_BOTTOMLESS_BIT,
  POWERUP_DAMAGE_BIT,
  POWERUP_MOON_BIT,
  POWERUP_OVERDRIVE_BIT,
  POWERUP_RAPID_BIT,
  POWERUP_REGEN_BIT,
  POWERUP_SPEED_BIT,
  POWERUP_VAMPIRE_BIT,
} from '@tiletrigger/shared';

/**
 * The aura round a character while a powerup is on (Binbun's Stylized Status FX; content/vfx.json map.lasting
 * `aura.<kind>`), one for each of the eight: Overdrive a golden glow, Damage a dark shell, Speed water, Vampire a red
 * magic swirl, Rapid an orange divine glow, Regen rising green crosses, Moon a pale blue swirl, Bottomless a green
 * shell. Holding several, the strongest shows, in this order. Drawing only.
 */
export const POWERUP_AURAS: readonly (readonly [bit: number, kind: string])[] = [
  [POWERUP_OVERDRIVE_BIT, 'overdrive'],
  [POWERUP_DAMAGE_BIT, 'damage'],
  [POWERUP_SPEED_BIT, 'speed'],
  [POWERUP_VAMPIRE_BIT, 'vampire'],
  [POWERUP_RAPID_BIT, 'rapid'],
  [POWERUP_REGEN_BIT, 'regen'],
  [POWERUP_MOON_BIT, 'moon'],
  [POWERUP_BOTTOMLESS_BIT, 'bottomless'],
];

/** The lasting effect for a character's powerup bits (`aura.<kind>`), or null. */
export function powerupAuraKey(bits: number): string | null {
  for (const [bit, kind] of POWERUP_AURAS) if (bits & bit) return `aura.${kind}`;
  return null;
}

/** How strong the aura is; with Reduce flashing on, dimmer and at `calmSlow` of the pack's speed. */
export const POWERUP_AURA = { level: 0.75, calmLevel: 0.6, calmSlow: 0.5 } as const;
