import type { WeaponDefinition } from '@tiletrigger/shared';

/**
 * The plant hint (owner, 2026-12-06: nothing on screen said how to plant the Riot Shield): while a shield that plants
 * (a weapon's `deploy`, docs/GUNPLAY_SPEC.md "A planted shield") is in hand, the ammo panel names the key that plants
 * it: Reload, from your own binding or a controller's button (keyBindings.ts hintKey). The match plants only with
 * another weapon to hold (sim/match.ts plantShield), so with the shield alone the hint is dimmed and says why.
 */
export interface PlantHint {
  /** It would plant now (another weapon to hold). */
  ready: boolean;
}

/** The hint for what is in hand, or null (no shield that plants, dead or seated). `carried`: how many weapons you have. */
export function plantHintFor(held: WeaponDefinition | null | undefined, o: { alive: boolean; seated: boolean; carried: number }): PlantHint | null {
  if (!held?.deploy || !o.alive || o.seated) return null;
  return { ready: o.carried > 1 };
}

/** What the hint reads (its key shown after it) and its tooltip. */
export function plantHintText(h: PlantHint): { text: string; title: string } {
  return h.ready
    ? { text: 'Plant as cover', title: 'Sets the shield down in front of you as cover; Use beside it takes it back.' }
    : { text: 'Plant: carry another weapon', title: 'A planted shield leaves your hands, so you need another weapon to hold first.' };
}
