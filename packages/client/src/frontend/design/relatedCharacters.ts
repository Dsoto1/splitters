/**
 * Characters who belong together (owner, 2026-12-30: by toyline, faction or rivalry): their cards on Characters lead to one another. Only what their own
 * words say of them (LOOK_BIOS): nobody is made anybody's friend or enemy here.
 */
export const RELATED: readonly { label: string; looks: readonly string[] }[] = [
  { label: 'FunFun Dolls', looks: ['core.rustydoll', 'core.tatterdoll'] },
  // (The captain lost his ship to her; his first mate does what he says.)
  { label: 'The stolen ship', looks: ['core.piratecaptain', 'core.firstmate', 'core.femalepirate'] },
];

/** What a character (a variant: its base, asked by the caller) belongs to, and the others of it. */
export function relatedTo(look: string): { label: string; others: string[] } | null {
  const of = RELATED.find((r) => r.looks.includes(look));
  return of ? { label: of.label, others: of.looks.filter((id) => id !== look) } : null;
}
