/**
 * Split screen in a running match (docs/SPLIT_SCREEN.md, "Any time"; docs/design/2026-12-26-couch-midmatch.md, step 1): the
 * pause menu's Match tab line that lets a second player sit down on a free controller, or leave. What it says and what its
 * button does, worked out here; the session does the sitting down (session.ts joinCouch, leaveCouch).
 */

export interface CouchLineNow {
  /** Players on this screen. */
  seats: number;
  /** Player 1 plays on a controller of their own (else the keyboard and mouse). */
  ownPad: boolean;
  /** Player 1, on the keyboard, asked for a player: the controllers don't drive the menu now, A sits somebody down. */
  asked: boolean;
  /** Somebody is sitting down or leaving: the views are being laid out. */
  busy: string | null;
  /** The seat that opened the menu. */
  by: number;
  /** The second player's name. */
  second: string;
  /** Leaving was pressed once: it asks. */
  sure: boolean;
  /** Why the last one couldn't sit down. */
  refused: string | null;
}

/** The line: how many play here, and its button (null: only words). */
export function couchLineOf(s: CouchLineNow): { text: string; button: string | null } {
  if (s.busy) return { text: s.busy, button: null };
  if (s.seats > 1) return { text: `Players on this screen: ${s.seats}`, button: s.sure ? 'Press again: a bot takes the place' : s.by > 0 ? 'Leave this screen' : `Remove ${s.second}` };
  if (s.refused) return { text: s.refused, button: 'Add a player' };
  // (On a controller of their own, player 1's menu is theirs alone: any other's A is somebody new. On the keyboard the
  // first controller drives the menu too, so they say first that they want a player.)
  if (s.ownPad || s.asked) return { text: 'Add a player: press A on a free controller', button: null };
  return { text: 'Players on this screen: 1', button: 'Add a player' };
}

/** Whether the line shows at all. */
export function couchLineShown(s: { local: boolean; special: boolean; playing: boolean; offered: boolean; seats: number }): boolean {
  // (Three and four stay as they sat down: the next steps.)
  if (!s.local || s.special || s.seats > 2) return false;
  return s.seats > 1 || (s.playing && s.offered);
}
