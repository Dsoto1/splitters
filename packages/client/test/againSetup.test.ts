import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BROWSER_MAX_PLAYERS, loadMap, mapPlayerCaps, rulesFromSetup, type MapDocument, type MatchSetup } from '@tiletrigger/shared';
import { againSetup, loadQuickPrefs, matchSize, playedQuick, quickSetup, quickSize, saveQuickPrefs, sizeLine, type QuickPrefs } from '../src/frontend/quickPlay.ts';

/**
 * T02 (owner's recording, 2026-12-15): a 32v32 two-player St. Jasper's (maps/st_johns.json) ran 12v12. Custom match's
 * Start recorded only the mode and map as the Play picker's Again, and Again rebuilt the map's own size (quickSetup).
 */

const map = (id: string): MapDocument => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(`${id} failed to load`);
  return r.map;
};

/** localStorage for loadQuickPrefs / saveQuickPrefs. */
function storage() {
  const m = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
}

const jasper = map('st_johns');
const custom: MatchSetup = { map: 'st_johns', mode: 'core.tdm', bots: 63, skill: 'hard', scoreLimit: 120, minutes: 20, scoreAuto: false, timeAuto: false, teams: [32, 32], weather: 'rain' } as MatchSetup;

describe('Again after a Custom match replays its whole setup (T02)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("the map's own size is 12v12: what Again played for a 32v32 Custom match", () => {
    expect(mapPlayerCaps(jasper, 'core.tdm').recommended).toBe(24);
    expect(quickSetup('core.tdm', jasper, 'st_johns', BROWSER_MAX_PLAYERS).teams).toEqual([12, 12]);
  });

  it('a Custom Start keeps the whole setup and its size; Again finds it for that mode and map only', () => {
    storage();
    const { rules, fill } = rulesFromSetup(custom, jasper, BROWSER_MAX_PLAYERS);
    expect(rules.teamSizes).toEqual([32, 32]);
    saveQuickPrefs(playedQuick(loadQuickPrefs(), 'core.tdm', 'st_johns', { setup: custom, size: matchSize(rules, fill) }));
    const prefs = loadQuickPrefs();
    expect([prefs.mode, prefs.last]).toEqual(['core.tdm', 'st_johns']);
    const again = againSetup(prefs, 'core.tdm', 'st_johns');
    expect(again).toEqual(custom);
    // Replayed: 32v32 with its own rules, not the map's 12v12.
    const replay = rulesFromSetup(again!, jasper, BROWSER_MAX_PLAYERS);
    expect(replay.rules.teamSizes).toEqual([32, 32]);
    expect(replay.rules.timeLimitSeconds).toBe(20 * 60);
    expect(replay.rules.weather).toBe('rain');
    expect(sizeLine(prefs.size!)).toBe('32v32 · 64 players');
    // Another mode or map: not this setup.
    expect(againSetup(prefs, 'core.ctf', 'st_johns')).toBeNull();
    expect(againSetup(prefs, 'core.tdm', 'sandgate')).toBeNull();
  });

  it("a picker match after it forgets the Custom setup (Again is then the picker's match), and an Again of it keeps it", () => {
    const p: QuickPrefs = playedQuick({ mode: null, last: null }, 'core.tdm', 'st_johns', { setup: custom, size: { players: 64, teams: [32, 32] } });
    const again = playedQuick(p, 'core.tdm', 'st_johns', { setup: againSetup(p, 'core.tdm', 'st_johns')!, size: { players: 64, teams: [32, 32] } });
    expect(againSetup(again, 'core.tdm', 'st_johns')).toEqual(custom);
    const picker = playedQuick(p, 'core.tdm', 'sandgate', { size: { players: 16, teams: [8, 8] } });
    expect(picker.setup).toBeUndefined();
    expect(againSetup(picker, 'core.tdm', 'sandgate')).toBeNull();
  });

  it('a saved setup or size that is not one is dropped on load', () => {
    storage();
    localStorage.setItem('tiletrigger.quickPlay', JSON.stringify({ mode: 'core.tdm', last: 'st_johns', setup: { map: 3 }, size: { players: 'many' } }));
    const p = loadQuickPrefs();
    expect(p.setup).toBeUndefined();
    expect(p.size).toBeUndefined();
  });
});

describe('the picker says the size of each match (T02)', () => {
  it('as quickSetup plays it: two even teams, or everyone in Deathmatch, within this device', () => {
    expect(sizeLine(quickSize('core.tdm', 24, BROWSER_MAX_PLAYERS))).toBe('12v12 · 24 players');
    expect(sizeLine(quickSize('core.ctf', 13, BROWSER_MAX_PLAYERS))).toBe('6v6 · 12 players');
    expect(sizeLine(quickSize('core.deathmatch', 8, BROWSER_MAX_PLAYERS))).toBe('8 players');
    expect(sizeLine(quickSize('core.tdm', 24, 12))).toBe('6v6 · 12 players');
    for (const mode of ['core.tdm', 'core.deathmatch', 'core.ctf'] as const) {
      const s = quickSetup(mode, jasper, 'st_johns', BROWSER_MAX_PLAYERS);
      const size = quickSize(mode, mapPlayerCaps(jasper, mode).recommended, BROWSER_MAX_PLAYERS);
      expect(s.teams).toEqual(size.teams);
      expect(s.bots + 1).toBe(size.players);
    }
  });

  it("a match's size from its rules: teams, else everyone", () => {
    expect(matchSize({ teamSizes: [32, 32] }, 64)).toEqual({ players: 64, teams: [32, 32] });
    expect(matchSize({}, 9)).toEqual({ players: 9 });
  });
});
