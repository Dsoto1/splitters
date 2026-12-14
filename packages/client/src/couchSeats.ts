/**
 * Split screen (docs/SPLIT_SCREEN.md): how many players share this screen. Step 2 plays two; Match setup's Players
 * tab sets the number, and `?seats=2` does for tests. (Nothing heavy here: the menu reads it.)
 */

/** The most players on one screen that can be played now (the design's four come with step 3). */
export const COUCH_MAX = 2;

let chosen: number | null = null;

/** Players on this screen for the next match (1: the game as it always was). */
export function couchSeats(): number {
  if (chosen !== null) return chosen;
  const n = Number(new URLSearchParams(location.search).get('seats'));
  return Number.isInteger(n) && n >= 2 ? Math.min(COUCH_MAX, n) : 1;
}

export function setCouchSeats(n: number): void {
  chosen = Math.max(1, Math.min(COUCH_MAX, Math.round(n)));
}

/**
 * Players on this screen after the menu moves from `from` to `to` (owner, 2026-12-14: Split screen, then back to the
 * main menu, then Custom match still played split): back on the main menu the screen is one player again, so only the
 * Split screen entry, or Custom match's own Players tab, makes it two.
 */
export function seatsAfterMenuMove(n: number, from: string, to: string): number {
  return to === 'home' && from !== 'home' ? 1 : n;
}

/** A seat's name in the match: the first is the player's own; the others are numbered until they can pick. */
export const seatName = (i: number): string => `Player ${i + 1}`;

