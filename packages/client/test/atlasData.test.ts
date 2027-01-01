/**
 * What Story's pages say (frontend/design/atlasData.ts, campaign/storyMatch.ts), from the campaign as it is and from made-up ones: the size shown is the size
 * started, nothing of a sealed mission or of a convergence not found is in what the pages are made from, and they open where the player is.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAME_MODES, cycleStartHours, emptyProgress, loadMap, mapPlayerCaps, playableModes, playerCap, readCampaign, recordWin, resolveBackdrop, rulesFromSetup, type CampaignData, type CampaignProgress, type MapDocument, type StageMatch } from '@tiletrigger/shared';
import { stageMode, stageSize, storyStageSetup } from '../src/campaign/storyMatch.ts';
import { matchSize } from '../src/frontend/quickPlay.ts';
import { startHour } from '../src/frontend/storyScreen.ts';
import { missionToShow, objective, placeToOpen, places, sealedBy, sizeWord, timeWord, type Mission } from '../src/frontend/design/atlasData.ts';

const root = new URL('../../../', import.meta.url);
const CAMPAIGN = readCampaign(JSON.parse(readFileSync(new URL('content/campaign.json', root), 'utf8')));
const maps = new Map<string, MapDocument>();
const mapOf = (key: string): MapDocument => {
  const had = maps.get(key);
  if (had) return had;
  const r = loadMap(JSON.parse(readFileSync(new URL(`maps/${key}.json`, root), 'utf8')));
  if (!r.ok) throw new Error(`${key} doesn't load`);
  maps.set(key, r.map);
  return r.map;
};
/** A campaign of one place with `n` missions, and one to find behind it. */
const made = (n: number): CampaignData => ({
  sectors: ['one', 'two'].map((id) => ({ id, name: `Sector ${id}`, classification: 'future' as const, period: 'Later', description: 'Somewhere.', maps: Array.from({ length: n }, (_, i) => ({ map: `${id}_map${i + 1}`, unlock: `core.${id}${i + 1}` })), boss: { character: 'core.boss', companions: [] }, rewards: [`core.reward_${id}`], expedition: { crew: 8, allies: [] } })),
  convergences: [{ id: 'meeting', name: 'Hidden Meeting', description: 'Both.', sectors: ['one', 'two'], maps: ['secret_map'], rewards: ['core.secret'] }],
});
const winning = (data: CampaignData, wins: readonly (readonly [string, string])[]): CampaignProgress => wins.reduce((p, [owner, map]) => recordWin(p, data, owner, map).progress, emptyProgress());

describe('a mission’s match', () => {
  const missions: { m: StageMatch & { map: string }; crew: number }[] = [...CAMPAIGN.sectors.flatMap((s) => s.maps.map((m) => ({ m, crew: s.expedition.crew }))), ...CAMPAIGN.convergences.flatMap((c) => c.maps.map((map) => ({ m: { map }, crew: 10 })))];
  for (const most of [16, 64])
    it(`is as large as the page says it is, every mission, where ${most} may play`, () => {
      expect(missions.length).toBeGreaterThan(5);
      for (const { m, crew } of missions) {
        const map = mapOf(m.map);
        const modes = playableModes(map);
        const mode = stageMode(m, modes);
        const setup = storyStageSetup(m, crew, map, m.map, modes, most);
        const { rules, fill } = rulesFromSetup(setup, map, playerCap(mode, map, most).max);
        expect(rules.mode, m.map).toBe(mode);
        const said = stageSize(m, crew, mode, (x) => mapPlayerCaps(map, x).recommended, most);
        expect(said, m.map).toEqual(matchSize(rules, fill));
        expect(said.players, m.map).toBeLessThanOrEqual(most);
      }
    });

  it('has a goal in every mode, and says what a first win leads to', () => {
    const m = (last: boolean, state: 'next' | 'done' = 'next') => ({ n: 1, state, map: 'x', match: {}, last, unlocks: [] }) satisfies Mission;
    expect(objective('core.tdm', m(false), 'future')).toBe('Outscore the opposing team to open the next mission.');
    expect(objective('core.tdm', m(true), 'future')).toBe('Outscore the opposing team to repair the sector.');
    expect(objective('core.tdm', m(true, 'done'), 'future')).toBe('Outscore the opposing team.');
    for (const mode of GAME_MODES) expect(objective(mode, m(false), 'future'), mode).toMatch(/^[A-Z][^.]+ to open the next mission\.$/);
  });

  it('says its size and its time of day in a word', () => {
    expect([{ players: 12, teams: [6, 6] }, { players: 36, teams: [14, 22] }, { players: 8 }].map(sizeWord)).toEqual(['6v6', '14v22', '8 players']);
    expect([0, 6.5, 12, 17.75, 19, 23].map((h) => timeWord(h)!.word)).toEqual(['Night', 'Dawn', 'Day', 'Sunset', 'Dusk', 'Night']);
    expect(timeWord(null)).toBeNull();
  });

  it('begins at the hour its map says once that is loaded; till then at the index’s, by day where that says nothing', () => {
    const card = (hour?: number | null) => ({ metadata: { id: 'x', name: 'X', description: '', author: '', recommendedPlayers: { min: 2, max: 8 }, ...(hour === undefined ? {} : { hour }) } });
    expect([card(), card(6.5), card(null)].map(startHour)).toEqual([12, 6.5, null]);
    const map = mapOf(CAMPAIGN.sectors[0]!.maps[0]!.map);
    expect(startHour({ ...card(1), map })).toBe(cycleStartHours(map, resolveBackdrop(map).sky));
  });
});

describe('the places', () => {
  for (const n of [1, 2, 3, 6])
    it(`${n} mission${n > 1 ? 's' : ''}: one open, the others sealed, with nothing of theirs`, () => {
      const data = made(n);
      const [first] = places(data, emptyProgress());
      expect(first!.missions.map((m) => m.state)).toEqual(['next', ...Array.from({ length: n - 1 }, () => 'locked')]);
      expect(first!.missions.slice(1).every((m) => Object.keys(m).join() === 'n,state')).toBe(true);
      const words = JSON.stringify(places(data, emptyProgress()));
      for (let i = 2; i <= n; i++) for (const id of ['one', 'two']) for (const w of [`${id}_map${i}`, `core.${id}${i}`]) expect(words, w).not.toContain(w);
      // (Who the whole sector brings is told with its last mission, not before.)
      if (n > 1) expect(words).not.toMatch(/core\.(reward_|boss)/);
      expect(words).not.toMatch(/Hidden Meeting|secret|meeting/);
    });

  it('a convergence is there once found, and not one word of it before', () => {
    const data = made(1);
    expect(places(data, winning(data, [['one', 'one_map1']])).map((p) => p.id)).toEqual(['one', 'two']);
    const found = places(data, winning(data, [['one', 'one_map1'], ['two', 'two_map1']]));
    expect(found.map((p) => p.id)).toEqual(['one', 'two', 'meeting']);
    expect(found[2]).toMatchObject({ kind: 'convergence', name: 'Hidden Meeting', status: 'available', won: 0 });
  });

  it('opens where one was last, else on the first begun, else on the first not repaired; there on the mission to win', () => {
    const data = made(2);
    const at = (wins: readonly (readonly [string, string])[], last: string | null = null) => {
      const place = placeToOpen(places(data, winning(data, wins)), last);
      return `${place.id} ${missionToShow(place).n}`;
    };
    expect(at([])).toBe('one 1');
    expect(at([['two', 'two_map1']])).toBe('two 2');
    expect(at([['two', 'two_map1']], 'one')).toBe('one 1');
    expect(at([['one', 'one_map1'], ['one', 'one_map2']])).toBe('two 1');
    expect(at([['one', 'one_map1'], ['one', 'one_map2']], 'one')).toBe('one 1');
    // (Asked for one still sealed, it shows the one before it.)
    const [one] = places(data, emptyProgress());
    expect(missionToShow(one!, 2).n).toBe(1);
    expect(sealedBy(2)).toBe('Win mission 1 first.');
  });
});
