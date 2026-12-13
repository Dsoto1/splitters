/**
 * Unlocks (owner, 2026-11-29: LittleBigPlanet-style, "a reward you find, not a grind wall"; docs/PLAYER_PROFILES_PLAN.md,
 * "Unlocks"): a few characters, weapons, maps, modes and tilesets (MapMaker's Style Packs) earned by reaching a level,
 * meeting a challenge or finding a prize bubble on a map. Everything else is open from the start: Quick Play, the main
 * modes, the default loadout weapons and nearly every character, and a locked thing still shows in its picker, saying
 * how to earn it.
 *
 * What is earned is worked out, like XP (net/progression.ts), from the career (its level, its totals for the
 * challenges) plus the prize bubbles you found (kept with the career: client careerStats.ts). An unlock gates only what
 * the local player picks: joining a match on a locked map or mode, a bot wearing a locked character, a themed loadout
 * or a pickup holding a locked weapon all work as before.
 */
import type { Career } from './career.ts';
import { careerXp, levelOf, levelStep } from './progression.ts';

export const UNLOCK_KINDS = ['character', 'weapon', 'map', 'mode', 'tileset'] as const;
export type UnlockKind = (typeof UNLOCK_KINDS)[number];

/** How an unlock is earned: a level, a challenge (CHALLENGES), or its prize bubble (found on the map named). */
export type UnlockHow = { level: number } | { challenge: string } | { prize: string };

/** A reward: a character (a look id), a weapon id, a map id, a GameMode id or a Style Pack id. */
export interface Unlock {
  kind: UnlockKind;
  id: string;
  /** Its name as shown. */
  name: string;
  how: UnlockHow;
}

/** An unlock's key: `<kind>:<id>` (what a prize bubble names, and what a find stores). */
export const unlockKey = (u: Pick<Unlock, 'kind' | 'id'>): string => `${u.kind}:${u.id}`;

/** What the challenges read: the career's totals and its per-mode lines. */
export type ChallengeCareer = Pick<Career, 'matches' | 'wins' | 'kills' | 'headshots' | 'bestStreak' | 'points' | 'modes'>;

/** A challenge: a count from the career's totals reaching a goal. */
export interface Challenge {
  id: string;
  /** What to do, as a picker's card says it ("Win 5 matches"). */
  label: string;
  goal: number;
  count(c: ChallengeCareer): number;
}

const modeLine = (c: ChallengeCareer, mode: string) => c.modes[mode] ?? { matches: 0, wins: 0, kills: 0 };

/** The challenges (each reads only what the career already keeps: nothing new is stored for them). */
export const CHALLENGES: readonly Challenge[] = [
  { id: 'wins_5', label: 'Win 5 matches', goal: 5, count: (c) => c.wins },
  { id: 'kills_100', label: 'Down 100 enemies', goal: 100, count: (c) => c.kills },
  { id: 'headshots_25', label: 'Land 25 headshot kills', goal: 25, count: (c) => c.headshots },
  { id: 'streak_5', label: 'Get 5 kills in one life', goal: 5, count: (c) => c.bestStreak },
  { id: 'ctf_wins_3', label: 'Win 3 Capture the Flag matches', goal: 3, count: (c) => modeLine(c, 'core.ctf').wins },
  { id: 'zombies_kills_50', label: 'Down 50 in Zombies', goal: 50, count: (c) => modeLine(c, 'core.zombies').kills },
  { id: 'horde_3', label: 'Play 3 Horde matches', goal: 3, count: (c) => modeLine(c, 'core.horde').matches },
];

export const challengeById = (id: string): Challenge | undefined => CHALLENGES.find((ch) => ch.id === id);

/**
 * The first set (owner, 2026-11-29). Starter set, open from the start: Quick Play and its maps, Deathmatch, Team
 * Deathmatch, Capture the Flag, King of the Hill, Elimination, Bomb, Hostage, Breakthrough, Co-op, Zombies and Horde,
 * every weapon a mode, class or character starts with, the Chrono Crew and every character not listed here.
 */
export const UNLOCKS: readonly Unlock[] = [
  // By level: something new every level or two at first.
  { kind: 'mode', id: 'core.roulette', name: 'Roulette', how: { level: 2 } },
  { kind: 'map', id: 'pantry_raid', name: 'Pantry Raid', how: { level: 3 } },
  { kind: 'weapon', id: 'core.bubble_blaster', name: 'Acid Blaster', how: { level: 3 } },
  { kind: 'character', id: 'core.santa', name: 'Kringleton', how: { level: 4 } },
  { kind: 'tileset', id: 'neon', name: 'Neon Megacity', how: { level: 4 } },
  { kind: 'map', id: 'sushi_belt_sumo', name: 'Sushi Belt Sumo', how: { level: 5 } },
  { kind: 'mode', id: 'core.discs', name: 'Disc Arena', how: { level: 5 } },
  { kind: 'weapon', id: 'core.laser_rifle', name: 'Laser Rifle', how: { level: 6 } },
  { kind: 'character', id: 'core.einstein', name: 'Albert Einstein', how: { level: 6 } },
  { kind: 'tileset', id: 'gothic', name: 'Gothic Estate', how: { level: 7 } },
  { kind: 'map', id: 'sunken_kingdom', name: 'Sunken Kingdom', how: { level: 8 } },
  { kind: 'weapon', id: 'core.singularity', name: 'Singularity Cannon', how: { level: 10 } },
  { kind: 'character', id: 'core.cyberlion', name: 'Cyber Lion', how: { level: 10 } },
  // By challenge.
  { kind: 'map', id: 'sandfall_colosseum', name: 'Flavius Rule', how: { challenge: 'wins_5' } },
  { kind: 'character', id: 'core.gargoyle', name: 'Grimspire', how: { challenge: 'kills_100' } },
  { kind: 'weapon', id: 'core.crossbow', name: 'Crossbow', how: { challenge: 'headshots_25' } },
  { kind: 'tileset', id: 'orbital', name: 'Orbital Station', how: { challenge: 'streak_5' } },
  { kind: 'mode', id: 'core.forts', name: 'Fort Wars', how: { challenge: 'ctf_wins_3' } },
  { kind: 'weapon', id: 'core.freeze_ray', name: 'Freeze Ray', how: { challenge: 'zombies_kills_50' } },
  { kind: 'character', id: 'core.spacemarine', name: 'Space Marine', how: { challenge: 'horde_3' } },
  // By prize bubble (a MapMaker piece: map format v58, PrizeEntity).
  { kind: 'character', id: 'core.trex', name: 'Cool Hands Rex', how: { prize: 'st_johns' } },
];

export const unlockByKey = (key: string): Unlock | undefined => UNLOCKS.find((u) => unlockKey(u) === key);

/** What a lock check knows: your career and the prize bubbles you found (unlock keys). */
export interface UnlockProgress {
  career: ChallengeCareer & Pick<Career, 'kills' | 'points' | 'matches' | 'wins'>;
  finds: readonly string[];
}

/** Whether `u` is earned. */
export function unlockEarned(u: Unlock, p: UnlockProgress, level = levelOf(careerXp(p.career)).level): boolean {
  if ('level' in u.how) return level >= u.how.level;
  if ('challenge' in u.how) {
    const ch = challengeById(u.how.challenge);
    return !!ch && ch.count(p.career) >= ch.goal;
  }
  return p.finds.includes(unlockKey(u));
}

/** The keys of every unlock earned. */
export function earnedUnlocks(p: UnlockProgress): Set<string> {
  const level = levelOf(careerXp(p.career)).level;
  return new Set(UNLOCKS.filter((u) => unlockEarned(u, p, level)).map(unlockKey));
}

/** The unlock that still locks this thing for you, or null when it's open (most things are never locked). */
export function lockOf(kind: UnlockKind, id: string, p: UnlockProgress): Unlock | null {
  const u = UNLOCKS.find((x) => x.kind === kind && x.id === id);
  return u && !unlockEarned(u, p) ? u : null;
}

/** How to earn it, as a locked card says it. `mapName` names a prize's map. */
export function unlockHint(u: Unlock, mapName: (id: string) => string = (id) => id, p?: UnlockProgress): string {
  if ('level' in u.how) return `Reach level ${u.how.level}`;
  if ('challenge' in u.how) {
    const ch = challengeById(u.how.challenge);
    if (!ch) return 'Locked';
    const n = p ? Math.min(ch.goal, ch.count(p.career)) : null;
    return n === null ? ch.label : `${ch.label} (${n}/${ch.goal})`;
  }
  return `Find the prize bubble on ${mapName(u.how.prize)}`;
}

/** What a match unlocked: earned with it (`after`) and not before. */
export function newUnlocks(before: UnlockProgress, after: UnlockProgress): Unlock[] {
  const had = earnedUnlocks(before);
  const now = earnedUnlocks(after);
  return UNLOCKS.filter((u) => now.has(unlockKey(u)) && !had.has(unlockKey(u)));
}

/** The XP total at which `level` starts. */
export function xpAtLevel(level: number): number {
  let xp = 0;
  for (let n = 1; n < level; n++) xp += levelStep(n);
  return xp;
}

/** The next level that brings unlocks: its level, what it brings (still locked for you) and the XP still to go. */
export interface NextUnlocks {
  level: number;
  unlocks: Unlock[];
  xp: number;
}

/** What the next level with rewards brings (the post-match screen's "Next"), or null when no level reward is left. */
export function nextUnlocks(p: UnlockProgress): NextUnlocks | null {
  const now = levelOf(careerXp(p.career));
  const levels = [...new Set(UNLOCKS.flatMap((u) => ('level' in u.how && u.how.level > now.level ? [u.how.level] : [])))].sort((a, b) => a - b);
  for (const at of levels) {
    const unlocks = UNLOCKS.filter((u) => 'level' in u.how && u.how.level === at && lockOf(u.kind, u.id, p));
    if (unlocks.length) return { level: at, unlocks, xp: Math.max(0, xpAtLevel(at) - now.xp) };
  }
  return null;
}

/** The most prize finds kept. */
export const FINDS_MAX = 200;

/** Prize finds read back from storage: known unlock keys, each once. */
export function cleanFinds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const k of v) if (typeof k === 'string' && unlockByKey(k) && !out.includes(k)) out.push(k);
  return out.slice(0, FINDS_MAX);
}
