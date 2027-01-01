import { isGunItemPick } from '@tiletrigger/shared';

/**
 * Your optic choice per gun (docs/GUNPLAY_SPEC.md §15, "Optic choice"; Profile → Favourite loadout → Optics, and the
 * pause menu's Settings → Optic for the gun in hand): weapon ID → optic kind, only for guns not on their default.
 * Kept in this browser. It goes to the match in `hello` and, when changed mid-match, in the `optics` message
 * (docs/MULTIPLAYER_PROTOCOL.md section 27); the host checks each against the optics table (shared sim/opticChoice.ts).
 *
 * The menu reads and writes it, so nothing here loads the optics table: which gun may take which optic is the
 * table's (game/optics.ts, loaded with the match's view and by the profile's picker when it opens).
 */
const KEY = 'tiletrigger.optics';
/** Most picks this browser keeps (a guard on what storage holds: 78 are possible, sights and attachments). */
const MAX = 256;
/** Most picks a host or the account takes in one list (shared net/clientMessages.ts opticShape): a longer one is refused whole. */
export const PICKS_SENT = 64;

let cache: Record<string, string> | null = null;
const listeners = new Set<(op: Readonly<Record<string, string>>) => void>();

function load(): Record<string, string> {
  if (cache) return cache;
  let raw: unknown = null;
  try {
    raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    raw = null;
  }
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, MAX)) if (/^[a-z][a-z0-9_.-]{0,47}$/.test(k) && typeof v === 'string' && /^[a-z0-9]{1,12}$/.test(v)) out[k] = v;
  }
  return (cache = out);
}

/** Your choices now (a copy): weapon ID → optic kind. */
export const myOptics = (): Record<string, string> => ({ ...load() });

/** Your choices now, read-only and not copied (read every tick: client prediction's attachments). */
export const myOpticsNow = (): Readonly<Record<string, string>> => load();

/** Your choice for one gun (undefined: its default). */
export const myOpticFor = (weapon: string): string | undefined => load()[weapon];

/** Pick `kind` for `weapon`, or its default (null, or the default's own kind: no entry is kept for it). */
export function setMyOptic(weapon: string, kind: string | null, defaultKind?: string): void {
  const next = { ...load() };
  // (The newest pick stands last: picksToSend.)
  delete next[weapon];
  if (kind && kind !== defaultKind) next[weapon] = kind;
  if (next[weapon] === load()[weapon]) return;
  cache = next;
  used = null;
  try {
    if (Object.keys(next).length) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: this page only.
  }
  for (const cb of listeners) cb(next);
}

/**
 * Take a whole list as yours (your account's picks, read as you sign in: careerStats.ts syncOptics). Listeners are told
 * unless `quiet`.
 */
export function replaceMyOptics(op: Readonly<Record<string, string>>, quiet = false): void {
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(op).slice(0, MAX)) if (/^[a-z][a-z0-9_.-]{0,47}$/.test(k) && /^[a-z0-9]{1,12}$/.test(v)) next[k] = v;
  cache = next;
  used = null;
  try {
    if (Object.keys(next).length) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: this page only.
  }
  if (!quiet) for (const cb of listeners) cb(next);
}

/** Told of every change (the session sends it to the host); returns the unsubscribe. */
export function onOpticsChange(cb: (op: Readonly<Record<string, string>>) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/**
 * What of `op` one list of a host's or the account's holds: all of it, or its PICKS_SENT newest, the sights and attachments
 * every version knows before the gun items (the rest stays in this browser).
 */
export function picksToSend(op: Readonly<Record<string, string>>): Record<string, string> {
  const all = Object.entries(op);
  const known = all.filter(([k, v]) => !isGunItemPick(k, v)).slice(-PICKS_SENT);
  const items = all.filter(([k, v]) => isGunItemPick(k, v));
  const taken = new Set([...known, ...items.slice(Math.max(0, items.length - (PICKS_SENT - known.length)))].map(([k]) => k));
  return Object.fromEntries(all.filter(([k]) => taken.has(k)));
}

/** A host's fields for the picks `op`: `op`, and `op2` with the newest of what had no room there (older hosts ignore it). */
export function picksMessage(op: Readonly<Record<string, string>>): { op: Record<string, string>; op2?: Record<string, string> } {
  const first = picksToSend(op);
  const rest = picksToSend(Object.fromEntries(Object.entries(op).filter(([k]) => !(k in first))));
  return { op: first, ...(Object.keys(rest).length ? { op2: rest } : {}) };
}

/** `hello`'s fields: the picks you use, or nothing when every gun is on its default. */
export function opticsHello(): { op?: Record<string, string>; op2?: Record<string, string> } {
  return Object.keys(usedPicks()).length ? picksMessage(usedPicks()) : {};
}

/**
 * The gun items (shared net/gunItems.ts: stocks, charms, finishes, the compact scope) are off until their pages and
 * rewards are in (owner, 2026-12-28): `?gunitems=1`, or `tiletrigger.gunitems` = 1 in this browser's storage, turns them
 * on; `all`, on with every one open. Off, nothing of them is drawn on anybody or sent; the picks stay in your list.
 */
export function gunItemsOn(): false | 'earned' | 'all' {
  if (itemsOn !== undefined) return itemsOn;
  let v: string | null = null;
  try {
    v = new URLSearchParams((globalThis as { location?: { search: string } }).location?.search ?? '').get('gunitems') ?? localStorage.getItem('tiletrigger.gunitems');
  } catch {
    // No page or no storage: off.
  }
  return (itemsOn = v === 'all' ? 'all' : v === '1' ? 'earned' : false);
}
let itemsOn: false | 'earned' | 'all' | undefined;

/** What of a list is open to you, by your career (careerStats.ts gives it; until then no gun item is). */
let openOf: (op: Readonly<Record<string, string>>) => Readonly<Record<string, string>> = withoutItems;
export function setPicksRule(rule: typeof openOf): void {
  openOf = rule;
  used = null;
}
function withoutItems(op: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  return Object.fromEntries(Object.entries(op).filter(([k, v]) => !isGunItemPick(k, v)));
}

/** `op` as it is used: without gun items while they are off, and without those you haven't earned. */
export function usedOf(op: Readonly<Record<string, string>>): Readonly<Record<string, string>> {
  if (!Object.entries(op).some(([k, v]) => isGunItemPick(k, v))) return op;
  const on = gunItemsOn();
  return on === 'all' ? op : on ? openOf(op) : withoutItems(op);
}

/** Your picks as they are used: drawn on your guns, played with, sent to a host. Kept, as it is read every tick. */
export const usedPicks = (): Readonly<Record<string, string>> => (used ??= usedOf(load()));
let used: Readonly<Record<string, string>> | null = null;

/** Your career changed: an item it opens is used from now on (the listeners hear of it as of a pick). */
export function picksRuleChanged(): void {
  const was = used;
  used = null;
  if (!was) return;
  const now = usedPicks();
  if (Object.keys(now).length !== Object.keys(was).length || Object.keys(now).some((k) => now[k] !== was[k])) for (const cb of listeners) cb(load());
}

/** Tests: forget the cached copy (storage read again). */
export function resetOpticPrefsCache(): void {
  cache = null;
  used = null;
  itemsOn = undefined;
}
