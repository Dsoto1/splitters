import { afterEach, describe, expect, it, vi } from 'vitest';
import { Device, makeHub, openTab, settle, win, careerOnHub, matchPosts, until, signIn } from './saveHarness.ts';

/** Two tabs of one account (docs/SAVE_INTEGRITY.md, SV02; GPT audit PROGRESSION.md): the real hub (ProfileStore + profileHandler) behind the client's own modules (saveHarness.ts). */
afterEach(() => {
  vi.useRealTimers();
});

describe('SV02: two tabs of one account never erase or double a match', () => {
  it("an earlier response in tab B doesn't erase the match tab A queued while B's was out", async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await a.act((m) => m.profile.loadProfile());
    hub.down.add(a.id);
    a.now((m) => m.career.recordMatch(win('first')));
    await settle();
    const b = await openTab(hub, dev, 'acctA');
    hub.holdIf = (r) => r.tab === b.id && r.path === 'profile/match';
    void signIn(b);
    await until(() => hub.held.length, 1);
    a.now((m) => m.career.recordMatch(win('second')));
    await settle();
    hub.holdIf = null;
    hub.release();
    await settle();
    // A fresh page sends what is left.
    hub.down.clear();
    const c = await openTab(hub, dev, 'acctA');
    await signIn(c);
    await until(() => careerOnHub(hub, 'acctA').matches, 2);
    await settle();
    expect(careerOnHub(hub, 'acctA').history.map((h) => h.map).sort()).toEqual(['first', 'second']);
    expect(c.now((m) => m.career.myCareer().career.matches)).toBe(2);
  });

  it('a second tab opening while the first is sending sends nothing twice, and shows the new total', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await a.act((m) => m.profile.loadProfile());
    hub.holdIf = (r) => r.tab === a.id && r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('first')));
    await until(() => hub.held.length, 1);
    const b = await openTab(hub, dev, 'acctA');
    await signIn(b);
    await settle();
    a.now((m) => m.career.recordMatch(win('second')));
    await settle();
    hub.holdIf = null;
    hub.release();
    await until(() => careerOnHub(hub, 'acctA').matches >= 2, true);
    await settle(40);
    // Each once: no match sent by both tabs, none lost.
    expect(careerOnHub(hub, 'acctA').history.map((h) => h.map).sort()).toEqual(['first', 'second']);
    expect(matchPosts(hub)).toBe(2);
    // Both tabs agree with the hub (B learns from the storage event).
    await until(() => b.now((m) => m.career.myCareer().career.matches), 2);
    expect(a.now((m) => m.career.myCareer().career.matches)).toBe(2);
  });

  it("a tab closed while sending holds the send no longer than LEASE_MS: another tab then sends what waits", async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    hub.down.add(a.id);
    a.now((m) => m.career.recordMatch(win('first')));
    await vi.advanceTimersByTimeAsync(10);
    // A closes in the middle of a send: its hold stays behind.
    a.sub = null;
    dev.data.set('tiletrigger.career.sending.acctA', JSON.stringify({ page: 'closed tab', until: Date.now() + 30_000 }));
    const b = await openTab(hub, dev, 'acctA');
    void signIn(b);
    await vi.advanceTimersByTimeAsync(1000);
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    await vi.advanceTimersByTimeAsync(31_000);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(b.now((m) => m.career.unsentMatches().count)).toBe(0);
  });
});
