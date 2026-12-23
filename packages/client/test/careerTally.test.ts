import { describe, expect, it } from 'vitest';
import { MATCH_LIMITS, emptyCareer, matchProblem, vouchLine, vouchProblem, type GameEvent } from '@tiletrigger/shared';
import { CareerTally } from '../src/game/careerTally.ts';
import { cardLines } from '../src/game/profileCard.ts';

const ME = 3;
// Slots 0-3 on team A, 4-7 on team B.
const team = (s: number) => (s < 4 ? 'a' : 'b');
const tally = () => new CareerTally(() => ME, (a, b) => team(a) !== team(b), 0);
const shot = (s: number, w: string, hit: (number | null)[], fl?: number[]): GameEvent => ({ e: 'shot', s, w, from: [0, 0, 0], to: hit.map(() => [1, 1, 1]), hit, ...(fl ? { fl } : {}) });
const kill = (killer: number | null, victim: number, weapon = 'core.rifle', o: { hs?: 1; tk?: 1 } = {}): GameEvent => ({ e: 'kill', killer, victim, weapon, ...o });

describe('career tally', () => {
  it('counts your rounds, hits on enemies, kills, deaths, streaks and weapons from the events', () => {
    const t = tally();
    t.event(shot(ME, 'core.rifle', [5])); // a hit on an enemy
    t.event(shot(ME, 'core.rifle', [1])); // a teammate: no hit
    t.event(shot(ME, 'core.rifle', [null]));
    t.event(shot(ME, 'core.shotgun', [5, 6, null, 5])); // pellets
    t.event(shot(ME, 'core.rifle', [5], [0])); // still flying: its impact decides
    t.event({ e: 'impact', s: ME, w: 'core.rifle', from: [0, 0, 0], to: [1, 1, 1], hit: 6 });
    t.event(shot(4, 'core.rifle', [ME])); // someone else's
    t.event(kill(ME, 5, 'core.rifle', { hs: 1 }));
    t.event(kill(ME, 6, 'core.shotgun'));
    t.event(kill(ME, 1, 'core.rifle', { tk: 1 })); // a team kill counts nothing
    t.event(kill(4, ME));
    t.event(kill(ME, 7, 'core.rifle'));
    t.event(kill(ME, 4, 'core.fall')); // not a weapon: a kill, no weapon
    expect({ shots: t.shots, hits: t.hits, kills: t.kills, deaths: t.deaths, headshots: t.headshots, best: t.bestStreak }).toEqual({ shots: 8, hits: 5, kills: 4, deaths: 1, headshots: 1, best: 2 });
    const s = t.finish({ e: 'round_end', winner: null, team: 'a' }, 'core.tdm', 'a', 120_000, 'Phase 0 Arena');
    // (Phase 3: the map, and rounds and hits by gun.)
    expect(s).toEqual({ mode: 'core.tdm', result: 'win', kills: 4, deaths: 1, shots: 8, hits: 5, headshots: 1, bestStreak: 2, seconds: 120, weaponKills: { 'core.rifle': 2, 'core.shotgun': 1 }, map: 'Phase 0 Arena', weaponRounds: { 'core.rifle': [4, 2], 'core.shotgun': [4, 3] }, at: expect.any(Number) });
    expect(matchProblem(s)).toBeNull();
    // Once per match.
    expect(t.finish({ e: 'round_end', winner: null, team: 'a' }, 'core.tdm', 'a', 130_000)).toBeNull();
    t.reset(200_000);
    expect(t.kills).toBe(0);
  });

  it("a long match with more downed than the hub keeps of one match stays one it takes: counted up to its limit", () => {
    const t = tally();
    for (let i = 0; i < MATCH_LIMITS.kills + 120; i++) t.event(kill(ME, 1000 + i, i % 2 ? 'core.rifle' : 'core.shotgun', i % 4 ? {} : { hs: 1 }));
    const s = t.finish({ e: 'round_end', winner: null, outcome: 'defeat' }, 'core.zombies', null, 1_500_000)!;
    expect(matchProblem(s)).toBeNull();
    expect(s).toMatchObject({ kills: 500, bestStreak: 500, headshots: 125, weaponKills: { 'core.rifle': 250, 'core.shotgun': 250 } });
    t.reset(2_000_000);
    for (let i = 0; i < MATCH_LIMITS.deaths + 9; i++) t.event(kill(5, ME));
    expect(matchProblem(t.finish({ e: 'round_end', winner: 5 }, 'core.deathmatch', null, 9_000_000))).toBeNull();
  });

  it("a long match with more rounds fired than the hub keeps of one match stays one it takes too (a shotgun's pellets count one by one)", () => {
    const t = tally();
    const pellets = Array.from({ length: 9 }, (_, i) => (i % 3 ? 5 : null));
    for (let i = 0; i * pellets.length < MATCH_LIMITS.shots + 900; i++) t.event(shot(ME, i % 2 ? 'core.shotgun' : 'core.rifle', pellets));
    // Rounds that were still flying land after the count is full.
    for (let i = 0; i < 40; i++) t.event({ e: 'impact', s: ME, w: 'core.rifle', from: [0, 0, 0], to: [1, 1, 1], hit: 6 });
    const s = t.finish({ e: 'round_end', winner: null, outcome: 'defeat' }, 'core.zombies', null, 9_000_000)!;
    expect(matchProblem(s)).toBeNull();
    expect(s.shots).toBe(MATCH_LIMITS.shots);
    expect(s.hits / s.shots).toBeCloseTo(2 / 3, 3);
  });

  it("a host's report about such a match stays one the hub takes, for every friend in it", () => {
    const report = { code: 'ABC123', mode: 'core.zombies', lines: [vouchLine('a', 'loss', 620, 1, 1500), vouchLine('b', 'loss', 12, 700, 5 * 3600)] };
    expect(vouchProblem(report)).toBeNull();
    expect(report.lines).toEqual([
      { sub: 'a', result: 'loss', kills: 500, deaths: 1, seconds: 1500 },
      { sub: 'b', result: 'loss', kills: 12, deaths: 500, seconds: 4 * 3600 },
    ]);
  });

  it('counts your assists from the kill events (not your own kills, not a team kill)', () => {
    const t = tally();
    t.event({ e: 'kill', killer: 2, victim: 5, weapon: 'core.rifle', as: [ME, 1] });
    t.event({ e: 'kill', killer: 1, victim: 6, weapon: 'core.rifle', as: [2] });
    t.event({ e: 'kill', killer: ME, victim: 7, weapon: 'core.rifle', as: [1] });
    expect(t.assists).toBe(1);
    const s = t.finish({ e: 'round_end', winner: null, team: 'a' }, 'core.tdm', 'a', 120_000);
    expect(s?.assists).toBe(1);
    expect(matchProblem(s)).toBeNull();
    t.reset(200_000);
    expect(t.assists).toBe(0);
  });

  it('reads the result for teams, free-for-all and co-op, and skips a match you were hardly in', () => {
    const at = (ev: Extract<GameEvent, { e: 'round_end' }>, myTeam: string | null = null) => tally().finish(ev, 'core.deathmatch', myTeam, 60_000)?.result;
    expect(at({ e: 'round_end', winner: null, team: 'b' }, 'a')).toBe('loss');
    expect(at({ e: 'round_end', winner: null, team: null }, 'a')).toBe('draw');
    expect(at({ e: 'round_end', winner: ME })).toBe('win');
    expect(at({ e: 'round_end', winner: 5 })).toBe('loss');
    expect(at({ e: 'round_end', winner: null })).toBe('draw');
    expect(at({ e: 'round_end', winner: null, outcome: 'victory' })).toBe('win');
    expect(at({ e: 'round_end', winner: null, outcome: 'defeat' })).toBe('loss');
    expect(tally().finish({ e: 'round_end', winner: ME }, 'core.deathmatch', null, 10_000)).toBeNull();
  });

  it("writes the profile card's lines", () => {
    const career = { ...emptyCareer(), matches: 3, wins: 1, kills: 30, deaths: 20, shots: 400, hits: 100, weaponKills: { 'core.rifle': 20 } };
    const l = cardLines({ name: 'Flavius', verified: true, character: 'Ranger', favClass: 'medic', career, where: 'account' }, { kills: 4, deaths: 2, shots: 10, hits: 3 }, true);
    expect(l.sub).toMatch(/^Ranger · ★ \S/);
    expect(l.match).toBe('This match: 4 K · 2 D · 30% accuracy');
    expect(l.career).toMatch(/^Career: 3 matches · 1 win \(33%\) · K\/D 1\.50 · 25% accuracy · \S/);
    expect(cardLines({ name: 'G', verified: false, character: 'Ranger', favClass: null, career: emptyCareer(), where: 'browser' }, null, false)).toMatchObject({ sub: 'Ranger', match: '', career: 'Career: your first match' });
  });
});
