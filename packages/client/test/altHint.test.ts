import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon } from '@tiletrigger/shared';
import { altHint, altWord } from '../src/game/altHint.ts';

const line = (id: string, keys: Record<string, string>) => altHint(getWeapon(id), 2, (a) => keys[a] ?? '');

describe('the second trigger under the rounds', () => {
  it('names the key that fires it: a gun\'s own (right mouse aims), a melee weapon\'s the aim button', () => {
    const mouse = { aim: 'Right mouse', altFire: 'Middle mouse' };
    expect(line('core.rifle', mouse)).toBe('MMB Underbarrel grenade · 2');
    expect(line('core.shotgun', mouse)).toBe('MMB Both barrels');
    expect(line('core.spear', mouse)).toBe('RMB Throw');
    expect(line('core.battle_axe', mouse)).toBe('RMB Axe');
    expect(line('core.rifle', { ...mouse, altFire: 'G' })).toBe('G Underbarrel grenade · 2');
    expect(line('core.pistol', mouse)).toBe('');
  });
  it('no gun has fire modes too: the rounds panel has one row for either (a low window has no room for both: style.css, e2e altLineInViews)', () => {
    expect(Object.values(CORE_WEAPONS).filter((w) => w.alt && w.fireModes).map((w) => w.id)).toEqual([]);
  });
  it('a controller: LT + D-pad down for a gun, LT alone for a melee weapon', () => {
    const pad = { aim: 'LT', altFire: 'LT + D-pad down' };
    expect(line('core.rifle', pad)).toBe('LT + D-pad down Underbarrel grenade · 2');
    expect(line('core.spear', pad)).toBe('LT Throw');
  });
  it('on the Alt button it is one word, for every gun that has one', () => {
    const guns = Object.values(CORE_WEAPONS).filter((w) => w.alt && w.kind !== 'melee');
    expect(guns.map((w) => altWord(w.alt!.label)).sort()).toEqual(['Blast', 'Both', 'Grenade', 'Igniter', 'Orb', 'Volley']);
  });
  it('names no key where the player has no button for it (a touch screen: its Alt button), or none is set', () => {
    expect(line('core.rifle', { aim: 'Aim' })).toBe('Underbarrel grenade · 2');
    expect(line('core.spear', { aim: 'Aim' })).toBe('Aim Throw');
    expect(line('core.battle_axe', { aim: 'LT' })).toBe('LT Axe');
    expect(line('core.rifle', { altFire: '—' })).toBe('Underbarrel grenade · 2');
  });
});
