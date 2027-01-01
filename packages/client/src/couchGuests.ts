/**
 * Split screen's saved guests (docs/SPLIT_SCREEN.md section 3, "The couch screen"; owner, 2026-12-13: "save guests
 * preferences with the main user", "edit the names for splitscreen guests"): the players who have sat next to seat 1
 * before, each with a name and a character, newest first. Kept with seat 1: signed in, on their account (the hub's
 * profile `guests`, shared net/profile.ts guestsShape), so every browser they sign in on has them, and in this browser
 * under the account; signed out, in this browser's own list. An older hub keeps them in the browser only.
 *
 * The on-screen keyboard a guest types their name on with their controller is here too (`typeKey`), pure and unit
 * tested (test/couchGuests.test.ts).
 */
import { PAD } from './inputMode.ts';
import { currentAccount } from './account.ts';
import { cachedProfile, saveProfile } from './profile.ts';
import { updateLineupSeat, type CouchSeat } from './couchSeats.ts';
import { shoulderPrefs, type ShoulderPrefs } from './game/shoulder.ts';

/** A guest's sight choices (Loadout on their card; shared net/profile.ts GUEST_SIGHTS), in the card's order: none first, each gun's own. */
export const SIGHT_CHOICES: readonly { id: string | undefined; name: string }[] = [
  { id: undefined, name: "Each gun's own" },
  { id: 'reddot', name: 'Red dot' },
  { id: 'holo', name: 'Holographic' },
  { id: 'x2', name: '2× optic' },
  { id: 'irons', name: 'Iron sights' },
  { id: 'p1', name: "Player 1's picks" },
];

/** A guest's own picks per gun, checked (weapon id → optic kind, the newest 64), or null when there are none. */
export function gunPicks(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(-64)) if (/^[a-z][a-z0-9_.-]{0,47}$/.test(k) && typeof v === 'string' && /^[a-z0-9_]{1,12}$/.test(v)) out[k] = v;
  return Object.keys(out).length ? out : null;
}

/** A sight choice's name, or null when it isn't one. */
export const sightName = (id: string | undefined): string | null => SIGHT_CHOICES.find((c) => c.id === id)?.name ?? null;

export interface GuestRecord {
  id: string;
  name: string;
  /** Their character, when they picked one. */
  look?: string;
  /** The class they start as where classes are in play (a CLASS_IDS id). */
  cls?: string;
  /** Their controller settings. */
  controls?: GuestControls;
  /** Their sight on every gun that takes it (GUEST_SIGHTS: an optic kind, or `p1`, Player 1's picks); absent: each gun's own. */
  sight?: string;
  /** Their own sight for a gun (weapon id → optic kind), over `sight` (the per-gun list on their card). */
  picks?: Record<string, string>;
}

/** A guest's controller settings (the second player's own, game/mousePrefs.ts SeatStickPrefs, aim assist and rumble). */
export interface GuestControls {
  /** Look speed (the right stick), and aim speed (aiming down the sights). */
  look: number;
  aim: number;
  /** The sticks' dead zone. */
  deadzone: number;
  invert: boolean;
  /** Aim assist: auto, off, low, standard, high (game/aimAssist.ts). */
  assist: string;
  /** Their controller vibrates. */
  rumble: boolean;
  /** Their third-person camera's shoulder (game/shoulder.ts); absent: the seat's. */
  shoulder?: ShoulderPrefs;
}

export const ASSIST_CHOICES = ['auto', 'off', 'low', 'standard', 'high'] as const;
export const ASSIST_LABELS: Record<string, string> = { auto: 'Auto', off: 'Off', low: 'Low', standard: 'Standard', high: 'High' };

/** A guest's controls from what was saved (`raw`), each clamped as the first player's are; anything missing is `from`'s. */
export function guestControls(raw: unknown, from: GuestControls): GuestControls {
  const p = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100 : d);
  return {
    look: num(p.look, 0.2, 3, from.look),
    aim: num(p.aim, 0.2, 3, from.aim),
    deadzone: num(p.deadzone, 0.05, 0.3, from.deadzone),
    invert: typeof p.invert === 'boolean' ? p.invert : from.invert,
    assist: typeof p.assist === 'string' && (ASSIST_CHOICES as readonly string[]).includes(p.assist) ? p.assist : from.assist,
    rumble: typeof p.rumble === 'boolean' ? p.rumble : from.rumble,
    ...(p.shoulder && typeof p.shoulder === 'object' ? { shoulder: shoulderPrefs(p.shoulder) } : from.shoulder ? { shoulder: from.shoulder } : {}),
  };
}

/**
 * A guest's controls changed in the match (their pause menu: stick settings, aim assist): kept on their record too,
 * so the next time they sit down they have them.
 */
export function rememberSeatControls(index: number, patch: Partial<GuestControls>): void {
  const seat = updateLineupSeat(index, {});
  if (!seat?.guest) return;
  const controls = guestControls({ ...seat.controls, ...patch }, DEFAULT_CONTROLS);
  updateLineupSeat(index, { controls });
  const account = currentAccount()?.sub ?? null;
  const list = loadGuests(account);
  const at = list.findIndex((g) => g.id === seat.guest);
  if (at < 0) return;
  list[at] = { ...list[at]!, controls };
  saveGuests(account, list);
}

/**
 * A guest's sights changed in their own pause menu (Loadout…): their whole picks list for the match (`op`, sights
 * and attachments) kept on their record as their own picks (over their Sights line), and on this match's lineup.
 */
export function rememberSeatPicks(index: number, op: Readonly<Record<string, string>>): void {
  const seat = updateLineupSeat(index, {});
  if (!seat?.guest) return;
  const picks = gunPicks(op) ?? undefined;
  updateLineupSeat(index, { picks });
  const account = currentAccount()?.sub ?? null;
  const list = loadGuests(account);
  const at = list.findIndex((g) => g.id === seat.guest);
  if (at < 0) return;
  const { picks: _, ...rest } = list[at]!;
  list[at] = picks ? { ...rest, picks } : rest;
  saveGuests(account, list);
}

/** The controls panel's lines, in order: what each is, and a step of it (`dir` ±1). */
export const CONTROL_ROWS = ['look', 'aim', 'deadzone', 'invert', 'assist', 'rumble'] as const;
export type ControlRow = (typeof CONTROL_ROWS)[number];
export const CONTROL_LABELS: Record<ControlRow, string> = { look: 'Look speed', aim: 'Aim speed', deadzone: 'Dead zone', invert: 'Invert look', assist: 'Aim assist', rumble: 'Vibration' };

export function stepControl(c: GuestControls, row: ControlRow, dir: 1 | -1): GuestControls {
  const r = (v: number) => Math.round(v * 100) / 100;
  switch (row) {
    case 'look':
    case 'aim':
      return { ...c, [row]: r(Math.min(3, Math.max(0.2, c[row] + dir * 0.1))) };
    case 'deadzone':
      return { ...c, deadzone: r(Math.min(0.3, Math.max(0.05, c.deadzone + dir * 0.01))) };
    case 'invert':
      return { ...c, invert: !c.invert };
    case 'rumble':
      return { ...c, rumble: !c.rumble };
    case 'assist': {
      const at = Math.max(0, ASSIST_CHOICES.indexOf(c.assist as (typeof ASSIST_CHOICES)[number]));
      return { ...c, assist: ASSIST_CHOICES[(at + dir + ASSIST_CHOICES.length) % ASSIST_CHOICES.length]! };
    }
  }
}

/** A control's value as the panel shows it. */
export function controlText(c: GuestControls, row: ControlRow): string {
  if (row === 'invert' || row === 'rumble') return c[row] ? 'On' : 'Off';
  if (row === 'assist') return ASSIST_LABELS[c.assist] ?? c.assist;
  if (row === 'deadzone') return `${Math.round(c.deadzone * 100)}%`;
  return `${c[row].toFixed(1)}×`;
}

/** Controls a guest has before they change any (the game's own defaults for a controller). */
export const DEFAULT_CONTROLS: GuestControls = { look: 1, aim: 1, deadzone: 0.15, invert: false, assist: 'auto', rumble: true };

/** A guest name's longest. */
export const GUEST_NAME_MAX = 16;
/** Guests kept (the oldest goes first). */
export const GUESTS_KEPT = 8;

const KEY = 'tiletrigger.couchGuests';

/** Where seat 1's guests are kept: their account's list, or this browser's. */
export const guestsKey = (account: string | null): string => (account ? `${KEY}.${account}` : KEY);

/** A list read back, with anything malformed left out. */
export function parseGuests(raw: string | null): GuestRecord[] {
  let list: unknown;
  try {
    list = JSON.parse(raw ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const out: GuestRecord[] = [];
  for (const g of list) {
    if (!g || typeof g !== 'object') continue;
    const { id, name, look, cls, controls, sight, picks } = g as Record<string, unknown>;
    if (typeof id !== 'string' || !id || typeof name !== 'string' || !name || out.some((o) => o.id === id)) continue;
    out.push({
      id,
      name: name.slice(0, GUEST_NAME_MAX),
      ...(typeof look === 'string' && look ? { look } : {}),
      ...(typeof cls === 'string' && cls ? { cls } : {}),
      ...(controls && typeof controls === 'object' ? { controls: guestControls(controls, DEFAULT_CONTROLS) } : {}),
      ...(typeof sight === 'string' && sightName(sight) ? { sight } : {}),
      ...(gunPicks(picks) ? { picks: gunPicks(picks)! } : {}),
    });
  }
  return out.slice(0, GUESTS_KEPT);
}

export function loadGuests(account: string | null): GuestRecord[] {
  try {
    return parseGuests(localStorage.getItem(guestsKey(account)));
  } catch {
    return [];
  }
}

/**
 * Who sits down on controller `pad` in a running match: the guest who sat here last (the newest saved), as their card on
 * the couch screen has them; nobody saved: a plain Player 2, who isn't kept.
 */
export function newcomer(pad: number, saved: readonly GuestRecord[]): CouchSeat {
  const g = saved[0];
  if (!g) return { pad };
  const { id, name, look, cls, controls, sight, picks } = g;
  return { pad, guest: id, name, ...(look ? { look } : {}), ...(cls ? { cls } : {}), ...(controls ? { controls: { ...controls } } : {}), ...(sight ? { sight } : {}), ...(picks ? { picks: { ...picks } } : {}) };
}

export function saveGuests(account: string | null, list: readonly GuestRecord[]): void {
  keep(account, list);
  // Signed in as that account: on the account too.
  if (account && currentAccount()?.sub === account) void saveProfile({ guests: list.slice(0, GUESTS_KEPT).map((g) => ({ ...g })) }).catch(() => undefined);
}

function keep(account: string | null, list: readonly GuestRecord[]): void {
  try {
    localStorage.setItem(guestsKey(account), JSON.stringify(list.slice(0, GUESTS_KEPT)));
  } catch {
    // (Storage off: they're kept for this visit only.)
  }
}

/**
 * As you sign in (careerStats.ts, with optic picks and keys): the account's guests are yours in this browser; an
 * account with none takes this browser's (the account's own list, else the signed-out one). An older hub: nothing.
 */
export function syncGuests(): void {
  const who = currentAccount();
  const p = who ? cachedProfile() : null;
  if (!who || !p?.guests) return;
  if (p.guests.length) return keep(who.sub, p.guests);
  const mine = loadGuests(who.sub);
  const here = mine.length ? mine : loadGuests(null);
  if (!here.length) return;
  keep(who.sub, here);
  void saveProfile({ guests: here.map((g) => ({ ...g })) }).catch(() => undefined);
}

/** Why a typed name can't be a guest's, or null: it can. `filtered`: the chat's name filter (net/chat.ts nameFiltered). */
export function guestNameProblem(name: string, filtered: (name: string) => boolean): string | null {
  const t = tidyName(name);
  if (!t) return 'Type a name';
  if (filtered(t)) return "That name isn't allowed";
  return null;
}

/** A name as kept: no control characters, single spaces, trimmed, at most GUEST_NAME_MAX. */
export function tidyName(name: string): string {
  // eslint-disable-next-line no-control-regex
  return name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, GUEST_NAME_MAX).trim();
}

/** A new guest's name: "Guest 1", or the next number nobody here has. */
export function newGuestName(names: readonly string[]): string {
  for (let n = 1; ; n++) if (!names.includes(`Guest ${n}`)) return `Guest ${n}`;
}

/** The list after a match: the guests who played first, newest first, then the rest, at most GUESTS_KEPT. */
export function rememberGuests(list: readonly GuestRecord[], played: readonly GuestRecord[]): GuestRecord[] {
  const ids = new Set(played.map((g) => g.id));
  return [...played.map((g) => ({ ...g })), ...list.filter((g) => !ids.has(g.id))].slice(0, GUESTS_KEPT);
}

/** A new guest's id. */
export const guestId = (): string => `g${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

// ---- The on-screen keyboard ----

/** Its keys, row by row; then the row of actions (KEY_ACTIONS). */
export const KEY_ROWS = ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL-', 'ZXCVBNM_.!'] as const;
export const KEY_ACTIONS = ['Space', 'Delete', 'Done', 'Forget'] as const;
const COLS = 10;
const ACTION_AT = KEY_ROWS.length * COLS;

export interface Typing {
  /** The name as typed so far. */
  text: string;
  /** The key the cursor is on: row * 10 + column, then ACTION_AT + the action. */
  at: number;
  /** Why the last Done didn't take, if it didn't. */
  problem?: string;
}

/** The keyboard as it opens on a name. */
export const startTyping = (name: string): Typing => ({ text: name.slice(0, GUEST_NAME_MAX), at: KEY_ACTIONS.indexOf('Done') + ACTION_AT });

/** The key under `at`: a character, or an action. */
export function keyAt(at: number): { char: string } | { action: (typeof KEY_ACTIONS)[number] } {
  if (at >= ACTION_AT) return { action: KEY_ACTIONS[Math.min(KEY_ACTIONS.length - 1, at - ACTION_AT)]! };
  return { char: KEY_ROWS[Math.floor(at / COLS)]![at % COLS]! };
}

/** A letter typed: a capital to start a word, else small. */
function typed(text: string, ch: string): string {
  if (text.length >= GUEST_NAME_MAX) return text;
  const lower = /[A-Z]/.test(ch) && text.length > 0 && !text.endsWith(' ');
  return text + (lower ? ch.toLowerCase() : ch);
}

function moved(at: number, button: number): number {
  const actions = KEY_ACTIONS.length;
  if (at >= ACTION_AT) {
    const k = at - ACTION_AT;
    if (button === PAD.left) return ACTION_AT + ((k + actions - 1) % actions);
    if (button === PAD.right) return ACTION_AT + ((k + 1) % actions);
    // Up: the last row of keys, above this action; down: the top row.
    const col = Math.min(COLS - 1, Math.round(((k + 0.5) * COLS) / actions - 0.5));
    if (button === PAD.up) return (KEY_ROWS.length - 1) * COLS + col;
    if (button === PAD.down) return col;
    return at;
  }
  const r = Math.floor(at / COLS);
  const c = at % COLS;
  if (button === PAD.left) return r * COLS + ((c + COLS - 1) % COLS);
  if (button === PAD.right) return r * COLS + ((c + 1) % COLS);
  const action = ACTION_AT + Math.min(actions - 1, Math.floor((c * actions) / COLS));
  if (button === PAD.up) return r === 0 ? action : at - COLS;
  if (button === PAD.down) return r === KEY_ROWS.length - 1 ? action : at + COLS;
  return at;
}

/** What a press on the keyboard does: the d-pad moves, A presses the key, B deletes, Menu is done, X a space. */
export type KeyResult = { typing: Typing; done?: false; forget?: false } | { typing: Typing; done: true; forget?: false } | { typing: Typing; forget: true; done?: false };

export function typeKey(t: Typing, button: number): KeyResult {
  if (button === PAD.up || button === PAD.down || button === PAD.left || button === PAD.right) return { typing: { text: t.text, at: moved(t.at, button) } };
  if (button === PAD.b) return { typing: { text: t.text.slice(0, -1), at: t.at } };
  if (button === PAD.x) return { typing: { text: spaced(t.text), at: t.at } };
  if (button === PAD.start) return { typing: t, done: true };
  if (button !== PAD.a) return { typing: t };
  const k = keyAt(t.at);
  if ('char' in k) return { typing: { text: typed(t.text, k.char), at: t.at } };
  if (k.action === 'Space') return { typing: { text: spaced(t.text), at: t.at } };
  if (k.action === 'Delete') return { typing: { text: t.text.slice(0, -1), at: t.at } };
  if (k.action === 'Done') return { typing: t, done: true };
  return { typing: t, forget: true };
}

const spaced = (text: string): string => (text && !text.endsWith(' ') && text.length < GUEST_NAME_MAX ? `${text} ` : text);
