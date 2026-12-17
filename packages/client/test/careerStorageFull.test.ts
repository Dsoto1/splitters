import { describe, expect, it } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/** Storage that refuses writes (full or blocked) loses nothing quietly (docs/SAVE_INTEGRITY.md, SV07). */
const guestCareer = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };

describe('SV07: writes that fail', () => {
  it('signed in, storage full: the win still reaches the hub, and the page says what it holds', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await a.act((m) => m.profile.loadProfile());
    dev.failWrites = true;
    a.now((m) => m.career.recordMatch(win('one')));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    expect(a.now((m) => m.career.myCareer().career.matches)).toBe(1);
  });

  it('a guest, storage full: the win and a prize are kept on the page, which says so', async () => {
    const hub = makeHub();
    const dev = new Device();
    const g = await openTab(hub, dev, null);
    dev.failWrites = true;
    g.now((m) => m.career.recordMatch(win('one')));
    expect(g.now((m) => m.career.addFind('character:core.trex'))).toBe(true);
    expect(g.now((m) => [m.career.localCareer().matches, m.career.myFinds()])).toEqual([1, ['character:core.trex']]);
    expect(g.now((m) => m.career.unsavedHere())).toBe(true);
    expect(g.now((m) => m.career.unsentNote())).toMatch(/full or blocked/);
    // Storage back: the next write keeps it all.
    dev.failWrites = false;
    g.now((m) => m.career.recordMatch(win('two')));
    expect(JSON.parse(dev.data.get('tiletrigger.career')!).matches).toBe(2);
  });

  it("moving the guest's prize onto an account: if the account's copy can't be written, the guest's isn't removed", async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(guestCareer));
    dev.data.set('tiletrigger.finds', JSON.stringify(['character:core.trex']));
    dev.failWrites = (k) => k === 'tiletrigger.finds.account.acctA';
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    await settle();
    expect(JSON.parse(dev.data.get('tiletrigger.finds')!)).toEqual(['character:core.trex']);
    expect(dev.data.has('tiletrigger.career.transfer')).toBe(true);
    // Storage back: the next sign-in finishes the move.
    dev.failWrites = false;
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await settle();
    expect(a2.now((m) => m.career.myFinds())).toEqual(['character:core.trex']);
    expect(dev.data.has('tiletrigger.finds')).toBe(false);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
  });
});
