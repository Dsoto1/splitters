import { describe, expect, it } from 'vitest';
import { Device, makeHub, openTab, settle } from './saveHarness.ts';

/** A Story win reported is a Story win kept (docs/SAVE_INTEGRITY.md, SV12), with storage full or blocked. */
describe('SV12: a Story win when storage refuses writes', () => {
  it("a guest's win and its character stay won on the page, which knows it isn't saved", async () => {
    const hub = makeHub();
    const dev = new Device();
    const g = await openTab(hub, dev, null);
    dev.failWrites = true;
    const events = g.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
    expect(events).toMatchObject({ completed: ['jade_empire/jungle_steps'], unlocked: ['core.chimp_aztec'] });
    expect(g.now((m) => [m.story.myStoryProgress().maps, m.story.myStoryProgress().characters])).toEqual([['jade_empire/jungle_steps'], ['core.chimp_aztec']]);
    expect(g.now((m) => m.story.storyUnsavedHere())).toBe(true);
    // The next stage builds on it; storage back, it is all written.
    dev.failWrites = false;
    g.now((m) => m.story.recordStoryWin('jade_empire', 'vinefall_sanctum'));
    expect(JSON.parse(dev.data.get('tiletrigger.campaign')!).maps).toEqual(['jade_empire/jungle_steps', 'jade_empire/vinefall_sanctum']);
    expect(g.now((m) => m.story.storyUnsavedHere())).toBe(false);
  });

  it('signed in: the win reaches the account even when this browser cannot keep it', async () => {
    const hub = makeHub();
    const dev = new Device();
    const a = await openTab(hub, dev, 'acctA');
    await a.act((m) => m.story.syncStoryProgress());
    dev.failWrites = true;
    a.now((m) => m.story.recordStoryWin('jade_empire', 'jungle_steps'));
    await settle();
    expect(hub.store.get('acctA').campaign.maps).toEqual(['jade_empire/jungle_steps']);
    expect(a.now((m) => m.story.myStoryProgress().maps)).toEqual(['jade_empire/jungle_steps']);
  });
});
