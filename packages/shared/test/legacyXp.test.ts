import { describe, expect, it } from 'vitest';
import { addMatch, emptyCareer, levelOf, matchProgress, careerXp, careerProblem, readCareer, type MatchSummary } from '../src/index.ts';

/** A career from before points, with new matches (docs/SAVE_INTEGRITY.md, SV08): the preview, the saved XP and the level agree. */
const assistWin: MatchSummary = { mode: 'core.tdm', result: 'win', kills: 0, deaths: 2, assists: 10, shots: 40, hits: 10, headshots: 0, bestStreak: 0, seconds: 120, weaponKills: {}, points: 50 };

describe('SV08: legacy XP and new earnings', () => {
  it("an old career (kills, no points) keeps its kills' score and adds a match's points once", () => {
    const old = readCareer({ ...emptyCareer(), matches: 1, wins: 1, kills: 20, deaths: 5, shots: 200, hits: 60, seconds: 300, weaponKills: { 'core.rifle': 20 }, points: undefined })!;
    expect(careerXp(old)).toBe(275);
    const preview = matchProgress(old, assistWin);
    const saved = addMatch(old, assistWin);
    expect(careerXp(old) + preview.xp).toBe(400);
    expect(careerXp(saved)).toBe(400);
    expect(levelOf(careerXp(saved))).toEqual(preview.after);
    expect(careerProblem(saved)).toBeNull();
  });

  it('a modern career is unchanged by it; an older browser’s summary (no points) adds its kills’ worth, as the preview does', () => {
    const modern = addMatch(emptyCareer(), { ...assistWin, kills: 15, weaponKills: { 'core.rifle': 15 }, bestStreak: 3, points: 200 });
    expect(modern.points).toBe(200);
    expect(addMatch(modern, assistWin).points).toBe(250);
    const noPoints: MatchSummary = { ...assistWin, kills: 4, weaponKills: { 'core.rifle': 4 }, bestStreak: 2, points: undefined };
    expect(careerXp(addMatch(modern, noPoints))).toBe(careerXp(modern) + matchProgress(modern, noPoints).xp);
  });
});
