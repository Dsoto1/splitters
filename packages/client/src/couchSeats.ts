/**
 * Split screen (docs/SPLIT_SCREEN.md): how many players share this screen, up to four. The couch screen sets the
 * number, and `?seats=N` does for tests. (Nothing heavy here: the menu reads it.)
 */

/** The most players on one screen (step 3: three and four play in quarters). */
export const COUCH_MAX = 4;

/** The screen three or four need (docs/SPLIT_SCREEN.md, step 3): each quarter at least 640 × 360. */
export const FOUR_SCREEN = { w: 1280, h: 720 };

/**
 * The most players this screen seats: four, or two on a screen smaller than 1280 × 720 (its quarters too small to
 * play in). The display's size, not the window's: a smaller window can go full screen.
 */
export function couchMaxHere(w = typeof screen === 'undefined' ? FOUR_SCREEN.w : Math.max(screen.width, screen.height), h = typeof screen === 'undefined' ? FOUR_SCREEN.h : Math.min(screen.width, screen.height)): number {
  return w >= FOUR_SCREEN.w && h >= FOUR_SCREEN.h ? COUCH_MAX : 2;
}

let chosen: number | null = null;

/** Players on this screen for the next match (1: the game as it always was). */
export function couchSeats(): number {
  if (chosen !== null) return chosen;
  if (typeof location === 'undefined') return 1;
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

/** A seat's name in the match: the first is the player's own; the others are the couch screen's guests, else numbered. */
export const seatName = (i: number): string => (i > 0 && lineup?.[i]?.name) || `Player ${i + 1}`;


/** A seat as the couch screen set it (docs/SPLIT_SCREEN.md section 3): its controller and its character. */
export interface CouchSeat {
  /** The pad's index in the browser's list, or 'none' (the first seat on the keyboard and mouse alone). */
  pad: 'none' | number;
  /** Its character (the first seat's is the player's own: absent). */
  look?: string;
  /** A guest's name and saved record (couchGuests.ts; the first seat's are the player's own: absent). */
  name?: string;
  guest?: string;
  /** A guest's class to start as, and their controller settings (couchGuests.ts GuestControls). */
  cls?: string;
  controls?: { look: number; aim: number; deadzone: number; invert: boolean; assist: string; rumble: boolean; shoulder?: { left: boolean; keep: boolean; slide: boolean }; light?: boolean };
  /** A guest's sight (couchGuests.ts SIGHT_CHOICES; absent: each gun's own). */
  sight?: string;
  /** A guest's own sight per gun, over `sight` (couchGuests.ts GuestRecord.picks). */
  picks?: Record<string, string>;
}

let lineup: CouchSeat[] | null = null;

/** The couch screen's seats for the next match, or null (nobody chose: the controllers go in order, seatPad.ts defaultPads). */
export function couchLineup(): readonly CouchSeat[] | null {
  return lineup;
}

/** This screen's players besides its first, for a match about to start here (game/matchHost.ts `seats`); none: one player. */
export function couchOthers(): { i: number; name: string; look?: string }[] {
  return Array.from({ length: couchSeats() - 1 }, (_, k) => {
    const look = lineup?.[k + 1]?.look;
    return { i: k + 1, name: seatName(k + 1), ...(look ? { look } : {}) };
  });
}

/** Seat `i`'s place in the lineup changed in the match (a guest's controls set in their pause menu). */
export function updateLineupSeat(i: number, patch: Partial<CouchSeat>): CouchSeat | null {
  const seat = lineup?.[i];
  if (!seat) return null;
  Object.assign(seat, patch);
  return seat;
}

export function setCouchLineup(seats: CouchSeat[] | null): void {
  lineup = seats && seats.length > 1 ? seats.map((s) => ({ ...s })) : null;
}

/**
 * Each seat's controller for a match of `n`, when the couch screen chose for exactly `n` (else null: the controllers
 * go in order, seatPad.ts defaultPads). Every seat keeps the controller it chose, there or not (GPT audit I01: a
 * survivor is never handed to another seat); `missing` lists the seats whose controller isn't connected now
 * (`pads`: seatPad.ts standardPads()), who wait for one in the match (game/padOwners.ts).
 */
export function lineupPads(n: number, pads: readonly number[], seats = lineup): { pads: ('none' | number)[]; missing: number[] } | null {
  if (!seats || seats.length !== n) return null;
  return { pads: seats.map((s) => s.pad), missing: seats.flatMap((s, i) => (s.pad !== 'none' && !pads.includes(s.pad) ? [i] : [])) };
}
