import { beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyCareer, type Profile } from '@tiletrigger/shared';

const store = new Map<string, string>();
const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage, window: new EventTarget() });

// Signed in as one account whose profile the test sets; saves are recorded.
const base: Profile = { username: 'Toshi_92', region: null, favClass: null, career: emptyCareer(), emblem: null, title: null, vouched: { matches: 0, wins: 0, kills: 0, deaths: 0, seconds: 0 }, optics: {}, keys: {}, prefs: {}, campaign: { maps: [], sectors: [], convergences: [], characters: [] } };
const profile: { p: Profile } = { p: base };
const signedIn: { sub: string | null } = { sub: 's1' };
const saved: unknown[] = [];
vi.mock('../src/account.ts', () => ({ currentAccount: () => (signedIn.sub ? { sub: signedIn.sub } : null) }));
vi.mock('../src/profile.ts', () => ({
  cachedProfile: () => profile.p,
  saveProfile: async (patch: unknown) => {
    saved.push(patch);
    return profile.p;
  },
}));
const { loadGuests, rememberSeatPicks, saveGuests, syncGuests } = await import('../src/couchGuests.ts');
const { couchLineup, setCouchLineup } = await import('../src/couchSeats.ts');

const kim = { id: 'gkim', name: 'Kim', look: 'meshy_abe' };
const jo = { id: 'gjo', name: 'Jo' };

describe("split screen's guests on the account", () => {
  beforeEach(() => {
    store.clear();
    saved.length = 0;
    signedIn.sub = 's1';
    profile.p = base;
  });

  it("signed in, the account's guests are yours in this browser", () => {
    store.set('tiletrigger.couchGuests.s1', JSON.stringify([jo]));
    profile.p = { ...base, guests: [kim] };
    syncGuests();
    expect(loadGuests('s1')).toEqual([kim]);
    expect(saved).toEqual([]);
  });

  it("an account with none takes this browser's: the account's list here, else the signed-out one", () => {
    profile.p = { ...base, guests: [] };
    syncGuests();
    expect(saved).toEqual([]);
    store.set('tiletrigger.couchGuests', JSON.stringify([jo]));
    syncGuests();
    expect(saved).toEqual([{ guests: [jo] }]);
    expect(loadGuests('s1')).toEqual([jo]);
  });

  it('an older hub (no guests on the profile): this browser keeps its own and sends nothing', () => {
    store.set('tiletrigger.couchGuests.s1', JSON.stringify([jo]));
    syncGuests();
    expect(saved).toEqual([]);
    expect(loadGuests('s1')).toEqual([jo]);
  });

  it('a change is kept here and, signed in as that account, on the account', () => {
    saveGuests('s1', [kim, jo]);
    expect(loadGuests('s1')).toEqual([kim, jo]);
    expect(saved).toEqual([{ guests: [kim, jo] }]);
    // Signed out: this browser only.
    signedIn.sub = null;
    saveGuests(null, [jo]);
    expect(loadGuests(null)).toEqual([jo]);
    expect(saved).toHaveLength(1);
  });

  it("a guest's sights changed in their pause menu are kept on their record (and this match's lineup), over their Sights line", () => {
    signedIn.sub = null;
    saveGuests(null, [{ ...kim, sight: 'holo' }, jo]);
    setCouchLineup([{ pad: 'none' }, { pad: 0, name: 'Kim', guest: 'gkim', sight: 'holo' }]);
    rememberSeatPicks(1, { 'core.m4': 'reddot', 'core.m4-mz': 'supp' });
    expect(loadGuests(null)[0]).toEqual({ ...kim, sight: 'holo', picks: { 'core.m4': 'reddot', 'core.m4-mz': 'supp' } });
    expect(couchLineup()![1]!.picks).toEqual({ 'core.m4': 'reddot', 'core.m4-mz': 'supp' });
    // All back to their own: no picks kept.
    rememberSeatPicks(1, {});
    expect(loadGuests(null)[0]).toEqual({ ...kim, sight: 'holo' });
    // A seat that isn't a saved guest: nothing kept.
    setCouchLineup([{ pad: 'none' }, { pad: 0 }]);
    rememberSeatPicks(1, { 'core.m4': 'holo' });
    expect(loadGuests(null)[0]).toEqual({ ...kim, sight: 'holo' });
    setCouchLineup(null);
    signedIn.sub = 's1';
  });
});
