import { describe, expect, it } from 'vitest';
import { Device, makeHub, openTab, settle, signIn } from './saveHarness.ts';

const FIRST = 'jade_empire/jungle_steps';
const SECOND = 'jade_empire/vinefall_sanctum';

/** Story wins away from the network, signed in (docs/SAVE_INTEGRITY.md): won on the device at once, on the account once it can be reached. */
describe('Story wins while the account is out of reach', () => {
  it('won offline: still won after a reload offline, the next stage open, and on the account at the next visit online', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a1 = await openTab(hub, dev, 'acctA');
    await signIn(a1);
    await settle();
    hub.down.add(a1.id);
    a1.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
    // The page again, still offline: the win is there, and the next stage can be won.
    const a2 = await openTab(hub, dev, 'acctA');
    hub.down.add(a2.id);
    await a2.act((m) => m.story.syncStoryProgress());
    expect(a2.now((m) => m.story.myStoryProgress().maps)).toEqual([FIRST]);
    expect(a2.now((m) => m.story.recordStoryWin('jade_empire', 'vinefall_sanctum')).completed).toEqual([SECOND]);
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual([]);
    // Online again: both wins, and what they unlocked, are the account's, on the hub's disk too.
    hub.down.clear();
    const a3 = await openTab(hub, dev, 'acctA');
    await a3.act((m) => m.story.syncStoryProgress());
    await settle();
    expect(hub.reopened().get('acctA').campaign).toMatchObject({ maps: [FIRST, SECOND], characters: ['core.chimp_aztec', 'core.snakeshaman'] });
  });

  it.each([1, 2, 3])('the first %i of the trilogy won signed in: there after a reload, with their characters, on the account too; after the third the sector is done', async (n) => {
    const first = ['jungle_steps', 'vinefall_sanctum', 'step_temple'].slice(0, n);
    const [hub, dev] = [makeHub(), new Device()];
    const tab = await openTab(hub, dev, 'acctA');
    await signIn(tab);
    await settle();
    for (const map of first) expect(tab.now((m) => m.story.recordStoryWin('jade_empire', map)).completed).toEqual([`jade_empire/${map}`]);
    await settle();
    const after = await openTab(hub, dev, 'acctA');
    const mine = after.now((m) => m.story.myStoryProgress());
    expect(mine.maps).toEqual(first.map((map) => `jade_empire/${map}`).sort());
    expect(mine.characters).toEqual(expect.arrayContaining(['core.chimp_aztec', 'core.snakeshaman', 'core.eagleclan'].slice(0, n)));
    expect(mine.sectors).toEqual(n === 3 ? ['jade_empire'] : []);
    expect(hub.reopened().get('acctA').campaign).toMatchObject({ maps: mine.maps, sectors: mine.sectors, characters: mine.characters });
  });

  it('won on two devices, one of them offline: each win once, on both devices and the account', async () => {
    const hub = makeHub();
    const phone = new Device();
    const computer = new Device();
    const p1 = await openTab(hub, phone, 'acctA');
    await signIn(p1);
    await settle();
    hub.down.add(p1.id);
    p1.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
    await settle();
    const c1 = await openTab(hub, computer, 'acctA');
    await signIn(c1);
    await settle();
    c1.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
    c1.now((m) => m.story.recordStoryWin('jade_empire', 'vinefall_sanctum'));
    await settle();
    hub.down.clear();
    await p1.act((m) => m.story.syncStoryProgress());
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual([FIRST, SECOND]);
    // The phone's page read the account before it was played on elsewhere: opened again, it has both.
    const p2 = await openTab(hub, phone, 'acctA');
    await p2.act((m) => m.story.syncStoryProgress());
    expect(p2.now((m) => m.story.myStoryProgress().maps)).toEqual([FIRST, SECOND]);
  });

  for (const lost of ['request', 'answer'] as const)
    it(`the save's ${lost} lost on the way: after the next visit the account has the win, once`, async () => {
      const hub = makeHub();
      const dev = new Device();
      const a1 = await openTab(hub, dev, 'acctA');
      await signIn(a1);
      await settle();
      hub[lost === 'request' ? 'failBeforeIf' : 'dropIf'] = (r) => r.method === 'PUT' && r.path === 'profile';
      a1.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
      await settle();
      expect(hub.store.get('acctA').campaign.maps).toEqual(lost === 'request' ? [] : [FIRST]);
      hub.failBeforeIf = hub.dropIf = null;
      const a2 = await openTab(hub, dev, 'acctA');
      await a2.act((m) => m.story.syncStoryProgress());
      await settle();
      expect(hub.reopened().get('acctA').campaign.maps).toEqual([FIRST]);
      expect(a2.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps')).completed).toEqual([]);
    });
});
