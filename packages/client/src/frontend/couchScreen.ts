/**
 * The couch screen (docs/SPLIT_SCREEN.md section 3; owner, 2026-12-13/14): the menu's Split screen opens a grid of four
 * seat cards. Player 1 is whoever opened it (their name, their character); another player presses A on their own
 * controller to sit in the next card, as the newest of seat 1's saved guests nobody is playing (couchGuests.ts), or a
 * new guest. On their card the d-pad's up and down pick a line (who they are, their character), left and right change
 * it (LB / RB always change the character); Y opens their name's on-screen keyboard (a rename is kept at once; Forget
 * this guest is there too); B leaves; Menu goes on. Cards 3 and 4 show, greyed, until three and four players come
 * (COUCH_MAX). Continue saves the guests with seat 1 and opens the Play picker; the match it starts sits these players
 * down with these controllers, names and characters (couchSeats.ts couchLineup).
 *
 * `couchPress` is the screen's logic, pure and unit tested (test/couchScreen.test.ts); `couchPage` draws it and reads
 * the controllers. */
import { COUCH_MAX, couchLineup, couchMaxHere, type CouchSeat } from '../couchSeats.ts';
import { CONTROL_LABELS, CONTROL_ROWS, DEFAULT_CONTROLS, SIGHT_CHOICES, sightName, GUESTS_KEPT, KEY_ACTIONS, KEY_ROWS, controlText, guestControls, guestId, stepControl, type GuestControls, guestNameProblem, loadGuests, newGuestName, rememberGuests, saveGuests, startTyping, tidyName, typeKey, type GuestRecord, type Typing } from '../couchGuests.ts';
import { PAD } from '../inputMode.ts';
import { padNameAt, standardPads } from '../seatPad.ts';
import { testRumble, type RumbleTest } from '../game/rumble.ts';

/** The cards on the screen, whether or not that many can play yet. */
export const COUCH_CARDS = 4;

export interface CouchGuest {
  /** Their controller's index in the browser's list. */
  pad: number;
  look: string;
  /** Their saved record (couchGuests.ts), or null: a new guest, saved when they play or are renamed. */
  id: string | null;
  name: string;
  /** The card's line their d-pad's up and down are on: who they are, their character, their class. */
  row: CouchRow;
  /** Their name's on-screen keyboard, while it is open. */
  typing?: Typing;
  /** The class they start as where classes are in play, or none (they pick in the match). */
  cls?: string;
  /** Their sight on every gun that takes it (couchGuests.ts SIGHT_CHOICES), or none: each gun's own. */
  sight?: string;
  /** Their own pick for a gun (weapon id → optic kind), over `sight`: the per-gun list on their card. */
  picks?: Record<string, string>;
  /** Their per-gun sights list, while it is open: the gun under their cursor (CouchCtx.guns). */
  guns?: number;
  controls: GuestControls;
  /** Their controls panel, while it is open: the line it is on (CONTROL_ROWS). */
  panel?: number;
  /** Held A: ready to play. */
  ready: boolean;
  /** Their character picker, while it is open: the section (pickSections) and the tile in it under their cursor. */
  picking?: { sec: number; at: number };
}

export type CouchRow = 'who' | 'look' | 'class' | 'sight';

export interface CouchState {
  /** Player 1's controller (they came in on it: it drives the menu, never joins), or null (keyboard and mouse). */
  p1Pad: number | null;
  /** The players after the first, in seat order. */
  guests: CouchGuest[];
  /** Seat 1's saved guests, newest first. */
  saved: GuestRecord[];
}

/** What the screen's logic needs besides its state. */
export interface CouchCtx {
  /** The characters a guest can pick: Player 1's unlocked ones. */
  looks: readonly string[];
  /** Player 1's character. */
  p1Look: string;
  /** The most players that can play now. */
  max?: number;
  /** The chat's name filter (net/chat.ts nameFiltered), or null while it loads. */
  filtered?: ((name: string) => boolean) | null;
  /** A new guest's id. */
  newId?: () => string;
  /** The classes a guest may start as (CLASS_IDS ids); none: no class line. */
  classes?: readonly string[];
  /** Character Select's sections (characterSections), for the character picker; none: one section of `looks`. */
  sections?: readonly CouchSection[];
  /** The guns that take more than one sight, for the per-gun list (each one's choices, its own first); null while they load. */
  guns?: readonly CouchGun[] | null;
  /** Player 1's own picks (opticPrefs.ts), for a guest on "Player 1's picks". */
  p1Picks?: Readonly<Record<string, string>>;
}

/** A gun on the per-gun sights list: its id, name and the sights it may carry (its own first). */
export interface CouchGun {
  id: string;
  name: string;
  choices: readonly { id: string; name: string }[];
}

/**
 * The sight guest `g` carries on `gun`: their own pick for it, else their Sights line's (an optic it may carry, or
 * Player 1's pick for it), else its own.
 */
export function gunSight(g: Pick<CouchGuest, 'sight' | 'picks'>, gun: CouchGun, p1Picks: Readonly<Record<string, string>> = {}): string {
  const ok = (k: string | undefined) => !!k && gun.choices.some((c) => c.id === k);
  const own = g.picks?.[gun.id];
  if (ok(own)) return own!;
  const line = g.sight === 'p1' ? p1Picks[gun.id] : g.sight;
  return ok(line) ? line! : gun.choices[0]!.id;
}

/** Their own picks that differ from what their Sights line gives (how many guns they set by hand). */
export function ownPicks(g: Pick<CouchGuest, 'sight' | 'picks'>, guns: readonly CouchGun[], p1Picks: Readonly<Record<string, string>> = {}): number {
  const { picks: _, ...line } = g;
  return guns.filter((gun) => g.picks?.[gun.id] && gunSight(g, gun, p1Picks) !== gunSight(line, gun, p1Picks)).length;
}

/** Guest `pad`'s per-gun sights list opened (a tap of A on their Sights line, or a click on it). */
export function openGuns(s: CouchState, pad: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g || g.ready || g.typing || g.panel !== undefined || g.picking || g.guns !== undefined) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, guns: 0 };
  return { ...s, guests };
}

/** A section of the character picker: its characters' ids, in Character Select's order. */
export interface CouchSection {
  id: string;
  label: string;
  looks: readonly string[];
}

/** The character picker's tiles a row (style.css .couch-pick-grid). */
export const PICK_COLS = 5;

/**
 * Guest `i`'s character picker's sections: Recent (their character, then those of seat 1's saved guests) first, then
 * Character Select's, each with only the characters a guest can pick (`looks`), and none left empty.
 */
export function pickSections(s: CouchState, i: number, ctx: CouchCtx): CouchSection[] {
  const can = new Set(ctx.looks);
  const recent = [...new Set([s.guests[i]?.look, ...s.saved.map((r) => r.look)])].filter((l): l is string => !!l && can.has(l));
  const rest = (ctx.sections ?? [{ id: 'all', label: 'Everyone', looks: ctx.looks }]).map((x) => ({ ...x, looks: x.looks.filter((l) => can.has(l)) })).filter((x) => x.looks.length);
  return recent.length ? [{ id: 'recent', label: 'Recent', looks: recent }, ...rest] : rest;
}

/** Guest `pad`'s character picker opened (a tap of A on their character line, or a click on it), on their character. */
export function openPicker(s: CouchState, pad: number, ctx: CouchCtx): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g || g.ready || g.typing || g.panel !== undefined || g.picking) return s;
  const at = Math.max(0, pickSections(s, i, ctx)[0]?.looks.indexOf(g.look) ?? 0);
  const guests = s.guests.slice();
  guests[i] = { ...g, picking: { sec: 0, at } };
  return { ...s, guests };
}

/** A tap of A (let go before it readies) on controller `pad`: on their character line, the character picker. */
export function couchTap(s: CouchState, pad: number, ctx: CouchCtx): CouchState {
  const g = s.guests.find((x) => x.pad === pad);
  return g?.row === 'look' ? openPicker(s, pad, ctx) : g?.row === 'sight' ? openGuns(s, pad) : s;
}

/** How long A is held to be ready. */
export const READY_HOLD_MS = 600;

/** Everyone after Player 1 is ready (Player 1 always is: they press Continue). */
export const allReady = (s: CouchState): boolean => s.guests.every((g) => g.ready);

/** What a press asks of the screen beyond its own state: go on to the Play picker (everyone ready), or say who isn't. */
/** What a press asks of the screen: finish (`go`, or `wait` to say who isn't ready), or test the pressing controller's rumble. */
export type CouchAct = 'go' | 'wait' | 'test' | null;

/** The next pick in `looks` from `from` in `dir`, skipping what `taken` holds (another player's), or `from` if none. */
export function stepLook(looks: readonly string[], from: string, dir: 1 | -1, taken: readonly string[] = []): string {
  if (!looks.length) return from;
  const at = Math.max(0, looks.indexOf(from));
  for (let k = 1; k <= looks.length; k++) {
    const next = looks[(at + dir * k + looks.length * k) % looks.length]!;
    if (!taken.includes(next) || next === from) return next;
  }
  return from;
}

/** A name for a new guest that no seated player and no saved guest has. */
const freshName = (s: CouchState): string => newGuestName([...s.guests.map((g) => g.name), ...s.saved.map((g) => g.name)]);

/** Guest `i` as `rec` (a saved guest), or as a new guest (null), keeping their character unless the record's is free. */
function asGuest(s: CouchState, i: number, rec: GuestRecord | null, looks: readonly string[], taken: readonly string[]): CouchGuest {
  const g = s.guests[i]!;
  if (!rec) {
    const { cls: _, sight: __, picks: ___, ...rest } = g;
    return { ...rest, id: null, name: freshName({ ...s, guests: s.guests.filter((_, k) => k !== i) }), controls: DEFAULT_CONTROLS };
  }
  const look = rec.look && looks.includes(rec.look) && !taken.includes(rec.look) ? rec.look : g.look;
  const { cls: _, sight: __, picks: ___, ...rest } = g;
  return { ...rest, ...(rec.picks ? { picks: { ...rec.picks } } : {}), id: rec.id, name: rec.name, look, controls: guestControls(rec.controls, DEFAULT_CONTROLS), ...(rec.cls ? { cls: rec.cls } : {}), ...(sightName(rec.sight) && rec.sight ? { sight: rec.sight } : {}) };
}

/**
 * A press on controller `pad` (a PAD button). Player 1's controller is the menu's and does nothing here. A free
 * controller's A sits its player in the next card (while seats are left; `max`) as the newest saved guest nobody is
 * playing (or a new guest), with their character if it's free, else one nobody has (`looks`: Player 1's unlocked
 * ones). A seated player's d-pad up / down picks a line of their card; LB / RB or left / right change it (who they are:
 * a saved guest or "New guest"; their character); Y opens their name's on-screen keyboard; B leaves; Menu goes on.
 */
export function couchPress(s: CouchState, pad: number, button: number, ctx: CouchCtx): { state: CouchState; act: CouchAct } {
  const { looks, p1Look, max = COUCH_MAX } = ctx;
  const same = { state: s, act: null };
  if (pad === s.p1Pad) return same;
  const i = s.guests.findIndex((g) => g.pad === pad);
  const taken = (but: number) => [p1Look, ...s.guests.filter((_, k) => k !== but).map((g) => g.look)];
  const put = (g: CouchGuest, saved = s.saved) => {
    const guests = s.guests.slice();
    guests[i] = g;
    return { state: { ...s, guests, saved }, act: null };
  };
  if (i < 0) {
    if (button !== PAD.a || s.guests.length + 1 >= max) return same;
    const rec = s.saved.find((r) => !s.guests.some((g) => g.id === r.id)) ?? null;
    const look = stepLook(looks, p1Look, 1, taken(-1));
    const seated: CouchState = { ...s, guests: [...s.guests, { pad, look, id: null, name: '', row: 'look', controls: DEFAULT_CONTROLS, ready: false }] };
    seated.guests[seated.guests.length - 1] = asGuest(seated, seated.guests.length - 1, rec, looks, taken(-1));
    return { state: seated, act: null };
  }
  const guest = s.guests[i]!;
  if (guest.typing) return typeName(s, i, button, ctx, put);
  if (guest.panel !== undefined) return controlsPanel(s, i, button, put);
  if (guest.picking) return pickPress(s, i, button, ctx, put, taken(i));
  if (guest.guns !== undefined) return gunsPress(s, i, button, ctx, put);
  // Menu: on, once everyone is ready.
  if (button === PAD.start) return { state: s, act: allReady(s) ? 'go' : 'wait' };
  if (guest.ready) return button === PAD.b ? put({ ...guest, ready: false }) : same;
  if (button === PAD.b) return { state: { ...s, guests: s.guests.filter((_, k) => k !== i) }, act: null };
  if (button === PAD.y) return put({ ...guest, typing: startTyping(guest.name) });
  if (button === PAD.x) return put({ ...guest, panel: 0 });
  if (button === PAD.up || button === PAD.down) {
    const rows: CouchRow[] = ctx.classes?.length ? ['who', 'look', 'class', 'sight'] : ['who', 'look', 'sight'];
    const at = Math.max(0, rows.indexOf(guest.row));
    return put({ ...guest, row: rows[(at + (button === PAD.down ? 1 : -1) + rows.length) % rows.length]! });
  }
  const dir = button === PAD.lb || button === PAD.left ? -1 : button === PAD.rb || button === PAD.right ? 1 : 0;
  if (!dir) return same;
  // LB / RB always change the character; the d-pad's left and right change the line it is on.
  if (guest.row === 'look' || button === PAD.lb || button === PAD.rb) return put({ ...guest, look: stepLook(looks, guest.look, dir, taken(i)) });
  if (guest.row === 'sight') {
    const at = Math.max(0, SIGHT_CHOICES.findIndex((c) => c.id === guest.sight));
    const sight = SIGHT_CHOICES[(at + dir + SIGHT_CHOICES.length) % SIGHT_CHOICES.length]!.id;
    const { sight: _, ...rest } = guest;
    return put(sight ? { ...rest, sight } : rest);
  }
  if (guest.row === 'class') {
    // The classes, then none (they pick in the match).
    const options: (string | undefined)[] = [...(ctx.classes ?? []), undefined];
    const at = Math.max(0, options.indexOf(guest.cls));
    const cls = options[(at + dir + options.length) % options.length];
    const { cls: _, ...rest } = guest;
    return put(cls ? { ...rest, cls } : rest);
  }
  // Who: the saved guests nobody else is playing, then "New guest".
  const options: (GuestRecord | null)[] = [...s.saved.filter((r) => !s.guests.some((g, k) => k !== i && g.id === r.id)), null];
  const at = Math.max(0, options.findIndex((r) => (r?.id ?? null) === guest.id));
  const next = options[(at + dir + options.length) % options.length]!;
  return put(asGuest(s, i, next, looks, taken(i)));
}

/** A press while guest `i`'s controls panel is open: the d-pad's up and down pick a line, left and right (or A) change it, B, X or Menu close it. */
function controlsPanel(s: CouchState, i: number, button: number, put: (g: CouchGuest, saved?: GuestRecord[]) => { state: CouchState; act: CouchAct }): { state: CouchState; act: CouchAct } {
  const guest = s.guests[i]!;
  const at = guest.panel!;
  const n = CONTROL_ROWS.length;
  if (button === PAD.b || button === PAD.x || button === PAD.start) {
    const { panel: _, ...g } = guest;
    // A saved guest's controls are kept at once.
    const saved = guest.id ? s.saved.map((r) => (r.id === guest.id ? { ...r, controls: { ...guest.controls } } : r)) : s.saved;
    return put(g, saved);
  }
  if (button === PAD.up || button === PAD.down) return put({ ...guest, panel: (at + (button === PAD.down ? 1 : -1) + n) % n });
  // A on Vibration tests it: a short rumble on their controller (left and right still turn it on and off).
  if (button === PAD.a && CONTROL_ROWS[at] === 'rumble') return { state: s, act: 'test' };
  const dir = button === PAD.left || button === PAD.lb ? -1 : button === PAD.right || button === PAD.rb || button === PAD.a ? 1 : 0;
  if (!dir) return { state: s, act: null };
  return put({ ...guest, controls: stepControl(guest.controls, CONTROL_ROWS[at]!, dir) });
}

/**
 * A press while guest `i`'s character picker is open: the d-pad moves over the tiles (on into the next section past
 * a section's end), LB / RB jump a section, A picks the character under the cursor (not one another player has) and
 * closes it, B closes it unchanged.
 */
function pickPress(s: CouchState, i: number, button: number, ctx: CouchCtx, put: (g: CouchGuest) => { state: CouchState; act: CouchAct }, taken: readonly string[]): { state: CouchState; act: CouchAct } {
  const guest = s.guests[i]!;
  const { sec, at } = guest.picking!;
  const secs = pickSections(s, i, ctx);
  const n = secs.length;
  const len = (k: number) => secs[k]?.looks.length ?? 0;
  const go = (k: number, a: number) => put({ ...guest, picking: { sec: k, at: Math.max(0, Math.min(len(k) - 1, a)) } });
  const { picking: _, ...shut } = guest;
  if (!n || button === PAD.b) return put(shut);
  if (button === PAD.a) {
    const look = secs[sec]?.looks[at];
    if (!look || taken.includes(look)) return { state: s, act: null };
    return put({ ...shut, look });
  }
  if (button === PAD.lb || button === PAD.rb) return go((sec + (button === PAD.rb ? 1 : -1) + n) % n, 0);
  const next = (sec + 1) % n;
  const prev = (sec - 1 + n) % n;
  if (button === PAD.right) return at + 1 < len(sec) ? go(sec, at + 1) : go(next, 0);
  if (button === PAD.left) return at > 0 ? go(sec, at - 1) : go(prev, len(prev) - 1);
  const col = at % PICK_COLS;
  if (button === PAD.down) {
    if (at + PICK_COLS < len(sec)) return go(sec, at + PICK_COLS);
    // The last row: on to the next section's first (its column, if it has one); a short last row: its last tile.
    if (Math.floor(at / PICK_COLS) < Math.floor((len(sec) - 1) / PICK_COLS)) return go(sec, len(sec) - 1);
    return go(next, col);
  }
  if (button === PAD.up) {
    if (at - PICK_COLS >= 0) return go(sec, at - PICK_COLS);
    // The first row: back to the previous section's last row, in this column.
    const last = Math.floor((len(prev) - 1) / PICK_COLS) * PICK_COLS;
    return go(prev, last + col);
  }
  return { state: s, act: null };
}

/**
 * A press while guest `i`'s per-gun sights list is open: the d-pad's up and down pick a gun (LB / RB five at a time),
 * left and right change its sight (kept as their own pick for it), B, A or Menu close it (a saved guest's kept at once).
 */
function gunsPress(s: CouchState, i: number, button: number, ctx: CouchCtx, put: (g: CouchGuest, saved?: GuestRecord[]) => { state: CouchState; act: CouchAct }): { state: CouchState; act: CouchAct } {
  const guest = s.guests[i]!;
  const guns = ctx.guns ?? [];
  const at = guest.guns!;
  if (button === PAD.b || button === PAD.a || button === PAD.start) {
    const { guns: _, ...g } = guest;
    const saved = guest.id ? s.saved.map((r) => (r.id === guest.id ? withPicks(r, guest.picks) : r)) : s.saved;
    return put(g, saved);
  }
  const n = guns.length;
  if (!n) return { state: s, act: null };
  if (button === PAD.up || button === PAD.down) return put({ ...guest, guns: (at + (button === PAD.down ? 1 : -1) + n) % n });
  if (button === PAD.lb || button === PAD.rb) return put({ ...guest, guns: Math.max(0, Math.min(n - 1, at + (button === PAD.rb ? 5 : -5))) });
  const dir = button === PAD.left ? -1 : button === PAD.right ? 1 : 0;
  const gun = guns[at];
  if (!dir || !gun) return { state: s, act: null };
  const k = Math.max(0, gun.choices.findIndex((c) => c.id === gunSight(guest, gun, ctx.p1Picks)));
  const next = gun.choices[(k + dir + gun.choices.length) % gun.choices.length]!.id;
  const picks = { ...guest.picks, [gun.id]: next };
  // Back to what their Sights line gives: no pick of their own for it.
  const { picks: _, ...line } = guest;
  if (gunSight(line, gun, ctx.p1Picks) === next) delete picks[gun.id];
  const { picks: __, ...rest } = guest;
  return put(Object.keys(picks).length ? { ...rest, picks } : rest);
}

/** A record with these picks (none: left off). */
const withPicks = <T extends { picks?: Record<string, string> }>(r: T, picks: Record<string, string> | undefined): T => {
  const { picks: _, ...rest } = r;
  return (picks && Object.keys(picks).length ? { ...rest, picks: { ...picks } } : rest) as T;
};

/** Guest `pad` held A long enough (READY_HOLD_MS): ready, unless a panel, their keyboard or their picker is open. */
export function couchHold(s: CouchState, pad: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g || g.ready || g.typing || g.panel !== undefined || g.picking || g.guns !== undefined) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, ready: true };
  return { ...s, guests };
}

/** A press while guest `i`'s keyboard is open: typing, Done (the name, if it may be one), or Forget this guest. */
function typeName(s: CouchState, i: number, button: number, ctx: CouchCtx, put: (g: CouchGuest, saved?: GuestRecord[]) => { state: CouchState; act: CouchAct }): { state: CouchState; act: CouchAct } {
  const guest = s.guests[i]!;
  const r = typeKey(guest.typing!, button);
  if (r.forget) {
    if (!guest.id) return put({ ...guest, typing: { ...r.typing, problem: 'A new guest: nothing to forget' } });
    const saved = s.saved.filter((g) => g.id !== guest.id);
    const rest = { ...s, saved, guests: s.guests.filter((_, k) => k !== i) };
    const { typing: _, ...g } = guest;
    return put({ ...g, id: null, name: freshName(rest) }, saved);
  }
  if (!r.done) return put({ ...guest, typing: r.typing });
  const problem = ctx.filtered ? guestNameProblem(r.typing.text, ctx.filtered) : 'One moment…';
  if (problem) return put({ ...guest, typing: { ...r.typing, problem } });
  const name = tidyName(r.typing.text);
  const { typing: _, ...g } = guest;
  // Renamed: kept at once, with their character (a new guest becomes a saved one).
  const id = guest.id ?? (ctx.newId ?? guestId)();
  const saved = guest.id ? s.saved.map((rec) => (rec.id === id ? { ...rec, name } : rec)) : [{ id, name, look: guest.look, ...(guest.cls ? { cls: guest.cls } : {}), ...(guest.sight ? { sight: guest.sight } : {}), ...(guest.picks ? { picks: { ...guest.picks } } : {}), controls: { ...guest.controls } }, ...s.saved].slice(0, GUESTS_KEPT);
  return put({ ...g, id, name }, saved);
}

/** Guest `pad`'s name as typed on a real keyboard (its keyboard open). */
export function typeOnKeyboard(s: CouchState, pad: number, text: string): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, typing: { at: g.typing.at, text: text.slice(0, 16) } };
  return { ...s, guests };
}

/** Guest `pad`'s keyboard closed without a change. */
export function closeKeyboard(s: CouchState, pad: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const { typing: _, ...rest } = g;
  const guests = s.guests.slice();
  guests[i] = rest;
  return { ...s, guests };
}

/** Guest `pad`'s keyboard cursor on key `at` (a click on it). */
export function pointKey(s: CouchState, pad: number, at: number): CouchState {
  const i = s.guests.findIndex((g) => g.pad === pad);
  const g = s.guests[i];
  if (!g?.typing) return s;
  const guests = s.guests.slice();
  guests[i] = { ...g, typing: { ...g.typing, at } };
  return { ...s, guests };
}

/**
 * Continue: the seats a match takes from the screen (couchSeats.ts setCouchLineup; Player 1 on the keyboard and mouse,
 * or on their controller), and seat 1's guests with these first (a new guest saved now).
 */
export function finishCouch(s: CouchState, newId: () => string = guestId): { seats: CouchSeat[]; saved: GuestRecord[] } {
  const played = s.guests.map((g) => ({ id: g.id ?? newId(), name: g.name, look: g.look, ...(g.cls ? { cls: g.cls } : {}), ...(g.sight ? { sight: g.sight } : {}), ...(g.picks ? { picks: { ...g.picks } } : {}), controls: { ...g.controls } }));
  return {
    seats: [{ pad: s.p1Pad ?? 'none' }, ...s.guests.map((g, k) => ({ pad: g.pad, look: g.look, name: g.name, guest: played[k]!.id, ...(g.cls ? { cls: g.cls } : {}), ...(g.sight ? { sight: g.sight } : {}), ...(g.picks ? { picks: { ...g.picks } } : {}), controls: { ...g.controls } }))],
    saved: rememberGuests(s.saved, played),
  };
}

/**
 * The controllers the couch screen counts as gone this poll (GPT audit I03): those the browser said went since the
 * last (`dropped`, gamepaddisconnected), even if one is back at the index, and any index now holding a controller of
 * another name than last poll's (`names`). A guest on one leaves, and the controller there starts afresh (not Ready).
 */
export function padsGone(pads: readonly ({ index: number; id: string; connected: boolean } | null)[], names: ReadonlyMap<number, string>, dropped: ReadonlySet<number>): Set<number> {
  const out = new Set(dropped);
  for (const g of pads) if (g?.connected && names.has(g.index) && names.get(g.index) !== g.id) out.add(g.index);
  return out;
}

/** The screen as it opens: Player 1 on `p1Pad`; the players a match last took from it, while their controllers are here. */
export function openingState(p1Pad: number | null, pads: readonly number[], looks: readonly string[], saved: GuestRecord[] = [], last = couchLineup()): CouchState {
  const s: CouchState = { p1Pad, guests: [], saved };
  for (const g of (last ?? []).slice(1)) {
    if (typeof g.pad !== 'number' || g.pad === p1Pad || !pads.includes(g.pad) || s.guests.length >= couchMaxHere() - 1) continue;
    const rec = saved.find((r) => r.id === g.guest) ?? null;
    const look = g.look && looks.includes(g.look) ? g.look : (looks[0] ?? '');
    const controls = guestControls(rec?.controls ?? g.controls, DEFAULT_CONTROLS);
    const cls = rec?.cls ?? g.cls;
    const sight = rec ? rec.sight : g.sight;
    const picks = rec ? rec.picks : g.picks;
    s.guests.push({ pad: g.pad, look, id: rec?.id ?? null, name: rec?.name ?? freshName(s), row: 'look', controls, ready: false, ...(cls ? { cls } : {}), ...(sight && sightName(sight) ? { sight } : {}), ...(picks ? { picks: { ...picks } } : {}) });
  }
  return s;
}

export interface CouchDeps {
  /** Player 1's name and character. */
  name: string;
  look: string;
  /** The characters a guest can pick: Player 1's unlocked ones, in Character Select's order. */
  looks: readonly string[];
  lookName(id: string): string;
  portrait(id: string): Promise<string>;
  /** Player 1's controller (they came in on it), or null. */
  p1Pad: number | null;
  /** Whose guests these are: the signed-in account's id, or null (this browser's). */
  account: string | null;
  /** The classes a guest may start as, with their names (none: no class line). */
  classes?: readonly { id: string; name: string }[];
  /** Character Select's sections, for each card's character picker. */
  sections?: readonly CouchSection[];
  /** The guns that take more than one sight (loaded when the screen opens), for each card's per-gun list. */
  guns?(): Promise<CouchGun[]>;
  /** Player 1's own picks per gun (opticPrefs.ts myOptics). */
  p1Picks?(): Record<string, string>;
  /** Continue: the seats chosen, then the Play picker. */
  go(seats: CouchSeat[]): void;
}

export interface CouchPage {
  root: HTMLElement;
  /** Continue as the button does (the menu's keyboard and Player 1's controller reach it there). */
  go(): void;
  state(): CouchState;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const { class: cls, ...rest } = props;
  const e = Object.assign(document.createElement(tag), rest);
  if (cls) e.className = cls;
  e.append(...kids);
  return e;
};

/** The screen: four cards and Continue. It reads the controllers every frame while it is on the page. */
export function couchPage(d: CouchDeps): CouchPage {
  let state = openingState(d.p1Pad, standardPads(), d.looks, loadGuests(d.account));
  // The chat's name filter, for a typed name (it loads with the chat, not with the menu).
  let filtered: ((name: string) => boolean) | null = null;
  void import('@tiletrigger/shared/chat').then((m) => (filtered = m.nameFiltered), () => undefined);
  const classIds = (d.classes ?? []).map((c) => c.id);
  const className = (id: string | undefined) => `Class: ${id ? (d.classes?.find((c) => c.id === id)?.name ?? id) : 'pick in the match'}`;
  // The guns for the per-gun sights list (the optics table loads with them).
  let guns: CouchGun[] | null = null;
  /** They did not come: the list says so, and asks once more each time it is opened (`gunsUp`: it was, as the cards were drawn last). */
  let gunsMissing = false;
  let gunsUp = false;
  const gunsOpen = () => state.guests.some((x) => x.guns !== undefined);
  const askGuns = () => {
    gunsMissing = false;
    void d.guns?.().then((g) => void (guns = g), () => void (gunsMissing = true)).then(() => gunsOpen() && draw());
  };
  askGuns();
  const p1Picks = d.p1Picks?.() ?? {};
  const ctx = (): CouchCtx => ({ looks: d.looks, p1Look: d.look, max: couchMaxHere(), filtered, classes: classIds, guns, p1Picks, ...(d.sections ? { sections: d.sections } : {}) });
  const grid = make('div', { class: 'couch-grid', id: 'couch-grid' });
  const go = make('button', { type: 'button', class: 'couch-go primary', id: 'couch-go' });
  const root = make(
    'div',
    { class: 'couch-body', id: 'couch-screen' },
    make('p', { class: 'couch-sub', textContent: 'Each player picks who they are and a character on their own controller, then Continue to pick the match.' }),
    grid,
    make('div', { class: 'couch-foot' }, make('span', { class: 'couch-waiting', id: 'couch-waiting', role: 'status' }), go),
  );
  const finish = () => {
    // Everyone ready first (each guest holds A on their controller).
    if (!allReady(state)) {
      const waiting = state.guests.map((g, k) => (g.ready ? null : `Player ${k + 2}`)).filter(Boolean);
      root.querySelector('#couch-waiting')!.textContent = `Waiting for ${waiting.join(' and ')}: hold A to be ready`;
      return;
    }
    const { seats, saved } = finishCouch(state);
    saveGuests(d.account, saved);
    state = { ...state, saved };
    d.go(seats);
  };
  go.addEventListener('click', finish);

  const pic = (look: string): HTMLImageElement => {
    const img = make('img', { class: 'couch-pic', alt: '' });
    void d.portrait(look).then((src) => (img.src = src), () => undefined);
    return img;
  };
  const padLabel = (pad: number) => {
    const name = padNameAt(pad);
    return `Controller ${standardPads().indexOf(pad) + 1 || pad + 1}${name ? ` · ${name}` : ''}`;
  };
  /** The last rumble test on each controller: what it said, and until when (ms, performance.now). */
  const tests = new Map<number, { text: string; until: number }>();
  const TEST_TEXT: Record<RumbleTest, string> = { ok: 'Buzz! That is your controller', off: 'Vibration is off', none: "This controller can't vibrate here" };
  const test = (pad: number) => {
    const guest = state.guests.find((g) => g.pad === pad);
    if (!guest) return;
    const r = testRumble(pad, guest.controls.rumble);
    // Off for this player, or for everyone (Options → Accessibility: Controller vibration).
    const text = r === 'off' && guest.controls.rumble ? 'Vibration is off in Options → Accessibility' : TEST_TEXT[r];
    tests.set(pad, { text, until: performance.now() + 2500 });
    draw();
    setTimeout(() => {
      if ((tests.get(pad)?.until ?? 0) <= performance.now() + 50) {
        tests.delete(pad);
        if (state.guests.some((g) => g.pad === pad && g.panel !== undefined)) draw();
      }
    }, 2600);
  };
  /** The real keyboard types into the open name of this player's card (the last one opened by a click). */
  let keyed: number | null = null;
  const keyboard = (guest: CouchGuest, n: number): HTMLElement => {
    const t = guest.typing!;
    const input = make('input', { type: 'text', class: 'couch-type', id: `couch-type-${n}`, value: t.text, maxLength: 16, spellcheck: false, autocomplete: 'off' });
    input.setAttribute('aria-label', `Player ${n}'s name`);
    input.addEventListener('input', () => {
      state = typeOnKeyboard(state, guest.pad, input.value);
      typedEl.textContent = state.guests.find((g) => g.pad === guest.pad)?.typing?.text ?? '';
    });
    input.addEventListener('keydown', (e) => {
      // (The menu's own keys don't see the typing.)
      e.stopPropagation();
      if (e.key === 'Enter') press(guest.pad, PAD.start);
      else if (e.key === 'Escape') {
        state = closeKeyboard(state, guest.pad);
        keyed = null;
        draw();
      }
    });
    const typedEl = make('span', { class: 'couch-typed', textContent: t.text });
    const keys = make('div', { class: 'couch-keys' });
    KEY_ROWS.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) keys.append(key(guest.pad, r * row.length + c, row[c]!, t.at));
    });
    const actions = make('div', { class: 'couch-keys actions' });
    KEY_ACTIONS.forEach((a, k) => actions.append(key(guest.pad, KEY_ROWS.length * 10 + k, a === 'Forget' ? 'Forget this guest' : a, t.at, a === 'Forget' && !guest.id)));
    const panel = make(
      'div',
      { class: 'couch-keyboard', id: `couch-keyboard-${n}` },
      make('label', { class: 'couch-type-line' }, input, typedEl),
      keys,
      actions,
      make('small', { class: 'couch-device', textContent: 'D-pad move · A type · B delete · X space · Menu done' }),
    );
    if (t.problem) panel.append(make('p', { class: 'couch-problem', role: 'alert', textContent: t.problem }));
    if (keyed === guest.pad) queueMicrotask(() => {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    return panel;
  };
  const controlsPanel = (guest: CouchGuest, n: number): HTMLElement => {
    const list = make('div', { class: 'couch-controls-list', id: `couch-controls-${n}` });
    CONTROL_ROWS.forEach((row, k) => {
      const less = make('button', { type: 'button', class: 'couch-step', textContent: '‹', title: `Less ${CONTROL_LABELS[row].toLowerCase()}` });
      const more = make('button', { type: 'button', class: 'couch-step', textContent: '›', title: `More ${CONTROL_LABELS[row].toLowerCase()}` });
      const at = (b: number) => () => {
        state = { ...state, guests: state.guests.map((g) => (g.pad === guest.pad ? { ...g, panel: k } : g)) };
        press(guest.pad, b);
      };
      less.addEventListener('click', at(PAD.left));
      more.addEventListener('click', at(PAD.right));
      const line = make('div', { class: `couch-control${guest.panel === k ? ' on' : ''}` }, make('span', { class: 'couch-control-name', textContent: CONTROL_LABELS[row] }), less, make('b', { class: 'couch-control-value', textContent: controlText(guest.controls, row) }), more);
      line.dataset.row = row;
      if (row === 'rumble') {
        const t = make('button', { type: 'button', class: 'couch-rename link couch-test', textContent: 'Test', title: 'A short rumble on this controller' });
        t.addEventListener('click', at(PAD.a));
        // (Beside the line's name, so the row keeps its four columns.)
        line.querySelector('.couch-control-name')!.append(t);
      }
      list.append(line);
    });
    const done = make('button', { type: 'button', class: 'couch-rename link', textContent: 'Done' });
    done.addEventListener('click', () => press(guest.pad, PAD.b));
    const said = tests.get(guest.pad);
    const note = make('p', { class: 'couch-test-note', id: `couch-test-${n}`, role: 'status', textContent: said && said.until > performance.now() ? said.text : '' });
    return make(
      'div',
      { class: 'couch-panel' },
      make('small', { class: 'couch-device couch-pad-name', textContent: padLabel(guest.pad) }),
      list,
      note,
      make('small', { class: 'couch-device', textContent: '↑↓ line · ←→ change · A on Vibration: test · B done' }),
      done,
    );
  };
  /** A card's character picker: the section chips (their LB / RB), then the section's portraits (theirs lit, other players' greyed). */
  const picker = (guest: CouchGuest, n: number): HTMLElement => {
    const i = state.guests.indexOf(guest);
    const secs = pickSections(state, i, ctx());
    const { sec, at } = guest.picking!;
    const others = [d.look, ...state.guests.filter((g) => g !== guest).map((g) => g.look)];
    const move = (k: number, a: number) => {
      state = { ...state, guests: state.guests.map((g) => (g.pad === guest.pad ? { ...g, picking: { sec: k, at: a } } : g)) };
    };
    const chips = make('div', { class: 'couch-pick-chips' });
    secs.forEach((x, k) => {
      const c = make('button', { type: 'button', class: `couch-pick-chip${k === sec ? ' on' : ''}`, textContent: x.label, title: `${x.label}: ${x.looks.length}` });
      c.addEventListener('click', () => {
        move(k, 0);
        draw();
      });
      chips.append(c);
      if (k === sec) queueMicrotask(() => c.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    });
    const tiles = make('div', { class: 'couch-pick-grid', id: `couch-pick-${n}` });
    let lit: HTMLElement | null = null;
    (secs[sec]?.looks ?? []).forEach((look, k) => {
      const off = others.includes(look);
      const t = make('button', { type: 'button', class: `couch-pick-tile${k === at ? ' on' : ''}${look === guest.look ? ' mine' : ''}${off ? ' taken' : ''}`, title: `${d.lookName(look)}${off ? ' (another player has them)' : ''}`, disabled: off }, pic(look));
      t.dataset.look = look;
      t.addEventListener('click', () => {
        move(sec, k);
        press(guest.pad, PAD.a);
      });
      if (k === at) lit = t;
      tiles.append(t);
    });
    const under = secs[sec]?.looks[at];
    if (lit) queueMicrotask(() => (lit as HTMLElement | null)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
    const back = make('button', { type: 'button', class: 'couch-rename link', textContent: 'Back' });
    back.addEventListener('click', () => press(guest.pad, PAD.b));
    return make(
      'div',
      { class: 'couch-picker' },
      chips,
      tiles,
      make('b', { class: 'couch-pick-name', textContent: under ? `${d.lookName(under)}${others.includes(under) ? ' · taken' : ''}` : '' }),
      make('small', { class: 'couch-device', textContent: 'D-pad move · LB / RB section · A choose · B back' }),
      back,
    );
  };
  /** A card's per-gun sights: each gun that takes more than one, with the sight they carry on it (theirs marked). */
  const gunsPanel = (guest: CouchGuest, n: number): HTMLElement => {
    const list = make('div', { class: 'couch-guns-list', id: `couch-guns-${n}` });
    const all = guns;
    if (!all) list.append(gunsMissing ? make('p', { class: 'couch-wait', role: 'alert', textContent: 'The guns did not load. Check your connection and open this list again, or load the game anew.' }) : make('p', { class: 'couch-wait', textContent: 'Loading the guns…' }));
    let lit: HTMLElement | null = null;
    (all ?? []).forEach((gun, k) => {
      const sight = gunSight(guest, gun, p1Picks);
      const name = gun.choices.find((c) => c.id === sight)?.name ?? sight;
      const mine = !!guest.picks?.[gun.id];
      const at = (b: number) => () => {
        state = { ...state, guests: state.guests.map((g) => (g.pad === guest.pad ? { ...g, guns: k } : g)) };
        press(guest.pad, b);
      };
      const less = make('button', { type: 'button', class: 'couch-step', textContent: '‹', title: `Previous sight on the ${gun.name}` });
      const more = make('button', { type: 'button', class: 'couch-step', textContent: '›', title: `Next sight on the ${gun.name}` });
      less.addEventListener('click', at(PAD.left));
      more.addEventListener('click', at(PAD.right));
      const own = sight === gun.choices[0]!.id;
      const line = make('div', { class: `couch-control couch-gun${guest.guns === k ? ' on' : ''}${mine ? ' mine' : ''}${own ? ' own' : ''}`, title: own ? `${gun.name}: its own sight` : gun.name }, make('span', { class: 'couch-control-name', textContent: gun.name }), less, make('b', { class: 'couch-control-value', textContent: name }), more);
      line.dataset.gun = gun.id;
      if (guest.guns === k) lit = line;
      list.append(line);
    });
    if (lit) queueMicrotask(() => (lit as HTMLElement | null)?.scrollIntoView({ block: 'nearest' }));
    const done = make('button', { type: 'button', class: 'couch-rename link', textContent: 'Done' });
    done.addEventListener('click', () => press(guest.pad, PAD.b));
    return make('div', { class: 'couch-panel' }, list, make('small', { class: 'couch-device', textContent: '↑↓ gun · LB / RB five · ←→ sight · B done' }), done);
  };
  const key = (pad: number, at: number, label: string, cur: number, off = false): HTMLElement => {
    const b = make('button', { type: 'button', class: `couch-key${at === cur ? ' on' : ''}${label.length > 1 ? ' wide' : ''}`, textContent: label, disabled: off });
    b.dataset.at = String(at);
    b.addEventListener('click', () => {
      state = pointKey(state, pad, at);
      press(pad, PAD.a);
    });
    return b;
  };
  const draw = () => {
    if (gunsOpen() && !gunsUp && gunsMissing) askGuns();
    gunsUp = gunsOpen();
    const pads = standardPads();
    const free = pads.filter((p) => p !== state.p1Pad && !state.guests.some((g) => g.pad === p));
    const cards: HTMLElement[] = [];
    // Player 1: who opened the screen.
    cards.push(
      make(
        'div',
        { class: 'couch-card seated', id: 'couch-card-1' },
        make('h3', { textContent: 'Player 1' }),
        pic(d.look),
        make('b', { class: 'couch-name', textContent: d.name }),
        make('span', { class: 'couch-look', textContent: d.lookName(d.look) }),
        make('small', { class: 'couch-device', textContent: state.p1Pad === null ? 'Keyboard and mouse' : `${padLabel(state.p1Pad)} · and the keyboard` }),
      ),
    );
    for (let i = 1; i < COUCH_CARDS; i++) {
      const id = `couch-card-${i + 1}`;
      const guest = state.guests[i - 1];
      if (i >= couchMaxHere()) {
        cards.push(make('div', { class: 'couch-card later', id }, make('h3', { textContent: `Player ${i + 1}` }), make('p', { class: 'couch-wait', textContent: 'Three and four players need a screen of 1280 × 720 or more' })));
        continue;
      }
      if (!guest) {
        const open = i === state.guests.length + 1;
        const join = make('p', { class: 'couch-wait', textContent: !open ? 'Waiting for the player before' : free.length ? 'Press A on your controller to join' : 'Connect a controller, then press A on it' });
        cards.push(make('div', { class: `couch-card open${free.length && open ? ' ready' : ''}`, id }, make('h3', { textContent: `Player ${i + 1}` }), make('span', { class: 'couch-plus', textContent: '+' }), join));
        continue;
      }
      if (guest.typing) {
        cards.push(make('div', { class: 'couch-card seated typing', id }, make('h3', { textContent: `Player ${i + 1}: name` }), keyboard(guest, i + 1)));
        continue;
      }
      if (guest.picking) {
        cards.push(make('div', { class: 'couch-card seated picking', id }, make('h3', { textContent: `${guest.name}: character` }), picker(guest, i + 1)));
        continue;
      }
      if (guest.guns !== undefined) {
        cards.push(make('div', { class: 'couch-card seated panel', id }, make('h3', { textContent: `${guest.name}: sights per gun` }), gunsPanel(guest, i + 1)));
        continue;
      }
      if (guest.panel !== undefined) {
        cards.push(make('div', { class: 'couch-card seated panel', id }, make('h3', { textContent: `${guest.name}: controls` }), controlsPanel(guest, i + 1)));
        continue;
      }
      const step = (label: string, title: string, row: CouchGuest['row'], dir: 1 | -1) => {
        const b = make('button', { type: 'button', class: 'couch-step', title, textContent: label });
        b.addEventListener('click', () => {
          const g = () => state.guests.find((x) => x.pad === guest.pad);
          if (g()?.ready) return;
          for (let k = 0; k < 4 && g() && g()!.row !== row; k++) press(guest.pad, PAD.down);
          press(guest.pad, dir < 0 ? PAD.left : PAD.right);
        });
        return b;
      };
      const rename = make('button', { type: 'button', class: 'couch-rename link', textContent: 'Rename' });
      const controls = make('button', { type: 'button', class: 'couch-rename link couch-controls', textContent: 'Controls' });
      controls.addEventListener('click', () => press(guest.pad, PAD.x));
      const ready = make('button', { type: 'button', class: `couch-ready${guest.ready ? ' on' : ''}`, textContent: guest.ready ? 'Ready ✓' : 'Ready' });
      ready.addEventListener('click', () => {
        if (guest.ready) press(guest.pad, PAD.b);
        else {
          state = couchHold(state, guest.pad);
          draw();
        }
      });
      const leave = make('button', { type: 'button', class: 'couch-leave', textContent: 'Leave' });
      // Their Sights line opens their per-gun list (a tap of A on that line does too).
      const own = guns ? ownPicks(guest, guns, p1Picks) : Object.keys(guest.picks ?? {}).length;
      const sightBtn = make('button', { type: 'button', class: 'couch-look-name link couch-sight-name', textContent: `Sights: ${sightName(guest.sight)}${own ? ` · ${own} by gun` : ''}`, title: "Their loadout: this sight on every gun that takes it, each gun's own, or Player 1's picks; tap A here for each gun's" });
      sightBtn.addEventListener('click', () => {
        state = openGuns(state, guest.pad);
        draw();
      });
      // The character's name opens their picker (a tap of A on that line does too).
      const lookBtn = make('button', { type: 'button', class: 'couch-look-name link', textContent: d.lookName(guest.look), title: 'Choose a character (tap A on this line)' });
      lookBtn.addEventListener('click', () => {
        state = openPicker(state, guest.pad, ctx());
        draw();
      });
      rename.addEventListener('click', () => {
        keyed = guest.pad;
        press(guest.pad, PAD.y);
      });
      leave.addEventListener('click', () => press(guest.pad, PAD.b));
      cards.push(
        make(
          'div',
          { class: `couch-card seated${guest.ready ? ' ready-on' : ''}`, id },
          make('h3', { textContent: `Player ${i + 1}` }),
          pic(guest.look),
          make('span', { class: `couch-row couch-who${guest.row === 'who' ? ' on' : ''}` }, step('‹', 'Previous saved guest', 'who', -1), make('b', { class: 'couch-name', textContent: guest.name }), step('›', 'Next saved guest', 'who', 1)),
          make('small', { class: 'couch-kind', textContent: guest.id ? 'Saved guest' : 'New guest' }),
          make('span', { class: `couch-row couch-look${guest.row === 'look' ? ' on' : ''}` }, step('‹', 'Previous character (their LB)', 'look', -1), lookBtn, step('›', 'Next character (their RB)', 'look', 1)),
          ...(classIds.length ? [make('span', { class: `couch-row couch-class${guest.row === 'class' ? ' on' : ''}` }, step('‹', 'Previous class', 'class', -1), make('span', { textContent: className(guest.cls) }), step('›', 'Next class', 'class', 1))] : []),
          make('span', { class: `couch-row couch-sight${guest.row === 'sight' ? ' on' : ''}` }, step('‹', 'Previous sight', 'sight', -1), sightBtn, step('›', 'Next sight', 'sight', 1)),
          make('small', { class: 'couch-device', textContent: guest.ready ? `${padLabel(guest.pad)} · ready · B to change` : `${padLabel(guest.pad)} · ↑↓ line · ←→ change · A on character or sights: choose · Y rename · X controls · hold A ready · B leave` }),
          make('span', { class: 'couch-acts' }, ready, rename, controls, leave),
        ),
      );
    }
    // Three or four seated: smaller cards, the portrait beside the lines, so the four fit a 1280 × 720 screen.
    grid.classList.toggle('many', state.guests.length >= 2);
    grid.replaceChildren(...cards);
    const n = state.guests.length + 1;
    go.textContent = n > 1 ? `Continue · ${n} players` : 'Continue · just me';
    go.disabled = state.guests.some((g) => g.typing || g.panel !== undefined || g.picking || g.guns !== undefined);
    const waiting = state.guests.map((g, k) => (g.ready ? null : `Player ${k + 2}`)).filter(Boolean);
    root.querySelector('#couch-waiting')!.textContent = waiting.length ? `${waiting.join(' and ')}: hold A on your controller when ready` : state.guests.length ? 'Everyone is ready' : '';
    root.dataset.ready = String(allReady(state));
    root.dataset.players = String(n);
  };
  const press = (pad: number, button: number) => {
    const r = couchPress(state, pad, button, ctx());
    if (r.state !== state) {
      // A rename or Forget is kept at once.
      if (r.state.saved !== state.saved) saveGuests(d.account, r.state.saved);
      if (!r.state.guests.some((g) => g.pad === keyed && g.typing)) keyed = null;
      state = r.state;
      draw();
    }
    if (r.act === 'go' || r.act === 'wait') finish();
    else if (r.act === 'test') test(pad);
  };

  // The controllers, read every frame while the screen is up: a button counts as it goes down (one held from the
  // menu before doesn't). Player 1's controller is the menu's (frontEnd.ts onPad) and is skipped here.
  const held = new Map<number, Set<number>>();
  /**
   * When each controller's A went down (for the hold to be ready), whether this hold already counted, and whether
   * letting it go first is a tap (pressed on their character line, nothing open: their picker).
   */
  const aDown = new Map<number, { at: number; done: boolean; tap: boolean }>();
  const tapOk = (pad: number) => {
    const g = state.guests.find((x) => x.pad === pad);
    return !!g && (g.row === 'look' || g.row === 'sight') && !g.ready && !g.typing && g.panel === undefined && !g.picking && g.guns === undefined;
  };
  const seatedNow = (pad: number) => state.guests.some((g) => g.pad === pad);
  const watched = [PAD.a, PAD.b, PAD.x, PAD.y, PAD.lb, PAD.rb, PAD.up, PAD.down, PAD.left, PAD.right, PAD.start];
  let seen = new Set<number>();
  let frames = 0;
  let attached = false;
  // A controller the browser says went, or another at its index (by name), is gone even if one is back there by the
  // next poll: its guest leaves, and a controller there now starts as a new one, never Ready (GPT audit I03).
  const dropped = new Set<number>();
  const names = new Map<number, string>();
  const offDrop = new AbortController();
  window.addEventListener('gamepaddisconnected', (e) => dropped.add(e.gamepad.index), { signal: offDrop.signal });
  const tick = () => {
    // (Until the menu puts it on the page, then while it stays there.)
    if (root.isConnected) attached = true;
    else if (attached || ++frames > 600) return offDrop.abort();
    requestAnimationFrame(tick);
    if (!attached) return;
    const now = new Set<number>();
    const pads = navigator.getGamepads?.() ?? [];
    for (const i of padsGone(pads, names, dropped)) dropped.add(i);
    for (const i of dropped) {
      held.delete(i);
      aDown.delete(i);
      names.delete(i);
    }
    for (const g of pads) {
      if (!g?.connected || g.mapping !== 'standard' || dropped.has(g.index)) continue;
      now.add(g.index);
      names.set(g.index, g.id);
      const was = held.get(g.index);
      const down = new Set(watched.filter((b) => g.buttons[b]?.pressed));
      held.set(g.index, down);
      // (A controller's first frame here only notes what is held.)
      if (!was) continue;
      // Held A: ready (not the press that sat them down: a hold counts from a press made seated).
      const t = performance.now();
      if (!down.has(PAD.a)) {
        const a = aDown.get(g.index);
        aDown.delete(g.index);
        if (a && !a.done && a.tap) {
          const next = couchTap(state, g.index, ctx());
          if (next !== state) {
            state = next;
            draw();
          }
        }
      } else if (!was.has(PAD.a)) aDown.set(g.index, { at: t, done: !seatedNow(g.index), tap: tapOk(g.index) });
      for (const b of down) if (!was.has(b)) press(g.index, b);
      const hold = aDown.get(g.index);
      if (hold && !hold.done && t - hold.at >= READY_HOLD_MS) {
        hold.done = true;
        const next = couchHold(state, g.index);
        if (next !== state) {
          state = next;
          draw();
        }
      }
    }
    // A controller gone: its player leaves; one come: the cards say so.
    const gone = state.guests.filter((g) => !now.has(g.pad));
    if (gone.length) {
      state = { ...state, guests: state.guests.filter((g) => now.has(g.pad)) };
      draw();
    } else if (now.size !== seen.size || [...now].some((p) => !seen.has(p))) draw();
    for (const p of [...held.keys()]) if (!now.has(p)) held.delete(p);
    for (const p of [...names.keys()]) if (!now.has(p)) names.delete(p);
    dropped.clear();
    seen = now;
  };
  draw();
  requestAnimationFrame(tick);
  return { root, go: finish, state: () => state };
}
