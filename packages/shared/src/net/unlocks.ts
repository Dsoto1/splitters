/**
 * Unlocks (owner, 2026-11-29: LittleBigPlanet-style, "a reward you find, not a grind wall"; docs/PLAYER_PROFILES_PLAN.md,
 * "Unlocks"): characters, weapons, maps, modes and tilesets (MapMaker's Style Packs) earned by reaching a level,
 * meeting a challenge or finding a prize bubble on a map.
 *
 * A locked start (owner, 2026-12-13: "a good portion if not ALL character and weapons should be locked for new players.
 * they only get the free new unlocks for playing"): a new player has a starter kit, STARTER_LOOKS (content/looks.ts)
 * and STARTER_WEAPONS (the default loadout's knife, pistol and rifle); every other character and every other weapon a
 * player holds is earned. The few placed by hand (PLACED: a level, a challenge or a prize) keep their way; the rest
 * are generated from the content tables, so a new character or gun gets a way by itself (owner, 2026-12-13: "some
 * unlocks will come from levels but many from actually playing the campaign maps or reaching certain milestones or
 * completing certain challenges. Many should be long term goals and even campaign should only unlock about a third of
 * the roster"):
 *  - Story: the characters content/campaign.json names, then its periods' (STORY_GROUPS) to a third of the roster
 *    (STORY_SHARE); one without its campaign map yet sits on a late level rung meanwhile (the switch STORY_FALLBACK).
 *  - Levels: an early drip, a character a level to LEVEL_DRIP_TO, and each weapon class's first gun.
 *  - Milestones (career totals in tiers, long goals) and challenges (each mode's wins; in Zombies, which nobody wins,
 *    enemies downed and matches finished), a character each.
 *  - Weapons: each class's other guns for kills with that class (CLASS_KILL_GOALS), new guns last.
 * Quick Play, its maps and the main modes stay open; a locked thing still shows in its picker, saying how to earn it.
 *
 * What is earned is worked out, like XP (net/progression.ts), from the career (its level, its totals for the
 * challenges, the guns it has kills with) plus the prize bubbles you found (kept with the career: client
 * careerStats.ts). An unlock gates only what the local player picks: joining a match on a locked map or mode, a bot
 * wearing a locked character, a themed loadout or a pickup holding a locked weapon all work as before, but a locked
 * weapon's kills count toward no weapon line until you unlock it (trackedSummary).
 *
 * The weapon table loads apart from the menu (docs/LOADING.md, "The weapon table"), so the weapons' rungs join
 * UNLOCKS when it does (`setUnlockWeapons`, called by sim/weaponTable.ts): the menu's pickers of characters, maps and
 * modes never need it, and the Armory, a match and MapMaker load it.
 */
import { CORE_LOOKS, STARTER_LOOKS } from '../content/looks.ts';
import type { Career, MatchSummary } from './career.ts';
import { careerXp, levelOf, levelStep } from './progression.ts';

export const UNLOCK_KINDS = ['character', 'weapon', 'map', 'mode', 'tileset'] as const;
export type UnlockKind = (typeof UNLOCK_KINDS)[number];

/**
 * How an unlock is earned: a level, a challenge or milestone (CHALLENGES), its prize bubble (found on the map named), or
 * the Story campaign (`story`: a stage key `<sector>/<map>` won, or `<sector>` repaired; content/campaign.json).
 */
export type UnlockHow = { level: number } | { challenge: string } | { prize: string } | { story: string };

/**
 * Where an unlock comes from, for the owner's table and the tests: placed by hand, the level drip, the Story campaign
 * (`story-later`: a campaign character whose Story map isn't built yet, on a late level rung meanwhile: STORY_FALLBACK),
 * a long-term milestone of the career's totals, or a challenge (a mode's, a weapon class's).
 */
export type UnlockSource = 'placed' | 'level' | 'story' | 'story-later' | 'milestone' | 'challenge';

/** A reward: a character (a look id), a weapon id, a map id, a GameMode id or a Style Pack id. */
export interface Unlock {
  kind: UnlockKind;
  id: string;
  /** Its name as shown. */
  name: string;
  how: UnlockHow;
  /** Where it comes from (absent: placed by hand). */
  src?: UnlockSource;
  /** The look the Story campaign promised for it, where that's one of the character's others (a variant): its card shows this one. */
  look?: { id: string; name: string };
}

/** What an unlock's card shows, picture and name: the thing itself, or the look a Story win promised (Unlock.look). */
export const unlockShown = (u: Unlock): { id: string; name: string } => u.look ?? { id: u.id, name: u.name };

/** An unlock's key: `<kind>:<id>` (what a prize bubble names, and what a find stores). */
export const unlockKey = (u: Pick<Unlock, 'kind' | 'id'>): string => `${u.kind}:${u.id}`;

/** What the challenges read: the career's totals, its per-mode lines and its kills by weapon. */
export type ChallengeCareer = Pick<Career, 'matches' | 'wins' | 'kills' | 'headshots' | 'bestStreak' | 'points' | 'modes'> & Partial<Pick<Career, 'weaponKills' | 'assists' | 'seconds'>>;

/** A challenge: a count from the career's totals reaching a goal. A milestone is a long-term one of the plain totals. */
export interface Challenge {
  id: string;
  /** What to do, as a picker's card says it ("Win 5 matches"). */
  label: string;
  goal: number;
  count(c: ChallengeCareer): number;
  /** A long-term goal of the career's totals (matches, wins, kills, headshots, assists, hours). */
  milestone?: true;
}

const modeLine = (c: ChallengeCareer, mode: string) => c.modes[mode] ?? { matches: 0, wins: 0, kills: 0 };

/**
 * Zombies' challenges, which also hold Horde's three places until Holdout replaces both modes (owner, 2026-12-23).
 * Zombies lasts until everyone is down, so nobody wins it, and Horde isn't in the menu: five characters asked for one
 * or the other. `had` is what the place asked for before: a career that met it keeps the character.
 */
const zombiesKills = (goal: number, had: (c: ChallengeCareer) => boolean): Challenge => ({ id: `zombies_kills_${goal}`, label: `Down ${goal.toLocaleString('en')} in Zombies`, goal, count: (c) => (had(c) ? goal : modeLine(c, 'core.zombies').kills) });
const zombiesMatches = (goal: number, had: (c: ChallengeCareer) => boolean): Challenge => ({ id: `zombies_matches_${goal}`, label: `Finish ${goal} Zombies matches`, goal, count: (c) => (had(c) ? goal : modeLine(c, 'core.zombies').matches) });

/** The first challenges (owner, 2026-11-29), each with a reward placed by hand (the last: the generator's). */
const FIRST_CHALLENGES: readonly Challenge[] = [
  { id: 'wins_5', label: 'Win 5 matches', goal: 5, count: (c) => c.wins },
  { id: 'kills_100', label: 'Down 100 enemies', goal: 100, count: (c) => c.kills },
  { id: 'headshots_25', label: 'Land 25 headshot kills', goal: 25, count: (c) => c.headshots },
  { id: 'streak_5', label: 'Get 5 kills in one life', goal: 5, count: (c) => c.bestStreak },
  { id: 'ctf_wins_3', label: 'Win 3 Capture the Flag matches', goal: 3, count: (c) => modeLine(c, 'core.ctf').wins },
  { id: 'zombies_kills_50', label: 'Down 50 in Zombies', goal: 50, count: (c) => modeLine(c, 'core.zombies').kills },
  zombiesMatches(3, (c) => modeLine(c, 'core.horde').matches >= 3),
];

/**
 * Milestones (owner, 2026-12-13: "many should be long term goals"): the career's totals, in tiers. Each tier holds one
 * character. Read only from what the career already keeps.
 */
const MILESTONE_TIERS: readonly { id: string; label: (n: number) => string; count: (c: ChallengeCareer) => number; goals: number[] }[] = [
  { id: 'matches', label: (n) => `Play ${n} matches`, count: (c) => c.matches, goals: [10, 25, 50, 100, 200, 350, 500, 750, 1000] },
  { id: 'wins', label: (n) => `Win ${n} matches`, count: (c) => c.wins, goals: [15, 40, 75, 150, 250, 400, 600] },
  { id: 'kills', label: (n) => `Down ${n.toLocaleString('en')} enemies`, count: (c) => c.kills, goals: [300, 750, 1500, 3000, 5000, 7500, 10_000, 15_000] },
  { id: 'headshots', label: (n) => `Land ${n.toLocaleString('en')} headshot kills`, count: (c) => c.headshots, goals: [60, 150, 300, 600, 1000] },
  { id: 'assists', label: (n) => `Get ${n.toLocaleString('en')} assists`, count: (c) => c.assists ?? 0, goals: [50, 150, 300, 600, 1000] },
  { id: 'streak', label: (n) => `Get ${n} kills in one life`, count: (c) => c.bestStreak, goals: [8, 12, 16, 20] },
  { id: 'hours', label: (n) => `Play for ${n} hours`, count: (c) => Math.floor((c.seconds ?? 0) / 3600), goals: [5, 10, 25, 50, 100] },
];

/** The modes with challenges of their own (wins in each, but for NOT_WON), and their names. */
const MODE_CHALLENGES: readonly [string, string][] = [
  ['core.tdm', 'Team Deathmatch'], ['core.deathmatch', 'Deathmatch'], ['core.ctf', 'Capture the Flag'], ['core.koth', 'King of the Hill'],
  ['core.elim', 'Elimination'], ['core.bomb', 'Bomb'], ['core.hostage', 'Hostage'], ['core.breakthrough', 'Breakthrough'],
  ['core.coop', 'Co-op'], ['core.zombies', 'Zombies'], ['core.horde', 'Horde'], ['core.roulette', 'Roulette'], ['core.forts', 'Fort Wars'], ['core.discs', 'Disc Arena'],
];
const MODE_WIN_GOALS = [5, 25];
/** The two modes nobody can win (see zombiesKills): what their two places ask for instead. */
const NOT_WON: Readonly<Record<string, readonly Challenge[]>> = {
  'core.zombies': [250, 1000].map((goal, i) => zombiesKills(goal, (c) => modeLine(c, 'core.zombies').wins >= MODE_WIN_GOALS[i]!)),
  'core.horde': [10, 25].map((goal, i) => zombiesMatches(goal, (c) => modeLine(c, 'core.horde').wins >= MODE_WIN_GOALS[i]!)),
};

/** The characters' challenges, easier first: each milestone's and each mode's tiers taken in turn. */
function characterChallenges(): Challenge[] {
  const rows: (readonly Challenge[])[] = [
    ...MILESTONE_TIERS.map((t) => t.goals.map((g): Challenge => ({ id: `${t.id}_${g}`, label: t.label(g), goal: g, count: t.count, milestone: true }))),
    ...MODE_CHALLENGES.map(([mode, name]) => NOT_WON[mode] ?? MODE_WIN_GOALS.map((g): Challenge => ({ id: `${mode.replace('core.', '')}_wins_${g}`, label: `Win ${g} ${name} matches`, goal: g, count: (c) => modeLine(c, mode).wins }))),
  ];
  const out: Challenge[] = [];
  for (let i = 0; rows.some((r) => r[i]); i++) for (const r of rows) if (r[i]) out.push(r[i]!);
  return out;
}

const CHALLENGE_LIST: Challenge[] = [...FIRST_CHALLENGES];
/** Every challenge and milestone (the weapon classes' join with the weapon table: setUnlockWeapons). */
export const CHALLENGES: readonly Challenge[] = CHALLENGE_LIST;

export const challengeById = (id: string): Challenge | undefined => CHALLENGES.find((ch) => ch.id === id);

/**
 * Placed by hand (owner, 2026-11-29, the first set): a few rewards on their own levels, the challenges' and the prize
 * bubble's. (Cyber Lion and the Space Marine moved to the Story campaign, which names them: content/campaign.json.)
 */
export const PLACED: readonly Unlock[] = [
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
  // By challenge.
  { kind: 'map', id: 'sandfall_colosseum', name: 'Flavius Rule', how: { challenge: 'wins_5' } },
  { kind: 'character', id: 'core.gargoyle', name: 'Grimspire', how: { challenge: 'kills_100' } },
  { kind: 'weapon', id: 'core.crossbow', name: 'Crossbow', how: { challenge: 'headshots_25' } },
  { kind: 'tileset', id: 'orbital', name: 'Orbital Station', how: { challenge: 'streak_5' } },
  { kind: 'mode', id: 'core.forts', name: 'Fort Wars', how: { challenge: 'ctf_wins_3' } },
  { kind: 'weapon', id: 'core.freeze_ray', name: 'Freeze Ray', how: { challenge: 'zombies_kills_50' } },
  // By prize bubble (a MapMaker piece: map format v58, PrizeEntity).
  { kind: 'character', id: 'core.trex', name: 'Cool Hands Rex', how: { prize: 'st_johns' } },
];

/**
 * Characters added since the ladder was set (2026-12-29): each on a level of its own, given by hand, and left out of
 * what the generator counts and deals below. A new character put among the others would move most of their rungs, and
 * a player would find a character they had earned locked again. **Every new character to earn goes here** (the test
 * "no character's unlock moves" goes red otherwise), after the last Story rung's level.
 */
export const ADDED_CHARACTERS: readonly Unlock[] = [
  { kind: 'character', id: 'core.wallace', name: 'William Wallace', how: { level: 72 } },
  { kind: 'character', id: 'core.nobunaga', name: 'Oda Nobunaga', how: { level: 73 } },
  { kind: 'character', id: 'core.mozart', name: 'Wolfgang Amadeus Mozart', how: { level: 74 } },
  { kind: 'character', id: 'core.tatterdoll', name: 'Dolly Tatters', how: { level: 76 } },
  { kind: 'character', id: 'core.rustydoll', name: 'Rusty Tatters', how: { level: 78 } },
  { kind: 'character', id: 'core.terrier', name: 'Knox Harlow', how: { level: 80 } },
  { kind: 'character', id: 'core.poodle', name: 'Curly Monroe', how: { level: 82 } },
  { kind: 'character', id: 'core.sumopig', name: 'Tetsu Tonkawa', how: { level: 84 } },
];
const ADDED_IDS: ReadonlySet<string> = new Set(ADDED_CHARACTERS.map((u) => u.id));

/** The weapons a new player has: the default loadouts' (one per slot: knife, pistol, rifle). */
export const STARTER_WEAPONS: readonly string[] = ['core.knife', 'core.pistol', 'core.rifle'];

// ---------------------------------------------------------------- the generated part (from the content tables)

/**
 * The Story campaign's share of the roster (owner, 2026-12-13: "even campaign should only unlock about a third of the
 * roster"): the characters content/campaign.json names (a map's win, a sector's repair, a convergence), then those of
 * the story's periods not yet on a map (the Chrono Crew still to join, Historical, Legends), at most a third of the
 * roster in all.
 */
export const STORY_GROUPS: readonly string[] = ['chrono', 'historical', 'legends'];
export const STORY_SHARE = 1 / 3;
/**
 * The single switch (owner's call): a Story character whose campaign map doesn't exist yet sits on a late level rung
 * meanwhile (true: nothing is unearnable), or waits for its map (false: its card says "Story, coming").
 */
export const STORY_FALLBACK = true;
/** Where those late rungs start, one a level. */
export const STORY_FALLBACK_FROM = 20;

/** The level drip: a character a level from level 2 to LEVEL_DRIP_TO, then one every other level. */
export const LEVEL_FROM = 2;
export const LEVEL_DRIP_TO = 15;
export const characterLevel = (i: number): number => (LEVEL_FROM + i <= LEVEL_DRIP_TO ? LEVEL_FROM + i : LEVEL_DRIP_TO + 2 * (i - (LEVEL_DRIP_TO - LEVEL_FROM)));

/** A weapon class's kill goals: its 2nd weapon at the first, its 3rd at the second… (its 1st is on a level). */
export const CLASS_KILL_GOALS: readonly number[] = [25, 60, 120, 200, 300, 450, 650, 900, 1200, 1600, 2000, 2500, 3000];
/** A weapon class's first weapon (no starter in it): on a level, one a level from WEAPON_LEVEL_FROM. */
export const WEAPON_LEVEL_FROM = 2;

/** What the generator reads of the Story campaign (content/campaign.json, shared campaign/campaign.ts CampaignData). */
export interface UnlockCampaign {
  sectors: { id: string; name: string; maps: { map: string; unlock: string }[]; rewards: string[] }[];
  convergences: { id: string; name: string; rewards: string[] }[];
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
/** A hand weapon's class for its challenges: its category (melee for a swung one without). */
export const weaponClass = (d: UnlockWeaponDef): string => d.category ?? 'melee';
const CLASS_NAMES: Record<string, string> = { pistol: 'pistols', rifle: 'rifles', shotgun: 'shotguns', sniper: 'sniper rifles', smg: 'SMGs', explosive: 'explosives', special: 'special weapons', melee: 'melee weapons' };

const placedIds = (kind: UnlockKind): Set<string> => new Set(PLACED.filter((u) => u.kind === kind).map((u) => u.id));

/** A look's base character (a variant's; itself otherwise). */
const baseLook = (id: string): string => CORE_LOOKS.find((l) => l.id === id)?.variantOf ?? id;

/** The characters to earn (no variant: it comes with its base; no MapMaker-only look; no starter, none placed by hand). */
function rosterToEarn(): { id: string; name: string; group: string }[] {
  const skip = new Set([...STARTER_LOOKS, ...placedIds('character'), ...ADDED_IDS]);
  return CORE_LOOKS.filter((l) => !l.npcOnly && !l.variantOf && !skip.has(l.id)).map((l) => ({ id: l.id, name: l.name, group: l.collection ?? l.group ?? '' }));
}
/** Character Select's groups taken in turn (a group's in roster order): each rung a different kind of character. */
function interleave<T extends { group: string }>(items: readonly T[]): T[] {
  const groups = new Map<string, T[]>();
  for (const it of items) (groups.get(it.group) ?? groups.set(it.group, []).get(it.group)!).push(it);
  const lists = [...groups.values()];
  const out: T[] = [];
  for (let i = 0; out.length < items.length; i++) for (const g of lists) if (g[i]) out.push(g[i]!);
  return out;
}

/** The pickable roster's size (bases: the share's measure), without the characters added since (ADDED_CHARACTERS). */
export const unlockRosterSize = (): number => CORE_LOOKS.filter((l) => !l.npcOnly && !l.variantOf && !ADDED_IDS.has(l.id)).length;

/** The characters' unlocks: Story (named, then its periods' to a third), the level drip, the challenges and milestones, the rest on levels. */
export function characterUnlocks(campaign: UnlockCampaign | null): Unlock[] {
  const todo = rosterToEarn();
  const byId = new Map(todo.map((c) => [c.id, c]));
  const out: Unlock[] = [];
  const taken = new Set<string>();
  const give = (look: string, how: UnlockHow, src: UnlockSource) => {
    const id = baseLook(look);
    const c = byId.get(id);
    if (!c || taken.has(id)) return;
    taken.add(id);
    const variant = look === id ? undefined : CORE_LOOKS.find((l) => l.id === look);
    out.push({ kind: 'character', id, name: c.name, how, src, ...(variant && { look: { id: look, name: variant.name } }) });
  };
  // Story: the campaign's own characters, then its periods' (on late rungs meanwhile), to a third of the roster.
  const cap = Math.round(unlockRosterSize() * STORY_SHARE);
  for (const s of campaign?.sectors ?? []) {
    for (const m of s.maps) give(m.unlock, { story: `${s.id}/${m.map}` }, 'story');
    for (const r of s.rewards) give(r, { story: s.id }, 'story');
  }
  for (const c of campaign?.convergences ?? []) for (const r of c.rewards) give(r, { story: `conv:${c.id}` }, 'story');
  let later = 0;
  for (const c of interleave(todo.filter((x) => STORY_GROUPS.includes(x.group) && !taken.has(x.id)))) {
    if (taken.size >= cap) break;
    give(c.id, STORY_FALLBACK ? { level: STORY_FALLBACK_FROM + later++ } : { story: 'later' }, 'story-later');
  }
  // The rest: the level drip first, then a challenge or milestone each, then every other level.
  const rest = interleave(todo.filter((c) => !taken.has(c.id)));
  const drip = LEVEL_DRIP_TO - LEVEL_FROM + 1;
  // (Finish 3 Zombies matches, a first challenge whose reward went to the Story, holds the first character after the drip.)
  const challenges = [FIRST_CHALLENGES.find((ch) => ch.id === 'zombies_matches_3')!, ...characterChallenges()];
  rest.forEach((c, i) => {
    if (i < drip) return give(c.id, { level: characterLevel(i) }, 'level');
    const ch = challenges[i - drip];
    if (ch) return give(c.id, { challenge: ch.id }, ch.milestone ? 'milestone' : 'challenge');
    give(c.id, { level: characterLevel(i - challenges.length) }, 'level');
  });
  return out;
}

/**
 * The weapons' unlocks (owner, 2026-12-13: weapons "largely from milestones and challenges"): each weapon class's first
 * weapon (none in the starter kit) on a level, one a level, and every other one for kills with its class, the goals
 * growing (CLASS_KILL_GOALS), in code order within the class (new guns last: an earlier one never moves).
 */
export function weaponUnlocks(defs: readonly UnlockWeaponDef[]): { unlocks: Unlock[]; challenges: Challenge[] } {
  const hand = defs.filter(handWeapon);
  const classOf = new Map(hand.map((d) => [d.id, weaponClass(d)]));
  const skip = new Set([...STARTER_WEAPONS, ...placedIds('weapon')]);
  const classes = new Map<string, UnlockWeaponDef[]>();
  for (const d of hand) if (!skip.has(d.id)) (classes.get(weaponClass(d)) ?? classes.set(weaponClass(d), []).get(weaponClass(d))!).push(d);
  const started = new Set(STARTER_WEAPONS.map((id) => classOf.get(id)));
  const unlocks: Unlock[] = [];
  const challenges: Challenge[] = [];
  let level = WEAPON_LEVEL_FROM;
  for (const [cls, list] of classes) {
    const killsWith = (c: ChallengeCareer) => Object.entries(c.weaponKills ?? {}).reduce((a, [id, n]) => a + (classOf.get(id) === cls ? n : 0), 0);
    list.forEach((d, i) => {
      const k = started.has(cls) ? i : i - 1;
      if (k < 0) return void unlocks.push({ kind: 'weapon', id: d.id, name: d.displayName, how: { level: level++ }, src: 'level' });
      const goal = CLASS_KILL_GOALS[Math.min(k, CLASS_KILL_GOALS.length - 1)]! + Math.max(0, k - CLASS_KILL_GOALS.length + 1) * 500;
      const id = `${cls}_kills_${goal}`;
      challenges.push({ id, label: `Down ${goal.toLocaleString('en')} with ${CLASS_NAMES[cls] ?? cls}`, goal, count: killsWith });
      unlocks.push({ kind: 'weapon', id: d.id, name: d.displayName, how: { challenge: id }, src: 'challenge' });
    });
  }
  return { unlocks, challenges };
}

/** Level rewards first, by level (those placed by hand before the generated), then the challenges', the Story's, the prizes'. */
const rank = (u: Unlock): number => ('level' in u.how ? u.how.level : 'challenge' in u.how ? 10_000 : 'story' in u.how ? 15_000 : 20_000);
const sorted = (list: Unlock[]): Unlock[] => list.map((u, i) => [u, i] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([u]) => u);

const ALL: Unlock[] = [];
/** Every unlock: those placed by hand and the generated (its weapons once the weapon table is in, its Story with the campaign). */
export const UNLOCKS: readonly Unlock[] = ALL;
let weaponDefs: readonly UnlockWeaponDef[] | null = null;
let campaignIn: UnlockCampaign | null = null;
const storyNames = new Map<string, string>();

function rebuild(): void {
  const weapons = weaponDefs ? weaponUnlocks(weaponDefs) : { unlocks: [], challenges: [] };
  CHALLENGE_LIST.splice(0, CHALLENGE_LIST.length, ...FIRST_CHALLENGES, ...characterChallenges(), ...weapons.challenges);
  ALL.splice(0, ALL.length, ...sorted([...[...PLACED, ...ADDED_CHARACTERS].map((u) => ({ ...u, src: 'placed' as const })), ...characterUnlocks(campaignIn), ...weapons.unlocks]));
}
rebuild();

/** The weapon table is in: the weapons' unlocks and their classes' challenges join (once; sim/weaponTable.ts calls it as it loads). */
export function setUnlockWeapons(defs: readonly UnlockWeaponDef[]): void {
  if (weaponDefs) return;
  weaponDefs = defs;
  rebuild();
}

/** The Story campaign's data is in (client campaign/storyProgress.ts; tests): its characters join (once). */
export function setUnlockCampaign(data: UnlockCampaign): void {
  if (campaignIn) return;
  campaignIn = data;
  for (const s of data.sectors) storyNames.set(s.id, s.name);
  for (const c of data.convergences) storyNames.set(`conv:${c.id}`, c.name);
  rebuild();
}

/** How many the career downed with the weapon class `cls` (weaponClass). 0 until the weapon table is in (setUnlockWeapons). */
export function classDowns(cls: string, c: Pick<ChallengeCareer, 'weaponKills'>): number {
  const kills = c.weaponKills ?? {};
  return (weaponDefs ?? []).reduce((n, d) => n + (handWeapon(d) && weaponClass(d) === cls && Object.prototype.hasOwnProperty.call(kills, d.id) ? kills[d.id]! : 0), 0);
}

export const unlockByKey = (key: string): Unlock | undefined => UNLOCKS.find((u) => unlockKey(u) === key);

/** What a lock check knows: your career and the prize bubbles you found (unlock keys). */
export interface UnlockProgress {
  career: ChallengeCareer & Pick<Career, 'kills' | 'points' | 'matches' | 'wins'>;
  finds: readonly string[];
  /** Characters the Story campaign unlocked (shared campaign/progress.ts CampaignProgress.characters). */
  story?: readonly string[];
}

/** Whether `u` is earned. */
export function unlockEarned(u: Unlock, p: UnlockProgress, level = levelOf(careerXp(p.career)).level): boolean {
  if ('level' in u.how) return level >= u.how.level;
  // (A Story win naming a variant, Aztec Ziggy, unlocks its character.)
  if ('story' in u.how) return !!p.story?.some((id) => baseLook(id) === u.id);
  if ('challenge' in u.how) {
    const ch = challengeById(u.how.challenge);
    return !!ch && ch.count(p.career) >= ch.goal;
  }
  return p.finds.includes(unlockKey(u));
}

/**
 * A match as the career keeps it (owner, 2026-12-13: "you have to unlock guns personally, not find them, if found in
 * game and made a kill with, doesnt count towards any tracking for that weapon until they unlock it themselves"):
 * kills, rounds and hits with a weapon still locked for you (picked up, a themed loadout's, a mode's) are left out of
 * the per-weapon lines (so out of the weapon classes' kill challenges too). The match's totals (kills, headshots,
 * shots, streak: the milestones') keep them. `p` is your progress before the match.
 */
export function trackedSummary(m: MatchSummary, p: UnlockProgress): MatchSummary {
  const open = (id: string) => !lockOf('weapon', id, p);
  const weaponKills = Object.fromEntries(Object.entries(m.weaponKills).filter(([id]) => open(id)));
  const out: MatchSummary = { ...m, weaponKills };
  if (m.weaponRounds) out.weaponRounds = Object.fromEntries(Object.entries(m.weaponRounds).filter(([id]) => open(id)));
  return out;
}

/** The keys of every unlock earned. */
export function earnedUnlocks(p: UnlockProgress): Set<string> {
  const level = levelOf(careerXp(p.career)).level;
  return new Set(UNLOCKS.filter((u) => unlockEarned(u, p, level)).map(unlockKey));
}

/** The unlock that still locks this thing for you, or null when it's open (a starter, or earned). */
export function lockOf(kind: UnlockKind, id: string, p: UnlockProgress): Unlock | null {
  // A character's variant is locked with its base.
  const key = kind === 'character' ? baseLook(id) : id;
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
  if ('story' in u.how) {
    const at = u.how.story;
    if (at === 'later') return 'Story: coming';
    const [owner, map] = at.split('/');
    return map ? `Win ${mapName(map)} in Story` : `${at.startsWith('conv:') ? 'Finish' : 'Repair'} ${storyNames.get(owner!) ?? owner} in Story`;
  }
  return `Find the prize bubble on ${mapName(u.how.prize)}`;
}

/** What a match unlocked: earned with it (`after`) and not before. What its Story win brought comes first: the results name only the first few. */
export function newUnlocks(before: UnlockProgress, after: UnlockProgress): Unlock[] {
  const had = earnedUnlocks(before);
  const now = earnedUnlocks(after);
  const got = UNLOCKS.filter((u) => now.has(unlockKey(u)) && !had.has(unlockKey(u)));
  return [...got.filter((u) => 'story' in u.how), ...got.filter((u) => !('story' in u.how))];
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

/** A goal on its way: a challenge or milestone, how far along, and what it unlocks. */
export interface ChallengeGoal {
  id: string;
  label: string;
  count: number;
  goal: number;
  unlocks: Unlock[];
}

/** The challenges and milestones nearest done (by share of the goal) whose rewards you haven't got: at most `n`. */
export function nearestChallenges(p: UnlockProgress, n = 2): ChallengeGoal[] {
  const out: ChallengeGoal[] = [];
  for (const ch of CHALLENGES) {
    const count = ch.count(p.career);
    if (count >= ch.goal) continue;
    const unlocks = UNLOCKS.filter((u) => 'challenge' in u.how && u.how.challenge === ch.id && lockOf(u.kind, u.id, p));
    if (unlocks.length) out.push({ id: ch.id, label: ch.label, count, goal: ch.goal, unlocks });
  }
  return out.sort((a, b) => b.count / b.goal - a.count / a.goal || a.goal - b.goal).slice(0, n);
}

/** The post-match screen's "Next": the next level's rewards and the challenges nearest done. */
export interface NextGoals {
  level: NextUnlocks | null;
  challenges: ChallengeGoal[];
}

export const nextGoals = (p: UnlockProgress): NextGoals => ({ level: nextUnlocks(p), challenges: nearestChallenges(p) });

/** The most prize finds kept. */
export const FINDS_MAX = 200;

/** Prize finds read back from storage: known unlock keys, each once. */
export function cleanFinds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const k of v) if (typeof k === 'string' && unlockByKey(k) && !out.includes(k)) out.push(k);
  return out.slice(0, FINDS_MAX);
}
