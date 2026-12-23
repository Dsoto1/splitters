import { describe, expect, it } from 'vitest';
import { CORE_LOOKS, emptyCareer, type Career, type MatchSummary } from '@tiletrigger/shared';
import { Device, careerOnHub, makeHub, openTab, signIn, until } from './saveHarness.ts';

/**
 * The five characters whose challenges could not be met (a win in Zombies, a match of Horde), now earned in Zombies
 * (owner, 2026-12-23): one match short a guest and an account don't have them; with it they do, on another device too.
 * The real hub behind the client (saveHarness.ts), which keeps only the career's totals.
 */
const played = (matches: number, kills: number): Career => {
  const line = { matches, wins: 0, kills, deaths: matches, shots: 0, hits: 0, seconds: matches * 600 };
  return { ...emptyCareer(), matches, kills, deaths: matches, seconds: line.seconds, points: kills * 10, modes: { 'core.zombies': line } };
};
const oneMore: MatchSummary = { mode: 'core.zombies', result: 'loss', kills: 1, deaths: 1, shots: 0, hits: 0, headshots: 0, bestStreak: 1, seconds: 600, weaponKills: {}, points: 10, map: 'Maple Court' };
const id = (name: string): string => CORE_LOOKS.find((l) => l.name === name)!.id;

describe.each([
  { short: played(2, 249), names: ['Chilly Flakes', 'Cpl. Tinwhistle'], what: '250 downed and 3 matches' },
  { short: played(9, 999), names: ['Inspector Bigotes', 'Blix Orrin'], what: '1,000 downed and 10 matches' },
  { short: played(24, 0), names: ['Dog Tag Doyle'], what: '25 matches' },
])('Zombies: $what', ({ short, names }) => {
  const none = names.map(() => false);
  const all = names.map(() => true);
  const has = (t: Awaited<ReturnType<typeof openTab>>) => t.now((m) => names.map((n) => m.career.myLock('character', id(n)) === null));

  it('a guest one match short has none of them, and all with it', async () => {
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(short));
    const guest = await openTab(makeHub(), dev, null);
    expect(has(guest)).toEqual(none);
    guest.now((m) => m.career.recordMatch(oneMore));
    expect(has(guest)).toEqual(all);
  });

  it("the guest's career moved onto an account: the same there, and on another device", async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(short));
    const here = await openTab(hub, dev, 'acctA');
    await signIn(here);
    expect(careerOnHub(hub, 'acctA').modes['core.zombies']).toMatchObject({ matches: short.matches, kills: short.kills });
    expect(has(here)).toEqual(none);
    const before = await openTab(hub, new Device(), 'acctA');
    await signIn(before);
    expect(has(before)).toEqual(none);
    here.now((m) => m.career.recordMatch(oneMore));
    await until(() => careerOnHub(hub, 'acctA').matches, short.matches + 1);
    expect(has(here)).toEqual(all);
    const there = await openTab(hub, new Device(), 'acctA');
    await signIn(there);
    expect(has(there)).toEqual(all);
  });
});
