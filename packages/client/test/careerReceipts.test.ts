import { afterEach, describe, expect, it, vi } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/** A match sent again counts once (docs/SAVE_INTEGRITY.md, SV03): the real hub behind the client's own modules (saveHarness.ts). */
afterEach(() => {
  vi.useRealTimers();
});

describe('SV03: a lost reply or a second sender never doubles a match', () => {
  it('the reply lost after the hub took it: the next page sends it again and it counts once', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    hub.dropIf = (r) => r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('one')));
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    hub.dropIf = null;
    const b = await openTab(hub, dev, 'acctA');
    await signIn(b);
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(careerOnHub(hub, 'acctA').points).toBe(150);
    expect(b.now((m) => m.career.unsentMatches().count)).toBe(0);
    expect(b.now((m) => m.career.myCareer().career.matches)).toBe(1);
  });

  it('lost before the hub had it (offline): sent later, once', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    hub.down.add(a.id);
    a.now((m) => m.career.recordMatch(win('one')));
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    hub.down.clear();
    await signIn(a);
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
  });

  it('two matches with the very same numbers both count', async () => {
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await signIn(a);
    a.now((m) => (m.career.recordMatch(win('same')), m.career.recordMatch(win('same'))));
    await until(() => careerOnHub(hub, 'acctA').matches, 2);
  });

  it("a tab whose send outlived its hold: the other tab sends the same match, and it counts once", async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await a.act((m) => m.profile.loadProfile());
    hub.holdIf = (r) => r.tab === a.id && r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('one')));
    await vi.advanceTimersByTimeAsync(10);
    expect(hub.held.length).toBe(1);
    const b = await openTab(hub, dev, 'acctA');
    void signIn(b);
    await vi.advanceTimersByTimeAsync(40_000);
    hub.holdIf = null;
    hub.release();
    await vi.advanceTimersByTimeAsync(1000);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(hub.requests.filter((r) => r.path === 'profile/match').length).toBe(2);
  });
});
