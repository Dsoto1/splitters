import { DEFAULT_RULES } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { followedSkill, mapDefaultSetup } from '../src/frontend/quickPlay.ts';

describe('Custom match on another map: its own defaults (owner, 2026-12-14)', () => {
  it('nothing set on the old map carries over: teams, names, colours, bots, rules, weapon set, weather', () => {
    const s = mapDefaultSetup('sandgate', ['core.tdm', 'core.ctf'], 11, 'normal', 'core.ctf');
    expect(s).toEqual({ map: 'sandgate', mode: 'core.ctf', bots: 11, skill: 'normal', scoreLimit: DEFAULT_RULES['core.ctf'].scoreLimit, minutes: 10, scoreAuto: true, timeAuto: true });
    for (const k of ['teams', 'teamNames', 'teamColors', 'botSet', 'weaponSet', 'weather', 'gravity', 'respawn', 'fireteams', 'playlist']) expect(s).not.toHaveProperty(k);
  });

  it('the mode carries over only where the map plays it, else the map\'s first', () => {
    expect(mapDefaultSetup('arena', ['core.deathmatch', 'core.tdm'], 5, 'easy', 'core.ctf').mode).toBe('core.deathmatch');
    expect(mapDefaultSetup('arena', ['core.deathmatch', 'core.tdm'], 5, 'easy').mode).toBe('core.deathmatch');
    expect(mapDefaultSetup('arena', ['core.deathmatch', 'core.tdm'], 5, 'easy', 'core.tdm').mode).toBe('core.tdm');
  });

  it('a map with match defaults (v78) starts from them; the player can still change them (nothing locked)', () => {
    const d = { mode: 'core.ctf' as const, teamNames: ['Tide', 'Ember'], teamColors: ['#00b7ff', '#ff5a36'], teamEmblems: ['tide', 'ember'], scoreLimit: 5, minutes: 15 };
    const s = mapDefaultSetup('sandgate', ['core.tdm', 'core.ctf'], 11, 'normal', 'core.tdm', d, 64);
    expect(s).toMatchObject({ map: 'sandgate', mode: 'core.ctf', bots: 11, teamNames: ['Tide', 'Ember'], teamColors: ['#00b7ff', '#ff5a36'], teamEmblems: ['tide', 'ember'], scoreLimit: 5, scoreAuto: false, minutes: 15, timeAuto: false });
    // A default mode the map doesn't play: the carried one, and its own score.
    const t = mapDefaultSetup('arena', ['core.deathmatch', 'core.tdm'], 5, 'easy', 'core.tdm', { mode: 'core.ctf', scoreLimit: 5 });
    expect([t.mode, t.scoreLimit, t.scoreAuto]).toEqual(['core.tdm', DEFAULT_RULES['core.tdm'].scoreLimit, true]);
  });

  it('a map without defaults behaves exactly as before', () => {
    expect(mapDefaultSetup('sandgate', ['core.tdm', 'core.ctf'], 11, 'normal', 'core.ctf', undefined, 64)).toEqual(mapDefaultSetup('sandgate', ['core.tdm', 'core.ctf'], 11, 'normal', 'core.ctf'));
  });

  it("the map's default mode wins over the player's last mode; \"No default\" keeps the last (owner, 2026-12-15, 1a)", () => {
    const modes = ['core.tdm', 'core.ctf', 'core.deathmatch'] as const;
    expect(mapDefaultSetup('sandgate', [...modes], 11, 'normal', 'core.deathmatch', { mode: 'core.ctf' }).mode).toBe('core.ctf');
    expect(mapDefaultSetup('sandgate', [...modes], 11, 'normal', 'core.deathmatch', { scoreLimit: 9 }).mode).toBe('core.deathmatch');
    expect(mapDefaultSetup('sandgate', [...modes], 11, 'normal', undefined, { mode: 'core.deathmatch' }).mode).toBe('core.deathmatch');
  });

  it("a new player's Easy bots win over the map's skill, the map's skill after (owner, 2026-12-15, 3b)", () => {
    expect(followedSkill('easy', 'hard')).toBe('easy');
    expect(followedSkill('easy')).toBe('easy');
    expect(followedSkill('normal', 'hard')).toBe('hard');
    expect(followedSkill('normal', 'easy')).toBe('easy');
    expect(followedSkill('normal')).toBe('normal');
  });
});
