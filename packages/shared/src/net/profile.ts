import { readCareer, type Career } from './career.ts';
import { readVouched, type Vouched } from './vouch.ts';
import { cleanEmblemCode } from '../content/emblems.ts';
import { isTitleId } from '../content/titles.ts';
import { claimsOfficial } from './lobby.ts';
import type { CampaignProgress } from '../campaign/progress.ts';
import { nameFiltered } from './chat.ts';
import { CLASS_IDS } from '../content/equipment.generated.ts';
import { opticShape } from './clientMessages.ts';

/**
 * Player profiles (the hub's /api/v1/profile, packages/server/src/profiles.ts):
 * a signed-in player picks a username, unique in Tile Trigger, and a region.
 * The name from their Google account is never shown; their username is their
 * name in every match, marked as a verified account (the hub signs it into the
 * account ticket a host checks). Guests still play under any name they type,
 * marked as guests.
 */

/** Regions, roughly by where people are (the game browser shows games in yours first). */
export const REGIONS = [
  { id: 'na-west', label: 'North America West' },
  { id: 'na-east', label: 'North America East' },
  { id: 'sa', label: 'South America' },
  { id: 'eu', label: 'Europe' },
  { id: 'africa', label: 'Africa' },
  { id: 'me', label: 'Middle East' },
  { id: 'asia-south', label: 'South Asia' },
  { id: 'asia-east', label: 'East Asia' },
  { id: 'oceania', label: 'Oceania' },
] as const;
export type Region = (typeof REGIONS)[number]['id'];

export const isRegion = (v: unknown): v is Region => typeof v === 'string' && REGIONS.some((r) => r.id === v);
export const regionLabel = (id: string | null | undefined): string => REGIONS.find((r) => r.id === id)?.label ?? 'Unknown region';

const WEST = /^America\/(Los_Angeles|Vancouver|Tijuana|Phoenix|Denver|Boise|Edmonton|Anchorage|Juneau|Sitka|Yakutat|Nome|Whitehorse|Dawson|Hermosillo|Mazatlan|Chihuahua)|^Pacific\/Honolulu|^US\/(Pacific|Mountain|Arizona|Alaska|Hawaii)/;
const SOUTH = /^America\/(Sao_Paulo|Argentina|Buenos_Aires|Santiago|Bogota|Lima|Caracas|Montevideo|Asuncion|La_Paz|Guayaquil|Recife|Fortaleza|Bahia|Belem|Manaus|Cuiaba|Porto_Velho|Rio_Branco|Paramaribo|Cayenne|Guyana|Punta_Arenas)/;
const MIDDLE_EAST = /^Asia\/(Dubai|Riyadh|Qatar|Bahrain|Kuwait|Muscat|Baghdad|Tehran|Jerusalem|Tel_Aviv|Amman|Beirut|Damascus|Aden|Nicosia)/;
const SOUTH_ASIA = /^Asia\/(Kolkata|Calcutta|Karachi|Dhaka|Colombo|Kathmandu|Thimphu|Kabul)|^Indian\/Maldives/;

/** A first guess at the player's region from their time zone (they can change it). */
export function regionForTimeZone(tz: string): Region {
  if (WEST.test(tz)) return 'na-west';
  if (SOUTH.test(tz)) return 'sa';
  if (/^(America|US|Canada)\//.test(tz)) return 'na-east';
  if (/^Europe\//.test(tz) || /^Atlantic\/(Reykjavik|Canary|Madeira|Faroe)/.test(tz)) return 'eu';
  if (/^Africa\//.test(tz)) return 'africa';
  if (MIDDLE_EAST.test(tz)) return 'me';
  if (SOUTH_ASIA.test(tz)) return 'asia-south';
  if (/^(Australia|Pacific)\//.test(tz)) return 'oceania';
  if (/^Asia\//.test(tz)) return 'asia-east';
  return 'na-east';
}

/** Names a username may not use (any case): the game's and the platform's own, and staff-like words. */
const RESERVED = /^(admin|administrator|mod|moderator|staff|support|system|server|host|owner|dev|developer|guest|player|bot|null|undefined|everyone|here)\d*$/;

/**
 * Why `name` can't be a username, or null when it can: 3–16 characters of
 * letters, digits, _ - and . (starting with a letter or digit), not a
 * reserved word, not claiming to be official.
 */
export function usernameProblem(name: string): string | null {
  if (name.length < 3) return 'at least 3 characters';
  if (name.length > 16) return 'at most 16 characters';
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(name)) return 'letters, numbers, _ - and . only, starting with a letter or number';
  if (RESERVED.test(name.toLowerCase())) return 'that name is reserved';
  if (claimsOfficial(name)) return "names can't claim to be official or ToshiroPlay";
  return null;
}

/** The form usernames are compared in: they are unique whatever the case. */
export const usernameKey = (name: string): string => name.toLowerCase();

export interface Profile {
  /** Null until the player picks one. */
  username: string | null;
  region: Region | null;
  /** Your favourite class (a ClassId): picked for you when you join a match with classes (docs/PLAYER_PROFILES_PLAN.md). */
  favClass: string | null;
  /** Career stats (net/career.ts), summed match by match. */
  career: Career;
  /** Your emblem (content/emblems.ts: "<id>.<colour>"), or null for none. */
  emblem: string | null;
  /** The title you wear (content/titles.ts: one your career has earned), or null. */
  title: string | null;
  /** Phase 4: what other people's hosts counted for you (net/vouch.ts). */
  vouched: Vouched;
  /** Your optic pick per gun (weapon ID → optic kind, only guns not on their default; sim/opticChoice.ts): kept with the account so every browser you sign in on uses them. */
  optics: Record<string, string>;
  /** Your key bindings (client game/keyBindings.ts: action → "key,alt", only actions changed from the defaults): kept with the account so every browser you sign in on uses them. An older hub sends none. */
  keys: Record<string, string>;
  /** Small settings kept with the account (option → value, e.g. `captions: 'dir'`: client game/captionPrefs.ts): every browser you sign in on uses them. An older hub sends none. */
  prefs: Record<string, string>;
  /** Story campaign progress (campaign/progress.ts): the hub merges what a browser sends with what it has (union), so no device's wins are lost. An older hub sends none. */
  campaign: CampaignProgress;
  /**
   * Split screen's saved guests (client couchGuests.ts; docs/SPLIT_SCREEN.md section 3): the players who sat beside
   * you, newest first, each with a name and a character, so every browser you sign in on has them. An older hub sends
   * none (undefined: keep this browser's).
   */
  guests?: ProfileGuest[];
  /**
   * When this account last started fresh (ms, the hub's clock; absent: never, or an older hub): a match played before
   * it doesn't count, and a guest career doesn't move onto a reset account (docs/SAVE_INTEGRITY.md, SV06).
   */
  careerResetAt?: number;
}

/** A saved split-screen guest on the account. */
export interface ProfileGuest {
  id: string;
  name: string;
  look?: string;
  /** The class they start as (a CLASS_IDS id). */
  cls?: string;
  /** Their controller settings (client couchGuests.ts GuestControls). */
  controls?: { look: number; aim: number; deadzone: number; invert: boolean; assist: string; rumble: boolean; shoulder?: { left: boolean; keep: boolean; slide: boolean }; light?: boolean };
  /** The sight they want on every gun that takes it (GUEST_SIGHTS; absent: each gun's own). */
  sight?: string;
  /** Their own sight per gun (weapon id → optic kind), over `sight`. */
  picks?: Record<string, string>;
}

/** A guest's sight for every gun that takes it (an optic kind), or `p1`: the same picks as Player 1's. */
export const GUEST_SIGHTS = ['reddot', 'holo', 'x2', 'irons', 'p1'] as const;

const ASSISTS = ['auto', 'off', 'low', 'standard', 'high'];

/** A guest's controller settings, checked (each in its range); null when any is missing or out of shape. */
function guestControlsShape(raw: unknown): ProfileGuest['controls'] | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const c = raw as Record<string, unknown>;
  const num = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
  if (!num(c.look, 0.2, 3) || !num(c.aim, 0.2, 3) || !num(c.deadzone, 0.05, 0.3) || typeof c.invert !== 'boolean' || typeof c.rumble !== 'boolean' || typeof c.assist !== 'string' || !ASSISTS.includes(c.assist)) return null;
  // (Their third-person camera's shoulder, when they changed it; an older hub leaves it off and the seat's own counts.)
  const s = c.shoulder as Record<string, unknown> | null | undefined;
  const shoulder = s && typeof s === 'object' && typeof s.left === 'boolean' && typeof s.keep === 'boolean' && typeof s.slide === 'boolean' ? { left: s.left, keep: s.keep, slide: s.slide } : undefined;
  return { look: c.look as number, aim: c.aim as number, deadzone: c.deadzone as number, invert: c.invert, assist: c.assist, rumble: c.rumble, ...(typeof c.light === 'boolean' ? { light: c.light } : {}), ...(shoulder ? { shoulder } : {}) };
}

/** Guests kept on an account (the client keeps as many). */
export const PROFILE_GUESTS = 8;
/** A guest name's longest. */
export const GUEST_NAME_LEN = 16;

/**
 * An account's guests, checked: a list of at most PROFILE_GUESTS (a longer one is refused), each an id (`g` and up to 23 letters and digits), a name (no
 * control characters, single spaces, at most GUEST_NAME_LEN, through the chat's name filter: one it masks is left out)
 * maybe a character id, a class, controller settings and a sight (each in range, else left off); repeats and malformed entries left out. Null when it isn't a list or is too long.
 */
export function guestsShape(raw: unknown): ProfileGuest[] | null {
  if (!Array.isArray(raw) || raw.length > PROFILE_GUESTS) return null;
  const out: ProfileGuest[] = [];
  for (const g of raw) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) continue;
    const { id, name, look, cls, controls, sight, picks } = g as Record<string, unknown>;
    if (typeof id !== 'string' || !/^g[a-z0-9]{1,23}$/.test(id) || out.some((o) => o.id === id) || typeof name !== 'string') continue;
    // eslint-disable-next-line no-control-regex
    const clean = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
    if (!clean || clean.length > GUEST_NAME_LEN || nameFiltered(clean)) continue;
    const ctl = guestControlsShape(controls);
    out.push({
      id,
      name: clean,
      ...(typeof look === 'string' && /^[a-z0-9][a-z0-9_.-]{0,47}$/.test(look) ? { look } : {}),
      ...(typeof cls === 'string' && (CLASS_IDS as readonly string[]).includes(cls) ? { cls } : {}),
      ...(ctl ? { controls: ctl } : {}),
      ...(typeof sight === 'string' && (GUEST_SIGHTS as readonly string[]).includes(sight) ? { sight } : {}),
      ...(opticShape(picks) ? { picks: opticShape(picks)! } : {}),
    });
  }
  return out;
}

/** A profile's key bindings, checked: at most 128 actions, each "key,alt" of short letter-and-digit codes; null when it isn't a map. */
export function keysShape(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 128)) if (/^[A-Za-z][A-Za-z0-9]{0,31}$/.test(k) && typeof v === 'string' && /^[A-Za-z0-9]{0,24},[A-Za-z0-9]{0,24}$/.test(v)) out[k] = v;
  return out;
}

/** A profile's settings, checked: at most 32, each a short lower-case name and a short word; null when it isn't a map. */
export function prefsShape(raw: unknown): Record<string, string> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>).slice(0, 32)) if (/^[a-z][A-Za-z0-9]{0,31}$/.test(k) && typeof v === 'string' && /^[a-z0-9-]{0,16}$/.test(v)) out[k] = v;
  return out;
}

/**
 * What anyone may see of a signed-in player (GET /api/v1/profile/card?u=<username>; docs/PLAYER_PROFILES_PLAN.md,
 * Phase 2): another player's card, opened from the scoreboard. Public fields only: no account id, no region.
 */
export interface PublicCard {
  username: string;
  emblem: string | null;
  title: string | null;
  favClass: string | null;
  career: Career;
  /** Phase 4: what other people's hosts counted (an older hub sends none: empty). */
  vouched: Vouched;
}

/** A card as the hub sent it, or null when it isn't one (an older hub, anything else). */
export function readPublicCard(v: unknown): PublicCard | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.username !== 'string' || usernameProblem(o.username)) return null;
  const career = readCareer(o.career);
  if (!career) return null;
  return { username: o.username, emblem: cleanEmblemCode(o.emblem), title: isTitleId(o.title) ? o.title : null, favClass: isFavClassId(o.favClass) ? o.favClass : null, career, vouched: readVouched(o.vouched) };
}

/** A class id as a profile keeps it (the class list itself is content: sim/classes.ts checks it is one). */
export const isFavClassId = (v: unknown): v is string => typeof v === 'string' && /^[a-z][a-z0-9_]{0,23}$/.test(v);
