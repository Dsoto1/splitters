import { describe, expect, it } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/** Guest careers and matches go to the right account (docs/SAVE_INTEGRITY.md, SV05): the real hub behind the client (saveHarness.ts). */
const guestCareer = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };

describe('SV05: guest adoption credits the right account', () => {
  it("a sign-in that runs out during a match: the win is the account's it started as, not the guest's (or the next account's)", async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    // The match starts signed in as A (main.ts takes the owner then) and A's sign-in runs out before it ends.
    const owner = a.now((m) => (m.career as { matchOwner?: () => string | null }).matchOwner?.() ?? 'acctA');
    a.sub = null;
    a.now((m) => (m.career.recordMatch(win('long match'), owner), m.career.addFind('character:core.trex', owner)));
    await settle();
    expect(a.now((m) => [m.career.localCareer().matches, m.career.myFinds()])).toEqual([0, []]);
    // B, new here, gets none of it.
    const b = await openTab(hub, dev, 'acctB');
    await signIn(b);
    await settle();
    expect(careerOnHub(hub, 'acctB').matches).toBe(0);
    expect(b.now((m) => m.career.myFinds())).toEqual([]);
    // A signs in again: the win reaches A's account, the prize is A's.
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    expect(a2.now((m) => m.career.myFinds())).toEqual(['character:core.trex']);
  });

  it("the guest career's move lost its reply: no other account gets it; the account it was for gets the career and the prize", async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(guestCareer));
    dev.data.set('tiletrigger.finds', JSON.stringify(['character:core.trex']));
    const a = await openTab(hub, dev, 'acctA');
    hub.dropIf = (r) => r.path === 'profile/career';
    await signIn(a);
    hub.dropIf = null;
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    // B signs in here first: not offered to B.
    const b = await openTab(hub, dev, 'acctB');
    await signIn(b);
    await settle();
    expect(careerOnHub(hub, 'acctB').matches).toBe(0);
    expect(b.now((m) => m.career.myFinds())).toEqual([]);
    // A again: the same move, answered as done; A gets the prize, the guest's copies go.
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(a2.now((m) => m.career.myFinds())).toEqual(['character:core.trex']);
    expect([dev.data.has('tiletrigger.career'), dev.data.has('tiletrigger.finds'), dev.data.has('tiletrigger.career.transfer')]).toEqual([false, false, false]);
    // And B never gets them later.
    const b2 = await openTab(hub, dev, 'acctB');
    await signIn(b2);
    await settle();
    expect(careerOnHub(hub, 'acctB').matches).toBe(0);
  });

  it('control: a move answered at once goes to the first account only; a refused move leaves the guest career for a later account', async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(guestCareer));
    // A has a career already: not moved onto A, still the guest's.
    hub.store.addMatch('acctA', win('earlier'));
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(dev.data.has('tiletrigger.career')).toBe(true);
    const b = await openTab(hub, dev, 'acctB');
    await signIn(b);
    await settle();
    expect(careerOnHub(hub, 'acctB').matches).toBe(1);
    expect(dev.data.has('tiletrigger.career')).toBe(false);
  });
});
