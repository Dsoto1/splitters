import { describe, expect, it } from 'vitest';
import { addMatch, emptyCareer, type MatchSummary } from '../src/net/career.ts';
import { LEVEL_MAX, RANK_POINTS, UNLOCKS, XP_FOR, careerXp, levelOf, levelStep, matchProgress, matchXpLines, unlocksBetween } from '../src/index.ts';

const match = (o: Partial<MatchSummary> = {}): MatchSummary => ({ mode: 'core.deathmatch', result: 'loss', kills: 6, deaths: 4, shots: 100, hits: 25, headshots: 1, bestStreak: 3, seconds: 300, weaponKills: {}, points: 70, ...o });

describe('progression (owner, 2026-11-28): XP and levels from the career', () => {
  it('a level curve: 400 XP to level 2, 100 more each level, capped', () => {
    expect(levelStep(1)).toBe(400);
    expect(levelStep(2)).toBe(500);
    expect(levelStep(100)).toBe(2500);
    expect(levelOf(0)).toEqual({ xp: 0, level: 1, into: 0, need: 400 });
    expect(levelOf(399).level).toBe(1);
    expect(levelOf(400)).toEqual({ xp: 400, level: 2, into: 0, need: 500 });
    expect(levelOf(1000)).toEqual({ xp: 1000, level: 3, into: 100, need: 600 });
    expect(levelOf(1e9).level).toBe(LEVEL_MAX);
    expect(levelOf(1e9).need).toBe(0);
  });

  it("a match's XP: its score, a win and taking part", () => {
    expect(matchXpLines(match())).toEqual([
      { id: 'score', label: 'Score', xp: 70 },
      { id: 'match', label: 'Match played', xp: XP_FOR.match },
    ]);
    expect(matchXpLines(match({ result: 'win', points: undefined, kills: 3 })).map((l) => l.xp)).toEqual([30, XP_FOR.win, XP_FOR.match]);
    expect(matchXpLines(match({ kills: 0, points: 0 })).map((l) => l.id)).toEqual(['match']);
    expect(RANK_POINTS.wave).toBe(30);
  });

  it("XP is the career's: what a match adds to it is the match's XP", () => {
    let c = emptyCareer();
    for (const m of [match(), match({ result: 'win', points: 240 }), match({ kills: 0, points: 0 })]) {
      const p = matchProgress(c, m);
      c = addMatch(c, m);
      expect(careerXp(c)).toBe(p.before.xp + p.xp);
      expect(p.after.xp).toBe(careerXp(c));
    }
    expect(careerXp(c)).toBe(70 + 240 + 3 * XP_FOR.match + XP_FOR.win);
  });

  it('the post-match progress: level before and after, stats, waves and an empty unlocks row', () => {
    const c = addMatch(emptyCareer(), match({ points: 350 }));
    const p = matchProgress(c, match({ result: 'win', points: 200, mode: 'core.zombies' }), 4);
    expect(p.before.level).toBe(1);
    expect(p.after.level).toBe(2);
    expect(p.xp).toBe(200 + XP_FOR.win + XP_FOR.match);
    expect(p.stats).toMatchObject({ kills: 6, deaths: 4, accuracy: 25, waves: 4, seconds: 300 });
    expect(p.unlocked).toEqual([]);
    expect(UNLOCKS).toEqual([]);
    expect(unlocksBetween(1, 50)).toEqual([]);
    expect(matchProgress(c, match()).stats.waves).toBeUndefined();
  });
});
