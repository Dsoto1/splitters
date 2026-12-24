import { describe, expect, it } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win, type Hub, type Tab } from './saveHarness.ts';

/**
 * CAREER-LAST-KNOWN (docs/SAVE_INTEGRITY.md, SV13): signed in, the page opened while the hub can't be reached. The
 * career the hub gave last is kept in this browser for the account, so what it earned isn't locked and shown as a guest's.
 */
/** Hazel Hexley: earned with 10 matches. */
const HEXLEY = 'core.witch';
const seen = (t: Tab) => t.now((m) => ({ matches: m.career.myCareer().career.matches, where: m.career.myCareer().where, locked: !!m.career.myLock('character', HEXLEY) }));
/** The account has `n` more matches on the hub (played elsewhere: from here the hub takes only a few a minute). */
async function given(hub: Hub, sub: string, n: number): Promise<void> {
  const had = careerOnHub(hub, sub).matches;
  for (let i = 0; i < n; i++) await hub.store.takeMatch(sub, { ...win(`m${had + i}`), id: `${sub}-given-${had + i}` });
  expect(careerOnHub(hub, sub).matches).toBe(had + n);
}
/** A page of `sub` opened on `dev` while the hub can't be reached. */
async function openAway(hub: Hub, dev: Device, sub: string | null): Promise<Tab> {
  const t = await openTab(hub, dev, sub);
  hub.down.add(t.id);
  await signIn(t);
  return t;
}

describe('SV13: signed in with the hub out of reach', () => {
  it('counts from the last career the hub gave, plus the matches still waiting: level and locks stay', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 10);
    await signIn(a);
    expect(seen(a)).toEqual({ matches: 10, where: 'account', locked: false });
    const away = await openAway(hub, dev, 'acctA');
    expect(seen(away)).toEqual({ matches: 10, where: 'account', locked: false });
    away.now((m) => m.career.recordMatch(win('away')));
    await settle();
    expect(seen(away).matches).toBe(11);
    expect(careerOnHub(hub, 'acctA').matches).toBe(10);
  });

  it('a career only loaded, with no match sent from here, is kept too', async () => {
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await given(hub, 'acctA', 3);
    await signIn(a);
    const other = new Device();
    await signIn(await openTab(hub, other, 'acctA'));
    expect(seen(await openAway(hub, other, 'acctA')).matches).toBe(3);
  });

  it("two accounts in one browser: each its own, never the other's or the guest's", async () => {
    const hub = makeHub(), dev = new Device();
    const guest = await openTab(hub, dev, null);
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 10);
    await signIn(a);
    const b = await openTab(hub, dev, 'acctB');
    await given(hub, 'acctB', 2);
    await signIn(b);
    expect(seen(await openAway(hub, dev, 'acctB')).matches).toBe(2);
    expect(seen(await openAway(hub, dev, 'acctA')).matches).toBe(10);
    expect(seen(await openAway(hub, dev, 'acctC'))).toEqual({ matches: 0, where: 'browser', locked: true });
    guest.now((m) => m.career.recordMatch(win('g')));
    expect(seen(guest)).toEqual({ matches: 1, where: 'browser', locked: true });
  });

  it('Start fresh: the old career is gone from this browser too', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 10);
    await signIn(a);
    expect(seen(await openAway(hub, dev, 'acctA')).matches).toBe(10);
    await a.act((m) => m.career.startFresh());
    // (A guest's career here isn't shown in its place either.)
    const guest = await openTab(hub, dev, null);
    guest.now((m) => m.career.recordMatch(win('g')));
    expect(seen(await openAway(hub, dev, 'acctA'))).toEqual({ matches: 0, where: 'account', locked: true });
  });

  it('the hub back, with a newer career from another device: that one counts, and is the one kept', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 2);
    await signIn(a);
    const away = await openAway(hub, dev, 'acctA');
    await given(hub, 'acctA', 8);
    expect(seen(away).matches).toBe(2);
    hub.down.clear();
    await signIn(away);
    expect(seen(away)).toEqual({ matches: 10, where: 'account', locked: false });
    expect(seen(await openAway(hub, dev, 'acctA')).matches).toBe(10);
  });

  it('the hub back while the page is open: a waiting match goes, and the career it answers with counts at once', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 9);
    await signIn(a);
    const away = await openAway(hub, dev, 'acctA');
    away.now((m) => m.career.recordMatch(win('away')));
    await settle();
    expect(seen(away)).toEqual({ matches: 10, where: 'account', locked: false });
    hub.down.clear();
    away.now((m) => m.career.recordMatch(win('back')));
    await until(() => careerOnHub(hub, 'acctA').matches, 11);
    await until(() => away.now((m) => m.career.unsentMatches().count), 0);
    expect(seen(away).matches).toBe(11);
  });

  it('storage full: the copy from before counts, and the profile says nothing is unsaved', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 2);
    await signIn(a);
    dev.failWrites = (key) => key.includes('.known.');
    a.now((m) => m.career.recordMatch(win('full')));
    await until(() => careerOnHub(hub, 'acctA').matches, 3);
    await until(() => a.now((m) => m.career.unsentMatches().count), 0);
    expect(seen(a).matches).toBe(3);
    expect(a.now((m) => m.career.unsavedHere())).toBe(false);
    dev.failWrites = false;
    expect(seen(await openAway(hub, dev, 'acctA')).matches).toBe(2);
  });

  it('the kept career is in nothing that is sent: matches, a Story win, a page with it, the hub back', async () => {
    const hub = makeHub(), dev = new Device();
    await given(hub, 'acctA', 7);
    await signIn(await openTab(hub, dev, 'acctA'));
    const sent: { path: string; body: string }[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = ((u: string, o: RequestInit = {}) => (o.body && sent.push({ path: new URL(u).pathname.replace('/api/v1/', ''), body: String(o.body) }), real(u, o))) as typeof fetch;
    const away = await openAway(hub, dev, 'acctA');
    expect(seen(away).matches).toBe(7);
    away.now((m) => (m.career.recordMatch(win('away')), m.story.recordStoryWin('lockdown', 'runway_nine')));
    await settle();
    hub.down.clear();
    away.now((m) => m.career.recordMatch(win('back')));
    await until(() => careerOnHub(hub, 'acctA').matches, 9);
    await signIn(away);
    await settle();
    expect(new Set(sent.map((r) => r.path))).toEqual(new Set(['profile/match', 'profile']));
    // A match is one match, a save only the Story: no totals of a career in either.
    for (const r of sent) expect(Object.keys(JSON.parse(r.body) as object).filter((k) => ['career', 'matches', 'wins', 'history'].includes(k))).toEqual([]);
    expect(careerOnHub(hub, 'acctA').matches).toBe(9);
  });

  it('is only read: nothing of it reaches the hub or the guest', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await given(hub, 'acctA', 4);
    await signIn(a);
    await openAway(hub, dev, 'acctA');
    const fresh = makeHub(); // A hub that knows nothing of the account.
    const t = await openTab(fresh, dev, 'acctA');
    await signIn(t);
    expect(careerOnHub(fresh, 'acctA').matches).toBe(0);
    expect(seen(t).matches).toBe(0);
    expect(t.now((m) => m.career.localCareer().matches)).toBe(0);
  });
});
