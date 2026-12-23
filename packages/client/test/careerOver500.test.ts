import { describe, expect, it } from 'vitest';
import { vouchLine, type MatchSummary } from '@tiletrigger/shared';
import { CareerTally } from '../src/game/careerTally.ts';
import { Device, careerOnHub, makeHub, matchPosts, openTab, settle, signIn } from './saveHarness.ts';

/**
 * The hub takes at most 500 downed of one match (career.ts MATCH_LIMITS) and refuses the whole match over it. Zombies
 * has no time limit (alone, its first 14 waves hold 504), so a match can get there: the page's count stops at the limit.
 * Here with the real hub behind the client (saveHarness.ts), just below the limit, at it and over it.
 */
const played = (downed: number): MatchSummary => {
  const t = new CareerTally(() => 0, () => true, 0);
  for (let i = 0; i < downed; i++) t.event({ e: 'kill', killer: 0, victim: 1000 + i, weapon: 'core.rifle' });
  return t.finish({ e: 'round_end', winner: null, outcome: 'defeat' }, 'core.zombies', null, 1_500_000, 'Maple Court')!;
};

describe.each([499, 500, 501, 620])('%i downed in one match', (downed) => {
  const kept = Math.min(downed, 500);

  it('signed in: it counts, and once when the reply is lost and the page sends it again', async () => {
    const hub = makeHub();
    const dev = new Device();
    const first = await openTab(hub, dev, 'acctA');
    await signIn(first);
    hub.dropIf = (r) => r.path === 'profile/match';
    first.now((m) => m.career.recordMatch(played(downed)));
    await settle();
    hub.dropIf = null;
    const again = await openTab(hub, dev, 'acctA');
    await signIn(again);
    await settle();
    expect(matchPosts(hub)).toBe(2);
    expect(careerOnHub(hub, 'acctA')).toMatchObject({ matches: 1, kills: kept, bestStreak: kept });
    expect(careerOnHub(hub, 'acctA').modes['core.zombies']).toMatchObject({ matches: 1, kills: kept });
    expect(again.now((m) => [m.career.unsentMatches().count, m.career.myCareer().career.kills])).toEqual([0, kept]);
  });

  it("a guest: the career with it moves onto an account", async () => {
    const hub = makeHub();
    const dev = new Device();
    const guest = await openTab(hub, dev, null);
    guest.now((m) => m.career.recordMatch(played(downed)));
    await signIn(await openTab(hub, dev, 'acctA'));
    expect(careerOnHub(hub, 'acctA')).toMatchObject({ matches: 1, kills: kept, bestStreak: kept });
  });

  it("a friend of the host's: the host's report counts for that friend and for the others in the match", () => {
    const { store } = makeHub();
    let t = 1_000_000_000;
    store.now = () => t;
    for (const sub of ['friend', 'other']) store.ticketIssued('ABCDEF', sub);
    t += 30 * 60_000;
    const lines = [vouchLine('friend', 'loss', downed, 1, 1500), vouchLine('other', 'loss', 12, 3, 1500)];
    expect(store.vouch('host', { code: 'ABCDEF', mode: 'core.zombies', lines })).toEqual({ counted: 2 });
    expect([store.get('friend').vouched.kills, store.get('other').vouched.kills]).toEqual([kept, 12]);
  });
});
