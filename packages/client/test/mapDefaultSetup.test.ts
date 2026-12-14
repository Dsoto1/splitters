import { DEFAULT_RULES } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { mapDefaultSetup } from '../src/frontend/quickPlay.ts';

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
});
