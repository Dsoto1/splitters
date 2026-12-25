import { DEFAULT_RULES, applyMatchDefaults, defaultMode, mapPlayerCaps, type MapDocument, type MatchDefaults, type MatchSetup } from '@tiletrigger/shared';

/**
 * Quick Play (main menu): one or two clicks into a match against bots, set up for you. Team Deathmatch, Deathmatch
 * or Capture the Flag (the bread and butter: owner, 2026-11-30; Horde is put away until it's reworked), on one of our well-tested maps for that mode, as many players as the map recommends for the mode
 * (docs/GAME_MODES.md, "Player caps"; no more than this device runs), normal bots (easy ones for a new player's
 * first matches: `quickSkill`), the mode's own score and time (they follow the size). The match starts through the
 * same path as Match setup's Start.
 */
export type QuickMode = 'core.tdm' | 'core.deathmatch' | 'core.ctf';
export const QUICK_MODES: readonly QuickMode[] = ['core.tdm', 'core.deathmatch', 'core.ctf'];

/**
 * The maps Quick Play picks from, by mode: official maps the bot scorecard and the browser tests play every day
 * (docs/BOTS.md and the TDM/DM tables in HANDOFF: few spawn deaths, bots that move round them), sizes from small to
 * mid. Only maps of the suite (maps/), never a player's own or a test map.
 */
export const QUICK_MAPS: Record<QuickMode, readonly string[]> = {
  'core.tdm': ['sandgate', 'canyon', 'crossroads', 'halcyon_station', 'frost_basin'],
  // (Citadel was here until it was retired; St. Jasper's took its place: owner, 2026-11-24.)
  'core.deathmatch': ['crossroads', 'bunker_cross', 'halcyon_station', 'st_johns'],
  // CTF: small to mid maps where bots take and bring home the flag (docs/BOTS.md, the CTF suite: 3 captures or more a
  // five-minute match).
  'core.ctf': ['bunker_cross', 'apex_ring', 'dustwater', 'grand_marquee', 'flatpack_depot', 'rail_stockyard'],
};

/** A map Quick Play might pick: its key, the modes it plays, its recommended most (metadata), and whether it's ours. */
export interface QuickCandidate {
  key: string;
  modes: readonly string[];
  recommendedMax: number;
  /** One of the suite's maps (not a player's own, not a test map). */
  official: boolean;
}

/**
 * Which map: the mode's list, those the menu has (official and playing the mode); where this device runs fewer
 * players than some maps recommend (a phone), the maps that fit it; not the map played last time when there's
 * another; then one at random (`rand` 0..1). Null when none is here.
 */
export function pickQuickMap(mode: QuickMode, maps: readonly QuickCandidate[], deviceMax: number, last: string | null, rand: number): string | null {
  const here = QUICK_MAPS[mode].map((k) => maps.find((m) => m.key === k && m.official && m.modes.includes(mode))).filter((m): m is QuickCandidate => !!m);
  if (!here.length) return null;
  const fits = here.filter((m) => m.recommendedMax <= deviceMax);
  const pool = fits.length ? fits : here;
  const fresh = pool.length > 1 ? pool.filter((m) => m.key !== last) : pool;
  return fresh[Math.min(fresh.length - 1, Math.floor(Math.max(0, rand) * fresh.length))]!.key;
}

/**
 * The match: the map's recommended player count for the mode (its caps, set in MapMaker or automatic), at most what
 * this device runs. Deathmatch: you and that many less one bots. Team Deathmatch and Capture the Flag: two even teams
 * (bots fill both; you take a place on the first). CTF plays to its own 3 captures in 15 minutes. The bots' skill is
 * the caller's (`quickSkill`: the Play picker's, Custom match's and Story's).
 */
export function quickSetup(mode: QuickMode, map: MapDocument, key: string, deviceMax: number, skill: QuickSkill = 'normal'): MatchSetup {
  const size = quickSize(mode, mapPlayerCaps(map, mode).recommended, deviceMax);
  const base: MatchSetup = { map: key, mode, bots: size.players - 1, skill, scoreLimit: DEFAULT_RULES[mode].scoreLimit, minutes: mode === 'core.ctf' ? DEFAULT_RULES[mode].timeLimitSeconds / 60 : 10, scoreAuto: true, timeAuto: true };
  return size.teams ? { ...base, teams: [...size.teams] } : base;
}

/** A match's size: everyone in it, you and bots (and a second player on this screen) included, and its teams. */
export interface QuickSize {
  players: number;
  /** Team modes: players per team. */
  teams?: number[];
}

/**
 * The size `quickSetup` plays for a map recommending `recommended` players for the mode, on a device running at most
 * `deviceMax`: Deathmatch, that many; Team Deathmatch and Capture the Flag, two even teams of half.
 */
export function quickSize(mode: QuickMode, recommended: number, deviceMax: number): QuickSize {
  const players = Math.max(2, Math.min(deviceMax, recommended));
  if (mode === 'core.deathmatch') return { players };
  const side = Math.max(1, Math.floor(players / 2));
  return { players: side * 2, teams: [side, side] };
}

/** The size a match starts with, from its rules and fill (`rulesFromSetup`): its teams' sizes, else everyone. */
export function matchSize(rules: { teamSizes?: readonly number[] }, fill: number): QuickSize {
  const teams = rules.teamSizes?.length ? [...rules.teamSizes] : null;
  return teams ? { players: teams.reduce((a, b) => a + b, 0), teams } : { players: fill };
}

/** The Play picker's line for a size (T02: every choice says how big a match it starts): "12v12 · 24 players", "8 players". */
export function sizeLine(s: QuickSize): string {
  return s.teams && s.teams.length > 1 ? `${s.teams.join('v')} · ${s.players} players` : `${s.players} players`;
}

/** The bots a map suggests in the modes without teams, from the most players it is made for: 3 to 11 (you make 4 to 12). */
export const suggestedBots = (recommended: { max: number }): number => Math.max(3, Math.min(11, recommended.max - 1));

/**
 * Custom match on a map as it comes (owner, 2026-12-14: "all the custom match settings should go back to their
 * defaults when selecting different maps"): the map's bots, the mode's own score and time following the size, and
 * nothing else set (teams, team names and colours, bot set, weapon set, weather, every rule: the map's own). Only the
 * mode carries over, where the map plays it (else the map's first), and the bots' skill is the given default.
 *
 * A map with match defaults (v78, MapMaker's Map settings → Match defaults; shared map/matchDefaults.ts) starts from
 * them instead: its mode where it plays it (over the one carried), its bots or players per team, team names, colours
 * and identities, skill, score and time. The player can still change every one. `cap`: the most players this device runs.
 */
export function mapDefaultSetup(key: string, modes: readonly MatchSetup['mode'][], bots: number, skill: MatchSetup['skill'], mode?: MatchSetup['mode'], defaults?: MatchDefaults, cap?: number): MatchSetup {
  const m = defaultMode(modes, defaults, mode);
  return applyMatchDefaults({ map: key, mode: m, bots, skill, scoreLimit: DEFAULT_RULES[m].scoreLimit, minutes: 10, scoreAuto: true, timeAuto: true }, defaults, cap);
}

/**
 * What the Play picker remembers in this browser: the mode and map played last (its "Again"), and each mode's next
 * map, picked once and kept until that mode is played (so the picker names the same map from one visit to the next,
 * front-end polish (2), "PLAY's map steady between loads").
 */
export interface QuickPrefs {
  /** Null until a match has been started from the picker (or Custom match, on one of its modes). */
  mode: QuickMode | null;
  last: string | null;
  /** The map each mode will play next, picked ahead. */
  next?: Partial<Record<QuickMode, string>>;
  /** Matches started so far, counted up to `QUICK_EASY_MATCHES` (absent in prefs saved before the count: `quickPlays`). */
  plays?: number;
  /**
   * Again's whole setup, when the match played last was Custom match's (T02, owner 2026-12-15: a 32v32 played again
   * as the map's 12v12): its size, bots, rules and the rest, replayed as they were. Absent: the picker's own match.
   */
  setup?: MatchSetup;
  /** The size the match played last started with (the Again tile says it). */
  size?: QuickSize;
}

/** Again's setup to replay (`QuickPrefs.setup`), when it is for this mode and map; else null (Again plays `quickSetup`). */
export function againSetup(p: QuickPrefs, mode: QuickMode, key: string): MatchSetup | null {
  const s = p.setup;
  return s && p.mode === mode && p.last === key && s.mode === mode && s.map === key ? s : null;
}

/**
 * A new player's first matches from Play are against easy bots (owner, 2026-12-11, core-feel review decision 11a:
 * "first-time players start on Easy; Normal unchanged"): normal bots hit three shots in four up close, which is hot
 * for someone still finding the keys. This many matches, then normal.
 */
export const QUICK_EASY_MATCHES = 3;
export type QuickSkill = 'easy' | 'normal';

/**
 * Matches started so far (to `QUICK_EASY_MATCHES`). Prefs saved before the count have none: someone who has played
 * (a mode is remembered) is past their first matches, anyone else is new.
 */
export function quickPlays(p: QuickPrefs): number {
  if (typeof p.plays === 'number' && Number.isFinite(p.plays)) return Math.max(0, Math.min(QUICK_EASY_MATCHES, Math.floor(p.plays)));
  return p.mode ? QUICK_EASY_MATCHES : 0;
}

/** The bots a Play match is against: easy for the first `QUICK_EASY_MATCHES`, then normal. */
export function quickSkill(p: QuickPrefs): QuickSkill {
  return quickPlays(p) < QUICK_EASY_MATCHES ? 'easy' : 'normal';
}

/**
 * The bots' skill while Custom match's skill follows a new player (FrontEnd.followSkill): easy for the first matches,
 * whatever the map's Match defaults say (owner, 2026-12-15, decision 3b); after them the map's own skill where it sets
 * one, else normal.
 */
export function followedSkill(quick: QuickSkill, mapSkill?: MatchSetup['skill']): MatchSetup['skill'] {
  return quick === 'easy' ? 'easy' : (mapSkill ?? quick);
}

/** The Play picker's sentence about it, while it lasts ('' once the bots are normal). */
export function quickSkillNote(p: QuickPrefs): string {
  const count = ['no', 'one', 'two', 'three', 'four', 'five'][QUICK_EASY_MATCHES] ?? String(QUICK_EASY_MATCHES);
  return quickSkill(p) === 'easy' ? `Your first ${count} are against Easy bots.` : '';
}

const KEY = 'tiletrigger.quickPlay';

export function loadQuickPrefs(): QuickPrefs {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<QuickPrefs> | null;
    const next: Partial<Record<QuickMode, string>> = {};
    for (const m of QUICK_MODES) if (typeof raw?.next?.[m] === 'string') next[m] = raw.next[m];
    const mode = QUICK_MODES.includes(raw?.mode as QuickMode) ? (raw!.mode as QuickMode) : null;
    const setup = raw?.setup && typeof raw.setup === 'object' && typeof raw.setup.map === 'string' && typeof raw.setup.mode === 'string' && typeof raw.setup.bots === 'number' ? raw.setup : null;
    const size = cleanSize(raw?.size);
    return { mode, last: typeof raw?.last === 'string' ? raw.last : null, next, ...(typeof raw?.plays === 'number' ? { plays: quickPlays({ mode, last: null, plays: raw.plays }) } : {}), ...(setup ? { setup } : {}), ...(size ? { size } : {}) };
  } catch {
    return { mode: null, last: null, next: {} };
  }
}

/** A saved size, checked (null when it isn't one). */
function cleanSize(v: unknown): QuickSize | null {
  const s = v as Partial<QuickSize> | null | undefined;
  const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n > 0 && n <= 1000;
  if (!s || typeof s !== 'object' || !whole(s.players)) return null;
  if (s.teams === undefined) return { players: s.players };
  return Array.isArray(s.teams) && s.teams.length > 1 && s.teams.every(whole) ? { players: s.players, teams: [...s.teams] } : null;
}

export function saveQuickPrefs(p: QuickPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Private windows: remembered for this page only.
  }
}

/**
 * A match on `mode` and `key` has started: it becomes Again, and that mode picks a fresh next map (another one, next
 * time); the other modes keep theirs. It counts as one of the first matches (`quickPlays`). `played`: Custom match's
 * whole setup (Again replays it: T02) and the size it started with; a picker match passes no setup.
 */
export function playedQuick(p: QuickPrefs, mode: QuickMode, key: string, played: { setup?: MatchSetup; size?: QuickSize } = {}): QuickPrefs {
  const next = { ...(p.next ?? {}) };
  delete next[mode];
  return { mode, last: key, next, plays: countedPlay(p).plays!, ...(played.setup ? { setup: { ...played.setup, map: key, mode } } : {}), ...(played.size ? { size: played.size } : {}) };
}

/**
 * A match has started that isn't one of Play's (Custom match on another mode): one of the first matches all the same,
 * Again and the next maps as they were.
 */
export function countedPlay(p: QuickPrefs): QuickPrefs {
  return { ...p, plays: Math.min(QUICK_EASY_MATCHES, quickPlays(p) + 1) };
}

/**
 * A mode's next map, steady: the one picked ahead while it is still offered (`ok`), else a new pick (`pick`), kept.
 * Returns the map and the prefs to save (unchanged when nothing was picked).
 */
export function steadyNext(p: QuickPrefs, mode: QuickMode, ok: (key: string) => boolean, pick: () => string | null): { key: string | null; prefs: QuickPrefs } {
  const kept = p.next?.[mode];
  if (kept && ok(kept)) return { key: kept, prefs: p };
  const key = pick();
  if (!key) return { key: null, prefs: p };
  return { key, prefs: { ...p, next: { ...(p.next ?? {}), [mode]: key } } };
}
