import { emptyCareer, xpAtLevel, type Career } from '@tiletrigger/shared';
import { attachmentKey } from '@tiletrigger/shared/attachments';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { lockedLine, picksInUse, pickLocks } from '../src/frontend/gunItemLock.ts';

/** What the Armory, the Gunsmith and the pause menu say of a gun item that isn't yours yet; the rules are lane B's (shared net/gunItems.ts). */
const kept = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
const played = (c: Partial<Career>) => void kept.set('tiletrigger.career', JSON.stringify({ ...emptyCareer(), ...c }));

describe('gun items not earned yet', () => {
  beforeAll(async () => void (await (await import('../src/weaponTableLoader.ts')).loadWeaponTable()), 60_000);
  beforeEach(() => kept.clear());

  it('say what they ask and, where it counts, how far you are', () => {
    played({ matches: 5, wins: 3, weaponKills: { 'core.rifle': 37 } });
    const of = pickLocks();
    expect(of('die')).toEqual({ need: 'Level 8', opens: 'opens at Level 8' });
    expect(of('bell')).toEqual({ need: '10 wins (3 of 10)', opens: 'opens with 10 wins, 3 of 10 so far', far: 0.3 });
    expect(of('heavystock')).toEqual({ need: '100 rifle downs (37 of 100)', opens: 'opens with 100 rifle downs, 37 of 100 so far', far: 0.37 });
    expect([lockedLine(of('bell')!, false), lockedLine(of('die')!, true)]).toEqual(['Locked: 10 wins (3 of 10)', 'Locked: Level 8 · kept for you']);
    played({ kills: 1234 });
    expect(pickLocks()('snow')?.need).toBe('2,000 downs (1,234 of 2,000)');
  });

  it('are open once earned, at once; what is from before always is', () => {
    played({ matches: 9, wins: 9 });
    expect(pickLocks()('bell')).not.toBeNull();
    played({ matches: 10, wins: 10, points: xpAtLevel(8) });
    expect(['bell', 'die', 'tile', 'reddot', 'suppressor', ''].map(pickLocks())).toEqual([null, null, null, null, null, null]);
  });

  it('picked before, they wait in your list and are not on the gun', () => {
    const RIFLE = 'core.rifle';
    const list = { [RIFLE]: 'compact', [attachmentKey(RIFLE, 'muzzle')]: 'suppressor' };
    expect(picksInUse(list)).toEqual({ [attachmentKey(RIFLE, 'muzzle')]: 'suppressor' });
    expect(list[RIFLE]).toBe('compact');
    played({ points: xpAtLevel(10) });
    expect(picksInUse(list)).toBe(list);
  });

  it('are all open where unlocks are off: a browser test that does not ask for them', () => {
    vi.stubGlobal('navigator', { webdriver: true });
    expect(pickLocks()('snow')).toBeNull();
    expect(picksInUse({ a: 'snow' })).toEqual({ a: 'snow' });
    vi.unstubAllGlobals();
  });
});
