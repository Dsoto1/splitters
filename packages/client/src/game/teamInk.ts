/**
 * Team colours the HUD can be read in, whatever a host picks (docs/LOOK.md, "Team colours on the HUD"). Two rules, both
 * WCAG contrast, and both leave a colour that is bright enough exactly as it is:
 * - on a team's colour (the score's plate, a minimap square): the HUD's dark ink, or a light one where that reads better;
 * - in a team's colour (names, symbols, objective lines, marks): a lighter shade of it on the HUD's dark ground.
 * Things in the world (flags, outlines, bodies) keep the colour the host picked.
 */
import type { Faction } from '@tiletrigger/shared';
import { contrast } from './awardWho.ts';

/** The HUD's own dark ink (style.css `.sb-box b`), and the lightest of the dark panels a team's colour is written on. */
export const HUD_INK = '#0b0f1a';
export const HUD_GROUND = '#121827';
/** The least contrast of what stands on a team's colour, and of what is written in it. */
export const ON_PLATE = 4.5;
export const ON_GROUND = 3;
/** How far a colour under ON_GROUND is lightened: past it, for the marks that stand over the world with no panel behind them. */
export const LIGHTENED = 4.5;

const inks = new Map<string, string>();
/** The ink for digits and signs on a plate of `color`: the HUD's where it reads, else white, else (a few middling reds and greys, where neither does) black. */
export function plateInk(color: string): string {
  let ink = inks.get(color);
  if (!ink) inks.set(color, (ink = [HUD_INK, '#ffffff', '#000000'].find((c) => contrast(c, color) >= ON_PLATE) ?? HUD_INK));
  return ink;
}

const shades = new Map<string, string>();
/** `color` as the HUD writes in it: itself where it can be read on the dark ground, else mixed with white. */
export function groundShade(color: string): string {
  let shade = shades.get(color);
  if (shade) return shade;
  shade = color;
  const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  if (contrast(color, HUD_GROUND) < ON_GROUND)
    for (let k = 1; contrast(shade, HUD_GROUND) < LIGHTENED && k <= 100; k++) shade = `#${rgb.map((v) => Math.round(v + (255 - v) * (k / 100)).toString(16).padStart(2, '0')).join('')}`;
  shades.set(color, shade);
  return shade;
}

/** A team as the HUD has it: `color` to write in, `plate` the team's own, to write on and for the world. */
export interface HudTeam extends Faction {
  plate: string;
}

export const hudTeams = (teams: readonly Faction[]): HudTeam[] => teams.map((t) => ({ ...t, color: groundShade(t.color), plate: (t as Partial<HudTeam>).plate ?? t.color }));
