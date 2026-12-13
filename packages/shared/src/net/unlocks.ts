/**
 * Unlocks (owner, 2026-11-29: LittleBigPlanet-style, "a reward you find, not a grind wall"; docs/PLAYER_PROFILES_PLAN.md,
 * "Unlocks"): characters, weapons, maps, modes and tilesets (MapMaker's Style Packs) earned by reaching a level,
 * meeting a challenge or finding a prize bubble on a map.
 *
 * A locked start (owner, 2026-12-13: "a good portion if not ALL character and weapons should be locked for new players.
 * they only get the free new unlocks for playing"): a new player has a starter kit, STARTER_LOOKS (content/looks.ts)
 * and STARTER_WEAPONS (the default loadout's knife, pistol and rifle); every other character and every other weapon a
 * player holds is earned. The few placed by hand (PLACED: a level, a challenge or a prize) keep their way; the rest go
 * on a level ladder generated from the content tables, so a new character or gun gets a rung by itself: characters
 * in Character Select's groups taken in turn (CHARACTERS_PER_LEVEL), weapons in their network-code order, new guns
 * last (WEAPONS_PER_LEVEL). Quick Play, its maps and the main modes stay open; a locked thing still shows in its
 * picker, saying how to earn it.
 *
 * What is earned is worked out, like XP (net/progression.ts), from the career (its level, its totals for the
 * challenges, the guns it has kills with) plus the prize bubbles you found (kept with the career: client
 * careerStats.ts). An unlock gates only what the local player picks: joining a match on a locked map or mode, a bot
 * wearing a locked character, a themed loadout or a pickup holding a locked weapon all work as before. A gun your
 * career already has kills with stays yours (players from before the locked start keep what they use).
 *
 * The weapon table loads apart from the menu (docs/LOADING.md, "The weapon table"), so the weapons' rungs join
 * UNLOCKS when it does (`setUnlockWeapons`, called by sim/weaponTable.ts): the menu's pickers of characters, maps and
 * modes never need it, and the Armory, a match and MapMaker load it.
 */
import { CORE_LOOKS, STARTER_LOOKS } from '../content/looks.ts';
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
 * Placed by hand (owner, 2026-11-29, the first set): a few rewards on their own levels, the challenges' and the prize
 * bubble's. Everything else locked comes from the ladder below.
 */
export const PLACED: readonly Unlock[] = [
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


/** The weapons a new player has: the default loadouts' (one per slot: knife, pistol, rifle). */
export const STARTER_WEAPONS: readonly string[] = ['core.knife', 'core.pistol', 'core.rifle'];

/** The ladder starts here (level 1 is where everyone starts). */
export const LADDER_FROM = 2;
/** Characters on the ladder at a level: one a level at first, more later (about 190 to earn). */
export const CHARACTERS_PER_LEVEL = (level: number): number => (level <= 5 ? 1 : level <= 10 ? 2 : level <= 15 ? 3 : level <= 20 ? 4 : level <= 25 ? 5 : 6);
/** Weapons on the ladder at a level: one a level to level 10, then two. */
export const WEAPONS_PER_LEVEL = (level: number): number => (level <= 10 ? 1 : 2);

/** Items on a ladder, each on its level: `perLevel(level)` of them a level from LADDER_FROM. */
function ladder(kind: UnlockKind, items: readonly { id: string; name: string }[], perLevel: (level: number) => number): Unlock[] {
  const out: Unlock[] = [];
  let level = LADDER_FROM;
  let left = perLevel(level);
  for (const it of items) {
    while (left <= 0) left = perLevel(++level);
    out.push({ kind, id: it.id, name: it.name, how: { level } });
    left--;
  }
  return out;
}

const placedIds = (kind: UnlockKind): Set<string> => new Set(PLACED.filter((u) => u.kind === kind).map((u) => u.id));

/**
 * The characters' ladder: every character a player can pick (no variant: it comes with its base; no MapMaker-only
 * look) but the starters and those placed by hand, Character Select's groups taken in turn (a group's in roster order),
 * so each level brings a different kind of character.
 */
function characterLadder(): Unlock[] {
  const skip = new Set([...STARTER_LOOKS, ...placedIds('character')]);
  const groups = new Map<string, { id: string; name: string }[]>();
  for (const l of CORE_LOOKS) {
    if (l.npcOnly || l.variantOf || skip.has(l.id)) continue;
    const g = l.collection ?? l.group ?? '';
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g)!.push({ id: l.id, name: l.name });
  }
  const lists = [...groups.values()];
  const order: { id: string; name: string }[] = [];
  const total = lists.reduce((a, g) => a + g.length, 0);
  for (let i = 0; order.length < total; i++) {
    for (const g of lists) {
      const it = g[i];
      if (it) order.push(it);
    }
  }
  return ladder('character', order, CHARACTERS_PER_LEVEL);
}

/** What the ladder reads of a weapon (a WeaponDefinition has it). */
export interface UnlockWeaponDef {
  id: string;
  displayName: string;
  slot: number;
  kind: string;
  category?: string | undefined;
  hidden?: boolean | undefined;
}

/**
 * A weapon a player holds and picks (the Armory's list, client armoryData.ts inArmory): in a hand (slot > 0: not a
 * mounted gun or a vehicle's), not hidden, with a pickup category or swung (melee and tools); mode-only weapons with
 * neither (the arena disc) are left out.
 */
export const handWeapon = (d: UnlockWeaponDef): boolean => d.slot > 0 && !d.hidden && (!!d.category || d.kind === 'melee');

/** The weapons' ladder: every hand weapon but the starters and those placed by hand, in code order (new guns last). */
export function weaponLadder(defs: readonly UnlockWeaponDef[]): Unlock[] {
  const skip = new Set([...STARTER_WEAPONS, ...placedIds('weapon')]);
  return ladder('weapon', defs.filter((d) => handWeapon(d) && !skip.has(d.id)).map((d) => ({ id: d.id, name: d.displayName })), WEAPONS_PER_LEVEL);
}

/** Level rewards first, by level (those placed by hand before the ladder's), then the challenges', then the prizes'. */
const rank = (u: Unlock): number => ('level' in u.how ? u.how.level : 'challenge' in u.how ? 10_000 : 20_000);
const sorted = (list: Unlock[]): Unlock[] => list.map((u, i) => [u, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([u]) => u);

const ALL: Unlock[] = sorted([...PLACED, ...characterLadder()]);
/** Every unlock: those placed by hand and the ladder's (its weapons once the weapon table is in: setUnlockWeapons). */
export const UNLOCKS: readonly Unlock[] = ALL;
let weaponsIn = false;

/** The weapon table is in: the weapons' rungs join UNLOCKS (once; sim/weaponTable.ts calls it as it loads). */
export function setUnlockWeapons(defs: readonly UnlockWeaponDef[]): void {
  if (weaponsIn) return;
  weaponsIn = true;
  ALL.splice(0, ALL.length, ...sorted([...ALL, ...weaponLadder(defs)]));
}

export const unlockByKey = (key: string): Unlock | undefined => UNLOCKS.find((u) => unlockKey(u) === key);

/** What a lock check knows: your career and the prize bubbles you found (unlock keys). */
export interface UnlockProgress {
  career: ChallengeCareer & Pick<Career, 'kills' | 'points' | 'matches' | 'wins'> & Partial<Pick<Career, 'weaponKills'>>;
  finds: readonly string[];
}

/** Whether `u` is earned. */
export function unlockEarned(u: Unlock, p: UnlockProgress, level = levelOf(careerXp(p.career)).level): boolean {
  // A gun of the ladder your career has kills with stays yours (a player from before the locked start keeps it).
  if ('level' in u.how) return level >= u.how.level || (u.kind === 'weapon' && (p.career.weaponKills?.[u.id] ?? 0) > 0);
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

/** The unlock that still locks this thing for you, or null when it's open (a starter, or earned). */
export function lockOf(kind: UnlockKind, id: string, p: UnlockProgress): Unlock | null {
  // A character's variant is locked with its base.
  const key = kind === 'character' ? (CORE_LOOKS.find((l) => l.id === id)?.variantOf ?? id) : id;
  const u = UNLOCKS.find((x) => x.kind === kind && x.id === key);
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
