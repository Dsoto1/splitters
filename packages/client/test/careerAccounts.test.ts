import { describe, expect, it } from 'vitest';
import { emptyCareer } from '@tiletrigger/shared';
import { Device, makeHub, openTab, settle, win, careerOnHub, until, signIn } from './saveHarness.ts';

/** Two accounts on one browser (docs/SAVE_INTEGRITY.md, SV04; GPT audit PROGRESSION.md): the real hub (ProfileStore + profileHandler) behind the client's own modules (saveHarness.ts). */
describe('SV04: two accounts on one browser keep their own waiting matches, prizes and resets', () => {
  it("B's work never overwrites A's, and A's Start fresh leaves B's alone", async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    const b = await openTab(hub, dev, 'acctB');
    await signIn(a);
    await signIn(b);
    hub.down.add(a.id).add(b.id);
    a.now((m) => (m.career.recordMatch(win('A won')), m.career.addFind('character:core.trex')));
    await settle();
    expect(b.now((m) => m.career.myFinds())).toEqual([]);
    expect(b.now((m) => m.career.myCareer().career.matches)).toBe(0);
    b.now((m) => (m.career.recordMatch(win('B won')), m.career.addFind('character:core.trex')));
    await settle();
    expect(a.now((m) => [m.career.myCareer().career.matches, m.career.myFinds()])).toEqual([1, ['character:core.trex']]);
    expect(b.now((m) => [m.career.myCareer().career.matches, m.career.myFinds()])).toEqual([1, ['character:core.trex']]);
    // A starts fresh (online): only A's change.
    hub.down.delete(a.id);
    await a.act((m) => m.career.startFresh());
    expect(a.now((m) => [m.career.myCareer().career.matches, m.career.myFinds()])).toEqual([0, []]);
    expect(b.now((m) => [m.career.myCareer().career.matches, m.career.myFinds()])).toEqual([1, ['character:core.trex']]);
    // Reloaded online, B's win reaches B's account; A's account stays fresh.
    hub.down.clear();
    const b2 = await openTab(hub, dev, 'acctB');
    await signIn(b2);
    await until(() => careerOnHub(hub, 'acctB').matches, 1);
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    expect(b2.now((m) => m.career.myFinds())).toEqual(['character:core.trex']);
  });

  it("a browser with the keys from before keeps every waiting win, the mirror and prizes, each for its own account", async () => {
    const hub = makeHub();
    const dev = new Device();
    const career = { ...emptyCareer(), matches: 3, wins: 3, kills: 45 };
    dev.data.set('tiletrigger.career.pending', JSON.stringify({ sub: 'acctA', matches: [win('old 1'), win('old 2')] }));
    dev.data.set('tiletrigger.career.mirror', JSON.stringify({ sub: 'acctA', career }));
    dev.data.set('tiletrigger.finds.account', JSON.stringify({ sub: 'acctA', finds: ['character:core.trex'] }));
    dev.data.set('tiletrigger.finds', JSON.stringify(['weapon:core.bubble_blaster']));
    // B first, offline: none of A's is B's, and nothing of A's goes.
    const b = await openTab(hub, dev, 'acctB');
    hub.down.add(b.id);
    await signIn(b);
    expect(b.now((m) => [m.career.unsentMatches().count, m.career.myFinds()])).toEqual([0, []]);
    expect([...dev.data.keys()].filter((k) => /career\.pending$|career\.mirror$|finds\.account$/.test(k))).toEqual([]);
    // An older page still open writes the old key again (its own new match): it joins A's list.
    dev.data.set('tiletrigger.career.pending', JSON.stringify({ sub: 'acctA', matches: [win('old 3')] }));
    const a = await openTab(hub, dev, 'acctA');
    hub.down.add(a.id);
    await a.act((m) => m.profile.loadProfile());
    expect(a.now((m) => [m.career.unsentMatches().count, m.career.myFinds(), m.career.myCareerDetail().local])).toEqual([3, ['character:core.trex'], false]);
    expect(JSON.parse(dev.data.get('tiletrigger.career.mirror.acctA')!).matches).toBe(3);
    // The guest's prize stays the guest's.
    a.sub = null;
    expect(a.now((m) => m.career.myFinds())).toEqual(['weapon:core.bubble_blaster']);
    // Online, all three reach A's account.
    hub.down.clear();
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await until(() => careerOnHub(hub, 'acctA').matches, 3);
    expect(careerOnHub(hub, 'acctA').history.map((h) => h.map).sort()).toEqual(['old 1', 'old 2', 'old 3']);
    expect(careerOnHub(hub, 'acctB').matches).toBe(0);
  });
});
