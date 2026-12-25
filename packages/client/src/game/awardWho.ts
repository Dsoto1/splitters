import { isPerson } from './person.ts';

/**
 * Who an end-of-match award went to, for its highlight (owner, 2026-12-13: "show human players in different color
 * highlight … user is bright green, other human players darker green"): `you` (a player on this screen: in split
 * screen each screen's own player is one), `human` (another person) or `bot` (no highlight). Never colour alone: a
 * `you` award carries a "You" tag (with the screen's player number in split screen), a human's a "Human" tag.
 */
export type AwardWho = 'you' | 'human' | 'bot';

/** `slot`'s kind: one of `local` (this screen's players, first player first), else a person or a bot by the roster. */
export function awardWho(slot: number, local: readonly number[], roster: (slot: number) => { bot: boolean; aw?: string } | undefined): AwardWho {
  if (local.includes(slot)) return 'you';
  const p = roster(slot);
  return p && isPerson(p) ? 'human' : 'bot';
}

/** The tag beside the name: "You" (split screen: "You · P2"), "Human", or none for a bot. */
export function awardTag(who: AwardWho, slot: number, local: readonly number[]): string | null {
  if (who === 'you') return local.length > 1 ? `You · P${local.indexOf(slot) + 1}` : 'You';
  return who === 'human' ? 'Human' : null;
}

/** sRGB relative luminance of `#rrggbb` (WCAG 2), for the contrast test. */
export function luminance(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/** WCAG contrast ratio of two `#rrggbb` colours. */
export const contrast = (a: string, b: string): number => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
};

/** The highlight colours (style.css `.award.who-you` / `.who-human`; their contrast is held by a test). */
export const AWARD_COLOURS = {
  /** The panel's award background. */
  card: '#1c2333',
  /** You: bright green edge and tag, the tag's text dark on it. */
  you: '#3ee86a',
  youText: '#06240f',
  /** Other people: a darker green edge and tag, the tag's text light on it. */
  human: '#1f8443',
  humanText: '#ffffff',
  /** Award text on the card. */
  text: '#e8eef7',
} as const;
