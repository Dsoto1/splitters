import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_MS } from '../src/careerStats.ts';
import { Device, careerOnHub, makeHub, openTab, signIn, win, type Hub, type Tab } from './saveHarness.ts';

/**
 * A Story win made while the hub was out of reach (docs/SAVE_INTEGRITY.md, SV14): the match reached the account as soon as
 * it could, the Story win only with the menu's next load. It now goes with the matches' own sending and its retries.
 */
const FIRST = 'jade_empire/jungle_steps';
const story = (hub: Hub, sub = 'acctA') => hub.store.get(sub).campaign;
const puts = (hub: Hub) => hub.requests.filter((r) => r.method === 'PUT' && r.path === 'profile').length;
/** A won Story match as main.ts reports it: the match, then the win. */
const wonFirst = (t: Tab) =>
  t.now((m) => {
    m.career.recordMatch(win('jungle_steps'));
    m.story.recordStoryWin('jade_empire', 'jungle_steps');
  });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
});
afterEach(() => void vi.useRealTimers());
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
/** Signed in on a page of `dev`, everything asked and answered. */
async function open(hub: Hub, dev: Device, sub: string | null, away = false): Promise<Tab> {
  const t = await openTab(hub, dev, sub);
  if (away) hub.down.add(t.id);
  await signIn(t);
  await pass(50);
  return t;
}

describe('SV14: a Story win made with the hub out of reach', () => {
  it('goes by itself once the hub answers again, no reload and no event; once only over two reloads', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await open(hub, dev, 'acctA');
    hub.down.add(a.id);
    wonFirst(a);
    await pass(50);
    expect([story(hub).maps, careerOnHub(hub, 'acctA').matches]).toEqual([[], 0]);
    hub.down.clear();
    await pass(RETRY_MS[0] + 50);
    expect([story(hub).maps, story(hub).characters, careerOnHub(hub, 'acctA').matches]).toEqual([[FIRST], ['core.chimp_aztec'], 1]);
    const sent = puts(hub);
    await open(hub, dev, 'acctA');
    await open(hub, dev, 'acctA');
    await pass(600_000);
    expect([story(hub).maps, careerOnHub(hub, 'acctA').matches, puts(hub)]).toEqual([[FIRST], 1, sent]);
  });

  it('with every match sent already: Story alone is tried again too', async () => {
    const hub = makeHub();
    const a = await open(hub, new Device(), 'acctA');
    hub.failBeforeIf = (r) => r.method === 'PUT';
    wonFirst(a);
    await pass(50);
    expect([story(hub).maps, careerOnHub(hub, 'acctA').matches]).toEqual([[], 1]);
    hub.failBeforeIf = null;
    await pass(RETRY_MS[0] + RETRY_MS[1] + 50);
    expect(story(hub).maps).toEqual([FIRST]);
  });

  it('a page opened while the hub was away: the win of an earlier page goes once it answers, and the account is loaded', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await open(hub, dev, 'acctA', true);
    wonFirst(a);
    await pass(50);
    a.sub = null;
    const b = await open(hub, dev, 'acctA', true);
    expect(b.now((m) => m.profile.cachedProfile())).toBeNull();
    hub.down.clear();
    await pass(60_000);
    expect([story(hub).maps, careerOnHub(hub, 'acctA').matches]).toEqual([[FIRST], 1]);
    expect(b.now((m) => m.profile.cachedProfile()?.campaign.maps)).toEqual([FIRST]);
  });

  it('signed out meanwhile: it waits for that account; another account gets nothing of it', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await open(hub, dev, 'acctA');
    hub.down.add(a.id);
    wonFirst(a);
    await pass(50);
    hub.down.clear();
    a.sub = null;
    await pass(400_000);
    expect(story(hub).maps).toEqual([]);
    a.sub = 'acctB';
    await signIn(a);
    await pass(400_000);
    expect([story(hub).maps, story(hub, 'acctB').maps, careerOnHub(hub, 'acctB').matches]).toEqual([[], [], 0]);
    a.sub = 'acctA';
    await signIn(a);
    await pass(400_000);
    expect([story(hub).maps, story(hub, 'acctB').maps]).toEqual([[FIRST], []]);
  });

  it("the account's Story reset on another device meanwhile: the old win doesn't come back, here or there", async () => {
    const hub = makeHub(), dev = new Device();
    const a = await open(hub, dev, 'acctA');
    hub.down.add(a.id);
    wonFirst(a);
    await pass(50);
    const phone = await open(hub, new Device(), 'acctA');
    await phone.act((m) => m.story.resetStory());
    a.now(() => 0); // (The bench: back on this device's storage.)
    hub.down.clear();
    await pass(400_000);
    expect(story(hub).maps).toEqual([]);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    expect(a.now((m) => m.story.myStoryProgress().maps)).toEqual([]);
    const sent = puts(hub);
    await pass(900_000);
    expect(puts(hub)).toBe(sent);
  });

  it('storage full: the win kept in the page goes all the same', async () => {
    const hub = makeHub(), dev = new Device();
    const a = await open(hub, dev, 'acctA');
    hub.down.add(a.id);
    dev.failWrites = true;
    wonFirst(a);
    await pass(50);
    hub.down.clear();
    await pass(60_000);
    expect([story(hub).maps, careerOnHub(hub, 'acctA').matches]).toEqual([[FIRST], 1]);
  });

  it('nothing waiting: nothing is sent, nor asked again', async () => {
    const hub = makeHub(), dev = new Device();
    await open(hub, dev, 'acctA');
    const n = hub.requests.length;
    await pass(900_000);
    expect(hub.requests.length).toBe(n);
  });

  it('a win the hub refuses for good is not sent over and over', async () => {
    const hub = makeHub();
    const a = await open(hub, new Device(), 'acctA');
    const real = globalThis.fetch;
    let refused = 0;
    globalThis.fetch = (async (u: string, o: RequestInit = {}) => (o.method === 'PUT' ? (refused++, new Response('{"error":"bad campaign progress"}', { status: 400 })) : real(u, o))) as typeof fetch;
    wonFirst(a);
    await pass(900_000);
    expect(refused).toBe(1);
  });
});
