import { describe, expect, it } from 'vitest';
import { Device, careerOnHub, makeHub, openTab, settle, signIn, until, win } from './saveHarness.ts';

/** Start fresh holds, and says what really happened (docs/SAVE_INTEGRITY.md, SV06): the real hub behind the client (saveHarness.ts). */
const guestCareer = { matches: 1, wins: 1, kills: 15, deaths: 3, shots: 60, hits: 28, headshots: 1, bestStreak: 5, seconds: 110, weaponKills: { 'core.rifle': 15 }, points: 150, modes: {}, weaponRounds: {}, history: [] };

describe('SV06: Start fresh can neither be undone nor misreported', () => {
  it('a match from before Start fresh, delivered after it (held in another tab), does not count', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    a.now((m) => m.career.recordMatch(win('one')));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    hub.holdBeforeIf = (r) => r.tab === a.id && r.path === 'profile/match';
    a.now((m) => m.career.recordMatch(win('two')));
    await until(() => hub.held.length, 1);
    const b = await openTab(hub, dev, 'acctA');
    await b.act((m) => m.career.startFresh());
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    hub.holdBeforeIf = null;
    hub.release();
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    // A match played after it counts, even on a page that loaded before it.
    a.now((m) => m.career.recordMatch({ ...win('three'), at: Math.floor(Date.now() / 1000) + 5 }));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
  });

  it("a guest career a played-in account didn't take isn't moved onto it after Start fresh", async () => {
    const hub = makeHub();
    const dev = new Device();
    dev.data.set('tiletrigger.career', JSON.stringify(guestCareer));
    dev.data.set('tiletrigger.finds', JSON.stringify(['character:core.trex']));
    hub.store.addMatch('acctA', win('earlier'));
    const a = await openTab(hub, dev, 'acctA');
    await signIn(a);
    await a.act((m) => m.career.startFresh());
    const a2 = await openTab(hub, dev, 'acctA');
    await signIn(a2);
    await settle();
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    expect(a2.now((m) => m.career.myFinds())).toEqual([]);
    expect(dev.data.has('tiletrigger.career')).toBe(true);
  });

  it('the reply to Start fresh lost after the hub did it: the page asks the hub and says it worked', async () => {
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await signIn(a);
    a.now((m) => m.career.recordMatch(win('one')));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    hub.dropIf = (r) => r.path === 'profile/career/reset';
    await a.act((m) => m.career.startFresh());
    expect(careerOnHub(hub, 'acctA').matches).toBe(0);
    expect(a.now((m) => m.career.myCareer().career.matches)).toBe(0);
    expect(hub.requests.filter((r) => r.path === 'profile/career/reset').length).toBe(1);
  });

  it("lost before the hub had it: 'Nothing was changed', true; no answer either way: it says it can't tell; never sent twice", async () => {
    const hub = makeHub();
    const a = await openTab(hub, new Device(), 'acctA');
    await signIn(a);
    a.now((m) => m.career.recordMatch(win('one')));
    await until(() => careerOnHub(hub, 'acctA').matches, 1);
    hub.failBeforeIf = (r) => r.path === 'profile/career/reset';
    await expect(a.act((m) => m.career.startFresh())).rejects.toThrow(/Nothing was changed/);
    expect(careerOnHub(hub, 'acctA').matches).toBe(1);
    hub.failBeforeIf = null;
    let lost = false;
    hub.dropIf = (r) => {
      if (r.path === 'profile/career/reset') lost = true;
      return r.path === 'profile/career/reset';
    };
    hub.failBeforeIf = (r) => lost && r.path === 'profile';
    await expect(a.act((m) => m.career.startFresh())).rejects.toThrow(/couldn't tell/);
    expect(hub.requests.filter((r) => r.path === 'profile/career/reset').length).toBe(1);
  });
});
