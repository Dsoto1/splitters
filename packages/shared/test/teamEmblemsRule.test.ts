import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, normalizeSetup, rulesFromSetup, type GameMode, type MatchSetup } from '../src/index.ts';
import { makeMap } from './helpers.ts';

const map = (() => {
  const m = makeMap([{ id: 'a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[0, 0, 0]]);
  return { ...m, metadata: { ...m.metadata, id: 'test_yard', supportedModes: ['core.tdm', 'core.deathmatch'] as GameMode[] } };
})();
const setup = (over: Partial<MatchSetup> = {}): MatchSetup => ({ map: 'test_yard', mode: 'core.tdm', bots: 7, skill: 'normal', scoreLimit: DEFAULT_RULES['core.tdm'].scoreLimit, minutes: 10, ...over });

describe('team identities in a match (MatchRules.teamEmblems; Custom match teams part 2)', () => {
  it("Match setup's identities reach the rules, unknown ids as plain teams, one a team", () => {
    const { rules } = rulesFromSetup(setup({ teams: [4, 4, 4], teamNames: ['Rook', 'Echo', ''], teamEmblems: ['rook', 'bogus', 'volt', 'tide'] }), map);
    expect(rules.teamEmblems).toEqual(['rook', '', 'volt']);
  });

  it('none chosen: no field (a host reads as before)', () => {
    expect(rulesFromSetup(setup({ teams: [4, 4] }), map).rules.teamEmblems).toBeUndefined();
    expect(rulesFromSetup(setup({ teams: [4, 4], teamEmblems: ['', 'nope'] }), map).rules.teamEmblems).toBeUndefined();
    expect(rulesFromSetup(setup({ mode: 'core.deathmatch', teamEmblems: ['tide'] }), map).rules.teamEmblems).toBeUndefined();
  });

  it('a saved setup keeps a list, drops anything else', () => {
    expect(normalizeSetup({ ...setup(), teamEmblems: ['tide', 'volt'] })?.teamEmblems).toEqual(['tide', 'volt']);
    expect(normalizeSetup({ ...setup(), teamEmblems: 'tide' })?.teamEmblems).toBeUndefined();
  });
});
