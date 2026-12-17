import { afterEach, describe, expect, it, vi } from 'vitest';
import { Device, makeHub, openTab, settle, win, careerOnHub, until, signIn } from './saveHarness.ts';

/** Career matches reach the hub (docs/SAVE_INTEGRITY.md, SV01; GPT audit PROGRESSION.md): the real hub (ProfileStore + profileHandler) behind the client's own modules (saveHarness.ts). */
afterEach(() => {
  vi.useRealTimers();
});

describe('SV01: every win reaches the hub, however the page started', () => {
  it('a clean signed-in page that synced with nothing waiting still sends its first and 21st wins', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await a.act(async (m) => (await m.profile.loadProfile(), await m.career.syncCareer()));
    a.now((m) => m.career.recordMatch(win('map 1')));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    for (let i = 2; i <= 21; i++) {
      vi.setSystemTime(Date.now() + 120_000);
      a.now((m) => m.career.recordMatch(win(`map ${i}`)));
      await settle(3);
    }
    await until(() => careerOnHub(hub, 'acctA').matches, 21);
    expect(a.now((m) => m.career.myCareer().career.matches)).toBe(21);
    expect(careerOnHub(hub, 'acctA').wins).toBe(21);
  });

  it('20 wins kept while offline all reach the hub, slowed down by its limits (429) and retried with backoff', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    hub.down.add(a.id);
    for (let i = 1; i <= 20; i++) a.now((m) => m.career.recordMatch(win(`map ${i}`)));
    await vi.advanceTimersByTimeAsync(100);
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    // A new page with the hub back.
    const b = await openTab(hub, dev, 'acctA');
    void signIn(b);
    await vi.advanceTimersByTimeAsync(1000);
    expect(hub.requests.some((r) => r.status === 429)).toBe(true);
    expect(careerOnHub(hub, 'acctA').matches).toBeLessThan(20);
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    expect(careerOnHub(hub, 'acctA').matches).toBe(20);
    expect(b.now((m) => m.career.myCareer().career.matches)).toBe(20);
  });

  it('a full list keeps every match it has (the oldest are never pushed out) and says how many newer it could not keep', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    hub.down.add(a.id);
    const max = a.now((m) => m.career.PENDING_MAX);
    expect(max).toBeGreaterThanOrEqual(200);
    for (let i = 1; i <= max + 2; i++) a.now((m) => m.career.recordMatch(win(`map ${i}`)));
    await settle();
    expect(a.now((m) => m.career.unsentMatches())).toEqual({ count: max, max, overflow: 2 });
    expect(a.now((m) => m.career.unsentNote())).toMatch(new RegExp(`${max} matches from this browser still to be sent.*2 more couldn't be kept`));
    // The first is still there to send.
    hub.down.clear();
    const b = await openTab(hub, dev, 'acctA');
    await signIn(b);
    await until(() => careerOnHub(hub, 'acctA').matches > 0, true);
    expect(careerOnHub(hub, 'acctA').history.map((h) => h.map)).toContain('map 1');
  });
});
