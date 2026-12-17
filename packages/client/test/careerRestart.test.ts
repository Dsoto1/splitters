import { afterEach, describe, expect, it, vi } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/** The hub confirms a match only once it is on disk (docs/SAVE_INTEGRITY.md, SV09): a hub restart on each side of the reply. */
afterEach(() => {
  vi.useRealTimers();
});

describe('SV09: a confirmed match survives the hub stopping', () => {
  it('the hub is killed right after it answered: the match is still there when it starts again', async () => {
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await signIn(a);
    a.now((m) => m.career.recordMatch(win('one')));
    await until(() => a.now((m) => m.career.unsentMatches().count), 0);
    expect(hub.requests.filter((r) => r.path === 'profile/match' && r.status === 200).length).toBe(1);
    hub.restart({ crash: true });
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
  });

  it('killed after it wrote the match but before the reply arrived: the page sends it again and it counts once', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    hub.dropIf = (r) => r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('one')));
    await settle();
    hub.dropIf = null;
    hub.restart({ crash: true });
    const b = await openTab(hub, dev, 'acctA');
    await signIn(b);
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(b.now((m) => m.career.unsentMatches().count)).toBe(0);
  });

  it('killed before the match reached it: sent again after the restart, once', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    hub.failBeforeIf = (r) => r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('one')));
    await settle();
    hub.failBeforeIf = null;
    hub.restart({ crash: true });
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    const b = await openTab(hub, dev, 'acctA');
    await signIn(b);
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
  });

  it("a write that fails (a full disk) isn't confirmed: the page keeps the match and it reaches the hub later", async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date('2026-12-15T12:00:00Z'));
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await signIn(a);
    const store = hub.store as unknown as { write: (sync?: boolean) => void };
    const write = store.write.bind(store);
    store.write = () => {
      throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
    };
    a.now((m) => m.career.recordMatch(win('one')));
    await vi.advanceTimersByTimeAsync(100);
    expect(hub.requests.filter((r) => r.path === 'profile/match').map((r) => r.status)).toEqual([503]);
    expect(a.now((m) => m.career.unsentMatches().count)).toBe(1);
    store.write = write;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(a.now((m) => m.career.unsentMatches().count)).toBe(0);
  });
});
