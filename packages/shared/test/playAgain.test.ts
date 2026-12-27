import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, initPhysics, normalizeSetup, rulesForAgain, rulesForTravel, rulesFromSetup, type MatchRules } from '../src/index.ts';
import { BotFiller, HostControl, Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A yard whose usual most is 12, 6 against 6 (as a Story map's, which its missions go past). */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  const caps = { recommended: 12, max: 12 };
  return { ...map, metadata: { ...map.metadata, playerCaps: { 'core.tdm': caps, 'core.deathmatch': caps } } };
};
const tdm = (teamSizes: number[], more: Partial<MatchRules> = {}): MatchRules => ({ ...DEFAULT_RULES['core.tdm'], teamSizes, ...more });
/** The sides of a match started with these. */
const sidesOf = ({ rules, fill }: { rules: MatchRules; fill: number }): number[] => {
  const match = new Match(yard(), rules, 3);
  const bots = new BotFiller(match);
  bots.join('You', undefined, fill);
  const sides = match.teams!.map((t) => match.combatants().filter((c) => c.faction === t.id).length);
  match.destroy();
  return sides;
};

describe('Play again is the same match once more', () => {
  it('the sides and the players stay, uneven ones and ones past the map\'s usual most', () => {
    for (const sizes of [[6, 6], [10, 12], [14, 14], [3, 9], [5, 5, 8]]) {
      const all = sizes.reduce((a, b) => a + b, 0);
      const again = rulesForAgain(tdm(sizes), undefined, all);
      expect(again).toEqual({ rules: tdm(sizes), fill: all });
      if (sizes.length === 2) expect(sidesOf(again), sizes.join(' v ')).toEqual(sizes);
    }
    // (A change of map evens the sides out and keeps to the map's most: what Play again went by.)
    expect(rulesForTravel(tdm([14, 14]), yard(), 28, 'core.tdm', 14)).toMatchObject({ fill: 12, rules: { teamSizes: [6, 6] } });
    expect(rulesForAgain({ ...DEFAULT_RULES['core.deathmatch'] }, undefined, 20).fill).toBe(20);
  });

  it('so does all that Match Setup sets', () => {
    const map = yard();
    const chosen = { teams: [7, 4], teamNames: ['Reds', 'Blues'], teamColors: ['#aa2222', '#2222aa'], lethality: 'arcade', ballistics: 'advanced', respawn: 5, friendlyFire: 'on', gravity: 0.5, weather: 'fog', weaponSet: 'chaos', leaders: 'vip', headshots: 'only' };
    for (const [mode, own] of [['core.tdm', {}], ['core.koth', { hill: 45 }], ['core.ctf', { flagReturn: 10 }]] as const) {
      const { rules, fill } = rulesFromSetup(normalizeSetup({ map: map.metadata.id, mode, bots: 10, skill: 'easy', ...chosen, ...own })!, map);
      expect(rules).toMatchObject({ teamSizes: [7, 4], teamNames: ['Reds', 'Blues'], lethality: 'arcade' });
      expect(rulesForAgain(rules, {}, fill), mode).toEqual({ rules, fill });
    }
  });

  it('what the host saved for the next match counts, on the same sides', () => {
    const match = new Match(yard(), tdm([10, 12], { friendlyFire: 'on', weather: 'fog' }), 3);
    const bots = new BotFiller(match);
    const control = new HostControl(match, bots, 22);
    bots.join('Host', undefined, 22);
    control.apply({ c: 'rules', rules: { scoreLimit: 90, timeLimitSeconds: 1200, friendlyFire: 'off', weather: null } });
    const again = rulesForAgain(match.rules, control.state().pending, control.fill);
    expect(again.fill).toBe(22);
    expect(again.rules).toMatchObject({ teamSizes: [10, 12], scoreLimit: 90, timeLimitSeconds: 1200 });
    expect(again.rules.friendlyFire).toBeUndefined();
    expect(again.rules.weather).toBeUndefined();
    // Teams the host changed in play are the ones that play again.
    control.apply({ c: 'bots', teamSizes: [4, 9] });
    expect(sidesOf(rulesForAgain(match.rules, control.state().pending, control.fill))).toEqual([4, 9]);
    match.destroy();
  });

  it('a match of people alone stays one', () => {
    const again = rulesForAgain(tdm([10, 12]), undefined, 0);
    expect(again).toEqual({ rules: tdm([10, 12]), fill: 0 });
    expect(sidesOf(again)).toEqual([1, 0]);
  });
});
