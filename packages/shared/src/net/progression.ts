/**
 * Progression (owner, 2026-11-28; docs/PLAYER_PROFILES_PLAN.md, "Progression"): experience (XP) and levels, shown only after the match, on the
 * post-match screen (client game/progressScreen.ts). Nothing here shows or interrupts during play.
 *
 * XP is worked out from the career (net/career.ts), never stored on its own: your XP is `careerXp(career)`, and a
 * match's XP is what its summary adds. So it is kept wherever the career is (a guest's in this browser, a signed-in
 * player's on the hub with the profile) and the hub needs nothing new: it already checks each summary is plausible
 * (`matchProblem`) before adding it. A match's XP comes from its score (kills, assists, objective plays and, in a wave
 * mode, each wave survived, as rank points: content/ranks.ts), a win, and taking part.
 *
 * Unlocks (LittleBigPlanet-style: characters, weapons, maps, modes and tilesets, earned by a level, a challenge or a
 * prize bubble) are net/unlocks.ts; the post-match screen shows a match's on its Unlocked row.
 */
import { careerRankPoints, type Career, type MatchSummary } from './career.ts';
import type { NextGoals, Unlock } from './unlocks.ts';

/** XP for taking part in a match that counts (MATCH_MIN_SECONDS or more), and for winning it. */
export const XP_FOR = { match: 25, win: 50 } as const;

/** XP from level `n` to level `n + 1`: 400 at level 1, 100 more each level, at most 2500. A good match is 150-300 XP. */
export const levelStep = (n: number): number => Math.min(2500, 400 + 100 * (Math.max(1, n) - 1));
/** The highest level. */
export const LEVEL_MAX = 999;

/** Where an XP total stands: the level, the XP into it and the XP that level needs (0 at LEVEL_MAX). */
export interface LevelInfo {
  xp: number;
  level: number;
  into: number;
  need: number;
}

/** The level for an XP total. */
export function levelOf(xp: number): LevelInfo {
  const total = Math.max(0, Math.floor(xp));
  let level = 1;
  let left = total;
  while (level < LEVEL_MAX && left >= levelStep(level)) {
    left -= levelStep(level);
    level++;
  }
  return { xp: total, level, into: level < LEVEL_MAX ? left : 0, need: level < LEVEL_MAX ? levelStep(level) : 0 };
}

/** A career's XP: its score (rank points), its matches and its wins. */
export const careerXp = (c: Pick<Career, 'kills' | 'points' | 'matches' | 'wins'>): number => careerRankPoints(c) + XP_FOR.match * c.matches + XP_FOR.win * c.wins;

/** One line of a match's XP on the post-match screen. */
export interface XpLine {
  id: 'score' | 'win' | 'match';
  label: string;
  xp: number;
}

/** What a match's summary is worth, line by line (only lines worth something; taking part always is). */
export function matchXpLines(m: Pick<MatchSummary, 'kills' | 'points' | 'result'>): XpLine[] {
  const score = Math.max(0, m.points ?? m.kills * 10);
  return [
    ...(score ? [{ id: 'score' as const, label: 'Score', xp: score }] : []),
    ...(m.result === 'win' ? [{ id: 'win' as const, label: 'Win', xp: XP_FOR.win }] : []),
    { id: 'match' as const, label: 'Match played', xp: XP_FOR.match },
  ];
}

/** A match's progress, for the post-match screen. */
export interface MatchProgress {
  before: LevelInfo;
  after: LevelInfo;
  /** The match's XP, and its lines. */
  xp: number;
  lines: XpLine[];
  /** Rewards this match unlocked (net/unlocks.ts newUnlocks). */
  unlocked: Unlock[];
  /** The nearest goals: the next level with rewards and the XP to it, and the challenges nearest done (net/unlocks.ts nextGoals); absent with unlocks off. */
  next?: NextGoals | null;
  /** The match's own numbers, for the screen's stats. */
  stats: { kills: number; deaths: number; assists: number; accuracy: number | null; headshots: number; bestStreak: number; seconds: number; waves?: number };
}

/** The progress a match makes on a career (`before`: the career without it). `waves`: wave modes' waves survived. */
export function matchProgress(before: Career, m: MatchSummary, waves?: number, unlocked: Unlock[] = []): MatchProgress {
  const from = careerXp(before);
  const lines = matchXpLines(m);
  const xp = lines.reduce((a, l) => a + l.xp, 0);
  const a = levelOf(from);
  const b = levelOf(from + xp);
  return {
    before: a,
    after: b,
    xp,
    lines,
    unlocked,
    stats: { kills: m.kills, deaths: m.deaths, assists: m.assists ?? 0, accuracy: m.shots > 0 ? Math.round((m.hits / m.shots) * 100) : null, headshots: m.headshots, bestStreak: m.bestStreak, seconds: m.seconds, ...(waves !== undefined ? { waves } : {}) },
  };
}
