import { describe, expect, it } from 'vitest';
import { getWeapon } from '@tiletrigger/shared';
import { altHint } from '../src/game/altHint.ts';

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
  it('names no key where the player has no button for it (a controller, a touch screen), or none is set', () => {
    expect(line('core.rifle', { aim: 'Aim' })).toBe('Underbarrel grenade · 2');
    expect(line('core.spear', { aim: 'Aim' })).toBe('Aim Throw');
    expect(line('core.battle_axe', { aim: 'LT' })).toBe('LT Axe');
    expect(line('core.rifle', { altFire: '—' })).toBe('Underbarrel grenade · 2');
  });
});
